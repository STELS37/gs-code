import std/bindgen_wasm

// Zero-MD Pillar 5: WASM linear memory page alignment + region offset invariant.
fn solve(mem_bytes:int, total_bytes:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && bwasm_total_bytes() == total_bytes in
  let neg = bwasm_mem_ok(1000) == 0 in
  (pos && neg) ? (bwasm_auth_offset() + total_bytes) : -1;
