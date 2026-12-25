import std/http1
import std/websocket_frame

// Protocol: HTTP/1.1 request limits + WebSocket RFC 6455 RSV/mask guard.
fn solve(max_rl:int, ws_len:int) -> int =
  let pos = std_http1_max_request_line() == max_rl && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (max_rl + std_http1_max_headers() + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
