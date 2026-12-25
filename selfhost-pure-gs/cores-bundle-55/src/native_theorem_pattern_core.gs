fn min2(a: int, b: int) -> int = a <= b ? a : b;

fn valid_row_header(is_arr: int, len_odd: int, flat_len: int) -> int =
  is_arr == 1 && len_odd == 0 && flat_len <= 128 ? 1 : 0;

fn valid_col_entry(safe_int: int, has_last: int, last: int, idx: int, coeff_ok: int, coeff_len: int) -> int =
  safe_int == 1 && (has_last == 0 || idx > last) && idx < 512 && coeff_ok == 1 && coeff_len >= 1 && coeff_len <= 2048 ? 1 : 0;

fn cmp_u(a: int, b: int) -> int =
  a < b ? 0 : (a == b ? 1 : 2);

fn anchor_kind(motifs_len: int, rows_len: int) -> int =
  motifs_len > 0 ? 2 : (rows_len == 1 ? 1 : 0);

fn anchors_cap(pair_count: int, row_shape_count: int) -> int =
  min2(min2(pair_count, 8) + row_shape_count, 10);

fn valid_embedding_core(is_arr: int, inputs_len: int, any_empty: int) -> int =
  is_arr == 1 && inputs_len >= 1 && inputs_len <= 128 && any_empty == 0 ? 1 : 0;

fn select_better_row(has_sel: int, cand_len: int, cur_len: int, count: int, cur_bound: int) -> int =
  cand_len > 0 && (has_sel == 0 || cand_len < cur_len || (cand_len == cur_len && count > cur_bound)) ? 1 : 0;

fn search_early_break(choices_len: int, bound: int, pairs_len: int) -> int =
  choices_len == 1 && bound == pairs_len ? 1 : 0;

fn bind_action(k: int, pairs_len: int, map_has: int, coeff_ok: int, used_has: int) -> int =
  k == pairs_len ? 1 :
  map_has == 1 ? (coeff_ok == 1 ? 2 : 3) :
  (coeff_ok == 1 && used_has == 0 ? 4 : 0);

fn pair_tick_cost(left_len: int, right_len: int) -> int =
  left_len + right_len;

fn compatible_tick_cost(pairs_len: int) -> int =
  pairs_len + 1;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? valid_row_header(a, b, c) :
  mode == 1 ? valid_col_entry(a, b, c, d, e, f) :
  mode == 2 ? cmp_u(a, b) :
  mode == 3 ? anchor_kind(a, b) :
  mode == 4 ? anchors_cap(a, b) :
  mode == 5 ? valid_embedding_core(a, b, c) :
  mode == 6 ? select_better_row(a, b, c, d, e) :
  mode == 7 ? search_early_break(a, b, c) :
  mode == 8 ? bind_action(a, b, c, d, e) :
  mode == 9 ? pair_tick_cost(a, b) :
  mode == 10 ? compatible_tick_cost(a) :
  255;
