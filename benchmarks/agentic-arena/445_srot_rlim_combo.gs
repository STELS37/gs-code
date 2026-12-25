import std/storage-rotate
import std/rate_limiter

// Storage: ring rotation wraparound invariant + token bucket refill guard.
fn solve(cur:int, tokens:int) -> int =
  let pos = std_srot_min_segments() == 2 && std_srot_next_segment(cur, 2) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = std_srot_next_segment(cur, 0) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (std_srot_header_bytes() + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
