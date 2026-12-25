import std/bindgen_wasm
import std/hkdf

// Pillar 5 ABI v2 (759_bwasm_hkdf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bwasm_page_bytes() == a && std_hkdf_okm_len_ok(b) == 1 && bwasm_target_id() == 4 in
  let neg = std_hkdf_okm_len_ok(-1) == 0 && std_hkdf_okm_len_ok(8161) == 0 in
  (pos && neg) ? (bwasm_req_offset() + bwasm_auth_offset() + b + std_hkdf_blocks_needed(b)) : -1;
