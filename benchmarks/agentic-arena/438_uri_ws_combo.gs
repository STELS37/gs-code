import std/uri
import std/websocket_frame

// Network/Protocol: URI byte safety bound + WebSocket RFC 6455 RSV/mask guard.
fn solve(max_uri:int, ws_len:int) -> int =
  let pos = std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = std_uri_byte_safe(92) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (max_uri + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
