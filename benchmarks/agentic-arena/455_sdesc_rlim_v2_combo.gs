import std/service_descriptor
import std/rate_limiter

// Pillar 5 Zero-MD: GSD4 service descriptor + token bucket refill guard.
fn solve(max_bytes:int, tokens:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (max_bytes + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
