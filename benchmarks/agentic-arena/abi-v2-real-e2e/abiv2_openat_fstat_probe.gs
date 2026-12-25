effect(openat, read, write, close, exit_group)
fn openat_fstat_probe(x:int) -> int =
  let ac = cli_argc() in
  let p = cli_argv_ptr(1) in
  let fd = ac >= 2 ? sys_openat(0 - 100, p, 0, 0) : 0 - 22 in
  let fst = fd >= 0 ? sys_fstat(fd, 0) : fd in
  let rd = fd >= 0 ? sys_read(fd, 0, 1) : 0 - 9 in
  let cl = fd >= 0 ? sys_close(fd) : 0 - 9 in
  let bad_fst = sys_fstat(999, 0) in
  let ok = (fd >= 0 && fst == 0 - 14 && rd == 0 - 14 && cl == 0 && bad_fst == 0 - 9) ? 1 : 0 in
  let code = ok == 1 ? 0 : (ac < 2 ? 22 : (fd == 0 - 40 ? 40 : (fd == 0 - 2 ? 2 : 5))) in
  let w = sys_write_i64(1, ok == 1 ? 0 : fd) in
  let nl = sys_write_byte(1, 10) in
  sys_exit((w >= 0 && nl >= 0) ? code : 3);
