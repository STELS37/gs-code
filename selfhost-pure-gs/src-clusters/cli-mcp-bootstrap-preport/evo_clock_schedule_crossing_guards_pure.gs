fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn clock_phase_action(last_eq_leaf: int, has_end: int) -> int =
  (is_bool(last_eq_leaf) == 0 || is_bool(has_end) == 0) ? 0 :
  (last_eq_leaf == 1) ? ((has_end == 1) ? 1 : 2) :
  (has_end == 1) ? 3 : 4;

fn one_cross_lt_mode(dy_le0: int, dy_eq1: int, dn_ge0: int, dn_eq_m1: int) -> int =
  (is_bool(dy_le0) == 0 || is_bool(dy_eq1) == 0 || is_bool(dn_ge0) == 0 || is_bool(dn_eq_m1) == 0) ? 0 :
  (dy_le0 == 1 && dn_ge0 == 1) ? 1 :
  (dy_eq1 == 1 && dn_ge0 == 1) ? 2 :
  (dn_eq_m1 == 1 && dy_le0 == 1) ? 3 : 0;

fn one_cross_eq_mode(dy_zero: int, dn_zero: int) -> int =
  (is_bool(dy_zero) == 0 || is_bool(dn_zero) == 0) ? 0 :
  (dy_zero == 1 && dn_zero == 1) ? 1 :
  (dy_zero == 0 && dn_zero == 1) ? 2 : 0;

fn event_plan_admitted(certified: int, clock_indep: int, has_cycles: int, has_partition: int) -> int =
  (is_bool(certified) == 0 || is_bool(clock_indep) == 0 || is_bool(has_cycles) == 0 || is_bool(has_partition) == 0) ? 0 :
  (certified == 1 || clock_indep == 1 || has_cycles == 1 || has_partition == 1) ? 1 : 0;

fn event_direct_step_needed(is_vec: int, seed_len: int, width: int, count_gt0: int) -> int =
  (is_bool(is_vec) == 0 || seed_len < 0 || width < 0 || is_bool(count_gt0) == 0) ? 0 :
  (is_vec == 1 && seed_len != width && count_gt0 == 1) ? 1 : 0;

fn clock_term_kind(p_len: int, p0_eq_width: int, p1_eq1: int) -> int =
  (p_len < 0 || is_bool(p0_eq_width) == 0 || is_bool(p1_eq1) == 0) ? 0 :
  (p_len == 0) ? 1 :
  (p_len == 2 && p0_eq_width == 1 && p1_eq1 == 1) ? 2 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26801) ? (
    (op == 0) ? clock_phase_action(a1, a2) :
    (op == 1) ? one_cross_lt_mode(a1, a2, a3, a4) :
    (op == 2) ? one_cross_eq_mode(a1, a2) :
    (op == 3) ? event_plan_admitted(a1, a2, a3, a4) :
    (op == 4) ? event_direct_step_needed(a1, a2, a3, a4) :
    (op == 5) ? clock_term_kind(a1, a2, a3) : 0
  ) : 0;
