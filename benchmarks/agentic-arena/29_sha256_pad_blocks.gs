import std/sha256

fn solve(a:int, b:int) -> int =
  let padded = std_sha256_padded_bytes(a) in
  padded / std_sha256_block_bytes() + std_max(0, b);
