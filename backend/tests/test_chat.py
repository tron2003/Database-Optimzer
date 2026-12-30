import json
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.agent import chat
from app.llm.base import Message
from app.llm.schemas import ChatToolCall, ChatTurn


@pytest.mark.parametrize("remote", [True, False])
async def test_hosted_prompt_boundary(monkeypatch, remote):
    result = {
        "blocking": [{"blocked_query": "SELECT 'private'", "blocking_user": "private"}],
        "sessions": [{"query": "SELECT 'private", "query_seconds": Decimal("3.125")}],
        "tables": [{"indexes": ["CREATE INDEX i ON t (x) WHERE y = $$private$$"]}],
        "plan": [{"Filter": "x = 'private'", "Output": ["'private'::text"]}],
        "error": "private",
        "count": 22,
        "setting": "65536",
        "findings": [{"detail": {"filter": "token = 'private'"}}],
    }
    provider = SimpleNamespace(
        complete_structured=AsyncMock(
            side_effect=[
                ChatTurn(
                    tool_call=ChatToolCall(
                        name="explain_query", arguments={"sql": "SELECT 'private'"}
                    )
                ),
                ChatTurn(done=True, answer="done"),
            ]
        )
    )
    monkeypatch.setattr(chat, "get_provider", lambda: provider)
    monkeypatch.setattr(chat, "provider_is_remote", lambda: remote)
    monkeypatch.setattr(chat, "call_tool", AsyncMock(return_value=result))
    response = await chat.run_chat(
        question="check private@example.org",
        ctx=None,
        history=[Message(role="user", content="postgresql://private@host/db")],
    )
    messages = provider.complete_structured.call_args.kwargs["messages"]
    prompt = " ".join(m.content for m in messages)
    assert ("private" in prompt) is not remote
    assert "22" in prompt and "65536" in prompt
    assert (
        json.loads(json.dumps(response))["steps"][0]["result"]["sessions"][0]["query_seconds"]
        == 3.125
    )
    assert "private" in str(result)
