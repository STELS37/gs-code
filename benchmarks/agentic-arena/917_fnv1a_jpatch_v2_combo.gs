import std/fnv1a
import std/json_patch

// Arena v2 expansion (917_fnv1a_jpatch_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  fnv1a_len_ok(b) + jpatch_op_requires_from(a) + jpatch_op_valid(a) + jpatch_count_ok(b) + a + b;
