import std/bindgen_wasm
import std/scram

// Pillar 5 ABI v2: WASM linear memory alignment + SCRAM phase FSM.
fn solve(mem_bytes:int, proof_ph:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_scram_phase_proof() == proof_ph && std_scram_scratch_words() > 0 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (mem_bytes + proof_ph) : -1;
