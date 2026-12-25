// Pure-GS zero-libc port of subsystems_suite_gate.c
// DET=true, zero libc, zero heap, O_NOFOLLOW + lstat hardening, in-process FIPS 180-4 SHA-256

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64(p:int, off:int) -> int = (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v & 4294967295) in wr32(b1, off + 4, (v >> 32) & 4294967295);

fn rd32_be(p:int, off:int) -> int =
  (ub(p, off) << 24) | (ub(p, off + 1) << 16) | (ub(p, off + 2) << 8) | ub(p, off + 3);

fn wr32_be(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v >> 24) in let b2 = wr_b(b1, off + 1, v >> 16) in
  let b3 = wr_b(b2, off + 2, v >> 8) in wr_b(b3, off + 3, v);

fn rotr32(x:int, n:int) -> int = ((x >> n) | (x << (32 - n))) & 4294967295;

// --- Syscall wrappers ---
effect(mmap) fn buf_alloc(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_lstat(p:int, st:int) -> int = sys_lstat(p, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(exit_group) fn fail_exit(code:int) -> int = sys_exit(code);

// --- String / byte helpers ---
fn cstr_len_step(st:int, i:int) -> int =
  let done = rd64(st, 8) in (done != 0) ? st :
  (ub(rd64(st, 0), i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  let s0 = wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl) in
  rd64(iterate(cstr_len_step, maxl, s0), 16);

fn copy_bytes_step(st:int, i:int) -> int =
  wr64(st, 0, wr_b(rd64(st, 0), rd64(st, 16) + i, ub(rd64(st, 8), i)));

fn copy_bytes(dst:int, doff:int, src:int, n:int, scr:int) -> int =
  (n <= 0) ? dst :
  rd64(iterate(copy_bytes_step, n, wr64(wr64(wr64(scr, 0, dst), 8, src), 16, doff)), 0);

fn mem_eq_step(st:int, i:int) -> int =
  (rd64(st, 24) == 0) ? st :
  (ub(rd64(st, 0), rd64(st, 16) + i) != ub(rd64(st, 8), rd64(st, 32) + i)) ? wr64(st, 24, 0) : st;

fn mem_eq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  (n <= 0) ? 1 :
  let s0 = wr64(wr64(wr64(wr64(wr64(scr, 0, a), 8, b), 16, aoff), 24, 1), 32, boff) in
  rd64(iterate(mem_eq_step, n, s0), 24);

fn is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn parse_u64_step(st:int, i:int) -> int =
  (rd64(st, 24) == 0) ? st :
  let c = ub(rd64(st, 0), i) in
  (c < 48 || c > 57) ? wr64(st, 24, 0) :
  wr64(st, 16, rd64(st, 16) * 10 + (c - 48));

fn parse_u64(s:int, scr:int, out_val:int) -> int =
  let sl = cstr_len(s, scr, 64) in
  (sl <= 0) ? 0 :
  let s1 = iterate(parse_u64_step, sl, wr64(wr64(wr64(scr, 0, s), 16, 0), 24, 1)) in
  let ok = rd64(s1, 24) in
  let v = rd64(s1, 16) in
  let u = wr64(out_val, 0, v) in
  (u >= 0 && ok != 0) ? 1 : 0;

// Emit decimal signed i64 into dst at off, return new off
fn rev_step(st:int, i:int) -> int =
  let v = rd64(st, 8) in
  (v == 0) ? st :
  let n = rd64(st, 16) in
  wr64(wr64(wr64(st, 0, wr_b(rd64(st, 0), n, 48 + (v % 10))), 8, v / 10), 16, n + 1);

fn fwd_step(st:int, i:int) -> int =
  let n = rd64(st, 16) in
  let off = rd64(st, 24) in
  wr64(st, 0, wr_b(rd64(st, 0), off + i, ub(rd64(st, 8), n - 1 - i)));

fn app_i64(dst:int, off:int, v:int, scr:int) -> int =
  (v == 0) ? (let p = wr_b(dst, off, 48) in (p >= 0) ? (off + 1) : (off + 1)) :
  let neg = (v < 0) ? 1 : 0 in
  let av = (v < 0) ? (0 - v) : v in
  let d0 = (neg != 0) ? wr_b(dst, off, 45) : dst in
  let o0 = off + neg in
  let tmp = scr + 64 in
  let s1 = iterate(rev_step, 24, wr64(wr64(wr64(scr, 0, tmp), 8, av), 16, 0)) in
  let cnt = rd64(s1, 16) in
  let d1 = rd64(iterate(fwd_step, cnt, wr64(wr64(wr64(wr64(scr, 0, d0), 8, tmp), 16, cnt), 24, o0)), 0) in
  (d1 >= 0) ? (o0 + cnt) : (o0 + cnt);

fn app_cstr(dst:int, off:int, s:int, maxl:int, scr:int) -> int =
  let sl = cstr_len(s, scr, maxl) in
  let d1 = copy_bytes(dst, off, s, sl, scr) in
  (d1 >= 0) ? (off + sl) : (off + sl);

// Literals
fn wl_default_root(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 47), off + 1, 115), off + 2, 114), off + 3, 118), off + 4, 47), off + 5, 112), off + 6, 114), off + 7, 111), off + 8, 106), off + 9, 101), off + 10, 99), off + 11, 116), off + 12, 115), off + 13, 47), off + 14, 103), off + 15, 115), off + 16, 45), off + 17, 99), off + 18, 111), off + 19, 100), off + 20, 101), off + 21, 47), off + 22, 115), off + 23, 101), off + 24, 108), off + 25, 102), off + 26, 104), off + 27, 111), off + 28, 115), off + 29, 116), off + 30, 45), off + 31, 112), off + 32, 117), off + 33, 114), off + 34, 101), off + 35, 45), off + 36, 103), off + 37, 115), off + 38, 47), off + 39, 115), off + 40, 117), off + 41, 98), off + 42, 115), off + 43, 121), off + 44, 115), off + 45, 116), off + 46, 101), off + 47, 109), off + 48, 115) in (p >= 0) ? (off + 49) : (off + 49);
fn wl_sums(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 83), off + 1, 72), off + 2, 65), off + 3, 50), off + 4, 53), off + 5, 54), off + 6, 83), off + 7, 85), off + 8, 77), off + 9, 83) in (p >= 0) ? (off + 10) : (off + 10);
fn wl_empty_sha(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 101), off + 1, 51), off + 2, 98), off + 3, 48), off + 4, 99), off + 5, 52), off + 6, 52), off + 7, 50), off + 8, 57), off + 9, 56), off + 10, 102), off + 11, 99), off + 12, 49), off + 13, 99), off + 14, 49), off + 15, 52), off + 16, 57), off + 17, 97), off + 18, 102), off + 19, 98), off + 20, 102), off + 21, 52), off + 22, 99), off + 23, 56), off + 24, 57), off + 25, 57), off + 26, 54), off + 27, 102), off + 28, 98), off + 29, 57), off + 30, 50), off + 31, 52), off + 32, 50), off + 33, 55), off + 34, 97), off + 35, 101), off + 36, 52), off + 37, 49), off + 38, 101), off + 39, 52), off + 40, 54), off + 41, 52), off + 42, 57), off + 43, 98), off + 44, 57), off + 45, 51), off + 46, 52), off + 47, 99), off + 48, 97), off + 49, 52), off + 50, 57), off + 51, 53), off + 52, 57), off + 53, 57), off + 54, 49), off + 55, 98), off + 56, 55), off + 57, 56), off + 58, 53), off + 59, 50), off + 60, 98), off + 61, 56), off + 62, 53), off + 63, 53) in (p >= 0) ? (off + 64) : (off + 64);
fn wl_neg_pass(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 78), off + 1, 69), off + 2, 71), off + 3, 95), off + 4, 83), off + 5, 69), off + 6, 76), off + 7, 70), off + 8, 95), off + 9, 84), off + 10, 69), off + 11, 83), off + 12, 84), off + 13, 32), off + 14, 80), off + 15, 65), off + 16, 83), off + 17, 83), off + 18, 32) in (p >= 0) ? (off + 19) : (off + 19);
fn wl_neg_fail(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 78), off + 1, 69), off + 2, 71), off + 3, 95), off + 4, 83), off + 5, 69), off + 6, 76), off + 7, 70), off + 8, 95), off + 9, 84), off + 10, 69), off + 11, 83), off + 12, 84), off + 13, 32), off + 14, 70), off + 15, 65), off + 16, 73), off + 17, 76), off + 18, 32) in (p >= 0) ? (off + 19) : (off + 19);
fn wl_check_rc(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 67), off + 1, 72), off + 2, 69), off + 3, 67), off + 4, 75), off + 5, 95), off + 6, 70), off + 7, 73), off + 8, 76), off + 9, 69), off + 10, 95), off + 11, 82), off + 12, 67), off + 13, 61) in (p >= 0) ? (off + 14) : (off + 14);
fn wl_err_args(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 69), off + 1, 82), off + 2, 82), off + 3, 95), off + 4, 65), off + 5, 82), off + 6, 71), off + 7, 83), off + 8, 10) in (p >= 0) ? (off + 9) : (off + 9);
fn wl_pass_hdr(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 83), off + 1, 85), off + 2, 66), off + 3, 83), off + 4, 89), off + 5, 83), off + 6, 84), off + 7, 69), off + 8, 77), off + 9, 83), off + 10, 95), off + 11, 83), off + 12, 85), off + 13, 73), off + 14, 84), off + 15, 69), off + 16, 95), off + 17, 71), off + 18, 65), off + 19, 84), off + 20, 69), off + 21, 32), off + 22, 80), off + 23, 65), off + 24, 83), off + 25, 83), off + 26, 32), off + 27, 116), off + 28, 97), off + 29, 114), off + 30, 103), off + 31, 101), off + 32, 116), off + 33, 115), off + 34, 61) in (p >= 0) ? (off + 35) : (off + 35);
fn wl_fail_hdr(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 83), off + 1, 85), off + 2, 66), off + 3, 83), off + 4, 89), off + 5, 83), off + 6, 84), off + 7, 69), off + 8, 77), off + 9, 83), off + 10, 95), off + 11, 83), off + 12, 85), off + 13, 73), off + 14, 84), off + 15, 69), off + 16, 95), off + 17, 71), off + 18, 65), off + 19, 84), off + 20, 69), off + 21, 32), off + 22, 70), off + 23, 65), off + 24, 73), off + 25, 76), off + 26, 32), off + 27, 116), off + 28, 97), off + 29, 114), off + 30, 103), off + 31, 101), off + 32, 116), off + 33, 115), off + 34, 61) in (p >= 0) ? (off + 35) : (off + 35);
fn wl_sub_guards(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 32), off + 1, 115), off + 2, 117), off + 3, 98), off + 4, 115), off + 5, 121), off + 6, 115), off + 7, 116), off + 8, 101), off + 9, 109), off + 10, 115), off + 11, 61), off + 12, 50), off + 13, 52), off + 14, 32), off + 15, 103), off + 16, 117), off + 17, 97), off + 18, 114), off + 19, 100), off + 20, 115), off + 21, 61) in (p >= 0) ? (off + 22) : (off + 22);
fn wl_failed_kv(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 32), off + 1, 102), off + 2, 97), off + 3, 105), off + 4, 108), off + 5, 101), off + 6, 100), off + 7, 61) in (p >= 0) ? (off + 8) : (off + 8);
fn wl_first_err(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 32), off + 1, 102), off + 2, 105), off + 3, 114), off + 4, 115), off + 5, 116), off + 6, 95), off + 7, 101), off + 8, 114), off + 9, 114), off + 10, 61) in (p >= 0) ? (off + 11) : (off + 11);
fn wl_first_fail(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 32), off + 1, 102), off + 2, 105), off + 3, 114), off + 4, 115), off + 5, 116), off + 6, 95), off + 7, 102), off + 8, 97), off + 9, 105), off + 10, 108), off + 11, 61) in (p >= 0) ? (off + 12) : (off + 12);
fn wl_j1(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 123), off + 1, 34), off + 2, 103), off + 3, 97), off + 4, 116), off + 5, 101), off + 6, 34), off + 7, 58), off + 8, 34), off + 9, 115), off + 10, 117), off + 11, 98), off + 12, 115), off + 13, 121), off + 14, 115), off + 15, 116), off + 16, 101), off + 17, 109), off + 18, 115), off + 19, 95), off + 20, 115), off + 21, 117), off + 22, 105), off + 23, 116), off + 24, 101), off + 25, 95), off + 26, 103), off + 27, 97), off + 28, 116), off + 29, 101), off + 30, 34), off + 31, 44), off + 32, 34), off + 33, 115), off + 34, 116), off + 35, 97), off + 36, 116), off + 37, 117), off + 38, 115), off + 39, 34), off + 40, 58), off + 41, 34) in (p >= 0) ? (off + 42) : (off + 42);
fn wl_pass(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(dst, off + 0, 80), off + 1, 65), off + 2, 83), off + 3, 83) in (p >= 0) ? (off + 4) : (off + 4);
fn wl_fail(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(dst, off + 0, 70), off + 1, 65), off + 2, 73), off + 3, 76) in (p >= 0) ? (off + 4) : (off + 4);
fn wl_j2(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 34), off + 1, 44), off + 2, 34), off + 3, 116), off + 4, 97), off + 5, 114), off + 6, 103), off + 7, 101), off + 8, 116), off + 9, 115), off + 10, 95), off + 11, 112), off + 12, 97), off + 13, 115), off + 14, 115), off + 15, 101), off + 16, 100), off + 17, 34), off + 18, 58) in (p >= 0) ? (off + 19) : (off + 19);
fn wl_j3(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 44), off + 1, 34), off + 2, 116), off + 3, 97), off + 4, 114), off + 5, 103), off + 6, 101), off + 7, 116), off + 8, 115), off + 9, 95), off + 10, 116), off + 11, 111), off + 12, 116), off + 13, 97), off + 14, 108), off + 15, 34), off + 16, 58), off + 17, 55), off + 18, 53), off + 19, 44), off + 20, 34), off + 21, 115), off + 22, 117), off + 23, 98), off + 24, 115), off + 25, 121), off + 26, 115), off + 27, 116), off + 28, 101), off + 29, 109), off + 30, 115), off + 31, 34), off + 32, 58), off + 33, 50), off + 34, 52), off + 35, 44), off + 36, 34), off + 37, 103), off + 38, 117), off + 39, 97), off + 40, 114), off + 41, 100), off + 42, 115), off + 43, 95), off + 44, 112), off + 45, 97), off + 46, 115), off + 47, 115), off + 48, 101), off + 49, 100), off + 50, 34), off + 51, 58) in (p >= 0) ? (off + 52) : (off + 52);
fn wl_j4(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 44), off + 1, 34), off + 2, 103), off + 3, 117), off + 4, 97), off + 5, 114), off + 6, 100), off + 7, 115), off + 8, 95), off + 9, 116), off + 10, 111), off + 11, 116), off + 12, 97), off + 13, 108), off + 14, 34), off + 15, 58) in (p >= 0) ? (off + 16) : (off + 16);
fn wl_j5(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 44), off + 1, 34), off + 2, 102), off + 3, 97), off + 4, 105), off + 5, 108), off + 6, 101), off + 7, 100), off + 8, 34), off + 9, 58) in (p >= 0) ? (off + 10) : (off + 10);
fn wl_j6(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 44), off + 1, 34), off + 2, 102), off + 3, 105), off + 4, 114), off + 5, 115), off + 6, 116), off + 7, 95), off + 8, 101), off + 9, 114), off + 10, 114), off + 11, 34), off + 12, 58) in (p >= 0) ? (off + 13) : (off + 13);
fn wl_j7(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 44), off + 1, 34), off + 2, 102), off + 3, 105), off + 4, 114), off + 5, 115), off + 6, 116), off + 7, 95), off + 8, 102), off + 9, 97), off + 10, 105), off + 11, 108), off + 12, 34), off + 13, 58), off + 14, 34) in (p >= 0) ? (off + 15) : (off + 15);
fn wl_jend_ok(dst:int, off:int) -> int = let p = wr_b(wr_b(dst, off + 0, 125), off + 1, 10) in (p >= 0) ? (off + 2) : (off + 2);
fn wl_jend_fail(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(dst, off + 0, 34), off + 1, 125), off + 2, 10) in (p >= 0) ? (off + 3) : (off + 3);
fn wl_missing_elf(dst:int, off:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, off + 0, 47), off + 1, 110), off + 2, 111), off + 3, 110), off + 4, 101), off + 5, 120), off + 6, 105), off + 7, 115), off + 8, 116), off + 9, 101), off + 10, 110), off + 11, 116), off + 12, 47), off + 13, 115), off + 14, 117), off + 15, 98), off + 16, 115), off + 17, 121), off + 18, 115), off + 19, 116), off + 20, 101), off + 21, 109), off + 22, 115), off + 23, 95), off + 24, 103), off + 25, 97), off + 26, 116), off + 27, 101), off + 28, 95), off + 29, 109), off + 30, 105), off + 31, 115), off + 32, 115), off + 33, 105), off + 34, 110), off + 35, 103), off + 36, 46), off + 37, 101), off + 38, 108), off + 39, 102) in (p >= 0) ? (off + 40) : (off + 40);

// Target table (75 targets from subsystems_targets.h)
fn wt_0(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 97), 1, 101), 2, 115), 3, 45), 4, 103), 5, 99), 6, 109), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 97), 13, 101), 14, 115), 15, 50), 16, 53), 17, 54), 18, 95), 19, 98), 20, 108), 21, 111), 22, 99), 23, 107), 24, 46), 25, 101), 26, 108), 27, 102), 28, 0) in (p >= 0) ? 28 : 28;
fn wt_1(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 97), 1, 101), 2, 115), 3, 45), 4, 103), 5, 99), 6, 109), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 97), 13, 101), 14, 115), 15, 50), 16, 53), 17, 54), 18, 95), 19, 101), 20, 120), 21, 112), 22, 97), 23, 110), 24, 100), 25, 46), 26, 101), 27, 108), 28, 102), 29, 0) in (p >= 0) ? 29 : 29;
fn wt_2(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 97), 1, 101), 2, 115), 3, 45), 4, 103), 5, 99), 6, 109), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 97), 13, 101), 14, 115), 15, 50), 16, 53), 17, 54), 18, 95), 19, 103), 20, 99), 21, 109), 22, 95), 23, 111), 24, 112), 25, 101), 26, 110), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_3(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 97), 1, 101), 2, 115), 3, 45), 4, 103), 5, 99), 6, 109), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 97), 13, 101), 14, 115), 15, 50), 16, 53), 17, 54), 18, 95), 19, 103), 20, 99), 21, 109), 22, 95), 23, 114), 24, 101), 25, 99), 26, 111), 27, 114), 28, 100), 29, 46), 30, 101), 31, 108), 32, 102), 33, 0) in (p >= 0) ? 33 : 33;
fn wt_4(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 97), 1, 101), 2, 115), 3, 45), 4, 103), 5, 99), 6, 109), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 97), 13, 101), 14, 115), 15, 50), 16, 53), 17, 54), 18, 95), 19, 103), 20, 99), 21, 109), 22, 95), 23, 115), 24, 101), 25, 97), 26, 108), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_5(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 98), 1, 105), 2, 110), 3, 97), 4, 114), 5, 121), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 98), 12, 105), 13, 110), 14, 97), 15, 114), 16, 121), 17, 95), 18, 98), 19, 108), 20, 111), 21, 99), 22, 107), 23, 115), 24, 46), 25, 101), 26, 108), 27, 102), 28, 0) in (p >= 0) ? 28 : 28;
fn wt_6(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 98), 1, 105), 2, 110), 3, 97), 4, 114), 5, 121), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 98), 12, 105), 13, 110), 14, 97), 15, 114), 16, 121), 17, 95), 18, 102), 19, 108), 20, 111), 21, 111), 22, 114), 23, 95), 24, 98), 25, 108), 26, 111), 27, 99), 28, 107), 29, 115), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_7(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 98), 1, 105), 2, 110), 3, 97), 4, 114), 5, 121), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 98), 12, 105), 13, 110), 14, 97), 15, 114), 16, 121), 17, 95), 18, 112), 19, 104), 20, 121), 21, 115), 22, 105), 23, 99), 24, 97), 25, 108), 26, 95), 27, 98), 28, 121), 29, 116), 30, 101), 31, 115), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_8(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 98), 1, 105), 2, 110), 3, 97), 4, 114), 5, 121), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 98), 12, 105), 13, 110), 14, 97), 15, 114), 16, 121), 17, 95), 18, 114), 19, 101), 20, 99), 21, 111), 22, 114), 23, 100), 24, 95), 25, 108), 26, 101), 27, 110), 28, 103), 29, 116), 30, 104), 31, 46), 32, 101), 33, 108), 34, 102), 35, 0) in (p >= 0) ? 35 : 35;
fn wt_9(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 98), 1, 105), 2, 110), 3, 97), 4, 114), 5, 121), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 98), 12, 105), 13, 110), 14, 97), 15, 114), 16, 121), 17, 95), 18, 114), 19, 101), 20, 99), 21, 111), 22, 114), 23, 100), 24, 95), 25, 111), 26, 102), 27, 102), 28, 115), 29, 101), 30, 116), 31, 46), 32, 101), 33, 108), 34, 102), 35, 0) in (p >= 0) ? 35 : 35;
fn wt_10(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 101), 1, 108), 2, 102), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 101), 9, 108), 10, 102), 11, 46), 12, 101), 13, 108), 14, 102), 15, 0) in (p >= 0) ? 15 : 15;
fn wt_11(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 97), 19, 98), 20, 115), 21, 111), 22, 114), 23, 98), 24, 46), 25, 101), 26, 108), 27, 102), 28, 0) in (p >= 0) ? 28 : 28;
fn wt_12(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 97), 19, 98), 20, 115), 21, 111), 22, 114), 23, 98), 24, 95), 25, 98), 26, 97), 27, 116), 28, 99), 29, 104), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_13(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 99), 19, 104), 20, 105), 21, 95), 22, 119), 23, 111), 24, 114), 25, 100), 26, 46), 27, 101), 28, 108), 29, 102), 30, 0) in (p >= 0) ? 30 : 30;
fn wt_14(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 112), 19, 101), 20, 114), 21, 109), 22, 117), 23, 116), 24, 101), 25, 46), 26, 101), 27, 108), 28, 102), 29, 0) in (p >= 0) ? 29 : 29;
fn wt_15(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 112), 19, 105), 20, 95), 21, 100), 22, 101), 23, 115), 24, 116), 25, 46), 26, 101), 27, 108), 28, 102), 29, 0) in (p >= 0) ? 29 : 29;
fn wt_16(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 114), 19, 104), 20, 111), 21, 46), 22, 101), 23, 108), 24, 102), 25, 0) in (p >= 0) ? 25 : 25;
fn wt_17(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 114), 19, 111), 20, 116), 21, 46), 22, 101), 23, 108), 24, 102), 25, 0) in (p >= 0) ? 25 : 25;
fn wt_18(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 107), 1, 101), 2, 99), 3, 99), 4, 97), 5, 107), 6, 47), 7, 98), 8, 105), 9, 110), 10, 47), 11, 107), 12, 101), 13, 99), 14, 99), 15, 97), 16, 107), 17, 95), 18, 114), 19, 111), 20, 119), 21, 95), 22, 115), 23, 116), 24, 97), 25, 114), 26, 116), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_19(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 102), 28, 111), 29, 114), 30, 119), 31, 97), 32, 114), 33, 100), 34, 46), 35, 101), 36, 108), 37, 102), 38, 0) in (p >= 0) ? 38 : 38;
fn wt_20(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 105), 28, 110), 29, 118), 30, 101), 31, 114), 32, 115), 33, 101), 34, 46), 35, 101), 36, 108), 37, 102), 38, 0) in (p >= 0) ? 38 : 38;
fn wt_21(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 109), 28, 117), 29, 108), 30, 116), 31, 105), 32, 112), 33, 108), 34, 121), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_22(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 110), 28, 111), 29, 114), 30, 109), 31, 46), 32, 101), 33, 108), 34, 102), 35, 0) in (p >= 0) ? 35 : 35;
fn wt_23(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 112), 28, 111), 29, 108), 30, 121), 31, 95), 32, 97), 33, 100), 34, 100), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_24(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 112), 28, 111), 29, 108), 30, 121), 31, 95), 32, 100), 33, 111), 34, 116), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_25(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 100), 24, 115), 25, 97), 26, 95), 27, 112), 28, 111), 29, 108), 30, 121), 31, 95), 32, 115), 33, 117), 34, 98), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_26(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 100), 3, 115), 4, 97), 5, 45), 6, 112), 7, 114), 8, 111), 9, 116), 10, 111), 11, 99), 12, 111), 13, 108), 14, 47), 15, 98), 16, 105), 17, 110), 18, 47), 19, 109), 20, 108), 21, 100), 22, 115), 23, 97), 24, 45), 25, 112), 26, 114), 27, 111), 28, 116), 29, 111), 30, 99), 31, 111), 32, 108), 33, 46), 34, 101), 35, 108), 36, 102), 37, 0) in (p >= 0) ? 37 : 37;
fn wt_27(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 99), 28, 111), 29, 109), 30, 112), 31, 114), 32, 101), 33, 115), 34, 115), 35, 95), 36, 112), 37, 111), 38, 108), 39, 121), 40, 46), 41, 101), 42, 108), 43, 102), 44, 0) in (p >= 0) ? 44 : 44;
fn wt_28(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 100), 28, 101), 29, 99), 30, 111), 31, 109), 32, 112), 33, 114), 34, 101), 35, 115), 36, 115), 37, 95), 38, 112), 39, 111), 40, 108), 41, 121), 42, 46), 43, 101), 44, 108), 45, 102), 46, 0) in (p >= 0) ? 46 : 46;
fn wt_29(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 100), 28, 111), 29, 116), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_30(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 102), 28, 111), 29, 114), 30, 119), 31, 97), 32, 114), 33, 100), 34, 46), 35, 101), 36, 108), 37, 102), 38, 0) in (p >= 0) ? 38 : 38;
fn wt_31(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 105), 28, 110), 29, 118), 30, 101), 31, 114), 32, 115), 33, 101), 34, 46), 35, 101), 36, 108), 37, 102), 38, 0) in (p >= 0) ? 38 : 38;
fn wt_32(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 109), 28, 117), 29, 108), 30, 116), 31, 105), 32, 112), 33, 108), 34, 121), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_33(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 110), 28, 111), 29, 105), 30, 115), 31, 101), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_34(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 112), 28, 111), 29, 108), 30, 121), 31, 95), 32, 97), 33, 100), 34, 100), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_35(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 111), 8, 108), 9, 121), 10, 110), 11, 111), 12, 109), 13, 105), 14, 97), 15, 108), 16, 47), 17, 98), 18, 105), 19, 110), 20, 47), 21, 109), 22, 108), 23, 107), 24, 101), 25, 109), 26, 95), 27, 112), 28, 111), 29, 108), 30, 121), 31, 95), 32, 115), 33, 117), 34, 98), 35, 46), 36, 101), 37, 108), 38, 102), 39, 0) in (p >= 0) ? 39 : 39;
fn wt_36(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 109), 1, 108), 2, 107), 3, 101), 4, 109), 5, 45), 6, 112), 7, 114), 8, 111), 9, 116), 10, 111), 11, 99), 12, 111), 13, 108), 14, 47), 15, 98), 16, 105), 17, 110), 18, 47), 19, 109), 20, 108), 21, 107), 22, 101), 23, 109), 24, 45), 25, 112), 26, 114), 27, 111), 28, 116), 29, 111), 30, 99), 31, 111), 32, 108), 33, 46), 34, 101), 35, 108), 36, 102), 37, 0) in (p >= 0) ? 37 : 37;
fn wt_37(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 112), 1, 110), 2, 103), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 99), 9, 111), 10, 109), 11, 112), 12, 114), 13, 101), 14, 115), 15, 115), 16, 105), 17, 111), 18, 110), 19, 95), 20, 116), 21, 114), 22, 97), 23, 110), 24, 115), 25, 102), 26, 111), 27, 114), 28, 109), 29, 46), 30, 101), 31, 108), 32, 102), 33, 0) in (p >= 0) ? 33 : 33;
fn wt_38(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 112), 1, 110), 2, 103), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 112), 9, 110), 10, 103), 11, 95), 12, 101), 13, 110), 14, 99), 15, 111), 16, 100), 17, 101), 18, 46), 19, 101), 20, 108), 21, 102), 22, 0) in (p >= 0) ? 22 : 22;
fn wt_39(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 112), 1, 110), 2, 103), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 112), 9, 110), 10, 103), 11, 100), 12, 95), 13, 101), 14, 120), 15, 116), 16, 114), 17, 97), 18, 99), 19, 116), 20, 46), 21, 101), 22, 108), 23, 102), 24, 0) in (p >= 0) ? 24 : 24;
fn wt_40(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 112), 1, 110), 2, 103), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 112), 9, 110), 10, 103), 11, 100), 12, 95), 13, 102), 14, 105), 15, 110), 16, 105), 17, 115), 18, 104), 19, 46), 20, 101), 21, 108), 22, 102), 23, 0) in (p >= 0) ? 23 : 23;
fn wt_41(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 112), 1, 110), 2, 103), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 112), 9, 110), 10, 103), 11, 100), 12, 95), 13, 105), 14, 110), 15, 115), 16, 112), 17, 101), 18, 99), 19, 116), 20, 46), 21, 101), 22, 108), 23, 102), 24, 0) in (p >= 0) ? 24 : 24;
fn wt_42(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 112), 1, 110), 2, 103), 3, 47), 4, 98), 5, 105), 6, 110), 7, 47), 8, 112), 9, 110), 10, 103), 11, 100), 12, 95), 13, 112), 14, 108), 15, 97), 16, 110), 17, 46), 18, 101), 19, 108), 20, 102), 21, 0) in (p >= 0) ? 21 : 21;
fn wt_43(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 103), 8, 101), 9, 111), 10, 109), 11, 101), 12, 116), 13, 114), 14, 121), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 114), 21, 103), 22, 95), 23, 109), 24, 97), 25, 115), 26, 107), 27, 95), 28, 98), 29, 97), 30, 110), 31, 100), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_44(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 105), 8, 109), 9, 97), 10, 103), 11, 101), 12, 47), 13, 98), 14, 105), 15, 110), 16, 47), 17, 105), 18, 109), 19, 97), 20, 103), 21, 101), 22, 95), 23, 99), 24, 111), 25, 109), 26, 112), 27, 111), 28, 115), 29, 105), 30, 116), 31, 101), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_45(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 105), 8, 109), 9, 97), 10, 103), 11, 101), 12, 47), 13, 98), 14, 105), 15, 110), 16, 47), 17, 105), 18, 109), 19, 97), 20, 103), 21, 101), 22, 95), 23, 114), 24, 101), 25, 115), 26, 105), 27, 122), 28, 101), 29, 46), 30, 101), 31, 108), 32, 102), 33, 0) in (p >= 0) ? 33 : 33;
fn wt_46(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 105), 8, 109), 9, 97), 10, 103), 11, 101), 12, 47), 13, 98), 14, 105), 15, 110), 16, 47), 17, 105), 18, 109), 19, 97), 20, 103), 21, 101), 22, 95), 23, 116), 24, 114), 25, 97), 26, 110), 27, 115), 28, 102), 29, 111), 30, 114), 31, 109), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_47(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 105), 8, 109), 9, 97), 10, 103), 11, 101), 12, 47), 13, 98), 14, 105), 15, 110), 16, 47), 17, 105), 18, 109), 19, 97), 20, 103), 21, 101), 22, 95), 23, 116), 24, 114), 25, 97), 26, 110), 27, 115), 28, 102), 29, 111), 30, 114), 31, 109), 32, 95), 33, 118), 34, 97), 35, 108), 36, 117), 37, 101), 38, 115), 39, 46), 40, 101), 41, 108), 42, 102), 43, 0) in (p >= 0) ? 43 : 43;
fn wt_48(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 102), 22, 105), 23, 108), 24, 108), 25, 46), 26, 101), 27, 108), 28, 102), 29, 0) in (p >= 0) ? 29 : 29;
fn wt_49(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 103), 22, 114), 23, 97), 24, 100), 25, 105), 26, 101), 27, 110), 28, 116), 29, 46), 30, 101), 31, 108), 32, 102), 33, 0) in (p >= 0) ? 33 : 33;
fn wt_50(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 112), 22, 104), 23, 97), 24, 115), 25, 101), 26, 95), 27, 114), 28, 111), 29, 119), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_51(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 112), 22, 114), 23, 111), 24, 103), 25, 114), 26, 97), 27, 109), 28, 46), 29, 101), 30, 108), 31, 102), 32, 0) in (p >= 0) ? 32 : 32;
fn wt_52(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 114), 22, 97), 23, 109), 24, 112), 25, 46), 26, 101), 27, 108), 28, 102), 29, 0) in (p >= 0) ? 29 : 29;
fn wt_53(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 114), 22, 101), 23, 115), 24, 111), 25, 108), 26, 118), 27, 101), 28, 46), 29, 101), 30, 108), 31, 102), 32, 0) in (p >= 0) ? 32 : 32;
fn wt_54(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 116), 22, 97), 23, 98), 24, 108), 25, 101), 26, 115), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_55(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 116), 22, 104), 23, 114), 24, 101), 25, 115), 26, 104), 27, 111), 28, 108), 29, 100), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_56(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 97), 2, 115), 3, 116), 4, 101), 5, 114), 6, 45), 7, 112), 8, 105), 9, 120), 10, 101), 11, 108), 12, 115), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 114), 19, 112), 20, 95), 21, 116), 22, 105), 23, 108), 24, 101), 25, 46), 26, 101), 27, 108), 28, 102), 29, 0) in (p >= 0) ? 29 : 29;
fn wt_57(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 114), 1, 111), 2, 119), 3, 45), 4, 112), 5, 97), 6, 103), 7, 101), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 114), 14, 111), 15, 119), 16, 45), 17, 112), 18, 97), 19, 103), 20, 101), 21, 46), 22, 101), 23, 108), 24, 102), 25, 0) in (p >= 0) ? 25 : 25;
fn wt_58(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 115), 1, 101), 2, 97), 3, 114), 4, 99), 5, 104), 6, 45), 7, 107), 8, 101), 9, 114), 10, 110), 11, 101), 12, 108), 13, 47), 14, 98), 15, 105), 16, 110), 17, 47), 18, 115), 19, 101), 20, 97), 21, 114), 22, 99), 23, 104), 24, 45), 25, 107), 26, 101), 27, 114), 28, 110), 29, 101), 30, 108), 31, 46), 32, 101), 33, 108), 34, 102), 35, 0) in (p >= 0) ? 35 : 35;
fn wt_59(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 115), 1, 111), 2, 117), 3, 114), 4, 99), 5, 101), 6, 45), 7, 108), 8, 105), 9, 110), 10, 107), 11, 47), 12, 98), 13, 105), 14, 110), 15, 47), 16, 115), 17, 111), 18, 117), 19, 114), 20, 99), 21, 101), 22, 45), 23, 108), 24, 105), 25, 110), 26, 107), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_60(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 115), 1, 116), 2, 111), 3, 114), 4, 97), 5, 103), 6, 101), 7, 45), 8, 116), 9, 114), 10, 101), 11, 101), 12, 47), 13, 98), 14, 105), 15, 110), 16, 47), 17, 115), 18, 116), 19, 111), 20, 114), 21, 97), 22, 103), 23, 101), 24, 45), 25, 116), 26, 114), 27, 101), 28, 101), 29, 46), 30, 101), 31, 108), 32, 102), 33, 0) in (p >= 0) ? 33 : 33;
fn wt_61(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 115), 1, 116), 2, 111), 3, 114), 4, 97), 5, 103), 6, 101), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 115), 13, 116), 14, 111), 15, 114), 16, 97), 17, 103), 18, 101), 19, 46), 20, 101), 21, 108), 22, 102), 23, 0) in (p >= 0) ? 23 : 23;
fn wt_62(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 110), 2, 105), 3, 99), 4, 111), 5, 100), 6, 101), 7, 45), 8, 110), 9, 102), 10, 99), 11, 47), 12, 98), 13, 105), 14, 110), 15, 47), 16, 110), 17, 102), 18, 99), 19, 95), 20, 99), 21, 111), 22, 109), 23, 112), 24, 111), 25, 115), 26, 101), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_63(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 110), 2, 105), 3, 99), 4, 111), 5, 100), 6, 101), 7, 47), 8, 98), 9, 105), 10, 110), 11, 47), 12, 117), 13, 110), 14, 105), 15, 99), 16, 111), 17, 100), 18, 101), 19, 46), 20, 101), 21, 108), 22, 102), 23, 0) in (p >= 0) ? 23 : 23;
fn wt_64(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 116), 2, 102), 3, 56), 4, 45), 5, 103), 6, 97), 7, 112), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 117), 14, 116), 15, 102), 16, 56), 17, 95), 18, 100), 19, 101), 20, 99), 21, 111), 22, 100), 23, 101), 24, 46), 25, 101), 26, 108), 27, 102), 28, 0) in (p >= 0) ? 28 : 28;
fn wt_65(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 116), 2, 102), 3, 56), 4, 45), 5, 103), 6, 97), 7, 112), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 117), 14, 116), 15, 102), 16, 56), 17, 95), 18, 101), 19, 110), 20, 99), 21, 111), 22, 100), 23, 101), 24, 46), 25, 101), 26, 108), 27, 102), 28, 0) in (p >= 0) ? 28 : 28;
fn wt_66(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 116), 2, 102), 3, 56), 4, 45), 5, 103), 6, 97), 7, 112), 8, 47), 9, 98), 10, 105), 11, 110), 12, 47), 13, 117), 14, 116), 15, 102), 16, 56), 17, 95), 18, 115), 19, 111), 20, 117), 21, 114), 22, 99), 23, 101), 24, 95), 25, 102), 26, 114), 27, 97), 28, 109), 29, 101), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_67(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 116), 2, 102), 3, 56), 4, 47), 5, 98), 6, 105), 7, 110), 8, 47), 9, 117), 10, 116), 11, 102), 12, 56), 13, 95), 14, 116), 15, 97), 16, 105), 17, 108), 18, 46), 19, 101), 20, 108), 21, 102), 22, 0) in (p >= 0) ? 22 : 22;
fn wt_68(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 117), 1, 116), 2, 102), 3, 56), 4, 47), 5, 98), 6, 105), 7, 110), 8, 47), 9, 117), 10, 116), 11, 102), 12, 56), 13, 95), 14, 118), 15, 97), 16, 108), 17, 105), 18, 100), 19, 95), 20, 115), 21, 99), 22, 97), 23, 108), 24, 97), 25, 114), 26, 46), 27, 101), 28, 108), 29, 102), 30, 0) in (p >= 0) ? 30 : 30;
fn wt_69(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 119), 1, 111), 2, 114), 3, 100), 4, 45), 5, 112), 6, 111), 7, 108), 8, 121), 9, 110), 10, 111), 11, 109), 12, 105), 13, 97), 14, 108), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 119), 21, 112), 22, 95), 23, 99), 24, 97), 25, 110), 26, 111), 27, 110), 28, 105), 29, 99), 30, 97), 31, 108), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_70(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 119), 1, 111), 2, 114), 3, 100), 4, 45), 5, 112), 6, 111), 7, 108), 8, 121), 9, 110), 10, 111), 11, 109), 12, 105), 13, 97), 14, 108), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 119), 21, 112), 22, 95), 23, 99), 24, 111), 25, 109), 26, 112), 27, 111), 28, 115), 29, 101), 30, 46), 31, 101), 32, 108), 33, 102), 34, 0) in (p >= 0) ? 34 : 34;
fn wt_71(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 119), 1, 111), 2, 114), 3, 100), 4, 45), 5, 112), 6, 111), 7, 108), 8, 121), 9, 110), 10, 111), 11, 109), 12, 105), 13, 97), 14, 108), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 119), 21, 112), 22, 95), 23, 112), 24, 111), 25, 119), 26, 101), 27, 114), 28, 46), 29, 101), 30, 108), 31, 102), 32, 0) in (p >= 0) ? 32 : 32;
fn wt_72(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 119), 1, 111), 2, 114), 3, 100), 4, 45), 5, 112), 6, 111), 7, 108), 8, 121), 9, 110), 10, 111), 11, 109), 12, 105), 13, 97), 14, 108), 15, 47), 16, 98), 17, 105), 18, 110), 19, 47), 20, 119), 21, 112), 22, 95), 23, 116), 24, 114), 25, 97), 26, 110), 27, 115), 28, 102), 29, 111), 30, 114), 31, 109), 32, 46), 33, 101), 34, 108), 35, 102), 36, 0) in (p >= 0) ? 36 : 36;
fn wt_73(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 120), 1, 56), 2, 54), 3, 45), 4, 99), 5, 111), 6, 100), 7, 101), 8, 103), 9, 101), 10, 110), 11, 47), 12, 98), 13, 105), 14, 110), 15, 47), 16, 120), 17, 56), 18, 54), 19, 45), 20, 99), 21, 111), 22, 100), 23, 101), 24, 103), 25, 101), 26, 110), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn wt_74(dst:int) -> int = let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(dst, 0, 120), 1, 56), 2, 54), 3, 45), 4, 99), 5, 111), 6, 110), 7, 116), 8, 114), 9, 111), 10, 108), 11, 47), 12, 98), 13, 105), 14, 110), 15, 47), 16, 120), 17, 56), 18, 54), 19, 45), 20, 99), 21, 111), 22, 110), 23, 116), 24, 114), 25, 111), 26, 108), 27, 46), 28, 101), 29, 108), 30, 102), 31, 0) in (p >= 0) ? 31 : 31;
fn write_target(idx:int, dst:int) -> int = (idx <= 37) ? ((idx <= 18) ? ((idx <= 9) ? ((idx <= 4) ? ((idx <= 2) ? ((idx <= 1) ? ((idx <= 0) ? (wt_0(dst)) : (wt_1(dst))) : (wt_2(dst))) : ((idx <= 3) ? (wt_3(dst)) : (wt_4(dst)))) : ((idx <= 7) ? ((idx <= 6) ? ((idx <= 5) ? (wt_5(dst)) : (wt_6(dst))) : (wt_7(dst))) : ((idx <= 8) ? (wt_8(dst)) : (wt_9(dst))))) : ((idx <= 14) ? ((idx <= 12) ? ((idx <= 11) ? ((idx <= 10) ? (wt_10(dst)) : (wt_11(dst))) : (wt_12(dst))) : ((idx <= 13) ? (wt_13(dst)) : (wt_14(dst)))) : ((idx <= 16) ? ((idx <= 15) ? (wt_15(dst)) : (wt_16(dst))) : ((idx <= 17) ? (wt_17(dst)) : (wt_18(dst)))))) : ((idx <= 28) ? ((idx <= 23) ? ((idx <= 21) ? ((idx <= 20) ? ((idx <= 19) ? (wt_19(dst)) : (wt_20(dst))) : (wt_21(dst))) : ((idx <= 22) ? (wt_22(dst)) : (wt_23(dst)))) : ((idx <= 26) ? ((idx <= 25) ? ((idx <= 24) ? (wt_24(dst)) : (wt_25(dst))) : (wt_26(dst))) : ((idx <= 27) ? (wt_27(dst)) : (wt_28(dst))))) : ((idx <= 33) ? ((idx <= 31) ? ((idx <= 30) ? ((idx <= 29) ? (wt_29(dst)) : (wt_30(dst))) : (wt_31(dst))) : ((idx <= 32) ? (wt_32(dst)) : (wt_33(dst)))) : ((idx <= 35) ? ((idx <= 34) ? (wt_34(dst)) : (wt_35(dst))) : ((idx <= 36) ? (wt_36(dst)) : (wt_37(dst))))))) : ((idx <= 56) ? ((idx <= 47) ? ((idx <= 42) ? ((idx <= 40) ? ((idx <= 39) ? ((idx <= 38) ? (wt_38(dst)) : (wt_39(dst))) : (wt_40(dst))) : ((idx <= 41) ? (wt_41(dst)) : (wt_42(dst)))) : ((idx <= 45) ? ((idx <= 44) ? ((idx <= 43) ? (wt_43(dst)) : (wt_44(dst))) : (wt_45(dst))) : ((idx <= 46) ? (wt_46(dst)) : (wt_47(dst))))) : ((idx <= 52) ? ((idx <= 50) ? ((idx <= 49) ? ((idx <= 48) ? (wt_48(dst)) : (wt_49(dst))) : (wt_50(dst))) : ((idx <= 51) ? (wt_51(dst)) : (wt_52(dst)))) : ((idx <= 54) ? ((idx <= 53) ? (wt_53(dst)) : (wt_54(dst))) : ((idx <= 55) ? (wt_55(dst)) : (wt_56(dst)))))) : ((idx <= 65) ? ((idx <= 61) ? ((idx <= 59) ? ((idx <= 58) ? ((idx <= 57) ? (wt_57(dst)) : (wt_58(dst))) : (wt_59(dst))) : ((idx <= 60) ? (wt_60(dst)) : (wt_61(dst)))) : ((idx <= 63) ? ((idx <= 62) ? (wt_62(dst)) : (wt_63(dst))) : ((idx <= 64) ? (wt_64(dst)) : (wt_65(dst))))) : ((idx <= 70) ? ((idx <= 68) ? ((idx <= 67) ? ((idx <= 66) ? (wt_66(dst)) : (wt_67(dst))) : (wt_68(dst))) : ((idx <= 69) ? (wt_69(dst)) : (wt_70(dst)))) : ((idx <= 72) ? ((idx <= 71) ? (wt_71(dst)) : (wt_72(dst))) : ((idx <= 73) ? (wt_73(dst)) : (wt_74(dst)))))));

// Flag comparisons
fn eq_flag_neg(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==115&&ub(s,3)==101&&ub(s,4)==108&&ub(s,5)==102&&ub(s,6)==45&&
   ub(s,7)==116&&ub(s,8)==101&&ub(s,9)==115&&ub(s,10)==116&&ub(s,11)==45&&
   ub(s,12)==110&&ub(s,13)==101&&ub(s,14)==103&&ub(s,15)==97&&ub(s,16)==116&&ub(s,17)==105&&ub(s,18)==118&&ub(s,19)==101&&ub(s,20)==0) ? 1 : 0;

fn eq_flag_check(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==99&&ub(s,3)==104&&ub(s,4)==101&&ub(s,5)==99&&ub(s,6)==107&&ub(s,7)==45&&
   ub(s,8)==102&&ub(s,9)==105&&ub(s,10)==108&&ub(s,11)==101&&ub(s,12)==0) ? 1 : 0;

fn eq_flag_json(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==106&&ub(s,3)==115&&ub(s,4)==111&&ub(s,5)==110&&ub(s,6)==0) ? 1 : 0;

fn eq_flag_root(s:int) -> int =
  (ub(s,0)==45&&ub(s,1)==45&&ub(s,2)==114&&ub(s,3)==111&&ub(s,4)==111&&ub(s,5)==116&&ub(s,6)==0) ? 1 : 0;

// FIPS 180-4 SHA-256
fn sha_init_k(m:int) -> int =
  let m = wr32(m, 0, 1116352408) in let m = wr32(m, 4, 1899447441) in let m = wr32(m, 8, 3049323471) in let m = wr32(m, 12, 3921009573) in
  let m = wr32(m, 16, 961987163) in let m = wr32(m, 20, 1508970993) in let m = wr32(m, 24, 2453635748) in let m = wr32(m, 28, 2870763221) in
  let m = wr32(m, 32, 3624381080) in let m = wr32(m, 36, 310598401) in let m = wr32(m, 40, 607225278) in let m = wr32(m, 44, 1426881987) in
  let m = wr32(m, 48, 1925078388) in let m = wr32(m, 52, 2162078206) in let m = wr32(m, 56, 2614888103) in let m = wr32(m, 60, 3248222580) in
  let m = wr32(m, 64, 3835390401) in let m = wr32(m, 68, 4022224774) in let m = wr32(m, 72, 264347078) in let m = wr32(m, 76, 604807628) in
  let m = wr32(m, 80, 770255983) in let m = wr32(m, 84, 1249150122) in let m = wr32(m, 88, 1555081692) in let m = wr32(m, 92, 1996064986) in
  let m = wr32(m, 96, 2554220882) in let m = wr32(m, 100, 2821834349) in let m = wr32(m, 104, 2952996808) in let m = wr32(m, 108, 3210313671) in
  let m = wr32(m, 112, 3336571891) in let m = wr32(m, 116, 3584528711) in let m = wr32(m, 120, 113926993) in let m = wr32(m, 124, 338241895) in
  let m = wr32(m, 128, 666307205) in let m = wr32(m, 132, 773529912) in let m = wr32(m, 136, 1294757372) in let m = wr32(m, 140, 1396182291) in
  let m = wr32(m, 144, 1695183700) in let m = wr32(m, 148, 1986661051) in let m = wr32(m, 152, 2177026350) in let m = wr32(m, 156, 2456956037) in
  let m = wr32(m, 160, 2730485921) in let m = wr32(m, 164, 2820302411) in let m = wr32(m, 168, 3259730800) in let m = wr32(m, 172, 3345764771) in
  let m = wr32(m, 176, 3516065817) in let m = wr32(m, 180, 3600352804) in let m = wr32(m, 184, 4094571909) in let m = wr32(m, 188, 275423344) in
  let m = wr32(m, 192, 430227734) in let m = wr32(m, 196, 506948616) in let m = wr32(m, 200, 659060556) in let m = wr32(m, 204, 883997877) in
  let m = wr32(m, 208, 958139571) in let m = wr32(m, 212, 1322822218) in let m = wr32(m, 216, 1537002063) in let m = wr32(m, 220, 1747873779) in
  let m = wr32(m, 224, 1955562222) in let m = wr32(m, 228, 2024104815) in let m = wr32(m, 232, 2227730452) in let m = wr32(m, 236, 2361852424) in
  let m = wr32(m, 240, 2428436474) in let m = wr32(m, 244, 2756734187) in let m = wr32(m, 248, 3204031479) in let m = wr32(m, 252, 3329325298) in m;

fn sha_init_h(m:int) -> int =
  let m = wr32(m, 512+0, 1779033703) in let m = wr32(m, 512+4, 3144134277) in
  let m = wr32(m, 512+8, 1013904242) in let m = wr32(m, 512+12, 2773480762) in
  let m = wr32(m, 512+16, 1359893119) in let m = wr32(m, 512+20, 2600822924) in
  let m = wr32(m, 512+24, 528734635) in let m = wr32(m, 512+28, 1541459225) in m;

fn sha_load_w_step(m:int, i:int) -> int =
  (i < 16) ? wr32(m, 256 + i*4, rd32_be(m, 576 + i*4)) :
  let w15 = rd32(m, 256 + (i-15)*4) in let w2 = rd32(m, 256 + (i-2)*4) in
  let w16 = rd32(m, 256 + (i-16)*4) in let w7 = rd32(m, 256 + (i-7)*4) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  wr32(m, 256 + i*4, (w16 + s0 + w7 + s1) & 4294967295);

fn sha_round_step(m:int, i:int) -> int =
  let a = rd32(m, 544) in let b = rd32(m, 548) in let c = rd32(m, 552) in let d = rd32(m, 556) in
  let e = rd32(m, 560) in let f = rd32(m, 564) in let g = rd32(m, 568) in let h = rd32(m, 572) in
  let S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ (((e ^ 4294967295) & g) & 4294967295) in
  let t1 = (h + S1 + ch + rd32(m, i*4) + rd32(m, 256 + i*4)) & 4294967295 in
  let S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & b) ^ (a & c) ^ (b & c) in
  let t2 = (S0 + maj) & 4294967295 in
  let m1 = wr32(m, 572, g) in let m2 = wr32(m1, 568, f) in let m3 = wr32(m2, 564, e) in
  let m4 = wr32(m3, 560, (d + t1) & 4294967295) in
  let m5 = wr32(m4, 556, c) in let m6 = wr32(m5, 552, b) in let m7 = wr32(m6, 548, a) in
  wr32(m7, 544, (t1 + t2) & 4294967295);

fn sha_copy_h_to_w(m:int, i:int) -> int = wr32(m, 544 + i*4, rd32(m, 512 + i*4));
fn sha_add_w_to_h(m:int, i:int) -> int = wr32(m, 512 + i*4, (rd32(m, 512 + i*4) + rd32(m, 544 + i*4)) & 4294967295);

fn sha_compress(m:int) -> int =
  iterate(sha_add_w_to_h, 8, iterate(sha_round_step, 64, iterate(sha_copy_h_to_w, 8, iterate(sha_load_w_step, 64, m))));

fn sha_fill_blk_byte(m:int, i:int) -> int =
  let pos = rd64(m, 720) + i in let slen = rd64(m, 712) in
  wr_b(m, 576 + i, (pos < slen) ? ub(rd64(m, 704), pos) : ((pos == slen) ? 128 : 0));

fn sha_block_step(m:int, blk_idx:int) -> int =
  let off = rd64(m, 720) in let slen = rd64(m, 712) in
  let total_blks = (slen + 9 + 63) / 64 in
  (blk_idx >= total_blks) ? m :
  let m1 = iterate(sha_fill_blk_byte, 64, m) in
  let m2 = (blk_idx == total_blks - 1) ?
    let bits = slen * 8 in
    wr32_be(wr32_be(m1, 576 + 56, (bits >> 32) & 4294967295), 576 + 60, bits & 4294967295) : m1 in
  wr64(sha_compress(m2), 720, off + 64);

fn hex_nib(n:int) -> int = (n < 10) ? (48 + n) : (87 + n);

fn sha_hex_step(m:int, i:int) -> int =
  let w = rd32(m, 512 + i*4) in
  let b0 = (w >> 24) & 255 in let b1 = (w >> 16) & 255 in let b2 = (w >> 8) & 255 in let b3 = w & 255 in
  let o = 640 + i*8 in
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(m, o, hex_nib(b0>>4)), o+1, hex_nib(b0&15)), o+2, hex_nib(b1>>4)), o+3, hex_nib(b1&15)), o+4, hex_nib(b2>>4)), o+5, hex_nib(b2&15)), o+6, hex_nib(b3>>4)), o+7, hex_nib(b3&15));

fn sha256_hex(sha:int, src:int, slen:int) -> int =
  let m3 = wr64(wr64(wr64(sha_init_h(sha_init_k(sha)), 704, src), 712, slen), 720, 0) in
  iterate(sha_hex_step, 8, iterate(sha_block_step, (slen + 9 + 63) / 64, m3));

// --- ELF64 zero-libc check ---
fn elf_ph_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let ptype = rd32(rd64(st, 0), rd64(st, 16) + i * rd64(st, 24)) in
  (ptype == 3) ? wr64(st, 32, 0 - 15) :
  (ptype == 2) ? wr64(st, 32, 0 - 16) : st;

fn elf_sh_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let shtype = rd32(rd64(st, 0), rd64(st, 16) + i * rd64(st, 24) + 4) in
  (shtype == 6) ? wr64(st, 32, 0 - 18) : st;

fn check_elf64_zero_libc(buf:int, len:int, scr:int) -> int =
  (len < 64) ? (0 - 10) :
  (ub(buf, 0) != 127 || ub(buf, 1) != 69 || ub(buf, 2) != 76 || ub(buf, 3) != 70) ? (0 - 11) :
  (ub(buf, 4) != 2 || ub(buf, 5) != 1) ? (0 - 12) :
  (rd16(buf, 18) != 62) ? (0 - 13) :
  let phoff = rd64(buf, 32) in
  let shoff = rd64(buf, 40) in
  let phentsize = rd16(buf, 54) in
  let phnum = rd16(buf, 56) in
  let shentsize = rd16(buf, 58) in
  let shnum = rd16(buf, 60) in
  (phentsize < 56 || phoff + phnum * phentsize > len) ? (0 - 14) :
  let prc = rd64(iterate(elf_ph_step, phnum, wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, phoff), 24, phentsize), 32, 0)), 32) in
  (prc != 0) ? prc :
  (shoff == 0 || shnum == 0) ? 0 :
  (shentsize < 64 || shoff + shnum * shentsize > len) ? (0 - 17) :
  rd64(iterate(elf_sh_step, shnum, wr64(wr64(wr64(wr64(wr64(scr, 0, buf), 8, len), 16, shoff), 24, shentsize), 32, 0)), 32);

// --- File read ---
effect(read)
fn rd_loop_step(st:int, i:int) -> int =
  (rd64(st, 32) != 0) ? st :
  let got = rd64(st, 24) in let sz = rd64(st, 16) in
  (got >= sz) ? wr64(st, 32, 1) :
  let r = fx_read(rd64(st, 0), rd64(st, 8) + got, sz - got) in
  (r <= 0) ? wr64(wr64(st, 32, 1), 40, 0 - 1) : wr64(st, 24, got + r);

// Read file into buf with O_NOFOLLOW; returns size >= 0 or negative error
effect(openat, read, close)
fn read_manifest_file(path:int, mbuf:int, stbuf:int, rdst:int) -> int =
  (fx_lstat(path, stbuf) < 0) ? (0 - 21) :
  let mode = rd32(stbuf, 24) in
  ((mode & 61440) != 32768) ? (0 - 21) :
  let sz = rd64(stbuf, 48) in
  (sz <= 0 || sz >= 65536) ? (0 - 22) :
  let fd = fx_open_ro(path) in (fd < 0) ? (0 - 21) :
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(rdst, 0, fd), 8, mbuf), 16, sz), 24, 0), 32, 0), 40, 0) in
  let s1 = iterate(rd_loop_step, 1024, s0) in
  let cl = fx_close(fd) in
  (cl >= 0 && rd64(s1, 40) != 0) ? (0 - 22) : (rd64(s1, 24) != sz) ? (0 - 22) : sz;

// --- Manifest verification ---
fn find_slash_step(st:int, i:int) -> int =
  (rd64(st, 16) != 0) ? st :
  (ub(rd64(st, 0), i) == 47) ? wr64(wr64(st, 8, i), 16, 1) : st;

fn find_nl_step(st:int, i:int) -> int =
  (rd64(st, 24) != 0) ? st :
  let p = rd64(st, 8) in let got = rd64(st, 16) in
  (p >= got) ? wr64(st, 24, 1) :
  (ub(rd64(st, 0), p) == 10) ? wr64(st, 24, 1) : wr64(st, 8, p + 1);

fn check_hex64_step(st:int, i:int) -> int =
  (rd64(st, 16) == 0) ? st :
  (is_hex(ub(rd64(st, 0), rd64(st, 8) + i)) == 0) ? wr64(st, 16, 0) : st;

fn mline_step(mst:int, iter_i:int) -> int =
  (rd64(mst, 48) != 0) ? mst :
  let pos = rd64(mst, 24) in
  let got = rd64(mst, 32) in
  (pos >= got) ? wr64(mst, 48, 1) :
  let mbuf = rd64(mst, 0) in
  let scr = rd64(mst, 56) in
  let nls = iterate(find_nl_step, got - pos + 1, wr64(wr64(wr64(wr64(scr, 0, mbuf), 8, pos), 16, got), 24, 0)) in
  let nl = rd64(nls, 8) in
  let raw_ll = nl - pos in
  let ll = (raw_ll > 0 && ub(mbuf, pos + raw_ll - 1) == 13) ? (raw_ll - 1) : raw_ll in
  let ok_hdr = (ll > 66 && ub(mbuf, pos + 64) == 32 && (ub(mbuf, pos + 65) == 32 || ub(mbuf, pos + 65) == 42)) ? 1 : 0 in
  let hex_ok = (ok_hdr != 0) ? rd64(iterate(check_hex64_step, 64, wr64(wr64(wr64(scr, 0, mbuf), 8, pos), 16, 1)), 16) : 0 in
  let matched = (hex_ok == 0) ? 0 :
    let n_off0 = pos + 66 in
    let n_len0 = ll - 66 in
    let strip = (n_len0 >= 2 && ub(mbuf, n_off0) == 46 && ub(mbuf, n_off0 + 1) == 47) ? 2 : 0 in
    let n_off = n_off0 + strip in
    let n_len = n_len0 - strip in
    let elen = rd64(mst, 16) in
    (n_len != elen) ? 0 : mem_eq(mbuf, n_off, rd64(mst, 8), 0, elen, scr) in
  let m1 = (matched != 0) ?
    let c = copy_bytes(rd64(mst, 64), 0, mbuf + pos, 64, scr) in
    (c >= 0) ? wr64(mst, 40, rd64(mst, 40) + 1) : wr64(mst, 40, rd64(mst, 40) + 1) : mst in
  wr64(m1, 24, nl + 1);

// mem layout (1,200,000 B):
// 0..1048575     : file_buf (1048576)
// 1048576..1114111: mbuf (65536)
// 1114112..1118207: out_buf (4096)
// 1118208..1118719: path_buf (512)
// 1118720..1119231: mpath_buf (512)
// 1119232..1119743: root_buf (512)
// 1119744..1120255: rel_buf (512)
// 1120256..1120767: first_fail_buf (512)
// 1120768..1121023: stbuf (256)
// 1121024..1121279: scr (256)
// 1121280..1121535: scr2 (256)
// 1121536..1121791: rdst (256)
// 1121792..1122047: mst (256)
// 1122048..1122303: exp_hex (256)
// 1122304..1122559: fake_elf (256)
// 1122560..1122815: ctx (256)
// 1122816..1126911: sha (4096)
// 1126912..1127167: val_tmp (256)
// 1127168..1127423: missing_buf (256)

effect(openat, read, close)
fn verify_subsys_manifest(mem:int, root:int, rootl:int, rel:int, rlen:int, flen:int) -> int =
  let scr = mem + 1121024 in
  let sls = iterate(find_slash_step, rlen, wr64(wr64(wr64(scr, 0, rel), 8, 0), 16, 0)) in
  let slash = rd64(sls, 8) in
  (slash == 0 || slash + 1 >= rlen) ? (0 - 24) :
  let entry = rel + slash + 1 in
  let elen = rlen - (slash + 1) in
  (rootl + 1 + slash + 1 + 10 + 1 > 512) ? (0 - 24) :
  let mpath = mem + 1118720 in
  let m1 = copy_bytes(mpath, 0, root, rootl, scr) in
  let add_sl = (rootl > 0 && ub(m1, rootl - 1) != 47) ? 1 : 0 in
  let m2 = (add_sl != 0) ? wr_b(m1, rootl, 47) : m1 in
  let p1 = rootl + add_sl in
  let m3 = copy_bytes(m2, p1, rel, slash, scr) in
  let m4 = wr_b(m3, p1 + slash, 47) in
  let p2 = wl_sums(m4, p1 + slash + 1) in
  let m5 = wr_b(m4, p2, 0) in
  let mbuf = mem + 1048576 in
  let got = (m5 >= 0) ? read_manifest_file(mpath, mbuf, mem + 1120768, mem + 1121536) : (0 - 21) in
  (got < 0) ? got :
  let mst = mem + 1121792 in
  let exp_hex = mem + 1122048 in
  let m0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(mst, 0, mbuf), 8, entry), 16, elen), 24, 0), 32, got), 40, 0), 48, 0), 56, scr), 64, exp_hex) in
  let mf = iterate(mline_step, 1024, m0) in
  let found = rd64(mf, 40) in
  (found != 1) ? (0 - 23) :
  let sha = mem + 1122816 in
  let sh_done = sha256_hex(sha, mem, flen) in
  (mem_eq(sh_done, 640, exp_hex, 0, 64, scr) != 0) ? 0 : (0 - 20);

effect(openat, read, close)
fn verify_one(mem:int, full_path:int, exp_size:int, exp_sha:int, root:int, rootl:int, rel:int, rlen:int) -> int =
  let stbuf = mem + 1120768 in
  (fx_lstat(full_path, stbuf) < 0) ? (0 - 1) :
  let st_mode = rd32(stbuf, 24) in
  let st_size = rd64(stbuf, 48) in
  ((st_mode & 61440) != 32768) ? (0 - 3) :
  ((st_mode & 73) == 0) ? (0 - 4) :
  (st_size <= 0 || st_size > 1048576) ? (0 - 5) :
  (exp_size != 0 && st_size != exp_size) ? (0 - 6) :
  let fd = fx_open_ro(full_path) in (fd < 0) ? (0 - 1) :
  let rdst = mem + 1121536 in
  let s0 = wr64(wr64(wr64(wr64(wr64(wr64(rdst, 0, fd), 8, mem), 16, st_size), 24, 0), 32, 0), 40, 0) in
  let s1 = iterate(rd_loop_step, 1024, s0) in
  let cl = fx_close(fd) in
  let got = rd64(s1, 24) in
  (cl >= 0 && got != st_size) ? (0 - 7) :
  let scr = mem + 1121024 in
  let ec = check_elf64_zero_libc(mem, got, scr) in
  (ec != 0) ? ec :
  (exp_sha != 0) ?
    let sh_done = sha256_hex(mem + 1122816, mem, got) in
    (mem_eq(sh_done, 640, exp_sha, 0, 64, scr) != 0) ? 0 : (0 - 20)
  : (root != 0) ?
    verify_subsys_manifest(mem, root, rootl, rel, rlen, got)
  : 0;

fn build_path(mem:int, root:int, rootl:int, rel:int, rlen:int) -> int =
  let pb = mem + 1118208 in
  let scr = mem + 1121024 in
  let p1 = copy_bytes(pb, 0, root, rootl, scr) in
  let add_sl = (rootl > 0 && ub(p1, rootl - 1) != 47) ? 1 : 0 in
  let p2 = (add_sl != 0) ? wr_b(p1, rootl, 47) : p1 in
  let p3 = copy_bytes(p2, rootl + add_sl, rel, rlen, scr) in
  let p4 = wr_b(p3, rootl + add_sl + rlen, 0) in
  (p4 >= 0) ? pb : pb;

fn zero_buf_step(b:int, i:int) -> int = wr_b(b, i, 0);

effect(openat, read, close)
fn run_neg_tests(mem:int) -> int =
  let scr = mem + 1121024 in
  let fake = mem + 1122304 in
  let gp0 = (check_elf64_zero_libc(fake, 0, scr) == (0 - 10)) ? 1 : 0 in
  let f1 = iterate(zero_buf_step, 120, fake) in
  let gp1 = gp0 + ((check_elf64_zero_libc(f1, 64, scr) == (0 - 11)) ? 1 : 0) in
  let f2 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(f1, 0, 127), 1, 69), 2, 76), 3, 70), 4, 1), 5, 1) in
  let gp2 = gp1 + ((check_elf64_zero_libc(f2, 64, scr) == (0 - 12)) ? 1 : 0) in
  let f3 = wr_b(wr_b(wr_b(f2, 4, 2), 18, 3), 19, 0) in
  let gp3 = gp2 + ((check_elf64_zero_libc(f3, 64, scr) == (0 - 13)) ? 1 : 0) in
  let f4 = iterate(zero_buf_step, 120, f3) in
  let f5 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(f4, 0, 127), 1, 69), 2, 76), 3, 70), 4, 2), 5, 1), 18, 62), 32, 64), 54, 56), 56, 1), 64, 3) in
  let gp4 = gp3 + ((check_elf64_zero_libc(f5, 120, scr) == (0 - 15)) ? 1 : 0) in
  let f6 = wr_b(f5, 64, 2) in
  let gp5 = gp4 + ((check_elf64_zero_libc(f6, 120, scr) == (0 - 16)) ? 1 : 0) in
  let mb = mem + 1127168 in
  let ml = wl_missing_elf(mb, 0) in
  let m0 = wr_b(mb, ml, 0) in
  let gp6 = gp5 + ((m0 >= 0 && verify_one(mem, mb, 0, 0, 0, 0, 0, 0) == (0 - 1)) ? 1 : 0) in
  let sh = sha256_hex(mem + 1122816, mem, 0) in
  let es = mem + 1122048 in
  let el = wl_empty_sha(es, 0) in
  let gp7 = gp6 + ((el == 64 && mem_eq(sh, 640, es, 0, 64, scr) != 0) ? 1 : 0) in
  gp7;

// ctx offsets: 0=mem, 8=root, 16=rootl, 24=passed, 32=failed, 40=first_err, 48=ff_len
effect(openat, read, close)
fn target_step(ctx:int, i:int) -> int =
  let mem = rd64(ctx, 0) in
  let root = rd64(ctx, 8) in
  let rootl = rd64(ctx, 16) in
  let rel = mem + 1119744 in
  let rlen = write_target(i, rel) in
  let fp = build_path(mem, root, rootl, rel, rlen) in
  let rc = verify_one(mem, fp, 0, 0, root, rootl, rel, rlen) in
  (rc == 0) ? wr64(ctx, 24, rd64(ctx, 24) + 1) :
  let c1 = wr64(ctx, 32, rd64(ctx, 32) + 1) in
  (rd64(c1, 40) != 0) ? c1 :
  let cp = copy_bytes(mem + 1120256, 0, rel, rlen, mem + 1121024) in
  let c2 = wr_b(mem + 1120256, rlen, 0) in
  (cp >= 0 && c2 >= 0) ? wr64(wr64(c1, 40, rc), 48, rlen) : c1;

// arg parse state: 0=argc, 8=unused, 16=skip, 24=json_mode, 32=root_ptr, 40=err
fn arg_step(st:int, i:int) -> int =
  (i == 0 || rd64(st, 40) != 0) ? st :
  (rd64(st, 16) != 0) ? wr64(st, 16, 0) :
  let argc = rd64(st, 0) in
  let a = cli_argv_ptr(i) in
  (eq_flag_json(a) != 0) ? wr64(st, 24, 1) :
  (eq_flag_root(a) != 0 && i + 1 < argc) ? wr64(wr64(st, 32, cli_argv_ptr(i + 1)), 16, 1) :
  wr64(st, 40, 1);

effect(mmap, openat, read, close, write, exit_group)
fn emit_err_args(mem:int) -> int =
  let o = mem + 1114112 in
  let n = wl_err_args(o, 0) in
  let w = sys_write(2, o, n) in
  (w >= 0) ? 2 : 2;

effect(mmap, openat, read, close, write, exit_group)
fn run_suite(mem:int, root_src:int, json_mode:int) -> int =
  let scr = mem + 1121024 in
  let root_buf = mem + 1119232 in
  let rlen = (root_src == 0) ? wl_default_root(root_buf, 0) : cstr_len(root_src, scr, 500) in
  let rb1 = (root_src == 0) ? wr_b(root_buf, rlen, 0) : copy_bytes(root_buf, 0, root_src, rlen, scr) in
  let rb2 = wr_b(rb1, rlen, 0) in
  let ctx = mem + 1122560 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, (rb2 >= 0) ? mem : mem), 8, root_buf), 16, rlen), 24, 0), 32, 0), 40, 0), 48, 0) in
  let cf = iterate(target_step, 75, c0) in
  let passed = rd64(cf, 24) in
  let failed = rd64(cf, 32) in
  let first_err = rd64(cf, 40) in
  let ff_len = rd64(cf, 48) in
  let gp = run_neg_tests(mem) in
  let gf = 8 - gp in
  let ok = (failed == 0 && gf == 0) ? 1 : 0 in
  let o = mem + 1114112 in
  let n = (json_mode != 0) ?
    let p1 = wl_j1(o, 0) in
    let p2 = (ok != 0) ? wl_pass(o, p1) : wl_fail(o, p1) in
    let p3 = wl_j2(o, p2) in
    let p4 = app_i64(o, p3, passed, scr) in
    let p5 = wl_j3(o, p4) in
    let p6 = app_i64(o, p5, gp, scr) in
    let p7 = wl_j4(o, p6) in
    let p8 = app_i64(o, p7, gp + gf, scr) in
    let p9 = wl_j5(o, p8) in
    let p10 = app_i64(o, p9, failed, scr) in
    (ok != 0) ? wl_jend_ok(o, p10) :
    let p11 = wl_j6(o, p10) in
    let p12 = app_i64(o, p11, first_err, scr) in
    let p13 = wl_j7(o, p12) in
    let cp = copy_bytes(o, p13, mem + 1120256, ff_len, scr) in
    (cp >= 0) ? wl_jend_fail(o, p13 + ff_len) : wl_jend_fail(o, p13 + ff_len)
  :
    let p1 = (ok != 0) ? wl_pass_hdr(o, 0) : wl_fail_hdr(o, 0) in
    let p2 = app_i64(o, p1, passed, scr) in
    let p3 = wr_b(o, p2, 47) in
    let p4 = (p3 >= 0) ? app_i64(o, p2 + 1, 75, scr) : p2 + 1 in
    let p5 = wl_sub_guards(o, p4) in
    let p6 = app_i64(o, p5, gp, scr) in
    let p7 = wr_b(o, p6, 47) in
    let p8 = (p7 >= 0) ? app_i64(o, p6 + 1, gp + gf, scr) : p6 + 1 in
    let p9 = wl_failed_kv(o, p8) in
    let p10 = app_i64(o, p9, failed, scr) in
    let p11 = (ok != 0) ? p10 :
      let q1 = wl_first_err(o, p10) in
      let q2 = app_i64(o, q1, first_err, scr) in
      let q3 = wl_first_fail(o, q2) in
      let cp = copy_bytes(o, q3, mem + 1120256, ff_len, scr) in
      (cp >= 0) ? (q3 + ff_len) : (q3 + ff_len) in
    let p12 = wr_b(o, p11, 10) in
    (p12 >= 0) ? (p11 + 1) : (p11 + 1) in
  let w = sys_write(1, o, n) in
  (w >= 0 && ok != 0) ? 0 : 1;

effect(mmap, openat, read, close, write, exit_group)
fn main() -> int =
  let mem = buf_alloc(1200000) in
  (mem <= 0) ? 9 :
  let argc = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  let scr = mem + 1121024 in
  (argc == 2 && a1 != 0 && eq_flag_neg(a1) != 0) ?
    let gp = run_neg_tests(mem) in
    let ok = (gp == 8) ? 1 : 0 in
    let o = mem + 1114112 in
    let p1 = (ok != 0) ? wl_neg_pass(o, 0) : wl_neg_fail(o, 0) in
    let p2 = app_i64(o, p1, gp, scr) in
    let p3 = wr_b(o, p2, 10) in
    let w = (p3 >= 0) ? sys_write(1, o, p2 + 1) : 0 in
    (w >= 0 && ok != 0) ? 0 : 1
  : ((argc == 4 || argc == 5) && a1 != 0 && eq_flag_check(a1) != 0) ?
    let esz_buf = mem + 1126928 in
    (parse_u64(cli_argv_ptr(3), scr, esz_buf) == 0) ? 2 :
    let esz = rd64(esz_buf, 0) in
    let esha = (argc == 5) ? cli_argv_ptr(4) : 0 in
    let rc = verify_one(mem, cli_argv_ptr(2), esz, esha, 0, 0, 0, 0) in
    let o = mem + 1114112 in
    let p1 = wl_check_rc(o, 0) in
    let p2 = app_i64(o, p1, rc, scr) in
    let p3 = wr_b(o, p2, 10) in
    let w = (p3 >= 0) ? sys_write(1, o, p2 + 1) : 0 in
    (w >= 0 && rc == 0) ? 0 : 1
  :
    let ast = mem + 1126944 in
    let a0 = wr64(wr64(wr64(wr64(wr64(wr64(ast, 0, argc), 8, 0), 16, 0), 24, 0), 32, 0), 40, 0) in
    let af = (argc > 1) ? iterate(arg_step, argc, a0) : a0 in
    (rd64(af, 40) != 0) ? emit_err_args(mem) :
    run_suite(mem, rd64(af, 32), rd64(af, 24));
