import std/sqlite_ro_header
import std/rate_limiter

// Storage: SQLite3 read-only header validation + token bucket refill guard.
fn solve(page_size:int, tokens:int) -> int =
  let pos = sqhdr_page_size_ok(page_size) == 1 && sqhdr_format_ok(1, 1) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = sqhdr_page_size_ok(1000) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (page_size + sqhdr_size_bytes() + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
