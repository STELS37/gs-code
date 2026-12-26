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
// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc :
  (buf_byte(p, i) == 0 ? i : acc);

fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, 0 - 1, p) in
  r < 0 ? 4096 : r;

effect(mmap) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = k_get_u64_le(st, 0) in
  let hlen = k_get_u64_le(st, 8) in
  let ndl = k_get_u64_le(st, 16) in
  let nlen = k_get_u64_le(st, 24) in
  let off = k_get_u64_le(st, 32) in
  let pos = k_get_u64_le(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = k_put_u64_le(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, pos + 1) in
    acc + u * 0
  );

effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) + k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = cstr_len(s) in
  sys_write(fd, s, n);

effect(fs_ro, mmap) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = k_get_u64_le(st, 8) in
  let dst = k_get_u64_le(st, 16) in
  let cap = k_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

effect(mmap) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, fd) + k_put_u64_le(st, 16, dst) + k_put_u64_le(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

effect(proc, fs_ro, mmap) fn run_ctx(ctx:int) -> int =
  let st = k_get_u64_le(ctx, 8) in
  let pfd = k_get_u64_le(ctx, 16) in
  let wstat = k_get_u64_le(ctx, 24) in
  let argv = k_get_u64_le(ctx, 32) in
  let envp = k_get_u64_le(ctx, 40) in
  let out_b = k_get_u64_le(ctx, 48) in
  let out_cap = k_get_u64_le(ctx, 56) in
  let argv0 = k_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = k_get_u32_le(pfd + r0 * 0, 0) in
  let pw = k_get_u32_le(pfd + r0 * 0, 4) in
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
    let raw_st = k_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = k_put_u64_le(ctx, 96, n) + k_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

effect(fs_rw, mem) fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

effect(mmap) fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(k_get_u64_le(ctx, 48), k_get_u64_le(ctx, 96), tok, tlen, k_get_u64_le(ctx, 8) + 64);

effect(fs_ro, proc, mmap) fn run_sh(ctx:int, cmd:int) -> int =
  let pool = k_get_u64_le(ctx, 0) in
  let argv = k_get_u64_le(ctx, 32) in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 10) + k_put_u64_le(argv, 16, cmd) + k_put_u64_le(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
effect(mmap) fn init_w_0(p:int) -> int = k_put_u32_le(p, 0, 1852400175) + k_put_u32_le(p, 4, 1935761967) + k_put_u32_le(p, 8, 1663893608) + k_put_u32_le(p, 12, 1413566464) + k_put_u32_le(p, 16, 1966030152) + k_put_u32_le(p, 20, 1815048819) + k_put_u32_le(p, 24, 1818321775) + k_put_u32_le(p, 28, 1768059695) + k_put_u32_le(p, 32, 1966029422) + k_put_u32_le(p, 36, 1815048819) + k_put_u32_le(p, 40, 1818321775) + k_put_u32_le(p, 44, 1852400175) + k_put_u32_le(p, 48, 1937059642) + k_put_u32_le(p, 52, 1651715954) + k_put_u32_le(p, 56, 792358505) + k_put_u32_le(p, 60, 796029813);
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 980314466) + k_put_u32_le(p, 68, 1768059695) + k_put_u32_le(p, 72, 1647262318) + k_put_u32_le(p, 76, 1929408105) + k_put_u32_le(p, 80, 757101669) + k_put_u32_le(p, 84, 1702240301) + k_put_u32_le(p, 88, 2036754802) + k_put_u32_le(p, 92, 1952805642) + k_put_u32_le(p, 96, 1969564960) + k_put_u32_le(p, 100, 1380143882) + k_put_u32_le(p, 104, 1599361097) + k_put_u32_le(p, 108, 1028802884) + k_put_u32_le(p, 112, 1920151330) + k_put_u32_le(p, 116, 1919954806) + k_put_u32_le(p, 120, 1667590767) + k_put_u32_le(p, 124, 1731162996);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 1868770675) + k_put_u32_le(p, 132, 1932485988) + k_put_u32_le(p, 136, 1885958755) + k_put_u32_le(p, 140, 170029940) + k_put_u32_le(p, 144, 1414483794) + k_put_u32_le(p, 148, 1380533343) + k_put_u32_le(p, 152, 1932468797) + k_put_u32_le(p, 156, 1882158706) + k_put_u32_le(p, 160, 1701474162) + k_put_u32_le(p, 164, 796095587) + k_put_u32_le(p, 168, 1663923047) + k_put_u32_le(p, 172, 577070191) + k_put_u32_le(p, 176, 1396785930) + k_put_u32_le(p, 180, 1378099773) + k_put_u32_le(p, 184, 1599360847) + k_put_u32_le(p, 188, 793921860);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 1819242356) + k_put_u32_le(p, 196, 1936142195) + k_put_u32_le(p, 200, 1836675885) + k_put_u32_le(p, 204, 762081122) + k_put_u32_le(p, 208, 1919906931) + k_put_u32_le(p, 212, 1936142181) + k_put_u32_le(p, 216, 1836675935) + k_put_u32_le(p, 220, 1919906931) + k_put_u32_le(p, 224, 1633902437) + k_put_u32_le(p, 228, 1818570355) + k_put_u32_le(p, 232, 1141514854) + k_put_u32_le(p, 236, 1163282770) + k_put_u32_le(p, 240, 606223698) + k_put_u32_le(p, 244, 1414483794) + k_put_u32_le(p, 248, 1380533343) + k_put_u32_le(p, 252, 1818587951);
effect(mmap) fn init_w_4(p:int) -> int = k_put_u32_le(p, 256, 1936681062) + k_put_u32_le(p, 260, 1970285940) + k_put_u32_le(p, 264, 1731028338) + k_put_u32_le(p, 268, 1768042355) + k_put_u32_le(p, 272, 1936142190) + k_put_u32_le(p, 276, 1769104479) + k_put_u32_le(p, 280, 1601332598) + k_put_u32_le(p, 284, 1697526640) + k_put_u32_le(p, 288, 170026604) + k_put_u32_le(p, 292, 1229865293) + k_put_u32_le(p, 296, 1414743366) + k_put_u32_le(p, 300, 1378099773) + k_put_u32_le(p, 304, 1599360847) + k_put_u32_le(p, 308, 793921860) + k_put_u32_le(p, 312, 795112563) + k_put_u32_le(p, 316, 1768841581);
effect(mmap) fn init_w_5(p:int) -> int = k_put_u32_le(p, 320, 1953719654) + k_put_u32_le(p, 324, 1987277870) + k_put_u32_le(p, 328, 1430391330) + k_put_u32_le(p, 332, 1598311497) + k_put_u32_le(p, 336, 574441555) + k_put_u32_le(p, 340, 1380143908) + k_put_u32_le(p, 344, 1599361097) + k_put_u32_le(p, 348, 793921860) + k_put_u32_le(p, 352, 1647145831) + k_put_u32_le(p, 356, 1684826485) + k_put_u32_le(p, 360, 577270574) + k_put_u32_le(p, 364, 757095178) + k_put_u32_le(p, 368, 606216312) + k_put_u32_le(p, 372, 575881539) + k_put_u32_le(p, 376, 2082495776) + k_put_u32_le(p, 380, 544940156);
effect(mmap) fn init_w_6(p:int) -> int = k_put_u32_le(p, 384, 1869112165) + k_put_u32_le(p, 388, 1397170720) + k_put_u32_le(p, 392, 1297699679) + k_put_u32_le(p, 396, 1380930643) + k_put_u32_le(p, 400, 1430413125) + k_put_u32_le(p, 404, 1027886153) + k_put_u32_le(p, 408, 1279869254) + k_put_u32_le(p, 412, 1936289056) + k_put_u32_le(p, 416, 1735289203) + k_put_u32_le(p, 420, 1935762271) + k_put_u32_le(p, 424, 1094919229) + k_put_u32_le(p, 428, 1042293331) + k_put_u32_le(p, 432, 540750374) + k_put_u32_le(p, 436, 1953069157) + k_put_u32_le(p, 440, 540750112) + k_put_u32_le(p, 444, 542837373);
effect(mmap) fn init_w_7(p:int) -> int = k_put_u32_le(p, 448, 572553261) + k_put_u32_le(p, 452, 1230128164) + k_put_u32_le(p, 456, 575817046) + k_put_u32_le(p, 460, 2082495776) + k_put_u32_le(p, 464, 544940156) + k_put_u32_le(p, 468, 1869112165) + k_put_u32_le(p, 472, 1397170720) + k_put_u32_le(p, 476, 1297699679) + k_put_u32_le(p, 480, 1380930643) + k_put_u32_le(p, 484, 1430413125) + k_put_u32_le(p, 488, 1027886153) + k_put_u32_le(p, 492, 1279869254) + k_put_u32_le(p, 496, 1936289056) + k_put_u32_le(p, 500, 1735289203) + k_put_u32_le(p, 504, 1769104479) + k_put_u32_le(p, 508, 1030907254);
effect(mmap) fn init_w_8(p:int) -> int = k_put_u32_le(p, 512, 1230128164) + k_put_u32_le(p, 516, 575817046) + k_put_u32_le(p, 520, 841367072) + k_put_u32_le(p, 524, 2019893307) + k_put_u32_le(p, 528, 824210537) + k_put_u32_le(p, 532, 175972411) + k_put_u32_le(p, 536, 1601010035) + k_put_u32_le(p, 540, 679044459) + k_put_u32_le(p, 544, 175841321) + k_put_u32_le(p, 548, 574450527) + k_put_u32_le(p, 552, 590445348) + k_put_u32_le(p, 556, 992116015) + k_put_u32_le(p, 560, 1030446880) + k_put_u32_le(p, 564, 1601905698) + k_put_u32_le(p, 568, 1731077483) + k_put_u32_le(p, 572, 992116083);
effect(mmap) fn init_w_9(p:int) -> int = k_put_u32_le(p, 576, 1970233120) + k_put_u32_le(p, 580, 572669300) + k_put_u32_le(p, 584, 1752637499) + k_put_u32_le(p, 588, 543517801) + k_put_u32_le(p, 592, 1679833914) + k_put_u32_le(p, 596, 1633886319) + k_put_u32_le(p, 600, 572548467) + k_put_u32_le(p, 604, 577462052) + k_put_u32_le(p, 608, 544106784) + k_put_u32_le(p, 612, 539635498) + k_put_u32_le(p, 616, 1868505129) + k_put_u32_le(p, 620, 574452853) + k_put_u32_le(p, 624, 1868528420) + k_put_u32_le(p, 628, 612201589) + k_put_u32_le(p, 632, 627793787) + k_put_u32_le(p, 636, 2099916581);
effect(mmap) fn init_w_10(p:int) -> int = k_put_u32_le(p, 640, 992108383) + k_put_u32_le(p, 644, 1030446880) + k_put_u32_le(p, 648, 1601905698) + k_put_u32_le(p, 652, 791290731) + k_put_u32_le(p, 656, 991961725) + k_put_u32_le(p, 660, 539631675) + k_put_u32_le(p, 664, 1868505129) + k_put_u32_le(p, 668, 574452853) + k_put_u32_le(p, 672, 1868528420) + k_put_u32_le(p, 676, 612201589) + k_put_u32_le(p, 680, 2104188795) + k_put_u32_le(p, 684, 1646279458) + k_put_u32_le(p, 688, 1801545074) + k_put_u32_le(p, 692, 540752672) + k_put_u32_le(p, 696, 1667330917) + k_put_u32_le(p, 700, 1868832827);
effect(mmap) fn init_w_11(p:int) -> int = k_put_u32_le(p, 704, 540763502) + k_put_u32_le(p, 708, 1852404336) + k_put_u32_le(p, 712, 656434804) + k_put_u32_le(p, 716, 539456293) + k_put_u32_le(p, 720, 1868506146) + k_put_u32_le(p, 724, 170030197) + k_put_u32_le(p, 728, 2037582461) + k_put_u32_le(p, 732, 1701535597) + k_put_u32_le(p, 736, 1919311737) + k_put_u32_le(p, 740, 1885302127) + k_put_u32_le(p, 744, 677934177) + k_put_u32_le(p, 748, 175841321) + k_put_u32_le(p, 752, 574451807) + k_put_u32_le(p, 756, 170012964) + k_put_u32_le(p, 760, 1818587743) + k_put_u32_le(p, 764, 2065965629);
effect(mmap) fn init_w_12(p:int) -> int = k_put_u32_le(p, 768, 606302303) + k_put_u32_le(p, 772, 1414483794) + k_put_u32_le(p, 776, 1380533343) + k_put_u32_le(p, 780, 170032431) + k_put_u32_le(p, 784, 1685024095) + k_put_u32_le(p, 788, 170009149) + k_put_u32_le(p, 792, 1528850025) + k_put_u32_le(p, 796, 543567136) + k_put_u32_le(p, 800, 1095574562) + k_put_u32_le(p, 804, 1162234190) + k_put_u32_le(p, 808, 539120723) + k_put_u32_le(p, 812, 1948269405) + k_put_u32_le(p, 816, 175007080) + k_put_u32_le(p, 820, 1650553951) + k_put_u32_le(p, 824, 673456701) + k_put_u32_le(p, 828, 1852404336);
effect(mmap) fn init_w_13(p:int) -> int = k_put_u32_le(p, 832, 656434804) + k_put_u32_le(p, 836, 690451548) + k_put_u32_le(p, 840, 1752631842) + k_put_u32_le(p, 844, 543517801) + k_put_u32_le(p, 848, 1028867657) + k_put_u32_le(p, 852, 1952392226) + k_put_u32_le(p, 856, 539124321) + k_put_u32_le(p, 860, 1684104562) + k_put_u32_le(p, 864, 544353568) + k_put_u32_le(p, 868, 1595960671) + k_put_u32_le(p, 872, 1918836850) + k_put_u32_le(p, 876, 544502629) + k_put_u32_le(p, 880, 1528855676) + k_put_u32_le(p, 884, 544091424) + k_put_u32_le(p, 888, 1834951714) + k_put_u32_le(p, 892, 995958818);
effect(mmap) fn init_w_14(p:int) -> int = k_put_u32_le(p, 896, 175072288) + k_put_u32_le(p, 900, 1528850025) + k_put_u32_le(p, 904, 1596203552) + k_put_u32_le(p, 908, 1025516146) + k_put_u32_le(p, 912, 1596203552) + k_put_u32_le(p, 916, 577529202) + k_put_u32_le(p, 920, 540761376) + k_put_u32_le(p, 924, 1852139636) + k_put_u32_le(p, 928, 1869438730) + k_put_u32_le(p, 932, 606223716) + k_put_u32_le(p, 936, 170028383) + k_put_u32_le(p, 940, 1634038370) + k_put_u32_le(p, 944, 1768295019) + k_put_u32_le(p, 948, 1852793866) + k_put_u32_le(p, 952, 540811365) + k_put_u32_le(p, 956, 1095574562);
effect(mmap) fn init_w_15(p:int) -> int = k_put_u32_le(p, 960, 1162234190) + k_put_u32_le(p, 964, 170021971) + k_put_u32_le(p, 968, 1762290022) + k_put_u32_le(p, 972, 542842982) + k_put_u32_le(p, 976, 572550701) + k_put_u32_le(p, 980, 1869438756) + k_put_u32_le(p, 984, 1562387044) + k_put_u32_le(p, 988, 1752440891) + k_put_u32_le(p, 992, 1930063461) + k_put_u32_le(p, 996, 1801416057) + k_put_u32_le(p, 1000, 572553573) + k_put_u32_le(p, 1004, 1869438756) + k_put_u32_le(p, 1008, 1695162980) + k_put_u32_le(p, 1012, 174420844) + k_put_u32_le(p, 1016, 1601010035) + k_put_u32_le(p, 1020, 544826731);
effect(mmap) fn init_w_16(p:int) -> int = k_put_u32_le(p, 1024, 1885283362) + k_put_u32_le(p, 1028, 1768294946) + k_put_u32_le(p, 1032, 1661631754) + k_put_u32_le(p, 1036, 1767859309) + k_put_u32_le(p, 1040, 678717806) + k_put_u32_le(p, 1044, 175841321) + k_put_u32_le(p, 1048, 606216283) + k_put_u32_le(p, 1052, 757080611) + k_put_u32_le(p, 1056, 824209765) + k_put_u32_le(p, 1060, 2082495776) + k_put_u32_le(p, 1064, 544940156) + k_put_u32_le(p, 1068, 1869112165) + k_put_u32_le(p, 1072, 1934959136) + k_put_u32_le(p, 1076, 979724129) + k_put_u32_le(p, 1080, 540025888) + k_put_u32_le(p, 1084, 1953066601);
effect(mmap) fn init_w_17(p:int) -> int = k_put_u32_le(p, 1088, 1953709088) + k_put_u32_le(p, 1092, 1600483951) + k_put_u32_le(p, 1096, 1047685476) + k_put_u32_le(p, 1100, 641605666) + k_put_u32_le(p, 1104, 1696611122) + k_put_u32_le(p, 1108, 544500088) + k_put_u32_le(p, 1112, 2099264306) + k_put_u32_le(p, 1116, 1126441482) + k_put_u32_le(p, 1120, 539120449) + k_put_u32_le(p, 1124, 1953066601) + k_put_u32_le(p, 1128, 824451616) + k_put_u32_le(p, 1132, 175966754) + k_put_u32_le(p, 1136, 1600417123) + k_put_u32_le(p, 1140, 1701277289) + k_put_u32_le(p, 1144, 1935635571) + k_put_u32_le(p, 1148, 690513012);
effect(mmap) fn init_w_18(p:int) -> int = k_put_u32_le(p, 1152, 1527413536) + k_put_u32_le(p, 1156, 589570592) + k_put_u32_le(p, 1160, 1697456162) + k_put_u32_le(p, 1164, 540090481) + k_put_u32_le(p, 1168, 2088509533) + k_put_u32_le(p, 1172, 1696627488) + k_put_u32_le(p, 1176, 544172131) + k_put_u32_le(p, 1180, 1634948386) + k_put_u32_le(p, 1184, 540697959) + k_put_u32_le(p, 1188, 1763717156) + k_put_u32_le(p, 1192, 1936025454) + k_put_u32_le(p, 1196, 1953705332) + k_put_u32_le(p, 1200, 1933320292) + k_put_u32_le(p, 1204, 1701998452) + k_put_u32_le(p, 1208, 1919509599) + k_put_u32_le(p, 1212, 1042293310);
effect(mmap) fn init_w_19(p:int) -> int = k_put_u32_le(p, 1216, 540750374) + k_put_u32_le(p, 1220, 1953069157) + k_put_u32_le(p, 1224, 540750368) + k_put_u32_le(p, 1228, 1414728317) + k_put_u32_le(p, 1232, 1027953231) + k_put_u32_le(p, 1236, 573645858) + k_put_u32_le(p, 1240, 757095178) + k_put_u32_le(p, 1244, 606216294) + k_put_u32_le(p, 1248, 1229865293) + k_put_u32_le(p, 1252, 1414743366) + k_put_u32_le(p, 1256, 542973986) + k_put_u32_le(p, 1260, 2065726588) + k_put_u32_le(p, 1264, 1751344416) + k_put_u32_le(p, 1268, 1193418863) + k_put_u32_le(p, 1272, 1498636115) + k_put_u32_le(p, 1276, 1330926413);
effect(mmap) fn init_w_20(p:int) -> int = k_put_u32_le(p, 1280, 1113539922) + k_put_u32_le(p, 1284, 1145850197) + k_put_u32_le(p, 1288, 1229014589) + k_put_u32_le(p, 1292, 1768759372) + k_put_u32_le(p, 1296, 1852404595) + k_put_u32_le(p, 1300, 1634557799) + k_put_u32_le(p, 1304, 1701210478) + k_put_u32_le(p, 1308, 608007283) + k_put_u32_le(p, 1312, 1229865293) + k_put_u32_le(p, 1316, 1414743366) + k_put_u32_le(p, 1320, 641605666) + k_put_u32_le(p, 1324, 1696611122) + k_put_u32_le(p, 1328, 544500088) + k_put_u32_le(p, 1332, 2099264305) + k_put_u32_le(p, 1336, 1126441482) + k_put_u32_le(p, 1340, 539120449);
effect(mmap) fn init_w_21(p:int) -> int = k_put_u32_le(p, 1344, 1953066601) + k_put_u32_le(p, 1348, 1394876960) + k_put_u32_le(p, 1352, 1163022164) + k_put_u32_le(p, 1356, 792600610) + k_put_u32_le(p, 1360, 796288356) + k_put_u32_le(p, 1364, 1819047278) + k_put_u32_le(p, 1368, 1414415114) + k_put_u32_le(p, 1372, 1997156413) + k_put_u32_le(p, 1376, 1701603688) + k_put_u32_le(p, 1380, 1397115168) + k_put_u32_le(p, 1384, 673456701) + k_put_u32_le(p, 1388, 1852404336) + k_put_u32_le(p, 1392, 656434804) + k_put_u32_le(p, 1396, 690451548) + k_put_u32_le(p, 1400, 1701978146) + k_put_u32_le(p, 1404, 757097569);
effect(mmap) fn init_w_22(p:int) -> int = k_put_u32_le(p, 1408, 1869422706) + k_put_u32_le(p, 1412, 1701978212) + k_put_u32_le(p, 1416, 1918836844) + k_put_u32_le(p, 1420, 997487461) + k_put_u32_le(p, 1424, 175072288) + k_put_u32_le(p, 1428, 1702060387) + k_put_u32_le(p, 1432, 1831084576) + k_put_u32_le(p, 1436, 539124847) + k_put_u32_le(p, 1440, 571108969) + k_put_u32_le(p, 1444, 593263650) + k_put_u32_le(p, 1448, 1663052074) + k_put_u32_le(p, 1452, 1769238127) + k_put_u32_le(p, 1456, 543520110) + k_put_u32_le(p, 1460, 1695169339) + k_put_u32_le(p, 1464, 174285171) + k_put_u32_le(p, 1468, 1027822163);
effect(mmap) fn init_w_23(p:int) -> int = k_put_u32_le(p, 1472, 1330783266) + k_put_u32_le(p, 1476, 1147098191) + k_put_u32_le(p, 1480, 607081033) + k_put_u32_le(p, 1484, 577529202) + k_put_u32_le(p, 1488, 757095178) + k_put_u32_le(p, 1492, 606216294) + k_put_u32_le(p, 1496, 574837331) + k_put_u32_le(p, 1500, 2082495776) + k_put_u32_le(p, 1504, 544940156) + k_put_u32_le(p, 1508, 1869112165) + k_put_u32_le(p, 1512, 1397170720) + k_put_u32_le(p, 1516, 1297699679) + k_put_u32_le(p, 1520, 1380930643) + k_put_u32_le(p, 1524, 1430413125) + k_put_u32_le(p, 1528, 1027886153) + k_put_u32_le(p, 1532, 1279869254);
effect(mmap) fn init_w_24(p:int) -> int = k_put_u32_le(p, 1536, 1936289056) + k_put_u32_le(p, 1540, 1735289203) + k_put_u32_le(p, 1544, 1668445023) + k_put_u32_le(p, 1548, 1381180477) + k_put_u32_le(p, 1552, 1042293315) + k_put_u32_le(p, 1556, 540750374) + k_put_u32_le(p, 1560, 1953069157) + k_put_u32_le(p, 1564, 540750112) + k_put_u32_le(p, 1568, 1162545789) + k_put_u32_le(p, 1572, 606223705) + k_put_u32_le(p, 1576, 1836675880) + k_put_u32_le(p, 1580, 2036689759) + k_put_u32_le(p, 1584, 1831084576) + k_put_u32_le(p, 1588, 690119791) + k_put_u32_le(p, 1592, 606210594) + k_put_u32_le(p, 1596, 575881539);
effect(mmap) fn init_w_25(p:int) -> int = k_put_u32_le(p, 1600, 1953853472) + k_put_u32_le(p, 1604, 1394876960) + k_put_u32_le(p, 1608, 1163022164) + k_put_u32_le(p, 1612, 606216226) + k_put_u32_le(p, 1616, 576275787) + k_put_u32_le(p, 1620, 1394876960) + k_put_u32_le(p, 1624, 539116370) + k_put_u32_le(p, 1628, 1936338221) + k_put_u32_le(p, 1632, 1042312815) + k_put_u32_le(p, 1636, 1986356271) + k_put_u32_le(p, 1640, 1819635247) + k_put_u32_le(p, 1644, 1313016428) + k_put_u32_le(p, 1648, 673463636) + k_put_u32_le(p, 1652, 1414415144) + k_put_u32_le(p, 1656, 824191776) + k_put_u32_le(p, 1660, 1678387497);
effect(mmap) fn init_w_26(p:int) -> int = k_put_u32_le(p, 1664, 543518319) + k_put_u32_le(p, 1668, 606216252) + k_put_u32_le(p, 1672, 1229865293) + k_put_u32_le(p, 1676, 1414743366) + k_put_u32_le(p, 1680, 1145637410) + k_put_u32_le(p, 1684, 606223704) + k_put_u32_le(p, 1688, 1126441512) + k_put_u32_le(p, 1692, 539120449) + k_put_u32_le(p, 1696, 1701080681) + k_put_u32_le(p, 1700, 606216312) + k_put_u32_le(p, 1704, 1380930643) + k_put_u32_le(p, 1708, 573121093) + k_put_u32_le(p, 1712, 1751344394) + k_put_u32_le(p, 1716, 1193418863) + k_put_u32_le(p, 1720, 1498636115) + k_put_u32_le(p, 1724, 1330926413);
effect(mmap) fn init_w_27(p:int) -> int = k_put_u32_le(p, 1728, 1230980434) + k_put_u32_le(p, 1732, 1397049166) + k_put_u32_le(p, 1736, 1414750036) + k_put_u32_le(p, 1740, 1095777604) + k_put_u32_le(p, 1744, 1830835027) + k_put_u32_le(p, 1748, 1819632751) + k_put_u32_le(p, 1752, 608007013) + k_put_u32_le(p, 1756, 542395971) + k_put_u32_le(p, 1760, 1480870180) + k_put_u32_le(p, 1764, 175966754) + k_put_u32_le(p, 1768, 1600417123) + k_put_u32_le(p, 1772, 1818850658) + k_put_u32_le(p, 1776, 539568228) + k_put_u32_le(p, 1780, 542837371) + k_put_u32_le(p, 1784, 572728354) + k_put_u32_le(p, 1788, 1701260576);
effect(mmap) fn init_w_28(p:int) -> int = k_put_u32_le(p, 1792, 1562391328) + k_put_u32_le(p, 1796, 545029152) + k_put_u32_le(p, 1800, 1667571835) + k_put_u32_le(p, 1804, 572551016) + k_put_u32_le(p, 1808, 1734439765) + k_put_u32_le(p, 1812, 606091877) + k_put_u32_le(p, 1816, 1969365040) + k_put_u32_le(p, 1820, 543452265) + k_put_u32_le(p, 1824, 1869902652) + k_put_u32_le(p, 1828, 1683973490) + k_put_u32_le(p, 1832, 540963433) + k_put_u32_le(p, 1836, 1953391932) + k_put_u32_le(p, 1840, 1731098994) + k_put_u32_le(p, 1844, 1008746099) + k_put_u32_le(p, 1848, 779384175) + k_put_u32_le(p, 1852, 1046899813);
effect(mmap) fn init_w_29(p:int) -> int = k_put_u32_le(p, 1856, 1919179552) + k_put_u32_le(p, 1860, 1919252073) + k_put_u32_le(p, 1864, 1634493984) + k_put_u32_le(p, 1868, 774796135) + k_put_u32_le(p, 1872, 539122990) + k_put_u32_le(p, 1876, 993142334) + k_put_u32_le(p, 1880, 1769497888) + k_put_u32_le(p, 1884, 993140852) + k_put_u32_le(p, 1888, 1393196320) + k_put_u32_le(p, 1892, 1163022164) + k_put_u32_le(p, 1896, 824451645) + k_put_u32_le(p, 1900, 1313147426) + k_put_u32_le(p, 1904, 1029263956) + k_put_u32_le(p, 1908, 573711394) + k_put_u32_le(p, 1912, 1414876938) + k_put_u32_le(p, 1916, 858006077);
effect(mmap) fn init_w_30(p:int) -> int = k_put_u32_le(p, 1920, 1752369698) + k_put_u32_le(p, 1924, 544499305) + k_put_u32_le(p, 1928, 542837299) + k_put_u32_le(p, 1932, 572548653) + k_put_u32_le(p, 1936, 1414415652) + k_put_u32_le(p, 1940, 539122002) + k_put_u32_le(p, 1944, 2088509533) + k_put_u32_le(p, 1948, 1696627488) + k_put_u32_le(p, 1952, 544172131) + k_put_u32_le(p, 1956, 1599293218) + k_put_u32_le(p, 1960, 1397578067) + k_put_u32_le(p, 1964, 1163022164) + k_put_u32_le(p, 1968, 1230324319) + k_put_u32_le(p, 1972, 1178420300) + k_put_u32_le(p, 1976, 541870401) + k_put_u32_le(p, 1980, 1936943469);
effect(mmap) fn init_w_31(p:int) -> int = k_put_u32_le(p, 1984, 1600613993) + k_put_u32_le(p, 1988, 1920233061) + k_put_u32_le(p, 1992, 1160002937) + k_put_u32_le(p, 1996, 1498567758) + k_put_u32_le(p, 2000, 641605666) + k_put_u32_le(p, 2004, 1696611122) + k_put_u32_le(p, 2008, 544500088) + k_put_u32_le(p, 2012, 2099264305) + k_put_u32_le(p, 2016, 1380931338) + k_put_u32_le(p, 2020, 606223691) + k_put_u32_le(p, 2024, 1953197352) + k_put_u32_le(p, 2028, 544238949) + k_put_u32_le(p, 2032, 572548141) + k_put_u32_le(p, 2036, 1297382180) + k_put_u32_le(p, 2040, 1380533328) + k_put_u32_le(p, 2044, 1949248826);
effect(mmap) fn init_w_32(p:int) -> int = k_put_u32_le(p, 2048, 796749933) + k_put_u32_le(p, 2052, 1932358503) + k_put_u32_le(p, 2056, 1969384825) + k_put_u32_le(p, 2060, 761556073) + k_put_u32_le(p, 2064, 1482184792) + k_put_u32_le(p, 2068, 690116696) + k_put_u32_le(p, 2072, 1920207394) + k_put_u32_le(p, 2076, 656437345) + k_put_u32_le(p, 2080, 757099890) + k_put_u32_le(p, 2084, 572548722) + k_put_u32_le(p, 2088, 1380931364) + k_put_u32_le(p, 2092, 539435595) + k_put_u32_le(p, 2096, 1414092869) + k_put_u32_le(p, 2100, 1346716682) + k_put_u32_le(p, 2104, 606223699) + k_put_u32_le(p, 2108, 1109664296);
effect(mmap) fn init_w_33(p:int) -> int = k_put_u32_le(p, 2112, 1145850197) + k_put_u32_le(p, 2116, 575165279) + k_put_u32_le(p, 2120, 1814900000) + k_put_u32_le(p, 2124, 762606441) + k_put_u32_le(p, 2128, 1936745828) + k_put_u32_le(p, 2132, 1159995936) + k_put_u32_le(p, 2136, 1498567758) + k_put_u32_le(p, 2140, 170010914) + k_put_u32_le(p, 2144, 1599096132) + k_put_u32_le(p, 2148, 1314213699) + k_put_u32_le(p, 2152, 170933588) + k_put_u32_le(p, 2156, 544499059) + k_put_u32_le(p, 2160, 757083437) + k_put_u32_le(p, 2164, 1952801837) + k_put_u32_le(p, 2168, 1836016429) + k_put_u32_le(p, 2172, 1701603696);
effect(mmap) fn init_w_34(p:int) -> int = k_put_u32_le(p, 2176, 1159995936) + k_put_u32_le(p, 2180, 1498567758) + k_put_u32_le(p, 2184, 606216226) + k_put_u32_le(p, 2188, 575952207) + k_put_u32_le(p, 2192, 1076109856) + k_put_u32_le(p, 2196, 1162086946) + k_put_u32_le(p, 2200, 1229741904) + k_put_u32_le(p, 2204, 1180652627) + k_put_u32_le(p, 2208, 1027951689) + k_put_u32_le(p, 2212, 1331110946) + k_put_u32_le(p, 2216, 1680821074) + k_put_u32_le(p, 2220, 779317349) + k_put_u32_le(p, 2224, 1953720684) + k_put_u32_le(p, 2228, 1919945250) + k_put_u32_le(p, 2232, 1718906473) + k_put_u32_le(p, 2236, 1931814688);
effect(mmap) fn init_w_35(p:int) -> int = k_put_u32_le(p, 2240, 539455068) + k_put_u32_le(p, 2244, 1162093602) + k_put_u32_le(p, 2248, 539120464) + k_put_u32_le(p, 2252, 606216254) + k_put_u32_le(p, 2256, 1599096132) + k_put_u32_le(p, 2260, 1414744396) + k_put_u32_le(p, 2264, 1279870559) + k_put_u32_le(p, 2268, 1141514821) + k_put_u32_le(p, 2272, 1096765509) + k_put_u32_le(p, 2276, 1599293266) + k_put_u32_le(p, 2280, 1162627398) + k_put_u32_le(p, 2284, 1461985853) + k_put_u32_le(p, 2288, 793465423) + k_put_u32_le(p, 2292, 1601201508) + k_put_u32_le(p, 2296, 1936159329) + k_put_u32_le(p, 2300, 1954051118);
effect(mmap) fn init_w_36(p:int) -> int = k_put_u32_le(p, 2304, 540674594) + k_put_u32_le(p, 2308, 606216254) + k_put_u32_le(p, 2312, 1599096132) + k_put_u32_le(p, 2316, 1397183041) + k_put_u32_le(p, 2320, 1279870559) + k_put_u32_le(p, 2324, 1997152837) + k_put_u32_le(p, 2328, 1701603688) + k_put_u32_le(p, 2332, 1397115168) + k_put_u32_le(p, 2336, 1701978173) + k_put_u32_le(p, 2340, 757097569) + k_put_u32_le(p, 2344, 1701060722) + k_put_u32_le(p, 2348, 1634754416) + k_put_u32_le(p, 2352, 540764276) + k_put_u32_le(p, 2356, 1527410532) + k_put_u32_le(p, 2360, 544091424) + k_put_u32_le(p, 2364, 1701061666);
effect(mmap) fn init_w_37(p:int) -> int = k_put_u32_le(p, 2368, 1634754416) + k_put_u32_le(p, 2372, 539125876) + k_put_u32_le(p, 2376, 2088509533) + k_put_u32_le(p, 2380, 1852793632) + k_put_u32_le(p, 2384, 1970170228) + k_put_u32_le(p, 2388, 1162545765) + k_put_u32_le(p, 2392, 606223705) + k_put_u32_le(p, 2396, 1836675880) + k_put_u32_le(p, 2400, 2036689759) + k_put_u32_le(p, 2404, 1869768287) + k_put_u32_le(p, 2408, 1634754413) + k_put_u32_le(p, 2412, 572549236) + k_put_u32_le(p, 2416, 1885692964) + k_put_u32_le(p, 2420, 1952542815) + k_put_u32_le(p, 2424, 573121128) + k_put_u32_le(p, 2428, 1347962122);
effect(mmap) fn init_w_38(p:int) -> int = k_put_u32_le(p, 2432, 1163150149) + k_put_u32_le(p, 2436, 1213423428) + k_put_u32_le(p, 2440, 606223681) + k_put_u32_le(p, 2444, 1126441512) + k_put_u32_le(p, 2448, 539120449) + k_put_u32_le(p, 2452, 544499047) + k_put_u32_le(p, 2456, 1414734882) + k_put_u32_le(p, 2460, 574968399) + k_put_u32_le(p, 2464, 1260659232) + k_put_u32_le(p, 2468, 539121989) + k_put_u32_le(p, 2472, 1752378669) + k_put_u32_le(p, 2476, 1852779873) + k_put_u32_le(p, 2480, 573143404) + k_put_u32_le(p, 2484, 1413565706) + k_put_u32_le(p, 2488, 1461985853) + k_put_u32_le(p, 2492, 793465423);
effect(mmap) fn init_w_39(p:int) -> int = k_put_u32_le(p, 2496, 1162574628) + k_put_u32_le(p, 2500, 1731099993) + k_put_u32_le(p, 2504, 571089523) + k_put_u32_le(p, 2508, 1396785956) + k_put_u32_le(p, 2512, 1701257250) + k_put_u32_le(p, 2516, 606216308) + k_put_u32_le(p, 2520, 1380930643) + k_put_u32_le(p, 2524, 572531269) + k_put_u32_le(p, 2528, 1497713444) + k_put_u32_le(p, 2532, 540942370) + k_put_u32_le(p, 2536, 1095574562) + k_put_u32_le(p, 2540, 1091183188) + k_put_u32_le(p, 2544, 1096111171) + k_put_u32_le(p, 2548, 1213423436) + k_put_u32_le(p, 2552, 606223681) + k_put_u32_le(p, 2556, 1378099752);
effect(mmap) fn init_w_40(p:int) -> int = k_put_u32_le(p, 2560, 1599360847) + k_put_u32_le(p, 2564, 793921860) + k_put_u32_le(p, 2568, 1718379891) + k_put_u32_le(p, 2572, 1953722216) + k_put_u32_le(p, 2576, 1920299053) + k_put_u32_le(p, 2580, 1936141669) + k_put_u32_le(p, 2584, 1852400175) + k_put_u32_le(p, 2588, 1601398575) + k_put_u32_le(p, 2592, 1601597029) + k_put_u32_le(p, 2596, 1667594341) + k_put_u32_le(p, 2600, 1718379822) + k_put_u32_le(p, 2604, 606216226) + k_put_u32_le(p, 2608, 1414483794) + k_put_u32_le(p, 2612, 1380533343) + k_put_u32_le(p, 2616, 1919120175) + k_put_u32_le(p, 2620, 1937010793);
effect(mmap) fn init_w_41(p:int) -> int = k_put_u32_le(p, 2624, 1920299055) + k_put_u32_le(p, 2628, 1936141669) + k_put_u32_le(p, 2632, 1601398575) + k_put_u32_le(p, 2636, 1701602674) + k_put_u32_le(p, 2640, 1600484193) + k_put_u32_le(p, 2644, 1818322291) + k_put_u32_le(p, 2648, 1718379822) + k_put_u32_le(p, 2652, 757932066) + k_put_u32_le(p, 2656, 845244531) + k_put_u32_le(p, 2660, 572536373) + k_put_u32_le(p, 2664, 1413565732) + k_put_u32_le(p, 2668, 170010914) + k_put_u32_le(p, 2672, 1528850025) + k_put_u32_le(p, 2676, 1159995936) + k_put_u32_le(p, 2680, 1128616024) + k_put_u32_le(p, 2684, 1598309716);
effect(mmap) fn init_w_42(p:int) -> int = k_put_u32_le(p, 2688, 574703699) + k_put_u32_le(p, 2692, 540877088) + k_put_u32_le(p, 2696, 1128342562) + k_put_u32_le(p, 2700, 1279350100) + k_put_u32_le(p, 2704, 1095258975) + k_put_u32_le(p, 2708, 995958818) + k_put_u32_le(p, 2712, 1701344288) + k_put_u32_le(p, 2716, 1667566190) + k_put_u32_le(p, 2720, 572551016) + k_put_u32_le(p, 2724, 1398756167) + k_put_u32_le(p, 2728, 1414745433) + k_put_u32_le(p, 2732, 1598378575) + k_put_u32_le(p, 2736, 1279874370) + k_put_u32_le(p, 2740, 1095122244) + k_put_u32_le(p, 2744, 1931496521) + k_put_u32_le(p, 2748, 1834967400);
effect(mmap) fn init_w_43(p:int) -> int = k_put_u32_le(p, 2752, 1634562921) + k_put_u32_le(p, 2756, 543712116) + k_put_u32_le(p, 2760, 1651341683) + k_put_u32_le(p, 2764, 608005231) + k_put_u32_le(p, 2768, 542721355) + k_put_u32_le(p, 2772, 1701869669) + k_put_u32_le(p, 2776, 1684370531) + k_put_u32_le(p, 2780, 1480926269) + k_put_u32_le(p, 2784, 1413694800) + k_put_u32_le(p, 2788, 1398752325) + k_put_u32_le(p, 2792, 1629503816) + k_put_u32_le(p, 2796, 1635087459) + k_put_u32_le(p, 2800, 1092894060) + k_put_u32_le(p, 2804, 1096111171) + k_put_u32_le(p, 2808, 1213423436) + k_put_u32_le(p, 2812, 1042293313);
effect(mmap) fn init_w_44(p:int) -> int = k_put_u32_le(p, 2816, 1695167014) + k_put_u32_le(p, 2820, 544500088) + k_put_u32_le(p, 2824, 1768294961) + k_put_u32_le(p, 2828, 1768453898) + k_put_u32_le(p, 2832, 1226859884) + k_put_u32_le(p, 2836, 540889926) + k_put_u32_le(p, 2840, 1684104562) + k_put_u32_le(p, 2844, 544353568) + k_put_u32_le(p, 2848, 543975775) + k_put_u32_le(p, 2852, 1528855676) + k_put_u32_le(p, 2856, 544091424) + k_put_u32_le(p, 2860, 1767842850) + k_put_u32_le(p, 2864, 1562387052) + k_put_u32_le(p, 2868, 1868832827) + k_put_u32_le(p, 2872, 1935762208) + k_put_u32_le(p, 2876, 606216293);
effect(mmap) fn init_w_45(p:int) -> int = k_put_u32_le(p, 2880, 577530207) + k_put_u32_le(p, 2884, 544106784) + k_put_u32_le(p, 2888, 1886218535) + k_put_u32_le(p, 2892, 544502383) + k_put_u32_le(p, 2896, 539568679) + k_put_u32_le(p, 2900, 706755387) + k_put_u32_le(p, 2904, 1919950889) + k_put_u32_le(p, 2908, 1718906473) + k_put_u32_le(p, 2912, 1931814688) + k_put_u32_le(p, 2916, 539455068) + k_put_u32_le(p, 2920, 1767842850) + k_put_u32_le(p, 2924, 991961708) + k_put_u32_le(p, 2928, 1936007227) + k_put_u32_le(p, 2932, 540762977) + k_put_u32_le(p, 2936, 1701736292) + k_put_u32_le(p, 2940, 572537888);
effect(mmap) fn init_w_46(p:int) -> int = k_put_u32_le(p, 2944, 1413565732) + k_put_u32_le(p, 2948, 540942370) + k_put_u32_le(p, 2952, 1331110946) + k_put_u32_le(p, 2956, 607079250) + k_put_u32_le(p, 2960, 1497713531) + k_put_u32_le(p, 2964, 1869491837) + k_put_u32_le(p, 2968, 779119977) + k_put_u32_le(p, 2972, 170029927) + k_put_u32_le(p, 2976, 1852404336) + k_put_u32_le(p, 2980, 656434804) + k_put_u32_le(p, 2984, 1851552549) + k_put_u32_le(p, 2988, 606216231) + k_put_u32_le(p, 2992, 1263685463) + k_put_u32_le(p, 2996, 1266361391) + k_put_u32_le(p, 3000, 779966789) + k_put_u32_le(p, 3004, 1835626350);
effect(mmap) fn init_w_47(p:int) -> int = k_put_u32_le(p, 3008, 1936141936) + k_put_u32_le(p, 3012, 1044258850) + k_put_u32_le(p, 3016, 1143218720) + k_put_u32_le(p, 3020, 1096765509) + k_put_u32_le(p, 3024, 1599293266) + k_put_u32_le(p, 3028, 1162627398) + k_put_u32_le(p, 3032, 1162086946) + k_put_u32_le(p, 3036, 1329815376) + k_put_u32_le(p, 3040, 1028935253) + k_put_u32_le(p, 3044, 1143482404) + k_put_u32_le(p, 3048, 1130319941) + k_put_u32_le(p, 3052, 1414419791) + k_put_u32_le(p, 3056, 824191776) + k_put_u32_le(p, 3060, 1678387497) + k_put_u32_le(p, 3064, 543518319) + k_put_u32_le(p, 3068, 606216252);
effect(mmap) fn init_w_48(p:int) -> int = k_put_u32_le(p, 3072, 1599096132) + k_put_u32_le(p, 3076, 1414744396) + k_put_u32_le(p, 3080, 1279870559) + k_put_u32_le(p, 3084, 1158292037) + k_put_u32_le(p, 3088, 1498567758) + k_put_u32_le(p, 3092, 1413565791) + k_put_u32_le(p, 3096, 1461985853) + k_put_u32_le(p, 3100, 793465423) + k_put_u32_le(p, 3104, 1920233061) + k_put_u32_le(p, 3108, 1868783481) + k_put_u32_le(p, 3112, 1852400237) + k_put_u32_le(p, 3116, 1731093605) + k_put_u32_le(p, 3120, 1997152883) + k_put_u32_le(p, 3124, 1701603688) + k_put_u32_le(p, 3128, 1397115168) + k_put_u32_le(p, 3132, 1701978173);
effect(mmap) fn init_w_49(p:int) -> int = k_put_u32_le(p, 3136, 757097569) + k_put_u32_le(p, 3140, 1767841906) + k_put_u32_le(p, 3144, 2088509548) + k_put_u32_le(p, 3148, 757095200) + k_put_u32_le(p, 3152, 606216302) + k_put_u32_le(p, 3156, 577530207) + k_put_u32_le(p, 3160, 540761376) + k_put_u32_le(p, 3164, 1663070052) + k_put_u32_le(p, 3168, 543519585) + k_put_u32_le(p, 3172, 1767842850) + k_put_u32_le(p, 3176, 1763713644) + k_put_u32_le(p, 3180, 1764171886) + k_put_u32_le(p, 3184, 1919905901) + k_put_u32_le(p, 3188, 707207284) + k_put_u32_le(p, 3192, 993730601) + k_put_u32_le(p, 3196, 539568672);
effect(mmap) fn init_w_50(p:int) -> int = k_put_u32_le(p, 3200, 1852404336) + k_put_u32_le(p, 3204, 656434804) + k_put_u32_le(p, 3208, 1851552549) + k_put_u32_le(p, 3212, 606216231) + k_put_u32_le(p, 3216, 577530207) + k_put_u32_le(p, 3220, 540752672) + k_put_u32_le(p, 3224, 1667330917) + k_put_u32_le(p, 3228, 1868832827) + k_put_u32_le(p, 3232, 1008756078) + k_put_u32_le(p, 3236, 1159995936) + k_put_u32_le(p, 3240, 1498567758) + k_put_u32_le(p, 3244, 540942370) + k_put_u32_le(p, 3248, 1313154082) + k_put_u32_le(p, 3252, 1599689300) + k_put_u32_le(p, 3256, 575947085) + k_put_u32_le(p, 3260, 1145914122);
effect(mmap) fn init_w_51(p:int) -> int = k_put_u32_le(p, 3264, 1028150111) + k_put_u32_le(p, 3268, 1331110946) + k_put_u32_le(p, 3272, 1915702098) + k_put_u32_le(p, 3276, 1683975797) + k_put_u32_le(p, 3280, 1702259058) + k_put_u32_le(p, 3284, 1752378994) + k_put_u32_le(p, 3288, 175835682) + k_put_u32_le(p, 3292, 1852404336) + k_put_u32_le(p, 3296, 656434804) + k_put_u32_le(p, 3300, 757101349) + k_put_u32_le(p, 3304, 1836016429) + k_put_u32_le(p, 3308, 1701603696) + k_put_u32_le(p, 3312, 544417056) + k_put_u32_le(p, 3316, 539456293) + k_put_u32_le(p, 3320, 1143220002) + k_put_u32_le(p, 3324, 1163282770);
effect(mmap) fn init_w_52(p:int) -> int = k_put_u32_le(p, 3328, 539109202) + k_put_u32_le(p, 3332, 1159997218) + k_put_u32_le(p, 3336, 1498567758) + k_put_u32_le(p, 3340, 1413565791) + k_put_u32_le(p, 3344, 572531239) + k_put_u32_le(p, 3348, 1431249959) + k_put_u32_le(p, 3352, 170010452) + k_put_u32_le(p, 3356, 1818847351) + k_put_u32_le(p, 3360, 1179197541) + k_put_u32_le(p, 3364, 1914715475) + k_put_u32_le(p, 3368, 543449445) + k_put_u32_le(p, 3372, 1830842925) + k_put_u32_le(p, 3376, 1868832827) + k_put_u32_le(p, 3380, 1769107466) + k_put_u32_le(p, 3384, 543585390) + k_put_u32_le(p, 3388, 757932071);
effect(mmap) fn init_w_53(p:int) -> int = k_put_u32_le(p, 3392, 544236900) + k_put_u32_le(p, 3396, 539456293) + k_put_u32_le(p, 3400, 1831085858) + k_put_u32_le(p, 3404, 1678385703) + k_put_u32_le(p, 3408, 543518319) + k_put_u32_le(p, 3412, 606216252) + k_put_u32_le(p, 3416, 1599096132) + k_put_u32_le(p, 3420, 1397183041) + k_put_u32_le(p, 3424, 1279870559) + k_put_u32_le(p, 3428, 1879712325) + k_put_u32_le(p, 3432, 1953393010) + k_put_u32_le(p, 3436, 539435110) + k_put_u32_le(p, 3440, 539456293) + k_put_u32_le(p, 3444, 1480926242) + k_put_u32_le(p, 3448, 1598116436) + k_put_u32_le(p, 3452, 1195461702);
effect(mmap) fn init_w_54(p:int) -> int = k_put_u32_le(p, 3456, 1879712339) + k_put_u32_le(p, 3460, 1953393010) + k_put_u32_le(p, 3464, 1546068070) + k_put_u32_le(p, 3468, 2097817454) + k_put_u32_le(p, 3472, 572538400) + k_put_u32_le(p, 3476, 1145914148) + k_put_u32_le(p, 3480, 575165279) + k_put_u32_le(p, 3484, 1684219914) + k_put_u32_le(p, 3488, 1378099744) + k_put_u32_le(p, 3492, 1599360847) + k_put_u32_le(p, 3496, 575818052) + k_put_u32_le(p, 3500, 539371040) + k_put_u32_le(p, 3504, 572549235) + k_put_u32_le(p, 3508, 1145914148) + k_put_u32_le(p, 3512, 575165279) + k_put_u32_le(p, 3516, 1431243305);
effect(mmap) fn init_w_55(p:int) -> int = k_put_u32_le(p, 3520, 1213423444) + k_put_u32_le(p, 3524, 606223681) + k_put_u32_le(p, 3528, 1378099752) + k_put_u32_le(p, 3532, 1599360847) + k_put_u32_le(p, 3536, 793921860) + k_put_u32_le(p, 3540, 1718379891) + k_put_u32_le(p, 3544, 1953722216) + k_put_u32_le(p, 3548, 1920299053) + k_put_u32_le(p, 3552, 1936141669) + k_put_u32_le(p, 3556, 1852400175) + k_put_u32_le(p, 3560, 1601398575) + k_put_u32_le(p, 3564, 1601597029) + k_put_u32_le(p, 3568, 1667594341) + k_put_u32_le(p, 3572, 1718379822) + k_put_u32_le(p, 3576, 606216226) + k_put_u32_le(p, 3580, 1414483794);
effect(mmap) fn init_w_56(p:int) -> int = k_put_u32_le(p, 3584, 1380533343) + k_put_u32_le(p, 3588, 1919120175) + k_put_u32_le(p, 3592, 1937010793) + k_put_u32_le(p, 3596, 1920299055) + k_put_u32_le(p, 3600, 1936141669) + k_put_u32_le(p, 3604, 1601398575) + k_put_u32_le(p, 3608, 1701602674) + k_put_u32_le(p, 3612, 1600484193) + k_put_u32_le(p, 3616, 1818322291) + k_put_u32_le(p, 3620, 1718379822) + k_put_u32_le(p, 3624, 757932066) + k_put_u32_le(p, 3628, 845244531) + k_put_u32_le(p, 3632, 572536373) + k_put_u32_le(p, 3636, 1414876964) + k_put_u32_le(p, 3640, 170010914) + k_put_u32_le(p, 3644, 1599362383);
effect(mmap) fn init_w_57(p:int) -> int = k_put_u32_le(p, 3648, 1163155778) + k_put_u32_le(p, 3652, 606223699) + k_put_u32_le(p, 3656, 1394876968) + k_put_u32_le(p, 3660, 1346982467) + k_put_u32_le(p, 3664, 1229217620) + k_put_u32_le(p, 3668, 1970286418) + k_put_u32_le(p, 3672, 1731028338) + k_put_u32_le(p, 3676, 1936142195) + k_put_u32_le(p, 3680, 1769170527) + k_put_u32_le(p, 3684, 1697539450) + k_put_u32_le(p, 3688, 539125356) + k_put_u32_le(p, 3692, 1431249954) + k_put_u32_le(p, 3696, 573121108) + k_put_u32_le(p, 3700, 1751344394) + k_put_u32_le(p, 3704, 1193418863) + k_put_u32_le(p, 3708, 1498636115);
effect(mmap) fn init_w_58(p:int) -> int = k_put_u32_le(p, 3712, 1330926413) + k_put_u32_le(p, 3716, 1113539922) + k_put_u32_le(p, 3720, 1145850197) + k_put_u32_le(p, 3724, 1396789309) + k_put_u32_le(p, 3728, 1701060691) + k_put_u32_le(p, 3732, 608007024) + k_put_u32_le(p, 3736, 1599096132) + k_put_u32_le(p, 3740, 1314213699) + k_put_u32_le(p, 3744, 1818566740) + k_put_u32_le(p, 3748, 2065972582) + k_put_u32_le(p, 3752, 1599362383) + k_put_u32_le(p, 3756, 1163155778) + k_put_u32_le(p, 3760, 541228371) + k_put_u32_le(p, 3764, 845244531) + k_put_u32_le(p, 3768, 607991349) + k_put_u32_le(p, 3772, 1599362383);
effect(mmap) fn init_w_59(p:int) -> int = k_put_u32_le(p, 3776, 574703699) + k_put_u32_le(p, 3780, 1326087434) + k_put_u32_le(p, 3784, 1331647312) + k_put_u32_le(p, 3788, 1279476050) + k_put_u32_le(p, 3792, 606223685) + k_put_u32_le(p, 3796, 1414483794) + k_put_u32_le(p, 3800, 1380533343) + k_put_u32_le(p, 3804, 1635280175) + k_put_u32_le(p, 3808, 1701605485) + k_put_u32_le(p, 3812, 1702506355) + k_put_u32_le(p, 3816, 1814916978) + k_put_u32_le(p, 3820, 795042409) + k_put_u32_le(p, 3824, 1601400943) + k_put_u32_le(p, 3828, 1768714096) + k_put_u32_le(p, 3832, 1868527971) + k_put_u32_le(p, 3836, 1818452338);
effect(mmap) fn init_w_60(p:int) -> int = k_put_u32_le(p, 3840, 1936154469) + k_put_u32_le(p, 3844, 1718379822) + k_put_u32_le(p, 3848, 542837282) + k_put_u32_le(p, 3852, 572553261) + k_put_u32_le(p, 3856, 1397772068) + k_put_u32_le(p, 3860, 1095913311) + k_put_u32_le(p, 3864, 574966851) + k_put_u32_le(p, 3868, 2082495776) + k_put_u32_le(p, 3872, 544940156) + k_put_u32_le(p, 3876, 1869112165) + k_put_u32_le(p, 3880, 1397170720) + k_put_u32_le(p, 3884, 1297699679) + k_put_u32_le(p, 3888, 1380930643) + k_put_u32_le(p, 3892, 1163288389) + k_put_u32_le(p, 3896, 1497778514) + k_put_u32_le(p, 3900, 1229014589);
effect(mmap) fn init_w_61(p:int) -> int = k_put_u32_le(p, 3904, 1768759372) + k_put_u32_le(p, 3908, 1852404595) + k_put_u32_le(p, 3912, 1919901543) + k_put_u32_le(p, 3916, 1701602145) + k_put_u32_le(p, 3920, 1347363901) + k_put_u32_le(p, 3924, 1380933459) + k_put_u32_le(p, 3928, 1162625857) + k_put_u32_le(p, 3932, 641605666) + k_put_u32_le(p, 3936, 1696611122) + k_put_u32_le(p, 3940, 544500088) + k_put_u32_le(p, 3944, 2099264305) + k_put_u32_le(p, 3948, 863002378) + k_put_u32_le(p, 3952, 539568178) + k_put_u32_le(p, 3956, 1985945723) + k_put_u32_le(p, 3960, 824451645) + k_put_u32_le(p, 3964, 1881160482);
effect(mmap) fn init_w_62(p:int) -> int = k_put_u32_le(p, 3968, 1953393010) + k_put_u32_le(p, 3972, 1545740390) + k_put_u32_le(p, 3976, 1881678940) + k_put_u32_le(p, 3980, 1953393010) + k_put_u32_le(p, 3984, 623321190) + k_put_u32_le(p, 3988, 661599024) + k_put_u32_le(p, 3992, 673719328) + k_put_u32_le(p, 3996, 639661663) + k_put_u32_le(p, 4000, 892678688) + k_put_u32_le(p, 4004, 1546201385) + k_put_u32_le(p, 4008, 1881678940) + k_put_u32_le(p, 4012, 1953393010) + k_put_u32_le(p, 4016, 623321190) + k_put_u32_le(p, 4020, 661599024) + k_put_u32_le(p, 4024, 673719328) + k_put_u32_le(p, 4028, 544628520);
effect(mmap) fn init_w_63(p:int) -> int = k_put_u32_le(p, 4032, 941637182) + k_put_u32_le(p, 4036, 539369513) + k_put_u32_le(p, 4040, 691352882) + k_put_u32_le(p, 4044, 1549543721) + k_put_u32_le(p, 4048, 1919952932) + k_put_u32_le(p, 4052, 1718906473) + k_put_u32_le(p, 4056, 807741216) + k_put_u32_le(p, 4060, 539455283) + k_put_u32_le(p, 4064, 673720356) + k_put_u32_le(p, 4068, 1042314847) + k_put_u32_le(p, 4072, 909189182) + k_put_u32_le(p, 4076, 539369513) + k_put_u32_le(p, 4080, 691352882) + k_put_u32_le(p, 4084, 1549543721) + k_put_u32_le(p, 4088, 1919952932) + k_put_u32_le(p, 4092, 1718906473);
effect(mmap) fn init_w_64(p:int) -> int = k_put_u32_le(p, 4096, 807741216) + k_put_u32_le(p, 4100, 539455283) + k_put_u32_le(p, 4104, 673720356) + k_put_u32_le(p, 4108, 1042314847) + k_put_u32_le(p, 4112, 875700286) + k_put_u32_le(p, 4116, 539369513) + k_put_u32_le(p, 4120, 691352882) + k_put_u32_le(p, 4124, 992094505) + k_put_u32_le(p, 4128, 1661631776) + k_put_u32_le(p, 4132, 1801676136) + k_put_u32_le(p, 4136, 1919253087) + k_put_u32_le(p, 4140, 1768709999) + k_put_u32_le(p, 4144, 690512738) + k_put_u32_le(p, 4148, 1594522400) + k_put_u32_le(p, 4152, 1030646114) + k_put_u32_le(p, 4156, 573645858);
effect(mmap) fn init_w_65(p:int) -> int = k_put_u32_le(p, 4160, 1030315786) + k_put_u32_le(p, 4164, 1915233314) + k_put_u32_le(p, 4168, 1701077349) + k_put_u32_le(p, 4172, 757098092) + k_put_u32_le(p, 4176, 572544876) + k_put_u32_le(p, 4180, 1768054564) + k_put_u32_le(p, 4184, 840966766) + k_put_u32_le(p, 4188, 1701064510) + k_put_u32_le(p, 4192, 1970155382) + k_put_u32_le(p, 4196, 2082499692) + k_put_u32_le(p, 4200, 1701996320) + k_put_u32_le(p, 4204, 1663901808) + k_put_u32_le(p, 4208, 1313416992) + k_put_u32_le(p, 4212, 1347568980) + k_put_u32_le(p, 4216, 2088509479) + k_put_u32_le(p, 4220, 1970435104);
effect(mmap) fn init_w_66(p:int) -> int = k_put_u32_le(p, 4224, 170010981) + k_put_u32_le(p, 4228, 574448735) + k_put_u32_le(p, 4232, 1701980196) + k_put_u32_le(p, 4236, 1818584161) + k_put_u32_le(p, 4240, 1395466342) + k_put_u32_le(p, 4244, 606216279) + k_put_u32_le(p, 4248, 1852400223) + k_put_u32_le(p, 4252, 1043472418) + k_put_u32_le(p, 4256, 1986356271) + k_put_u32_le(p, 4260, 1819635247) + k_put_u32_le(p, 4264, 545005676) + k_put_u32_le(p, 4268, 1885696615) + k_put_u32_le(p, 4272, 543370528) + k_put_u32_le(p, 4276, 1314472999) + k_put_u32_le(p, 4280, 1128877377) + k_put_u32_le(p, 4284, 2088509479);
effect(mmap) fn init_w_67(p:int) -> int = k_put_u32_le(p, 4288, 1970435104) + k_put_u32_le(p, 4292, 170010981) + k_put_u32_le(p, 4296, 574451295) + k_put_u32_le(p, 4300, 1701980196) + k_put_u32_le(p, 4304, 1818584161) + k_put_u32_le(p, 4308, 1680679014) + k_put_u32_le(p, 4312, 606216279) + k_put_u32_le(p, 4316, 1852400223) + k_put_u32_le(p, 4320, 1043472418) + k_put_u32_le(p, 4324, 1986356271) + k_put_u32_le(p, 4328, 1819635247) + k_put_u32_le(p, 4332, 545005676) + k_put_u32_le(p, 4336, 1885696615) + k_put_u32_le(p, 4340, 543370528) + k_put_u32_le(p, 4344, 1162169895) + k_put_u32_le(p, 4348, 658785604);
effect(mmap) fn init_w_68(p:int) -> int = k_put_u32_le(p, 4352, 545029152) + k_put_u32_le(p, 4356, 1702195828) + k_put_u32_le(p, 4360, 1594499625) + k_put_u32_le(p, 4364, 1030972786) + k_put_u32_le(p, 4368, 539501602) + k_put_u32_le(p, 4372, 1885282427) + k_put_u32_le(p, 4376, 908079667) + k_put_u32_le(p, 4380, 1595947828) + k_put_u32_le(p, 4384, 540160880) + k_put_u32_le(p, 4388, 1595947824) + k_put_u32_le(p, 4392, 540160880) + k_put_u32_le(p, 4396, 1595947829) + k_put_u32_le(p, 4400, 540160880) + k_put_u32_le(p, 4404, 1767842850) + k_put_u32_le(p, 4408, 1595947810) + k_put_u32_le(p, 4412, 540160880);
effect(mmap) fn init_w_69(p:int) -> int = k_put_u32_le(p, 4416, 1683956770) + k_put_u32_le(p, 4420, 1595947810) + k_put_u32_le(p, 4424, 540160880) + k_put_u32_le(p, 4428, 1851728930) + k_put_u32_le(p, 4432, 1679833890) + k_put_u32_le(p, 4436, 1718165604) + k_put_u32_le(p, 4440, 1701064509) + k_put_u32_le(p, 4444, 1702506358) + k_put_u32_le(p, 4448, 1646292850) + k_put_u32_le(p, 4452, 875707763) + k_put_u32_le(p, 4456, 1868767280) + k_put_u32_le(p, 4460, 1031040629) + k_put_u32_le(p, 4464, 1043472433) + k_put_u32_le(p, 4468, 1986356271) + k_put_u32_le(p, 4472, 1819635247) + k_put_u32_le(p, 4476, 2099264364);
effect(mmap) fn init_w_70(p:int) -> int = k_put_u32_le(p, 4480, 1696627744) + k_put_u32_le(p, 4484, 757102190) + k_put_u32_le(p, 4488, 1095770217) + k_put_u32_le(p, 4492, 574441556) + k_put_u32_le(p, 4496, 606216226) + k_put_u32_le(p, 4500, 1599295567) + k_put_u32_le(p, 4504, 1128354383) + k_put_u32_le(p, 4508, 539116876) + k_put_u32_le(p, 4512, 1685004412) + k_put_u32_le(p, 4516, 1849765152) + k_put_u32_le(p, 4520, 544615712) + k_put_u32_le(p, 4524, 941641261) + k_put_u32_le(p, 4528, 544484640) + k_put_u32_le(p, 4532, 2082485348) + k_put_u32_le(p, 4536, 544371744) + k_put_u32_le(p, 4540, 656438061);
effect(mmap) fn init_w_71(p:int) -> int = k_put_u32_le(p, 4544, 689973024) + k_put_u32_le(p, 4548, 1702038050) + k_put_u32_le(p, 4552, 757932148) + k_put_u32_le(p, 4556, 1918837792) + k_put_u32_le(p, 4560, 1762292581) + k_put_u32_le(p, 4564, 542842982) + k_put_u32_le(p, 4568, 830153762) + k_put_u32_le(p, 4572, 2100440378) + k_put_u32_le(p, 4576, 1025581090) + k_put_u32_le(p, 4580, 573579808) + k_put_u32_le(p, 4584, 2082495776) + k_put_u32_le(p, 4588, 542843004) + k_put_u32_le(p, 4592, 846930978) + k_put_u32_le(p, 4596, 2100309306) + k_put_u32_le(p, 4600, 1025581090) + k_put_u32_le(p, 4604, 573645344);
effect(mmap) fn init_w_72(p:int) -> int = k_put_u32_le(p, 4608, 540761376) + k_put_u32_le(p, 4612, 1852139636) + k_put_u32_le(p, 4616, 1751344394) + k_put_u32_le(p, 4620, 1193418863) + k_put_u32_le(p, 4624, 1498636115) + k_put_u32_le(p, 4628, 1330926413) + k_put_u32_le(p, 4632, 1449084242) + k_put_u32_le(p, 4636, 1179210309) + k_put_u32_le(p, 4640, 1095122265) + k_put_u32_le(p, 4644, 2048937033) + k_put_u32_le(p, 4648, 1601139301) + k_put_u32_le(p, 4652, 1667393900) + k_put_u32_le(p, 4656, 1869182559) + k_put_u32_le(p, 4660, 1769234796) + k_put_u32_le(p, 4664, 1646292591) + k_put_u32_le(p, 4668, 608005737);
effect(mmap) fn init_w_73(p:int) -> int = k_put_u32_le(p, 4672, 1852400223) + k_put_u32_le(p, 4676, 1414416672) + k_put_u32_le(p, 4680, 1028674117) + k_put_u32_le(p, 4684, 543776548) + k_put_u32_le(p, 4688, 1028544836) + k_put_u32_le(p, 4692, 543448868) + k_put_u32_le(p, 4696, 1145390414) + k_put_u32_le(p, 4700, 607994949) + k_put_u32_le(p, 4704, 1914728031) + k_put_u32_le(p, 4708, 2065972579) + k_put_u32_le(p, 4712, 1059928625) + k_put_u32_le(p, 4716, 1802444925) + k_put_u32_le(p, 4720, 846931005) + k_put_u32_le(p, 4724, 2101292346) + k_put_u32_le(p, 4728, 641605666) + k_put_u32_le(p, 4732, 2019887666);
effect(mmap) fn init_w_74(p:int) -> int = k_put_u32_le(p, 4736, 824210537) + k_put_u32_le(p, 4740, 174679562) + k_put_u32_le(p, 4744, 1835207293) + k_put_u32_le(p, 4748, 1702256484) + k_put_u32_le(p, 4752, 2036754802) + k_put_u32_le(p, 4756, 2065705256) + k_put_u32_le(p, 4760, 543449866) + k_put_u32_le(p, 4764, 1330783266) + k_put_u32_le(p, 4768, 1147098191) + k_put_u32_le(p, 4772, 170021449) + k_put_u32_le(p, 4776, 1667590243) + k_put_u32_le(p, 4780, 1702518635) + k_put_u32_le(p, 4784, 1818193778) + k_put_u32_le(p, 4788, 543384169) + k_put_u32_le(p, 4792, 1094919202) + k_put_u32_le(p, 4796, 1661608531);
effect(mmap) fn init_w_75(p:int) -> int = k_put_u32_le(p, 4800, 1801676136) + k_put_u32_le(p, 4804, 1919253087) + k_put_u32_le(p, 4808, 1768709999) + k_put_u32_le(p, 4812, 572547938) + k_put_u32_le(p, 4816, 1230128164) + k_put_u32_le(p, 4820, 575817046) + k_put_u32_le(p, 4824, 1684761866) + k_put_u32_le(p, 4828, 757101161) + k_put_u32_le(p, 4832, 606216304) + k_put_u32_le(p, 4836, 1414483794) + k_put_u32_le(p, 4840, 1380533343) + k_put_u32_le(p, 4844, 1936141871) + k_put_u32_le(p, 4848, 1667326765) + k_put_u32_le(p, 4852, 170026344) + k_put_u32_le(p, 4856, 1263685463) + k_put_u32_le(p, 4860, 1378099773);
effect(mmap) fn init_w_76(p:int) -> int = k_put_u32_le(p, 4864, 1599360847) + k_put_u32_le(p, 4868, 793921860) + k_put_u32_le(p, 4872, 762537774) + k_put_u32_le(p, 4876, 1751343459) + k_put_u32_le(p, 4880, 1731080037) + k_put_u32_le(p, 4884, 2037591411) + k_put_u32_le(p, 4888, 1919252077) + k_put_u32_le(p, 4892, 762930793) + k_put_u32_le(p, 4896, 170009636) + k_put_u32_le(p, 4900, 757099890) + k_put_u32_le(p, 4904, 572548722) + k_put_u32_le(p, 4908, 1380931364) + k_put_u32_le(p, 4912, 1829380683) + k_put_u32_le(p, 4916, 1919509611) + k_put_u32_le(p, 4920, 544222496) + k_put_u32_le(p, 4924, 1331110946);
effect(mmap) fn init_w_77(p:int) -> int = k_put_u32_le(p, 4928, 170019666) + k_put_u32_le(p, 4932, 1885434484) + k_put_u32_le(p, 4936, 1836197664) + k_put_u32_le(p, 4940, 1718758688) + k_put_u32_le(p, 4944, 1461985824) + k_put_u32_le(p, 4948, 575361615) + k_put_u32_le(p, 4952, 1480925223) + k_put_u32_le(p, 4956, 1210078281) + k_put_u32_le(p, 4960, 1226854485) + k_put_u32_le(p, 4964, 1411404878) + k_put_u32_le(p, 4968, 172839493) + k_put_u32_le(p, 4972, 1380930643) + k_put_u32_le(p, 4976, 606223685) + k_put_u32_le(p, 4980, 1263685463) + k_put_u32_le(p, 4984, 1935762223) + k_put_u32_le(p, 4988, 1835207202);
effect(mmap) fn init_w_78(p:int) -> int = k_put_u32_le(p, 4992, 1852399460) + k_put_u32_le(p, 4996, 1953719655) + k_put_u32_le(p, 5000, 1685353311) + k_put_u32_le(p, 5004, 1394876960) + k_put_u32_le(p, 5008, 1163022164) + k_put_u32_le(p, 5012, 1329793570) + k_put_u32_le(p, 5016, 1028935253) + k_put_u32_le(p, 5020, 175835696) + k_put_u32_le(p, 5024, 1852404336) + k_put_u32_le(p, 5028, 656434804) + k_put_u32_le(p, 5032, 1869639017) + k_put_u32_le(p, 5036, 1931506802) + k_put_u32_le(p, 5040, 1882154100) + k_put_u32_le(p, 5044, 1550020466) + k_put_u32_le(p, 5048, 1886218606) + k_put_u32_le(p, 5052, 544502383);
effect(mmap) fn init_w_79(p:int) -> int = k_put_u32_le(p, 5056, 795112563) + k_put_u32_le(p, 5060, 1550611061) + k_put_u32_le(p, 5064, 1886218606) + k_put_u32_le(p, 5068, 544502383) + k_put_u32_le(p, 5072, 795112563) + k_put_u32_le(p, 5076, 1551134054) + k_put_u32_le(p, 5080, 1124738926) + k_put_u32_le(p, 5084, 1414419791) + k_put_u32_le(p, 5088, 1997157181) + k_put_u32_le(p, 5092, 1701603688) + k_put_u32_le(p, 5096, 1397115168) + k_put_u32_le(p, 5100, 673456701) + k_put_u32_le(p, 5104, 1852404336) + k_put_u32_le(p, 5108, 656434804) + k_put_u32_le(p, 5112, 690451548) + k_put_u32_le(p, 5116, 1701978146);
effect(mmap) fn init_w_80(p:int) -> int = k_put_u32_le(p, 5120, 757097569) + k_put_u32_le(p, 5124, 1869422706) + k_put_u32_le(p, 5128, 1918836836) + k_put_u32_le(p, 5132, 1595960421) + k_put_u32_le(p, 5136, 1953719666) + k_put_u32_le(p, 5140, 1868832827) + k_put_u32_le(p, 5144, 1935762186) + k_put_u32_le(p, 5148, 606216293) + k_put_u32_le(p, 5152, 577007469) + k_put_u32_le(p, 5156, 175008032) + k_put_u32_le(p, 5160, 1551639074) + k_put_u32_le(p, 5164, 1937517091) + k_put_u32_le(p, 5168, 1714381940) + k_put_u32_le(p, 5172, 1701667186) + k_put_u32_le(p, 5176, 1768055085) + k_put_u32_le(p, 5180, 1685353340);
effect(mmap) fn init_w_81(p:int) -> int = k_put_u32_le(p, 5184, 1634887215) + k_put_u32_le(p, 5188, 1697473901) + k_put_u32_le(p, 5192, 1818588782) + k_put_u32_le(p, 5196, 2087022703) + k_put_u32_le(p, 5200, 795112563) + k_put_u32_le(p, 5204, 1668248176) + k_put_u32_le(p, 5208, 1685353340) + k_put_u32_le(p, 5212, 1819440431) + k_put_u32_le(p, 5216, 1685353340) + k_put_u32_le(p, 5220, 1953326639) + k_put_u32_le(p, 5224, 1868767273) + k_put_u32_le(p, 5228, 1852404846) + k_put_u32_le(p, 5232, 991978869) + k_put_u32_le(p, 5236, 1936001595) + k_put_u32_le(p, 5240, 1527407457) + k_put_u32_le(p, 5244, 1126441504);
effect(mmap) fn init_w_82(p:int) -> int = k_put_u32_le(p, 5248, 1414419791) + k_put_u32_le(p, 5252, 1731010594) + k_put_u32_le(p, 5256, 875962469) + k_put_u32_le(p, 5260, 639655200) + k_put_u32_le(p, 5264, 1919033382) + k_put_u32_le(p, 5268, 174809445) + k_put_u32_le(p, 5272, 1852404336) + k_put_u32_le(p, 5276, 656434804) + k_put_u32_le(p, 5280, 1869639017) + k_put_u32_le(p, 5284, 622883954) + k_put_u32_le(p, 5288, 661544051) + k_put_u32_le(p, 5292, 1831084576) + k_put_u32_le(p, 5296, 170026095) + k_put_u32_le(p, 5300, 1314213699) + k_put_u32_le(p, 5304, 673463636) + k_put_u32_le(p, 5308, 1431257896);
effect(mmap) fn init_w_83(p:int) -> int = k_put_u32_le(p, 5312, 723539022) + k_put_u32_le(p, 5316, 690565408) + k_put_u32_le(p, 5320, 1852793866) + k_put_u32_le(p, 5324, 540811365) + k_put_u32_le(p, 5328, 1095574562) + k_put_u32_le(p, 5332, 1162234190) + k_put_u32_le(p, 5336, 170021971) + k_put_u32_le(p, 5340, 1852404336) + k_put_u32_le(p, 5344, 656434804) + k_put_u32_le(p, 5348, 1852206684) + k_put_u32_le(p, 5352, 1836675872) + k_put_u32_le(p, 5356, 1919906931) + k_put_u32_le(p, 5360, 1919967077) + k_put_u32_le(p, 5364, 677732975) + k_put_u32_le(p, 5368, 1852390008) + k_put_u32_le(p, 5372, 757082484);
effect(mmap) fn init_w_84(p:int) -> int = k_put_u32_le(p, 5376, 1852383294) + k_put_u32_le(p, 5380, 1547509876) + k_put_u32_le(p, 5384, 1879713646) + k_put_u32_le(p, 5388, 1953393010) + k_put_u32_le(p, 5392, 539435110) + k_put_u32_le(p, 5396, 1685353248) + k_put_u32_le(p, 5400, 1937339231) + k_put_u32_le(p, 5404, 1919903327) + k_put_u32_le(p, 5408, 539568235) + k_put_u32_le(p, 5412, 1953701931) + k_put_u32_le(p, 5416, 1920294756) + k_put_u32_le(p, 5420, 1634557804) + k_put_u32_le(p, 5424, 1701601144) + k_put_u32_le(p, 5428, 539568238) + k_put_u32_le(p, 5432, 1953701931) + k_put_u32_le(p, 5436, 1835425636);
effect(mmap) fn init_w_85(p:int) -> int = k_put_u32_le(p, 5440, 1701338996) + k_put_u32_le(p, 5444, 1768841080) + k_put_u32_le(p, 5448, 1701601890) + k_put_u32_le(p, 5452, 691024168) + k_put_u32_le(p, 5456, 2015374112) + k_put_u32_le(p, 5460, 661543995) + k_put_u32_le(p, 5464, 1042316554) + k_put_u32_le(p, 5468, 1461985824) + k_put_u32_le(p, 5472, 793465423) + k_put_u32_le(p, 5476, 1936617315) + k_put_u32_le(p, 5480, 1919249781) + k_put_u32_le(p, 5484, 1935762271) + k_put_u32_le(p, 5488, 577988398) + k_put_u32_le(p, 5492, 1126441482) + k_put_u32_le(p, 5496, 539120449) + k_put_u32_le(p, 5500, 1953066601);
effect(mmap) fn init_w_86(p:int) -> int = k_put_u32_le(p, 5504, 1394876960) + k_put_u32_le(p, 5508, 1163022164) + k_put_u32_le(p, 5512, 792600610) + k_put_u32_le(p, 5516, 796288356) + k_put_u32_le(p, 5520, 1819047278) + k_put_u32_le(p, 5524, 1346716682) + k_put_u32_le(p, 5528, 1397312607) + k_put_u32_le(p, 5532, 606223700) + k_put_u32_le(p, 5536, 1109664296) + k_put_u32_le(p, 5540, 1145850197) + k_put_u32_le(p, 5544, 575165279) + k_put_u32_le(p, 5548, 1814900000) + k_put_u32_le(p, 5552, 762606441) + k_put_u32_le(p, 5556, 1936745828) + k_put_u32_le(p, 5560, 1461985824) + k_put_u32_le(p, 5564, 793465423);
effect(mmap) fn init_w_87(p:int) -> int = k_put_u32_le(p, 5568, 1936617315) + k_put_u32_le(p, 5572, 1919249781) + k_put_u32_le(p, 5576, 1935762271) + k_put_u32_le(p, 5580, 577988398) + k_put_u32_le(p, 5584, 1141514793) + k_put_u32_le(p, 5588, 1281314885) + k_put_u32_le(p, 5592, 1599361865) + k_put_u32_le(p, 5596, 1162627398) + k_put_u32_le(p, 5600, 1461985853) + k_put_u32_le(p, 5604, 793465423) + k_put_u32_le(p, 5608, 1936288868) + k_put_u32_le(p, 5612, 2020879988) + k_put_u32_le(p, 5616, 1879712372) + k_put_u32_le(p, 5620, 1953393010) + k_put_u32_le(p, 5624, 623321190) + k_put_u32_le(p, 5628, 661544051);
effect(mmap) fn init_w_88(p:int) -> int = k_put_u32_le(p, 5632, 1143218720) + k_put_u32_le(p, 5636, 1281314885) + k_put_u32_le(p, 5640, 575951689) + k_put_u32_le(p, 5644, 572538400) + k_put_u32_le(p, 5648, 1346716708) + k_put_u32_le(p, 5652, 1397312607) + k_put_u32_le(p, 5656, 1229348692) + k_put_u32_le(p, 5660, 170018124) + k_put_u32_le(p, 5664, 1599096132) + k_put_u32_le(p, 5668, 1314213699) + k_put_u32_le(p, 5672, 170933588) + k_put_u32_le(p, 5676, 1599096132) + k_put_u32_le(p, 5680, 1162627398) + k_put_u32_le(p, 5684, 606223699) + k_put_u32_le(p, 5688, 1263685463) + k_put_u32_le(p, 5692, 1885692975);
effect(mmap) fn init_w_89(p:int) -> int = k_put_u32_le(p, 5696, 1818846815) + k_put_u32_le(p, 5700, 1949201253) + k_put_u32_le(p, 5704, 170030200) + k_put_u32_le(p, 5708, 540942394) + k_put_u32_le(p, 5712, 1162093602) + k_put_u32_le(p, 5716, 1229348688) + k_put_u32_le(p, 5720, 575882572) + k_put_u32_le(p, 5724, 1768453898) + k_put_u32_le(p, 5728, 1226859884) + k_put_u32_le(p, 5732, 540889926) + k_put_u32_le(p, 5736, 1684104562) + k_put_u32_le(p, 5740, 544353568) + k_put_u32_le(p, 5744, 540766308) + k_put_u32_le(p, 5748, 1527410532) + k_put_u32_le(p, 5752, 544091424) + k_put_u32_le(p, 5756, 1885611042);
effect(mmap) fn init_w_90(p:int) -> int = k_put_u32_le(p, 5760, 542973986) + k_put_u32_le(p, 5764, 1663073404) + k_put_u32_le(p, 5768, 1769238127) + k_put_u32_le(p, 5772, 174421358) + k_put_u32_le(p, 5776, 1029260619) + k_put_u32_le(p, 5780, 1932010530) + k_put_u32_le(p, 5784, 1801416057) + k_put_u32_le(p, 5788, 1717533029) + k_put_u32_le(p, 5792, 1601007474) + k_put_u32_le(p, 5796, 1752457584) + k_put_u32_le(p, 5800, 1680089632) + k_put_u32_le(p, 5804, 573121136) + k_put_u32_le(p, 5808, 1347962122) + k_put_u32_le(p, 5812, 673456701) + k_put_u32_le(p, 5816, 1094919202) + k_put_u32_le(p, 5820, 1730159187);
effect(mmap) fn init_w_91(p:int) -> int = k_put_u32_le(p, 5824, 572552293) + k_put_u32_le(p, 5828, 1330926372) + k_put_u32_le(p, 5832, 539116882) + k_put_u32_le(p, 5836, 1162552354) + k_put_u32_le(p, 5840, 757080665) + k_put_u32_le(p, 5844, 1634235181) + k_put_u32_le(p, 5848, 1819176749) + k_put_u32_le(p, 5852, 170011001) + k_put_u32_le(p, 5856, 1028931917) + k_put_u32_le(p, 5860, 1331110946) + k_put_u32_le(p, 5864, 607079250) + k_put_u32_le(p, 5868, 1497713531) + k_put_u32_le(p, 5872, 1936141949) + k_put_u32_le(p, 5876, 606210594) + k_put_u32_le(p, 5880, 575881539) + k_put_u32_le(p, 5884, 1952802592);
effect(mmap) fn init_w_92(p:int) -> int = k_put_u32_le(p, 5888, 1394876960) + k_put_u32_le(p, 5892, 1163022164) + k_put_u32_le(p, 5896, 606216226) + k_put_u32_le(p, 5900, 576275787) + k_put_u32_le(p, 5904, 572538400) + k_put_u32_le(p, 5908, 1413565732) + k_put_u32_le(p, 5912, 1128335906) + k_put_u32_le(p, 5916, 606223700) + k_put_u32_le(p, 5920, 1378099752) + k_put_u32_le(p, 5924, 1599360847) + k_put_u32_le(p, 5928, 793921860) + k_put_u32_le(p, 5932, 1718379891) + k_put_u32_le(p, 5936, 1953722216) + k_put_u32_le(p, 5940, 1920299053) + k_put_u32_le(p, 5944, 1936141669) + k_put_u32_le(p, 5948, 1852400175);
effect(mmap) fn init_w_93(p:int) -> int = k_put_u32_le(p, 5952, 1601398575) + k_put_u32_le(p, 5956, 1601597029) + k_put_u32_le(p, 5960, 1667594341) + k_put_u32_le(p, 5964, 1718379822) + k_put_u32_le(p, 5968, 606216226) + k_put_u32_le(p, 5972, 1414483794) + k_put_u32_le(p, 5976, 1380533343) + k_put_u32_le(p, 5980, 1919120175) + k_put_u32_le(p, 5984, 1937010793) + k_put_u32_le(p, 5988, 1920299055) + k_put_u32_le(p, 5992, 1936141669) + k_put_u32_le(p, 5996, 1601398575) + k_put_u32_le(p, 6000, 1701602674) + k_put_u32_le(p, 6004, 1600484193) + k_put_u32_le(p, 6008, 1818322291) + k_put_u32_le(p, 6012, 1718379822);
effect(mmap) fn init_w_94(p:int) -> int = k_put_u32_le(p, 6016, 757932066) + k_put_u32_le(p, 6020, 845244531) + k_put_u32_le(p, 6024, 572536373) + k_put_u32_le(p, 6028, 1413565732) + k_put_u32_le(p, 6032, 170010914) + k_put_u32_le(p, 6036, 606216283) + k_put_u32_le(p, 6040, 575690821) + k_put_u32_le(p, 6044, 572538144) + k_put_u32_le(p, 6048, 1413693732) + k_put_u32_le(p, 6052, 542973986) + k_put_u32_le(p, 6056, 2065726588) + k_put_u32_le(p, 6060, 1751344416) + k_put_u32_le(p, 6064, 1193418863) + k_put_u32_le(p, 6068, 1498636115) + k_put_u32_le(p, 6072, 1330926413) + k_put_u32_le(p, 6076, 1449084242);
effect(mmap) fn init_w_95(p:int) -> int = k_put_u32_le(p, 6080, 1179210309) + k_put_u32_le(p, 6084, 1095122265) + k_put_u32_le(p, 6088, 1931496521) + k_put_u32_le(p, 6092, 1834967400) + k_put_u32_le(p, 6096, 1634562921) + k_put_u32_le(p, 6100, 1030251380) + k_put_u32_le(p, 6104, 1497713444) + k_put_u32_le(p, 6108, 641605666) + k_put_u32_le(p, 6112, 1696611122) + k_put_u32_le(p, 6116, 544500088) + k_put_u32_le(p, 6120, 2099264305) + k_put_u32_le(p, 6124, 1768453898) + k_put_u32_le(p, 6128, 1226859884) + k_put_u32_le(p, 6132, 540889926) + k_put_u32_le(p, 6136, 1684104562) + k_put_u32_le(p, 6140, 544353568);
effect(mmap) fn init_w_96(p:int) -> int = k_put_u32_le(p, 6144, 543975775) + k_put_u32_le(p, 6148, 1528855676) + k_put_u32_le(p, 6152, 544091424) + k_put_u32_le(p, 6156, 1767842850) + k_put_u32_le(p, 6160, 1562387052) + k_put_u32_le(p, 6164, 1868832827) + k_put_u32_le(p, 6168, 1935762208) + k_put_u32_le(p, 6172, 606216293) + k_put_u32_le(p, 6176, 577530207) + k_put_u32_le(p, 6180, 544106784) + k_put_u32_le(p, 6184, 1886218535) + k_put_u32_le(p, 6188, 544502383) + k_put_u32_le(p, 6192, 539568679) + k_put_u32_le(p, 6196, 706755387) + k_put_u32_le(p, 6200, 1919950889) + k_put_u32_le(p, 6204, 1718906473);
effect(mmap) fn init_w_97(p:int) -> int = k_put_u32_le(p, 6208, 1931814688) + k_put_u32_le(p, 6212, 539455068) + k_put_u32_le(p, 6216, 1767842850) + k_put_u32_le(p, 6220, 991961708) + k_put_u32_le(p, 6224, 1936007227) + k_put_u32_le(p, 6228, 540762977) + k_put_u32_le(p, 6232, 1701736292) + k_put_u32_le(p, 6236, 572537888) + k_put_u32_le(p, 6240, 1413565732) + k_put_u32_le(p, 6244, 540942370) + k_put_u32_le(p, 6248, 1331110946) + k_put_u32_le(p, 6252, 607079250) + k_put_u32_le(p, 6256, 1497713531) + k_put_u32_le(p, 6260, 1869491837) + k_put_u32_le(p, 6264, 779119977) + k_put_u32_le(p, 6268, 170029927);
effect(mmap) fn init_w_98(p:int) -> int = k_put_u32_le(p, 6272, 1852404336) + k_put_u32_le(p, 6276, 656434804) + k_put_u32_le(p, 6280, 1851552549) + k_put_u32_le(p, 6284, 606216231) + k_put_u32_le(p, 6288, 1263685463) + k_put_u32_le(p, 6292, 1266361391) + k_put_u32_le(p, 6296, 779966789) + k_put_u32_le(p, 6300, 1835626350) + k_put_u32_le(p, 6304, 1936141936) + k_put_u32_le(p, 6308, 1044258850) + k_put_u32_le(p, 6312, 1143218720) + k_put_u32_le(p, 6316, 1180651589) + k_put_u32_le(p, 6320, 1397050441) + k_put_u32_le(p, 6324, 1162086946) + k_put_u32_le(p, 6328, 1329815376) + k_put_u32_le(p, 6332, 1028935253);
effect(mmap) fn init_w_99(p:int) -> int = k_put_u32_le(p, 6336, 1143482404) + k_put_u32_le(p, 6340, 1130319941) + k_put_u32_le(p, 6344, 1414419791) + k_put_u32_le(p, 6348, 824191776) + k_put_u32_le(p, 6352, 1678387497) + k_put_u32_le(p, 6356, 543518319) + k_put_u32_le(p, 6360, 606216252) + k_put_u32_le(p, 6364, 1599096132) + k_put_u32_le(p, 6368, 1414744396) + k_put_u32_le(p, 6372, 1279870559) + k_put_u32_le(p, 6376, 1527390789) + k_put_u32_le(p, 6380, 1143218720) + k_put_u32_le(p, 6384, 1130319941) + k_put_u32_le(p, 6388, 1414419791) + k_put_u32_le(p, 6392, 1731010594) + k_put_u32_le(p, 6396, 808788069);
effect(mmap) fn init_w_100(p:int) -> int = k_put_u32_le(p, 6400, 2082495776) + k_put_u32_le(p, 6404, 544940156) + k_put_u32_le(p, 6408, 1869112165) + k_put_u32_le(p, 6412, 1397170720) + k_put_u32_le(p, 6416, 1297699679) + k_put_u32_le(p, 6420, 1380930643) + k_put_u32_le(p, 6424, 1163288389) + k_put_u32_le(p, 6428, 1497778514) + k_put_u32_le(p, 6432, 1229014589) + k_put_u32_le(p, 6436, 1701060684) + k_put_u32_le(p, 6440, 608007024) + k_put_u32_le(p, 6444, 1599096132) + k_put_u32_le(p, 6448, 1314213699) + k_put_u32_le(p, 6452, 1009262676) + k_put_u32_le(p, 6456, 573124661) + k_put_u32_le(p, 6460, 841367072);
effect(mmap) fn init_w_101(p:int) -> int = k_put_u32_le(p, 6464, 2019893307) + k_put_u32_le(p, 6468, 824210537) + k_put_u32_le(p, 6472, 175972411) + k_put_u32_le(p, 6476, 1818847351) + k_put_u32_le(p, 6480, 1179197541) + k_put_u32_le(p, 6484, 1914715475) + k_put_u32_le(p, 6488, 543449445) + k_put_u32_le(p, 6492, 1595961901) + k_put_u32_le(p, 6496, 2082499689) + k_put_u32_le(p, 6500, 542843004) + k_put_u32_le(p, 6504, 572550701) + k_put_u32_le(p, 6508, 1818844964) + k_put_u32_le(p, 6512, 995958818) + k_put_u32_le(p, 6516, 544171040) + k_put_u32_le(p, 6520, 1702060387) + k_put_u32_le(p, 6524, 1596203552);
effect(mmap) fn init_w_102(p:int) -> int = k_put_u32_le(p, 6528, 539126889) + k_put_u32_le(p, 6532, 656436841) + k_put_u32_le(p, 6536, 1869639017) + k_put_u32_le(p, 6540, 656438386) + k_put_u32_le(p, 6544, 991963434) + k_put_u32_le(p, 6548, 690626619) + k_put_u32_le(p, 6552, 1769107488) + k_put_u32_le(p, 6556, 543585390) + k_put_u32_le(p, 6560, 1551050023) + k_put_u32_le(p, 6564, 572532590) + k_put_u32_le(p, 6568, 1818844964) + k_put_u32_le(p, 6572, 993730594) + k_put_u32_le(p, 6576, 1634952480) + k_put_u32_le(p, 6580, 1679833955) + k_put_u32_le(p, 6584, 543518319) + k_put_u32_le(p, 6588, 606216252);
effect(mmap) fn init_w_103(p:int) -> int = k_put_u32_le(p, 6592, 1263685463) + k_put_u32_le(p, 6596, 1852793647) + k_put_u32_le(p, 6600, 1701672307) + k_put_u32_le(p, 6604, 1633902450) + k_put_u32_le(p, 6608, 1936141939) + k_put_u32_le(p, 6612, 540942370) + k_put_u32_le(p, 6616, 1331110946) + k_put_u32_le(p, 6620, 1697598290) + k_put_u32_le(p, 6624, 2037544046) + k_put_u32_le(p, 6628, 1701602143) + k_put_u32_le(p, 6632, 1731096161) + k_put_u32_le(p, 6636, 1376395891) + k_put_u32_le(p, 6640, 1026641493) + k_put_u32_le(p, 6644, 1331110946) + k_put_u32_le(p, 6648, 1915702098) + k_put_u32_le(p, 6652, 774991477);
effect(mmap) fn init_w_104(p:int) -> int = k_put_u32_le(p, 6656, 170027123) + k_put_u32_le(p, 6660, 843994450) + k_put_u32_le(p, 6664, 1461985853) + k_put_u32_le(p, 6668, 793465423) + k_put_u32_le(p, 6672, 846099826) + k_put_u32_le(p, 6676, 577270574) + k_put_u32_le(p, 6680, 1879735050) + k_put_u32_le(p, 6684, 1953393010) + k_put_u32_le(p, 6688, 623321190) + k_put_u32_le(p, 6692, 757932147) + k_put_u32_le(p, 6696, 1886220131) + k_put_u32_le(p, 6700, 543517801) + k_put_u32_le(p, 6704, 622883621) + k_put_u32_le(p, 6708, 572532595) + k_put_u32_le(p, 6712, 1380197415) + k_put_u32_le(p, 6716, 1380275785);
effect(mmap) fn init_w_105(p:int) -> int = k_put_u32_le(p, 6720, 572531239) + k_put_u32_le(p, 6724, 1331110951) + k_put_u32_le(p, 6728, 1697598290) + k_put_u32_le(p, 6732, 2037544046) + k_put_u32_le(p, 6736, 1701602143) + k_put_u32_le(p, 6740, 1731096161) + k_put_u32_le(p, 6744, 539109235) + k_put_u32_le(p, 6748, 1461987106) + k_put_u32_le(p, 6752, 793465423) + k_put_u32_le(p, 6756, 829715823) + k_put_u32_le(p, 6760, 1718379822) + k_put_u32_le(p, 6764, 1997152807) + k_put_u32_le(p, 6768, 1701603688) + k_put_u32_le(p, 6772, 1397115168) + k_put_u32_le(p, 6776, 1701978173) + k_put_u32_le(p, 6780, 757097569);
effect(mmap) fn init_w_106(p:int) -> int = k_put_u32_le(p, 6784, 997007474) + k_put_u32_le(p, 6788, 544171040) + k_put_u32_le(p, 6792, 1852404336) + k_put_u32_le(p, 6796, 656434804) + k_put_u32_le(p, 6800, 1680682272) + k_put_u32_le(p, 6804, 622882917) + k_put_u32_le(p, 6808, 572532595) + k_put_u32_le(p, 6812, 661464103) + k_put_u32_le(p, 6816, 1679833890) + k_put_u32_le(p, 6820, 543518319) + k_put_u32_le(p, 6824, 606216252) + k_put_u32_le(p, 6828, 1599096132) + k_put_u32_le(p, 6832, 1162627398) + k_put_u32_le(p, 6836, 1879712339) + k_put_u32_le(p, 6840, 1953393010) + k_put_u32_le(p, 6844, 539435110);
effect(mmap) fn init_w_107(p:int) -> int = k_put_u32_le(p, 6848, 1701981485) + k_put_u32_le(p, 6852, 1852795239) + k_put_u32_le(p, 6856, 540024947) + k_put_u32_le(p, 6860, 1668492589) + k_put_u32_le(p, 6864, 1918987361) + k_put_u32_le(p, 6868, 540090483) + k_put_u32_le(p, 6872, 1668492589) + k_put_u32_le(p, 6876, 1918987361) + k_put_u32_le(p, 6880, 1936028205) + k_put_u32_le(p, 6884, 1551133813) + k_put_u32_le(p, 6888, 2097817454) + k_put_u32_le(p, 6892, 572538400) + k_put_u32_le(p, 6896, 1314214436) + k_put_u32_le(p, 6900, 2064261681) + k_put_u32_le(p, 6904, 1769107466) + k_put_u32_le(p, 6908, 543585390);
effect(mmap) fn init_w_108(p:int) -> int = k_put_u32_le(p, 6912, 544417063) + k_put_u32_le(p, 6916, 1868770605) + k_put_u32_le(p, 6920, 1818849389) + k_put_u32_le(p, 6924, 1931812965) + k_put_u32_le(p, 6928, 661857568) + k_put_u32_le(p, 6932, 606544416) + k_put_u32_le(p, 6936, 1447645764) + k_put_u32_le(p, 6940, 573002309) + k_put_u32_le(p, 6944, 606544416) + k_put_u32_le(p, 6948, 1263685463) + k_put_u32_le(p, 6952, 1953391919) + k_put_u32_le(p, 6956, 1667201394) + k_put_u32_le(p, 6960, 1851876716) + k_put_u32_le(p, 6964, 661874478) + k_put_u32_le(p, 6968, 656547874) + k_put_u32_le(p, 6972, 1380931364);
effect(mmap) fn init_w_109(p:int) -> int = k_put_u32_le(p, 6976, 1970220875) + k_put_u32_le(p, 6980, 1697526388) + k_put_u32_le(p, 6984, 573007468) + k_put_u32_le(p, 6988, 1768453898) + k_put_u32_le(p, 6992, 1226859884) + k_put_u32_le(p, 6996, 540889926) + k_put_u32_le(p, 7000, 1684104562) + k_put_u32_le(p, 7004, 544353568) + k_put_u32_le(p, 7008, 1679833965) + k_put_u32_le(p, 7012, 1919950959) + k_put_u32_le(p, 7016, 1718906473) + k_put_u32_le(p, 7020, 757081888) + k_put_u32_le(p, 7024, 1885692973) + k_put_u32_le(p, 7028, 661857568) + k_put_u32_le(p, 7032, 606544416) + k_put_u32_le(p, 7036, 992094061);
effect(mmap) fn init_w_110(p:int) -> int = k_put_u32_le(p, 7040, 1852793888) + k_put_u32_le(p, 7044, 540811365) + k_put_u32_le(p, 7048, 1162093602) + k_put_u32_le(p, 7052, 1229348688) + k_put_u32_le(p, 7056, 575882572) + k_put_u32_le(p, 7060, 1769107466) + k_put_u32_le(p, 7064, 543585390) + k_put_u32_le(p, 7068, 757932071) + k_put_u32_le(p, 7072, 1768383858) + k_put_u32_le(p, 7076, 544435823) + k_put_u32_le(p, 7080, 757932080) + k_put_u32_le(p, 7084, 1818321779) + k_put_u32_le(p, 7088, 544436833) + k_put_u32_le(p, 7092, 757932081) + k_put_u32_le(p, 7096, 1818321779) + k_put_u32_le(p, 7100, 1915581025);
effect(mmap) fn init_w_111(p:int) -> int = k_put_u32_le(p, 7104, 1819636581) + k_put_u32_le(p, 7108, 661544052) + k_put_u32_le(p, 7112, 1042316554) + k_put_u32_le(p, 7116, 1378099744) + k_put_u32_le(p, 7120, 573722197) + k_put_u32_le(p, 7124, 543716106) + k_put_u32_le(p, 7128, 1431446562) + k_put_u32_le(p, 7132, 170013006) + k_put_u32_le(p, 7136, 572549235) + k_put_u32_le(p, 7140, 1314214436) + k_put_u32_le(p, 7144, 1208623666) + k_put_u32_le(p, 7148, 606223665) + k_put_u32_le(p, 7152, 1378099752) + k_put_u32_le(p, 7156, 1599360847) + k_put_u32_le(p, 7160, 793921860) + k_put_u32_le(p, 7164, 1718379891);
effect(mmap) fn init_w_112(p:int) -> int = k_put_u32_le(p, 7168, 1953722216) + k_put_u32_le(p, 7172, 1920299053) + k_put_u32_le(p, 7176, 1936141669) + k_put_u32_le(p, 7180, 1852400175) + k_put_u32_le(p, 7184, 1601398575) + k_put_u32_le(p, 7188, 1601597029) + k_put_u32_le(p, 7192, 1667594341) + k_put_u32_le(p, 7196, 1718379822) + k_put_u32_le(p, 7200, 606216226) + k_put_u32_le(p, 7204, 1414483794) + k_put_u32_le(p, 7208, 1380533343) + k_put_u32_le(p, 7212, 1919120175) + k_put_u32_le(p, 7216, 1937010793) + k_put_u32_le(p, 7220, 1920299055) + k_put_u32_le(p, 7224, 1936141669) + k_put_u32_le(p, 7228, 1601398575);
effect(mmap) fn init_w_113(p:int) -> int = k_put_u32_le(p, 7232, 1701602674) + k_put_u32_le(p, 7236, 1600484193) + k_put_u32_le(p, 7240, 1818322291) + k_put_u32_le(p, 7244, 1718379822) + k_put_u32_le(p, 7248, 757932066) + k_put_u32_le(p, 7252, 845244531) + k_put_u32_le(p, 7256, 572536373) + k_put_u32_le(p, 7260, 1380931364) + k_put_u32_le(p, 7264, 1970220875) + k_put_u32_le(p, 7268, 1697526132) + k_put_u32_le(p, 7272, 690120300) + k_put_u32_le(p, 7276, 843581986) + k_put_u32_le(p, 7280, 673456701) + k_put_u32_le(p, 7284, 1330783266) + k_put_u32_le(p, 7288, 1147098191) + k_put_u32_le(p, 7292, 1932481097);
effect(mmap) fn init_w_114(p:int) -> int = k_put_u32_le(p, 7296, 1751542885) + k_put_u32_le(p, 7300, 762606447) + k_put_u32_le(p, 7304, 1701999984) + k_put_u32_le(p, 7308, 796092205) + k_put_u32_le(p, 7312, 795765090) + k_put_u32_le(p, 7316, 1700754279) + k_put_u32_le(p, 7320, 1700755054) + k_put_u32_le(p, 7324, 778265976) + k_put_u32_le(p, 7328, 577137765) + k_put_u32_le(p, 7332, 1378099744) + k_put_u32_le(p, 7336, 1599360847) + k_put_u32_le(p, 7340, 793921860) + k_put_u32_le(p, 7344, 1769104243) + k_put_u32_le(p, 7348, 796095600) + k_put_u32_le(p, 7352, 1701999984) + k_put_u32_le(p, 7356, 796092205);
effect(mmap) fn init_w_115(p:int) -> int = k_put_u32_le(p, 7360, 1918858087) + k_put_u32_le(p, 7364, 1634036837) + k_put_u32_le(p, 7368, 1935631731) + k_put_u32_le(p, 7372, 778854757) + k_put_u32_le(p, 7376, 577137765) + k_put_u32_le(p, 7380, 1932340512) + k_put_u32_le(p, 7384, 892494184) + k_put_u32_le(p, 7388, 606216246) + k_put_u32_le(p, 7392, 1263685463) + k_put_u32_le(p, 7396, 1953853231) + k_put_u32_le(p, 7400, 1818570290) + k_put_u32_le(p, 7404, 573121126) + k_put_u32_le(p, 7408, 572545802) + k_put_u32_le(p, 7412, 573655076) + k_put_u32_le(p, 7416, 572538144) + k_put_u32_le(p, 7420, 573720612);
effect(mmap) fn init_w_116(p:int) -> int = k_put_u32_le(p, 7424, 2082495776) + k_put_u32_le(p, 7428, 544940156) + k_put_u32_le(p, 7432, 1869112165) + k_put_u32_le(p, 7436, 1397170720) + k_put_u32_le(p, 7440, 1297699679) + k_put_u32_le(p, 7444, 1380930643) + k_put_u32_le(p, 7448, 1163288389) + k_put_u32_le(p, 7452, 1497778514) + k_put_u32_le(p, 7456, 1229014589) + k_put_u32_le(p, 7460, 1869488204) + k_put_u32_le(p, 7464, 1952801902) + k_put_u32_le(p, 7468, 1768780389) + k_put_u32_le(p, 7472, 1953720686) + k_put_u32_le(p, 7476, 606102377) + k_put_u32_le(p, 7480, 555757896) + k_put_u32_le(p, 7484, 1210327101);
effect(mmap) fn init_w_117(p:int) -> int = k_put_u32_le(p, 7488, 1042293298) + k_put_u32_le(p, 7492, 540750374) + k_put_u32_le(p, 7496, 1953069157) + k_put_u32_le(p, 7500, 540750112) + k_put_u32_le(p, 7504, 1095764605) + k_put_u32_le(p, 7508, 574442307) + k_put_u32_le(p, 7512, 1330598436) + k_put_u32_le(p, 7516, 1229217620) + k_put_u32_le(p, 7520, 1702047570) + k_put_u32_le(p, 7524, 1869112940) + k_put_u32_le(p, 7528, 1882027123) + k_put_u32_le(p, 7532, 761623157) + k_put_u32_le(p, 7536, 1647276903) + k_put_u32_le(p, 7540, 1731161705) + k_put_u32_le(p, 7544, 1634754419) + k_put_u32_le(p, 7548, 1818192739);
effect(mmap) fn init_w_118(p:int) -> int = k_put_u32_le(p, 7552, 1818570341) + k_put_u32_le(p, 7556, 1326064230) + k_put_u32_le(p, 7560, 606223684) + k_put_u32_le(p, 7564, 1414483794) + k_put_u32_le(p, 7568, 1380533343) + k_put_u32_le(p, 7572, 1818587951) + k_put_u32_le(p, 7576, 1936681062) + k_put_u32_le(p, 7580, 1970285940) + k_put_u32_le(p, 7584, 1731028338) + k_put_u32_le(p, 7588, 1768042355) + k_put_u32_le(p, 7592, 1936142190) + k_put_u32_le(p, 7596, 1600417631) + k_put_u32_le(p, 7600, 1684104562) + k_put_u32_le(p, 7604, 1718379822) + k_put_u32_le(p, 7608, 1313147426) + k_put_u32_le(p, 7612, 1480941398);
effect(mmap) fn init_w_119(p:int) -> int = k_put_u32_le(p, 7616, 574440261) + k_put_u32_le(p, 7620, 1330598436) + k_put_u32_le(p, 7624, 1229217620) + k_put_u32_le(p, 7628, 1702047570) + k_put_u32_le(p, 7632, 1869112940) + k_put_u32_le(p, 7636, 1882027123) + k_put_u32_le(p, 7640, 761623157) + k_put_u32_le(p, 7644, 1647276903) + k_put_u32_le(p, 7648, 1731161705) + k_put_u32_le(p, 7652, 1852137331) + k_put_u32_le(p, 7656, 2019909494) + k_put_u32_le(p, 7660, 1697538917) + k_put_u32_le(p, 7664, 170026604) + k_put_u32_le(p, 7668, 1095771170) + k_put_u32_le(p, 7672, 539118403) + k_put_u32_le(p, 7676, 540292725);
effect(mmap) fn init_w_120(p:int) -> int = k_put_u32_le(p, 7680, 540028977) + k_put_u32_le(p, 7684, 606216316) + k_put_u32_le(p, 7688, 1599491653) + k_put_u32_le(p, 7692, 1128618053) + k_put_u32_le(p, 7696, 606216226) + k_put_u32_le(p, 7700, 1263685463) + k_put_u32_le(p, 7704, 1953853231) + k_put_u32_le(p, 7708, 1818570289) + k_put_u32_le(p, 7712, 1042293350) + k_put_u32_le(p, 7716, 1461985824) + k_put_u32_le(p, 7720, 793465423) + k_put_u32_le(p, 7724, 779384175) + k_put_u32_le(p, 7728, 577661282) + k_put_u32_le(p, 7732, 1397051914) + k_put_u32_le(p, 7736, 673456701) + k_put_u32_le(p, 7740, 1146037282);
effect(mmap) fn init_w_121(p:int) -> int = k_put_u32_le(p, 7744, 912859170) + k_put_u32_le(p, 7748, 540811316) + k_put_u32_le(p, 7752, 1331110946) + k_put_u32_le(p, 7756, 1865370450) + k_put_u32_le(p, 7760, 1647211637) + k_put_u32_le(p, 7764, 539127401) + k_put_u32_le(p, 7768, 544940156) + k_put_u32_le(p, 7772, 1684104562) + k_put_u32_le(p, 7776, 544353568) + k_put_u32_le(p, 7780, 1936877926) + k_put_u32_le(p, 7784, 1918836852) + k_put_u32_le(p, 7788, 997487461) + k_put_u32_le(p, 7792, 1769107488) + k_put_u32_le(p, 7796, 543585390) + k_put_u32_le(p, 7800, 661857575) + k_put_u32_le(p, 7804, 1713644064);
effect(mmap) fn init_w_122(p:int) -> int = k_put_u32_le(p, 7808, 1953722985) + k_put_u32_le(p, 7812, 2099264290) + k_put_u32_le(p, 7816, 1158292009) + k_put_u32_le(p, 7820, 1128616024) + k_put_u32_le(p, 7824, 1027884372) + k_put_u32_le(p, 7828, 842019634) + k_put_u32_le(p, 7832, 572545802) + k_put_u32_le(p, 7836, 1397051940) + k_put_u32_le(p, 7840, 540876834) + k_put_u32_le(p, 7844, 1480926242) + k_put_u32_le(p, 7848, 1413694800) + k_put_u32_le(p, 7852, 539116613) + k_put_u32_le(p, 7856, 2088509533) + k_put_u32_le(p, 7860, 1696627488) + k_put_u32_le(p, 7864, 544172131) + k_put_u32_le(p, 7868, 1599293218);
effect(mmap) fn init_w_123(p:int) -> int = k_put_u32_le(p, 7872, 1397578067) + k_put_u32_le(p, 7876, 1163022164) + k_put_u32_le(p, 7880, 1380275807) + k_put_u32_le(p, 7884, 1029260873) + k_put_u32_le(p, 7888, 1279869254) + k_put_u32_le(p, 7892, 1953457952) + k_put_u32_le(p, 7896, 1163011133) + k_put_u32_le(p, 7900, 2019893331) + k_put_u32_le(p, 7904, 1952671088) + k_put_u32_le(p, 7908, 608003173) + k_put_u32_le(p, 7912, 1162893381) + k_put_u32_le(p, 7916, 1145394243) + k_put_u32_le(p, 7920, 641605666) + k_put_u32_le(p, 7924, 1696611122) + k_put_u32_le(p, 7928, 544500088) + k_put_u32_le(p, 7932, 2099264305);
effect(mmap) fn init_w_124(p:int) -> int = k_put_u32_le(p, 7936, 1751344394) + k_put_u32_le(p, 7940, 1193418863) + k_put_u32_le(p, 7944, 1498636115) + k_put_u32_le(p, 7948, 1330926413) + k_put_u32_le(p, 7952, 1163871570) + k_put_u32_le(p, 7956, 1113539890) + k_put_u32_le(p, 7960, 1145850197) + k_put_u32_le(p, 7964, 1396789309) + k_put_u32_le(p, 7968, 1869422675) + k_put_u32_le(p, 7972, 1701606756) + k_put_u32_le(p, 7976, 1126448499) + k_put_u32_le(p, 7980, 1414419791) + k_put_u32_le(p, 7984, 1885692960) + k_put_u32_le(p, 7988, 1143225715) + k_put_u32_le(p, 7992, 1130319941) + k_put_u32_le(p, 7996, 1414419791);
effect(mmap) fn init_w_125(p:int) -> int = k_put_u32_le(p, 8000, 1952801824) + k_put_u32_le(p, 8004, 1970435133) + k_put_u32_le(p, 8008, 1818566757) + k_put_u32_le(p, 8012, 673463654) + k_put_u32_le(p, 8016, 1129522210) + k_put_u32_le(p, 8020, 1414547794) + k_put_u32_le(p, 8024, 1380533343) + k_put_u32_le(p, 8028, 1920299055) + k_put_u32_le(p, 8032, 1936141669) + k_put_u32_le(p, 8036, 1601398575) + k_put_u32_le(p, 8040, 2053731174) + k_put_u32_le(p, 8044, 1818570341) + k_put_u32_le(p, 8048, 572531302) + k_put_u32_le(p, 8052, 1380931364) + k_put_u32_le(p, 8056, 1970220875) + k_put_u32_le(p, 8060, 1697526132);
effect(mmap) fn init_w_126(p:int) -> int = k_put_u32_le(p, 8064, 690120300) + k_put_u32_le(p, 8068, 1752375362) + k_put_u32_le(p, 8072, 909455969) + k_put_u32_le(p, 8076, 826811453) + k_put_u32_le(p, 8080, 1836413728) + k_put_u32_le(p, 8084, 1163011133) + k_put_u32_le(p, 8088, 2097816147) + k_put_u32_le(p, 8092, 543582474) + k_put_u32_le(p, 8096, 606216283) + k_put_u32_le(p, 8100, 757080611) + k_put_u32_le(p, 8104, 824210540) + k_put_u32_le(p, 8108, 540761376) + k_put_u32_le(p, 8112, 1852139636) + k_put_u32_le(p, 8116, 1751344394) + k_put_u32_le(p, 8120, 1428299887) + k_put_u32_le(p, 8124, 1701273971);
effect(mmap) fn init_w_127(p:int) -> int = k_put_u32_le(p, 8128, 807673914) + k_put_u32_le(p, 8132, 1852406560) + k_put_u32_le(p, 8136, 1769763945) + k_put_u32_le(p, 8140, 1936025454) + k_put_u32_le(p, 8144, 1953705332) + k_put_u32_le(p, 8148, 1969388644) + k_put_u32_le(p, 8152, 2086956137) + k_put_u32_le(p, 8156, 1769104758) + k_put_u32_le(p, 8160, 545093990) + k_put_u32_le(p, 8164, 573451822) + k_put_u32_le(p, 8168, 841367072) + k_put_u32_le(p, 8172, 1769497866) + k_put_u32_le(p, 8176, 171057268) + k_put_u32_le(p, 8180, 1393191270) + k_put_u32_le(p, 8184, 574440021) + k_put_u32_le(p, 8188, 170012964);
effect(mmap) fn init_w_128(p:int) -> int = k_put_u32_le(p, 8192, 1718184051) + k_put_u32_le(p, 8196, 1633880692) + k_put_u32_le(p, 8200, 572548467) + k_put_u32_le(p, 8204, 1112888100) + k_put_u32_le(p, 8208, 1852383266) + k_put_u32_le(p, 8212, 1768843530) + k_put_u32_le(p, 8216, 1663052148) + k_put_u32_le(p, 8220, 1767859309) + k_put_u32_le(p, 8224, 544500078) + k_put_u32_le(p, 8228, 574628898) + k_put_u32_le(p, 8232, 171653920) + k_put_u32_le(p, 8236, 1701277289) + k_put_u32_le(p, 8240, 1932358771) + k_put_u32_le(p, 8244, 539583604) + k_put_u32_le(p, 8248, 1600417123) + k_put_u32_le(p, 8252, 1701277289);
effect(mmap) fn init_w_129(p:int) -> int = k_put_u32_le(p, 8256, 1935635571) + k_put_u32_le(p, 8260, 572548212) + k_put_u32_le(p, 8264, 539115556) + k_put_u32_le(p, 8268, 1644837691) + k_put_u32_le(p, 8272, 1684826485) + k_put_u32_le(p, 8276, 1414728233) + k_put_u32_le(p, 8280, 1027953231) + k_put_u32_le(p, 8284, 573645858) + k_put_u32_le(p, 8288, 1313153083) + k_put_u32_le(p, 8292, 1029263956) + k_put_u32_le(p, 8296, 573711394) + k_put_u32_le(p, 8300, 1431248955) + k_put_u32_le(p, 8304, 606223700) + k_put_u32_le(p, 8308, 540746291) + k_put_u32_le(p, 8312, 1718184051) + k_put_u32_le(p, 8316, 171122804);
effect(mmap) fn init_w_130(p:int) -> int = k_put_u32_le(p, 8320, 1381259333) + k_put_u32_le(p, 8324, 1279680321) + k_put_u32_le(p, 8328, 1028867905) + k_put_u32_le(p, 8332, 573187106) + k_put_u32_le(p, 8336, 1684890378) + k_put_u32_le(p, 8340, 1769300575) + k_put_u32_le(p, 8344, 572548204) + k_put_u32_le(p, 8348, 1330926372) + k_put_u32_le(p, 8352, 539116882) + k_put_u32_le(p, 8356, 1313154082) + k_put_u32_le(p, 8360, 576279124) + k_put_u32_le(p, 8364, 1327768096) + k_put_u32_le(p, 8368, 170021973) + k_put_u32_le(p, 8372, 1980382011) + k_put_u32_le(p, 8376, 1718186597) + k_put_u32_le(p, 8380, 1663052153);
effect(mmap) fn init_w_131(p:int) -> int = k_put_u32_le(p, 8384, 1985963117) + k_put_u32_le(p, 8388, 1718186597) + k_put_u32_le(p, 8392, 993730681) + k_put_u32_le(p, 8396, 539568650) + k_put_u32_le(p, 8400, 1869112165) + k_put_u32_le(p, 8404, 1851073056) + k_put_u32_le(p, 8408, 2003791467) + k_put_u32_le(p, 8412, 1970479214) + k_put_u32_le(p, 8416, 1836016482) + k_put_u32_le(p, 8420, 1684955501) + k_put_u32_le(p, 8424, 1394876474) + k_put_u32_le(p, 8428, 539116117) + k_put_u32_le(p, 8432, 993142334) + k_put_u32_le(p, 8436, 1769497888) + k_put_u32_le(p, 8440, 540156020) + k_put_u32_le(p, 8444, 1695169339);
effect(mmap) fn init_w_132(p:int) -> int = k_put_u32_le(p, 8448, 174285171) + k_put_u32_le(p, 8452, 1599293184) + k_put_u32_le(p, 8456, 1397578067) + k_put_u32_le(p, 8460, 1163022164) + k_put_u32_le(p, 8464, 1160922463) + k_put_u32_le(p, 8468, 1230324319) + k_put_u32_le(p, 8472, 1346192460) + k_put_u32_le(p, 8476, 5460801) + k_put_u32_le(p, 8480, 1398756167) + k_put_u32_le(p, 8484, 1414745433) + k_put_u32_le(p, 8488, 1598378575) + k_put_u32_le(p, 8492, 1598370373) + k_put_u32_le(p, 8496, 1279874370) + k_put_u32_le(p, 8500, 1095122244) + k_put_u32_le(p, 8504, 674889);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p) + init_w_95(p);
effect(mmap) fn init_g_6(p:int) -> int = init_w_96(p) + init_w_97(p) + init_w_98(p) + init_w_99(p) + init_w_100(p) + init_w_101(p) + init_w_102(p) + init_w_103(p) + init_w_104(p) + init_w_105(p) + init_w_106(p) + init_w_107(p) + init_w_108(p) + init_w_109(p) + init_w_110(p) + init_w_111(p);
effect(mmap) fn init_g_7(p:int) -> int = init_w_112(p) + init_w_113(p) + init_w_114(p) + init_w_115(p) + init_w_116(p) + init_w_117(p) + init_w_118(p) + init_w_119(p) + init_w_120(p) + init_w_121(p) + init_w_122(p) + init_w_123(p) + init_w_124(p) + init_w_125(p) + init_w_126(p) + init_w_127(p);
effect(mmap) fn init_g_8(p:int) -> int = init_w_128(p) + init_w_129(p) + init_w_130(p) + init_w_131(p) + init_w_132(p);
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p) + init_g_6(p) + init_g_7(p) + init_g_8(p);
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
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
  let uc = k_put_u64_le(ctx, 0, pool) + k_put_u64_le(ctx, 8, st) + k_put_u64_le(ctx, 16, pfd) + k_put_u64_le(ctx, 24, wstat) + k_put_u64_le(ctx, 32, argv) + k_put_u64_le(ctx, 40, envp) + k_put_u64_le(ctx, 48, out_b) + k_put_u64_le(ctx, 56, 65536) in
  let ue = k_put_u64_le(envp, 0, pool + 13) + k_put_u64_le(envp, 8, 0) in
  let rc = run_sh(ctx + (uc + ue) * 0, pool + 79) in
  let ok = has_tok(ctx, pool + 8453, 26) in
  let nout = k_get_u64_le(ctx, 96) in
  rc != 0 || ok < 0 ? fail_msg(pool + 8480 + (rc + ok + nout) * 0, 1) :
  let w = sys_write(1, out_b + (rc + ok) * 0, nout) in
  sys_exit(0 + w * 0);
