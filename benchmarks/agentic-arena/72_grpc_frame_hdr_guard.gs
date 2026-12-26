import std/grpc_length_prefix

// gRPC 5-byte length-prefixed frame positive + fail-closed compression flag guard.
fn solve(msg_len:int, avail:int) -> int =
  let pos = grpc_validate(1, msg_len, avail) in
  let neg = grpc_validate(2, msg_len, avail) in
  (pos == 0 && neg == -1) ? (grpc_hdr_len() + msg_len) : -1;
