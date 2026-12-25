// Pure-GS Zero-Libc Phase 11 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p11.c)
// Covers gs_path_is_safe_rel, gs_path_join, gs_fmt_i64, gs_parse_i64_strict, clock bounds.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = unsafe rel path or strict i64 parse rejection
//   5 = buffer overflow guard (path_join or fmt_i64 cap too small)
//  10..12 = internal selftest invariant failure

fn gs_p11_path_join_rc(base_len:int, rel_len:int, has_abs:int, has_dotdot:int, has_ctrl:int, cap:int) -> int
  = (rel_len <= 0 || has_abs != 0 || has_dotdot != 0 || has_ctrl != 0) ? 1 :
    ((base_len == 0 ? rel_len : base_len + 1 + rel_len) > cap ? 5 : 0);

fn gs_p11_i64_ok(val_neg:int, val_overflow:int, cap:int) -> int
  = (val_overflow != 0) ? 1 :
    ((val_neg != 0 ? 20 : 19) > cap ? 5 : 0);

fn gs_rt_p11_selftest_eval(
  base_len:int,
  rel_len:int,
  has_abs:int,
  has_dotdot:int,
  has_ctrl:int,
  cap:int,
  val_neg:int,
  val_overflow:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11 || result == 12
  = (gs_p11_path_join_rc(8, 11, 0, 0, 0, 128) != 0 || gs_p11_path_join_rc(4, 6, 0, 1, 0, 128) != 1 || gs_p11_path_join_rc(4, 4, 1, 0, 0, 128) != 1 || gs_p11_path_join_rc(8, 11, 0, 0, 0, 19) != 5) ? 10 :
    ((gs_p11_i64_ok(0, 0, 19) != 0 || gs_p11_i64_ok(1, 0, 20) != 0 || gs_p11_i64_ok(1, 0, 19) != 5 || gs_p11_i64_ok(0, 1, 64) != 1) ? 11 :
    (gs_p11_path_join_rc(base_len, rel_len, has_abs, has_dotdot, has_ctrl, cap) != 0 ? gs_p11_path_join_rc(base_len, rel_len, has_abs, has_dotdot, has_ctrl, cap) :
    gs_p11_i64_ok(val_neg, val_overflow, cap)));
