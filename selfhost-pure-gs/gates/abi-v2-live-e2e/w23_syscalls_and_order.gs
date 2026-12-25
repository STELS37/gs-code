effect(openat, read, close, mmap, proc, clock_gettime)
fn w23_check(path_ptr:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let w0 = buf_set_byte(buf, 0, 65) in
  let dot_ok = buf_byte(buf, 0) == 65 ? 1 : 0 in
  let d1 = buf_set_byte(buf, 16, 46) in
  let d2 = buf_set_byte(buf, 17, 0) in
  let dot_ptr = buf + 16 in
  let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
  let n = sys_read(fd, buf + 64, 4) in
  let b0 = buf_byte(buf, 64) in
  let cl = sys_close(fd) in
  let du = sys_dup2(1, 1) in
  let pl = sys_poll(buf + 256, 0, 0) in
  let ch = sys_chdir(dot_ptr) in
  let ls = sys_lstat(dot_ptr, buf + 512) in
  let ck = sys_clock_gettime(1, buf + 1024) in
  (dot_ok == 1 && fd >= 0 && n == 4 && b0 == 65 && cl == 0 && du == 1 && pl == 0 && ch == 0 && ls == 0 && ck == 0) ? 0 : 1;

effect(openat, read, write, close, mmap, proc, clock_gettime, exit_group)
fn w23_syscalls_and_order(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 2 ? 2 : w23_check(cli_argv_ptr(1)) in
  let w = rc == 0 ? sys_write_i64(1, 0) : 0 in
  let nl = rc == 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((rc == 0 && w >= 0 && nl >= 0) ? 0 : rc);
