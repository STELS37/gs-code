fn qwen4_arch_ok(arch_ok: int, hidden: int, val_heads: int, head_width: int, inner_size: int, layer_count: int, rec_len: int) -> int =
  (arch_ok != 0 && hidden > 0 && val_heads > 0 && head_width > 0 && layer_count > 0
   && inner_size == (head_width * val_heads) && rec_len == layer_count) ? 1 : 0;

fn tensor_accum(len_a: int, len_b: int, mismatch_cnt: int, t_bytes: int, prev_bytes: int) -> int =
  (len_a == len_b && mismatch_cnt == 0 && t_bytes > 0) ? (prev_bytes + t_bytes) : 0;

fn session_check(closed: int, unchanged: int, in_layer_set: int, has_wide: int, has_qsa: int, req_kind: int) -> int =
  (closed != 0 || unchanged == 0) ? 0 :
  (req_kind == 0 ? (has_wide != 0 ? 1 : 0) :
  (req_kind == 1 ? (in_layer_set != 0 ? 1 : 0) :
  (req_kind == 2 ? (has_qsa != 0 ? 1 : 0) : 0)));

fn restore_ok(has_saved: int, saved_layer: int, layer: int) -> int =
  (has_saved != 0 && saved_layer == layer) ? 1 : 0;

fn step_rows_ok(hidden_len: int, hidden_size: int, prior_len: int, max_seq: int) -> int =
  (hidden_size > 0 && hidden_len > 0 && (hidden_len % hidden_size) == 0
   && (prior_len + (hidden_len / hidden_size)) <= max_seq)
    ? (hidden_len / hidden_size) : 0;

fn step_rev_ok(has_expected: int, expected_rev: int, prior_rev: int) -> int =
  (has_expected == 0 || expected_rev == prior_rev) ? 1 : 0;

fn placement_delta(after_val: int, before_val: int) -> int =
  after_val >= before_val ? (after_val - before_val) : 0;

fn exec_block_parent_ok(has_handle: int, handle_layer: int, layer: int, has_parent: int, parent_idx: int, staged_len: int) -> int =
  (has_handle != 0 && handle_layer == layer
   && (has_parent == 0 || parent_idx < staged_len)) ? 1 : 0;

fn exec_block_ctx_len(parent_len: int, parent_rows: int, stage_rows: int, max_seq: int) -> int =
  ((parent_len + parent_rows + stage_rows) <= max_seq) ? (parent_len + parent_rows) : 0;

fn mcp_qwen4_session_block(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? qwen4_arch_ok(a, b, c, d, e, f, g) :
  (op == 1 ? tensor_accum(a, b, c, d, e) :
  (op == 2 ? session_check(a, b, c, d, e, f) :
  (op == 3 ? restore_ok(a, b, c) :
  (op == 4 ? step_rows_ok(a, b, c, d) :
  (op == 5 ? step_rev_ok(a, b, c) :
  (op == 6 ? placement_delta(a, b) :
  (op == 7 ? exec_block_parent_ok(a, b, c, d, e, f) :
  exec_block_ctx_len(a, b, c, d)))))))));
