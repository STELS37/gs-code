import std/hmac

fn solve(a:int, b:int) -> int =
  std_hmac_blocks_needed(a) * std_hmac_sha256_block_size() + std_max(0, b);
