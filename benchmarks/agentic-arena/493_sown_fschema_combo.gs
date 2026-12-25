import std/storage-ownership
import std/frame_envelope_schema

// Storage: ownership refcount release guard + GSE4 wire envelope budget.
fn solve(refc:int, payload:int) -> int =
  let pos = std_owner_can_release(refc) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = std_owner_can_release(0) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (refc + fschema_wire_bytes(payload, 8)) : -1;
