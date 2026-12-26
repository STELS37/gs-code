// tools/gs-canon/gs_verify_phase1_and_ui.gs
// Pure-GS zero-libc unified verifier for Batch 3 CI gates:
//   - phase1-ir-cli : std/ir_core.gs + std/gs_cli_router.gs (DET=2/2, zero-libc, 7/7 fail-closed negs)
//   - session-loop  : std/session_loop.gs + examples/interactive-session-ui (DET=2/2, zero-libc, 5/5 proto negs)
//   - all (default) : runs both gates
// Memory layout on mmap base `st` (4 MiB):
//   [0..4095]          scratch/vars (pool cursor at [0])
//   [4096..65535]      string pool
//   [65536..66559]     argv/envp
//   [66560..66687]     wait4 status & small IO
//   [66688..100000]    input/output buffers
//   [100000..499999]   source buffer 1 (up to 400 KB)
//   [500000..899999]   source buffer 2 (up to 400 KB)
//   [900000..1599999]  combined source buffer (up to 700 KB)
//   [1600000..2299999] ELF read buffer 1 (up to 700 KB)
//   [2300000..2999999] ELF read buffer 2 (up to 700 KB)

fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
fn wr_b(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255);

fn wr_u32_le(base:int, off:int, v:int) -> int =
  let a = wr_b(base, off, v) in
  let b = wr_b(base, off + 1, v >> 8) in
  let c = wr_b(base, off + 2, v >> 16) in
  let d = wr_b(base, off + 3, v >> 24) in
  (a + b + c + d) & 0;

fn rd_u32_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8) | (ub(base, off + 2) << 16) | (ub(base, off + 3) << 24);

fn rd_u16_le(base:int, off:int) -> int =
  ub(base, off) | (ub(base, off + 1) << 8);

fn wr_u64_le(base:int, off:int, v:int) -> int =
  let lo = wr_u32_le(base, off, v & 4294967295) in
  let hi = wr_u32_le(base, off + 4, (v >> 32) & 4294967295) in
  (lo + hi) & 0;

fn rd_u64_le(base:int, off:int) -> int =
  rd_u32_le(base, off) | (rd_u32_le(base, off + 4) << 32);

fn sys_open_ro(path:int) -> int = sys_openat(0 - 100, path, 0, 0);
fn sys_open_trunc(path:int) -> int = sys_openat(0 - 100, path, 577, 420);

fn pool_reset(st:int) -> int = wr_u64_le(st, 0, 4096);
fn bp_set(st:int, base:int, pos:int) -> int =
  let a = wr_u64_le(st, 8, base) in
  let b = wr_u64_le(st, 16, pos) in
  st + ((a + b) & 0);
fn bp_put(b:int, ch:int) -> int =
  let base = rd_u64_le(b, 8) in
  let pos = rd_u64_le(b, 16) in
  let w = wr_b(base, pos, ch) in
  let u = wr_u64_le(b, 16, pos + 1) in
  b + ((w + u) & 0);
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

fn pool_begin(st:int) -> int =
  let cur = rd_u64_le(st, 0) in
  let cur2 = cur < 4096 ? 4096 : cur in
  let cur3 = cur2 > 56000 ? 4096 : cur2 in
  let a = wr_u64_le(st, 24, cur3) in
  bp_set(st + (a & 0), st + cur3, 0);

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

effect(write)
fn print_str(s:int) -> int = write_all(1, s, cstr_len(s, 0));

effect(write)
fn print_err(s:int) -> int = write_all(2, s, cstr_len(s, 0));

effect(openat, read, close)
fn read_file_buf(path:int, buf:int, maxn:int) -> int =
  let fd = sys_open_ro(path) in
  fd < 0 ? (0 - 1) :
  let n = read_all(fd, buf, maxn, 0) in
  let c = sys_close(fd) in
  n + (c & 0);

effect(openat, write, close)
fn write_file_buf(path:int, buf:int, len:int) -> int =
  let fd = sys_open_trunc(path) in
  fd < 0 ? (0 - 1) :
  let w = write_all(fd, buf, len) in
  let c = sys_close(fd) in
  (w < 0 || c < 0) ? (0 - 1) : 0;

fn copy_it(acc:int, i:int, st:int) -> int =
  let dst = rd_u64_le(st, 32) in
  let src = rd_u64_le(st, 40) in
  acc + (wr_b(dst, i, ub(src, i)) & 0);

fn copy_bytes(st:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  let a = wr_u64_le(st, 32, dst) in
  let b = wr_u64_le(st, 40, src) in
  iterate(copy_it, len, 0, st + ((a + b) & 0)) & 0;

fn buf_eq_it(acc:int, i:int, st:int) -> int =
  rd_u64_le(st, 48) == 0 ? acc :
  let b1 = rd_u64_le(st, 32) in
  let b2 = rd_u64_le(st, 40) in
  ub(b1, i) == ub(b2, i) ? acc :
  let w = wr_u64_le(st, 48, 0) in
  acc + (w & 0);

fn buf_eq(st:int, buf1:int, buf2:int, len:int) -> int =
  let a = wr_u64_le(st, 32, buf1) in
  let b = wr_u64_le(st, 40, buf2) in
  let c = wr_u64_le(st, 48, 1) in
  let r = iterate(buf_eq_it, len, 0, st + ((a + b + c) & 0)) in
  rd_u64_le(st + (r & 0), 48);

fn match_at_it(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let hay = rd_u64_le(st, 120) in
  let pat = rd_u64_le(st, 128) in
  ub(hay, i) == ub(pat, i) ? 0 : 1;

fn match_at(st:int, hay:int, pat:int, plen:int) -> int =
  let a = wr_u64_le(st, 120, hay) in
  let b = wr_u64_le(st, 128, pat) in
  let r = iterate(match_at_it, plen, 0, st + ((a + b) & 0)) in
  r == 0 ? 1 : 0;

fn find_sub_it(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64_le(st, 136) in
  let pat = rd_u64_le(st, 144) in
  let plen = rd_u64_le(st, 152) in
  let hlen = rd_u64_le(st, 160) in
  i + plen > hlen ? (0 - 1) :
  (ub(hay, i) != ub(pat, 0) ? (0 - 1) :
  (match_at(st, hay + i, pat, plen) == 1 ? i : (0 - 1)));

fn find_sub(st:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  (plen <= 0 || plen > hlen) ? (0 - 1) :
  let a = wr_u64_le(st, 136, hay) in
  let b = wr_u64_le(st, 144, pat) in
  let c = wr_u64_le(st, 152, plen) in
  let d = wr_u64_le(st, 160, hlen) in
  iterate(find_sub_it, hlen, 0 - 1, st + ((a + b + c + d) & 0));

fn ph_bad_it(acc:int, i:int, st:int) -> int =
  let base = rd_u64_le(st, 32) in
  let phoff = rd_u64_le(st, 40) in
  let phent = rd_u64_le(st, 48) in
  let pt = rd_u32_le(base, phoff + i * phent) in
  (pt == 2 || pt == 3 || pt == 5) ? (acc + (wr_u64_le(st, 56, 1) & 0)) : acc;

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

fn s_compiler(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 47, 98, 111) in
  let p = bp_put4(p, 111, 116, 115, 116) in
  let p = bp_put4(p, 114, 97, 112, 47) in
  let p = bp_put4(p, 103, 115, 45, 115) in
  let p = bp_put4(p, 101, 101, 100, 46) in
  let p = bp_put4(p, 120, 56, 54, 95) in
  let p = bp_put4(p, 54, 52, 46, 101) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 102) in
  pool_end(p);

fn s_flag_det(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 101) in
  let p = bp_put4(p, 116, 45, 99, 111) in
  let p = bp_put4(p, 109, 112, 105, 108) in
  let p = bp_put(p, 101) in
  pool_end(p);

fn s_flag_cli(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 108) in
  let p = bp_put(p, 105) in
  pool_end(p);

fn s_flag_noiso(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 110, 111) in
  let p = bp_put4(p, 45, 105, 115, 111) in
  let p = bp_put4(p, 108, 97, 116, 101) in
  pool_end(p);

fn s_flag_reg(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 101) in
  let p = bp_put4(p, 103, 105, 111, 110) in
  let p = bp_put(p, 115) in
  pool_end(p);

fn s_flag_sca(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 99) in
  let p = bp_put4(p, 97, 108, 97, 114) in
  let p = bp_put(p, 115) in
  pool_end(p);

fn s_0(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 48) in
  pool_end(p);

fn s_ir_core(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 116, 100, 47) in
  let p = bp_put4(p, 105, 114, 95, 99) in
  let p = bp_put4(p, 111, 114, 101, 46) in
  let p = bp_put(p, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

fn s_cli_router(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 116, 100, 47) in
  let p = bp_put4(p, 103, 115, 95, 99) in
  let p = bp_put4(p, 108, 105, 95, 114) in
  let p = bp_put4(p, 111, 117, 116, 101) in
  let p = bp_put4(p, 114, 46, 103, 115) in
  pool_end(p);

fn s_sloop(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 116, 100, 47) in
  let p = bp_put4(p, 115, 101, 115, 115) in
  let p = bp_put4(p, 105, 111, 110, 95) in
  let p = bp_put4(p, 108, 111, 111, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put(p, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

fn s_manifest(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 116, 100, 47) in
  let p = bp_put4(p, 109, 97, 110, 105) in
  let p = bp_put4(p, 102, 101, 115, 116) in
  let p = bp_put4(p, 46, 116, 115, 118) in
  pool_end(p);

fn s_ui_core(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 101, 120, 97, 109) in
  let p = bp_put4(p, 112, 108, 101, 115) in
  let p = bp_put4(p, 47, 105, 110, 116) in
  let p = bp_put4(p, 101, 114, 97, 99) in
  let p = bp_put4(p, 116, 105, 118, 101) in
  let p = bp_put4(p, 45, 115, 101, 115) in
  let p = bp_put4(p, 115, 105, 111, 110) in
  let p = bp_put4(p, 45, 117, 105, 47) in
  let p = bp_put4(p, 117, 105, 95, 99) in
  let p = bp_put4(p, 111, 114, 101, 46) in
  let p = bp_put(p, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

fn s_ui_sess(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 101, 120, 97, 109) in
  let p = bp_put4(p, 112, 108, 101, 115) in
  let p = bp_put4(p, 47, 105, 110, 116) in
  let p = bp_put4(p, 101, 114, 97, 99) in
  let p = bp_put4(p, 116, 105, 118, 101) in
  let p = bp_put4(p, 45, 115, 101, 115) in
  let p = bp_put4(p, 115, 105, 111, 110) in
  let p = bp_put4(p, 45, 117, 105, 47) in
  let p = bp_put4(p, 117, 105, 95, 115) in
  let p = bp_put4(p, 101, 115, 115, 105) in
  let p = bp_put4(p, 111, 110, 46, 103) in
  let p = bp_put(p, 115) in
  pool_end(p);

fn s_ir_anchor(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 105, 114, 95, 99) in
  let p = bp_put4(p, 111, 114, 101, 95) in
  let p = bp_put4(p, 115, 101, 108, 102) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put4(p, 40, 120, 41, 59) in
  pool_end(p);

fn s_cli_anchor(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 103, 115, 95, 99) in
  let p = bp_put4(p, 108, 105, 95, 114) in
  let p = bp_put4(p, 111, 117, 116, 101) in
  let p = bp_put4(p, 114, 95, 115, 101) in
  let p = bp_put4(p, 108, 102, 116, 101) in
  let p = bp_put4(p, 115, 116, 40, 120) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_ui_marker(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 101, 102, 102, 101) in
  let p = bp_put4(p, 99, 116, 40, 114) in
  let p = bp_put4(p, 101, 97, 100, 44) in
  let p = bp_put4(p, 32, 119, 114, 105) in
  let p = bp_put4(p, 116, 101, 44, 32) in
  let p = bp_put4(p, 109, 109, 97, 112) in
  let p = bp_put4(p, 44, 32, 101, 120) in
  let p = bp_put4(p, 105, 116, 95, 103) in
  let p = bp_put4(p, 114, 111, 117, 112) in
  let p = bp_put4(p, 41, 10, 102, 110) in
  let p = bp_put4(p, 32, 109, 97, 105) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 40) in
  let p = bp_put(p, 41) in
  pool_end(p);

fn s_neg1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 105, 114, 95, 118) in
  let p = bp_put4(p, 97, 108, 105, 100) in
  let p = bp_put4(p, 95, 110, 111, 100) in
  let p = bp_put4(p, 101, 40, 57, 57) in
  let p = bp_put4(p, 32, 43, 32, 40) in
  let p = bp_put4(p, 120, 32, 38, 32) in
  let p = bp_put4(p, 48, 41, 44, 32) in
  let p = bp_put4(p, 49, 44, 32, 50) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_neg2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 105, 114, 95, 115) in
  let p = bp_put4(p, 115, 97, 95, 99) in
  let p = bp_put4(p, 104, 101, 99, 107) in
  let p = bp_put4(p, 95, 100, 101, 102) in
  let p = bp_put4(p, 40, 49, 32, 43) in
  let p = bp_put4(p, 32, 40, 120, 32) in
  let p = bp_put4(p, 38, 32, 48, 41) in
  let p = bp_put4(p, 44, 32, 49, 44) in
  let p = bp_put4(p, 32, 48, 44, 32) in
  let p = bp_put(p, 52) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_neg3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 105, 114, 95, 114) in
  let p = bp_put4(p, 101, 103, 105, 111) in
  let p = bp_put4(p, 110, 95, 99, 104) in
  let p = bp_put4(p, 101, 99, 107, 40) in
  let p = bp_put4(p, 50, 53, 54, 32) in
  let p = bp_put4(p, 43, 32, 40, 120) in
  let p = bp_put4(p, 32, 38, 32, 48) in
  let p = bp_put4(p, 41, 44, 32, 49) in
  let p = bp_put4(p, 48, 50, 52, 44) in
  let p = bp_put4(p, 32, 49, 54, 44) in
  let p = bp_put4(p, 32, 48, 41, 59) in
  pool_end(p);

fn s_neg4(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 105, 114, 95, 115) in
  let p = bp_put4(p, 101, 99, 99, 111) in
  let p = bp_put4(p, 109, 112, 95, 99) in
  let p = bp_put4(p, 104, 101, 99, 107) in
  let p = bp_put4(p, 95, 110, 97, 114) in
  let p = bp_put4(p, 114, 111, 119, 40) in
  let p = bp_put4(p, 49, 32, 43, 32) in
  let p = bp_put4(p, 40, 120, 32, 38) in
  let p = bp_put4(p, 32, 48, 41, 44) in
  let p = bp_put4(p, 32, 49, 55, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_neg5(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 103, 115, 95, 99) in
  let p = bp_put4(p, 108, 105, 95, 114) in
  let p = bp_put4(p, 111, 117, 116, 101) in
  let p = bp_put4(p, 40, 57, 57, 32) in
  let p = bp_put4(p, 43, 32, 40, 120) in
  let p = bp_put4(p, 32, 38, 32, 48) in
  let p = bp_put4(p, 41, 44, 32, 50) in
  let p = bp_put4(p, 44, 32, 48, 44) in
  let p = bp_put4(p, 32, 49, 44, 32) in
  let p = bp_put(p, 48) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_neg6(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 103, 115, 95, 99) in
  let p = bp_put4(p, 108, 105, 95, 114) in
  let p = bp_put4(p, 111, 117, 116, 101) in
  let p = bp_put4(p, 40, 103, 115, 95) in
  let p = bp_put4(p, 99, 108, 105, 95) in
  let p = bp_put4(p, 99, 109, 100, 95) in
  let p = bp_put4(p, 98, 117, 105, 108) in
  let p = bp_put4(p, 100, 40, 41, 32) in
  let p = bp_put4(p, 43, 32, 40, 120) in
  let p = bp_put4(p, 32, 38, 32, 48) in
  let p = bp_put4(p, 41, 44, 32, 50) in
  let p = bp_put4(p, 44, 32, 103, 115) in
  let p = bp_put4(p, 95, 99, 108, 105) in
  let p = bp_put4(p, 95, 102, 108, 97) in
  let p = bp_put4(p, 103, 95, 110, 111) in
  let p = bp_put4(p, 95, 118, 101, 114) in
  let p = bp_put4(p, 105, 102, 121, 40) in
  let p = bp_put4(p, 41, 44, 32, 49) in
  let p = bp_put4(p, 44, 32, 48, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_neg7(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 102, 110, 32, 109) in
  let p = bp_put4(p, 97, 105, 110, 40) in
  let p = bp_put4(p, 120, 58, 105, 110) in
  let p = bp_put4(p, 116, 41, 32, 45) in
  let p = bp_put4(p, 62, 32, 105, 110) in
  let p = bp_put4(p, 116, 32, 61, 32) in
  let p = bp_put4(p, 103, 115, 95, 99) in
  let p = bp_put4(p, 108, 105, 95, 114) in
  let p = bp_put4(p, 111, 117, 116, 101) in
  let p = bp_put4(p, 40, 103, 115, 95) in
  let p = bp_put4(p, 99, 108, 105, 95) in
  let p = bp_put4(p, 99, 109, 100, 95) in
  let p = bp_put4(p, 98, 117, 105, 108) in
  let p = bp_put4(p, 100, 40, 41, 32) in
  let p = bp_put4(p, 43, 32, 40, 120) in
  let p = bp_put4(p, 32, 38, 32, 48) in
  let p = bp_put4(p, 41, 44, 32, 50) in
  let p = bp_put4(p, 44, 32, 103, 115) in
  let p = bp_put4(p, 95, 99, 108, 105) in
  let p = bp_put4(p, 95, 102, 108, 97) in
  let p = bp_put4(p, 103, 95, 97, 108) in
  let p = bp_put4(p, 108, 111, 119, 95) in
  let p = bp_put4(p, 108, 105, 98, 99) in
  let p = bp_put4(p, 40, 41, 44, 32) in
  let p = bp_put4(p, 49, 44, 32, 48) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 59) in
  pool_end(p);

fn s_p1_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 80, 72, 65, 83) in
  let p = bp_put4(p, 69, 49, 95, 73) in
  let p = bp_put4(p, 82, 95, 67, 76) in
  let p = bp_put4(p, 73, 95, 80, 65) in
  let p = bp_put4(p, 83, 83, 32, 100) in
  let p = bp_put4(p, 101, 116, 61, 50) in
  let p = bp_put4(p, 47, 50, 32, 122) in
  let p = bp_put4(p, 101, 114, 111, 95) in
  let p = bp_put4(p, 108, 105, 98, 99) in
  let p = bp_put4(p, 61, 49, 32, 109) in
  let p = bp_put4(p, 111, 100, 117, 108) in
  let p = bp_put4(p, 101, 115, 61, 50) in
  let p = bp_put4(p, 32, 110, 101, 103) in
  let p = bp_put4(p, 95, 99, 97, 117) in
  let p = bp_put4(p, 103, 104, 116, 61) in
  let p = bp_put4(p, 55, 47, 55, 10) in
  pool_end(p);

fn s_ui_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 83, 69, 83, 83) in
  let p = bp_put4(p, 73, 79, 78, 95) in
  let p = bp_put4(p, 76, 79, 79, 80) in
  let p = bp_put4(p, 95, 85, 73, 95) in
  let p = bp_put4(p, 80, 65, 83, 83) in
  let p = bp_put4(p, 32, 100, 101, 116) in
  let p = bp_put4(p, 61, 50, 47, 50) in
  let p = bp_put4(p, 32, 122, 101, 114) in
  let p = bp_put4(p, 111, 95, 108, 105) in
  let p = bp_put4(p, 98, 99, 61, 49) in
  let p = bp_put4(p, 32, 109, 97, 110) in
  let p = bp_put4(p, 105, 102, 101, 115) in
  let p = bp_put4(p, 116, 61, 49, 32) in
  let p = bp_put4(p, 112, 114, 111, 116) in
  let p = bp_put4(p, 111, 95, 102, 97) in
  let p = bp_put4(p, 105, 108, 95, 99) in
  let p = bp_put4(p, 108, 111, 115, 101) in
  let p = bp_put4(p, 100, 61, 53, 47) in
  let p = bp_put(p, 53) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn s_all_ok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 80, 72, 65, 83) in
  let p = bp_put4(p, 69, 49, 95, 65) in
  let p = bp_put4(p, 78, 68, 95, 85) in
  let p = bp_put4(p, 73, 95, 66, 65) in
  let p = bp_put4(p, 84, 67, 72, 51) in
  let p = bp_put4(p, 95, 80, 65, 83) in
  let p = bp_put4(p, 83, 32, 103, 97) in
  let p = bp_put4(p, 116, 101, 115, 61) in
  let p = bp_put4(p, 50, 47, 50, 32) in
  let p = bp_put4(p, 122, 101, 114, 111) in
  let p = bp_put4(p, 95, 108, 105, 98) in
  let p = bp_put4(p, 99, 61, 49, 32) in
  let p = bp_put4(p, 100, 101, 116, 61) in
  let p = bp_put4(p, 50, 47, 50, 10) in
  pool_end(p);

fn s_fail_p(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 80, 72, 65, 83) in
  let p = bp_put4(p, 69, 49, 95, 85) in
  let p = bp_put4(p, 73, 95, 70, 65) in
  let p = bp_put4(p, 73, 76, 32, 99) in
  let p = bp_put4(p, 111, 100, 101, 61) in
  pool_end(p);

fn s_nl(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 10) in
  pool_end(p);

fn s_tmp_path(st:int, pid:int, tag:int, is_gs:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 98, 51, 95, 48 + tag) in
  let p = bp_put(p, 95) in
  let p = bp_put_int(p, pid) in
  let p = (is_gs == 1 ? bp_put(bp_put(bp_put(p, 46), 103), 115) : bp_put4(p, 46, 101, 108, 102)) in
  pool_end(p);

fn s_tmp_io(st:int, pid:int, is_out:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 98, 51, 95, is_out == 0 ? 105 : 111) in
  let p = bp_put(p, 95) in
  let p = bp_put_int(p, pid) in
  pool_end(p);

effect(write)
fn fail(st:int, code:int) -> int =
  let a = print_err(s_fail_p(st)) in
  let s = pool_end(bp_put_int(pool_begin(st + (a & 0)), code)) in
  let b = write_all(2, s, cstr_len(s, 0)) in
  let c = print_err(s_nl(st + (b & 0))) in
  code + (c & 0);

// Compile src -> out_p with --det-compile --no-isolate --regions 0 --scalars 0 (and optional --cli)
effect(fork, execve, wait4, exit_group)
fn run_det_compile(st:int, comp:int, src:int, out_p:int, use_cli:int) -> int =
  let a0 = wr_u64_le(st, 65536, comp) in
  let a1 = wr_u64_le(st, 65544, s_flag_det(st)) in
  let a2 = wr_u64_le(st, 65552, src) in
  let a3 = wr_u64_le(st, 65560, out_p) in
  let a4 = wr_u64_le(st, 65568, s_flag_noiso(st)) in
  let a5 = wr_u64_le(st, 65576, s_flag_reg(st)) in
  let a6 = wr_u64_le(st, 65584, s_0(st)) in
  let a7 = wr_u64_le(st, 65592, s_flag_sca(st)) in
  let a8 = wr_u64_le(st, 65600, s_0(st)) in
  let a9 = wr_u64_le(st, 65608, use_cli == 1 ? s_flag_cli(st) : 0) in
  let a10 = wr_u64_le(st, 65616, 0) in
  let e0 = wr_u64_le(st, 65664, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(comp + z, st + 65536, st + 65664) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 66560, 0, 0) in
    let status = rd_u32_le(st, 66560) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

// Run ELF with stdin bytes from `in_buf` (`in_len`), capturing stdout into `out_buf` (max 64 bytes).
// Returns process exit code (>= 0) or negative on spawn error. Writes stdout len to st+66568.
effect(fork, openat, read, write, close, dup2, execve, wait4, unlink, getpid, exit_group)
fn run_elf_io(st:int, elf_p:int, in_buf:int, in_len:int, out_buf:int) -> int =
  let mypid = sys_getpid() in
  let inp = s_tmp_io(st, mypid, 0) in
  let outp = s_tmp_io(st, mypid, 1) in
  let wi = write_file_buf(inp, in_buf, in_len) in
  wi < 0 ? (0 - 10) :
  let a0 = wr_u64_le(st, 65536, elf_p) in
  let a1 = wr_u64_le(st, 65544, 0) in
  let e0 = wr_u64_le(st, 65664, 0) in
  let z = (a0 + a1 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let ifd = sys_open_ro(inp) in
    let ofd = sys_open_trunc(outp) in
    let d0 = sys_dup2(ifd, 0) in
    let d1 = sys_dup2(ofd, 1) in
    let c0 = sys_close(ifd) in
    let c1 = sys_close(ofd) in
    let r = sys_execve(elf_p + z + ((d0 + d1 + c0 + c1) & 0), st + 65536, st + 65664) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 66560, 0, 0) in
    let status = rd_u32_le(st, 66560) in
    let rfd = sys_open_ro(outp + (w & 0)) in
    let rn = (rfd >= 0 ? read_all(rfd, out_buf, 64, 0) : 0) in
    let c3 = (rfd >= 0 ? sys_close(rfd) : 0) in
    let u1 = sys_unlink(inp + (rn & 0) + (c3 & 0)) in
    let u2 = sys_unlink(outp + (u1 & 0)) in
    let sl = wr_u64_le(st, 66568, rn + (u2 & 0)) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : (((status >> 8) & 255) + (sl & 0)))
  );

// Verify DET=2/2 + zero-libc for (src_p, use_cli). Leaves ELF at path `e1` and unlinks `e2`.
effect(fork, openat, read, write, close, unlink, execve, wait4, getpid, exit_group)
fn det_build_check(st:int, comp:int, src_p:int, e1:int, e2:int, use_cli:int) -> int =
  let c1 = run_det_compile(st, comp, src_p, e1, use_cli) in
  c1 != 0 ? 1 :
  let c2 = run_det_compile(st + (c1 & 0), comp, src_p, e2, use_cli) in
  c2 != 0 ? 2 :
  let l1 = read_file_buf(e1 + (c2 & 0), st + 1600000, 700000) in
  let l2 = read_file_buf(e2 + (l1 & 0), st + 2300000, 700000) in
  let u2 = sys_unlink(e2 + (l2 & 0)) in
  (l1 <= 64 || l1 != l2) ? (3 + (u2 & 0)) :
  (buf_eq(st, st + 1600000, st + 2300000, l1) != 1 ? 4 :
  (check_zero_libc_elf(st, st + 1600000, l1) != 1 ? 5 : 0));

// Replace exact anchor in src_buf[0..slen] with repl_cstr, write to mut_gs, compile, run with i64(0), verify val==exp_val
effect(fork, openat, read, write, close, unlink, dup2, execve, wait4, getpid, exit_group)
fn run_one_neg(st:int, anchor:int, repl:int, exp_val:int) -> int =
  let pid = rd_u64_le(st, 256) in
  let comp = rd_u64_le(st, 264) in
  let src_buf = rd_u64_le(st, 272) in
  let slen = rd_u64_le(st, 280) in
  let alen = cstr_len(anchor, 0) in
  let rlen = cstr_len(repl, 0) in
  let off = find_sub(st, src_buf, slen, anchor, alen) in
  off < 0 ? 1 :
  let dst = st + 900000 in
  let k1 = copy_bytes(st, dst, src_buf, off) in
  let k2 = copy_bytes(st, dst + off, repl, rlen) in
  let k3 = copy_bytes(st, dst + off + rlen, src_buf + off + alen, slen - off - alen) in
  let mlen = off + rlen + (slen - off - alen) in
  let mgs = s_tmp_path(st + ((k1 + k2 + k3) & 0), pid, 8, 1) in
  let melf = s_tmp_path(st, pid, 8, 0) in
  let wf = write_file_buf(mgs, dst, mlen) in
  wf != 0 ? 2 :
  let cc = run_det_compile(st, comp, mgs, melf, 0) in
  cc != 0 ? 3 :
  let z0 = wr_u64_le(st, 66688, 0) in
  let rc = run_elf_io(st + (z0 & 0), melf, st + 66688, 8, st + 66704) in
  let out_len = rd_u64_le(st, 66568) in
  let val = rd_u64_le(st, 66704) in
  let cl = sys_unlink(mgs + (val & 0) + (out_len & 0) + (rc & 0)) + sys_unlink(melf + (rc & 0)) in
  (rc != 0 || out_len != 8 || val != exp_val) ? (4 + (cl & 0)) : 0;

// --- Gate 1: test-phase1-ir-cli ---
effect(fork, openat, read, write, close, unlink, dup2, execve, wait4, getpid, exit_group)
fn run_phase1_ir_cli(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() + (rst & 0) in
  let comp = s_compiler(st) in
  let e1 = s_tmp_path(st, pid, 1, 0) in
  let e2 = s_tmp_path(st, pid, 2, 0) in
  // 1. std/ir_core.gs
  let p_ir = s_ir_core(st) in
  let d1 = det_build_check(st, comp, p_ir, e1, e2, 0) in
  d1 != 0 ? fail(st, 10 + d1) :
  let z0 = wr_u64_le(st, 66688, 0) in
  let r_ir = run_elf_io(st + (z0 & 0), e1, st + 66688, 8, st + 66704) in
  let u_ir = sys_unlink(e1) in
  (r_ir != 0 || rd_u64_le(st, 66568) != 8 || rd_u64_le(st, 66704) != 0) ? fail(st + (u_ir & 0), 16) :
  // 2. std/gs_cli_router.gs
  let p_cli = s_cli_router(st) in
  let d2 = det_build_check(st, comp, p_cli, e1, e2, 0) in
  d2 != 0 ? fail(st, 20 + d2) :
  let r_cli = run_elf_io(st, e1, st + 66688, 8, st + 66704) in
  let u_cli = sys_unlink(e1) in
  (r_cli != 0 || rd_u64_le(st, 66568) != 8 || rd_u64_le(st, 66704) != 0) ? fail(st + (u_cli & 0), 26) :
  // 3. 4 negative tests on std/ir_core.gs
  let ir_buf = st + 100000 in
  let ir_len = read_file_buf(p_ir, ir_buf, 400000) in
  ir_len <= 100 ? fail(st, 30) :
  let sv_ir = wr_u64_le(st, 256, pid) + wr_u64_le(st, 264, comp) + wr_u64_le(st, 272, ir_buf) + wr_u64_le(st, 280, ir_len) in
  let anc_ir = s_ir_anchor(st + (sv_ir & 0)) in
  let n1 = run_one_neg(st, anc_ir, s_neg1(st), 101) in
  n1 != 0 ? fail(st, 31) :
  let n2 = run_one_neg(st, anc_ir, s_neg2(st), 104) in
  n2 != 0 ? fail(st, 32) :
  let n3 = run_one_neg(st, anc_ir, s_neg3(st), 107) in
  n3 != 0 ? fail(st, 33) :
  let n4 = run_one_neg(st, anc_ir, s_neg4(st), 111) in
  n4 != 0 ? fail(st, 34) :
  // 4. 3 negative tests on std/gs_cli_router.gs
  let cli_buf = st + 500000 in
  let cli_len = read_file_buf(p_cli, cli_buf, 400000) in
  cli_len <= 100 ? fail(st, 35) :
  let sv_cli = wr_u64_le(st, 272, cli_buf) + wr_u64_le(st, 280, cli_len) in
  let anc_cli = s_cli_anchor(st + (sv_cli & 0)) in
  let n5 = run_one_neg(st, anc_cli, s_neg5(st), 201) in
  n5 != 0 ? fail(st, 36) :
  let n6 = run_one_neg(st, anc_cli, s_neg6(st), 203) in
  n6 != 0 ? fail(st, 37) :
  let n7 = run_one_neg(st, anc_cli, s_neg7(st), 203) in
  n7 != 0 ? fail(st, 38) :
  (print_str(s_p1_ok(st)) & 0);

// --- Gate 2: verify-session-loop-all-contexts (Context 3: interactive_apps + manifest) ---
effect(fork, openat, read, write, close, unlink, dup2, execve, wait4, getpid, exit_group)
fn run_session_loop(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() + (rst & 0) in
  let comp = s_compiler(st) in
  // 1. Check std/session_loop.gs registered in std/manifest.tsv
  let p_sloop = s_sloop(st) in
  let mlen = read_file_buf(s_manifest(st), st + 100000, 400000) in
  mlen <= 10 ? fail(st, 50) :
  find_sub(st, st + 100000, mlen, p_sloop, cstr_len(p_sloop, 0)) < 0 ? fail(st, 51) :
  // 2. Load std/session_loop.gs, ui_core.gs, ui_session.gs
  let sl_len = read_file_buf(p_sloop, st + 100000, 400000) in
  let uc_len = read_file_buf(s_ui_core(st), st + 500000, 200000) in
  let us_len = read_file_buf(s_ui_sess(st), st + 700000, 200000) in
  (sl_len <= 100 || uc_len <= 100 || us_len <= 100) ? fail(st, 52) :
  // 3. Build & verify ui_core.elf
  let comb = st + 900000 in
  let c1 = copy_bytes(st, comb, st + 100000, sl_len) in
  let c2 = wr_b(comb, sl_len, 10) in
  let c3 = copy_bytes(st, comb + sl_len + 1, st + 500000, uc_len) in
  let gs_c = s_tmp_path(st + ((c1 + c2 + c3) & 0), pid, 3, 1) in
  let ec1 = s_tmp_path(st, pid, 3, 0) in
  let ec2 = s_tmp_path(st, pid, 4, 0) in
  let wf1 = write_file_buf(gs_c, comb, sl_len + 1 + uc_len) in
  wf1 != 0 ? fail(st, 53) :
  let dc = det_build_check(st, comp, gs_c, ec1, ec2, 1) in
  let u_c = sys_unlink(gs_c + (dc & 0)) + sys_unlink(ec1 + (dc & 0)) in
  dc != 0 ? fail(st + (u_c & 0), 54 + dc) :
  // 4. Build & verify ui_session.elf
  let mk = s_ui_marker(st) in
  let ui_off = find_sub(st, st + 500000, uc_len, mk, cstr_len(mk, 0)) in
  ui_off <= 0 ? fail(st, 60) :
  let k1 = wr_b(comb, sl_len, 10) in
  let k2 = copy_bytes(st, comb + sl_len + 1, st + 500000, ui_off) in
  let k3 = wr_b(comb, sl_len + 1 + ui_off, 10) in
  let k4 = copy_bytes(st, comb + sl_len + 2 + ui_off, st + 700000, us_len) in
  let gs_s = s_tmp_path(st + ((k1 + k2 + k3 + k4) & 0), pid, 5, 1) in
  let es1 = s_tmp_path(st, pid, 5, 0) in
  let es2 = s_tmp_path(st, pid, 6, 0) in
  let wf2 = write_file_buf(gs_s, comb, sl_len + 2 + ui_off + us_len) in
  wf2 != 0 ? fail(st, 61) :
  let ds = det_build_check(st, comp, gs_s, es1, es2, 1) in
  let u_sgs = sys_unlink(gs_s + (ds & 0)) in
  ds != 0 ? fail(st + (u_sgs & 0), 62 + ds) :
  // 5. 5/5 protocol framing fail-closed checks on ui_session.elf
  let pb = st + 66688 in
  // clean_eof -> rc=0
  let p1 = run_elf_io(st, es1, pb, 0, st + 67000) in
  p1 != 0 ? fail(st + (sys_unlink(es1) & 0), 71) :
  // trunc_hdr_4b -> rc=2
  let w2 = wr_u32_le(pb, 0, 64) in
  let p2 = run_elf_io(st + (w2 & 0), es1, pb, 4, st + 67000) in
  p2 != 2 ? fail(st + (sys_unlink(es1) & 0), 72) :
  // trunc_payload_100b -> rc=2
  let w3a = wr_u32_le(pb, 0, 64) in
  let w3b = wr_u32_le(pb, 4, 0) in
  let p3 = run_elf_io(st + ((w3a + w3b) & 0), es1, pb, 108, st + 67000) in
  p3 != 2 ? fail(st + (sys_unlink(es1) & 0), 73) :
  // bad_slot_count_63 -> rc=3
  let w4a = wr_u32_le(pb, 0, 63) in
  let w4b = wr_u32_le(pb, 4, 0) in
  let p4 = run_elf_io(st + ((w4a + w4b) & 0), es1, pb, 8, st + 67000) in
  p4 != 3 ? fail(st + (sys_unlink(es1) & 0), 74) :
  // bad_flags_1 -> rc=3
  let w5a = wr_u32_le(pb, 0, 64) in
  let w5b = wr_u32_le(pb, 4, 1) in
  let p5 = run_elf_io(st + ((w5a + w5b) & 0), es1, pb, 8, st + 67000) in
  let u_es1 = sys_unlink(es1 + (p5 & 0)) in
  p5 != 3 ? fail(st + (u_es1 & 0), 75) :
  (print_str(s_ui_ok(st + (u_es1 & 0))) & 0);

fn parse_mode() -> int =
  cli_argc() < 2 ? 0 :
  let a1 = cli_argv_ptr(1) in
  let c0 = ub(a1, 0) in
  c0 == 112 ? 1 : (c0 == 115 ? 2 : 0); // "phase1-ir-cli" -> 1, "session-loop" -> 2

effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group)
fn main(argc_dummy:int) -> int =
  let st = sys_mmap_rw(4194304) in
  st <= 0 ? 1 :
  let mode = parse_mode() in
  let r1 = (mode == 0 || mode == 1) ? run_phase1_ir_cli(st) : 0 in
  r1 != 0 ? r1 :
  let r2 = (mode == 0 || mode == 2) ? run_session_loop(st) : 0 in
  r2 != 0 ? r2 :
  (mode == 0 ? (print_str(s_all_ok(st)) & 0) : 0);
