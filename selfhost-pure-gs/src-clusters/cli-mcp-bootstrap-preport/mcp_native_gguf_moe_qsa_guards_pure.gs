fn moe_arch_ok(arch_code: int) -> int =
  arch_code == 1 ? 1 : 0;

fn moe_dims_ok(h: int, d: int, e_cnt: int, k_cnt: int, shared: int, layers: int) -> int =
  (h > 0 && d > 0 && e_cnt > 0 && k_cnt > 0 && shared > 0 && layers > 0) ? 1 : 0;

fn moe_layer_ok(closed: int, layer: int, layers: int) -> int =
  (closed == 0 && layer < layers) ? 1 : 0;

fn moe_expert_ok(expert_id: int, expert_cnt: int) -> int =
  expert_id < expert_cnt ? 1 : 0;

fn moe_single_tok_bytes(always_bytes: int, one_exp_bytes: int, k_cnt: int) -> int =
  always_bytes + one_exp_bytes * k_cnt;

fn moe_avoided_bytes(routed: int, always: int, one_exp: int, distinct: int) -> int =
  (routed + always) - (one_exp * distinct + always);

fn qsa_ratio_ok(is_recurrent: int, ratio: int) -> int =
  is_recurrent != 0 ? (ratio == 0 ? 1 : 0) : (ratio > 0 ? 1 : 0);

fn qsa_sections_sum_ok(s0: int, s1: int, s2: int, s3: int, rotary_width: int) -> int =
  (s0 + s1 + s2 + s3) * 2 == rotary_width ? 1 : 0;

fn mcp_gguf_moe_qsa(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? moe_arch_ok(a) :
  (op == 1 ? moe_dims_ok(a, b, c, d, e, f) :
  (op == 2 ? moe_layer_ok(a, b, c) :
  (op == 3 ? moe_expert_ok(a, b) :
  (op == 4 ? moe_single_tok_bytes(a, b, c) :
  (op == 5 ? moe_avoided_bytes(a, b, c, d) :
  (op == 6 ? qsa_ratio_ok(a, b) :
  qsa_sections_sum_ok(a, b, c, d, e))))))));
