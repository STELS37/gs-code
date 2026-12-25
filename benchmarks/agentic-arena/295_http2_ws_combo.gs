import std/http2_frame
import std/websocket_frame

// Cross-module: HTTP/2 9-byte frame header + WebSocket RFC 6455 RSV/mask guard.
fn solve(h2_len:int, ws_len:int) -> int =
  let pos = h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = h2f_validate_header(20000, 0, 0, 1, 16384) == -1 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (h2_len + h2f_header_len() + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
