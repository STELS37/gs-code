import std/service_descriptor
import std/idl_emitter

// Pillar 5 Zero-MD: GSD4 service descriptor + IDL target mask validation.
fn solve(max_bytes:int, full_mask:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && idl_target_mask_ok(16) == 0 in
  (pos && neg) ? (max_bytes + full_mask) : -1;
