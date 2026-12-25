import std/idl_emitter
import std/sqlite_ro_schema

// Pillar 5 Zero-MD: IDL target mask allowlist + SQLite3 sqlite_schema row.
fn solve(full_mask:int, ncols:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 in
  let neg = idl_target_mask_ok(0) == 0 && sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 in
  (pos && neg) ? (full_mask + ncols + 2) : -1;
