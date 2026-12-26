fn factor_last_rewrite_ok(is_a_mul: int, is_b_literal: int, has_k_literal: int) -> int =
  (is_a_mul == 1 && is_b_literal == 0 && has_k_literal == 1) ? 1 : 0;

fn compose_link_and_split_flags(is_composition: int, has_views: int, has_presentation: int, is_obj: int) -> int =
  (is_composition == 1 ? 1 : 0) + ((is_obj == 1 && (has_views == 1 || has_presentation == 1)) ? 2 : 0);

fn graph_reuse_ok(retain: int, has_old: int, same_state: int, same_views: int) -> int =
  (retain == 1 && has_old == 1 && same_state == 1 && same_views == 1) ? 1 : 0;

fn presentation_reuse_ok(graph_reused: int, same_layout: int) -> int =
  (graph_reused == 1 && same_layout == 1) ? 1 : 0;

fn view_decl_valid(is_obj: int, key_count: int, has_expr: int, valid_name: int, is_native_type: int, is_dup: int) -> int =
  (is_obj == 1 && key_count == 3 && has_expr == 1 && valid_name == 1 && is_native_type == 1 && is_dup == 0) ? 1 : 0;

fn view_dep_pending_inc(is_view_dep: int, current_pending: int) -> int =
  current_pending + (is_view_dep == 1 ? 1 : 0);

fn view_topo_step_ready(current_indegree: int) -> int =
  (current_indegree > 0 && (current_indegree - 1) == 0) ? 1 : 0;

fn view_graph_acyclic_ok(ordered_len: int, nodes_size: int) -> int =
  ordered_len == nodes_size ? 1 : 0;

fn mcp_native_projection_compile_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? factor_last_rewrite_ok(a, b, c) :
  op == 2 ? compose_link_and_split_flags(a, b, c, d) :
  op == 3 ? graph_reuse_ok(a, b, c, d) :
  op == 4 ? presentation_reuse_ok(a, b) :
  op == 5 ? view_decl_valid(a, b, c, d, e, f) :
  op == 6 ? view_dep_pending_inc(a, b) :
  op == 7 ? view_topo_step_ready(a) :
  op == 8 ? view_graph_acyclic_ok(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mcp_native_projection_compile_dispatch(op, a, b, c, d, e, f, g);
