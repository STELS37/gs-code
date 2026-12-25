import std/storage-rotate
import std/frame_envelope_schema

// Storage: ring rotation wraparound invariant + GSE4 wire envelope budget.
fn solve(cur:int, payload:int) -> int =
  let pos = std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 && fschema_cap_mask_ok(7) == 1 in
  let neg = std_srot_next_segment(cur, 0) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (std_srot_header_bytes() + fschema_wire_bytes(payload, 8)) : -1;
