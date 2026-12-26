fn cell_route(is_input: int, has_desc: int, at_ge_active: int) -> int =
  is_input != 0 ? 1 : (has_desc == 0 ? 0 : (at_ge_active != 0 ? 2 : 3));

fn body_compact_ok(nodes: int, depth: int) -> int =
  (nodes <= 1024 && depth <= 192) ? 1 : 0;

fn slot_interval_route(is_sample: int, deps_empty: int, has_rec: int, allow_moments: int, has_terms: int, all_admitted: int, has_moment: int) -> int =
  is_sample != 0 ? 1 :
  (deps_empty != 0 ? (has_rec != 0 ? 2 : 0) :
  ((allow_moments != 0 && has_terms != 0 && all_admitted != 0 && has_moment != 0) ? 3 : 0));

fn cache_evict_needed(cache_size: int) -> int =
  cache_size >= 64 ? 1 : 0;

fn exec_part_route(has_moment: int, has_rec: int) -> int =
  has_moment != 0 ? 1 : (has_rec != 0 ? 2 : 0);

fn exec_part_count(start: int, end: int) -> int =
  end >= start ? end - start : 0;

fn cap_kind_route(is_ints: int) -> int =
  is_ints != 0 ? 1 : 2;

fn ints_op_route(is_len: int, is_get: int, is_set: int, is_state: int) -> int =
  is_len != 0 ? 1 : (is_get != 0 ? 2 : ((is_state != 0 && is_set != 0) ? 3 : 0));

fn evo_alg_cell_plan(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? cell_route(a, b, c) :
  (op == 1 ? body_compact_ok(a, b) :
  (op == 2 ? slot_interval_route(a, b, c, d, e, f, g) :
  (op == 3 ? cache_evict_needed(a) :
  (op == 4 ? exec_part_route(a, b) :
  (op == 5 ? exec_part_count(a, b) :
  (op == 6 ? cap_kind_route(a) :
  ints_op_route(a, b, c, d))))))));
