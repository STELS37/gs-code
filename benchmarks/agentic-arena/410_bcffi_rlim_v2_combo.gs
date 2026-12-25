import std/bindgen_c_ffi
import std/rate_limiter

// Pillar 5 ABI v2: C FFI pointer alignment + token bucket refill guard.
fn solve(addr:int, tokens:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (addr + 16 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
