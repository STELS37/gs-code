import std/char-class
import std/crc32_ieee
import std/grpc_length_prefix

// Arena v2 expansion (859_grpc_crc32_cc_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = grpc_default_max_msg() == 4194304 && crc32_ieee_len_ok(b) == 1 && std_cc_is_digit(b) == 1 in
  ok ? (a + b + 5) : -1;
