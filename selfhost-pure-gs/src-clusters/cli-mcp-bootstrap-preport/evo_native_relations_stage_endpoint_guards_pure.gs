fn join_delta_side_skip(changes_size: int, same_read_set: int) -> int =
  (changes_size == 0 || same_read_set != 0) ? 1 : 0;

fn join_delta_pair_admit(left_admits: int, right_admits: int, key_eq: int) -> int =
  (left_admits != 0 && right_admits != 0 && key_eq != 0) ? 1 : 0;

fn select_delta_skip(same_read_set: int) -> int =
  same_read_set != 0 ? 1 : 0;

fn managed_relation_relevant(any_delta_nonzero: int) -> int =
  any_delta_nonzero != 0 ? 1 : 0;

fn managed_credit_ok(credit_pos: int) -> int =
  credit_pos != 0 ? 1 : 0;

fn managed_budget_err_route(is_adaptive: int, is_delta: int) -> int =
  is_adaptive != 0 ? 1 : (is_delta != 0 ? 2 : 0);

fn endpoint_read_eligible(has_access: int, in_tables: int) -> int =
  (has_access != 0 && in_tables == 0) ? 1 : 0;

fn endpoint_candidate_miss(is_cand: int, has_existing: int) -> int =
  (is_cand != 0 && has_existing == 0) ? 0 : 1;

fn endpoint_agg_op_kind(op_code: int) -> int =
  op_code == 1 ? 1 : (op_code == 2 ? 2 : 3);

fn read_point_shortcut(has_endpoint: int) -> int =
  has_endpoint != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28501 :
  (op == 2 ? join_delta_side_skip(a, b) :
  (op == 3 ? join_delta_pair_admit(a, b, c) :
  (op == 4 ? select_delta_skip(a) :
  (op == 5 ? managed_relation_relevant(a) :
  (op == 6 ? managed_credit_ok(a) :
  (op == 7 ? managed_budget_err_route(a, b) :
  (op == 8 ? endpoint_read_eligible(a, b) :
  (op == 9 ? endpoint_candidate_miss(a, b) :
  (op == 10 ? endpoint_agg_op_kind(a) :
  (op == 11 ? read_point_shortcut(a) : 0))))))))));
