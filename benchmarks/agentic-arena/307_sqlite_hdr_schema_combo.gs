import std/sqlite_ro_header
import std/sqlite_ro_schema

// Cross-module: SQLite3 read-only header validation + sqlite_schema 5-column row guard.
fn solve(page_size:int, ncols:int) -> int =
  let pos = sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = sqhdr_page_size_ok(1000) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (page_size + sqhdr_size_bytes() + ncols + 2) : -1;
