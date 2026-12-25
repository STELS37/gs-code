// Pure-GS zero-libc --cli port of gs_all_trees_master_gate.c
// DET=true, zero libc, zero heap, O_RDONLY|O_NOFOLLOW=0x20000, env -i PATH=""

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);

fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);

fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(proc) fn fx_fork() -> int = sys_fork();
effect(proc) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc) fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);

effect(openat, fstat, close)
fn lstat_fmt(p:int, stbuf:int) -> int =
  let fd = fx_open_nf(p) in
  (fd == (0 - 40)) ? 40960 :
  (fd < 0) ? (0 - 1) :
  let fr = fx_fstat(fd, stbuf) in
  let cl = fx_close(fd + (fr & 0)) in
  (fr < 0) ? (0 - 1) : (rd32le(stbuf, 24) & 61440) + (cl & 0);

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn copy_step(cs:int, i:int) -> int =
  let x = wr_b(rd64le(cs, 0) + rd64le(cs, 16), i, ub(rd64le(cs, 8), i)) in
  (x >= 0) ? cs : cs;

fn join_path(out:int, cap:int, a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr) in
  (la + 1 + lb + 1 > cap) ? (0 - 1) :
  let _ca = iterate(copy_step, la, wr64le(wr64le(wr64le(scr + 64, 0, out), 8, a), 16, 0)) in
  let _sl = wr_b(out + (_ca & 0), la, 47) in
  let _cb = iterate(copy_step, lb, wr64le(wr64le(wr64le(scr + 64, 0, out + (_sl & 0)), 8, b), 16, la + 1)) in
  let _z = wr_b(out + (_cb & 0), la + 1 + lb, 0) in
  (_z >= 0) ? 0 : 0;

fn u64_dec_step(st:int, i:int) -> int =
  let v = rd64le(st, 0) in
  (v == 0) ? st :
  let pos = rd64le(st, 8) - 1 in
  let x = wr_b(rd64le(st, 16), pos, 48 + (v % 10)) in
  (x >= 0) ? wr64le(wr64le(st, 0, v / 10), 8, pos) : st;

effect(write)
fn emit_u64_fd(fd:int, v:int, out:int, scr:int) -> int =
  (v == 0) ? sys_write(fd, "0", 1) :
  let sf = iterate(u64_dec_step, 20, wr64le(wr64le(wr64le(scr, 0, v), 8, 24), 16, out)) in
  let p = rd64le(sf, 8) in
  fx_write(fd, out + p, 24 - p);

effect(write)
fn write_cstr(fd:int, s:int, scr:int) -> int =
  let n = cstr_len(s, scr) in
  (n <= 0) ? 0 : fx_write(fd, s, n);

fn put_lbl_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 117), 2, 98), 3, 115), 4, 121), 5, 115), 6, 116), 7, 101), 8, 109), 9, 115), 10, 0);
fn put_bin_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 117), 19, 98), 20, 115), 21, 121), 22, 115), 23, 116), 24, 101), 25, 109), 26, 115), 27, 47), 28, 103), 29, 97), 30, 116), 31, 101), 32, 47), 33, 115), 34, 117), 35, 98), 36, 115), 37, 121), 38, 115), 39, 116), 40, 101), 41, 109), 42, 115), 43, 95), 44, 109), 45, 97), 46, 115), 47, 116), 48, 101), 49, 114), 50, 95), 51, 103), 52, 97), 53, 116), 54, 101), 55, 46), 56, 101), 57, 108), 58, 102), 59, 0);
fn put_arg_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 115), 18, 117), 19, 98), 20, 115), 21, 121), 22, 115), 23, 116), 24, 101), 25, 109), 26, 115), 27, 0);
fn put_lbl_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 0);
fn put_bin_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 103), 13, 97), 14, 116), 15, 101), 16, 47), 17, 105), 18, 110), 19, 116), 20, 101), 21, 103), 22, 114), 23, 97), 24, 116), 25, 105), 26, 111), 27, 110), 28, 95), 29, 109), 30, 97), 31, 115), 32, 116), 33, 101), 34, 114), 35, 95), 36, 103), 37, 97), 38, 116), 39, 101), 40, 46), 41, 101), 42, 108), 43, 102), 44, 0);
fn put_arg_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 0);
fn put_lbl_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 110), 1, 97), 2, 116), 3, 105), 4, 118), 5, 101), 6, 95), 7, 97), 8, 112), 9, 112), 10, 0);
fn put_bin_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 97), 20, 112), 21, 112), 22, 47), 23, 122), 24, 101), 25, 114), 26, 111), 27, 45), 28, 108), 29, 105), 30, 98), 31, 99), 32, 47), 33, 110), 34, 97), 35, 116), 36, 105), 37, 118), 38, 101), 39, 95), 40, 97), 41, 112), 42, 112), 43, 95), 44, 109), 45, 97), 46, 110), 47, 105), 48, 102), 49, 101), 50, 115), 51, 116), 52, 95), 53, 103), 54, 97), 55, 116), 56, 101), 57, 46), 58, 101), 59, 108), 60, 102), 61, 0);
fn put_arg_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 47), 12, 110), 13, 97), 14, 116), 15, 105), 16, 118), 17, 101), 18, 45), 19, 97), 20, 112), 21, 112), 22, 47), 23, 122), 24, 101), 25, 114), 26, 111), 27, 45), 28, 108), 29, 105), 30, 98), 31, 99), 32, 0);
fn put_lbl_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 108), 1, 101), 2, 103), 3, 97), 4, 99), 5, 121), 6, 95), 7, 99), 8, 111), 9, 110), 10, 118), 11, 101), 12, 114), 13, 103), 14, 101), 15, 110), 16, 99), 17, 101), 18, 0);
fn put_bin_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 108), 24, 101), 25, 103), 26, 97), 27, 99), 28, 121), 29, 45), 30, 99), 31, 111), 32, 110), 33, 118), 34, 101), 35, 114), 36, 103), 37, 101), 38, 110), 39, 99), 40, 101), 41, 47), 42, 108), 43, 101), 44, 103), 45, 97), 46, 99), 47, 121), 48, 95), 49, 99), 50, 111), 51, 110), 52, 118), 53, 101), 54, 114), 55, 103), 56, 101), 57, 110), 58, 99), 59, 101), 60, 95), 61, 109), 62, 97), 63, 115), 64, 116), 65, 101), 66, 114), 67, 95), 68, 103), 69, 97), 70, 116), 71, 101), 72, 46), 73, 101), 74, 108), 75, 102), 76, 0);
fn put_arg_4(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 108), 18, 101), 19, 103), 20, 97), 21, 99), 22, 121), 23, 45), 24, 99), 25, 111), 26, 110), 27, 118), 28, 101), 29, 114), 30, 103), 31, 101), 32, 110), 33, 99), 34, 101), 35, 0);
fn put_lbl_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 116), 1, 101), 2, 115), 3, 116), 4, 95), 5, 115), 6, 117), 7, 105), 8, 116), 9, 101), 10, 115), 11, 0);
fn put_bin_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 116), 24, 101), 25, 115), 26, 116), 27, 45), 28, 115), 29, 117), 30, 105), 31, 116), 32, 101), 33, 115), 34, 47), 35, 116), 36, 101), 37, 115), 38, 116), 39, 95), 40, 115), 41, 117), 42, 105), 43, 116), 44, 101), 45, 115), 46, 95), 47, 109), 48, 97), 49, 115), 50, 116), 51, 101), 52, 114), 53, 95), 54, 103), 55, 97), 56, 116), 57, 101), 58, 46), 59, 101), 60, 108), 61, 102), 62, 0);
fn put_arg_5(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 116), 1, 101), 2, 115), 3, 116), 4, 47), 5, 122), 6, 101), 7, 114), 8, 111), 9, 45), 10, 108), 11, 105), 12, 98), 13, 99), 14, 45), 15, 99), 16, 111), 17, 114), 18, 101), 19, 45), 20, 115), 21, 117), 22, 105), 23, 116), 24, 101), 25, 115), 26, 0);
fn put_lbl_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 99), 2, 114), 3, 105), 4, 112), 5, 116), 6, 115), 7, 95), 8, 103), 9, 101), 10, 110), 11, 101), 12, 114), 13, 97), 14, 116), 15, 111), 16, 114), 17, 115), 18, 0);
fn put_bin_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 115), 24, 99), 25, 114), 26, 105), 27, 112), 28, 116), 29, 115), 30, 45), 31, 103), 32, 101), 33, 110), 34, 101), 35, 114), 36, 97), 37, 116), 38, 111), 39, 114), 40, 115), 41, 47), 42, 115), 43, 99), 44, 114), 45, 105), 46, 112), 47, 116), 48, 115), 49, 95), 50, 103), 51, 101), 52, 110), 53, 101), 54, 114), 55, 97), 56, 116), 57, 111), 58, 114), 59, 115), 60, 95), 61, 109), 62, 97), 63, 115), 64, 116), 65, 101), 66, 114), 67, 95), 68, 103), 69, 97), 70, 116), 71, 101), 72, 46), 73, 101), 74, 108), 75, 102), 76, 0);
fn put_arg_6(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 99), 2, 114), 3, 105), 4, 112), 5, 116), 6, 115), 7, 47), 8, 122), 9, 101), 10, 114), 11, 111), 12, 45), 13, 108), 14, 105), 15, 98), 16, 99), 17, 45), 18, 103), 19, 101), 20, 110), 21, 101), 22, 114), 23, 97), 24, 116), 25, 111), 26, 114), 27, 115), 28, 0);
fn put_lbl_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 95), 12, 108), 13, 101), 14, 103), 15, 97), 16, 99), 17, 121), 18, 95), 19, 106), 20, 115), 21, 0);
fn put_bin_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 105), 24, 110), 25, 116), 26, 101), 27, 103), 28, 114), 29, 97), 30, 116), 31, 105), 32, 111), 33, 110), 34, 45), 35, 108), 36, 101), 37, 103), 38, 97), 39, 99), 40, 121), 41, 45), 42, 106), 43, 115), 44, 47), 45, 105), 46, 110), 47, 116), 48, 101), 49, 103), 50, 114), 51, 97), 52, 116), 53, 105), 54, 111), 55, 110), 56, 95), 57, 108), 58, 101), 59, 103), 60, 97), 61, 99), 62, 121), 63, 95), 64, 106), 65, 115), 66, 95), 67, 97), 68, 117), 69, 100), 70, 105), 71, 116), 72, 95), 73, 103), 74, 97), 75, 116), 76, 101), 77, 46), 78, 101), 79, 108), 80, 102), 81, 0);
fn put_arg_7(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 105), 1, 110), 2, 116), 3, 101), 4, 103), 5, 114), 6, 97), 7, 116), 8, 105), 9, 111), 10, 110), 11, 0);
fn put_lbl_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 110), 1, 97), 2, 116), 3, 105), 4, 118), 5, 101), 6, 95), 7, 97), 8, 112), 9, 112), 10, 95), 11, 104), 12, 111), 13, 115), 14, 116), 15, 95), 16, 115), 17, 117), 18, 105), 19, 116), 20, 101), 21, 0);
fn put_bin_8(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 104), 35, 111), 36, 115), 37, 116), 38, 45), 39, 115), 40, 117), 41, 105), 42, 116), 43, 101), 44, 47), 45, 110), 46, 97), 47, 116), 48, 105), 49, 118), 50, 101), 51, 95), 52, 97), 53, 112), 54, 112), 55, 95), 56, 104), 57, 111), 58, 115), 59, 116), 60, 95), 61, 115), 62, 117), 63, 105), 64, 116), 65, 101), 66, 95), 67, 103), 68, 97), 69, 116), 70, 101), 71, 46), 72, 101), 73, 108), 74, 102), 75, 0);
fn put_arg_8(b:int) -> int = wr_b(wr_b(b, 0, 46), 1, 0);

effect(openat, fstat, close, proc, write)
fn run_gate(label:int, root:int, rel_bin:int, rel_arg:int, bin:int, arg:int, stbuf:int, av:int, ep:int, wst:int, numbuf:int, scr:int) -> int =
  (join_path(bin, 1024, root, rel_bin, scr) != 0) ?
    let _w = sys_write(2, "FAIL ERR_PATH_TOO_LONG: ", 24) + write_cstr(2, rel_bin, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 8 : 8
  : (join_path(arg, 1024, root, rel_arg, scr) != 0) ?
    let _w = sys_write(2, "FAIL ERR_PATH_TOO_LONG: ", 24) + write_cstr(2, rel_arg, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 8 : 8
  :
  let fmt = lstat_fmt(bin, stbuf) in
  (fmt < 0) ?
    let _w = sys_write(2, "FAIL ERR_GATE_MISSING: ", 23) + write_cstr(2, bin, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 7 : 7
  : (fmt == 40960) ?
    let _w = sys_write(2, "FAIL ERR_SYMLINK: ", 18) + write_cstr(2, bin, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  : (fmt != 32768) ?
    let _w = sys_write(2, "FAIL ERR_GATE_NOT_REG: ", 23) + write_cstr(2, bin, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 7 : 7
  :
  let _h = sys_write(1, "[GATE] ", 7) + write_cstr(1, label, scr) + sys_write(1, ": ", 2) in
  let pid = fx_fork() + (_h & 0) in
  (pid < 0) ?
    let _w = sys_write(2, "FAIL ERR_FORK: ", 15) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  : (pid == 0) ?
    let _av = wr64le(wr64le(wr64le(av, 0, bin), 8, arg), 16, 0) in
    let _ep = wr64le(ep, 0, 0) in
    let _er = fx_execve(bin, _av, _ep) in
    (_er < 0) ? 127 : 127
  :
    let _z = wr32le(wst, 0, 0) in
    let w = fx_wait4(pid, wst + (_z & 0)) in
    (w < 0) ?
      let _w = sys_write(2, "FAIL ERR_WAIT4: ", 16) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
    :
      let status = rd32le(wst, 0) in
      let exited = ((status & 127) == 0) ? 1 : 0 in
      let code = (status >> 8) & 255 in
      (exited != 0 && code == 0) ? 0 :
        let _e = sys_write(2, "FAIL ERR_CHILD_GATE: ", 21) + write_cstr(2, label, scr) + sys_write(2, " rc=", 4) + emit_u64_fd(2, code, numbuf, scr) + sys_write(2, "\n", 1) in
        (_e >= 0) ? 11 : 11;

effect(openat, fstat, close, proc, write, mmap)
fn run_all(mem:int) -> int =
  let bin = mem in
  let arg = mem + 1024 in
  let stbuf = mem + 2048 in
  let av = mem + 2304 in
  let ep = mem + 2368 in
  let wst = mem + 2400 in
  let numbuf = mem + 2432 in
  let lbl_b = mem + 2560 in
  let rbin_b = mem + 2816 in
  let rarg_b = mem + 3584 in
  let scr = mem + 4096 in
  let argc = cli_argc() in
  (argc != 2) ?
    let _w = sys_write(2, "FAIL ERR_ARGC: usage: gs_all_trees_master_gate.elf <repo_root>\n", 63) in (_w >= 0) ? 2 : 2
  :
  let root = cli_argv_ptr(1) in
  (root == 0 || ub(root, 0) == 0) ?
    let _w = sys_write(2, "FAIL ERR_EMPTY_ARG: empty path\n", 31) in (_w >= 0) ? 2 : 2
  :
  let rfmt = lstat_fmt(root, stbuf) in
  (rfmt < 0) ?
    let _w = sys_write(2, "FAIL ERR_ROOT_MISSING: ", 23) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  : (rfmt == 40960) ?
    let _w = sys_write(2, "FAIL ERR_SYMLINK: ", 18) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  : (rfmt != 16384) ?
    let _w = sys_write(2, "FAIL ERR_ROOT_NOT_DIR: ", 23) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  :
  let _s1 = put_arg_1(put_bin_1(put_lbl_1(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r1 = run_gate(lbl_b + (_s1 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r1 != 0) ? r1 :
  let _s2 = put_arg_2(put_bin_2(put_lbl_2(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r2 = run_gate(lbl_b + (_s2 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r2 != 0) ? r2 :
  let _s3 = put_arg_3(put_bin_3(put_lbl_3(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r3 = run_gate(lbl_b + (_s3 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r3 != 0) ? r3 :
  let _s4 = put_arg_4(put_bin_4(put_lbl_4(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r4 = run_gate(lbl_b + (_s4 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r4 != 0) ? r4 :
  let _s5 = put_arg_5(put_bin_5(put_lbl_5(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r5 = run_gate(lbl_b + (_s5 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r5 != 0) ? r5 :
  let _s6 = put_arg_6(put_bin_6(put_lbl_6(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r6 = run_gate(lbl_b + (_s6 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r6 != 0) ? r6 :
  let _s7 = put_arg_7(put_bin_7(put_lbl_7(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r7 = run_gate(lbl_b + (_s7 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r7 != 0) ? r7 :
  let _s8 = put_arg_8(put_bin_8(put_lbl_8(lbl_b) - lbl_b + rbin_b) - rbin_b + rarg_b) in
  let r8 = run_gate(lbl_b + (_s8 & 0), root, rbin_b, rarg_b, bin, arg, stbuf, av, ep, wst, numbuf, scr) in
  (r8 != 0) ? r8 :
  let w = sys_write(1, "ALL_TREES_MASTER_GATE=PASS gates=8/8 subsystems=PASS integration=PASS native_app=PASS legacy_convergence=PASS ", 110) + sys_write(1, "test_suites=PASS scripts_generators=PASS integration_legacy_js=PASS native_app_host_suite=PASS zero_libc=PASS\n", 110) in
  (w >= 0) ? 0 : 0;

effect(openat, fstat, close, proc, write, mmap, exit_group)
fn at_main() -> int =
  let mem = fx_mmap(16384) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_all(mem));
