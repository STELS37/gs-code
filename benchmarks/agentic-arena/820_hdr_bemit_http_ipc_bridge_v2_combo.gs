import std/hdr_status
import std/bindgen_emit_http
import std/bindgen_emit_ipc

// Arena v2 expansion (820_hdr_bemit_http_ipc_bridge_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && bemit_ipc_magic() == 1229996849 && gs_c_4096() == a && gs_c_128() == b in
  let neg = gs_hdr_err2() == -2 && gs_c_4096() != gs_c_128() in
  (pos && neg) ? (a + b + 6) : -1;
