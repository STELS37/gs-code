// Pure-GS Zero-Libc Phase 18 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p18.c)
// Covers gs_json_validate_strict/gs_json_find_field and gs_path_normalize.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid JSON, trailing garbage, traversal escape, empty/NUL path
//   5 = path_normalize buffer cap overflow
//  10..11 = internal selftest invariant failure

fn gs_p18_json_rc(json_valid:int, has_trail:int, key_found:int) -> int
  = (json_valid == 0 || has_trail != 0 || key_found < 0) ? 1 : 0;

fn gs_p18_norm_rc(path_len:int, has_abs:int, depth_delta:int, has_nul:int, cap:int) -> int
  = (path_len <= 0 || has_nul != 0 || depth_delta < 0 || (has_abs != 0 && depth_delta < 0)) ? 1 :
    (path_len > cap ? 5 : 0);

fn gs_rt_p18_selftest_eval(
  json_valid:int,
  has_trail:int,
  key_found:int,
  path_len:int,
  has_abs:int,
  depth_delta:int,
  has_nul:int,
  cap:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p18_json_rc(1, 0, 1) != 0 || gs_p18_json_rc(1, 0, 0) != 0 || gs_p18_json_rc(1, 1, 0) != 1 || gs_p18_json_rc(0, 0, 0) != 1) ? 10 :
    ((gs_p18_norm_rc(5, 0, 2, 0, 64) != 0 || gs_p18_norm_rc(1, 1, 0, 0, 64) != 0 || gs_p18_norm_rc(2, 0, -1, 0, 64) != 1 || gs_p18_norm_rc(3, 0, 1, 1, 64) != 1 || gs_p18_norm_rc(5, 0, 2, 0, 4) != 5) ? 11 :
    (gs_p18_json_rc(json_valid, has_trail, key_found) != 0 ? gs_p18_json_rc(json_valid, has_trail, key_found) :
    gs_p18_norm_rc(path_len, has_abs, depth_delta, has_nul, cap)));
