fn tr_direction_valid(dir_code: int) -> int =
  (dir_code == 1) ? 1 : ((dir_code == 2) ? 1 : 0);

fn tr_budget_valid(depth_inf: int, depth_ok: int, nodes_inf: int, nodes_ok: int) -> int =
  ((depth_inf == 1) ? 1 : ((depth_ok == 1) ? 1 : 0)) == 1 ?
    (((nodes_inf == 1) ? 1 : ((nodes_ok == 1) ? 1 : 0)) == 1 ? 1 : 0)
  : 0;

fn tr_is_outgoing(dir_code: int) -> int =
  (dir_code == 1) ? 1 : 0;

fn tr_initial_truncated(starts_len: int, max_nodes: int) -> int =
  (starts_len > max_nodes) ? 1 : 0;

fn tr_initial_count(starts_len: int, max_nodes: int) -> int =
  (starts_len < max_nodes) ? starts_len : max_nodes;

fn tr_edge_skip(has_filter: int, kind_allowed: int, already_reached: int) -> int =
  (already_reached == 1) ? 1 :
  ((has_filter == 1) ? ((kind_allowed == 0) ? 1 : 0) : 0);

fn tr_edge_action(has_filter: int, kind_allowed: int, already_reached: int, depth: int, max_depth: int, reached_size: int, max_nodes: int) -> int =
  (tr_edge_skip(has_filter, kind_allowed, already_reached) == 1) ? 0 :
  (depth >= max_depth) ? 2 :
  (reached_size >= max_nodes) ? 2 : 1;

fn tr_next_distance(distance: int) -> int =
  distance + 1;

fn tr_impact_add_skip(already_affected: int) -> int =
  (already_affected == 1) ? 1 : 0;

fn tr_impact_effect_skip(already_inspected: int) -> int =
  (already_inspected == 1) ? 1 : 0;

fn tr_propagate_write_action(edge_kind: int, already_affected: int) -> int =
  (edge_kind == 1) ? ((already_affected == 1) ? 1 : 2) :
  (edge_kind == 2) ? 3 :
  (edge_kind == 3) ? 3 : 0;

fn tr_write_distance(parent_distance: int, chain_len: int) -> int =
  parent_distance + chain_len;

fn tr_expand_file_skip(decl_scope: int, is_file: int, is_initial: int) -> int =
  (decl_scope == 1) ?
    ((is_file == 1) ?
      ((is_initial == 0) ? 1 : 0)
    : 0)
  : 0;

fn tr_reverse_edge_skip(already_affected: int, decl_scope: int, edge_kind: int, is_file: int) -> int =
  (already_affected == 1) ? 1 :
  ((decl_scope == 1) ?
    ((edge_kind == 3) ? ((is_file == 1) ? 1 : 0) : 0)
  : 0);

fn tr_step_has_evidence(evidence_len: int) -> int =
  (evidence_len >= 1) ? 1 : 0;

fn tr_walk_status(dir_ok: int, budget_ok: int, truncated: int) -> int =
  (dir_ok == 0) ? 0 :
  (budget_ok == 0) ? 1 :
  (truncated == 1) ? 3 : 2;

fn tr_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tr_direction_valid(a) :
  (op == 1) ? tr_budget_valid(a, b, c, d) :
  (op == 2) ? tr_is_outgoing(a) :
  (op == 3) ? tr_initial_truncated(a, b) :
  (op == 4) ? tr_initial_count(a, b) :
  (op == 5) ? tr_edge_skip(a, b, c) :
  (op == 6) ? tr_edge_action(a, b, c, d, e, f, g) :
  (op == 7) ? tr_next_distance(a) :
  (0 - 1);

fn tr_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? tr_impact_add_skip(a) :
  (op == 9) ? tr_impact_effect_skip(a) :
  (op == 10) ? tr_propagate_write_action(a, b) :
  (op == 11) ? tr_write_distance(a, b) :
  (op == 12) ? tr_expand_file_skip(a, b, c) :
  (op == 13) ? tr_reverse_edge_skip(a, b, c, d) :
  (op == 14) ? tr_step_has_evidence(a) :
  (op == 15) ? tr_walk_status(a, b, c) :
  (0 - 1);

fn tr_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? tr_dispatch_lo(op, a, b, c, d, e, f, g) :
    tr_dispatch_hi(op, a, b, c, d, e, f, g);
