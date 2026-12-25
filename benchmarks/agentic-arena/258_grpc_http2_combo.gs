import std/grpc_length_prefix
import std/http2_frame

// Cross-module: gRPC 5-byte length-prefix + HTTP/2 9-byte frame header guard.
fn solve(grpc_len:int, h2_len:int) -> int =
  let pos = grpc_validate_frame(0, grpc_len, 256, 4096) == 0 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = grpc_validate_frame(2, grpc_len, 256, 4096) == -1 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (grpc_total_frame_bytes(grpc_len) + h2_len + h2f_header_len()) : -1;
