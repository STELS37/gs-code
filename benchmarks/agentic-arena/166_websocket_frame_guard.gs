import std/websocket_frame

// RFC 6455 WebSocket header positive + nonzero RSV fail-closed guard.
fn solve(payload_len:int, masked:int) -> int =
  let pos = wsf_validate_header(1, 0, 1, masked, payload_len, true, 4096) in
  let neg = wsf_validate_header(1, 1, 1, masked, payload_len, true, 4096) in
  (pos == 0 && neg == -1) ? (wsf_wire_header_len(payload_len, masked) + payload_len) : -1;
