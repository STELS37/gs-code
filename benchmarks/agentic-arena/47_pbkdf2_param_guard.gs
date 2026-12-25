import std/pbkdf2

fn solve(a:int, b:int) -> int =
  std_pbkdf2_params_ok(a, b) * std_pbkdf2_sha256_hash_len();
