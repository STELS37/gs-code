fn check_rw(buf:int) -> int =
  let a = buf_set_byte(buf, 0, 71) in
  let b = buf_set_byte(buf, 1, 83) in
  (a == 71 && b == 83 && buf_byte(buf, 0) == 71 && buf_byte(buf, 1) == 83) ? 1 : 0;

effect(read, close)
fn check_file_read(fd:int, buf:int) -> int =
  fd < 0 ? 10 :
  let n = sys_read(fd, buf, 64) in
  let c = sys_close(fd) in
  (n >= 2 && c == 0 && buf_byte(buf, 0) == 104 && buf_byte(buf, 1) == 105) ? 0 : 11;

effect(openat, read, close)
fn check_dir_read(dfd:int, buf:int) -> int =
  dfd < 0 ? 20 :
  let n = sys_getdents64(dfd, buf, 4096) in
  let c = sys_close(dfd) in
  (n > 0 && c == 0) ? 0 : 21;

effect(openat, read, write, close, mmap)
fn run_with_buf(buf:int) -> int =
  buf <= 0 ? 2 :
  check_rw(buf) == 0 ? 3 :
  let r1 = check_file_read(sys_openat(0 - 100, cli_argv_ptr(1), 0, 0), buf) in
  r1 != 0 ? r1 :
  let r2 = check_dir_read(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), buf) in
  r2 != 0 ? r2 :
  let w = sys_write_i64(1, 0) in
  let nl = sys_write_byte(1, 10) in
  (w > 0 && nl > 0) ? 0 : 30;

effect(openat, read, write, close, mmap, exit_group)
fn w18_main(x:int) -> int =
  cli_argc() < 3 ? sys_exit(1) :
  sys_exit(run_with_buf(sys_mmap_rw(4096)));
