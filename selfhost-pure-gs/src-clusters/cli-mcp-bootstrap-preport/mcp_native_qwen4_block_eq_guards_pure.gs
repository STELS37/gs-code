fn qwen4_batch_mode(is_recurrent: int, staged_len: int) -> int =
  staged_len > 1 ? (is_recurrent != 0 ? 1 : 2) : 0;

fn qwen4_routing_span(start: int, rows: int, k: int) -> int =
  ((start * k) * 10000) + ((start + rows) * k);

fn qwen4_result_hdr(length: int, rows: int, revision: int) -> int =
  ((length + rows) * 1000) + (revision + 1);

fn qwen4_check_rev(closed: int, has_expected: int, expected_rev: int, revision: int) -> int =
  closed != 0 ? 0 :
  ((has_expected == 0 || expected_rev == revision) ? 1 : 0);

fn qwen4_restore_rev(has_saved: int, saved_layer: int, layer: int, cur_rev: int) -> int =
  (has_saved != 0 && saved_layer == layer) ? (cur_rev + 1) : 0;

fn qwen4_stage_ok(res_len: int, width: int, cur_len: int, max_seq: int, tok_len: int, all_tok_ok: int) -> int =
  (width > 0 && res_len > 0 && (res_len % width) == 0
   && (cur_len + (res_len / width)) <= max_seq
   && tok_len == (res_len / width) && all_tok_ok != 0)
    ? (res_len / width) : 0;

fn qwen4_static_cache(in_cache: int, is_recurrent: int) -> int =
  in_cache != 0 ? 1 : (is_recurrent != 0 ? 2 : 3);

fn qwen4_cost_geom_filter(has_match: int, blk_idx: int, count: int) -> int =
  (has_match == 0 || blk_idx < count) ? 1 : 0;

fn qwen4_equal_block_states(same_ref: int, both_valid: int, same_layer: int, same_kind: int, same_ple: int, rec_eq: int, ple_eq: int) -> int =
  same_ref != 0 ? 1 :
  ((both_valid != 0 && same_layer != 0 && same_kind != 0 && same_ple != 0 && rec_eq != 0 && ple_eq != 0) ? 1 : 0);

fn mcp_qwen4_block_eq(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? qwen4_batch_mode(a, b) :
  (op == 1 ? qwen4_routing_span(a, b, c) :
  (op == 2 ? qwen4_result_hdr(a, b, c) :
  (op == 3 ? qwen4_check_rev(a, b, c, d) :
  (op == 4 ? qwen4_restore_rev(a, b, c, d) :
  (op == 5 ? qwen4_stage_ok(a, b, c, d, e, f) :
  (op == 6 ? qwen4_static_cache(a, b) :
  (op == 7 ? qwen4_cost_geom_filter(a, b, c) :
  qwen4_equal_block_states(a, b, c, d, e, f, g)))))))));
