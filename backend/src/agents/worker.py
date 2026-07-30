import os
from pathlib import Path

from dotenv import load_dotenv
from livekit.agents import Agent, AgentServer, JobContext, JobProcess, cli, room_io
from livekit.plugins import silero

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


def prewarm(proc: JobProcess) -> None:
    """Load Silero once per worker process.

    VAD.load() synchronously builds an ONNX inference session. Doing that inside
    the async entrypoint blocks the event loop on every new call, delaying the
    greeting and stalling concurrent sessions on the same worker.
    """
    settings = get_container().settings
    proc.userdata[_VAD_KEY] = silero.VAD.load(
        min_silence_duration=settings.vad_min_silence_duration,
        activation_threshold=settings.vad_activation_threshold,
    )


server = AgentServer(setup_fnc=prewarm)


@server.rtc_session()
async def entrypoint(ctx: JobContext) -> None:
    container = get_container()
    session = SessionFactory(container.settings, container.registry).create(
        vad=ctx.proc.userdata[_VAD_KEY],
    )
    attach_metrics(session)

    await session.start(
        agent=Agent(instructions=container.settings.agent_instructions),
        room=ctx.room,
        room_options=room_io.RoomOptions(
            text_output=room_io.TextOutputOptions(sync_transcription=False),
        ),
    )
    await session.generate_reply(
        instructions="Greet the user briefly and ask how you can help.",
    )


def main() -> None:
    cli.run_app(server)


if __name__ == "__main__":
    main()
