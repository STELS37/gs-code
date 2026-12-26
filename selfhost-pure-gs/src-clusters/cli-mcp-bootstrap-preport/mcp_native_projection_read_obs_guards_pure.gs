fn min2(x: int, y: int) -> int = x < y ? x : y;

fn projection_budget_per_view(max_obs_bytes: int, res_budget: int) -> int =
  min2(min2(max_obs_bytes, res_budget), 65536);

fn projection_evict_needed(retained_bytes: int, record_bytes: int, budget: int, facts_size: int) -> int =
  (record_bytes <= budget && (retained_bytes + record_bytes) > budget && facts_size > 0) ? 1 : 0;

fn eval_obs_enabled(per_view: int, deps_len: int) -> int =
  (per_view > 0 && deps_len > 0) ? 1 : 0;

fn eval_budget_ok(bytes: int, transient: int, per_view: int) -> int =
  (bytes + transient) <= per_view ? 1 : 0;

fn bind_transient_cost(key_len: int) -> int =
  40 + 2 * key_len;

fn binding_get_cost(key_len: int, trace_bytes: int) -> int =
  64 + 2 * key_len + trace_bytes;

fn memo_observe_route(collapsed: int, has_aliases: int, is_record_obj: int, is_gen_seq: int, op_code: int) -> int =
  (collapsed == 1 || op_code == 1 || has_aliases == 0) ? 0 :
  (op_code == 2 && is_record_obj == 1) ? 1 :
  (op_code == 3 && is_gen_seq == 1) ? 2 :
  (op_code == 4 && is_gen_seq == 1) ? 3 : 0;

fn seq_get_index_ok(is_safe_int: int, index_hi: int, index_lo: int) -> int =
  (is_safe_int == 1 && index_hi == 0 && index_lo < 4294967295) ? 1 : 0;

fn mcp_native_projection_read_obs_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? projection_budget_per_view(a, b) :
  op == 2 ? projection_evict_needed(a, b, c, d) :
  op == 3 ? eval_obs_enabled(a, b) :
  op == 4 ? eval_budget_ok(a, b, c) :
  op == 5 ? bind_transient_cost(a) :
  op == 6 ? binding_get_cost(a, b) :
  op == 7 ? memo_observe_route(a, b, c, d, e) :
  op == 8 ? seq_get_index_ok(a, b, c) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mcp_native_projection_read_obs_dispatch(op, a, b, c, d, e, f, g);
