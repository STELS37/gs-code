effect(openat, fstat, lstat, mkdirat, unlinkat, renameat2, dup2, poll, chdir, read, write, close, mmap, exit_group)

fn main(x:int) -> int =
  cli_argc() < 4 ? sys_exit(1) :
  let buf = sys_mmap_rw(4096) in
  let at = 0 - 100 in
  let dirp = cli_argv_ptr(1) in
  let f1 = cli_argv_ptr(2) in
  let f2 = cli_argv_ptr(3) in
  let mk = buf > 0 ? sys_mkdirat(at, dirp, 493) : 0 - 1 in
  let ch = mk >= 0 ? sys_chdir(dirp) : 0 - 1 in
  let fd = ch == 0 ? sys_openat(at, f1, 577, 420) : 0 - 1 in
  let fs = fd >= 0 ? sys_fstat(fd, buf) : 0 - 1 in
  let wr = fs == 0 ? sys_write_byte(fd, 65) : 0 - 1 in
  let d2 = wr == 1 ? sys_dup2(fd, fd) : 0 - 1 in
  let cl = fd >= 0 ? sys_close(fd) : 0 - 1 in
  let ls = (d2 >= 0 && cl == 0) ? sys_lstat(f1, buf) : 0 - 1 in
  let rn = ls == 0 ? sys_renameat2(at, f1, at, f2, 0) : 0 - 1 in
  let un = rn == 0 ? sys_unlinkat(at, f2, 0) : 0 - 1 in
  let pl = un == 0 ? sys_poll(0, 0, 0) : 0 - 1 in
  let rc = (pl == 0 && sys_write_i64(1, 0) >= 0 && sys_write_byte(1, 10) >= 0) ? 0 : 1 in
  sys_exit(rc);
