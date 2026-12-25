import std/bindgen_c_ffi
import std/frame_envelope_schema

// Pillar 5 ABI v2 (770_bcffi_fschema_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && fschema_req_cap() == a && fschema_auth_cap() == b in
  let neg = bcffi_ptr_aligned(5) == 0 && fschema_region_count() != 2 in
  (pos && neg) ? (a + b + fschema_region_count() + bcffi_arg_count()) : -1;
