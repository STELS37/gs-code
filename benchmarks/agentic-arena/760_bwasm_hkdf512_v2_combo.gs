import std/bindgen_wasm
import std/hkdf_sha512

// Pillar 5 ABI v2 (760_bwasm_hkdf512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bwasm_page_bytes() == a && std_hkdf_sha512_okm_len_ok(b) == 1 && bwasm_hdr_offset() == 256 in
  let neg = std_hkdf_sha512_okm_len_ok(-1) == 0 && std_hkdf_sha512_okm_len_ok(16321) == 0 in
  (pos && neg) ? (bwasm_hdr_offset() + b + std_hkdf_sha512_blocks_needed(b) + bwasm_target_id()) : -1;
