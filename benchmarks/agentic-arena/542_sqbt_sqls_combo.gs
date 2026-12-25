import std/sqlite_ro_btree
import std/sqlite_ro_schema

// Storage: SQLite3 B-tree leaf header + sqlite_schema 5-column row guard.
fn solve(pt:int, ncols:int) -> int =
  let pos = sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = sqbt_page_type_ok(99) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (sqbt_hdr_bytes(pt) + 4096 + ncols + 2) : -1;
