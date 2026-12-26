fn sg_init_ok(is_arr: int, eq_fn: int, safe_cap: int, cap_nonneg: int) -> int =
  (is_arr != 0 && eq_fn != 0 && safe_cap != 0 && cap_nonneg != 0) ? 1 : 0;

fn sg_remove_route(ref_eq: int, is_path: int, map_empty: int, bucket_eq: int) -> int =
  ref_eq == 0 ? 0 : (is_path != 0 ? ((map_empty != 0 && bucket_eq != 0) ? 2 : 1) : 3);

fn sg_same_path_len_ok(len_a: int, len_b: int) -> int =
  len_a == len_b ? 1 : 0;

fn sg_same_path_step_n(ai: int, bi: int) -> int =
  ai < bi ? ai : bi;

fn sg_advance_precheck_ok(owned: int, toks_len: int, safe_sum: int) -> int =
  (owned != 0 && toks_len > 0 && safe_sum != 0) ? 1 : 0;

fn sg_token_edge_ok(is_safe: int, tok: int) -> int =
  (is_safe != 0 && tok >= 0 && tok <= 4294967295) ? 1 : 0;

fn sg_intern_precheck_ok(has_path: int, is_arr: int, len_eq: int) -> int =
  (has_path != 0 && is_arr != 0 && len_eq != 0) ? 1 : 0;

fn sg_intern_empty_ok(same_ref: int, equiv: int) -> int =
  (same_ref != 0 || equiv != 0) ? 1 : 0;

fn mcp_lang_state_graph(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? sg_init_ok(a, b, c, d) :
  (op == 1 ? sg_remove_route(a, b, c, d) :
  (op == 2 ? sg_same_path_len_ok(a, b) :
  (op == 3 ? sg_same_path_step_n(a, b) :
  (op == 4 ? sg_advance_precheck_ok(a, b, c) :
  (op == 5 ? sg_token_edge_ok(a, b) :
  (op == 6 ? sg_intern_precheck_ok(a, b, c) :
  sg_intern_empty_ok(a, b))))))));
