import std/hdr_status
import std/bindgen_emit_http

// Arena v2 expansion (811_hdr_bemit_http_ok_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gs_hdr_ok() == 0 && bemit_http_magic() == 1213486160 && gs_c_1() == a && gs_c_2048() == b in
  let neg = gs_hdr_err1() == -1 && gs_c_2048() != 1024 in
  (pos && neg) ? (a + b + 6) : -1;
