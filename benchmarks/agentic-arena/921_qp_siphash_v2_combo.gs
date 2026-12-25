import std/quoted_printable
import std/siphash24

// Arena v2 expansion (921_qp_siphash_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  qp_is_upper_hex(a) + qp_len_ok(b) + siphash_key_ok(b) + siphash_contract_ok(b, a) + a + b;
