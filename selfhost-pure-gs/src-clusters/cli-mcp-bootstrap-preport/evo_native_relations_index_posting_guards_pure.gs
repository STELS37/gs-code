fn ensure_index_short_circuit(is_primary: int, has_resident: int, is_grams: int, oversize_eq_rev: int) -> int =
  is_primary != 0 ? 1 :
  (has_resident != 0 ? 2 :
  ((is_grams != 0 && oversize_eq_rev != 0) ? 0 : 3));

fn ensure_index_direct_mode(is_grams: int, has_columns: int, is_packed: int, has_key_entries: int) -> int =
  (is_grams == 0 && has_columns != 0 && is_packed != 0 && has_key_entries != 0) ? 1 : 0;

fn posting_budget_guard(is_grams: int, entries: int, max_demand_entries: int) -> int =
  (is_grams != 0 && entries >= max_demand_entries) ? 0 : 1;

fn ensure_posting_reuse(resident: int, covered_undef: int, keys_has_covered: int) -> int =
  (resident != 0 && (covered_undef != 0 || keys_has_covered != 0)) ? 1 : 0;

fn ensure_posting_try_full(resident: int, overflow_undef: int, table_size: int, overflow_rows: int) -> int =
  (resident == 0 && (overflow_undef != 0 || table_size * 2 < overflow_rows)) ? 1 : 0;

fn posting_sample_stride(req_len: int) -> int =
  req_len <= 16 ? 1 : (req_len + 15) / 16;

fn posting_sample_stop(sampled_rows: int) -> int =
  sampled_rows == 64 ? 1 : 0;

fn failed_posting_skip(has_failed: int, key_eq: int, rev_eq: int) -> int =
  (has_failed != 0 && key_eq != 0 && rev_eq != 0) ? 0 : 1;

fn lexical_ensure_reuse(resident: int, covers: int, max_demand_entries: int, has_failed: int, key_eq: int, rev_eq: int) -> int =
  (resident != 0 && covers != 0) ? 2 :
  (max_demand_entries == 0 ? 0 :
  ((has_failed != 0 && key_eq != 0 && rev_eq != 0) ? 3 : 1));

fn posting_zero_cap(max_demand_entries: int) -> int =
  max_demand_entries == 0 ? 0 : 1;

fn lexical_stats_bytes(is_lexical: int, base_bytes: int) -> int =
  is_lexical != 0 ? base_bytes + 64 : base_bytes;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 27901 :
  (op == 2 ? ensure_index_short_circuit(a, b, c, d) :
  (op == 3 ? ensure_index_direct_mode(a, b, c, d) :
  (op == 4 ? posting_budget_guard(a, b, c) :
  (op == 5 ? ensure_posting_reuse(a, b, c) :
  (op == 6 ? ensure_posting_try_full(a, b, c, d) :
  (op == 7 ? posting_sample_stride(a) :
  (op == 8 ? posting_sample_stop(a) :
  (op == 9 ? failed_posting_skip(a, b, c) :
  (op == 10 ? lexical_ensure_reuse(a, b, c, d, e, f) :
  (op == 11 ? posting_zero_cap(a) :
  (op == 12 ? lexical_stats_bytes(a, b) : 0)))))))))));
