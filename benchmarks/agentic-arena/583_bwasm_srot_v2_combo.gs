import std/bindgen_wasm
import std/storage-rotate

// Pillar 5 ABI v2: WASM linear memory alignment + ring rotation wraparound.
fn solve(mem_bytes:int, cur:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 in
  let neg = bwasm_mem_ok(100) == 0 && std_srot_next_segment(cur, 0) == 0 in
  (pos && neg) ? (mem_bytes + std_srot_header_bytes()) : -1;
