import std/math

// TOML bare key entry serialized byte length: key + " = " (3) + val + "\n" (1).
fn solve(key_len:int, val_len:int) -> int =
  std_max(0, key_len) + 3 + std_max(0, val_len) + 1;
