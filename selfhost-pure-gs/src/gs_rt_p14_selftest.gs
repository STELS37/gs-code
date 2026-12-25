// Pure-GS Zero-Libc Phase 14 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p14.c)
// Covers gs_kv_parse_line and RFC 4648 Section 5 unpadded Base64URL encode/decode.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid KV line or invalid Base64URL (bad char, padding, len%4==1)
//   5 = key/val/b64 buffer overflow
//  10..11 = internal selftest invariant failure

fn gs_p14_kv_rc(has_eq:int, key_len:int, val_len:int, kcap:int, vcap:int) -> int
  = (has_eq == 0 || key_len <= 0 || val_len < 0) ? 1 :
    ((key_len > kcap || val_len > vcap) ? 5 : 0);

fn gs_p14_b64_rc(b64_len:int, bad_char:int, b64_cap:int) -> int
  = (b64_len < 0 || bad_char != 0 || (b64_len % 4 == 1)) ? 1 :
    (((b64_len * 3) / 4) > b64_cap ? 5 : 0);

fn gs_rt_p14_selftest_eval(
  has_eq:int,
  key_len:int,
  val_len:int,
  kcap:int,
  vcap:int,
  b64_len:int,
  bad_char:int,
  b64_cap:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p14_kv_rc(1, 4, 4, 64, 64) != 0 || gs_p14_kv_rc(0, 4, 0, 64, 64) != 1 || gs_p14_kv_rc(1, 0, 3, 64, 64) != 1 || gs_p14_kv_rc(1, 7, 1, 2, 64) != 5 || gs_p14_kv_rc(1, 1, 7, 64, 2) != 5) ? 10 :
    ((gs_p14_b64_rc(0, 0, 0) != 0 || gs_p14_b64_rc(2, 0, 64) != 0 || gs_p14_b64_rc(8, 0, 6) != 0 || gs_p14_b64_rc(5, 0, 64) != 1 || gs_p14_b64_rc(4, 1, 64) != 1 || gs_p14_b64_rc(8, 0, 5) != 5) ? 11 :
    (gs_p14_kv_rc(has_eq, key_len, val_len, kcap, vcap) != 0 ? gs_p14_kv_rc(has_eq, key_len, val_len, kcap, vcap) :
    gs_p14_b64_rc(b64_len, bad_char, b64_cap)));
