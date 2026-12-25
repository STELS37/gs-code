import std/bindgen_c_ffi
import std/chacha20_poly1305

// Pillar 5 ABI v2 (767_bcffi_aead_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && std_aead_tag_len() == a && std_aead_nonce_len() == b in
  let neg = bcffi_ptr_aligned(1) == 0 && std_aead_key_len() != 16 in
  (pos && neg) ? (a + b + std_aead_key_len() + bcffi_arg_count()) : -1;
