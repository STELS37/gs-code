import std/x25519

fn solve(a:int, b:int) -> int =
  let valid = (a == std_x25519_mode_scalarmult() || a == std_x25519_mode_base()) ? 1 : 0 in
  valid * std_x25519_key_bytes() + std_max(0, b);
