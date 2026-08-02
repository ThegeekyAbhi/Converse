import os
import signal
import subprocess
import sys
import time
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def _env() -> dict[str, str]:
    env = os.environ.copy()
    env.setdefault("PYTHONUNBUFFERED", "1")
    return env


def _start_process(command: list[str]) -> subprocess.Popen[str]:
    return subprocess.Popen(
        command,
        cwd=str(ROOT),
        env=_env(),
        stdout=sys.stdout,
        stderr=sys.stderr,
        text=True,
    )


def main() -> None:
    port = os.getenv("PORT", "8000")
    api_proc = _start_process(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--host",
            "0.0.0.0",
            "--port",
            port,
        ]
    )
    agent_proc = _start_process(
        [sys.executable, "-m", "backend.agents.worker", "dev"]
    )

    def shutdown(signum: int, _frame: object) -> None:
        for proc in (api_proc, agent_proc):
            if proc.poll() is None:
                proc.terminate()
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)

    try:
        while True:
            if api_proc.poll() is not None:
                if agent_proc.poll() is None:
                    agent_proc.terminate()
                raise SystemExit(api_proc.returncode)
            if agent_proc.poll() is not None:
                if api_proc.poll() is None:
                    api_proc.terminate()
                raise SystemExit(agent_proc.returncode)
            time.sleep(0.5)
    except KeyboardInterrupt:
        for proc in (api_proc, agent_proc):
            if proc.poll() is None:
                proc.terminate()
        raise


if __name__ == "__main__":
    main()
