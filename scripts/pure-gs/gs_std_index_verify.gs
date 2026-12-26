fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn wr_u64(b:int, off:int, v:int) -> int =
  let lo = v % 4294967296 in
  let hi = v / 4294967296 in
  wr_u32(b, off, lo) + wr_u32(b, off + 4, hi);

fn is_count_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 &&
   buf_byte(p, 2) == 99 && buf_byte(p, 3) == 111 &&
   buf_byte(p, 4) == 117 && buf_byte(p, 5) == 110 &&
   buf_byte(p, 6) == 116 && buf_byte(p, 7) == 0) ? 1 : 0;

effect(openat, read, close, mmap)
fn load_file(path:int, meta:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, meta) in
  let sz = fst == 0 ? rd_u64(meta, 48) : 0 in
  let want = sz < cap ? sz : cap in
  let got = (fst == 0 && want > 0) ? sys_read(fd, dst, want) : 0 in
  let cl = sys_close(fd) in
  (fst != 0 || cl != 0 || got < 0) ? (0 - 1) : got;

fn count_step(acc:int, i:int, buf:int) -> int =
  let c = buf_byte(buf, i) in
  let rows = acc / 4 in
  let bol = acc % 4 in
  c == 10 ? (rows * 4 + 1) :
  bol == 1 ? (c == 35 ? (rows * 4 + 0) : ((rows + 1) * 4 + 0)) :
  acc;

fn count_rows(buf:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(count_step, n, 1, buf) / 4);

fn cmp_step(acc:int, i:int, meta:int) -> int =
  acc != 0 ? acc :
  let a = rd_u64(meta, 40) in
  let b = rd_u64(meta, 48) in
  buf_byte(a, i) != buf_byte(b, i) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn do_count(p1:int, meta:int, b1:int, cap:int) -> int =
  let n1 = load_file(p1, meta, b1, cap) in
  n1 < 0 ? sys_exit(2) :
  let r1 = count_rows(b1, n1) in
  let w0 = sys_write_i64(1, r1) in
  let w1 = sys_write(1, "\n", 1) in
  sys_exit((w0 + w1) > 0 ? 0 : 1);

effect(write, exit_group)
fn emit_pass(r1:int) -> int =
  let w0 = sys_write(1, "STD_INDEX_CHECK=PASS rows=", 26) in
  let w1 = sys_write_i64(1, r1) in
  let w2 = sys_write(1, "\n", 1) in
  sys_exit((w0 + w1 + w2) > 0 ? 0 : 1);

effect(write, exit_group)
fn emit_stale(r_old:int, r_new:int) -> int =
  let w0 = sys_write(2, "STD_INDEX_CHECK=FAIL reason=stale_index current_rows=", 53) in
  let w1 = sys_write_i64(2, r_old) in
  let w2 = sys_write(2, " expected_rows=", 15) in
  let w3 = sys_write_i64(2, r_new) in
  let w4 = sys_write(2, " fix='sh scripts/check-std-semantic-index.sh --write'\n", 54) in
  sys_exit((w0 + w1 + w2 + w3 + w4) > 0 ? 1 : 1);

effect(openat, read, write, close, mmap, exit_group)
fn do_cmp(p1:int, p2:int, meta:int, b1:int, cap:int) -> int =
  let b2 = sys_mmap_rw(cap) in
  b2 <= 0 ? sys_exit(2) :
  let n1 = load_file(p1, meta, b1, cap) in
  let n2 = load_file(p2, meta, b2, cap) in
  (n1 < 0 || n2 < 0) ? sys_exit(2) :
  let u0 = wr_u64(meta, 40, b1) in
  let u1 = wr_u64(meta, 48, b2) in
  let diff = n1 != n2 ? 1 : iterate(cmp_step, n1 + (u0 + u1) * 0, 0, meta) in
  diff == 0 ? emit_pass(count_rows(b1, n1)) : emit_stale(count_rows(b2, n2), count_rows(b1, n1));

effect(openat, read, write, close, mmap, exit_group)
fn run_verify(mode:int, p1:int, p2:int) -> int =
  let meta = sys_mmap_rw(4096) in
  let cap = 4194304 in
  let b1 = sys_mmap_rw(cap) in
  (meta <= 0 || b1 <= 0) ? sys_exit(2) :
  mode == 1 ? do_count(p1, meta, b1, cap) : do_cmp(p1, p2, meta, b1, cap);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() in
  argc < 3 ? sys_exit(2) :
  let a1 = cli_argv_ptr(1) in
  let a2 = cli_argv_ptr(2) in
  is_count_flag(a1) == 1 ? run_verify(1, a2, 0) : run_verify(0, a1, a2);
