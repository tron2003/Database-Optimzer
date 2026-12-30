"""Opt-in integration checks on a seeded, disposable PostgreSQL instance."""

import asyncio
import os
from unittest.mock import AsyncMock
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import select

from app.config import get_settings
from app.db.meta import dispose_engine, init_schema, session_scope
from app.db.models import Connection, Execution, Suggestion
from app.db.target import TargetPool, registry
from app.llm import advisor
from app.llm.schemas import IndexProposal, PlanInterpretation, QueryReview
from app.main import app
from app.services.execution import ExecutionRefused, approve_and_execute

pytestmark = pytest.mark.skipif(
    os.getenv("DBOPT_TEST_LIVE") != "1", reason="needs a disposable test database"
)


async def test_real_catalog_and_competing_approvals(monkeypatch):
    settings = get_settings()
    cid = uuid4()
    pool = TargetPool(cid, settings.sandbox_dsn, settings.sandbox_apply_dsn)
    await init_schema()
    try:
        sql = "SELECT * FROM orders WHERE placed_at > now() LIMIT 2"
        await pool.fetch(sql)
        qid = await pool.fetchval(
            "SELECT queryid FROM pg_stat_statements "
            "WHERE query LIKE 'SELECT * FROM orders WHERE placed_at > now() LIMIT%' LIMIT 1"
        )
        assert qid is not None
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
        async with session_scope() as session:
            session.add(Connection(id=cid, name=str(cid), dsn=settings.sandbox_dsn))

        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            base = f"/api/connections/{cid}"
            response = await client.post(f"{base}/explain", json={"sql": sql, "interpret": True})
            plan = response.raise_for_status().json()
            assert plan["interpretation"] == "plan", plan.get("interpretation_error")
            assert plan["new_suggestions"] == 1
            response = await client.post(f"{base}/queries/{qid}/review")
            review = response.raise_for_status().json()
            assert review["summary"] == "review" and review["new_suggestions"] == 0
            for payload in (plan, review):
                assert len(payload["rejected_proposals"]) == 1
                assert "already covered" in payload["rejected_proposals"][0]
        async with session_scope() as session:
            row = (
                await session.scalars(select(Suggestion).where(Suggestion.connection_id == cid))
            ).one()
            assert "placed_at" in row.statement
            sid, revert = row.id, row.revert_statement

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
            await conn.execute(revert)
    finally:
        async with session_scope() as session:
            connection = await session.get(Connection, cid)
            if connection:
                await session.delete(connection)
        await registry.drop(cid)
        await pool.close()
        await dispose_engine()
