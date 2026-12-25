import std/grpc_length_prefix
import std/websocket_frame

// Cross-module: gRPC frame length + WebSocket RFC 6455 RSV/mask guard.
fn solve(grpc_len:int, ws_len:int) -> int =
  let pos = grpc_validate_frame(0, grpc_len, 256, 4096) == 0 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = grpc_validate_frame(2, grpc_len, 256, 4096) == -1 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (grpc_total_frame_bytes(grpc_len) + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
