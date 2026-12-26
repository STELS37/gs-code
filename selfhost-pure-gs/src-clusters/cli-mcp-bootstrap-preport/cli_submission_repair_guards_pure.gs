// Pure-GS port of src/cli.mjs:22126-22225 (W253)
// Native submission authoring guards & single-site typed repair-space guards

fn submission_source_gate(has_source: int, has_ops: int, has_view: int) -> int =
  (has_source != 0 && has_ops != 0) ? 9101 :
  (has_source == 0 && has_ops == 0 && has_view != 0) ? 9102 :
  (has_source != 0 || has_ops != 0) ? 1 :
  2;

fn published_status_ok(status_code: int) -> int =
  (status_code == 1 || status_code == 2) ? 1 : 0;

fn positional_op_family(node_type: int, a_type: int, b_type: int) -> int =
  (node_type == 1 && a_type == 1 && b_type == 1) ? 1 :
  (node_type == 2 && a_type == 1 && b_type == 1) ? 2 :
  (node_type == 2 && a_type == 2 && b_type == 2) ? 3 :
  (node_type == 2 && a_type == 3 && b_type == 3) ? 4 :
  0;

fn positional_swap_allowed(op_code: int) -> int =
  (op_code >= 2 && op_code <= 6) ? 1 : 0;

fn int_literal_perturbs(val: int) -> int =
  2 + (val != 0 ? 1 : 0) + ((val != 0 && val != 1) ? 1 : 0);

fn bool_not_action(is_not_unary: int, is_bool: int, is_lit: int, is_cmp: int) -> int =
  is_not_unary != 0 ? 1 :
  (is_bool != 0 && is_lit == 0 && is_cmp == 0) ? 2 :
  0;

fn goal_encoding_mode(has_graph: int) -> int =
  has_graph != 0 ? 2 : 1;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? submission_source_gate(a1, a2, a3) :
  op == 2 ? published_status_ok(a1) :
  op == 3 ? positional_op_family(a1, a2, a3) :
  op == 4 ? positional_swap_allowed(a1) :
  op == 5 ? int_literal_perturbs(a1) :
  op == 6 ? bool_not_action(a1, a2, a3, a4) :
  op == 7 ? goal_encoding_mode(a1) :
  9999;
