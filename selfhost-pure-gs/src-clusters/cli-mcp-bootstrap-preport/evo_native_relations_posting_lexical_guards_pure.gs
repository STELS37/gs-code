// Pure-GS W288 guard module: evo_native_relations_posting_lexical_guards_pure
// Source: src/evolution.mjs:23246-23345 (posting index selection, lexical BM25 fallback, ordered flag)

fn tag_id() -> int = 28801;

fn posting_eligible(has_limit: int, parts_len: int, is_table: int, has_bounds: int, lower_ge_upper: int) -> int =
  (has_limit > 0 && parts_len > 0 && is_table > 0 && !(has_bounds > 0 && lower_ge_upper > 0)) ? 1 : 0;

fn match_clause_skip(needle_len: int, is_candidate: int, existing: int, equality_size: int) -> int =
  needle_len < 3 ? 1 :
  (is_candidate > 0 && existing == 0) ? 2 :
  (existing == 0 && equality_size <= 32) ? 3 : 0;

fn posting_replace_allowed(same_index: int, has_covered: int, keys_has_covered: int) -> int =
  (same_index > 0 && has_covered > 0 && keys_has_covered == 0) ? 0 : 1;

fn select_better_posting(has_posting: int, cur_size: int, cand_size: int) -> int =
  (has_posting == 0 || cand_size < cur_size) ? 1 : 0;

fn posting_keep_after_size(posting_size: int, equality_size: int) -> int =
  posting_size > equality_size ? 0 : 1;

fn lexical_eligible(has_lexical: int, has_limit: int, parts_len: int, clause_count: int, has_bounds: int, lower_ge_upper: int) -> int =
  (has_lexical > 0 && has_limit > 0 && parts_len > 0 && clause_count > 0 && !(has_bounds > 0 && lower_ge_upper > 0)) ? 1 : 0;

fn lexical_candidate_ready(has_index: int, has_coverage: int, all_keys_covered: int) -> int =
  (has_index > 0 && (has_coverage == 0 || all_keys_covered > 0)) ? 1 : 0;

fn lexical_posting_admitted(best_cost: int, equality_size: int, is_table: int) -> int =
  (best_cost <= equality_size || is_table == 0) ? 1 : 0;

fn lexical_doc_cache_admit(cache_size: int) -> int =
  cache_size < 64 ? 1 : 0;

fn lexical_avg_len(doc_count: int, total_len: int) -> int =
  doc_count > 0 ? total_len / doc_count : 0;

fn ordered_route_ok(has_posting: int, has_lex_posting: int, ranked: int, is_base: int, key_len: int, key_is_int: int, parts_ok: int) -> int =
  (has_posting == 0 && has_lex_posting == 0 && ranked == 0 && is_base > 0 && key_len == 1 && key_is_int > 0 && parts_ok > 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? posting_eligible(a, b, c, d, e) :
  op == 3 ? match_clause_skip(a, b, c, d) :
  op == 4 ? posting_replace_allowed(a, b, c) :
  op == 5 ? select_better_posting(a, b, c) :
  op == 6 ? posting_keep_after_size(a, b) :
  op == 7 ? lexical_eligible(a, b, c, d, e, f) :
  op == 8 ? lexical_candidate_ready(a, b, c) :
  op == 9 ? lexical_posting_admitted(a, b, c) :
  op == 10 ? lexical_doc_cache_admit(a) :
  op == 11 ? lexical_avg_len(a, b) :
  op == 12 ? ordered_route_ok(a, b, c, d, e, f, g) :
  0;
