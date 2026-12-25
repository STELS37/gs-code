import std/sqlite_ro_btree
import std/sqlite_ro_schema

// Cross-module: SQLite3 B-tree header bytes + sqlite_schema row guard.
fn solve(ncols:int, rootp:int) -> int =
  let pos = sqls_validate_entry(ncols, 1, 10, rootp, 100) == 0 && sqbt_hdr_bytes(13) == 8 in
  let neg = sqls_validate_entry(ncols, 3, 10, rootp, 100) == -3 in
  (pos && neg) ? (ncols + rootp + sqbt_hdr_bytes(13)) : -1;
