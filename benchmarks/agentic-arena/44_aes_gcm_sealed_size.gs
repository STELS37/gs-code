import std/aes-gcm

fn solve(a:int, b:int) -> int =
  std_gcm_sealed_bytes(a) + std_max(0, b) * std_gcm_tag_bytes();
