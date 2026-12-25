import std/bindgen_wasm
import std/websocket_frame

// Pillar 5 ABI v2: WASM linear memory alignment + WebSocket RFC 6455 guard.
fn solve(mem_bytes:int, ws_len:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (mem_bytes + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
