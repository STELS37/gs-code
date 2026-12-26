fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn control_entry_cover_step(pred_kind: int, cond_count: int) -> int =
  (pred_kind < 0 || pred_kind > 2 || cond_count < 0) ? 0 :
  (pred_kind == 0) ? 1 :
  (pred_kind == 1) ? ((cond_count == 0) ? 3 : 2) :
  (cond_count == 0) ? 3 : 4;

fn scaled_control_word_residue(has_known: int, known_val: int, period: int) -> int =
  (is_bool(has_known) == 0 || known_val < 0 || period < 0) ? 0 :
  (has_known == 0) ? 1 :
  (period == 0) ? 0 :
  (2 + (known_val % period));

fn scaled_control_cycle_ok(has_root: int, nonneg: int, count_neg_flag: int) -> int =
  (is_bool(has_root) == 0 || is_bool(nonneg) == 0 || is_bool(count_neg_flag) == 0) ? 0 :
  (has_root == 0) ? 0 :
  (nonneg == 1) ? 1 :
  (count_neg_flag == 1) ? 2 : 3;

fn state_decision_cases_action(has_seed: int, tick_ok: int, has_cond: int) -> int =
  (is_bool(has_seed) == 0 || is_bool(tick_ok) == 0 || is_bool(has_cond) == 0) ? 0 :
  (has_seed == 0 || tick_ok == 0) ? 1 :
  (has_cond == 0) ? 2 : 3;

fn scaled_dynamic_phases_init_ok(has_root: int, has_init: int, init_len: int, width: int, args_ok: int) -> int =
  (is_bool(has_root) == 0 || is_bool(has_init) == 0 || init_len < 0 || width < 0 || is_bool(args_ok) == 0) ? 0 :
  (has_root == 1 && has_init == 1 && init_len == width && width > 0 && args_ok == 1) ? 1 : 0;

fn dynamic_choose_branch(is_const: int, op_lt: int, v_neg: int, v_zero: int) -> int =
  (is_bool(is_const) == 0 || is_bool(op_lt) == 0 || is_bool(v_neg) == 0 || is_bool(v_zero) == 0) ? 0 :
  (is_const == 0) ? 3 :
  (op_lt == 1) ? ((v_neg == 1) ? 1 : 2) :
  ((v_neg == 1 || v_zero == 1) ? 1 : 2);

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26201) ? (
    (op == 0) ? control_entry_cover_step(a1, a2) :
    (op == 1) ? scaled_control_word_residue(a1, a2, a3) :
    (op == 2) ? scaled_control_cycle_ok(a1, a2, a3) :
    (op == 3) ? state_decision_cases_action(a1, a2, a3) :
    (op == 4) ? scaled_dynamic_phases_init_ok(a1, a2, a3, a4, a5) :
    (op == 5) ? dynamic_choose_branch(a1, a2, a3, a4) : 0
  ) : 0;
