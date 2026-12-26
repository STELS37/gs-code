fn choose_precedes_tie(has_best: int, is_asc: int, rank_lt: int, rank_gt: int, id_lt: int) -> int =
  has_best == 0 ? 1 :
  ((rank_lt != 0 && is_asc != 0) ? 1 :
  ((rank_gt != 0 && is_asc == 0) ? 1 :
  ((rank_lt == 0 && rank_gt == 0 && id_lt != 0) ? 1 : 0)));

fn choose_obs_kind(kind_code: int) -> int =
  kind_code == 1 ? 1 : (kind_code == 2 ? 2 : 3);

fn choose_trim_after(has_candidate: int) -> int =
  has_candidate != 0 ? 0 : 1;

fn collect_limit_valid(has_bound: int, is_neg: int, exceeds_max_safe: int) -> int =
  (has_bound != 0 && (is_neg != 0 || exceeds_max_safe != 0)) ? 0 : 1;

fn collect_search_mode_ok(mode_code: int) -> int =
  (mode_code == 1 || mode_code == 2) ? 1 : 0;

fn collect_search_dispatch(mode_code: int, has_raw: int, has_trimmed: int) -> int =
  (mode_code == 1 && has_raw != 0) ? 1 :
  ((mode_code == 2 && has_trimmed != 0) ? 2 : 0);

fn collect_partition_index_kind(has_matches_or_lexical: int, is_primary: int, in_indexes: int) -> int =
  has_matches_or_lexical == 0 ? 0 :
  (is_primary != 0 ? 1 :
  (in_indexes != 0 ? 2 : 3));

fn choose_where_admit(where_ok: int) -> int =
  where_ok != 0 ? 1 : 0;

fn collect_expand_leaf(idx: int, values_len: int) -> int =
  idx == values_len ? 1 : 0;

fn choose_best_found(has_best: int) -> int =
  has_best != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? 28701 :
  (op == 2 ? choose_precedes_tie(a, b, c, d, e) :
  (op == 3 ? choose_obs_kind(a) :
  (op == 4 ? choose_trim_after(a) :
  (op == 5 ? collect_limit_valid(a, b, c) :
  (op == 6 ? collect_search_mode_ok(a) :
  (op == 7 ? collect_search_dispatch(a, b, c) :
  (op == 8 ? collect_partition_index_kind(a, b, c) :
  (op == 9 ? choose_where_admit(a) :
  (op == 10 ? collect_expand_leaf(a, b) :
  (op == 11 ? choose_best_found(a) : 0))))))))));
