import std/crc32c

fn solve(a:int, b:int) -> int =
  std_crc32c_step_bit(a) + std_max(0, b);
