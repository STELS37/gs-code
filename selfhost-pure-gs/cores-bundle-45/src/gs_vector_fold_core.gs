// Pure-GS affine vector fold verification, classification & dispatch core
// Extracted from gs-code/src/native-vector-fold.mjs (9,034 B, 175 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: vf_budget_ok(work, n)                               // work+n <= 100000
//   1: vf_budget_next(work, n)                             // work+n or -1
//   2: vf_sig_ok(res_ints, p0_ints)
//   3: vf_plan_header_ok(schema, w_eq, cap_eq, rows_l, w)  // rows_l == w+1
//   4: vf_sparse_col_ok(j, last, width, terms_len)
//   5: vf_coord_ok(coord, prev, captures, exp)             // coord<2+cap && exp>0
//   6: vf_is_const_coord(coord)                            // coord >= 2
//   7: vf_const_transfer(fixed_mult, all_const)
//   8: vf_linear_unit_entry_ok(lin_len, col, i, t_len, one, p_len)
//   9: vf_synth_col_ok(k, width, col, exp)
//  10: vf_block_end(i, n)                                  // min(i+128, n)
//  11: vf_remaining(n, start)                              // n - start
//  12: vf_dispatch_mode(n, start, zero_m, const_t, fix_m, unit_m, w)
//  13: vf_init_step_more(start, n, seed_len, width)
//  14: vf_max_live(prev_max, live_count)
//  15: vf_aug_dim(width)                                   // width + 1

fn vf_min2(a: int, b: int) -> int = (a <= b) ? a : b;
fn vf_max2(a: int, b: int) -> int = (b > a) ? b : a;

fn vf_budget_ok(work: int, n: int) -> int =
  (work + n <= 100000) ? 1 : 0;

fn vf_budget_next(work: int, n: int) -> int =
  (work + n <= 100000) ? work + n : -1;

fn vf_sig_ok(res_ints: int, p0_ints: int) -> int =
  (res_ints != 0 && p0_ints != 0) ? 1 : 0;

fn vf_plan_header_ok(schema: int, w_eq: int, cap_eq: int, rows_l: int, w: int) -> int =
  (schema != 0 && w_eq != 0 && cap_eq != 0 && rows_l == w + 1) ? 1 : 0;

fn vf_sparse_col_ok(j: int, last: int, width: int, terms_len: int) -> int =
  (j > last && j <= width && terms_len > 0) ? 1 : 0;

fn vf_coord_ok(coord: int, prev: int, captures: int, exp: int) -> int =
  (coord > prev && coord < 2 + captures && exp > 0) ? 1 : 0;

fn vf_is_const_coord(coord: int) -> int =
  (coord >= 2) ? 1 : 0;

fn vf_const_transfer(fixed_mult: int, all_const: int) -> int =
  (fixed_mult != 0 && all_const != 0) ? 1 : 0;

fn vf_linear_unit_entry_ok(lin_len: int, col: int, i: int, t_len: int, one: int, p_len: int) -> int =
  (lin_len == 1 && col == i && t_len == 1 && one != 0 && p_len == 0) ? 1 : 0;

fn vf_synth_col_ok(k: int, width: int, col: int, exp: int) -> int =
  (k >= width || (col == width && exp == 1)) ? 1 : 0;

fn vf_block_end(i: int, n: int) -> int =
  vf_min2(i + 128, n);

fn vf_remaining(n: int, start: int) -> int =
  n - start;

fn vf_dispatch_mode(n: int, start: int, zero_m: int, const_t: int, fix_m: int, unit_m: int, w: int) -> int =
  (n == 0 || start == n) ? 0 :
  ((zero_m != 0) ? 1 :
  ((const_t != 0 || (fix_m != 0 && unit_m == 0 && n - start >= 256 && w <= 16)) ? 2 : 3));

fn vf_init_step_more(start: int, n: int, seed_len: int, width: int) -> int =
  (start < n && seed_len != width) ? 1 : 0;

fn vf_max_live(prev_max: int, live_count: int) -> int =
  vf_max2(prev_max, live_count);

fn vf_aug_dim(width: int) -> int =
  width + 1;

fn vf_lo(op: int, s1: int, s2: int, s3: int, s4: int, s5: int) -> int =
  (op == 0) ? vf_budget_ok(s1, s2) :
  ((op == 1) ? vf_budget_next(s1, s2) :
  ((op == 2) ? vf_sig_ok(s1, s2) :
  ((op == 3) ? vf_plan_header_ok(s1, s2, s3, s4, s5) :
  ((op == 4) ? vf_sparse_col_ok(s1, s2, s3, s4) :
  ((op == 5) ? vf_coord_ok(s1, s2, s3, s4) :
  ((op == 6) ? vf_is_const_coord(s1) : vf_const_transfer(s1, s2)))))));

fn vf_hi(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 8) ? vf_linear_unit_entry_ok(s1, s2, s3, s4, s5, s6) :
  ((op == 9) ? vf_synth_col_ok(s1, s2, s3, s4) :
  ((op == 10) ? vf_block_end(s1, s2) :
  ((op == 11) ? vf_remaining(s1, s2) :
  ((op == 12) ? vf_dispatch_mode(s1, s2, s3, s4, s5, s6, s7) :
  ((op == 13) ? vf_init_step_more(s1, s2, s3, s4) :
  ((op == 14) ? vf_max_live(s1, s2) :
  ((op == 15) ? vf_aug_dim(s1) : -1)))))));

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op <= 7) ? vf_lo(op, s1, s2, s3, s4, s5) : vf_hi(op, s1, s2, s3, s4, s5, s6, s7);
