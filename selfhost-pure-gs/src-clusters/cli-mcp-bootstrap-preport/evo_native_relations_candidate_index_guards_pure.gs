fn candidate_dormant_kind(kind_code: int) -> int =
  kind_code == 1 ? 1 : (kind_code == 2 ? 2 : 0);

fn dormant_fallback_guard(is_readonly: int) -> int =
  is_readonly != 0 ? 0 : 1;

fn empty_expr_scan_mode(expr_len: int, has_cand: int, has_proj: int) -> int =
  expr_len != 0 ? 0 :
  (has_cand != 0 ? 1 :
  (has_proj != 0 ? 2 : 3));

fn readonly_subset_mode(is_readonly: int, existing: int, primary_all_slots: int) -> int =
  (is_readonly != 0 && existing == 0) ? (primary_all_slots != 0 ? 1 : 2) : 0;

fn subset_index_eligible(is_grams: int, all_slots_found: int) -> int =
  (is_grams == 0 && all_slots_found != 0) ? 1 : 0;

fn subset_best_pick(has_best: int, size: int, best_size: int) -> int =
  (has_best == 0 || size < best_size) ? 1 : 0;

fn subset_early_stop(size: int) -> int =
  size == 0 ? 1 : 0;

fn entry_match_emit(has_entry: int, key_eq: int) -> int =
  (has_entry != 0 && key_eq != 0) ? 1 : 0;

fn delta_budget_check(work: int, root_start: int, root_credit: int, delta_budget: int) -> int =
  (work - root_start >= root_credit) ? 2 :
  (work >= delta_budget ? 3 : 1);

fn base_dep_kind(is_cached: int, is_base: int, is_join: int) -> int =
  is_cached != 0 ? 1 :
  (is_base != 0 ? 2 :
  (is_join != 0 ? 3 : 4));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28301 :
  (op == 2 ? candidate_dormant_kind(a) :
  (op == 3 ? dormant_fallback_guard(a) :
  (op == 4 ? empty_expr_scan_mode(a, b, c) :
  (op == 5 ? readonly_subset_mode(a, b, c) :
  (op == 6 ? subset_index_eligible(a, b) :
  (op == 7 ? subset_best_pick(a, b, c) :
  (op == 8 ? subset_early_stop(a) :
  (op == 9 ? entry_match_emit(a, b) :
  (op == 10 ? delta_budget_check(a, b, c, d) :
  (op == 11 ? base_dep_kind(a, b, c) : 0))))))))));
