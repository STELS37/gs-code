/// Module: gs_verify_io_common — shared little-endian buffer read/write and verification I/O helpers.
/// Contract: low-level byte/word accessors operate strictly on caller-owned buffer handles and explicit offsets.
/// Safety: callers must ensure buffer capacity covers offset+width; pure helpers perform no heap allocation or I/O.

// tools/gs-canon/gs_verify_io_common.gs — Canonical shared I/O, ELF64, pool, and
// CLI flag helpers imported by gs_verify_domain_e2e.gs, gs_verify_e2e_triad.gs,
// and gs_verify_phase1_and_ui.gs.
import "std/slice.gs";

/// gs_verify_io_common: ub (p, o) -> int = buf_byte(p, o) & 255;.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
/// gs_verify_io_common: wr b (p, o, v) -> int = buf_set_byte(p, o, v & 255);.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn wr_b(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255);
/// gs_verify_io_common: wr u32 le (base, off, v) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn wr_u32_le(base:int, off:int, v:int) -> int =
  let a = wr_b(base, off, v) in
  let b = wr_b(base, off + 1, v >> 8) in
  let c = wr_b(base, off + 2, v >> 16) in
  let d = wr_b(base, off + 3, v >> 24) in
  (a + b + c + d) & 0;
/// gs_verify_io_common: rd u32 le (base, off) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn rd_u32_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8) | (ub(base, off + 2) << 16) | (ub(base, off + 3) << 24);
/// gs_verify_io_common: rd u16 le (base, off) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn rd_u16_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8);
/// gs_verify_io_common: rd u64 le (base, off) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn rd_u64_le(base:int, off:int) -> int =
  rd_u32_le(base, off) | (rd_u32_le(base, off + 4) << 32);
/// gs_verify_io_common: sys open ro (path) -> int = sys_openat(0 - 100, path, 655360, 0);.
effect(openat) fn sys_open_ro(path:int) -> int = sys_openat(0 - 100, path, 655360, 0);
/// gs_verify_io_common: pool reset (st) -> int = wr_u64_le(st, 0, 4096);.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn pool_reset(st:int) -> int = wr_u64_le(st, 0, 4096);
/// gs_verify_io_common: bp set (st, base, pos) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn bp_set(st:int, base:int, pos:int) -> int =
  let a = wr_u64_le(st, 8, base) in
  let b = wr_u64_le(st, 16, pos) in
  st + ((a + b) & 0);
/// gs_verify_io_common: bp put (b, ch) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn bp_put(b:int, ch:int) -> int =
  let base = rd_u64_le(b, 8) in
  let pos = rd_u64_le(b, 16) in
  let w = wr_b(base, pos, ch) in
  let u = wr_u64_le(b, 16, pos + 1) in
  b + ((w + u) & 0);
/// gs_verify_io_common: bp put4 (b, c0, c1, c2, ...) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn bp_put4(b:int, c0:int, c1:int, c2:int, c3:int) -> int =
  bp_put(bp_put(bp_put(bp_put(b, c0), c1), c2), c3);
/// gs_verify_io_common: bp int div step (v, i, b) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn bp_int_div_step(v:int, i:int, b:int) -> int =
  v <= 0 ? 0 :
  let q = v / 10 in
  let r = v - q * 10 in
  let w1 = wr_b(b, 80 + i, 48 + r) in
  let w2 = wr_u64_le(b, 112, i + 1) in
  q + ((w1 + w2) & 0);
/// gs_verify_io_common: bp int emit step (acc, i, b) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn bp_int_emit_step(acc:int, i:int, b:int) -> int =
  let cnt = rd_u64_le(b, 112) in
  i >= cnt ? acc :
  let ch = ub(b, 80 + (cnt - 1 - i)) in
  let p = bp_put(b, ch) in
  acc + (p & 0);
/// gs_verify_io_common: bp put int rev (b, v) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn bp_put_int_rev(b:int, v:int) -> int =
  v == 0 ? bp_put(b, 48) :
  let w0 = wr_u64_le(b, 112, 0) in
  let r1 = iterate(bp_int_div_step, 20, v, b + (w0 & 0)) in
  let r2 = iterate(bp_int_emit_step, 20, 0, b + (r1 & 0)) in
  b + (r2 & 0);
/// gs_verify_io_common: bp put int (b, v) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn bp_put_int(b:int, v:int) -> int =
  v < 0 ? bp_put_int_rev(bp_put(b, 45), 0 - v) : bp_put_int_rev(b, v);
/// gs_verify_io_common: pool end (b) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn pool_end(b:int) -> int =
  let start = rd_u64_le(b, 24) in
  let pos = rd_u64_le(b, 16) in
  let w = wr_b(b + start, pos, 0) in
  let next = (start + pos + 8) & (0 - 8) in
  let u = wr_u64_le(b, 0, next) in
  b + start + ((w + u) & 0);
/// gs_verify_io_common: write chunk (fd, buf, len) -> int =.
effect(write) fn write_chunk(fd:int, buf:int, len:int) -> int =
  len <= 0 ? 0 :
  let n = sys_write(fd, buf, len) in
  n <= 0 ? (0 - 1) : n;
/// gs_verify_io_common: write all (fd, buf, len) -> int =.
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
/// gs_verify_io_common: read once (fd, buf, rem) -> int =.
effect(read) fn read_once(fd:int, buf:int, rem:int) -> int =
  rem <= 0 ? 0 :
  let n = sys_read(fd, buf, rem) in
  n <= 0 ? 0 : n;
/// gs_verify_io_common: read all (fd, buf, maxn, got) -> int =.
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
/// gs_verify_io_common: print str (s) -> int = write_all(1, s, bslice_cstr_len(s + 0, 65536));.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn print_str(s:int) -> int = write_all(1, s, bslice_cstr_len(s + 0, 65536));
/// gs_verify_io_common: print err (s) -> int = write_all(2, s, bslice_cstr_len(s + 0, 65536));.
fn print_err(s:int) -> int = write_all(2, s, bslice_cstr_len(s + 0, 65536));
/// gs_verify_io_common: read file buf (path, buf, maxn) -> int =.
effect(read) fn read_file_buf(path:int, buf:int, maxn:int) -> int =
  let fd = sys_open_ro(path) in
  fd < 0 ? (0 - 1) :
  let n = read_all(fd, buf, maxn, 0) in
  let c = sys_close(fd) in
  n + (c & 0);
/// gs_verify_io_common: s flag det (st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn s_flag_det(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 101) in
  let p = bp_put4(p, 116, 45, 99, 111) in
  let p = bp_put4(p, 109, 112, 105, 108) in
  let p = bp_put(p, 101) in
  pool_end(p);
/// gs_verify_io_common: s flag reg (st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn s_flag_reg(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 101) in
  let p = bp_put4(p, 103, 105, 111, 110) in
  let p = bp_put(p, 115) in
  pool_end(p);
/// gs_verify_io_common: s flag sca (st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn s_flag_sca(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 99) in
  let p = bp_put4(p, 97, 108, 97, 114) in
  let p = bp_put(p, 115) in
  pool_end(p);
/// gs_verify_io_common: ph bad it (acc, i, st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn ph_bad_it(acc:int, i:int, st:int) -> int =
  let base = rd_u64_le(st, 32) in
  let phoff = rd_u64_le(st, 40) in
  let phent = rd_u64_le(st, 48) in
  let pt = rd_u32_le(base, phoff + i * phent) in
  (pt == 2 || pt == 3 || pt == 5) ? (acc + (wr_u64_le(st, 56, 1) & 0)) : acc;
/// gs_verify_io_common: check zero libc elf (st, buf, len) -> int =.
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

/// gs_verify_io_common: buf eq it (acc, i, st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn buf_eq_it(acc:int, i:int, st:int) -> int =
  rd_u64_le(st, 48) == 0 ? acc :
  let b1 = rd_u64_le(st, 32) in
  let b2 = rd_u64_le(st, 40) in
  ub(b1, i) == ub(b2, i) ? acc :
  let w = wr_u64_le(st, 48, 0) in
  acc + (w & 0);

/// gs_verify_io_common: find sub (st, hay, hlen, pat, ...) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn find_sub(st:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  (plen <= 0 || plen > hlen) ? (0 - 1) :
  let a = wr_u64_le(st, 136, hay) in
  let b = wr_u64_le(st, 144, pat) in
  let c = wr_u64_le(st, 152, plen) in
  let d = wr_u64_le(st, 160, hlen) in
  iterate(find_sub_it, hlen, 0 - 1, st + ((a + b + c + d) & 0));

/// gs_verify_io_common: find sub it (acc, i, st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn find_sub_it(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64_le(st, 136) in
  let pat = rd_u64_le(st, 144) in
  let plen = rd_u64_le(st, 152) in
  let hlen = rd_u64_le(st, 160) in
  i + plen > hlen ? (0 - 1) :
  (ub(hay, i) != ub(pat, 0) ? (0 - 1) :
  (match_at(st, hay + i, pat, plen) == 1 ? i : (0 - 1)));

/// gs_verify_io_common: fw set (st, idx, val) -> int = wr_u32_le(st + 70008, idx * 4, val);.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn fw_set(st:int, idx:int, val:int) -> int = wr_u32_le(st + 70008, idx * 4, val);

/// gs_verify_io_common: magic gsf1 -> int = 1196639793;.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn magic_gsf1() -> int = 1196639793;

/// gs_verify_io_common: mask31 -> int = 2147483647;.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn mask31() -> int = 2147483647;

/// gs_verify_io_common: match at (st, hay, pat, plen) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn match_at(st:int, hay:int, pat:int, plen:int) -> int =
  let a = wr_u64_le(st, 120, hay) in
  let b = wr_u64_le(st, 128, pat) in
  let r = iterate(match_at_it, plen, 0, st + ((a + b) & 0)) in
  r == 0 ? 1 : 0;

/// gs_verify_io_common: match at it (acc, i, st) -> int =.
/// Effect/Safety: reads caller-owned buffer memory without allocation; caller must keep offset in bounds.
fn match_at_it(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let hay = rd_u64_le(st, 120) in
  let pat = rd_u64_le(st, 128) in
  ub(hay, i) == ub(pat, i) ? 0 : 1;

/// gs_verify_io_common: print int (st, v) -> int =.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn print_int(st:int, v:int) -> int =
  let s = pool_end(bp_put_int(pool_begin(st), v)) in
  print_str(s);

/// gs_verify_io_common: rd i32 le (base, off) -> int =.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn rd_i32_le(base:int, off:int) -> int =
  let u = rd_u32_le(base, off) in
  u >= 2147483648 ? u - 4294967296 : u;

/// gs_verify_io_common: s flag geo (st) -> int =.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn s_flag_geo(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 103, 101) in
  let p = bp_put(p, 111) in
  pool_end(p);

/// gs_verify_io_common: s flag ord (st) -> int =.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn s_flag_ord(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 111, 114) in
  let p = bp_put4(p, 100, 105, 110, 97) in
  let p = bp_put(p, 108) in
  pool_end(p);

/// gs_verify_io_common: s m1 (st) -> int =.
/// Effect/Safety: pure deterministic computation with no heap allocation or external I/O.
fn s_m1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 49) in
  pool_end(p);

/// gs_verify_io_common: zero frame it (acc, i, st) -> int =.
fn zero_frame_it(acc:int, i:int, st:int) -> int =
  let w = fw_set(st, i, 0) in
  acc + (w & 0);

/// gs_verify_io_common: s compiler (st) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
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

/// gs_verify_io_common: pool begin (st) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn pool_begin(st:int) -> int =
  let cur = rd_u64_le(st, 0) in
  let cur2 = cur < 4096 ? 4096 : cur in
  let cur3 = cur2 > 56000 ? 4096 : cur2 in
  let a = wr_u64_le(st, 24, cur3) in
  bp_set(st + (a & 0), st + cur3, 0);

/// gs_verify_io_common: buf eq (st, buf1, buf2, len) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn buf_eq(st:int, buf1:int, buf2:int, len:int) -> int =
  let a = wr_u64_le(st, 32, buf1) in
  let b = wr_u64_le(st, 40, buf2) in
  let c = wr_u64_le(st, 48, 1) in
  let r = iterate(buf_eq_it, len, 0, st + ((a + b + c) & 0)) in
  rd_u64_le(st + (r & 0), 48);

/// gs_verify_io_common: wr u64 le (base, off, v) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn wr_u64_le(base:int, off:int, v:int) -> int =
  let a = wr_u32_le(base, off, v) in
  let b = wr_u32_le(base, off + 4, v >> 32) in
  (a + b) & 0;

/// gs_verify_io_common: s 0 (st) -> int =.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn s_0(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 48) in
  pool_end(p);

/// gs_verify_io_common: s nl (st) -> int = pool_end(bp_put(pool_begin(st), 10));.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn s_nl(st:int) -> int = pool_end(bp_put(pool_begin(st), 10));

/// gs_verify_io_common: file exists nonempty (p, st) -> int =.
effect(openat, read) fn file_exists_nonempty(p:int, st:int) -> int =
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 8192, 64) in
  let c = sys_close(fd) in
  ((c & 0) + (n > 0 ? 1 : 0));

/// gs_verify_io_common: s c slt [effect(mmap)] (st) -> int =.
effect(mmap) fn s_c_slt(st:int) -> int =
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

/// gs_verify_io_common: s c o2048 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_c_o2048(st:int) -> int =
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
