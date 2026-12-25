import std/bindgen_http_json
import std/websocket_frame

// Pillar 5 ABI v2: HTTP/JSON binding contract + WebSocket RFC 6455 guard.
fn solve(req_len:int, ws_len:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = bhttp_method_ok(9) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
