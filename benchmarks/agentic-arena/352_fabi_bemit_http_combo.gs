import std/frame-abi
import std/bindgen_emit_http

// Pillar 5 ABI v2: Frame ABI v1 header + HTTP binding emitter magic check.
fn solve(hdr_words:int, ver:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == ver && bemit_http_magic() > 0 in
  let neg = fabi_err_bad_version() == 2 in
  (pos && neg) ? (hdr_words * 10 + ver + 1) : -1;
