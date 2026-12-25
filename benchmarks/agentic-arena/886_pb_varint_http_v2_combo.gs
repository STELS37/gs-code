import std/protobuf_wire
import std/http

// Arena v2 expansion (886_pb_varint_http_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  pb_fixed_payload_len(1) + pb_fixed_payload_len(5) + pb_varint_validate(a, 2, 3) + std_http_value_char(a) + std_http_descriptor_capacity(b) + a;
