import std/sha256-protocol
import std/totp

// Arena v2 milestone (993_sha256p_totp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_sha256p_region_words() + std_totp_min_secret_len() + a + b;
