fn ref_integral_ok(numerator: int, scale: int) -> int =
  (scale > 0 && (numerator % scale) == 0) ? 1 : 0;

fn ref_scale_div(numerator: int, scale: int) -> int =
  scale > 0 ? (numerator / scale) : 0;

fn samples_complete(rows_len: int, sample_count: int) -> int =
  rows_len == sample_count ? 1 : 0;

fn confirmed_eligible(is_incumbent: int, upper1: int, upper2: int, ratio1: int, ratio2: int, min_gain_bps: int) -> int =
  (is_incumbent == 0 && upper1 <= (10000 - min_gain_bps) && upper2 <= (10000 - min_gain_bps) && ratio1 < 10000 && ratio2 < 10000) ? 1 : 0;

fn max_pair_ratio(ratio1: int, ratio2: int) -> int =
  ratio1 >= ratio2 ? ratio1 : ratio2;

fn max_pair_upper(upper1: int, upper2: int) -> int =
  upper1 >= upper2 ? upper1 : upper2;

fn timing_prefer_a(max_ratio_a: int, max_ratio_b: int, max_upper_a: int, max_upper_b: int) -> int =
  max_ratio_a < max_ratio_b ? 1 :
  max_ratio_a > max_ratio_b ? 0 :
  max_upper_a < max_upper_b ? 1 : 0;

fn positive_int_clamp(n: int, max_cap: int) -> int =
  n < 1 ? 1 : (n > max_cap ? max_cap : n);

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int) -> int =
  op == 0 ? 31402 :
  op == 1 ? ref_integral_ok(a, b) :
  op == 2 ? ref_scale_div(a, b) :
  op == 3 ? samples_complete(a, b) :
  op == 4 ? confirmed_eligible(a, b, c, d, e, f) :
  op == 5 ? max_pair_ratio(a, b) :
  op == 6 ? max_pair_upper(a, b) :
  op == 7 ? timing_prefer_a(a, b, c, d) :
  op == 8 ? positive_int_clamp(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f);
