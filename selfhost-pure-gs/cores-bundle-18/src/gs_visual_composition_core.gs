fn safe_max() -> int = 9007199254740991;
fn safe_min() -> int = 0 - 9007199254740991;

fn cmp_rat(n1: int, d1: int, n2: int, d2: int) -> int =
  (n1 * d2 - n2 * d1 < 0) ? (0 - 1) :
  ((n1 * d2 - n2 * d1 > 0) ? 1 : 0);

fn check_rational_ops(sub: int, n1: int, d1: int, n2: int, d2: int) -> int =
  (sub == 0) ? cmp_rat(n1, d1, n2, d2) :
  (sub == 1) ? (n1 * d2 + n2 * d1) :
  (sub == 2) ? (n1 * d2 - n2 * d1) :
  (sub == 3) ? (d1 * d2) :
  (sub == 4) ? ((d1 != 0) ? 1 : 0) : (0 - 1);

fn check_subset_higher(a_sc: int, a_m: int, b_sc: int, b_m: int) -> int =
  (a_sc > b_sc) ? 1 : ((a_sc == b_sc) ? ((a_m > b_m) ? 1 : 0) : 0);

fn check_width_interval(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x <= y) ? 1 : 0) :
  (sub == 1) ? ((x >= 1) ? x : 1) :
  (sub == 2) ? ((x < 0) ? 0 : y) :
  (sub == 3) ? ((x >= y) ? ((x <= z) ? 1 : 0) : 0) : (0 - 1);

fn check_horizontal_fit(ln: int, ld: int, rn: int, rd: int, fw: int, lpx: int, rpx: int) -> int =
  (ld <= 0) ? 0 : (rd <= 0) ? 0 :
  (ln < 0) ? 0 :
  (rn > fw * rd) ? 0 :
  (rn * ld - ln * rd < rd * ld) ? 0 :
  (rpx <= lpx) ? 0 : 1;

fn check_vertical_fit(tn: int, td: int, bn: int, bd: int, nat: int, tpx: int, bpx: int) -> int =
  (td <= 0) ? 0 : (bd <= 0) ? 0 :
  (tn < 0) ? 0 :
  (bn * td - tn * bd < nat * bd * td) ? 0 :
  (bpx - tpx < nat) ? 0 : 1;

fn check_variant_and_budget(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x >= 0) ? ((y > 0) ? 1 : 0) : 0) :
  (sub == 1) ? ((x >= y) ? 1 : 0) :
  (sub == 2) ? ((x >= 1) ? ((y >= 1) ? ((z > 0) ? 1 : 0) : 0) : 0) :
  (sub == 3) ? ((x == 0) ? 1 : ((y >= 0) ? 1 : 0)) :
  (sub == 4) ? ((x != 0) ? y : 0) :
  (sub == 5) ? ((x != 0) ? y : 0) : (0 - 1);

fn check_candidate_complete(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x >= y) ? 1 : ((z != 0) ? 1 : 0)) :
  (sub == 1) ? ((y > x) ? 1 : 0) :
  (sub == 2) ? ((x != 0) ? ((z > y) ? z : y) : y) : (0 - 1);

fn check_linear_combination(a: int, x: int, b: int, y: int) -> int =
  a * x + b * y;

fn check_eval_axis_ok(sub: int, x: int) -> int =
  (sub == 0) ? ((x == 0) ? 1 : 0) :
  (sub == 1) ? ((x >= 0) ? 1 : 0) :
  (sub == 2) ? ((x >= safe_min()) ? ((x <= safe_max()) ? 1 : 0) : 0) : (0 - 1);

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  (a0 == 0) ? check_rational_ops(a1, a2, a3, a4, a5) :
  (a0 == 1) ? check_subset_higher(a2, a3, a4, a5) :
  (a0 == 2) ? check_width_interval(a1, a2, a3, a4) :
  (a0 == 3) ? check_horizontal_fit(a2, a3, a4, a5, a6, a7, a8) :
  (a0 == 4) ? check_vertical_fit(a2, a3, a4, a5, a6, a7, a8) :
  (a0 == 5) ? check_variant_and_budget(a1, a2, a3, a4) :
  (a0 == 6) ? check_candidate_complete(a1, a2, a3, a4) :
  (a0 == 7) ? check_linear_combination(a2, a3, a4, a5) :
  (a0 == 8) ? check_eval_axis_ok(a1, a2) : (0 - 1);
