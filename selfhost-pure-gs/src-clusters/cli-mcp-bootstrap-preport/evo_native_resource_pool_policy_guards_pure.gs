fn table_numeric_dir(is_packed: int, integer_key: int) -> int =
  (is_packed == 1 && integer_key == 1) ? 1 : 0;

fn resource_policy_valid(policy_code: int, half_life: int, fb_entries: int, fb_window: int) -> int =
  (policy_code <= 2 && half_life >= 1 && fb_entries >= 1 && fb_window >= 16) ? 1 : 0;

fn effective_budget(max_bytes: int, scoped_bytes: int) -> int =
  max_bytes < scoped_bytes ? max_bytes : scoped_bytes;

fn entry_replayable(atomic: int, retain_history: int) -> int =
  (atomic == 1 && retain_history == 1) ? 1 : 0;

fn selected_policy_init(policy_code: int) -> int =
  policy_code == 2 ? 2 : 1;

fn entry_oversize(atomic: int, bytes: int, budget: int) -> int =
  (atomic == 1 && bytes > budget) ? 1 : 0;

fn rank_eligible(pins: int, bytes: int) -> int =
  (pins == 0 && bytes > 0) ? 1 : 0;

fn compare_rank_a_before_b(ov_a: int, ov_b: int, pri_a: int, pri_b: int, score_a: int, score_b: int) -> int =
  ov_a > ov_b ? 1 :
  ov_a < ov_b ? 0 :
  pri_a < pri_b ? 1 :
  pri_a > pri_b ? 0 :
  score_a < score_b ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? 31601 :
  op == 1 ? table_numeric_dir(a, b) :
  op == 2 ? resource_policy_valid(a, b, c, d) :
  op == 3 ? effective_budget(a, b) :
  op == 4 ? entry_replayable(a, b) :
  op == 5 ? selected_policy_init(a) :
  op == 6 ? entry_oversize(a, b, c) :
  op == 7 ? rank_eligible(a, b) :
  op == 8 ? compare_rank_a_before_b(a, b, c, d, e, f) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f);
