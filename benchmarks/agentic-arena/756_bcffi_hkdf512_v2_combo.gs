import std/bindgen_c_ffi
import std/hkdf_sha512

// Pillar 5 ABI v2 (756_bcffi_hkdf512_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && std_hkdf_sha512_okm_len_ok(b) == 1 && std_hkdf_sha512_max_okm_len() == 16320 in
  let neg = bcffi_ptr_aligned(5) == 0 && std_hkdf_sha512_okm_len_ok(16321) == 0 in
  (pos && neg) ? (a + b + std_hkdf_sha512_blocks_needed(b) + bcffi_word_align()) : -1;
