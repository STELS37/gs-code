import std/storage-ownership
import std/rate_limiter

// Storage: ownership refcount release guard + token bucket refill guard.
fn solve(refc:int, tokens:int) -> int =
  let pos = std_owner_can_release(refc) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = std_owner_can_release(0) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (refc + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
