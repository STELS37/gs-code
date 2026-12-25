import std/grpc_length_prefix

// gRPC 5-byte length-prefix positive + invalid compression flag guard.
fn solve(msg_len:int, avail_bytes:int) -> int =
  let pos = grpc_validate_frame(0, msg_len, avail_bytes, 4096) in
  let neg = grpc_validate_frame(2, msg_len, avail_bytes, 4096) in
  (pos == 0 && neg == -1) ? grpc_total_frame_bytes(msg_len) : -1;
