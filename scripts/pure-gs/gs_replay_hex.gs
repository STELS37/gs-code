fn cstr_len_step(acc:int, i:int, p:int) -> int =
  (acc % 2) == 1 ? acc :
  buf_byte(p, i) == 0 ? (acc + 1) :
  (acc + 2);

fn cstr_len(p:int) -> int =
  iterate(cstr_len_step, 1024, 0, p) / 2;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) :
  (0 - 1);

fn hex_char(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  let w1 = wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  w0 + w1;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

fn mode_eq(p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (buf_byte(p, 0) == c0 && buf_byte(p, 1) == c1 && buf_byte(p, 2) == c2 && buf_byte(p, 3) == c3) ? 1 : 0;

fn parse_i64_step(acc:int, i:int, ctx:int) -> int =
  let err = acc & 1 in
  err != 0 ? acc :
  let p = rd_u64(ctx, 0) in
  let start = rd_u64(ctx, 8) in
  let c = buf_byte(p, start + i) in
  (c < 48 || c > 57) ? 1 :
  let cur = acc >> 1 in
  ((cur * 10 + (c - 48)) << 1);

effect(write, mmap, exit_group)
fn do_pack_i64(p:int) -> int =
  let n = cstr_len(p) in
  n == 0 ? sys_exit(2) :
  let neg = buf_byte(p, 0) == 45 ? 1 : 0 in
  let start = neg in
  let dlen = n - start in
  dlen <= 0 ? sys_exit(2) :
  let ctx = sys_mmap_rw(4096) in
  let u0 = wr_u64(ctx, 0, p) in
  let u1 = wr_u64(ctx, 8, start) in
  let res = iterate(parse_i64_step, dlen + (u0 + u1) * 0, 0, ctx) in
  (res & 1) != 0 ? sys_exit(2) :
  let mag = res >> 1 in
  let val = neg == 1 ? (0 - mag) : mag in
  let w0 = wr_u64(ctx, 64, val) in
  let wr = sys_write(1, ctx + 64 + w0 * 0, 8) in
  sys_exit(wr == 8 ? 0 : 1);

effect(read, write, mmap, exit_group)
fn do_unpack_i64(dummy:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let got = sys_read(0, buf, 8) in
  got != 8 ? sys_exit(2) :
  let v = rd_u64(buf, 0) in
  let w0 = sys_write_i64(1, v) in
  let w1 = sys_write(1, "\n", 1) in
  sys_exit((w0 + w1) > 0 ? 0 : 1);

fn decode_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let src = rd_u64(ctx, 0) in
  let dst = rd_u64(ctx, 8) in
  let hi = hex_val(buf_byte(src, i * 2)) in
  let lo = hex_val(buf_byte(src, i * 2 + 1)) in
  (hi < 0 || lo < 0) ? 1 :
  let w0 = buf_set_byte(dst, i, hi * 16 + lo) in
  w0 * 0;

effect(write, mmap, exit_group)
fn do_decode(p:int) -> int =
  let n = cstr_len(p) in
  (n == 0 || (n == 1 && buf_byte(p, 0) == 45)) ? sys_exit(0) :
  (n % 2) != 0 ? sys_exit(2) :
  let out_n = n / 2 in
  let ctx = sys_mmap_rw(4096) in
  let dst = sys_mmap_rw(out_n + 4096) in
  let u0 = wr_u64(ctx, 0, p) in
  let u1 = wr_u64(ctx, 8, dst) in
  let err = iterate(decode_step, out_n + (u0 + u1) * 0, 0, ctx) in
  err != 0 ? sys_exit(2) :
  let wr = sys_write(1, dst, out_n) in
  sys_exit(wr == out_n ? 0 : 1);

fn encode_step(acc:int, i:int, ctx:int) -> int =
  let src = rd_u64(ctx, 0) in
  let dst = rd_u64(ctx, 8) in
  let b = buf_byte(src, i) in
  let w0 = buf_set_byte(dst, i * 2, hex_char(b >> 4)) in
  let w1 = buf_set_byte(dst, i * 2 + 1, hex_char(b & 15)) in
  acc + w0 + w1;

effect(read, write, mmap, exit_group)
fn do_encode(dummy:int) -> int =
  let cap = 1048576 in
  let ctx = sys_mmap_rw(4096) in
  let src = sys_mmap_rw(cap) in
  let dst = sys_mmap_rw(cap * 2 + 4096) in
  let n = sys_read(0, src, cap) in
  n < 0 ? sys_exit(2) :
  let u0 = wr_u64(ctx, 0, src) in
  let u1 = wr_u64(ctx, 8, dst) in
  let e0 = n > 0 ? iterate(encode_step, n + (u0 + u1) * 0, 0, ctx) : 0 in
  let nl0 = buf_set_byte(dst, n * 2, 10) in
  let wr = sys_write(1, dst, n * 2 + 1 + (e0 + nl0) * 0) in
  sys_exit(wr == (n * 2 + 1) ? 0 : 1);

effect(read, write, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(2) :
  let a1 = cli_argv_ptr(1) in
  mode_eq(a1, 100, 101, 99, 111) == 1 ? (argc < 3 ? sys_exit(2) : do_decode(cli_argv_ptr(2))) :
  mode_eq(a1, 101, 110, 99, 111) == 1 ? do_encode(0) :
  mode_eq(a1, 112, 97, 99, 107) == 1 ? (argc < 3 ? sys_exit(2) : do_pack_i64(cli_argv_ptr(2))) :
  mode_eq(a1, 117, 110, 112, 97) == 1 ? do_unpack_i64(0) :
  sys_exit(2);
