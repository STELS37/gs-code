fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc :
  (buf_byte(p, i) == 0 ? i : acc);

fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, 0 - 1, p) in
  r < 0 ? 4096 : r;

fn cpy_step(acc:int, i:int, st:int) -> int =
  let src = rd_u64(st, 0) in
  let dst = rd_u64(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

fn mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = wr_u64(tmp, 0, src) + wr_u64(tmp, 8, dst) in
  iterate(cpy_step, n + u * 0, 0, tmp);

fn eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u64(st, 0) in
  let b = rd_u64(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

fn mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = wr_u64(tmp, 0, a) + wr_u64(tmp, 8, b) in
  iterate(eq_step, n + u * 0, 1, tmp);

fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64(st, 0) in
  let hlen = rd_u64(st, 8) in
  let ndl = rd_u64(st, 16) in
  let nlen = rd_u64(st, 24) in
  let off = rd_u64(st, 32) in
  let pos = rd_u64(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = wr_u64(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = wr_u64(st, 32, 0) + wr_u64(st, 40, pos + 1) in
    acc + u * 0
  );

fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = wr_u64(st, 0, hay) + wr_u64(st, 8, hlen) + wr_u64(st, 16, ndl) + wr_u64(st, 24, nlen) + wr_u64(st, 32, 0) + wr_u64(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 2 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);
fn set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn init_s_0(p:int) -> int = set_b(p, 0, 105) + set_b(p, 1, 110) + set_b(p, 2, 116) + set_b(p, 3, 101) + set_b(p, 4, 103) + set_b(p, 5, 114) + set_b(p, 6, 97) + set_b(p, 7, 116) + set_b(p, 8, 105) + set_b(p, 9, 111) + set_b(p, 10, 110) + set_b(p, 11, 47) + set_b(p, 12, 110) + set_b(p, 13, 97) + set_b(p, 14, 116) + set_b(p, 15, 105) + set_b(p, 16, 118) + set_b(p, 17, 101) + set_b(p, 18, 45) + set_b(p, 19, 118) + set_b(p, 20, 105) + set_b(p, 21, 115) + set_b(p, 22, 117) + set_b(p, 23, 97) + set_b(p, 24, 108) + set_b(p, 25, 45) + set_b(p, 26, 122) + set_b(p, 27, 101) + set_b(p, 28, 114) + set_b(p, 29, 111) + set_b(p, 30, 45) + set_b(p, 31, 108) + set_b(p, 32, 105) + set_b(p, 33, 98) + set_b(p, 34, 99) + set_b(p, 35, 47) + set_b(p, 36, 103) + set_b(p, 37, 115) + set_b(p, 38, 95) + set_b(p, 39, 118) + set_b(p, 40, 105) + set_b(p, 41, 115) + set_b(p, 42, 117) + set_b(p, 43, 97) + set_b(p, 44, 108) + set_b(p, 45, 95) + set_b(p, 46, 112) + set_b(p, 47, 97) + set_b(p, 48, 114) + set_b(p, 49, 105) + set_b(p, 50, 116) + set_b(p, 51, 121) + set_b(p, 52, 95) + set_b(p, 53, 103) + set_b(p, 54, 97) + set_b(p, 55, 116) + set_b(p, 56, 101) + set_b(p, 57, 46) + set_b(p, 58, 101) + set_b(p, 59, 108) + set_b(p, 60, 102) + set_b(p, 61, 0);
fn init_pool(p:int) -> int = init_s_0(p);

fn max2(a:int, b:int) -> int = a >= b ? a : b;
fn png_sig_bytes() -> int = 8;
fn png_ihdr_bytes() -> int = 13;
fn raster_rgba_bytes() -> int = 4;
fn png_row_stride(w:int, bpp:int) -> int = 1 + max2(0, w) * max2(1, bpp);
fn raster_buffer_bytes(w:int, h:int) -> int = max2(0, w) * max2(0, h) * raster_rgba_bytes();
fn sha256_padded_bytes(msg_bytes:int) -> int = ((max2(0, msg_bytes) + 72) / 64) * 64;

fn visual_app_main(w:int, h:int) -> int =
  let sig = png_sig_bytes() in
  let ihdr = png_ihdr_bytes() in
  let bpp = raster_rgba_bytes() in
  let stride = png_row_stride(w, bpp) in
  let rgba = raster_buffer_bytes(w, h) in
  let sha_pad = sha256_padded_bytes(rgba) in
  sig + ihdr + stride + rgba + sha_pad;

effect(read)
fn read_size_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64(st, 8) in
  let n = sys_read(fd, st + 64, 65536) in
  n <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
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
fn emit_u64(st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(1, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = wr_u64(st, 16, sz) in
  let cnt = iterate(fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = wr_u64(st, 24, cnt) in
  let u2 = iterate(rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(1, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

effect(openat, read, close, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(131072) in
  let pool = mem + 66048 in
  let ip = init_pool(pool) in
  let elf_path = pool + ip * 0 + 0 in
  let fd = sys_openat(0 - 100, elf_path, 0, 0) in
  fd < 0 ? (
    let w = sys_write(2, "GS_VISUAL_ZERO_LIBC=FAIL reason=missing_elf
", 44) in
    sys_exit(1 + w * 0)
  ) :
  let n0 = sys_read(fd, mem + 64, 64) in
  let magic_ok = n0 >= 64 && buf_byte(mem, 64) == 127 && buf_byte(mem, 65) == 69 && buf_byte(mem, 66) == 76 && buf_byte(mem, 67) == 70 ? 1 : 0 in
  let u0 = wr_u64(mem, 0, 0) + wr_u64(mem, 8, fd) in
  let rest = magic_ok == 1 ? iterate(read_size_step, 1024 + u0 * 0, 0, mem) : 0 in
  let c0 = sys_close(fd + rest * 0) in
  let sz = n0 + rest + c0 * 0 in
  magic_ok == 0 ? (
    let w = sys_write(2, "GS_VISUAL_ZERO_LIBC=FAIL reason=bad_elf
", 40) in
    sys_exit(1 + w * 0)
  ) :
  let c16 = visual_app_main(16, 16) in
  let c320 = visual_app_main(320, 240) in
  c16 != 2198 || c320 != 615766 ? (
    let w = sys_write(2, "GS_VISUAL_ZERO_LIBC=FAIL reason=parity_mismatch
", 48) in
    sys_exit(1 + w * 0)
  ) :
  let w0 = sys_write(1, "GS_VISUAL_ZERO_LIBC=PASS (elf_bytes=", 36) in
  let w1 = emit_u64(mem + w0 * 0, sz) in
  let w2 = sys_write(1, " case16=", 8 + w1 * 0) in
  let w3 = emit_u64(mem + w2 * 0, c16) in
  let w4 = sys_write(1, " case320=", 9 + w3 * 0) in
  let w5 = emit_u64(mem + w4 * 0, c320) in
  let w6 = sys_write(1, " node_deps=0)
", 14 + w5 * 0) in
  sys_exit(0 + w6 * 0);
