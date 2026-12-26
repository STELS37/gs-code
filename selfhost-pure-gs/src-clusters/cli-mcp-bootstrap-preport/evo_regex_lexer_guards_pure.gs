// Pure-GS zero-libc port of src/evolution.mjs regex-context & lexer delimiter guards (W92).
// Mirrors lines 3681-3800. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: can_start_regex(has_prev, prev_type, is_regex_kw, punct_blocks) -> 1 yes, 0 no
//           prev_type: 1=ident, 2=str/tpl/num/regex, 3=punct, 4=other
//   mode=2: is_comment_start(ch, next_ch) -> 1=line(//), 2=block(/*), 0=none
//   mode=3: is_string_delim(ch) -> 1 yes (" or '), 0 no
//   mode=4: string_char_action(ch, quote) -> 1=escape, 2=close, 3=newline_err, 0=normal
//   mode=5: is_tpl_start(ch) -> 1 yes (`), 0 no
//   mode=6: is_tpl_expr_start(ch, next_ch) -> 1 yes (${), 0 no
//   mode=7: tpl_close_action(ch, stack_len, top_depth) -> 1=resume_tpl, 2=dec_depth, 0=ignore
//   mode=8: block_comment_end(ch, next_ch) -> 1 yes (*/), 0 no

fn can_start_regex(has_prev:int, prev_type:int, is_regex_kw:int, punct_blocks:int) -> int =
  has_prev == 0 ? 1 :
  (prev_type == 1 ? (is_regex_kw != 0 ? 1 : 0) :
  (prev_type == 2 ? 0 :
  (prev_type == 3 ? (punct_blocks != 0 ? 0 : 1) : 1)));

fn is_comment_start(ch:int, next_ch:int) -> int =
  ch != 47 ? 0 : (next_ch == 47 ? 1 : (next_ch == 42 ? 2 : 0));

fn is_string_delim(ch:int) -> int =
  (ch == 34 || ch == 39) ? 1 : 0;

fn string_char_action(ch:int, quote:int) -> int =
  ch == 92 ? 1 :
  (ch == quote ? 2 :
  ((ch == 10 || ch == 13) ? 3 : 0));

fn is_tpl_start(ch:int) -> int =
  ch == 96 ? 1 : 0;

fn is_tpl_expr_start(ch:int, next_ch:int) -> int =
  (ch == 36 && next_ch == 123) ? 1 : 0;

fn tpl_close_action(ch:int, stack_len:int, top_depth:int) -> int =
  (ch != 125 || stack_len <= 0) ? 0 :
  (top_depth - 1 == 0 ? 1 : 2);

fn block_comment_end(ch:int, next_ch:int) -> int =
  (ch == 42 && next_ch == 47) ? 1 : 0;

fn selftest() -> int =
  can_start_regex(0, 0, 0, 0) != 1 ? 1 :
  (can_start_regex(1, 1, 1, 0) != 1 ? 2 :
  (can_start_regex(1, 1, 0, 0) != 0 ? 3 :
  (can_start_regex(1, 2, 0, 0) != 0 ? 4 :
  (can_start_regex(1, 3, 0, 1) != 0 ? 5 :
  (can_start_regex(1, 3, 0, 0) != 1 ? 6 :
  (is_comment_start(47, 47) != 1 ? 7 :
  (is_comment_start(47, 42) != 2 ? 8 :
  (is_string_delim(34) != 1 ? 9 :
  (string_char_action(92, 34) != 1 ? 10 :
  (string_char_action(10, 34) != 3 ? 11 :
  (is_tpl_start(96) != 1 ? 12 :
  (is_tpl_expr_start(36, 123) != 1 ? 13 :
  (tpl_close_action(125, 1, 1) != 1 ? 14 :
  (block_comment_end(42, 47) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? can_start_regex(a, b, c, d) :
  (mode == 2 ? is_comment_start(a, b) :
  (mode == 3 ? is_string_delim(a) :
  (mode == 4 ? string_char_action(a, b) :
  (mode == 5 ? is_tpl_start(a) :
  (mode == 6 ? is_tpl_expr_start(a, b) :
  (mode == 7 ? tpl_close_action(a, b, c) :
  (mode == 8 ? block_comment_end(a, b) : -99))))))));
