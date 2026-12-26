fn rec_prefix_len(first_false_idx: int, layer_count: int) -> int =
  first_false_idx == 1000000 ? layer_count : first_false_idx;

fn prepare_batch_ok(closed: int, has_expected: int, expected_rev: int, rev: int, tok_len: int, cur_len: int, max_seq: int) -> int =
  (closed == 0 && (has_expected == 0 || expected_rev == rev) && tok_len > 0 && (cur_len + tok_len) <= max_seq) ? 1 : 0;

fn batch_end_len(all_ids_ok: int, cur_len: int, tok_len: int) -> int =
  all_ids_ok != 0 ? (cur_len + tok_len) : 0;

fn logits_sel_ok(language: int, logits_kind: int) -> int =
  (language == 0 || logits_kind == 0 || logits_kind == 1) ? 1 : 0;

fn head_slice_off(logits_kind: int, data_len: int, width: int) -> int =
  logits_kind == 0 ? (data_len >= width ? (data_len - width) : 0) : 0;

fn prefetch_delta(after_val: int, before_val: int) -> int =
  after_val >= before_val ? (after_val - before_val) : 0;

fn prefix_restore_ok(has_saved: int, saved_cnt: int, count: int, saved_lang: int, lang: int) -> int =
  (has_saved != 0 && saved_cnt == count && saved_lang == lang) ? 1 : 0;

fn step_async_ok(closed: int, has_exp: int, exp_rev: int, rev: int, tok_len: int, cur_len: int, max_seq: int) -> int =
  (closed == 0 && (has_exp == 0 || exp_rev == rev) && tok_len > 0 && (cur_len + tok_len) <= max_seq) ? 1 : 0;

fn step_async_route(has_pipeline: int, has_knowledge: int) -> int =
  has_pipeline == 0 ? 0 : (has_knowledge != 0 ? 2 : 1);

fn mcp_qwen4_prefix_eval(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? rec_prefix_len(a, b) :
  (op == 1 ? prepare_batch_ok(a, b, c, d, e, f, g) :
  (op == 2 ? batch_end_len(a, b, c) :
  (op == 3 ? logits_sel_ok(a, b) :
  (op == 4 ? head_slice_off(a, b, c) :
  (op == 5 ? prefetch_delta(a, b) :
  (op == 6 ? prefix_restore_ok(a, b, c, d, e) :
  (op == 7 ? step_async_ok(a, b, c, d, e, f, g) :
  step_async_route(a, b)))))))));
