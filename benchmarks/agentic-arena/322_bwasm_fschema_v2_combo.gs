import std/bindgen_wasm
import std/frame_envelope_schema

// Pillar 5 Zero-MD: WASM linear memory alignment + GSE4 wire envelope budget.
fn solve(mem_bytes:int, payload:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && fschema_cap_mask_ok(7) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (mem_bytes + fschema_wire_bytes(payload, 8)) : -1;
