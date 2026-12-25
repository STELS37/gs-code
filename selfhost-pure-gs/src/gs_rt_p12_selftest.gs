// Pure-GS Zero-Libc Phase 12 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p12.c)
// Covers gs_file_write_atomic, gs_file_read_bounded, and gs_env_get contracts.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid arg, non-regular file, or missing env key
//   5 = bounded read overflow (data_len > cap)
//  10..11 = internal selftest invariant failure

fn gs_p12_io_rc(path_valid:int, is_regular:int, data_len:int, cap:int) -> int
  = (path_valid == 0 || is_regular == 0 || data_len < 0) ? 1 :
    (data_len > cap ? 5 : 0);

fn gs_p12_env_rc(env_found:int, env_key_len:int, env_val_len:int) -> int
  = (env_key_len <= 0 || env_found == 0 || env_val_len < 0) ? 1 : 0;

fn gs_rt_p12_selftest_eval(
  path_valid:int,
  is_regular:int,
  data_len:int,
  cap:int,
  mode:int,
  env_found:int,
  env_key_len:int,
  env_val_len:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p12_io_rc(1, 1, 18, 64) != 0 || gs_p12_io_rc(1, 1, 22, 10) != 5 || gs_p12_io_rc(1, 0, 0, 64) != 1 || gs_p12_io_rc(0, 1, 1, 64) != 1) ? 10 :
    ((gs_p12_env_rc(1, 3, 3) != 0 || gs_p12_env_rc(1, 5, 0) != 0 || gs_p12_env_rc(0, 7, 0) != 1 || gs_p12_env_rc(1, 0, 0) != 1 || mode < 0) ? 11 :
    (gs_p12_io_rc(path_valid, is_regular, data_len, cap) != 0 ? gs_p12_io_rc(path_valid, is_regular, data_len, cap) :
    gs_p12_env_rc(env_found, env_key_len, env_val_len)));
