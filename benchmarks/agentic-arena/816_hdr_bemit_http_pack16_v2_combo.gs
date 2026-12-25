import std/hdr_status
import std/bindgen_emit_http
import std/validate

// Arena v2 expansion (816_hdr_bemit_http_pack16_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && gs_c_16() == a && gs_c_8() == b && std_val_pack16_i32(b, a) == (b + a * 65536) in
  let neg = std_val_pack16_i32(0, 1) == 65536 in
  (pos && neg) ? (a + b + 6) : -1;
