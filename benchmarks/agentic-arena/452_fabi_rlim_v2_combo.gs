import std/frame-abi
import std/rate_limiter

// Pillar 5 ABI v2: Frame ABI v1 header + token bucket refill guard.
fn solve(hdr_words:int, tokens:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = fabi_err_bad_version() == 2 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (hdr_words * 10 + 1 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
