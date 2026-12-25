import std/dotenv_strict
import std/geneve_hdr

// Arena v2 expansion (973_dotenv_geneve_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  dotenv_max_line() + geneve_hdr_len(a) + a + b;
