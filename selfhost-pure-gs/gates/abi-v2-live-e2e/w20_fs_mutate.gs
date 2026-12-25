effect(openat, write, close)
fn w20_create_file(at:int, f1:int) -> int =
  let fd = sys_openat(at, f1, 577, 420) in
  let wr = fd >= 0 ? sys_write_byte(fd, 87) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (fd >= 0 && wr == 1 && cl == 0) ? 0 : 12;

effect(openat, write, close)
fn w20_run_steps(at:int, dirp:int, f1:int, f2:int) -> int =
  let mk = sys_mkdirat(at, dirp, 493) in
  let cf = mk >= 0 ? w20_create_file(at, f1) : 10 in
  let rn = cf == 0 ? sys_renameat2(at, f1, at, f2, 0) : cf in
  let un = (cf == 0 && rn >= 0) ? sys_unlinkat(at, f2, 0) : (cf != 0 ? cf : 14) in
  let rd = (cf == 0 && rn >= 0 && un >= 0) ? sys_unlinkat(at, dirp, 512) : (cf != 0 ? cf : (rn < 0 ? 14 : 15)) in
  (mk >= 0 && cf == 0 && rn >= 0 && un >= 0 && rd >= 0) ? 0 : (mk < 0 ? 10 : cf != 0 ? cf : rn < 0 ? 14 : un < 0 ? 15 : 16);

effect(openat, read, write, close, exit_group)
fn w20_fs_mutate(x:int) -> int =
  let ac = cli_argc() in
  let rc = ac < 4 ? 2 : w20_run_steps(0 - 100, cli_argv_ptr(1), cli_argv_ptr(2), cli_argv_ptr(3)) in
  let w = rc == 0 ? sys_write_i64(1, 0) : 0 in
  let nl = rc == 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((rc == 0 && w >= 0 && nl >= 0) ? 0 : rc);
