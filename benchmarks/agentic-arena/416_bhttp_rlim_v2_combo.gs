import std/bindgen_http_json
import std/rate_limiter

// Pillar 5 ABI v2: HTTP/JSON binding contract + token bucket refill guard.
fn solve(req_len:int, tokens:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = bhttp_method_ok(9) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg && wb > 0) ? (bhttp_status_code(0) + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
