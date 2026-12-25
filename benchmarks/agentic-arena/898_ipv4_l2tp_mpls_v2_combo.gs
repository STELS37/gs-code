import std/ipv4_hdr
import std/l2tp_hdr
import std/mpls_label

// Arena v2 expansion (898_ipv4_l2tp_mpls_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ip4_hdr_bytes(a) + l2tp_min_len(b) + l2tp_validate(b, 32) + mpls_validate_shim(131136);
