// Pure-GS W289 guard module: evo_native_relations_ordered_union_guards_pure
// Source: src/evolution.mjs:23346-23445 (orderedRows, orderedUnion heap, genericUnion route, precedes)

fn tag_id() -> int = 28901;

fn bound_accepts(has_lower: int, lower: int, has_upper: int, upper: int, v: int) -> int =
  ((has_lower == 0 || v > lower) && (has_upper == 0 || v < upper)) ? 1 : 0;

fn index_build_delta(existing: int) -> int =
  existing == 0 ? 1 : 0;

fn better_key(descending: int, a: int, b: int) -> int =
  descending > 0 ? (a > b ? 1 : 0) : (a < b ? 1 : 0);

fn ordered_union_mode(parts_len: int) -> int =
  parts_len == 0 ? 0 :
  parts_len == 1 ? 1 : 2;

fn union_dedup_emit(has_last: int, last_id: int, cur_id: int) -> int =
  (has_last == 0 || cur_id != last_id) ? 1 : 0;

fn generic_union_route(has_lex_posting: int, lex_cost: int, has_posting: int, posting_size: int) -> int =
  (has_lex_posting > 0 && (has_posting == 0 || lex_cost <= posting_size)) ? 1 :
  has_posting > 0 ? 2 : 3;

fn generic_need_seen(distinct_accesses: int, key_count: int, route: int) -> int =
  route == 1 ? (key_count > 1 ? 1 : 0) :
  route == 3 ? (distinct_accesses > 1 ? 1 : 0) : 0;

fn precedes_decision(ranked: int, has_lex: int, rel_a: int, rel_b: int, has_order: int, descending: int, val_a: int, val_b: int) -> int =
  ranked == 0 ? better_key(descending, val_a, val_b) :
  (has_lex > 0 && rel_a != rel_b) ? (rel_a > rel_b ? 1 : 0) :
  (has_order == 0 && val_a != val_b) ? better_key(descending, val_a, val_b) : 2;

fn rank_step_compare(dir_asc: int, rank_a: int, rank_b: int) -> int =
  rank_a == rank_b ? 2 :
  dir_asc > 0 ? (rank_a < rank_b ? 1 : 0) : (rank_a > rank_b ? 1 : 0);

fn tie_id_precedes(id_a: int, id_b: int) -> int =
  id_a < id_b ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? bound_accepts(a, b, c, d, e) :
  op == 3 ? index_build_delta(a) :
  op == 4 ? better_key(a, b, c) :
  op == 5 ? ordered_union_mode(a) :
  op == 6 ? union_dedup_emit(a, b, c) :
  op == 7 ? generic_union_route(a, b, c, d) :
  op == 8 ? generic_need_seen(a, b, c) :
  op == 9 ? precedes_decision(a, b, c, d, e, f, g, 10) :
  op == 10 ? rank_step_compare(a, b, c) :
  op == 11 ? tie_id_precedes(a, b) :
  0;
