import std/service_descriptor
import std/frame_envelope_schema

// Pillar 5 Zero-MD: GSD4 service descriptor + GSE4 wire envelope byte budget.
fn solve(max_bytes:int, payload:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && fschema_cap_mask_ok(7) == 1 in
  let neg = fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (max_bytes + fschema_wire_bytes(payload, 8)) : -1;
