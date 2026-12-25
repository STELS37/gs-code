import std/sqlite_ro_header
import std/frame_envelope_schema

// Storage: SQLite3 read-only header validation + GSE4 wire envelope budget.
fn solve(page_size:int, payload:int) -> int =
  let pos = sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = sqhdr_page_size_ok(1000) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (page_size + sqhdr_size_bytes() + fschema_wire_bytes(payload, 8)) : -1;
