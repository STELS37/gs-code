import std/service_descriptor
import std/websocket_frame

// Pillar 5 Zero-MD: GSD4 service descriptor + WebSocket RFC 6455 guard.
fn solve(max_bytes:int, ws_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (max_bytes + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
