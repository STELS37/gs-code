// Pure-GS port of src/evolution.mjs:18546-18645 (W241)
// nativeAffineTransitionPower step + quadraticBounds Schur/curvature guards
fn degree_ok(degree: int) -> int = degree <= 2 ? 1 : 0;

fn matrix_size_ok(var_count: int) -> int = (var_count + 1) >= 2 ? 1 : 0;

fn term_kind(powers_len: int, exp0: int) -> int =
  powers_len == 0 ? 0 : (powers_len == 2 ? (exp0 == 2 ? 1 : 2) : 3);

fn diag_check(diag_neg: int, diag_zero: int, row_any_nz: int) -> int =
  diag_neg != 0 ? 0 : (diag_zero != 0 ? (row_any_nz != 0 ? 0 : 1) : 2);

fn floor_neg_shift(a_neg: int, rem_nz: int) -> int =
  (a_neg != 0 && rem_nz != 0) ? 1 : 0;

fn ceil_div_pos(num: int, den: int) -> int =
  den <= 0 ? 999 : (num + den - 1) / den;

fn schur_nonneg(p: int, mij: int, mip: int, mpj: int) -> int =
  (p * mij >= mip * mpj) ? 1 : 0;

fn schur_delta(p: int, mij: int, mip: int, mpj: int) -> int =
  p * mij >= mip * mpj ? p * mij - mip * mpj : 999;

fn gcd_step_done(b: int) -> int = b == 0 ? 1 : 0;

fn common_reduce_ok(common: int) -> int = common > 1 ? 1 : 0;

fn binary_pow_step(n_odd: int, n_after_shift: int) -> int =
  (n_odd != 0 ? 1 : 0) + (n_after_shift != 0 ? 2 : 0);

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? degree_ok(a) :
  mode == 1 ? matrix_size_ok(a) :
  mode == 2 ? term_kind(a, b) :
  mode == 3 ? diag_check(a, b, c) :
  mode == 4 ? floor_neg_shift(a, b) :
  mode == 5 ? ceil_div_pos(a, b) :
  mode == 6 ? schur_delta(a, b, c, d) :
  mode == 7 ? schur_nonneg(a, b, c, d) :
  mode == 8 ? gcd_step_done(a) :
  mode == 9 ? common_reduce_ok(a) :
  mode == 10 ? binary_pow_step(a, b) :
  999;
