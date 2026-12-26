fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn scaled_event_mode(has_count: int, has_init: int, has_phases: int, has_one_cross: int, has_cert: int) -> int =
  (is_bool(has_count) == 0 || is_bool(has_init) == 0 || is_bool(has_phases) == 0 || is_bool(has_one_cross) == 0 || is_bool(has_cert) == 0) ? 0 :
  (has_count == 0 || has_init == 0) ? 0 :
  (has_phases == 1) ? 1 :
  (has_one_cross == 1) ? 2 :
  (has_cert == 1) ? 3 : 4;

fn one_crossing_seed_ok(has_seeds: int, seeds_len: int, width: int, all_rooted: int) -> int =
  (is_bool(has_seeds) == 0 || seeds_len < 0 || width < 0 || is_bool(all_rooted) == 0) ? 0 :
  (has_seeds == 1 && seeds_len == width && width > 0 && all_rooted == 1) ? 1 : 0;

fn constant_int_div(n_abs: int, scale: int) -> int =
  (n_abs < 0 || scale <= 0) ? 0 :
  ((n_abs % scale) == 0) ? (1 + (n_abs / scale)) : 0;

fn lower_ints_len_ok(len1: int, len2: int) -> int =
  (len1 < 0 || len2 < 0) ? 0 :
  ((len1 + len2) <= 128) ? 1 : 0;

fn lower_ints_get_kind(const_ok: int, idx_lt_len: int) -> int =
  (is_bool(const_ok) == 0 || is_bool(idx_lt_len) == 0) ? 0 :
  (const_ok == 0) ? 0 :
  (idx_lt_len == 1) ? 1 : 2;

fn lower_expr_route(type_kind: int, op_kind: int) -> int =
  (type_kind < 0 || type_kind > 3 || op_kind < 0 || op_kind > 3) ? 0 :
  (type_kind == 0) ? 0 :
  (op_kind == 1) ? ((type_kind == 3) ? 0 : 1) :
  (op_kind == 2) ? 2 :
  (op_kind == 3) ? 3 : 4;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26401) ? (
    (op == 0) ? scaled_event_mode(a1, a2, a3, a4, a5) :
    (op == 1) ? one_crossing_seed_ok(a1, a2, a3, a4) :
    (op == 2) ? constant_int_div(a1, a2) :
    (op == 3) ? lower_ints_len_ok(a1, a2) :
    (op == 4) ? lower_ints_get_kind(a1, a2) :
    (op == 5) ? lower_expr_route(a1, a2) : 0
  ) : 0;
