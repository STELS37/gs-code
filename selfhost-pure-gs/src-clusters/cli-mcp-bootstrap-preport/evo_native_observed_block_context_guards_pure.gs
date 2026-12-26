fn namespace_fits_limit(ns_len: int, limit: int) -> int =
  (2 * ns_len + 256) <= limit ? 1 : 0;

fn clamp_max_65536(v: int) -> int =
  v < 65536 ? v : 65536;

fn observed_max_bytes(scope_budget: int, by_id_size: int) -> int =
  (by_id_size == 0) ? 128 :
  (clamp_max_65536(scope_budget / (2 * by_id_size)) > 128 ? clamp_max_65536(scope_budget / (2 * by_id_size)) : 128);

fn observed_proof_reuse_hit(reuse_flag: int, is_new_owned: int, is_rows_kind: int) -> int =
  (reuse_flag == 1 && is_new_owned == 1 && is_rows_kind == 0) ? 1 : 0;

fn repair_memo_hit(same_mask: int, same_n: int, same_len_uses: int, same_whole: int, same_len: int, same_points: int, same_uses: int) -> int =
  (same_mask == 1 && same_n == 1 && same_len_uses == 1 && same_whole == 1 && same_len == 1 && same_points == 1 && same_uses == 1) ? 1 : 0;

fn repair_memo_evict_needed(repair_ev_size: int) -> int =
  repair_ev_size >= 64 ? 1 : 0;

fn incidence_route(incidence: int, is_num_or_keyed: int, is_whole: int, is_length: int) -> int =
  incidence == 0 ? 0 :
  (is_num_or_keyed == 1 && is_whole == 0) ? 1 :
  is_length == 1 ? 2 : 0;

fn observe_field_index_ok(is_safe_int: int, index_hi: int, index_lo: int) -> int =
  (is_safe_int == 1 && index_hi == 0 && index_lo < 4294967295) ? 1 : 0;

fn observe_field_needs_read(is_whole: int, has_point: int) -> int =
  (is_whole == 0 && has_point == 0) ? 1 : 0;

fn evo_native_observed_block_context_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  op == 1 ? namespace_fits_limit(a, b) :
  op == 2 ? observed_max_bytes(a, b) :
  op == 3 ? observed_proof_reuse_hit(a, b, c) :
  op == 4 ? repair_memo_hit(a, b, c, d, e, f, g) :
  op == 5 ? repair_memo_evict_needed(a) :
  op == 6 ? incidence_route(a, b, c, d) :
  op == 7 ? observe_field_index_ok(a, b, c) :
  op == 8 ? observe_field_needs_read(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  evo_native_observed_block_context_dispatch(op, a, b, c, d, e, f, g);
