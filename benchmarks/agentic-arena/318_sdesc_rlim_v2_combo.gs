import std/service_descriptor
import std/rate_limiter

// Pillar 5 Zero-MD: GSD4 service descriptor + token bucket rate limiter guard.
fn solve(tokens:int, cost:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, 1000, 255) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, cost) == 10 in
  let neg = rlim_try_acquire(tokens, 20, 2, 100, 99, cost) == -2 in
  (pos && neg) ? (1000 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
