import std/rate_limiter

// Zero-MD Pillar 5: token bucket refill + monotonic clock fail-closed witness.
fn solve(tokens:int, cost:int) -> int =
  let pos = rlim_try_acquire(tokens, 20, 2, 100, 102, cost) in
  let neg = rlim_try_acquire(tokens, 20, 2, 100, 99, cost) in
  (pos == 10 && neg == -2) ? rlim_refill_tokens(tokens, 20, 2, 2) : -1;
