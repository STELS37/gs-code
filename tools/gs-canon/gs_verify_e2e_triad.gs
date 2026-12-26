// tools/gs-canon/gs_verify_e2e_triad.gs — Pure-GS zero-libc E2E triad verifier.
// Replaces scripts/verify-e2e-triad.py (zero python3 dependency, works under env -i PATH="").
// Verifies:
//   1. Static presence of triad verifier, 3 domain contracts, gs_local_activate.gs, gs-seed compiler.
//   2. Deterministic compilation (DET=2/2) of integration/e2e-triad/frame_abi_triad_verifier.gs
//      with --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result.
//   3. Zero-libc ELF64 header check (PT_INTERP=0, PT_DYNAMIC=0, ELFCLASS64, EM_X86_64).
//   4. Frame-ABI v1 op==1 positive chain commitment parity + all 12 negative checks (rc=1..9).
//   5. Frame-ABI v1 op==2 positive activate/rollback commitments + all 8 negative checks (rc=11..18).
//
// Memory layout inside mmap(1 MiB) state buffer `st`:
//   [0..4096)        : scratch / stack slots / string pool cursor at slot 0
//   [4096..65536)    : string pool
//   [65536..66560)   : argv pointer array for execve
//   [66560..66592)   : envp array (empty)
//   [70000..70520)   : input frame buffer (8-byte u64 len + 64 * 4-byte i32)
//   [71000..71256)   : output frame buffer (64 bytes)
//   [72000..72512)   : saved triad record array (base values)
//   [73000..73128)   : saved expected chain fps (0..6)
//   [74000..74128)   : saved int pipe fds / child pid
//   [80000..524288)  : elf1 read buffer
//   [524288..968576) : elf2 read buffer

fn magic_gsf1() -> int = 1196639793;
fn chain_salt() -> int = 2048256;
fn frame_geo() -> int = 64;
fn frame_stride() -> int = 14;
fn mask31() -> int = 2147483647;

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

// --- Syscall helpers using built-in pure-GS intrinsics ---
effect(openat)
fn sys_open_ro(path:int) -> int = sys_openat(0 - 100, path, 0, 0);

// --- Pool builder ---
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
fn bp_put_cstr_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let s = rd_u64_le(b, 64) in
  let ch = ub(s, i) in
  ch == 0 ? 1 :
  let p = bp_put(b, ch) in (p & 0);

effect(mmap)
fn bp_put_cstr(b:int, s:int) -> int =
  let w = wr_u64_le(b, 64, s) in
  let r = iterate(bp_put_cstr_step, 4096, 0, b + (w & 0)) in
  b + (r & 0);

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
  let a = wr_u64_le(st, 24, cur2) in
  bp_set(st + (a & 0), st + cur2, 0);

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

// --- Static string builders ---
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
fn s_verifier_gs(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 110, 116, 101) in
  let p = bp_put4(p, 103, 114, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 47) in
  let p = bp_put4(p, 101, 50, 101, 45) in
  let p = bp_put4(p, 116, 114, 105, 97) in
  let p = bp_put4(p, 100, 47, 102, 114) in
  let p = bp_put4(p, 97, 109, 101, 95) in
  let p = bp_put4(p, 97, 98, 105, 95) in
  let p = bp_put4(p, 116, 114, 105, 97) in
  let p = bp_put4(p, 100, 95, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 105) in
  let p = bp_put4(p, 101, 114, 46, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

effect(mmap)
fn s_c_office(st:int) -> int =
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
fn s_c_green(st:int) -> int =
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
  let p = bp_put4(p, 46, 103, 115, 0) in
  pool_end(p);

effect(mmap)
fn s_c_slteshka(st:int) -> int =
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
fn s_activate_gs(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 115, 47, 103, 115) in
  let p = bp_put4(p, 45, 99, 97, 110) in
  let p = bp_put4(p, 111, 110, 47, 108) in
  let p = bp_put4(p, 111, 99, 97, 108) in
  let p = bp_put4(p, 45, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 101, 45, 112, 97) in
  let p = bp_put4(p, 114, 116, 115, 47) in
  let p = bp_put4(p, 103, 115, 95, 108) in
  let p = bp_put4(p, 111, 99, 97, 108) in
  let p = bp_put4(p, 95, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 101, 95, 112, 48) in
  let p = bp_put4(p, 49, 46, 103, 115) in
  let p = bp_put(p, 0) in
  pool_end(p);

effect(mmap)
fn s_tmp_elf(st:int, pid:int, idx:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in

  let p = bp_put4(p, 116, 118, 95, 48 + idx) in
  let p = bp_put(p, 95) in
  let p = bp_put_int(p, pid) in
  let p = bp_put4(p, 46, 101, 108, 102) in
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
fn s_geo_val(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 54, 52, 44, 48) in
  let p = bp_put4(p, 44, 48, 44, 48) in
  let p = bp_put4(p, 44, 48, 44, 48) in
  let p = bp_put4(p, 44, 48, 44, 48) in
  pool_end(p);

effect(mmap)
fn s_flag_rr(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 101) in
  let p = bp_put4(p, 103, 105, 111, 110) in
  let p = bp_put4(p, 45, 114, 101, 115) in
  let p = bp_put4(p, 117, 108, 116, 0) in
  pool_end(p);

effect(mmap)
fn s_m1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 49) in
  pool_end(p);
effect(mmap)
fn s_1(st:int) -> int = pool_end(bp_put(pool_begin(st), 49));
effect(mmap)
fn s_0(st:int) -> int = pool_end(bp_put(pool_begin(st), 48));

effect(mmap)
fn s_err(st:int, code:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 69, 50, 69, 95) in
  let p = bp_put4(p, 84, 82, 73, 65) in
  let p = bp_put4(p, 68, 95, 70, 65) in
  let p = bp_put4(p, 73, 76, 32, 99) in
  let p = bp_put4(p, 111, 100, 101, 61) in
  let p = bp_put_int(p, code) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_ok_hdr(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 69, 50, 69, 95) in
  let p = bp_put4(p, 84, 82, 73, 65) in
  let p = bp_put4(p, 68, 95, 86, 69) in
  let p = bp_put4(p, 82, 73, 70, 73) in
  let p = bp_put4(p, 69, 82, 95, 80) in
  let p = bp_put4(p, 65, 83, 83, 32) in
  let p = bp_put4(p, 100, 101, 116, 61) in
  let p = bp_put4(p, 50, 47, 50, 32) in
  let p = bp_put4(p, 122, 101, 114, 111) in
  let p = bp_put4(p, 95, 108, 105, 98) in
  let p = bp_put4(p, 99, 61, 49, 32) in
  let p = bp_put4(p, 111, 112, 49, 61) in
  let p = bp_put4(p, 49, 43, 49, 50) in
  let p = bp_put4(p, 32, 111, 112, 50) in
  let p = bp_put4(p, 61, 50, 43, 56) in
  let p = bp_put4(p, 32, 101, 108, 102) in
  let p = bp_put4(p, 95, 98, 121, 116) in
  let p = bp_put4(p, 101, 115, 61, 0) in
  pool_end(p);

effect(mmap)
fn s_kv_triad(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 32, 116, 114, 105) in
  let p = bp_put4(p, 97, 100, 95, 102) in
  let p = bp_put4(p, 112, 51, 49, 61) in
  pool_end(p);

effect(mmap)
fn s_kv_act(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 32, 97, 99, 116) in
  let p = bp_put4(p, 95, 102, 112, 51) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 61) in
  pool_end(p);

effect(mmap)
fn s_nl(st:int) -> int = pool_end(bp_put(pool_begin(st), 10));

// --- File helpers ---
effect(openat, read, close)
fn file_nonempty(st:int, path:int) -> int =
  let fd = sys_open_ro(path) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 71000, 16) in
  let c = sys_close(fd) in
  n > 0 ? 1 + (c & 0) : 0 + (c & 0);

effect(openat, read, close)
fn read_file_buf(path:int, buf:int, maxn:int) -> int =
  let fd = sys_open_ro(path) in
  fd < 0 ? (0 - 1) :
  let n = read_all(fd, buf, maxn, 0) in
  let c = sys_close(fd) in
  n + (c & 0);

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

// --- Compile verifier twice for DET=2/2 ---
effect(fork, execve, wait4, exit_group, mmap)
fn run_compile(st:int, comp:int, src:int, out_p:int) -> int =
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
  let a11 = wr_u64_le(st, 65624, s_geo_val(st)) in
  let a12 = wr_u64_le(st, 65632, s_flag_rr(st)) in
  let a13 = wr_u64_le(st, 65640, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(comp + z, st + 65536, st + 66560) in
    let ex = sys_exit(127 + (r & 0)) in
    ex
  ) : (
    let w = sys_wait4(pid, st + 74000, 0, 0) in
    let status = rd_u32_le(st, 74000) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

// --- Reference mix64 & commitments (exact mirror of verify-e2e-triad.py) ---
effect(pure) fn mix64(x:int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & mask31();

// Frame buffer word access at st + 70000 + 8 (skipping 8-byte u64 header)
effect(mmap)
fn fw_set(st:int, idx:int, val:int) -> int = wr_u32_le(st + 70008, idx * 4, val);
effect(mmap)
fn fw_get(st:int, idx:int) -> int = rd_i32_le(st + 70008, idx * 4);
effect(mmap)
fn out_get(st:int, idx:int) -> int = rd_i32_le(st + 71000, idx * 4);

effect(mmap)
fn zero_frame_it(acc:int, i:int, st:int) -> int =
  let w = fw_set(st, i, 0) in
  acc + (w & 0);

effect(mmap)
fn build_op1_base(st:int, magic:int) -> int =
  let h = wr_u64_le(st, 70000, frame_geo()) in
  let z = iterate(zero_frame_it, frame_geo(), 0, st + (h & 0)) in
  let h0 = fw_set(st, 0, magic) in
  let h1 = fw_set(st, 1, 1) in
  let h2 = fw_set(st, 2, 1) in
  let h3 = fw_set(st, 3, 3) in
  let h4 = fw_set(st, 4, chain_salt()) in
  let h5 = fw_set(st, 5, 1) in
  // Domain 0: office_2048 (id=1, count=2048)
  let b0 = 8 in
  let d0 = fw_set(st, b0 + 0, 1) + fw_set(st, b0 + 1, 2048) + fw_set(st, b0 + 2, 1) + fw_set(st, b0 + 3, 2) +
           fw_set(st, b0 + 4, 111001) + fw_set(st, b0 + 5, 111002) +
           fw_set(st, b0 + 6, 222001) + fw_set(st, b0 + 7, 222002) +
           fw_set(st, b0 + 8, 333001) + fw_set(st, b0 + 9, 333001) +
           fw_set(st, b0 + 10, 444001) + fw_set(st, b0 + 11, 444001) +
           fw_set(st, b0 + 12, 3) + fw_set(st, b0 + 13, 555001) in
  // Domain 1: greenchat_256 (id=2, count=256)
  let b1 = 22 in
  let d1 = fw_set(st, b1 + 0, 2) + fw_set(st, b1 + 1, 256) + fw_set(st, b1 + 2, 1) + fw_set(st, b1 + 3, 2) +
           fw_set(st, b1 + 4, 611001) + fw_set(st, b1 + 5, 611002) +
           fw_set(st, b1 + 6, 622001) + fw_set(st, b1 + 7, 622002) +
           fw_set(st, b1 + 8, 633001) + fw_set(st, b1 + 9, 633001) +
           fw_set(st, b1 + 10, 644001) + fw_set(st, b1 + 11, 644001) +
           fw_set(st, b1 + 12, 3) + fw_set(st, b1 + 13, 655001) in
  // Domain 2: slteshka_256 (id=3, count=256)
  let b2 = 36 in
  let d2 = fw_set(st, b2 + 0, 3) + fw_set(st, b2 + 1, 256) + fw_set(st, b2 + 2, 1) + fw_set(st, b2 + 3, 2) +
           fw_set(st, b2 + 4, 711001) + fw_set(st, b2 + 5, 711002) +
           fw_set(st, b2 + 6, 722001) + fw_set(st, b2 + 7, 722002) +
           fw_set(st, b2 + 8, 733001) + fw_set(st, b2 + 9, 733001) +
           fw_set(st, b2 + 10, 744001) + fw_set(st, b2 + 11, 744001) +
           fw_set(st, b2 + 12, 3) + fw_set(st, b2 + 13, 755001) in
  ((z & 0) + h0 + h1 + h2 + h3 + h4 + h5 + d0 + d1 + d2) & 0;

effect(mmap)
fn ref_domain_fp(st:int, d:int) -> int =
  let b = 8 + d * frame_stride() in
  let salt = fw_get(st, 4) in
  let h0 = mix64(fw_get(st, b + 0) * 1009 + fw_get(st, b + 1) * 37 + salt) in
  let h1 = mix64(h0 ^ (fw_get(st, b + 4) + fw_get(st, b + 5) * 7)) in
  let h2 = mix64(h1 ^ (fw_get(st, b + 6) ^ fw_get(st, b + 7))) in
  mix64(h2 ^ (fw_get(st, b + 8) * 13 + fw_get(st, b + 10) * 17)) & mask31();

effect(mmap)
fn ref_triad_fp_save(st:int) -> int =
  let salt = fw_get(st, 4) in
  let ds0 = ref_domain_fp(st, 0) in
  let ds1 = ref_domain_fp(st, 1) in
  let ds2 = ref_domain_fp(st, 2) in
  let sfp = mix64(mix64(mix64(salt ^ (fw_get(st, 8 + 8) * 31 + 97)) ^ (fw_get(st, 22 + 8) * 31 + 194)) ^ (fw_get(st, 36 + 8) * 31 + 291)) & mask31() in
  let mfp = mix64(mix64(mix64(salt ^ (fw_get(st, 8 + 6) ^ (fw_get(st, 8 + 7) * 5))) ^ (fw_get(st, 22 + 6) ^ (fw_get(st, 22 + 7) * 5))) ^ (fw_get(st, 36 + 6) ^ (fw_get(st, 36 + 7) * 5))) & mask31() in
  let hfp = mix64(mix64(mix64(salt ^ (fw_get(st, 8 + 10) * 41 + fw_get(st, 8 + 2) * 7 + fw_get(st, 8 + 3) * 11)) ^ (fw_get(st, 22 + 10) * 41 + fw_get(st, 22 + 2) * 7 + fw_get(st, 22 + 3) * 11)) ^ (fw_get(st, 36 + 10) * 41 + fw_get(st, 36 + 2) * 7 + fw_get(st, 36 + 3) * 11)) & mask31() in
  let c0 = mix64(ds0 ^ (ds1 * 7 + ds2 * 13)) in
  let c1 = mix64(c0 ^ (sfp * 17 + mfp * 19)) in
  let rcpt = mix64(c1 ^ (hfp * 23 + salt)) & mask31() in
  let w0 = wr_u32_le(st + 73000, 0, rcpt) in
  let w1 = wr_u32_le(st + 73000, 4, ds0) in
  let w2 = wr_u32_le(st + 73000, 8, ds1) in
  let w3 = wr_u32_le(st + 73000, 12, ds2) in
  let w4 = wr_u32_le(st + 73000, 16, sfp) in
  let w5 = wr_u32_le(st + 73000, 20, mfp) in
  let w6 = wr_u32_le(st + 73000, 24, hfp) in
  rcpt + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);

effect(mmap)
fn build_op2_base(st:int, op_kind:int, state_code:int) -> int =
  let h = wr_u64_le(st, 70000, frame_geo()) in
  let z = iterate(zero_frame_it, frame_geo(), 0, st + (h & 0)) in
  let tfp = rd_u32_le(st + 73000, 0) in
  let d0 = rd_u32_le(st + 73000, 4) in
  let d1 = rd_u32_le(st + 73000, 8) in
  let d2 = rd_u32_le(st + 73000, 12) in
  let w = fw_set(st, 0, magic_gsf1()) + fw_set(st, 1, 1) + fw_set(st, 2, 2) + fw_set(st, 3, 3) +
          fw_set(st, 4, chain_salt()) + fw_set(st, 5, 2) + fw_set(st, 6, op_kind) + fw_set(st, 7, state_code) +
          fw_set(st, 8, tfp) + fw_set(st, 9, tfp) +
          fw_set(st, 10, 987654321) + fw_set(st, 11, 987654321) +
          fw_set(st, 12, 1) + fw_set(st, 13, 1) + fw_set(st, 14, 31) +
          fw_set(st, 15, d0) + fw_set(st, 16, d1) + fw_set(st, 17, d2) +
          fw_set(st, 18, 123456) + fw_set(st, 19, 654321) in
  ((z & 0) + w) & 0;

effect(mmap)
fn ref_act_commit(st:int) -> int =
  let a0 = mix64(fw_get(st, 8) ^ (fw_get(st, 10) * 7 + fw_get(st, 6) * 13 + fw_get(st, 4))) in
  let a1 = mix64(a0 ^ (fw_get(st, 15) * 17 + fw_get(st, 16) * 19 + fw_get(st, 17) * 23)) in
  mix64(a1 ^ (fw_get(st, 18) * 29 + fw_get(st, 19) * 31)) & mask31();

// --- Invoke triad verifier ELF via temp files + fork + execve + wait4 ---
effect(mmap)
fn s_tmp_io(st:int, ch:int, pid:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 116, 118, ch, 95) in
  let p = bp_put_int(p, pid) in
  pool_end(p);

effect(openat, dup2, fork, execve, wait4, read, write, close, unlink, getpid, exit_group, mmap)
fn call_frame(st:int, elf_p:int) -> int =
  let mypid = sys_getpid() in
  let fin_p = s_tmp_io(st, 105, mypid) in
  let fout_p = s_tmp_io(st, 111, mypid) in
  let wfd = sys_openat(0 - 100, fin_p, 577, 384) in
  wfd < 0 ? (0 - 1) :
  let wr = write_all(wfd, st + 70000, 264) in
  let c0 = sys_close(wfd + (wr & 0)) in
  wr < 0 ? (let u = sys_unlink(fin_p + (c0 & 0)) in (0 - 1) + (u & 0)) :
  let a0 = wr_u64_le(st, 65536, elf_p) in
  let a1 = wr_u64_le(st, 65544, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + e0 + c0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (let u = sys_unlink(fin_p) in (0 - 1) + (u & 0)) :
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
    let w = sys_wait4(pid, st + 74000, 0, 0) in
    let rfd = sys_openat(0 - 100, fout_p + (w & 0), 0, 0) in
    let rn = rfd >= 0 ? read_all(rfd, st + 71000, 56, 0) : (0 - 1) in
    let c3 = rfd >= 0 ? sys_close(rfd + (rn & 0)) : 0 in
    let u1 = sys_unlink(fin_p + (c3 & 0)) in
    let u2 = sys_unlink(fout_p + (u1 & 0)) in
    (w < 0 || rn < 56) ? (0 - 1) + (u2 & 0) : 0 + (u2 & 0)
  );

effect(mmap, openat, read, write, close, fork, execve, wait4, getpid)
fn check_op1_neg(st:int, elf_p:int, idx:int, val:int, expected_rc:int) -> int =
  let b = build_op1_base(st, magic_gsf1()) in
  let m = fw_set(st, idx, val) in
  let c = call_frame(st + ((b + m) & 0), elf_p) in
  (c == 0 && out_get(st, 1) == expected_rc) ? 1 : 0;

effect(mmap, openat, read, write, close, fork, execve, wait4, getpid)
fn check_op1_swap(st:int, elf_p:int) -> int =
  let b = build_op1_base(st, magic_gsf1()) in
  let m = fw_set(st, 8, 2) + fw_set(st, 22, 1) in
  let c = call_frame(st + ((b + m) & 0), elf_p) in
  (c == 0 && out_get(st, 1) == 2) ? 1 : 0;

effect(mmap, openat, read, write, close, fork, execve, wait4, getpid)
fn check_op2_neg(st:int, elf_p:int, idx:int, val:int, expected_rc:int) -> int =
  let b = build_op2_base(st, 1, 1) in
  let m = fw_set(st, idx, val) in
  let c = call_frame(st + ((b + m) & 0), elf_p) in
  (c == 0 && out_get(st, 1) == expected_rc) ? 1 : 0;

effect(openat, read, write, close, mmap)
fn fail_clean(st:int, e1:int, e2:int, code:int) -> int =
  let u1 = e1 != 0 ? sys_unlink(e1) : 0 in
  let u2 = e2 != 0 ? sys_unlink(e2) : 0 in
  let w = print_err(s_err(st, code)) in
  1 + ((u1 + u2 + w) & 0);

effect(fs_ro, fs_rw, time, mem, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main() -> int =
  let st = sys_mmap_rw(1048576) in
  let pr = pool_reset(st) in
  let comp = s_compiler(st + (pr & 0)) in
  let vgs = s_verifier_gs(st) in
  // 1. Static contract presence checks
  let ok_static = file_nonempty(st, comp) & file_nonempty(st, vgs) &
                  file_nonempty(st, s_c_office(st)) & file_nonempty(st, s_c_green(st)) &
                  file_nonempty(st, s_c_slteshka(st)) & file_nonempty(st, s_activate_gs(st)) in
  ok_static == 0 ? fail_clean(st, 0, 0, 1) :
  // 2. Deterministic compile (DET=2/2)
  let pid = sys_getpid() in
  let e1 = s_tmp_elf(st, pid, 1) in
  let e2 = s_tmp_elf(st, pid, 2) in
  let rc1 = run_compile(st, comp, vgs, e1) in
  rc1 != 0 ? fail_clean(st, e1, e2, 2) :
  let rc2 = run_compile(st, comp, vgs, e2) in
  rc2 != 0 ? fail_clean(st, e1, e2, 3) :
  let n1 = read_file_buf(e1, st + 80000, 440000) in
  let n2 = read_file_buf(e2, st + 524288, 440000) in
  (n1 <= 0 || n1 != n2) ? fail_clean(st, e1, e2, 4) :
  buf_eq(st, st + 80000, st + 524288, n1) == 0 ? fail_clean(st, e1, e2, 5) :
  // 3. Zero-libc ELF64 check
  check_zero_libc_elf(st, st + 80000, n1) == 0 ? fail_clean(st, e1, e2, 6) :
  // 4. op==1 positive + reference match
  let b1 = build_op1_base(st, magic_gsf1()) in
  let tfp = ref_triad_fp_save(st + (b1 & 0)) in
  let c1 = call_frame(st + (tfp & 0), e1) in
  (c1 != 0 || out_get(st, 0) != magic_gsf1() || out_get(st, 1) != 0 ||
   out_get(st, 2) != 10 || out_get(st, 4) != 3 || out_get(st, 5) != 2560 ||
   out_get(st, 3) != out_get(st, 13) ||
   out_get(st, 3) != rd_u32_le(st + 73000, 0) ||
   out_get(st, 6) != rd_u32_le(st + 73000, 4) ||
   out_get(st, 7) != rd_u32_le(st + 73000, 8) ||
   out_get(st, 8) != rd_u32_le(st + 73000, 12) ||
   out_get(st, 9) != rd_u32_le(st + 73000, 16) ||
   out_get(st, 10) != rd_u32_le(st + 73000, 20) ||
   out_get(st, 11) != rd_u32_le(st + 73000, 24)) ? fail_clean(st, e1, e2, 10) :
  // 5. All 12 op==1 negatives (rc=1..9)
  let ok_op1n =
    check_op1_neg(st, e1, 0, 12345, 1) &
    check_op1_neg(st, e1, 1, 2, 1) &
    check_op1_neg(st, e1, 3, 2, 1) &
    check_op1_swap(st, e1) &
    check_op1_neg(st, e1, 9, 2047, 3) &
    check_op1_neg(st, e1, 29, 622001, 4) &
    check_op1_neg(st, e1, 45, 733000, 5) &
    check_op1_neg(st, e1, 11, 1, 6) &
    check_op1_neg(st, e1, 13, 111001, 6) &
    check_op1_neg(st, e1, 34, 2, 7) &
    check_op1_neg(st, e1, 47, 744000, 8) &
    check_op1_neg(st, e1, 26, 111001, 9) in
  ok_op1n == 0 ? fail_clean(st, e1, e2, 11) :
  // 6. op==2 positive activate + rollback
  let ba = build_op2_base(st, 1, 1) in
  let exp_act = ref_act_commit(st + (ba & 0)) in
  let ca = call_frame(st + (exp_act & 0), e1) in
  (ca != 0 || out_get(st, 1) != 0 || out_get(st, 3) != exp_act) ? fail_clean(st, e1, e2, 20) :
  let br = build_op2_base(st, 2, 2) in
  let exp_rb = ref_act_commit(st + (br & 0)) in
  let cr = call_frame(st + (exp_rb & 0), e1) in
  (cr != 0 || out_get(st, 1) != 0 || out_get(st, 3) != exp_rb) ? fail_clean(st, e1, e2, 21) :
  // 7. All 8 op==2 negatives (rc=11..18)
  let ok_op2n =
    check_op2_neg(st, e1, 5, 1, 11) &
    check_op2_neg(st, e1, 7, 2, 12) &
    check_op2_neg(st, e1, 9, tfp ^ 1, 13) &
    check_op2_neg(st, e1, 11, 987654320, 14) &
    check_op2_neg(st, e1, 13, 0, 15) &
    check_op2_neg(st, e1, 14, 15, 16) &
    check_op2_neg(st, e1, 16, 0, 17) &
    check_op2_neg(st, e1, 12, 0, 18) in
  ok_op2n == 0 ? fail_clean(st, e1, e2, 22) :
  // 8. Clean up & emit PASS summary
  let u1 = sys_unlink(e1) in
  let u2 = sys_unlink(e2) in
  let w1 = print_str(s_ok_hdr(st)) in
  let w2 = print_int(st, n1) in
  let w3 = print_str(s_kv_triad(st)) in
  let w4 = print_int(st, tfp) in
  let w5 = print_str(s_kv_act(st)) in
  let w6 = print_int(st, exp_act) in
  let w7 = print_str(s_nl(st)) in
  0 + ((u1 + u2 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
