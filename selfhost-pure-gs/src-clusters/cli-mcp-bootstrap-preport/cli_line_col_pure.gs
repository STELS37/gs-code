// Pure-GS zero-libc port of src/cli.mjs buildLineStarts & posToLineCol (W55).
// Mirrors lines 333-347 (binary search line lookup & 1-based line/column conversion).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: clamp_line(hi) -> Math.max(0, hi)
//   mode=2: line_num_1based(line_idx) -> line + 1 (clamped >= 1)
//   mode=3: col_num_1based(pos, line_start) -> pos - line_start + 1 (or -1 invalid)
//   mode=4: is_newline_byte(ch) -> 1 if ch == 10 else 0
//   mode=5: next_line_start(idx) -> idx + 1 (or -1 if idx < 0)
//   mode=6: bsearch_line4(pos, s0, s1, s2, s3, n) -> 0-based line index (or -1 invalid)
//   mode=7: pos_to_col4(pos, s0, s1, s2, s3, n) -> 1-based column (or -1 invalid)

fn clamp_line(hi:int) -> int = hi < 0 ? 0 : hi;

fn line_num_1based(line_idx:int) -> int = clamp_line(line_idx) + 1;

fn col_num_1based(pos:int, line_start:int) -> int =
  (pos < 0 || line_start < 0 || pos < line_start) ? -1 : (pos - line_start + 1);

fn is_newline_byte(ch:int) -> int = ch == 10 ? 1 : 0;

fn next_line_start(idx:int) -> int = idx < 0 ? -1 : (idx + 1);

fn sorted4_ok(s0:int, s1:int, s2:int, s3:int, n:int) -> int =
  (n < 1 || n > 4 || s0 < 0) ? 0 :
  (n == 1 ? 1 :
  (s1 < s0 ? 0 :
  (n == 2 ? 1 :
  (s2 < s1 ? 0 :
  (n == 3 ? 1 :
  (s3 < s2 ? 0 : 1))))));

fn bsearch_line4(pos:int, s0:int, s1:int, s2:int, s3:int, n:int) -> int =
  (pos < 0 || sorted4_ok(s0, s1, s2, s3, n) == 0) ? -1 :
  ((n >= 4 && s3 <= pos) ? 3 :
  ((n >= 3 && s2 <= pos) ? 2 :
  ((n >= 2 && s1 <= pos) ? 1 : 0)));

fn start_at4(line:int, s0:int, s1:int, s2:int, s3:int) -> int =
  line == 0 ? s0 : (line == 1 ? s1 : (line == 2 ? s2 : s3));

fn pos_to_col4(pos:int, s0:int, s1:int, s2:int, s3:int, n:int) -> int =
  bsearch_line4(pos, s0, s1, s2, s3, n) < 0 ? -1 :
  col_num_1based(pos, start_at4(bsearch_line4(pos, s0, s1, s2, s3, n), s0, s1, s2, s3));

fn selftest() -> int =
  clamp_line(-3) != 0 ? 1 :
  (clamp_line(4) != 4 ? 2 :
  (line_num_1based(0) != 1 ? 3 :
  (line_num_1based(2) != 3 ? 4 :
  (col_num_1based(15, 10) != 6 ? 5 :
  (col_num_1based(5, 10) != -1 ? 6 :
  (is_newline_byte(10) != 1 ? 7 :
  (is_newline_byte(32) != 0 ? 8 :
  (next_line_start(9) != 10 ? 9 :
  (bsearch_line4(12, 0, 5, 12, 20, 4) != 2 ? 10 :
  (pos_to_col4(14, 0, 5, 12, 20, 4) != 3 ? 11 :
  (bsearch_line4(5, 0, 10, 5, 20, 4) != -1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? clamp_line(a) :
  (mode == 2 ? line_num_1based(a) :
  (mode == 3 ? col_num_1based(a, b) :
  (mode == 4 ? is_newline_byte(a) :
  (mode == 5 ? next_line_start(a) :
  (mode == 6 ? bsearch_line4(a, b, c, d, e, f) :
  (mode == 7 ? pos_to_col4(a, b, c, d, e, f) : -99)))))));
