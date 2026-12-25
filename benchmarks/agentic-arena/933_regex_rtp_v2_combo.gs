import std/regex
import std/rtp_hdr

// Arena v2 expansion (933_regex_rtp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_regex_max_states() + rtp_hdr_len(a) + a + b;
