import std/bindgen_c_ffi
import std/poly1305

// Pillar 5 ABI v2: C FFI pointer alignment + RFC 8439 Poly1305 tag guard.
fn solve(addr:int, klen:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (addr + 16 + klen + 16) : -1;
