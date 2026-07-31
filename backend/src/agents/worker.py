import os
from pathlib import Path

from dotenv import load_dotenv
from livekit.agents import Agent, AgentServer, JobContext, JobProcess, cli, room_io
from livekit.plugins import ai_coustics, silero

from backend.di.container import get_container
from backend.pipeline.metrics import attach_metrics
from backend.pipeline.session_factory import SessionFactory

# LiveKit CLI reads LIVEKIT_* from os.environ (not pydantic Settings).
_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(_ENV_FILE)

# Google LiveKit plugin expects GOOGLE_API_KEY.
if not os.getenv("GOOGLE_API_KEY") and os.getenv("GEMINI_API_KEY"):
    os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]

_VAD_KEY = "vad"


class ConverseAgent(Agent):
    """Voice agent with an interruptible greeting (dashboard-parity path)."""

    def __init__(self, instructions: str, *, greet: bool) -> None:
        super().__init__(instructions=instructions)
        self._greet = greet

    async def on_enter(self) -> None:
        if not self._greet:
            return
        await self.session.generate_reply(
            instructions="Greet the user and offer your assistance.",
            allow_interruptions=True,
        )


def prewarm(proc: JobProcess) -> None:
    """Load Silero once per worker process.

    VAD.load() synchronously builds an ONNX inference session. Doing that inside
    the async entrypoint blocks the event loop on every new call, delaying the
    greeting and stalling concurrent sessions on the same worker.
    """
    settings = get_container().settings
    if settings.is_dashboard_profile:
        # Match LiveKit dashboard: Silero defaults (no custom thresholds).
        proc.userdata[_VAD_KEY] = silero.VAD.load()
    else:
        proc.userdata[_VAD_KEY] = silero.VAD.load(
            min_silence_duration=settings.vad_min_silence_duration,
            activation_threshold=settings.vad_activation_threshold,
        )


server = AgentServer(setup_fnc=prewarm)


@server.rtc_session()
async def entrypoint(ctx: JobContext) -> None:
    container = get_container()
    settings = container.settings.for_session()
    session = SessionFactory(container.settings, container.registry).create(
        vad=ctx.proc.userdata[_VAD_KEY],
    )
    attach_metrics(session)

    dashboard = container.settings.is_dashboard_profile
    if dashboard:
        room_options = room_io.RoomOptions(
            text_output=room_io.TextOutputOptions(sync_transcription=False),
            audio_input=room_io.AudioInputOptions(
                noise_cancellation=ai_coustics.audio_enhancement(
                    model=ai_coustics.EnhancerModel.QUAIL_VF_S,
                ),
            ),
        )
    else:
        room_options = room_io.RoomOptions(
            text_output=room_io.TextOutputOptions(sync_transcription=False),
        )

    await session.start(
        agent=ConverseAgent(settings.agent_instructions, greet=dashboard),
        room=ctx.room,
        room_options=room_options,
    )

    # Default profile greets after start (legacy path). Dashboard greets in on_enter.
    if not dashboard:
        await session.generate_reply(
            instructions="Greet the user briefly and ask how you can help.",
        )


def main() -> None:
    cli.run_app(server)


if __name__ == "__main__":
    main()
