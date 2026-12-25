import std/bindgen_wasm
import std/hmac

// Pillar 5 ABI v2: WASM linear memory alignment + HMAC-SHA256 constants.
fn solve(mem_bytes:int, bs:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (mem_bytes + bs + std_hmac_sha256_digest_size()) : -1;
