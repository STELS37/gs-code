import std/amqp_frame_hdr
import std/grpc_length_prefix

// Arena v2 expansion (867_amqp_grpc_dual_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ak = amqp_validate(3, 2, a, 206, 40) == 0 && amqp_validate(3, 2, a, 0, 40) == -3 in
  let gk = grpc_hdr_len() == b && grpc_default_max_msg() == 4194304 in
  (ak && gk) ? (a + b + amqp_hdr_len() + amqp_frame_end()) : -1;
