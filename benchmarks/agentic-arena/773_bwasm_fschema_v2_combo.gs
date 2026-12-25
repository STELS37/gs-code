import std/bindgen_wasm
import std/frame_envelope_schema

// Pillar 5 ABI v2 (773_bwasm_fschema_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = fschema_resp_cap() == a && fschema_hdr_cap() == b && bwasm_hdr_offset() == 256 in
  let neg = fschema_region_count() != 8 && bwasm_target_id() != 1 in
  (pos && neg) ? (a + b + bwasm_hdr_offset() + bwasm_req_offset()) : -1;
