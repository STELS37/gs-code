fn phase_cycle_step_guard(cycles_len: int, finite: int, period: int) -> int =
  cycles_len >= 16
    ? 1
    : (finite == 0 ? 2 : (period < 8 ? 3 : 0));

fn constant_drift_cut_guard(has_d: int, d_len: int, has_vars: int, is_zero: int, has_stride: int, matches_stride: int) -> int =
  (has_d == 1 && d_len == 1 && has_vars == 0 && is_zero == 0 && (has_stride == 0 || matches_stride == 1))
    ? 1 : 0;

fn cartesian_bound_guard(cuts_len: int) -> int =
  (cuts_len >= 1 && cuts_len <= 3) ? 1 : 0;

fn restrict_node_guard(is_leaf: int, in_assign: int, yes_eq_no: int, yes_changed: int, no_changed: int, has_key: int) -> int =
  is_leaf == 1 ? 10
  : in_assign == 1 ? 20
  : yes_eq_no == 1 ? 30
  : (yes_changed == 0 && no_changed == 0) ? 40
  : has_key == 1 ? 50
  : 60;

fn exact_decl_guard(is_obj: int, is_arr: int, missing_req: int, extra_key: int) -> int =
  (is_obj == 1 && is_arr == 0 && missing_req == 0 && extra_key == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27101
  : op == 1 ? phase_cycle_step_guard(a, b, c)
  : op == 2 ? constant_drift_cut_guard(a, b, c, d, e, f)
  : op == 3 ? cartesian_bound_guard(a)
  : op == 4 ? restrict_node_guard(a, b, c, d, e, f)
  : op == 5 ? exact_decl_guard(a, b, c, d)
  : -1;
