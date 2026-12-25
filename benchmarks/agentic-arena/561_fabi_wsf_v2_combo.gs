import std/frame-abi
import std/websocket_frame

// Pillar 5 ABI v2: Frame ABI v1 header + WebSocket RFC 6455 RSV/mask guard.
fn solve(hdr_words:int, ws_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = fabi_err_bad_version() == 2 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (hdr_words * 10 + 1 + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
