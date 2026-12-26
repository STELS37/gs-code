// tools/gs-canon/gs_verify_domain_e2e.gs — Pure-GS zero-libc verifier for Cluster A Domain E2E gates.
// Replaces python3 scripts/verify-e2e-triad.py modes:
//   --selftest-sec-guard
//   --selftest-slteshka-e2e
//   --selftest-greenchat-e2e
//   --selftest-office-2048-e2e
// Zero python3 dependency; runs under env -i PATH="".
//
// Memory layout inside mmap(2097152) buffer `st`:
//   [0..4096)         : scratch slots (pool cursor at 0)
//   [4096..65536)     : string pool
//   [65536..66560)    : argv pointer array
//   [66560..66592)    : envp array (empty)
//   [70000..112000)   : input frame buffer (8-byte u64 + up to 10256 * 4-byte i32)
//   [112000..112256)  : output frame buffer (up to 256 B)
//   [112256..112512)  : saved ref outputs / policy stats
//   [112512..112768)  : saved child status / scalar input (48 B)
//   [120000..384000)  : sec_guard source read buffer (264 KiB)
//   [400000..1200000) : elf1 read buffer (800 KiB)
//   [1200000..2000000): elf2 read buffer (800 KiB)

fn magic_gsf1() -> int = 1196639793;
fn mask31() -> int = 2147483647;
fn mask30() -> int = 1073741823;

// --- Low-level byte/word memory helpers ---
effect(mmap)
fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
effect(mmap)
fn wr_b(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255);

effect(mmap)
fn wr_u32_le(base:int, off:int, v:int) -> int =
  let a = wr_b(base, off, v) in
  let b = wr_b(base, off + 1, v >> 8) in
  let c = wr_b(base, off + 2, v >> 16) in
  let d = wr_b(base, off + 3, v >> 24) in
  (a + b + c + d) & 0;

effect(mmap)
fn rd_u32_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8) | (ub(base, off + 2) << 16) | (ub(base, off + 3) << 24);

effect(mmap)
fn rd_i32_le(base:int, off:int) -> int =
  let u = rd_u32_le(base, off) in
  u >= 2147483648 ? u - 4294967296 : u;

effect(mmap)
fn rd_u16_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8);

effect(mmap)
fn wr_u64_le(base:int, off:int, v:int) -> int =
  let a = wr_u32_le(base, off, v) in
  let b = wr_u32_le(base, off + 4, v >> 32) in
  (a + b) & 0;

effect(mmap)
fn rd_u64_le(base:int, off:int) -> int =
  rd_u32_le(base, off) | (rd_u32_le(base, off + 4) << 32);

// --- Syscall helpers ---
effect(openat)
fn sys_open_ro(path:int) -> int = sys_openat(0 - 100, path, 0, 0);

// --- String pool ---
effect(mmap)
fn pool_reset(st:int) -> int = wr_u64_le(st, 0, 4096);
effect(mmap)
fn bp_set(st:int, base:int, pos:int) -> int =
  let a = wr_u64_le(st, 8, base) in
  let b = wr_u64_le(st, 16, pos) in
  st + ((a + b) & 0);
effect(mmap)
fn bp_put(b:int, ch:int) -> int =
  let base = rd_u64_le(b, 8) in
  let pos = rd_u64_le(b, 16) in
  let w = wr_b(base, pos, ch) in
  let u = wr_u64_le(b, 16, pos + 1) in
  b + ((w + u) & 0);
effect(mmap)
fn bp_put4(b:int, c0:int, c1:int, c2:int, c3:int) -> int =
  bp_put(bp_put(bp_put(bp_put(b, c0), c1), c2), c3);

effect(mmap)
fn bp_int_div_step(v:int, i:int, b:int) -> int =
  v <= 0 ? 0 :
  let q = v / 10 in
  let r = v - q * 10 in
  let w1 = wr_b(b, 80 + i, 48 + r) in
  let w2 = wr_u64_le(b, 112, i + 1) in
  q + ((w1 + w2) & 0);

effect(mmap)
fn bp_int_emit_step(acc:int, i:int, b:int) -> int =
  let cnt = rd_u64_le(b, 112) in
  i >= cnt ? acc :
  let ch = ub(b, 80 + (cnt - 1 - i)) in
  let p = bp_put(b, ch) in
  acc + (p & 0);

effect(mmap)
fn bp_put_int_rev(b:int, v:int) -> int =
  v == 0 ? bp_put(b, 48) :
  let w0 = wr_u64_le(b, 112, 0) in
  let r1 = iterate(bp_int_div_step, 20, v, b + (w0 & 0)) in
  let r2 = iterate(bp_int_emit_step, 20, 0, b + (r1 & 0)) in
  b + (r2 & 0);

effect(mmap)
fn bp_put_int(b:int, v:int) -> int =
  v < 0 ? bp_put_int_rev(bp_put(b, 45), 0 - v) : bp_put_int_rev(b, v);

effect(mmap)
fn pool_begin(st:int) -> int =
  let cur = rd_u64_le(st, 0) in
  let cur2 = cur < 4096 ? 4096 : cur in
  let cur3 = cur2 > 56000 ? 4096 : cur2 in
  let a = wr_u64_le(st, 24, cur3) in
  bp_set(st + (a & 0), st + cur3, 0);

effect(mmap)
fn pool_end(b:int) -> int =
  let start = rd_u64_le(b, 24) in
  let pos = rd_u64_le(b, 16) in
  let w = wr_b(b + start, pos, 0) in
  let next = (start + pos + 8) & (0 - 8) in
  let u = wr_u64_le(b, 0, next) in
  b + start + ((w + u) & 0);

effect(mmap)
fn cstr_len_step(acc:int, i:int, s:int) -> int =
  acc > 0 ? acc : (ub(s, i) == 0 ? i + 1 : 0);

effect(mmap)
fn cstr_len(s:int, acc:int) -> int =
  let r = iterate(cstr_len_step, 4096, 0, s) in
  (r > 0 ? r - 1 : 4096) + (acc & 0);

effect(write)
fn write_chunk(fd:int, buf:int, len:int) -> int =
  len <= 0 ? 0 :
  let n = sys_write(fd, buf, len) in
  n <= 0 ? (0 - 1) : n;

effect(write)
fn write_all(fd:int, buf:int, len:int) -> int =
  len <= 0 ? 0 :
  let n1 = write_chunk(fd, buf, len) in
  n1 < 0 ? (0 - 1) :
  n1 >= len ? 0 :
  let n2 = write_chunk(fd, buf + n1, len - n1) in
  n2 < 0 ? (0 - 1) :
  (n1 + n2) >= len ? 0 :
  let n3 = write_chunk(fd, buf + n1 + n2, len - n1 - n2) in
  n3 < 0 ? (0 - 1) :
  (n1 + n2 + n3) >= len ? 0 :
  let n4 = write_chunk(fd, buf + n1 + n2 + n3, len - n1 - n2 - n3) in
  n4 < 0 ? (0 - 1) : 0;

effect(read)
fn read_once(fd:int, buf:int, rem:int) -> int =
  rem <= 0 ? 0 :
  let n = sys_read(fd, buf, rem) in
  n <= 0 ? 0 : n;

effect(read)
fn read_all(fd:int, buf:int, maxn:int, got:int) -> int =
  let n1 = read_once(fd, buf + got, maxn - got) in
  n1 <= 0 ? got :
  let g1 = got + n1 in
  g1 >= maxn ? g1 :
  let n2 = read_once(fd, buf + g1, maxn - g1) in
  n2 <= 0 ? g1 :
  let g2 = g1 + n2 in
  g2 >= maxn ? g2 :
  let n3 = read_once(fd, buf + g2, maxn - g2) in
  n3 <= 0 ? g2 :
  let g3 = g2 + n3 in
  g3 >= maxn ? g3 :
  let n4 = read_once(fd, buf + g3, maxn - g3) in
  g3 + n4;

effect(write, mmap)
fn print_str(s:int) -> int = write_all(1, s, cstr_len(s, 0));
effect(write, mmap)
fn print_err(s:int) -> int = write_all(2, s, cstr_len(s, 0));
effect(write, mmap)
fn print_int(st:int, v:int) -> int =
  let s = pool_end(bp_put_int(pool_begin(st), v)) in
  print_str(s);

effect(openat, read, close)
fn read_file_buf(path:int, buf:int, maxn:int) -> int =
  let fd = sys_open_ro(path) in
  fd < 0 ? (0 - 1) :
  let n = read_all(fd, buf, maxn, 0) in
  let c = sys_close(fd) in
  n + (c & 0);

// --- Strings ---
effect(mmap)
fn s_compiler(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 98, 111, 111, 116) in
  let p = bp_put4(p, 115, 116, 114, 97) in
  let p = bp_put4(p, 112, 47, 103, 115) in
  let p = bp_put4(p, 45, 115, 101, 101) in
  let p = bp_put4(p, 100, 46, 120, 56) in
  let p = bp_put4(p, 54, 95, 54, 52) in
  let p = bp_put4(p, 46, 101, 108, 102) in
  pool_end(p);

effect(mmap)
fn s_slt_sec(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 110, 116, 101) in
  let p = bp_put4(p, 103, 114, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 47) in
  let p = bp_put4(p, 115, 108, 116, 101) in
  let p = bp_put4(p, 115, 104, 107, 97) in
  let p = bp_put4(p, 47, 115, 108, 116) in
  let p = bp_put4(p, 101, 115, 104, 107) in
  let p = bp_put4(p, 97, 95, 115, 101) in
  let p = bp_put4(p, 99, 117, 114, 105) in
  let p = bp_put4(p, 116, 121, 95, 101) in
  let p = bp_put4(p, 110, 103, 105, 110) in
  let p = bp_put4(p, 101, 95, 118, 49) in
  let p = bp_put4(p, 48, 50, 46, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_c_slt(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 110, 116, 101) in
  let p = bp_put4(p, 103, 114, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 47) in
  let p = bp_put4(p, 101, 50, 101, 45) in
  let p = bp_put4(p, 99, 111, 110, 116) in
  let p = bp_put4(p, 114, 97, 99, 116) in
  let p = bp_put4(p, 115, 47, 115, 108) in
  let p = bp_put4(p, 116, 101, 115, 104) in
  let p = bp_put4(p, 107, 97, 95, 101) in
  let p = bp_put4(p, 50, 101, 95, 99) in
  let p = bp_put4(p, 111, 110, 116, 114) in
  let p = bp_put4(p, 97, 99, 116, 46) in
  let p = bp_put(p, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_c_gc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 110, 116, 101) in
  let p = bp_put4(p, 103, 114, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 47) in
  let p = bp_put4(p, 101, 50, 101, 45) in
  let p = bp_put4(p, 99, 111, 110, 116) in
  let p = bp_put4(p, 114, 97, 99, 116) in
  let p = bp_put4(p, 115, 47, 103, 114) in
  let p = bp_put4(p, 101, 101, 110, 99) in
  let p = bp_put4(p, 104, 97, 116, 95) in
  let p = bp_put4(p, 101, 50, 101, 95) in
  let p = bp_put4(p, 99, 111, 110, 116) in
  let p = bp_put4(p, 114, 97, 99, 116) in
  let p = bp_put(p, 46) in
  let p = bp_put(p, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_c_o2048(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 110, 116, 101) in
  let p = bp_put4(p, 103, 114, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 47) in
  let p = bp_put4(p, 101, 50, 101, 45) in
  let p = bp_put4(p, 99, 111, 110, 116) in
  let p = bp_put4(p, 114, 97, 99, 116) in
  let p = bp_put4(p, 115, 47, 111, 102) in
  let p = bp_put4(p, 102, 105, 99, 101) in
  let p = bp_put4(p, 95, 50, 48, 52) in
  let p = bp_put4(p, 56, 95, 99, 111) in
  let p = bp_put4(p, 110, 116, 114, 97) in
  let p = bp_put4(p, 99, 116, 46, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_flag_det(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 101) in
  let p = bp_put4(p, 116, 45, 99, 111) in
  let p = bp_put4(p, 109, 112, 105, 108) in
  let p = bp_put(p, 101) in
  pool_end(p);

effect(mmap)
fn s_flag_ord(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 111, 114) in
  let p = bp_put4(p, 100, 105, 110, 97) in
  let p = bp_put(p, 108) in
  pool_end(p);

effect(mmap)
fn s_flag_reg(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 101) in
  let p = bp_put4(p, 103, 105, 111, 110) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_flag_sca(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 99) in
  let p = bp_put4(p, 97, 108, 97, 114) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_flag_geo(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 103, 101) in
  let p = bp_put(p, 111) in
  pool_end(p);

effect(mmap)
fn s_flag_rr(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 101) in
  let p = bp_put4(p, 103, 105, 111, 110) in
  let p = bp_put4(p, 45, 114, 101, 115) in
  let p = bp_put(p, 117) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 116) in
  pool_end(p);

effect(mmap)
fn s_m1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_0(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 48) in
  pool_end(p);

effect(mmap)
fn s_1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_6(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 54) in
  pool_end(p);

effect(mmap)
fn s_8(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 48) in
  pool_end(p);

effect(mmap)
fn s_9(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_geo_1296(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 49, 50, 57, 54) in
  let p = bp_put4(p, 44, 48, 44, 48) in
  let p = bp_put4(p, 44, 48, 44, 48) in
  let p = bp_put4(p, 44, 48, 44, 48) in
  let p = bp_put(p, 44) in
  let p = bp_put(p, 48) in
  pool_end(p);

effect(mmap)
fn s_geo_10256(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 49, 48, 50, 53) in
  let p = bp_put4(p, 54, 44, 48, 44) in
  let p = bp_put4(p, 48, 44, 48, 44) in
  let p = bp_put4(p, 48, 44, 48, 44) in
  let p = bp_put(p, 48) in
  let p = bp_put(p, 44) in
  let p = bp_put(p, 48) in
  pool_end(p);

effect(mmap)
fn s_tmp_in(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 100, 101, 50, 101) in
  let p = bp_put(p, 95) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 95) in
  pool_end(p);

effect(mmap)
fn s_tmp_out(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 100, 101, 50, 101) in
  let p = bp_put(p, 95) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 95) in
  pool_end(p);

effect(mmap)
fn s_sg_r(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 32, 33, 61) in
  let p = bp_put4(p, 32, 51, 48, 48) in
  let p = bp_put4(p, 48, 48, 53, 49) in
  let p = bp_put4(p, 32, 63, 32, 114) in
  let p = bp_put(p, 32) in
  let p = bp_put(p, 58) in
  pool_end(p);

effect(mmap)
fn s_sg_enf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 40, 98, 32, 62) in
  let p = bp_put4(p, 61, 32, 50, 32) in
  let p = bp_put4(p, 63, 32, 40, 101) in
  let p = bp_put4(p, 32, 61, 61, 32) in
  let p = bp_put4(p, 49, 32, 63, 32) in
  let p = bp_put4(p, 53, 49, 54, 48) in
  let p = bp_put4(p, 49, 48, 48, 32) in
  let p = bp_put4(p, 58, 32, 53, 49) in
  let p = bp_put4(p, 54, 48, 49, 48) in
  let p = bp_put4(p, 49, 41, 32, 58) in
  let p = bp_put4(p, 32, 40, 101, 32) in
  let p = bp_put4(p, 61, 61, 32, 49) in
  let p = bp_put4(p, 32, 63, 32, 53) in
  let p = bp_put4(p, 49, 53, 48, 49) in
  let p = bp_put4(p, 48, 48, 32, 58) in
  let p = bp_put4(p, 32, 53, 49, 53) in
  let p = bp_put4(p, 48, 49, 48, 49) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 41) in
  pool_end(p);

effect(mmap)
fn s_sg_neg(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 40, 118, 50, 50) in
  let p = bp_put4(p, 95, 119, 111, 114) in
  let p = bp_put4(p, 100, 32, 60, 32) in
  let p = bp_put4(p, 48, 32, 124, 124) in
  let p = bp_put4(p, 32, 118, 50, 52) in
  let p = bp_put4(p, 95, 119, 111, 114) in
  let p = bp_put4(p, 100, 32, 60, 32) in
  let p = bp_put4(p, 48, 32, 124, 124) in
  let p = bp_put4(p, 32, 118, 50, 54) in
  let p = bp_put4(p, 95, 119, 111, 114) in
  let p = bp_put4(p, 100, 32, 60, 32) in
  let p = bp_put4(p, 48, 41, 32, 63) in
  let p = bp_put4(p, 32, 57, 57, 48) in
  let p = bp_put4(p, 48, 48, 32, 58) in
  pool_end(p);

effect(mmap)
fn s_sg_strip(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 108, 116, 95) in
  let p = bp_put4(p, 118, 49, 48, 50) in
  let p = bp_put4(p, 95, 115, 116, 114) in
  let p = bp_put4(p, 105, 112, 95, 118) in
  let p = bp_put4(p, 50, 50, 40, 118) in
  let p = bp_put4(p, 50, 50, 95, 119) in
  let p = bp_put4(p, 111, 114, 100, 41) in
  let p = bp_put(p, 44) in
  pool_end(p);

effect(mmap)
fn s_sg_entry(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 115) in
  let p = bp_put4(p, 108, 116, 101, 115) in
  let p = bp_put4(p, 104, 107, 97, 95) in
  let p = bp_put4(p, 115, 101, 99, 117) in
  let p = bp_put4(p, 114, 105, 116, 121) in
  let p = bp_put4(p, 95, 101, 110, 103) in
  let p = bp_put4(p, 105, 110, 101, 95) in
  let p = bp_put4(p, 118, 49, 48, 50) in
  let p = bp_put(p, 40) in
  pool_end(p);

effect(mmap)
fn s_sg_v102(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 115) in
  let p = bp_put4(p, 108, 116, 95, 118) in
  let p = bp_put4(p, 49, 48, 50, 95) in
  let p = bp_put4(p, 112, 111, 115, 116) in
  let p = bp_put(p, 40) in
  pool_end(p);

effect(mmap)
fn s_sg_letp(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 108, 101, 116, 32) in
  let p = bp_put4(p, 112, 114, 101, 118) in
  let p = bp_put4(p, 32, 61, 32, 115) in
  let p = bp_put4(p, 108, 116, 95, 118) in
  pool_end(p);

effect(mmap)
fn s_sg_call(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 108, 116, 95) in
  let p = bp_put(p, 118) in
  pool_end(p);

effect(mmap)
fn s_sg_post_l(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 95, 112, 111, 115) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 40) in
  pool_end(p);

effect(mmap)
fn s_sg_fn_p(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 115) in
  let p = bp_put4(p, 108, 116, 95, 118) in
  pool_end(p);

effect(mmap)
fn s_sg_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 83, 76, 84, 69) in
  let p = bp_put4(p, 83, 72, 65, 95) in
  let p = bp_put4(p, 83, 69, 67, 95) in
  let p = bp_put4(p, 71, 85, 65, 82) in
  let p = bp_put4(p, 68, 95, 80, 65) in
  let p = bp_put4(p, 83, 83, 32, 118) in
  let p = bp_put4(p, 101, 114, 115, 105) in
  let p = bp_put4(p, 111, 110, 115, 61) in
  let p = bp_put4(p, 118, 56, 54, 46) in
  let p = bp_put4(p, 46, 118, 49, 48) in
  let p = bp_put4(p, 50, 32, 102, 97) in
  let p = bp_put4(p, 110, 111, 117, 116) in
  let p = bp_put4(p, 61, 49, 120, 32) in
  let p = bp_put4(p, 116, 97, 109, 112) in
  let p = bp_put4(p, 101, 114, 95, 99) in
  let p = bp_put4(p, 97, 117, 103, 104) in
  let p = bp_put4(p, 116, 61, 49, 10) in
  pool_end(p);

effect(mmap)
fn s_slt_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 83, 76, 84, 69) in
  let p = bp_put4(p, 83, 72, 65, 95) in
  let p = bp_put4(p, 69, 50, 69, 95) in
  let p = bp_put4(p, 80, 65, 83, 83) in
  let p = bp_put4(p, 32, 100, 101, 116) in
  let p = bp_put4(p, 61, 50, 47, 50) in
  let p = bp_put4(p, 32, 122, 101, 114) in
  let p = bp_put4(p, 111, 95, 108, 105) in
  let p = bp_put4(p, 98, 99, 61, 49) in
  let p = bp_put4(p, 32, 101, 118, 101) in
  let p = bp_put4(p, 110, 116, 115, 61) in
  let p = bp_put4(p, 50, 53, 54, 32) in
  pool_end(p);

effect(mmap)
fn s_gc_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 82, 69, 69) in
  let p = bp_put4(p, 78, 67, 72, 65) in
  let p = bp_put4(p, 84, 95, 69, 50) in
  let p = bp_put4(p, 69, 95, 80, 65) in
  let p = bp_put4(p, 83, 83, 32, 100) in
  let p = bp_put4(p, 101, 116, 61, 50) in
  let p = bp_put4(p, 47, 50, 32, 122) in
  let p = bp_put4(p, 101, 114, 111, 95) in
  let p = bp_put4(p, 108, 105, 98, 99) in
  let p = bp_put4(p, 61, 49, 32, 109) in
  let p = bp_put4(p, 115, 103, 115, 61) in
  let p = bp_put4(p, 50, 53, 54, 32) in
  pool_end(p);

effect(mmap)
fn s_o2048_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 79, 70, 70, 73) in
  let p = bp_put4(p, 67, 69, 95, 50) in
  let p = bp_put4(p, 48, 52, 56, 95) in
  let p = bp_put4(p, 69, 50, 69, 95) in
  let p = bp_put4(p, 80, 65, 83, 83) in
  let p = bp_put4(p, 32, 100, 101, 116) in
  let p = bp_put4(p, 61, 50, 47, 50) in
  let p = bp_put4(p, 32, 122, 101, 114) in
  let p = bp_put4(p, 111, 95, 108, 105) in
  let p = bp_put4(p, 98, 99, 61, 49) in
  let p = bp_put4(p, 32, 114, 111, 119) in
  let p = bp_put4(p, 115, 61, 50, 48) in
  let p = bp_put(p, 52) in
  let p = bp_put(p, 56) in
  let p = bp_put(p, 32) in
  pool_end(p);

effect(mmap)
fn s_all_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 68, 79, 77, 65) in
  let p = bp_put4(p, 73, 78, 95, 69) in
  let p = bp_put4(p, 50, 69, 95, 66) in
  let p = bp_put4(p, 65, 84, 67, 72) in
  let p = bp_put4(p, 50, 95, 80, 65) in
  let p = bp_put4(p, 83, 83, 32, 103) in
  let p = bp_put4(p, 97, 116, 101, 115) in
  let p = bp_put4(p, 61, 52, 47, 52) in
  let p = bp_put4(p, 32, 122, 101, 114) in
  let p = bp_put4(p, 111, 95, 108, 105) in
  let p = bp_put4(p, 98, 99, 61, 49) in
  let p = bp_put4(p, 32, 100, 101, 116) in
  let p = bp_put4(p, 61, 50, 47, 50) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_fail_p(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 68, 79, 77, 65) in
  let p = bp_put4(p, 73, 78, 95, 69) in
  let p = bp_put4(p, 50, 69, 95, 70) in
  let p = bp_put4(p, 65, 73, 76, 32) in
  let p = bp_put4(p, 99, 111, 100, 101) in
  let p = bp_put(p, 61) in
  pool_end(p);

effect(mmap)
fn s_kv_v1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 118, 49, 95, 114) in
  let p = bp_put4(p, 99, 112, 116, 61) in
  pool_end(p);

effect(mmap)
fn s_kv_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 32, 118, 50, 95) in
  let p = bp_put4(p, 114, 99, 112, 116) in
  let p = bp_put(p, 61) in
  pool_end(p);

effect(mmap)
fn s_nl(st:int) -> int = pool_end(bp_put(pool_begin(st), 10));

effect(mmap)
fn s_tmp_elf(st:int, pid:int, tag:int, idx:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 100, 101, 50, 95) in
  let p = bp_put(p, 48 + tag) in
  let p = bp_put(p, 48 + idx) in
  let p = bp_put(p, 95) in
  let p = bp_put_int(p, pid) in
  let p = bp_put4(p, 46, 101, 108, 102) in
  pool_end(p);

effect(mmap)
fn s_tmp_io(st:int, pid:int, is_out:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 100, 101, 50, 95) in
  let p = bp_put(p, is_out == 0 ? 105 : 111) in
  let p = bp_put(p, 95) in
  let p = bp_put_int(p, pid) in
  pool_end(p);

effect(mmap)
fn s_sg_ver_pat(st:int, ver:int, kind:int) -> int =
  let p = pool_begin(st) in
  let p = (kind == 0 ? bp_put4(p, 102, 110, 32, 115) : (kind == 1 ? bp_put4(p, 108, 101, 116, 32) : bp_put(p, 115))) in
  let p = (kind == 0 ? bp_put4(p, 108, 116, 95, 118) : (kind == 1 ? bp_put4(p, 112, 114, 101, 118) : bp_put4(p, 108, 116, 95, 118))) in
  let p = (kind == 1 ? bp_put4(p, 32, 61, 32, 115) : p) in
  let p = (kind == 1 ? bp_put4(p, 108, 116, 95, 118) : p) in
  let p = bp_put_int(p, ver) in
  let p = bp_put4(p, 95, 112, 111, 115) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 40) in
  pool_end(p);

// --- Error reporting ---
effect(write, mmap)
fn fail(st:int, code:int) -> int =
  let a = print_err(s_fail_p(st)) in
  let s = pool_end(bp_put_int(pool_begin(st + (a & 0)), code)) in
  let b = write_all(2, s, cstr_len(s, 0)) in
  let c = print_err(s_nl(st + (b & 0))) in
  code + (c & 0);

// --- Byte comparisons & substring search ---
effect(mmap)
fn buf_eq_it(acc:int, i:int, st:int) -> int =
  rd_u64_le(st, 48) == 0 ? acc :
  let b1 = rd_u64_le(st, 32) in
  let b2 = rd_u64_le(st, 40) in
  ub(b1, i) == ub(b2, i) ? acc :
  let w = wr_u64_le(st, 48, 0) in
  acc + (w & 0);

effect(mmap)
fn buf_eq(st:int, buf1:int, buf2:int, len:int) -> int =
  let a = wr_u64_le(st, 32, buf1) in
  let b = wr_u64_le(st, 40, buf2) in
  let c = wr_u64_le(st, 48, 1) in
  let r = iterate(buf_eq_it, len, 0, st + ((a + b + c) & 0)) in
  rd_u64_le(st + (r & 0), 48);

effect(mmap)
fn match_at_it(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let hay = rd_u64_le(st, 120) in
  let pat = rd_u64_le(st, 128) in
  ub(hay, i) == ub(pat, i) ? 0 : 1;

effect(mmap)
fn match_at(st:int, hay:int, pat:int, plen:int) -> int =
  let a = wr_u64_le(st, 120, hay) in
  let b = wr_u64_le(st, 128, pat) in
  let r = iterate(match_at_it, plen, 0, st + ((a + b) & 0)) in
  r == 0 ? 1 : 0;

// Find substring in [hay, hay+hlen). Returns offset >= 0 or -1.
effect(mmap)
fn find_sub_it(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64_le(st, 136) in
  let pat = rd_u64_le(st, 144) in
  let plen = rd_u64_le(st, 152) in
  let hlen = rd_u64_le(st, 160) in
  i + plen > hlen ? (0 - 1) :
  (ub(hay, i) != ub(pat, 0) ? (0 - 1) :
  (match_at(st, hay + i, pat, plen) == 1 ? i : (0 - 1)));

effect(mmap)
fn find_sub(st:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  (plen <= 0 || plen > hlen) ? (0 - 1) :
  let a = wr_u64_le(st, 136, hay) in
  let b = wr_u64_le(st, 144, pat) in
  let c = wr_u64_le(st, 152, plen) in
  let d = wr_u64_le(st, 160, hlen) in
  iterate(find_sub_it, hlen, 0 - 1, st + ((a + b + c + d) & 0));

effect(mmap)
fn count_sub_it(acc:int, i:int, st:int) -> int =
  let hay = rd_u64_le(st, 136) in
  let pat = rd_u64_le(st, 144) in
  let plen = rd_u64_le(st, 152) in
  let hlen = rd_u64_le(st, 160) in
  i + plen > hlen ? acc :
  (ub(hay, i) != ub(pat, 0) ? acc :
  (match_at(st, hay + i, pat, plen) == 1 ? acc + 1 : acc));

effect(mmap)
fn count_sub(st:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  (plen <= 0 || plen > hlen) ? 0 :
  let a = wr_u64_le(st, 136, hay) in
  let b = wr_u64_le(st, 144, pat) in
  let c = wr_u64_le(st, 152, plen) in
  let d = wr_u64_le(st, 160, hlen) in
  iterate(count_sub_it, hlen, 0, st + ((a + b + c + d) & 0));

effect(mmap)
fn find_semi_nl_it(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64_le(st, 168) in
  let hlen = rd_u64_le(st, 176) in
  i >= hlen ? (0 - 1) :
  (ub(hay, i) == 59 ? (i + 1 >= hlen || ub(hay, i + 1) == 10 ? i : (0 - 1)) : (0 - 1));

effect(mmap)
fn find_fn_body_end(st:int, start_ptr:int, rem:int) -> int =
  let a = wr_u64_le(st, 168, start_ptr) in
  let b = wr_u64_le(st, 176, rem) in
  iterate(find_semi_nl_it, rem, 0 - 1, st + ((a + b) & 0));

// --- Zero-libc ELF64 header validator ---
effect(mmap)
fn ph_bad_it(acc:int, i:int, st:int) -> int =
  let base = rd_u64_le(st, 32) in
  let phoff = rd_u64_le(st, 40) in
  let phent = rd_u64_le(st, 48) in
  let pt = rd_u32_le(base, phoff + i * phent) in
  (pt == 2 || pt == 3 || pt == 5) ? (acc + (wr_u64_le(st, 56, 1) & 0)) : acc;

effect(mmap)
fn check_zero_libc_elf(st:int, buf:int, len:int) -> int =
  len < 64 ? 0 :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? 0 :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1) ? 0 :
  rd_u16_le(buf, 18) != 62 ? 0 :
  let phoff = rd_u64_le(buf, 32) in
  let phent = rd_u16_le(buf, 54) in
  let phnum = rd_u16_le(buf, 56) in
  (phnum == 0 || phent < 56 || phoff + phnum * phent > len) ? 0 :
  let a = wr_u64_le(st, 32, buf) in
  let b = wr_u64_le(st, 40, phoff) in
  let c = wr_u64_le(st, 48, phent) in
  let d = wr_u64_le(st, 56, 0) in
  let r = iterate(ph_bad_it, phnum, 0, st + ((a + b + c + d) & 0)) in
  rd_u64_le(st + (r & 0), 56) == 0 ? 1 : 0;

// --- Gate 1: sec_guard on integration/slteshka/slteshka_security_engine_v102.gs ---
effect(mmap)
fn sec_guard_check_ver(st:int, src:int, slen:int, ver:int) -> int =
  let pfn = s_sg_ver_pat(st, ver, 0) in
  let fn_off = find_sub(st, src, slen, pfn, cstr_len(pfn, 0)) in
  fn_off < 0 ? 0 :
  let bend = find_fn_body_end(st, src + fn_off, slen - fn_off) in
  bend <= 0 ? 0 :
  let bptr = src + fn_off in
  let plet = s_sg_ver_pat(st, ver - 1, 1) in
  let has_let = find_sub(st, bptr, bend, plet, cstr_len(plet, 0)) in
  has_let < 0 ? 0 :
  let pcal = s_sg_ver_pat(st, ver - 1, 2) in
  let cnt = count_sub(st, bptr, bend, pcal, cstr_len(pcal, 0)) in
  cnt == 1 ? 1 : 0;

effect(mmap)
fn sec_guard_ver_it(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let src = rd_u64_le(st, 200) in
  let slen = rd_u64_le(st, 208) in
  sec_guard_check_ver(st, src, slen, 86 + i);

effect(mmap)
fn sec_guard_verify_buf(st:int, src:int, slen:int) -> int =
  let s0 = wr_u64_le(st, 200, src) in
  let s1 = wr_u64_le(st, 208, slen) in
  let ok_v = iterate(sec_guard_ver_it, 17, 1, st + ((s0 + s1) & 0)) in
  ok_v == 0 ? 0 :
  let pv102 = s_sg_v102(st) in
  let off102 = find_sub(st, src, slen, pv102, cstr_len(pv102, 0)) in
  off102 < 0 ? 0 :
  let end102 = find_fn_body_end(st, src + off102, slen - off102) in
  end102 <= 0 ? 0 :
  let pr = s_sg_r(st) in
  let penf = s_sg_enf(st) in
  let ok_r = find_sub(st, src + off102, end102, pr, cstr_len(pr, 0)) >= 0 ? 1 : 0 in
  let ok_e = find_sub(st, src + off102, end102, penf, cstr_len(penf, 0)) >= 0 ? 1 : 0 in
  (ok_r == 0 || ok_e == 0) ? 0 :
  let pent = s_sg_entry(st) in
  let offe = find_sub(st, src, slen, pent, cstr_len(pent, 0)) in
  offe < 0 ? 0 :
  let ende = find_fn_body_end(st, src + offe, slen - offe) in
  ende <= 0 ? 0 :
  let pneg = s_sg_neg(st) in
  let pstrip = s_sg_strip(st) in
  let ok_n = find_sub(st, src + offe, ende, pneg, cstr_len(pneg, 0)) >= 0 ? 1 : 0 in
  let ok_s = find_sub(st, src + offe, ende, pstrip, cstr_len(pstrip, 0)) >= 0 ? 1 : 0 in
  (ok_n == 1 && ok_s == 1) ? 1 : 0;

effect(openat, read, close, write, mmap)
fn run_sec_guard(st:int) -> int =
  let rst = pool_reset(st) in
  let src = st + 120000 in
  let ppath = s_slt_sec(st + (rst & 0)) in
  let slen = read_file_buf(ppath, src, 260000) in
  slen <= 1000 ? fail(st, 10) :
  let ok_pos = sec_guard_verify_buf(st, src, slen) in
  ok_pos != 1 ? fail(st, 11) :
  // Negative tamper test: flip one byte inside `let prev = slt_v101_post(` in memory
  let p101 = s_sg_ver_pat(st, 101, 1) in
  let tam_off = find_sub(st, src, slen, p101, cstr_len(p101, 0)) in
  tam_off < 0 ? fail(st, 12) :
  let orig = ub(src, tam_off) in
  let w1 = wr_b(src, tam_off, 88) in
  let ok_neg = sec_guard_verify_buf(st + (w1 & 0), src, slen) in
  let w2 = wr_b(src, tam_off, orig) in
  ok_neg != 0 ? fail(st + (w2 & 0), 13) :
  let pr = print_str(s_sg_ok(st + (w2 & 0))) in
  pr & 0;

// --- Subprocess compiler & ELF runner ---
effect(fork, execve, wait4, exit_group, mmap)
fn run_compile_scalar(st:int, comp:int, src:int, out_p:int, ord_s:int) -> int =
  let a0 = wr_u64_le(st, 65536, comp) in
  let a1 = wr_u64_le(st, 65544, s_flag_det(st)) in
  let a2 = wr_u64_le(st, 65552, src) in
  let a3 = wr_u64_le(st, 65560, out_p) in
  let a4 = wr_u64_le(st, 65568, s_flag_ord(st)) in
  let a5 = wr_u64_le(st, 65576, ord_s) in
  let a6 = wr_u64_le(st, 65584, s_flag_reg(st)) in
  let a7 = wr_u64_le(st, 65592, s_0(st)) in
  let a8 = wr_u64_le(st, 65600, s_flag_sca(st)) in
  let a9 = wr_u64_le(st, 65608, s_6(st)) in
  let a10 = wr_u64_le(st, 65616, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(comp + z, st + 65536, st + 66560) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

effect(fork, execve, wait4, exit_group, mmap)
fn run_compile_batch(st:int, comp:int, src:int, out_p:int, geo_s:int) -> int =
  let a0 = wr_u64_le(st, 65536, comp) in
  let a1 = wr_u64_le(st, 65544, s_flag_det(st)) in
  let a2 = wr_u64_le(st, 65552, src) in
  let a3 = wr_u64_le(st, 65560, out_p) in
  let a4 = wr_u64_le(st, 65568, s_flag_ord(st)) in
  let a5 = wr_u64_le(st, 65576, s_m1(st)) in
  let a6 = wr_u64_le(st, 65584, s_flag_reg(st)) in
  let a7 = wr_u64_le(st, 65592, s_1(st)) in
  let a8 = wr_u64_le(st, 65600, s_flag_sca(st)) in
  let a9 = wr_u64_le(st, 65608, s_0(st)) in
  let a10 = wr_u64_le(st, 65616, s_flag_geo(st)) in
  let a11 = wr_u64_le(st, 65624, geo_s) in
  let a12 = wr_u64_le(st, 65632, s_flag_rr(st)) in
  let a13 = wr_u64_le(st, 65640, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(comp + z, st + 65536, st + 66560) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_elf_io(st:int, elf_p:int, in_buf:int, in_len:int, out_len:int) -> int =
  let mypid = sys_getpid() in
  let fin_p = s_tmp_io(st, mypid, 0) in
  let fout_p = s_tmp_io(st, mypid, 1) in
  let wfd = sys_openat(0 - 100, fin_p, 577, 384) in
  wfd < 0 ? (0 - 1) :
  let wr = write_all(wfd, in_buf, in_len) in
  let c0 = sys_close(wfd + (wr & 0)) in
  wr < 0 ? (let u = sys_unlink(fin_p + (c0 & 0)) in (0 - 2) + (u & 0)) :
  let a0 = wr_u64_le(st, 65536, elf_p) in
  let a1 = wr_u64_le(st, 65544, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + e0 + c0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (let u = sys_unlink(fin_p) in (0 - 3) + (u & 0)) :
  pid == 0 ? (
    let ifd = sys_openat(0 - 100, fin_p, 0, 0) in
    let ofd = sys_openat(0 - 100, fout_p, 577, 384) in
    let d1 = ifd >= 0 ? sys_dup2(ifd, 0) : 0 in
    let d2 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let c1 = ifd >= 0 ? sys_close(ifd + (d1 & 0)) : 0 in
    let c2 = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
    let ex = sys_execve(elf_p + ((c1 + c2 + d1 + d2 + z) & 0), st + 65536, st + 66560) in
    sys_exit(127 + (ex & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let st_w = rd_u32_le(st + (w & 0), 112512) in
    let rfd = sys_openat(0 - 100, fout_p + (st_w & 0), 0, 0) in
    let rn = rfd >= 0 ? read_all(rfd, st + 112000, out_len, 0) : (0 - 1) in
    let c3 = rfd >= 0 ? sys_close(rfd + (rn & 0)) : 0 in
    let u1 = sys_unlink(fin_p + (c3 & 0)) in
    let u2 = sys_unlink(fout_p + (u1 & 0)) in
    (w < 0 || (st_w & 127) != 0 || ((st_w >> 8) & 255) != 0 || rn < out_len) ? (0 - 5) + (u2 & 0) : 0 + (u2 & 0)
  );

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn call_scalar(st:int, elf_p:int, op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  let w0 = wr_u64_le(st, 112520, op) in
  let w1 = wr_u64_le(st, 112528, a) in
  let w2 = wr_u64_le(st, 112536, b) in
  let w3 = wr_u64_le(st, 112544, c) in
  let w4 = wr_u64_le(st, 112552, d) in
  let w5 = wr_u64_le(st, 112560, e) in
  let z = (w0 + w1 + w2 + w3 + w4 + w5) & 0 in
  let rc = run_elf_io(st + z, elf_p, st + 112520, 48, 8) in
  rc != 0 ? (0 - 999999) : rd_u64_le(st + (rc & 0), 112000);

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn call_frame(st:int, elf_p:int, geo:int) -> int =
  run_elf_io(st, elf_p, st + 70000, 8 + geo * 4, 80);

// --- Shared Frame-ABI & mix64 helpers ---
fn mix64(x:int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & mask31();

effect(mmap)
fn fw_set(st:int, idx:int, val:int) -> int = wr_u32_le(st + 70008, idx * 4, val);
effect(mmap)
fn out_get(st:int, idx:int) -> int = rd_i32_le(st + 112000, idx * 4);
effect(mmap)
fn zero_frame_it(acc:int, i:int, st:int) -> int =
  let w = fw_set(st, i, 0) in
  acc + (w & 0);

// Compile twice and verify DET=2/2 + zero-libc ELF64. Returns elf_len or -code.
effect(fork, execve, wait4, getpid, exit_group, openat, read, close, mmap)
fn compile_det_pair(st:int, tag:int, is_batch:int, src_p:int, ord_or_geo:int) -> int =
  let pid = sys_getpid() in
  let comp = s_compiler(st) in
  let e1 = s_tmp_elf(st, pid, tag, 1) in
  let e2 = s_tmp_elf(st, pid, tag, 2) in
  let rc1 = is_batch == 0 ? run_compile_scalar(st, comp, src_p, e1, ord_or_geo) : run_compile_batch(st, comp, src_p, e1, ord_or_geo) in
  rc1 != 0 ? (0 - 1) :
  let rc2 = is_batch == 0 ? run_compile_scalar(st, comp, src_p, e2, ord_or_geo) : run_compile_batch(st, comp, src_p, e2, ord_or_geo) in
  rc2 != 0 ? (0 - 2) :
  let n1 = read_file_buf(e1, st + 400000, 780000) in
  let n2 = read_file_buf(e2, st + 1200000, 780000) in
  (n1 <= 64 || n1 != n2) ? (0 - 3) :
  (buf_eq(st, st + 400000, st + 1200000, n1) != 1) ? (0 - 4) :
  (check_zero_libc_elf(st, st + 400000, n1) != 1) ? (0 - 5) :
  n1;

// --- Gate 2: slteshka_e2e (256 events, geo=1296, salt=919, ord=9) ---
effect(mmap)
fn slt_build_it(acc:int, idx:int, st:int) -> int =
  let i = idx + 1 in
  let stype = ((i * 3 + 2) % 4) + 1 in
  let sensor = ((i * 5 + 1) % 4) + 1 in
  let sev = (i * 79 + 23) % 1001 in
  let cred = (i % 17 == 0) ? 1 : 0 in
  let anom = (i % 13 == 0) ? 1 : 0 in
  let flags = cred | (anom << 1) in
  let base = 8 + idx * 5 in
  let w = fw_set(st, base, i) + fw_set(st, base + 1, sev) + fw_set(st, base + 2, stype) + fw_set(st, base + 3, flags) + fw_set(st, base + 4, sensor) in
  acc + (w & 0);

effect(mmap)
fn slt_build(st:int, magic:int, ver:int, thr:int, base_days:int) -> int =
  let h = wr_u64_le(st, 70000, 1296) in
  let z = iterate(zero_frame_it, 1296, 0, st + (h & 0)) in
  let w0 = fw_set(st, 0, magic) + fw_set(st, 1, 1) + fw_set(st, 2, 1) + fw_set(st, 3, 256) +
           fw_set(st, 4, ver) + fw_set(st, 5, thr) + fw_set(st, 6, base_days) + fw_set(st, 7, 919) in
  let r = iterate(slt_build_it, 256, 0, st + ((z + w0) & 0)) in
  r & 0;

effect(mmap, fs_ro, fs_rw, proc) fn slt_ref_it(acc:int, idx:int, st:int) -> int =
  let base = 8 + idx * 5 in
  let eid = rd_i32_le(st + 70008, base * 4) in
  let s = rd_i32_le(st + 70008, (base + 1) * 4) in
  let stype = rd_i32_le(st + 70008, (base + 2) * 4) in
  let flags = rd_i32_le(st + 70008, (base + 3) * 4) in
  let sensor = rd_i32_le(st + 70008, (base + 4) * 4) in
  let cred = flags & 1 in
  let anom = (flags >> 1) & 1 in
  let esc_thr = rd_i32_le(st + 70008, 5 * 4) in
  let base_days = rd_i32_le(st + 70008, 6 * 4) in
  let quar_thr = esc_thr > 200 ? esc_thr - 200 : 0 in
  let blk_thr = esc_thr + 150 > 1000 ? 1000 : esc_thr + 150 in
  let dec = ((anom == 1 && s >= blk_thr) || (cred == 1 && stype == 1)) ? 0 :
            ((cred == 1 || s >= esc_thr) ? 1 :
            ((anom == 1 || s >= quar_thr) ? 2 : 3)) in
  let ret = dec == 1 ? base_days * 4 : (dec == 2 ? base_days * 2 : (dec == 0 ? (base_days < 14 ? 14 : base_days) : base_days)) in
  let h1 = mix64(eid * 1031 + stype * 47 + sensor * 13 + 919) in
  let h2 = mix64(h1 ^ (s * 269 + dec * 107)) & mask31() in
  let sf = mix64(eid * 149 + stype * 37 + sensor * 997) & mask31() in
  let tsev = rd_u64_le(st, 112264) + s in
  let tret = rd_u64_le(st, 112272) + ret in
  let mfp = (rd_u64_le(st, 112280) ^ h2) & mask31() in
  let sfp = (rd_u64_le(st, 112288) ^ sf) & mask31() in
  let c0 = rd_u64_le(st, 112296 + dec * 8) + 1 in
  let w = wr_u64_le(st, 112264, tsev) + wr_u64_le(st, 112272, tret) +
          wr_u64_le(st, 112280, mfp) + wr_u64_le(st, 112288, sfp) +
          wr_u64_le(st, 112296 + dec * 8, c0) in
  acc + (w & 0);

effect(mmap, fs_ro, fs_rw, proc) fn slt_ref_eval(st:int, ver:int) -> int =
  let z = wr_u64_le(st, 112264, 0) + wr_u64_le(st, 112272, 0) + wr_u64_le(st, 112280, 0) + wr_u64_le(st, 112288, 0) +
          wr_u64_le(st, 112296, 0) + wr_u64_le(st, 112304, 0) + wr_u64_le(st, 112312, 0) + wr_u64_le(st, 112320, 0) in
  let r = iterate(slt_ref_it, 256, 0, st + (z & 0)) in
  let tsev = rd_u64_le(st + (r & 0), 112264) in
  let tret = rd_u64_le(st, 112272) in
  let mfp = rd_u64_le(st, 112280) in
  let sfp = rd_u64_le(st, 112288) in
  let c0 = rd_u64_le(st, 112296) in
  let c1 = rd_u64_le(st, 112304) in
  let c2 = rd_u64_le(st, 112312) in
  let c3 = rd_u64_le(st, 112320) in
  let r0 = mix64(ver * 109 + 256 * 53 + tsev) in
  let r1 = mix64(r0 ^ (tret * 83 + mfp)) in
  let rcpt = mix64(r1 ^ (sfp * 29 + c0 * 5 + c1 * 7 + c2 * 11 + c3 * 13)) & mask31() in
  let w = wr_u64_le(st, 112256, rcpt) in
  rcpt + (w & 0);

effect(mmap)
fn slt_check_out(st:int, ver:int, thr:int, days:int) -> int =
  (out_get(st, 0) == magic_gsf1() && out_get(st, 1) == 0 && out_get(st, 2) == 14 &&
   out_get(st, 3) == rd_u64_le(st, 112256) &&
   out_get(st, 4) == 256 &&
   out_get(st, 5) == rd_u64_le(st, 112264) &&
   out_get(st, 6) == rd_u64_le(st, 112272) &&
   out_get(st, 7) == rd_u64_le(st, 112280) &&
   out_get(st, 8) == rd_u64_le(st, 112288) &&
   out_get(st, 9) == rd_u64_le(st, 112296) &&
   out_get(st, 10) == rd_u64_le(st, 112304) &&
   out_get(st, 11) == rd_u64_le(st, 112312) &&
   out_get(st, 12) == rd_u64_le(st, 112320) &&
   out_get(st, 13) == ver && out_get(st, 14) == thr && out_get(st, 15) == days &&
   out_get(st, 16) == 919 && out_get(st, 17) == rd_u64_le(st, 112256)) ? 1 : 0;

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_slteshka_e2e(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() in
  let src = s_c_slt(st + (rst & 0)) in
  let ns = compile_det_pair(st, 1, 0, src, s_9(st)) in
  ns <= 0 ? fail(st, 20) :
  let nb = compile_det_pair(st, 2, 1, src, s_geo_1296(st)) in
  nb <= 0 ? fail(st, 21) :
  let es = s_tmp_elf(st, pid, 1, 1) in
  let eb = s_tmp_elf(st, pid, 2, 1) in
  // Scalar smoke
  (call_scalar(st, es, 0, 0, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 1, 0, 0, 0, 0, 0) != 256 ||
   call_scalar(st, es, 2, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 3, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 4, 0, 5, 0, 0, 0) != 14 ||
   call_scalar(st, es, 5, 830, 2, 680, 0, 1) != 0 ||
   call_scalar(st, es, 10, 2, 2, 100, 100, 1) != 6) ? fail(st, 22) :
  // Batch v1
  let b1 = slt_build(st, magic_gsf1(), 1, 680, 30) in
  let r1 = slt_ref_eval(st + b1, 1) in
  let cf1 = call_frame(st + (r1 & 0), eb, 1296) in
  (cf1 != 0 || slt_check_out(st, 1, 680, 30) != 1) ? fail(st, 23) :
  let v1_rcpt = out_get(st, 3) in
  let v1_ret = out_get(st, 6) in
  let v1_mfp = out_get(st, 7) in
  let v1_sfp = out_get(st, 8) in
  let sv1 = wr_u64_le(st, 112328, v1_rcpt) + wr_u64_le(st, 112336, v1_ret) + wr_u64_le(st, 112344, v1_mfp) + wr_u64_le(st, 112352, v1_sfp) in
  // Check op=8 OK
  call_scalar(st + (sv1 & 0), es, 8, 1, v1_mfp, v1_mfp, v1_sfp, v1_sfp) != 0 ? fail(st, 24) :
  // Neg 1: identical-severity event swap
  let s0 = rd_i32_le(st + 70008, 9 * 4) in
  let s1 = rd_i32_le(st + 70008, 14 * 4) in
  let sw = fw_set(st, 9, s0 + 1) + fw_set(st, 14, s1 - 1) in
  let cfs = call_frame(st + (sw & 0), eb, 1296) in
  let mut_mfp = out_get(st, 7) in
  (cfs != 0 || out_get(st, 4) != 256 || mut_mfp == v1_mfp) ? fail(st, 25) :
  call_scalar(st, es, 8, 1, mut_mfp, v1_mfp, v1_sfp, v1_sfp) != 4 ? fail(st, 26) :
  // Neg 2: source/sensor tamper
  let rst1 = fw_set(st, 9, s0) + fw_set(st, 14, s1) in
  let orig_sns = rd_i32_le(st + 70008, (8 + 7 * 5 + 4) * 4) in
  let ts = fw_set(st + (rst1 & 0), 8 + 7 * 5 + 4, (orig_sns % 4) + 1) in
  let cft = call_frame(st + (ts & 0), eb, 1296) in
  let mut_sfp = out_get(st, 8) in
  (cft != 0 || mut_sfp == v1_sfp) ? fail(st, 27) :
  call_scalar(st, es, 8, 1, v1_mfp, v1_mfp, mut_sfp, v1_sfp) != 5 ? fail(st, 28) :
  // Neg 3: bad source_type (rc=2)
  let r2 = fw_set(st, 8 + 7 * 5 + 4, orig_sns) in
  let orig_st = rd_i32_le(st + 70008, (8 + 3 * 5 + 2) * 4) in
  let bs = fw_set(st + (r2 & 0), 8 + 3 * 5 + 2, 99) in
  let cfbs = call_frame(st + (bs & 0), eb, 1296) in
  (cfbs != 0 || out_get(st, 1) != 2) ? fail(st, 29) :
  // Neg 4: bad event severity (rc=3)
  let rb4 = slt_build(st + (cfbs & 0), magic_gsf1(), 1, 680, 30) in
  let bev = fw_set(st + (rb4 & 0), 8 + 5 * 5 + 1, 9999) in
  let cfbe = call_frame(st + (bev & 0), eb, 1296) in
  (cfbe != 0 || out_get(st + (cfbe & 0), 1) != 3) ? fail(st, 30) :
  // Neg 5: bad magic (rc=1)
  let rb5 = slt_build(st + (cfbe & 0), 305419896, 1, 680, 30) in
  let cfbm = call_frame(st + (rb5 & 0), eb, 1296) in
  (cfbm != 0 || out_get(st + (cfbm & 0), 1) != 1) ? fail(st, 31) :
  // Batch v2
  let b2 = slt_build(st, magic_gsf1(), 2, 480, 45) in
  let r2e = slt_ref_eval(st + b2, 2) in
  let cf2 = call_frame(st + (r2e & 0), eb, 1296) in
  (cf2 != 0 || slt_check_out(st, 2, 480, 45) != 1) ? fail(st, 32) :
  let v2_rcpt = out_get(st, 3) in
  (v2_rcpt == rd_u64_le(st, 112328) || out_get(st, 7) == rd_u64_le(st, 112344) ||
   out_get(st, 8) != rd_u64_le(st, 112352) || out_get(st, 6) <= rd_u64_le(st, 112336)) ? fail(st, 33) :
  // History gates
  (call_scalar(st, es, 10, 1, 2, 1111, 1111, 1) != 0 ||
   call_scalar(st, es, 11, 1, 2, 1111, 1111, 1) != 7 ||
   call_scalar(st, es, 10, 1, 2, 1111, 2222, 1) != 8 ||
   call_scalar(st, es, 10, 2, 1, 1111, 1111, 1) != 6) ? fail(st, 34) :
  let cl = sys_unlink(es) + sys_unlink(eb) + sys_unlink(s_tmp_elf(st, pid, 1, 2)) + sys_unlink(s_tmp_elf(st, pid, 2, 2)) in
  let p = print_str(s_slt_ok(st + (cl & 0))) + print_str(s_kv_v1(st)) + print_int(st, rd_u64_le(st, 112328)) +
          print_str(s_kv_v2(st)) + print_int(st, v2_rcpt) + print_str(s_nl(st)) in
  p & 0;

// --- Gate 3: greenchat_e2e (256 msgs, geo=1296, salt=777, ord=8) ---
effect(mmap)
fn gc_build_it(acc:int, idx:int, st:int) -> int =
  let i = idx + 1 in
  let ch = ((i * 3 + 1) % 4) + 1 in
  let src = ((i * 5 + 2) % 4) + 1 in
  let risk = (i * 73 + 19) % 1001 in
  let pii = (i % 19 == 0) ? 1 : 0 in
  let spam = (i % 11 == 0) ? 1 : 0 in
  let flags = pii | (spam << 1) in
  let base = 8 + idx * 5 in
  let w = fw_set(st, base, i) + fw_set(st, base + 1, risk) + fw_set(st, base + 2, ch) + fw_set(st, base + 3, flags) + fw_set(st, base + 4, src) in
  acc + (w & 0);

effect(mmap)
fn gc_build(st:int, magic:int, ver:int, thr:int, base_days:int) -> int =
  let h = wr_u64_le(st, 70000, 1296) in
  let z = iterate(zero_frame_it, 1296, 0, st + (h & 0)) in
  let w0 = fw_set(st, 0, magic) + fw_set(st, 1, 1) + fw_set(st, 2, 1) + fw_set(st, 3, 256) +
           fw_set(st, 4, ver) + fw_set(st, 5, thr) + fw_set(st, 6, base_days) + fw_set(st, 7, 777) in
  let r = iterate(gc_build_it, 256, 0, st + ((z + w0) & 0)) in
  r & 0;

effect(mmap, fs_ro, fs_rw, proc) fn gc_ref_it(acc:int, idx:int, st:int) -> int =
  let base = 8 + idx * 5 in
  let mid = rd_i32_le(st + 70008, base * 4) in
  let r = rd_i32_le(st + 70008, (base + 1) * 4) in
  let ch = rd_i32_le(st + 70008, (base + 2) * 4) in
  let flags = rd_i32_le(st + 70008, (base + 3) * 4) in
  let src = rd_i32_le(st + 70008, (base + 4) * 4) in
  let pii = flags & 1 in
  let spam = (flags >> 1) & 1 in
  let esc_thr = rd_i32_le(st + 70008, 5 * 4) in
  let base_days = rd_i32_le(st + 70008, 6 * 4) in
  let quar_thr = esc_thr > 200 ? esc_thr - 200 : 0 in
  let blk_thr = esc_thr + 150 > 1000 ? 1000 : esc_thr + 150 in
  let dec = ((spam == 1 && r >= blk_thr) || (pii == 1 && ch == 1)) ? 0 :
            ((pii == 1 || r >= esc_thr) ? 1 :
            ((spam == 1 || r >= quar_thr) ? 2 : 3)) in
  let ret = dec == 1 ? base_days * 4 : (dec == 2 ? base_days * 2 : (dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)) in
  let h1 = mix64(mid * 1013 + ch * 41 + src * 11 + 777) in
  let h2 = mix64(h1 ^ (r * 263 + dec * 101)) & mask31() in
  let sf = mix64(mid * 137 + src * 983) & mask31() in
  let trisk = rd_u64_le(st, 112264) + r in
  let tret = rd_u64_le(st, 112272) + ret in
  let mfp = (rd_u64_le(st, 112280) ^ h2) & mask31() in
  let sfp = (rd_u64_le(st, 112288) ^ sf) & mask31() in
  let c0 = rd_u64_le(st, 112296 + dec * 8) + 1 in
  let w = wr_u64_le(st, 112264, trisk) + wr_u64_le(st, 112272, tret) +
          wr_u64_le(st, 112280, mfp) + wr_u64_le(st, 112288, sfp) +
          wr_u64_le(st, 112296 + dec * 8, c0) in
  acc + (w & 0);

effect(mmap, fs_ro, fs_rw, proc) fn gc_ref_eval(st:int, ver:int) -> int =
  let z = wr_u64_le(st, 112264, 0) + wr_u64_le(st, 112272, 0) + wr_u64_le(st, 112280, 0) + wr_u64_le(st, 112288, 0) +
          wr_u64_le(st, 112296, 0) + wr_u64_le(st, 112304, 0) + wr_u64_le(st, 112312, 0) + wr_u64_le(st, 112320, 0) in
  let r = iterate(gc_ref_it, 256, 0, st + (z & 0)) in
  let trisk = rd_u64_le(st + (r & 0), 112264) in
  let tret = rd_u64_le(st, 112272) in
  let mfp = rd_u64_le(st, 112280) in
  let sfp = rd_u64_le(st, 112288) in
  let c0 = rd_u64_le(st, 112296) in
  let c1 = rd_u64_le(st, 112304) in
  let c2 = rd_u64_le(st, 112312) in
  let c3 = rd_u64_le(st, 112320) in
  let r0 = mix64(ver * 103 + 256 * 43 + trisk) in
  let r1 = mix64(r0 ^ (tret * 79 + mfp)) in
  let rcpt = mix64(r1 ^ (sfp * 23 + c0 * 5 + c1 * 7 + c2 * 11 + c3 * 13)) & mask31() in
  let w = wr_u64_le(st, 112256, rcpt) in
  rcpt + (w & 0);

effect(mmap)
fn gc_check_out(st:int, ver:int, thr:int, days:int) -> int =
  (out_get(st, 0) == magic_gsf1() && out_get(st, 1) == 0 && out_get(st, 2) == 14 &&
   out_get(st, 3) == rd_u64_le(st, 112256) &&
   out_get(st, 4) == 256 &&
   out_get(st, 5) == rd_u64_le(st, 112264) &&
   out_get(st, 6) == rd_u64_le(st, 112272) &&
   out_get(st, 7) == rd_u64_le(st, 112280) &&
   out_get(st, 8) == rd_u64_le(st, 112288) &&
   out_get(st, 9) == rd_u64_le(st, 112296) &&
   out_get(st, 10) == rd_u64_le(st, 112304) &&
   out_get(st, 11) == rd_u64_le(st, 112312) &&
   out_get(st, 12) == rd_u64_le(st, 112320) &&
   out_get(st, 13) == ver && out_get(st, 14) == thr && out_get(st, 15) == days &&
   out_get(st, 16) == 777 && out_get(st, 17) == rd_u64_le(st, 112256)) ? 1 : 0;

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_greenchat_e2e(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() in
  let src = s_c_gc(st + (rst & 0)) in
  let ns = compile_det_pair(st, 3, 0, src, s_8(st)) in
  ns <= 0 ? fail(st, 40) :
  let nb = compile_det_pair(st, 4, 1, src, s_geo_1296(st)) in
  nb <= 0 ? fail(st, 41) :
  let es = s_tmp_elf(st, pid, 3, 1) in
  let eb = s_tmp_elf(st, pid, 4, 1) in
  (call_scalar(st, es, 0, 0, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 1, 0, 0, 0, 0, 0) != 256 ||
   call_scalar(st, es, 2, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 3, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 4, 0, 3, 0, 0, 0) != 7 ||
   call_scalar(st, es, 5, 850, 2, 700, 0, 1) != 0 ||
   call_scalar(st, es, 10, 2, 2, 100, 100, 1) != 6) ? fail(st, 42) :
  let b1 = gc_build(st, magic_gsf1(), 1, 700, 30) in
  let r1 = gc_ref_eval(st + b1, 1) in
  let cf1 = call_frame(st + (r1 & 0), eb, 1296) in
  (cf1 != 0 || gc_check_out(st, 1, 700, 30) != 1) ? fail(st, 43) :
  let v1_rcpt = out_get(st, 3) in
  let v1_ret = out_get(st, 6) in
  let v1_mfp = out_get(st, 7) in
  let v1_sfp = out_get(st, 8) in
  let sv1 = wr_u64_le(st, 112328, v1_rcpt) + wr_u64_le(st, 112336, v1_ret) + wr_u64_le(st, 112344, v1_mfp) + wr_u64_le(st, 112352, v1_sfp) in
  call_scalar(st + (sv1 & 0), es, 8, 1, v1_mfp, v1_mfp, v1_sfp, v1_sfp) != 0 ? fail(st, 44) :
  // Neg 1: risk swap
  let s0 = rd_i32_le(st + 70008, 9 * 4) in
  let s1 = rd_i32_le(st + 70008, 14 * 4) in
  let sw = fw_set(st, 9, s0 + 1) + fw_set(st, 14, s1 - 1) in
  let cfs = call_frame(st + (sw & 0), eb, 1296) in
  let mut_mfp = out_get(st, 7) in
  (cfs != 0 || out_get(st, 4) != 256 || mut_mfp == v1_mfp) ? fail(st, 45) :
  call_scalar(st, es, 8, 1, mut_mfp, v1_mfp, v1_sfp, v1_sfp) != 4 ? fail(st, 46) :
  // Neg 2: source tamper
  let rst1 = fw_set(st, 9, s0) + fw_set(st, 14, s1) in
  let orig_src = rd_i32_le(st + 70008, (8 + 7 * 5 + 4) * 4) in
  let ts = fw_set(st + (rst1 & 0), 8 + 7 * 5 + 4, (orig_src % 4) + 1) in
  let cft = call_frame(st + (ts & 0), eb, 1296) in
  let mut_sfp = out_get(st, 8) in
  (cft != 0 || mut_sfp == v1_sfp) ? fail(st, 47) :
  call_scalar(st, es, 8, 1, v1_mfp, v1_mfp, mut_sfp, v1_sfp) != 5 ? fail(st, 48) :
  // Neg 3: bad channel (rc=2)
  let r2 = fw_set(st, 8 + 7 * 5 + 4, orig_src) in
  let orig_ch = rd_i32_le(st + 70008, (8 + 3 * 5 + 2) * 4) in
  let bc = fw_set(st + (r2 & 0), 8 + 3 * 5 + 2, 99) in
  let cfbc = call_frame(st + (bc & 0), eb, 1296) in
  (cfbc != 0 || out_get(st, 1) != 2) ? fail(st, 49) :
  // Neg 4: bad magic (rc=1)
  let rbg = gc_build(st + (cfbc & 0), 305419896, 1, 700, 30) in
  let cfbm = call_frame(st + (rbg & 0), eb, 1296) in
  (cfbm != 0 || out_get(st + (cfbm & 0), 1) != 1) ? fail(st, 50) :
  // Batch v2
  let b2 = gc_build(st, magic_gsf1(), 2, 500, 45) in
  let r2e = gc_ref_eval(st + b2, 2) in
  let cf2 = call_frame(st + (r2e & 0), eb, 1296) in
  (cf2 != 0 || gc_check_out(st, 2, 500, 45) != 1) ? fail(st, 51) :
  let v2_rcpt = out_get(st, 3) in
  (v2_rcpt == rd_u64_le(st, 112328) || out_get(st, 7) == rd_u64_le(st, 112344) ||
   out_get(st, 8) != rd_u64_le(st, 112352) || out_get(st, 6) <= rd_u64_le(st, 112336)) ? fail(st, 52) :
  (call_scalar(st, es, 10, 1, 2, 1111, 1111, 1) != 0 ||
   call_scalar(st, es, 11, 1, 2, 1111, 1111, 1) != 7 ||
   call_scalar(st, es, 10, 1, 2, 1111, 2222, 1) != 8 ||
   call_scalar(st, es, 10, 2, 1, 1111, 1111, 1) != 6) ? fail(st, 53) :
  let cl = sys_unlink(es) + sys_unlink(eb) + sys_unlink(s_tmp_elf(st, pid, 3, 2)) + sys_unlink(s_tmp_elf(st, pid, 4, 2)) in
  let p = print_str(s_gc_ok(st + (cl & 0))) + print_str(s_kv_v1(st)) + print_int(st, rd_u64_le(st, 112328)) +
          print_str(s_kv_v2(st)) + print_int(st, v2_rcpt) + print_str(s_nl(st)) in
  p & 0;

// --- Gate 4: office_2048_e2e (2048 rows, geo=10256, salt=2048, ord=8) ---
fn o2048_curr(idx:int) -> int =
  idx == 0 ? 643 : (idx == 1 ? 840 : (idx == 2 ? 978 : 156));

effect(mmap, fs_ro, fs_rw, proc) fn o2048_build_it(acc:int, idx:int, st:int) -> int =
  let i = idx + 1 in
  let curr = o2048_curr((i * 7 + 3) % 4) in
  let src_id = ((i * 5 + 1) % 4) + 1 in
  let amt = 100000 + ((i * 28339) % 58000000) in
  let kyc_ok = (i % 41 == 0) ? 0 : 1 in
  let sanc = (i % 97 == 0) ? 0 : 1 in
  let flags = kyc_ok | (sanc << 1) in
  let base = 8 + idx * 5 in
  let w = fw_set(st, base, i) + fw_set(st, base + 1, amt) + fw_set(st, base + 2, curr) + fw_set(st, base + 3, flags) + fw_set(st, base + 4, src_id) in
  acc + (w & 0);

effect(mmap)
fn o2048_build(st:int, magic:int, ver:int, limit_minor:int, vat_bps:int) -> int =
  let h = wr_u64_le(st, 70000, 10256) in
  let z = iterate(zero_frame_it, 10256, 0, st + (h & 0)) in
  let w0 = fw_set(st, 0, magic) + fw_set(st, 1, 1) + fw_set(st, 2, 1) + fw_set(st, 3, 2048) +
           fw_set(st, 4, ver) + fw_set(st, 5, limit_minor) + fw_set(st, 6, vat_bps) + fw_set(st, 7, 2048) in
  let r = iterate(o2048_build_it, 2048, 0, st + ((z + w0) & 0)) in
  r & 0;

effect(mmap, fs_ro, fs_rw, proc) fn o2048_ref_it(acc:int, idx:int, st:int) -> int =
  let base = 8 + idx * 5 in
  let rid = rd_i32_le(st + 70008, base * 4) in
  let amt = rd_i32_le(st + 70008, (base + 1) * 4) in
  let curr = rd_i32_le(st + 70008, (base + 2) * 4) in
  let flags = rd_i32_le(st + 70008, (base + 3) * 4) in
  let src_id = rd_i32_le(st + 70008, (base + 4) * 4) in
  let kyc_ok = flags & 1 in
  let sanc = (flags >> 1) & 1 in
  let limit_minor = rd_i32_le(st + 70008, 5 * 4) in
  let vat_bps = rd_i32_le(st + 70008, 6 * 4) in
  let cat = sanc == 0 ? 0 : (kyc_ok == 0 ? 1 : (amt > limit_minor ? 2 : 3)) in
  let tax = (amt * vat_bps) / 10000 in
  let h1 = mix64(rid * 1009 + curr * 31 + src_id * 7 + 2048) in
  let dig = mix64(h1 ^ (amt * 257 + cat * 97)) & mask31() in
  let sf = mix64(rid * 131 + src_id * 977) & mask31() in
  let gt = rd_u64_le(st, 112264) + amt in
  let gx = rd_u64_le(st, 112272) + tax in
  let mfp = (rd_u64_le(st, 112280) ^ dig) & mask31() in
  let sfp = (rd_u64_le(st, 112288) ^ sf) & mask31() in
  let c0 = rd_u64_le(st, 112296 + cat * 8) + 1 in
  let w = wr_u64_le(st, 112264, gt) + wr_u64_le(st, 112272, gx) +
          wr_u64_le(st, 112280, mfp) + wr_u64_le(st, 112288, sfp) +
          wr_u64_le(st, 112296 + cat * 8, c0) in
  acc + (w & 0);

effect(mmap, fs_ro, fs_rw, proc) fn o2048_ref_eval(st:int, ver:int) -> int =
  let z = wr_u64_le(st, 112264, 0) + wr_u64_le(st, 112272, 0) + wr_u64_le(st, 112280, 0) + wr_u64_le(st, 112288, 0) +
          wr_u64_le(st, 112296, 0) + wr_u64_le(st, 112304, 0) + wr_u64_le(st, 112312, 0) + wr_u64_le(st, 112320, 0) in
  let r = iterate(o2048_ref_it, 2048, 0, st + (z & 0)) in
  let gt = rd_u64_le(st + (r & 0), 112264) in
  let gx = rd_u64_le(st, 112272) in
  let mfp = rd_u64_le(st, 112280) in
  let sfp = rd_u64_le(st, 112288) in
  let tot_lo = gt & mask30() in
  let tot_hi = gt >> 30 in
  let tax_lo = gx & mask30() in
  let tax_hi = gx >> 30 in
  let r0 = mix64(ver * 101 + 2048 * 37 + tot_lo) in
  let r1 = mix64(r0 ^ (tot_hi * 73 + tax_lo)) in
  let rcpt = mix64(r1 ^ ((tax_hi * 19 + mfp) ^ sfp)) & mask31() in
  let w = wr_u64_le(st, 112256, rcpt) in
  rcpt + (w & 0);

effect(mmap)
fn o2048_check_out(st:int, ver:int, limit_minor:int, vat_bps:int) -> int =
  let gt = rd_u64_le(st, 112264) in
  let gx = rd_u64_le(st, 112272) in
  (out_get(st, 0) == magic_gsf1() && out_get(st, 1) == 0 && out_get(st, 2) == 16 &&
   out_get(st, 3) == rd_u64_le(st, 112256) &&
   out_get(st, 4) == 2048 &&
   ((out_get(st, 6) << 30) | out_get(st, 5)) == gt &&
   ((out_get(st, 8) << 30) | out_get(st, 7)) == gx &&
   out_get(st, 9) == rd_u64_le(st, 112280) &&
   out_get(st, 10) == rd_u64_le(st, 112288) &&
   out_get(st, 11) == rd_u64_le(st, 112296) &&
   out_get(st, 12) == rd_u64_le(st, 112304) &&
   out_get(st, 13) == rd_u64_le(st, 112312) &&
   out_get(st, 14) == rd_u64_le(st, 112320) &&
   out_get(st, 15) == ver && out_get(st, 16) == 2048 && out_get(st, 17) == vat_bps &&
   out_get(st, 18) == limit_minor && out_get(st, 19) == rd_u64_le(st, 112256)) ? 1 : 0;

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_office_2048_e2e(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() in
  let src = s_c_o2048(st + (rst & 0)) in
  let ns = compile_det_pair(st, 5, 0, src, s_8(st)) in
  ns <= 0 ? fail(st, 60) :
  let nb = compile_det_pair(st, 6, 1, src, s_geo_10256(st)) in
  nb <= 0 ? fail(st, 61) :
  let es = s_tmp_elf(st, pid, 5, 1) in
  let eb = s_tmp_elf(st, pid, 6, 1) in
  (call_scalar(st, es, 0, 0, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 1, 0, 0, 0, 0, 0) != 2048 ||
   call_scalar(st, es, 2, 643, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 2, 999, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 3, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 4, 100000, 2000, 0, 0, 0) != 20000 ||
   call_scalar(st, es, 10, 2, 2, 100, 100, 1) != 6) ? fail(st, 62) :
  let b1 = o2048_build(st, magic_gsf1(), 1, 50000000, 2000) in
  let r1 = o2048_ref_eval(st + b1, 1) in
  let cf1 = call_frame(st + (r1 & 0), eb, 10256) in
  (cf1 != 0 || o2048_check_out(st, 1, 50000000, 2000) != 1) ? fail(st, 63) :
  let v1_rcpt = out_get(st, 3) in
  let v1_mfp = out_get(st, 9) in
  let v1_sfp = out_get(st, 10) in
  let v1_gt = rd_u64_le(st, 112264) in
  let sv1 = wr_u64_le(st, 112328, v1_rcpt) + wr_u64_le(st, 112336, v1_gt) + wr_u64_le(st, 112344, v1_mfp) + wr_u64_le(st, 112352, v1_sfp) in
  call_scalar(st + (sv1 & 0), es, 8, 1, v1_mfp, v1_mfp, v1_sfp, v1_sfp) != 0 ? fail(st, 64) :
  // Neg 1: identical-sum row swap
  let a0 = rd_i32_le(st + 70008, 9 * 4) in
  let a1 = rd_i32_le(st + 70008, 14 * 4) in
  let sw = fw_set(st, 9, a0 + 100) + fw_set(st, 14, a1 - 100) in
  let cfs = call_frame(st + (sw & 0), eb, 10256) in
  let mut_mfp = out_get(st, 9) in
  (cfs != 0 || ((out_get(st, 6) << 30) | out_get(st, 5)) != v1_gt || mut_mfp == v1_mfp) ? fail(st, 65) :
  call_scalar(st, es, 8, 1, mut_mfp, v1_mfp, v1_sfp, v1_sfp) != 4 ? fail(st, 66) :
  // Neg 2: source identity tamper
  let rst1 = fw_set(st, 9, a0) + fw_set(st, 14, a1) in
  let orig_src = rd_i32_le(st + 70008, (8 + 7 * 5 + 4) * 4) in
  let ts = fw_set(st + (rst1 & 0), 8 + 7 * 5 + 4, (orig_src % 4) + 1) in
  let cft = call_frame(st + (ts & 0), eb, 10256) in
  let mut_sfp = out_get(st, 10) in
  (cft != 0 || mut_sfp == v1_sfp) ? fail(st, 67) :
  call_scalar(st, es, 8, 1, v1_mfp, v1_mfp, mut_sfp, v1_sfp) != 5 ? fail(st, 68) :
  // Neg 3: invalid currency (rc=2)
  let r2 = fw_set(st, 8 + 7 * 5 + 4, orig_src) in
  let orig_c = rd_i32_le(st + 70008, (8 + 3 * 5 + 2) * 4) in
  let bc = fw_set(st + (r2 & 0), 8 + 3 * 5 + 2, 999) in
  let cfbc = call_frame(st + (bc & 0), eb, 10256) in
  (cfbc != 0 || out_get(st, 1) != 2) ? fail(st, 69) :
  // Neg 4: bad magic (rc=1)
  let rbo = o2048_build(st + (cfbc & 0), 305419896, 1, 50000000, 2000) in
  let cfbm = call_frame(st + (rbo & 0), eb, 10256) in
  (cfbm != 0 || out_get(st + (cfbm & 0), 1) != 1) ? fail(st, 70) :
  // Batch v2
  let b2 = o2048_build(st, magic_gsf1(), 2, 35000000, 2200) in
  let r2e = o2048_ref_eval(st + b2, 2) in
  let cf2 = call_frame(st + (r2e & 0), eb, 10256) in
  (cf2 != 0 || o2048_check_out(st, 2, 35000000, 2200) != 1) ? fail(st, 71) :
  let v2_rcpt = out_get(st, 3) in
  (v2_rcpt == rd_u64_le(st, 112328) || out_get(st, 9) == rd_u64_le(st, 112344) ||
   out_get(st, 10) != rd_u64_le(st, 112352)) ? fail(st, 72) :
  (call_scalar(st, es, 10, 1, 2, 1111, 1111, 1) != 0 ||
   call_scalar(st, es, 11, 1, 2, 1111, 1111, 1) != 7 ||
   call_scalar(st, es, 10, 1, 2, 1111, 2222, 1) != 8 ||
   call_scalar(st, es, 10, 2, 1, 1111, 1111, 1) != 6) ? fail(st, 73) :
  let cl = sys_unlink(es) + sys_unlink(eb) + sys_unlink(s_tmp_elf(st, pid, 5, 2)) + sys_unlink(s_tmp_elf(st, pid, 6, 2)) in
  let p = print_str(s_o2048_ok(st + (cl & 0))) + print_str(s_kv_v1(st)) + print_int(st, rd_u64_le(st, 112328)) +
          print_str(s_kv_v2(st)) + print_int(st, v2_rcpt) + print_str(s_nl(st)) in
  p & 0;

// --- CLI mode dispatch ---
effect(mmap)
fn parse_mode() -> int =
  cli_argc() < 2 ? 0 :
  let a1 = cli_argv_ptr(1) in
  let c0 = ub(a1, 0) in
  c0 == 115 ? (ub(a1, 1) == 101 ? 1 : 2) : // "sec-guard" -> 1, "slteshka" -> 2
  (c0 == 103 ? 3 :                          // "greenchat" -> 3
  (c0 == 111 ? 4 : 0));                     // "office-2048" -> 4, default/all -> 0

effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group)
fn main(argc_dummy:int) -> int =
  let st = sys_mmap_rw(2097152) in
  st <= 0 ? 1 :
  let mode = parse_mode() in
  let r1 = (mode == 0 || mode == 1) ? run_sec_guard(st) : 0 in
  r1 != 0 ? r1 :
  let r2 = (mode == 0 || mode == 2) ? run_slteshka_e2e(st) : 0 in
  r2 != 0 ? r2 :
  let r3 = (mode == 0 || mode == 3) ? run_greenchat_e2e(st) : 0 in
  r3 != 0 ? r3 :
  let r4 = (mode == 0 || mode == 4) ? run_office_2048_e2e(st) : 0 in
  r4 != 0 ? r4 :
  (mode == 0 ? (print_str(s_all_ok(st)) & 0) : 0);
