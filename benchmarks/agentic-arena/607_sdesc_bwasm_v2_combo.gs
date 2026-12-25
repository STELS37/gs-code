import std/service_descriptor
import std/bindgen_wasm

// Pillar 5 Zero-MD: GSD4 service descriptor + WASM linear memory alignment.
fn solve(max_bytes:int, mem_bytes:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && bwasm_mem_ok(mem_bytes) == 1 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (max_bytes + mem_bytes) : -1;
