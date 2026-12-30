import pytest

from app.analysis.indexes import _duplicate_indexes


@pytest.mark.parametrize("other", [
    "(email DESC)", "(email NULLS FIRST)", "(email) INCLUDE (id)",
    "(email text_pattern_ops)", '(email COLLATE "C")', "(lower(email))",
    "(email) WHERE active", "(email) WITH (fillfactor=80)", "(email DESC, id)",
])
def test_different_index_definitions(other):
    row = dict(table_name="users", key_columns=["email"], method="btree")
    assert not _duplicate_indexes([
        dict(row, index_name="a", indexdef="CREATE INDEX a ON users (email)"),
        dict(row, index_name="b", indexdef=f"CREATE INDEX b ON users {other}"),
    ])


def test_schema_predicate_and_constraint_identity():
    row = dict(table_name="users", key_columns=["email"], method="btree", is_partial=True)
    a = dict(row, index_name="a", indexdef="CREATE INDEX a ON users (email) WHERE id = 1")
    b = dict(row, index_name="b", indexdef="CREATE INDEX b ON users (email) WHERE id = 2")
    assert not _duplicate_indexes([a, b])
    b["indexdef"] = b["indexdef"].replace("2", "1")
    assert _duplicate_indexes([a, b])
    assert not _duplicate_indexes([a, dict(b, schemaname="other")])
    assert not _duplicate_indexes([dict(a, indisunique=True), dict(b, indisunique=True)])
