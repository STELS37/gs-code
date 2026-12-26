fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn bdd_if_simplify(has_c: int, c_val: int, same_branches: int) -> int =
  (is_bool(has_c) == 0 || is_bool(c_val) == 0 || is_bool(same_branches) == 0) ? 0 :
  (has_c == 1) ? ((c_val == 1) ? 1 : 2) :
  (same_branches == 1) ? 1 : 3;

fn bdd_not_simplify(has_a: int, a_val: int, child_is_not: int) -> int =
  (is_bool(has_a) == 0 || is_bool(a_val) == 0 || is_bool(child_is_not) == 0) ? 0 :
  (has_a == 1) ? ((a_val == 1) ? 1 : 2) :
  (child_is_not == 1) ? 3 : 4;

fn bdd_and_or_simplify(is_and: int, has_a: int, a_val: int, has_b: int, b_val: int, same_ab: int) -> int =
  (is_bool(is_and) == 0 || is_bool(has_a) == 0 || is_bool(a_val) == 0 || is_bool(has_b) == 0 || is_bool(b_val) == 0 || is_bool(same_ab) == 0) ? 0 :
  (has_a == 1) ? ((a_val == is_and) ? 2 : 1) :
  (has_b == 1) ? ((b_val == is_and) ? 1 : 2) :
  (same_ab == 1) ? 1 : 3;

fn bdd_build_budget_ok(nodes_len: int, depth: int) -> int =
  (nodes_len >= 0 && depth >= 0 && nodes_len < 256 && depth < 128) ? 1 : 0;

fn bdd_branch_reduce(yes_id: int, no_id: int) -> int =
  (yes_id < 0 || no_id < 0) ? 0 :
  (yes_id == no_id) ? 1 : 2;

fn bdd_drift_certified(same_terms: int) -> int =
  (is_bool(same_terms) == 0) ? 0 :
  (same_terms == 1) ? 1 : 2;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26701) ? (
    (op == 0) ? bdd_if_simplify(a1, a2, a3) :
    (op == 1) ? bdd_not_simplify(a1, a2, a3) :
    (op == 2) ? bdd_and_or_simplify(a1, a2, a3, a4, a5, a6) :
    (op == 3) ? bdd_build_budget_ok(a1, a2) :
    (op == 4) ? bdd_branch_reduce(a1, a2) :
    (op == 5) ? bdd_drift_certified(a1) : 0
  ) : 0;
