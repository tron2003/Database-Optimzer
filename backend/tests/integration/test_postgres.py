"""Opt-in integration checks on a seeded, disposable PostgreSQL instance."""

import asyncio
import os
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.config import get_settings
from app.db.meta import dispose_engine, init_schema, session_scope
from app.db.models import Connection, Execution, Suggestion
from app.db.target import TargetPool
from app.llm import advisor
from app.llm.schemas import IndexProposal, PlanInterpretation, QueryReview
from app.services.analysis import gather_catalog
from app.services.execution import ExecutionRefused, approve_and_execute
from app.services.explain import capture_plan

pytestmark = pytest.mark.skipif(
    os.getenv("DBOPT_TEST_LIVE") != "1", reason="needs a disposable test database"
)


async def test_real_catalog_and_competing_approvals(monkeypatch):
    settings = get_settings()
    cid = uuid4()
    pool = TargetPool(cid, settings.sandbox_dsn, settings.sandbox_apply_dsn)
    await init_schema()
    try:
        tables = (await gather_catalog(pool))["schema"]
        sql = "SELECT * FROM orders WHERE placed_at > now()"
        plan = await capture_plan(pool, sql, analyze=False, allow_analyze=False)
        proposals = [
            IndexProposal(table="orders", columns=[name], reason="test")
            for name in ("placed_at", "id")
        ]
        provider = AsyncMock()
        provider.complete_structured.side_effect = [
            PlanInterpretation(summary="plan", index_proposals=proposals),
            QueryReview(summary="review", index_proposals=proposals),
        ]
        monkeypatch.setattr(advisor, "get_provider", lambda: provider)
        monkeypatch.setattr(advisor, "provider_is_remote", lambda: False)
        for _, accepted, rejected in [
            await advisor.interpret_plan(
                statement=sql, tables=tables, plan_json=plan["plan"], findings=[]
            ),
            await advisor.review_query(statement=sql, stats={}, tables=tables),
        ]:
            assert len(accepted) == len(rejected) == 1
            assert "placed_at" in accepted[0].statement
            assert "already covered" in rejected[0]

        async with session_scope() as session:
            session.add(Connection(id=cid, name=str(cid), dsn=settings.sandbox_dsn))
            await session.flush()
            draft = accepted[0]
            row = Suggestion(
                connection_id=cid,
                kind=draft.kind,
                source=draft.source,
                title=draft.title,
                rationale=draft.rationale,
                statement=draft.statement,
                fingerprint=draft.fingerprint,
            )
            session.add(row)
            await session.flush()
            sid = row.id

        async def approve():
            return await approve_and_execute(suggestion_id=sid, pool=pool, approved_by="test")

        results = await asyncio.gather(approve(), approve(), return_exceptions=True)
        assert sum(isinstance(r, ExecutionRefused) for r in results) == 1, results
        async with session_scope() as session:
            audit = (
                await session.scalars(select(Execution).where(Execution.suggestion_id == sid))
            ).one()
            assert audit.succeeded, audit.error
        async with pool.acquire_apply() as conn:
            await conn.execute(draft.revert_statement)
    finally:
        async with session_scope() as session:
            connection = await session.get(Connection, cid)
            if connection:
                await session.delete(connection)
        await pool.close()
        await dispose_engine()
