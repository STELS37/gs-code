fn obs_eq_header_route(same_ref: int, kind_eq: int, digest_eq: int) -> int =
  same_ref != 0 ? 1 : ((kind_eq != 0 && digest_eq != 0) ? 2 : 0);

fn obs_ordinal_width_class(width: int) -> int =
  width <= 255 ? 1 : (width <= 65535 ? 2 : 4);

fn obs_ordinal_at_arith(first: int, step: int, i: int) -> int =
  first + step * i;

fn obs_int_col_relative(has_delta: int, has_direct: int, delta_bpe: int, direct_bpe: int) -> int =
  (has_delta != 0 && (has_direct == 0 || delta_bpe < direct_bpe)) ? 1 : 0;

fn obs_missing_words(n: int) -> int =
  (n + 31) / 32;

fn obs_int_at_route(has_const: int, has_wide: int, is_missing: int) -> int =
  has_const != 0 ? 1 : (has_wide != 0 ? 2 : (is_missing != 0 ? 3 : 4));

fn obs_inc_pos_bpe(rows: int) -> int =
  rows <= 256 ? 1 : 2;

fn obs_inc_use_sparse(pos_len: int, pos_bpe: int, off_len: int, off_bpe: int, count: int, words: int) -> int =
  (pos_len * pos_bpe + off_len * off_bpe <= count * words * 4) ? 1 : 0;

fn evo_obs_column(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? obs_eq_header_route(a, b, c) :
  (op == 1 ? obs_ordinal_width_class(a) :
  (op == 2 ? obs_ordinal_at_arith(a, b, c) :
  (op == 3 ? obs_int_col_relative(a, b, c, d) :
  (op == 4 ? obs_missing_words(a) :
  (op == 5 ? obs_int_at_route(a, b, c) :
  (op == 6 ? obs_inc_pos_bpe(a) :
  obs_inc_use_sparse(a, b, c, d, e, f))))))));
