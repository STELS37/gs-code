fn dense_absorb_ok(parent_uses: int, parent_has_desc: int) -> int =
  (parent_uses == 1 && parent_has_desc != 0) ? 1 : 0;

fn dense_opportunity_ok(absorbed_sz: int, has_map: int, count: int, active: int, complete: int, parent_uses: int) -> int =
  (absorbed_sz > 0 || has_map != 0 || count > active || (complete != 0 && parent_uses > 1)) ? 1 : 0;

fn dense_chain_len_ok(chain_len: int) -> int =
  chain_len <= 64 ? 1 : 0;

fn dense_skip_node(reachable: int, absorbed: int) -> int =
  (reachable == 0 || absorbed != 0) ? 1 : 0;

fn dense_fused_delta(chain_len: int) -> int =
  chain_len > 0 ? chain_len - 1 : 0;

fn local_capture_step_ok(is_ints_get: int, name_match: int, arg1_is_var: int, arg1_clock_match: int) -> int =
  (is_ints_get != 0 && name_match != 0 && (arg1_is_var == 0 || arg1_clock_match == 0)) ? 0 : 1;

fn scalar_type_ok(type_code: int) -> int =
  (type_code == 1 || type_code == 2) ? 1 : 0;

fn stream_expr_ok(has_result: int) -> int =
  has_result != 0 ? 1 : 0;

fn evo_dense_graph_stream(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? dense_absorb_ok(a, b) :
  (op == 1 ? dense_opportunity_ok(a, b, c, d, e, f) :
  (op == 2 ? dense_chain_len_ok(a) :
  (op == 3 ? dense_skip_node(a, b) :
  (op == 4 ? dense_fused_delta(a) :
  (op == 5 ? local_capture_step_ok(a, b, c, d) :
  (op == 6 ? scalar_type_ok(a) :
  stream_expr_ok(a))))))));
