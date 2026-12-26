// Pure-GS zero-libc CLI replacement for src/gs_core_util.c
// Subcommands:
//   dd       [if=PATH] [of=PATH] [bs=N] [skip=N] [count=N] [status=none]
//   size     <file...>
//   cat      [file...]
//   touch    <file...>
//   flock_nb <fd>
//   flock    [-n] [-w SEC] <fd>
// Note: 100 ms poll timeout uses sys_poll(0, 0, 100) (exact equivalent of nanosleep 100ms).
// Built with: gs_driver_p3.elf --det-compile src/gs_core_util_pure.gs bin/gs_core_util.elf --cli --no-isolate --regions 0 --scalars 0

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
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(lseek) fn fx_lseek(fd:int, off:int, wh:int) -> int = sys_lseek(fd, off, wh);
effect(poll) fn fx_sleep_100ms() -> int = sys_poll(0, 0, 100);
effect(flock) fn fx_flock(fd:int, op:int) -> int = sys_flock(fd, op);
effect(openat) fn fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
effect(utimensat) fn fx_utimensat(dfd:int, p:int, ts:int, fl:int) -> int = sys_utimensat(dfd, p, ts, fl);

// Short string equality helpers
fn eq1(p:int, c0:int) -> int = (ub(p, 0) == c0 && ub(p, 1) == 0) ? 1 : 0;
fn eq2(p:int, c0:int, c1:int) -> int = (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == 0) ? 1 : 0;
fn eq3(p:int, c0:int, c1:int, c2:int) -> int = (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == 0) ? 1 : 0;
fn eq4(p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == c3 && ub(p, 4) == 0) ? 1 : 0;
fn eq5(p:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == c3 && ub(p, 4) == c4 && ub(p, 5) == 0) ? 1 : 0;
fn eq8(p:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == c3 &&
   ub(p, 4) == c4 && ub(p, 5) == c5 && ub(p, 6) == c6 && ub(p, 7) == c7 && ub(p, 8) == 0) ? 1 : 0;

fn pfx3(p:int, c0:int, c1:int, c2:int) -> int = (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2) ? 1 : 0;
fn pfx5(p:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == c3 && ub(p, 4) == c4) ? 1 : 0;
fn pfx6(p:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == c3 && ub(p, 4) == c4 && ub(p, 5) == c5) ? 1 : 0;

fn is_dev_zero(p:int) -> int =
  // "/dev/zero\0"
  (ub(p, 0) == 47 && ub(p, 1) == 100 && ub(p, 2) == 101 && ub(p, 3) == 118 && ub(p, 4) == 47 &&
   ub(p, 5) == 122 && ub(p, 6) == 101 && ub(p, 7) == 114 && ub(p, 8) == 111 && ub(p, 9) == 0) ? 1 : 0;

fn is_status_none(p:int) -> int =
  // "status=none\0"
  (ub(p, 0) == 115 && ub(p, 1) == 116 && ub(p, 2) == 97 && ub(p, 3) == 116 && ub(p, 4) == 117 && ub(p, 5) == 115 &&
   ub(p, 6) == 61 && ub(p, 7) == 110 && ub(p, 8) == 111 && ub(p, 9) == 110 && ub(p, 10) == 101 && ub(p, 11) == 0) ? 1 : 0;

// parse_u64 -> returns -1 on error, else non-negative int
fn u64_step(st:int, i:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let s = rd64le(st, 8) in
  let c = ub(s, i) in
  (c == 0) ? wr64le(st, 0, (rd64le(st, 24) > 0) ? 1 : 2) :
  (c < 48 || c > 57) ? wr64le(st, 0, 2) :
  wr64le(wr64le(st, 16, rd64le(st, 16) * 10 + (c - 48)), 24, 1);

fn parse_u64(s:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, s), 16, 0), 24, 0) in
  let sf = iterate(u64_step, 24, s0) in
  (rd64le(sf, 0) == 1) ? rd64le(sf, 16) : (0 - 1);

// write_all
effect(write)
fn write_all_step(st:int, _i:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let fd = rd64le(st, 8) in
  let buf = rd64le(st, 16) in
  let off = rd64le(st, 24) in
  let tot = rd64le(st, 32) in
  (off >= tot) ? wr64le(st, 0, 1) :
  (let w = fx_write(fd, buf + off, tot - off) in
   (w <= 0) ? wr64le(st, 0, 2) : wr64le(st, 24, off + w));

effect(write)
fn write_all(fd:int, buf:int, n:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n) in
  let sf = iterate(write_all_step, 1024, s0) in
  (rd64le(sf, 0) == 1) ? 0 : 1;

// write_u64_line
fn digits_step(st:int, _i:int) -> int =
  let v = rd64le(st, 0) in
  let r = rd64le(st, 8) in
  let rev = rd64le(st, 16) in
  (v <= 0) ? st :
  let _w = wr_b(rev, r, 48 + (v % 10)) in
  wr64le(wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0);

fn rev_copy_step(st:int, i:int) -> int =
  let r = rd64le(st, 0) in
  (i >= r) ? st :
  let rev = rd64le(st, 8) in
  let tmp = rd64le(st, 16) in
  let _w = wr_b(tmp, i, ub(rev, r - 1 - i)) in
  st + (_w & 0);

effect(write)
fn write_u64_line(fd:int, v:int, out:int, rev:int, scr:int) -> int =
  (v == 0) ?
    (let _w0 = wr_b(out, 0, 48) in let _w1 = wr_b(out, 1, 10) in
     write_all(fd, out + ((_w0 + _w1) & 0), 2, scr)) :
  let d0 = wr64le(wr64le(wr64le(scr, 0, v), 8, 0), 16, rev) in
  let df = iterate(digits_step, 24, d0) in
  let r = rd64le(df, 8) in
  let c0 = wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, out) in
  let cf = iterate(rev_copy_step, 24, c0) in
  let _nl = wr_b(out, r, 10) in
  write_all(fd, out + ((cf + _nl) & 0), r + 1, scr);

// cat
effect(read, write)
fn cat_fd_step(st:int, _i:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let fd = rd64le(st, 8) in
  let buf = rd64le(st, 16) in
  let wscr = rd64le(st, 24) in
  let n = fx_read(fd, buf, 65536) in
  (n < 0) ? wr64le(st, 0, 2) :
  (n == 0) ? wr64le(st, 0, 1) :
  ((write_all(1, buf, n, wscr) != 0) ? wr64le(st, 0, 2) : st);

effect(read, write)
fn do_cat_fd(fd:int, buf:int, scr:int, wscr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, wscr) in
  let sf = iterate(cat_fd_step, 65536, s0) in
  (rd64le(sf, 0) == 1) ? 0 : 1;

effect(openat, read, write, close)
fn cat_arg_step(st:int, k:int) -> int =
  let i = rd64le(st, 0) + k in
  let ac = rd64le(st, 8) in
  (i >= ac) ? st :
  let buf = rd64le(st, 16) in
  let scr = rd64le(st, 24) in
  let wscr = rd64le(st, 32) in
  let a = cli_argv_ptr(i) in
  (eq1(a, 45) != 0) ?
    ((do_cat_fd(0, buf, scr, wscr) != 0) ? wr64le(st, 40, 1) : st) :
  (let fd = fx_openat(0 - 100, a, 655360, 0) in
   (fd < 0) ? wr64le(st, 40, 1) :
   (let rc = do_cat_fd(fd, buf, scr, wscr) in
    let _cl = fx_close(fd) in
    (rc != 0) ? (wr64le(st, 40, 1) + (_cl & 0)) : (st + (_cl & 0))));

// size
effect(openat, fstat, close, write)
fn size_arg_step(st:int, k:int) -> int =
  let i = rd64le(st, 0) + k in
  let ac = rd64le(st, 8) in
  (i >= ac) ? st :
  let stbuf = rd64le(st, 16) in
  let out = rd64le(st, 24) in
  let rev = rd64le(st, 32) in
  let scr = rd64le(st, 40) in
  let fd = fx_openat(0 - 100, cli_argv_ptr(i), 655360, 0) in
  (fd < 0) ? wr64le(st, 48, 1) :
  (let fs = fx_fstat(fd, stbuf) in
   let _cl = fx_close(fd) in
   (fs != 0) ? (wr64le(st, 48, 1) + (_cl & 0)) :
   (let _w = write_u64_line(1, rd64le(stbuf, 48), out, rev, scr) in
    st + ((_cl + _w) & 0)));

// dd
// dd parse state at ddst:
//   0: in_path, 8: out_path, 16: bs, 24: skip, 32: count, 40: has_count, 48: err, 56: ac, 64: scr
fn dd_parse_step(st:int, k:int) -> int =
  let i = 2 + k in
  let ac = rd64le(st, 56) in
  (rd64le(st, 48) != 0 || i >= ac) ? st :
  let a = cli_argv_ptr(i) in
  let scr = rd64le(st, 64) in
  (pfx3(a, 105, 102, 61) != 0) ? wr64le(st, 0, a + 3) :
  (pfx3(a, 111, 102, 61) != 0) ? wr64le(st, 8, a + 3) :
  (pfx3(a, 98, 115, 61) != 0) ?
    (let v = parse_u64(a + 3, scr) in (v <= 0) ? wr64le(st, 48, 2) : wr64le(st, 16, v)) :
  (pfx5(a, 115, 107, 105, 112, 61) != 0) ?
    (let v = parse_u64(a + 5, scr) in (v < 0) ? wr64le(st, 48, 2) : wr64le(st, 24, v)) :
  (pfx6(a, 99, 111, 117, 110, 116, 61) != 0) ?
    (let v = parse_u64(a + 6, scr) in (v < 0) ? wr64le(st, 48, 2) : wr64le(wr64le(st, 32, v), 40, 1)) :
  (is_status_none(a) != 0) ? st :
  wr64le(st, 48, 2);

effect(read)
fn skip_read_step(st:int, _i:int) -> int =
  let rem = rd64le(st, 0) in
  (rem <= 0) ? st :
  let fd = rd64le(st, 8) in
  let buf = rd64le(st, 16) in
  let chunk = (rem < 65536) ? rem : 65536 in
  let n = fx_read(fd, buf, chunk) in
  (n <= 0) ? wr64le(st, 0, 0) : wr64le(st, 0, rem - n);

effect(read, write)
fn dd_count_step(st:int, _i:int) -> int =
  let done = rd64le(st, 0) in
  let rem = rd64le(st, 8) in
  (done != 0 || rem <= 0) ? st :
  let in_fd = rd64le(st, 16) in
  let out_fd = rd64le(st, 24) in
  let is_zero = rd64le(st, 32) in
  let buf = rd64le(st, 40) in
  let zbuf = rd64le(st, 48) in
  let wscr = rd64le(st, 56) in
  let chunk = (rem < 65536) ? rem : 65536 in
  (is_zero != 0) ?
    ((write_all(out_fd, zbuf, chunk, wscr) != 0) ? wr64le(st, 0, 2) : wr64le(st, 8, rem - chunk)) :
  (let n = fx_read(in_fd, buf, chunk) in
   (n < 0) ? wr64le(st, 0, 2) :
   (n == 0) ? wr64le(st, 0, 1) :
   ((write_all(out_fd, buf, n, wscr) != 0) ? wr64le(st, 0, 2) : wr64le(st, 8, rem - n)));

effect(read, write)
fn dd_nocount_step(st:int, _i:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let in_fd = rd64le(st, 8) in
  let out_fd = rd64le(st, 16) in
  let buf = rd64le(st, 24) in
  let wscr = rd64le(st, 32) in
  let n = fx_read(in_fd, buf, 65536) in
  (n < 0) ? wr64le(st, 0, 2) :
  (n == 0) ? wr64le(st, 0, 1) :
  ((write_all(out_fd, buf, n, wscr) != 0) ? wr64le(st, 0, 2) : st);

effect(openat, lseek, read, write, close)
fn do_dd(ac:int, buf:int, zbuf:int, ddst:int, scr:int, wscr:int) -> int =
  let d0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(ddst, 0, 0), 8, 0), 16, 512), 24, 0), 32, 0), 40, 0), 48, 0), 56, ac), 64, scr) in
  let df = (ac > 2) ? iterate(dd_parse_step, 32, d0) : d0 in
  (rd64le(df, 48) != 0) ? 2 :
  (let in_p = rd64le(df, 0) in
   let out_p = rd64le(df, 8) in
   let bs = rd64le(df, 16) in
   let skip = rd64le(df, 24) in
   let count = rd64le(df, 32) in
   let has_count = rd64le(df, 40) in
   let is_zero = (in_p != 0 && is_dev_zero(in_p) != 0) ? 1 : 0 in
   let in_fd = (in_p == 0 || is_zero != 0) ? 0 : fx_openat(0 - 100, in_p, 655360, 0) in
   (in_fd < 0) ? 1 :
   (let close_in = (in_p != 0 && is_zero == 0) ? 1 : 0 in
    let out_fd = (out_p == 0) ? 1 : fx_openat(0 - 100, out_p, 131649, 420) in
    (out_fd < 0) ? (let _ci = (close_in != 0) ? fx_close(in_fd) : 0 in 1 + (_ci & 0)) :
    (let close_out = (out_p != 0) ? 1 : 0 in
     let skip_b = skip * bs in
     let _sk = (is_zero == 0 && skip_b > 0) ?
       (let ls = fx_lseek(in_fd, skip_b, 0) in
        (ls >= 0) ? 0 :
        (let s0 = wr64le(wr64le(wr64le(scr, 0, skip_b), 8, in_fd), 16, buf) in
         iterate(skip_read_step, 4096, s0) & 0)) : 0 in
     let rc = (has_count != 0) ?
       (let c0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, count * bs), 16, in_fd), 24, out_fd), 32, is_zero), 40, buf), 48, zbuf), 56, wscr) in
        let cf = iterate(dd_count_step, 65536, c0 + (_sk & 0)) in
        (rd64le(cf, 0) == 2) ? 1 : 0) :
       (is_zero == 0) ?
       (let c0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, in_fd), 16, out_fd), 24, buf), 32, wscr) in
        let cf = iterate(dd_nocount_step, 65536, c0 + (_sk & 0)) in
        (rd64le(cf, 0) == 2) ? 1 : 0) : 0 in
     let _ci = (close_in != 0) ? fx_close(in_fd) : 0 in
     let _co = (close_out != 0) ? fx_close(out_fd) : 0 in
     rc + ((_ci + _co) & 0))));

// touch
effect(utimensat, openat, close)
fn touch_arg_step(st:int, k:int) -> int =
  let i = 2 + k in
  let ac = rd64le(st, 0) in
  (i >= ac) ? st :
  let ts = rd64le(st, 8) in
  let a = cli_argv_ptr(i) in
  (fx_utimensat(0 - 100, a, ts, 0) == 0) ? st :
  (let fd = fx_openat(0 - 100, a, 131137, 420) in
   (fd < 0) ? wr64le(st, 16, 1) :
   (let _cl = fx_close(fd) in
    let u2 = fx_utimensat(0 - 100, a + (_cl & 0), ts, 0) in
    (u2 != 0) ? wr64le(st, 16, 1) : st));

// flock
// state: 0: idx, 8: nb, 16: has_w, 24: wait_sec, 32: err, 40: ac, 48: scr
fn flock_parse_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in
  let ac = rd64le(st, 40) in
  (rd64le(st, 32) != 0 || i >= ac) ? st :
  let a = cli_argv_ptr(i) in
  (ub(a, 0) != 45) ? st :
  (eq2(a, 45, 110) != 0) ? wr64le(wr64le(st, 0, i + 1), 8, 1) :
  (eq2(a, 45, 119) != 0 && i + 1 < ac) ?
    (let ws = parse_u64(cli_argv_ptr(i + 1), rd64le(st, 48)) in
     (ws < 0) ? wr64le(st, 32, 2) :
     wr64le(wr64le(wr64le(st, 0, i + 2), 16, 1), 24, ws)) :
  wr64le(st, 32, 2);

effect(flock, poll)
fn flock_wait_step(st:int, t:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let fd = rd64le(st, 8) in
  let tries = rd64le(st, 16) in
  let r = fx_flock(fd, 6) in
  (r == 0) ? wr64le(st, 0, 1) :
  (r != (0 - 11)) ? wr64le(st, 0, 2) :
  (t < tries) ? (let _s = fx_sleep_100ms() in st + (_s & 0)) :
  wr64le(st, 0, 2);

effect(flock, poll)
fn do_flock(ac:int, nb0:int, scr:int, wscr:int) -> int =
  let p0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 2), 8, nb0), 16, 0), 24, 0), 32, 0), 40, ac), 48, wscr) in
  let pf = (nb0 == 0) ? iterate(flock_parse_step, 16, p0) : p0 in
  (rd64le(pf, 32) != 0) ? 2 :
  (let i = rd64le(pf, 0) in
   (i >= ac) ? 2 :
   (let fd = parse_u64(cli_argv_ptr(i), wscr) in
    (fd < 0 || fd > 1024) ? 2 :
    (let nb = rd64le(pf, 8) in
     let has_w = rd64le(pf, 16) in
     let wait_sec = rd64le(pf, 24) in
     (nb != 0) ? ((fx_flock(fd, 6) == 0) ? 0 : 1) :
     (has_w == 0) ? ((fx_flock(fd, 2) == 0) ? 0 : 1) :
     (let t0 = wait_sec * 10 in
      let tries = (t0 == 0) ? 1 : t0 in
      let w0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, tries) in
      let wf = iterate(flock_wait_step, tries + 1, w0) in
      (rd64le(wf, 0) == 1) ? 0 : 1))));

// Memory layout (163840 bytes):
//   0:       io_buf (65536)
//   65536:   zero_buf (65536, zero-filled by mmap)
//   131072:  stbuf (256)
//   131328:  out (64)
//   131392:  rev (64)
//   131456:  ts (32)
//   131488:  ddst (256)
//   131744:  scr (256)
//   132000:  wscr (256)
effect(mmap, read, write, close, fstat, lseek, poll, flock, openat, utimensat)
fn main() -> int =
  let ac = cli_argc() in
  (ac < 2) ? 2 :
  let mem = fx_mmap(163840) in
  (mem < 0) ? 1 :
  let io_buf = mem in
  let zbuf = mem + 65536 in
  let stbuf = mem + 131072 in
  let out = mem + 131328 in
  let rev = mem + 131392 in
  let ts = mem + 131456 in
  let ddst = mem + 131488 in
  let scr = mem + 131744 in
  let wscr = mem + 132000 in
  let cmd = cli_argv_ptr(1) in
  (eq2(cmd, 100, 100) != 0) ?
    do_dd(ac, io_buf, zbuf, ddst, scr, wscr) :
  (eq4(cmd, 115, 105, 122, 101) != 0) ?
    ((ac < 3) ? 2 :
     (let s0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 2), 8, ac), 16, stbuf), 24, out), 32, rev), 40, wscr), 48, 0) in
      let sf = iterate(size_arg_step, 64, s0) in
      rd64le(sf, 48))) :
  (eq3(cmd, 99, 97, 116) != 0) ?
    ((ac < 3) ? do_cat_fd(0, io_buf, scr, wscr) :
     (let c0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 2), 8, ac), 16, io_buf), 24, ddst), 32, wscr), 40, 0) in
      let cf = iterate(cat_arg_step, 64, c0) in
      rd64le(cf, 40))) :
  (eq5(cmd, 116, 111, 117, 99, 104) != 0) ?
    ((ac < 3) ? 2 :
     (let ts0 = wr64le(wr64le(wr64le(wr64le(ts, 0, 0), 8, 1073741823), 16, 0), 24, 1073741823) in
      let s0 = wr64le(wr64le(wr64le(scr, 0, ac), 8, ts0), 16, 0) in
      let sf = iterate(touch_arg_step, 64, s0) in
      rd64le(sf, 16))) :
  (eq8(cmd, 102, 108, 111, 99, 107, 95, 110, 98) != 0) ?
    do_flock(ac, 1, scr, wscr) :
  (eq5(cmd, 102, 108, 111, 99, 107) != 0) ?
    do_flock(ac, 0, scr, wscr) :
  2;
