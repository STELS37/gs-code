import std/bindgen_c_ffi
import std/tls13_key_schedule

// Pillar 5 ABI v2 (768_bcffi_tls13ks_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && tls13ks_max_out() == b && tls13ks_max_ctx() == 255 in
  let neg = bcffi_ptr_aligned(3) == 0 && tls13ks_prefix_len() != 0 in
  (pos && neg) ? (a + b + tls13ks_max_ctx() + bcffi_word_align()) : -1;
