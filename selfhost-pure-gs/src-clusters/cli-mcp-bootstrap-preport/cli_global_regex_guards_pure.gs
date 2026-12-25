// Pure-GS zero-libc port of src/cli.mjs JS_WS_RANGES & parseGlobalSingleCharRegex guards (W67).
// Mirrors lines 2848-2879.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..14 fail code
//   mode=1: is_js_ws(c) -> 1 if c in JS_WS_RANGES, 0 else
//   mode=2: is_global_regex_flag(c) -> 1 if 'g'(103)/'u'(117)/'i'(105), 0 else
//   mode=3: is_regex_meta(c) -> 1 if in ^$.*+?()[]{}|\, 0 else
//   mode=4: global_regex_shape(body_len, is_ws, is_ws_plus, bracket_cc, bracket_plus, first_bs)
//           -> 0 invalid, 1 ws, 2 ws+, 3 cc, 4 cc+, 5 lit, 6 esc-lit
//   mode=5: effective_collapse_run(raw_collapse, allow_plus) -> 1 if both nonzero, 0 else
//   mode=6: slash_bounds_valid(starts_slash, last_slash) -> 1 if valid, 0 else

fn is_js_ws(c:int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
   (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
   c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

fn is_global_regex_flag(c:int) -> int =
  (c == 103 || c == 117 || c == 105) ? 1 : 0;

fn is_regex_meta(c:int) -> int =
  (c == 94 || c == 36 || c == 46 || c == 42 || c == 43 || c == 63 ||
   c == 40 || c == 41 || c == 91 || c == 93 || c == 123 || c == 125 ||
   c == 124 || c == 92) ? 1 : 0;

fn global_regex_shape(body_len:int, is_ws:int, is_ws_plus:int, bracket_cc:int, bracket_plus:int, first_bs:int) -> int =
  is_ws_plus != 0 ? 2 :
  (is_ws != 0 ? 1 :
  (bracket_plus != 0 ? 4 :
  (bracket_cc != 0 ? 3 :
  (body_len == 1 ? 5 :
  ((body_len == 2 && first_bs != 0) ? 6 : 0)))));

fn effective_collapse_run(raw_collapse:int, allow_plus:int) -> int =
  (raw_collapse != 0 && allow_plus != 0) ? 1 : 0;

fn slash_bounds_valid(starts_slash:int, last_slash:int) -> int =
  (starts_slash != 0 && last_slash > 1) ? 1 : 0;

fn selftest() -> int =
  is_js_ws(32) != 1 ? 1 :
  (is_js_ws(9) != 1 ? 2 :
  (is_js_ws(160) != 1 ? 3 :
  (is_js_ws(8195) != 1 ? 4 :
  (is_js_ws(65279) != 1 ? 5 :
  (is_js_ws(65) != 0 ? 6 :
  (is_global_regex_flag(103) != 1 ? 7 :
  (is_global_regex_flag(109) != 0 ? 8 :
  (is_regex_meta(92) != 1 ? 9 :
  (is_regex_meta(97) != 0 ? 10 :
  (global_regex_shape(3, 0, 1, 0, 0, 0) != 2 ? 11 :
  (global_regex_shape(2, 0, 0, 0, 0, 1) != 6 ? 12 :
  (effective_collapse_run(1, 0) != 0 ? 13 :
  (slash_bounds_valid(1, 2) != 1 ? 14 : 0)))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? is_js_ws(a) :
  (mode == 2 ? is_global_regex_flag(a) :
  (mode == 3 ? is_regex_meta(a) :
  (mode == 4 ? global_regex_shape(a, b, c, d, e, f) :
  (mode == 5 ? effective_collapse_run(a, b) :
  (mode == 6 ? slash_bounds_valid(a, b) : -99))))));
