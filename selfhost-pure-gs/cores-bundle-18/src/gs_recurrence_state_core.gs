// Pure-GS extraction of decision/validation/bounds/dispatch logic from
// /srv/projects/gs-code/src/native-recurrence-state.mjs (lines 1-401).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn budget_limit(sub: int) -> int =
  sub == 0 ? 100000 :
  sub == 1 ? 20000 :
  sub == 2 ? 200000 : -1;

fn budget_check(sub: int, work: int) -> int =
  work < 0 ? 0 :
  (budget_limit(sub) < 0 ? 0 : (work <= budget_limit(sub) ? 1 : 0));

fn affine_row_valid(sub: int, degree: int, state_slot: int, index_degree: int, exp: int) -> int =
  sub == 0 ? ((degree >= 0 && degree <= 32) ? (state_slot < 0 ? 1 : ((index_degree == 0 && exp == 1) ? 1 : 0)) : 0) :
  sub == 1 ? ((degree >= 0 && degree <= 32) ? 1 : 0) :
  sub == 2 ? (state_slot < 0 ? 1 : ((index_degree == 0 && exp == 1) ? 1 : 0)) : -1;

fn lifted_observable_check(sub: int, obs_len: int, total_degree: int) -> int =
  sub == 0 ? ((obs_len >= 0 && obs_len < 128 && total_degree >= 0 && total_degree <= 32) ? 1 : 0) :
  sub == 1 ? ((obs_len >= 0 && obs_len < 128) ? 1 : 0) :
  sub == 2 ? ((total_degree >= 0 && total_degree <= 32) ? 1 : 0) : -1;

fn state_power_period(sub: int, rows_len: int, cycle_len: int, sign: int, power: int) -> int =
  sub == 0 ? ((rows_len >= 0 && rows_len <= 64) ? 1 : 0) :
  sub == 1 ? (cycle_len <= 0 ? 0 : (sign == -1 ? cycle_len * 2 : (sign == 1 ? cycle_len : 0))) :
  sub == 2 ? ((power >= 1 && power <= 16) ? 1 : 0) : -1;

fn nilpotent_depth_step(sub: int, mark: int, diag_val: int, child_depth: int) -> int =
  sub == 0 ? (
    mark == 1 ? -1 :
    mark == 2 ? child_depth :
    mark == 0 ? (diag_val == 1 ? (child_depth < 0 ? child_depth : child_depth + 1) : -2) : -3
  ) :
  sub == 1 ? (diag_val == 1 ? 1 : 0) : -1;

fn counted_fold_gate(sub: int, req_len: int, param_len: int, p1_is_int: int, p2_is_int: int, invokes: int, reads_value: int) -> int =
  sub == 0 ? ((req_len == 0 && param_len >= 3 && p1_is_int == 1 && p2_is_int == 1 && invokes == 0 && reads_value == 0) ? 1 : 0) : -1;

fn execute_dispatch(sub: int, count: int, transient: int, period: int, nilpotent_depth: int, has_plan: int) -> int =
  sub == 0 ? (
    count <= 0 ? 0 :
    (period > 0 && count >= transient) ? 1 :
    (nilpotent_depth >= 0) ? 2 :
    (has_plan == 1) ? 3 : -1
  ) : -1;

fn finite_binomial_steps(sub: int, nilpotent_depth: int, count: int) -> int =
  sub == 0 ? (
    (count <= 0 || nilpotent_depth <= 0) ? 0 :
    (nilpotent_depth < count ? nilpotent_depth : count)
  ) : -1;

fn poly_state_dispatch(sub: int, has_plan: int, has_nilpotent_depth: int, start_is_null: int, degree: int, work: int) -> int =
  sub == 0 ? ((has_plan == 1 && has_nilpotent_depth == 1 && work >= 0 && work <= 200000) ? 1 : 0) :
  sub == 1 ? ((start_is_null == 1 && degree > 0) ? 1 : 0) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? budget_check(a1, a2) :
  a0 == 1 ? affine_row_valid(a1, a2, a3, a4, a5) :
  a0 == 2 ? lifted_observable_check(a1, a2, a3) :
  a0 == 3 ? state_power_period(a1, a2, a3, a4, a5) :
  a0 == 4 ? nilpotent_depth_step(a1, a2, a3, a4) :
  a0 == 5 ? counted_fold_gate(a1, a2, a3, a4, a5, a6, a7) :
  a0 == 6 ? execute_dispatch(a1, a2, a3, a4, a5, a6) :
  a0 == 7 ? finite_binomial_steps(a1, a2, a3) :
  a0 == 8 ? poly_state_dispatch(a1, a2, a3, a4, a5, a6) :
  -999;
