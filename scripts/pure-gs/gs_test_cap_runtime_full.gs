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
/// Write u32 LE.
fn w29_test_cap_r_k_put_u32_le(b:int, o:int, v:int) -> int =
  let _0 = ksb(b, o, v & 255) in
  let _1 = ksb(b, o + 1, (v >> 8) & 255) in
  let _2 = ksb(b, o + 2, (v >> 16) & 255) in
  let _3 = ksb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
/// Read u32 LE.
fn w29_test_cap_r_k_get_u32_le(b:int, o:int) -> int =
  kb(b, o) | (kb(b, o + 1) << 8) | (kb(b, o + 2) << 16) | (kb(b, o + 3) << 24);

effect(mmap)
/// Write u64 LE.
fn w29_test_cap_r_k_put_u64_le(b:int, o:int, v:int) -> int =
  let _0 = w29_test_cap_r_k_put_u32_le(b, o, v & 4294967295) in
  let _1 = w29_test_cap_r_k_put_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
/// Read u64 LE.
fn w29_test_cap_r_k_get_u64_le(b:int, o:int) -> int =
  w29_test_cap_r_k_get_u32_le(b, o) | (w29_test_cap_r_k_get_u32_le(b, o + 4) << 32);

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---
effect(mmap)
/// Init linear arena.
fn w29_test_cap_r_arena_init(base:int, cap:int) -> int =
  let _0 = w29_test_cap_r_k_put_u64_le(base, 0, cap) in
  let _1 = w29_test_cap_r_k_put_u64_le(base, 8, 32) in
  let _2 = w29_test_cap_r_k_put_u64_le(base, 16, 0) in
  let _3 = w29_test_cap_r_k_put_u64_le(base, 24, 32) in
  base + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn arena_cap(a:int) -> int = a <= 0 ? 0 : w29_test_cap_r_k_get_u64_le(a, 0);
effect(mmap) fn arena_used(a:int) -> int = a <= 0 ? 0 : w29_test_cap_r_k_get_u64_le(a, 8);
effect(mmap) fn arena_allocs(a:int) -> int = a <= 0 ? 0 : w29_test_cap_r_k_get_u64_le(a, 16);
effect(mmap) fn arena_hwm(a:int) -> int = a <= 0 ? 0 : w29_test_cap_r_k_get_u64_le(a, 24);

effect(mmap)
/// Alloc aligned bytes.
fn w29_test_cap_r_arena_alloc(a:int, sz:int) -> int =
  a <= 0 || sz <= 0 ? 0 :
  let cap = w29_test_cap_r_k_get_u64_le(a, 0) in
  let cur = w29_test_cap_r_k_get_u64_le(a, 8) in
  let aligned = (sz + 7) & (0 - 8) in
  let next = cur + aligned in
  next > cap || next < cur ? 0 :
  let _u = w29_test_cap_r_k_put_u64_le(a, 8, next) in
  let cnt = w29_test_cap_r_k_get_u64_le(a, 16) in
  let _c = w29_test_cap_r_k_put_u64_le(a, 16, cnt + 1 + (_u & 0)) in
  let hwm = w29_test_cap_r_k_get_u64_le(a, 24) in
  let _h = next > hwm ? w29_test_cap_r_k_put_u64_le(a, 24, next + (_c & 0)) : (_c & 0) in
  a + cur + (_h & 0);

effect(mmap)
/// Reset arena cursor.
fn w29_test_cap_r_arena_reset(a:int) -> int = a <= 0 ? 0 : w29_test_cap_r_k_put_u64_le(a, 8, 32);

effect(mmap)
/// Copy bytes to arena.
fn w29_test_cap_r_arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : n + w29_test_cap_r_k_memcpy(dst, 0, src, 0, n);

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---
effect(mmap)
/// Pack slice descriptor.
fn w29_test_cap_r_slice_make(out:int, ptr:int, len:int) -> int =
  let _0 = w29_test_cap_r_k_put_u64_le(out, 0, ptr) in
  let _1 = w29_test_cap_r_k_put_u64_le(out, 8, len) in
  out + ((_0 + _1) & 0);

effect(mmap) fn slice_ptr(s:int) -> int = w29_test_cap_r_k_get_u64_le(s, 0);
effect(mmap) fn slice_len(s:int) -> int = w29_test_cap_r_k_get_u64_le(s, 8);

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---
effect(mmap)
/// Memset step.
fn w29_test_cap_r_k_memset_s(dst:int, i:int, val:int) -> int =
  let _w = ksb(dst, i, val) in dst + (_w & 0);

effect(mmap)
/// Fill byte range.
fn w29_test_cap_r_k_memset(dst:int, off:int, val:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(w29_test_cap_r_k_memset_s, n, dst + off, val) & 0);

effect(mmap)
/// Memcpy step.
fn w29_test_cap_r_k_memcpy_s(dst:int, i:int, src:int) -> int =
  let _w = ksb(dst, i, kb(src, i)) in dst + (_w & 0);

effect(mmap)
/// Copy byte range.
fn w29_test_cap_r_k_memcpy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(w29_test_cap_r_k_memcpy_s, n, dst + doff, src + soff) & 0);

effect(mmap)
/// Memeq step.
fn w29_test_cap_r_k_memeq_s(a:int, i:int, scr:int) -> int =
  let b = w29_test_cap_r_k_get_u64_le(scr, 8) in
  let _u = kb(a, i) != kb(b, i) ? w29_test_cap_r_k_put_u32_le(scr, 0, 0) : 0 in
  a + (_u & 0);

effect(mmap)
/// Compare byte ranges.
fn w29_test_cap_r_k_memeq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _0 = w29_test_cap_r_k_put_u32_le(scr, 0, 1) in
  let _1 = w29_test_cap_r_k_put_u64_le(scr, 8, b + boff) in
  let _it = n > 0 ? iterate(w29_test_cap_r_k_memeq_s, n, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  w29_test_cap_r_k_get_u32_le(scr, 0 + (_it & 0));

effect(mmap)
/// Compare slices.
fn w29_test_cap_r_slice_eq(a:int, b:int, scr:int) -> int =
  let la = slice_len(a) in
  la != slice_len(b) ? 0 :
  w29_test_cap_r_k_memeq(slice_ptr(a), 0, slice_ptr(b), 0, la, scr);

effect(mmap)
/// Scan C-string step.
fn w29_test_cap_r_k_cstr_len_s(buf:int, i:int, scr:int) -> int =
  let _u = w29_test_cap_r_k_get_u32_le(scr, 0) == 1 ? 0 :
    kb(buf, i) == 0 ? w29_test_cap_r_k_put_u32_le(scr, 0, 1) :
    w29_test_cap_r_k_put_u32_le(scr, 4, w29_test_cap_r_k_get_u32_le(scr, 4) + 1) in
  buf + (_u & 0);

effect(mmap)
/// Return C-string length.
fn w29_test_cap_r_k_cstr_len(buf:int, off:int, maxn:int, scr:int) -> int =
  let _0 = w29_test_cap_r_k_put_u32_le(scr, 0, 0) in
  let _1 = w29_test_cap_r_k_put_u32_le(scr, 4, 0) in
  let _it = maxn > 0 ? iterate(w29_test_cap_r_k_cstr_len_s, maxn, buf + off, scr + ((_0 + _1) & 0)) : 0 in
  w29_test_cap_r_k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
/// Compare C-string step.
fn w29_test_cap_r_k_cstr_eq_s(a:int, i:int, scr:int) -> int =
  let _u = w29_test_cap_r_k_get_u32_le(scr, 0) != 0 ? 0 :
    let b = w29_test_cap_r_k_get_u64_le(scr, 8) in
    let ca = kb(a, i) in
    let cb = kb(b, i) in
    ca != cb ? w29_test_cap_r_k_put_u32_le(scr, 0, 2) :
    ca == 0 ? w29_test_cap_r_k_put_u32_le(scr, 0, 1) : 0 in
  a + (_u & 0);

effect(mmap)
/// Compare C-strings.
fn w29_test_cap_r_k_cstr_eq(a:int, aoff:int, b:int, boff:int, maxn:int, scr:int) -> int =
  let _0 = w29_test_cap_r_k_put_u32_le(scr, 0, 0) in
  let _1 = w29_test_cap_r_k_put_u64_le(scr, 8, b + boff) in
  let _it = maxn > 0 ? iterate(w29_test_cap_r_k_cstr_eq_s, maxn, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  w29_test_cap_r_k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 1 : 0;

effect(mmap)
/// Copy C-string step.
fn w29_test_cap_r_k_put_cstr_s(dst:int, i:int, scr:int) -> int =
  let _u = w29_test_cap_r_k_get_u32_le(scr, 0) == 1 ? 0 :
    let src = w29_test_cap_r_k_get_u64_le(scr, 8) in
    let c = kb(src, i) in
    c == 0 ? w29_test_cap_r_k_put_u32_le(scr, 0, 1) :
    let _w = ksb(dst, i, c) in
    w29_test_cap_r_k_put_u32_le(scr, 4, i + 1 + (_w & 0)) in
  dst + (_u & 0);

effect(mmap)
/// Copy C-string.
fn w29_test_cap_r_k_put_cstr(dst:int, off:int, src:int, soff:int, scr:int) -> int =
  let _0 = w29_test_cap_r_k_put_u32_le(scr, 0, 0) in
  let _1 = w29_test_cap_r_k_put_u32_le(scr, 4, 0) in
  let _2 = w29_test_cap_r_k_put_u64_le(scr, 8, src + soff) in
  let _it = iterate(w29_test_cap_r_k_put_cstr_s, 4096, dst + off, scr + ((_0 + _1 + _2) & 0)) in
  off + w29_test_cap_r_k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
/// Reverse decimal digit.
fn w29_test_cap_r_k_put_dec_rev_s(scr:int, i:int, unused:int) -> int =
  let v = w29_test_cap_r_k_get_u64_le(scr, 0) in
  let cnt = w29_test_cap_r_k_get_u32_le(scr, 8) in
  let _u = v == 0 && cnt > 0 ? 0 :
    let d = v % 10 in
    let _w = ksb(scr, 12 + cnt, 48 + d) in
    let _v = w29_test_cap_r_k_put_u64_le(scr, 0, v / 10) in
    w29_test_cap_r_k_put_u32_le(scr, 8, cnt + 1 + ((_w + _v) & 0)) in
  scr + (_u & 0);

effect(mmap)
/// Copy decimal digits.
fn w29_test_cap_r_k_put_dec_copy_s(dst:int, i:int, scr:int) -> int =
  let cnt = w29_test_cap_r_k_get_u32_le(scr, 8) in
  let _w = ksb(dst, i, kb(scr, 12 + cnt - 1 - i)) in
  dst + (_w & 0);

effect(mmap)
/// Format signed i64.
fn w29_test_cap_r_k_put_i64(buf:int, off:int, v:int, scr:int) -> int =
  let neg = v < 0 ? 1 : 0 in
  let av = v < 0 ? (0 - v) : v in
  let o0 = neg == 1 ? (let _m = ksb(buf, off, 45) in off + 1 + (_m & 0)) : off in
  let _0 = w29_test_cap_r_k_put_u64_le(scr, 0, av) in
  let _1 = w29_test_cap_r_k_put_u32_le(scr, 8, 0) in
  let _r = iterate(w29_test_cap_r_k_put_dec_rev_s, 20, scr + ((_0 + _1) & 0), 0) in
  let cnt = w29_test_cap_r_k_get_u32_le(scr, 8 + (_r & 0)) in
  let _c = iterate(w29_test_cap_r_k_put_dec_copy_s, cnt, buf + o0, scr) in
  o0 + cnt + (_c & 0);

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)
effect(mmap)
/// Parse i64 digit.
fn w29_test_cap_r_k_parse_i64_s(buf:int, i:int, scr:int) -> int =
  let _u = w29_test_cap_r_k_get_u32_le(scr, 12) == 1 ? 0 :
    let c = kb(buf, i) in
    c >= 48 && c <= 57 ?
      let acc = w29_test_cap_r_k_get_u64_le(scr, 0) in
      let _a = w29_test_cap_r_k_put_u64_le(scr, 0, acc * 10 + (c - 48)) in
      w29_test_cap_r_k_put_u32_le(scr, 8, 1 + (_a & 0)) :
      w29_test_cap_r_k_put_u32_le(scr, 12, 1) in
  buf + (_u & 0);

effect(mmap)
/// Parse signed i64.
fn w29_test_cap_r_k_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  let neg = kb(buf, off) == 45 ? 1 : 0 in
  let o0 = neg == 1 ? off + 1 : off in
  let _0 = w29_test_cap_r_k_put_u64_le(scr, 0, 0) in
  let _1 = w29_test_cap_r_k_put_u32_le(scr, 8, 0) in
  let _2 = w29_test_cap_r_k_put_u32_le(scr, 12, 0) in
  let _it = maxn > 0 ? iterate(w29_test_cap_r_k_parse_i64_s, maxn, buf + o0, scr + ((_0 + _1 + _2) & 0)) : 0 in
  w29_test_cap_r_k_get_u32_le(scr, 8 + (_it & 0)) == 1 ?
    (neg == 1 ? (0 - w29_test_cap_r_k_get_u64_le(scr, 0)) : w29_test_cap_r_k_get_u64_le(scr, 0)) : 0;

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---
effect(mmap)
/// Init string builder.
fn w29_test_cap_r_sb_init(sb:int, buf:int, cap:int) -> int =
  let _0 = w29_test_cap_r_k_put_u64_le(sb, 0, buf) in
  let _1 = w29_test_cap_r_k_put_u64_le(sb, 8, 0) in
  let _2 = w29_test_cap_r_k_put_u64_le(sb, 16, cap) in
  sb + ((_0 + _1 + _2) & 0);

effect(mmap) fn sb_ptr(sb:int) -> int = w29_test_cap_r_k_get_u64_le(sb, 0);
effect(mmap) fn sb_len(sb:int) -> int = w29_test_cap_r_k_get_u64_le(sb, 8);
effect(mmap) fn sb_cap(sb:int) -> int = w29_test_cap_r_k_get_u64_le(sb, 16);

effect(mmap)
/// Append byte.
fn w29_test_cap_r_sb_push_byte(sb:int, c:int) -> int =
  let ln = sb_len(sb) in
  ln >= sb_cap(sb) ? (0 - 1) :
  let _w = ksb(sb_ptr(sb), ln, c) in
  w29_test_cap_r_k_put_u64_le(sb, 8, ln + 1 + (_w & 0));

effect(mmap)
/// Append slice.
fn w29_test_cap_r_sb_push_slice(sb:int, ptr:int, n:int) -> int =
  let ln = sb_len(sb) in
  ln + n > sb_cap(sb) ? (0 - 1) :
  let _c = w29_test_cap_r_k_memcpy(sb_ptr(sb), ln, ptr, 0, n) in
  w29_test_cap_r_k_put_u64_le(sb, 8, ln + n + (_c & 0));

effect(mmap)
/// Append C-string.
fn w29_test_cap_r_sb_push_cstr(sb:int, src:int, scr:int) -> int =
  let n = w29_test_cap_r_k_cstr_len(src, 0, 4096, scr) in
  w29_test_cap_r_sb_push_slice(sb, src, n);

effect(mmap)
/// Append i64 decimal.
fn w29_test_cap_r_sb_push_i64(sb:int, v:int, scr:int) -> int =
  let ln = sb_len(sb) in
  ln + 24 > sb_cap(sb) ? (0 - 1) :
  let e = w29_test_cap_r_k_put_i64(sb_ptr(sb), ln, v, scr) in
  w29_test_cap_r_k_put_u64_le(sb, 8, e);

effect(mmap)
/// NUL-terminate builder.
fn w29_test_cap_r_sb_finish_cstr(sb:int) -> int =
  let ln = sb_len(sb) in
  let _z = ln < sb_cap(sb) ? ksb(sb_ptr(sb), ln, 0) : 0 in
  sb_ptr(sb) + (_z & 0);

// --- write_all_fd ---
effect(write,mmap)
/// Write chunk step.
fn w29_test_cap_r_k_write_all_s(buf:int, i:int, scr:int) -> int =
  let err = w29_test_cap_r_k_get_u32_le(scr, 8) in
  let rem = w29_test_cap_r_k_get_u32_le(scr, 4) in
  let _u = err != 0 || rem == 0 ? 0 :
    let w = k_fx_write(w29_test_cap_r_k_get_u32_le(scr, 12), buf + w29_test_cap_r_k_get_u32_le(scr, 0), rem) in
    w <= 0 ? w29_test_cap_r_k_put_u32_le(scr, 8, 1) :
    let _o = w29_test_cap_r_k_put_u32_le(scr, 0, w29_test_cap_r_k_get_u32_le(scr, 0) + w) in
    w29_test_cap_r_k_put_u32_le(scr, 4, rem - w + (_o & 0)) in
  buf + (_u & 0);

effect(write,mmap)
/// Write all bytes to fd.
fn w29_test_cap_r_k_write_all_fd(fd:int, buf:int, off:int, n:int, scr:int) -> int =
  n <= 0 ? 0 :
  let _0 = w29_test_cap_r_k_put_u32_le(scr, 0, off) in
  let _1 = w29_test_cap_r_k_put_u32_le(scr, 4, n) in
  let _2 = w29_test_cap_r_k_put_u32_le(scr, 8, 0) in
  let _3 = w29_test_cap_r_k_put_u32_le(scr, 12, fd) in
  let _it = iterate(w29_test_cap_r_k_write_all_s, 64, buf, scr + ((_0 + _1 + _2 + _3) & 0)) in
  let err = w29_test_cap_r_k_get_u32_le(scr, 8 + (_it & 0)) in
  let rem = w29_test_cap_r_k_get_u32_le(scr, 4 + (_it & 0)) in
  err == 0 && rem == 0 ? 0 : (0 - 1);

effect(write,mmap)
/// Write buffer to stdout.
fn w29_test_cap_r_k_print_buf(buf:int, len:int, scr:int) -> int = w29_test_cap_r_k_write_all_fd(1, buf, 0, len, scr);

// --- Ergonomic ASCII & path builders (zero-libc) ---
effect(mmap)
/// Write 2 literal bytes.
fn w29_test_cap_r_k_p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b + (_0 & 0), o + 1, c1) in
  o + 2 + (_1 & 0);

effect(mmap)
/// Write 4 literal bytes.
fn w29_test_cap_r_k_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  w29_test_cap_r_k_p2(b, w29_test_cap_r_k_p2(b, o, c0, c1), c2, c3);

effect(mmap)
/// Write 8 literal bytes.
fn w29_test_cap_r_k_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w29_test_cap_r_k_p4(b, w29_test_cap_r_k_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
/// Write NUL byte.
fn w29_test_cap_r_k_pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
/// Join two path parts.
fn w29_test_cap_r_k_path_join(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = w29_test_cap_r_k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = w29_test_cap_r_k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---
effect(mmap)
/// Free bytes in arena.
fn w29_test_cap_r_arena_remaining(a:int) -> int =
  a <= 0 ? 0 :
  let cap = w29_test_cap_r_k_get_u64_le(a, 0) in
  let cur = w29_test_cap_r_k_get_u64_le(a, 8) in
  cur >= cap ? 0 : (cap - cur);

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
effect(mmap)
/// Alloc arena slice.
fn w29_test_cap_r_arena_alloc_slice(a:int, out_hdr:int, sz:int) -> int =
  (out_hdr <= 0 || sz <= 0) ? 401 :
  (a <= 0) ? 402 :
  let p = w29_test_cap_r_arena_alloc(a, sz) in
  p <= 0 ? 402 :
  let _w = w29_test_cap_r_slice_make(out_hdr, p, sz) in
  (_w & 0);
// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = w29_test_cap_r_k_get_u64_le(st, 0) in
  let hlen = w29_test_cap_r_k_get_u64_le(st, 8) in
  let ndl = w29_test_cap_r_k_get_u64_le(st, 16) in
  let nlen = w29_test_cap_r_k_get_u64_le(st, 24) in
  let off = w29_test_cap_r_k_get_u64_le(st, 32) in
  let pos = w29_test_cap_r_k_get_u64_le(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = w29_test_cap_r_k_put_u64_le(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = w29_test_cap_r_k_put_u64_le(st, 32, 0) + w29_test_cap_r_k_put_u64_le(st, 40, pos + 1) in
    acc + u * 0
  );

effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = w29_test_cap_r_k_put_u64_le(st, 0, hay) + w29_test_cap_r_k_put_u64_le(st, 8, hlen) + w29_test_cap_r_k_put_u64_le(st, 16, ndl) + w29_test_cap_r_k_put_u64_le(st, 24, nlen) + w29_test_cap_r_k_put_u64_le(st, 32, 0) + w29_test_cap_r_k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

effect(fs_ro, mmap) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = w29_test_cap_r_k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = w29_test_cap_r_k_get_u64_le(st, 8) in
  let dst = w29_test_cap_r_k_get_u64_le(st, 16) in
  let cap = w29_test_cap_r_k_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = w29_test_cap_r_k_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = w29_test_cap_r_k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

effect(mmap) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = w29_test_cap_r_k_put_u64_le(st, 0, 0) + w29_test_cap_r_k_put_u64_le(st, 8, fd) + w29_test_cap_r_k_put_u64_le(st, 16, dst) + w29_test_cap_r_k_put_u64_le(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

effect(proc, fs_ro, mmap) fn run_ctx(ctx:int) -> int =
  let st = w29_test_cap_r_k_get_u64_le(ctx, 8) in
  let pfd = w29_test_cap_r_k_get_u64_le(ctx, 16) in
  let wstat = w29_test_cap_r_k_get_u64_le(ctx, 24) in
  let argv = w29_test_cap_r_k_get_u64_le(ctx, 32) in
  let envp = w29_test_cap_r_k_get_u64_le(ctx, 40) in
  let out_b = w29_test_cap_r_k_get_u64_le(ctx, 48) in
  let out_cap = w29_test_cap_r_k_get_u64_le(ctx, 56) in
  let argv0 = w29_test_cap_r_k_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = w29_test_cap_r_k_get_u32_le(pfd + r0 * 0, 0) in
  let pw = w29_test_cap_r_k_get_u32_le(pfd + r0 * 0, 4) in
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
    let raw_st = w29_test_cap_r_k_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = w29_test_cap_r_k_put_u64_le(ctx, 96, n) + w29_test_cap_r_k_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

effect(fs_rw, mem) fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

effect(mmap) fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(w29_test_cap_r_k_get_u64_le(ctx, 48), w29_test_cap_r_k_get_u64_le(ctx, 96), tok, tlen, w29_test_cap_r_k_get_u64_le(ctx, 8) + 64);

effect(fs_ro, proc, mmap) fn run_sh(ctx:int, cmd:int) -> int =
  let pool = w29_test_cap_r_k_get_u64_le(ctx, 0) in
  let argv = w29_test_cap_r_k_get_u64_le(ctx, 32) in
  let ua = w29_test_cap_r_k_put_u64_le(argv, 0, pool + 0) + w29_test_cap_r_k_put_u64_le(argv, 8, pool + 10) + w29_test_cap_r_k_put_u64_le(argv, 16, cmd) + w29_test_cap_r_k_put_u64_le(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
effect(mmap) fn init_w_0(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 0, 1852400175) + w29_test_cap_r_k_put_u32_le(p, 4, 1935761967) + w29_test_cap_r_k_put_u32_le(p, 8, 1663893608) + w29_test_cap_r_k_put_u32_le(p, 12, 1413566464) + w29_test_cap_r_k_put_u32_le(p, 16, 1966030152) + w29_test_cap_r_k_put_u32_le(p, 20, 1815048819) + w29_test_cap_r_k_put_u32_le(p, 24, 1818321775) + w29_test_cap_r_k_put_u32_le(p, 28, 1768059695) + w29_test_cap_r_k_put_u32_le(p, 32, 1966029422) + w29_test_cap_r_k_put_u32_le(p, 36, 1815048819) + w29_test_cap_r_k_put_u32_le(p, 40, 1818321775) + w29_test_cap_r_k_put_u32_le(p, 44, 1852400175) + w29_test_cap_r_k_put_u32_le(p, 48, 1937059642) + w29_test_cap_r_k_put_u32_le(p, 52, 1651715954) + w29_test_cap_r_k_put_u32_le(p, 56, 792358505) + w29_test_cap_r_k_put_u32_le(p, 60, 796029813);
effect(mmap) fn init_w_1(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 64, 980314466) + w29_test_cap_r_k_put_u32_le(p, 68, 1768059695) + w29_test_cap_r_k_put_u32_le(p, 72, 1647262318) + w29_test_cap_r_k_put_u32_le(p, 76, 1694527081) + w29_test_cap_r_k_put_u32_le(p, 80, 1919905912) + w29_test_cap_r_k_put_u32_le(p, 84, 1330782324) + w29_test_cap_r_k_put_u32_le(p, 88, 574444623) + w29_test_cap_r_k_put_u32_le(p, 92, 1163033380) + w29_test_cap_r_k_put_u32_le(p, 96, 1381977936) + w29_test_cap_r_k_put_u32_le(p, 100, 978603855) + w29_test_cap_r_k_put_u32_le(p, 104, 774843949) + w29_test_cap_r_k_put_u32_le(p, 108, 774843951) + w29_test_cap_r_k_put_u32_le(p, 112, 1930044029) + w29_test_cap_r_k_put_u32_le(p, 116, 757101669) + w29_test_cap_r_k_put_u32_le(p, 120, 1376417125) + w29_test_cap_r_k_put_u32_le(p, 124, 1599033413);
effect(mmap) fn init_w_2(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 128, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 132, 2065965629) + w29_test_cap_r_k_put_u32_le(p, 136, 1330660690) + w29_test_cap_r_k_put_u32_le(p, 140, 1330598495) + w29_test_cap_r_k_put_u32_le(p, 144, 774715988) + w29_test_cap_r_k_put_u32_le(p, 148, 774843951) + w29_test_cap_r_k_put_u32_le(p, 152, 578629167) + w29_test_cap_r_k_put_u32_le(p, 156, 1330598922) + w29_test_cap_r_k_put_u32_le(p, 160, 1229217612) + w29_test_cap_r_k_put_u32_le(p, 164, 606223698) + w29_test_cap_r_k_put_u32_le(p, 168, 1330660690) + w29_test_cap_r_k_put_u32_le(p, 172, 1330598495) + w29_test_cap_r_k_put_u32_le(p, 176, 1869885268) + w29_test_cap_r_k_put_u32_le(p, 180, 796093551) + w29_test_cap_r_k_put_u32_le(p, 184, 1663923047) + w29_test_cap_r_k_put_u32_le(p, 188, 1915580513);
effect(mmap) fn init_w_3(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 192, 1769238133) + w29_test_cap_r_k_put_u32_le(p, 196, 170026349) + w29_test_cap_r_k_put_u32_le(p, 200, 1314014539) + w29_test_cap_r_k_put_u32_le(p, 204, 1398754373) + w29_test_cap_r_k_put_u32_le(p, 208, 574440274) + w29_test_cap_r_k_put_u32_le(p, 212, 1330598948) + w29_test_cap_r_k_put_u32_le(p, 216, 1229217612) + w29_test_cap_r_k_put_u32_le(p, 220, 1633890130) + w29_test_cap_r_k_put_u32_le(p, 224, 1869897584) + w29_test_cap_r_k_put_u32_le(p, 228, 1601070443) + w29_test_cap_r_k_put_u32_le(p, 232, 1852990827) + w29_test_cap_r_k_put_u32_le(p, 236, 1731095653) + w29_test_cap_r_k_put_u32_le(p, 240, 1258955379) + w29_test_cap_r_k_put_u32_le(p, 244, 1162760773) + w29_test_cap_r_k_put_u32_le(p, 248, 1279614796) + w29_test_cap_r_k_put_u32_le(p, 252, 606223686);
effect(mmap) fn init_w_4(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 256, 1280266068) + w29_test_cap_r_k_put_u32_le(p, 260, 1380533343) + w29_test_cap_r_k_put_u32_le(p, 264, 1601398575) + w29_test_cap_r_k_put_u32_le(p, 268, 1601200483) + w29_test_cap_r_k_put_u32_le(p, 272, 1701539700) + w29_test_cap_r_k_put_u32_le(p, 276, 1701535598) + w29_test_cap_r_k_put_u32_le(p, 280, 1818586738) + w29_test_cap_r_k_put_u32_le(p, 284, 1718379822) + w29_test_cap_r_k_put_u32_le(p, 288, 1129515554) + w29_test_cap_r_k_put_u32_le(p, 292, 1095583048) + w29_test_cap_r_k_put_u32_le(p, 296, 1411654205) + w29_test_cap_r_k_put_u32_le(p, 300, 1598836559) + w29_test_cap_r_k_put_u32_le(p, 304, 793921860) + w29_test_cap_r_k_put_u32_le(p, 308, 762339683) + w29_test_cap_r_k_put_u32_le(p, 312, 1768841581) + w29_test_cap_r_k_put_u32_le(p, 316, 1953719654);
effect(mmap) fn init_w_5(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 320, 1751348014) + w29_test_cap_r_k_put_u32_le(p, 324, 778136933) + w29_test_cap_r_k_put_u32_le(p, 328, 1852797802) + w29_test_cap_r_k_put_u32_le(p, 332, 1279461922) + w29_test_cap_r_k_put_u32_le(p, 336, 606223689) + w29_test_cap_r_k_put_u32_le(p, 340, 1280266068) + w29_test_cap_r_k_put_u32_le(p, 344, 1380533343) + w29_test_cap_r_k_put_u32_le(p, 348, 762537775) + w29_test_cap_r_k_put_u32_le(p, 352, 779116899) + w29_test_cap_r_k_put_u32_le(p, 356, 170027123) + w29_test_cap_r_k_put_u32_le(p, 360, 1347243843) + w29_test_cap_r_k_put_u32_le(p, 364, 1380273225) + w29_test_cap_r_k_put_u32_le(p, 368, 1378099773) + w29_test_cap_r_k_put_u32_le(p, 372, 1599033413) + w29_test_cap_r_k_put_u32_le(p, 376, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 380, 1919120175);
effect(mmap) fn init_w_6(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 384, 1937010793) + w29_test_cap_r_k_put_u32_le(p, 388, 762537775) + w29_test_cap_r_k_put_u32_le(p, 392, 1718379891) + w29_test_cap_r_k_put_u32_le(p, 396, 1953722216) + w29_test_cap_r_k_put_u32_le(p, 400, 1836016429) + w29_test_cap_r_k_put_u32_le(p, 404, 1701603696) + w29_test_cap_r_k_put_u32_le(p, 408, 577270574) + w29_test_cap_r_k_put_u32_le(p, 412, 1028867850) + w29_test_cap_r_k_put_u32_le(p, 416, 1163011106) + w29_test_cap_r_k_put_u32_le(p, 420, 1381977936) + w29_test_cap_r_k_put_u32_le(p, 424, 794054479) + w29_test_cap_r_k_put_u32_le(p, 428, 1769104243) + w29_test_cap_r_k_put_u32_le(p, 432, 796095600) + w29_test_cap_r_k_put_u32_le(p, 436, 170029927) + w29_test_cap_r_k_put_u32_le(p, 440, 1229865293) + w29_test_cap_r_k_put_u32_le(p, 444, 1414743366);
effect(mmap) fn init_w_7(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 448, 1378099773) + w29_test_cap_r_k_put_u32_le(p, 452, 1599033413) + w29_test_cap_r_k_put_u32_le(p, 456, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 460, 1635280175) + w29_test_cap_r_k_put_u32_le(p, 464, 1701605485) + w29_test_cap_r_k_put_u32_le(p, 468, 1633890163) + w29_test_cap_r_k_put_u32_le(p, 472, 1869163888) + w29_test_cap_r_k_put_u32_le(p, 476, 1919251245) + w29_test_cap_r_k_put_u32_le(p, 480, 1701013878) + w29_test_cap_r_k_put_u32_le(p, 484, 1851878703) + w29_test_cap_r_k_put_u32_le(p, 488, 1936025193) + w29_test_cap_r_k_put_u32_le(p, 492, 1936338548) + w29_test_cap_r_k_put_u32_le(p, 496, 170028655) + w29_test_cap_r_k_put_u32_le(p, 500, 1146113364) + w29_test_cap_r_k_put_u32_le(p, 504, 673456701) + w29_test_cap_r_k_put_u32_le(p, 508, 1702128493);
effect(mmap) fn init_w_8(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 512, 757100653) + w29_test_cap_r_k_put_u32_le(p, 516, 606216292) + w29_test_cap_r_k_put_u32_le(p, 520, 1347245179) + w29_test_cap_r_k_put_u32_le(p, 524, 978471236) + w29_test_cap_r_k_put_u32_le(p, 528, 1836330797) + w29_test_cap_r_k_put_u32_le(p, 532, 1731165552) + w29_test_cap_r_k_put_u32_le(p, 536, 1633889651) + w29_test_cap_r_k_put_u32_le(p, 540, 1969630576) + w29_test_cap_r_k_put_u32_le(p, 544, 1932356716) + w29_test_cap_r_k_put_u32_le(p, 548, 1701539693) + w29_test_cap_r_k_put_u32_le(p, 552, 1482184750) + w29_test_cap_r_k_put_u32_le(p, 556, 576215128) + w29_test_cap_r_k_put_u32_le(p, 560, 1946821161) + w29_test_cap_r_k_put_u32_le(p, 564, 544235890) + w29_test_cap_r_k_put_u32_le(p, 568, 544043559) + w29_test_cap_r_k_put_u32_le(p, 572, 543584813);
effect(mmap) fn init_w_9(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 576, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 580, 656557136) + w29_test_cap_r_k_put_u32_le(p, 584, 1230521632) + w29_test_cap_r_k_put_u32_le(p, 588, 1430790228) + w29_test_cap_r_k_put_u32_le(p, 592, 1313415248) + w29_test_cap_r_k_put_u32_le(p, 596, 1163141204) + w29_test_cap_r_k_put_u32_le(p, 600, 1711951186) + w29_test_cap_r_k_put_u32_le(p, 604, 1713402479) + w29_test_cap_r_k_put_u32_le(p, 608, 544106784) + w29_test_cap_r_k_put_u32_le(p, 612, 1162552354) + w29_test_cap_r_k_put_u32_le(p, 616, 1279610450) + w29_test_cap_r_k_put_u32_le(p, 620, 1129468767) + w29_test_cap_r_k_put_u32_le(p, 624, 606216226) + w29_test_cap_r_k_put_u32_le(p, 628, 1314014539) + w29_test_cap_r_k_put_u32_le(p, 632, 1163873349) + w29_test_cap_r_k_put_u32_le(p, 636, 539117132);
effect(mmap) fn init_w_10(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 640, 1129522210) + w29_test_cap_r_k_put_u32_le(p, 644, 1095583048) + w29_test_cap_r_k_put_u32_le(p, 648, 606216226) + w29_test_cap_r_k_put_u32_le(p, 652, 575228995) + w29_test_cap_r_k_put_u32_le(p, 656, 1294213664) + w29_test_cap_r_k_put_u32_le(p, 660, 1179209281) + w29_test_cap_r_k_put_u32_le(p, 664, 575951685) + w29_test_cap_r_k_put_u32_le(p, 668, 1868832827) + w29_test_cap_r_k_put_u32_le(p, 672, 757095178) + w29_test_cap_r_k_put_u32_le(p, 676, 606216294) + w29_test_cap_r_k_put_u32_le(p, 680, 1562387046) + w29_test_cap_r_k_put_u32_le(p, 684, 545029152) + w29_test_cap_r_k_put_u32_le(p, 688, 1667571835) + w29_test_cap_r_k_put_u32_le(p, 692, 572551016) + w29_test_cap_r_k_put_u32_le(p, 696, 1130320711) + w29_test_cap_r_k_put_u32_le(p, 700, 1381978177);
effect(mmap) fn init_w_11(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 704, 1230261845) + w29_test_cap_r_k_put_u32_le(p, 708, 1180648781) + w29_test_cap_r_k_put_u32_le(p, 712, 1028410453) + w29_test_cap_r_k_put_u32_le(p, 716, 1279869254) + w29_test_cap_r_k_put_u32_le(p, 720, 1936289056) + w29_test_cap_r_k_put_u32_le(p, 724, 1735289203) + w29_test_cap_r_k_put_u32_le(p, 728, 577119293) + w29_test_cap_r_k_put_u32_le(p, 732, 841367072) + w29_test_cap_r_k_put_u32_le(p, 736, 2019893307) + w29_test_cap_r_k_put_u32_le(p, 740, 824210537) + w29_test_cap_r_k_put_u32_le(p, 744, 175972411) + w29_test_cap_r_k_put_u32_le(p, 748, 1701736292) + w29_test_cap_r_k_put_u32_le(p, 752, 757095178) + w29_test_cap_r_k_put_u32_le(p, 756, 606216312) + w29_test_cap_r_k_put_u32_le(p, 760, 1314014539) + w29_test_cap_r_k_put_u32_le(p, 764, 1163873349);
effect(mmap) fn init_w_12(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 768, 539117132) + w29_test_cap_r_k_put_u32_le(p, 772, 640032861) + w29_test_cap_r_k_put_u32_le(p, 776, 757095200) + w29_test_cap_r_k_put_u32_le(p, 780, 606216312) + w29_test_cap_r_k_put_u32_le(p, 784, 575228995) + w29_test_cap_r_k_put_u32_le(p, 788, 2082495776) + w29_test_cap_r_k_put_u32_le(p, 792, 544940156) + w29_test_cap_r_k_put_u32_le(p, 796, 1869112165) + w29_test_cap_r_k_put_u32_le(p, 800, 1397170720) + w29_test_cap_r_k_put_u32_le(p, 804, 1346454367) + w29_test_cap_r_k_put_u32_le(p, 808, 1314214495) + w29_test_cap_r_k_put_u32_le(p, 812, 1162692948) + w29_test_cap_r_k_put_u32_le(p, 816, 1280656991) + w29_test_cap_r_k_put_u32_le(p, 820, 1095122252) + w29_test_cap_r_k_put_u32_le(p, 824, 1847610441) + w29_test_cap_r_k_put_u32_le(p, 828, 1700754543);
effect(mmap) fn init_w_13(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 832, 1969448312) + w29_test_cap_r_k_put_u32_le(p, 836, 1818386804) + w29_test_cap_r_k_put_u32_le(p, 840, 1042293349) + w29_test_cap_r_k_put_u32_le(p, 844, 540750374) + w29_test_cap_r_k_put_u32_le(p, 848, 1953069157) + w29_test_cap_r_k_put_u32_le(p, 852, 540750112) + w29_test_cap_r_k_put_u32_le(p, 856, 1347357309) + w29_test_cap_r_k_put_u32_le(p, 860, 1380933459) + w29_test_cap_r_k_put_u32_le(p, 864, 1162625857) + w29_test_cap_r_k_put_u32_le(p, 868, 1378099773) + w29_test_cap_r_k_put_u32_le(p, 872, 1599033413) + w29_test_cap_r_k_put_u32_le(p, 876, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 880, 1635280175) + w29_test_cap_r_k_put_u32_le(p, 884, 1701605485) + w29_test_cap_r_k_put_u32_le(p, 888, 1702506355) + w29_test_cap_r_k_put_u32_le(p, 892, 1814916978);
effect(mmap) fn init_w_14(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 896, 795042409) + w29_test_cap_r_k_put_u32_le(p, 900, 1601400943) + w29_test_cap_r_k_put_u32_le(p, 904, 1768714096) + w29_test_cap_r_k_put_u32_le(p, 908, 1868527971) + w29_test_cap_r_k_put_u32_le(p, 912, 1818452338) + w29_test_cap_r_k_put_u32_le(p, 916, 1936154469) + w29_test_cap_r_k_put_u32_le(p, 920, 1718379822) + w29_test_cap_r_k_put_u32_le(p, 924, 542837282) + w29_test_cap_r_k_put_u32_le(p, 928, 572553261) + w29_test_cap_r_k_put_u32_le(p, 932, 1397772068) + w29_test_cap_r_k_put_u32_le(p, 936, 1095913311) + w29_test_cap_r_k_put_u32_le(p, 940, 574966851) + w29_test_cap_r_k_put_u32_le(p, 944, 2082495776) + w29_test_cap_r_k_put_u32_le(p, 948, 544940156) + w29_test_cap_r_k_put_u32_le(p, 952, 1869112165) + w29_test_cap_r_k_put_u32_le(p, 956, 1397170720);
effect(mmap) fn init_w_15(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 960, 1346454367) + w29_test_cap_r_k_put_u32_le(p, 964, 1314214495) + w29_test_cap_r_k_put_u32_le(p, 968, 1162692948) + w29_test_cap_r_k_put_u32_le(p, 972, 1280656991) + w29_test_cap_r_k_put_u32_le(p, 976, 1095122252) + w29_test_cap_r_k_put_u32_le(p, 980, 1914719305) + w29_test_cap_r_k_put_u32_le(p, 984, 1869832549) + w29_test_cap_r_k_put_u32_le(p, 988, 1768766830) + w29_test_cap_r_k_put_u32_le(p, 992, 1852404595) + w29_test_cap_r_k_put_u32_le(p, 996, 1919901543) + w29_test_cap_r_k_put_u32_le(p, 1000, 1701602145) + w29_test_cap_r_k_put_u32_le(p, 1004, 641605666) + w29_test_cap_r_k_put_u32_le(p, 1008, 1696611122) + w29_test_cap_r_k_put_u32_le(p, 1012, 544500088) + w29_test_cap_r_k_put_u32_le(p, 1016, 2099264305) + w29_test_cap_r_k_put_u32_le(p, 1020, 863002378);
effect(mmap) fn init_w_16(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1024, 539568178) + w29_test_cap_r_k_put_u32_le(p, 1028, 1985940091) + w29_test_cap_r_k_put_u32_le(p, 1032, 824451645) + w29_test_cap_r_k_put_u32_le(p, 1036, 1919945250) + w29_test_cap_r_k_put_u32_le(p, 1040, 1718906473) + w29_test_cap_r_k_put_u32_le(p, 1044, 1549541920) + w29_test_cap_r_k_put_u32_le(p, 1048, 1919952932) + w29_test_cap_r_k_put_u32_le(p, 1052, 1718906473) + w29_test_cap_r_k_put_u32_le(p, 1056, 807741216) + w29_test_cap_r_k_put_u32_le(p, 1060, 539455283) + w29_test_cap_r_k_put_u32_le(p, 1064, 1596467236) + w29_test_cap_r_k_put_u32_le(p, 1068, 539369590) + w29_test_cap_r_k_put_u32_le(p, 1072, 691352882) + w29_test_cap_r_k_put_u32_le(p, 1076, 1549543721) + w29_test_cap_r_k_put_u32_le(p, 1080, 1919952932) + w29_test_cap_r_k_put_u32_le(p, 1084, 1718906473);
effect(mmap) fn init_w_17(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1088, 807741216) + w29_test_cap_r_k_put_u32_le(p, 1092, 539455283) + w29_test_cap_r_k_put_u32_le(p, 1096, 673720356) + w29_test_cap_r_k_put_u32_le(p, 1100, 1042314847) + w29_test_cap_r_k_put_u32_le(p, 1104, 691544126) + w29_test_cap_r_k_put_u32_le(p, 1108, 840967712) + w29_test_cap_r_k_put_u32_le(p, 1112, 690566453) + w29_test_cap_r_k_put_u32_le(p, 1116, 610032681) + w29_test_cap_r_k_put_u32_le(p, 1120, 1769107496) + w29_test_cap_r_k_put_u32_le(p, 1124, 543585390) + w29_test_cap_r_k_put_u32_le(p, 1128, 858793255) + w29_test_cap_r_k_put_u32_le(p, 1132, 606087023) + w29_test_cap_r_k_put_u32_le(p, 1136, 1596467240) + w29_test_cap_r_k_put_u32_le(p, 1140, 1044258934) + w29_test_cap_r_k_put_u32_le(p, 1144, 691417376) + w29_test_cap_r_k_put_u32_le(p, 1148, 840967712);
effect(mmap) fn init_w_18(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1152, 690566453) + w29_test_cap_r_k_put_u32_le(p, 1156, 610032681) + w29_test_cap_r_k_put_u32_le(p, 1160, 1769107496) + w29_test_cap_r_k_put_u32_le(p, 1164, 543585390) + w29_test_cap_r_k_put_u32_le(p, 1168, 858793255) + w29_test_cap_r_k_put_u32_le(p, 1172, 606087023) + w29_test_cap_r_k_put_u32_le(p, 1176, 1596467240) + w29_test_cap_r_k_put_u32_le(p, 1180, 1044258934) + w29_test_cap_r_k_put_u32_le(p, 1184, 691286560) + w29_test_cap_r_k_put_u32_le(p, 1188, 840967712) + w29_test_cap_r_k_put_u32_le(p, 1192, 690566453) + w29_test_cap_r_k_put_u32_le(p, 1196, 2097816105) + w29_test_cap_r_k_put_u32_le(p, 1200, 1030315786) + w29_test_cap_r_k_put_u32_le(p, 1204, 1915233314) + w29_test_cap_r_k_put_u32_le(p, 1208, 1701077349) + w29_test_cap_r_k_put_u32_le(p, 1212, 757098092);
effect(mmap) fn init_w_19(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1216, 572544876) + w29_test_cap_r_k_put_u32_le(p, 1220, 1380272932) + w29_test_cap_r_k_put_u32_le(p, 1224, 1598833998) + w29_test_cap_r_k_put_u32_le(p, 1228, 575032389) + w29_test_cap_r_k_put_u32_le(p, 1232, 792605216) + w29_test_cap_r_k_put_u32_le(p, 1236, 796288356) + w29_test_cap_r_k_put_u32_le(p, 1240, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 1244, 1730182176) + w29_test_cap_r_k_put_u32_le(p, 1248, 544236914) + w29_test_cap_r_k_put_u32_le(p, 1252, 656433965) + w29_test_cap_r_k_put_u32_le(p, 1256, 1163152969) + w29_test_cap_r_k_put_u32_le(p, 1260, 539447378) + w29_test_cap_r_k_put_u32_le(p, 1264, 1948286076) + w29_test_cap_r_k_put_u32_le(p, 1268, 694515058) + w29_test_cap_r_k_put_u32_le(p, 1272, 1683950114) + w29_test_cap_r_k_put_u32_le(p, 1276, 673456701);
effect(mmap) fn init_w_20(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1280, 1684104562) + w29_test_cap_r_k_put_u32_le(p, 1284, 543583333) + w29_test_cap_r_k_put_u32_le(p, 1288, 542593837) + w29_test_cap_r_k_put_u32_le(p, 1292, 1162552354) + w29_test_cap_r_k_put_u32_le(p, 1296, 1279610450) + w29_test_cap_r_k_put_u32_le(p, 1300, 1179403615) + w29_test_cap_r_k_put_u32_le(p, 1304, 1043472418) + w29_test_cap_r_k_put_u32_le(p, 1308, 1986356271) + w29_test_cap_r_k_put_u32_le(p, 1312, 1819635247) + w29_test_cap_r_k_put_u32_le(p, 1316, 545005676) + w29_test_cap_r_k_put_u32_le(p, 1320, 1885696615) + w29_test_cap_r_k_put_u32_le(p, 1324, 543370528) + w29_test_cap_r_k_put_u32_le(p, 1328, 1314472999) + w29_test_cap_r_k_put_u32_le(p, 1332, 1128877377) + w29_test_cap_r_k_put_u32_le(p, 1336, 2088509479) + w29_test_cap_r_k_put_u32_le(p, 1340, 1970435104);
effect(mmap) fn init_w_21(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1344, 170010981) + w29_test_cap_r_k_put_u32_le(p, 1348, 574451295) + w29_test_cap_r_k_put_u32_le(p, 1352, 1701980196) + w29_test_cap_r_k_put_u32_le(p, 1356, 1818584161) + w29_test_cap_r_k_put_u32_le(p, 1360, 1680679014) + w29_test_cap_r_k_put_u32_le(p, 1364, 606216279) + w29_test_cap_r_k_put_u32_le(p, 1368, 1314014539) + w29_test_cap_r_k_put_u32_le(p, 1372, 1163873349) + w29_test_cap_r_k_put_u32_le(p, 1376, 539117132) + w29_test_cap_r_k_put_u32_le(p, 1380, 1680817714) + w29_test_cap_r_k_put_u32_le(p, 1384, 1848604261) + w29_test_cap_r_k_put_u32_le(p, 1388, 543976565) + w29_test_cap_r_k_put_u32_le(p, 1392, 1919361148) + w29_test_cap_r_k_put_u32_le(p, 1396, 757100645) + w29_test_cap_r_k_put_u32_le(p, 1400, 1311187043) + w29_test_cap_r_k_put_u32_le(p, 1404, 1162102085);
effect(mmap) fn init_w_22(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1408, 2082481988) + w29_test_cap_r_k_put_u32_le(p, 1412, 1920213116) + w29_test_cap_r_k_put_u32_le(p, 1416, 573138293) + w29_test_cap_r_k_put_u32_le(p, 1420, 1701994250) + w29_test_cap_r_k_put_u32_le(p, 1424, 606223731) + w29_test_cap_r_k_put_u32_le(p, 1428, 544940072) + w29_test_cap_r_k_put_u32_le(p, 1432, 842231903) + w29_test_cap_r_k_put_u32_le(p, 1436, 993277472) + w29_test_cap_r_k_put_u32_le(p, 1440, 863002400) + w29_test_cap_r_k_put_u32_le(p, 1444, 993009714) + w29_test_cap_r_k_put_u32_le(p, 1448, 863002400) + w29_test_cap_r_k_put_u32_le(p, 1452, 993337394) + w29_test_cap_r_k_put_u32_le(p, 1456, 863002400) + w29_test_cap_r_k_put_u32_le(p, 1460, 606216242) + w29_test_cap_r_k_put_u32_le(p, 1464, 992110943) + w29_test_cap_r_k_put_u32_le(p, 1468, 863002400);
effect(mmap) fn init_w_23(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1472, 606216242) + w29_test_cap_r_k_put_u32_le(p, 1476, 992109663) + w29_test_cap_r_k_put_u32_le(p, 1480, 863002400) + w29_test_cap_r_k_put_u32_le(p, 1484, 606216242) + w29_test_cap_r_k_put_u32_le(p, 1488, 992112223) + w29_test_cap_r_k_put_u32_le(p, 1492, 543450144) + w29_test_cap_r_k_put_u32_le(p, 1496, 792553065) + w29_test_cap_r_k_put_u32_le(p, 1500, 796288356) + w29_test_cap_r_k_put_u32_le(p, 1504, 1869768058) + w29_test_cap_r_k_put_u32_le(p, 1508, 1030971936) + w29_test_cap_r_k_put_u32_le(p, 1512, 540030002) + w29_test_cap_r_k_put_u32_le(p, 1516, 1853189987) + w29_test_cap_r_k_put_u32_le(p, 1520, 540097908) + w29_test_cap_r_k_put_u32_le(p, 1524, 1680817714) + w29_test_cap_r_k_put_u32_le(p, 1528, 1848604261) + w29_test_cap_r_k_put_u32_le(p, 1532, 996961397);
effect(mmap) fn init_w_24(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1536, 2082503968) + w29_test_cap_r_k_put_u32_le(p, 1540, 1986946336) + w29_test_cap_r_k_put_u32_le(p, 1544, 543763744) + w29_test_cap_r_k_put_u32_le(p, 1548, 1213481296) + w29_test_cap_r_k_put_u32_le(p, 1552, 539107901) + w29_test_cap_r_k_put_u32_le(p, 1556, 1347363874) + w29_test_cap_r_k_put_u32_le(p, 1560, 1380933459) + w29_test_cap_r_k_put_u32_le(p, 1564, 1162625857) + w29_test_cap_r_k_put_u32_le(p, 1568, 545005602) + w29_test_cap_r_k_put_u32_le(p, 1572, 757097583) + w29_test_cap_r_k_put_u32_le(p, 1576, 757100097) + w29_test_cap_r_k_put_u32_le(p, 1580, 1311580278) + w29_test_cap_r_k_put_u32_le(p, 1584, 757086240) + w29_test_cap_r_k_put_u32_le(p, 1588, 878977140) + w29_test_cap_r_k_put_u32_le(p, 1592, 1948285984) + w29_test_cap_r_k_put_u32_le(p, 1596, 1932337266);
effect(mmap) fn init_w_25(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1600, 656418592) + w29_test_cap_r_k_put_u32_le(p, 1604, 170010912) + w29_test_cap_r_k_put_u32_le(p, 1608, 544499059) + w29_test_cap_r_k_put_u32_le(p, 1612, 606088493) + w29_test_cap_r_k_put_u32_le(p, 1616, 1936028255) + w29_test_cap_r_k_put_u32_le(p, 1620, 543582474) + w29_test_cap_r_k_put_u32_le(p, 1624, 606216283) + w29_test_cap_r_k_put_u32_le(p, 1628, 758788475) + w29_test_cap_r_k_put_u32_le(p, 1632, 539131186) + w29_test_cap_r_k_put_u32_le(p, 1636, 572538145) + w29_test_cap_r_k_put_u32_le(p, 1640, 1562386992) + w29_test_cap_r_k_put_u32_le(p, 1644, 545029152) + w29_test_cap_r_k_put_u32_le(p, 1648, 606216283) + w29_test_cap_r_k_put_u32_le(p, 1652, 758788731) + w29_test_cap_r_k_put_u32_le(p, 1656, 539131184) + w29_test_cap_r_k_put_u32_le(p, 1660, 572538145);
effect(mmap) fn init_w_26(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1664, 1562386993) + w29_test_cap_r_k_put_u32_le(p, 1668, 1752440891) + w29_test_cap_r_k_put_u32_le(p, 1672, 1695182437) + w29_test_cap_r_k_put_u32_le(p, 1676, 544172131) + w29_test_cap_r_k_put_u32_le(p, 1680, 1599293218) + w29_test_cap_r_k_put_u32_le(p, 1684, 1599095107) + w29_test_cap_r_k_put_u32_le(p, 1688, 1414419794) + w29_test_cap_r_k_put_u32_le(p, 1692, 1598377289) + w29_test_cap_r_k_put_u32_le(p, 1696, 1280070982) + w29_test_cap_r_k_put_u32_le(p, 1700, 1229014589) + w29_test_cap_r_k_put_u32_le(p, 1704, 1701978188) + w29_test_cap_r_k_put_u32_le(p, 1708, 1852797793) + w29_test_cap_r_k_put_u32_le(p, 1712, 1953459773) + w29_test_cap_r_k_put_u32_le(p, 1716, 1919253087) + w29_test_cap_r_k_put_u32_le(p, 1720, 1768709999) + w29_test_cap_r_k_put_u32_le(p, 1724, 1226859362);
effect(mmap) fn init_w_27(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1728, 1380275278) + w29_test_cap_r_k_put_u32_le(p, 1732, 1596210512) + w29_test_cap_r_k_put_u32_le(p, 1736, 1497636969) + w29_test_cap_r_k_put_u32_le(p, 1740, 1596210510) + w29_test_cap_r_k_put_u32_le(p, 1744, 1162748004) + w29_test_cap_r_k_put_u32_le(p, 1748, 1145390149) + w29_test_cap_r_k_put_u32_le(p, 1752, 1851728957) + w29_test_cap_r_k_put_u32_le(p, 1756, 641605666) + w29_test_cap_r_k_put_u32_le(p, 1760, 2019887666) + w29_test_cap_r_k_put_u32_le(p, 1764, 824210537) + w29_test_cap_r_k_put_u32_le(p, 1768, 174679562) + w29_test_cap_r_k_put_u32_le(p, 1772, 1430406482) + w29_test_cap_r_k_put_u32_le(p, 1776, 1028934729) + w29_test_cap_r_k_put_u32_le(p, 1780, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 1784, 1798259792) + w29_test_cap_r_k_put_u32_le(p, 1788, 1701737061);
effect(mmap) fn init_w_28(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1792, 1701994348) + w29_test_cap_r_k_put_u32_le(p, 1796, 1818850658) + w29_test_cap_r_k_put_u32_le(p, 1800, 1818570340) + w29_test_cap_r_k_put_u32_le(p, 1804, 1930044006) + w29_test_cap_r_k_put_u32_le(p, 1808, 606216296) + w29_test_cap_r_k_put_u32_le(p, 1812, 1347243843) + w29_test_cap_r_k_put_u32_le(p, 1816, 1380273225) + w29_test_cap_r_k_put_u32_le(p, 1820, 606216226) + w29_test_cap_r_k_put_u32_le(p, 1824, 1314014539) + w29_test_cap_r_k_put_u32_le(p, 1828, 1398754373) + w29_test_cap_r_k_put_u32_le(p, 1832, 539116370) + w29_test_cap_r_k_put_u32_le(p, 1836, 1163011106) + w29_test_cap_r_k_put_u32_le(p, 1840, 1279874370) + w29_test_cap_r_k_put_u32_le(p, 1844, 757080660) + w29_test_cap_r_k_put_u32_le(p, 1848, 1685221165) + w29_test_cap_r_k_put_u32_le(p, 1852, 1818324585);
effect(mmap) fn init_w_29(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1856, 540093728) + w29_test_cap_r_k_put_u32_le(p, 1860, 1701981485) + w29_test_cap_r_k_put_u32_le(p, 1864, 1852795239) + w29_test_cap_r_k_put_u32_le(p, 1868, 540024947) + w29_test_cap_r_k_put_u32_le(p, 1872, 1668492589) + w29_test_cap_r_k_put_u32_le(p, 1876, 1918987361) + w29_test_cap_r_k_put_u32_le(p, 1880, 540352627) + w29_test_cap_r_k_put_u32_le(p, 1884, 1668492589) + w29_test_cap_r_k_put_u32_le(p, 1888, 1918987361) + w29_test_cap_r_k_put_u32_le(p, 1892, 1936028205) + w29_test_cap_r_k_put_u32_le(p, 1896, 544500853) + w29_test_cap_r_k_put_u32_le(p, 1900, 1701064510) + w29_test_cap_r_k_put_u32_le(p, 1904, 1970155382) + w29_test_cap_r_k_put_u32_le(p, 1908, 1745513580) + w29_test_cap_r_k_put_u32_le(p, 1912, 606223665) + w29_test_cap_r_k_put_u32_le(p, 1916, 1378099752);
effect(mmap) fn init_w_30(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1920, 1599033413) + w29_test_cap_r_k_put_u32_le(p, 1924, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 1928, 1818587951) + w29_test_cap_r_k_put_u32_le(p, 1932, 1936681062) + w29_test_cap_r_k_put_u32_le(p, 1936, 1970285940) + w29_test_cap_r_k_put_u32_le(p, 1940, 1731028338) + w29_test_cap_r_k_put_u32_le(p, 1944, 1768042355) + w29_test_cap_r_k_put_u32_le(p, 1948, 1936142190) + w29_test_cap_r_k_put_u32_le(p, 1952, 1986946399) + w29_test_cap_r_k_put_u32_le(p, 1956, 1702389087) + w29_test_cap_r_k_put_u32_le(p, 1960, 1818570339) + w29_test_cap_r_k_put_u32_le(p, 1964, 572531302) + w29_test_cap_r_k_put_u32_le(p, 1968, 1346720292) + w29_test_cap_r_k_put_u32_le(p, 1972, 1330798415) + w29_test_cap_r_k_put_u32_le(p, 1976, 1932481615) + w29_test_cap_r_k_put_u32_le(p, 1980, 1885958755);
effect(mmap) fn init_w_31(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 1984, 1882157940) + w29_test_cap_r_k_put_u32_le(p, 1988, 761623157) + w29_test_cap_r_k_put_u32_le(p, 1992, 1731162983) + w29_test_cap_r_k_put_u32_le(p, 1996, 1701994355) + w29_test_cap_r_k_put_u32_le(p, 2000, 1935762796) + w29_test_cap_r_k_put_u32_le(p, 2004, 1702059877) + w29_test_cap_r_k_put_u32_le(p, 2008, 1697541217) + w29_test_cap_r_k_put_u32_le(p, 2012, 539125356) + w29_test_cap_r_k_put_u32_le(p, 2016, 1752378669) + w29_test_cap_r_k_put_u32_le(p, 2020, 909455969) + w29_test_cap_r_k_put_u32_le(p, 2024, 1260659232) + w29_test_cap_r_k_put_u32_le(p, 2028, 1162760773) + w29_test_cap_r_k_put_u32_le(p, 2032, 1279614796) + w29_test_cap_r_k_put_u32_le(p, 2036, 573121094) + w29_test_cap_r_k_put_u32_le(p, 2040, 1026713610) + w29_test_cap_r_k_put_u32_le(p, 2044, 573056034);
effect(mmap) fn init_w_32(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2048, 1346720292) + w29_test_cap_r_k_put_u32_le(p, 2052, 1330798415) + w29_test_cap_r_k_put_u32_le(p, 2056, 1932481615) + w29_test_cap_r_k_put_u32_le(p, 2060, 1751542885) + w29_test_cap_r_k_put_u32_le(p, 2064, 762606447) + w29_test_cap_r_k_put_u32_le(p, 2068, 1701999984) + w29_test_cap_r_k_put_u32_le(p, 2072, 796092205) + w29_test_cap_r_k_put_u32_le(p, 2076, 795765090) + w29_test_cap_r_k_put_u32_le(p, 2080, 1700754279) + w29_test_cap_r_k_put_u32_le(p, 2084, 1700755054) + w29_test_cap_r_k_put_u32_le(p, 2088, 778265976) + w29_test_cap_r_k_put_u32_le(p, 2092, 577137765) + w29_test_cap_r_k_put_u32_le(p, 2096, 1378099744) + w29_test_cap_r_k_put_u32_le(p, 2100, 1599033413) + w29_test_cap_r_k_put_u32_le(p, 2104, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 2108, 1919120175);
effect(mmap) fn init_w_33(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2112, 1937010793) + w29_test_cap_r_k_put_u32_le(p, 2116, 1920299055) + w29_test_cap_r_k_put_u32_le(p, 2120, 1936141669) + w29_test_cap_r_k_put_u32_le(p, 2124, 1601398575) + w29_test_cap_r_k_put_u32_le(p, 2128, 1701602674) + w29_test_cap_r_k_put_u32_le(p, 2132, 1600484193) + w29_test_cap_r_k_put_u32_le(p, 2136, 1818322291) + w29_test_cap_r_k_put_u32_le(p, 2140, 1718379822) + w29_test_cap_r_k_put_u32_le(p, 2144, 757932066) + w29_test_cap_r_k_put_u32_le(p, 2148, 845244531) + w29_test_cap_r_k_put_u32_le(p, 2152, 572536373) + w29_test_cap_r_k_put_u32_le(p, 2156, 1111839268) + w29_test_cap_r_k_put_u32_le(p, 2160, 1414285653) + w29_test_cap_r_k_put_u32_le(p, 2164, 170010914) + w29_test_cap_r_k_put_u32_le(p, 2168, 606216283) + w29_test_cap_r_k_put_u32_le(p, 2172, 539111784);
effect(mmap) fn init_w_34(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2176, 606216253) + w29_test_cap_r_k_put_u32_le(p, 2180, 539112040) + w29_test_cap_r_k_put_u32_le(p, 2184, 2088509533) + w29_test_cap_r_k_put_u32_le(p, 2188, 1696627488) + w29_test_cap_r_k_put_u32_le(p, 2192, 544172131) + w29_test_cap_r_k_put_u32_le(p, 2196, 1599293218) + w29_test_cap_r_k_put_u32_le(p, 2200, 1599095107) + w29_test_cap_r_k_put_u32_le(p, 2204, 1414419794) + w29_test_cap_r_k_put_u32_le(p, 2208, 1598377289) + w29_test_cap_r_k_put_u32_le(p, 2212, 1280070982) + w29_test_cap_r_k_put_u32_le(p, 2216, 1229014589) + w29_test_cap_r_k_put_u32_le(p, 2220, 1701978188) + w29_test_cap_r_k_put_u32_le(p, 2224, 1852797793) + w29_test_cap_r_k_put_u32_le(p, 2228, 1852796477) + w29_test_cap_r_k_put_u32_le(p, 2232, 1702126948) + w29_test_cap_r_k_put_u32_le(p, 2236, 1852403058);
effect(mmap) fn init_w_35(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2240, 1769239401) + w29_test_cap_r_k_put_u32_le(p, 2244, 828907619) + w29_test_cap_r_k_put_u32_le(p, 2248, 828908605) + w29_test_cap_r_k_put_u32_le(p, 2252, 1026713632) + w29_test_cap_r_k_put_u32_le(p, 2256, 573728804) + w29_test_cap_r_k_put_u32_le(p, 2260, 841367072) + w29_test_cap_r_k_put_u32_le(p, 2264, 2019893307) + w29_test_cap_r_k_put_u32_le(p, 2268, 824210537) + w29_test_cap_r_k_put_u32_le(p, 2272, 175972411) + w29_test_cap_r_k_put_u32_le(p, 2276, 1598442565) + w29_test_cap_r_k_put_u32_le(p, 2280, 1163155778) + w29_test_cap_r_k_put_u32_le(p, 2284, 606223699) + w29_test_cap_r_k_put_u32_le(p, 2288, 1378099752) + w29_test_cap_r_k_put_u32_le(p, 2292, 1599033413) + w29_test_cap_r_k_put_u32_le(p, 2296, 1414483794) + w29_test_cap_r_k_put_u32_le(p, 2300, 1919120175);
effect(mmap) fn init_w_36(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2304, 1937010793) + w29_test_cap_r_k_put_u32_le(p, 2308, 1920299055) + w29_test_cap_r_k_put_u32_le(p, 2312, 1936141669) + w29_test_cap_r_k_put_u32_le(p, 2316, 1601398575) + w29_test_cap_r_k_put_u32_le(p, 2320, 2053731174) + w29_test_cap_r_k_put_u32_le(p, 2324, 1818570341) + w29_test_cap_r_k_put_u32_le(p, 2328, 572531302) + w29_test_cap_r_k_put_u32_le(p, 2332, 1380272932) + w29_test_cap_r_k_put_u32_le(p, 2336, 1598833998) + w29_test_cap_r_k_put_u32_le(p, 2340, 575032389) + w29_test_cap_r_k_put_u32_le(p, 2344, 571089449) + w29_test_cap_r_k_put_u32_le(p, 2348, 1330598436) + w29_test_cap_r_k_put_u32_le(p, 2352, 1702047572) + w29_test_cap_r_k_put_u32_le(p, 2356, 1869112940) + w29_test_cap_r_k_put_u32_le(p, 2360, 1882027123) + w29_test_cap_r_k_put_u32_le(p, 2364, 761623157);
effect(mmap) fn init_w_37(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2368, 1647276903) + w29_test_cap_r_k_put_u32_le(p, 2372, 1731161705) + w29_test_cap_r_k_put_u32_le(p, 2376, 1852137331) + w29_test_cap_r_k_put_u32_le(p, 2380, 2019909494) + w29_test_cap_r_k_put_u32_le(p, 2384, 1697538917) + w29_test_cap_r_k_put_u32_le(p, 2388, 539125356) + w29_test_cap_r_k_put_u32_le(p, 2392, 1330783266) + w29_test_cap_r_k_put_u32_le(p, 2396, 1932481615) + w29_test_cap_r_k_put_u32_le(p, 2400, 1885958755) + w29_test_cap_r_k_put_u32_le(p, 2404, 1882157940) + w29_test_cap_r_k_put_u32_le(p, 2408, 761623157) + w29_test_cap_r_k_put_u32_le(p, 2412, 1731162983) + w29_test_cap_r_k_put_u32_le(p, 2416, 1701994355) + w29_test_cap_r_k_put_u32_le(p, 2420, 1935762796) + w29_test_cap_r_k_put_u32_le(p, 2424, 1702059877) + w29_test_cap_r_k_put_u32_le(p, 2428, 1697541217);
effect(mmap) fn init_w_38(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2432, 539125356) + w29_test_cap_r_k_put_u32_le(p, 2436, 1970482477) + w29_test_cap_r_k_put_u32_le(p, 2440, 572552045) + w29_test_cap_r_k_put_u32_le(p, 2444, 1330598948) + w29_test_cap_r_k_put_u32_le(p, 2448, 1229217612) + w29_test_cap_r_k_put_u32_le(p, 2452, 1042293330) + w29_test_cap_r_k_put_u32_le(p, 2456, 1986356271) + w29_test_cap_r_k_put_u32_le(p, 2460, 1819635247) + w29_test_cap_r_k_put_u32_le(p, 2464, 1717504620) + w29_test_cap_r_k_put_u32_le(p, 2468, 1031039336) + w29_test_cap_r_k_put_u32_le(p, 2472, 1595947824) + w29_test_cap_r_k_put_u32_le(p, 2476, 673463668) + w29_test_cap_r_k_put_u32_le(p, 2480, 1852404336) + w29_test_cap_r_k_put_u32_le(p, 2484, 656434804) + w29_test_cap_r_k_put_u32_le(p, 2488, 690451548) + w29_test_cap_r_k_put_u32_le(p, 2492, 1752637499);
effect(mmap) fn init_w_39(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2496, 543517801) + w29_test_cap_r_k_put_u32_le(p, 2500, 1028867657) + w29_test_cap_r_k_put_u32_le(p, 2504, 1634038304) + w29_test_cap_r_k_put_u32_le(p, 2508, 1915560036) + w29_test_cap_r_k_put_u32_le(p, 2512, 1818648352) + w29_test_cap_r_k_put_u32_le(p, 2516, 545029152) + w29_test_cap_r_k_put_u32_le(p, 2520, 1848451163) + w29_test_cap_r_k_put_u32_le(p, 2524, 1596203552) + w29_test_cap_r_k_put_u32_le(p, 2528, 539126886) + w29_test_cap_r_k_put_u32_le(p, 2532, 1679833949) + w29_test_cap_r_k_put_u32_le(p, 2536, 1717510255) + w29_test_cap_r_k_put_u32_le(p, 2540, 606223732) + w29_test_cap_r_k_put_u32_le(p, 2544, 1818648443) + w29_test_cap_r_k_put_u32_le(p, 2548, 1601905699) + w29_test_cap_r_k_put_u32_le(p, 2552, 623209574) + w29_test_cap_r_k_put_u32_le(p, 2556, 979050843);
effect(mmap) fn init_w_40(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2560, 1667330163) + w29_test_cap_r_k_put_u32_le(p, 2564, 1566390885) + w29_test_cap_r_k_put_u32_le(p, 2568, 578649386) + w29_test_cap_r_k_put_u32_le(p, 2572, 1633886267) + w29_test_cap_r_k_put_u32_le(p, 2576, 572548467) + w29_test_cap_r_k_put_u32_le(p, 2580, 1952866084) + w29_test_cap_r_k_put_u32_le(p, 2584, 1852383266) + w29_test_cap_r_k_put_u32_le(p, 2588, 706960416) + w29_test_cap_r_k_put_u32_le(p, 2592, 1868767273) + w29_test_cap_r_k_put_u32_le(p, 2596, 1852404846) + w29_test_cap_r_k_put_u32_le(p, 2600, 991978869) + w29_test_cap_r_k_put_u32_le(p, 2604, 1936007227) + w29_test_cap_r_k_put_u32_le(p, 2608, 540762977) + w29_test_cap_r_k_put_u32_le(p, 2612, 544499059) + w29_test_cap_r_k_put_u32_le(p, 2616, 540763693) + w29_test_cap_r_k_put_u32_le(p, 2620, 1718185823);
effect(mmap) fn init_w_41(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2624, 606223731) + w29_test_cap_r_k_put_u32_le(p, 2628, 575882825) + w29_test_cap_r_k_put_u32_le(p, 2632, 1179197499) + w29_test_cap_r_k_put_u32_le(p, 2636, 673463635) + w29_test_cap_r_k_put_u32_le(p, 2640, 1852404336) + w29_test_cap_r_k_put_u32_le(p, 2644, 656434804) + w29_test_cap_r_k_put_u32_le(p, 2648, 997481504) + w29_test_cap_r_k_put_u32_le(p, 2652, 640231548) + w29_test_cap_r_k_put_u32_le(p, 2656, 690430560) + w29_test_cap_r_k_put_u32_le(p, 2660, 1868963899) + w29_test_cap_r_k_put_u32_le(p, 2664, 1717510258) + w29_test_cap_r_k_put_u32_le(p, 2668, 1852383351) + w29_test_cap_r_k_put_u32_le(p, 2672, 1717511200) + w29_test_cap_r_k_put_u32_le(p, 2676, 1679833964) + w29_test_cap_r_k_put_u32_le(p, 2680, 1633886319) + w29_test_cap_r_k_put_u32_le(p, 2684, 572548467);
effect(mmap) fn init_w_42(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2688, 2003197732) + w29_test_cap_r_k_put_u32_le(p, 2692, 1852383266) + w29_test_cap_r_k_put_u32_le(p, 2696, 1685024288) + w29_test_cap_r_k_put_u32_le(p, 2700, 2037415013) + w29_test_cap_r_k_put_u32_le(p, 2704, 1852794996) + w29_test_cap_r_k_put_u32_le(p, 2708, 1954115708) + w29_test_cap_r_k_put_u32_le(p, 2712, 862875496) + w29_test_cap_r_k_put_u32_le(p, 2716, 1919250556) + w29_test_cap_r_k_put_u32_le(p, 2720, 1970437228) + w29_test_cap_r_k_put_u32_le(p, 2724, 539588962) + w29_test_cap_r_k_put_u32_le(p, 2728, 1768449631) + w29_test_cap_r_k_put_u32_le(p, 2732, 993082740) + w29_test_cap_r_k_put_u32_le(p, 2736, 1701995040) + w29_test_cap_r_k_put_u32_le(p, 2740, 991980385) + w29_test_cap_r_k_put_u32_le(p, 2744, 1936007227) + w29_test_cap_r_k_put_u32_le(p, 2748, 540762977);
effect(mmap) fn init_w_43(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2752, 1701736292) + w29_test_cap_r_k_put_u32_le(p, 2756, 1179197499) + w29_test_cap_r_k_put_u32_le(p, 2760, 606223699) + w29_test_cap_r_k_put_u32_le(p, 2764, 1718185823) + w29_test_cap_r_k_put_u32_le(p, 2768, 540746355) + w29_test_cap_r_k_put_u32_le(p, 2772, 544499059) + w29_test_cap_r_k_put_u32_le(p, 2776, 540763691) + w29_test_cap_r_k_put_u32_le(p, 2780, 606216283) + w29_test_cap_r_k_put_u32_le(p, 2784, 1768449631) + w29_test_cap_r_k_put_u32_le(p, 2788, 757080692) + w29_test_cap_r_k_put_u32_le(p, 2792, 824209765) + w29_test_cap_r_k_put_u32_le(p, 2796, 639655200) + w29_test_cap_r_k_put_u32_le(p, 2800, 1919033382) + w29_test_cap_r_k_put_u32_le(p, 2804, 996893029) + w29_test_cap_r_k_put_u32_le(p, 2808, 1852793888) + w29_test_cap_r_k_put_u32_le(p, 2812, 540811365);
effect(mmap) fn init_w_44(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2816, 1279468578) + w29_test_cap_r_k_put_u32_le(p, 2820, 1762271817) + w29_test_cap_r_k_put_u32_le(p, 2824, 542842982) + w29_test_cap_r_k_put_u32_le(p, 2828, 1717511202) + w29_test_cap_r_k_put_u32_le(p, 2832, 578054504) + w29_test_cap_r_k_put_u32_le(p, 2836, 1902456096) + w29_test_cap_r_k_put_u32_le(p, 2840, 1562390816) + w29_test_cap_r_k_put_u32_le(p, 2844, 1752440891) + w29_test_cap_r_k_put_u32_le(p, 2848, 1695182437) + w29_test_cap_r_k_put_u32_le(p, 2852, 544172131) + w29_test_cap_r_k_put_u32_le(p, 2856, 1599293218) + w29_test_cap_r_k_put_u32_le(p, 2860, 1599095107) + w29_test_cap_r_k_put_u32_le(p, 2864, 1414419794) + w29_test_cap_r_k_put_u32_le(p, 2868, 1598377289) + w29_test_cap_r_k_put_u32_le(p, 2872, 1280070982) + w29_test_cap_r_k_put_u32_le(p, 2876, 1229014589);
effect(mmap) fn init_w_45(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2880, 1701978188) + w29_test_cap_r_k_put_u32_le(p, 2884, 1852797793) + w29_test_cap_r_k_put_u32_le(p, 2888, 1936286781) + w29_test_cap_r_k_put_u32_le(p, 2892, 1869376609) + w29_test_cap_r_k_put_u32_le(p, 2896, 1600415095) + w29_test_cap_r_k_put_u32_le(p, 2900, 1953396082) + w29_test_cap_r_k_put_u32_le(p, 2904, 1600482665) + w29_test_cap_r_k_put_u32_le(p, 2908, 1667198569) + w29_test_cap_r_k_put_u32_le(p, 2912, 539126124) + w29_test_cap_r_k_put_u32_le(p, 2916, 171058750) + w29_test_cap_r_k_put_u32_le(p, 2920, 1953069157) + w29_test_cap_r_k_put_u32_le(p, 2924, 1711943968) + w29_test_cap_r_k_put_u32_le(p, 2928, 1599474281) + w29_test_cap_r_k_put_u32_le(p, 2932, 1028937039) + w29_test_cap_r_k_put_u32_le(p, 2936, 1932010530) + w29_test_cap_r_k_put_u32_le(p, 2940, 606216296);
effect(mmap) fn init_w_46(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 2944, 539120455) + w29_test_cap_r_k_put_u32_le(p, 2948, 544235875) + w29_test_cap_r_k_put_u32_le(p, 2952, 1769104758) + w29_test_cap_r_k_put_u32_le(p, 2956, 572553574) + w29_test_cap_r_k_put_u32_le(p, 2960, 1312902436) + w29_test_cap_r_k_put_u32_le(p, 2964, 1397048905) + w29_test_cap_r_k_put_u32_le(p, 2968, 573121108) + w29_test_cap_r_k_put_u32_le(p, 2972, 1935762186) + w29_test_cap_r_k_put_u32_le(p, 2976, 606216293) + w29_test_cap_r_k_put_u32_le(p, 2980, 1431265110) + w29_test_cap_r_k_put_u32_le(p, 2984, 1763713620) + w29_test_cap_r_k_put_u32_le(p, 2988, 573180526) + w29_test_cap_r_k_put_u32_le(p, 2992, 1130320711) + w29_test_cap_r_k_put_u32_le(p, 2996, 1449087041) + w29_test_cap_r_k_put_u32_le(p, 3000, 1179210309) + w29_test_cap_r_k_put_u32_le(p, 3004, 1095777625);
effect(mmap) fn init_w_47(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3008, 706892627) + w29_test_cap_r_k_put_u32_le(p, 3012, 1918986274) + w29_test_cap_r_k_put_u32_le(p, 3016, 1701076836) + w29_test_cap_r_k_put_u32_le(p, 3020, 943552878) + w29_test_cap_r_k_put_u32_le(p, 3024, 706885679) + w29_test_cap_r_k_put_u32_le(p, 3028, 993730601) + w29_test_cap_r_k_put_u32_le(p, 3032, 539568650) + w29_test_cap_r_k_put_u32_le(p, 3036, 1869112165) + w29_test_cap_r_k_put_u32_le(p, 3040, 1397170720) + w29_test_cap_r_k_put_u32_le(p, 3044, 1346454367) + w29_test_cap_r_k_put_u32_le(p, 3048, 1314214495) + w29_test_cap_r_k_put_u32_le(p, 3052, 1162692948) + w29_test_cap_r_k_put_u32_le(p, 3056, 1280656991) + w29_test_cap_r_k_put_u32_le(p, 3060, 1095122252) + w29_test_cap_r_k_put_u32_le(p, 3064, 1981828169) + w29_test_cap_r_k_put_u32_le(p, 3068, 1718186597);
effect(mmap) fn init_w_48(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3072, 1970233209) + w29_test_cap_r_k_put_u32_le(p, 3076, 1445215604) + w29_test_cap_r_k_put_u32_le(p, 3080, 1414877023) + w29_test_cap_r_k_put_u32_le(p, 3084, 641605666) + w29_test_cap_r_k_put_u32_le(p, 3088, 1696611122) + w29_test_cap_r_k_put_u32_le(p, 3092, 544500088) + w29_test_cap_r_k_put_u32_le(p, 3096, 993730609) + w29_test_cap_r_k_put_u32_le(p, 3100, 1634952458) + w29_test_cap_r_k_put_u32_le(p, 3104, 1633880675) + w29_test_cap_r_k_put_u32_le(p, 3108, 540942452) + w29_test_cap_r_k_put_u32_le(p, 3112, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 3116, 1882145872) + w29_test_cap_r_k_put_u32_le(p, 3120, 1600483957) + w29_test_cap_r_k_put_u32_le(p, 3124, 1731095407) + w29_test_cap_r_k_put_u32_le(p, 3128, 1008738931) + w29_test_cap_r_k_put_u32_le(p, 3132, 1193746492);
effect(mmap) fn init_w_49(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3136, 1711941459) + w29_test_cap_r_k_put_u32_le(p, 3140, 1802444910) + w29_test_cap_r_k_put_u32_le(p, 3144, 1920299103) + w29_test_cap_r_k_put_u32_le(p, 3148, 980953189) + w29_test_cap_r_k_put_u32_le(p, 3152, 695496297) + w29_test_cap_r_k_put_u32_le(p, 3156, 540945696) + w29_test_cap_r_k_put_u32_le(p, 3160, 544501353) + w29_test_cap_r_k_put_u32_le(p, 3164, 544743485) + w29_test_cap_r_k_put_u32_le(p, 3168, 993075243) + w29_test_cap_r_k_put_u32_le(p, 3172, 173229834) + w29_test_cap_r_k_put_u32_le(p, 3176, 544498019) + w29_test_cap_r_k_put_u32_le(p, 3180, 606216254) + w29_test_cap_r_k_put_u32_le(p, 3184, 1146113364) + w29_test_cap_r_k_put_u32_le(p, 3188, 1952804399) + w29_test_cap_r_k_put_u32_le(p, 3192, 1684103775) + w29_test_cap_r_k_put_u32_le(p, 3196, 577988398);
effect(mmap) fn init_w_50(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3200, 540818464) + w29_test_cap_r_k_put_u32_le(p, 3204, 659769127) + w29_test_cap_r_k_put_u32_le(p, 3208, 1886218506) + w29_test_cap_r_k_put_u32_le(p, 3212, 544502383) + w29_test_cap_r_k_put_u32_le(p, 3216, 795112563) + w29_test_cap_r_k_put_u32_le(p, 3220, 1886680168) + w29_test_cap_r_k_put_u32_le(p, 3224, 1852181041) + w29_test_cap_r_k_put_u32_le(p, 3228, 1701146144) + w29_test_cap_r_k_put_u32_le(p, 3232, 1952997220) + w29_test_cap_r_k_put_u32_le(p, 3236, 2015916148) + w29_test_cap_r_k_put_u32_le(p, 3240, 1953392954) + w29_test_cap_r_k_put_u32_le(p, 3244, 1043144745) + w29_test_cap_r_k_put_u32_le(p, 3248, 1953392928) + w29_test_cap_r_k_put_u32_le(p, 3252, 2015378720) + w29_test_cap_r_k_put_u32_le(p, 3256, 824191776) + w29_test_cap_r_k_put_u32_le(p, 3260, 1397164603);
effect(mmap) fn init_w_51(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3264, 1952539402) + w29_test_cap_r_k_put_u32_le(p, 3268, 572538400) + w29_test_cap_r_k_put_u32_le(p, 3272, 1347245092) + w29_test_cap_r_k_put_u32_le(p, 3276, 1970286404) + w29_test_cap_r_k_put_u32_le(p, 3280, 1834968434) + w29_test_cap_r_k_put_u32_le(p, 3284, 1718185569) + w29_test_cap_r_k_put_u32_le(p, 3288, 779383653) + w29_test_cap_r_k_put_u32_le(p, 3292, 1852797802) + w29_test_cap_r_k_put_u32_le(p, 3296, 1010573346) + w29_test_cap_r_k_put_u32_le(p, 3300, 1397368608) + w29_test_cap_r_k_put_u32_le(p, 3304, 170348111) + w29_test_cap_r_k_put_u32_le(p, 3308, 1847724667) + w29_test_cap_r_k_put_u32_le(p, 3312, 577072481) + w29_test_cap_r_k_put_u32_le(p, 3316, 1881284666) + w29_test_cap_r_k_put_u32_le(p, 3320, 761623157) + w29_test_cap_r_k_put_u32_le(p, 3324, 1802464627);
effect(mmap) fn init_w_52(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3328, 170664549) + w29_test_cap_r_k_put_u32_le(p, 3332, 1919252002) + w29_test_cap_r_k_put_u32_le(p, 3336, 1852795251) + w29_test_cap_r_k_put_u32_le(p, 3340, 572537378) + w29_test_cap_r_k_put_u32_le(p, 3344, 740438390) + w29_test_cap_r_k_put_u32_le(p, 3348, 1852121610) + w29_test_cap_r_k_put_u32_le(p, 3352, 578384500) + w29_test_cap_r_k_put_u32_le(p, 3356, 1881284666) + w29_test_cap_r_k_put_u32_le(p, 3360, 1600483957) + w29_test_cap_r_k_put_u32_le(p, 3364, 1731095407) + w29_test_cap_r_k_put_u32_le(p, 3368, 170664563) + w29_test_cap_r_k_put_u32_le(p, 3372, 1885430562) + w29_test_cap_r_k_put_u32_le(p, 3376, 540680819) + w29_test_cap_r_k_put_u32_le(p, 3380, 1633886811) + w29_test_cap_r_k_put_u32_le(p, 3384, 1970289264) + w29_test_cap_r_k_put_u32_le(p, 3388, 1562535282);
effect(mmap) fn init_w_53(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3392, 1242201354) + w29_test_cap_r_k_put_u32_le(p, 3396, 172904275) + w29_test_cap_r_k_put_u32_le(p, 3400, 572549235) + w29_test_cap_r_k_put_u32_le(p, 3404, 575883044) + w29_test_cap_r_k_put_u32_le(p, 3408, 1885430560) + w29_test_cap_r_k_put_u32_le(p, 3412, 1701339936) + w29_test_cap_r_k_put_u32_le(p, 3416, 1697475427) + w29_test_cap_r_k_put_u32_le(p, 3420, 1667589734) + w29_test_cap_r_k_put_u32_le(p, 3424, 606216308) + w29_test_cap_r_k_put_u32_le(p, 3428, 1146113364) + w29_test_cap_r_k_put_u32_le(p, 3432, 1920299055) + w29_test_cap_r_k_put_u32_le(p, 3436, 1802461029) + w29_test_cap_r_k_put_u32_le(p, 3440, 577988398) + w29_test_cap_r_k_put_u32_le(p, 3444, 1831677216) + w29_test_cap_r_k_put_u32_le(p, 3448, 1718185569) + w29_test_cap_r_k_put_u32_le(p, 3452, 544502629);
effect(mmap) fn init_w_54(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3456, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 3460, 1882145872) + w29_test_cap_r_k_put_u32_le(p, 3464, 1600483957) + w29_test_cap_r_k_put_u32_le(p, 3468, 1768841581) + w29_test_cap_r_k_put_u32_le(p, 3472, 1953719654) + w29_test_cap_r_k_put_u32_le(p, 3476, 1869834798) + w29_test_cap_r_k_put_u32_le(p, 3480, 1042293358) + w29_test_cap_r_k_put_u32_le(p, 3484, 1986356271) + w29_test_cap_r_k_put_u32_le(p, 3488, 1819635247) + w29_test_cap_r_k_put_u32_le(p, 3492, 1718159980) + w29_test_cap_r_k_put_u32_le(p, 3496, 543716128) + w29_test_cap_r_k_put_u32_le(p, 3500, 1397171234) + w29_test_cap_r_k_put_u32_le(p, 3504, 1633886242) + w29_test_cap_r_k_put_u32_le(p, 3508, 1751326832) + w29_test_cap_r_k_put_u32_le(p, 3512, 762012517) + w29_test_cap_r_k_put_u32_le(p, 3516, 1701209701);
effect(mmap) fn init_w_55(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3520, 572552291) + w29_test_cap_r_k_put_u32_le(p, 3524, 1347245092) + w29_test_cap_r_k_put_u32_le(p, 3528, 1701719876) + w29_test_cap_r_k_put_u32_le(p, 3532, 1633836916) + w29_test_cap_r_k_put_u32_le(p, 3536, 1936141924) + w29_test_cap_r_k_put_u32_le(p, 3540, 757932066) + w29_test_cap_r_k_put_u32_le(p, 3544, 1768841581) + w29_test_cap_r_k_put_u32_le(p, 3548, 1953719654) + w29_test_cap_r_k_put_u32_le(p, 3552, 1411654176) + w29_test_cap_r_k_put_u32_le(p, 3556, 793006157) + w29_test_cap_r_k_put_u32_le(p, 3560, 1701999984) + w29_test_cap_r_k_put_u32_le(p, 3564, 1851878751) + w29_test_cap_r_k_put_u32_le(p, 3568, 1936025193) + w29_test_cap_r_k_put_u32_le(p, 3572, 1936338548) + w29_test_cap_r_k_put_u32_le(p, 3576, 539127407) + w29_test_cap_r_k_put_u32_le(p, 3580, 1701064510);
effect(mmap) fn init_w_56(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3584, 1970155382) + w29_test_cap_r_k_put_u32_le(p, 3588, 840985708) + w29_test_cap_r_k_put_u32_le(p, 3592, 993076798) + w29_test_cap_r_k_put_u32_le(p, 3596, 1701344288) + w29_test_cap_r_k_put_u32_le(p, 3600, 1667566190) + w29_test_cap_r_k_put_u32_le(p, 3604, 572551016) + w29_test_cap_r_k_put_u32_le(p, 3608, 1130320711) + w29_test_cap_r_k_put_u32_le(p, 3612, 1381978177) + w29_test_cap_r_k_put_u32_le(p, 3616, 1230261845) + w29_test_cap_r_k_put_u32_le(p, 3620, 1180648781) + w29_test_cap_r_k_put_u32_le(p, 3624, 1028410453) + w29_test_cap_r_k_put_u32_le(p, 3628, 1279869254) + w29_test_cap_r_k_put_u32_le(p, 3632, 1634038304) + w29_test_cap_r_k_put_u32_le(p, 3636, 1030647667) + w29_test_cap_r_k_put_u32_le(p, 3640, 1701209701) + w29_test_cap_r_k_put_u32_le(p, 3644, 1667200099);
effect(mmap) fn init_w_57(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3648, 1801676136) + w29_test_cap_r_k_put_u32_le(p, 3652, 1869116255) + w29_test_cap_r_k_put_u32_le(p, 3656, 1600416885) + w29_test_cap_r_k_put_u32_le(p, 3660, 2037278052) + w29_test_cap_r_k_put_u32_le(p, 3664, 1953785951) + w29_test_cap_r_k_put_u32_le(p, 3668, 539111792) + w29_test_cap_r_k_put_u32_le(p, 3672, 171058750) + w29_test_cap_r_k_put_u32_le(p, 3676, 1953069157) + w29_test_cap_r_k_put_u32_le(p, 3680, 1711943968) + w29_test_cap_r_k_put_u32_le(p, 3684, 1752369769) + w29_test_cap_r_k_put_u32_le(p, 3688, 1193550368) + w29_test_cap_r_k_put_u32_le(p, 3692, 1663050323) + w29_test_cap_r_k_put_u32_le(p, 3696, 1663070305) + w29_test_cap_r_k_put_u32_le(p, 3700, 1801676136) + w29_test_cap_r_k_put_u32_le(p, 3704, 1717986605) + w29_test_cap_r_k_put_u32_le(p, 3708, 544498533);
effect(mmap) fn init_w_58(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3712, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 3716, 1848591440) + w29_test_cap_r_k_put_u32_le(p, 3720, 1650422885) + w29_test_cap_r_k_put_u32_le(p, 3724, 1731093601) + w29_test_cap_r_k_put_u32_le(p, 3728, 757080691) + w29_test_cap_r_k_put_u32_le(p, 3732, 1851878701) + w29_test_cap_r_k_put_u32_le(p, 3736, 1936025193) + w29_test_cap_r_k_put_u32_le(p, 3740, 606216308) + w29_test_cap_r_k_put_u32_le(p, 3744, 1229865293) + w29_test_cap_r_k_put_u32_le(p, 3748, 1414743366) + w29_test_cap_r_k_put_u32_le(p, 3752, 792600610) + w29_test_cap_r_k_put_u32_le(p, 3756, 796288356) + w29_test_cap_r_k_put_u32_le(p, 3760, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 3764, 1263490058) + w29_test_cap_r_k_put_u32_le(p, 3768, 1411654205) + w29_test_cap_r_k_put_u32_le(p, 3772, 793006157);
effect(mmap) fn init_w_59(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3776, 778792820) + w29_test_cap_r_k_put_u32_le(p, 3780, 578188148) + w29_test_cap_r_k_put_u32_le(p, 3784, 543716106) + w29_test_cap_r_k_put_u32_le(p, 3788, 1397171234) + w29_test_cap_r_k_put_u32_le(p, 3792, 1633886242) + w29_test_cap_r_k_put_u32_le(p, 3796, 1768759408) + w29_test_cap_r_k_put_u32_le(p, 3800, 1949135982) + w29_test_cap_r_k_put_u32_le(p, 3804, 1852140399) + w29_test_cap_r_k_put_u32_le(p, 3808, 1294213664) + w29_test_cap_r_k_put_u32_le(p, 3812, 1179209281) + w29_test_cap_r_k_put_u32_le(p, 3816, 575951685) + w29_test_cap_r_k_put_u32_le(p, 3820, 1663905056) + w29_test_cap_r_k_put_u32_le(p, 3824, 544436321) + w29_test_cap_r_k_put_u32_le(p, 3828, 757932082) + w29_test_cap_r_k_put_u32_le(p, 3832, 543978612) + w29_test_cap_r_k_put_u32_le(p, 3836, 540029489);
effect(mmap) fn init_w_60(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3840, 1970220333) + w29_test_cap_r_k_put_u32_le(p, 3844, 606216308) + w29_test_cap_r_k_put_u32_le(p, 3848, 575360852) + w29_test_cap_r_k_put_u32_le(p, 3852, 1680817696) + w29_test_cap_r_k_put_u32_le(p, 3856, 1848604261) + w29_test_cap_r_k_put_u32_le(p, 3860, 174877813) + w29_test_cap_r_k_put_u32_le(p, 3864, 572549235) + w29_test_cap_r_k_put_u32_le(p, 3868, 575883044) + w29_test_cap_r_k_put_u32_le(p, 3872, 1885430560) + w29_test_cap_r_k_put_u32_le(p, 3876, 1919252000) + w29_test_cap_r_k_put_u32_le(p, 3880, 762930793) + w29_test_cap_r_k_put_u32_le(p, 3884, 1701539700) + w29_test_cap_r_k_put_u32_le(p, 3888, 606216302) + w29_test_cap_r_k_put_u32_le(p, 3892, 575360852) + w29_test_cap_r_k_put_u32_le(p, 3896, 540095520) + w29_test_cap_r_k_put_u32_le(p, 3900, 792600626);
effect(mmap) fn init_w_61(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3904, 796288356) + w29_test_cap_r_k_put_u32_le(p, 3908, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 3912, 543716106) + w29_test_cap_r_k_put_u32_le(p, 3916, 1397171234) + w29_test_cap_r_k_put_u32_le(p, 3920, 1633886242) + w29_test_cap_r_k_put_u32_le(p, 3924, 1702240368) + w29_test_cap_r_k_put_u32_le(p, 3928, 2036754802) + w29_test_cap_r_k_put_u32_le(p, 3932, 1802466349) + w29_test_cap_r_k_put_u32_le(p, 3936, 572550757) + w29_test_cap_r_k_put_u32_le(p, 3940, 1263490084) + w29_test_cap_r_k_put_u32_le(p, 3944, 540024866) + w29_test_cap_r_k_put_u32_le(p, 3948, 792600624) + w29_test_cap_r_k_put_u32_le(p, 3952, 796288356) + w29_test_cap_r_k_put_u32_le(p, 3956, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 3960, 543582474) + w29_test_cap_r_k_put_u32_le(p, 3964, 572549235);
effect(mmap) fn init_w_62(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 3968, 575883044) + w29_test_cap_r_k_put_u32_le(p, 3972, 1885430560) + w29_test_cap_r_k_put_u32_le(p, 3976, 1919252000) + w29_test_cap_r_k_put_u32_le(p, 3980, 762930793) + w29_test_cap_r_k_put_u32_le(p, 3984, 1701539700) + w29_test_cap_r_k_put_u32_le(p, 3988, 606216302) + w29_test_cap_r_k_put_u32_le(p, 3992, 575360852) + w29_test_cap_r_k_put_u32_le(p, 3996, 540095520) + w29_test_cap_r_k_put_u32_le(p, 4000, 792600625) + w29_test_cap_r_k_put_u32_le(p, 4004, 796288356) + w29_test_cap_r_k_put_u32_le(p, 4008, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 4012, 641610272) + w29_test_cap_r_k_put_u32_le(p, 4016, 1948269361) + w29_test_cap_r_k_put_u32_le(p, 4020, 175007080) + w29_test_cap_r_k_put_u32_le(p, 4024, 1869112165) + w29_test_cap_r_k_put_u32_le(p, 4028, 1397170720);
effect(mmap) fn init_w_63(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4032, 1346454367) + w29_test_cap_r_k_put_u32_le(p, 4036, 1314214495) + w29_test_cap_r_k_put_u32_le(p, 4040, 1162692948) + w29_test_cap_r_k_put_u32_le(p, 4044, 1280656991) + w29_test_cap_r_k_put_u32_le(p, 4048, 1095122252) + w29_test_cap_r_k_put_u32_le(p, 4052, 1914719305) + w29_test_cap_r_k_put_u32_le(p, 4056, 1869832549) + w29_test_cap_r_k_put_u32_le(p, 4060, 1869888878) + w29_test_cap_r_k_put_u32_le(p, 4064, 1601070443) + w29_test_cap_r_k_put_u32_le(p, 4068, 1869376609) + w29_test_cap_r_k_put_u32_le(p, 4072, 1600415095) + w29_test_cap_r_k_put_u32_le(p, 4076, 1969186401) + w29_test_cap_r_k_put_u32_le(p, 4080, 578316654) + w29_test_cap_r_k_put_u32_le(p, 4084, 841367072) + w29_test_cap_r_k_put_u32_le(p, 4088, 2019893307) + w29_test_cap_r_k_put_u32_le(p, 4092, 824210537);
effect(mmap) fn init_w_64(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4096, 174679562) + w29_test_cap_r_k_put_u32_le(p, 4100, 1931503209) + w29_test_cap_r_k_put_u32_le(p, 4104, 606216296) + w29_test_cap_r_k_put_u32_le(p, 4108, 539120455) + w29_test_cap_r_k_put_u32_le(p, 4112, 544235875) + w29_test_cap_r_k_put_u32_le(p, 4116, 1769104758) + w29_test_cap_r_k_put_u32_le(p, 4120, 1949137254) + w29_test_cap_r_k_put_u32_le(p, 4124, 1852140399) + w29_test_cap_r_k_put_u32_le(p, 4128, 1411654176) + w29_test_cap_r_k_put_u32_le(p, 4132, 539118415) + w29_test_cap_r_k_put_u32_le(p, 4136, 540489010) + w29_test_cap_r_k_put_u32_le(p, 4140, 792600624) + w29_test_cap_r_k_put_u32_le(p, 4144, 796288356) + w29_test_cap_r_k_put_u32_le(p, 4148, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 4152, 641610272) + w29_test_cap_r_k_put_u32_le(p, 4156, 1948269361);
effect(mmap) fn init_w_65(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4160, 175007080) + w29_test_cap_r_k_put_u32_le(p, 4164, 1869112165) + w29_test_cap_r_k_put_u32_le(p, 4168, 1397170720) + w29_test_cap_r_k_put_u32_le(p, 4172, 1346454367) + w29_test_cap_r_k_put_u32_le(p, 4176, 1314214495) + w29_test_cap_r_k_put_u32_le(p, 4180, 1162692948) + w29_test_cap_r_k_put_u32_le(p, 4184, 1280656991) + w29_test_cap_r_k_put_u32_le(p, 4188, 1095122252) + w29_test_cap_r_k_put_u32_le(p, 4192, 1914719305) + w29_test_cap_r_k_put_u32_le(p, 4196, 1869832549) + w29_test_cap_r_k_put_u32_le(p, 4200, 1869888878) + w29_test_cap_r_k_put_u32_le(p, 4204, 1601070443) + w29_test_cap_r_k_put_u32_le(p, 4208, 1869376609) + w29_test_cap_r_k_put_u32_le(p, 4212, 1600415095) + w29_test_cap_r_k_put_u32_le(p, 4216, 1852141679) + w29_test_cap_r_k_put_u32_le(p, 4220, 539128929);
effect(mmap) fn init_w_66(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4224, 993142334) + w29_test_cap_r_k_put_u32_le(p, 4228, 1769497888) + w29_test_cap_r_k_put_u32_le(p, 4232, 170991732) + w29_test_cap_r_k_put_u32_le(p, 4236, 1762290022) + w29_test_cap_r_k_put_u32_le(p, 4240, 1752375398) + w29_test_cap_r_k_put_u32_le(p, 4244, 1193550368) + w29_test_cap_r_k_put_u32_le(p, 4248, 1663050323) + w29_test_cap_r_k_put_u32_le(p, 4252, 1981837409) + w29_test_cap_r_k_put_u32_le(p, 4256, 1718186597) + w29_test_cap_r_k_put_u32_le(p, 4260, 1869884793) + w29_test_cap_r_k_put_u32_le(p, 4264, 544105835) + w29_test_cap_r_k_put_u32_le(p, 4268, 1330914338) + w29_test_cap_r_k_put_u32_le(p, 4272, 891298379) + w29_test_cap_r_k_put_u32_le(p, 4276, 540024889) + w29_test_cap_r_k_put_u32_le(p, 4280, 1701064510) + w29_test_cap_r_k_put_u32_le(p, 4284, 1970155382);
effect(mmap) fn init_w_67(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4288, 840985708) + w29_test_cap_r_k_put_u32_le(p, 4292, 993076798) + w29_test_cap_r_k_put_u32_le(p, 4296, 1701344288) + w29_test_cap_r_k_put_u32_le(p, 4300, 1667566190) + w29_test_cap_r_k_put_u32_le(p, 4304, 572551016) + w29_test_cap_r_k_put_u32_le(p, 4308, 1130320711) + w29_test_cap_r_k_put_u32_le(p, 4312, 1381978177) + w29_test_cap_r_k_put_u32_le(p, 4316, 1230261845) + w29_test_cap_r_k_put_u32_le(p, 4320, 1180648781) + w29_test_cap_r_k_put_u32_le(p, 4324, 1028410453) + w29_test_cap_r_k_put_u32_le(p, 4328, 1279869254) + w29_test_cap_r_k_put_u32_le(p, 4332, 1634038304) + w29_test_cap_r_k_put_u32_le(p, 4336, 1030647667) + w29_test_cap_r_k_put_u32_le(p, 4340, 1701539700) + w29_test_cap_r_k_put_u32_le(p, 4344, 1818320750) + w29_test_cap_r_k_put_u32_le(p, 4348, 1702326124);
effect(mmap) fn init_w_68(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4352, 2019909476) + w29_test_cap_r_k_put_u32_le(p, 4356, 1702257509) + w29_test_cap_r_k_put_u32_le(p, 4360, 641605666) + w29_test_cap_r_k_put_u32_le(p, 4364, 1696611122) + w29_test_cap_r_k_put_u32_le(p, 4368, 544500088) + w29_test_cap_r_k_put_u32_le(p, 4372, 1768294961) + w29_test_cap_r_k_put_u32_le(p, 4376, 543582474) + w29_test_cap_r_k_put_u32_le(p, 4380, 572549235) + w29_test_cap_r_k_put_u32_le(p, 4384, 575883044) + w29_test_cap_r_k_put_u32_le(p, 4388, 1885430560) + w29_test_cap_r_k_put_u32_le(p, 4392, 1919252000) + w29_test_cap_r_k_put_u32_le(p, 4396, 762930793) + w29_test_cap_r_k_put_u32_le(p, 4400, 1701539700) + w29_test_cap_r_k_put_u32_le(p, 4404, 606216302) + w29_test_cap_r_k_put_u32_le(p, 4408, 575360852) + w29_test_cap_r_k_put_u32_le(p, 4412, 924858656);
effect(mmap) fn init_w_69(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4416, 1680817696) + w29_test_cap_r_k_put_u32_le(p, 4420, 1848604261) + w29_test_cap_r_k_put_u32_le(p, 4424, 543976565) + w29_test_cap_r_k_put_u32_le(p, 4428, 824589874) + w29_test_cap_r_k_put_u32_le(p, 4432, 1752440891) + w29_test_cap_r_k_put_u32_le(p, 4436, 1695182437) + w29_test_cap_r_k_put_u32_le(p, 4440, 544172131) + w29_test_cap_r_k_put_u32_le(p, 4444, 1599293218) + w29_test_cap_r_k_put_u32_le(p, 4448, 1599095107) + w29_test_cap_r_k_put_u32_le(p, 4452, 1414419794) + w29_test_cap_r_k_put_u32_le(p, 4456, 1598377289) + w29_test_cap_r_k_put_u32_le(p, 4460, 1280070982) + w29_test_cap_r_k_put_u32_le(p, 4464, 1229014589) + w29_test_cap_r_k_put_u32_le(p, 4468, 1701978188) + w29_test_cap_r_k_put_u32_le(p, 4472, 1852797793) + w29_test_cap_r_k_put_u32_le(p, 4476, 1802466365);
effect(mmap) fn init_w_70(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4480, 1633644133) + w29_test_cap_r_k_put_u32_le(p, 4484, 2003790956) + w29_test_cap_r_k_put_u32_le(p, 4488, 1885299813) + w29_test_cap_r_k_put_u32_le(p, 4492, 1601466226) + w29_test_cap_r_k_put_u32_le(p, 4496, 1667594341) + w29_test_cap_r_k_put_u32_le(p, 4500, 641605666) + w29_test_cap_r_k_put_u32_le(p, 4504, 1696611122) + w29_test_cap_r_k_put_u32_le(p, 4508, 544500088) + w29_test_cap_r_k_put_u32_le(p, 4512, 1768294961) + w29_test_cap_r_k_put_u32_le(p, 4516, 543582474) + w29_test_cap_r_k_put_u32_le(p, 4520, 572549235) + w29_test_cap_r_k_put_u32_le(p, 4524, 575883044) + w29_test_cap_r_k_put_u32_le(p, 4528, 1885430560) + w29_test_cap_r_k_put_u32_le(p, 4532, 1852402976) + w29_test_cap_r_k_put_u32_le(p, 4536, 1869884788) + w29_test_cap_r_k_put_u32_le(p, 4540, 544105835);
effect(mmap) fn init_w_71(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4544, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 4548, 1882145872) + w29_test_cap_r_k_put_u32_le(p, 4552, 1600483957) + w29_test_cap_r_k_put_u32_le(p, 4556, 1768841581) + w29_test_cap_r_k_put_u32_le(p, 4560, 1953719654) + w29_test_cap_r_k_put_u32_le(p, 4564, 1869834798) + w29_test_cap_r_k_put_u32_le(p, 4568, 757080686) + w29_test_cap_r_k_put_u32_le(p, 4572, 1885430573) + w29_test_cap_r_k_put_u32_le(p, 4576, 540549235) + w29_test_cap_r_k_put_u32_le(p, 4580, 1953770797) + w29_test_cap_r_k_put_u32_le(p, 4584, 808853612) + w29_test_cap_r_k_put_u32_le(p, 4588, 1865231648) + w29_test_cap_r_k_put_u32_le(p, 4592, 572552309) + w29_test_cap_r_k_put_u32_le(p, 4596, 1347245092) + w29_test_cap_r_k_put_u32_le(p, 4600, 1633824580) + w29_test_cap_r_k_put_u32_le(p, 4604, 1936993892);
effect(mmap) fn init_w_72(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4608, 1042293366) + w29_test_cap_r_k_put_u32_le(p, 4612, 1986356271) + w29_test_cap_r_k_put_u32_le(p, 4616, 1819635247) + w29_test_cap_r_k_put_u32_le(p, 4620, 1043472492) + w29_test_cap_r_k_put_u32_le(p, 4624, 540750118) + w29_test_cap_r_k_put_u32_le(p, 4628, 1852139636) + w29_test_cap_r_k_put_u32_le(p, 4632, 1751344394) + w29_test_cap_r_k_put_u32_le(p, 4636, 1193418863) + w29_test_cap_r_k_put_u32_le(p, 4640, 1094934355) + w29_test_cap_r_k_put_u32_le(p, 4644, 1431461712) + w29_test_cap_r_k_put_u32_le(p, 4648, 1296651342) + w29_test_cap_r_k_put_u32_le(p, 4652, 1430675269) + w29_test_cap_r_k_put_u32_le(p, 4656, 1178422348) + w29_test_cap_r_k_put_u32_le(p, 4660, 541870401) + w29_test_cap_r_k_put_u32_le(p, 4664, 1935762802) + w29_test_cap_r_k_put_u32_le(p, 4668, 1832742511);
effect(mmap) fn init_w_73(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4672, 1601465961) + w29_test_cap_r_k_put_u32_le(p, 4676, 1869376609) + w29_test_cap_r_k_put_u32_le(p, 4680, 1600415095) + w29_test_cap_r_k_put_u32_le(p, 4684, 1633907557) + w29_test_cap_r_k_put_u32_le(p, 4688, 1769234796) + w29_test_cap_r_k_put_u32_le(p, 4692, 539127407) + w29_test_cap_r_k_put_u32_le(p, 4696, 993142334) + w29_test_cap_r_k_put_u32_le(p, 4700, 1769497888) + w29_test_cap_r_k_put_u32_le(p, 4704, 170991732) + w29_test_cap_r_k_put_u32_le(p, 4708, 1762290022) + w29_test_cap_r_k_put_u32_le(p, 4712, 1752375398) + w29_test_cap_r_k_put_u32_le(p, 4716, 1193550368) + w29_test_cap_r_k_put_u32_le(p, 4720, 1663050323) + w29_test_cap_r_k_put_u32_le(p, 4724, 1830842465) + w29_test_cap_r_k_put_u32_le(p, 4728, 762605161) + w29_test_cap_r_k_put_u32_le(p, 4732, 1701539700);
effect(mmap) fn init_w_74(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4736, 606216302) + w29_test_cap_r_k_put_u32_le(p, 4740, 1229865293) + w29_test_cap_r_k_put_u32_le(p, 4744, 1414743366) + w29_test_cap_r_k_put_u32_le(p, 4748, 757932066) + w29_test_cap_r_k_put_u32_le(p, 4752, 1936744803) + w29_test_cap_r_k_put_u32_le(p, 4756, 757084704) + w29_test_cap_r_k_put_u32_le(p, 4760, 1819571245) + w29_test_cap_r_k_put_u32_le(p, 4764, 757084192) + w29_test_cap_r_k_put_u32_le(p, 4768, 1953853229) + w29_test_cap_r_k_put_u32_le(p, 4772, 1411654176) + w29_test_cap_r_k_put_u32_le(p, 4776, 793006157) + w29_test_cap_r_k_put_u32_le(p, 4780, 779122789) + w29_test_cap_r_k_put_u32_le(p, 4784, 578188148) + w29_test_cap_r_k_put_u32_le(p, 4788, 1680817696) + w29_test_cap_r_k_put_u32_le(p, 4792, 1848604261) + w29_test_cap_r_k_put_u32_le(p, 4796, 543976565);
effect(mmap) fn init_w_75(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4800, 824589874) + w29_test_cap_r_k_put_u32_le(p, 4804, 1752440891) + w29_test_cap_r_k_put_u32_le(p, 4808, 1695182437) + w29_test_cap_r_k_put_u32_le(p, 4812, 544172131) + w29_test_cap_r_k_put_u32_le(p, 4816, 1599293218) + w29_test_cap_r_k_put_u32_le(p, 4820, 1599095107) + w29_test_cap_r_k_put_u32_le(p, 4824, 1414419794) + w29_test_cap_r_k_put_u32_le(p, 4828, 1598377289) + w29_test_cap_r_k_put_u32_le(p, 4832, 1280070982) + w29_test_cap_r_k_put_u32_le(p, 4836, 1229014589) + w29_test_cap_r_k_put_u32_le(p, 4840, 1701978188) + w29_test_cap_r_k_put_u32_le(p, 4844, 1852797793) + w29_test_cap_r_k_put_u32_le(p, 4848, 1852403005) + w29_test_cap_r_k_put_u32_le(p, 4852, 1818320756) + w29_test_cap_r_k_put_u32_le(p, 4856, 1702326124) + w29_test_cap_r_k_put_u32_le(p, 4860, 2019909476);
effect(mmap) fn init_w_76(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4864, 1701996912) + w29_test_cap_r_k_put_u32_le(p, 4868, 1042293348) + w29_test_cap_r_k_put_u32_le(p, 4872, 540750374) + w29_test_cap_r_k_put_u32_le(p, 4876, 1953069157) + w29_test_cap_r_k_put_u32_le(p, 4880, 1711943968) + w29_test_cap_r_k_put_u32_le(p, 4884, 1885538921) + w29_test_cap_r_k_put_u32_le(p, 4888, 1411654176) + w29_test_cap_r_k_put_u32_le(p, 4892, 539118415) + w29_test_cap_r_k_put_u32_le(p, 4896, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 4900, 1949254736) + w29_test_cap_r_k_put_u32_le(p, 4904, 1701866849) + w29_test_cap_r_k_put_u32_le(p, 4908, 778331506) + w29_test_cap_r_k_put_u32_le(p, 4912, 578188148) + w29_test_cap_r_k_put_u32_le(p, 4916, 1998617354) + w29_test_cap_r_k_put_u32_le(p, 4920, 1701603688) + w29_test_cap_r_k_put_u32_le(p, 4924, 1397115168);
effect(mmap) fn init_w_77(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4928, 1701978173) + w29_test_cap_r_k_put_u32_le(p, 4932, 757097569) + w29_test_cap_r_k_put_u32_le(p, 4936, 1818173554) + w29_test_cap_r_k_put_u32_le(p, 4940, 545029152) + w29_test_cap_r_k_put_u32_le(p, 4944, 1848451163) + w29_test_cap_r_k_put_u32_le(p, 4948, 1596203552) + w29_test_cap_r_k_put_u32_le(p, 4952, 1562387052) + w29_test_cap_r_k_put_u32_le(p, 4956, 1868832827) + w29_test_cap_r_k_put_u32_le(p, 4960, 543582496) + w29_test_cap_r_k_put_u32_le(p, 4964, 606216283) + w29_test_cap_r_k_put_u32_le(p, 4968, 539126879) + w29_test_cap_r_k_put_u32_le(p, 4972, 606216253) + w29_test_cap_r_k_put_u32_le(p, 4976, 1769107496) + w29_test_cap_r_k_put_u32_le(p, 4980, 543585390) + w29_test_cap_r_k_put_u32_le(p, 4984, 1885430567) + w29_test_cap_r_k_put_u32_le(p, 4988, 1935764831);
effect(mmap) fn init_w_78(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 4992, 846486635) + w29_test_cap_r_k_put_u32_le(p, 4996, 539109671) + w29_test_cap_r_k_put_u32_le(p, 5000, 1948269405) + w29_test_cap_r_k_put_u32_le(p, 5004, 544105832) + w29_test_cap_r_k_put_u32_le(p, 5008, 1852404336) + w29_test_cap_r_k_put_u32_le(p, 5012, 656434804) + w29_test_cap_r_k_put_u32_le(p, 5016, 1601200483) + w29_test_cap_r_k_put_u32_le(p, 5020, 1802723693) + w29_test_cap_r_k_put_u32_le(p, 5024, 1547203676) + w29_test_cap_r_k_put_u32_le(p, 5028, 540747630) + w29_test_cap_r_k_put_u32_le(p, 5032, 1702063205) + w29_test_cap_r_k_put_u32_le(p, 5036, 1769107488) + w29_test_cap_r_k_put_u32_le(p, 5040, 543585390) + w29_test_cap_r_k_put_u32_le(p, 5044, 1551050023) + w29_test_cap_r_k_put_u32_le(p, 5048, 572532590) + w29_test_cap_r_k_put_u32_le(p, 5052, 577527588);
effect(mmap) fn init_w_79(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5056, 1768300603) + w29_test_cap_r_k_put_u32_le(p, 5060, 1868832827) + w29_test_cap_r_k_put_u32_le(p, 5064, 540763502) + w29_test_cap_r_k_put_u32_le(p, 5068, 540811389) + w29_test_cap_r_k_put_u32_le(p, 5072, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 5076, 1949254736) + w29_test_cap_r_k_put_u32_le(p, 5080, 1701866849) + w29_test_cap_r_k_put_u32_le(p, 5084, 778331506) + w29_test_cap_r_k_put_u32_le(p, 5088, 578188148) + w29_test_cap_r_k_put_u32_le(p, 5092, 572538400) + w29_test_cap_r_k_put_u32_le(p, 5096, 1347245092) + w29_test_cap_r_k_put_u32_le(p, 5100, 1635004228) + w29_test_cap_r_k_put_u32_le(p, 5104, 1919250541) + w29_test_cap_r_k_put_u32_le(p, 5108, 1949197413) + w29_test_cap_r_k_put_u32_le(p, 5112, 1949202035) + w29_test_cap_r_k_put_u32_le(p, 5116, 539127917);
effect(mmap) fn init_w_80(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5120, 1830823462) + w29_test_cap_r_k_put_u32_le(p, 5124, 606216310) + w29_test_cap_r_k_put_u32_le(p, 5128, 1146113364) + w29_test_cap_r_k_put_u32_le(p, 5132, 1835103279) + w29_test_cap_r_k_put_u32_le(p, 5136, 1701995888) + w29_test_cap_r_k_put_u32_le(p, 5140, 1936993892) + w29_test_cap_r_k_put_u32_le(p, 5144, 1836330614) + w29_test_cap_r_k_put_u32_le(p, 5148, 572531312) + w29_test_cap_r_k_put_u32_le(p, 5152, 1347245092) + w29_test_cap_r_k_put_u32_le(p, 5156, 1635004228) + w29_test_cap_r_k_put_u32_le(p, 5160, 1919250541) + w29_test_cap_r_k_put_u32_le(p, 5164, 1949197413) + w29_test_cap_r_k_put_u32_le(p, 5168, 170030707) + w29_test_cap_r_k_put_u32_le(p, 5172, 1931503209) + w29_test_cap_r_k_put_u32_le(p, 5176, 606216296) + w29_test_cap_r_k_put_u32_le(p, 5180, 539120455);
effect(mmap) fn init_w_81(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5184, 544235875) + w29_test_cap_r_k_put_u32_le(p, 5188, 1769104758) + w29_test_cap_r_k_put_u32_le(p, 5192, 1949137254) + w29_test_cap_r_k_put_u32_le(p, 5196, 1852140399) + w29_test_cap_r_k_put_u32_le(p, 5200, 1411654176) + w29_test_cap_r_k_put_u32_le(p, 5204, 793006157) + w29_test_cap_r_k_put_u32_le(p, 5208, 1886216564) + w29_test_cap_r_k_put_u32_le(p, 5212, 1684370021) + w29_test_cap_r_k_put_u32_le(p, 5216, 1987277870) + w29_test_cap_r_k_put_u32_le(p, 5220, 892477474) + w29_test_cap_r_k_put_u32_le(p, 5224, 540024887) + w29_test_cap_r_k_put_u32_le(p, 5228, 1701064510) + w29_test_cap_r_k_put_u32_le(p, 5232, 1970155382) + w29_test_cap_r_k_put_u32_le(p, 5236, 840985708) + w29_test_cap_r_k_put_u32_le(p, 5240, 993076798) + w29_test_cap_r_k_put_u32_le(p, 5244, 1701344288);
effect(mmap) fn init_w_82(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5248, 1667566190) + w29_test_cap_r_k_put_u32_le(p, 5252, 572551016) + w29_test_cap_r_k_put_u32_le(p, 5256, 1130320711) + w29_test_cap_r_k_put_u32_le(p, 5260, 1381978177) + w29_test_cap_r_k_put_u32_le(p, 5264, 1230261845) + w29_test_cap_r_k_put_u32_le(p, 5268, 1180648781) + w29_test_cap_r_k_put_u32_le(p, 5272, 1028410453) + w29_test_cap_r_k_put_u32_le(p, 5276, 1279869254) + w29_test_cap_r_k_put_u32_le(p, 5280, 1634038304) + w29_test_cap_r_k_put_u32_le(p, 5284, 1030647667) + w29_test_cap_r_k_put_u32_le(p, 5288, 1701539700) + w29_test_cap_r_k_put_u32_le(p, 5292, 1818320750) + w29_test_cap_r_k_put_u32_le(p, 5296, 1702326124) + w29_test_cap_r_k_put_u32_le(p, 5300, 1635016548) + w29_test_cap_r_k_put_u32_le(p, 5304, 1919250541) + w29_test_cap_r_k_put_u32_le(p, 5308, 539124837);
effect(mmap) fn init_w_83(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5312, 993142334) + w29_test_cap_r_k_put_u32_le(p, 5316, 1769497888) + w29_test_cap_r_k_put_u32_le(p, 5320, 170991732) + w29_test_cap_r_k_put_u32_le(p, 5324, 1661626726) + w29_test_cap_r_k_put_u32_le(p, 5328, 1042314337) + w29_test_cap_r_k_put_u32_le(p, 5332, 1411654176) + w29_test_cap_r_k_put_u32_le(p, 5336, 793006157) + w29_test_cap_r_k_put_u32_le(p, 5340, 1600414050) + w29_test_cap_r_k_put_u32_le(p, 5344, 1768841581) + w29_test_cap_r_k_put_u32_le(p, 5348, 1953719654) + w29_test_cap_r_k_put_u32_le(p, 5352, 1869834798) + w29_test_cap_r_k_put_u32_le(p, 5356, 1008738926) + w29_test_cap_r_k_put_u32_le(p, 5360, 1244078140) + w29_test_cap_r_k_put_u32_le(p, 5364, 659443539) + w29_test_cap_r_k_put_u32_le(p, 5368, 571112202) + w29_test_cap_r_k_put_u32_le(p, 5372, 1701667182);
effect(mmap) fn init_w_84(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5376, 572537378) + w29_test_cap_r_k_put_u32_le(p, 5380, 577003874) + w29_test_cap_r_k_put_u32_le(p, 5384, 1981942316) + w29_test_cap_r_k_put_u32_le(p, 5388, 1769173605) + w29_test_cap_r_k_put_u32_le(p, 5392, 975335023) + w29_test_cap_r_k_put_u32_le(p, 5396, 829825568) + w29_test_cap_r_k_put_u32_le(p, 5400, 571092002) + w29_test_cap_r_k_put_u32_le(p, 5404, 1920233061) + w29_test_cap_r_k_put_u32_le(p, 5408, 540680825) + w29_test_cap_r_k_put_u32_le(p, 5412, 1731098658) + w29_test_cap_r_k_put_u32_le(p, 5416, 170664563) + w29_test_cap_r_k_put_u32_le(p, 5420, 1885430562) + w29_test_cap_r_k_put_u32_le(p, 5424, 540680819) + w29_test_cap_r_k_put_u32_le(p, 5428, 1633886811) + w29_test_cap_r_k_put_u32_le(p, 5432, 1869757040) + w29_test_cap_r_k_put_u32_le(p, 5436, 1697477743);
effect(mmap) fn init_w_85(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5440, 576939384) + w29_test_cap_r_k_put_u32_le(p, 5444, 175966813) + w29_test_cap_r_k_put_u32_le(p, 5448, 1313821514) + w29_test_cap_r_k_put_u32_le(p, 5452, 543582474) + w29_test_cap_r_k_put_u32_le(p, 5456, 572549235) + w29_test_cap_r_k_put_u32_le(p, 5460, 575883044) + w29_test_cap_r_k_put_u32_le(p, 5464, 1885430560) + w29_test_cap_r_k_put_u32_le(p, 5468, 1919252000) + w29_test_cap_r_k_put_u32_le(p, 5472, 544826985) + w29_test_cap_r_k_put_u32_le(p, 5476, 1297359906) + w29_test_cap_r_k_put_u32_le(p, 5480, 1647264848) + w29_test_cap_r_k_put_u32_le(p, 5484, 1834968161) + w29_test_cap_r_k_put_u32_le(p, 5488, 1718185569) + w29_test_cap_r_k_put_u32_le(p, 5492, 779383653) + w29_test_cap_r_k_put_u32_le(p, 5496, 1852797802) + w29_test_cap_r_k_put_u32_le(p, 5500, 792600610);
effect(mmap) fn init_w_86(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5504, 796288356) + w29_test_cap_r_k_put_u32_le(p, 5508, 1819047278) + w29_test_cap_r_k_put_u32_le(p, 5512, 641610272) + w29_test_cap_r_k_put_u32_le(p, 5516, 1948269361) + w29_test_cap_r_k_put_u32_le(p, 5520, 175007080) + w29_test_cap_r_k_put_u32_le(p, 5524, 1869112165) + w29_test_cap_r_k_put_u32_le(p, 5528, 1397170720) + w29_test_cap_r_k_put_u32_le(p, 5532, 1346454367) + w29_test_cap_r_k_put_u32_le(p, 5536, 1314214495) + w29_test_cap_r_k_put_u32_le(p, 5540, 1162692948) + w29_test_cap_r_k_put_u32_le(p, 5544, 1280656991) + w29_test_cap_r_k_put_u32_le(p, 5548, 1095122252) + w29_test_cap_r_k_put_u32_le(p, 5552, 1914719305) + w29_test_cap_r_k_put_u32_le(p, 5556, 1869832549) + w29_test_cap_r_k_put_u32_le(p, 5560, 1702247790) + w29_test_cap_r_k_put_u32_le(p, 5564, 2036754802);
effect(mmap) fn init_w_87(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5568, 1819042143) + w29_test_cap_r_k_put_u32_le(p, 5572, 1684371311) + w29_test_cap_r_k_put_u32_le(p, 5576, 1802401119) + w29_test_cap_r_k_put_u32_le(p, 5580, 1853321070) + w29_test_cap_r_k_put_u32_le(p, 5584, 1885430623) + w29_test_cap_r_k_put_u32_le(p, 5588, 641605666) + w29_test_cap_r_k_put_u32_le(p, 5592, 1696611122) + w29_test_cap_r_k_put_u32_le(p, 5596, 544500088) + w29_test_cap_r_k_put_u32_le(p, 5600, 1768294961) + w29_test_cap_r_k_put_u32_le(p, 5604, 1751344394) + w29_test_cap_r_k_put_u32_le(p, 5608, 1193418863) + w29_test_cap_r_k_put_u32_le(p, 5612, 1094934355) + w29_test_cap_r_k_put_u32_le(p, 5616, 1431461712) + w29_test_cap_r_k_put_u32_le(p, 5620, 1296651342) + w29_test_cap_r_k_put_u32_le(p, 5624, 1430675269) + w29_test_cap_r_k_put_u32_le(p, 5628, 1346194508);
effect(mmap) fn init_w_88(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5632, 542331713) + w29_test_cap_r_k_put_u32_le(p, 5636, 1869768058) + w29_test_cap_r_k_put_u32_le(p, 5640, 1651076191) + w29_test_cap_r_k_put_u32_le(p, 5644, 540097891) + w29_test_cap_r_k_put_u32_le(p, 5648, 1031038308) + w29_test_cap_r_k_put_u32_le(p, 5652, 1818566705) + w29_test_cap_r_k_put_u32_le(p, 5656, 2036490086) + w29_test_cap_r_k_put_u32_le(p, 5660, 1030972788) + w29_test_cap_r_k_put_u32_le(p, 5664, 1179403556) + w29_test_cap_r_k_put_u32_le(p, 5668, 1415135839) + w29_test_cap_r_k_put_u32_le(p, 5672, 1931498309) + w29_test_cap_r_k_put_u32_le(p, 5676, 1835362403) + w29_test_cap_r_k_put_u32_le(p, 5680, 540097889) + w29_test_cap_r_k_put_u32_le(p, 5684, 1701209701) + w29_test_cap_r_k_put_u32_le(p, 5688, 1667200099) + w29_test_cap_r_k_put_u32_le(p, 5692, 1801676136);
effect(mmap) fn init_w_89(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5696, 1396789309) + w29_test_cap_r_k_put_u32_le(p, 5700, 1869881427) + w29_test_cap_r_k_put_u32_le(p, 5704, 1601070443) + w29_test_cap_r_k_put_u32_le(p, 5708, 1920229741) + w29_test_cap_r_k_put_u32_le(p, 5712, 826112105) + w29_test_cap_r_k_put_u32_le(p, 5716, 808529712) + w29_test_cap_r_k_put_u32_le(p, 5720, 1919253024) + w29_test_cap_r_k_put_u32_le(p, 5724, 1869504367) + w29_test_cap_r_k_put_u32_le(p, 5728, 826107236) + w29_test_cap_r_k_put_u32_le(p, 5732, 1191184930) + w29_test_cap_r_k_put_u32_le(p, 5736, 1094934355) + w29_test_cap_r_k_put_u32_le(p, 5740, 1431461712) + w29_test_cap_r_k_put_u32_le(p, 5744, 1296651342) + w29_test_cap_r_k_put_u32_le(p, 5748, 1430675269) + w29_test_cap_r_k_put_u32_le(p, 5752, 1346194508) + w29_test_cap_r_k_put_u32_le(p, 5756, 5460801);
effect(mmap) fn init_w_90(p:int) -> int = w29_test_cap_r_k_put_u32_le(p, 5760, 1130320711) + w29_test_cap_r_k_put_u32_le(p, 5764, 1381978177) + w29_test_cap_r_k_put_u32_le(p, 5768, 1230261845) + w29_test_cap_r_k_put_u32_le(p, 5772, 1180648781) + w29_test_cap_r_k_put_u32_le(p, 5776, 1028410453) + w29_test_cap_r_k_put_u32_le(p, 5780, 1279869254) + w29_test_cap_r_k_put_u32_le(p, 5784, 10);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p);
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p);
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
/// Run full cap runtime suite.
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
  let uc = w29_test_cap_r_k_put_u64_le(ctx, 0, pool) + w29_test_cap_r_k_put_u64_le(ctx, 8, st) + w29_test_cap_r_k_put_u64_le(ctx, 16, pfd) + w29_test_cap_r_k_put_u64_le(ctx, 24, wstat) + w29_test_cap_r_k_put_u64_le(ctx, 32, argv) + w29_test_cap_r_k_put_u64_le(ctx, 40, envp) + w29_test_cap_r_k_put_u64_le(ctx, 48, out_b) + w29_test_cap_r_k_put_u64_le(ctx, 56, 65536) in
  let ue = w29_test_cap_r_k_put_u64_le(envp, 0, pool + 13) + w29_test_cap_r_k_put_u64_le(envp, 8, 0) in
  let rc = run_sh(ctx + (uc + ue) * 0, pool + 79) in
  let ok = has_tok(ctx, pool + 5735, 24) in
  let nout = w29_test_cap_r_k_get_u64_le(ctx, 96) in
  rc != 0 || ok < 0 ? fail_msg(pool + 5760 + (rc + ok + nout) * 0, 1) :
  let w = sys_write(1, out_b + (rc + ok) * 0, nout) in
  sys_exit(0 + w * 0);
