import std/rate_limiter
import std/frame_envelope_schema

// Storage: token bucket refill guard + GSE4 wire envelope budget.
fn solve(tokens:int, payload:int) -> int =
  let pos = rlim_try_acquire(tokens, 20, 2, 100, 102, 4) == 10 && fschema_cap_mask_ok(7) == 1 in
  let neg = rlim_try_acquire(tokens, 20, 2, 100, 99, 4) == -2 && fschema_cap_mask_ok(999999) == 0 in
  (pos && neg) ? (rlim_refill_tokens(tokens, 20, 2, 2) + fschema_wire_bytes(payload, 8)) : -1;
