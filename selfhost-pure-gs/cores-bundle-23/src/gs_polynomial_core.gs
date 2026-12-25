// Pure-GS exact polynomial arithmetic & interval-bounds core
// Extracted from gs-code/src/native-polynomial.mjs (17,920 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
// Undefined bound sentinel: -999999
//
// Modes:
//   0: poly_arith_scalar(op, x, y)            op: 0=add, 1=sub, 2=mul
//   1: poly_add_bound(ha, a, hb, b)           a + b if both defined else -999999
//   2: poly_sub_lower(hxl, xl, hyu, yu)       xl - yu if both defined else -999999
//   3: poly_sub_upper(hxu, xu, hyl, yl)       xu - yl if both defined else -999999
//   4: poly_mul_lower_full(xl, xu, yl, yu)    min(xl*yl, xl*yu, xu*yl, xu*yu)
//   5: poly_mul_upper_full(xl, xu, yl, yu)    max(xl*yl, xl*yu, xu*yl, xu*yu)
//   6: poly_square_lower(hl, xl, hu, xu)      1 if strictly nonzero else 0
//   7: poly_is_ring_op(op_id)                 1 if op_id in {1=neg,2=add,3=sub,4=mul} else 0
//   8: poly_retain_lower(hp, p, hc, c)        tightest (max) lower bound
//   9: poly_retain_upper(hp, p, hc, c)        tightest (min) upper bound

fn p_min2(a: int, b: int) -> int = (a < b) ? a : b;
fn p_max2(a: int, b: int) -> int = (a > b) ? a : b;

fn p_undef() -> int = 0 - 999999;

fn p_arith_scalar(op: int, x: int, y: int) -> int =
  (op == 0) ? (x + y) :
  (op == 1) ? (x - y) :
  (op == 2) ? (x * y) : 0;

fn p_add_bound(ha: int, a: int, hb: int, b: int) -> int =
  (ha == 0) ? p_undef() :
  (hb == 0) ? p_undef() : (a + b);

fn p_sub_bound(ha: int, a: int, hb: int, b: int) -> int =
  (ha == 0) ? p_undef() :
  (hb == 0) ? p_undef() : (a - b);

fn p_mul_lower_full(xl: int, xu: int, yl: int, yu: int) -> int =
  p_min2(p_min2(xl * yl, xl * yu), p_min2(xu * yl, xu * yu));

fn p_mul_upper_full(xl: int, xu: int, yl: int, yu: int) -> int =
  p_max2(p_max2(xl * yl, xl * yu), p_max2(xu * yl, xu * yu));

fn p_square_lower(hl: int, xl: int, hu: int, xu: int) -> int =
  (hl != 0) ? ((xl > 0) ? 1 : ((hu != 0) ? ((xu < 0) ? 1 : 0) : 0)) :
  ((hu != 0) ? ((xu < 0) ? 1 : 0) : 0);

fn p_is_ring_op(op_id: int) -> int =
  (op_id >= 1) ? ((op_id <= 4) ? 1 : 0) : 0;

fn p_retain_lower(hp: int, p: int, hc: int, c: int) -> int =
  (hc == 0) ? ((hp != 0) ? p : p_undef()) :
  (hp == 0) ? c : p_max2(p, c);

fn p_retain_upper(hp: int, p: int, hc: int, c: int) -> int =
  (hc == 0) ? ((hp != 0) ? p : p_undef()) :
  (hp == 0) ? c : p_min2(p, c);

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? p_arith_scalar(s1, s2, s3) :
  (mode == 1) ? p_add_bound(s1, s2, s3, s4) :
  (mode == 2) ? p_sub_bound(s1, s2, s3, s4) :
  (mode == 3) ? p_sub_bound(s1, s2, s3, s4) :
  (mode == 4) ? p_mul_lower_full(s1, s2, s3, s4) :
  (mode == 5) ? p_mul_upper_full(s1, s2, s3, s4) :
  (mode == 6) ? p_square_lower(s1, s2, s3, s4) :
  (mode == 7) ? p_is_ring_op(s1) :
  (mode == 8) ? p_retain_lower(s1, s2, s3, s4) :
  (mode == 9) ? p_retain_upper(s1, s2, s3, s4) : (0 - 1);
