import std/websocket_frame
import std/http-response

// Network: WebSocket RFC 6455 RSV/mask guard + HTTP status 2xx/404 guard.
fn solve(ws_len:int, ok_st:int) -> int =
  let pos = wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 && std_http_resp_is_success(ok_st) == 1 in
  let neg = wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (wsf_wire_header_len(ws_len, 1) + ws_len + ok_st) : -1;
