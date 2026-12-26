fn pipe_route_budget_ok(sizes_ok: int, max_threads_ok: int, obj_ok: int) -> int =
  (sizes_ok != 0 && max_threads_ok != 0 && obj_ok != 0) ? 1 : 0;

fn pipe_ordinary_threads(has_cfg: int, cfg_val: int, tokens: int) -> int =
  has_cfg != 0 ? cfg_val : (tokens == 1 ? 2 : 4);

fn pipe_economy_threads(ceiling: int, base: int) -> int =
  (((ceiling < base ? ceiling : base) / 2) > 1) ? ((ceiling < base ? ceiling : base) / 2) : 1;

fn pipe_depth_clamp(max_depth: int, layer_count: int) -> int =
  ((layer_count > 1 ? (layer_count - 1) : 0) < max_depth) ?
  (layer_count > 1 ? (layer_count - 1) : 0) : max_depth;

fn pipe_budget_clamp(res_enabled: int, max_bytes: int, res_budget: int, est_bytes: int) -> int =
  res_enabled == 0 ? max_bytes :
  (((res_budget > est_bytes ? (res_budget - est_bytes) : 0) < max_bytes) ?
  (res_budget > est_bytes ? (res_budget - est_bytes) : 0) : max_bytes);

fn pipe_prefetch_route_count(can_thread: int, base_gt_econ: int, budget: int, depth: int, max_req: int) -> int =
  1 + ((can_thread != 0 && base_gt_econ != 0) ? 1 : 0) +
  ((budget > 0 && depth > 0 && max_req > 0) ? (2 + ((can_thread != 0 && base_gt_econ != 0) ? 1 : 0)) : 0);

fn pipe_discard_reason(overlap: int, serial_mismatch: int, granted_lt_req: int, pf_mismatch: int, bypass: int, deferred: int) -> int =
  (overlap != 0 || serial_mismatch != 0) ? 1 :
  ((granted_lt_req != 0 || pf_mismatch != 0) ? 2 :
  (bypass != 0 ? 3 :
  (deferred != 0 ? 4 : 0)));

fn pipe_effective_threads(requested: int, granted: int) -> int =
  requested < granted ? requested : granted;

fn mcp_pipeline_route(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? pipe_route_budget_ok(a, b, c) :
  (op == 1 ? pipe_ordinary_threads(a, b, c) :
  (op == 2 ? pipe_economy_threads(a, b) :
  (op == 3 ? pipe_depth_clamp(a, b) :
  (op == 4 ? pipe_budget_clamp(a, b, c, d) :
  (op == 5 ? pipe_prefetch_route_count(a, b, c, d, e) :
  (op == 6 ? pipe_discard_reason(a, b, c, d, e, f) :
  pipe_effective_threads(a, b))))))));
