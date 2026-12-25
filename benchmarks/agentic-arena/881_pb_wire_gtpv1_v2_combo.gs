import std/protobuf_wire
import std/gtpv1_hdr

// Arena v2 expansion (881_pb_wire_gtpv1_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  pb_encode_tag(a, 2) + pb_validate_tag(pb_encode_tag(a, 2)) + gtpv1_hdr_len(b) + gtpv1_validate(b, 255, 16, 32);
