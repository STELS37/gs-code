import std/bindgen_c_ffi
import std/hmac

// Pillar 5 ABI v2: C FFI pointer alignment + HMAC-SHA256 RFC 2104 constants.
fn solve(addr:int, bs:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 in
  (pos && neg) ? (addr + 16 + bs + std_hmac_sha256_digest_size()) : -1;
