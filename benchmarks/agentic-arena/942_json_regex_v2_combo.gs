import std/json
import std/regex

// Arena v2 expansion (942_json_regex_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_json_ws(a) + std_regex_max_states() + a + b;
