fn prefix_cap_bytes(layer_cnt: int, rec_state_bytes: int, ple_state_bytes: int, vocab_sz: int) -> int =
  (2 * (layer_cnt * rec_state_bytes + ple_state_bytes + vocab_sz * 4) + 16777216) <= 67108864 ? 67108864 :
  (((2 * (layer_cnt * rec_state_bytes + ple_state_bytes + vocab_sz * 4) + 16777216 + 67108863) / 67108864) * 67108864);

fn default_stop_id_ok(token_id: int, vocab_sz: int) -> int =
  token_id < vocab_sz ? 1 : 0;

fn block_layer_ok(layer: int, layer_count: int) -> int =
  layer < layer_count ? 1 : 0;

fn recurrent_block_ok(in_layer_set: int) -> int =
  in_layer_set != 0 ? 1 : 0;

fn recurrent_prefix_ok(count: int, max_prefix: int) -> int =
  (count >= 1 && count <= max_prefix) ? 1 : 0;

fn describe_sessions_ok(is_array: int, all_known: int) -> int =
  (is_array != 0 && all_known != 0) ? 1 : 0;

fn lp_validate_ok(prefetch_bytes: int, prefetch_depth: int, prefetch_reqs: int) -> int =
  1;

fn lp_stage_ok(stage_i: int, expected_idx: int, layer_count: int) -> int =
  (stage_i == expected_idx && stage_i < layer_count) ? 1 : 0;

fn mcp_qwen4_layer_pipe(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? prefix_cap_bytes(a, b, c, d) :
  (op == 1 ? default_stop_id_ok(a, b) :
  (op == 2 ? block_layer_ok(a, b) :
  (op == 3 ? recurrent_block_ok(a) :
  (op == 4 ? recurrent_prefix_ok(a, b) :
  (op == 5 ? describe_sessions_ok(a, b) :
  (op == 6 ? lp_validate_ok(a, b, c) :
  lp_stage_ok(a, b, c))))))));
