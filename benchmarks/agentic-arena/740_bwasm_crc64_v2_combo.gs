import std/bindgen_wasm
import std/crc64

// Pillar 5 ABI v2: WASM linear memory alignment + CRC-64 width/len guard.
fn solve(mem_bytes:int, msg_len:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (mem_bytes + 64 + msg_len) : -1;
