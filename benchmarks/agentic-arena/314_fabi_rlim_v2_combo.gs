import std/frame-abi
import std/rate_limiter

// Pillar 5 ABI v2: Frame ABI v1 header + token bucket monotonic refill guard.
fn solve(tokens:int, cost:int) -> int =
  let pos = fabi_hdr_words() == 4 && fabi_version() == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, cost) == 10 in
  let neg = rlim_try_acquire(tokens, 20, 2, 100, 99, cost) == -2 in
  (pos && neg) ? (fabi_hdr_words() * 10 + 1 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
