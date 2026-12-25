// Pure-GS zero-libc port of src/cli.mjs anchored regex char-range merger & ASCII case fold (W53).
// Mirrors mergeCharRanges (lines 2383-2406).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: range_valid_for_mode(lo, hi, ignore_case, unicode_mode) -> 1 ok, 0 reject
//   mode=2: ranges_mergeable(lo1, hi1, lo2, hi2) -> 1 mergeable, 0 disjoint, -1 invalid
//   mode=3: merged_lo(lo1, hi1, lo2, hi2) -> min(lo1, lo2) or -1
//   mode=4: merged_hi(lo1, hi1, lo2, hi2) -> max(hi1, hi2) or -1
//   mode=5: ascii_fold_char(c) -> opposite-case ASCII char, identity otherwise, -1 out of ASCII

fn min2(x:int, y:int) -> int = x <= y ? x : y;
fn max2(x:int, y:int) -> int = x >= y ? x : y;

fn range_valid_for_mode(lo:int, hi:int, ignore_case:int, unicode_mode:int) -> int =
  (lo < 0 || hi < lo) ? 0 :
  (((ignore_case != 0 || unicode_mode != 0) && hi > 127) ? 0 : 1);

fn ranges_mergeable(lo1:int, hi1:int, lo2:int, hi2:int) -> int =
  (lo1 < 0 || hi1 < lo1 || lo2 < 0 || hi2 < lo2) ? -1 :
  ((lo2 <= hi1 + 1 && lo1 <= hi2 + 1) ? 1 : 0);

fn merged_lo(lo1:int, hi1:int, lo2:int, hi2:int) -> int =
  ranges_mergeable(lo1, hi1, lo2, hi2) == 1 ? min2(lo1, lo2) : -1;

fn merged_hi(lo1:int, hi1:int, lo2:int, hi2:int) -> int =
  ranges_mergeable(lo1, hi1, lo2, hi2) == 1 ? max2(hi1, hi2) : -1;

fn ascii_fold_char(c:int) -> int =
  (c < 0 || c > 127) ? -1 :
  ((c >= 65 && c <= 90) ? (c + 32) :
  ((c >= 97 && c <= 122) ? (c - 32) : c));

fn selftest() -> int =
  range_valid_for_mode(65, 90, 1, 0) != 1 ? 1 :
  (range_valid_for_mode(65, 128, 1, 0) != 0 ? 2 :
  (range_valid_for_mode(65, 128, 0, 1) != 0 ? 3 :
  (range_valid_for_mode(65, 128, 0, 0) != 1 ? 4 :
  (ranges_mergeable(10, 20, 21, 30) != 1 ? 5 :
  (ranges_mergeable(10, 20, 22, 30) != 0 ? 6 :
  (merged_lo(21, 30, 10, 20) != 10 ? 7 :
  (merged_hi(21, 30, 10, 20) != 30 ? 8 :
  (ascii_fold_char(65) != 97 ? 9 :
  (ascii_fold_char(122) != 90 ? 10 :
  (ascii_fold_char(48) != 48 ? 11 :
  (ascii_fold_char(128) != -1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? range_valid_for_mode(a, b, c, d) :
  (mode == 2 ? ranges_mergeable(a, b, c, d) :
  (mode == 3 ? merged_lo(a, b, c, d) :
  (mode == 4 ? merged_hi(a, b, c, d) :
  (mode == 5 ? ascii_fold_char(a) : -99)))));
