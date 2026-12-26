// Pure-GS port of src/evolution.mjs:18446-18545 (W240)
// nativeAffineRowExpression, sameNativeAffineRow, nativeAffineTransitionPower guards
fn charge_cost(bitlen: int) -> int = 1 + (bitlen + 63) / 64;

fn row_term_kind(c_abs: int, c_neg: int) -> int =
  c_abs == 0 ? 0 : (c_abs == 1 ? (c_neg != 0 ? 2 : 1) : 3);

fn row_push_constant(const_nz: int, terms_len: int) -> int =
  (const_nz != 0 || terms_len == 0) ? 1 : 0;

fn row_tree_add_rounds(n: int) -> int =
  n <= 1 ? 0 : (n <= 2 ? 1 : (n <= 4 ? 2 : (n <= 8 ? 3 :
  (n <= 16 ? 4 : (n <= 32 ? 5 : (n <= 64 ? 6 : (n <= 128 ? 7 :
  (n <= 256 ? 8 : (n <= 512 ? 9 : (n <= 1024 ? 10 : (n <= 2048 ? 11 :
  (n <= 4096 ? 12 : (n <= 8192 ? 13 : (n <= 16384 ? 14 :
  (n <= 32768 ? 15 : (n <= 65536 ? 16 : 999))))))))))))))));

fn same_affine_row(const_eq: int, size_a: int, size_b: int, entries_match: int) -> int =
  (const_eq != 0 && size_a == size_b && entries_match != 0) ? 1 : 0;

fn power_count_valid(is_bigint: int, count: int) -> int =
  (is_bigint != 0 && count >= 1) ? 1 : 0;

fn times_cost(a_nz: int, b_nz: int, bl_a: int, bl_b: int) -> int =
  (a_nz == 0 || b_nz == 0) ? 0 : charge_cost(bl_a) + charge_cost(bl_b);

fn add_coeff_action(c_nz: int, sum_nz: int) -> int =
  c_nz == 0 ? 0 : (sum_nz == 0 ? 2 : 1);

fn tick_budget_ok(work: int, cost: int, max_work: int) -> int =
  (work + cost <= max_work) ? 1 : 0;

fn transition_mode(is_translation: int, count: int) -> int =
  count < 1 ? 0 : (is_translation != 0 ? 1 : 2);

fn bitlen31(n: int) -> int =
  n <= 0 ? 0 : (n < 2 ? 1 : (n < 4 ? 2 : (n < 8 ? 3 : (n < 16 ? 4 :
  (n < 32 ? 5 : (n < 64 ? 6 : (n < 128 ? 7 : (n < 256 ? 8 :
  (n < 512 ? 9 : (n < 1024 ? 10 : (n < 2048 ? 11 : (n < 4096 ? 12 :
  (n < 8192 ? 13 : (n < 16384 ? 14 : (n < 32768 ? 15 : (n < 65536 ? 16 :
  (n < 131072 ? 17 : (n < 262144 ? 18 : (n < 524288 ? 19 :
  (n < 1048576 ? 20 : (n < 2097152 ? 21 : (n < 4194304 ? 22 :
  (n < 8388608 ? 23 : (n < 16777216 ? 24 : (n < 33554432 ? 25 :
  (n < 67108864 ? 26 : (n < 134217728 ? 27 : (n < 268435456 ? 28 :
  (n < 536870912 ? 29 : (n < 1073741824 ? 30 : 31))))))))))))))))))))))))))))));

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? row_term_kind(a, b) :
  mode == 1 ? row_push_constant(a, b) :
  mode == 2 ? row_tree_add_rounds(a) :
  mode == 3 ? same_affine_row(a, b, c, d) :
  mode == 4 ? power_count_valid(a, b) :
  mode == 5 ? charge_cost(a) :
  mode == 6 ? times_cost(a, b, c, d) :
  mode == 7 ? add_coeff_action(a, b) :
  mode == 8 ? tick_budget_ok(a, b, c) :
  mode == 9 ? transition_mode(a, b) :
  mode == 10 ? (a < 1 ? 0 : bitlen31(a - 1)) :
  999;
