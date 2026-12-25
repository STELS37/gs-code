import std/bindgen_c_ffi
import std/adler32

// Pillar 5 ABI v2: C FFI pointer alignment + Adler-32 RFC 1950 modulus.
fn solve(addr:int, mod_val:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (addr + 16 + mod_val + std_adler32_init()) : -1;
