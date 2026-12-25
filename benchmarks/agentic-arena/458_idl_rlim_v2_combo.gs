import std/idl_emitter
import std/rate_limiter

// Pillar 5 Zero-MD: IDL target mask allowlist + token bucket refill guard.
fn solve(full_mask:int, tokens:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = idl_target_mask_ok(16) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (full_mask + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
