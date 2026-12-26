fn packed_group_empty_entry(members_zero: int, key_len: int) -> int =
  (members_zero != 0 && key_len != 0) ? 0 : 1;

fn point_route(in_tables: int, has_staged: int, kind_code: int) -> int =
  in_tables != 0 ? 1 :
  (has_staged != 0 ? 2 :
  (kind_code == 1 ? 3 :
  (kind_code == 2 ? 4 : 5)));

fn point_join_pair_ok(has_left: int, has_right: int, key_eq: int) -> int =
  (has_left != 0 && has_right != 0 && key_eq != 0) ? 1 : 0;

fn point_group_reduced_eligible(has_readonly: int, has_candidate: int, has_reduced: int) -> int =
  ((has_readonly == 0 || has_candidate != 0) && has_reduced != 0) ? 1 : 0;

fn point_group_seed_undefined(key_len: int, extrema_len: int) -> int =
  (key_len != 0 || extrema_len != 0) ? 1 : 0;

fn matching_route(is_primary: int, in_tables: int, plan_kind: int, is_cand: int) -> int =
  is_primary != 0 ? 1 :
  ((in_tables == 0 && plan_kind == 1) ? 2 :
  ((in_tables == 0 && plan_kind == 2) ? 3 :
  ((in_tables == 0 && plan_kind == 3) ? 4 :
  ((in_tables == 0 && is_cand != 0) ? 5 : 6))));

fn matching_join_check_admit(slot_lt_keys: int, val_eq: int) -> int =
  (slot_lt_keys != 0 && val_eq == 0) ? 0 : 1;

fn matching_join_emit_ok(has_row: int, is_residual: int, key_eq: int) -> int =
  (has_row != 0 && (is_residual == 0 || key_eq != 0)) ? 1 : 0;

fn matching_candidate_accept(expr_len: int, key_eq: int) -> int =
  (expr_len == 0 || key_eq != 0) ? 1 : 0;

fn matching_plan_residual_bucket(is_residual: int) -> int =
  is_residual != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28201 :
  (op == 2 ? packed_group_empty_entry(a, b) :
  (op == 3 ? point_route(a, b, c) :
  (op == 4 ? point_join_pair_ok(a, b, c) :
  (op == 5 ? point_group_reduced_eligible(a, b, c) :
  (op == 6 ? point_group_seed_undefined(a, b) :
  (op == 7 ? matching_route(a, b, c, d) :
  (op == 8 ? matching_join_check_admit(a, b) :
  (op == 9 ? matching_join_emit_ok(a, b, c) :
  (op == 10 ? matching_candidate_accept(a, b) :
  (op == 11 ? matching_plan_residual_bucket(a) : 0))))))))));
