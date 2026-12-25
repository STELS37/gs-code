import std/bindgen_wasm
import std/adler32

// Pillar 5 ABI v2: WASM linear memory alignment + Adler-32 modulus.
fn solve(mem_bytes:int, mod_val:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && std_adler32_mod() == mod_val && std_adler32_init() == 1 in
  let neg = bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (mem_bytes + mod_val + std_adler32_init()) : -1;
