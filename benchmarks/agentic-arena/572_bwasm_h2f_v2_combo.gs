import std/bindgen_wasm
import std/http2_frame

// Pillar 5 ABI v2: WASM linear memory alignment + HTTP/2 9-byte frame header.
fn solve(mem_bytes:int, h2_len:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (mem_bytes + h2_len + h2f_header_len()) : -1;
