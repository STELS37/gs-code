import std/bindgen_wasm
import std/keccak

// Pillar 5 ABI v2: WASM linear memory alignment + Keccak-f[1600] state.
fn solve(mem_bytes:int, words:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = bwasm_mem_ok(100) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (mem_bytes + words + std_keccak_rounds()) : -1;
