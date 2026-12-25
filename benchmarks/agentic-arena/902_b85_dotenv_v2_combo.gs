import std/base85
import std/dotenv_strict

// Arena v2 expansion (902_b85_dotenv_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b85_char_ok(b) + b85_digit(b) + b85_len_ok(a) + dotenv_key_start_ok(a) + dotenv_key_char_ok(95) + a;
