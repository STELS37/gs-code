// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32)
//   c +  32 ..  95 : block[64]
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 159 : working vars a..h
//   c + 240 .. 303 : hex64 ASCII digest output
//   c + 320 .. 575 : K[0..63]
//   c + 640 .. 895 : W[0..63]

// ---- FIPS 180-4 SHA-256 ----
// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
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
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);

fn strlen_step(ss:int, i:int) -> int =
  (rd64le(ss, 16) != 0) ? ss :
  (ub(rd64le(ss, 0), i) == 0) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn cstr_len(s:int, scr:int) -> int =
  let sf = iterate(strlen_step, 4096, wr64le(wr64le(wr64le(scr, 0, s), 8, 0), 16, 0)) in
  rd64le(sf, 8);

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let ef = iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(ef, 16);

fn is_dash(s:int) -> int =
  (ub(s, 0) == 45 && ub(s, 1) == 0) ? 1 : 0;

fn is_c_flag(s:int, scr:int) -> int =
  let l = cstr_len(s, scr) in
  (l == 2 && ub(s, 0) == 45 && ub(s, 1) == 99) ? 1 :
  (l == 7 && ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 99 &&
   ub(s, 3) == 104 && ub(s, 4) == 101 && ub(s, 5) == 99 && ub(s, 6) == 107) ? 1 : 0;

fn is_q_flag(s:int, scr:int) -> int =
  let l = cstr_len(s, scr) in
  (l == 2 && ub(s, 0) == 45 && ub(s, 1) == 113) ? 1 :
  (l == 7 && ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 113 &&
   ub(s, 3) == 117 && ub(s, 4) == 105 && ub(s, 5) == 101 && ub(s, 6) == 116) ? 1 : 0;

fn is_dd(s:int) -> int =
  (ub(s, 0) == 45 && ub(s, 1) == 45 && ub(s, 2) == 0) ? 1 : 0;

// hash_fd state at hs: 0=fd, 8=ctx, 16=io_buf, 24=done, 32=err
effect(mmap, read)
fn hash_read_step(hs:int, i:int) -> int =
  (rd64le(hs, 24) != 0) ? hs :
  let fd = rd64le(hs, 0) in
  let ctx = rd64le(hs, 8) in
  let iob = rd64le(hs, 16) in
  let n = fx_read(fd, iob, 32768) in
  (n < 0) ? wr64le(wr64le(hs, 32, 1), 24, 1) :
  (n == 0) ? wr64le(hs, 24, 1) :
  let _u = sha256_feed_fast(ctx, iob, n) in
  hs + (_u & 0);

effect(mmap, read)
fn hash_fd(fd:int, ctx:int, iob:int, hs:int) -> int =
  let _in = s256_init(ctx) in
  let h0 = wr64le(wr64le(wr64le(wr64le(wr64le(hs + (_in & 0), 0, fd), 8, ctx), 16, iob), 24, 0), 32, 0) in
  let hf = iterate(hash_read_step, 65536, h0) in
  (rd64le(hf, 32) != 0) ? (0 - 1) :
  let _fn = s256_final_hex(ctx + (_in & 0)) in
  (_fn & 0);

effect(mmap, openat, read, close)
fn hash_path(path:int, ctx:int, iob:int, hs:int) -> int =
  (is_dash(path) != 0) ? hash_fd(0, ctx, iob, hs) :
  let fd = fx_open_nf(path) in
  (fd < 0) ? (0 - 1) :
  let rc = hash_fd(fd, ctx, iob, hs) in
  let _c = fx_close(fd) in
  rc + (_c & 0);

effect(mmap, openat, read, write, close)
fn print_hash(path:int, ctx:int, iob:int, hs:int, scr:int) -> int =
  let rc = hash_path(path, ctx, iob, hs) in
  (rc != 0) ? 1 :
  let pl = cstr_len(path, scr) in
  let _w1 = fx_write(1, ctx + 240, 64) in
  let _w2 = sys_write(1, "  ", 2) in
  let _w3 = fx_write(1, path, pl) in
  let _w4 = sys_write(1, "\n", 1) in
  (_w1 + _w2 + _w3 + _w4) & 0;

// check_file state at cs:
//   0=fd, 8=used, 16=rc, 24=lines, 32=quiet, 40=line_buf, 48=ctx, 56=iob, 64=hs, 72=scr, 80=done, 88=start, 96=n
fn copy_shift_step(cs:int, i:int) -> int =
  let lb = rd64le(cs, 40) in
  let st = rd64le(cs, 88) in
  let x = wr_b(lb, i, ub(lb, st + i)) in
  (x >= 0) ? cs : cs;

effect(mmap, openat, read, write, close)
fn check_one_line(cs:int, start:int, end:int) -> int =
  let lb = rd64le(cs, 40) in
  let ln = end - start in
  (ln < 66) ? cs :
  (ub(lb, start + 64) != 32) ? cs :
  let sp = ub(lb, start + 65) in
  (sp != 32 && sp != 42) ? cs :
  let _n1 = wr_b(lb, end, 0) in
  let _n2 = wr_b(lb + (_n1 & 0), start + 64, 0) in
  let target = lb + start + 66 + (_n2 & 0) in
  let ctx = rd64le(cs, 48) in
  let iob = rd64le(cs, 56) in
  let hs = rd64le(cs, 64) in
  let scr = rd64le(cs, 72) in
  let quiet = rd64le(cs, 32) in
  let cs1 = wr64le(cs, 24, rd64le(cs, 24) + 1) in
  let hrc = hash_path(target, ctx, iob, hs) in
  let eq = (hrc == 0) ? mem_eq(ctx + 240, lb + start, 64, scr) : 0 in
  let tl = cstr_len(target, scr) in
  (eq == 0) ?
    (let cs2 = wr64le(cs1, 16, 1) in
     let _w = (quiet == 0) ?
       (let _a = fx_write(1, target, tl) in
        let _b = sys_write(1, ": FAILED\n", 9) in
        (_a + _b) & 0) : 0 in
     cs2 + (_w & 0)) :
    (let _w = (quiet == 0) ?
       (let _a = fx_write(1, target, tl) in
        let _b = sys_write(1, ": OK\n", 5) in
        (_a + _b) & 0) : 0 in
     cs1 + (_w & 0));

effect(mmap, openat, read, write, close)
fn scan_lines_step(cs:int, i:int) -> int =
  let lb = rd64le(cs, 40) in
  let used = rd64le(cs, 8) in
  let n = rd64le(cs, 96) in
  (i >= used) ? cs :
  let c = ub(lb, i) in
  (c == 10 || (n == 0 && i == used - 1)) ?
    (let end = (c == 10) ? i : (i + 1) in
     let start = rd64le(cs, 88) in
     let cs1 = (end > start) ? check_one_line(cs, start, end) : cs in
     wr64le(cs1, 88, i + 1)) :
    cs;

effect(mmap, openat, read, write, close)
fn check_loop_step(cs:int, iter:int) -> int =
  (rd64le(cs, 80) != 0) ? cs :
  let fd = rd64le(cs, 0) in
  let lb = rd64le(cs, 40) in
  let used0 = rd64le(cs, 8) in
  let n = fx_read(fd, lb + used0, 65535 - used0) in
  (n < 0) ? wr64le(wr64le(cs, 16, 1), 80, 1) :
  let used = used0 + n in
  let cs1 = wr64le(wr64le(wr64le(cs, 8, used), 96, n), 88, 0) in
  let cs2 = (used > 0) ? iterate(scan_lines_step, used, cs1) : cs1 in
  let start = rd64le(cs2, 88) in
  let cs3 = (start > 0 && start < used) ?
    (let _sh = iterate(copy_shift_step, used - start, cs2) in
     wr64le(cs2 + (_sh & 0), 8, used - start)) :
    ((start == used) ? wr64le(cs2, 8, 0) : cs2) in
  (n == 0) ? wr64le(cs3, 80, 1) : cs3;

effect(mmap, openat, read, write, close)
fn check_file(sumfile:int, quiet:int, lb:int, ctx:int, iob:int, hs:int, scr:int, cs:int) -> int =
  let isd = is_dash(sumfile) in
  let fd = (isd != 0) ? 0 : fx_open_nf(sumfile) in
  (fd < 0) ? 1 :
  let c0 = wr64le(wr64le(wr64le(wr64le(cs, 0, fd), 8, 0), 16, 0), 24, 0) in
  let c1 = wr64le(wr64le(wr64le(wr64le(c0, 32, quiet), 40, lb), 48, ctx), 56, iob) in
  let c2 = wr64le(wr64le(wr64le(c1, 64, hs), 72, scr), 80, 0) in
  let cf = iterate(check_loop_step, 65536, c2) in
  let _cl = (isd == 0) ? fx_close(fd) : 0 in
  let rc = rd64le(cf, 16) in
  let lines = rd64le(cf, 24) in
  ((rc != 0 || lines == 0) ? 1 : 0) + (_cl & 0);

// Flag parse state at fs: 0=first, 8=check, 16=quiet, 24=done, 32=ac, 40=scr
fn flag_step(fs:int, i:int) -> int =
  (rd64le(fs, 24) != 0) ? fs :
  let first = rd64le(fs, 0) in
  let ac = rd64le(fs, 32) in
  (first >= ac) ? wr64le(fs, 24, 1) :
  let a = cli_argv_ptr(first) in
  (ub(a, 0) != 45 || ub(a, 1) == 0) ? wr64le(fs, 24, 1) :
  let scr = rd64le(fs, 40) in
  (is_c_flag(a, scr) != 0) ? wr64le(wr64le(fs, 8, 1), 0, first + 1) :
  (is_q_flag(a, scr) != 0) ? wr64le(wr64le(fs, 16, 1), 0, first + 1) :
  (is_dd(a) != 0) ? wr64le(wr64le(fs, 0, first + 1), 24, 1) :
  wr64le(fs, 24, 1);

// Arg loop state at as: 0=idx, 8=ac, 16=rc, 24=check, 32=quiet, 40=lb, 48=ctx, 56=iob, 64=hs, 72=scr, 80=cs
effect(mmap, openat, read, write, close)
fn arg_step(as:int, i:int) -> int =
  let idx = rd64le(as, 0) in
  let ac = rd64le(as, 8) in
  (idx >= ac) ? as :
  let p = cli_argv_ptr(idx) in
  let r = (rd64le(as, 24) != 0) ?
    check_file(p, rd64le(as, 32), rd64le(as, 40), rd64le(as, 48), rd64le(as, 56), rd64le(as, 64), rd64le(as, 72), rd64le(as, 80)) :
    print_hash(p, rd64le(as, 48), rd64le(as, 56), rd64le(as, 64), rd64le(as, 72)) in
  let as1 = (r != 0) ? wr64le(as, 16, 1) : as in
  wr64le(as1, 0, idx + 1);

effect(mmap, openat, read, write, close)
fn main() -> int =
  let ac = cli_argc() in
  let mem = fx_mmap(114688) in
  (mem < 0) ? 1 :
  let iob = mem in
  let lb = mem + 32768 in
  let ctx = mem + 98304 in
  let hs = mem + 100352 in
  let cs = mem + 100608 in
  let fs = mem + 100864 in
  let as = mem + 101120 in
  let scr = mem + 101376 in
  let dash = mem + 102400 in
  let _d1 = wr_b(dash, 0, 45) in
  let _d2 = wr_b(dash + (_d1 & 0), 1, 0) in
  let dashp = dash + (_d2 & 0) in
  let f0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(fs, 0, 1), 8, 0), 16, 0), 24, 0), 32, ac), 40, scr) in
  let ff = iterate(flag_step, ac, f0) in
  let first = rd64le(ff, 0) in
  let check = rd64le(ff, 8) in
  let quiet = rd64le(ff, 16) in
  (first >= ac) ?
    ((check != 0) ?
      check_file(dashp, quiet, lb, ctx, iob, hs, scr, cs) :
      print_hash(dashp, ctx, iob, hs, scr)) :
    (let a0 = wr64le(wr64le(wr64le(wr64le(wr64le(as, 0, first), 8, ac), 16, 0), 24, check), 32, quiet) in
     let a1 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(a0, 40, lb), 48, ctx), 56, iob), 64, hs), 72, scr), 80, cs) in
     let af = iterate(arg_step, ac - first, a1) in
     rd64le(af, 16));
