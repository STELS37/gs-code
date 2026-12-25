import std/hdr_status
import std/bindgen_emit_http

// Arena v2 expansion (813_hdr_bemit_http_page_sizes_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && gs_c_128() == a && gs_c_4096() == b && gs_c_65536() == 65536 in
  let neg = gs_c_4096() != gs_c_128() in
  (pos && neg) ? (a + b + 6) : -1;
