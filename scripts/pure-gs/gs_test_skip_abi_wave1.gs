import "std/slice.gs"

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
fn w29_test_skip__k_put_u32_le(b:int, o:int, v:int) -> int =
  let _0 = ksb(b, o, v & 255) in
  let _1 = ksb(b, o + 1, (v >> 8) & 255) in
  let _2 = ksb(b, o + 2, (v >> 16) & 255) in
  let _3 = ksb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn w29_test_skip__k_get_u32_le(b:int, o:int) -> int =
  kb(b, o) | (kb(b, o + 1) << 8) | (kb(b, o + 2) << 16) | (kb(b, o + 3) << 24);

effect(mmap)
fn w29_test_skip__k_put_u64_le(b:int, o:int, v:int) -> int =
  let _0 = w29_test_skip__k_put_u32_le(b, o, v & 4294967295) in
  let _1 = w29_test_skip__k_put_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
fn w29_test_skip__k_get_u64_le(b:int, o:int) -> int =
  w29_test_skip__k_get_u32_le(b, o) | (w29_test_skip__k_get_u32_le(b, o + 4) << 32);

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---
effect(mmap)
fn w29_test_skip__arena_init(base:int, cap:int) -> int =
  let _0 = w29_test_skip__k_put_u64_le(base, 0, cap) in
  let _1 = w29_test_skip__k_put_u64_le(base, 8, 32) in
  let _2 = w29_test_skip__k_put_u64_le(base, 16, 0) in
  let _3 = w29_test_skip__k_put_u64_le(base, 24, 32) in
  base + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn arena_cap(a:int) -> int = a <= 0 ? 0 : w29_test_skip__k_get_u64_le(a, 0);
effect(mmap) fn arena_used(a:int) -> int = a <= 0 ? 0 : w29_test_skip__k_get_u64_le(a, 8);
effect(mmap) fn arena_allocs(a:int) -> int = a <= 0 ? 0 : w29_test_skip__k_get_u64_le(a, 16);
effect(mmap) fn arena_hwm(a:int) -> int = a <= 0 ? 0 : w29_test_skip__k_get_u64_le(a, 24);

effect(mmap)
fn w29_test_skip__arena_alloc(a:int, sz:int) -> int =
  a <= 0 || sz <= 0 ? 0 :
  let cap = w29_test_skip__k_get_u64_le(a, 0) in
  let cur = w29_test_skip__k_get_u64_le(a, 8) in
  let aligned = (sz + 7) & (0 - 8) in
  let next = cur + aligned in
  next > cap || next < cur ? 0 :
  let _u = w29_test_skip__k_put_u64_le(a, 8, next) in
  let cnt = w29_test_skip__k_get_u64_le(a, 16) in
  let _c = w29_test_skip__k_put_u64_le(a, 16, cnt + 1 + (_u & 0)) in
  let hwm = w29_test_skip__k_get_u64_le(a, 24) in
  let _h = next > hwm ? w29_test_skip__k_put_u64_le(a, 24, next + (_c & 0)) : (_c & 0) in
  a + cur + (_h & 0);

effect(mmap)
fn w29_test_skip__arena_reset(a:int) -> int = a <= 0 ? 0 : w29_test_skip__k_put_u64_le(a, 8, 32);

effect(mmap)
fn w29_test_skip__arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : n + w29_test_skip__k_memcpy(dst, 0, src, 0, n);

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---
effect(mmap)
fn w29_test_skip__slice_make(out:int, ptr:int, len:int) -> int =
  let _0 = w29_test_skip__k_put_u64_le(out, 0, ptr) in
  let _1 = w29_test_skip__k_put_u64_le(out, 8, len) in
  out + ((_0 + _1) & 0);

effect(mmap) fn slice_ptr(s:int) -> int = w29_test_skip__k_get_u64_le(s, 0);
effect(mmap) fn slice_len(s:int) -> int = w29_test_skip__k_get_u64_le(s, 8);

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---
effect(mmap)
fn w29_test_skip__k_memset_s(dst:int, i:int, val:int) -> int =
  let _w = ksb(dst, i, val) in dst + (_w & 0);

effect(mmap)
fn w29_test_skip__k_memset(dst:int, off:int, val:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(w29_test_skip__k_memset_s, n, dst + off, val) & 0);

effect(mmap)
fn w29_test_skip__k_memcpy_s(dst:int, i:int, src:int) -> int =
  let _w = ksb(dst, i, kb(src, i)) in dst + (_w & 0);

effect(mmap)
fn w29_test_skip__k_memcpy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(w29_test_skip__k_memcpy_s, n, dst + doff, src + soff) & 0);

effect(mmap)
fn w29_test_skip__k_memeq_s(a:int, i:int, scr:int) -> int =
  let b = w29_test_skip__k_get_u64_le(scr, 8) in
  let _u = kb(a, i) != kb(b, i) ? w29_test_skip__k_put_u32_le(scr, 0, 0) : 0 in
  a + (_u & 0);

effect(mmap)
fn w29_test_skip__k_memeq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _0 = w29_test_skip__k_put_u32_le(scr, 0, 1) in
  let _1 = w29_test_skip__k_put_u64_le(scr, 8, b + boff) in
  let _it = n > 0 ? iterate(w29_test_skip__k_memeq_s, n, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  w29_test_skip__k_get_u32_le(scr, 0 + (_it & 0));

effect(mmap)
fn w29_test_skip__slice_eq(a:int, b:int, scr:int) -> int =
  let la = slice_len(a) in
  la != slice_len(b) ? 0 :
  w29_test_skip__k_memeq(slice_ptr(a), 0, slice_ptr(b), 0, la, scr);

effect(mmap)
fn w29_test_skip__k_cstr_len_s(buf:int, i:int, scr:int) -> int =
  let _u = w29_test_skip__k_get_u32_le(scr, 0) == 1 ? 0 :
    kb(buf, i) == 0 ? w29_test_skip__k_put_u32_le(scr, 0, 1) :
    w29_test_skip__k_put_u32_le(scr, 4, w29_test_skip__k_get_u32_le(scr, 4) + 1) in
  buf + (_u & 0);

effect(mmap)
fn w29_test_skip__k_cstr_len(buf:int, off:int, maxn:int, scr:int) -> int =
  let _0 = w29_test_skip__k_put_u32_le(scr, 0, 0) in
  let _1 = w29_test_skip__k_put_u32_le(scr, 4, 0) in
  let _it = maxn > 0 ? iterate(w29_test_skip__k_cstr_len_s, maxn, buf + off, scr + ((_0 + _1) & 0)) : 0 in
  w29_test_skip__k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
fn w29_test_skip__k_cstr_eq_s(a:int, i:int, scr:int) -> int =
  let _u = w29_test_skip__k_get_u32_le(scr, 0) != 0 ? 0 :
    let b = w29_test_skip__k_get_u64_le(scr, 8) in
    let ca = kb(a, i) in
    let cb = kb(b, i) in
    ca != cb ? w29_test_skip__k_put_u32_le(scr, 0, 2) :
    ca == 0 ? w29_test_skip__k_put_u32_le(scr, 0, 1) : 0 in
  a + (_u & 0);

effect(mmap)
fn w29_test_skip__k_cstr_eq(a:int, aoff:int, b:int, boff:int, maxn:int, scr:int) -> int =
  let _0 = w29_test_skip__k_put_u32_le(scr, 0, 0) in
  let _1 = w29_test_skip__k_put_u64_le(scr, 8, b + boff) in
  let _it = maxn > 0 ? iterate(w29_test_skip__k_cstr_eq_s, maxn, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  w29_test_skip__k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 1 : 0;

effect(mmap)
fn w29_test_skip__k_put_cstr_s(dst:int, i:int, scr:int) -> int =
  let _u = w29_test_skip__k_get_u32_le(scr, 0) == 1 ? 0 :
    let src = w29_test_skip__k_get_u64_le(scr, 8) in
    let c = kb(src, i) in
    c == 0 ? w29_test_skip__k_put_u32_le(scr, 0, 1) :
    let _w = ksb(dst, i, c) in
    w29_test_skip__k_put_u32_le(scr, 4, i + 1 + (_w & 0)) in
  dst + (_u & 0);

effect(mmap)
fn w29_test_skip__k_put_cstr(dst:int, off:int, src:int, soff:int, scr:int) -> int =
  let _0 = w29_test_skip__k_put_u32_le(scr, 0, 0) in
  let _1 = w29_test_skip__k_put_u32_le(scr, 4, 0) in
  let _2 = w29_test_skip__k_put_u64_le(scr, 8, src + soff) in
  let _it = iterate(w29_test_skip__k_put_cstr_s, 4096, dst + off, scr + ((_0 + _1 + _2) & 0)) in
  off + w29_test_skip__k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
fn w29_test_skip__k_put_dec_rev_s(scr:int, i:int, unused:int) -> int =
  let v = w29_test_skip__k_get_u64_le(scr, 0) in
  let cnt = w29_test_skip__k_get_u32_le(scr, 8) in
  let _u = v == 0 && cnt > 0 ? 0 :
    let d = v % 10 in
    let _w = ksb(scr, 12 + cnt, 48 + d) in
    let _v = w29_test_skip__k_put_u64_le(scr, 0, v / 10) in
    w29_test_skip__k_put_u32_le(scr, 8, cnt + 1 + ((_w + _v) & 0)) in
  scr + (_u & 0);

effect(mmap)
fn w29_test_skip__k_put_dec_copy_s(dst:int, i:int, scr:int) -> int =
  let cnt = w29_test_skip__k_get_u32_le(scr, 8) in
  let _w = ksb(dst, i, kb(scr, 12 + cnt - 1 - i)) in
  dst + (_w & 0);

effect(mmap)
fn w29_test_skip__k_put_i64(buf:int, off:int, v:int, scr:int) -> int =
  let neg = v < 0 ? 1 : 0 in
  let av = v < 0 ? (0 - v) : v in
  let o0 = neg == 1 ? (let _m = ksb(buf, off, 45) in off + 1 + (_m & 0)) : off in
  let _0 = w29_test_skip__k_put_u64_le(scr, 0, av) in
  let _1 = w29_test_skip__k_put_u32_le(scr, 8, 0) in
  let _r = iterate(w29_test_skip__k_put_dec_rev_s, 20, scr + ((_0 + _1) & 0), 0) in
  let cnt = w29_test_skip__k_get_u32_le(scr, 8 + (_r & 0)) in
  let _c = iterate(w29_test_skip__k_put_dec_copy_s, cnt, buf + o0, scr) in
  o0 + cnt + (_c & 0);

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)
effect(mmap)
fn w29_test_skip__k_parse_i64_s(buf:int, i:int, scr:int) -> int =
  let _u = w29_test_skip__k_get_u32_le(scr, 12) == 1 ? 0 :
    let c = kb(buf, i) in
    c >= 48 && c <= 57 ?
      let acc = w29_test_skip__k_get_u64_le(scr, 0) in
      let _a = w29_test_skip__k_put_u64_le(scr, 0, acc * 10 + (c - 48)) in
      w29_test_skip__k_put_u32_le(scr, 8, 1 + (_a & 0)) :
      w29_test_skip__k_put_u32_le(scr, 12, 1) in
  buf + (_u & 0);

effect(mmap)
fn w29_test_skip__k_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  let neg = kb(buf, off) == 45 ? 1 : 0 in
  let o0 = neg == 1 ? off + 1 : off in
  let _0 = w29_test_skip__k_put_u64_le(scr, 0, 0) in
  let _1 = w29_test_skip__k_put_u32_le(scr, 8, 0) in
  let _2 = w29_test_skip__k_put_u32_le(scr, 12, 0) in
  let _it = maxn > 0 ? iterate(w29_test_skip__k_parse_i64_s, maxn, buf + o0, scr + ((_0 + _1 + _2) & 0)) : 0 in
  w29_test_skip__k_get_u32_le(scr, 8 + (_it & 0)) == 1 ?
    (neg == 1 ? (0 - w29_test_skip__k_get_u64_le(scr, 0)) : w29_test_skip__k_get_u64_le(scr, 0)) : 0;

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---
effect(mmap)
fn w29_test_skip__sb_init(sb:int, buf:int, cap:int) -> int =
  let _0 = w29_test_skip__k_put_u64_le(sb, 0, buf) in
  let _1 = w29_test_skip__k_put_u64_le(sb, 8, 0) in
  let _2 = w29_test_skip__k_put_u64_le(sb, 16, cap) in
  sb + ((_0 + _1 + _2) & 0);

effect(mmap) fn sb_ptr(sb:int) -> int = w29_test_skip__k_get_u64_le(sb, 0);
effect(mmap) fn sb_len(sb:int) -> int = w29_test_skip__k_get_u64_le(sb, 8);
effect(mmap) fn sb_cap(sb:int) -> int = w29_test_skip__k_get_u64_le(sb, 16);

effect(mmap)
fn w29_test_skip__sb_push_byte(sb:int, c:int) -> int =
  let ln = sb_len(sb) in
  ln >= sb_cap(sb) ? (0 - 1) :
  let _w = ksb(sb_ptr(sb), ln, c) in
  w29_test_skip__k_put_u64_le(sb, 8, ln + 1 + (_w & 0));

effect(mmap)
fn w29_test_skip__sb_push_slice(sb:int, ptr:int, n:int) -> int =
  let ln = sb_len(sb) in
  ln + n > sb_cap(sb) ? (0 - 1) :
  let _c = w29_test_skip__k_memcpy(sb_ptr(sb), ln, ptr, 0, n) in
  w29_test_skip__k_put_u64_le(sb, 8, ln + n + (_c & 0));

effect(mmap)
fn w29_test_skip__sb_push_cstr(sb:int, src:int, scr:int) -> int =
  let n = w29_test_skip__k_cstr_len(src, 0, 4096, scr) in
  w29_test_skip__sb_push_slice(sb, src, n);

effect(mmap)
fn w29_test_skip__sb_push_i64(sb:int, v:int, scr:int) -> int =
  let ln = sb_len(sb) in
  ln + 24 > sb_cap(sb) ? (0 - 1) :
  let e = w29_test_skip__k_put_i64(sb_ptr(sb), ln, v, scr) in
  w29_test_skip__k_put_u64_le(sb, 8, e);

effect(mmap)
fn w29_test_skip__sb_finish_cstr(sb:int) -> int =
  let ln = sb_len(sb) in
  let _z = ln < sb_cap(sb) ? ksb(sb_ptr(sb), ln, 0) : 0 in
  sb_ptr(sb) + (_z & 0);

// --- write_all_fd ---
effect(write,mmap)
fn w29_test_skip__k_write_all_s(buf:int, i:int, scr:int) -> int =
  let err = w29_test_skip__k_get_u32_le(scr, 8) in
  let rem = w29_test_skip__k_get_u32_le(scr, 4) in
  let _u = err != 0 || rem == 0 ? 0 :
    let w = k_fx_write(w29_test_skip__k_get_u32_le(scr, 12), buf + w29_test_skip__k_get_u32_le(scr, 0), rem) in
    w <= 0 ? w29_test_skip__k_put_u32_le(scr, 8, 1) :
    let _o = w29_test_skip__k_put_u32_le(scr, 0, w29_test_skip__k_get_u32_le(scr, 0) + w) in
    w29_test_skip__k_put_u32_le(scr, 4, rem - w + (_o & 0)) in
  buf + (_u & 0);

effect(write,mmap)
fn w29_test_skip__k_write_all_fd(fd:int, buf:int, off:int, n:int, scr:int) -> int =
  n <= 0 ? 0 :
  let _0 = w29_test_skip__k_put_u32_le(scr, 0, off) in
  let _1 = w29_test_skip__k_put_u32_le(scr, 4, n) in
  let _2 = w29_test_skip__k_put_u32_le(scr, 8, 0) in
  let _3 = w29_test_skip__k_put_u32_le(scr, 12, fd) in
  let _it = iterate(w29_test_skip__k_write_all_s, 64, buf, scr + ((_0 + _1 + _2 + _3) & 0)) in
  let err = w29_test_skip__k_get_u32_le(scr, 8 + (_it & 0)) in
  let rem = w29_test_skip__k_get_u32_le(scr, 4 + (_it & 0)) in
  err == 0 && rem == 0 ? 0 : (0 - 1);

effect(write,mmap)
fn w29_test_skip__k_print_buf(buf:int, len:int, scr:int) -> int = w29_test_skip__k_write_all_fd(1, buf, 0, len, scr);

// --- Ergonomic ASCII & path builders (zero-libc) ---
effect(mmap)
fn w29_test_skip__k_p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b + (_0 & 0), o + 1, c1) in
  o + 2 + (_1 & 0);

effect(mmap)
fn w29_test_skip__k_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  w29_test_skip__k_p2(b, w29_test_skip__k_p2(b, o, c0, c1), c2, c3);

effect(mmap)
fn w29_test_skip__k_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w29_test_skip__k_p4(b, w29_test_skip__k_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
fn w29_test_skip__k_pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
fn w29_test_skip__k_path_join(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = w29_test_skip__k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = w29_test_skip__k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---
effect(mmap)
fn w29_test_skip__arena_remaining(a:int) -> int =
  a <= 0 ? 0 :
  let cap = w29_test_skip__k_get_u64_le(a, 0) in
  let cur = w29_test_skip__k_get_u64_le(a, 8) in
  cur >= cap ? 0 : (cap - cur);

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
effect(mmap)
fn w29_test_skip__arena_alloc_slice(a:int, out_hdr:int, sz:int) -> int =
  (out_hdr <= 0 || sz <= 0) ? 401 :
  (a <= 0) ? 402 :
  let p = w29_test_skip__arena_alloc(a, sz) in
  p <= 0 ? 402 :
  let _w = w29_test_skip__slice_make(out_hdr, p, sz) in
  (_w & 0);
fn saw1_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn saw1_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn saw1_rd_u64(b:int, off:int) -> int =
  saw1_rd_u32(b, off) + (saw1_rd_u32(b, off + 4) << 32);

fn saw1_wr_u64(b:int, off:int, v:int) -> int =
  saw1_wr_u32(b, off, v & 4294967295) + saw1_wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn saw1_find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = saw1_rd_u64(st, 0) in
  let hlen = saw1_rd_u64(st, 8) in
  let ndl = saw1_rd_u64(st, 16) in
  let nlen = saw1_rd_u64(st, 24) in
  let off = saw1_rd_u64(st, 32) in
  let pos = saw1_rd_u64(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = saw1_wr_u64(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = saw1_wr_u64(st, 32, 0) + saw1_wr_u64(st, 40, pos + 1) in
    acc + u * 0
  );

fn w23_gs_test_skip_abi_wave1_2d1d1e_find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = saw1_wr_u64(st, 0, hay) + saw1_wr_u64(st, 8, hlen) + saw1_wr_u64(st, 16, ndl) + saw1_wr_u64(st, 24, nlen) + saw1_wr_u64(st, 32, 0) + saw1_wr_u64(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(saw1_find_sub_step, max_it + u * 0, 0 - 1, st);

effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

fn saw1_read_all_step(acc:int, i:int, st:int) -> int =
  let done = saw1_rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = saw1_rd_u64(st, 8) in
  let dst = saw1_rd_u64(st, 16) in
  let cap = saw1_rd_u64(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = saw1_wr_u64(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = saw1_wr_u64(st, 0, 1) in acc + u * 0) :
  acc + n;

fn saw1_read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = saw1_wr_u64(st, 0, 0) + saw1_wr_u64(st, 8, fd) + saw1_wr_u64(st, 16, dst) + saw1_wr_u64(st, 24, cap) in
  iterate(saw1_read_all_step, 256 + u * 0, 0, st);

effect(proc, mem, fs_ro, fs_rw) fn run_ctx(ctx:int) -> int =
  let st = saw1_rd_u64(ctx, 8) in
  let pfd = saw1_rd_u64(ctx, 16) in
  let wstat = saw1_rd_u64(ctx, 24) in
  let argv = saw1_rd_u64(ctx, 32) in
  let envp = saw1_rd_u64(ctx, 40) in
  let out_b = saw1_rd_u64(ctx, 48) in
  let out_cap = saw1_rd_u64(ctx, 56) in
  let argv0 = saw1_rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = saw1_rd_u32(pfd + r0 * 0, 0) in
  let pw = saw1_rd_u32(pfd + r0 * 0, 4) in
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
    let n = saw1_read_all_fd(pr + c1 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = saw1_rd_u32(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = saw1_wr_u64(ctx, 96, n) + saw1_wr_u64(ctx, 104, rc) in
    rc + u * 0
  );

fn saw1_fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

fn saw1_has_tok(ctx:int, tok:int, tlen:int) -> int =
  w23_gs_test_skip_abi_wave1_2d1d1e_find_sub(saw1_rd_u64(ctx, 48), saw1_rd_u64(ctx, 96), tok, tlen, saw1_rd_u64(ctx, 8) + 64);

fn saw1_run_sh(ctx:int, cmd:int) -> int =
  let pool = saw1_rd_u64(ctx, 0) in
  let argv = saw1_rd_u64(ctx, 32) in
  let ua = saw1_wr_u64(argv, 0, pool + 0) + saw1_wr_u64(argv, 8, pool + 10) + saw1_wr_u64(argv, 16, cmd) + saw1_wr_u64(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
fn saw1_init_w_0(p:int) -> int = saw1_wr_u32(p, 0, 1852400175) + saw1_wr_u32(p, 4, 1935761967) + saw1_wr_u32(p, 8, 1663893608) + saw1_wr_u32(p, 12, 1413566464) + saw1_wr_u32(p, 16, 1966030152) + saw1_wr_u32(p, 20, 1815048819) + saw1_wr_u32(p, 24, 1818321775) + saw1_wr_u32(p, 28, 1768059695) + saw1_wr_u32(p, 32, 1966029422) + saw1_wr_u32(p, 36, 1815048819) + saw1_wr_u32(p, 40, 1818321775) + saw1_wr_u32(p, 44, 1852400175) + saw1_wr_u32(p, 48, 1937059642) + saw1_wr_u32(p, 52, 1651715954) + saw1_wr_u32(p, 56, 792358505) + saw1_wr_u32(p, 60, 796029813);
fn saw1_init_w_1(p:int) -> int = saw1_wr_u32(p, 64, 980314466) + saw1_wr_u32(p, 68, 1768059695) + saw1_wr_u32(p, 72, 1647262318) + saw1_wr_u32(p, 76, 1929408105) + saw1_wr_u32(p, 80, 757101669) + saw1_wr_u32(p, 84, 1376417125) + saw1_wr_u32(p, 88, 1599033413) + saw1_wr_u32(p, 92, 1414483794) + saw1_wr_u32(p, 96, 1932468797) + saw1_wr_u32(p, 100, 1882158706) + saw1_wr_u32(p, 104, 1701474162) + saw1_wr_u32(p, 108, 796095587) + saw1_wr_u32(p, 112, 1663923047) + saw1_wr_u32(p, 116, 577070191) + saw1_wr_u32(p, 120, 1297040138) + saw1_wr_u32(p, 124, 1162627408);
fn saw1_init_w_2(p:int) -> int = saw1_wr_u32(p, 128, 606223698) + saw1_wr_u32(p, 132, 1330660690) + saw1_wr_u32(p, 136, 1330598495) + saw1_wr_u32(p, 140, 1668493140) + saw1_wr_u32(p, 144, 1953524082) + saw1_wr_u32(p, 148, 1936142195) + saw1_wr_u32(p, 152, 1818587949) + saw1_wr_u32(p, 156, 1936681062) + saw1_wr_u32(p, 160, 1868770676) + saw1_wr_u32(p, 164, 1818849389) + saw1_wr_u32(p, 168, 1752378981) + saw1_wr_u32(p, 172, 1802308130) + saw1_wr_u32(p, 176, 544368996) + saw1_wr_u32(p, 180, 572551213) + saw1_wr_u32(p, 184, 1346720292) + saw1_wr_u32(p, 188, 1330798415);
fn saw1_init_w_3(p:int) -> int = saw1_wr_u32(p, 192, 774853711) + saw1_wr_u32(p, 196, 1663923047) + saw1_wr_u32(p, 200, 1701340001) + saw1_wr_u32(p, 204, 1297353250) + saw1_wr_u32(p, 208, 1380533328) + saw1_wr_u32(p, 212, 1447122783) + saw1_wr_u32(p, 216, 574435653) + saw1_wr_u32(p, 220, 1346720292) + saw1_wr_u32(p, 224, 1330798415) + saw1_wr_u32(p, 228, 774853711) + saw1_wr_u32(p, 232, 1663923047) + saw1_wr_u32(p, 236, 1701340001) + saw1_wr_u32(p, 240, 1936141871) + saw1_wr_u32(p, 244, 1768649517) + saw1_wr_u32(p, 248, 1650535792) + saw1_wr_u32(p, 252, 1635200361);
fn saw1_init_w_4(p:int) -> int = saw1_wr_u32(p, 256, 758211958) + saw1_wr_u32(p, 260, 170009636) + saw1_wr_u32(p, 264, 757099890) + saw1_wr_u32(p, 268, 572548722) + saw1_wr_u32(p, 272, 1347245092) + saw1_wr_u32(p, 276, 1599228228) + saw1_wr_u32(p, 280, 1163280727) + saw1_wr_u32(p, 284, 1829380657) + saw1_wr_u32(p, 288, 1919509611) + saw1_wr_u32(p, 292, 544222496) + saw1_wr_u32(p, 296, 1297359906) + saw1_wr_u32(p, 300, 1380533328) + saw1_wr_u32(p, 304, 1447122783) + saw1_wr_u32(p, 308, 170012997) + saw1_wr_u32(p, 312, 1885434484) + saw1_wr_u32(p, 316, 1836197664);
fn saw1_init_w_5(p:int) -> int = saw1_wr_u32(p, 320, 1718758688) + saw1_wr_u32(p, 324, 1411654176) + saw1_wr_u32(p, 328, 1229213773) + saw1_wr_u32(p, 332, 1096245074) + saw1_wr_u32(p, 336, 573654358) + saw1_wr_u32(p, 340, 1480925223) + saw1_wr_u32(p, 344, 1210078281) + saw1_wr_u32(p, 348, 1226854485) + saw1_wr_u32(p, 352, 1411404878) + saw1_wr_u32(p, 356, 172839493) + saw1_wr_u32(p, 360, 1801675120) + saw1_wr_u32(p, 364, 875984223) + saw1_wr_u32(p, 368, 1954112095) + saw1_wr_u32(p, 372, 539568229) + saw1_wr_u32(p, 376, 538970747) + saw1_wr_u32(p, 380, 1031037807);
fn saw1_init_w_6(p:int) -> int = saw1_wr_u32(p, 384, 1881678882) + saw1_wr_u32(p, 388, 1953393010) + saw1_wr_u32(p, 392, 623321190) + saw1_wr_u32(p, 396, 661599024) + saw1_wr_u32(p, 400, 824451616) + saw1_wr_u32(p, 404, 170010914) + saw1_wr_u32(p, 408, 1919950880) + saw1_wr_u32(p, 412, 1718906473) + saw1_wr_u32(p, 416, 1549541920) + saw1_wr_u32(p, 420, 1952673572) + saw1_wr_u32(p, 424, 808475740) + saw1_wr_u32(p, 428, 811359280) + saw1_wr_u32(p, 432, 1549545520) + saw1_wr_u32(p, 436, 1546661936) + saw1_wr_u32(p, 440, 808464476) + saw1_wr_u32(p, 444, 808475740);
fn saw1_init_w_7(p:int) -> int = saw1_wr_u32(p, 448, 811359280) + saw1_wr_u32(p, 452, 1549545520) + saw1_wr_u32(p, 456, 573583408) + saw1_wr_u32(p, 460, 1913289994) + saw1_wr_u32(p, 464, 1600414053) + saw1_wr_u32(p, 468, 1597257333) + saw1_wr_u32(p, 472, 690501749) + saw1_wr_u32(p, 476, 537557792) + saw1_wr_u32(p, 480, 1919442720) + saw1_wr_u32(p, 484, 574453601) + saw1_wr_u32(p, 488, 1685006372) + saw1_wr_u32(p, 492, 1849765152) + saw1_wr_u32(p, 496, 2020879648) + saw1_wr_u32(p, 500, 1311580209) + saw1_wr_u32(p, 504, 606216248) + saw1_wr_u32(p, 508, 573121073);
fn saw1_init_w_8(p:int) -> int = saw1_wr_u32(p, 512, 1701322811) + saw1_wr_u32(p, 516, 572669304) + saw1_wr_u32(p, 520, 1868963899) + saw1_wr_u32(p, 524, 1751064690) + saw1_wr_u32(p, 528, 1852383330) + saw1_wr_u32(p, 532, 1751065632) + saw1_wr_u32(p, 536, 997679474) + saw1_wr_u32(p, 540, 544171040) + saw1_wr_u32(p, 544, 1031300456) + saw1_wr_u32(p, 548, 1701323810) + saw1_wr_u32(p, 552, 1751065720) + saw1_wr_u32(p, 556, 540746338) + saw1_wr_u32(p, 560, 1701736292) + saw1_wr_u32(p, 564, 1814044682) + saw1_wr_u32(p, 568, 574451301) + saw1_wr_u32(p, 572, 1747155748);
fn saw1_init_w_9(p:int) -> int = saw1_wr_u32(p, 576, 578648165) + saw1_wr_u32(p, 580, 1763713034) + saw1_wr_u32(p, 584, 542842982) + saw1_wr_u32(p, 588, 1701585954) + saw1_wr_u32(p, 592, 757080686) + saw1_wr_u32(p, 596, 824206702) + saw1_wr_u32(p, 600, 995958838) + saw1_wr_u32(p, 604, 1701344288) + saw1_wr_u32(p, 608, 538970734) + saw1_wr_u32(p, 612, 1667571744) + saw1_wr_u32(p, 616, 572551016) + saw1_wr_u32(p, 620, 1919903859) + saw1_wr_u32(p, 624, 1970233204) + saw1_wr_u32(p, 628, 1953853556) + saw1_wr_u32(p, 632, 1701323834) + saw1_wr_u32(p, 636, 1042293368);
fn saw1_init_w_10(p:int) -> int = saw1_wr_u32(p, 640, 537539110) + saw1_wr_u32(p, 644, 1914708000) + saw1_wr_u32(p, 648, 1920300133) + saw1_wr_u32(p, 652, 170991726) + saw1_wr_u32(p, 656, 1768300576) + saw1_wr_u32(p, 660, 1948262410) + saw1_wr_u32(p, 664, 829188449) + saw1_wr_u32(p, 668, 606223668) + saw1_wr_u32(p, 672, 2019911803) + saw1_wr_u32(p, 676, 2101296931) + saw1_wr_u32(p, 680, 538970658) + saw1_wr_u32(p, 684, 1528850025) + saw1_wr_u32(p, 688, 1948525088) + saw1_wr_u32(p, 692, 829188449) + saw1_wr_u32(p, 696, 555754036) + saw1_wr_u32(p, 700, 807542845);
fn saw1_init_w_11(p:int) -> int = saw1_wr_u32(p, 704, 808464432) + saw1_wr_u32(p, 708, 808464432) + saw1_wr_u32(p, 712, 808464432) + saw1_wr_u32(p, 716, 1562386992) + saw1_wr_u32(p, 720, 1752440891) + saw1_wr_u32(p, 724, 537554533) + saw1_wr_u32(p, 728, 1696604192) + saw1_wr_u32(p, 732, 544172131) + saw1_wr_u32(p, 736, 1852796450) + saw1_wr_u32(p, 740, 1869768058) + saw1_wr_u32(p, 744, 1886418271) + saw1_wr_u32(p, 748, 607810149) + saw1_wr_u32(p, 752, 578315624) + saw1_wr_u32(p, 756, 841367072) + saw1_wr_u32(p, 760, 538976266) + saw1_wr_u32(p, 764, 1952805408);
fn saw1_init_w_12(p:int) -> int = saw1_wr_u32(p, 768, 544109173) + saw1_wr_u32(p, 772, 538970673) + saw1_wr_u32(p, 776, 537553254) + saw1_wr_u32(p, 780, 1026581024) + saw1_wr_u32(p, 784, 1881678882) + saw1_wr_u32(p, 788, 1953393010) + saw1_wr_u32(p, 792, 623321190) + saw1_wr_u32(p, 796, 661860910) + saw1_wr_u32(p, 800, 1747198496) + saw1_wr_u32(p, 804, 690124901) + saw1_wr_u32(p, 808, 538970658) + saw1_wr_u32(p, 812, 1852404336) + saw1_wr_u32(p, 816, 656434804) + saw1_wr_u32(p, 820, 539452453) + saw1_wr_u32(p, 824, 611856418) + saw1_wr_u32(p, 828, 170012770);
fn saw1_init_w_13(p:int) -> int = saw1_wr_u32(p, 832, 1347357309) + saw1_wr_u32(p, 836, 1380933459) + saw1_wr_u32(p, 840, 1162625857) + saw1_wr_u32(p, 844, 1378099773) + saw1_wr_u32(p, 848, 1599033413) + saw1_wr_u32(p, 852, 1414483794) + saw1_wr_u32(p, 856, 1635280175) + saw1_wr_u32(p, 860, 1701605485) + saw1_wr_u32(p, 864, 1702506355) + saw1_wr_u32(p, 868, 1814916978) + saw1_wr_u32(p, 872, 795042409) + saw1_wr_u32(p, 876, 1601400943) + saw1_wr_u32(p, 880, 1768714096) + saw1_wr_u32(p, 884, 1868527971) + saw1_wr_u32(p, 888, 1818452338) + saw1_wr_u32(p, 892, 1936154469);
fn saw1_init_w_14(p:int) -> int = saw1_wr_u32(p, 896, 1718379822) + saw1_wr_u32(p, 900, 542837282) + saw1_wr_u32(p, 904, 572553261) + saw1_wr_u32(p, 908, 1397772068) + saw1_wr_u32(p, 912, 1095913311) + saw1_wr_u32(p, 916, 574966851) + saw1_wr_u32(p, 920, 2082495776) + saw1_wr_u32(p, 924, 544940156) + saw1_wr_u32(p, 928, 1869112165) + saw1_wr_u32(p, 932, 1095115296) + saw1_wr_u32(p, 936, 540691529) + saw1_wr_u32(p, 940, 1936943469) + saw1_wr_u32(p, 944, 543649385) + saw1_wr_u32(p, 948, 1667330671) + saw1_wr_u32(p, 952, 606102892) + saw1_wr_u32(p, 956, 1599295567);
fn saw1_init_w_15(p:int) -> int = saw1_wr_u32(p, 960, 1128354383) + saw1_wr_u32(p, 964, 539116876) + saw1_wr_u32(p, 968, 993142334) + saw1_wr_u32(p, 972, 1769497888) + saw1_wr_u32(p, 976, 993075316) + saw1_wr_u32(p, 980, 1594522912) + saw1_wr_u32(p, 984, 674378608) + saw1_wr_u32(p, 988, 544940073) + saw1_wr_u32(p, 992, 574453343) + saw1_wr_u32(p, 996, 992096548) + saw1_wr_u32(p, 1000, 1769107488) + saw1_wr_u32(p, 1004, 543585390) + saw1_wr_u32(p, 1008, 610032674) + saw1_wr_u32(p, 1012, 1769107496) + saw1_wr_u32(p, 1016, 543585390) + saw1_wr_u32(p, 1020, 858793255);
fn saw1_init_w_16(p:int) -> int = saw1_wr_u32(p, 1024, 606087023) + saw1_wr_u32(p, 1028, 1985947688) + saw1_wr_u32(p, 1032, 840967712) + saw1_wr_u32(p, 1036, 690566453) + saw1_wr_u32(p, 1040, 610032681) + saw1_wr_u32(p, 1044, 1769107496) + saw1_wr_u32(p, 1048, 543585390) + saw1_wr_u32(p, 1052, 858793255) + saw1_wr_u32(p, 1056, 606087023) + saw1_wr_u32(p, 1060, 1596467240) + saw1_wr_u32(p, 1064, 1044258934) + saw1_wr_u32(p, 1068, 539572256) + saw1_wr_u32(p, 1072, 892477478) + saw1_wr_u32(p, 1076, 690563381) + saw1_wr_u32(p, 1080, 673471580) + saw1_wr_u32(p, 1084, 1852404336);
fn saw1_init_w_17(p:int) -> int = saw1_wr_u32(p, 1088, 656434804) + saw1_wr_u32(p, 1092, 1865625637) + saw1_wr_u32(p, 1096, 673456167) + saw1_wr_u32(p, 1100, 1985947688) + saw1_wr_u32(p, 1104, 540950048) + saw1_wr_u32(p, 1108, 539571761) + saw1_wr_u32(p, 1112, 892477478) + saw1_wr_u32(p, 1116, 690563381) + saw1_wr_u32(p, 1120, 673471580) + saw1_wr_u32(p, 1124, 1852404336) + saw1_wr_u32(p, 1128, 656434804) + saw1_wr_u32(p, 1132, 1865625637) + saw1_wr_u32(p, 1136, 673456167) + saw1_wr_u32(p, 1140, 1985947688) + saw1_wr_u32(p, 1144, 540950048) + saw1_wr_u32(p, 1148, 539571250);
fn saw1_init_w_18(p:int) -> int = saw1_wr_u32(p, 1152, 892477478) + saw1_wr_u32(p, 1156, 690563381) + saw1_wr_u32(p, 1160, 2099264290) + saw1_wr_u32(p, 1164, 1701339914) + saw1_wr_u32(p, 1168, 2053073763) + saw1_wr_u32(p, 1172, 1601139301) + saw1_wr_u32(p, 1176, 1667393900) + saw1_wr_u32(p, 1180, 2065705256) + saw1_wr_u32(p, 1184, 1595940874) + saw1_wr_u32(p, 1188, 606223721) + saw1_wr_u32(p, 1192, 1634038312) + saw1_wr_u32(p, 1196, 1718379876) + saw1_wr_u32(p, 1200, 1466707232) + saw1_wr_u32(p, 1204, 824451616) + saw1_wr_u32(p, 1208, 1043472418) + saw1_wr_u32(p, 1212, 1986356271);
fn saw1_init_w_19(p:int) -> int = saw1_wr_u32(p, 1216, 1819635247) + saw1_wr_u32(p, 1220, 545005676) + saw1_wr_u32(p, 1224, 1885696615) + saw1_wr_u32(p, 1228, 543370528) + saw1_wr_u32(p, 1232, 1414416679) + saw1_wr_u32(p, 1236, 659575365) + saw1_wr_u32(p, 1240, 545029152) + saw1_wr_u32(p, 1244, 1702195828) + saw1_wr_u32(p, 1248, 537535017) + saw1_wr_u32(p, 1252, 1029988128) + saw1_wr_u32(p, 1256, 1915233314) + saw1_wr_u32(p, 1260, 1701077349) + saw1_wr_u32(p, 1264, 757098092) + saw1_wr_u32(p, 1268, 572544851) + saw1_wr_u32(p, 1272, 539111716) + saw1_wr_u32(p, 1276, 1680817714);
fn saw1_init_w_20(p:int) -> int = saw1_wr_u32(p, 1280, 1848604261) + saw1_wr_u32(p, 1284, 543976565) + saw1_wr_u32(p, 1288, 1919361148) + saw1_wr_u32(p, 1292, 757100645) + saw1_wr_u32(p, 1296, 1143414883) + saw1_wr_u32(p, 1300, 1296125529) + saw1_wr_u32(p, 1304, 539444041) + saw1_wr_u32(p, 1308, 1948286076) + saw1_wr_u32(p, 1312, 694515058) + saw1_wr_u32(p, 1316, 538970658) + saw1_wr_u32(p, 1320, 574451295) + saw1_wr_u32(p, 1324, 1701980196) + saw1_wr_u32(p, 1328, 1818584161) + saw1_wr_u32(p, 1332, 1680679014) + saw1_wr_u32(p, 1336, 606216279) + saw1_wr_u32(p, 1340, 840966705);
fn saw1_init_w_21(p:int) -> int = saw1_wr_u32(p, 1344, 1701064510) + saw1_wr_u32(p, 1348, 1970155382) + saw1_wr_u32(p, 1352, 2082499692) + saw1_wr_u32(p, 1356, 1701996320) + saw1_wr_u32(p, 1360, 1663901808) + saw1_wr_u32(p, 1364, 1162749728) + saw1_wr_u32(p, 1368, 1145390149) + saw1_wr_u32(p, 1372, 2088509479) + saw1_wr_u32(p, 1376, 1970435104) + saw1_wr_u32(p, 1380, 170010981) + saw1_wr_u32(p, 1384, 1918836768) + saw1_wr_u32(p, 1388, 574452581) + saw1_wr_u32(p, 1392, 2065704996) + saw1_wr_u32(p, 1396, 863002400) + saw1_wr_u32(p, 1400, 875962418) + saw1_wr_u32(p, 1404, 1885282363);
fn saw1_init_w_22(p:int) -> int = saw1_wr_u32(p, 1408, 807416371) + saw1_wr_u32(p, 1412, 1885282363) + saw1_wr_u32(p, 1416, 891302451) + saw1_wr_u32(p, 1420, 1885282363) + saw1_wr_u32(p, 1424, 572535347) + saw1_wr_u32(p, 1428, 577330980) + saw1_wr_u32(p, 1432, 1885282363) + saw1_wr_u32(p, 1436, 572535347) + saw1_wr_u32(p, 1440, 577003300) + saw1_wr_u32(p, 1444, 1885282363) + saw1_wr_u32(p, 1448, 572535347) + saw1_wr_u32(p, 1452, 577658660) + saw1_wr_u32(p, 1456, 1684283451) + saw1_wr_u32(p, 1460, 1030121760) + saw1_wr_u32(p, 1464, 1986356271) + saw1_wr_u32(p, 1468, 1919253039);
fn saw1_init_w_23(p:int) -> int = saw1_wr_u32(p, 1472, 1935810671) + saw1_wr_u32(p, 1476, 808727101) + saw1_wr_u32(p, 1480, 1970234144) + saw1_wr_u32(p, 1484, 826111086) + saw1_wr_u32(p, 1488, 792605216) + saw1_wr_u32(p, 1492, 796288356) + saw1_wr_u32(p, 1496, 1819047278) + saw1_wr_u32(p, 1500, 545071163) + saw1_wr_u32(p, 1504, 1852121212) + saw1_wr_u32(p, 1508, 1764565110) + saw1_wr_u32(p, 1512, 1413566496) + saw1_wr_u32(p, 1516, 572669256) + saw1_wr_u32(p, 1520, 1327768096) + saw1_wr_u32(p, 1524, 1331647312) + saw1_wr_u32(p, 1528, 1279476050) + saw1_wr_u32(p, 1532, 2082480709);
fn saw1_init_w_24(p:int) -> int = saw1_wr_u32(p, 1536, 543452960) + saw1_wr_u32(p, 1540, 544096557) + saw1_wr_u32(p, 1544, 757102125) + saw1_wr_u32(p, 1548, 540549198) + saw1_wr_u32(p, 1552, 1679848493) + saw1_wr_u32(p, 1556, 545005620) + saw1_wr_u32(p, 1560, 757101172) + saw1_wr_u32(p, 1564, 539435123) + saw1_wr_u32(p, 1568, 573120551) + saw1_wr_u32(p, 1572, 1931485194) + saw1_wr_u32(p, 1576, 757101669) + saw1_wr_u32(p, 1580, 1596203053) + saw1_wr_u32(p, 1584, 175334770) + saw1_wr_u32(p, 1588, 1718165536) + saw1_wr_u32(p, 1592, 572545824) + saw1_wr_u32(p, 1596, 976321316);
fn saw1_init_w_25(p:int) -> int = saw1_wr_u32(p, 1600, 578630189) + saw1_wr_u32(p, 1604, 540877088) + saw1_wr_u32(p, 1608, 539111458) + saw1_wr_u32(p, 1612, 2088509533) + saw1_wr_u32(p, 1616, 572545824) + saw1_wr_u32(p, 1620, 976386852) + saw1_wr_u32(p, 1624, 578629677) + saw1_wr_u32(p, 1628, 540877088) + saw1_wr_u32(p, 1632, 539111714) + saw1_wr_u32(p, 1636, 1948269405) + saw1_wr_u32(p, 1640, 175007080) + saw1_wr_u32(p, 1644, 538976288) + saw1_wr_u32(p, 1648, 1869112165) + saw1_wr_u32(p, 1652, 1095115296) + saw1_wr_u32(p, 1656, 540691529) + saw1_wr_u32(p, 1660, 1869768058);
fn saw1_init_w_26(p:int) -> int = saw1_wr_u32(p, 1664, 1651076141) + saw1_wr_u32(p, 1668, 1919885411) + saw1_wr_u32(p, 1672, 1701602145) + saw1_wr_u32(p, 1676, 1785033248) + saw1_wr_u32(p, 1680, 1702126437) + saw1_wr_u32(p, 1684, 824451172) + saw1_wr_u32(p, 1688, 1668425760) + saw1_wr_u32(p, 1692, 830153789) + saw1_wr_u32(p, 1696, 2101292346) + saw1_wr_u32(p, 1700, 1030450976) + saw1_wr_u32(p, 1704, 976386852) + saw1_wr_u32(p, 1708, 696074029) + saw1_wr_u32(p, 1712, 641605666) + saw1_wr_u32(p, 1716, 538970674) + saw1_wr_u32(p, 1720, 2019893280) + saw1_wr_u32(p, 1724, 824210537);
fn saw1_init_w_27(p:int) -> int = saw1_wr_u32(p, 1728, 1713381386) + saw1_wr_u32(p, 1732, 175966825) + saw1_wr_u32(p, 1736, 1601070439) + saw1_wr_u32(p, 1740, 1634886000) + saw1_wr_u32(p, 1744, 690516845) + saw1_wr_u32(p, 1748, 537557792) + saw1_wr_u32(p, 1752, 574451232) + saw1_wr_u32(p, 1756, 170012964) + saw1_wr_u32(p, 1760, 1030299680) + saw1_wr_u32(p, 1764, 538970672) + saw1_wr_u32(p, 1768, 1031042415) + saw1_wr_u32(p, 1772, 537535010) + saw1_wr_u32(p, 1776, 1768453920) + saw1_wr_u32(p, 1780, 1528849772) + saw1_wr_u32(p, 1784, 1763975712) + saw1_wr_u32(p, 1788, 1814896674);
fn saw1_init_w_28(p:int) -> int = saw1_wr_u32(p, 1792, 606216308) + saw1_wr_u32(p, 1796, 1562387054) + saw1_wr_u32(p, 1800, 1868832827) + saw1_wr_u32(p, 1804, 538976266) + saw1_wr_u32(p, 1808, 572545824) + saw1_wr_u32(p, 1812, 539126052) + saw1_wr_u32(p, 1816, 544499501) + saw1_wr_u32(p, 1820, 542974000) + saw1_wr_u32(p, 1824, 1864377894) + saw1_wr_u32(p, 1828, 574452853) + saw1_wr_u32(p, 1832, 1953853220) + saw1_wr_u32(p, 1836, 170008620) + saw1_wr_u32(p, 1840, 538976288) + saw1_wr_u32(p, 1844, 1031042415) + saw1_wr_u32(p, 1848, 1970218018) + saw1_wr_u32(p, 1852, 1629626996);
fn saw1_init_w_29(p:int) -> int = saw1_wr_u32(p, 1856, 1763975714) + saw1_wr_u32(p, 1860, 540680738) + saw1_wr_u32(p, 1864, 578055785) + saw1_wr_u32(p, 1868, 538976266) + saw1_wr_u32(p, 1872, 608004384) + saw1_wr_u32(p, 1876, 543762472) + saw1_wr_u32(p, 1880, 691085355) + saw1_wr_u32(p, 1884, 538970665) + saw1_wr_u32(p, 1888, 1701736292) + saw1_wr_u32(p, 1892, 1881153546) + saw1_wr_u32(p, 1896, 1953393010) + saw1_wr_u32(p, 1900, 623321190) + saw1_wr_u32(p, 1904, 572532595) + saw1_wr_u32(p, 1908, 1953853220) + saw1_wr_u32(p, 1912, 175966754) + saw1_wr_u32(p, 1916, 1601070439);
fn saw1_init_w_30(p:int) -> int = saw1_wr_u32(p, 1920, 1919973477) + saw1_wr_u32(p, 1924, 2065705256) + saw1_wr_u32(p, 1928, 1847599114) + saw1_wr_u32(p, 1932, 824451645) + saw1_wr_u32(p, 1936, 538970658) + saw1_wr_u32(p, 1940, 170933609) + saw1_wr_u32(p, 1944, 1970216992) + saw1_wr_u32(p, 1948, 572669300) + saw1_wr_u32(p, 1952, 1998594058) + saw1_wr_u32(p, 1956, 1701603688) + saw1_wr_u32(p, 1960, 572545824) + saw1_wr_u32(p, 1964, 539126052) + saw1_wr_u32(p, 1968, 544500781) + saw1_wr_u32(p, 1972, 577643554) + saw1_wr_u32(p, 1976, 540761376) + saw1_wr_u32(p, 1980, 537554788);
fn saw1_init_w_31(p:int) -> int = saw1_wr_u32(p, 1984, 1528832032) + saw1_wr_u32(p, 1988, 1763975712) + saw1_wr_u32(p, 1992, 1731010594) + saw1_wr_u32(p, 1996, 540024948) + saw1_wr_u32(p, 2000, 640032861) + saw1_wr_u32(p, 2004, 1953853216) + saw1_wr_u32(p, 2008, 1864639037) + saw1_wr_u32(p, 2012, 723547253) + saw1_wr_u32(p, 2016, 537535008) + saw1_wr_u32(p, 2020, 1864376352) + saw1_wr_u32(p, 2024, 574452853) + saw1_wr_u32(p, 2028, 1953853220) + saw1_wr_u32(p, 2032, 576791074) + saw1_wr_u32(p, 2036, 577315874) + saw1_wr_u32(p, 2040, 538976266) + saw1_wr_u32(p, 2044, 608004384);
fn saw1_init_w_32(p:int) -> int = saw1_wr_u32(p, 2048, 543762472) + saw1_wr_u32(p, 2052, 691085355) + saw1_wr_u32(p, 2056, 538970665) + saw1_wr_u32(p, 2060, 1701736292) + saw1_wr_u32(p, 2064, 1881153546) + saw1_wr_u32(p, 2068, 1953393010) + saw1_wr_u32(p, 2072, 623321190) + saw1_wr_u32(p, 2076, 572532595) + saw1_wr_u32(p, 2080, 1953853220) + saw1_wr_u32(p, 2084, 175966754) + saw1_wr_u32(p, 2088, 1601070439) + saw1_wr_u32(p, 2092, 1936159329) + saw1_wr_u32(p, 2096, 2065705256) + saw1_wr_u32(p, 2100, 1847599114) + saw1_wr_u32(p, 2104, 824451645) + saw1_wr_u32(p, 2108, 538970658);
fn saw1_init_w_33(p:int) -> int = saw1_wr_u32(p, 2112, 170999145) + saw1_wr_u32(p, 2116, 1970216992) + saw1_wr_u32(p, 2120, 572669300) + saw1_wr_u32(p, 2124, 1998594058) + saw1_wr_u32(p, 2128, 1701603688) + saw1_wr_u32(p, 2132, 572545824) + saw1_wr_u32(p, 2136, 539126052) + saw1_wr_u32(p, 2140, 543517741) + saw1_wr_u32(p, 2144, 577643554) + saw1_wr_u32(p, 2148, 540761376) + saw1_wr_u32(p, 2152, 537554788) + saw1_wr_u32(p, 2156, 1528832032) + saw1_wr_u32(p, 2160, 1763975712) + saw1_wr_u32(p, 2164, 1731010594) + saw1_wr_u32(p, 2168, 540090484) + saw1_wr_u32(p, 2172, 640032861);
fn saw1_init_w_34(p:int) -> int = saw1_wr_u32(p, 2176, 1953853216) + saw1_wr_u32(p, 2180, 1864639037) + saw1_wr_u32(p, 2184, 539784309) + saw1_wr_u32(p, 2188, 538970658) + saw1_wr_u32(p, 2192, 1970216992) + saw1_wr_u32(p, 2196, 606223732) + saw1_wr_u32(p, 2200, 578057583) + saw1_wr_u32(p, 2204, 577315874) + saw1_wr_u32(p, 2208, 538976266) + saw1_wr_u32(p, 2212, 608004384) + saw1_wr_u32(p, 2216, 543762472) + saw1_wr_u32(p, 2220, 691085355) + saw1_wr_u32(p, 2224, 538970665) + saw1_wr_u32(p, 2228, 1701736292) + saw1_wr_u32(p, 2232, 1881153546) + saw1_wr_u32(p, 2236, 1953393010);
fn saw1_init_w_35(p:int) -> int = saw1_wr_u32(p, 2240, 623321190) + saw1_wr_u32(p, 2244, 572532595) + saw1_wr_u32(p, 2248, 1953853220) + saw1_wr_u32(p, 2252, 175966754) + saw1_wr_u32(p, 2256, 1953397107) + saw1_wr_u32(p, 2260, 1634754408) + saw1_wr_u32(p, 2264, 809333619) + saw1_wr_u32(p, 2268, 1919903242) + saw1_wr_u32(p, 2272, 1763733024) + saw1_wr_u32(p, 2276, 540483694) + saw1_wr_u32(p, 2280, 540614712) + saw1_wr_u32(p, 2284, 824193073) + saw1_wr_u32(p, 2288, 909189170) + saw1_wr_u32(p, 2292, 540487968) + saw1_wr_u32(p, 2296, 540751921) + saw1_wr_u32(p, 2300, 537554788);
fn saw1_init_w_36(p:int) -> int = saw1_wr_u32(p, 2304, 1918988320) + saw1_wr_u32(p, 2308, 1030974817) + saw1_wr_u32(p, 2312, 1730683938) + saw1_wr_u32(p, 2316, 1885302373) + saw1_wr_u32(p, 2320, 1835102817) + saw1_wr_u32(p, 2324, 606216307) + saw1_wr_u32(p, 2328, 573121134) + saw1_wr_u32(p, 2332, 1696604170) + saw1_wr_u32(p, 2336, 1030910072) + saw1_wr_u32(p, 2340, 1730683938) + saw1_wr_u32(p, 2344, 1700752997) + saw1_wr_u32(p, 2348, 544370808) + saw1_wr_u32(p, 2352, 577643554) + saw1_wr_u32(p, 2356, 537535017) + saw1_wr_u32(p, 2360, 1735549216) + saw1_wr_u32(p, 2364, 606223731);
fn saw1_init_w_37(p:int) -> int = saw1_wr_u32(p, 2368, 1852139304) + saw1_wr_u32(p, 2372, 1735549279) + saw1_wr_u32(p, 2376, 606216307) + saw1_wr_u32(p, 2380, 573121134) + saw1_wr_u32(p, 2384, 1696604170) + saw1_wr_u32(p, 2388, 1667592312) + saw1_wr_u32(p, 2392, 1029989748) + saw1_wr_u32(p, 2396, 1848125476) + saw1_wr_u32(p, 2400, 673196576) + saw1_wr_u32(p, 2404, 539697262) + saw1_wr_u32(p, 2408, 790636849) + saw1_wr_u32(p, 2412, 690565664) + saw1_wr_u32(p, 2416, 1931485194) + saw1_wr_u32(p, 2420, 1667195762) + saw1_wr_u32(p, 2424, 1411654205) + saw1_wr_u32(p, 2428, 1229213773);
fn saw1_init_w_38(p:int) -> int = saw1_wr_u32(p, 2432, 1096245074) + saw1_wr_u32(p, 2436, 791758166) + saw1_wr_u32(p, 2440, 1819042147) + saw1_wr_u32(p, 2444, 610231653) + saw1_wr_u32(p, 2448, 1936141934) + saw1_wr_u32(p, 2452, 538970658) + saw1_wr_u32(p, 2456, 1600547941) + saw1_wr_u32(p, 2460, 574435683) + saw1_wr_u32(p, 2464, 1347245092) + saw1_wr_u32(p, 2468, 1599228228) + saw1_wr_u32(p, 2472, 1163280727) + saw1_wr_u32(p, 2476, 1633890097) + saw1_wr_u32(p, 2480, 1701145708) + saw1_wr_u32(p, 2484, 1847861855) + saw1_wr_u32(p, 2488, 774987554) + saw1_wr_u32(p, 2492, 577137765);
fn saw1_init_w_39(p:int) -> int = saw1_wr_u32(p, 2496, 1696604170) + saw1_wr_u32(p, 2500, 1667196524) + saw1_wr_u32(p, 2504, 606223666) + saw1_wr_u32(p, 2508, 1146113364) + saw1_wr_u32(p, 2512, 1465864777) + saw1_wr_u32(p, 2516, 826627649) + saw1_wr_u32(p, 2520, 1818321711) + saw1_wr_u32(p, 2524, 1600480620) + saw1_wr_u32(p, 2528, 577643554) + saw1_wr_u32(p, 2532, 1697526367) + saw1_wr_u32(p, 2536, 170026604) + saw1_wr_u32(p, 2540, 1970216992) + saw1_wr_u32(p, 2544, 1029922676) + saw1_wr_u32(p, 2548, 1297359906) + saw1_wr_u32(p, 2552, 1380533328) + saw1_wr_u32(p, 2556, 1447122783);
fn saw1_init_w_40(p:int) -> int = saw1_wr_u32(p, 2560, 1664037189) + saw1_wr_u32(p, 2564, 1701604449) + saw1_wr_u32(p, 2568, 1847877477) + saw1_wr_u32(p, 2572, 1953853230) + saw1_wr_u32(p, 2576, 538970658) + saw1_wr_u32(p, 2580, 1852404336) + saw1_wr_u32(p, 2584, 656434804) + saw1_wr_u32(p, 2588, 1931505254) + saw1_wr_u32(p, 2592, 1931832693) + saw1_wr_u32(p, 2596, 695412008) + saw1_wr_u32(p, 2600, 540945696) + saw1_wr_u32(p, 2604, 544501353) + saw1_wr_u32(p, 2608, 1931812925) + saw1_wr_u32(p, 2612, 1718508603) + saw1_wr_u32(p, 2616, 1634541678) + saw1_wr_u32(p, 2620, 2015915625);
fn saw1_init_w_41(p:int) -> int = saw1_wr_u32(p, 2624, 1852383290) + saw1_wr_u32(p, 2628, 757082484) + saw1_wr_u32(p, 2632, 1852383294) + saw1_wr_u32(p, 2636, 540876916) + saw1_wr_u32(p, 2640, 627930483) + saw1_wr_u32(p, 2644, 1931815027) + saw1_wr_u32(p, 2648, 539697193) + saw1_wr_u32(p, 2652, 1851538296) + saw1_wr_u32(p, 2656, 606216231) + saw1_wr_u32(p, 2660, 572531310) + saw1_wr_u32(p, 2664, 1918988324) + saw1_wr_u32(p, 2668, 577989985) + saw1_wr_u32(p, 2672, 1696866848) + saw1_wr_u32(p, 2676, 577925240) + saw1_wr_u32(p, 2680, 1847861792) + saw1_wr_u32(p, 2684, 606216226);
fn saw1_init_w_42(p:int) -> int = saw1_wr_u32(p, 2688, 1936159329) + saw1_wr_u32(p, 2692, 540942370) + saw1_wr_u32(p, 2696, 1920148514) + saw1_wr_u32(p, 2700, 576937827) + saw1_wr_u32(p, 2704, 1931485194) + saw1_wr_u32(p, 2708, 606216296) + saw1_wr_u32(p, 2712, 1347243843) + saw1_wr_u32(p, 2716, 1380273225) + saw1_wr_u32(p, 2720, 606216226) + saw1_wr_u32(p, 2724, 1600352883) + saw1_wr_u32(p, 2728, 572531299) + saw1_wr_u32(p, 2732, 1718379812) + saw1_wr_u32(p, 2736, 573662047) + saw1_wr_u32(p, 2740, 1865231648) + saw1_wr_u32(p, 2744, 1852400754) + saw1_wr_u32(p, 2748, 824208481);
fn saw1_init_w_43(p:int) -> int = saw1_wr_u32(p, 2752, 1915563296) + saw1_wr_u32(p, 2756, 1869178725) + saw1_wr_u32(p, 2760, 807433070) + saw1_wr_u32(p, 2764, 1932340512) + saw1_wr_u32(p, 2768, 1634492771) + saw1_wr_u32(p, 2772, 824210290) + saw1_wr_u32(p, 2776, 1932340512) + saw1_wr_u32(p, 2780, 1634492771) + saw1_wr_u32(p, 2784, 1701981554) + saw1_wr_u32(p, 2788, 1953265011) + saw1_wr_u32(p, 2792, 1680817696) + saw1_wr_u32(p, 2796, 1848604261) + saw1_wr_u32(p, 2800, 174877813) + saw1_wr_u32(p, 2804, 1752375328) + saw1_wr_u32(p, 2808, 1126441504) + saw1_wr_u32(p, 2812, 1229999439);
fn saw1_init_w_44(p:int) -> int = saw1_wr_u32(p, 2816, 575817036) + saw1_wr_u32(p, 2820, 1931747872) + saw1_wr_u32(p, 2824, 1667195762) + saw1_wr_u32(p, 2828, 606216226) + saw1_wr_u32(p, 2832, 1600547941) + saw1_wr_u32(p, 2836, 539112035) + saw1_wr_u32(p, 2840, 1919888685) + saw1_wr_u32(p, 2844, 1634625892) + saw1_wr_u32(p, 2848, 540090476) + saw1_wr_u32(p, 2852, 1701981485) + saw1_wr_u32(p, 2856, 1852795239) + saw1_wr_u32(p, 2860, 540024947) + saw1_wr_u32(p, 2864, 1668492589) + saw1_wr_u32(p, 2868, 1918987361) + saw1_wr_u32(p, 2872, 540090483) + saw1_wr_u32(p, 2876, 1668492589);
fn saw1_init_w_45(p:int) -> int = saw1_wr_u32(p, 2880, 1918987361) + saw1_wr_u32(p, 2884, 1936028205) + saw1_wr_u32(p, 2888, 544500853) + saw1_wr_u32(p, 2892, 1701064510) + saw1_wr_u32(p, 2896, 1970155382) + saw1_wr_u32(p, 2900, 537554028) + saw1_wr_u32(p, 2904, 1026648096) + saw1_wr_u32(p, 2908, 573056034) + saw1_wr_u32(p, 2912, 1346720292) + saw1_wr_u32(p, 2916, 1330798415) + saw1_wr_u32(p, 2920, 1932481615) + saw1_wr_u32(p, 2924, 1751542885) + saw1_wr_u32(p, 2928, 762606447) + saw1_wr_u32(p, 2932, 1701999984) + saw1_wr_u32(p, 2936, 796092205) + saw1_wr_u32(p, 2940, 795765090);
fn saw1_init_w_46(p:int) -> int = saw1_wr_u32(p, 2944, 1700754279) + saw1_wr_u32(p, 2948, 1700755054) + saw1_wr_u32(p, 2952, 778265976) + saw1_wr_u32(p, 2956, 577137765) + saw1_wr_u32(p, 2960, 1378099744) + saw1_wr_u32(p, 2964, 1599033413) + saw1_wr_u32(p, 2968, 1414483794) + saw1_wr_u32(p, 2972, 1919120175) + saw1_wr_u32(p, 2976, 1937010793) + saw1_wr_u32(p, 2980, 1920299055) + saw1_wr_u32(p, 2984, 1936141669) + saw1_wr_u32(p, 2988, 1601398575) + saw1_wr_u32(p, 2992, 1701602674) + saw1_wr_u32(p, 2996, 1600484193) + saw1_wr_u32(p, 3000, 1818322291) + saw1_wr_u32(p, 3004, 1718379822);
fn saw1_init_w_47(p:int) -> int = saw1_wr_u32(p, 3008, 757932066) + saw1_wr_u32(p, 3012, 845244531) + saw1_wr_u32(p, 3016, 572536373) + saw1_wr_u32(p, 3020, 1718379812) + saw1_wr_u32(p, 3024, 573662047) + saw1_wr_u32(p, 3028, 537535017) + saw1_wr_u32(p, 3032, 1026713632) + saw1_wr_u32(p, 3036, 573056034) + saw1_wr_u32(p, 3040, 1346720292) + saw1_wr_u32(p, 3044, 1330798415) + saw1_wr_u32(p, 3048, 1932481615) + saw1_wr_u32(p, 3052, 1751542885) + saw1_wr_u32(p, 3056, 762606447) + saw1_wr_u32(p, 3060, 1701999984) + saw1_wr_u32(p, 3064, 796092205) + saw1_wr_u32(p, 3068, 795765090);
fn saw1_init_w_48(p:int) -> int = saw1_wr_u32(p, 3072, 1700754279) + saw1_wr_u32(p, 3076, 1700755054) + saw1_wr_u32(p, 3080, 778265976) + saw1_wr_u32(p, 3084, 577137765) + saw1_wr_u32(p, 3088, 1378099744) + saw1_wr_u32(p, 3092, 1599033413) + saw1_wr_u32(p, 3096, 1414483794) + saw1_wr_u32(p, 3100, 1919120175) + saw1_wr_u32(p, 3104, 1937010793) + saw1_wr_u32(p, 3108, 1920299055) + saw1_wr_u32(p, 3112, 1936141669) + saw1_wr_u32(p, 3116, 1601398575) + saw1_wr_u32(p, 3120, 1701602674) + saw1_wr_u32(p, 3124, 1600484193) + saw1_wr_u32(p, 3128, 1818322291) + saw1_wr_u32(p, 3132, 1718379822);
fn saw1_init_w_49(p:int) -> int = saw1_wr_u32(p, 3136, 757932066) + saw1_wr_u32(p, 3140, 845244531) + saw1_wr_u32(p, 3144, 572536373) + saw1_wr_u32(p, 3148, 1718379812) + saw1_wr_u32(p, 3152, 573727583) + saw1_wr_u32(p, 3156, 537535017) + saw1_wr_u32(p, 3160, 572545824) + saw1_wr_u32(p, 3164, 573663268) + saw1_wr_u32(p, 3168, 572538144) + saw1_wr_u32(p, 3172, 573728804) + saw1_wr_u32(p, 3176, 2082495776) + saw1_wr_u32(p, 3180, 544940156) + saw1_wr_u32(p, 3184, 1869112165) + saw1_wr_u32(p, 3188, 1095115296) + saw1_wr_u32(p, 3192, 540691529) + saw1_wr_u32(p, 3196, 1684959086);
fn saw1_init_w_50(p:int) -> int = saw1_wr_u32(p, 3200, 1919251557) + saw1_wr_u32(p, 3204, 1768843629) + saw1_wr_u32(p, 3208, 1667855475) + saw1_wr_u32(p, 3212, 1818321696) + saw1_wr_u32(p, 3216, 1600480620) + saw1_wr_u32(p, 3220, 673213988) + saw1_wr_u32(p, 3224, 540108836) + saw1_wr_u32(p, 3228, 606092577) + saw1_wr_u32(p, 3232, 573125224) + saw1_wr_u32(p, 3236, 841367072) + saw1_wr_u32(p, 3240, 2019893307) + saw1_wr_u32(p, 3244, 824210537) + saw1_wr_u32(p, 3248, 175972411) + saw1_wr_u32(p, 3252, 1751326752) + saw1_wr_u32(p, 3256, 1600873317) + saw1_wr_u32(p, 3260, 1869768058);
fn saw1_init_w_51(p:int) -> int = saw1_wr_u32(p, 3264, 1651076191) + saw1_wr_u32(p, 3268, 606216291) + saw1_wr_u32(p, 3272, 1600547941) + saw1_wr_u32(p, 3276, 170013027) + saw1_wr_u32(p, 3280, 1634738208) + saw1_wr_u32(p, 3284, 1969187683) + saw1_wr_u32(p, 3288, 1650406454) + saw1_wr_u32(p, 3292, 543519865) + saw1_wr_u32(p, 3296, 545005616) + saw1_wr_u32(p, 3300, 1818567714) + saw1_wr_u32(p, 3304, 828596070) + saw1_wr_u32(p, 3308, 540942370) + saw1_wr_u32(p, 3312, 1970218018) + saw1_wr_u32(p, 3316, 576937844) + saw1_wr_u32(p, 3320, 1730158602) + saw1_wr_u32(p, 3324, 574452847);
fn saw1_init_w_52(p:int) -> int = saw1_wr_u32(p, 3328, 1701980196) + saw1_wr_u32(p, 3332, 1969185889) + saw1_wr_u32(p, 3336, 1969173558) + saw1_wr_u32(p, 3340, 606216248) + saw1_wr_u32(p, 3344, 1601467759) + saw1_wr_u32(p, 3348, 573121123) + saw1_wr_u32(p, 3352, 1528832010) + saw1_wr_u32(p, 3356, 1730421280) + saw1_wr_u32(p, 3360, 539128943) + saw1_wr_u32(p, 3364, 544302381) + saw1_wr_u32(p, 3368, 2019894306) + saw1_wr_u32(p, 3372, 1952671088) + saw1_wr_u32(p, 3376, 539124837) + saw1_wr_u32(p, 3380, 2088509533) + saw1_wr_u32(p, 3384, 1696627488) + saw1_wr_u32(p, 3388, 544172131);
fn saw1_init_w_53(p:int) -> int = saw1_wr_u32(p, 3392, 1229014562) + saw1_wr_u32(p, 3396, 1663056460) + saw1_wr_u32(p, 3400, 1701604449) + saw1_wr_u32(p, 3404, 1847877477) + saw1_wr_u32(p, 3408, 1953457952) + saw1_wr_u32(p, 3412, 1869030461) + saw1_wr_u32(p, 3416, 2019893364) + saw1_wr_u32(p, 3420, 1696873840) + saw1_wr_u32(p, 3424, 1667592312) + saw1_wr_u32(p, 3428, 577004916) + saw1_wr_u32(p, 3432, 841367072) + saw1_wr_u32(p, 3436, 2019893307) + saw1_wr_u32(p, 3440, 824210537) + saw1_wr_u32(p, 3444, 175972411) + saw1_wr_u32(p, 3448, 2037588000) + saw1_wr_u32(p, 3452, 1600681070);
fn saw1_init_w_54(p:int) -> int = saw1_wr_u32(p, 3456, 1936941424) + saw1_wr_u32(p, 3460, 673719357) + saw1_wr_u32(p, 3464, 1953397107) + saw1_wr_u32(p, 3468, 1634754408) + saw1_wr_u32(p, 3472, 723546995) + saw1_wr_u32(p, 3476, 690565408) + saw1_wr_u32(p, 3480, 1931485194) + saw1_wr_u32(p, 3484, 1683972978) + saw1_wr_u32(p, 3488, 1411654205) + saw1_wr_u32(p, 3492, 1229213773) + saw1_wr_u32(p, 3496, 1096245074) + saw1_wr_u32(p, 3500, 791758166) + saw1_wr_u32(p, 3504, 1701996900) + saw1_wr_u32(p, 3508, 610235491) + saw1_wr_u32(p, 3512, 1936141934) + saw1_wr_u32(p, 3516, 538970658);
fn saw1_init_w_55(p:int) -> int = saw1_wr_u32(p, 3520, 1600547941) + saw1_wr_u32(p, 3524, 606223716) + saw1_wr_u32(p, 3528, 1146113364) + saw1_wr_u32(p, 3532, 1465864777) + saw1_wr_u32(p, 3536, 826627649) + saw1_wr_u32(p, 3540, 1919509551) + saw1_wr_u32(p, 3544, 1601463141) + saw1_wr_u32(p, 3548, 1697541668) + saw1_wr_u32(p, 3552, 170026604) + saw1_wr_u32(p, 3556, 1852383264) + saw1_wr_u32(p, 3560, 1029988208) + saw1_wr_u32(p, 3564, 1297359906) + saw1_wr_u32(p, 3568, 1380533328) + saw1_wr_u32(p, 3572, 1447122783) + saw1_wr_u32(p, 3576, 1680814405) + saw1_wr_u32(p, 3580, 1667592809);
fn saw1_init_w_56(p:int) -> int = saw1_wr_u32(p, 3584, 1847877492) + saw1_wr_u32(p, 3588, 577661230) + saw1_wr_u32(p, 3592, 1864376330) + saw1_wr_u32(p, 3596, 1683977333) + saw1_wr_u32(p, 3600, 1411654205) + saw1_wr_u32(p, 3604, 1229213773) + saw1_wr_u32(p, 3608, 1096245074) + saw1_wr_u32(p, 3612, 791758166) + saw1_wr_u32(p, 3616, 1701996900) + saw1_wr_u32(p, 3620, 610235491) + saw1_wr_u32(p, 3624, 1970220654) + saw1_wr_u32(p, 3628, 537535092) + saw1_wr_u32(p, 3632, 1769107488) + saw1_wr_u32(p, 3636, 543585390) + saw1_wr_u32(p, 3640, 544106023) + saw1_wr_u32(p, 3644, 627930483);
fn saw1_init_w_57(p:int) -> int = saw1_wr_u32(p, 3648, 1931815027) + saw1_wr_u32(p, 3652, 1043144745) + saw1_wr_u32(p, 3656, 1953392928) + saw1_wr_u32(p, 3660, 622869792) + saw1_wr_u32(p, 3664, 1851538291) + saw1_wr_u32(p, 3668, 606216231) + saw1_wr_u32(p, 3672, 572531310) + saw1_wr_u32(p, 3676, 1918988324) + saw1_wr_u32(p, 3680, 577989985) + saw1_wr_u32(p, 3684, 1696866848) + saw1_wr_u32(p, 3688, 577925240) + saw1_wr_u32(p, 3692, 572538400) + saw1_wr_u32(p, 3696, 1668444964) + saw1_wr_u32(p, 3700, 170026079) + saw1_wr_u32(p, 3704, 1752375328) + saw1_wr_u32(p, 3708, 1126441504);
fn saw1_init_w_58(p:int) -> int = saw1_wr_u32(p, 3712, 1229999439) + saw1_wr_u32(p, 3716, 575817036) + saw1_wr_u32(p, 3720, 1931747872) + saw1_wr_u32(p, 3724, 1683972978) + saw1_wr_u32(p, 3728, 606216226) + saw1_wr_u32(p, 3732, 1600547941) + saw1_wr_u32(p, 3736, 757080676) + saw1_wr_u32(p, 3740, 1685221165) + saw1_wr_u32(p, 3744, 1818324585) + saw1_wr_u32(p, 3748, 757084192) + saw1_wr_u32(p, 3752, 1734701613) + saw1_wr_u32(p, 3756, 1936617321) + saw1_wr_u32(p, 3760, 757084192) + saw1_wr_u32(p, 3764, 1633907501) + saw1_wr_u32(p, 3768, 1936875884) + saw1_wr_u32(p, 3772, 1847861792);
fn saw1_init_w_59(p:int) -> int = saw1_wr_u32(p, 3776, 757932066) + saw1_wr_u32(p, 3780, 1818321779) + saw1_wr_u32(p, 3784, 1915581025) + saw1_wr_u32(p, 3788, 1819636581) + saw1_wr_u32(p, 3792, 792600692) + saw1_wr_u32(p, 3796, 796288356) + saw1_wr_u32(p, 3800, 1819047278) + saw1_wr_u32(p, 3804, 1663049738) + saw1_wr_u32(p, 3808, 1801676136) + saw1_wr_u32(p, 3812, 1919253087) + saw1_wr_u32(p, 3816, 1768709999) + saw1_wr_u32(p, 3820, 572547938) + saw1_wr_u32(p, 3824, 1718379812) + saw1_wr_u32(p, 3828, 170026079) + saw1_wr_u32(p, 3832, 540680224) + saw1_wr_u32(p, 3836, 606216254);
fn saw1_init_w_60(p:int) -> int = saw1_wr_u32(p, 3840, 1601203817) + saw1_wr_u32(p, 3844, 537535076) + saw1_wr_u32(p, 3848, 826108448) + saw1_wr_u32(p, 3852, 1998594058) + saw1_wr_u32(p, 3856, 1701603688) + saw1_wr_u32(p, 3860, 572545824) + saw1_wr_u32(p, 3864, 539126308) + saw1_wr_u32(p, 3868, 543517741) + saw1_wr_u32(p, 3872, 577643554) + saw1_wr_u32(p, 3876, 540761376) + saw1_wr_u32(p, 3880, 537554788) + saw1_wr_u32(p, 3884, 1881153568) + saw1_wr_u32(p, 3888, 1600873313) + saw1_wr_u32(p, 3892, 1597257333) + saw1_wr_u32(p, 3896, 1702132066) + saw1_wr_u32(p, 3900, 1780752928);
fn saw1_init_w_61(p:int) -> int = saw1_wr_u32(p, 3904, 1044258850) + saw1_wr_u32(p, 3908, 1763975712) + saw1_wr_u32(p, 3912, 1683976302) + saw1_wr_u32(p, 3916, 538970658) + saw1_wr_u32(p, 3920, 1030365216) + saw1_wr_u32(p, 3924, 1781016612) + saw1_wr_u32(p, 3928, 824191776) + saw1_wr_u32(p, 3932, 537536809) + saw1_wr_u32(p, 3936, 1852793888) + saw1_wr_u32(p, 3940, 538970725) + saw1_wr_u32(p, 3944, 1818567714) + saw1_wr_u32(p, 3948, 577003366) + saw1_wr_u32(p, 3952, 572537888) + saw1_wr_u32(p, 3956, 1886284068) + saw1_wr_u32(p, 3960, 539124831) + saw1_wr_u32(p, 3964, 606216254);
fn saw1_init_w_62(p:int) -> int = saw1_wr_u32(p, 3968, 1601467759) + saw1_wr_u32(p, 3972, 537535076) + saw1_wr_u32(p, 3976, 1953457952) + saw1_wr_u32(p, 3980, 673456701) + saw1_wr_u32(p, 3984, 1684104562) + saw1_wr_u32(p, 3988, 875984223) + saw1_wr_u32(p, 3992, 540570975) + saw1_wr_u32(p, 3996, 1970218018) + saw1_wr_u32(p, 4000, 577003380) + saw1_wr_u32(p, 4004, 537535017) + saw1_wr_u32(p, 4008, 572545824) + saw1_wr_u32(p, 4012, 1953457956) + saw1_wr_u32(p, 4016, 1697456162) + saw1_wr_u32(p, 4020, 606216305) + saw1_wr_u32(p, 4024, 1701869669) + saw1_wr_u32(p, 4028, 1684370531);
fn saw1_init_w_63(p:int) -> int = saw1_wr_u32(p, 4032, 542973986) + saw1_wr_u32(p, 4036, 2065726588) + saw1_wr_u32(p, 4040, 1751344416) + saw1_wr_u32(p, 4044, 1176641647) + saw1_wr_u32(p, 4048, 978078017) + saw1_wr_u32(p, 4052, 1919509536) + saw1_wr_u32(p, 4056, 1601463141) + saw1_wr_u32(p, 4060, 1730178596) + saw1_wr_u32(p, 4064, 608007279) + saw1_wr_u32(p, 4068, 544501607) + saw1_wr_u32(p, 4072, 1030781029) + saw1_wr_u32(p, 4076, 1886938404) + saw1_wr_u32(p, 4080, 1702126437) + saw1_wr_u32(p, 4084, 1042293348) + saw1_wr_u32(p, 4088, 540750374) + saw1_wr_u32(p, 4092, 1953069157);
fn saw1_init_w_64(p:int) -> int = saw1_wr_u32(p, 4096, 540750112) + saw1_wr_u32(p, 4100, 538970749) + saw1_wr_u32(p, 4104, 1953397107) + saw1_wr_u32(p, 4108, 1634754408) + saw1_wr_u32(p, 4112, 608007027) + saw1_wr_u32(p, 4116, 2037590056) + saw1_wr_u32(p, 4120, 1600681070) + saw1_wr_u32(p, 4124, 1936941424) + saw1_wr_u32(p, 4128, 824191776) + saw1_wr_u32(p, 4132, 1678387497) + saw1_wr_u32(p, 4136, 174419567) + saw1_wr_u32(p, 4140, 1600352883) + saw1_wr_u32(p, 4144, 574437681) + saw1_wr_u32(p, 4148, 1347245092) + saw1_wr_u32(p, 4152, 1599228228) + saw1_wr_u32(p, 4156, 1163280727);
fn saw1_init_w_65(p:int) -> int = saw1_wr_u32(p, 4160, 1633890097) + saw1_wr_u32(p, 4164, 1701145708) + saw1_wr_u32(p, 4168, 775500127) + saw1_wr_u32(p, 4172, 170029927) + saw1_wr_u32(p, 4176, 1600547941) + saw1_wr_u32(p, 4180, 574437681) + saw1_wr_u32(p, 4184, 1347245092) + saw1_wr_u32(p, 4188, 1599228228) + saw1_wr_u32(p, 4192, 1163280727) + saw1_wr_u32(p, 4196, 1633890097) + saw1_wr_u32(p, 4200, 1701145708) + saw1_wr_u32(p, 4204, 775500127) + saw1_wr_u32(p, 4208, 577137765) + saw1_wr_u32(p, 4212, 1918988298) + saw1_wr_u32(p, 4216, 829648225) + saw1_wr_u32(p, 4220, 606223673);
fn saw1_init_w_66(p:int) -> int = saw1_wr_u32(p, 4224, 1852139304) + saw1_wr_u32(p, 4228, 1918988383) + saw1_wr_u32(p, 4232, 544435553) + saw1_wr_u32(p, 4236, 573126961) + saw1_wr_u32(p, 4240, 1886938378) + saw1_wr_u32(p, 4244, 1027158386) + saw1_wr_u32(p, 4248, 1730683938) + saw1_wr_u32(p, 4252, 1700752997) + saw1_wr_u32(p, 4256, 544370808) + saw1_wr_u32(p, 4260, 573126961) + saw1_wr_u32(p, 4264, 1735549194) + saw1_wr_u32(p, 4268, 1027158387) + saw1_wr_u32(p, 4272, 1730683938) + saw1_wr_u32(p, 4276, 1633644133) + saw1_wr_u32(p, 4280, 544434034) + saw1_wr_u32(p, 4284, 573126961);
fn saw1_init_w_67(p:int) -> int = saw1_wr_u32(p, 4288, 1769107466) + saw1_wr_u32(p, 4292, 543585390) + saw1_wr_u32(p, 4296, 544106023) + saw1_wr_u32(p, 4300, 829257075) + saw1_wr_u32(p, 4304, 1931814969) + saw1_wr_u32(p, 4308, 1043144745) + saw1_wr_u32(p, 4312, 1953392928) + saw1_wr_u32(p, 4316, 622869792) + saw1_wr_u32(p, 4320, 1851538291) + saw1_wr_u32(p, 4324, 1830841958) + saw1_wr_u32(p, 4328, 678324577) + saw1_wr_u32(p, 4332, 1763719800) + saw1_wr_u32(p, 4336, 539587694) + saw1_wr_u32(p, 4340, 1763720749) + saw1_wr_u32(p, 4344, 1025537134) + saw1_wr_u32(p, 4348, 1836413728);
fn saw1_init_w_68(p:int) -> int = saw1_wr_u32(p, 4352, 623393073) + saw1_wr_u32(p, 4356, 723528051) + saw1_wr_u32(p, 4360, 1547401248) + saw1_wr_u32(p, 4364, 572532590) + saw1_wr_u32(p, 4368, 1918988324) + saw1_wr_u32(p, 4372, 829648225) + saw1_wr_u32(p, 4376, 572531257) + saw1_wr_u32(p, 4380, 1886938404) + saw1_wr_u32(p, 4384, 574173554) + saw1_wr_u32(p, 4388, 1629757984) + saw1_wr_u32(p, 4392, 829646706) + saw1_wr_u32(p, 4396, 1042293305) + saw1_wr_u32(p, 4400, 1931747872) + saw1_wr_u32(p, 4404, 828334962) + saw1_wr_u32(p, 4408, 1762271801) + saw1_wr_u32(p, 4412, 1752375398);
fn saw1_init_w_69(p:int) -> int = saw1_wr_u32(p, 4416, 1126441504) + saw1_wr_u32(p, 4420, 1229999439) + saw1_wr_u32(p, 4424, 575817036) + saw1_wr_u32(p, 4428, 1931747872) + saw1_wr_u32(p, 4432, 828334962) + saw1_wr_u32(p, 4436, 572531257) + saw1_wr_u32(p, 4440, 1718379812) + saw1_wr_u32(p, 4444, 574173535) + saw1_wr_u32(p, 4448, 1865231648) + saw1_wr_u32(p, 4452, 1852400754) + saw1_wr_u32(p, 4456, 824208481) + saw1_wr_u32(p, 4460, 1915563296) + saw1_wr_u32(p, 4464, 1869178725) + saw1_wr_u32(p, 4468, 807433070) + saw1_wr_u32(p, 4472, 1932340512) + saw1_wr_u32(p, 4476, 1634492771);
fn saw1_init_w_70(p:int) -> int = saw1_wr_u32(p, 4480, 824210290) + saw1_wr_u32(p, 4484, 1932340512) + saw1_wr_u32(p, 4488, 1634492771) + saw1_wr_u32(p, 4492, 1701981554) + saw1_wr_u32(p, 4496, 1953265011) + saw1_wr_u32(p, 4500, 1680817696) + saw1_wr_u32(p, 4504, 1848604261) + saw1_wr_u32(p, 4508, 543976565) + saw1_wr_u32(p, 4512, 824589874) + saw1_wr_u32(p, 4516, 1752440891) + saw1_wr_u32(p, 4520, 537554533) + saw1_wr_u32(p, 4524, 1751344416) + saw1_wr_u32(p, 4528, 1176641647) + saw1_wr_u32(p, 4532, 978078017) + saw1_wr_u32(p, 4536, 1818321696) + saw1_wr_u32(p, 4540, 1600480620);
fn saw1_init_w_71(p:int) -> int = saw1_wr_u32(p, 4544, 1965046065) + saw1_wr_u32(p, 4548, 1886938478) + saw1_wr_u32(p, 4552, 1702126437) + saw1_wr_u32(p, 4556, 544828516) + saw1_wr_u32(p, 4560, 1886220131) + saw1_wr_u32(p, 4564, 1684368489) + saw1_wr_u32(p, 4568, 641605666) + saw1_wr_u32(p, 4572, 538970674) + saw1_wr_u32(p, 4576, 1953069157) + saw1_wr_u32(p, 4580, 1711943968) + saw1_wr_u32(p, 4584, 1701972585) + saw1_wr_u32(p, 4588, 1885301857) + saw1_wr_u32(p, 4592, 1030976353) + saw1_wr_u32(p, 4596, 1868761648) + saw1_wr_u32(p, 4600, 1818849389) + saw1_wr_u32(p, 4604, 1701994341);
fn saw1_init_w_72(p:int) -> int = saw1_wr_u32(p, 4608, 690515041) + saw1_wr_u32(p, 4612, 537557792) + saw1_wr_u32(p, 4616, 1650551840) + saw1_wr_u32(p, 4620, 574450789) + saw1_wr_u32(p, 4624, 170012964) + saw1_wr_u32(p, 4628, 1920147488) + saw1_wr_u32(p, 4632, 606223715) + saw1_wr_u32(p, 4636, 537535026) + saw1_wr_u32(p, 4640, 1601070624) + saw1_wr_u32(p, 4644, 1701667182) + saw1_wr_u32(p, 4648, 858006077) + saw1_wr_u32(p, 4652, 538970658) + saw1_wr_u32(p, 4656, 1936156018) + saw1_wr_u32(p, 4660, 874783293) + saw1_wr_u32(p, 4664, 538970658) + saw1_wr_u32(p, 4668, 1030972275);
fn saw1_init_w_73(p:int) -> int = saw1_wr_u32(p, 4672, 573908002) + saw1_wr_u32(p, 4676, 1730158602) + saw1_wr_u32(p, 4680, 574451557) + saw1_wr_u32(p, 4684, 170014244) + saw1_wr_u32(p, 4688, 1718755360) + saw1_wr_u32(p, 4692, 1030185324) + saw1_wr_u32(p, 4696, 574039074) + saw1_wr_u32(p, 4700, 1679826954) + saw1_wr_u32(p, 4704, 574451813) + saw1_wr_u32(p, 4708, 170014756) + saw1_wr_u32(p, 4712, 1818566688) + saw1_wr_u32(p, 4716, 606223718) + saw1_wr_u32(p, 4720, 1146113364) + saw1_wr_u32(p, 4724, 1465864777) + saw1_wr_u32(p, 4728, 826627649) + saw1_wr_u32(p, 4732, 1634038319);
fn saw1_init_w_74(p:int) -> int = saw1_wr_u32(p, 4736, 1814323052) + saw1_wr_u32(p, 4740, 1818583649) + saw1_wr_u32(p, 4744, 1718379822) + saw1_wr_u32(p, 4748, 538970658) + saw1_wr_u32(p, 4752, 1528850025) + saw1_wr_u32(p, 4756, 544091424) + saw1_wr_u32(p, 4760, 1701061666) + saw1_wr_u32(p, 4764, 1562387056) + saw1_wr_u32(p, 4768, 1752440891) + saw1_wr_u32(p, 4772, 537554533) + saw1_wr_u32(p, 4776, 1663049760) + saw1_wr_u32(p, 4780, 1029860719) + saw1_wr_u32(p, 4784, 1297359906) + saw1_wr_u32(p, 4788, 1380533328) + saw1_wr_u32(p, 4792, 1447122783) + saw1_wr_u32(p, 4796, 1664037189);
fn saw1_init_w_75(p:int) -> int = saw1_wr_u32(p, 4800, 1600286063) + saw1_wr_u32(p, 4804, 1650551844) + saw1_wr_u32(p, 4808, 1731095653) + saw1_wr_u32(p, 4812, 537535091) + saw1_wr_u32(p, 4816, 975183904) + saw1_wr_u32(p, 4820, 572538400) + saw1_wr_u32(p, 4824, 1836016420) + saw1_wr_u32(p, 4828, 537535074) + saw1_wr_u32(p, 4832, 1931485216) + saw1_wr_u32(p, 4836, 757101669) + saw1_wr_u32(p, 4840, 538970669) + saw1_wr_u32(p, 4844, 1868963872) + saw1_wr_u32(p, 4848, 1683955826) + saw1_wr_u32(p, 4852, 544106784) + saw1_wr_u32(p, 4856, 1885692964) + saw1_wr_u32(p, 4860, 1868832827);
fn saw1_init_w_76(p:int) -> int = saw1_wr_u32(p, 4864, 538976266) + saw1_wr_u32(p, 4868, 1663049760) + saw1_wr_u32(p, 4872, 572552289) + saw1_wr_u32(p, 4876, 1346720292) + saw1_wr_u32(p, 4880, 1330798415) + saw1_wr_u32(p, 4884, 607081551) + saw1_wr_u32(p, 4888, 539124831) + saw1_wr_u32(p, 4892, 572538430) + saw1_wr_u32(p, 4896, 1836016420) + saw1_wr_u32(p, 4900, 537535074) + saw1_wr_u32(p, 4904, 538976288) + saw1_wr_u32(p, 4908, 1769107488) + saw1_wr_u32(p, 4912, 543585390) + saw1_wr_u32(p, 4916, 661543975) + saw1_wr_u32(p, 4920, 540950048) + saw1_wr_u32(p, 4924, 1868768290);
fn saw1_init_w_77(p:int) -> int = saw1_wr_u32(p, 4928, 170025581) + saw1_wr_u32(p, 4932, 538976288) + saw1_wr_u32(p, 4936, 1702043680) + saw1_wr_u32(p, 4940, 757932148) + saw1_wr_u32(p, 4944, 1076109856) + saw1_wr_u32(p, 4948, 757932066) + saw1_wr_u32(p, 4952, 544236900) + saw1_wr_u32(p, 4956, 1163011106) + saw1_wr_u32(p, 4960, 1381977936) + saw1_wr_u32(p, 4964, 794054479) + saw1_wr_u32(p, 4968, 577003300) + saw1_wr_u32(p, 4972, 538976266) + saw1_wr_u32(p, 4976, 1852793888) + saw1_wr_u32(p, 4980, 538970725) + saw1_wr_u32(p, 4984, 1633886240) + saw1_wr_u32(p, 4988, 606216308);
fn saw1_init_w_78(p:int) -> int = saw1_wr_u32(p, 4992, 1330660690) + saw1_wr_u32(p, 4996, 1330598495) + saw1_wr_u32(p, 5000, 1931751252) + saw1_wr_u32(p, 5004, 539124594) + saw1_wr_u32(p, 5008, 572538430) + saw1_wr_u32(p, 5012, 1836016420) + saw1_wr_u32(p, 5016, 537535074) + saw1_wr_u32(p, 5020, 1864376352) + saw1_wr_u32(p, 5024, 574448754) + saw1_wr_u32(p, 5028, 1852123172) + saw1_wr_u32(p, 5032, 1764565110) + saw1_wr_u32(p, 5036, 1413566496) + saw1_wr_u32(p, 5040, 572669256) + saw1_wr_u32(p, 5044, 1378099744) + saw1_wr_u32(p, 5048, 1599033413) + saw1_wr_u32(p, 5052, 1414483794);
fn saw1_init_w_79(p:int) -> int = saw1_wr_u32(p, 5056, 1919120175) + saw1_wr_u32(p, 5060, 1937010793) + saw1_wr_u32(p, 5064, 1920299055) + saw1_wr_u32(p, 5068, 1936141669) + saw1_wr_u32(p, 5072, 1601398575) + saw1_wr_u32(p, 5076, 1869833586) + saw1_wr_u32(p, 5080, 1600484972) + saw1_wr_u32(p, 5084, 1768190575) + saw1_wr_u32(p, 5088, 778854766) + saw1_wr_u32(p, 5092, 577137765) + saw1_wr_u32(p, 5096, 1663312416) + saw1_wr_u32(p, 5100, 576875887) + saw1_wr_u32(p, 5104, 1713644064) + saw1_wr_u32(p, 5108, 1634623342) + saw1_wr_u32(p, 5112, 690120045) + saw1_wr_u32(p, 5116, 538970658);
fn saw1_init_w_80(p:int) -> int = saw1_wr_u32(p, 5120, 1752375328) + saw1_wr_u32(p, 5124, 1126441504) + saw1_wr_u32(p, 5128, 1229999439) + saw1_wr_u32(p, 5132, 575817036) + saw1_wr_u32(p, 5136, 1378099744) + saw1_wr_u32(p, 5140, 1599033413) + saw1_wr_u32(p, 5144, 1414483794) + saw1_wr_u32(p, 5148, 1920148527) + saw1_wr_u32(p, 5152, 572531299) + saw1_wr_u32(p, 5156, 1718379812) + saw1_wr_u32(p, 5160, 606216226) + saw1_wr_u32(p, 5164, 757080640) + saw1_wr_u32(p, 5168, 1685221165) + saw1_wr_u32(p, 5172, 1818324585) + saw1_wr_u32(p, 5176, 1864639008) + saw1_wr_u32(p, 5180, 539124850);
fn saw1_init_w_81(p:int) -> int = saw1_wr_u32(p, 5184, 1701981485) + saw1_wr_u32(p, 5188, 1852795239) + saw1_wr_u32(p, 5192, 606216307) + saw1_wr_u32(p, 5196, 1936156018) + saw1_wr_u32(p, 5200, 757932066) + saw1_wr_u32(p, 5204, 1818321779) + saw1_wr_u32(p, 5208, 544436833) + saw1_wr_u32(p, 5212, 1668490274) + saw1_wr_u32(p, 5216, 757080691) + saw1_wr_u32(p, 5220, 1868916525) + saw1_wr_u32(p, 5224, 1730421280) + saw1_wr_u32(p, 5228, 539127653) + saw1_wr_u32(p, 5232, 1718756386) + saw1_wr_u32(p, 5236, 577200492) + saw1_wr_u32(p, 5240, 1680817696) + saw1_wr_u32(p, 5244, 1848604261);
fn saw1_init_w_82(p:int) -> int = saw1_wr_u32(p, 5248, 174877813) + saw1_wr_u32(p, 5252, 1818566688) + saw1_wr_u32(p, 5256, 537552243) + saw1_wr_u32(p, 5260, 1864376352) + saw1_wr_u32(p, 5264, 574448754) + saw1_wr_u32(p, 5268, 1852123172) + saw1_wr_u32(p, 5272, 1764565110) + saw1_wr_u32(p, 5276, 1413566496) + saw1_wr_u32(p, 5280, 572669256) + saw1_wr_u32(p, 5284, 1378099744) + saw1_wr_u32(p, 5288, 1599033413) + saw1_wr_u32(p, 5292, 1414483794) + saw1_wr_u32(p, 5296, 1919120175) + saw1_wr_u32(p, 5300, 1937010793) + saw1_wr_u32(p, 5304, 1920299055) + saw1_wr_u32(p, 5308, 1936141669);
fn saw1_init_w_83(p:int) -> int = saw1_wr_u32(p, 5312, 1601398575) + saw1_wr_u32(p, 5316, 1869833586) + saw1_wr_u32(p, 5320, 1600484972) + saw1_wr_u32(p, 5324, 1768190575) + saw1_wr_u32(p, 5328, 778854766) + saw1_wr_u32(p, 5332, 577137765) + saw1_wr_u32(p, 5336, 1378099744) + saw1_wr_u32(p, 5340, 1599033413) + saw1_wr_u32(p, 5344, 1414483794) + saw1_wr_u32(p, 5348, 1920148527) + saw1_wr_u32(p, 5352, 572531299) + saw1_wr_u32(p, 5356, 1601070628) + saw1_wr_u32(p, 5360, 1701667182) + saw1_wr_u32(p, 5364, 170010914) + saw1_wr_u32(p, 5368, 538976288) + saw1_wr_u32(p, 5372, 572549235);
fn saw1_init_w_84(p:int) -> int = saw1_wr_u32(p, 5376, 1297040164) + saw1_wr_u32(p, 5380, 1162627408) + saw1_wr_u32(p, 5384, 572531282) + saw1_wr_u32(p, 5388, 1346720292) + saw1_wr_u32(p, 5392, 1330798415) + saw1_wr_u32(p, 5396, 607081551) + saw1_wr_u32(p, 5400, 576942707) + saw1_wr_u32(p, 5404, 1696866848) + saw1_wr_u32(p, 5408, 539125356) + saw1_wr_u32(p, 5412, 1919888685) + saw1_wr_u32(p, 5416, 1634625892) + saw1_wr_u32(p, 5420, 606216300) + saw1_wr_u32(p, 5424, 577008239) + saw1_wr_u32(p, 5428, 1915563296) + saw1_wr_u32(p, 5432, 1869178725) + saw1_wr_u32(p, 5436, 572552046);
fn saw1_init_w_85(p:int) -> int = saw1_wr_u32(p, 5440, 1734701604) + saw1_wr_u32(p, 5444, 757080691) + saw1_wr_u32(p, 5448, 1633907501) + saw1_wr_u32(p, 5452, 1936875884) + saw1_wr_u32(p, 5456, 1931747872) + saw1_wr_u32(p, 5460, 539128675) + saw1_wr_u32(p, 5464, 1701260589) + saw1_wr_u32(p, 5468, 606216303) + saw1_wr_u32(p, 5472, 577725799) + saw1_wr_u32(p, 5476, 1914970656) + saw1_wr_u32(p, 5480, 1734437990) + saw1_wr_u32(p, 5484, 792600610) + saw1_wr_u32(p, 5488, 796288356) + saw1_wr_u32(p, 5492, 1819047278) + saw1_wr_u32(p, 5496, 1713381386) + saw1_wr_u32(p, 5500, 538970729);
fn saw1_init_w_86(p:int) -> int = saw1_wr_u32(p, 5504, 1667590243) + saw1_wr_u32(p, 5508, 1702518635) + saw1_wr_u32(p, 5512, 1818193778) + saw1_wr_u32(p, 5516, 543384169) + saw1_wr_u32(p, 5520, 1818567714) + saw1_wr_u32(p, 5524, 537535078) + saw1_wr_u32(p, 5528, 1634038304) + saw1_wr_u32(p, 5532, 1634754412) + saw1_wr_u32(p, 5536, 608007027) + saw1_wr_u32(p, 5540, 1701980200) + saw1_wr_u32(p, 5544, 1885301857) + saw1_wr_u32(p, 5548, 544437089) + saw1_wr_u32(p, 5552, 691085355) + saw1_wr_u32(p, 5556, 175966761) + saw1_wr_u32(p, 5560, 1886220131) + saw1_wr_u32(p, 5564, 1600482409);
fn saw1_init_w_87(p:int) -> int = saw1_wr_u32(p, 5568, 1818322290) + saw1_wr_u32(p, 5572, 1718886944) + saw1_wr_u32(p, 5576, 1802466399) + saw1_wr_u32(p, 5580, 538976820) + saw1_wr_u32(p, 5584, 538976288) + saw1_wr_u32(p, 5588, 538976288) + saw1_wr_u32(p, 5592, 1920148000) + saw1_wr_u32(p, 5596, 1702047587) + saw1_wr_u32(p, 5600, 1869112940) + saw1_wr_u32(p, 5604, 1915712627) + saw1_wr_u32(p, 5608, 1919902565) + saw1_wr_u32(p, 5612, 1919954276) + saw1_wr_u32(p, 5616, 1667590767) + saw1_wr_u32(p, 5620, 779251572) + saw1_wr_u32(p, 5624, 539128679) + saw1_wr_u32(p, 5628, 538976288);
fn saw1_init_w_88(p:int) -> int = saw1_wr_u32(p, 5632, 538976288) + saw1_wr_u32(p, 5636, 1718886944) + saw1_wr_u32(p, 5640, 1802466399) + saw1_wr_u32(p, 5644, 538976820) + saw1_wr_u32(p, 5648, 538976288) + saw1_wr_u32(p, 5652, 538976288) + saw1_wr_u32(p, 5656, 824193312) + saw1_wr_u32(p, 5660, 857874486) + saw1_wr_u32(p, 5664, 741354546) + saw1_wr_u32(p, 5668, 741354544) + saw1_wr_u32(p, 5672, 741354544) + saw1_wr_u32(p, 5676, 573582384) + saw1_wr_u32(p, 5680, 757211168) + saw1_wr_u32(p, 5684, 1734701613) + saw1_wr_u32(p, 5688, 762212201) + saw1_wr_u32(p, 5692, 1970496882);
fn saw1_init_w_89(p:int) -> int = saw1_wr_u32(p, 5696, 539128940) + saw1_wr_u32(p, 5700, 1661608482) + saw1_wr_u32(p, 5704, 1768975727) + saw1_wr_u32(p, 5708, 1918854508) + saw1_wr_u32(p, 5712, 543973733) + saw1_wr_u32(p, 5716, 1601401378) + saw1_wr_u32(p, 5720, 1851879539) + saw1_wr_u32(p, 5724, 1684956511) + saw1_wr_u32(p, 5728, 1600482911) + saw1_wr_u32(p, 5732, 539127655) + saw1_wr_u32(p, 5736, 1668444962) + saw1_wr_u32(p, 5740, 1818587951) + saw1_wr_u32(p, 5744, 1936681062) + saw1_wr_u32(p, 5748, 1701982068) + saw1_wr_u32(p, 5752, 1685221219) + saw1_wr_u32(p, 5756, 1768777005);
fn saw1_init_w_90(p:int) -> int = saw1_wr_u32(p, 5760, 1919251572) + saw1_wr_u32(p, 5764, 577988398) + saw1_wr_u32(p, 5768, 538976288) + saw1_wr_u32(p, 5772, 538976288) + saw1_wr_u32(p, 5776, 538976288) + saw1_wr_u32(p, 5780, 1601401378) + saw1_wr_u32(p, 5784, 1851879539) + saw1_wr_u32(p, 5788, 1684956511) + saw1_wr_u32(p, 5792, 1600482911) + saw1_wr_u32(p, 5796, 539127655) + saw1_wr_u32(p, 5800, 875634738) + saw1_wr_u32(p, 5804, 842211872) + saw1_wr_u32(p, 5808, 741487404) + saw1_wr_u32(p, 5812, 741354544) + saw1_wr_u32(p, 5816, 741354544) + saw1_wr_u32(p, 5820, 573582384);
fn saw1_init_w_91(p:int) -> int = saw1_wr_u32(p, 5824, 757932576) + saw1_wr_u32(p, 5828, 1768383858) + saw1_wr_u32(p, 5832, 1915580015) + saw1_wr_u32(p, 5836, 1819636581) + saw1_wr_u32(p, 5840, 572531316) + saw1_wr_u32(p, 5844, 1868761634) + saw1_wr_u32(p, 5848, 1818849389) + saw1_wr_u32(p, 5852, 1701994341) + saw1_wr_u32(p, 5856, 572550241) + saw1_wr_u32(p, 5860, 1918853988) + saw1_wr_u32(p, 5864, 1819633509) + saw1_wr_u32(p, 5868, 1734308449) + saw1_wr_u32(p, 5872, 538976879) + saw1_wr_u32(p, 5876, 572530720) + saw1_wr_u32(p, 5880, 795046515) + saw1_wr_u32(p, 5884, 1718379891);
fn saw1_init_w_92(p:int) -> int = saw1_wr_u32(p, 5888, 1953722216) + saw1_wr_u32(p, 5892, 1970238255) + saw1_wr_u32(p, 5896, 761619314) + saw1_wr_u32(p, 5900, 1702260329) + saw1_wr_u32(p, 5904, 1919906926) + saw1_wr_u32(p, 5908, 1701981561) + saw1_wr_u32(p, 5912, 1986817907) + saw1_wr_u32(p, 5916, 1731097189) + saw1_wr_u32(p, 5920, 572531315) + saw1_wr_u32(p, 5924, 1918853988) + saw1_wr_u32(p, 5928, 1819633509) + saw1_wr_u32(p, 5932, 1734308449) + saw1_wr_u32(p, 5936, 538976879) + saw1_wr_u32(p, 5940, 840966176) + saw1_wr_u32(p, 5944, 540094752) + saw1_wr_u32(p, 5948, 741487394);
fn saw1_init_w_93(p:int) -> int = saw1_wr_u32(p, 5952, 808202803) + saw1_wr_u32(p, 5956, 808202284) + saw1_wr_u32(p, 5960, 808202284) + saw1_wr_u32(p, 5964, 539111468) + saw1_wr_u32(p, 5968, 1915563298) + saw1_wr_u32(p, 5972, 1869178725) + saw1_wr_u32(p, 5976, 1701981550) + saw1_wr_u32(p, 5980, 1953265011) + saw1_wr_u32(p, 5984, 572661794) + saw1_wr_u32(p, 5988, 1836016394) + saw1_wr_u32(p, 5992, 1701603696) + saw1_wr_u32(p, 5996, 1634038367) + saw1_wr_u32(p, 6000, 1814175852) + saw1_wr_u32(p, 6004, 1684103014) + saw1_wr_u32(p, 6008, 1601464685) + saw1_wr_u32(p, 6012, 1701080942);
fn saw1_init_w_94(p:int) -> int = saw1_wr_u32(p, 6016, 538976290) + saw1_wr_u32(p, 6020, 1931616288) + saw1_wr_u32(p, 6024, 1932485490) + saw1_wr_u32(p, 6028, 1751542885) + saw1_wr_u32(p, 6032, 796160879) + saw1_wr_u32(p, 6036, 1701734764) + saw1_wr_u32(p, 6040, 1714254433) + saw1_wr_u32(p, 6044, 1970106991) + saw1_wr_u32(p, 6048, 1731092844) + saw1_wr_u32(p, 6052, 538976883) + saw1_wr_u32(p, 6056, 538976288) + saw1_wr_u32(p, 6060, 538976288) + saw1_wr_u32(p, 6064, 1814175776) + saw1_wr_u32(p, 6068, 1684103014) + saw1_wr_u32(p, 6072, 1601464685) + saw1_wr_u32(p, 6076, 1701080942);
fn saw1_init_w_95(p:int) -> int = saw1_wr_u32(p, 6080, 538976290) + saw1_wr_u32(p, 6084, 540155936) + saw1_wr_u32(p, 6088, 572536608) + saw1_wr_u32(p, 6092, 858534451) + saw1_wr_u32(p, 6096, 741354546) + saw1_wr_u32(p, 6100, 741354544) + saw1_wr_u32(p, 6104, 741354544) + saw1_wr_u32(p, 6108, 572531248) + saw1_wr_u32(p, 6112, 1701981485) + saw1_wr_u32(p, 6116, 1852795239) + saw1_wr_u32(p, 6120, 1936028205) + saw1_wr_u32(p, 6124, 578055285) + saw1_wr_u32(p, 6128, 1920148000) + saw1_wr_u32(p, 6132, 1702047587) + saw1_wr_u32(p, 6136, 1869112940) + saw1_wr_u32(p, 6140, 1630499955);
fn saw1_init_w_96(p:int) -> int = saw1_wr_u32(p, 6144, 1634624882) + saw1_wr_u32(p, 6148, 1936748333) + saw1_wr_u32(p, 6152, 544433966) + saw1_wr_u32(p, 6156, 795046515) + saw1_wr_u32(p, 6160, 1718379891) + saw1_wr_u32(p, 6164, 1953722216) + saw1_wr_u32(p, 6168, 1852402735) + saw1_wr_u32(p, 6172, 762470757) + saw1_wr_u32(p, 6176, 1969644914) + saw1_wr_u32(p, 6180, 1769234804) + saw1_wr_u32(p, 6184, 1731096175) + saw1_wr_u32(p, 6188, 1661608563) + saw1_wr_u32(p, 6192, 1768975727) + saw1_wr_u32(p, 6196, 1918854508) + saw1_wr_u32(p, 6200, 543973733) + saw1_wr_u32(p, 6204, 1600942882);
fn saw1_init_w_97(p:int) -> int = saw1_wr_u32(p, 6208, 1819045731) + saw1_wr_u32(p, 6212, 1601463141) + saw1_wr_u32(p, 6216, 1701736292) + saw1_wr_u32(p, 6220, 538976290) + saw1_wr_u32(p, 6224, 1668444962) + saw1_wr_u32(p, 6228, 1818587951) + saw1_wr_u32(p, 6232, 1936681062) + saw1_wr_u32(p, 6236, 1869819764) + saw1_wr_u32(p, 6240, 1701016181) + saw1_wr_u32(p, 6244, 1852402733) + saw1_wr_u32(p, 6248, 1936141931) + saw1_wr_u32(p, 6252, 538976290) + saw1_wr_u32(p, 6256, 538976288) + saw1_wr_u32(p, 6260, 538976288) + saw1_wr_u32(p, 6264, 538976288) + saw1_wr_u32(p, 6268, 1600942882);
fn saw1_init_w_98(p:int) -> int = saw1_wr_u32(p, 6272, 1819045731) + saw1_wr_u32(p, 6276, 1601463141) + saw1_wr_u32(p, 6280, 1701736292) + saw1_wr_u32(p, 6284, 538976290) + saw1_wr_u32(p, 6288, 891297843) + saw1_wr_u32(p, 6292, 842211872) + saw1_wr_u32(p, 6296, 741487404) + saw1_wr_u32(p, 6300, 808202803) + saw1_wr_u32(p, 6304, 808202284) + saw1_wr_u32(p, 6308, 808202284) + saw1_wr_u32(p, 6312, 757211170) + saw1_wr_u32(p, 6316, 1734701613) + saw1_wr_u32(p, 6320, 762212201) + saw1_wr_u32(p, 6324, 1970496882) + saw1_wr_u32(p, 6328, 539128940) + saw1_wr_u32(p, 6332, 1661608482);
fn saw1_init_w_99(p:int) -> int = saw1_wr_u32(p, 6336, 1768975727) + saw1_wr_u32(p, 6340, 1918854508) + saw1_wr_u32(p, 6344, 543973733) + saw1_wr_u32(p, 6348, 1600741922) + saw1_wr_u32(p, 6352, 1886220131) + saw1_wr_u32(p, 6356, 1600483937) + saw1_wr_u32(p, 6360, 1819043171) + saw1_wr_u32(p, 6364, 538976290) + saw1_wr_u32(p, 6368, 1668444962) + saw1_wr_u32(p, 6372, 1818587951) + saw1_wr_u32(p, 6376, 1936681062) + saw1_wr_u32(p, 6380, 1852387188) + saw1_wr_u32(p, 6384, 1701274996) + saw1_wr_u32(p, 6388, 1768697202) + saw1_wr_u32(p, 6392, 779313773) + saw1_wr_u32(p, 6396, 539128679);
fn saw1_init_w_100(p:int) -> int = saw1_wr_u32(p, 6400, 538976288) + saw1_wr_u32(p, 6404, 538976288) + saw1_wr_u32(p, 6408, 538976288) + saw1_wr_u32(p, 6412, 1600741922) + saw1_wr_u32(p, 6416, 1886220131) + saw1_wr_u32(p, 6420, 1600483937) + saw1_wr_u32(p, 6424, 1819043171) + saw1_wr_u32(p, 6428, 538976290) + saw1_wr_u32(p, 6432, 924852273) + saw1_wr_u32(p, 6436, 842211872) + saw1_wr_u32(p, 6440, 808202284) + saw1_wr_u32(p, 6444, 808202284) + saw1_wr_u32(p, 6448, 808202284) + saw1_wr_u32(p, 6452, 539111468) + saw1_wr_u32(p, 6456, 757932576) + saw1_wr_u32(p, 6460, 1818321779);
fn saw1_init_w_101(p:int) -> int = saw1_wr_u32(p, 6464, 1915581025) + saw1_wr_u32(p, 6468, 1819636581) + saw1_wr_u32(p, 6472, 572531316) + saw1_wr_u32(p, 6476, 1752369698) + saw1_wr_u32(p, 6480, 1702127209) + saw1_wr_u32(p, 6484, 1920163684) + saw1_wr_u32(p, 6488, 606223715) + saw1_wr_u32(p, 6492, 1146113364) + saw1_wr_u32(p, 6496, 1465864777) + saw1_wr_u32(p, 6500, 826627649) + saw1_wr_u32(p, 6504, 1667592751) + saw1_wr_u32(p, 6508, 761557615) + saw1_wr_u32(p, 6512, 1953066341) + saw1_wr_u32(p, 6516, 762471796) + saw1_wr_u32(p, 6520, 1718184051) + saw1_wr_u32(p, 6524, 778331508);
fn saw1_init_w_102(p:int) -> int = saw1_wr_u32(p, 6528, 170029927) + saw1_wr_u32(p, 6532, 1718184051) + saw1_wr_u32(p, 6536, 1600415092) + saw1_wr_u32(p, 6540, 1030122597) + saw1_wr_u32(p, 6544, 1297359906) + saw1_wr_u32(p, 6548, 1380533328) + saw1_wr_u32(p, 6552, 1447122783) + saw1_wr_u32(p, 6556, 1915695429) + saw1_wr_u32(p, 6560, 1919902565) + saw1_wr_u32(p, 6564, 1835347300) + saw1_wr_u32(p, 6568, 1702130793) + saw1_wr_u32(p, 6572, 1752378738) + saw1_wr_u32(p, 6576, 1702127209) + saw1_wr_u32(p, 6580, 1818570340) + saw1_wr_u32(p, 6584, 2064261734) + saw1_wr_u32(p, 6588, 1881153546);
fn saw1_init_w_103(p:int) -> int = saw1_wr_u32(p, 6592, 1953393010) + saw1_wr_u32(p, 6596, 1713840230) + saw1_wr_u32(p, 6600, 1683955822) + saw1_wr_u32(p, 6604, 1868525177) + saw1_wr_u32(p, 6608, 1683973234) + saw1_wr_u32(p, 6612, 2037214581) + saw1_wr_u32(p, 6616, 2015912287) + saw1_wr_u32(p, 6620, 1953392954) + saw1_wr_u32(p, 6624, 1043144745) + saw1_wr_u32(p, 6628, 1953392928) + saw1_wr_u32(p, 6632, 2015378720) + saw1_wr_u32(p, 6636, 824191776) + saw1_wr_u32(p, 6640, 661543995) + saw1_wr_u32(p, 6644, 1881153546) + saw1_wr_u32(p, 6648, 1953393010) + saw1_wr_u32(p, 6652, 1713840230);
fn saw1_init_w_104(p:int) -> int = saw1_wr_u32(p, 6656, 1683955822) + saw1_wr_u32(p, 6660, 1868525177) + saw1_wr_u32(p, 6664, 1683973234) + saw1_wr_u32(p, 6668, 2037214581) + saw1_wr_u32(p, 6672, 2015912543) + saw1_wr_u32(p, 6676, 1953392954) + saw1_wr_u32(p, 6680, 1043144745) + saw1_wr_u32(p, 6684, 1953392928) + saw1_wr_u32(p, 6688, 2015378720) + saw1_wr_u32(p, 6692, 840968992) + saw1_wr_u32(p, 6696, 661543995) + saw1_wr_u32(p, 6700, 1663049738) + saw1_wr_u32(p, 6704, 572552289) + saw1_wr_u32(p, 6708, 1346720292) + saw1_wr_u32(p, 6712, 1330798415) + saw1_wr_u32(p, 6716, 1932481615);
fn saw1_init_w_105(p:int) -> int = saw1_wr_u32(p, 6720, 1932485490) + saw1_wr_u32(p, 6724, 1751542885) + saw1_wr_u32(p, 6728, 796160879) + saw1_wr_u32(p, 6732, 1868785010) + saw1_wr_u32(p, 6736, 1697473650) + saw1_wr_u32(p, 6740, 1953786221) + saw1_wr_u32(p, 6744, 1731097189) + saw1_wr_u32(p, 6748, 2097816179) + saw1_wr_u32(p, 6752, 572538400) + saw1_wr_u32(p, 6756, 1768452900) + saw1_wr_u32(p, 6760, 1684370534) + saw1_wr_u32(p, 6764, 1668445023) + saw1_wr_u32(p, 6768, 1633815074) + saw1_wr_u32(p, 6772, 1868522867) + saw1_wr_u32(p, 6776, 574448754) + saw1_wr_u32(p, 6780, 1852123172);
fn saw1_init_w_106(p:int) -> int = saw1_wr_u32(p, 6784, 1764565110) + saw1_wr_u32(p, 6788, 1413566496) + saw1_wr_u32(p, 6792, 572669256) + saw1_wr_u32(p, 6796, 1378099744) + saw1_wr_u32(p, 6800, 1599033413) + saw1_wr_u32(p, 6804, 1414483794) + saw1_wr_u32(p, 6808, 1919120175) + saw1_wr_u32(p, 6812, 1937010793) + saw1_wr_u32(p, 6816, 1920299055) + saw1_wr_u32(p, 6820, 1936141669) + saw1_wr_u32(p, 6824, 1601398575) + saw1_wr_u32(p, 6828, 1869833586) + saw1_wr_u32(p, 6832, 1600484972) + saw1_wr_u32(p, 6836, 1768190575) + saw1_wr_u32(p, 6840, 778854766) + saw1_wr_u32(p, 6844, 577137765);
fn saw1_init_w_107(p:int) -> int = saw1_wr_u32(p, 6848, 1378099744) + saw1_wr_u32(p, 6852, 1599033413) + saw1_wr_u32(p, 6856, 1414483794) + saw1_wr_u32(p, 6860, 1668444975) + saw1_wr_u32(p, 6864, 1818587951) + saw1_wr_u32(p, 6868, 1936681062) + saw1_wr_u32(p, 6872, 1701982068) + saw1_wr_u32(p, 6876, 1685221219) + saw1_wr_u32(p, 6880, 1768777005) + saw1_wr_u32(p, 6884, 1919251572) + saw1_wr_u32(p, 6888, 577988398) + saw1_wr_u32(p, 6892, 1936859680) + saw1_wr_u32(p, 6896, 1634759519) + saw1_wr_u32(p, 6900, 1852137326) + saw1_wr_u32(p, 6904, 1701732196) + saw1_wr_u32(p, 6908, 577726303);
fn saw1_init_w_108(p:int) -> int = saw1_wr_u32(p, 6912, 1930043945) + saw1_wr_u32(p, 6916, 1952868712) + saw1_wr_u32(p, 6920, 1685221215) + saw1_wr_u32(p, 6924, 673456701) + saw1_wr_u32(p, 6928, 544632421) + saw1_wr_u32(p, 6932, 1344301357) + saw1_wr_u32(p, 6936, 1028150337) + saw1_wr_u32(p, 6940, 572531234) + saw1_wr_u32(p, 6944, 1346720292) + saw1_wr_u32(p, 6948, 1330798415) + saw1_wr_u32(p, 6952, 1932481615) + saw1_wr_u32(p, 6956, 1885958755) + saw1_wr_u32(p, 6960, 1882157940) + saw1_wr_u32(p, 6964, 761623157) + saw1_wr_u32(p, 6968, 1731162983) + saw1_wr_u32(p, 6972, 1701994355);
fn saw1_init_w_109(p:int) -> int = saw1_wr_u32(p, 6976, 1986817907) + saw1_wr_u32(p, 6980, 1919901541) + saw1_wr_u32(p, 6984, 1634625892) + saw1_wr_u32(p, 6988, 1818570348) + saw1_wr_u32(p, 6992, 572531302) + saw1_wr_u32(p, 6996, 1768452900) + saw1_wr_u32(p, 7000, 1684370534) + saw1_wr_u32(p, 7004, 1668445023) + saw1_wr_u32(p, 7008, 1914839074) + saw1_wr_u32(p, 7012, 1886609267) + saw1_wr_u32(p, 7016, 1700752993) + saw1_wr_u32(p, 7020, 1851745390) + saw1_wr_u32(p, 7024, 1869045605) + saw1_wr_u32(p, 7028, 170010914) + saw1_wr_u32(p, 7032, 606216283) + saw1_wr_u32(p, 7036, 1718184051);
fn saw1_init_w_110(p:int) -> int = saw1_wr_u32(p, 7040, 1919901556) + saw1_wr_u32(p, 7044, 757080676) + saw1_wr_u32(p, 7048, 572551525) + saw1_wr_u32(p, 7052, 1646798884) + saw1_wr_u32(p, 7056, 1600484193) + saw1_wr_u32(p, 7060, 543453807) + saw1_wr_u32(p, 7064, 691150891) + saw1_wr_u32(p, 7068, 1562386985) + saw1_wr_u32(p, 7072, 545029152) + saw1_wr_u32(p, 7076, 1667571835) + saw1_wr_u32(p, 7080, 572551016) + saw1_wr_u32(p, 7084, 1279869254) + saw1_wr_u32(p, 7088, 1919885370) + saw1_wr_u32(p, 7092, 1634625892) + saw1_wr_u32(p, 7096, 1752375404) + saw1_wr_u32(p, 7100, 544499305);
fn saw1_init_w_111(p:int) -> int = saw1_wr_u32(p, 7104, 1701869669) + saw1_wr_u32(p, 7108, 1684370531) + saw1_wr_u32(p, 7112, 673719328) + saw1_wr_u32(p, 7116, 1702060386) + saw1_wr_u32(p, 7120, 1685221215) + saw1_wr_u32(p, 7124, 840968992) + saw1_wr_u32(p, 7128, 1730160937) + saw1_wr_u32(p, 7132, 606106735) + saw1_wr_u32(p, 7136, 1718184051) + saw1_wr_u32(p, 7140, 1919901556) + saw1_wr_u32(p, 7144, 1042293348) + saw1_wr_u32(p, 7148, 540750374) + saw1_wr_u32(p, 7152, 1953069157) + saw1_wr_u32(p, 7156, 540750112) + saw1_wr_u32(p, 7160, 1752369789) + saw1_wr_u32(p, 7164, 1126441504);
fn saw1_init_w_112(p:int) -> int = saw1_wr_u32(p, 7168, 1229999439) + saw1_wr_u32(p, 7172, 575817036) + saw1_wr_u32(p, 7176, 1931747872) + saw1_wr_u32(p, 7180, 1952868712) + saw1_wr_u32(p, 7184, 1935631461) + saw1_wr_u32(p, 7188, 539124594) + saw1_wr_u32(p, 7192, 1752376354) + saw1_wr_u32(p, 7196, 1702127209) + saw1_wr_u32(p, 7200, 1818582884) + saw1_wr_u32(p, 7204, 757080678) + saw1_wr_u32(p, 7208, 1685221165) + saw1_wr_u32(p, 7212, 1818324585) + saw1_wr_u32(p, 7216, 1931747872) + saw1_wr_u32(p, 7220, 1952868712) + saw1_wr_u32(p, 7224, 1685221215) + saw1_wr_u32(p, 7228, 757932066);
fn saw1_init_w_113(p:int) -> int = saw1_wr_u32(p, 7232, 1768383858) + saw1_wr_u32(p, 7236, 544435823) + saw1_wr_u32(p, 7240, 757932082) + saw1_wr_u32(p, 7244, 1818321779) + saw1_wr_u32(p, 7248, 544436833) + saw1_wr_u32(p, 7252, 757085233) + saw1_wr_u32(p, 7256, 1868916525) + saw1_wr_u32(p, 7260, 842211872) + saw1_wr_u32(p, 7264, 741487404) + saw1_wr_u32(p, 7268, 741354544) + saw1_wr_u32(p, 7272, 741354544) + saw1_wr_u32(p, 7276, 573582384) + saw1_wr_u32(p, 7280, 1915563296) + saw1_wr_u32(p, 7284, 1869178725) + saw1_wr_u32(p, 7288, 1701981550) + saw1_wr_u32(p, 7292, 1953265011);
fn saw1_init_w_114(p:int) -> int = saw1_wr_u32(p, 7296, 1680817696) + saw1_wr_u32(p, 7300, 1848604261) + saw1_wr_u32(p, 7304, 174877813) + saw1_wr_u32(p, 7308, 1667590243) + saw1_wr_u32(p, 7312, 1702518635) + saw1_wr_u32(p, 7316, 1818193778) + saw1_wr_u32(p, 7320, 543384169) + saw1_wr_u32(p, 7324, 1752376354) + saw1_wr_u32(p, 7328, 1702127209) + saw1_wr_u32(p, 7332, 1818582884) + saw1_wr_u32(p, 7336, 1695162982) + saw1_wr_u32(p, 7340, 544172131) + saw1_wr_u32(p, 7344, 1599293218) + saw1_wr_u32(p, 7348, 1346980691) + saw1_wr_u32(p, 7352, 1229078879) + saw1_wr_u32(p, 7356, 1447122783);
fn saw1_init_w_115(p:int) -> int = saw1_wr_u32(p, 7360, 1214198085) + saw1_wr_u32(p, 7364, 1598572361) + saw1_wr_u32(p, 7368, 1414091329) + saw1_wr_u32(p, 7372, 1095777625) + saw1_wr_u32(p, 7376, 1965052755) + saw1_wr_u32(p, 7380, 1869374062) + saw1_wr_u32(p, 7384, 1684368227) + saw1_wr_u32(p, 7388, 913598303) + saw1_wr_u32(p, 7392, 959721789) + saw1_wr_u32(p, 7396, 959721775) + saw1_wr_u32(p, 7400, 1853453088) + saw1_wr_u32(p, 7404, 1952802932) + saw1_wr_u32(p, 7408, 608002921) + saw1_wr_u32(p, 7412, 1953397107) + saw1_wr_u32(p, 7416, 1634754408) + saw1_wr_u32(p, 7420, 825193331);
fn saw1_init_w_116(p:int) -> int = saw1_wr_u32(p, 7424, 1701978166) + saw1_wr_u32(p, 7428, 1935633505) + saw1_wr_u32(p, 7432, 1751542885) + saw1_wr_u32(p, 7436, 1031041903) + saw1_wr_u32(p, 7440, 1634038308) + saw1_wr_u32(p, 7444, 1634754412) + saw1_wr_u32(p, 7448, 909079411) + saw1_wr_u32(p, 7452, 2019650848) + saw1_wr_u32(p, 7456, 1818321759) + saw1_wr_u32(p, 7460, 1600480620) + saw1_wr_u32(p, 7464, 1953067617) + saw1_wr_u32(p, 7468, 942751097) + saw1_wr_u32(p, 7472, 1853449248) + saw1_wr_u32(p, 7476, 1685221215) + saw1_wr_u32(p, 7480, 2048930109) + saw1_wr_u32(p, 7484, 1601139301);
fn saw1_init_w_117(p:int) -> int = saw1_wr_u32(p, 7488, 1667393900) + saw1_wr_u32(p, 7492, 1679831357) + saw1_wr_u32(p, 7496, 826111077) + saw1_wr_u32(p, 7500, 1191184930) + saw1_wr_u32(p, 7504, 1263755091) + saw1_wr_u32(p, 7508, 1096765513) + saw1_wr_u32(p, 7512, 1465862466) + saw1_wr_u32(p, 7516, 826627649) + saw1_wr_u32(p, 7520, 1195984991) + saw1_wr_u32(p, 7524, 1380015944) + saw1_wr_u32(p, 7528, 1029264457) + saw1_wr_u32(p, 7532, 1397965136) + saw1_wr_u32(p, 7536, 1599293184) + saw1_wr_u32(p, 7540, 1346980691) + saw1_wr_u32(p, 7544, 1229078879) + saw1_wr_u32(p, 7548, 1447122783);
fn saw1_init_w_118(p:int) -> int = saw1_wr_u32(p, 7552, 1214198085) + saw1_wr_u32(p, 7556, 1598572361) + saw1_wr_u32(p, 7560, 1414091329) + saw1_wr_u32(p, 7564, 1095122265) + saw1_wr_u32(p, 7568, 674889);
fn saw1_init_g_0(p:int) -> int = saw1_init_w_0(p) + saw1_init_w_1(p) + saw1_init_w_2(p) + saw1_init_w_3(p) + saw1_init_w_4(p) + saw1_init_w_5(p) + saw1_init_w_6(p) + saw1_init_w_7(p) + saw1_init_w_8(p) + saw1_init_w_9(p) + saw1_init_w_10(p) + saw1_init_w_11(p) + saw1_init_w_12(p) + saw1_init_w_13(p) + saw1_init_w_14(p) + saw1_init_w_15(p);
fn saw1_init_g_1(p:int) -> int = saw1_init_w_16(p) + saw1_init_w_17(p) + saw1_init_w_18(p) + saw1_init_w_19(p) + saw1_init_w_20(p) + saw1_init_w_21(p) + saw1_init_w_22(p) + saw1_init_w_23(p) + saw1_init_w_24(p) + saw1_init_w_25(p) + saw1_init_w_26(p) + saw1_init_w_27(p) + saw1_init_w_28(p) + saw1_init_w_29(p) + saw1_init_w_30(p) + saw1_init_w_31(p);
fn saw1_init_g_2(p:int) -> int = saw1_init_w_32(p) + saw1_init_w_33(p) + saw1_init_w_34(p) + saw1_init_w_35(p) + saw1_init_w_36(p) + saw1_init_w_37(p) + saw1_init_w_38(p) + saw1_init_w_39(p) + saw1_init_w_40(p) + saw1_init_w_41(p) + saw1_init_w_42(p) + saw1_init_w_43(p) + saw1_init_w_44(p) + saw1_init_w_45(p) + saw1_init_w_46(p) + saw1_init_w_47(p);
fn saw1_init_g_3(p:int) -> int = saw1_init_w_48(p) + saw1_init_w_49(p) + saw1_init_w_50(p) + saw1_init_w_51(p) + saw1_init_w_52(p) + saw1_init_w_53(p) + saw1_init_w_54(p) + saw1_init_w_55(p) + saw1_init_w_56(p) + saw1_init_w_57(p) + saw1_init_w_58(p) + saw1_init_w_59(p) + saw1_init_w_60(p) + saw1_init_w_61(p) + saw1_init_w_62(p) + saw1_init_w_63(p);
fn saw1_init_g_4(p:int) -> int = saw1_init_w_64(p) + saw1_init_w_65(p) + saw1_init_w_66(p) + saw1_init_w_67(p) + saw1_init_w_68(p) + saw1_init_w_69(p) + saw1_init_w_70(p) + saw1_init_w_71(p) + saw1_init_w_72(p) + saw1_init_w_73(p) + saw1_init_w_74(p) + saw1_init_w_75(p) + saw1_init_w_76(p) + saw1_init_w_77(p) + saw1_init_w_78(p) + saw1_init_w_79(p);
fn saw1_init_g_5(p:int) -> int = saw1_init_w_80(p) + saw1_init_w_81(p) + saw1_init_w_82(p) + saw1_init_w_83(p) + saw1_init_w_84(p) + saw1_init_w_85(p) + saw1_init_w_86(p) + saw1_init_w_87(p) + saw1_init_w_88(p) + saw1_init_w_89(p) + saw1_init_w_90(p) + saw1_init_w_91(p) + saw1_init_w_92(p) + saw1_init_w_93(p) + saw1_init_w_94(p) + saw1_init_w_95(p);
fn saw1_init_g_6(p:int) -> int = saw1_init_w_96(p) + saw1_init_w_97(p) + saw1_init_w_98(p) + saw1_init_w_99(p) + saw1_init_w_100(p) + saw1_init_w_101(p) + saw1_init_w_102(p) + saw1_init_w_103(p) + saw1_init_w_104(p) + saw1_init_w_105(p) + saw1_init_w_106(p) + saw1_init_w_107(p) + saw1_init_w_108(p) + saw1_init_w_109(p) + saw1_init_w_110(p) + saw1_init_w_111(p);
fn saw1_init_g_7(p:int) -> int = saw1_init_w_112(p) + saw1_init_w_113(p) + saw1_init_w_114(p) + saw1_init_w_115(p) + saw1_init_w_116(p) + saw1_init_w_117(p) + saw1_init_w_118(p);
fn saw1_init_t_0(p:int) -> int = saw1_init_g_0(p) + saw1_init_g_1(p) + saw1_init_g_2(p) + saw1_init_g_3(p) + saw1_init_g_4(p) + saw1_init_g_5(p) + saw1_init_g_6(p) + saw1_init_g_7(p);
fn saw1_init_pool(p:int) -> int = saw1_init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = saw1_init_pool(pool) in
  let ctx = mem + 16384 + ip * 0 in
  let st = mem + 20480 in
  let pfd = mem + 24576 in
  let wstat = mem + 24608 in
  let argv = mem + 24640 in
  let envp = mem + 24768 in
  let out_b = mem + 32768 in
  let uc = saw1_wr_u64(ctx, 0, pool) + saw1_wr_u64(ctx, 8, st) + saw1_wr_u64(ctx, 16, pfd) + saw1_wr_u64(ctx, 24, wstat) + saw1_wr_u64(ctx, 32, argv) + saw1_wr_u64(ctx, 40, envp) + saw1_wr_u64(ctx, 48, out_b) + saw1_wr_u64(ctx, 56, 65536) in
  let ue = saw1_wr_u64(envp, 0, pool + 13) + saw1_wr_u64(envp, 8, 0) in
  let rc = saw1_run_sh(ctx + (uc + ue) * 0, pool + 79) in
  let ok = saw1_has_tok(ctx, pool + 7503, 33) in
  let nout = saw1_rd_u64(ctx, 96) in
  rc != 0 || ok < 0 ? saw1_fail_msg(pool + 7537 + (rc + ok + nout) * 0, 1) :
  let w = sys_write(1, out_b + (rc + ok) * 0, nout) in
  sys_exit(0 + w * 0);
