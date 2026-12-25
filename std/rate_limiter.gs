// std/rate_limiter.gs — Deterministic Integer Token-Bucket Rate Limiter (Pure-GS)
// Zero-float, monotonic clock guard, burst cap clamping, fail-closed on clock regression.

fn rlim_ok() -> int = 0;
fn rlim_err_limited() -> int = -1;
fn rlim_err_clock() -> int = -2;
fn rlim_err_cost() -> int = -3;

fn rlim_refill_tokens(tokens: int, cap: int, rate_per_sec: int, elapsed_sec: int) -> int =
  elapsed_sec < 0 ? -1 :
  let added = elapsed_sec * rate_per_sec in
  let total = tokens + added in
  total > cap ? cap : total;

fn rlim_try_acquire(tokens: int, cap: int, rate_per_sec: int,
                    last_ts: int, now_ts: int, cost: int) -> int =
  cost <= 0 || cost > cap ? rlim_err_cost() :
  (now_ts < last_ts ? rlim_err_clock() :
  let avail = rlim_refill_tokens(tokens, cap, rate_per_sec, now_ts - last_ts) in
  avail < cost ? rlim_err_limited() : avail - cost);
