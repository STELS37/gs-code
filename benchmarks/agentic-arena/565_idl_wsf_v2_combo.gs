import std/idl_emitter
import std/websocket_frame

// Pillar 5 Zero-MD: IDL target mask allowlist + WebSocket RFC 6455 guard.
fn solve(full_mask:int, ws_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = idl_target_mask_ok(16) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (full_mask + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
