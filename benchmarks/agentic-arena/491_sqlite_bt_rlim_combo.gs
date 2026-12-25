import std/sqlite_ro_btree
import std/rate_limiter

// Storage: SQLite3 B-tree leaf table header + token bucket refill guard.
fn solve(pt:int, tokens:int) -> int =
  let pos = sqbt_page_type_ok(pt) == 1 && sqbt_layout_ok(pt, 10, 512, 4096) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = sqbt_page_type_ok(99) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (sqbt_hdr_bytes(pt) + 4096 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
