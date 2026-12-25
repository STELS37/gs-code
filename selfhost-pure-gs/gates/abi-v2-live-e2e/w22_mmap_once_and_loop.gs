effect(openat, read, close, mmap)
fn w22_sum_step(acc:int, i:int, buf:int) -> int =
  acc + buf_byte(buf, i);

effect(openat, read, close, mmap)
fn w22_check(path_ptr:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
  let n = fd >= 0 ? sys_read(fd, buf, 4) : 0 in
  let s = n == 4 ? iterate(w22_sum_step, 4, 0, buf) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : -1 in
  (buf > 0 && fd >= 0 && n == 4 && s == 266 && cl == 0) ? 0 : 1;

effect(openat, read, write, close, mmap, exit_group)
fn w22_mmap_once_and_loop(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 2 ? 2 : w22_check(cli_argv_ptr(1)) in
  let w = rc == 0 ? sys_write_i64(1, 0) : 0 in
  let nl = rc == 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((rc == 0 && w >= 0 && nl >= 0) ? 0 : rc);
