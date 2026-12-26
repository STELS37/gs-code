fn evo_tag() -> int = 29601;

fn lexical_keys_admit(has_coverage: int, in_coverage: int) -> int =
  has_coverage == 0 ? 1 : (in_coverage != 0 ? 1 : 0);

fn lexical_query_clause_admit(words_len: int) -> int =
  words_len > 0 ? 1 : 0;

fn lexical_accepts_clause(alt0_freq: int, alt1_freq: int) -> int =
  (alt0_freq > 0 || alt1_freq > 0) ? 1 : 0;

fn lexical_weight_floor(idf_positive: int, idf_scaled: int) -> int =
  idf_positive != 0 ? (idf_scaled > 0 ? idf_scaled : 1) : 1;

fn lexical_rank_ratio_milli(doc_len: int, avg_len: int) -> int =
  avg_len > 0 ? (doc_len * 1000) / avg_len : 0;

fn workspace_pages(length: int) -> int =
  length <= 0 ? 1 : (((length * 8) + 65535) / 65536);

fn workspace_grow_missing(needed_pages: int, current_pages: int) -> int =
  needed_pages > current_pages ? (needed_pages - current_pages) : 0;

fn expr_supported(type_ok: int, op_ok: int, has_text: int, text_op_ok: int, args_ok: int) -> int =
  (type_ok != 0 && op_ok != 0 && (has_text == 0 || text_op_ok != 0) && args_ok != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? lexical_keys_admit(a, b) :
  op == 2 ? lexical_query_clause_admit(a) :
  op == 3 ? lexical_accepts_clause(a, b) :
  op == 4 ? lexical_weight_floor(a, b) :
  op == 5 ? lexical_rank_ratio_milli(a, b) :
  op == 6 ? workspace_pages(a) :
  op == 7 ? workspace_grow_missing(a, b) :
  op == 8 ? expr_supported(a, b, c, d, e) :
  999;
