import std/sqlite_ro_schema
import std/rate_limiter

// Storage: SQLite3 sqlite_schema 5-column row guard + token bucket refill.
fn solve(ncols:int, tokens:int) -> int =
  let pos = sqls_validate_entry(ncols, 1, 12, 2, 100) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = sqls_validate_entry(ncols, 3, 12, 2, 100) == -3 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (ncols + 2 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
