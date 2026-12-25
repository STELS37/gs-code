import std/bindgen_wasm
import std/chacha20

// Pillar 5 ABI v2: WASM linear memory alignment + ChaCha20 param guard.
fn solve(mem_bytes:int, klen:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (mem_bytes + klen + std_chacha20_rounds()) : -1;
