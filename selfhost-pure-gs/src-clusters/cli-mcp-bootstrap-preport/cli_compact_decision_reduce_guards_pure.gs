fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn decision_relation(same_ab: int, neg_pair: int, opp_pair: int) -> int =
  (is_bool(same_ab) == 0 || is_bool(neg_pair) == 0 || is_bool(opp_pair) == 0) ? 0 :
  (same_ab == 1) ? 1 :
  (neg_pair == 1 || opp_pair == 1) ? 2 : 0;

fn reduce_if_rule(has_known_a: int, a_is_not: int, same_bc_total: int, is_bool_tf: int, is_bool_ft: int) -> int =
  (is_bool(has_known_a) == 0 || is_bool(a_is_not) == 0 || is_bool(same_bc_total) == 0 ||
   is_bool(is_bool_tf) == 0 || is_bool(is_bool_ft) == 0) ? 0 :
  (has_known_a == 1) ? 1 :
  (a_is_not == 1) ? 2 :
  (same_bc_total == 1) ? 3 :
  (is_bool_tf == 1) ? 4 :
  (is_bool_ft == 1) ? 5 : 0;

fn reduce_logic_rule(has_left: int, right_eq_id: int, same_ab: int, right_known_total: int) -> int =
  (is_bool(has_left) == 0 || is_bool(right_eq_id) == 0 || is_bool(same_ab) == 0 || is_bool(right_known_total) == 0) ? 0 :
  (has_left == 1) ? 1 :
  (right_eq_id == 1 || same_ab == 1) ? 2 :
  (right_known_total == 1) ? 3 : 0;

fn compact_changed(b_nodes: int, b_exp: int, b_bytes: int, a_nodes: int, a_exp: int, a_bytes: int) -> int =
  (b_nodes < 0 || b_exp < 0 || b_bytes < 0 || a_nodes < 0 || a_exp < 0 || a_bytes < 0) ? 0 :
  (a_nodes <= b_nodes && a_exp <= b_exp &&
   (a_nodes < b_nodes || a_exp < b_exp || a_bytes < b_bytes)) ? 1 : 0;

fn restoration_expr_eligible(has_admitted: int, is_total: int, has_fallback: int) -> int =
  (is_bool(has_admitted) == 0 || is_bool(is_total) == 0 || is_bool(has_fallback) == 0) ? 0 :
  (has_admitted == 0) ? 0 :
  (is_total == 1) ? 1 :
  (has_fallback == 1) ? 2 : 0;

fn arith_region_plan_ok(in_regions: int, has_args: int, planned: int, max_regions: int) -> int =
  (is_bool(in_regions) == 0 || is_bool(has_args) == 0 || planned < 0 || max_regions < 0) ? 0 :
  (in_regions == 1 && has_args == 1 && planned < max_regions) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25902) ? (
    (op == 0) ? decision_relation(a1, a2, a3) :
    (op == 1) ? reduce_if_rule(a1, a2, a3, a4, a5) :
    (op == 2) ? reduce_logic_rule(a1, a2, a3, a4) :
    (op == 3) ? compact_changed(a1, a2, a3, a4, a5, a6) :
    (op == 4) ? restoration_expr_eligible(a1, a2, a3) :
    (op == 5) ? arith_region_plan_ok(a1, a2, a3, a4) : 0
  ) : 0;
