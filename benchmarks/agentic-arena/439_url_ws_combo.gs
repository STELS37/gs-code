import std/url
import std/websocket_frame

// Network/Protocol: URL max port & CRLF rejection + WebSocket RFC 6455 guard.
fn solve(max_p:int, ws_len:int) -> int =
  let pos = std_url_max_port() == max_p && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (max_p + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
