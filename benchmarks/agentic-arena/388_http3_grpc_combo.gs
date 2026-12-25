import std/http3_frame
import std/grpc_length_prefix

// Protocol: HTTP/3 forbidden PRIORITY check + gRPC 5-byte length-prefix guard.
fn solve(h3_len:int, grpc_len:int) -> int =
  let pos = h3f_validate_frame(0, h3_len, false, 4096) == 0 && grpc_validate_frame(0, grpc_len, 256, 4096) == 0 in
  let neg = h3f_validate_frame(2, h3_len, false, 4096) == -1 && grpc_validate_frame(2, grpc_len, 256, 4096) == -1 in
  (pos && neg) ? (h3_len + 4096 + grpc_total_frame_bytes(grpc_len)) : -1;
