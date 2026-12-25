import std/regex_nfa
import std/sha1

// Arena v2 milestone (977_rnfa_sha1_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  rnfa_max_states() + std_sha1_block_bytes() + a + b;
