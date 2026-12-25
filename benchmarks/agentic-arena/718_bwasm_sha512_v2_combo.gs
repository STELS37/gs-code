import std/bindgen_wasm
import std/sha512

// Pillar 5 ABI v2: WASM linear memory alignment + SHA-512 block geometry.
fn solve(mem_bytes:int, blk:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_sha512_block_len() == blk in
  let neg = bwasm_mem_ok(100) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (mem_bytes + blk + std_sha512_digest_len()) : -1;
