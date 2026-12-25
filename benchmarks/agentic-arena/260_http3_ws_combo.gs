import std/http3_frame
import std/websocket_frame

// Cross-module: HTTP/3 forbidden PRIORITY check + WebSocket header/payload budget.
fn solve(h3_len:int, ws_len:int) -> int =
  let pos = h3f_validate_frame(0, h3_len, false, 4096) == 0 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = h3f_validate_frame(2, h3_len, false, 4096) == -1 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (h3_len + 4096 + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
