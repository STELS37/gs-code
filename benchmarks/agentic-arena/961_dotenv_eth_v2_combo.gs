import std/dotenv_strict
import std/eth_hdr

// Arena v2 expansion (961_dotenv_eth_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  dotenv_max_line() + eth_hdr_len() + a + b;
