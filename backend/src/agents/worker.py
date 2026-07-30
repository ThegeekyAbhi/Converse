import os
from pathlib import Path

from dotenv import load_dotenv
from livekit.agents import Agent, AgentServer, JobContext, cli, room_io

from backend.di.container import get_container
from backend.pipeline.session_factory import SessionFactory

# LiveKit CLI reads LIVEKIT_* from os.environ (not pydantic Settings).
_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(_ENV_FILE)

# Google LiveKit plugin expects GOOGLE_API_KEY.
if not os.getenv("GOOGLE_API_KEY") and os.getenv("GEMINI_API_KEY"):
    os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]

server = AgentServer()


@server.rtc_session()
async def entrypoint(ctx: JobContext) -> None:
    container = get_container()
    session = SessionFactory(container.settings, container.registry).create()

    await session.start(
        agent=Agent(instructions=container.settings.agent_instructions),
        room=ctx.room,
        room_options=room_io.RoomOptions(
            text_output=room_io.TextOutputOptions(sync_transcription=True),
        ),
    )
    await session.generate_reply(
        instructions="Greet the user briefly and ask how you can help.",
    )


def main() -> None:
    cli.run_app(server)


if __name__ == "__main__":
    main()
