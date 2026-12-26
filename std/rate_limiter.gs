// std/rate_limiter.gs — Deterministic Integer Token-Bucket Rate Limiter (Pure-GS)
// Zero-float, monotonic clock guard, burst cap clamping, fail-closed on clock regression.

import "std/hdr_status.gs"
/// [rate limiter] rlim refill tokens. Params: (tokens, cap, rate_per_sec, elapsed_sec). Returns: int (negative/non-zero signals contract error).
fn rlim_refill_tokens(tokens: int, cap: int, rate_per_sec: int, elapsed_sec: int) -> int =
  elapsed_sec < 0 ? -1 :
  let added = elapsed_sec * rate_per_sec in
  let total = tokens + added in
  total > cap ? cap : total;

/// [rate limiter] rlim try acquire. Params: (tokens, cap, rate_per_sec, last_ts, now_ts, cost). Returns: int (negative/non-zero signals contract error).
fn rlim_try_acquire(tokens: int, cap: int, rate_per_sec: int, last_ts: int, now_ts: int, cost: int) -> int =
  cost <= 0 || cost > cap ? gs_hdr_err3() :
  (now_ts < last_ts ? gs_hdr_err2() :
  let avail = rlim_refill_tokens(tokens, cap, rate_per_sec, now_ts - last_ts) in
  avail < cost ? gs_hdr_err1() : avail - cost);
