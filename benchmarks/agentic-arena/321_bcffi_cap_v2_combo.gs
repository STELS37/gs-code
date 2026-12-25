import std/bindgen_c_ffi
import std/stateful_cap_token

// Pillar 5 Zero-MD: C FFI pointer alignment + capability token attenuation.
fn solve(addr:int, parent_cap:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && scap_attenuate_ok(parent_cap, 3, 100, 90) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (addr + 16 + parent_cap) : -1;
