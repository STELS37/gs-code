import std/service_descriptor
import std/bindgen_wasm

// Cross-module: GSD4 service descriptor + WASM linear memory page alignment.
fn solve(mem_bytes:int, ops:int) -> int =
  let pos = sdesc_validate(1, ops, 7, 32, 32, 1000, 255) == 0 && bwasm_mem_ok(mem_bytes) == 1 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (mem_bytes + ops) : -1;
