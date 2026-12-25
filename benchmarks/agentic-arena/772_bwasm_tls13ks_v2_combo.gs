import std/bindgen_wasm
import std/tls13_key_schedule

// Pillar 5 ABI v2 (772_bwasm_tls13ks_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = tls13ks_max_ctx() == a && tls13ks_max_out() == b && bwasm_resp_offset() == 0 in
  let neg = tls13ks_max_label() != 255 && bwasm_hdr_offset() != 0 in
  (pos && neg) ? (a + b + bwasm_req_offset() + tls13ks_prefix_len()) : -1;
