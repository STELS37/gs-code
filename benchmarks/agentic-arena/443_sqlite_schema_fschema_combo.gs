import std/sqlite_ro_schema
import std/frame_envelope_schema

// Storage: SQLite3 sqlite_schema 5-column row guard + GSE4 wire envelope budget.
fn solve(ncols:int, payload:int) -> int =
  let pos = sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 && fschema_cap_mask_ok(7) == 1 in
  let neg = sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (ncols + 2 + fschema_wire_bytes(payload, 8)) : -1;
