effect(openat, getdents64, close, mmap)
fn w26_read_dir(path:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let dfd = buf > 0 ? sys_openat(0 - 100, path, 65536, 0) : (0 - 1) in
  let n = dfd >= 0 ? sys_getdents64(dfd, buf, 4096) : (0 - 1) in
  let cl = dfd >= 0 ? sys_close(dfd) : (0 - 1) in
  (buf > 0 && dfd >= 0 && n > 0 && cl == 0) ? 0 : 26;

effect(openat, getdents64, read, write, close, mmap, exit_group)
fn w26_effect_getdents64(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 2 ? 2 : w26_read_dir(cli_argv_ptr(1)) in
  let w = rc == 0 ? sys_write_i64(1, 0) : 0 in
  let nl = rc == 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((rc == 0 && w >= 0 && nl >= 0) ? 0 : rc);
