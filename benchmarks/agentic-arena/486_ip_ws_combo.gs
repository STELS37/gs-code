import std/ip
import std/websocket_frame

// Network: IPv4 CIDR prefix/octet check + WebSocket RFC 6455 RSV/mask guard.
fn solve(prefix:int, ws_len:int) -> int =
  let pos = std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = std_ip_cidr_prefix_ok(33) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (prefix + 1 + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
