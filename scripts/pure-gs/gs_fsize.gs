fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

effect(read)
fn read_loop_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64(st, 8) in
  let n = sys_read(fd, st + 64, 65536) in
  n <= 0 ? (
    let u = wr_u64(st, 0, n < 0 ? 2 : 1) in
    acc + u * 0
  ) :
  acc + n;

fn fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = rd_u64(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = wr_u64(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

fn rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = rd_u64(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

effect(write)
fn emit_size(st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let w1 = buf_set_byte(st, 65, 10) in
    let r = sys_write(1, st + 64, 2 + (w0 + w1) * 0) in
    0 + r * 0
  ) :
  let u0 = wr_u64(st, 16, sz) in
  let cnt = iterate(fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = wr_u64(st, 24, cnt) in
  let u2 = iterate(rev_digits_step, cnt + u1 * 0, 0, st) in
  let u3 = buf_set_byte(st + u2 * 0, 64 + cnt, 10) in
  let r = sys_write(1, st + u3 * 0 + 64, cnt + 1) in
  0 + r * 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let path = cli_argv_ptr(1) in
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? sys_exit(1) :
  let st = sys_mmap_rw(131072) in
  let u0 = wr_u64(st, 0, 0) + wr_u64(st, 8, fd) in
  let total = iterate(read_loop_step, 65536 + u0 * 0, 0, st) in
  let done = rd_u64(st + total * 0, 0) in
  let c = sys_close(fd) in
  done == 2 ? sys_exit(1 + c * 0) :
  let e = emit_size(st + c * 0, total) in
  sys_exit(0 + e * 0);
