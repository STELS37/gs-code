import std/math

// Pure-scalar RFC 2104 HMAC-SHA256 block-count check (mirrors std/hmac + std/sha256:
// block_size=64, padded_bytes=((max(0,a)+72)/64)*64)
fn solve(a:int, b:int) -> int =
  let blocks = (std_max(0, a) + 72) / 64 in
  blocks * 64 + std_max(0, b);
