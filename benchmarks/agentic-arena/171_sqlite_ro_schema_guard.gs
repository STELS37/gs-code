import std/sqlite_ro_schema

// SQLite3 sqlite_schema 5-column row positive + view nonzero rootpage guard.
fn solve(ncols:int, rootpage:int) -> int =
  let pos = sqls_validate_entry(ncols, 1, 12, rootpage, 100) in
  let neg = sqls_validate_entry(ncols, 3, 12, rootpage, 100) in
  (pos == 0 && neg == -3) ? (ncols + rootpage) : -1;
