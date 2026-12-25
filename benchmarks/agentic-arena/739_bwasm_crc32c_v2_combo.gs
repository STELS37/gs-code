import std/bindgen_wasm
import std/crc32c

// Pillar 5 ABI v2: WASM linear memory alignment + CRC-32C Castagnoli KAT.
fn solve(mem_bytes:int, crc:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (mem_bytes + std_crc32c_step_bit(crc) + 1) : -1;
