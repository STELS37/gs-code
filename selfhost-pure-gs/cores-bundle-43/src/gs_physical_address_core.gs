// Pure-GS canonical bounded physical address, bounds & alias core
// Extracted from gs-code/src/native-physical-address.mjs (9,726 B, 163 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: pa_is_affine_term(powers_len, power_val)
//   1: pa_bounds_lo(constant, c, limit)
//   2: pa_bounds_hi(constant, c, limit)
//   3: pa_reduce_coeff(c, limit)
//   4: pa_in_u32_space(lo, hi)                        // 0<=lo && hi<=4294967295
//   5: pa_index_bounds_ok(count, lo, hi)              // count>=1 && lo>=0 && hi<count
//   6: pa_reloc_base_ok(base, q4)                     // base>=0 && q4*4==base
//   7: pa_scaled_addr(base, form_const)               // base + 4*form_const
//   8: pa_interval_disjoint(al, ah, bl, bh)           // ah<bl || bh<al
//   9: pa_diff_relation(lo, hi)                       // 0=same,1=disjoint,2=may-alias
//  10: pa_gcd_disjoint(divisor, diff_const, q_div)    // div!=0 && q*div!=diff_const
//  11: pa_cell_extent(count)                          // count * 4
//  12: pa_cell_access_ok(lo, hi, cell_a, cnt, lq4, hq4)
//  13: pa_layout_access_ok(lo, hi, obj_bytes, lq4, hq4)
//  14: pa_eval_1d(constant, coeff, val)               // constant + coeff*val
//  15: pa_lifetime_exact(obs_s, obs_e, decl_s, decl_e)

fn pa_is_affine_term(powers_len: int, power_val: int) -> int =
  (powers_len == 0 || (powers_len == 2 && power_val == 1)) ? 1 : 0;

fn pa_bounds_lo(constant: int, c: int, limit: int) -> int =
  constant + ((c * (limit - 1) < 0) ? c * (limit - 1) : 0);

fn pa_bounds_hi(constant: int, c: int, limit: int) -> int =
  constant + ((c * (limit - 1) >= 0) ? c * (limit - 1) : 0);

fn pa_reduce_coeff(c: int, limit: int) -> int =
  (limit == 1) ? 0 : c;

fn pa_in_u32_space(lo: int, hi: int) -> int =
  (lo >= 0 && hi <= 4294967295) ? 1 : 0;

fn pa_index_bounds_ok(count: int, lo: int, hi: int) -> int =
  (count >= 1 && lo >= 0 && hi < count) ? 1 : 0;

fn pa_reloc_base_ok(base: int, q4: int) -> int =
  (base >= 0 && q4 * 4 == base) ? 1 : 0;

fn pa_scaled_addr(base: int, form_const: int) -> int =
  base + 4 * form_const;

fn pa_interval_disjoint(al: int, ah: int, bl: int, bh: int) -> int =
  (ah < bl || bh < al) ? 1 : 0;

fn pa_diff_relation(lo: int, hi: int) -> int =
  (lo == 0 && hi == 0) ? 0 : ((lo > 0 || hi < 0) ? 1 : 2);

fn pa_gcd_disjoint(divisor: int, diff_const: int, q_div: int) -> int =
  (divisor != 0 && q_div * divisor != diff_const) ? 1 : 0;

fn pa_cell_extent(count: int) -> int =
  count * 4;

fn pa_cell_access_ok(lo: int, hi: int, cell_a: int, cnt: int, lq4: int, hq4: int) -> int =
  (lo >= cell_a && hi + 4 <= cell_a + cnt * 4 && lq4 * 4 == lo && hq4 * 4 == hi) ? 1 : 0;

fn pa_layout_access_ok(lo: int, hi: int, obj_bytes: int, lq4: int, hq4: int) -> int =
  (lo >= 0 && hi + 4 <= obj_bytes && lq4 * 4 == lo && hq4 * 4 == hi) ? 1 : 0;

fn pa_eval_1d(constant: int, coeff: int, val: int) -> int =
  constant + coeff * val;

fn pa_lifetime_exact(obs_s: int, obs_e: int, decl_s: int, decl_e: int) -> int =
  (obs_s == decl_s && obs_e == decl_e) ? 1 : 0;

fn pa_lo(op: int, s1: int, s2: int, s3: int) -> int =
  (op == 0) ? pa_is_affine_term(s1, s2) :
  ((op == 1) ? pa_bounds_lo(s1, s2, s3) :
  ((op == 2) ? pa_bounds_hi(s1, s2, s3) :
  ((op == 3) ? pa_reduce_coeff(s1, s2) :
  ((op == 4) ? pa_in_u32_space(s1, s2) :
  ((op == 5) ? pa_index_bounds_ok(s1, s2, s3) :
  ((op == 6) ? pa_reloc_base_ok(s1, s2) : pa_scaled_addr(s1, s2)))))));

fn pa_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int) -> int =
  (op == 8) ? pa_interval_disjoint(s1, s2, s3, s4) :
  ((op == 9) ? pa_diff_relation(s1, s2) :
  ((op == 10) ? pa_gcd_disjoint(s1, s2, s3) :
  ((op == 11) ? pa_cell_extent(s1) :
  ((op == 12) ? pa_cell_access_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 13) ? pa_layout_access_ok(s1, s2, s3, s4, s5) :
  ((op == 14) ? pa_eval_1d(s1, s2, s3) :
  ((op == 15) ? pa_lifetime_exact(s1, s2, s3, s4) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? pa_lo(op, s1, s2, s3) : pa_hi(op, s1, s2, s3, s4, s5, s6);
