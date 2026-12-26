fn route_stream_mode(prefetch_bytes: int, prefetch_depth: int) -> int =
  (prefetch_bytes != 0 && prefetch_depth != 0) ? 1 : 0;

fn step_batch_valid(is_arr: int, req_len: int, logits_ok: int, flags_ok: int, tile_cols: int) -> int =
  (is_arr != 0 && req_len > 0 && logits_ok != 0 && flags_ok != 0 && tile_cols > 0) ? 1 : 0;

fn batch_session_ok(has_handle: int, is_lang: int, already_seen: int) -> int =
  (has_handle != 0 && is_lang != 0 && already_seen == 0) ? 1 : 0;

fn reuse_hit_elim(has_hit: int, tok_len: int, layer_count: int) -> int =
  has_hit != 0 ? (tok_len * layer_count) : 0;

fn prefix_share_elim(logical_rows: int, evaluated_rows: int, layer_count: int) -> int =
  logical_rows >= evaluated_rows ? ((logical_rows - evaluated_rows) * layer_count) : 0;

fn shared_batch_mode(share_prefixes: int, prep_len: int, elim_rows: int) -> int =
  (share_prefixes != 0 && prep_len > 1 && elim_rows != 0) ? 1 : 0;

fn selected_rows(logits_is_last: int, tok_len: int) -> int =
  logits_is_last != 0 ? 1 : tok_len;

fn proj_slice_span(offset: int, rows: int, vocab: int) -> int =
  ((offset * vocab) * 10000) + ((offset + rows) * vocab);

fn reused_tokens_cnt(logical_rows: int, miss_rows: int) -> int =
  logical_rows >= miss_rows ? (logical_rows - miss_rows) : 0;

fn mcp_qwen4_step_batch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? route_stream_mode(a, b) :
  (op == 1 ? step_batch_valid(a, b, c, d, e) :
  (op == 2 ? batch_session_ok(a, b, c) :
  (op == 3 ? reuse_hit_elim(a, b, c) :
  (op == 4 ? prefix_share_elim(a, b, c) :
  (op == 5 ? shared_batch_mode(a, b, c) :
  (op == 6 ? selected_rows(a, b) :
  (op == 7 ? proj_slice_span(a, b, c) :
  reused_tokens_cnt(a, b)))))))));
