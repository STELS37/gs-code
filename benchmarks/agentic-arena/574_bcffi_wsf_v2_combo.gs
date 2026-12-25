import std/bindgen_c_ffi
import std/websocket_frame

// Pillar 5 ABI v2: C FFI pointer alignment + WebSocket RFC 6455 guard.
fn solve(addr:int, ws_len:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && wsf_validate_header(1, 0, 1, 1, ws_len, true, 4096) == 0 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && wsf_validate_header(1, 1, 1, 1, ws_len, true, 4096) == -1 in
  (pos && neg) ? (addr + 16 + wsf_wire_header_len(ws_len, 1) + ws_len) : -1;
