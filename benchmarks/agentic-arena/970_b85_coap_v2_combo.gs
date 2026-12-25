import std/base85
import std/coap_hdr

// Arena v2 expansion (970_b85_coap_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b85_max_in() + coap_hdr_min_len() + a + b;
