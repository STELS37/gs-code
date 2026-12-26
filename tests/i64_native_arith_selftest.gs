// tests/i64_native_arith_selftest.gs
// Live verification for native 64-bit integer intrinsics:
// u64_div, u64_mod, i64_sar, u64_mul_hi, i64_mul_hi, u64_lt
// plus signed idiv/imod overflow and division-by-zero boundaries.
// Returns 0 on full pass, or failing case ID (1..40).

fn i64_max() -> int = 9223372036854775807;
fn i64_min() -> int = 0 - 9223372036854775807 - 1;
fn half_max() -> int = 4611686018427387904;

fn check_u64_div(z:int) -> int =
  u64_div(100 + z, 7 + z) != 14 ? 1 :
  u64_div(100 + z, 0 + z) != 0 ? 2 :
  u64_div((0 - 1) + z, 2 + z) != i64_max() ? 3 :
  u64_div((0 - 1) + z, (0 - 1) + z) != 1 ? 4 :
  u64_div(i64_min() + z, 2 + z) != half_max() ? 5 :
  u64_div(1 + z, (0 - 1) + z) != 0 ? 6 :
  0;

fn check_u64_mod(z:int) -> int =
  u64_mod(100 + z, 7 + z) != 2 ? 7 :
  u64_mod(100 + z, 0 + z) != 0 ? 8 :
  u64_mod((0 - 1) + z, 2 + z) != 1 ? 9 :
  u64_mod((0 - 1) + z, (0 - 1) + z) != 0 ? 10 :
  u64_mod(1 + z, (0 - 1) + z) != 1 ? 11 :
  u64_mod((0 - 1) + z, 10 + z) != 5 ? 12 :
  0;

fn check_i64_sar(z:int) -> int =
  i64_sar(16 + z, 2 + z) != 4 ? 13 :
  i64_sar((0 - 16) + z, 2 + z) != (0 - 4) ? 14 :
  i64_sar((0 - 1) + z, 1 + z) != (0 - 1) ? 15 :
  i64_sar((0 - 1) + z, 63 + z) != (0 - 1) ? 16 :
  i64_sar(i64_min() + z, 63 + z) != (0 - 1) ? 17 :
  i64_sar(i64_min() + z, 1 + z) != (0 - half_max()) ? 18 :
  i64_sar(i64_max() + z, 63 + z) != 0 ? 19 :
  0;

fn check_u64_mul_hi(z:int) -> int =
  u64_mul_hi(0 + z, (0 - 1) + z) != 0 ? 20 :
  u64_mul_hi(1 + z, (0 - 1) + z) != 0 ? 21 :
  u64_mul_hi(2 + z, i64_min() + z) != 1 ? 22 :
  u64_mul_hi((0 - 1) + z, (0 - 1) + z) != (0 - 2) ? 23 :
  u64_mul_hi(i64_min() + z, i64_min() + z) != half_max() ? 24 :
  0;

fn check_i64_mul_hi(z:int) -> int =
  i64_mul_hi(2 + z, i64_max() + z) != 0 ? 25 :
  i64_mul_hi((0 - 1) + z, (0 - 1) + z) != 0 ? 26 :
  i64_mul_hi(i64_min() + z, i64_min() + z) != half_max() ? 27 :
  i64_mul_hi(i64_min() + z, 2 + z) != (0 - 1) ? 28 :
  i64_mul_hi(i64_min() + z, (0 - 1) + z) != 0 ? 29 :
  0;

fn check_u64_lt(z:int) -> int =
  u64_lt(0 + z, 1 + z) != 1 ? 30 :
  u64_lt(1 + z, 0 + z) != 0 ? 31 :
  u64_lt(1 + z, (0 - 1) + z) != 1 ? 32 :
  u64_lt((0 - 1) + z, 1 + z) != 0 ? 33 :
  u64_lt(i64_max() + z, i64_min() + z) != 1 ? 34 :
  u64_lt((0 - 1) + z, (0 - 1) + z) != 0 ? 35 :
  u64_lt((0 - 2) + z, (0 - 1) + z) != 1 ? 36 :
  0;

fn check_idiv_imod_edges(z:int) -> int =
  (100 + z) / (0 + z) != 0 ? 37 :
  (100 + z) % (0 + z) != 0 ? 38 :
  i64_min() / ((0 - 1) + z) != i64_min() ? 39 :
  i64_min() % ((0 - 1) + z) != 0 ? 40 :
  ((0 - 7) + z) / (2 + z) != (0 - 3) ? 41 :
  ((0 - 7) + z) % (2 + z) != (0 - 1) ? 42 :
  0;

fn main() -> int =
  let z = 0 in
  let r1 = check_u64_div(z) in r1 != 0 ? r1 :
  let r2 = check_u64_mod(z) in r2 != 0 ? r2 :
  let r3 = check_i64_sar(z) in r3 != 0 ? r3 :
  let r4 = check_u64_mul_hi(z) in r4 != 0 ? r4 :
  let r5 = check_i64_mul_hi(z) in r5 != 0 ? r5 :
  let r6 = check_u64_lt(z) in r6 != 0 ? r6 :
  check_idiv_imod_edges(z);
