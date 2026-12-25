import std/idl_emitter
import std/bindgen_wasm

// Pillar 5 Zero-MD: IDL target mask allowlist + WASM linear memory alignment.
fn solve(full_mask:int, mem_bytes:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && bwasm_mem_ok(mem_bytes) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (full_mask + mem_bytes) : -1;
