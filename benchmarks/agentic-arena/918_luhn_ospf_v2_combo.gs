import std/luhn
import std/ospf_hdr

// Arena v2 expansion (918_luhn_ospf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  luhn_is_digit(b) + luhn_len_ok(a) + ospf_hdr_len() + ospf_validate(2, 2, 24, 1, 64) + a + b;
