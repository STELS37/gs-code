fn timing_artifacts_ok(len: int, first_bytes: int) -> int =
  (len >= 2 && first_bytes <= 16384) ? 1 : 0;

fn timing_row_valid(r: int, repeat_count: int, already_set: int, t_pos: int) -> int =
  (r < repeat_count && already_set == 0 && t_pos == 1) ? 1 : 0;

fn arith_count_ok(count: int, top_id: int, max_nodes: int) -> int =
  (count >= 1 && count <= max_nodes && top_id == count) ? 1 : 0;

fn dag_order_ok(node_id: int, expected_id: int, max_arg_id: int) -> int =
  (node_id == expected_id && max_arg_id < node_id) ? 1 : 0;

fn unscaled_ok(scale: int) -> int =
  scale == 1 ? 1 : 0;

fn decision_dag_ok(blocks: int, root_pos: int, max_nodes: int) -> int =
  (blocks >= 1 && blocks <= max_nodes && root_pos == 1) ? 1 : 0;

fn decision_edge_forward(yes_pos: int, no_pos: int, cur_pos: int) -> int =
  (yes_pos > cur_pos && no_pos > cur_pos) ? 1 : 0;

fn cond_opcode(is_lt: int) -> int =
  is_lt == 1 ? 140 : 132;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 31602 :
  op == 1 ? timing_artifacts_ok(a, b) :
  op == 2 ? timing_row_valid(a, b, c, d) :
  op == 3 ? arith_count_ok(a, b, c) :
  op == 4 ? dag_order_ok(a, b, c) :
  op == 5 ? unscaled_ok(a) :
  op == 6 ? decision_dag_ok(a, b, c) :
  op == 7 ? decision_edge_forward(a, b, c) :
  op == 8 ? cond_opcode(a) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
