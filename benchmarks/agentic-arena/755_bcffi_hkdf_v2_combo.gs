import std/bindgen_c_ffi
import std/hkdf

// Pillar 5 ABI v2 (755_bcffi_hkdf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && bcffi_abi_sysv64() == 1 && std_hkdf_okm_len_ok(b) == 1 in
  let neg = bcffi_ptr_aligned(3) == 0 && std_hkdf_okm_len_ok(8161) == 0 in
  (pos && neg) ? (a + b + std_hkdf_blocks_needed(b) + bcffi_arg_count()) : -1;
