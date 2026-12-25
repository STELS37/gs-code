import std/bindgen_c_ffi
import std/validate

// Pillar 5 ABI v2: C FFI pointer alignment + u64 decimal head validator.
fn solve(addr:int, len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_val_is_u64_len_ok(21) == 0 in
  (pos && neg) ? (addr + 16 + len + 53) : -1;
