import std/fletcher32
import std/fnv1a
import std/json_patch
import std/murmur3

// Arena v2 expansion (920_math_clean_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  fletcher32_len_ok(a) + fnv1a_len_ok(b) + jpatch_op_valid(3) + murmur3_len_ok(b) + a + b;
