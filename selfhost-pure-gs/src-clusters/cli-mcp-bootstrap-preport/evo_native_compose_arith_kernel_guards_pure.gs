fn ints_set_if_route(is_map: int, is_ints_set: int, is_if_ints: int) -> int =
  (is_map == 0 && is_ints_set != 0) ? 1 :
  ((is_map == 0 && is_if_ints != 0) ? 2 : 0);

fn cell_body_guarded(guarded: int) -> int =
  guarded != 0 ? 1 : 0;

fn compose_app_len_ok(app_len: int) -> int =
  app_len >= 2 ? 1 : 0;

fn compose_seen_ok(seen_size: int, op_code: int) -> int =
  (seen_size <= 128 && op_code >= 1 && op_code <= 8) ? 1 : 0;

fn compose_stats_ok(nodes: int, depth: int) -> int =
  (nodes <= 512 && depth <= 192) ? 1 : 0;

fn compose_opt_route(has_terms: int, cost_cand: int, cost_root: int) -> int =
  has_terms == 0 ? 1 : (cost_cand >= cost_root ? 1 : 2);

fn kernel_deps_ok(missing_dep: int) -> int =
  missing_dep == 0 ? 1 : 0;

fn kernel_fresh_mode(active: int, node_len: int) -> int =
  active == node_len ? 1 : 0;

fn kernel_src_iters_add(src_iters: int, d_count: int) -> int =
  src_iters + (d_count > 0 ? d_count : 0);

fn evo_compose_arith_kernel(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? ints_set_if_route(a, b, c) :
  (op == 1 ? cell_body_guarded(a) :
  (op == 2 ? compose_app_len_ok(a) :
  (op == 3 ? compose_seen_ok(a, b) :
  (op == 4 ? compose_stats_ok(a, b) :
  (op == 5 ? compose_opt_route(a, b, c) :
  (op == 6 ? kernel_deps_ok(a) :
  (op == 7 ? kernel_fresh_mode(a, b) :
  kernel_src_iters_add(a, b)))))))));
