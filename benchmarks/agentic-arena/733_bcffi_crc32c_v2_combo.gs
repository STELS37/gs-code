import std/bindgen_c_ffi
import std/crc32c

// Pillar 5 ABI v2: C FFI pointer alignment + CRC-32C Castagnoli KAT.
fn solve(addr:int, crc:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (addr + 16 + std_crc32c_step_bit(crc) + 1) : -1;
