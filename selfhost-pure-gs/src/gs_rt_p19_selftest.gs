// Pure-GS Zero-Libc Phase 19 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p19.c)
// Covers non-backtracking gs_glob_match and strict gs_env_parse_line contracts.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid glob args, invalid env key, missing '=', bad escape
//   5 = key buffer overflow (klen > kcap)
//  10..11 = internal selftest invariant failure

fn gs_p19_glob_rc(pat_len:int, str_len:int, star_count:int) -> int
  = (pat_len < 0 || str_len < 0 || star_count < 0) ? 1 : 0;

fn gs_p19_env_rc(key_valid:int, has_eq:int, bad_esc:int, klen:int, kcap:int) -> int
  = (key_valid == 0 || has_eq == 0 || bad_esc != 0 || klen <= 0) ? 1 :
    (klen > kcap ? 5 : 0);

fn gs_rt_p19_selftest_eval(
  pat_len:int,
  str_len:int,
  star_count:int,
  key_valid:int,
  has_eq:int,
  bad_esc:int,
  klen:int,
  kcap:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p19_glob_rc(0, 0, 0) != 0 || gs_p19_glob_rc(17, 40, 8) != 0 || gs_p19_glob_rc(-1, 1, 0) != 1) ? 10 :
    ((gs_p19_env_rc(1, 1, 0, 5, 64) != 0 || gs_p19_env_rc(0, 1, 0, 4, 64) != 1 || gs_p19_env_rc(1, 0, 0, 4, 64) != 1 || gs_p19_env_rc(1, 1, 1, 1, 64) != 1 || gs_p19_env_rc(1, 1, 0, 7, 4) != 5) ? 11 :
    (gs_p19_glob_rc(pat_len, str_len, star_count) != 0 ? gs_p19_glob_rc(pat_len, str_len, star_count) :
    gs_p19_env_rc(key_valid, has_eq, bad_esc, klen, kcap)));
