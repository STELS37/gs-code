fn fanout_cap_ok(is_ints: int, is_input: int, len_eq: int, is_local: int) -> int =
  (is_ints == 0 || is_input != 0 || (len_eq != 0 && is_local != 0)) ? 1 : 0;

fn fanout_profit_ok(desc_sz: int, src_iters: int, red_iters: int, length: int, has_alg: int, any_shared_use: int) -> int =
  (desc_sz > 0 && (src_iters + red_iters) >= length && (has_alg != 0 || red_iters > 0 || any_shared_use != 0)) ? 1 : 0;

fn fanout_stage_arg_route(is_ints: int, is_scalar_cap: int) -> int =
  is_ints == 0 ? 1 : (is_scalar_cap != 0 ? 2 : 3);

fn fanout_fold_cap_ok(is_ints: int, is_input: int, len_eq: int, scalar_term: int, is_local: int) -> int =
  (is_ints == 0 || is_input != 0 || (len_eq != 0 && scalar_term != 0 && is_local != 0)) ? 1 : 0;

fn fanout_absorb_ok(parent_uses: int, parent_has_desc: int) -> int =
  (parent_uses == 1 && parent_has_desc != 0) ? 1 : 0;

fn fanout_src_iters_add(src_iters: int, d_count: int) -> int =
  src_iters + (d_count > 0 ? d_count : 0);

fn fanout_alg_chain_inc(cnt: int, composed_ok: int, optimized: int) -> int =
  cnt + ((composed_ok != 0 && optimized != 0) ? 1 : 0);

fn fanout_slot_extent_needed(slot_len: int, length: int) -> int =
  slot_len == length ? 0 : 1;

fn evo_fanout_stage(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? fanout_cap_ok(a, b, c, d) :
  (op == 1 ? fanout_profit_ok(a, b, c, d, e, f) :
  (op == 2 ? fanout_stage_arg_route(a, b) :
  (op == 3 ? fanout_fold_cap_ok(a, b, c, d, e) :
  (op == 4 ? fanout_absorb_ok(a, b) :
  (op == 5 ? fanout_src_iters_add(a, b) :
  (op == 6 ? fanout_alg_chain_inc(a, b, c) :
  fanout_slot_extent_needed(a, b))))))));
