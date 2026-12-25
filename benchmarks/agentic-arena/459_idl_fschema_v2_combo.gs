import std/idl_emitter
import std/frame_envelope_schema

// Pillar 5 Zero-MD: IDL target mask allowlist + GSE4 wire envelope budget.
fn solve(full_mask:int, payload:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (full_mask + fschema_wire_bytes(payload, 8)) : -1;
