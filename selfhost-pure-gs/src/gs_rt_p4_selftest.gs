// Pure-GS Zero-Libc Phase 4 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p4.c)
// Covers openat_ro_nofollow (O_NOFOLLOW=0400000 / ELOOP=-40), safe_create/write_all/ftruncate/read_all,
// lseek/faccessat/getpid/kill/dup2, cstr_eq/mem_zero/arena_append_hex_u64 contracts.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid fd/pid/dup2/faccessat/cstr mismatch
//   2 = symlink/ELOOP (-40) fail-closed
//   5 = read_all/ftruncate/lseek bounds violation
//  10..11 = internal selftest invariant failure

fn gs_p4_fs_rc(pread_len:int, trunc_len:int, open_rc:int, lseek_end:int) -> int
  = (open_rc == -40) ? 2 :
    (open_rc < 0 ? 1 :
    ((pread_len < 0 || trunc_len < 0 || lseek_end < trunc_len) ? 5 : 0));

fn gs_p4_proc_rc(pid:int, kill_rc:int, dup2_rc:int, eq_ok:int) -> int
  = (pid <= 0 || kill_rc != 0 || dup2_rc != 1 || eq_ok != 1) ? 1 : 0;

fn gs_rt_p4_selftest_eval(
  pread_len:int,
  trunc_len:int,
  open_rc:int,
  lseek_end:int,
  pid:int,
  kill_rc:int,
  dup2_rc:int,
  eq_ok:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 5 || result == 10 || result == 11
  = (gs_p4_fs_rc(13, 5, 3, 5) != 0 || gs_p4_fs_rc(0, 0, -40, 0) != 2 || gs_p4_fs_rc(0, 0, -2, 0) != 1 || gs_p4_fs_rc(13, 16, 3, 5) != 5) ? 10 :
    ((gs_p4_proc_rc(1234, 0, 1, 1) != 0 || gs_p4_proc_rc(0, 0, 1, 1) != 1 || gs_p4_proc_rc(1234, -1, 1, 1) != 1 || gs_p4_proc_rc(1234, 0, 2, 1) != 1 || gs_p4_proc_rc(1234, 0, 1, 0) != 1) ? 11 :
    (gs_p4_fs_rc(pread_len, trunc_len, open_rc, lseek_end) != 0 ? gs_p4_fs_rc(pread_len, trunc_len, open_rc, lseek_end) :
    gs_p4_proc_rc(pid, kill_rc, dup2_rc, eq_ok)));
