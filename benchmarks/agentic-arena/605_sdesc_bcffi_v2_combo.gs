import std/service_descriptor
import std/bindgen_c_ffi

// Pillar 5 Zero-MD: GSD4 service descriptor + C FFI pointer alignment.
fn solve(max_bytes:int, addr:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (max_bytes + addr + 16) : -1;
