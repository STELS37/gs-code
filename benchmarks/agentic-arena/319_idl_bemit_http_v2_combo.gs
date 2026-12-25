import std/idl_emitter
import std/bindgen_emit_http

// Pillar 5 Zero-MD: IDL target bitmask + HTTP binding emitter magic check.
fn solve(full_mask:int, sub_mask:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(sub_mask) == 1 && bemit_http_magic() > 0 in
  let neg = idl_target_mask_ok(0) == 0 && idl_target_mask_ok(16) == 0 in
  (pos && neg) ? (full_mask + sub_mask) : -1;
