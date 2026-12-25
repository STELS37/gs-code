// Pure-GS Fourier-Motzkin affine product admission, pivot ranking & clamping core
// Extracted from gs-code/src/native-constructive-affine.mjs (16,503 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ca_component_admitted(n_fields, all_int, has_nc, has_ci, all_gtrue)
//   1: ca_constraints_admitted(count)
//   2: ca_pivot_admitted(all_pos_unit, all_neg_unit, pos_len, neg_len)
//   3: ca_pivot_tier(all_pos_unit, all_neg_unit)
//   4: ca_pivot_score(pos_len, neg_len)
//   5: ca_coeff_rank(max_coeff)
//   6: ca_try_count(tier, cand_len)
//   7: ca_fm_combine(p, hi_c, q, lo_c)
//   8: ca_clamp_unit(b, has_lo, lo, has_hi, hi)
//   9: ca_max2(a, b)
//  10: ca_min2(a, b)
//  11: ca_limits(which)

fn ca_min2(a: int, b: int) -> int = (a <= b) ? a : b;
fn ca_max2(a: int, b: int) -> int = (a >= b) ? a : b;

fn ca_component_admitted(n: int, all_int: int, has_nc: int, has_ci: int, all_gt: int) -> int =
  (n >= 2 && n <= 16 && all_int == 1 && has_nc == 1 && has_ci == 1 && all_gt == 1) ? 1 : 0;

fn ca_constraints_admitted(count: int) -> int =
  (count >= 1 && count <= 192) ? 1 : 0;

fn ca_pivot_admitted(apu: int, anu: int, plen: int, nlen: int) -> int =
  ((apu == 1 || anu == 1) && plen * nlen <= 128) ? 1 : 0;

fn ca_pivot_tier(apu: int, anu: int) -> int =
  (apu == 1 && anu == 1) ? 0 : 1;

fn ca_pivot_score(plen: int, nlen: int) -> int =
  plen * nlen - (plen + nlen);

fn ca_coeff_rank(max_coeff: int) -> int =
  (max_coeff > 1000000) ? 1000000 : max_coeff;

fn ca_try_count(tier: int, cand_len: int) -> int =
  (tier == 0) ? 1 : ca_min2(cand_len, 3);

fn ca_fm_combine(p: int, hi_c: int, q: int, lo_c: int) -> int =
  p * hi_c + q * lo_c;

fn ca_clamp_hi(b: int, has_hi: int, hi: int) -> int =
  (has_hi == 1) ? ca_min2(b, hi) : b;

fn ca_clamp_unit(b: int, has_lo: int, lo: int, has_hi: int, hi: int) -> int =
  (has_lo == 1) ? ca_max2(lo, ca_clamp_hi(b, has_hi, hi)) : ca_clamp_hi(b, has_hi, hi);

fn ca_limits(which: int) -> int =
  (which == 0) ? 16 :
  ((which == 1) ? 192 :
  ((which == 2) ? 128 :
  ((which == 3) ? 8 : -1)));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? ca_component_admitted(s1, s2, s3, s4, s5) :
  ((op == 1) ? ca_constraints_admitted(s1) :
  ((op == 2) ? ca_pivot_admitted(s1, s2, s3, s4) :
  ((op == 3) ? ca_pivot_tier(s1, s2) :
  ((op == 4) ? ca_pivot_score(s1, s2) :
  ((op == 5) ? ca_coeff_rank(s1) :
  ((op == 6) ? ca_try_count(s1, s2) :
  ((op == 7) ? ca_fm_combine(s1, s2, s3, s4) :
  ((op == 8) ? ca_clamp_unit(s1, s2, s3, s4, s5) :
  ((op == 9) ? ca_max2(s1, s2) :
  ((op == 10) ? ca_min2(s1, s2) :
  ((op == 11) ? ca_limits(s1) : -1)))))))))));
