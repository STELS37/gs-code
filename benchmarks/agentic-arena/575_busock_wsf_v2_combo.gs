import std/bindgen_unix_sock
import std/websocket_frame

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + WebSocket RFC 6455 guard.
fn solve(path_len:int, ws_len:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = busock_flags_safe(0) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (path_len + busock_max_path_len() + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
