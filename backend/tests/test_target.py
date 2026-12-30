from unittest.mock import AsyncMock

from app.db.target import _init_monitor_connection
from app.llm.advisor import build_column_map, build_schema_context


async def test_catalog_json_codecs():
    conn = AsyncMock()
    await _init_monitor_connection(conn)
    codecs = {call.args[0]: call.kwargs["decoder"]
              for call in conn.set_type_codec.await_args_list}
    assert codecs["json"]('[{"Plan": {}}]') == [{"Plan": {}}]
    tables = [{
        "table_name": "orders",
        "columns": codecs["jsonb"]('[{"name":"id","type":"bigint"}]'),
        "indexes": codecs["jsonb"]('["CREATE INDEX i ON orders(id)"]'),
    }]
    assert "id bigint" in build_schema_context(tables)
    assert build_column_map(tables).columns["public", "orders"] == {"id"}
