effect(mmap)
fn w24_step_sum(acc:int, i:int, buf:int) -> int =
  acc + buf_byte(buf, i);

effect(openat, read, close, mmap)
fn w24_run_no_set(path:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let fd = buf > 0 ? sys_openat(0 - 100, path, 0, 0) : (0 - 1) in
  let nr = fd >= 0 ? sys_read(fd, buf, 4) : (0 - 1) in
  let s = (buf > 0 && nr == 4) ? iterate(w24_step_sum, 4, 0, buf) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : (0 - 1) in
  (buf > 0 && fd >= 0 && nr == 4 && s == 266 && cl == 0) ? 0 : 24;

effect(openat, read, write, close, mmap, exit_group)
fn w24_close_order_no_set(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 2 ? 2 : w24_run_no_set(cli_argv_ptr(1)) in
  let w = rc == 0 ? sys_write_i64(1, 0) : 0 in
  let nl = rc == 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((rc == 0 && w >= 0 && nl >= 0) ? 0 : rc);
