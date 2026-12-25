import std/bindgen_c_ffi
import std/sha512

// Pillar 5 ABI v2: C FFI pointer alignment + SHA-512 block/digest geometry.
fn solve(addr:int, blk:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_sha512_block_len() == blk in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (addr + 16 + blk + std_sha512_digest_len()) : -1;
