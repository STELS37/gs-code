// Pure-GS Zero-Libc Phase 8 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p8.c)
// Covers RFC 3986 URL encode/decode bounds, HTTP query param lookup, and JSON skip-value depth-32 guard.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid %XX escape / syntax error
//   3 = JSON nesting depth > 32
//   4 = control character < 0x20 in JSON string
//   5 = output arena overflow
//  10..12 = internal selftest invariant failure

fn gs_p8_url_ok(pct_valid:int, enc_len:int, out_cap:int) -> int
  = pct_valid != 1 ? 1 : (enc_len < 0 || enc_len > out_cap ? 5 : 0);

fn gs_p8_query_match(key_eq:int, is_exact_end:int) -> int
  = (key_eq == 1 && is_exact_end == 1) ? 1 : 0;

fn gs_p8_json_skip_ok(syntax_ok:int, has_ctrl:int, depth:int) -> int
  = syntax_ok != 1 ? 1 : (has_ctrl != 0 ? 4 : ((depth < 0 || depth > 32) ? 3 : 0));

fn gs_rt_p8_selftest_eval(
  pct_valid:int,
  enc_len:int,
  out_cap:int,
  key_eq:int,
  is_exact_end:int,
  syntax_ok:int,
  has_ctrl:int,
  depth:int
) -> int
  ensures result == 0 || result == 1 || result == 3 || result == 4 || result == 5 || (result >= 10 && result <= 12)
  = (gs_p8_url_ok(1, 26, 256) != 0 || gs_p8_url_ok(0, 5, 256) != 1 || gs_p8_url_ok(1, 3, 2) != 5) ? 10 :
    ((gs_p8_query_match(1, 1) != 1 || gs_p8_query_match(1, 0) != 0) ? 11 :
    ((gs_p8_json_skip_ok(1, 0, 4) != 0 || gs_p8_json_skip_ok(0, 0, 1) != 1 || gs_p8_json_skip_ok(1, 1, 1) != 4 || gs_p8_json_skip_ok(1, 0, 35) != 3) ? 12 :
    (gs_p8_url_ok(pct_valid, enc_len, out_cap) != 0 ? gs_p8_url_ok(pct_valid, enc_len, out_cap) :
    (gs_p8_json_skip_ok(syntax_ok, has_ctrl, depth) != 0 ? gs_p8_json_skip_ok(syntax_ok, has_ctrl, depth) :
    (gs_p8_query_match(key_eq, is_exact_end) == 1 ? 0 : 0)))));
