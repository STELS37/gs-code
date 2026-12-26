// Pure-GS zero-libc --cli port of native_app_host_suite_gate.c
// Reuses shared_sha256_pure.gs (FIPS 180-4 SHA-256).
// DET=true, zero libc, zero heap, O_RDONLY|O_NOFOLLOW=0x20000, env -i PATH=""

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
effect(openat) fn fx_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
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

effect(write)
fn write_cstr(fd:int, s:int, scr:int) -> int =
  let n = cstr_len(s, scr) in
  (n <= 0) ? 0 : fx_write(fd, s, n);

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

fn eq_bytes_step(es:int, i:int) -> int =
  (rd64le(es, 16) == 0) ? es :
  (ub(rd64le(es, 0), i) == ub(rd64le(es, 8), i)) ? es : wr64le(es, 16, 0);

fn mem_eq(a:int, b:int, n:int, scr:int) -> int =
  let ef = iterate(eq_bytes_step, n, wr64le(wr64le(wr64le(scr, 0, a), 8, b), 16, 1)) in
  rd64le(ef, 16);

fn s256_chunk_step(c:int, off:int, src:int, rem:int) -> int =
  let take = (rem > 32768) ? 32768 : rem in
  let u = sha256_feed_fast(c, src + off, take) in
  c + (u & 0);

fn sha256_hex_buf(sctx:int, buf:int, n:int) -> int =
  let c0 = sctx + s256_init(sctx) in
  let c1 = (n > 0) ? s256_chunk_step(c0, 0, buf, n) : c0 in
  let c2 = (n > 32768) ? s256_chunk_step(c1, 32768, buf, n - 32768) : c1 in
  let c3 = (n > 65536) ? s256_chunk_step(c2, 65536, buf, n - 65536) : c2 in
  let c4 = (n > 98304) ? s256_chunk_step(c3, 98304, buf, n - 98304) : c3 in
  let c5 = (n > 131072) ? s256_chunk_step(c4, 131072, buf, n - 131072) : c4 in
  let c6 = (n > 163840) ? s256_chunk_step(c5, 163840, buf, n - 163840) : c5 in
  let c7 = (n > 196608) ? s256_chunk_step(c6, 196608, buf, n - 196608) : c6 in
  let c8 = (n > 229376) ? s256_chunk_step(c7, 229376, buf, n - 229376) : c7 in
  let f = s256_final_hex(c8) in
  (c8 + 240) + (f & 0);

effect(read)
fn read_all_step(st:int, i:int) -> int =
  let done = rd64le(st, 8) in
  (done != 0) ? st :
  let tot = rd64le(st, 0) in
  let cap = rd64le(st, 32) in
  (tot >= cap) ? wr64le(wr64le(st, 0, 0 - 2), 8, 1) :
  let r = fx_read(rd64le(st, 16), rd64le(st, 24) + tot, cap - tot) in
  (r < 0) ? wr64le(wr64le(st, 0, 0 - 1), 8, 1) :
  (r == 0) ? wr64le(st, 8, 1) :
  wr64le(st, 0, tot + r);

effect(read)
fn read_all_loop(fd:int, buf:int, cap:int, st:int, iters:int) -> int =
  let st0 = wr64le(wr64le(wr64le(wr64le(wr64le(st, 0, 0), 8, 0), 16, fd), 24, buf), 32, cap) in
  iterate(read_all_step, iters, st0);

fn last_slash_step(ss:int, i:int) -> int =
  (ub(rd64le(ss, 0), i) == 47) ? wr64le(wr64le(ss, 8, i), 16, 1) : ss;

fn hex64_ok_step(hs:int, i:int) -> int =
  (rd64le(hs, 8) == 0) ? hs :
  (is_hex(ub(rd64le(hs, 0), i)) != 0) ? hs : wr64le(hs, 8, 0);

fn find_nl_step(ns:int, i:int) -> int =
  (rd64le(ns, 16) != 0) ? ns :
  let pos = rd64le(ns, 8) + i in
  (pos >= rd64le(ns, 24)) ? wr64le(wr64le(ns, 8, rd64le(ns, 24)), 16, 1) :
  (ub(rd64le(ns, 0), pos) == 10) ? wr64le(wr64le(ns, 8, pos), 16, 1) : ns;

fn scan_manifest_step(ms:int, i:int) -> int =
  let pos = rd64le(ms, 32) in
  let mlen = rd64le(ms, 8) in
  (pos >= mlen) ? ms :
  let mbuf = rd64le(ms, 0) in
  let base = rd64le(ms, 16) in
  let blen = rd64le(ms, 24) in
  let found = rd64le(ms, 40) in
  let out_hex = rd64le(ms, 48) in
  let scr = rd64le(ms, 56) in
  let nsf = iterate(find_nl_step, 4096, wr64le(wr64le(wr64le(wr64le(scr + 128, 0, mbuf), 8, pos), 16, 0), 24, mlen)) in
  let nl = rd64le(nsf, 8) in
  let ll0 = nl - pos in
  let ll = (ll0 > 0 && ub(mbuf, pos + ll0 - 1) == 13) ? (ll0 - 1) : ll0 in
  let fmt_ok = (ll > 66 && ub(mbuf, pos + 64) == 32 && (ub(mbuf, pos + 65) == 32 || ub(mbuf, pos + 65) == 42)) ? 1 : 0 in
  let hok = (fmt_ok != 0) ? rd64le(iterate(hex64_ok_step, 64, wr64le(wr64le(scr + 192, 0, mbuf + pos), 8, 1)), 8) : 0 in
  let n_off0 = pos + 66 in
  let n_len0 = ll - 66 in
  let has_dotslash = (n_len0 >= 2 && ub(mbuf, n_off0) == 46 && ub(mbuf, n_off0 + 1) == 47) ? 1 : 0 in
  let n_off = (has_dotslash != 0) ? (n_off0 + 2) : n_off0 in
  let n_len = (has_dotslash != 0) ? (n_len0 - 2) : n_len0 in
  let matched = (hok != 0 && n_len == blen && mem_eq(mbuf + n_off, base, blen, scr + 224) != 0) ? 1 : 0 in
  let _cp = (matched != 0) ? iterate(copy_step, 64, wr64le(wr64le(wr64le(scr + 64, 0, out_hex), 8, mbuf + pos), 16, 0)) : scr in
  wr64le(wr64le(ms + (_cp & 0), 32, nl + 1), 40, found + matched);

fn scan_manifest(mbuf:int, mlen:int, base:int, blen:int, out_hex:int, scr:int) -> int =
  let ms0 = wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(wr64le(scr + 480, 0, mbuf), 8, mlen), 16, base), 24, blen), 32, 0), 40, 0), 48, out_hex), 56, scr) in
  let msf = iterate(scan_manifest_step, 2048, ms0) in
  rd64le(msf, 40);

fn put_lbl_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 99), 1, 104), 2, 114), 3, 111), 4, 109), 5, 105), 6, 117), 7, 109), 8, 0);
fn put_bin_1(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 99), 35, 104), 36, 114), 37, 111), 38, 109), 39, 105), 40, 117), 41, 109), 42, 47), 43, 99), 44, 104), 45, 114), 46, 111), 47, 109), 48, 105), 49, 117), 50, 109), 51, 95), 52, 104), 53, 111), 54, 115), 55, 116), 56, 95), 57, 112), 58, 111), 59, 108), 60, 105), 61, 99), 62, 121), 63, 95), 64, 99), 65, 111), 66, 114), 67, 101), 68, 46), 69, 101), 70, 108), 71, 102), 72, 0);
fn put_lbl_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 100), 1, 101), 2, 115), 3, 107), 4, 116), 5, 111), 6, 112), 7, 0);
fn put_bin_2(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 100), 35, 101), 36, 115), 37, 107), 38, 116), 39, 111), 40, 112), 41, 47), 42, 100), 43, 101), 44, 115), 45, 107), 46, 116), 47, 111), 48, 112), 49, 95), 50, 104), 51, 111), 52, 115), 53, 116), 54, 95), 55, 112), 56, 111), 57, 108), 58, 105), 59, 99), 60, 121), 61, 95), 62, 99), 63, 111), 64, 114), 65, 101), 66, 46), 67, 101), 68, 108), 69, 102), 70, 0);
fn put_lbl_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 98), 1, 114), 2, 111), 3, 119), 4, 115), 5, 101), 6, 114), 7, 0);
fn put_bin_3(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 104), 5, 111), 6, 115), 7, 116), 8, 45), 9, 112), 10, 117), 11, 114), 12, 101), 13, 45), 14, 103), 15, 115), 16, 47), 17, 103), 18, 97), 19, 116), 20, 101), 21, 115), 22, 47), 23, 110), 24, 97), 25, 116), 26, 105), 27, 118), 28, 101), 29, 45), 30, 97), 31, 112), 32, 112), 33, 45), 34, 98), 35, 114), 36, 111), 37, 119), 38, 115), 39, 101), 40, 114), 41, 47), 42, 98), 43, 114), 44, 111), 45, 119), 46, 115), 47, 101), 48, 114), 49, 95), 50, 104), 51, 111), 52, 115), 53, 116), 54, 95), 55, 112), 56, 111), 57, 108), 58, 105), 59, 99), 60, 121), 61, 95), 62, 99), 63, 111), 64, 114), 65, 101), 66, 46), 67, 101), 68, 108), 69, 102), 70, 0);
fn put_selftest(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 115), 1, 101), 2, 108), 3, 102), 4, 116), 5, 101), 6, 115), 7, 116), 8, 0);
fn put_sums(b:int) -> int = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b, 0, 83), 1, 72), 2, 65), 3, 50), 4, 53), 5, 54), 6, 83), 7, 85), 8, 77), 9, 83), 10, 0);

effect(openat, fstat, read, close)
fn manifest_verify(full_path:int, gbuf:int, total:int, mbuf:int, mcap:int, mpath:int, sctx:int, stbuf:int, scr:int) -> int =
  let plen = cstr_len(full_path, scr) in
  (plen == 0 || plen >= 480) ? (0 - 24) :
  let sf = iterate(last_slash_step, plen, wr64le(wr64le(wr64le(scr + 256, 0, full_path), 8, 0), 16, 0)) in
  let has_slash = rd64le(sf, 16) in
  let slash = rd64le(sf, 8) in
  let base = (has_slash != 0) ? (full_path + slash + 1) : full_path in
  let blen = cstr_len(base, scr) in
  (blen == 0) ? (0 - 24) :
  let dir_len = (has_slash != 0) ? ((slash == 0) ? 1 : (slash + 1)) : 0 in
  let _cd = (dir_len > 0) ? iterate(copy_step, dir_len, wr64le(wr64le(wr64le(scr + 64, 0, mpath), 8, full_path), 16, 0)) : scr in
  let _cs = put_sums(mpath + dir_len + (_cd & 0)) in
  let fd = fx_open_nf(mpath + (_cs & 0)) in
  (fd < 0) ? (0 - 21) :
  let fr = fx_fstat(fd, stbuf) in
  (fr < 0) ?
    let _cl = fx_close(fd) in (0 - 22) + (_cl & 0)
  :
  let mode = rd32le(stbuf, 24) & 61440 in
  let sz = rd64le(stbuf, 48) in
  (mode != 32768) ?
    let _cl = fx_close(fd) in (0 - 21) + (_cl & 0)
  : (sz <= 0 || sz >= mcap) ?
    let _cl = fx_close(fd) in (0 - 22) + (_cl & 0)
  :
  let rst = wr64le(wr64le(scr + 320, 0, 0), 8, 0) in
  let rf = read_all_loop(fd, mbuf, mcap, rst, 64) in
  let got = rd64le(rf, 0) in
  let _cl = fx_close(fd + (got & 0)) in
  (got != sz) ? (0 - 22) + (_cl & 0) :
  let _z = wr_b(mbuf, got, 0) in
  let exp_hex = scr + 384 in
  let found = scan_manifest(mbuf + (_z & 0), got, base, blen, exp_hex, scr) in
  (found != 1) ? (0 - 23) :
  let act_hex = sha256_hex_buf(sctx, gbuf, total) in
  (mem_eq(act_hex, exp_hex, 64, scr + 224) != 0) ? 0 : (0 - 20);

effect(openat, fstat, read, close, proc, write)
fn check_core(root:int, label:int, rel_bin:int, bin:int, mpath:int, gbuf:int, mbuf:int, sctx:int, stbuf:int, av:int, ep:int, wst:int, scr:int) -> int =
  (join_path(bin, 1024, root, rel_bin, scr) != 0) ?
    let _w = sys_write(2, "FAIL ERR_PATH_TOO_LONG: ", 24) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 8 : 8
  :
  let fmt = lstat_fmt(bin, stbuf) in
  (fmt < 0) ?
    let _w = sys_write(2, "FAIL ERR_CORE_MISSING: ", 23) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 7 : 7
  : (fmt == 40960) ?
    let _w = sys_write(2, "FAIL ERR_SYMLINK: ", 18) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  : (fmt != 32768) ?
    let _w = sys_write(2, "FAIL ERR_CORE_NOT_REG: ", 23) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 7 : 7
  :
  let fd = fx_open_nf(bin) in
  (fd < 0) ?
    let _w = sys_write(2, "FAIL ERR_OPEN_NOFOLLOW: ", 24) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  :
  let rst = wr64le(wr64le(scr + 320, 0, 0), 8, 0) in
  let rf = read_all_loop(fd, gbuf, 262144, rst, 256) in
  let total = rd64le(rf, 0) in
  let _cl = fx_close(fd + (total & 0)) in
  (total == (0 - 2)) ?
    let _w = sys_write(2, "FAIL ERR_CORE_TOO_LARGE: ", 25) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 9 : 9
  : (total < 0) ?
    let _w = sys_write(2, "FAIL ERR_READ: ", 15) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 9 : 9
  :
  let mrc = manifest_verify(bin, gbuf, total, mbuf, 65536, mpath, sctx, stbuf, scr) in
  (mrc != 0) ?
    let _w = sys_write(2, "FAIL ERR_MANIFEST_VERIFY: ", 26) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 9 : 9
  :
  let pid = fx_fork() + (_cl & 0) in
  (pid < 0) ?
    let _w = sys_write(2, "FAIL ERR_FORK: ", 15) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  : (pid == 0) ?
    let arg_s = scr + 512 in
    let _as = put_selftest(arg_s) in
    let _av = wr64le(wr64le(wr64le(av, 0, bin), 8, arg_s + (_as & 0)), 16, 0) in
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
        let _e = sys_write(2, "FAIL ERR_CORE_SELFTEST: ", 24) + write_cstr(2, label, scr) + sys_write(2, "\n", 1) in
        (_e >= 0) ? 11 : 11;

effect(openat, fstat, read, close, proc, write, mmap)
fn run_all(mem:int) -> int =
  let gbuf = mem in
  let mbuf = mem + 262144 in
  let bin = mem + 327680 in
  let mpath = mem + 328704 in
  let sctx = mem + 329728 in
  let stbuf = mem + 330752 in
  let av = mem + 331008 in
  let ep = mem + 331072 in
  let wst = mem + 331104 in
  let lbl_b = mem + 331136 in
  let rbin_b = mem + 331392 in
  let scr = mem + 332800 in
  let argc = cli_argc() in
  (argc != 2) ?
    let _w = sys_write(2, "FAIL ERR_USAGE\n", 15) in (_w >= 0) ? 2 : 2
  :
  let root = cli_argv_ptr(1) in
  (root == 0 || ub(root, 0) == 0) ?
    let _w = sys_write(2, "FAIL ERR_USAGE\n", 15) in (_w >= 0) ? 2 : 2
  :
  let rfmt = lstat_fmt(root, stbuf) in
  (rfmt < 0) ?
    let _w = sys_write(2, "FAIL ERR_ROOT_MISSING: ", 23) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  : (rfmt == 40960) ?
    let _w = sys_write(2, "FAIL ERR_SYMLINK: ", 18) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 4 : 4
  : (rfmt != 16384) ?
    let _w = sys_write(2, "FAIL ERR_ROOT_NOT_DIR: ", 23) + write_cstr(2, root, scr) + sys_write(2, "\n", 1) in (_w >= 0) ? 3 : 3
  :
  let _s1 = put_bin_1(put_lbl_1(lbl_b) - lbl_b + rbin_b) in
  let r1 = check_core(root, lbl_b + (_s1 & 0), rbin_b, bin, mpath, gbuf, mbuf, sctx, stbuf, av, ep, wst, scr) in
  (r1 != 0) ? r1 :
  let _s2 = put_bin_2(put_lbl_2(lbl_b) - lbl_b + rbin_b) in
  let r2 = check_core(root, lbl_b + (_s2 & 0), rbin_b, bin, mpath, gbuf, mbuf, sctx, stbuf, av, ep, wst, scr) in
  (r2 != 0) ? r2 :
  let _s3 = put_bin_3(put_lbl_3(lbl_b) - lbl_b + rbin_b) in
  let r3 = check_core(root, lbl_b + (_s3 & 0), rbin_b, bin, mpath, gbuf, mbuf, sctx, stbuf, av, ep, wst, scr) in
  (r3 != 0) ? r3 :
  let w = sys_write(1, "NATIVE_APP_HOST_SUITE_GATE=PASS cores=3/3 sha256_ok=3/3 selftest=3/3 zero_libc=PASS\n", 84) in
  (w >= 0) ? 0 : 0;

effect(openat, fstat, read, close, proc, write, mmap, exit_group)
fn nah_main() -> int =
  let mem = fx_mmap(360448) in
  (mem <= 0) ? sys_exit(1) : sys_exit(run_all(mem));
