effect(openat, read, write, close, exit_group)
fn w16_fs_probe(x:int) -> int =
  let ac = cli_argc() in
  let p = cli_argv_ptr(1) in
  let fd = ac >= 2 ? sys_openat(0 - 100, p, 0, 0) : 0 - 22 in
  let fst = fd >= 0 ? sys_fstat(fd, 0) : fd in
  let rd = fd >= 0 ? sys_read(fd, 0, 1) : 0 - 9 in
  let cl = fd >= 0 ? sys_close(fd) : 0 - 9 in
  let bad = sys_fstat(999, 0) in
  let ok_fd = (fd >= 0 && fst == 0 - 14 && rd == 0 - 14 && cl == 0 && bad == 0 - 9) ? 1 : 0 in
  let w = sys_write_i64(1, ok_fd == 1 ? 0 : fd) in
  let nl = sys_write_byte(1, 10) in
  sys_exit((w >= 0 && nl >= 0) ? (ok_fd == 1 ? 0 : (fd == 0 - 40 ? 40 : 2)) : 3);
