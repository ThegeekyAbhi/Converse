import json
import logging

from livekit.agents import AgentSession
from livekit.agents.voice.events import ConversationItemAddedEvent, EotPredictionEvent

logger = logging.getLogger("converse.metrics")

# MetricsReport keys we care about, per role.
# See livekit/agents/llm/chat_context.py::MetricsReport
_USER_KEYS = ("transcription_delay", "end_of_turn_delay", "on_user_turn_completed_delay")
_AGENT_KEYS = ("e2e_latency", "llm_node_ttft", "tts_node_ttfb", "playback_latency")


def attach_metrics(session: AgentSession) -> None:
    """Log per-turn latency.

    `metrics_collected` is deprecated in livekit-agents 1.6.7; per-turn latency now
    lives on `ChatMessage.metrics`, delivered via `conversation_item_added`.
    """

    @session.on("conversation_item_added")
    def _on_item(ev: ConversationItemAddedEvent) -> None:
        item = ev.item
        if getattr(item, "type", None) != "message":
            return

        metrics = item.metrics or {}
        keys = _AGENT_KEYS if item.role == "assistant" else _USER_KEYS
        payload = {k: round(metrics[k], 4) for k in keys if k in metrics}
        if not payload:
            return

        payload["role"] = item.role
        if item.role == "assistant":
            payload["interrupted"] = item.interrupted
        logger.info("turn_metrics %s", json.dumps(payload))

    @session.on("eot_prediction")
    def _on_eot(ev: EotPredictionEvent) -> None:
        # Isolates turn-detector cost. Note `agent dev` uses the remote
        # turn-detector-v1 while `agent start` uses the local v1-mini, so these
        # numbers differ between the two modes.
        logger.info(
            "eot_prediction %s",
            json.dumps(
                {
                    "probability": round(ev.probability, 3),
                    "threshold": round(ev.threshold, 3),
                    "inference_duration": round(ev.inference_duration, 4),
                    "delay": round(ev.delay, 4),
                }
            ),
        )
