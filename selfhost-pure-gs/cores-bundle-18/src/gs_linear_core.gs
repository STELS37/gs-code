// Pure-GS Zero-Libc Core for /srv/projects/gs-code/src/native-linear.mjs (20,331 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//   mode 0: tick_budget_ok(work, cost, max_work) -> 1 if work + cost <= max_work else 0
//   mode 1: decide_poly_bounds(has_lo, lo_abs, lo_neg, has_hi, hi_abs, hi_neg) -> 1=yes, 0=no, 2=unknown
//   mode 2: select_decision(c_lit, c_val, a_eq_b, is_numeric) -> 0=a, 1=b, 2=choice_node, 3=bool_ite
//   mode 3: not_eval(is_lit, val, is_not) -> 0=false, 1=true, 2=unwrap_arg, 3=wrap_not
//   mode 4: junction_lit_shortcircuit(is_and, lit_val) -> 1=shortcircuit, 0=skip_neutral
//   mode 5: junction_polarity_conflict(pos_a, pos_b) -> 1=conflict, 0=same
//   mode 6: affine_const_le(abs_val, is_neg) -> 1 if signed_val <= 0 else 0
//   mode 7: affine_bin_class(op, a_const, b_const) -> 0=affine, 1=poly_mul, 2=le, 3=eq, 4=ne, 5=div_fast, 6=nonlinear, 7=unknown
//   mode 8: eq_bounds_decide(has_lo, lo_abs, lo_neg, has_hi, hi_abs, hi_neg) -> 0=no, 1=yes, 2=unknown
//   mode 9: linear_comb(x, y, a, b) -> x*a + y*b

fn signed_val(abs_v: int, is_neg: int) -> int =
  (is_neg != 0) ? (0 - abs_v) : abs_v;

fn tick_budget_ok(work: int, cost: int, max_work: int) -> int =
  ((work + cost) <= max_work) ? 1 : 0;

fn decide_poly_bounds(has_lo: int, lo_abs: int, lo_neg: int, has_hi: int, hi_abs: int, hi_neg: int) -> int =
  let hi = signed_val(hi_abs, hi_neg) in
  let lo = signed_val(lo_abs, lo_neg) in
  ((has_hi != 0) ? ((hi <= 0) ? 1 : 0) : 0) != 0 ? 1 :
  ((has_lo != 0) ? ((lo > 0) ? 1 : 0) : 0) != 0 ? 0 : 2;

fn select_decision(c_lit: int, c_val: int, a_eq_b: int, is_numeric: int) -> int =
  (c_lit != 0) ? ((c_val != 0) ? 0 : 1) :
  (a_eq_b != 0) ? 0 :
  (is_numeric != 0) ? 2 : 3;

fn not_eval(is_lit: int, val: int, is_not: int) -> int =
  (is_lit != 0) ? ((val != 0) ? 0 : 1) :
  (is_not != 0) ? 2 : 3;

fn junction_lit_shortcircuit(is_and: int, lit_val: int) -> int =
  (lit_val != is_and) ? 1 : 0;

fn junction_polarity_conflict(pos_a: int, pos_b: int) -> int =
  (pos_a != pos_b) ? 1 : 0;

fn affine_const_le(abs_v: int, is_neg: int) -> int =
  (signed_val(abs_v, is_neg) <= 0) ? 1 : 0;

fn affine_bin_class(op: int, a_const: int, b_const: int) -> int =
  (op == 0) ? 0 :
  (op == 1) ? 0 :
  (op == 2) ? (((a_const != 0) ? 1 : ((b_const != 0) ? 1 : 0)) != 0 ? 0 : 1) :
  (op == 3) ? 2 :
  (op == 4) ? 2 :
  (op == 5) ? 2 :
  (op == 6) ? 2 :
  (op == 7) ? 3 :
  (op == 8) ? 4 :
  (op == 9) ? ((b_const != 0) ? 5 : 6) :
  (op == 10) ? ((b_const != 0) ? 5 : 6) : 7;

fn eq_bounds_decide(has_lo: int, lo_abs: int, lo_neg: int, has_hi: int, hi_abs: int, hi_neg: int) -> int =
  let lo = signed_val(lo_abs, lo_neg) in
  let hi = signed_val(hi_abs, hi_neg) in
  let lo_pos = (has_lo != 0) ? ((lo > 0) ? 1 : 0) : 0 in
  let hi_neg_b = (has_hi != 0) ? ((hi < 0) ? 1 : 0) : 0 in
  let both_zero = ((has_lo != 0) ? ((has_hi != 0) ? ((lo == 0) ? ((hi == 0) ? 1 : 0) : 0) : 0) : 0) in
  (lo_pos != 0) ? 0 :
  (hi_neg_b != 0) ? 0 :
  (both_zero != 0) ? 1 : 2;

fn linear_comb(x: int, y: int, a: int, b: int) -> int =
  (x * a) + (y * b);

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? tick_budget_ok(s1, s2, s3) :
  (mode == 1) ? decide_poly_bounds(s1, s2, s3, s4, s5, s6) :
  (mode == 2) ? select_decision(s1, s2, s3, s4) :
  (mode == 3) ? not_eval(s1, s2, s3) :
  (mode == 4) ? junction_lit_shortcircuit(s1, s2) :
  (mode == 5) ? junction_polarity_conflict(s1, s2) :
  (mode == 6) ? affine_const_le(s1, s2) :
  (mode == 7) ? affine_bin_class(s1, s2, s3) :
  (mode == 8) ? eq_bounds_decide(s1, s2, s3, s4, s5, s6) :
  (mode == 9) ? linear_comb(s1, s2, s3, s4) : (0 - 1);
