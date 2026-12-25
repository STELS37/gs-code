import std/stateful_cap_token
import std/rate_limiter

// Security FSM: capability attenuation + token bucket monotonic refill guard.
fn solve(parent_cap:int, tokens:int) -> int =
  let pos = scap_attenuate_ok(parent_cap, 3, 100, 90) == 0 && rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 in
  let neg = scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 && rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 in
  (pos && neg) ? (parent_cap + 3 + rlim_refill_tokens(tokens, 20, 2, 2)) : -1;
