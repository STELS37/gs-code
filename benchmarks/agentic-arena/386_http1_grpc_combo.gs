import std/http1
import std/grpc_length_prefix

// Protocol: HTTP/1.1 request limits + gRPC 5-byte length-prefix frame guard.
fn solve(max_rl:int, grpc_len:int) -> int =
  let pos = std_http1_max_request_line() == max_rl && grpc_validate_frame(0, grpc_len, 256, 4096) == 0 in
  let neg = grpc_validate_frame(2, grpc_len, 256, 4096) == -1 in
  (pos && neg) ? (max_rl + std_http1_max_headers() + grpc_total_frame_bytes(grpc_len)) : -1;
