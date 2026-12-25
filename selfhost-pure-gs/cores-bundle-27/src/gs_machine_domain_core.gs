// Pure-GS machine ABI domain, interval multiplication, budget & admission core
// Extracted from gs-code/src/native-machine-domain.mjs (16,352 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: md_control_op_ok(op_id)                     1 if 1..17 else 0
//   1: md_fixed_op_ok(op_id)                       1 if 1..14 else 0
//   2: md_mul_lo(alo, ahi, blo, bhi)               min of 4 corner products
//   3: md_mul_hi(alo, ahi, blo, bhi)               max of 4 corner products
//   4: md_fits_unsigned(lo, hi, limit)             1 if lo >= 0 && hi < limit else 0
//   5: md_fits_signed_shifted(lo_s, hi_s, bias, h) 1 if lo >= -h && hi < h (lo=lo_s-bias)
//   6: md_poly_budget_ok(work, delta)              1 if work + delta <= 100000 else 0
//   7: md_range_exp_ok(exp)                        1 if exp <= 4096 else 0
//   8: md_tag_admitted(val, max_tag)               1 if val <= max_tag else 0
//   9: md_arg_count_ok(layout_len, abi_max)        1 if layout_len <= abi_max else 0
//  10: md_bool_to_int(v)                           1 if v != 0 else 0

fn md_min2(a: int, b: int) -> int = (a <= b) ? a : b;
fn md_max2(a: int, b: int) -> int = (a >= b) ? a : b;

fn md_control_op_ok(op_id: int) -> int =
  (op_id >= 1 && op_id <= 17) ? 1 : 0;

fn md_fixed_op_ok(op_id: int) -> int =
  (op_id >= 1 && op_id <= 14) ? 1 : 0;

fn md_mul_lo(alo: int, ahi: int, blo: int, bhi: int) -> int =
  md_min2(md_min2(alo * blo, alo * bhi), md_min2(ahi * blo, ahi * bhi));

fn md_mul_hi(alo: int, ahi: int, blo: int, bhi: int) -> int =
  md_max2(md_max2(alo * blo, alo * bhi), md_max2(ahi * blo, ahi * bhi));

fn md_fits_unsigned(lo: int, hi: int, limit: int) -> int =
  (hi < limit && lo <= hi) ? 1 : 0;

fn md_fits_signed_shifted(lo_s: int, hi_s: int, bias: int, half: int) -> int =
  (lo_s + half >= bias && hi_s < bias + half) ? 1 : 0;

fn md_poly_budget_ok(work: int, delta: int) -> int =
  (work + delta <= 100000) ? 1 : 0;

fn md_range_exp_ok(exp: int) -> int =
  (exp <= 4096) ? 1 : 0;

fn md_tag_admitted(val: int, max_tag: int) -> int =
  (val <= max_tag) ? 1 : 0;

fn md_arg_count_ok(layout_len: int, abi_max: int) -> int =
  (layout_len <= abi_max) ? 1 : 0;

fn md_bool_to_int(v: int) -> int =
  (v != 0) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? md_control_op_ok(s1) :
  ((op == 1) ? md_fixed_op_ok(s1) :
  ((op == 2) ? md_mul_lo(s1, s2, s3, s4) :
  ((op == 3) ? md_mul_hi(s1, s2, s3, s4) :
  ((op == 4) ? md_fits_unsigned(s1, s2, s3) :
  ((op == 5) ? md_fits_signed_shifted(s1, s2, s3, s4) :
  ((op == 6) ? md_poly_budget_ok(s1, s2) :
  ((op == 7) ? md_range_exp_ok(s1) :
  ((op == 8) ? md_tag_admitted(s1, s2) :
  ((op == 9) ? md_arg_count_ok(s1, s2) :
  ((op == 10) ? md_bool_to_int(s1) : -1))))))))));
