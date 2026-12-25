import std/json_patch
import std/murmur3

// Arena v2 expansion (913_jpatch_murmur3_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  jpatch_op_requires_value(a) + jpatch_op_requires_from(4) + jpatch_op_valid(a) + jpatch_count_ok(b) + murmur3_len_ok(b) + a + b;
