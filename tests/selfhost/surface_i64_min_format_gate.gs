/// Negative-domain single decimal digit step with exact INT64_MIN/INT64_MAX overflow guard.
/// Returns packed state (acc in high or reject=-1) via pure arithmetic on digit value d in 0..9.
fn sim_step_ok(acc:int, d:int, is_neg:bool) -> bool
  = let last = is_neg ? 8 : 7 in
    d >= 0 && d <= 9 && !(acc < -922337203685477580 || (acc == -922337203685477580 && d > last));

/// Formats one signed decimal digit by negating only the bounded remainder v % 10.
fn sim_last_digit(v:int) -> int
  = let r = v % 10 in r < 0 ? 0 - r : r;

/// Verifies exact negative-domain acceptance/rejection and bounded-remainder digit formatting for i64 extrema.
fn sim_run() -> int
  = let i64_min = (-9223372036854775807-1) in
    let i64_max = 9223372036854775807 in
    let prefix = -922337203685477580 in
    sim_step_ok(prefix, 8, true) &&
    !sim_step_ok(prefix, 9, true) &&
    sim_step_ok(prefix, 7, false) &&
    !sim_step_ok(prefix, 8, false) &&
    !sim_step_ok(prefix - 1, 0, true) &&
    !sim_step_ok(prefix - 1, 0, false) &&
    sim_last_digit(i64_min) == 8 &&
    sim_last_digit(i64_min / 10) == 0 &&
    sim_last_digit(i64_max) == 7 &&
    sim_last_digit(0) == 0 &&
    sim_last_digit(-42) == 2 &&
    (prefix * 10 - 8) == i64_min &&
    (0 - (prefix * 10 - 7)) == i64_max ? 0 : 1;

/// CLI entrypoint exiting 0 iff all signed i64 literal boundary checks pass.
effect(exit_group)
fn main(argc_dummy:int) -> int = sys_exit(sim_run());
