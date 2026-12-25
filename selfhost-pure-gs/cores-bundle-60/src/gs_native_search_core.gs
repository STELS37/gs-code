fn stem_extent_valid(text_len:int, out_len:int, whole_text:int) -> int =
  (out_len <= text_len && (whole_text == 1 || out_len > 0)) ? 1 : 0;

fn fold_yo_cp(cp:int) -> int =
  cp == 1105 ? 1077 :
  cp == 1025 ? 1045 :
  cp;

fn doc_length(c0:int, c1:int, c2:int) -> int =
  c0 + c1 + c2;

fn lexical_key_allowed(has_cov:int, in_cov:int) -> int =
  (has_cov == 0 || in_cov == 1) ? 1 : 0;

fn lexical_clause_accepts(f0:int, f1:int) -> int =
  (f0 > 0 || f1 > 0) ? 1 : 0;

fn lexical_accepts_all(c1:int, c2:int, c3:int, c4:int) -> int =
  (c1 > 0 && c2 > 0 && c3 > 0 && c4 > 0) ? 1 : 0;

fn bm25_scale_num_milli(doc_len:int, avg_len:int) -> int =
  avg_len > 0 ? (300 * avg_len + 900 * doc_len) : 300;

fn bm25_idf_positive(doc_count:int, doc_freq:int) -> int =
  doc_count > 2 * doc_freq ? 1 : 0;

fn bm25_term_num(weight_milli:int, freq:int) -> int =
  weight_milli * freq * 22;

fn memory_pages_needed(extent:int) -> int =
  extent == 0 ? 0 :
  extent <= 16384 ? 1 :
  extent <= 32768 ? 2 :
  extent <= 49152 ? 3 :
  extent <= 65536 ? 4 :
  5;

fn phrase_match_possible(doc_len:int, phrase_len:int) -> int =
  (phrase_len > 0 && doc_len >= phrase_len) ? 1 : 0;

fn dispatch(op:int, s1:int, s2:int, s3:int, s4:int) -> int =
  op == 1 ? stem_extent_valid(s1, s2, s3) :
  op == 2 ? fold_yo_cp(s1) :
  op == 3 ? doc_length(s1, s2, s3) :
  op == 4 ? lexical_key_allowed(s1, s2) :
  op == 5 ? lexical_clause_accepts(s1, s2) :
  op == 6 ? lexical_accepts_all(s1, s2, s3, s4) :
  op == 7 ? bm25_scale_num_milli(s1, s2) :
  op == 8 ? bm25_idf_positive(s1, s2) :
  op == 9 ? bm25_term_num(s1, s2) :
  op == 10 ? memory_pages_needed(s1) :
  op == 11 ? phrase_match_possible(s1, s2) :
  op == 12 ? (s1 > 0 ? 1 : 0) :
  (0 - 99);
