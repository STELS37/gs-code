// Pure-GS zero-libc port of src/cli.mjs regex lowering guards (W59).
// Mirrors andBalancedZero, charInRangesZero & lowerSimpleRegexTestZero (lines 1303-1335).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: balanced_split_mid(n) -> n >> 1 (0 if n <= 1, -1 if n < 0)
//   mode=2: balanced_node_count(n) -> and-op count (0 if n <= 1, n-1 else, -1 if n < 0)
//   mode=3: is_singleton_range(lo, hi) -> 1 eq, 0 range, -1 invalid
//   mode=4: len_in_regex_bounds(t_len, total_min, total_max) -> 1 match, 0 no, -1 invalid
//   mode=5: len_cond_is_exact(total_min, total_max) -> 1 exact, 0 range, -1 invalid
//   mode=6: char_matches_range(ch, lo, hi) -> 1 in, 0 out, -1 invalid
//   mode=7: pos_in_bounds(t_len, idx) -> 1 in bounds, 0 out, -1 invalid

fn balanced_split_mid(n:int) -> int =
  n < 0 ? -1 : (n <= 1 ? 0 : (n / 2));

fn balanced_node_count(n:int) -> int =
  n < 0 ? -1 : (n <= 1 ? 0 : (n - 1));

fn is_singleton_range(lo:int, hi:int) -> int =
  lo > hi ? -1 : (lo == hi ? 1 : 0);

fn len_in_regex_bounds(t_len:int, tmin:int, tmax:int) -> int =
  (t_len < 0 || tmin < 0 || tmax < tmin) ? -1 :
  ((t_len >= tmin && t_len <= tmax) ? 1 : 0);

fn len_cond_is_exact(tmin:int, tmax:int) -> int =
  (tmin < 0 || tmax < tmin) ? -1 : (tmin == tmax ? 1 : 0);

fn char_matches_range(ch:int, lo:int, hi:int) -> int =
  (lo > hi) ? -1 : ((ch >= lo && ch <= hi) ? 1 : 0);

fn pos_in_bounds(t_len:int, idx:int) -> int =
  (t_len < 0 || idx < 0) ? -1 : (t_len > idx ? 1 : 0);

fn selftest() -> int =
  balanced_split_mid(0) != 0 ? 1 :
  (balanced_split_mid(1) != 0 ? 2 :
  (balanced_split_mid(5) != 2 ? 3 :
  (balanced_node_count(4) != 3 ? 4 :
  (is_singleton_range(65, 65) != 1 ? 5 :
  (is_singleton_range(65, 90) != 0 ? 6 :
  (is_singleton_range(90, 65) != -1 ? 7 :
  (len_in_regex_bounds(5, 3, 7) != 1 ? 8 :
  (len_in_regex_bounds(2, 3, 7) != 0 ? 9 :
  (len_cond_is_exact(4, 4) != 1 ? 10 :
  (char_matches_range(99, 97, 122) != 1 ? 11 :
  (pos_in_bounds(5, 4) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? balanced_split_mid(a) :
  (mode == 2 ? balanced_node_count(a) :
  (mode == 3 ? is_singleton_range(a, b) :
  (mode == 4 ? len_in_regex_bounds(a, b, c) :
  (mode == 5 ? len_cond_is_exact(a, b) :
  (mode == 6 ? char_matches_range(a, b, c) :
  (mode == 7 ? pos_in_bounds(a, b) : -99)))))));
