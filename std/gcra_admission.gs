// std/gcra_admission.gs — Pure-GS Zero-Libc GCRA Priority-Lane Admission Control
// Reuses integer zero-float rate-limiting semantics compatible with std/rate_limiter.gs.
// Priority lanes:
//   lane == 0: P0 / contract-bump bypass (never starved by bulk refactor backpressure)
//   lane == 1: bulk / smoothed refactor lane (strict GCRA TAT pacing + burst offset)
// Status codes:
//   0 = ADMIT, 1 = THROTTLED (backpressure), 2 = CLOCK_REGRESSION, 3 = INVALID_PARAM

/// [gcra admission] gcra lane p0 bypass. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_lane_p0_bypass() -> int = 0;
/// [gcra admission] gcra lane bulk. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_lane_bulk() -> int = 1;

/// [gcra admission] gcra admit code. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_admit_code() -> int = 0;
/// [gcra admission] gcra throttled code. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_throttled_code() -> int = 1;
/// [gcra admission] gcra clock err code. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_clock_err_code() -> int = 2;
/// [gcra admission] gcra invalid code. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_invalid_code() -> int = 3;

/// [gcra admission] gcra max. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn gcra_max(a: int, b: int) -> int = a >= b ? a : b;

// Compute next Theoretical Arrival Time (TAT) after admitting a request.
/// [gcra admission] gcra next tat. Params: (tat, now_ns, emission_interval). Returns: int (negative/non-zero signals contract error).
fn gcra_next_tat(tat: int, now_ns: int, emission_interval: int) -> int =
  let base = gcra_max(tat, now_ns) in
  base + emission_interval;

// Core GCRA conformance check (RFC-style single-bucket virtual scheduling).
/// [gcra admission] gcra check. Params: (tat, now_ns, emission_interval, burst_offset). Returns: int (negative/non-zero signals contract error).
fn gcra_check(tat: int, now_ns: int, emission_interval: int, burst_offset: int) -> int =
  (tat < 0 || now_ns < 0 || emission_interval <= 0 || burst_offset < 0) ? 3 :
  (now_ns < (tat - burst_offset - emission_interval * 1024) ? 2 :
   (let allow_at = tat - burst_offset in
    now_ns < allow_at ? 1 : 0));

// Exact wait time (in same clock unit as now_ns) before next bulk request is admissible.
/// [gcra admission] gcra retry after. Params: (tat, now_ns, emission_interval, burst_offset). Returns: int (negative/non-zero signals contract error).
fn gcra_retry_after(tat: int, now_ns: int, emission_interval: int, burst_offset: int) -> int =
  (tat < 0 || now_ns < 0 || emission_interval <= 0 || burst_offset < 0) ? -1 :
  (let allow_at = tat - burst_offset in
   now_ns < allow_at ? (allow_at - now_ns) : 0);

// Priority-lane admission decision:
//   lane 0 (contract-bump / P0): bypasses bulk saturation, still validates clock/params.
//   lane 1 (bulk refactor): enforces GCRA TAT pacing with burst tolerance.
//   any other lane: fail-closed INVALID_PARAM (3).
/// [gcra admission] gcra admit lane. Params: (lane, tat, now_ns, emission_interval, burst_offset). Returns: int (negative/non-zero signals contract error).
fn gcra_admit_lane(lane: int, tat: int, now_ns: int, emission_interval: int, burst_offset: int) -> int =
  (now_ns < 0 || emission_interval <= 0 || burst_offset < 0 || tat < 0) ? 3 :
  (lane == 0 ? 0 :
   (lane == 1 ? gcra_check(tat, now_ns, emission_interval, burst_offset) : 3));

// Hybrid Token-Bucket + priority-lane step matching std/rate_limiter.gs semantics.
// Returns remaining tokens (>= 0) on admit, -1 throttled, -2 clock regression, -3 invalid.
/// [gcra admission] gcra bucket admit. Params: (lane, tokens, cap, rate_per_sec, last_ts, now_ts, cost). Returns: int (negative/non-zero signals contract error).
fn gcra_bucket_admit(lane: int, tokens: int, cap: int, rate_per_sec: int, last_ts: int, now_ts: int, cost: int) -> int =
  (cap <= 0 || rate_per_sec <= 0 || cost <= 0 || cost > cap || tokens < 0) ? -3 :
  (now_ts < last_ts ? -2 :
   (lane == 0 ? (tokens >= cost ? tokens - cost : 0) :
    (lane == 1 ?
      (let added = (now_ts - last_ts) * rate_per_sec in
       let avail = (tokens + added) > cap ? cap : (tokens + added) in
       avail < cost ? -1 : avail - cost) : -3)));

// Deterministic self-test covering P0 bypass, bulk smoothing, burst, retry-after & fail-closed guards.
/// [gcra admission] gcra selftest. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gcra_selftest() -> int =
  (gcra_admit_lane(0, 10000, 100, 10, 20) == 0 &&
   gcra_admit_lane(1, 10000, 100, 10, 20) == 1 &&
   gcra_admit_lane(1, 120, 100, 10, 20) == 0 &&
   gcra_retry_after(150, 100, 10, 20) == 30 &&
   gcra_retry_after(110, 100, 10, 20) == 0 &&
   gcra_next_tat(100, 120, 10) == 130 &&
   gcra_next_tat(150, 120, 10) == 160 &&
   gcra_admit_lane(2, 100, 100, 10, 20) == 3 &&
   gcra_admit_lane(1, 100, -1, 10, 20) == 3 &&
   gcra_bucket_admit(0, 0, 10, 2, 100, 100, 1) == 0 &&
   gcra_bucket_admit(1, 0, 10, 2, 100, 100, 1) == -1 &&
   gcra_bucket_admit(1, 0, 10, 2, 100, 101, 1) == 1 &&
   gcra_bucket_admit(1, 5, 10, 2, 105, 100, 1) == -2) ? 0 : 1;

/// [gcra admission] main. Params: (none). Returns: int (negative/non-zero signals contract error).
fn main() -> int = gcra_selftest();
