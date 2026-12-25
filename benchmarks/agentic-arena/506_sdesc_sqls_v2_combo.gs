import std/service_descriptor
import std/sqlite_ro_schema

// Pillar 5 Zero-MD: GSD4 service descriptor + SQLite3 sqlite_schema row.
fn solve(max_bytes:int, ncols:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (max_bytes + ncols + 2) : -1;
