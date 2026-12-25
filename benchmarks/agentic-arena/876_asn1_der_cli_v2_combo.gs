import std/asn1_der
import std/cli

// Arena v2 expansion (876_asn1_der_cli_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_cli_max_argc() == b && std_asn1_der_is_constructed(a) == 0 && std_asn1_der_len_is_short(127) == 1 in
  ok ? (a + b + std_cli_ok() + std_cli_err_unknown()) : -1;
