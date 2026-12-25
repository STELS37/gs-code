import std/ulid
import std/radius_hdr

// Arena v2 expansion (929_ulid_radius_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ulid_len_ok(a) + ulid_ts_chars() + ulid_rand_chars() + ulid_first_char_ok(b) + radius_code_ok(2) + a + b;
