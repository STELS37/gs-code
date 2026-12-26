fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn floor_case_quot(r: int, divisor: int) -> int =
  (r < 0 || divisor <= 0) ? 0 :
  (1 + ((r - (r % divisor)) / divisor));

fn uniform_cut_absent(is_eq: int, rem: int) -> int =
  (is_bool(is_eq) == 0 || rem < 0) ? 0 :
  (is_eq == 1 && rem != 0) ? 1 : 2;

fn uniform_project_eq_action(absent: int, cut_lt_start: int, cut_lt_end: int) -> int =
  (is_bool(absent) == 0 || is_bool(cut_lt_start) == 0 || is_bool(cut_lt_end) == 0) ? 0 :
  (absent == 1 || cut_lt_start == 1) ? 1 :
  (cut_lt_end == 1) ? 2 : 1;

fn uniform_project_ineq_action(cut_lte_start: int, end_lte_cut: int) -> int =
  (is_bool(cut_lte_start) == 0 || is_bool(end_lte_cut) == 0) ? 0 :
  (cut_lte_start == 1) ? 1 :
  (end_lte_cut == 1) ? 2 : 3;

fn monotone_direction_mode(all_nonneg: int, all_nonpos: int) -> int =
  (is_bool(all_nonneg) == 0 || is_bool(all_nonpos) == 0) ? 0 :
  (all_nonneg == 1) ? 1 :
  (all_nonpos == 1) ? 2 : 0;

fn monotone_word_action(total_zero: int, end_lte_cut: int) -> int =
  (is_bool(total_zero) == 0 || is_bool(end_lte_cut) == 0) ? 0 :
  (total_zero == 1 || end_lte_cut == 1) ? 1 : 2;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26301) ? (
    (op == 0) ? floor_case_quot(a1, a2) :
    (op == 1) ? uniform_cut_absent(a1, a2) :
    (op == 2) ? uniform_project_eq_action(a1, a2, a3) :
    (op == 3) ? uniform_project_ineq_action(a1, a2) :
    (op == 4) ? monotone_direction_mode(a1, a2) :
    (op == 5) ? monotone_word_action(a1, a2) : 0
  ) : 0;
