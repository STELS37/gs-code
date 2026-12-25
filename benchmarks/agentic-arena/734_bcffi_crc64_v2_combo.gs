import std/bindgen_c_ffi
import std/crc64

// Pillar 5 ABI v2: C FFI pointer alignment + CRC-64 width/len guard.
fn solve(addr:int, msg_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (addr + 16 + 64 + msg_len) : -1;
