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
