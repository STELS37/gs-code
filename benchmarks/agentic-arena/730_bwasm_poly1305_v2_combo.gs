import std/bindgen_wasm
import std/poly1305

// Pillar 5 ABI v2: WASM linear memory alignment + Poly1305 tag guard.
fn solve(mem_bytes:int, klen:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = bwasm_mem_ok(100) == 0 && std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (mem_bytes + klen + 16) : -1;
