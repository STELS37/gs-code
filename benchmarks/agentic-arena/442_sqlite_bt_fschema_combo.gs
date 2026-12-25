import std/sqlite_ro_btree
import std/frame_envelope_schema

// Storage: SQLite3 B-tree leaf table header + GSE4 wire envelope budget.
fn solve(pt:int, payload:int) -> int =
  let pos = sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 && fschema_cap_mask_ok(7) == 1 in
  let neg = sqbt_page_type_ok(99) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (sqbt_hdr_bytes(pt) + 4096 + fschema_wire_bytes(payload, 8)) : -1;
