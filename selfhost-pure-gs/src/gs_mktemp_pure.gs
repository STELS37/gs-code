// Pure-GS zero-libc CLI replacement for src/gs_mktemp.c
// Interface: gs_mktemp.elf [-d] [TEMPLATE]
// Default: /tmp/tmp.XXXXXX (trailing run of 'X', min 3, max 256, len 3..4094).
// Modes: 0600 (file, O_RDWR|O_CREAT|O_EXCL), 0700 (dir, mkdirat).
// Built with: gs_driver_p3.elf --det-compile src/gs_mktemp_pure.gs bin/gs_mktemp.elf --cli --no-isolate --regions 0 --scalars 0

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
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(getpid) fn fx_getpid() -> int = sys_getpid();
effect(openat) fn fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
effect(mkdirat) fn fx_mkdirat(dfd:int, p:int, mode:int) -> int = sys_mkdirat(dfd, p, mode);
effect(getrandom) fn fx_getrandom(buf:int, n:int, fl:int) -> int = sys_getrandom(buf, n, fl);

// cstr_len using iterate (capped at 4096)
fn len_step(st:int, _i:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let p = rd64le(st, 8) in
  let n = rd64le(st, 16) in
  (ub(p, n) == 0) ? wr64le(st, 0, 1) : wr64le(st, 16, n + 1);

fn cstr_len(p:int, st:int) -> int =
  let s1 = wr64le(wr64le(wr64le(st, 0, 0), 8, p), 16, 0) in
  let sf = iterate(len_step, 4096, s1) in
  rd64le(sf, 16);

fn copy_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st :
  let src = rd64le(st, 8) in
  let dst = rd64le(st, 16) in
  let _w = wr_b(dst, i, ub(src, i)) in
  st + ((_w) & 0);

fn copy_bytes(src:int, dst:int, n:int, st:int) -> int =
  let s1 = wr64le(wr64le(wr64le(st, 0, n), 8, src), 16, dst) in
  let sf = iterate(copy_step, 4096, s1) in
  (sf & 0);

fn put_default_tmpl(b:int) -> int =
  // "/tmp/tmp.XXXXXX\0" (15 bytes + NUL)
  let b1 = wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 47), 1, 116), 2, 109), 3, 112), 4, 47) in
  let b2 = wr_b(wr_b(wr_b(wr_b(wr_b(b1, 5, 116), 6, 109), 7, 112), 8, 46), 9, 88) in
  let b3 = wr_b(wr_b(wr_b(wr_b(wr_b(b2, 10, 88), 11, 88), 12, 88), 13, 88), 14, 88) in
  wr_b(b3, 15, 0);

fn count_x_step(st:int, _i:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let p = rd64le(st, 8) in
  let xs = rd64le(st, 16) in
  (xs <= 0) ? wr64le(st, 0, 1) :
  (ub(p, xs - 1) == 88) ? wr64le(st, 16, xs - 1) : wr64le(st, 0, 1);

fn alpha_char(v:int) -> int =
  let m = (v & 255) % 62 in
  (m < 10) ? (48 + m) :
  (m < 36) ? (65 + (m - 10)) :
  (97 + (m - 36));

fn rng_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st :
  let dst = rd64le(st, 8) in
  let s0 = rd64le(st, 16) in
  let s1 = s0 ^ ((s0 >> 12) & 4503599627370495) in
  let s2 = s1 ^ (s1 << 25) in
  let s3 = s2 ^ ((s2 >> 27) & 137438953471) in
  let bval = (((s3 * 2685821657736338717) >> 56) & 255) in
  let _w = wr_b(dst, i, bval) in
  wr64le(st, 16, s3) + ((_w) & 0);

effect(getrandom, getpid)
fn fill_rand(dst:int, n:int, seed:int, st:int) -> int =
  let r = fx_getrandom(dst, n, 0) in
  (r == n) ? 0 :
  let pid = fx_getpid() in
  let s0 = seed ^ pid ^ (dst << 13) in
  let s = (s0 == 0) ? (0 - 7046029254386353131) : s0 in
  let s1 = wr64le(wr64le(wr64le(st, 0, n), 8, dst), 16, s) in
  let sf = iterate(rng_step, 256, s1) in
  (sf & 0);

fn subst_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st :
  let p = rd64le(st, 8) in
  let xs = rd64le(st, 16) in
  let rb = rd64le(st, 24) in
  let _w = wr_b(p, xs + i, alpha_char(ub(rb, i))) in
  st + ((_w) & 0);

// Argument parsing state at arg_st:
// 0: is_dir, 8: tmpl_ptr, 16: err, 24: ac
fn parse_arg_step(st:int, idx:int) -> int =
  let i = idx + 1 in
  let ac = rd64le(st, 24) in
  let err = rd64le(st, 16) in
  (err != 0 || i >= ac) ? st :
  let a = cli_argv_ptr(i) in
  let b0 = ub(a, 0) in
  let b1 = ub(a, 1) in
  let b2 = ub(a, 2) in
  (b0 == 45 && b1 == 100 && b2 == 0) ? wr64le(st, 0, 1) :
  (b0 == 45 && b1 != 0) ? wr64le(st, 16, 2) :
  (rd64le(st, 8) == 0) ? wr64le(st, 8, a) :
  wr64le(st, 16, 2);

// Attempt loop state at try_st:
// 0: done (0=running, 1=ok, 2=err), 8: is_dir, 16: pbuf, 24: rbuf, 32: len, 40: x_start, 48: x_count, 56: scr
effect(getrandom, getpid, openat, mkdirat, close, write)
fn attempt_step(st:int, att:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let is_dir = rd64le(st, 8) in
  let pbuf = rd64le(st, 16) in
  let rbuf = rd64le(st, 24) in
  let len = rd64le(st, 32) in
  let x_start = rd64le(st, 40) in
  let x_count = rd64le(st, 48) in
  let scr = rd64le(st, 56) in
  let seed = (att + 1) * 5871781006564002453 in
  let _fr = fill_rand(rbuf, x_count, seed, scr) in
  let ssub = wr64le(wr64le(wr64le(wr64le(scr, 0, x_count), 8, pbuf), 16, x_start), 24, rbuf) in
  let _su = iterate(subst_step, 256, ssub + (_fr & 0)) in
  let _nul = wr_b(pbuf, len, 0) in
  (is_dir != 0) ?
    (let r = fx_mkdirat(0 - 100, pbuf + (_su & 0) + (_nul & 0), 448) in
     (r == 0) ?
       (let _nl = wr_b(pbuf, len, 10) in
        let _wr = fx_write(1, pbuf + (_nl & 0), len + 1) in
        wr64le(st, 0, 1) + (_wr & 0)) :
     (r == (0 - 17)) ? st :
     wr64le(st, 0, 2)) :
    (let fd = fx_openat(0 - 100, pbuf + (_su & 0) + (_nul & 0), 194, 384) in
     (fd >= 0) ?
       (let _cl = fx_close(fd) in
        let _nl = wr_b(pbuf, len, 10) in
        let _wr = fx_write(1, pbuf + (_nl & 0), len + 1) in
        wr64le(st, 0, 1) + ((_cl + _wr) & 0)) :
     (fd == (0 - 17)) ? st :
     wr64le(st, 0, 2));

effect(mmap, getrandom, getpid, openat, mkdirat, close, write)
fn main() -> int =
  let ac = cli_argc() in
  let mem = fx_mmap(16384) in
  (mem < 0) ? 1 :
  let pbuf = mem in
  let rbuf = mem + 4096 in
  let dbuf = mem + 4352 in
  let arg_st = mem + 4608 in
  let try_st = mem + 4736 in
  let scr = mem + 4864 in
  let a0 = wr64le(wr64le(wr64le(wr64le(arg_st, 0, 0), 8, 0), 16, 0), 24, ac) in
  let af = (ac > 1) ? iterate(parse_arg_step, ac - 1, a0) : a0 in
  let err = rd64le(af, 16) in
  (err != 0) ? 2 :
  let is_dir = rd64le(af, 0) in
  let tmpl_arg = rd64le(af, 8) in
  let _def = (tmpl_arg == 0) ? put_default_tmpl(dbuf) : dbuf in
  let tmpl = (tmpl_arg == 0) ? (_def) : tmpl_arg in
  let len = cstr_len(tmpl, scr) in
  (len < 3 || len >= 4095) ? 2 :
  let _cp = copy_bytes(tmpl, pbuf, len, scr) in
  let _nul = wr_b(pbuf, len, 0) in
  let cs0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, pbuf + (_cp & 0) + (_nul & 0)), 16, len) in
  let csf = iterate(count_x_step, 260, cs0) in
  let x_start = rd64le(csf, 16) in
  let x_count = len - x_start in
  (x_count < 3 || x_count > 256) ? 2 :
  let t0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(try_st, 0, 0), 8, is_dir), 16, pbuf), 24, rbuf), 32, len), 40, x_start), 48, x_count), 56, scr) in
  let tf = iterate(attempt_step, 128, t0) in
  let done = rd64le(tf, 0) in
  (done == 1) ? 0 : 1;
