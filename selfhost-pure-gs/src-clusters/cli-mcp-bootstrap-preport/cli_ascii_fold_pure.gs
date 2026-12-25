// Pure-GS zero-libc port of src/cli.mjs ASCII case-fold helpers (W56).
// Mirrors asciiFoldRangesForLower & lowerAsciiLowerMatch (lines 2201-2215).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: ascii_fold_kind(code) -> -1 non-ascii, 0 upper (empty), 1 literal, 2 lower (2 ranges)
//   mode=2: ascii_fold_alt_code(code) -> folded upper code for a..z, code for other ascii, -1 reject
//   mode=3: lower_match_byte_ok(code) -> -1 non-ascii, 0 upper (false), 1 ok
//   mode=4: empty_lit_result(is_eq_mode, target_len) -> 1 true, 0 false, -1 invalid
//   mode=5: lower_match_code_range(code, lb, ub) -> 1 in range, 0 out, -1 invalid

fn ascii_fold_kind(code:int) -> int =
  (code < 0 || code > 127) ? -1 :
  ((code >= 97 && code <= 122) ? 2 :
  ((code >= 65 && code <= 90) ? 0 : 1));

fn ascii_fold_alt_code(code:int) -> int =
  (code < 0 || code > 127) ? -1 :
  ((code >= 97 && code <= 122) ? (code - 32) :
  ((code >= 65 && code <= 90) ? -1 : code));

fn lower_match_byte_ok(code:int) -> int =
  (code < 0 || code > 127) ? -1 :
  ((code >= 65 && code <= 90) ? 0 : 1);

fn empty_lit_result(is_eq_mode:int, target_len:int) -> int =
  target_len < 0 ? -1 :
  (is_eq_mode != 0 ? (target_len == 0 ? 1 : 0) : 1);

fn lower_match_code_range(code:int, lb:int, ub:int) -> int =
  (code < 0 || code > 127 || lb < 0 || ub > 127 || lb > ub) ? -1 :
  ((code >= lb && code <= ub) ? 1 : 0);

fn selftest() -> int =
  ascii_fold_kind(97) != 2 ? 1 :
  (ascii_fold_kind(122) != 2 ? 2 :
  (ascii_fold_kind(65) != 0 ? 3 :
  (ascii_fold_kind(90) != 0 ? 4 :
  (ascii_fold_kind(48) != 1 ? 5 :
  (ascii_fold_kind(128) != -1 ? 6 :
  (ascii_fold_alt_code(97) != 65 ? 7 :
  (ascii_fold_alt_code(65) != -1 ? 8 :
  (lower_match_byte_ok(66) != 0 ? 9 :
  (lower_match_byte_ok(98) != 1 ? 10 :
  (empty_lit_result(1, 0) != 1 ? 11 :
  (empty_lit_result(1, 3) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? ascii_fold_kind(a) :
  (mode == 2 ? ascii_fold_alt_code(a) :
  (mode == 3 ? lower_match_byte_ok(a) :
  (mode == 4 ? empty_lit_result(a, b) :
  (mode == 5 ? lower_match_code_range(a, b, c) : -99)))));
