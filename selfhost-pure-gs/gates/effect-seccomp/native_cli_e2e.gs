effect(openat, read, write, close, exit_group)
fn cli_open_read_exit(x:int) -> int =
  let ac = cli_argc() in
  let p = cli_argv_ptr(1) in
  let b0 = cli_argv_byte(1, 0) in
  let fd = ac < 2 || b0 < 0 ? -22 : sys_openat(-100, p, 0, 0) in
  let w = fd >= 0 ? sys_write(1, p, 2) : 0 in
  let c = fd >= 0 ? sys_close(fd) : 0 in
  sys_exit(fd >= 0 ? (w == 2 && c == 0 ? 0 : 2) : (fd == -40 ? 40 : 1));
