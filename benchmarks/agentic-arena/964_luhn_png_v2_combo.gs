import std/luhn
import std/png-decode

// Arena v2 expansion (964_luhn_png_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  luhn_min_len() + std_png_dec_status_ok() + a + b;
