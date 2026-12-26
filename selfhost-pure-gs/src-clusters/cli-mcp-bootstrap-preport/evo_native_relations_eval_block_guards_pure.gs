fn evo_tag() -> int = 30101;

fn eval_can_run_machine(has_run: int, env_has: int, domain_ok: int) -> int =
  (has_run != 0 && env_has != 0 && domain_ok != 0) ? 1 : 0;

fn eval_arg_domain_ok(is_int: int, type_match: int, within_safe_max: int) -> int =
  is_int != 0 ? ((type_match != 0 && within_safe_max != 0) ? 1 : 0) :
  (type_match != 0 ? 1 : 0);

fn eval_block_window_ok(has_plan: int, index: int, plan_len: int, steps_len: int, last_matches: int) -> int =
  (has_plan != 0 && (index + plan_len) <= steps_len && last_matches != 0) ? 1 : 0;

fn step_expr_kind(kind_code: int) -> int =
  (kind_code == 1 || kind_code == 2) ? 1 :
  (kind_code == 3 || kind_code == 4 || kind_code == 5) ? 2 :
  0;

fn and_simplify_id(a_is_true: int, b_is_true: int) -> int =
  a_is_true != 0 ? 2 :
  b_is_true != 0 ? 1 :
  3;

fn choose_bool_simplify(a_eq_b: int) -> int =
  a_eq_b != 0 ? 1 : 0;

fn block_expr_admissible(type_ok: int, op_ok: int, has_text: int, text_op_ok: int, args_ok: int) -> int =
  (type_ok != 0 && op_ok != 0 && (has_text == 0 || text_op_ok != 0) && args_ok != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? eval_can_run_machine(a, b, c) :
  op == 2 ? eval_arg_domain_ok(a, b, c) :
  op == 3 ? eval_block_window_ok(a, b, c, d, e) :
  op == 4 ? step_expr_kind(a) :
  op == 5 ? and_simplify_id(a, b) :
  op == 6 ? choose_bool_simplify(a) :
  op == 7 ? block_expr_admissible(a, b, c, d, e) :
  999;
