import std/hkdf

fn solve(a:int, b:int) -> int =
  std_hkdf_okm_len_ok(a) * std_hkdf_sha256_hash_len() + std_min(std_max(0, b), std_hkdf_sha256_max_okm_len());
