fn mcp_tag() -> int = 30202;

fn cfg_edge_valid(target_idx: int, action_count: int) -> int =
  target_idx < action_count ? 1 : 0;

fn cfg_live_in_changed(new_live_in: int, old_live_in: int) -> int =
  new_live_in != old_live_in ? 1 : 0;

fn cfg_reg_preserved_ok(is_preserved: int, already_saved: int, score: int) -> int =
  (is_preserved == 0 || already_saved != 0 || score > 2) ? 1 : 0;

fn cfg_candidate_pool(crosses_calls: int) -> int =
  crosses_calls != 0 ? 1 : 2;

fn cfg_verify_live_ok(has_loc: int, key_duplicate: int) -> int =
  (has_loc != 0 && key_duplicate == 0) ? 1 : 0;

fn cfg_call_clobber_ok(in_across_calls: int, is_volatile_reg: int) -> int =
  (in_across_calls == 0 || is_volatile_reg == 0) ? 1 : 0;

fn arena_result_valid(res_idx: int, values_len: int) -> int =
  res_idx < values_len ? 1 : 0;

fn arena_words_valid(words: int) -> int =
  words >= 1 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? cfg_edge_valid(a, b) :
  op == 2 ? cfg_live_in_changed(a, b) :
  op == 3 ? cfg_reg_preserved_ok(a, b, c) :
  op == 4 ? cfg_candidate_pool(a) :
  op == 5 ? cfg_verify_live_ok(a, b) :
  op == 6 ? cfg_call_clobber_ok(a, b) :
  op == 7 ? arena_result_valid(a, b) :
  op == 8 ? arena_words_valid(a) :
  999;
