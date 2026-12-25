import std/bindgen_http_json
import std/sha512

// Pillar 5 ABI v2: HTTP/JSON binding contract + SHA-512 block geometry.
fn solve(req_len:int, blk:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_sha512_block_len() == blk in
  let neg = bhttp_method_ok(9) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + blk + std_sha512_digest_len()) : -1;
