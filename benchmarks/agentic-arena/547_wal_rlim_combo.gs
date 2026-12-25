import std/wal_frame
import std/rate_limiter

// Storage: WAL1 monotonic seq/CRC guard + token bucket refill guard.
fn solve(seq:int, tokens:int) -> int =
  let pos = wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (seq + 256 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
