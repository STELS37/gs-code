fn obs_point_skip(is_whole: int, has_index: int) -> int =
  (is_whole != 0 || has_index != 0) ? 1 : 0;

fn obs_point_fits(cur_bytes: int, size: int, max_bytes: int) -> int =
  (cur_bytes + size <= max_bytes) ? 1 : 0;

fn obs_merge_route(has_target: int, has_source: int, target_whole: int, source_whole: int) -> int =
  (has_target == 0 || has_source == 0 || target_whole != 0) ? 0 : (source_whole != 0 ? 1 : 2);

fn obs_valid_header_ok(is_whole: int, is_seq: int, is_gen_seq: int) -> int =
  (is_whole == 0 && (is_seq != 0 || is_gen_seq != 0)) ? 1 : 0;

fn obs_index_in_domain(is_safe_int: int, idx: int) -> int =
  (is_safe_int != 0 && idx >= 0 && idx < 4294967295) ? 1 : 0;

fn obs_op_route(is_whole: int, is_len_eq: int, is_get_eq: int, idx_in_dom: int, includes_seq: int) -> int =
  is_whole != 0 ? 1 : (is_len_eq != 0 ? 2 : (is_get_eq != 0 ? (idx_in_dom != 0 ? 3 : 0) : (includes_seq != 0 ? 1 : 0)));

fn obs_lower_budget_ok(depth: int, work_next: int) -> int =
  (depth <= 128 && work_next <= 2048) ? 1 : 0;

fn obs_lower_cost_ok(cost_next: int) -> int =
  cost_next <= 4096 ? 1 : 0;

fn evo_seq_obs(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? obs_point_skip(a, b) :
  (op == 1 ? obs_point_fits(a, b, c) :
  (op == 2 ? obs_merge_route(a, b, c, d) :
  (op == 3 ? obs_valid_header_ok(a, b, c) :
  (op == 4 ? obs_index_in_domain(a, b) :
  (op == 5 ? obs_op_route(a, b, c, d, e) :
  (op == 6 ? obs_lower_budget_ok(a, b) :
  obs_lower_cost_ok(a))))))));
