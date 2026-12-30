from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.db.models import SuggestionStatus
from app.services import execution


@pytest.fixture
def suggestion(monkeypatch):
    row = SimpleNamespace(
        id=uuid4(), connection_id=uuid4(), status=SuggestionStatus.proposed,
        statement='ANALYZE "public"."orders"',
    )

    @asynccontextmanager
    async def session():
        yield SimpleNamespace(get=AsyncMock(return_value=row))

    monkeypatch.setattr(execution, "session_scope", session)
    return row


async def test_cannot_mutate_another_connections_suggestion(suggestion):
    other = uuid4()
    pool = SimpleNamespace(connection_id=other)
    with pytest.raises(execution.ExecutionRefused, match="not found"):
        await execution.approve_and_execute(
            suggestion_id=suggestion.id, pool=pool, approved_by="tester"
        )
    for action in (execution.reject, execution.reopen):
        with pytest.raises(execution.ExecutionRefused, match="not found"):
            await action(other, suggestion.id)
    assert suggestion.status == SuggestionStatus.proposed


@pytest.mark.parametrize("status", [SuggestionStatus.approved, SuggestionStatus.applied])
async def test_claimed_suggestion_is_immutable(suggestion, status):
    suggestion.status = status
    pool = SimpleNamespace(connection_id=suggestion.connection_id)
    with pytest.raises(execution.ExecutionRefused):
        await execution.approve_and_execute(
            suggestion_id=suggestion.id, pool=pool, approved_by="tester"
        )
    for action in (execution.reject, execution.reopen):
        with pytest.raises(execution.ExecutionRefused):
            await action(suggestion.connection_id, suggestion.id)
    assert suggestion.status == status
