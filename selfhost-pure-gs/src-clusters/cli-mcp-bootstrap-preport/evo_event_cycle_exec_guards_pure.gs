fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn exec_cycle_candidate_ok(first_leaf_eq: int, blocks: int, period: int, cur_len: int) -> int =
  (is_bool(first_leaf_eq) == 0 || blocks < 0 || period < 0 || cur_len < 0) ? 0 :
  (first_leaf_eq == 1 && blocks >= 2 && (blocks * period) > cur_len) ? 1 : 0;

fn exec_cycle_cond_action(truth_match: int, has_drift: int, flip_lt_blocks: int) -> int =
  (is_bool(truth_match) == 0 || is_bool(has_drift) == 0 || is_bool(flip_lt_blocks) == 0) ? 0 :
  (truth_match == 0) ? 0 :
  (has_drift == 1 && flip_lt_blocks == 1) ? 2 : 1;

fn exec_step_dispatch(has_kernel: int, len_eq1: int, has_step: int) -> int =
  (is_bool(has_kernel) == 0 || is_bool(len_eq1) == 0 || is_bool(has_step) == 0) ? 0 :
  (has_kernel == 0 || (len_eq1 == 1 && has_step == 1)) ? 1 : 2;

fn exec_brent_action(clock_indep: int, count_gt0: int, state_eq: int, visits: int, window: int) -> int =
  (is_bool(clock_indep) == 0 || is_bool(count_gt0) == 0 || is_bool(state_eq) == 0 || visits < 0 || window < 0) ? 0 :
  (clock_indep == 0 || count_gt0 == 0) ? 0 :
  (state_eq == 1) ? 1 :
  (visits >= window) ? 2 : 3;

fn exec_direct_window_ok(singles: int, has_step: int, count_gt0: int) -> int =
  (singles < 0 || is_bool(has_step) == 0 || is_bool(count_gt0) == 0) ? 0 :
  (singles >= 64 && has_step == 1 && count_gt0 == 1) ? 1 : 0;

fn cycle_budget_ok(work: int, delta: int) -> int =
  (work < 0 || delta < 0) ? 0 :
  ((work + delta) <= 100000) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26901) ? (
    (op == 0) ? exec_cycle_candidate_ok(a1, a2, a3, a4) :
    (op == 1) ? exec_cycle_cond_action(a1, a2, a3) :
    (op == 2) ? exec_step_dispatch(a1, a2, a3) :
    (op == 3) ? exec_brent_action(a1, a2, a3, a4, a5) :
    (op == 4) ? exec_direct_window_ok(a1, a2, a3) :
    (op == 5) ? cycle_budget_ok(a1, a2) : 0
  ) : 0;
