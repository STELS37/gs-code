import std/quoted_printable
import std/url_query

// Arena v2 expansion (926_qp_urlq_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  qp_is_upper_hex(a) + urlq_hex_val(a) + urlq_pairs_ok(b) + qp_len_ok(b) + a + b;
