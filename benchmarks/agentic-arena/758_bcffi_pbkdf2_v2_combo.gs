import std/bindgen_c_ffi
import std/pbkdf2

// Pillar 5 ABI v2 (758_bcffi_pbkdf2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(8) == 1 && std_pbkdf2_params_ok(a, b) == 1 in
  let neg = bcffi_ptr_aligned(1) == 0 && std_pbkdf2_params_ok(a, 0) == 0 in
  (pos && neg) ? (a + b + std_pbkdf2_blocks_needed(b) + bcffi_arg_count()) : -1;
