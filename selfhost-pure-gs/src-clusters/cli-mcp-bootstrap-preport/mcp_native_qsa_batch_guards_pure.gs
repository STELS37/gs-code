fn qsa_param_ok(has_tensor: int, non_null_bytes: int, same_shape: int) -> int =
  (has_tensor != 0 && non_null_bytes != 0 && same_shape != 0) ? 1 : 0;

fn qsa_restore_ok(has_saved: int, layer_eq: int) -> int =
  (has_saved != 0 && layer_eq != 0) ? 1 : 0;

fn qsa_step_ok(m_pos: int, prior_len: int, m: int, max_len: int, exp_rev_undef: int, exp_rev_eq: int) -> int =
  (m_pos != 0 && (prior_len + m) <= max_len && (exp_rev_undef != 0 || exp_rev_eq != 0)) ? 1 : 0;

fn qsa_batch_hdr_ok(has_layer: int, is_arr: int, len: int) -> int =
  (has_layer != 0 && is_arr != 0 && len > 0) ? 1 : 0;

fn qsa_batch_parent_ok(is_null: int, parent: int, staged_len: int) -> int =
  (is_null != 0 || parent < staged_len) ? 1 : 0;

fn qsa_kv_bytes_per_tok(layers_sz: int, kv_heads: int, head_w: int, val_w: int) -> int =
  layers_sz * kv_heads * (head_w + val_w) * 4;

fn qsa_pooled_idx_bytes(layers_sz: int, index_w: int) -> int =
  layers_sz * index_w * 4;

fn fb_parallel_backend_ok(has_cpu: int, backend_code: int) -> int =
  (has_cpu != 0 && backend_code >= 1 && backend_code <= 5) ? 1 : 0;

fn mcp_qsa_batch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? qsa_param_ok(a, b, c) :
  (op == 1 ? qsa_restore_ok(a, b) :
  (op == 2 ? qsa_step_ok(a, b, c, d, e, f) :
  (op == 3 ? qsa_batch_hdr_ok(a, b, c) :
  (op == 4 ? qsa_batch_parent_ok(a, b, c) :
  (op == 5 ? qsa_kv_bytes_per_tok(a, b, c, d) :
  (op == 6 ? qsa_pooled_idx_bytes(a, b) :
  fb_parallel_backend_ok(a, b))))))));
