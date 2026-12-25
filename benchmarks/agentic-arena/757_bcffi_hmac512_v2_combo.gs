import std/bindgen_c_ffi
import std/hmac_sha512

// Pillar 5 ABI v2 (757_bcffi_hmac512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && std_hmac_sha512_digest_len() == b && std_hmac_sha512_block_len() == 128 in
  let neg = bcffi_ptr_aligned(2) == 0 && std_hmac_sha512_opad() != 54 in
  (pos && neg) ? (a + b + bcffi_target_id() + std_hmac_sha512_block_len()) : -1;
