import std/wal_frame
import std/rate_limiter

// Cross-module: WAL monotonic seq + rate-limiter token budget witness.
fn solve(tokens:int, cost:int) -> int =
  let wpos = wal_validate_header(wal_magic(), 1, 1, 9, tokens, 64, 7, 7) == 0 in
  let rpos = rlim_try_acquire(tokens, 20, 2, 100, 102, cost) == 10 in
  let rneg = rlim_try_acquire(tokens, 20, 2, 100, 99, cost) == -2 in
  (wpos && rpos && rneg) ? (tokens + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
