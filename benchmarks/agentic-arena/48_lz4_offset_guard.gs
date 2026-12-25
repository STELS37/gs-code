import std/lz4

fn solve(a:int, b:int) -> int =
  std_lz4_offset_ok(a, b) * std_lz4_min_match();
