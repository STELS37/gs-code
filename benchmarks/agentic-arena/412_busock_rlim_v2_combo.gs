import std/bindgen_unix_sock
import std/rate_limiter

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + token bucket refill.
fn solve(path_len:int, tokens:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = busock_flags_safe(0) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (path_len + busock_max_path_len() + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
