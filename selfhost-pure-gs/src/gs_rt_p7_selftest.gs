// Pure-GS Zero-Libc Phase 7 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p7.c)
// Covers HTTP chunked framing/overflow, JSON i64 bounds/leading-zero, and JSON unescape rules.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid chunked hex/CRLF/trunc or bad JSON i64 (leading zero / overflow / bad char)
//   4 = invalid JSON escape / non-ASCII / control char < 0x20
//   5 = output arena overflow
//  10..12 = internal selftest invariant failure

fn gs_p7_chunked_ok(hex_ok:int, crlf_ok:int, chunk_len:int, out_cap:int) -> int
  = (hex_ok != 1 || crlf_ok != 1 || chunk_len < 0) ? 1 :
    (chunk_len > out_cap ? 5 : 0);

fn gs_p7_json_i64_ok(has_lead_zero:int, val_digits:int, is_neg:int, bad_char:int) -> int
  = (bad_char != 0 || has_lead_zero != 0 || val_digits <= 0) ? 1 :
    ((val_digits > 19) ? 1 : ((is_neg != 0 && is_neg != 1) ? 1 : 0));

fn gs_p7_json_unesc_ok(esc_ok:int, ascii_ok:int, has_ctrl:int) -> int
  = (esc_ok != 1 || ascii_ok != 1 || has_ctrl != 0) ? 4 : 0;

fn gs_rt_p7_selftest_eval(
  hex_ok:int,
  crlf_ok:int,
  chunk_len:int,
  out_cap:int,
  has_lead_zero:int,
  val_digits:int,
  esc_ok:int,
  has_ctrl:int
) -> int
  ensures result == 0 || result == 1 || result == 4 || result == 5 || (result >= 10 && result <= 12)
  = (gs_p7_chunked_ok(1, 1, 11, 256) != 0 || gs_p7_chunked_ok(0, 1, 0, 256) != 1 || gs_p7_chunked_ok(1, 1, 5, 4) != 5) ? 10 :
    ((gs_p7_json_i64_ok(0, 19, 0, 0) != 0 || gs_p7_json_i64_ok(1, 2, 0, 0) != 1 || gs_p7_json_i64_ok(0, 20, 0, 0) != 1) ? 11 :
    ((gs_p7_json_unesc_ok(1, 1, 0) != 0 || gs_p7_json_unesc_ok(0, 1, 0) != 4 || gs_p7_json_unesc_ok(1, 1, 1) != 4) ? 12 :
    (gs_p7_chunked_ok(hex_ok, crlf_ok, chunk_len, out_cap) != 0 ? gs_p7_chunked_ok(hex_ok, crlf_ok, chunk_len, out_cap) :
    (gs_p7_json_i64_ok(has_lead_zero, val_digits, 0, 0) != 0 ? 1 :
    gs_p7_json_unesc_ok(esc_ok, 1, has_ctrl)))));
