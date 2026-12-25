import std/hdr_status
import std/bindgen_emit_http

// Arena v2 expansion (812_hdr_bemit_http_err_codes_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && gs_hdr_err1() == -1 && gs_hdr_err5() == -5 && gs_c_32() == a && gs_c_64() == b in
  let neg = gs_hdr_err3() == -3 && gs_hdr_err4() == -4 in
  (pos && neg) ? (a + b + 6) : -1;
