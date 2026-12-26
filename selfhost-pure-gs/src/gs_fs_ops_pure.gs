// Pure-GS zero-libc CLI replacement for src/gs_fs_ops.c
// Subcommands:
//   cp [-f] <src> <dst>
//   mv [-f] <src> <dst>
//   rm [-r|-rf|-f] [--] <path...>
//   chmod <octal_mode> <path...>
//   mkdir [-p] <dir...>
// Built with: gs_driver_p3.elf --det-compile src/gs_fs_ops_pure.gs bin/gs_fs_ops.elf --cli --no-isolate --regions 0 --scalars 0

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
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
effect(rename) fn fx_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
effect(getdents64) fn fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
effect(openat) fn fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
effect(mkdirat) fn fx_mkdirat(dfd:int, p:int, mode:int) -> int = sys_mkdirat(dfd, p, mode);
effect(unlinkat) fn fx_unlinkat(dfd:int, p:int, fl:int) -> int = sys_unlinkat(dfd, p, fl);
effect(chmod) fn fx_chmod(p:int, mode:int) -> int = sys_chmod(p, mode);

// C-string helpers
fn eq_step(st:int, i:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let a = rd64le(st, 8) in
  let b = rd64le(st, 16) in
  let ca = ub(a, i) in
  let cb = ub(b, i) in
  (ca != cb) ? wr64le(st, 0, 2) :
  (ca == 0) ? wr64le(st, 0, 1) : st;

fn cstr_eq(a:int, b:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, a), 16, b) in
  let sf = iterate(eq_step, 64, s0) in
  (rd64le(sf, 0) == 1) ? 1 : 0;

fn eq2(p:int, c0:int, c1:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == 0) ? 1 : 0;
fn eq3(p:int, c0:int, c1:int, c2:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == 0) ? 1 : 0;
fn eq5(p:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (ub(p, 0) == c0 && ub(p, 1) == c1 && ub(p, 2) == c2 && ub(p, 3) == c3 && ub(p, 4) == c4 && ub(p, 5) == 0) ? 1 : 0;

fn oct_step(st:int, i:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let s = rd64le(st, 8) in
  let c = ub(s, i) in
  (c == 0) ? wr64le(st, 0, (rd64le(st, 24) > 0) ? 1 : 2) :
  (c < 48 || c > 55) ? wr64le(st, 0, 2) :
  let v = (rd64le(st, 16) << 3) | (c - 48) in
  wr64le(wr64le(st, 16, v), 24, 1);

fn parse_octal(s:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, s), 16, 0), 24, 0) in
  let sf = iterate(oct_step, 16, s0) in
  (rd64le(sf, 0) == 1) ? rd64le(sf, 16) : (0 - 1);

// write_all loop
effect(write)
fn write_all_step(st:int, _i:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let fd = rd64le(st, 8) in
  let buf = rd64le(st, 16) in
  let off = rd64le(st, 24) in
  let total = rd64le(st, 32) in
  (off >= total) ? wr64le(st, 0, 1) :
  let w = fx_write(fd, buf + off, total - off) in
  (w <= 0) ? wr64le(st, 0, 2) :
  wr64le(st, 24, off + w);

effect(write)
fn write_all(fd:int, buf:int, n:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n) in
  let sf = iterate(write_all_step, 1024, s0) in
  (rd64le(sf, 0) == 1) ? 0 : 1;

// cp loop
effect(read, write)
fn cp_step(st:int, _i:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let in_fd = rd64le(st, 8) in
  let out_fd = rd64le(st, 16) in
  let buf = rd64le(st, 24) in
  let wscr = rd64le(st, 32) in
  let n = fx_read(in_fd, buf, 65536) in
  (n < 0) ? wr64le(st, 0, 2) :
  (n == 0) ? wr64le(st, 0, 1) :
  let wr = write_all(out_fd, buf, n, wscr) in
  (wr != 0) ? wr64le(st, 0, 2) : st;

effect(openat, fstat, unlinkat, read, write, close)
fn do_cp(src:int, dst:int, force:int, cpbuf:int, stbuf:int, scr:int, wscr:int) -> int =
  let in_fd = fx_openat(0 - 100, src, 131072, 0) in
  (in_fd < 0) ? 1 :
  let fs = fx_fstat(in_fd, stbuf) in
  let mode = (fs == 0) ? (rd32le(stbuf, 24) & 511) : 420 in
  let out0 = fx_openat(0 - 100, dst, 131649, mode) in
  let out_fd = (out0 < 0 && force != 0) ?
    (let _u = fx_unlinkat(0 - 100, dst, 0) in
     fx_openat(0 - 100, dst, 131649 + (_u & 0), mode)) :
    out0 in
  (out_fd < 0) ?
    (let _ci = fx_close(in_fd) in 1 + (_ci & 0)) :
  let s0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, in_fd), 16, out_fd), 24, cpbuf), 32, wscr) in
  let sf = iterate(cp_step, 65536, s0) in
  let rc = (rd64le(sf, 0) == 1) ? 0 : 1 in
  let _ci = fx_close(in_fd) in
  let _co = fx_close(out_fd) in
  rc + ((_ci + _co) & 0);

effect(rename, openat, fstat, unlinkat, read, write, close)
fn do_mv(src:int, dst:int, force:int, cpbuf:int, stbuf:int, scr:int, wscr:int) -> int =
  let r = fx_rename(src, dst) in
  (r == 0) ? 0 :
  (r == (0 - 18)) ?
    (let rc = do_cp(src, dst, force, cpbuf, stbuf, scr, wscr) in
     (rc != 0) ? 1 :
     (fx_unlinkat(0 - 100, src, 0) == 0) ? 0 : 1) :
  1;

// mkdir -p step
effect(mkdirat)
fn mkdirp_step(st:int, i:int) -> int =
  let done = rd64le(st, 0) in
  (done != 0) ? st :
  let dir = rd64le(st, 8) in
  let pbuf = rd64le(st, 16) in
  let c = ub(dir, i) in
  (c == 0) ?
    (let _z = wr_b(pbuf, i, 0) in
     (i == 0) ? wr64le(st, 0, 2) :
     (let r = fx_mkdirat(0 - 100, pbuf + (_z & 0), 493) in
      (r == 0 || r == (0 - 17)) ? wr64le(st, 0, 1) : wr64le(st, 0, 2))) :
  let _w = wr_b(pbuf, i, c) in
  (c == 47 && i > 0) ?
    (let _z = wr_b(pbuf, i, 0) in
     let r = fx_mkdirat(0 - 100, pbuf + (_w & 0) + (_z & 0), 493) in
     (r < 0 && r != (0 - 17)) ? wr64le(st, 0, 2) :
     (let _sl = wr_b(pbuf, i, 47) in st + (_sl & 0))) :
  st + (_w & 0);

effect(mkdirat)
fn do_mkdir(dir:int, parents:int, pbuf:int, scr:int) -> int =
  (parents == 0) ?
    ((fx_mkdirat(0 - 100, dir, 493) == 0) ? 0 : 1) :
  let s0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, dir), 16, pbuf) in
  let sf = iterate(mkdirp_step, 4096, s0) in
  (rd64le(sf, 0) == 1) ? 0 : 1;

// rm -r recursive helper using per-depth dent buffer slice (depth 0..15, 4096 B each)
// NOTE: GS functions cannot be mutually recursive without forward decls;
// use an explicit stack of open directory fds (max depth 32) inside do_rm_r!
// Stack frame at dstk + depth*4128:
//   +0: fd (8)
//   +8: pos (8)
//   +16: nread (8)
//   +24: parent_fd (8)
//   +32: name_off (in nstk + depth*256)
//   +40: dent_buf (in dents + depth*4096)
fn copy_name_step(st:int, i:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let src = rd64le(st, 8) in
  let dst = rd64le(st, 16) in
  let c = ub(src, i) in
  let _w = wr_b(dst, i, c) in
  (c == 0) ? wr64le(st, 0, 1) + (_w & 0) : st + (_w & 0);

fn copy_name(src:int, dst:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, src), 16, dst) in
  let sf = iterate(copy_name_step, 255, s0) in
  let _z = wr_b(dst, 255, 0) in
  (sf & 0) + (_z & 0);

// Iterative rm -r state at rst:
//   0: depth (-1 = done)
//   8: rc (0 or 1)
//   16: force
//   24: dstk (32 * 32 bytes)
//   32: nstk (32 * 256 bytes)
//   40: dents (32 * 4096 bytes)
//   48: scr (for copy_name)
effect(openat, getdents64, unlinkat, close)
fn rm_step(rst:int, _i:int) -> int =
  let depth = rd64le(rst, 0) in
  (depth < 0) ? rst :
  let force = rd64le(rst, 16) in
  let dstk = rd64le(rst, 24) in
  let nstk = rd64le(rst, 32) in
  let dents = rd64le(rst, 40) in
  let scr = rd64le(rst, 48) in
  let frm = dstk + (depth * 32) in
  let fd = rd64le(frm, 0) in
  let pos = rd64le(frm, 8) in
  let nread = rd64le(frm, 16) in
  let pfd = rd64le(frm, 24) in
  let nbuf = nstk + (depth * 256) in
  let dbuf = dents + (depth * 4096) in
  (pos >= nread) ?
    (let n = fx_getdents64(fd, dbuf, 4096) in
     (n > 0) ?
     (let _f = wr64le(wr64le(frm, 8, 0), 16, n) in
      rst + (_f & 0)) :
     (let _cl = fx_close(fd) in
      let _rr = fx_unlinkat(pfd, nbuf, 512) in
      let bad = ((n < 0) || (_rr < 0 && (force == 0 || _rr != (0 - 2)))) ? 1 : 0 in
      let _rc = (bad != 0) ? wr64le(rst, 8, 1) : rst in
      wr64le(rst, 0, depth - 1) + ((_cl + _rc) & 0))) :
  let rec_ptr = dbuf + pos in
  let reclen = rd16le(rec_ptr, 16) in
  let dtype = ub(rec_ptr, 18) in
  let name = rec_ptr + 19 in
  let _np = wr64le(frm, 8, pos + ((reclen > 0) ? reclen : 4096)) in
  let is_dot = (ub(name, 0) == 46 && (ub(name, 1) == 0 || (ub(name, 1) == 46 && ub(name, 2) == 0))) ? 1 : 0 in
  (is_dot != 0) ? (rst + (_np & 0)) :
  (dtype != 4 && dtype != 0) ?
    (let ur = fx_unlinkat(fd, name, 0) in
     let bad = (ur < 0 && (force == 0 || ur != (0 - 2))) ? 1 : 0 in
     let _rc = (bad != 0) ? wr64le(rst, 8, 1) : rst in
     rst + ((_np + _rc) & 0)) :
  let ur = fx_unlinkat(fd, name, 0) in
  (ur == 0 || (force != 0 && ur == (0 - 2))) ? (rst + (_np & 0)) :
  (ur != (0 - 21) && ur != (0 - 1)) ?
    (let _rc = wr64le(rst, 8, 1) in rst + ((_np + _rc) & 0)) :
  (depth >= 31) ?
    (let _rc = wr64le(rst, 8, 1) in rst + ((_np + _rc) & 0)) :
  let sub = fx_openat(fd, name, 196608, 0) in
  (sub < 0) ?
    (let bad = (sub == (0 - 2) && force != 0) ? 0 : 1 in
     let _rc = (bad != 0) ? wr64le(rst, 8, 1) : rst in
     rst + ((_np + _rc) & 0)) :
  let nd = depth + 1 in
  let _cn = copy_name(name, nstk + (nd * 256), scr) in
  let nfrm = dstk + (nd * 32) in
  let _nf = wr64le(wr64le(wr64le(wr64le(nfrm, 0, sub), 8, 0), 16, 0), 24, fd) in
  wr64le(rst, 0, nd) + ((_np + _cn + _nf) & 0);

effect(openat, getdents64, unlinkat, close)
fn do_rm_r(path:int, force:int, dstk:int, nstk:int, dents:int, rst:int, scr:int) -> int =
  let r = fx_unlinkat(0 - 100, path, 0) in
  (r == 0) ? 0 :
  (r == (0 - 2)) ? ((force != 0) ? 0 : 1) :
  (r != (0 - 21) && r != (0 - 1)) ? 1 :
  let sub = fx_openat(0 - 100, path, 196608, 0) in
  (sub < 0) ? ((sub == (0 - 2) && force != 0) ? 0 : 1) :
  let _cn = copy_name(path, nstk, scr) in
  let _f0 = wr64le(wr64le(wr64le(wr64le(dstk, 0, sub), 8, 0), 16, 0), 24, 0 - 100) in
  let r0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(rst, 0, 0), 8, 0), 16, force), 24, dstk), 32, nstk), 40, dents), 48, scr) in
  let rf = iterate(rm_step, 16384, r0 + ((_cn + _f0) & 0)) in
  rd64le(rf, 8);

// rm flag parsing state at fbuf:
// 0: idx, 8: force, 16: rec, 24: stop, 32: err, 40: ac
fn parse_rm_char(st:int, j:int) -> int =
  let d = rd64le(st, 0) in
  (d != 0) ? st :
  let p = rd64le(st, 8) in
  let c = ub(p, j + 1) in
  (c == 0) ? wr64le(st, 0, 1) :
  (c == 102) ? wr64le(st, 16, 1) :
  (c == 114 || c == 82) ? wr64le(st, 24, 1) :
  wr64le(st, 0, 2);

fn parse_rm_arg(st:int, _k:int) -> int =
  let stop = rd64le(st, 24) in
  let err = rd64le(st, 32) in
  let i = rd64le(st, 0) in
  let ac = rd64le(st, 40) in
  (stop != 0 || err != 0 || i >= ac) ? st :
  let a = cli_argv_ptr(i) in
  (ub(a, 0) != 45 || ub(a, 1) == 0) ? wr64le(st, 24, 1) :
  (ub(a, 1) == 45 && ub(a, 2) == 0) ? wr64le(wr64le(st, 0, i + 1), 24, 1) :
  let cs = wr64le(wr64le(wr64le(wr64le(rd64le(st, 48), 0, 0), 8, a), 16, rd64le(st, 8)), 24, rd64le(st, 16)) in
  let cf = iterate(parse_rm_char, 16, cs) in
  (rd64le(cf, 0) == 2) ? wr64le(st, 32, 2) :
  wr64le(wr64le(wr64le(st, 0, i + 1), 8, rd64le(cf, 16)), 16, rd64le(cf, 24));

effect(mmap, read, write, close, fstat, rename, getdents64, openat, mkdirat, unlinkat, chmod)
fn rm_loop_step(st:int, k:int) -> int =
  let start = rd64le(st, 0) in
  let ac = rd64le(st, 8) in
  let i = start + k in
  (i >= ac) ? st :
  let force = rd64le(st, 16) in
  let rec = rd64le(st, 24) in
  let mem = rd64le(st, 32) in
  let a = cli_argv_ptr(i) in
  let bad = (rec != 0) ?
    do_rm_r(a, force, mem + 73728, mem + 74752, mem + 82944, mem + 214016, mem + 214272) :
    (let r = fx_unlinkat(0 - 100, a, 0) in
     (r < 0 && (force == 0 || r != (0 - 2))) ? 1 : 0) in
  (bad != 0) ? wr64le(st, 40, 1) : st;

effect(chmod)
fn chmod_loop_step(st:int, k:int) -> int =
  let start = rd64le(st, 0) in
  let ac = rd64le(st, 8) in
  let i = start + k in
  (i >= ac) ? st :
  let mode = rd64le(st, 16) in
  (fx_chmod(cli_argv_ptr(i), mode) != 0) ? wr64le(st, 24, 1) : st;

effect(mkdirat)
fn mkdir_loop_step(st:int, k:int) -> int =
  let start = rd64le(st, 0) in
  let ac = rd64le(st, 8) in
  let i = start + k in
  (i >= ac) ? st :
  let parents = rd64le(st, 16) in
  let pbuf = rd64le(st, 24) in
  let scr = rd64le(st, 32) in
  (do_mkdir(cli_argv_ptr(i), parents, pbuf, scr) != 0) ? wr64le(st, 40, 1) : st;

fn skip_f_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in
  let ac = rd64le(st, 8) in
  (i >= ac) ? st :
  (eq2(cli_argv_ptr(i), 45, 102) != 0) ? wr64le(wr64le(st, 0, i + 1), 16, 1) : st;

fn skip_p_step(st:int, _k:int) -> int =
  let i = rd64le(st, 0) in
  let ac = rd64le(st, 8) in
  (i >= ac) ? st :
  (eq2(cli_argv_ptr(i), 45, 112) != 0) ? wr64le(wr64le(st, 0, i + 1), 16, 1) : st;

// Memory layout (262144 bytes):
//   0:       cpbuf (65536)
//   65536:   pbuf (4096)
//   69632:   stbuf (256)
//   69888:   scr (256)
//   70144:   wscr (256)
//   70400:   lscr (256)
//   73728:   dstk (32*32 = 1024)
//   74752:   nstk (32*256 = 8192)
//   82944:   dents (32*4096 = 131072)
//   214016:  rst (256)
//   214272:  rscr (256)
effect(mmap, read, write, close, fstat, rename, getdents64, openat, mkdirat, unlinkat, chmod)
fn main() -> int =
  let ac = cli_argc() in
  (ac < 2) ? 2 :
  let mem = fx_mmap(262144) in
  (mem < 0) ? 1 :
  let cpbuf = mem in
  let pbuf = mem + 65536 in
  let stbuf = mem + 69632 in
  let scr = mem + 69888 in
  let wscr = mem + 70144 in
  let lscr = mem + 70400 in
  let cmd = cli_argv_ptr(1) in
  (eq2(cmd, 99, 112) != 0) ?
    (let f0 = wr64le(wr64le(wr64le(scr, 0, 2), 8, ac), 16, 0) in
     let ff = iterate(skip_f_step, 16, f0) in
     let i = rd64le(ff, 0) in
     let force = rd64le(ff, 16) in
     (ac - i != 2) ? 2 :
     do_cp(cli_argv_ptr(i), cli_argv_ptr(i + 1), force, cpbuf, stbuf, scr, wscr)) :
  (eq2(cmd, 109, 118) != 0) ?
    (let f0 = wr64le(wr64le(wr64le(scr, 0, 2), 8, ac), 16, 0) in
     let ff = iterate(skip_f_step, 16, f0) in
     let i = rd64le(ff, 0) in
     let force = rd64le(ff, 16) in
     (ac - i != 2) ? 2 :
     do_mv(cli_argv_ptr(i), cli_argv_ptr(i + 1), force, cpbuf, stbuf, scr, wscr)) :
  (eq2(cmd, 114, 109) != 0) ?
    (let p0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 2), 8, 0), 16, 0), 24, 0), 32, 0), 40, ac), 48, wscr) in
     let pf = iterate(parse_rm_arg, 16, p0) in
     (rd64le(pf, 32) != 0) ? 2 :
     (let i = rd64le(pf, 0) in
      let force = rd64le(pf, 8) in
      let rec = rd64le(pf, 16) in
      (i >= ac) ? ((force != 0) ? 0 : 2) :
      (let l0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(lscr, 0, i), 8, ac), 16, force), 24, rec), 32, mem), 40, 0) in
       let lf = iterate(rm_loop_step, 64, l0) in
       rd64le(lf, 40)))) :
  (eq5(cmd, 99, 104, 109, 111, 100) != 0) ?
    (let i = 2 in
     (ac - i < 2) ? 2 :
     (let mode = parse_octal(cli_argv_ptr(i), scr) in
      (mode < 0) ? 2 :
      (let l0 = wr64le(wr64le(wr64le(wr64le(lscr, 0, i + 1), 8, ac), 16, mode), 24, 0) in
       let lf = iterate(chmod_loop_step, 64, l0) in
       rd64le(lf, 24)))) :
  (eq5(cmd, 109, 107, 100, 105, 114) != 0) ?
    (let f0 = wr64le(wr64le(wr64le(scr, 0, 2), 8, ac), 16, 0) in
     let ff = iterate(skip_p_step, 16, f0) in
     let i = rd64le(ff, 0) in
     let parents = rd64le(ff, 16) in
     (i >= ac) ? 2 :
     (let l0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(lscr, 0, i), 8, ac), 16, parents), 24, pbuf), 32, scr), 40, 0) in
      let lf = iterate(mkdir_loop_step, 64, l0) in
      rd64le(lf, 40))) :
  2;
