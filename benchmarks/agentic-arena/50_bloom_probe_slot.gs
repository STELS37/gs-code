import std/bloom

fn solve(a:int, b:int) -> int =
  std_bloom_byte_size(a) + std_bloom_probe_index(a, b, 3, 256);
