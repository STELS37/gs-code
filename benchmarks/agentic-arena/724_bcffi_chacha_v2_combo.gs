import std/bindgen_c_ffi
import std/chacha20

// Pillar 5 ABI v2: C FFI pointer alignment + RFC 8439 ChaCha20 param guard.
fn solve(addr:int, klen:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (addr + 16 + klen + std_chacha20_rounds()) : -1;
