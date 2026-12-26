fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn goal_condition_needs_requires(has_cond: int, same_origin: int, is_inputs_domain: int, req_count: int) -> int =
  (is_bool(has_cond) == 0 || is_bool(same_origin) == 0 || is_bool(is_inputs_domain) == 0 || req_count < 0) ? 0 :
  (has_cond == 0) ? 0 :
  (same_origin == 0 && is_inputs_domain == 0 && req_count > 0) ? 2 : 1;

fn guarded_body_mode(is_lit_true: int) -> int =
  (is_bool(is_lit_true) == 0) ? 0 :
  (is_lit_true == 1) ? 1 : 2;

fn affordable_body(depth: int, is_graph: int, expanded_nodes: int) -> int =
  (depth < 0 || is_bool(is_graph) == 0 || expanded_nodes < 0) ? 0 :
  (depth > 128) ? 0 :
  (is_graph == 0 && expanded_nodes > 262144) ? 0 : 1;

fn conjunctive_goal_eligible(clause_count: int, all_affordable: int) -> int =
  (clause_count < 0 || is_bool(all_affordable) == 0) ? 0 :
  (clause_count >= 2 && all_affordable == 1) ? 1 : 0;

fn conjunction_pair_rounds(term_count: int) -> int =
  (term_count <= 1) ? 0 :
  (term_count == 2) ? 1 :
  (term_count <= 4) ? 2 :
  (term_count <= 8) ? 3 :
  (term_count <= 16) ? 4 :
  (term_count <= 32) ? 5 :
  (term_count <= 64) ? 6 : 7;

fn repair_project_node_class(is_call_or_callee: int, is_var: int, is_result_var: int) -> int =
  (is_bool(is_call_or_callee) == 0 || is_bool(is_var) == 0 || is_bool(is_result_var) == 0) ? 0 :
  (is_call_or_callee == 1) ? 0 :
  (is_var == 1 && is_result_var == 1) ? 2 :
  (is_var == 1) ? 3 : 1;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 25502) ? (
    (op == 0) ? goal_condition_needs_requires(a1, a2, a3, a4) :
    (op == 1) ? guarded_body_mode(a1) :
    (op == 2) ? affordable_body(a1, a2, a3) :
    (op == 3) ? conjunctive_goal_eligible(a1, a2) :
    (op == 4) ? conjunction_pair_rounds(a1) :
    (op == 5) ? repair_project_node_class(a1, a2, a3) : 0
  ) : 0;
