import std/amqp_frame_hdr
import std/base64-url

// Arena v2 expansion (861_amqp_hdr_base64_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ak = amqp_validate(1, 1, a, 206, 24) == 0 && amqp_validate(8, 0, 0, 206, 8) == 0 && amqp_validate(8, 1, 0, 206, 8) == -4 in
  let bk = std_b64_encoded_len(b, 0) == 16 && std_b64_encoded_len(b, 1) == 16 && std_b64_max_in_bytes() == 1024 in
  (ak && bk) ? (a + b + amqp_hdr_len() + amqp_frame_end()) : -1;
