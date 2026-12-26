fn sb_embed_span(seg_off: int, seg_len: int, width: int) -> int =
  ((seg_off * width) * 10000) + ((seg_off + seg_len) * width);

fn sb_route_off(prev_off: int, ids_len: int) -> int =
  prev_off + ids_len;

fn sb_head_start(logits_all: int, data_len: int, width: int) -> int =
  logits_all != 0 ? 0 : (data_len >= width ? (data_len - width) : 0);

fn sb_proj_copy(out_off: int, vocab: int, is_last: int, seg_tok_len: int) -> int =
  ((out_off * vocab) * 1000) + ((is_last != 0 ? 1 : seg_tok_len) * vocab);

fn sb_elim_layer_rows(elim_rows: int, layer_count: int) -> int =
  elim_rows * layer_count;

fn sb_logical_out_rows(logits_all: int, logical_rows: int, prep_len: int) -> int =
  logits_all != 0 ? logical_rows : prep_len;

fn sb_lang_session_ok(has_cls_bytes: int, has_qsa: int, rec_prefix_len: int, layer_count: int) -> int =
  (has_cls_bytes != 0 && (has_qsa != 0 || rec_prefix_len == layer_count)) ? 1 : 0;

fn sb_desc_sessions_ok(is_arr: int, has_prefix: int, is_lang: int) -> int =
  (is_arr != 0 && has_prefix != 0 && is_lang != 0) ? 1 : 0;

fn sb_phys_state_bytes(rec_bytes: int, kv_res: int, idx_res: int, ple_bytes: int) -> int =
  rec_bytes + kv_res + idx_res + ple_bytes;

fn mcp_qwen4_shared_batch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? sb_embed_span(a, b, c) :
  (op == 1 ? sb_route_off(a, b) :
  (op == 2 ? sb_head_start(a, b, c) :
  (op == 3 ? sb_proj_copy(a, b, c, d) :
  (op == 4 ? sb_elim_layer_rows(a, b) :
  (op == 5 ? sb_logical_out_rows(a, b, c) :
  (op == 6 ? sb_lang_session_ok(a, b, c, d) :
  (op == 7 ? sb_desc_sessions_ok(a, b, c) :
  sb_phys_state_bytes(a, b, c, d)))))))));
