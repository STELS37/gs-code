import std/protobuf_wire
import std/gtpv1_hdr
import std/icmpv6_header
import std/ikev2_hdr

// Arena v2 expansion (890_p1_ten_mod_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  pb_encode_tag(a, 1) + pb_validate_tag(pb_encode_tag(a, 1)) + gtpv1_hdr_len(b) + gtpv1_validate(b, 255, 8, 24) + icmp6_validate_header(128, 0, b, 64, 1280) + ikev2_hdr_len() + ikev2_validate(32, 35, 28, b) + b;
