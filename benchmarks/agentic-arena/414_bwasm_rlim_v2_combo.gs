import std/bindgen_wasm
import std/rate_limiter

// Pillar 5 ABI v2: WASM linear memory alignment + token bucket refill guard.
fn solve(mem_bytes:int, tokens:int) -> int =
  let pos = bwasm_mem_ok(mem_bytes) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = bwasm_mem_ok(100) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (mem_bytes + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
