import std/bindgen_wasm
import std/wal_frame

// Pillar 5 ABI v2: WASM linear memory alignment + WAL1 monotonic seq/CRC.
fn solve(mem_bytes:int, seq:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (mem_bytes + seq + 256) : -1;
