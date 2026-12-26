// std/arena.gs — std/kit Layer 2 core: syscalls, bump allocator, Slice{ptr,len}, StrBuf.
// Pure-GS zero-libc; uses iterate(step_fn, count, init_acc, ctx) where step_fn(acc, i, ctx) -> acc.
// Avoids colliding with shared_sha256_pure.gs helpers (rd_u*_le, s256_*).

effect(openat) fn k_fx_openat(dirfd:int, p:int, flags:int, mode:int) -> int = sys_openat(dirfd, p, flags, mode);
effect(close) fn k_fx_close(fd:int) -> int = sys_close(fd);
effect(read) fn k_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn k_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(fstat) fn k_fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(fstat) fn k_fx_flock(fd:int, op:int) -> int = sys_flock(fd, op);
effect(mkdirat) fn k_fx_mkdirat(dirfd:int, p:int, mode:int) -> int = sys_mkdirat(dirfd, p, mode);
effect(fsync) fn k_fx_fsync(fd:int) -> int = sys_fsync(fd);
effect(rename) fn k_fx_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
effect(unlinkat) fn k_fx_unlinkat(dirfd:int, p:int, flags:int) -> int = sys_unlinkat(dirfd, p, flags);
effect(unlinkat) fn k_fx_symlinkat(tgt:int, dirfd:int, linkp:int) -> int = sys_symlinkat(tgt, dirfd, linkp);
effect(openat) fn k_fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
effect(proc) fn k_fx_fork() -> int = sys_fork();
effect(proc) fn k_fx_pipe2(fds:int, flags:int) -> int = sys_pipe2(fds, flags);
effect(proc) fn k_fx_dup2(oldfd:int, newfd:int) -> int = sys_dup2(oldfd, newfd);
effect(proc) fn k_fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc) fn k_fx_wait4(pid:int, st:int, opts:int) -> int = sys_wait4(pid, st, opts, 0);
effect(proc) fn k_fx_getpid() -> int = sys_getpid();
effect(kill) fn k_fx_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
effect(nanosleep) fn k_fx_nanosleep(req:int, rem:int) -> int = sys_nanosleep(req, rem);
effect(clock_gettime) fn k_fx_clock_mono(ts:int) -> int = sys_clock_gettime(1, ts);
effect(exit_group) fn k_fx_exit(code:int) -> int = sys_exit(code);
effect(mmap) fn k_fx_mmap(sz:int) -> int = sys_mmap_rw(sz);

effect(mmap) fn kb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn ksb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn k_put_u32_le(b:int, o:int, v:int) -> int =
  let _0 = ksb(b, o, v & 255) in
  let _1 = ksb(b, o + 1, (v >> 8) & 255) in
  let _2 = ksb(b, o + 2, (v >> 16) & 255) in
  let _3 = ksb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn k_get_u32_le(b:int, o:int) -> int =
  kb(b, o) | (kb(b, o + 1) << 8) | (kb(b, o + 2) << 16) | (kb(b, o + 3) << 24);

effect(mmap)
fn k_put_u64_le(b:int, o:int, v:int) -> int =
  let _0 = k_put_u32_le(b, o, v & 4294967295) in
  let _1 = k_put_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn k_get_u64_le(b:int, o:int) -> int =
  k_get_u32_le(b, o) | (k_get_u32_le(b, o + 4) << 32);

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---
effect(mmap)
fn arena_init(base:int, cap:int) -> int =
  let _0 = k_put_u64_le(base, 0, cap) in
  let _1 = k_put_u64_le(base, 8, 32) in
  let _2 = k_put_u64_le(base, 16, 0) in
  let _3 = k_put_u64_le(base, 24, 32) in
  base + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn arena_cap(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 0);
effect(mmap) fn arena_used(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 8);
effect(mmap) fn arena_allocs(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 16);
effect(mmap) fn arena_hwm(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 24);

effect(mmap)
fn arena_alloc(a:int, sz:int) -> int =
  a <= 0 || sz <= 0 ? 0 :
  let cap = k_get_u64_le(a, 0) in
  let cur = k_get_u64_le(a, 8) in
  let aligned = (sz + 7) & (0 - 8) in
  let next = cur + aligned in
  next > cap || next < cur ? 0 :
  let _u = k_put_u64_le(a, 8, next) in
  let cnt = k_get_u64_le(a, 16) in
  let _c = k_put_u64_le(a, 16, cnt + 1 + (_u & 0)) in
  let hwm = k_get_u64_le(a, 24) in
  let _h = next > hwm ? k_put_u64_le(a, 24, next + (_c & 0)) : (_c & 0) in
  a + cur + (_h & 0);

effect(mmap)
fn arena_reset(a:int) -> int = a <= 0 ? 0 : k_put_u64_le(a, 8, 32);

effect(mmap)
fn arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : n + k_memcpy(dst, 0, src, 0, n);

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---
effect(mmap)
fn slice_make(out:int, ptr:int, len:int) -> int =
  let _0 = k_put_u64_le(out, 0, ptr) in
  let _1 = k_put_u64_le(out, 8, len) in
  out + ((_0 + _1) & 0);

effect(mmap) fn slice_ptr(s:int) -> int = k_get_u64_le(s, 0);
effect(mmap) fn slice_len(s:int) -> int = k_get_u64_le(s, 8);

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---
effect(mmap)
fn k_memset_s(dst:int, i:int, val:int) -> int =
  let _w = ksb(dst, i, val) in dst + (_w & 0);

effect(mmap)
fn k_memset(dst:int, off:int, val:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(k_memset_s, n, dst + off, val) & 0);

effect(mmap)
fn k_memcpy_s(dst:int, i:int, src:int) -> int =
  let _w = ksb(dst, i, kb(src, i)) in dst + (_w & 0);

effect(mmap)
fn k_memcpy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(k_memcpy_s, n, dst + doff, src + soff) & 0);

effect(mmap)
fn k_memeq_s(a:int, i:int, scr:int) -> int =
  let b = k_get_u64_le(scr, 8) in
  let _u = kb(a, i) != kb(b, i) ? k_put_u32_le(scr, 0, 0) : 0 in
  a + (_u & 0);

effect(mmap)
fn k_memeq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 1) in
  let _1 = k_put_u64_le(scr, 8, b + boff) in
  let _it = n > 0 ? iterate(k_memeq_s, n, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  k_get_u32_le(scr, 0 + (_it & 0));

effect(mmap)
fn slice_eq(a:int, b:int, scr:int) -> int =
  let la = slice_len(a) in
  la != slice_len(b) ? 0 :
  k_memeq(slice_ptr(a), 0, slice_ptr(b), 0, la, scr);

effect(mmap)
fn k_cstr_len_s(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) == 1 ? 0 :
    kb(buf, i) == 0 ? k_put_u32_le(scr, 0, 1) :
    k_put_u32_le(scr, 4, k_get_u32_le(scr, 4) + 1) in
  buf + (_u & 0);

effect(mmap)
fn k_cstr_len(buf:int, off:int, maxn:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _it = maxn > 0 ? iterate(k_cstr_len_s, maxn, buf + off, scr + ((_0 + _1) & 0)) : 0 in
  k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
fn k_cstr_eq_s(a:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let b = k_get_u64_le(scr, 8) in
    let ca = kb(a, i) in
    let cb = kb(b, i) in
    ca != cb ? k_put_u32_le(scr, 0, 2) :
    ca == 0 ? k_put_u32_le(scr, 0, 1) : 0 in
  a + (_u & 0);

effect(mmap)
fn k_cstr_eq(a:int, aoff:int, b:int, boff:int, maxn:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u64_le(scr, 8, b + boff) in
  let _it = maxn > 0 ? iterate(k_cstr_eq_s, maxn, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 1 : 0;

effect(mmap)
fn k_put_cstr_s(dst:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) == 1 ? 0 :
    let src = k_get_u64_le(scr, 8) in
    let c = kb(src, i) in
    c == 0 ? k_put_u32_le(scr, 0, 1) :
    let _w = ksb(dst, i, c) in
    k_put_u32_le(scr, 4, i + 1 + (_w & 0)) in
  dst + (_u & 0);

effect(mmap)
fn k_put_cstr(dst:int, off:int, src:int, soff:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u64_le(scr, 8, src + soff) in
  let _it = iterate(k_put_cstr_s, 4096, dst + off, scr + ((_0 + _1 + _2) & 0)) in
  off + k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
fn k_put_dec_rev_s(scr:int, i:int, unused:int) -> int =
  let v = k_get_u64_le(scr, 0) in
  let cnt = k_get_u32_le(scr, 8) in
  let _u = v == 0 && cnt > 0 ? 0 :
    let d = v % 10 in
    let _w = ksb(scr, 12 + cnt, 48 + d) in
    let _v = k_put_u64_le(scr, 0, v / 10) in
    k_put_u32_le(scr, 8, cnt + 1 + ((_w + _v) & 0)) in
  scr + (_u & 0);

effect(mmap)
fn k_put_dec_copy_s(dst:int, i:int, scr:int) -> int =
  let cnt = k_get_u32_le(scr, 8) in
  let _w = ksb(dst, i, kb(scr, 12 + cnt - 1 - i)) in
  dst + (_w & 0);

effect(mmap)
fn k_put_i64(buf:int, off:int, v:int, scr:int) -> int =
  let neg = v < 0 ? 1 : 0 in
  let av = v < 0 ? (0 - v) : v in
  let o0 = neg == 1 ? (let _m = ksb(buf, off, 45) in off + 1 + (_m & 0)) : off in
  let _0 = k_put_u64_le(scr, 0, av) in
  let _1 = k_put_u32_le(scr, 8, 0) in
  let _r = iterate(k_put_dec_rev_s, 20, scr + ((_0 + _1) & 0), 0) in
  let cnt = k_get_u32_le(scr, 8 + (_r & 0)) in
  let _c = iterate(k_put_dec_copy_s, cnt, buf + o0, scr) in
  o0 + cnt + (_c & 0);

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)
effect(mmap)
fn k_parse_i64_s(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 12) == 1 ? 0 :
    let c = kb(buf, i) in
    c >= 48 && c <= 57 ?
      let acc = k_get_u64_le(scr, 0) in
      let _a = k_put_u64_le(scr, 0, acc * 10 + (c - 48)) in
      k_put_u32_le(scr, 8, 1 + (_a & 0)) :
      k_put_u32_le(scr, 12, 1) in
  buf + (_u & 0);

effect(mmap)
fn k_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  let neg = kb(buf, off) == 45 ? 1 : 0 in
  let o0 = neg == 1 ? off + 1 : off in
  let _0 = k_put_u64_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 8, 0) in
  let _2 = k_put_u32_le(scr, 12, 0) in
  let _it = maxn > 0 ? iterate(k_parse_i64_s, maxn, buf + o0, scr + ((_0 + _1 + _2) & 0)) : 0 in
  k_get_u32_le(scr, 8 + (_it & 0)) == 1 ?
    (neg == 1 ? (0 - k_get_u64_le(scr, 0)) : k_get_u64_le(scr, 0)) : 0;

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---
effect(mmap)
fn sb_init(sb:int, buf:int, cap:int) -> int =
  let _0 = k_put_u64_le(sb, 0, buf) in
  let _1 = k_put_u64_le(sb, 8, 0) in
  let _2 = k_put_u64_le(sb, 16, cap) in
  sb + ((_0 + _1 + _2) & 0);

effect(mmap) fn sb_ptr(sb:int) -> int = k_get_u64_le(sb, 0);
effect(mmap) fn sb_len(sb:int) -> int = k_get_u64_le(sb, 8);
effect(mmap) fn sb_cap(sb:int) -> int = k_get_u64_le(sb, 16);

effect(mmap)
fn sb_push_byte(sb:int, c:int) -> int =
  let ln = sb_len(sb) in
  ln >= sb_cap(sb) ? (0 - 1) :
  let _w = ksb(sb_ptr(sb), ln, c) in
  k_put_u64_le(sb, 8, ln + 1 + (_w & 0));

effect(mmap)
fn sb_push_slice(sb:int, ptr:int, n:int) -> int =
  let ln = sb_len(sb) in
  ln + n > sb_cap(sb) ? (0 - 1) :
  let _c = k_memcpy(sb_ptr(sb), ln, ptr, 0, n) in
  k_put_u64_le(sb, 8, ln + n + (_c & 0));

effect(mmap)
fn sb_push_cstr(sb:int, src:int, scr:int) -> int =
  let n = k_cstr_len(src, 0, 4096, scr) in
  sb_push_slice(sb, src, n);

effect(mmap)
fn sb_push_i64(sb:int, v:int, scr:int) -> int =
  let ln = sb_len(sb) in
  ln + 24 > sb_cap(sb) ? (0 - 1) :
  let e = k_put_i64(sb_ptr(sb), ln, v, scr) in
  k_put_u64_le(sb, 8, e);

effect(mmap)
fn sb_finish_cstr(sb:int) -> int =
  let ln = sb_len(sb) in
  let _z = ln < sb_cap(sb) ? ksb(sb_ptr(sb), ln, 0) : 0 in
  sb_ptr(sb) + (_z & 0);

// --- write_all_fd ---
effect(write,mmap)
fn k_write_all_s(buf:int, i:int, scr:int) -> int =
  let err = k_get_u32_le(scr, 8) in
  let rem = k_get_u32_le(scr, 4) in
  let _u = err != 0 || rem == 0 ? 0 :
    let w = k_fx_write(k_get_u32_le(scr, 12), buf + k_get_u32_le(scr, 0), rem) in
    w <= 0 ? k_put_u32_le(scr, 8, 1) :
    let _o = k_put_u32_le(scr, 0, k_get_u32_le(scr, 0) + w) in
    k_put_u32_le(scr, 4, rem - w + (_o & 0)) in
  buf + (_u & 0);

effect(write,mmap)
fn k_write_all_fd(fd:int, buf:int, off:int, n:int, scr:int) -> int =
  n <= 0 ? 0 :
  let _0 = k_put_u32_le(scr, 0, off) in
  let _1 = k_put_u32_le(scr, 4, n) in
  let _2 = k_put_u32_le(scr, 8, 0) in
  let _3 = k_put_u32_le(scr, 12, fd) in
  let _it = iterate(k_write_all_s, 64, buf, scr + ((_0 + _1 + _2 + _3) & 0)) in
  let err = k_get_u32_le(scr, 8 + (_it & 0)) in
  let rem = k_get_u32_le(scr, 4 + (_it & 0)) in
  err == 0 && rem == 0 ? 0 : (0 - 1);

effect(write,mmap)
fn k_print_buf(buf:int, len:int, scr:int) -> int = k_write_all_fd(1, buf, 0, len, scr);

// --- Ergonomic ASCII & path builders (zero-libc) ---
effect(mmap)
fn k_p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b + (_0 & 0), o + 1, c1) in
  o + 2 + (_1 & 0);

effect(mmap)
fn k_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  k_p2(b, k_p2(b, o, c0, c1), c2, c3);

effect(mmap)
fn k_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  k_p4(b, k_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
fn k_pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
fn k_path_join(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---
effect(mmap)
fn arena_remaining(a:int) -> int =
  a <= 0 ? 0 :
  let cap = k_get_u64_le(a, 0) in
  let cur = k_get_u64_le(a, 8) in
  cur >= cap ? 0 : (cap - cur);

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
effect(mmap)
fn arena_alloc_slice(a:int, out_hdr:int, sz:int) -> int =
  (out_hdr <= 0 || sz <= 0) ? 401 :
  (a <= 0) ? 402 :
  let p = arena_alloc(a, sz) in
  p <= 0 ? 402 :
  let _w = slice_make(out_hdr, p, sz) in
  (_w & 0);
fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc :
  (buf_byte(p, i) == 0 ? i : acc);

fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, 0 - 1, p) in
  r < 0 ? 4096 : r;

fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64(st, 0) in
  let hlen = rd_u64(st, 8) in
  let ndl = rd_u64(st, 16) in
  let nlen = rd_u64(st, 24) in
  let off = rd_u64(st, 32) in
  let pos = rd_u64(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = wr_u64(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = wr_u64(st, 32, 0) + wr_u64(st, 40, pos + 1) in
    acc + u * 0
  );

fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = wr_u64(st, 0, hay) + wr_u64(st, 8, hlen) + wr_u64(st, 16, ndl) + wr_u64(st, 24, nlen) + wr_u64(st, 32, 0) + wr_u64(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = cstr_len(s) in
  sys_write(fd, s, n);

fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64(st, 8) in
  let dst = rd_u64(st, 16) in
  let cap = rd_u64(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  acc + n;

fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = wr_u64(st, 0, 0) + wr_u64(st, 8, fd) + wr_u64(st, 16, dst) + wr_u64(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

effect(proc, mem, fs_ro, fs_rw) fn run_ctx(ctx:int) -> int =
  let st = rd_u64(ctx, 8) in
  let pfd = rd_u64(ctx, 16) in
  let wstat = rd_u64(ctx, 24) in
  let argv = rd_u64(ctx, 32) in
  let envp = rd_u64(ctx, 40) in
  let out_b = rd_u64(ctx, 48) in
  let out_cap = rd_u64(ctx, 56) in
  let argv0 = rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = rd_u32(pfd + r0 * 0, 0) in
  let pw = rd_u32(pfd + r0 * 0, 4) in
  let pid = sys_fork() + (pr + pw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + c0 * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let ex = sys_execve(argv0 + c1 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let n = read_all_fd(pr + c1 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = rd_u32(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = wr_u64(ctx, 96, n) + wr_u64(ctx, 104, rc) in
    rc + u * 0
  );

fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(rd_u64(ctx, 48), rd_u64(ctx, 96), tok, tlen, rd_u64(ctx, 8) + 64);

fn run_sh(ctx:int, cmd:int) -> int =
  let pool = rd_u64(ctx, 0) in
  let argv = rd_u64(ctx, 32) in
  let ua = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 10) + wr_u64(argv, 16, cmd) + wr_u64(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
fn init_w_0(p:int) -> int = wr_u32(p, 0, 1852400175) + wr_u32(p, 4, 1935761967) + wr_u32(p, 8, 1663893608) + wr_u32(p, 12, 1413566464) + wr_u32(p, 16, 1966030152) + wr_u32(p, 20, 1815048819) + wr_u32(p, 24, 1818321775) + wr_u32(p, 28, 1768059695) + wr_u32(p, 32, 1966029422) + wr_u32(p, 36, 1815048819) + wr_u32(p, 40, 1818321775) + wr_u32(p, 44, 1852400175) + wr_u32(p, 48, 1937059642) + wr_u32(p, 52, 1651715954) + wr_u32(p, 56, 792358505) + wr_u32(p, 60, 796029813);
fn init_w_1(p:int) -> int = wr_u32(p, 64, 980314466) + wr_u32(p, 68, 1768059695) + wr_u32(p, 72, 1647262318) + wr_u32(p, 76, 1929408105) + wr_u32(p, 80, 757101669) + wr_u32(p, 84, 1393194341) + wr_u32(p, 88, 1346982467) + wr_u32(p, 92, 1229217620) + wr_u32(p, 96, 606223698) + wr_u32(p, 100, 1346720379) + wr_u32(p, 104, 1330798415) + wr_u32(p, 108, 758797391) + wr_u32(p, 112, 791555886) + wr_u32(p, 116, 2100178734) + wr_u32(p, 120, 1919120175) + wr_u32(p, 124, 1937010793);
fn init_w_2(p:int) -> int = wr_u32(p, 128, 1330776610) + wr_u32(p, 132, 1147098191) + wr_u32(p, 136, 574444105) + wr_u32(p, 140, 1163033380) + wr_u32(p, 144, 1381977936) + wr_u32(p, 148, 978603855) + wr_u32(p, 152, 774843949) + wr_u32(p, 156, 774843951) + wr_u32(p, 160, 1225400957) + wr_u32(p, 164, 574440270) + wr_u32(p, 168, 1380143908) + wr_u32(p, 172, 1599361097) + wr_u32(p, 176, 793921860) + wr_u32(p, 180, 1764586343) + wr_u32(p, 184, 1701995374) + wr_u32(p, 188, 1953391981);
fn init_w_3(p:int) -> int = wr_u32(p, 192, 1647144033) + wr_u32(p, 196, 1684826485) + wr_u32(p, 200, 577270574) + wr_u32(p, 204, 1448693002) + wr_u32(p, 208, 1398754896) + wr_u32(p, 212, 574440274) + wr_u32(p, 216, 1330598436) + wr_u32(p, 220, 1229217620) + wr_u32(p, 224, 1885417298) + wr_u32(p, 228, 1882157936) + wr_u32(p, 232, 761623157) + wr_u32(p, 236, 1831826279) + wr_u32(p, 240, 1852864121) + wr_u32(p, 244, 1767992623) + wr_u32(p, 248, 1936141934) + wr_u32(p, 252, 1229064738);
fn init_w_4(p:int) -> int = wr_u32(p, 256, 1398756180) + wr_u32(p, 260, 574440274) + wr_u32(p, 264, 1330598436) + wr_u32(p, 268, 1229217620) + wr_u32(p, 272, 1953705810) + wr_u32(p, 276, 1768042340) + wr_u32(p, 280, 1731097460) + wr_u32(p, 284, 1695162995) + wr_u32(p, 288, 1634890872) + wr_u32(p, 292, 1834972259) + wr_u32(p, 296, 1769108581) + wr_u32(p, 300, 539568227) + wr_u32(p, 304, 538970747) + wr_u32(p, 308, 1918856543) + wr_u32(p, 312, 1031041893) + wr_u32(p, 316, 830153762);
fn init_w_5(p:int) -> int = wr_u32(p, 320, 2065967651) + wr_u32(p, 324, 2101181746) + wr_u32(p, 328, 1528838946) + wr_u32(p, 332, 1596203552) + wr_u32(p, 336, 1701994349) + wr_u32(p, 340, 539128947) + wr_u32(p, 344, 572538145) + wr_u32(p, 348, 539111716) + wr_u32(p, 352, 2088509533) + wr_u32(p, 356, 1952805408) + wr_u32(p, 360, 544109173) + wr_u32(p, 364, 1595947824) + wr_u32(p, 368, 1635147629) + wr_u32(p, 372, 572669292) + wr_u32(p, 376, 1752637499) + wr_u32(p, 380, 543517801);
fn init_w_6(p:int) -> int = wr_u32(p, 384, 1848451163) + wr_u32(p, 388, 1596203552) + wr_u32(p, 392, 1701994349) + wr_u32(p, 396, 539128947) + wr_u32(p, 400, 1679833949) + wr_u32(p, 404, 1667178607) + wr_u32(p, 408, 606223720) + wr_u32(p, 412, 1769107496) + wr_u32(p, 416, 543585390) + wr_u32(p, 420, 825107751) + wr_u32(p, 424, 572532595) + wr_u32(p, 428, 1601003300) + wr_u32(p, 432, 1953719666) + wr_u32(p, 436, 992094498) + wr_u32(p, 440, 1935762208) + wr_u32(p, 444, 606216293);
fn init_w_7(p:int) -> int = wr_u32(p, 448, 577266527) + wr_u32(p, 452, 544106784) + wr_u32(p, 456, 959262811) + wr_u32(p, 460, 1595943261) + wr_u32(p, 464, 1635147629) + wr_u32(p, 468, 606223724) + wr_u32(p, 472, 1985965407) + wr_u32(p, 476, 1596222561) + wr_u32(p, 480, 992110691) + wr_u32(p, 484, 1601003296) + wr_u32(p, 488, 1953719666) + wr_u32(p, 492, 2065965629) + wr_u32(p, 496, 1918856543) + wr_u32(p, 500, 594834277) + wr_u32(p, 504, 539131199) + wr_u32(p, 508, 706755387);
fn init_w_8(p:int) -> int = wr_u32(p, 512, 1919033385) + wr_u32(p, 516, 543908197) + wr_u32(p, 520, 1696611131) + wr_u32(p, 524, 996368755) + wr_u32(p, 528, 1852793888) + wr_u32(p, 532, 1528839013) + wr_u32(p, 536, 544091424) + wr_u32(p, 540, 1834951714) + wr_u32(p, 544, 1818326623) + wr_u32(p, 548, 542973986) + wr_u32(p, 552, 1881155110) + wr_u32(p, 556, 1953393010) + wr_u32(p, 560, 623321190) + wr_u32(p, 564, 661544051) + wr_u32(p, 568, 1596203552) + wr_u32(p, 572, 1635147629);
fn init_w_9(p:int) -> int = wr_u32(p, 576, 2082480748) + wr_u32(p, 580, 1920213116) + wr_u32(p, 584, 2097833333) + wr_u32(p, 588, 1954047242) + wr_u32(p, 592, 1952670066) + wr_u32(p, 596, 1802466399) + wr_u32(p, 600, 690515557) + wr_u32(p, 604, 537557792) + wr_u32(p, 608, 1601003296) + wr_u32(p, 612, 1953719666) + wr_u32(p, 616, 2065965629) + wr_u32(p, 620, 606741297) + wr_u32(p, 624, 1031615099) + wr_u32(p, 628, 540746365) + wr_u32(p, 632, 606216283) + wr_u32(p, 636, 1918856543);
fn init_w_10(p:int) -> int = wr_u32(p, 640, 578057061) + wr_u32(p, 644, 540877088) + wr_u32(p, 648, 573645858) + wr_u32(p, 652, 2082495776) + wr_u32(p, 656, 1701978236) + wr_u32(p, 660, 1852994932) + wr_u32(p, 664, 540749856) + wr_u32(p, 668, 1985965407) + wr_u32(p, 672, 574450785) + wr_u32(p, 676, 1834973988) + wr_u32(p, 680, 1936028255) + wr_u32(p, 684, 539305332) + wr_u32(p, 688, 992116010) + wr_u32(p, 692, 1601003296) + wr_u32(p, 696, 1030513014) + wr_u32(p, 700, 1601905698);
fn init_w_11(p:int) -> int = wr_u32(p, 704, 1635147629) + wr_u32(p, 708, 606414188) + wr_u32(p, 712, 661543975) + wr_u32(p, 716, 992116010) + wr_u32(p, 720, 1769107488) + wr_u32(p, 724, 543585390) + wr_u32(p, 728, 1551050023) + wr_u32(p, 732, 572532590) + wr_u32(p, 736, 1601003300) + wr_u32(p, 740, 577528182) + wr_u32(p, 744, 1460305162) + wr_u32(p, 748, 1028346447) + wr_u32(p, 752, 1831347234) + wr_u32(p, 756, 1835365483) + wr_u32(p, 760, 1680679024) + wr_u32(p, 764, 2065965600);
fn init_w_12(p:int) -> int = wr_u32(p, 768, 1146113364) + wr_u32(p, 772, 758796873) + wr_u32(p, 776, 1886221359) + wr_u32(p, 780, 1936142205) + wr_u32(p, 784, 1685024045) + wr_u32(p, 788, 1668180269) + wr_u32(p, 792, 1819633197) + wr_u32(p, 796, 1482173804) + wr_u32(p, 800, 1482184792) + wr_u32(p, 804, 170010914) + wr_u32(p, 808, 1885434484) + wr_u32(p, 812, 1836197664) + wr_u32(p, 816, 1718758688) + wr_u32(p, 820, 1461985824) + wr_u32(p, 824, 575361615) + wr_u32(p, 828, 1480925223);
fn init_w_13(p:int) -> int = wr_u32(p, 832, 1210078281) + wr_u32(p, 836, 1226854485) + wr_u32(p, 840, 1411404878) + wr_u32(p, 844, 172839493) + wr_u32(p, 848, 1212367171) + wr_u32(p, 852, 606223685) + wr_u32(p, 856, 1263685463) + wr_u32(p, 860, 1935762223) + wr_u32(p, 864, 1633880610) + wr_u32(p, 868, 540942452) + wr_u32(p, 872, 1331110946) + wr_u32(p, 876, 1680821074) + wr_u32(p, 880, 1633644645) + wr_u32(p, 884, 577988398) + wr_u32(p, 888, 540818464) + wr_u32(p, 892, 659769127);
fn init_w_14(p:int) -> int = wr_u32(p, 896, 544105994) + wr_u32(p, 900, 1886152040) + wr_u32(p, 904, 1633645157) + wr_u32(p, 908, 1765439528) + wr_u32(p, 912, 539587694) + wr_u32(p, 916, 1763720749) + wr_u32(p, 920, 1025537134) + wr_u32(p, 924, 2015371274) + wr_u32(p, 928, 824191776) + wr_u32(p, 932, 1191852848) + wr_u32(p, 936, 1633880659) + wr_u32(p, 940, 540942452) + wr_u32(p, 944, 1331110946) + wr_u32(p, 948, 1680821074) + wr_u32(p, 952, 1650421861) + wr_u32(p, 956, 577988398);
fn init_w_15(p:int) -> int = wr_u32(p, 960, 540818464) + wr_u32(p, 964, 659769127) + wr_u32(p, 968, 544105994) + wr_u32(p, 972, 1886152040) + wr_u32(p, 976, 1650422373) + wr_u32(p, 980, 1765439784) + wr_u32(p, 984, 539587694) + wr_u32(p, 988, 1763720749) + wr_u32(p, 992, 1025537134) + wr_u32(p, 996, 2032148490) + wr_u32(p, 1000, 840968736) + wr_u32(p, 1004, 1397164603) + wr_u32(p, 1008, 1952539402) + wr_u32(p, 1012, 572538400) + wr_u32(p, 1016, 1380931364) + wr_u32(p, 1020, 1634545483);
fn init_w_16(p:int) -> int = wr_u32(p, 1024, 1731096169) + wr_u32(p, 1028, 1008738931) + wr_u32(p, 1032, 1193746492) + wr_u32(p, 1036, 1711941459) + wr_u32(p, 1040, 1852121198) + wr_u32(p, 1044, 1601794676) + wr_u32(p, 1048, 1668047203) + wr_u32(p, 1052, 1765439528) + wr_u32(p, 1056, 539587694) + wr_u32(p, 1060, 1763720749) + wr_u32(p, 1064, 1025537134) + wr_u32(p, 1068, 1746935818) + wr_u32(p, 1072, 1701866597) + wr_u32(p, 1076, 677470066) + wr_u32(p, 1080, 723528056) + wr_u32(p, 1084, 1818585120);
fn init_w_17(p:int) -> int = wr_u32(p, 1088, 1601332592) + wr_u32(p, 1092, 695740514) + wr_u32(p, 1096, 1397164603) + wr_u32(p, 1100, 1346716682) + wr_u32(p, 1104, 1398751839) + wr_u32(p, 1108, 1331642696) + wr_u32(p, 1112, 1028082002) + wr_u32(p, 1116, 573056034) + wr_u32(p, 1120, 1330598436) + wr_u32(p, 1124, 1229217620) + wr_u32(p, 1128, 1702047570) + wr_u32(p, 1132, 1869112940) + wr_u32(p, 1136, 1882027123) + wr_u32(p, 1140, 761623157) + wr_u32(p, 1144, 1647276903) + wr_u32(p, 1148, 1731161705);
fn init_w_18(p:int) -> int = wr_u32(p, 1152, 1852137331) + wr_u32(p, 1156, 2019909494) + wr_u32(p, 1160, 1697538917) + wr_u32(p, 1164, 539125356) + wr_u32(p, 1168, 1330783266) + wr_u32(p, 1172, 1147098191) + wr_u32(p, 1176, 1932481097) + wr_u32(p, 1180, 1885958755) + wr_u32(p, 1184, 1882157940) + wr_u32(p, 1188, 761623157) + wr_u32(p, 1192, 1731162983) + wr_u32(p, 1196, 1701994355) + wr_u32(p, 1200, 1935762796) + wr_u32(p, 1204, 1702059877) + wr_u32(p, 1208, 1697541217) + wr_u32(p, 1212, 539125356);
fn init_w_19(p:int) -> int = wr_u32(p, 1216, 1752378669) + wr_u32(p, 1220, 909455969) + wr_u32(p, 1224, 1461985824) + wr_u32(p, 1228, 793465423) + wr_u32(p, 1232, 1601201508) + wr_u32(p, 1236, 1936141922) + wr_u32(p, 1240, 170010914) + wr_u32(p, 1244, 1145851715) + wr_u32(p, 1248, 1381123423) + wr_u32(p, 1252, 673456701) + wr_u32(p, 1256, 572549235) + wr_u32(p, 1260, 1129204004) + wr_u32(p, 1264, 606216226) + wr_u32(p, 1268, 1263685463) + wr_u32(p, 1272, 1767992623) + wr_u32(p, 1276, 1936141934);
fn init_w_20(p:int) -> int = wr_u32(p, 1280, 606216226) + wr_u32(p, 1284, 1263685463) + wr_u32(p, 1288, 1819239215) + wr_u32(p, 1292, 1818570340) + wr_u32(p, 1296, 757080678) + wr_u32(p, 1300, 1667326765) + wr_u32(p, 1304, 1680696680) + wr_u32(p, 1308, 572551785) + wr_u32(p, 1312, 1128350500) + wr_u32(p, 1316, 539116872) + wr_u32(p, 1320, 1701653805) + wr_u32(p, 1324, 1667854964) + wr_u32(p, 1328, 757932147) + wr_u32(p, 1332, 544236900) + wr_u32(p, 1336, 1331110946) + wr_u32(p, 1340, 1680821074);
fn init_w_21(p:int) -> int = wr_u32(p, 1344, 1633644645) + wr_u32(p, 1348, 577988398) + wr_u32(p, 1352, 1680682272) + wr_u32(p, 1356, 572551269) + wr_u32(p, 1360, 1380931364) + wr_u32(p, 1364, 1701064523) + wr_u32(p, 1368, 778198896) + wr_u32(p, 1372, 539128679) + wr_u32(p, 1376, 1701981485) + wr_u32(p, 1380, 1852795239) + wr_u32(p, 1384, 540024947) + wr_u32(p, 1388, 1668492589) + wr_u32(p, 1392, 1918987361) + wr_u32(p, 1396, 540090483) + wr_u32(p, 1400, 1668492589) + wr_u32(p, 1404, 1918987361);
fn init_w_22(p:int) -> int = wr_u32(p, 1408, 1936028205) + wr_u32(p, 1412, 544500853) + wr_u32(p, 1416, 824589874) + wr_u32(p, 1420, 1124737577) + wr_u32(p, 1424, 1598311503) + wr_u32(p, 1428, 1027688531) + wr_u32(p, 1432, 573056034) + wr_u32(p, 1436, 1330598436) + wr_u32(p, 1440, 1229217620) + wr_u32(p, 1444, 1702047570) + wr_u32(p, 1448, 1869112940) + wr_u32(p, 1452, 1882027123) + wr_u32(p, 1456, 761623157) + wr_u32(p, 1460, 1647276903) + wr_u32(p, 1464, 1731161705) + wr_u32(p, 1468, 1852137331);
fn init_w_23(p:int) -> int = wr_u32(p, 1472, 2019909494) + wr_u32(p, 1476, 1697538917) + wr_u32(p, 1480, 539125356) + wr_u32(p, 1484, 1330783266) + wr_u32(p, 1488, 1147098191) + wr_u32(p, 1492, 1932481097) + wr_u32(p, 1496, 1885958755) + wr_u32(p, 1500, 1882157940) + wr_u32(p, 1504, 761623157) + wr_u32(p, 1508, 1731162983) + wr_u32(p, 1512, 1701994355) + wr_u32(p, 1516, 1935762796) + wr_u32(p, 1520, 1702059877) + wr_u32(p, 1524, 1697541217) + wr_u32(p, 1528, 539125356) + wr_u32(p, 1532, 1752378669);
fn init_w_24(p:int) -> int = wr_u32(p, 1536, 909455969) + wr_u32(p, 1540, 1461985824) + wr_u32(p, 1544, 793465423) + wr_u32(p, 1548, 1684828003) + wr_u32(p, 1552, 1718379822) + wr_u32(p, 1556, 170010914) + wr_u32(p, 1560, 1145851715) + wr_u32(p, 1564, 1028869471) + wr_u32(p, 1568, 1697129506) + wr_u32(p, 1572, 1634890872) + wr_u32(p, 1576, 1834972259) + wr_u32(p, 1580, 1769108581) + wr_u32(p, 1584, 606216291) + wr_u32(p, 1588, 1145851715) + wr_u32(p, 1592, 1381123423) + wr_u32(p, 1596, 1869881378);
fn init_w_25(p:int) -> int = wr_u32(p, 1600, 1600938356) + wr_u32(p, 1604, 573141869) + wr_u32(p, 1608, 1280262922) + wr_u32(p, 1612, 1129144132) + wr_u32(p, 1616, 673456701) + wr_u32(p, 1620, 1920235621) + wr_u32(p, 1624, 1601463137) + wr_u32(p, 1628, 1701539700) + wr_u32(p, 1632, 606216302) + wr_u32(p, 1636, 1145851715) + wr_u32(p, 1640, 1381123423) + wr_u32(p, 1644, 1869422626) + wr_u32(p, 1648, 1818451812) + wr_u32(p, 1652, 1920299887) + wr_u32(p, 1656, 170010981) + wr_u32(p, 1660, 1145851715);
fn init_w_26(p:int) -> int = wr_u32(p, 1664, 1027822431) + wr_u32(p, 1668, 1697129506) + wr_u32(p, 1672, 1634890872) + wr_u32(p, 1676, 1952412771) + wr_u32(p, 1680, 1852140399) + wr_u32(p, 1684, 1126441504) + wr_u32(p, 1688, 1598311503) + wr_u32(p, 1692, 575820357) + wr_u32(p, 1696, 1836675872) + wr_u32(p, 1700, 1869374303) + wr_u32(p, 1704, 1701999987) + wr_u32(p, 1708, 1124737577) + wr_u32(p, 1712, 1598311503) + wr_u32(p, 1716, 574444621) + wr_u32(p, 1720, 2019895332) + wr_u32(p, 1724, 1667330676);
fn init_w_27(p:int) -> int = wr_u32(p, 1728, 1701666676) + wr_u32(p, 1732, 1667854964) + wr_u32(p, 1736, 1126441504) + wr_u32(p, 1740, 1598311503) + wr_u32(p, 1744, 575820357) + wr_u32(p, 1748, 1685024032) + wr_u32(p, 1752, 1953461343) + wr_u32(p, 1756, 573140065) + wr_u32(p, 1760, 1280262922) + wr_u32(p, 1764, 1380802372) + wr_u32(p, 1768, 673456701) + wr_u32(p, 1772, 1920235621) + wr_u32(p, 1776, 1601463137) + wr_u32(p, 1780, 1920230765) + wr_u32(p, 1784, 572547945) + wr_u32(p, 1788, 1280262948);
fn init_w_28(p:int) -> int = wr_u32(p, 1792, 1380278084) + wr_u32(p, 1796, 1830822482) + wr_u32(p, 1800, 1918854255) + wr_u32(p, 1804, 1702065509) + wr_u32(p, 1808, 170010980) + wr_u32(p, 1812, 1145851715) + wr_u32(p, 1816, 1027755359) + wr_u32(p, 1820, 1697129506) + wr_u32(p, 1824, 1634890872) + wr_u32(p, 1828, 1834972259) + wr_u32(p, 1832, 1769108581) + wr_u32(p, 1836, 606216291) + wr_u32(p, 1840, 1145851715) + wr_u32(p, 1844, 1381123423) + wr_u32(p, 1848, 1869422626) + wr_u32(p, 1852, 1701994340);
fn init_w_29(p:int) -> int = wr_u32(p, 1856, 1818850658) + wr_u32(p, 1860, 170010996) + wr_u32(p, 1864, 1702060387) + wr_u32(p, 1868, 1126441504) + wr_u32(p, 1872, 1598311503) + wr_u32(p, 1876, 575820357) + wr_u32(p, 1880, 175008032) + wr_u32(p, 1884, 573186080) + wr_u32(p, 1888, 1600417645) + wr_u32(p, 1892, 1936682083) + wr_u32(p, 1896, 1030058613) + wr_u32(p, 1900, 1931618850) + wr_u32(p, 1904, 1667198329) + wr_u32(p, 1908, 1970499436) + wr_u32(p, 1912, 574449010) + wr_u32(p, 1916, 2037588522);
fn init_w_30(p:int) -> int = wr_u32(p, 1920, 1701535597) + wr_u32(p, 1924, 1818586738) + wr_u32(p, 1928, 573186621) + wr_u32(p, 1932, 1295855987) + wr_u32(p, 1936, 978539337) + wr_u32(p, 1940, 1931618850) + wr_u32(p, 1944, 1229798706) + wr_u32(p, 1948, 574247763) + wr_u32(p, 1952, 863183402) + wr_u32(p, 1956, 1397312829) + wr_u32(p, 1960, 706886227) + wr_u32(p, 1964, 1026847522) + wr_u32(p, 1968, 1397967181) + wr_u32(p, 1972, 573186618) + wr_u32(p, 1976, 1295857011) + wr_u32(p, 1980, 978539337);
fn init_w_31(p:int) -> int = wr_u32(p, 1984, 539568674) + wr_u32(p, 1988, 537541435) + wr_u32(p, 1992, 539568672) + wr_u32(p, 1996, 1869112165) + wr_u32(p, 2000, 1397170720) + wr_u32(p, 2004, 1146047839) + wr_u32(p, 2008, 1380011093) + wr_u32(p, 2012, 1129204063) + wr_u32(p, 2016, 1395807071) + wr_u32(p, 2020, 1095122228) + wr_u32(p, 2024, 1914719305) + wr_u32(p, 2028, 1869832549) + wr_u32(p, 2032, 1868774766) + wr_u32(p, 2036, 1700750444) + wr_u32(p, 2040, 1667592312) + wr_u32(p, 2044, 1600415092);
fn init_w_32(p:int) -> int = wr_u32(p, 2048, 1600941153) + wr_u32(p, 2052, 1936943469) + wr_u32(p, 2056, 1953457952) + wr_u32(p, 2060, 1329800253) + wr_u32(p, 2064, 1163871308) + wr_u32(p, 2068, 539120210) + wr_u32(p, 2072, 993142334) + wr_u32(p, 2076, 1769497888) + wr_u32(p, 2080, 540090484) + wr_u32(p, 2084, 1695169339) + wr_u32(p, 2088, 174285171) + wr_u32(p, 2092, 606216283) + wr_u32(p, 2096, 1145851715) + wr_u32(p, 2100, 575950175) + wr_u32(p, 2104, 572538144) + wr_u32(p, 2108, 1562386995);
fn init_w_33(p:int) -> int = wr_u32(p, 2112, 539371040) + wr_u32(p, 2116, 606216283) + wr_u32(p, 2120, 1145851715) + wr_u32(p, 2124, 575819103) + wr_u32(p, 2128, 572538144) + wr_u32(p, 2132, 1562386992) + wr_u32(p, 2136, 539371040) + wr_u32(p, 2140, 606216283) + wr_u32(p, 2144, 1145851715) + wr_u32(p, 2148, 574770527) + wr_u32(p, 2152, 572538144) + wr_u32(p, 2156, 1562386995) + wr_u32(p, 2160, 545029152) + wr_u32(p, 2164, 538970747) + wr_u32(p, 2168, 1869112165) + wr_u32(p, 2172, 1397170720);
fn init_w_34(p:int) -> int = wr_u32(p, 2176, 1146047839) + wr_u32(p, 2180, 1380011093) + wr_u32(p, 2184, 1129204063) + wr_u32(p, 2188, 1395807071) + wr_u32(p, 2192, 1095122228) + wr_u32(p, 2196, 1914719305) + wr_u32(p, 2200, 1869832549) + wr_u32(p, 2204, 1868774766) + wr_u32(p, 2208, 1834968172) + wr_u32(p, 2212, 1667196015) + wr_u32(p, 2216, 1953396079) + wr_u32(p, 2220, 1869881459) + wr_u32(p, 2224, 1030513012) + wr_u32(p, 2228, 1280262948) + wr_u32(p, 2232, 1414356804) + wr_u32(p, 2236, 1969582624);
fn init_w_35(p:int) -> int = wr_u32(p, 2240, 1029989747) + wr_u32(p, 2244, 1280262948) + wr_u32(p, 2248, 1380802372) + wr_u32(p, 2252, 1650815520) + wr_u32(p, 2256, 1953261941) + wr_u32(p, 2260, 1329800253) + wr_u32(p, 2264, 1298089036) + wr_u32(p, 2268, 1042293314) + wr_u32(p, 2272, 537539110) + wr_u32(p, 2276, 1769497888) + wr_u32(p, 2280, 170991732) + wr_u32(p, 2284, 1768295037) + wr_u32(p, 2288, 1601467250) + wr_u32(p, 2292, 1668571501) + wr_u32(p, 2296, 539568232) + wr_u32(p, 2300, 538970747);
fn init_w_36(p:int) -> int = wr_u32(p, 2304, 544370534) + wr_u32(p, 2308, 544040543) + wr_u32(p, 2312, 572550761) + wr_u32(p, 2316, 790769956) + wr_u32(p, 2320, 540750372) + wr_u32(p, 2324, 537554788) + wr_u32(p, 2328, 1763713056) + wr_u32(p, 2332, 542842982) + wr_u32(p, 2336, 572548653) + wr_u32(p, 2340, 1835425572) + wr_u32(p, 2344, 995958818) + wr_u32(p, 2348, 1701344288) + wr_u32(p, 2352, 538970734) + wr_u32(p, 2356, 538976288) + wr_u32(p, 2360, 1852404336) + wr_u32(p, 2364, 656434804);
fn init_w_37(p:int) -> int = wr_u32(p, 2368, 1851552549) + wr_u32(p, 2372, 606216231) + wr_u32(p, 2376, 577594975) + wr_u32(p, 2380, 538976266) + wr_u32(p, 2384, 1914708000) + wr_u32(p, 2388, 1920300133) + wr_u32(p, 2392, 170926190) + wr_u32(p, 2396, 538976288) + wr_u32(p, 2400, 537553254) + wr_u32(p, 2404, 1852793888) + wr_u32(p, 2408, 538970725) + wr_u32(p, 2412, 1970562418) + wr_u32(p, 2416, 807431794) + wr_u32(p, 2420, 1393196298) + wr_u32(p, 2424, 1330470706) + wr_u32(p, 2428, 1229348676);
fn init_w_38(p:int) -> int = wr_u32(p, 2432, 574440780) + wr_u32(p, 2436, 1768302628) + wr_u32(p, 2440, 1601467250) + wr_u32(p, 2444, 1668571501) + wr_u32(p, 2448, 606216296) + wr_u32(p, 2452, 1212367171) + wr_u32(p, 2456, 846409541) + wr_u32(p, 2460, 707207202) + wr_u32(p, 2464, 1685024046) + wr_u32(p, 2468, 1987277870) + wr_u32(p, 2472, 170010919) + wr_u32(p, 2476, 1298084947) + wr_u32(p, 2480, 1180648527) + wr_u32(p, 2484, 1027951689) + wr_u32(p, 2488, 1713906722) + wr_u32(p, 2492, 1953722985);
fn init_w_39(p:int) -> int = wr_u32(p, 2496, 1952542047) + wr_u32(p, 2500, 572549219) + wr_u32(p, 2504, 1128350500) + wr_u32(p, 2508, 1932477768) + wr_u32(p, 2512, 656417332) + wr_u32(p, 2516, 1869426218) + wr_u32(p, 2520, 1936993892) + wr_u32(p, 2524, 573122422) + wr_u32(p, 2528, 1597264650) + wr_u32(p, 2532, 1195463238) + wr_u32(p, 2536, 1279870559) + wr_u32(p, 2540, 606223685) + wr_u32(p, 2544, 1919510056) + wr_u32(p, 2548, 1834972275) + wr_u32(p, 2552, 1751348321) + wr_u32(p, 2556, 1126441504);
fn init_w_40(p:int) -> int = wr_u32(p, 2560, 1162363713) + wr_u32(p, 2564, 573862703) + wr_u32(p, 2568, 774514464) + wr_u32(p, 2572, 1734439526) + wr_u32(p, 2576, 1952804142) + wr_u32(p, 2580, 573122401) + wr_u32(p, 2584, 1597330186) + wr_u32(p, 2588, 1263421772) + wr_u32(p, 2592, 1279870559) + wr_u32(p, 2596, 606223685) + wr_u32(p, 2600, 1919510056) + wr_u32(p, 2604, 1834972275) + wr_u32(p, 2608, 1751348321) + wr_u32(p, 2612, 1126441504) + wr_u32(p, 2616, 1162363713) + wr_u32(p, 2620, 573928239);
fn init_w_41(p:int) -> int = wr_u32(p, 2624, 774514464) + wr_u32(p, 2628, 1802398060) + wr_u32(p, 2632, 1987277870) + wr_u32(p, 2636, 170010919) + wr_u32(p, 2640, 1598904659) + wr_u32(p, 2644, 1180650563) + wr_u32(p, 2648, 1027951689) + wr_u32(p, 2652, 1713906722) + wr_u32(p, 2656, 1953722985) + wr_u32(p, 2660, 1952542047) + wr_u32(p, 2664, 572549219) + wr_u32(p, 2668, 1128350500) + wr_u32(p, 2672, 1932477768) + wr_u32(p, 2676, 539127161) + wr_u32(p, 2680, 1663969831) + wr_u32(p, 2684, 1970499436);
fn init_w_42(p:int) -> int = wr_u32(p, 2688, 1949197682) + wr_u32(p, 2692, 690452083) + wr_u32(p, 2696, 1868958242) + wr_u32(p, 2700, 1718427762) + wr_u32(p, 2704, 544106784) + wr_u32(p, 2708, 844309538) + wr_u32(p, 2712, 1146047839) + wr_u32(p, 2716, 1279870559) + wr_u32(p, 2720, 572531269) + wr_u32(p, 2724, 1597264676) + wr_u32(p, 2728, 1598312269) + wr_u32(p, 2732, 1162627398) + wr_u32(p, 2736, 606216226) + wr_u32(p, 2740, 1180644435) + wr_u32(p, 2744, 1598505298) + wr_u32(p, 2748, 1162627398);
fn init_w_43(p:int) -> int = wr_u32(p, 2752, 606216226) + wr_u32(p, 2756, 1281307987) + wr_u32(p, 2760, 1598770761) + wr_u32(p, 2764, 1162627398) + wr_u32(p, 2768, 606216226) + wr_u32(p, 2772, 1598904659) + wr_u32(p, 2776, 1180650563) + wr_u32(p, 2780, 574966857) + wr_u32(p, 2784, 1868832827) + wr_u32(p, 2788, 1528832010) + wr_u32(p, 2792, 544091424) + wr_u32(p, 2796, 1718428706) + wr_u32(p, 2800, 542973986) + wr_u32(p, 2804, 1528833574) + wr_u32(p, 2808, 543567136) + wr_u32(p, 2812, 1718428706);
fn init_w_44(p:int) -> int = wr_u32(p, 2816, 542973986) + wr_u32(p, 2820, 2065726588) + wr_u32(p, 2824, 538976266) + wr_u32(p, 2828, 1751344416) + wr_u32(p, 2832, 1193418863) + wr_u32(p, 2836, 1330470739) + wr_u32(p, 2840, 1095521604) + wr_u32(p, 2844, 1313431378) + wr_u32(p, 2848, 844324675) + wr_u32(p, 2852, 1178416211) + wr_u32(p, 2856, 541870401) + wr_u32(p, 2860, 1935762802) + wr_u32(p, 2864, 1832742511) + wr_u32(p, 2868, 1769173865) + wr_u32(p, 2872, 1834968942) + wr_u32(p, 2876, 1718185569);
fn init_w_45(p:int) -> int = wr_u32(p, 2880, 544502629) + wr_u32(p, 2884, 1031040871) + wr_u32(p, 2888, 577137956) + wr_u32(p, 2892, 841367072) + wr_u32(p, 2896, 538976266) + wr_u32(p, 2900, 1769497888) + wr_u32(p, 2904, 170991732) + wr_u32(p, 2908, 175972384) + wr_u32(p, 2912, 1701736292) + wr_u32(p, 2916, 1919903242) + wr_u32(p, 2920, 1763732256) + wr_u32(p, 2924, 1869422702) + wr_u32(p, 2928, 1701606756) + wr_u32(p, 2932, 1634235231) + wr_u32(p, 2936, 540423474) + wr_u32(p, 2940, 1734440051);
fn init_w_46(p:int) -> int = wr_u32(p, 2944, 1818582885) + wr_u32(p, 2948, 1752391526) + wr_u32(p, 2952, 909455969) + wr_u32(p, 2956, 1886218528) + wr_u32(p, 2960, 1937011311) + wr_u32(p, 2964, 1869374303) + wr_u32(p, 2968, 1701999987) + wr_u32(p, 2972, 1634235231) + wr_u32(p, 2976, 540423474) + wr_u32(p, 2980, 1601010035) + wr_u32(p, 2984, 1936682083) + wr_u32(p, 2988, 1600483957) + wr_u32(p, 2992, 845244531) + wr_u32(p, 2996, 1931490869) + wr_u32(p, 3000, 1801416057) + wr_u32(p, 3004, 1701737061);
fn init_w_47(p:int) -> int = wr_u32(p, 3008, 1752391532) + wr_u32(p, 3012, 909455969) + wr_u32(p, 3016, 1868832827) + wr_u32(p, 3020, 1595940874) + wr_u32(p, 3024, 1029857652) + wr_u32(p, 3028, 1881678882) + wr_u32(p, 3032, 1953393010) + wr_u32(p, 3036, 1546068070) + wr_u32(p, 3040, 573122420) + wr_u32(p, 3044, 1868505147) + wr_u32(p, 3048, 993017195) + wr_u32(p, 3052, 1768453920) + wr_u32(p, 3056, 1226859884) + wr_u32(p, 3060, 540889926) + wr_u32(p, 3064, 1684104562) + wr_u32(p, 3068, 544353568);
fn init_w_48(p:int) -> int = wr_u32(p, 3072, 543975007) + wr_u32(p, 3076, 1528855676) + wr_u32(p, 3080, 544091424) + wr_u32(p, 3084, 1717511202) + wr_u32(p, 3088, 1562387052) + wr_u32(p, 3092, 1868832827) + wr_u32(p, 3096, 1935762208) + wr_u32(p, 3100, 606216293) + wr_u32(p, 3104, 577529439) + wr_u32(p, 3108, 544106784) + wr_u32(p, 3112, 1803232290) + wr_u32(p, 3116, 1601905789) + wr_u32(p, 3120, 2103599476) + wr_u32(p, 3124, 539568674) + wr_u32(p, 3128, 1030451039) + wr_u32(p, 3132, 1646279473);
fn init_w_49(p:int) -> int = wr_u32(p, 3136, 1801545074) + wr_u32(p, 3140, 540752672) + wr_u32(p, 3144, 1667330917) + wr_u32(p, 3148, 1868832827) + wr_u32(p, 3152, 1008756078) + wr_u32(p, 3156, 1394876960) + wr_u32(p, 3160, 1330470706) + wr_u32(p, 3164, 1229348676) + wr_u32(p, 3168, 992101708) + wr_u32(p, 3172, 572545824) + wr_u32(p, 3176, 1802460964) + wr_u32(p, 3180, 1697456162) + wr_u32(p, 3184, 540090481) + wr_u32(p, 3188, 2088509533) + wr_u32(p, 3192, 537557792) + wr_u32(p, 3196, 1696604192);
fn init_w_50(p:int) -> int = wr_u32(p, 3200, 544172131) + wr_u32(p, 3204, 1599293218) + wr_u32(p, 3208, 1430540109) + wr_u32(p, 3212, 1599226188) + wr_u32(p, 3216, 1598246473) + wr_u32(p, 3220, 877867603) + wr_u32(p, 3224, 1229014589) + wr_u32(p, 3228, 1701978188) + wr_u32(p, 3232, 1852797793) + wr_u32(p, 3236, 1597141821) + wr_u32(p, 3240, 1936943469) + wr_u32(p, 3244, 1600613993) + wr_u32(p, 3248, 1601791339) + wr_u32(p, 3252, 1713400612) + wr_u32(p, 3256, 1030057065) + wr_u32(p, 3260, 1597133604);
fn init_w_51(p:int) -> int = wr_u32(p, 3264, 1598312269) + wr_u32(p, 3268, 1162627398) + wr_u32(p, 3272, 641605666) + wr_u32(p, 3276, 538970674) + wr_u32(p, 3280, 2019893280) + wr_u32(p, 3284, 824210537) + wr_u32(p, 3288, 2099257354) + wr_u32(p, 3292, 1595940874) + wr_u32(p, 3296, 1029857652) + wr_u32(p, 3300, 1881678882) + wr_u32(p, 3304, 1953393010) + wr_u32(p, 3308, 1546068070) + wr_u32(p, 3312, 573122420) + wr_u32(p, 3316, 1868505147) + wr_u32(p, 3320, 993017195) + wr_u32(p, 3324, 1768453920);
fn init_w_52(p:int) -> int = wr_u32(p, 3328, 1226859884) + wr_u32(p, 3332, 540889926) + wr_u32(p, 3336, 1684104562) + wr_u32(p, 3340, 544353568) + wr_u32(p, 3344, 543975007) + wr_u32(p, 3348, 1528855676) + wr_u32(p, 3352, 544091424) + wr_u32(p, 3356, 1717511202) + wr_u32(p, 3360, 1562387052) + wr_u32(p, 3364, 1868832827) + wr_u32(p, 3368, 1935762208) + wr_u32(p, 3372, 606216293) + wr_u32(p, 3376, 577529439) + wr_u32(p, 3380, 544106784) + wr_u32(p, 3384, 1803232290) + wr_u32(p, 3388, 1601905789);
fn init_w_53(p:int) -> int = wr_u32(p, 3392, 2103599476) + wr_u32(p, 3396, 539568674) + wr_u32(p, 3400, 1030451039) + wr_u32(p, 3404, 1646279473) + wr_u32(p, 3408, 1801545074) + wr_u32(p, 3412, 540752672) + wr_u32(p, 3416, 1667330917) + wr_u32(p, 3420, 1868832827) + wr_u32(p, 3424, 1008756078) + wr_u32(p, 3428, 1394876960) + wr_u32(p, 3432, 1330470708) + wr_u32(p, 3436, 1229348676) + wr_u32(p, 3440, 992101708) + wr_u32(p, 3444, 572545824) + wr_u32(p, 3448, 1802460964) + wr_u32(p, 3452, 1697456162);
fn init_w_54(p:int) -> int = wr_u32(p, 3456, 540090481) + wr_u32(p, 3460, 2088509533) + wr_u32(p, 3464, 537557792) + wr_u32(p, 3468, 1696604192) + wr_u32(p, 3472, 544172131) + wr_u32(p, 3476, 1599293218) + wr_u32(p, 3480, 1430540109) + wr_u32(p, 3484, 1599226188) + wr_u32(p, 3488, 1598246473) + wr_u32(p, 3492, 877867603) + wr_u32(p, 3496, 1229014589) + wr_u32(p, 3500, 1701978188) + wr_u32(p, 3504, 1852797793) + wr_u32(p, 3508, 1597272893) + wr_u32(p, 3512, 1936943469) + wr_u32(p, 3516, 1600613993);
fn init_w_55(p:int) -> int = wr_u32(p, 3520, 1601791339) + wr_u32(p, 3524, 1713400612) + wr_u32(p, 3528, 1030057065) + wr_u32(p, 3532, 1597264676) + wr_u32(p, 3536, 1598312269) + wr_u32(p, 3540, 1162627398) + wr_u32(p, 3544, 641605666) + wr_u32(p, 3548, 538970674) + wr_u32(p, 3552, 2019893280) + wr_u32(p, 3556, 824210537) + wr_u32(p, 3560, 2099257354) + wr_u32(p, 3564, 1852793866) + wr_u32(p, 3568, 1868958309) + wr_u32(p, 3572, 543891570) + wr_u32(p, 3576, 1931505257) + wr_u32(p, 3580, 1701535538);
fn init_w_56(p:int) -> int = wr_u32(p, 3584, 879960185) + wr_u32(p, 3588, 2036689759) + wr_u32(p, 3592, 1597272864) + wr_u32(p, 3596, 544105836) + wr_u32(p, 3600, 1868510323) + wr_u32(p, 3604, 1763731046) + wr_u32(p, 3608, 1919905901) + wr_u32(p, 3612, 1667199860) + wr_u32(p, 3616, 1970499436) + wr_u32(p, 3620, 1935631730) + wr_u32(p, 3624, 892494184) + wr_u32(p, 3628, 2037588022) + wr_u32(p, 3632, 1818451821) + wr_u32(p, 3636, 1920299887) + wr_u32(p, 3640, 1752391525) + wr_u32(p, 3644, 909455969);
fn init_w_57(p:int) -> int = wr_u32(p, 3648, 1836675872) + wr_u32(p, 3652, 1919249247) + wr_u32(p, 3656, 1600939374) + wr_u32(p, 3660, 845244531) + wr_u32(p, 3664, 1696609845) + wr_u32(p, 3668, 1935631980) + wr_u32(p, 3672, 892494184) + wr_u32(p, 3676, 1679833910) + wr_u32(p, 3680, 538970735) + wr_u32(p, 3684, 1650553951) + wr_u32(p, 3688, 673456701) + wr_u32(p, 3692, 1852404336) + wr_u32(p, 3696, 656434804) + wr_u32(p, 3700, 690451548) + wr_u32(p, 3704, 1595947810) + wr_u32(p, 3708, 809331567);
fn init_w_58(p:int) -> int = wr_u32(p, 3712, 1752637499) + wr_u32(p, 3716, 543517801) + wr_u32(p, 3720, 1028867657) + wr_u32(p, 3724, 1634038304) + wr_u32(p, 3728, 1915560036) + wr_u32(p, 3732, 1818648352) + wr_u32(p, 3736, 545029152) + wr_u32(p, 3740, 1848451163) + wr_u32(p, 3744, 1596203552) + wr_u32(p, 3748, 539126886) + wr_u32(p, 3752, 1679833949) + wr_u32(p, 3756, 1633886319) + wr_u32(p, 3760, 572548467) + wr_u32(p, 3764, 1818648356) + wr_u32(p, 3768, 1852383266) + wr_u32(p, 3772, 2065965600);
fn init_w_59(p:int) -> int = wr_u32(p, 3776, 2065988971) + wr_u32(p, 3780, 1650553951) + wr_u32(p, 3784, 690627197) + wr_u32(p, 3788, 1802460960) + wr_u32(p, 3792, 540750141) + wr_u32(p, 3796, 1634038370) + wr_u32(p, 3800, 993730667) + wr_u32(p, 3804, 1634952480) + wr_u32(p, 3808, 1679833955) + wr_u32(p, 3812, 543518319) + wr_u32(p, 3816, 606216252) + wr_u32(p, 3820, 1281307987) + wr_u32(p, 3824, 1598770761) + wr_u32(p, 3828, 1162627398) + wr_u32(p, 3832, 1528838946) + wr_u32(p, 3836, 1596203552);
fn init_w_60(p:int) -> int = wr_u32(p, 3840, 539126639) + wr_u32(p, 3844, 544302381) + wr_u32(p, 3848, 542974001) + wr_u32(p, 3852, 2065726588) + wr_u32(p, 3856, 538976266) + wr_u32(p, 3860, 1751344416) + wr_u32(p, 3864, 1193418863) + wr_u32(p, 3868, 1330470739) + wr_u32(p, 3872, 1095521604) + wr_u32(p, 3876, 1313431378) + wr_u32(p, 3880, 844324675) + wr_u32(p, 3884, 1178416211) + wr_u32(p, 3888, 541870401) + wr_u32(p, 3892, 1935762802) + wr_u32(p, 3896, 1933405807) + wr_u32(p, 3900, 1768775477);
fn init_w_61(p:int) -> int = wr_u32(p, 3904, 1852404595) + wr_u32(p, 3908, 1701535591) + wr_u32(p, 3912, 1797545849) + wr_u32(p, 3916, 1818846752) + wr_u32(p, 3920, 1394883941) + wr_u32(p, 3924, 1229741877) + wr_u32(p, 3928, 1180650318) + wr_u32(p, 3932, 574966857) + wr_u32(p, 3936, 841367072) + wr_u32(p, 3940, 538976266) + wr_u32(p, 3944, 1769497888) + wr_u32(p, 3948, 170991732) + wr_u32(p, 3952, 175972384) + wr_u32(p, 3956, 1701736292) + wr_u32(p, 3960, 1380013834) + wr_u32(p, 3964, 1380278093);
fn init_w_62(p:int) -> int = wr_u32(p, 3968, 606223698) + wr_u32(p, 3972, 543716136) + wr_u32(p, 3976, 1313416226) + wr_u32(p, 3980, 572531267) + wr_u32(p, 3984, 1380931364) + wr_u32(p, 3988, 1634545483) + wr_u32(p, 3992, 1731096169) + wr_u32(p, 3996, 572531315) + wr_u32(p, 4000, 1380931364) + wr_u32(p, 4004, 1635200843) + wr_u32(p, 4008, 1697541490) + wr_u32(p, 4012, 539125356) + wr_u32(p, 4016, 1633889581) + wr_u32(p, 4020, 761620579) + wr_u32(p, 4024, 544368996) + wr_u32(p, 4028, 1094919202);
fn init_w_63(p:int) -> int = wr_u32(p, 4032, 574965827) + wr_u32(p, 4036, 1831677216) + wr_u32(p, 4040, 1769108581) + wr_u32(p, 4044, 757101411) + wr_u32(p, 4048, 1885692973) + wr_u32(p, 4052, 1461985824) + wr_u32(p, 4056, 793465423) + wr_u32(p, 4060, 1601201508) + wr_u32(p, 4064, 1936141921) + wr_u32(p, 4068, 757932066) + wr_u32(p, 4072, 544236900) + wr_u32(p, 4076, 1331110946) + wr_u32(p, 4080, 1680821074) + wr_u32(p, 4084, 1650421861) + wr_u32(p, 4088, 577988398) + wr_u32(p, 4092, 1915563296);
fn init_w_64(p:int) -> int = wr_u32(p, 4096, 1869178725) + wr_u32(p, 4100, 807433070) + wr_u32(p, 4104, 1932340512) + wr_u32(p, 4108, 1634492771) + wr_u32(p, 4112, 824210290) + wr_u32(p, 4116, 1932340512) + wr_u32(p, 4120, 1634492771) + wr_u32(p, 4124, 1701981554) + wr_u32(p, 4128, 1953265011) + wr_u32(p, 4132, 641610272) + wr_u32(p, 4136, 170010929) + wr_u32(p, 4140, 1297236311) + wr_u32(p, 4144, 1095258975) + wr_u32(p, 4148, 673456701) + wr_u32(p, 4152, 1330783266) + wr_u32(p, 4156, 1147098191);
fn init_w_65(p:int) -> int = wr_u32(p, 4160, 1932481097) + wr_u32(p, 4164, 1751542885) + wr_u32(p, 4168, 762606447) + wr_u32(p, 4172, 1701999984) + wr_u32(p, 4176, 796092205) + wr_u32(p, 4180, 795765090) + wr_u32(p, 4184, 1700754279) + wr_u32(p, 4188, 1700755054) + wr_u32(p, 4192, 778265976) + wr_u32(p, 4196, 577137765) + wr_u32(p, 4200, 1378099744) + wr_u32(p, 4204, 1599360847) + wr_u32(p, 4208, 793921860) + wr_u32(p, 4212, 1769104243) + wr_u32(p, 4216, 796095600) + wr_u32(p, 4220, 1701999984);
fn init_w_66(p:int) -> int = wr_u32(p, 4224, 796092205) + wr_u32(p, 4228, 1918858087) + wr_u32(p, 4232, 1634036837) + wr_u32(p, 4236, 1935631731) + wr_u32(p, 4240, 778854757) + wr_u32(p, 4244, 577137765) + wr_u32(p, 4248, 1932340512) + wr_u32(p, 4252, 892494184) + wr_u32(p, 4256, 606216246) + wr_u32(p, 4260, 1263685463) + wr_u32(p, 4264, 1918990127) + wr_u32(p, 4268, 1818570349) + wr_u32(p, 4272, 573121126) + wr_u32(p, 4276, 1380013834) + wr_u32(p, 4280, 1397579597) + wr_u32(p, 4284, 673456701);
fn init_w_67(p:int) -> int = wr_u32(p, 4288, 1920235621) + wr_u32(p, 4292, 1601463137) + wr_u32(p, 4296, 1920230765) + wr_u32(p, 4300, 572547945) + wr_u32(p, 4304, 1380013860) + wr_u32(p, 4308, 1380278093) + wr_u32(p, 4312, 1948262994) + wr_u32(p, 4316, 1818326127) + wr_u32(p, 4320, 695430495) + wr_u32(p, 4324, 1096223266) + wr_u32(p, 4328, 1298091346) + wr_u32(p, 4332, 606223698) + wr_u32(p, 4336, 1954047272) + wr_u32(p, 4340, 1952670066) + wr_u32(p, 4344, 1952804191) + wr_u32(p, 4348, 543385970);
fn init_w_68(p:int) -> int = wr_u32(p, 4352, 1096229922) + wr_u32(p, 4356, 1163873618) + wr_u32(p, 4360, 539120210) + wr_u32(p, 4364, 1600417645) + wr_u32(p, 4368, 1937073522) + wr_u32(p, 4372, 573138021) + wr_u32(p, 4376, 1380013834) + wr_u32(p, 4380, 1112366925) + wr_u32(p, 4384, 673456701) + wr_u32(p, 4388, 1920235621) + wr_u32(p, 4392, 1601463137) + wr_u32(p, 4396, 1920230765) + wr_u32(p, 4400, 572547945) + wr_u32(p, 4404, 1380013860) + wr_u32(p, 4408, 1380278093) + wr_u32(p, 4412, 1830822482);
fn init_w_69(p:int) -> int = wr_u32(p, 4416, 1918854255) + wr_u32(p, 4420, 1769300581) + wr_u32(p, 4424, 573142124) + wr_u32(p, 4428, 572545802) + wr_u32(p, 4432, 1280262948) + wr_u32(p, 4436, 1213423428) + wr_u32(p, 4440, 1025516097) + wr_u32(p, 4444, 1461985824) + wr_u32(p, 4448, 1598902849) + wr_u32(p, 4452, 574703699) + wr_u32(p, 4456, 2082495776) + wr_u32(p, 4460, 175841404) + wr_u32(p, 4464, 1667571744) + wr_u32(p, 4468, 572551016) + wr_u32(p, 4472, 1298092871) + wr_u32(p, 4476, 1280656463);
fn init_w_70(p:int) -> int = wr_u32(p, 4480, 1230983745) + wr_u32(p, 4484, 1398752078) + wr_u32(p, 4488, 1026839346) + wr_u32(p, 4492, 1279869254) + wr_u32(p, 4496, 1634038304) + wr_u32(p, 4500, 1030647667) + wr_u32(p, 4504, 1836212599) + wr_u32(p, 4508, 1634235231) + wr_u32(p, 4512, 1936289119) + wr_u32(p, 4516, 1668571501) + wr_u32(p, 4520, 1868767336) + wr_u32(p, 4524, 608003180) + wr_u32(p, 4528, 1145851715) + wr_u32(p, 4532, 1095258975) + wr_u32(p, 4536, 1918990112) + wr_u32(p, 4540, 1461992813);
fn init_w_71(p:int) -> int = wr_u32(p, 4544, 1598902849) + wr_u32(p, 4548, 574703699) + wr_u32(p, 4552, 841367072) + wr_u32(p, 4556, 1696604170) + wr_u32(p, 4560, 544500088) + wr_u32(p, 4564, 175966769) + wr_u32(p, 4568, 606216283) + wr_u32(p, 4572, 1297236311) + wr_u32(p, 4576, 575819103) + wr_u32(p, 4580, 572538144) + wr_u32(p, 4584, 1562386995) + wr_u32(p, 4588, 539371040) + wr_u32(p, 4592, 606216283) + wr_u32(p, 4596, 1297236311) + wr_u32(p, 4600, 574770527) + wr_u32(p, 4604, 572538144);
fn init_w_72(p:int) -> int = wr_u32(p, 4608, 1562386992) + wr_u32(p, 4612, 545029152) + wr_u32(p, 4616, 538970747) + wr_u32(p, 4620, 1869112165) + wr_u32(p, 4624, 1397170720) + wr_u32(p, 4628, 1146047839) + wr_u32(p, 4632, 1380011093) + wr_u32(p, 4636, 1129204063) + wr_u32(p, 4640, 1395807071) + wr_u32(p, 4644, 1095122228) + wr_u32(p, 4648, 1914719305) + wr_u32(p, 4652, 1869832549) + wr_u32(p, 4656, 1635204462) + wr_u32(p, 4660, 1834970482) + wr_u32(p, 4664, 1667196015) + wr_u32(p, 4668, 1953396079);
fn init_w_73(p:int) -> int = wr_u32(p, 4672, 1701978227) + wr_u32(p, 4676, 1684370293) + wr_u32(p, 4680, 1096229949) + wr_u32(p, 4684, 1298091346) + wr_u32(p, 4688, 1701978194) + wr_u32(p, 4692, 1818850658) + wr_u32(p, 4696, 1461992820) + wr_u32(p, 4700, 1598902849) + wr_u32(p, 4704, 539116109) + wr_u32(p, 4708, 171058750) + wr_u32(p, 4712, 2019893280) + wr_u32(p, 4716, 824210537) + wr_u32(p, 4720, 1661631754) + wr_u32(p, 4724, 543519585) + wr_u32(p, 4728, 1096229922) + wr_u32(p, 4732, 1163873618);
fn init_w_74(p:int) -> int = wr_u32(p, 4736, 539120210) + wr_u32(p, 4740, 537554537) + wr_u32(p, 4744, 1931618848) + wr_u32(p, 4748, 1229471025) + wr_u32(p, 4752, 706886228) + wr_u32(p, 4756, 1026716450) + wr_u32(p, 4760, 978602312) + wr_u32(p, 4764, 1931618850) + wr_u32(p, 4768, 1229471027) + wr_u32(p, 4772, 706886228) + wr_u32(p, 4776, 1026847522) + wr_u32(p, 4780, 978602312) + wr_u32(p, 4784, 1931618850) + wr_u32(p, 4788, 1229471029) + wr_u32(p, 4792, 706886228) + wr_u32(p, 4796, 993730601);
fn init_w_75(p:int) -> int = wr_u32(p, 4800, 706748426) + wr_u32(p, 4804, 1667571753) + wr_u32(p, 4808, 572551016) + wr_u32(p, 4812, 1298092871) + wr_u32(p, 4816, 1280656463) + wr_u32(p, 4820, 1230983745) + wr_u32(p, 4824, 1398752078) + wr_u32(p, 4828, 1026839346) + wr_u32(p, 4832, 1279869254) + wr_u32(p, 4836, 1634038304) + wr_u32(p, 4840, 1030647667) + wr_u32(p, 4844, 1836212599) + wr_u32(p, 4848, 1886938463) + wr_u32(p, 4852, 1702126437) + wr_u32(p, 4856, 1818320740) + wr_u32(p, 4860, 1768447852);
fn init_w_76(p:int) -> int = wr_u32(p, 4864, 1869029492) + wr_u32(p, 4868, 1461992820) + wr_u32(p, 4872, 1598902849) + wr_u32(p, 4876, 575820357) + wr_u32(p, 4880, 841367072) + wr_u32(p, 4884, 2019893307) + wr_u32(p, 4888, 824210537) + wr_u32(p, 4892, 171653920) + wr_u32(p, 4896, 1667330917) + wr_u32(p, 4900, 1313426442) + wr_u32(p, 4904, 1380278091) + wr_u32(p, 4908, 606223698) + wr_u32(p, 4912, 543716136) + wr_u32(p, 4916, 1313416226) + wr_u32(p, 4920, 572531267) + wr_u32(p, 4924, 1380931364);
fn init_w_77(p:int) -> int = wr_u32(p, 4928, 1634545483) + wr_u32(p, 4932, 1731096169) + wr_u32(p, 4936, 572531315) + wr_u32(p, 4940, 1380931364) + wr_u32(p, 4944, 1768697675) + wr_u32(p, 4948, 1697540974) + wr_u32(p, 4952, 539125356) + wr_u32(p, 4956, 1633889581) + wr_u32(p, 4960, 761620579) + wr_u32(p, 4964, 544368996) + wr_u32(p, 4968, 1094919202) + wr_u32(p, 4972, 574965827) + wr_u32(p, 4976, 1831677216) + wr_u32(p, 4980, 1769108581) + wr_u32(p, 4984, 757101411) + wr_u32(p, 4988, 1885692973);
fn init_w_78(p:int) -> int = wr_u32(p, 4992, 1461985824) + wr_u32(p, 4996, 793465423) + wr_u32(p, 5000, 1601201508) + wr_u32(p, 5004, 1936141921) + wr_u32(p, 5008, 757932066) + wr_u32(p, 5012, 544236900) + wr_u32(p, 5016, 1331110946) + wr_u32(p, 5020, 1680821074) + wr_u32(p, 5024, 1650421861) + wr_u32(p, 5028, 577988398) + wr_u32(p, 5032, 1915563296) + wr_u32(p, 5036, 1869178725) + wr_u32(p, 5040, 807433070) + wr_u32(p, 5044, 1932340512) + wr_u32(p, 5048, 1634492771) + wr_u32(p, 5052, 824210290);
fn init_w_79(p:int) -> int = wr_u32(p, 5056, 1932340512) + wr_u32(p, 5060, 1634492771) + wr_u32(p, 5064, 1701981554) + wr_u32(p, 5068, 1953265011) + wr_u32(p, 5072, 1848454432) + wr_u32(p, 5076, 1936272751) + wr_u32(p, 5080, 1952541807) + wr_u32(p, 5084, 1043472485) + wr_u32(p, 5088, 573124902) + wr_u32(p, 5092, 1935762186) + wr_u32(p, 5096, 606216293) + wr_u32(p, 5100, 1263421772) + wr_u32(p, 5104, 1381123423) + wr_u32(p, 5108, 1852383266) + wr_u32(p, 5112, 706748426) + wr_u32(p, 5116, 1685024034);
fn init_w_80(p:int) -> int = wr_u32(p, 5120, 1969582687) + wr_u32(p, 5124, 1029989747) + wr_u32(p, 5128, 573186611) + wr_u32(p, 5132, 1600417645) + wr_u32(p, 5136, 1969382770) + wr_u32(p, 5140, 1031040105) + wr_u32(p, 5144, 573186608) + wr_u32(p, 5148, 1211969907) + wr_u32(p, 5152, 574248009) + wr_u32(p, 5156, 846406186) + wr_u32(p, 5160, 1414088765) + wr_u32(p, 5164, 573186618) + wr_u32(p, 5168, 1211970419) + wr_u32(p, 5172, 574248009) + wr_u32(p, 5176, 879960618) + wr_u32(p, 5180, 1414088765);
fn init_w_81(p:int) -> int = wr_u32(p, 5184, 573186618) + wr_u32(p, 5188, 1295857011) + wr_u32(p, 5192, 978539337) + wr_u32(p, 5196, 539568674) + wr_u32(p, 5200, 537541435) + wr_u32(p, 5204, 539568672) + wr_u32(p, 5208, 1869112165) + wr_u32(p, 5212, 1397170720) + wr_u32(p, 5216, 1146047839) + wr_u32(p, 5220, 1380011093) + wr_u32(p, 5224, 1129204063) + wr_u32(p, 5228, 1395807071) + wr_u32(p, 5232, 1095122228) + wr_u32(p, 5236, 1914719305) + wr_u32(p, 5240, 1869832549) + wr_u32(p, 5244, 2019900782);
fn init_w_82(p:int) -> int = wr_u32(p, 5248, 1952671088) + wr_u32(p, 5252, 1935631461) + wr_u32(p, 5256, 879976241) + wr_u32(p, 5260, 1953065055) + wr_u32(p, 5264, 1597338463) + wr_u32(p, 5268, 1936943469) + wr_u32(p, 5272, 1953457952) + wr_u32(p, 5276, 1229726781) + wr_u32(p, 5280, 1163873102) + wr_u32(p, 5284, 539120210) + wr_u32(p, 5288, 993142334) + wr_u32(p, 5292, 1769497888) + wr_u32(p, 5296, 540090484) + wr_u32(p, 5300, 1695169339) + wr_u32(p, 5304, 174285171) + wr_u32(p, 5308, 544498019);
fn init_w_83(p:int) -> int = wr_u32(p, 5312, 606216254) + wr_u32(p, 5316, 1263685463) + wr_u32(p, 5320, 1885692975) + wr_u32(p, 5324, 1731092831) + wr_u32(p, 5328, 1008738931) + wr_u32(p, 5332, 1193746492) + wr_u32(p, 5336, 1711941459) + wr_u32(p, 5340, 1701322862) + wr_u32(p, 5344, 1919250540) + wr_u32(p, 5348, 2015912287) + wr_u32(p, 5352, 1953392954) + wr_u32(p, 5356, 1043144745) + wr_u32(p, 5360, 1953392928) + wr_u32(p, 5364, 537541920) + wr_u32(p, 5368, 723548192) + wr_u32(p, 5372, 993341984);
fn init_w_84(p:int) -> int = wr_u32(p, 5376, 173229834) + wr_u32(p, 5380, 1599491657) + wr_u32(p, 5384, 1028805189) + wr_u32(p, 5388, 1932010530) + wr_u32(p, 5392, 606216296) + wr_u32(p, 5396, 574836297) + wr_u32(p, 5400, 1461985824) + wr_u32(p, 5404, 793465423) + wr_u32(p, 5408, 1852399981) + wr_u32(p, 5412, 577988398) + wr_u32(p, 5416, 1461985824) + wr_u32(p, 5420, 793465423) + wr_u32(p, 5424, 779513449) + wr_u32(p, 5428, 577137765) + wr_u32(p, 5432, 1663905056) + wr_u32(p, 5436, 1701340001);
fn init_w_85(p:int) -> int = wr_u32(p, 5440, 1919509549) + wr_u32(p, 5444, 1126441504) + wr_u32(p, 5448, 1162363713) + wr_u32(p, 5452, 757932066) + wr_u32(p, 5456, 1920230765) + wr_u32(p, 5460, 544433001) + wr_u32(p, 5464, 1701063981) + wr_u32(p, 5468, 606216304) + wr_u32(p, 5472, 1263685463) + wr_u32(p, 5476, 1885692975) + wr_u32(p, 5480, 1731092831) + wr_u32(p, 5484, 757080691) + wr_u32(p, 5488, 1885692973) + wr_u32(p, 5492, 1461985824) + wr_u32(p, 5496, 793465423) + wr_u32(p, 5500, 1601201508);
fn init_w_86(p:int) -> int = wr_u32(p, 5504, 1936141922) + wr_u32(p, 5508, 757932066) + wr_u32(p, 5512, 1768383858) + wr_u32(p, 5516, 544435823) + wr_u32(p, 5520, 757932080) + wr_u32(p, 5524, 1818321779) + wr_u32(p, 5528, 544436833) + wr_u32(p, 5532, 757932081) + wr_u32(p, 5536, 1818321779) + wr_u32(p, 5540, 1915581025) + wr_u32(p, 5544, 1819636581) + wr_u32(p, 5548, 1043472500) + wr_u32(p, 5552, 573124902) + wr_u32(p, 5556, 1447971082) + wr_u32(p, 5560, 1095258975) + wr_u32(p, 5564, 673456701);
fn init_w_87(p:int) -> int = wr_u32(p, 5568, 1330783266) + wr_u32(p, 5572, 1147098191) + wr_u32(p, 5576, 1932481097) + wr_u32(p, 5580, 1751542885) + wr_u32(p, 5584, 762606447) + wr_u32(p, 5588, 1701999984) + wr_u32(p, 5592, 796092205) + wr_u32(p, 5596, 795765090) + wr_u32(p, 5600, 1700754279) + wr_u32(p, 5604, 1700755054) + wr_u32(p, 5608, 778265976) + wr_u32(p, 5612, 577137765) + wr_u32(p, 5616, 1378099744) + wr_u32(p, 5620, 1599360847) + wr_u32(p, 5624, 793921860) + wr_u32(p, 5628, 1769104243);
fn init_w_88(p:int) -> int = wr_u32(p, 5632, 796095600) + wr_u32(p, 5636, 1701999984) + wr_u32(p, 5640, 796092205) + wr_u32(p, 5644, 1918858087) + wr_u32(p, 5648, 1634036837) + wr_u32(p, 5652, 1935631731) + wr_u32(p, 5656, 778854757) + wr_u32(p, 5660, 577137765) + wr_u32(p, 5664, 1932340512) + wr_u32(p, 5668, 892494184) + wr_u32(p, 5672, 606216246) + wr_u32(p, 5676, 1263685463) + wr_u32(p, 5680, 1986947375) + wr_u32(p, 5684, 1718379822) + wr_u32(p, 5688, 170010914) + wr_u32(p, 5692, 1599491657);
fn init_w_89(p:int) -> int = wr_u32(p, 5696, 574444365) + wr_u32(p, 5700, 2019895332) + wr_u32(p, 5704, 1667330676) + wr_u32(p, 5708, 1701666676) + wr_u32(p, 5712, 1667854964) + wr_u32(p, 5716, 1227104800) + wr_u32(p, 5720, 1163875918) + wr_u32(p, 5724, 539120210) + wr_u32(p, 5728, 1635020660) + wr_u32(p, 5732, 1936547692) + wr_u32(p, 5736, 1225400873) + wr_u32(p, 5740, 1298093646) + wr_u32(p, 5744, 606223683) + wr_u32(p, 5748, 1954047272) + wr_u32(p, 5752, 1952670066) + wr_u32(p, 5756, 1802466399);
fn init_w_90(p:int) -> int = wr_u32(p, 5760, 572550757) + wr_u32(p, 5764, 1447971108) + wr_u32(p, 5768, 1381123423) + wr_u32(p, 5772, 1869422626) + wr_u32(p, 5776, 1818451812) + wr_u32(p, 5780, 1920299887) + wr_u32(p, 5784, 170010981) + wr_u32(p, 5788, 1599491657) + wr_u32(p, 5792, 574440275) + wr_u32(p, 5796, 2019895332) + wr_u32(p, 5800, 1667330676) + wr_u32(p, 5804, 1869897588) + wr_u32(p, 5808, 544105835) + wr_u32(p, 5812, 1313416226) + wr_u32(p, 5816, 1380278102) + wr_u32(p, 5820, 1931485778);
fn init_w_91(p:int) -> int = wr_u32(p, 5824, 1667198329) + wr_u32(p, 5828, 1970499436) + wr_u32(p, 5832, 573138290) + wr_u32(p, 5836, 1447971082) + wr_u32(p, 5840, 1028803935) + wr_u32(p, 5844, 1697129506) + wr_u32(p, 5848, 1634890872) + wr_u32(p, 5852, 1834972259) + wr_u32(p, 5856, 1769108581) + wr_u32(p, 5860, 606216291) + wr_u32(p, 5864, 1599491657) + wr_u32(p, 5868, 575820357) + wr_u32(p, 5872, 1685024032) + wr_u32(p, 5876, 1969582687) + wr_u32(p, 5880, 694445427) + wr_u32(p, 5884, 1313409570);
fn init_w_92(p:int) -> int = wr_u32(p, 5888, 1112366934) + wr_u32(p, 5892, 673456701) + wr_u32(p, 5896, 1920235621) + wr_u32(p, 5900, 1601463137) + wr_u32(p, 5904, 1920230765) + wr_u32(p, 5908, 572547945) + wr_u32(p, 5912, 1447971108) + wr_u32(p, 5916, 1381123423) + wr_u32(p, 5920, 1869422626) + wr_u32(p, 5924, 1701994340) + wr_u32(p, 5928, 1818850658) + wr_u32(p, 5932, 170010996) + wr_u32(p, 5936, 606216283) + wr_u32(p, 5940, 1145851715) + wr_u32(p, 5944, 574836063) + wr_u32(p, 5948, 540877088);
fn init_w_93(p:int) -> int = wr_u32(p, 5952, 1313416226) + wr_u32(p, 5956, 1129144150) + wr_u32(p, 5960, 542973986) + wr_u32(p, 5964, 1528833574) + wr_u32(p, 5968, 1126441504) + wr_u32(p, 5972, 1598311503) + wr_u32(p, 5976, 539116371) + wr_u32(p, 5980, 572538145) + wr_u32(p, 5984, 1447971108) + wr_u32(p, 5988, 574837599) + wr_u32(p, 5992, 2082495776) + wr_u32(p, 5996, 175841404) + wr_u32(p, 6000, 1667571744) + wr_u32(p, 6004, 572551016) + wr_u32(p, 6008, 1298092871) + wr_u32(p, 6012, 1280656463);
fn init_w_94(p:int) -> int = wr_u32(p, 6016, 1230983745) + wr_u32(p, 6020, 1398752078) + wr_u32(p, 6024, 1026839346) + wr_u32(p, 6028, 1279869254) + wr_u32(p, 6032, 1634038304) + wr_u32(p, 6036, 1030647667) + wr_u32(p, 6040, 1936682083) + wr_u32(p, 6044, 1600483957) + wr_u32(p, 6048, 1935635055) + wr_u32(p, 6052, 1683975545) + wr_u32(p, 6056, 1851745385) + wr_u32(p, 6060, 1667200111) + wr_u32(p, 6064, 1735287144) + wr_u32(p, 6068, 1042293349) + wr_u32(p, 6072, 537539110) + wr_u32(p, 6076, 1769497888);
fn init_w_95(p:int) -> int = wr_u32(p, 6080, 170991732) + wr_u32(p, 6084, 542837373) + wr_u32(p, 6088, 1313416226) + wr_u32(p, 6092, 1380802390) + wr_u32(p, 6096, 540876834) + wr_u32(p, 6100, 539111970) + wr_u32(p, 6104, 640032861) + wr_u32(p, 6108, 572545824) + wr_u32(p, 6112, 1447971108) + wr_u32(p, 6116, 574770527) + wr_u32(p, 6120, 572538144) + wr_u32(p, 6124, 1562386993) + wr_u32(p, 6128, 545029152) + wr_u32(p, 6132, 538970747) + wr_u32(p, 6136, 1869112165) + wr_u32(p, 6140, 1397170720);
fn init_w_96(p:int) -> int = wr_u32(p, 6144, 1146047839) + wr_u32(p, 6148, 1380011093) + wr_u32(p, 6152, 1129204063) + wr_u32(p, 6156, 1395807071) + wr_u32(p, 6160, 1095122228) + wr_u32(p, 6164, 1914719305) + wr_u32(p, 6168, 1869832549) + wr_u32(p, 6172, 2019900782) + wr_u32(p, 6176, 1952671088) + wr_u32(p, 6180, 1885299813) + wr_u32(p, 6184, 1769239137) + wr_u32(p, 6188, 1935633505) + wr_u32(p, 6192, 1918856569) + wr_u32(p, 6196, 1702065509) + wr_u32(p, 6200, 1969582624) + wr_u32(p, 6204, 1029989747);
fn init_w_97(p:int) -> int = wr_u32(p, 6208, 1447971108) + wr_u32(p, 6212, 542264671) + wr_u32(p, 6216, 1969382770) + wr_u32(p, 6220, 1031040105) + wr_u32(p, 6224, 1447971108) + wr_u32(p, 6228, 574770527) + wr_u32(p, 6232, 841367072) + wr_u32(p, 6236, 1696604170) + wr_u32(p, 6240, 544500088) + wr_u32(p, 6244, 175966769) + wr_u32(p, 6248, 1702060387) + wr_u32(p, 6252, 1227104800) + wr_u32(p, 6256, 1163875918) + wr_u32(p, 6260, 539120210) + wr_u32(p, 6264, 537554537) + wr_u32(p, 6268, 1931618848);
fn init_w_98(p:int) -> int = wr_u32(p, 6272, 1229798706) + wr_u32(p, 6276, 574247763) + wr_u32(p, 6280, 879960618) + wr_u32(p, 6284, 1397312829) + wr_u32(p, 6288, 706886227) + wr_u32(p, 6292, 993730601) + wr_u32(p, 6296, 706748426) + wr_u32(p, 6300, 1667571753) + wr_u32(p, 6304, 572551016) + wr_u32(p, 6308, 1298092871) + wr_u32(p, 6312, 1280656463) + wr_u32(p, 6316, 1230983745) + wr_u32(p, 6320, 1398752078) + wr_u32(p, 6324, 1026839346) + wr_u32(p, 6328, 1279869254) + wr_u32(p, 6332, 1634038304);
fn init_w_99(p:int) -> int = wr_u32(p, 6336, 1030647667) + wr_u32(p, 6340, 1701869669) + wr_u32(p, 6344, 1684370531) + wr_u32(p, 6348, 1597141855) + wr_u32(p, 6352, 1834955891) + wr_u32(p, 6356, 1601401705) + wr_u32(p, 6360, 1683975791) + wr_u32(p, 6364, 1700753509) + wr_u32(p, 6368, 544500068) + wr_u32(p, 6372, 1031040871) + wr_u32(p, 6376, 1447971108) + wr_u32(p, 6380, 1381123423) + wr_u32(p, 6384, 641605666) + wr_u32(p, 6388, 1696611122) + wr_u32(p, 6392, 544500088) + wr_u32(p, 6396, 993730609);
fn init_w_100(p:int) -> int = wr_u32(p, 6400, 1634952458) + wr_u32(p, 6404, 1162742371) + wr_u32(p, 6408, 844324695) + wr_u32(p, 6412, 1497713503) + wr_u32(p, 6416, 673456701) + wr_u32(p, 6420, 1920235621) + wr_u32(p, 6424, 1601463137) + wr_u32(p, 6428, 1701539700) + wr_u32(p, 6432, 606216302) + wr_u32(p, 6436, 1599491657) + wr_u32(p, 6440, 575820357) + wr_u32(p, 6444, 1597141792) + wr_u32(p, 6448, 695821675) + wr_u32(p, 6452, 1162742306) + wr_u32(p, 6456, 844324695) + wr_u32(p, 6460, 1146047839);
fn init_w_101(p:int) -> int = wr_u32(p, 6464, 673456701) + wr_u32(p, 6468, 1936877926) + wr_u32(p, 6472, 1634557812) + wr_u32(p, 6476, 543712116) + wr_u32(p, 6480, 1094919202) + wr_u32(p, 6484, 793069635) + wr_u32(p, 6488, 539112051) + wr_u32(p, 6492, 1316693026) + wr_u32(p, 6496, 1398757189) + wr_u32(p, 6500, 1162567474) + wr_u32(p, 6504, 774536537) + wr_u32(p, 6508, 778334061) + wr_u32(p, 6512, 578188148) + wr_u32(p, 6516, 1594499625) + wr_u32(p, 6520, 809331567) + wr_u32(p, 6524, 1718165563);
fn init_w_102(p:int) -> int = wr_u32(p, 6528, 757095200) + wr_u32(p, 6532, 606216294) + wr_u32(p, 6536, 1599554894) + wr_u32(p, 6540, 1298084435) + wr_u32(p, 6544, 539116623) + wr_u32(p, 6548, 1948269405) + wr_u32(p, 6552, 544105832) + wr_u32(p, 6556, 1818847351) + wr_u32(p, 6560, 1179197541) + wr_u32(p, 6564, 1914715475) + wr_u32(p, 6568, 543449445) + wr_u32(p, 6572, 1595961901) + wr_u32(p, 6576, 2082499686) + wr_u32(p, 6580, 542843004) + wr_u32(p, 6584, 572550701) + wr_u32(p, 6588, 1818648356);
fn init_w_103(p:int) -> int = wr_u32(p, 6592, 995958818) + wr_u32(p, 6596, 544171040) + wr_u32(p, 6600, 1702060387) + wr_u32(p, 6604, 1596203552) + wr_u32(p, 6608, 539126886) + wr_u32(p, 6612, 706768489) + wr_u32(p, 6616, 1162093602) + wr_u32(p, 6620, 1598185296) + wr_u32(p, 6624, 1598113875) + wr_u32(p, 6628, 1195987535) + wr_u32(p, 6632, 539568674) + wr_u32(p, 6636, 1030451039) + wr_u32(p, 6640, 1646279473) + wr_u32(p, 6644, 1801545074) + wr_u32(p, 6648, 540752672) + wr_u32(p, 6652, 1667330917);
fn init_w_104(p:int) -> int = wr_u32(p, 6656, 1868832827) + wr_u32(p, 6660, 1008756078) + wr_u32(p, 6664, 1310990880) + wr_u32(p, 6668, 1398757189) + wr_u32(p, 6672, 1330470706) + wr_u32(p, 6676, 540746308) + wr_u32(p, 6680, 540764518) + wr_u32(p, 6684, 606216283) + wr_u32(p, 6688, 577466207) + wr_u32(p, 6692, 1902456096) + wr_u32(p, 6696, 1562390816) + wr_u32(p, 6700, 545029152) + wr_u32(p, 6704, 538970747) + wr_u32(p, 6708, 1869112165) + wr_u32(p, 6712, 1397170720) + wr_u32(p, 6716, 1146047839);
fn init_w_105(p:int) -> int = wr_u32(p, 6720, 1380011093) + wr_u32(p, 6724, 1129204063) + wr_u32(p, 6728, 1395807071) + wr_u32(p, 6732, 1095122228) + wr_u32(p, 6736, 1914719305) + wr_u32(p, 6740, 1869832549) + wr_u32(p, 6744, 1769160046) + wr_u32(p, 6748, 1852402786) + wr_u32(p, 6752, 1701076839) + wr_u32(p, 6756, 1600282480) + wr_u32(p, 6760, 1752392040) + wr_u32(p, 6764, 1936289119) + wr_u32(p, 6768, 1735289203) + wr_u32(p, 6772, 641605666) + wr_u32(p, 6776, 538970674) + wr_u32(p, 6780, 1953069157);
fn init_w_106(p:int) -> int = wr_u32(p, 6784, 2097819936) + wr_u32(p, 6788, 543716106) + wr_u32(p, 6792, 1313416226) + wr_u32(p, 6796, 572531267) + wr_u32(p, 6800, 1380931364) + wr_u32(p, 6804, 1634545483) + wr_u32(p, 6808, 1731096169) + wr_u32(p, 6812, 572531315) + wr_u32(p, 6816, 1380931364) + wr_u32(p, 6820, 1667641163) + wr_u32(p, 6824, 1718379822) + wr_u32(p, 6828, 757932066) + wr_u32(p, 6832, 1751343459) + wr_u32(p, 6836, 1768172901) + wr_u32(p, 6840, 606216306) + wr_u32(p, 6844, 1212367171);
fn init_w_107(p:int) -> int = wr_u32(p, 6848, 757080645) + wr_u32(p, 6852, 1919903277) + wr_u32(p, 6856, 1663919459) + wr_u32(p, 6860, 543452271) + wr_u32(p, 6864, 1701653805) + wr_u32(p, 6868, 1667854964) + wr_u32(p, 6872, 757932147) + wr_u32(p, 6876, 544236900) + wr_u32(p, 6880, 1331110946) + wr_u32(p, 6884, 1680821074) + wr_u32(p, 6888, 1633644645) + wr_u32(p, 6892, 577988398) + wr_u32(p, 6896, 1680682272) + wr_u32(p, 6900, 572551269) + wr_u32(p, 6904, 1380931364) + wr_u32(p, 6908, 1701064523);
fn init_w_108(p:int) -> int = wr_u32(p, 6912, 778198896) + wr_u32(p, 6916, 539128679) + wr_u32(p, 6920, 1701981485) + wr_u32(p, 6924, 1852795239) + wr_u32(p, 6928, 540024947) + wr_u32(p, 6932, 1668492589) + wr_u32(p, 6936, 1918987361) + wr_u32(p, 6940, 540090483) + wr_u32(p, 6944, 1668492589) + wr_u32(p, 6948, 1918987361) + wr_u32(p, 6952, 1936028205) + wr_u32(p, 6956, 544500853) + wr_u32(p, 6960, 1701064510) + wr_u32(p, 6964, 1970155382) + wr_u32(p, 6968, 840985708) + wr_u32(p, 6972, 170993214);
fn init_w_109(p:int) -> int = wr_u32(p, 6976, 1398752070) + wr_u32(p, 6980, 574439752) + wr_u32(p, 6984, 606218276) + wr_u32(p, 6988, 1414483794) + wr_u32(p, 6992, 1380533343) + wr_u32(p, 6996, 1818587951) + wr_u32(p, 7000, 1936681062) + wr_u32(p, 7004, 1970285940) + wr_u32(p, 7008, 1731028338) + wr_u32(p, 7012, 1768042355) + wr_u32(p, 7016, 1936142190) + wr_u32(p, 7020, 1986946399) + wr_u32(p, 7024, 1702389087) + wr_u32(p, 7028, 1818570339) + wr_u32(p, 7032, 572531302) + wr_u32(p, 7036, 1330598436);
fn init_w_110(p:int) -> int = wr_u32(p, 7040, 1229217620) + wr_u32(p, 7044, 1668493138) + wr_u32(p, 7048, 1953524082) + wr_u32(p, 7052, 1970286451) + wr_u32(p, 7056, 1731028338) + wr_u32(p, 7060, 1936142195) + wr_u32(p, 7064, 1818587743) + wr_u32(p, 7068, 1702060389) + wr_u32(p, 7072, 1634038623) + wr_u32(p, 7076, 1818570348) + wr_u32(p, 7080, 757080678) + wr_u32(p, 7084, 1634235181) + wr_u32(p, 7088, 540423474) + wr_u32(p, 7092, 1331110946) + wr_u32(p, 7096, 1714375506) + wr_u32(p, 7100, 1818570339);
fn init_w_111(p:int) -> int = wr_u32(p, 7104, 573121126) + wr_u32(p, 7108, 572545802) + wr_u32(p, 7112, 1447971108) + wr_u32(p, 7116, 1095258975) + wr_u32(p, 7120, 540876834) + wr_u32(p, 7124, 1128670242) + wr_u32(p, 7128, 1095258975) + wr_u32(p, 7132, 542973986) + wr_u32(p, 7136, 2065726588) + wr_u32(p, 7140, 1696604170) + wr_u32(p, 7144, 544172131) + wr_u32(p, 7148, 1599293218) + wr_u32(p, 7152, 1430540109) + wr_u32(p, 7156, 1599226188) + wr_u32(p, 7160, 1598246473) + wr_u32(p, 7164, 877867603);
fn init_w_112(p:int) -> int = wr_u32(p, 7168, 1229014589) + wr_u32(p, 7172, 1701978188) + wr_u32(p, 7176, 1852797793) + wr_u32(p, 7180, 1986947389) + wr_u32(p, 7184, 1601402463) + wr_u32(p, 7188, 1668444006) + wr_u32(p, 7192, 1868783461) + wr_u32(p, 7196, 1834968172) + wr_u32(p, 7200, 1634562921) + wr_u32(p, 7204, 543712116) + wr_u32(p, 7208, 1031171689) + wr_u32(p, 7212, 1447971108) + wr_u32(p, 7216, 1095258975) + wr_u32(p, 7220, 1029924384) + wr_u32(p, 7224, 1598244388) + wr_u32(p, 7228, 574703699);
fn init_w_113(p:int) -> int = wr_u32(p, 7232, 841367072) + wr_u32(p, 7236, 1696604170) + wr_u32(p, 7240, 544500088) + wr_u32(p, 7244, 175966769) + wr_u32(p, 7248, 1347836237) + wr_u32(p, 7252, 1094934350) + wr_u32(p, 7256, 1027950659) + wr_u32(p, 7260, 1331110946) + wr_u32(p, 7264, 1831816018) + wr_u32(p, 7268, 1852864121) + wr_u32(p, 7272, 1935762271) + wr_u32(p, 7276, 1498221090) + wr_u32(p, 7280, 1598967894) + wr_u32(p, 7284, 1498435395) + wr_u32(p, 7288, 1461985853) + wr_u32(p, 7292, 793465423);
fn init_w_114(p:int) -> int = wr_u32(p, 7296, 1886812525) + wr_u32(p, 7300, 1885429614) + wr_u32(p, 7304, 1634545520) + wr_u32(p, 7308, 1731096169) + wr_u32(p, 7312, 1107960435) + wr_u32(p, 7316, 1599296585) + wr_u32(p, 7320, 1498435395) + wr_u32(p, 7324, 1461985853) + wr_u32(p, 7328, 793465423) + wr_u32(p, 7332, 1886812525) + wr_u32(p, 7336, 1885429614) + wr_u32(p, 7340, 1768042352) + wr_u32(p, 7344, 1731097460) + wr_u32(p, 7348, 1829380723) + wr_u32(p, 7352, 1919509611) + wr_u32(p, 7356, 544222496);
fn init_w_115(p:int) -> int = wr_u32(p, 7360, 1331110946) + wr_u32(p, 7364, 1831816018) + wr_u32(p, 7368, 1852864121) + wr_u32(p, 7372, 1886413151) + wr_u32(p, 7376, 1752631842) + wr_u32(p, 7380, 543517801) + wr_u32(p, 7384, 1028867657) + wr_u32(p, 7388, 1634038304) + wr_u32(p, 7392, 1915560036) + wr_u32(p, 7396, 1819107104) + wr_u32(p, 7400, 545029152) + wr_u32(p, 7404, 1848451163) + wr_u32(p, 7408, 1596203552) + wr_u32(p, 7412, 539126893) + wr_u32(p, 7416, 1679833949) + wr_u32(p, 7420, 542842991);
fn init_w_116(p:int) -> int = wr_u32(p, 7424, 1834951714) + wr_u32(p, 7428, 1025516140) + wr_u32(p, 7432, 1835606560) + wr_u32(p, 7436, 1953656688) + wr_u32(p, 7440, 1685353248) + wr_u32(p, 7444, 1953063471) + wr_u32(p, 7448, 1562387059) + wr_u32(p, 7452, 545029152) + wr_u32(p, 7456, 1852404336) + wr_u32(p, 7460, 656434804) + wr_u32(p, 7464, 1851552549) + wr_u32(p, 7468, 606216231) + wr_u32(p, 7472, 577531231) + wr_u32(p, 7476, 1868832827) + wr_u32(p, 7480, 1008756078) + wr_u32(p, 7484, 1294213664);
fn init_w_117(p:int) -> int = wr_u32(p, 7488, 1313887833) + wr_u32(p, 7492, 1129468767) + wr_u32(p, 7496, 540942370) + wr_u32(p, 7500, 1498227746) + wr_u32(p, 7504, 1598967894) + wr_u32(p, 7508, 1498435395) + wr_u32(p, 7512, 1885538850) + wr_u32(p, 7516, 1109664288) + wr_u32(p, 7520, 1599296585) + wr_u32(p, 7524, 574837331) + wr_u32(p, 7528, 1109664288) + wr_u32(p, 7532, 1599296585) + wr_u32(p, 7536, 1498435395) + wr_u32(p, 7540, 1447889442) + wr_u32(p, 7544, 1280263007) + wr_u32(p, 7548, 1380278084);
fn init_w_118(p:int) -> int = wr_u32(p, 7552, 606223698) + wr_u32(p, 7556, 543716136) + wr_u32(p, 7560, 1313416226) + wr_u32(p, 7564, 572531267) + wr_u32(p, 7568, 1448693028) + wr_u32(p, 7572, 1130319440) + wr_u32(p, 7576, 576278607) + wr_u32(p, 7580, 1461985824) + wr_u32(p, 7584, 793465423) + wr_u32(p, 7588, 1667200621) + wr_u32(p, 7592, 778333295) + wr_u32(p, 7596, 577137765) + wr_u32(p, 7600, 1663905056) + wr_u32(p, 7604, 1701340001) + wr_u32(p, 7608, 1919509549) + wr_u32(p, 7612, 1294213664);
fn init_w_119(p:int) -> int = wr_u32(p, 7616, 1313887833) + wr_u32(p, 7620, 1128350559) + wr_u32(p, 7624, 539116872) + wr_u32(p, 7628, 1701653805) + wr_u32(p, 7632, 1667854964) + wr_u32(p, 7636, 757932147) + wr_u32(p, 7640, 544236900) + wr_u32(p, 7644, 1229071394) + wr_u32(p, 7648, 1130320724) + wr_u32(p, 7652, 576278607) + wr_u32(p, 7656, 1915563296) + wr_u32(p, 7660, 1869178725) + wr_u32(p, 7664, 807433070) + wr_u32(p, 7668, 1932340512) + wr_u32(p, 7672, 1634492771) + wr_u32(p, 7676, 824210290);
fn init_w_120(p:int) -> int = wr_u32(p, 7680, 757932085) + wr_u32(p, 7684, 1818321779) + wr_u32(p, 7688, 1915581025) + wr_u32(p, 7692, 1819636581) + wr_u32(p, 7696, 1043472500) + wr_u32(p, 7700, 573124902) + wr_u32(p, 7704, 1599491338) + wr_u32(p, 7708, 1145851715) + wr_u32(p, 7712, 1095258975) + wr_u32(p, 7716, 673456701) + wr_u32(p, 7720, 1330783266) + wr_u32(p, 7724, 1147098191) + wr_u32(p, 7728, 1932481097) + wr_u32(p, 7732, 1751542885) + wr_u32(p, 7736, 762606447) + wr_u32(p, 7740, 1701999984);
fn init_w_121(p:int) -> int = wr_u32(p, 7744, 796092205) + wr_u32(p, 7748, 795765090) + wr_u32(p, 7752, 1700754279) + wr_u32(p, 7756, 1700755054) + wr_u32(p, 7760, 778265976) + wr_u32(p, 7764, 577137765) + wr_u32(p, 7768, 1378099744) + wr_u32(p, 7772, 1599360847) + wr_u32(p, 7776, 793921860) + wr_u32(p, 7780, 1769104243) + wr_u32(p, 7784, 796095600) + wr_u32(p, 7788, 1701999984) + wr_u32(p, 7792, 796092205) + wr_u32(p, 7796, 1918858087) + wr_u32(p, 7800, 1634036837) + wr_u32(p, 7804, 1935631731);
fn init_w_122(p:int) -> int = wr_u32(p, 7808, 778854757) + wr_u32(p, 7812, 577137765) + wr_u32(p, 7816, 1932340512) + wr_u32(p, 7820, 892494184) + wr_u32(p, 7824, 606216246) + wr_u32(p, 7828, 1263685463) + wr_u32(p, 7832, 1601596719) + wr_u32(p, 7836, 1684828003) + wr_u32(p, 7840, 1718379822) + wr_u32(p, 7844, 170010914) + wr_u32(p, 7848, 1130321485) + wr_u32(p, 7852, 1598311503) + wr_u32(p, 7856, 574444365) + wr_u32(p, 7860, 2019895332) + wr_u32(p, 7864, 1667330676) + wr_u32(p, 7868, 1701666676);
fn init_w_123(p:int) -> int = wr_u32(p, 7872, 1667854964) + wr_u32(p, 7876, 1294213664) + wr_u32(p, 7880, 1329815382) + wr_u32(p, 7884, 1163871308) + wr_u32(p, 7888, 539120210) + wr_u32(p, 7892, 1635020660) + wr_u32(p, 7896, 1936547692) + wr_u32(p, 7900, 1292509737) + wr_u32(p, 7904, 1096245078) + wr_u32(p, 7908, 1163873618) + wr_u32(p, 7912, 574444114) + wr_u32(p, 7916, 1752377380) + wr_u32(p, 7920, 1227104800) + wr_u32(p, 7924, 539116366) + wr_u32(p, 7928, 1498227746) + wr_u32(p, 7932, 1598967894);
fn init_w_124(p:int) -> int = wr_u32(p, 7936, 1498435395) + wr_u32(p, 7940, 606216226) + wr_u32(p, 7944, 1263685463) + wr_u32(p, 7948, 1601596719) + wr_u32(p, 7952, 1836212599) + wr_u32(p, 7956, 1718379822) + wr_u32(p, 7960, 757932066) + wr_u32(p, 7964, 1751343459) + wr_u32(p, 7968, 1768172901) + wr_u32(p, 7972, 606216306) + wr_u32(p, 7976, 1347836237) + wr_u32(p, 7980, 1094934350) + wr_u32(p, 7984, 574965827) + wr_u32(p, 7988, 1831677216) + wr_u32(p, 7992, 1769108581) + wr_u32(p, 7996, 757101411);
fn init_w_125(p:int) -> int = wr_u32(p, 8000, 1885692973) + wr_u32(p, 8004, 1109664288) + wr_u32(p, 8008, 1599296585) + wr_u32(p, 8012, 1498435395) + wr_u32(p, 8016, 757932066) + wr_u32(p, 8020, 1768383858) + wr_u32(p, 8024, 544435823) + wr_u32(p, 8028, 757932080) + wr_u32(p, 8032, 1818321779) + wr_u32(p, 8036, 544436833) + wr_u32(p, 8040, 757085489) + wr_u32(p, 8044, 1633907501) + wr_u32(p, 8048, 762470764) + wr_u32(p, 8052, 1970496882) + wr_u32(p, 8056, 840987756) + wr_u32(p, 8060, 691086910);
fn init_w_126(p:int) -> int = wr_u32(p, 8064, 1447889442) + wr_u32(p, 8068, 1380013919) + wr_u32(p, 8072, 1213423437) + wr_u32(p, 8076, 606223681) + wr_u32(p, 8080, 1378099752) + wr_u32(p, 8084, 1599360847) + wr_u32(p, 8088, 793921860) + wr_u32(p, 8092, 1718379891) + wr_u32(p, 8096, 1953722216) + wr_u32(p, 8100, 1920299053) + wr_u32(p, 8104, 1936141669) + wr_u32(p, 8108, 1852400175) + wr_u32(p, 8112, 1601398575) + wr_u32(p, 8116, 1601597029) + wr_u32(p, 8120, 1667594341) + wr_u32(p, 8124, 1718379822);
fn init_w_127(p:int) -> int = wr_u32(p, 8128, 606216226) + wr_u32(p, 8132, 1414483794) + wr_u32(p, 8136, 1380533343) + wr_u32(p, 8140, 1919120175) + wr_u32(p, 8144, 1937010793) + wr_u32(p, 8148, 1920299055) + wr_u32(p, 8152, 1936141669) + wr_u32(p, 8156, 1601398575) + wr_u32(p, 8160, 1701602674) + wr_u32(p, 8164, 1600484193) + wr_u32(p, 8168, 1818322291) + wr_u32(p, 8172, 1718379822) + wr_u32(p, 8176, 757932066) + wr_u32(p, 8180, 845244531) + wr_u32(p, 8184, 572536373) + wr_u32(p, 8188, 1380931364);
fn init_w_128(p:int) -> int = wr_u32(p, 8192, 1986867019) + wr_u32(p, 8196, 1918990175) + wr_u32(p, 8200, 1818570349) + wr_u32(p, 8204, 573121126) + wr_u32(p, 8208, 1599491338) + wr_u32(p, 8212, 1297236311) + wr_u32(p, 8216, 1028869471) + wr_u32(p, 8220, 1697129506) + wr_u32(p, 8224, 1634890872) + wr_u32(p, 8228, 1834972259) + wr_u32(p, 8232, 1769108581) + wr_u32(p, 8236, 606216291) + wr_u32(p, 8240, 1465865805) + wr_u32(p, 8244, 1598902849) + wr_u32(p, 8248, 575820357) + wr_u32(p, 8252, 1953461280);
fn init_w_129(p:int) -> int = wr_u32(p, 8256, 1834970209) + wr_u32(p, 8260, 170010995) + wr_u32(p, 8264, 606216283) + wr_u32(p, 8268, 1130321485) + wr_u32(p, 8272, 1598311503) + wr_u32(p, 8276, 574703699) + wr_u32(p, 8280, 572538144) + wr_u32(p, 8284, 1599491364) + wr_u32(p, 8288, 1297236311) + wr_u32(p, 8292, 1095258975) + wr_u32(p, 8296, 542973986) + wr_u32(p, 8300, 2065726588) + wr_u32(p, 8304, 1696604170) + wr_u32(p, 8308, 544172131) + wr_u32(p, 8312, 1599293218) + wr_u32(p, 8316, 1430540109);
fn init_w_130(p:int) -> int = wr_u32(p, 8320, 1599226188) + wr_u32(p, 8324, 1598246473) + wr_u32(p, 8328, 877867603) + wr_u32(p, 8332, 1229014589) + wr_u32(p, 8336, 1701978188) + wr_u32(p, 8340, 1852797793) + wr_u32(p, 8344, 1987669309) + wr_u32(p, 8348, 2002742896) + wr_u32(p, 8352, 1601008225) + wr_u32(p, 8356, 1600219251) + wr_u32(p, 8360, 1836280173) + wr_u32(p, 8364, 1751348321) + wr_u32(p, 8368, 641605666) + wr_u32(p, 8372, 538970674) + wr_u32(p, 8376, 1953069157) + wr_u32(p, 8380, 2097819936);
fn init_w_131(p:int) -> int = wr_u32(p, 8384, 1935762186) + wr_u32(p, 8388, 606216293) + wr_u32(p, 8392, 1465865805) + wr_u32(p, 8396, 1598902849) + wr_u32(p, 8400, 575820357) + wr_u32(p, 8404, 175008032) + wr_u32(p, 8408, 573186080) + wr_u32(p, 8412, 1600417645) + wr_u32(p, 8416, 1937073522) + wr_u32(p, 8420, 842884197) + wr_u32(p, 8424, 1830955554) + wr_u32(p, 8428, 1918854255) + wr_u32(p, 8432, 1769300581) + wr_u32(p, 8436, 809333868) + wr_u32(p, 8440, 1931618850) + wr_u32(p, 8444, 1229471025);
fn init_w_132(p:int) -> int = wr_u32(p, 8448, 706886228) + wr_u32(p, 8452, 1026716450) + wr_u32(p, 8456, 978602312) + wr_u32(p, 8460, 1931618850) + wr_u32(p, 8464, 1229471027) + wr_u32(p, 8468, 706886228) + wr_u32(p, 8472, 1026847522) + wr_u32(p, 8476, 978602312) + wr_u32(p, 8480, 1931618850) + wr_u32(p, 8484, 1229471029) + wr_u32(p, 8488, 706886228) + wr_u32(p, 8492, 993730601) + wr_u32(p, 8496, 706748426) + wr_u32(p, 8500, 1667571753) + wr_u32(p, 8504, 572551016) + wr_u32(p, 8508, 1298092871);
fn init_w_133(p:int) -> int = wr_u32(p, 8512, 1280656463) + wr_u32(p, 8516, 1230983745) + wr_u32(p, 8520, 1398752078) + wr_u32(p, 8524, 1026839346) + wr_u32(p, 8528, 1279869254) + wr_u32(p, 8532, 1634038304) + wr_u32(p, 8536, 1030647667) + wr_u32(p, 8540, 1886812525) + wr_u32(p, 8544, 1635213166) + wr_u32(p, 8548, 1700752754) + wr_u32(p, 8552, 1667592312) + wr_u32(p, 8556, 1600415092) + wr_u32(p, 8560, 544500072) + wr_u32(p, 8564, 1031040871) + wr_u32(p, 8568, 1599491364) + wr_u32(p, 8572, 1297236311);
fn init_w_134(p:int) -> int = wr_u32(p, 8576, 1381123423) + wr_u32(p, 8580, 641605666) + wr_u32(p, 8584, 1696611122) + wr_u32(p, 8588, 544500088) + wr_u32(p, 8592, 993730609) + wr_u32(p, 8596, 1634952458) + wr_u32(p, 8600, 1919945315) + wr_u32(p, 8604, 1718906473) + wr_u32(p, 8608, 1851533088) + wr_u32(p, 8612, 1931489071) + wr_u32(p, 8616, 1952868712) + wr_u32(p, 8620, 1769152564) + wr_u32(p, 8624, 1701603182) + wr_u32(p, 8628, 1885692973) + wr_u32(p, 8632, 1768187168) + wr_u32(p, 8636, 1700929652);
fn init_w_135(p:int) -> int = wr_u32(p, 8640, 1835557742) + wr_u32(p, 8644, 543912545) + wr_u32(p, 8648, 1802658157) + wr_u32(p, 8652, 1851552357) + wr_u32(p, 8656, 1044258855) + wr_u32(p, 8660, 1109664288) + wr_u32(p, 8664, 1599296585) + wr_u32(p, 8668, 1498435395) + wr_u32(p, 8672, 1447889442) + wr_u32(p, 8676, 1447971167) + wr_u32(p, 8680, 1381123423) + wr_u32(p, 8684, 673456701) + wr_u32(p, 8688, 572549235) + wr_u32(p, 8692, 1129204004) + wr_u32(p, 8696, 606216226) + wr_u32(p, 8700, 1347836237);
fn init_w_136(p:int) -> int = wr_u32(p, 8704, 1329815374) + wr_u32(p, 8708, 539122000) + wr_u32(p, 8712, 1331110946) + wr_u32(p, 8716, 1831816018) + wr_u32(p, 8720, 1852399478) + wr_u32(p, 8724, 1818570358) + wr_u32(p, 8728, 757080678) + wr_u32(p, 8732, 1667326765) + wr_u32(p, 8736, 1680696680) + wr_u32(p, 8740, 572551785) + wr_u32(p, 8744, 1448693028) + wr_u32(p, 8748, 1130319440) + wr_u32(p, 8752, 1162363713) + wr_u32(p, 8756, 757932066) + wr_u32(p, 8760, 1920230765) + wr_u32(p, 8764, 544433001);
fn init_w_137(p:int) -> int = wr_u32(p, 8768, 1701063981) + wr_u32(p, 8772, 606216304) + wr_u32(p, 8776, 1398032706) + wr_u32(p, 8780, 1347371871) + wr_u32(p, 8784, 757080665) + wr_u32(p, 8788, 1734701613) + wr_u32(p, 8792, 1936617321) + wr_u32(p, 8796, 757084192) + wr_u32(p, 8800, 1633907501) + wr_u32(p, 8804, 1936875884) + wr_u32(p, 8808, 540356896) + wr_u32(p, 8812, 1668492589) + wr_u32(p, 8816, 1918987361) + wr_u32(p, 8820, 1936028205) + wr_u32(p, 8824, 544500853) + wr_u32(p, 8828, 824589874);
fn init_w_138(p:int) -> int = wr_u32(p, 8832, 1292509737) + wr_u32(p, 8836, 1313431382) + wr_u32(p, 8840, 1213423446) + wr_u32(p, 8844, 606223681) + wr_u32(p, 8848, 1378099752) + wr_u32(p, 8852, 1599360847) + wr_u32(p, 8856, 793921860) + wr_u32(p, 8860, 1718379891) + wr_u32(p, 8864, 1953722216) + wr_u32(p, 8868, 1920299053) + wr_u32(p, 8872, 1936141669) + wr_u32(p, 8876, 1852400175) + wr_u32(p, 8880, 1601398575) + wr_u32(p, 8884, 1601597029) + wr_u32(p, 8888, 1667594341) + wr_u32(p, 8892, 1718379822);
fn init_w_139(p:int) -> int = wr_u32(p, 8896, 606216226) + wr_u32(p, 8900, 1414483794) + wr_u32(p, 8904, 1380533343) + wr_u32(p, 8908, 1919120175) + wr_u32(p, 8912, 1937010793) + wr_u32(p, 8916, 1920299055) + wr_u32(p, 8920, 1936141669) + wr_u32(p, 8924, 1601398575) + wr_u32(p, 8928, 1701602674) + wr_u32(p, 8932, 1600484193) + wr_u32(p, 8936, 1818322291) + wr_u32(p, 8940, 1718379822) + wr_u32(p, 8944, 757932066) + wr_u32(p, 8948, 845244531) + wr_u32(p, 8952, 572536373) + wr_u32(p, 8956, 1380931364);
fn init_w_140(p:int) -> int = wr_u32(p, 8960, 1986867019) + wr_u32(p, 8964, 1986947423) + wr_u32(p, 8968, 1718379822) + wr_u32(p, 8972, 170010914) + wr_u32(p, 8976, 1230984781) + wr_u32(p, 8980, 1298093646) + wr_u32(p, 8984, 606223699) + wr_u32(p, 8988, 1954047272) + wr_u32(p, 8992, 1952670066) + wr_u32(p, 8996, 1952804191) + wr_u32(p, 9000, 543385970) + wr_u32(p, 9004, 1447896098) + wr_u32(p, 9008, 1447971167) + wr_u32(p, 9012, 1381123423) + wr_u32(p, 9016, 1869881378) + wr_u32(p, 9020, 1600938356);
fn init_w_141(p:int) -> int = wr_u32(p, 9024, 573141869) + wr_u32(p, 9028, 1935762186) + wr_u32(p, 9032, 606216293) + wr_u32(p, 9036, 1230984781) + wr_u32(p, 9040, 1163875918) + wr_u32(p, 9044, 539120210) + wr_u32(p, 9048, 537554537) + wr_u32(p, 9052, 1830955552) + wr_u32(p, 9056, 1918854255) + wr_u32(p, 9060, 1702065509) + wr_u32(p, 9064, 573652324) + wr_u32(p, 9068, 1869423146) + wr_u32(p, 9072, 1701994340) + wr_u32(p, 9076, 1818850658) + wr_u32(p, 9080, 573652340) + wr_u32(p, 9084, 991963434);
fn init_w_142(p:int) -> int = wr_u32(p, 9088, 538970683) + wr_u32(p, 9092, 1696606506) + wr_u32(p, 9096, 544172131) + wr_u32(p, 9100, 1599293218) + wr_u32(p, 9104, 1430540109) + wr_u32(p, 9108, 1599226188) + wr_u32(p, 9112, 1598246473) + wr_u32(p, 9116, 877867603) + wr_u32(p, 9120, 1229014589) + wr_u32(p, 9124, 1701978188) + wr_u32(p, 9128, 1852797793) + wr_u32(p, 9132, 1987669309) + wr_u32(p, 9136, 1767861872) + wr_u32(p, 9140, 1700755054) + wr_u32(p, 9144, 1667592312) + wr_u32(p, 9148, 1600415092);
fn init_w_143(p:int) -> int = wr_u32(p, 9152, 1701994289) + wr_u32(p, 9156, 1684370293) + wr_u32(p, 9160, 1918841183) + wr_u32(p, 9164, 1769300581) + wr_u32(p, 9168, 1730180204) + wr_u32(p, 9172, 608007279) + wr_u32(p, 9176, 1230984781) + wr_u32(p, 9180, 1163875918) + wr_u32(p, 9184, 539120210) + wr_u32(p, 9188, 993142334) + wr_u32(p, 9192, 1769497888) + wr_u32(p, 9196, 540090484) + wr_u32(p, 9200, 1695169339) + wr_u32(p, 9204, 174285171) + wr_u32(p, 9208, 572549235) + wr_u32(p, 9212, 1129204004);
fn init_w_144(p:int) -> int = wr_u32(p, 9216, 606216226) + wr_u32(p, 9220, 1347836237) + wr_u32(p, 9224, 1329815374) + wr_u32(p, 9228, 539122000) + wr_u32(p, 9232, 1331110946) + wr_u32(p, 9236, 1831816018) + wr_u32(p, 9240, 1667653494) + wr_u32(p, 9244, 1718379822) + wr_u32(p, 9248, 757932066) + wr_u32(p, 9252, 1751343459) + wr_u32(p, 9256, 1768172901) + wr_u32(p, 9260, 606216306) + wr_u32(p, 9264, 1347836237) + wr_u32(p, 9268, 1094934350) + wr_u32(p, 9272, 574965827) + wr_u32(p, 9276, 1714236704);
fn init_w_145(p:int) -> int = wr_u32(p, 9280, 1701016175) + wr_u32(p, 9284, 1819239213) + wr_u32(p, 9288, 757932132) + wr_u32(p, 9292, 1920230765) + wr_u32(p, 9296, 544433001) + wr_u32(p, 9300, 1701063981) + wr_u32(p, 9304, 606216304) + wr_u32(p, 9308, 1398032706) + wr_u32(p, 9312, 1347371871) + wr_u32(p, 9316, 757080665) + wr_u32(p, 9320, 1734701613) + wr_u32(p, 9324, 1936617321) + wr_u32(p, 9328, 757084192) + wr_u32(p, 9332, 1633907501) + wr_u32(p, 9336, 1936875884) + wr_u32(p, 9340, 540356896);
fn init_w_146(p:int) -> int = wr_u32(p, 9344, 1668492589) + wr_u32(p, 9348, 1918987361) + wr_u32(p, 9352, 1936028205) + wr_u32(p, 9356, 544500853) + wr_u32(p, 9360, 1701064510) + wr_u32(p, 9364, 1970155382) + wr_u32(p, 9368, 840985708) + wr_u32(p, 9372, 170993214) + wr_u32(p, 9376, 1180653133) + wr_u32(p, 9380, 1213423427) + wr_u32(p, 9384, 606223681) + wr_u32(p, 9388, 1378099752) + wr_u32(p, 9392, 1599360847) + wr_u32(p, 9396, 793921860) + wr_u32(p, 9400, 1718379891) + wr_u32(p, 9404, 1953722216);
fn init_w_147(p:int) -> int = wr_u32(p, 9408, 1920299053) + wr_u32(p, 9412, 1936141669) + wr_u32(p, 9416, 1852400175) + wr_u32(p, 9420, 1601398575) + wr_u32(p, 9424, 1601597029) + wr_u32(p, 9428, 1667594341) + wr_u32(p, 9432, 1718379822) + wr_u32(p, 9436, 606216226) + wr_u32(p, 9440, 1414483794) + wr_u32(p, 9444, 1380533343) + wr_u32(p, 9448, 1919120175) + wr_u32(p, 9452, 1937010793) + wr_u32(p, 9456, 1920299055) + wr_u32(p, 9460, 1936141669) + wr_u32(p, 9464, 1601398575) + wr_u32(p, 9468, 1701602674);
fn init_w_148(p:int) -> int = wr_u32(p, 9472, 1600484193) + wr_u32(p, 9476, 1818322291) + wr_u32(p, 9480, 1718379822) + wr_u32(p, 9484, 757932066) + wr_u32(p, 9488, 845244531) + wr_u32(p, 9492, 572536373) + wr_u32(p, 9496, 1380931364) + wr_u32(p, 9500, 1986867019) + wr_u32(p, 9504, 778266207) + wr_u32(p, 9508, 577137765) + wr_u32(p, 9512, 1527390761) + wr_u32(p, 9516, 1294213664) + wr_u32(p, 9520, 1313431382) + wr_u32(p, 9524, 1213423446) + wr_u32(p, 9528, 1025516097) + wr_u32(p, 9532, 1294213664);
fn init_w_149(p:int) -> int = wr_u32(p, 9536, 1128685398) + wr_u32(p, 9540, 1095258975) + wr_u32(p, 9544, 542973986) + wr_u32(p, 9548, 2065726588) + wr_u32(p, 9552, 1696604170) + wr_u32(p, 9556, 544172131) + wr_u32(p, 9560, 1599293218) + wr_u32(p, 9564, 1430540109) + wr_u32(p, 9568, 1599226188) + wr_u32(p, 9572, 1598246473) + wr_u32(p, 9576, 877867603) + wr_u32(p, 9580, 1229014589) + wr_u32(p, 9584, 1701978188) + wr_u32(p, 9588, 1852797793) + wr_u32(p, 9592, 1987669309) + wr_u32(p, 9596, 1767861872);
fn init_w_150(p:int) -> int = wr_u32(p, 9600, 1985967726) + wr_u32(p, 9604, 1868980083) + wr_u32(p, 9608, 1600480114) + wr_u32(p, 9612, 1684828003) + wr_u32(p, 9616, 1936289119) + wr_u32(p, 9620, 1668571501) + wr_u32(p, 9624, 1042293352) + wr_u32(p, 9628, 537539110) + wr_u32(p, 9632, 1769497888) + wr_u32(p, 9636, 170991732) + wr_u32(p, 9640, 1667566205) + wr_u32(p, 9644, 572551016) + wr_u32(p, 9648, 1298092871) + wr_u32(p, 9652, 1280656463) + wr_u32(p, 9656, 1230983745) + wr_u32(p, 9660, 1398752078);
fn init_w_151(p:int) -> int = wr_u32(p, 9664, 1026839346) + wr_u32(p, 9668, 1397965136) + wr_u32(p, 9672, 1819239200) + wr_u32(p, 9676, 1936547684) + wr_u32(p, 9680, 1329800253) + wr_u32(p, 9684, 1298089036) + wr_u32(p, 9688, 1635197011) + wr_u32(p, 9692, 1834970482) + wr_u32(p, 9696, 1461992819) + wr_u32(p, 9700, 1598902849) + wr_u32(p, 9704, 1763726157) + wr_u32(p, 9708, 1834972782) + wr_u32(p, 9712, 1227111795) + wr_u32(p, 9716, 1298093646) + wr_u32(p, 9720, 2037588051) + wr_u32(p, 9724, 1701994349);
fn init_w_152(p:int) -> int = wr_u32(p, 9728, 1030058869) + wr_u32(p, 9732, 540225330) + wr_u32(p, 9736, 1886812525) + wr_u32(p, 9740, 1868783470) + wr_u32(p, 9744, 1834968172) + wr_u32(p, 9748, 1294220659) + wr_u32(p, 9752, 1329815382) + wr_u32(p, 9756, 1298089036) + wr_u32(p, 9760, 2037194835) + wr_u32(p, 9764, 1601073270) + wr_u32(p, 9768, 1836212599) + wr_u32(p, 9772, 1030974815) + wr_u32(p, 9776, 1599491364) + wr_u32(p, 9780, 1297236311) + wr_u32(p, 9784, 542330207) + wr_u32(p, 9788, 1886812525);
fn init_w_153(p:int) -> int = wr_u32(p, 9792, 1852399470) + wr_u32(p, 9796, 1936547702) + wr_u32(p, 9800, 1447896125) + wr_u32(p, 9804, 1447971167) + wr_u32(p, 9808, 542330207) + wr_u32(p, 9812, 1886812525) + wr_u32(p, 9816, 2037604206) + wr_u32(p, 9820, 1701994349) + wr_u32(p, 9824, 1030058869) + wr_u32(p, 9828, 540159793) + wr_u32(p, 9832, 1600219251) + wr_u32(p, 9836, 1668571501) + wr_u32(p, 9840, 540097896) + wr_u32(p, 9844, 1869768058) + wr_u32(p, 9848, 1685024351) + wr_u32(p, 9852, 540097893);
fn init_w_154(p:int) -> int = wr_u32(p, 9856, 1684828003) + wr_u32(p, 9860, 1029926239) + wr_u32(p, 9864, 1280262948) + wr_u32(p, 9868, 1129144132) + wr_u32(p, 9872, 1986947360) + wr_u32(p, 9876, 1029926239) + wr_u32(p, 9880, 1447971108) + wr_u32(p, 9884, 574836063) + wr_u32(p, 9888, 1397161994) + wr_u32(p, 9892, 1146047839) + wr_u32(p, 9896, 1380011093) + wr_u32(p, 9900, 1129204063) + wr_u32(p, 9904, 1395807071) + wr_u32(p, 9908, 1095777588) + wr_u32(p, 9912, 1191203667) + wr_u32(p, 9916, 1330470739);
fn init_w_155(p:int) -> int = wr_u32(p, 9920, 1095521604) + wr_u32(p, 9924, 1313431378) + wr_u32(p, 9928, 844324675) + wr_u32(p, 9932, 1178416211) + wr_u32(p, 9936, 172771649) + wr_u32(p, 9940, 0);
fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p) + init_w_95(p);
fn init_g_6(p:int) -> int = init_w_96(p) + init_w_97(p) + init_w_98(p) + init_w_99(p) + init_w_100(p) + init_w_101(p) + init_w_102(p) + init_w_103(p) + init_w_104(p) + init_w_105(p) + init_w_106(p) + init_w_107(p) + init_w_108(p) + init_w_109(p) + init_w_110(p) + init_w_111(p);
fn init_g_7(p:int) -> int = init_w_112(p) + init_w_113(p) + init_w_114(p) + init_w_115(p) + init_w_116(p) + init_w_117(p) + init_w_118(p) + init_w_119(p) + init_w_120(p) + init_w_121(p) + init_w_122(p) + init_w_123(p) + init_w_124(p) + init_w_125(p) + init_w_126(p) + init_w_127(p);
fn init_g_8(p:int) -> int = init_w_128(p) + init_w_129(p) + init_w_130(p) + init_w_131(p) + init_w_132(p) + init_w_133(p) + init_w_134(p) + init_w_135(p) + init_w_136(p) + init_w_137(p) + init_w_138(p) + init_w_139(p) + init_w_140(p) + init_w_141(p) + init_w_142(p) + init_w_143(p);
fn init_g_9(p:int) -> int = init_w_144(p) + init_w_145(p) + init_w_146(p) + init_w_147(p) + init_w_148(p) + init_w_149(p) + init_w_150(p) + init_w_151(p) + init_w_152(p) + init_w_153(p) + init_w_154(p) + init_w_155(p);
fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p) + init_g_6(p) + init_g_7(p) + init_g_8(p) + init_g_9(p);
fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let ctx = mem + 16384 + ip * 0 in
  let st = mem + 20480 in
  let pfd = mem + 24576 in
  let wstat = mem + 24608 in
  let argv = mem + 24640 in
  let envp = mem + 24768 in
  let out_b = mem + 32768 in
  let uc = wr_u64(ctx, 0, pool) + wr_u64(ctx, 8, st) + wr_u64(ctx, 16, pfd) + wr_u64(ctx, 24, wstat) + wr_u64(ctx, 32, argv) + wr_u64(ctx, 40, envp) + wr_u64(ctx, 48, out_b) + wr_u64(ctx, 56, 65536) in
  let ue = wr_u64(envp, 0, pool + 13) + wr_u64(envp, 8, 0) in
  let rc = run_sh(ctx + (uc + ue) * 0, pool + 79) in
  let ok = has_tok(ctx, pool + 9890, 24) in
  let nout = rd_u64(ctx, 96) in
  rc != 0 || ok < 0 ? fail_msg(pool + 9915 + (rc + ok + nout) * 0, 1) :
  let w = sys_write(1, out_b + (rc + ok) * 0, nout) in
  sys_exit(0 + w * 0);
