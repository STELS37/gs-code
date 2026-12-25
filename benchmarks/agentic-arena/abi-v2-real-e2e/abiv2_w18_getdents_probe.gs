fn check_buf_rw(buf:int) -> int =
  let a = buf_set_byte(buf, 0, 71) in
  let b = buf_set_byte(buf, 1, 83) in
  let ok = (a == 71 && b == 83 && buf_byte(buf, 0) == 71 && buf_byte(buf, 1) == 83) ? 1 : 0 in
  let c0 = buf_set_byte(buf, 0, 0) in
  let c1 = buf_set_byte(buf, 1, 0) in
  (ok == 1 && c0 == 0 && c1 == 0 && buf_byte(buf, 0) == 0 && buf_byte(buf, 1) == 0) ? 1 : 0;

fn is_dot(buf:int, pos:int) -> int =
  (buf_byte(buf, pos + 19) == 46 && buf_byte(buf, pos + 20) == 0) ? 1 : 0;

fn is_dotdot(buf:int, pos:int) -> int =
  (buf_byte(buf, pos + 19) == 46 && buf_byte(buf, pos + 20) == 46 && buf_byte(buf, pos + 21) == 0) ? 1 : 0;

fn is_printable(ch:int) -> int =
  (ch >= 32 && ch <= 126) ? 1 : 0;

fn pack_st(pos:int, cnt:int, dots:int, pr:int) -> int =
  pos + cnt * 65536 + dots * 4294967296 + pr * 281474976710656;

fn st_pos(st:int) -> int = st % 65536;
fn st_cnt(st:int) -> int = (st / 65536) % 65536;
fn st_dots(st:int) -> int = (st / 4294967296) % 65536;
fn st_pr(st:int) -> int = (st / 281474976710656) % 32768;

fn step1(buf:int, n:int, st:int) -> int =
  let pos = st_pos(st) in
  pos == n ? st :
  pos >= 65000 ? st :
  pos > n ? 65023 :
  pos + 20 > n ? 65024 :
  let reclen = buf_byte(buf, pos + 16) + buf_byte(buf, pos + 17) * 256 in
  (reclen < 20 || pos + reclen > n) ? 65025 :
  let cnt = st_cnt(st) + 1 in
  let dots = st_dots(st) + is_dot(buf, pos) + is_dotdot(buf, pos) in
  let pr = st_pr(st) + is_printable(buf_byte(buf, pos + 19)) in
  pack_st(pos + reclen, cnt, dots, pr);

fn step4(buf:int, n:int, st:int) -> int =
  let s1 = step1(buf, n, st) in
  let s2 = step1(buf, n, s1) in
  let s3 = step1(buf, n, s2) in
  step1(buf, n, s3);

fn step16(buf:int, n:int, st:int) -> int =
  let s1 = step4(buf, n, st) in
  let s2 = step4(buf, n, s1) in
  let s3 = step4(buf, n, s2) in
  step4(buf, n, s3);

fn step64(buf:int, n:int, st:int) -> int =
  let s1 = step16(buf, n, st) in
  let s2 = step16(buf, n, s1) in
  let s3 = step16(buf, n, s2) in
  step16(buf, n, s3);

fn step256(buf:int, n:int, st:int) -> int =
  let s1 = step64(buf, n, st) in
  let s2 = step64(buf, n, s1) in
  let s3 = step64(buf, n, s2) in
  step64(buf, n, s3);

effect(write)
fn emit_report(st:int, n:int) -> int =
  let pos = st_pos(st) in
  pos >= 65000 ? (pos - 65000) :
  pos != n ? 26 :
  let w0 = sys_write(1, "MMAP_RW=OK\nENTRIES=", 19) in
  let w1 = sys_write_i64(1, st_cnt(st)) in
  let w2 = sys_write(1, "\nDOTS=", 6) in
  let w3 = sys_write_i64(1, st_dots(st)) in
  let w4 = sys_write(1, "\nPRINTABLE=", 11) in
  let w5 = sys_write_i64(1, st_pr(st)) in
  let nl = sys_write_byte(1, 10) in
  (w0 > 0 && w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && nl > 0) ? 0 : 30;

effect(write)
fn fail_errno(rc:int) -> int =
  let w = sys_write_i64(1, rc) in
  let nl = sys_write_byte(1, 10) in
  let code = rc < 0 ? (0 - rc) : rc in
  (w > 0 && nl > 0) ? code : 31;

effect(openat, read, write, close)
fn read_dir_with_buf(buf:int, dfd:int) -> int =
  dfd < 0 ? fail_errno(dfd) :
  let n = sys_getdents64(dfd, buf, 4096) in
  let c = sys_close(dfd) in
  n < 0 ? fail_errno(n) :
  c != 0 ? 22 :
  n == 0 ? 21 :
  emit_report(step256(buf, n, 0), n);

effect(openat, read, write, close, mmap)
fn run_probe(buf:int) -> int =
  buf <= 0 ? 2 :
  check_buf_rw(buf) == 0 ? 3 :
  read_dir_with_buf(buf, sys_openat(0 - 100, cli_argv_ptr(1), 65536, 0));

effect(openat, read, write, close, mmap, exit_group)
fn w18_getdents_main(x:int) -> int =
  cli_argc() < 2 ? sys_exit(fail_errno(0 - 22)) :
  sys_exit(run_probe(sys_mmap_rw(4096)));
