// Pure-GS word-recurrence Z/(2^32) ring add/sub, layout, bounds & certificate core
// Extracted from gs-code/src/native-word-recurrence.mjs (16,804 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: wr_u32_add(a, b)                                   (a + b) mod 2^32 for u32 a, b
//   1: wr_u32_sub(a, b)                                   (a - b) mod 2^32 for u32 a, b
//   2: wr_moment_degree_valid(deg)                        1 if deg <= 32 else 0
//   3: wr_poly_dim()                                      34
//   4: wr_use_word_poly(len)                              1 if len >= 3 else 0
//   5: wr_workspace_end_bytes(ws_words, data_words)       4 * (ws_words + data_words)
//   6: wr_arena_fits(ws_words, data_words, arena_bytes)   1 if 4*(ws+data) <= arena else 0
//   7: wr_matrix_dim(width)                               2 * width
//   8: wr_unit_linear(coupled, len, coeff_is_1, factors)  1 if unit linear carrier else 0
//   9: wr_period_len(iter, seen_at)                       iter - seen_at if iter >= seen_at else -1
//  10: wr_shift_valid(shift)                              1 if shift <= 32 else 0
//  11: wr_status_ok(ret_code, status_word)                1 if both == 1 else 0
//  12: wr_word_in_range(n)                                1 if n <= 4294967295 else 0

fn wr_base() -> int = 4294967295 + 1;

fn wr_u32_add(a: int, b: int) -> int =
  (a + b >= wr_base()) ? (a + b - wr_base()) : (a + b);

fn wr_u32_sub(a: int, b: int) -> int =
  (a >= b) ? (a - b) : (a + wr_base() - b);

fn wr_moment_degree_valid(deg: int) -> int =
  (deg <= 32) ? 1 : 0;

fn wr_poly_dim() -> int = 34;

fn wr_use_word_poly(len: int) -> int =
  (len >= 3) ? 1 : 0;

fn wr_workspace_end_bytes(ws_words: int, data_words: int) -> int =
  4 * (ws_words + data_words);

fn wr_arena_fits(ws_words: int, data_words: int, arena_bytes: int) -> int =
  (4 * (ws_words + data_words) <= arena_bytes) ? 1 : 0;

fn wr_matrix_dim(width: int) -> int =
  2 * width;

fn wr_unit_linear(coupled: int, len: int, coeff_is_1: int, factors: int) -> int =
  (coupled == 0 && len == 1 && coeff_is_1 == 1 && factors == 0) ? 1 : 0;

fn wr_period_len(iter: int, seen_at: int) -> int =
  (iter >= seen_at) ? (iter - seen_at) : -1;

fn wr_shift_valid(shift: int) -> int =
  (shift <= 32) ? 1 : 0;

fn wr_status_ok(ret_code: int, status_word: int) -> int =
  (ret_code == 1 && status_word == 1) ? 1 : 0;

fn wr_word_in_range(n: int) -> int =
  (n <= 4294967295) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? wr_u32_add(s1, s2) :
  ((op == 1) ? wr_u32_sub(s1, s2) :
  ((op == 2) ? wr_moment_degree_valid(s1) :
  ((op == 3) ? wr_poly_dim() :
  ((op == 4) ? wr_use_word_poly(s1) :
  ((op == 5) ? wr_workspace_end_bytes(s1, s2) :
  ((op == 6) ? wr_arena_fits(s1, s2, s3) :
  ((op == 7) ? wr_matrix_dim(s1) :
  ((op == 8) ? wr_unit_linear(s1, s2, s3, s4) :
  ((op == 9) ? wr_period_len(s1, s2) :
  ((op == 10) ? wr_shift_valid(s1) :
  ((op == 11) ? wr_status_ok(s1, s2) :
  ((op == 12) ? wr_word_in_range(s1) : -1))))))))))));
