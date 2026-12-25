import std/bindgen_wasm
import std/chacha20_poly1305

// Pillar 5 ABI v2 (771_bwasm_aead_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bwasm_target_id() == 4 && std_aead_key_len() == a && std_aead_nonce_len() == b in
  let neg = std_aead_tag_len() != 32 && bwasm_page_bytes() != 0 in
  (pos && neg) ? (bwasm_auth_offset() + a + b + std_aead_tag_len()) : -1;
