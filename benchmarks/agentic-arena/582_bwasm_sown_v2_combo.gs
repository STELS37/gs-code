import std/bindgen_wasm
import std/storage-ownership

// Pillar 5 ABI v2: WASM linear memory alignment + storage ownership release.
fn solve(mem_bytes:int, refc:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_owner_can_release(refc) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && std_owner_can_release(0) == 0 in
  (pos && neg) ? (mem_bytes + refc) : -1;
