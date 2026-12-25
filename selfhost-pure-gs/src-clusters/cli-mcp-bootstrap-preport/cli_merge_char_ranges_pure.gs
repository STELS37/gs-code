// Pure-GS zero-libc port of src/cli.mjs mergeCharRanges (W58).
// Mirrors lines 2383-2406 (ASCII case-fold expansion & adjacent-range coalescing).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: range_ascii_ok(hi, ignore_case, unicode_mode) -> 1 ok, 0 reject (null)
//   mode=2: fold_upper_to_lower_lo(lo, hi) -> folded lo or -1
//   mode=3: fold_upper_to_lower_hi(lo, hi) -> folded hi or -1
//   mode=4: fold_lower_to_upper_lo(lo, hi) -> folded lo or -1
//   mode=5: fold_lower_to_upper_hi(lo, hi) -> folded hi or -1
//   mode=6: can_merge(prev_hi, next_lo) -> 1 mergeable, 0 disjoint
//   mode=7: merged_hi(prev_hi, next_lo, next_hi) -> max(prev_hi, next_hi) or -1

fn max2(x:int, y:int) -> int = x >= y ? x : y;
fn min2(x:int, y:int) -> int = x <= y ? x : y;

fn range_ascii_ok(hi:int, ignore_case:int, unicode_mode:int) -> int =
  ((ignore_case != 0 || unicode_mode != 0) && hi > 127) ? 0 : 1;

fn fold_upper_to_lower_lo(lo:int, hi:int) -> int =
  max2(lo, 65) <= min2(hi, 90) ? (max2(lo, 65) + 32) : -1;

fn fold_upper_to_lower_hi(lo:int, hi:int) -> int =
  max2(lo, 65) <= min2(hi, 90) ? (min2(hi, 90) + 32) : -1;

fn fold_lower_to_upper_lo(lo:int, hi:int) -> int =
  max2(lo, 97) <= min2(hi, 122) ? (max2(lo, 97) - 32) : -1;

fn fold_lower_to_upper_hi(lo:int, hi:int) -> int =
  max2(lo, 97) <= min2(hi, 122) ? (min2(hi, 122) - 32) : -1;

fn can_merge(prev_hi:int, next_lo:int) -> int =
  (prev_hi < 0 || next_lo < 0) ? 0 : (next_lo <= prev_hi + 1 ? 1 : 0);

fn merged_hi(prev_hi:int, next_lo:int, next_hi:int) -> int =
  (can_merge(prev_hi, next_lo) == 0 || next_hi < next_lo) ? -1 : max2(prev_hi, next_hi);

fn selftest() -> int =
  range_ascii_ok(128, 1, 0) != 0 ? 1 :
  (range_ascii_ok(128, 0, 1) != 0 ? 2 :
  (range_ascii_ok(128, 0, 0) != 1 ? 3 :
  (range_ascii_ok(127, 1, 1) != 1 ? 4 :
  (fold_upper_to_lower_lo(60, 70) != 97 ? 5 :
  (fold_upper_to_lower_hi(60, 70) != 102 ? 6 :
  (fold_lower_to_upper_lo(97, 100) != 65 ? 7 :
  (fold_lower_to_upper_hi(97, 100) != 68 ? 8 :
  (fold_upper_to_lower_lo(48, 57) != -1 ? 9 :
  (can_merge(10, 11) != 1 ? 10 :
  (can_merge(10, 12) != 0 ? 11 :
  (merged_hi(10, 11, 15) != 15 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? range_ascii_ok(a, b, c) :
  (mode == 2 ? fold_upper_to_lower_lo(a, b) :
  (mode == 3 ? fold_upper_to_lower_hi(a, b) :
  (mode == 4 ? fold_lower_to_upper_lo(a, b) :
  (mode == 5 ? fold_lower_to_upper_hi(a, b) :
  (mode == 6 ? can_merge(a, b) :
  (mode == 7 ? merged_hi(a, b, c) : -99)))))));
