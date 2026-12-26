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
fn w29_rebuild_ke_k_put_u32_le(b:int, o:int, v:int) -> int =
  let _0 = ksb(b, o, v & 255) in
  let _1 = ksb(b, o + 1, (v >> 8) & 255) in
  let _2 = ksb(b, o + 2, (v >> 16) & 255) in
  let _3 = ksb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
/// Read u32 LE.
fn w29_rebuild_ke_k_get_u32_le(b:int, o:int) -> int =
  kb(b, o) | (kb(b, o + 1) << 8) | (kb(b, o + 2) << 16) | (kb(b, o + 3) << 24);

effect(mmap)
/// Write u64 LE.
fn w29_rebuild_ke_k_put_u64_le(b:int, o:int, v:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u32_le(b, o, v & 4294967295) in
  let _1 = w29_rebuild_ke_k_put_u32_le(b, o + 4, (v >> 32) & 4294967295) in
  (_0 + _1) & 0;

effect(mmap)
/// Read u64 LE.
fn w29_rebuild_ke_k_get_u64_le(b:int, o:int) -> int =
  w29_rebuild_ke_k_get_u32_le(b, o) | (w29_rebuild_ke_k_get_u32_le(b, o + 4) << 32);

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---
effect(mmap)
/// Init linear arena.
fn w29_rebuild_ke_arena_init(base:int, cap:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u64_le(base, 0, cap) in
  let _1 = w29_rebuild_ke_k_put_u64_le(base, 8, 32) in
  let _2 = w29_rebuild_ke_k_put_u64_le(base, 16, 0) in
  let _3 = w29_rebuild_ke_k_put_u64_le(base, 24, 32) in
  base + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn arena_cap(a:int) -> int = a <= 0 ? 0 : w29_rebuild_ke_k_get_u64_le(a, 0);
effect(mmap) fn arena_used(a:int) -> int = a <= 0 ? 0 : w29_rebuild_ke_k_get_u64_le(a, 8);
effect(mmap) fn arena_allocs(a:int) -> int = a <= 0 ? 0 : w29_rebuild_ke_k_get_u64_le(a, 16);
effect(mmap) fn arena_hwm(a:int) -> int = a <= 0 ? 0 : w29_rebuild_ke_k_get_u64_le(a, 24);

effect(mmap)
/// Alloc aligned bytes.
fn w29_rebuild_ke_arena_alloc(a:int, sz:int) -> int =
  a <= 0 || sz <= 0 ? 0 :
  let cap = w29_rebuild_ke_k_get_u64_le(a, 0) in
  let cur = w29_rebuild_ke_k_get_u64_le(a, 8) in
  let aligned = (sz + 7) & (0 - 8) in
  let next = cur + aligned in
  next > cap || next < cur ? 0 :
  let _u = w29_rebuild_ke_k_put_u64_le(a, 8, next) in
  let cnt = w29_rebuild_ke_k_get_u64_le(a, 16) in
  let _c = w29_rebuild_ke_k_put_u64_le(a, 16, cnt + 1 + (_u & 0)) in
  let hwm = w29_rebuild_ke_k_get_u64_le(a, 24) in
  let _h = next > hwm ? w29_rebuild_ke_k_put_u64_le(a, 24, next + (_c & 0)) : (_c & 0) in
  a + cur + (_h & 0);

effect(mmap)
/// Reset arena cursor.
fn w29_rebuild_ke_arena_reset(a:int) -> int = a <= 0 ? 0 : w29_rebuild_ke_k_put_u64_le(a, 8, 32);

effect(mmap)
/// Copy bytes to arena.
fn w29_rebuild_ke_arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : n + w29_rebuild_ke_k_memcpy(dst, 0, src, 0, n);

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---
effect(mmap)
/// Pack slice descriptor.
fn w29_rebuild_ke_slice_make(out:int, ptr:int, len:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u64_le(out, 0, ptr) in
  let _1 = w29_rebuild_ke_k_put_u64_le(out, 8, len) in
  out + ((_0 + _1) & 0);

effect(mmap) fn slice_ptr(s:int) -> int = w29_rebuild_ke_k_get_u64_le(s, 0);
effect(mmap) fn slice_len(s:int) -> int = w29_rebuild_ke_k_get_u64_le(s, 8);

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---
effect(mmap)
/// Memset step.
fn w29_rebuild_ke_k_memset_s(dst:int, i:int, val:int) -> int =
  let _w = ksb(dst, i, val) in dst + (_w & 0);

effect(mmap)
/// Fill byte range.
fn w29_rebuild_ke_k_memset(dst:int, off:int, val:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(w29_rebuild_ke_k_memset_s, n, dst + off, val) & 0);

effect(mmap)
/// Memcpy step.
fn w29_rebuild_ke_k_memcpy_s(dst:int, i:int, src:int) -> int =
  let _w = ksb(dst, i, kb(src, i)) in dst + (_w & 0);

effect(mmap)
/// Copy byte range.
fn w29_rebuild_ke_k_memcpy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(w29_rebuild_ke_k_memcpy_s, n, dst + doff, src + soff) & 0);

effect(mmap)
/// Memeq step.
fn w29_rebuild_ke_k_memeq_s(a:int, i:int, scr:int) -> int =
  let b = w29_rebuild_ke_k_get_u64_le(scr, 8) in
  let _u = kb(a, i) != kb(b, i) ? w29_rebuild_ke_k_put_u32_le(scr, 0, 0) : 0 in
  a + (_u & 0);

effect(mmap)
/// Compare byte ranges.
fn w29_rebuild_ke_k_memeq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u32_le(scr, 0, 1) in
  let _1 = w29_rebuild_ke_k_put_u64_le(scr, 8, b + boff) in
  let _it = n > 0 ? iterate(w29_rebuild_ke_k_memeq_s, n, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  w29_rebuild_ke_k_get_u32_le(scr, 0 + (_it & 0));

effect(mmap)
/// Compare slices.
fn w29_rebuild_ke_slice_eq(a:int, b:int, scr:int) -> int =
  let la = slice_len(a) in
  la != slice_len(b) ? 0 :
  w29_rebuild_ke_k_memeq(slice_ptr(a), 0, slice_ptr(b), 0, la, scr);

effect(mmap)
/// Scan C-string step.
fn w29_rebuild_ke_k_cstr_len_s(buf:int, i:int, scr:int) -> int =
  let _u = w29_rebuild_ke_k_get_u32_le(scr, 0) == 1 ? 0 :
    kb(buf, i) == 0 ? w29_rebuild_ke_k_put_u32_le(scr, 0, 1) :
    w29_rebuild_ke_k_put_u32_le(scr, 4, w29_rebuild_ke_k_get_u32_le(scr, 4) + 1) in
  buf + (_u & 0);

effect(mmap)
/// Return C-string length.
fn w29_rebuild_ke_k_cstr_len(buf:int, off:int, maxn:int, scr:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u32_le(scr, 0, 0) in
  let _1 = w29_rebuild_ke_k_put_u32_le(scr, 4, 0) in
  let _it = maxn > 0 ? iterate(w29_rebuild_ke_k_cstr_len_s, maxn, buf + off, scr + ((_0 + _1) & 0)) : 0 in
  w29_rebuild_ke_k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
/// Compare C-string step.
fn w29_rebuild_ke_k_cstr_eq_s(a:int, i:int, scr:int) -> int =
  let _u = w29_rebuild_ke_k_get_u32_le(scr, 0) != 0 ? 0 :
    let b = w29_rebuild_ke_k_get_u64_le(scr, 8) in
    let ca = kb(a, i) in
    let cb = kb(b, i) in
    ca != cb ? w29_rebuild_ke_k_put_u32_le(scr, 0, 2) :
    ca == 0 ? w29_rebuild_ke_k_put_u32_le(scr, 0, 1) : 0 in
  a + (_u & 0);

effect(mmap)
/// Compare C-strings.
fn w29_rebuild_ke_k_cstr_eq(a:int, aoff:int, b:int, boff:int, maxn:int, scr:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u32_le(scr, 0, 0) in
  let _1 = w29_rebuild_ke_k_put_u64_le(scr, 8, b + boff) in
  let _it = maxn > 0 ? iterate(w29_rebuild_ke_k_cstr_eq_s, maxn, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  w29_rebuild_ke_k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 1 : 0;

effect(mmap)
/// Copy C-string step.
fn w29_rebuild_ke_k_put_cstr_s(dst:int, i:int, scr:int) -> int =
  let _u = w29_rebuild_ke_k_get_u32_le(scr, 0) == 1 ? 0 :
    let src = w29_rebuild_ke_k_get_u64_le(scr, 8) in
    let c = kb(src, i) in
    c == 0 ? w29_rebuild_ke_k_put_u32_le(scr, 0, 1) :
    let _w = ksb(dst, i, c) in
    w29_rebuild_ke_k_put_u32_le(scr, 4, i + 1 + (_w & 0)) in
  dst + (_u & 0);

effect(mmap)
/// Copy C-string.
fn w29_rebuild_ke_k_put_cstr(dst:int, off:int, src:int, soff:int, scr:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u32_le(scr, 0, 0) in
  let _1 = w29_rebuild_ke_k_put_u32_le(scr, 4, 0) in
  let _2 = w29_rebuild_ke_k_put_u64_le(scr, 8, src + soff) in
  let _it = iterate(w29_rebuild_ke_k_put_cstr_s, 4096, dst + off, scr + ((_0 + _1 + _2) & 0)) in
  off + w29_rebuild_ke_k_get_u32_le(scr, 4 + (_it & 0));

effect(mmap)
/// Reverse decimal digit.
fn w29_rebuild_ke_k_put_dec_rev_s(scr:int, i:int, unused:int) -> int =
  let v = w29_rebuild_ke_k_get_u64_le(scr, 0) in
  let cnt = w29_rebuild_ke_k_get_u32_le(scr, 8) in
  let _u = v == 0 && cnt > 0 ? 0 :
    let d = v % 10 in
    let _w = ksb(scr, 12 + cnt, 48 + d) in
    let _v = w29_rebuild_ke_k_put_u64_le(scr, 0, v / 10) in
    w29_rebuild_ke_k_put_u32_le(scr, 8, cnt + 1 + ((_w + _v) & 0)) in
  scr + (_u & 0);

effect(mmap)
/// Copy decimal digits.
fn w29_rebuild_ke_k_put_dec_copy_s(dst:int, i:int, scr:int) -> int =
  let cnt = w29_rebuild_ke_k_get_u32_le(scr, 8) in
  let _w = ksb(dst, i, kb(scr, 12 + cnt - 1 - i)) in
  dst + (_w & 0);

effect(mmap)
/// Format signed i64.
fn w29_rebuild_ke_k_put_i64(buf:int, off:int, v:int, scr:int) -> int =
  let neg = v < 0 ? 1 : 0 in
  let av = v < 0 ? (0 - v) : v in
  let o0 = neg == 1 ? (let _m = ksb(buf, off, 45) in off + 1 + (_m & 0)) : off in
  let _0 = w29_rebuild_ke_k_put_u64_le(scr, 0, av) in
  let _1 = w29_rebuild_ke_k_put_u32_le(scr, 8, 0) in
  let _r = iterate(w29_rebuild_ke_k_put_dec_rev_s, 20, scr + ((_0 + _1) & 0), 0) in
  let cnt = w29_rebuild_ke_k_get_u32_le(scr, 8 + (_r & 0)) in
  let _c = iterate(w29_rebuild_ke_k_put_dec_copy_s, cnt, buf + o0, scr) in
  o0 + cnt + (_c & 0);

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)
effect(mmap)
/// Parse i64 digit.
fn w29_rebuild_ke_k_parse_i64_s(buf:int, i:int, scr:int) -> int =
  let _u = w29_rebuild_ke_k_get_u32_le(scr, 12) == 1 ? 0 :
    let c = kb(buf, i) in
    c >= 48 && c <= 57 ?
      let acc = w29_rebuild_ke_k_get_u64_le(scr, 0) in
      let _a = w29_rebuild_ke_k_put_u64_le(scr, 0, acc * 10 + (c - 48)) in
      w29_rebuild_ke_k_put_u32_le(scr, 8, 1 + (_a & 0)) :
      w29_rebuild_ke_k_put_u32_le(scr, 12, 1) in
  buf + (_u & 0);

effect(mmap)
/// Parse signed i64.
fn w29_rebuild_ke_k_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  let neg = kb(buf, off) == 45 ? 1 : 0 in
  let o0 = neg == 1 ? off + 1 : off in
  let _0 = w29_rebuild_ke_k_put_u64_le(scr, 0, 0) in
  let _1 = w29_rebuild_ke_k_put_u32_le(scr, 8, 0) in
  let _2 = w29_rebuild_ke_k_put_u32_le(scr, 12, 0) in
  let _it = maxn > 0 ? iterate(w29_rebuild_ke_k_parse_i64_s, maxn, buf + o0, scr + ((_0 + _1 + _2) & 0)) : 0 in
  w29_rebuild_ke_k_get_u32_le(scr, 8 + (_it & 0)) == 1 ?
    (neg == 1 ? (0 - w29_rebuild_ke_k_get_u64_le(scr, 0)) : w29_rebuild_ke_k_get_u64_le(scr, 0)) : 0;

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---
effect(mmap)
/// Init string builder.
fn w29_rebuild_ke_sb_init(sb:int, buf:int, cap:int) -> int =
  let _0 = w29_rebuild_ke_k_put_u64_le(sb, 0, buf) in
  let _1 = w29_rebuild_ke_k_put_u64_le(sb, 8, 0) in
  let _2 = w29_rebuild_ke_k_put_u64_le(sb, 16, cap) in
  sb + ((_0 + _1 + _2) & 0);

effect(mmap) fn sb_ptr(sb:int) -> int = w29_rebuild_ke_k_get_u64_le(sb, 0);
effect(mmap) fn sb_len(sb:int) -> int = w29_rebuild_ke_k_get_u64_le(sb, 8);
effect(mmap) fn sb_cap(sb:int) -> int = w29_rebuild_ke_k_get_u64_le(sb, 16);

effect(mmap)
/// Append byte.
fn w29_rebuild_ke_sb_push_byte(sb:int, c:int) -> int =
  let ln = sb_len(sb) in
  ln >= sb_cap(sb) ? (0 - 1) :
  let _w = ksb(sb_ptr(sb), ln, c) in
  w29_rebuild_ke_k_put_u64_le(sb, 8, ln + 1 + (_w & 0));

effect(mmap)
/// Append slice.
fn w29_rebuild_ke_sb_push_slice(sb:int, ptr:int, n:int) -> int =
  let ln = sb_len(sb) in
  ln + n > sb_cap(sb) ? (0 - 1) :
  let _c = w29_rebuild_ke_k_memcpy(sb_ptr(sb), ln, ptr, 0, n) in
  w29_rebuild_ke_k_put_u64_le(sb, 8, ln + n + (_c & 0));

effect(mmap)
/// Append C-string.
fn w29_rebuild_ke_sb_push_cstr(sb:int, src:int, scr:int) -> int =
  let n = w29_rebuild_ke_k_cstr_len(src, 0, 4096, scr) in
  w29_rebuild_ke_sb_push_slice(sb, src, n);

effect(mmap)
/// Append i64 decimal.
fn w29_rebuild_ke_sb_push_i64(sb:int, v:int, scr:int) -> int =
  let ln = sb_len(sb) in
  ln + 24 > sb_cap(sb) ? (0 - 1) :
  let e = w29_rebuild_ke_k_put_i64(sb_ptr(sb), ln, v, scr) in
  w29_rebuild_ke_k_put_u64_le(sb, 8, e);

effect(mmap)
/// NUL-terminate builder.
fn w29_rebuild_ke_sb_finish_cstr(sb:int) -> int =
  let ln = sb_len(sb) in
  let _z = ln < sb_cap(sb) ? ksb(sb_ptr(sb), ln, 0) : 0 in
  sb_ptr(sb) + (_z & 0);

// --- write_all_fd ---
effect(write,mmap)
/// Write chunk step.
fn w29_rebuild_ke_k_write_all_s(buf:int, i:int, scr:int) -> int =
  let err = w29_rebuild_ke_k_get_u32_le(scr, 8) in
  let rem = w29_rebuild_ke_k_get_u32_le(scr, 4) in
  let _u = err != 0 || rem == 0 ? 0 :
    let w = k_fx_write(w29_rebuild_ke_k_get_u32_le(scr, 12), buf + w29_rebuild_ke_k_get_u32_le(scr, 0), rem) in
    w <= 0 ? w29_rebuild_ke_k_put_u32_le(scr, 8, 1) :
    let _o = w29_rebuild_ke_k_put_u32_le(scr, 0, w29_rebuild_ke_k_get_u32_le(scr, 0) + w) in
    w29_rebuild_ke_k_put_u32_le(scr, 4, rem - w + (_o & 0)) in
  buf + (_u & 0);

effect(write,mmap)
/// Write all bytes to fd.
fn w29_rebuild_ke_k_write_all_fd(fd:int, buf:int, off:int, n:int, scr:int) -> int =
  n <= 0 ? 0 :
  let _0 = w29_rebuild_ke_k_put_u32_le(scr, 0, off) in
  let _1 = w29_rebuild_ke_k_put_u32_le(scr, 4, n) in
  let _2 = w29_rebuild_ke_k_put_u32_le(scr, 8, 0) in
  let _3 = w29_rebuild_ke_k_put_u32_le(scr, 12, fd) in
  let _it = iterate(w29_rebuild_ke_k_write_all_s, 64, buf, scr + ((_0 + _1 + _2 + _3) & 0)) in
  let err = w29_rebuild_ke_k_get_u32_le(scr, 8 + (_it & 0)) in
  let rem = w29_rebuild_ke_k_get_u32_le(scr, 4 + (_it & 0)) in
  err == 0 && rem == 0 ? 0 : (0 - 1);

effect(write,mmap)
/// Write buffer to stdout.
fn w29_rebuild_ke_k_print_buf(buf:int, len:int, scr:int) -> int = w29_rebuild_ke_k_write_all_fd(1, buf, 0, len, scr);

// --- Ergonomic ASCII & path builders (zero-libc) ---
effect(mmap)
/// Write 2 literal bytes.
fn w29_rebuild_ke_k_p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b + (_0 & 0), o + 1, c1) in
  o + 2 + (_1 & 0);

effect(mmap)
/// Write 4 literal bytes.
fn w29_rebuild_ke_k_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  w29_rebuild_ke_k_p2(b, w29_rebuild_ke_k_p2(b, o, c0, c1), c2, c3);

effect(mmap)
/// Write 8 literal bytes.
fn w29_rebuild_ke_k_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w29_rebuild_ke_k_p4(b, w29_rebuild_ke_k_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
/// Write NUL byte.
fn w29_rebuild_ke_k_pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
/// Join two path parts.
fn w29_rebuild_ke_k_path_join(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = w29_rebuild_ke_k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = w29_rebuild_ke_k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---
effect(mmap)
/// Free bytes in arena.
fn w29_rebuild_ke_arena_remaining(a:int) -> int =
  a <= 0 ? 0 :
  let cap = w29_rebuild_ke_k_get_u64_le(a, 0) in
  let cur = w29_rebuild_ke_k_get_u64_le(a, 8) in
  cur >= cap ? 0 : (cap - cur);

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
effect(mmap)
/// Alloc arena slice.
fn w29_rebuild_ke_arena_alloc_slice(a:int, out_hdr:int, sz:int) -> int =
  (out_hdr <= 0 || sz <= 0) ? 401 :
  (a <= 0) ? 402 :
  let p = w29_rebuild_ke_arena_alloc(a, sz) in
  p <= 0 ? 402 :
  let _w = w29_rebuild_ke_slice_make(out_hdr, p, sz) in
  (_w & 0);
// gs-rebuild-kernels.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 7).
// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn copy_arg_step(acc:int, i:int, st:int) -> int =
  let argc = w29_rebuild_ke_k_get_u64_le(st, 0) in
  let argv = w29_rebuild_ke_k_get_u64_le(st, 8) in
  let ai = i + 1 in
  ai >= argc ? acc :
  let p = cli_argv_ptr(ai) in
  let u = w29_rebuild_ke_k_put_u64_le(argv, (i + 4) * 8, p) in
  (acc + 1) + u * 0;

effect(mmap) fn init_w_0(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 0, 1852400175) + w29_rebuild_ke_k_put_u32_le(p, 4, 1935761967) + w29_rebuild_ke_k_put_u32_le(p, 8, 1663893608) + w29_rebuild_ke_k_put_u32_le(p, 12, 1342201600) + w29_rebuild_ke_k_put_u32_le(p, 16, 1028150337) + w29_rebuild_ke_k_put_u32_le(p, 20, 1920169263) + w29_rebuild_ke_k_put_u32_le(p, 24, 1668246575) + w29_rebuild_ke_k_put_u32_le(p, 28, 1932487777) + w29_rebuild_ke_k_put_u32_le(p, 32, 980314466) + w29_rebuild_ke_k_put_u32_le(p, 36, 1920169263) + w29_rebuild_ke_k_put_u32_le(p, 40, 1668246575) + w29_rebuild_ke_k_put_u32_le(p, 44, 1647275105) + w29_rebuild_ke_k_put_u32_le(p, 48, 792358505) + w29_rebuild_ke_k_put_u32_le(p, 52, 796029813) + w29_rebuild_ke_k_put_u32_le(p, 56, 1852400243) + w29_rebuild_ke_k_put_u32_le(p, 60, 1937059642);
effect(mmap) fn init_w_1(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 64, 1768042354) + w29_rebuild_ke_k_put_u32_le(p, 68, 1932474990) + w29_rebuild_ke_k_put_u32_le(p, 72, 980314466) + w29_rebuild_ke_k_put_u32_le(p, 76, 1852400175) + w29_rebuild_ke_k_put_u32_le(p, 80, 1330598400) + w29_rebuild_ke_k_put_u32_le(p, 84, 1932475732) + w29_rebuild_ke_k_put_u32_le(p, 88, 1882158706) + w29_rebuild_ke_k_put_u32_le(p, 92, 1701474162) + w29_rebuild_ke_k_put_u32_le(p, 96, 796095587) + w29_rebuild_ke_k_put_u32_le(p, 100, 1663923047) + w29_rebuild_ke_k_put_u32_le(p, 104, 6644847) + w29_rebuild_ke_k_put_u32_le(p, 108, 1330660690) + w29_rebuild_ke_k_put_u32_le(p, 112, 1330598495) + w29_rebuild_ke_k_put_u32_le(p, 116, 1932475732) + w29_rebuild_ke_k_put_u32_le(p, 120, 1882158706) + w29_rebuild_ke_k_put_u32_le(p, 124, 1701474162);
effect(mmap) fn init_w_2(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 128, 796095587) + w29_rebuild_ke_k_put_u32_le(p, 132, 1663923047) + w29_rebuild_ke_k_put_u32_le(p, 136, 6644847) + w29_rebuild_ke_k_put_u32_le(p, 140, 1915581287) + w29_rebuild_ke_k_put_u32_le(p, 144, 1769300581) + w29_rebuild_ke_k_put_u32_le(p, 148, 1798136940) + w29_rebuild_ke_k_put_u32_le(p, 152, 1701737061) + w29_rebuild_ke_k_put_u32_le(p, 156, 1932424044) + w29_rebuild_ke_k_put_u32_le(p, 160, 1043144808) + w29_rebuild_ke_k_put_u32_le(p, 164, 1920299040) + w29_rebuild_ke_k_put_u32_le(p, 168, 1397173605) + w29_rebuild_ke_k_put_u32_le(p, 172, 1919253024) + w29_rebuild_ke_k_put_u32_le(p, 176, 1768697199) + w29_rebuild_ke_k_put_u32_le(p, 180, 1126196066) + w29_rebuild_ke_k_put_u32_le(p, 184, 587221324) + w29_rebuild_ke_k_put_u32_le(p, 188, 1768042273);
effect(mmap) fn init_w_3(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 192, 1752379246) + w29_rebuild_ke_k_put_u32_le(p, 196, 1344283402) + w29_rebuild_ke_k_put_u32_le(p, 200, 761623157) + w29_rebuild_ke_k_put_u32_le(p, 204, 1230196560) + w29_rebuild_ke_k_put_u32_le(p, 208, 1701060696) + w29_rebuild_ke_k_put_u32_le(p, 212, 1836213620) + w29_rebuild_ke_k_put_u32_le(p, 216, 1936289385) + w29_rebuild_ke_k_put_u32_le(p, 220, 543385972) + w29_rebuild_ke_k_put_u32_le(p, 224, 1969382770) + w29_rebuild_ke_k_put_u32_le(p, 228, 543452265) + w29_rebuild_ke_k_put_u32_le(p, 232, 1213407270) + w29_rebuild_ke_k_put_u32_le(p, 236, 909455937) + w29_rebuild_ke_k_put_u32_le(p, 240, 1397577043) + w29_rebuild_ke_k_put_u32_le(p, 244, 1853453088) + w29_rebuild_ke_k_put_u32_le(p, 248, 1768956003) + w29_rebuild_ke_k_put_u32_le(p, 252, 1768711536);
effect(mmap) fn init_w_4(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 256, 1713399150) + w29_rebuild_ke_k_put_u32_le(p, 260, 1629516399) + w29_rebuild_ke_k_put_u32_le(p, 264, 587885676) + w29_rebuild_ke_k_put_u32_le(p, 268, 1768444704) + w29_rebuild_ke_k_put_u32_le(p, 272, 589329510) + w29_rebuild_ke_k_put_u32_le(p, 276, 908274993) + w29_rebuild_ke_k_put_u32_le(p, 280, 1919253024) + w29_rebuild_ke_k_put_u32_le(p, 284, 1768697199) + w29_rebuild_ke_k_put_u32_le(p, 288, 1797284706) + w29_rebuild_ke_k_put_u32_le(p, 292, 1701737061) + w29_rebuild_ke_k_put_u32_le(p, 296, 1279598700) + w29_rebuild_ke_k_put_u32_le(p, 300, 540292678) + w29_rebuild_ke_k_put_u32_le(p, 304, 1634625890) + w29_rebuild_ke_k_put_u32_le(p, 308, 1936025970) + w29_rebuild_ke_k_put_u32_le(p, 312, 1684960544) + w29_rebuild_ke_k_put_u32_le(p, 316, 1948283493);
effect(mmap) fn init_w_5(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 320, 1936486255) + w29_rebuild_ke_k_put_u32_le(p, 324, 762537775) + w29_rebuild_ke_k_put_u32_le(p, 328, 587869738) + w29_rebuild_ke_k_put_u32_le(p, 332, 1428169482) + w29_rebuild_ke_k_put_u32_le(p, 336, 1701273971) + w29_rebuild_ke_k_put_u32_le(p, 340, 539167290) + w29_rebuild_ke_k_put_u32_le(p, 344, 1668489248) + w29_rebuild_ke_k_put_u32_le(p, 348, 1953524082) + w29_rebuild_ke_k_put_u32_le(p, 352, 1936142195) + w29_rebuild_ke_k_put_u32_le(p, 356, 1650815533) + w29_rebuild_ke_k_put_u32_le(p, 360, 1684826485) + w29_rebuild_ke_k_put_u32_le(p, 364, 1919249197) + w29_rebuild_ke_k_put_u32_le(p, 368, 1936483694) + w29_rebuild_ke_k_put_u32_le(p, 372, 543716142) + w29_rebuild_ke_k_put_u32_le(p, 376, 1663905115) + w29_rebuild_ke_k_put_u32_le(p, 380, 1801676136);
effect(mmap) fn init_w_6(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 384, 757103648) + w29_rebuild_ke_k_put_u32_le(p, 388, 1886413101) + w29_rebuild_ke_k_put_u32_le(p, 392, 173898092) + w29_rebuild_ke_k_put_u32_le(p, 396, 539167267) + w29_rebuild_ke_k_put_u32_le(p, 400, 1751330093) + w29_rebuild_ke_k_put_u32_le(p, 404, 543908709) + w29_rebuild_ke_k_put_u32_le(p, 408, 1717920808) + w29_rebuild_ke_k_put_u32_le(p, 412, 1953264993) + w29_rebuild_ke_k_put_u32_le(p, 416, 1914714665) + w29_rebuild_ke_k_put_u32_le(p, 420, 1769300581) + w29_rebuild_ke_k_put_u32_le(p, 424, 1696621676) + w29_rebuild_ke_k_put_u32_le(p, 428, 543712097) + w29_rebuild_ke_k_put_u32_le(p, 432, 544433966) + w29_rebuild_ke_k_put_u32_le(p, 436, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 440, 840985701) + w29_rebuild_ke_k_put_u32_le(p, 444, 1629498488);
effect(mmap) fn init_w_7(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 448, 1919251315) + w29_rebuild_ke_k_put_u32_le(p, 452, 1701060724) + w29_rebuild_ke_k_put_u32_le(p, 456, 741424500) + w29_rebuild_ke_k_put_u32_le(p, 460, 1919253024) + w29_rebuild_ke_k_put_u32_le(p, 464, 1768709999) + w29_rebuild_ke_k_put_u32_le(p, 468, 826106722) + w29_rebuild_ke_k_put_u32_le(p, 472, 539167276) + w29_rebuild_ke_k_put_u32_le(p, 476, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 480, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 484, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 488, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 492, 1663049760) + w29_rebuild_ke_k_put_u32_le(p, 496, 1768779119) + w29_rebuild_ke_k_put_u32_le(p, 500, 1684370548) + w29_rebuild_ke_k_put_u32_le(p, 504, 1179403552) + w29_rebuild_ke_k_put_u32_le(p, 508, 1918988320);
effect(mmap) fn init_w_8(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 512, 544830569) + w29_rebuild_ke_k_put_u32_le(p, 516, 1769104424) + w29_rebuild_ke_k_put_u32_le(p, 520, 809333862) + w29_rebuild_ke_k_put_u32_le(p, 524, 1629498409) + w29_rebuild_ke_k_put_u32_le(p, 528, 1394631790) + w29_rebuild_ke_k_put_u32_le(p, 532, 892485960) + w29_rebuild_ke_k_put_u32_le(p, 536, 1297437494) + w29_rebuild_ke_k_put_u32_le(p, 540, 1263476819) + w29_rebuild_ke_k_put_u32_le(p, 544, 539167278) + w29_rebuild_ke_k_put_u32_le(p, 548, 1885416749) + w29_rebuild_ke_k_put_u32_le(p, 552, 544828528) + w29_rebuild_ke_k_put_u32_le(p, 556, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 560, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 564, 1914714656) + w29_rebuild_ke_k_put_u32_le(p, 568, 1769300581) + w29_rebuild_ke_k_put_u32_le(p, 572, 1696621676);
effect(mmap) fn init_w_9(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 576, 543712097) + w29_rebuild_ke_k_put_u32_le(p, 580, 544433966) + w29_rebuild_ke_k_put_u32_le(p, 584, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 588, 840985701) + w29_rebuild_ke_k_put_u32_le(p, 592, 1965042808) + w29_rebuild_ke_k_put_u32_le(p, 596, 1952539760) + w29_rebuild_ke_k_put_u32_le(p, 600, 1851859045) + w29_rebuild_ke_k_put_u32_le(p, 604, 1919164537) + w29_rebuild_ke_k_put_u32_le(p, 608, 1702127209) + w29_rebuild_ke_k_put_u32_le(p, 612, 1279598692) + w29_rebuild_ke_k_put_u32_le(p, 616, 587869254) + w29_rebuild_ke_k_put_u32_le(p, 620, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 624, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 628, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 632, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 636, 538976288);
effect(mmap) fn init_w_10(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 640, 1919313266) + w29_rebuild_ke_k_put_u32_le(p, 644, 543716197) + w29_rebuild_ke_k_put_u32_le(p, 648, 1819242356) + w29_rebuild_ke_k_put_u32_le(p, 652, 1936142195) + w29_rebuild_ke_k_put_u32_le(p, 656, 1836675885) + w29_rebuild_ke_k_put_u32_le(p, 660, 762081122) + w29_rebuild_ke_k_put_u32_le(p, 664, 1919906931) + w29_rebuild_ke_k_put_u32_le(p, 668, 1981820773) + w29_rebuild_ke_k_put_u32_le(p, 672, 1646289257) + w29_rebuild_ke_k_put_u32_le(p, 676, 1684826485) + w29_rebuild_ke_k_put_u32_le(p, 680, 543716142) + w29_rebuild_ke_k_put_u32_le(p, 684, 1847617129) + w29_rebuild_ke_k_put_u32_le(p, 688, 1701078373) + w29_rebuild_ke_k_put_u32_le(p, 692, 587869284) + w29_rebuild_ke_k_put_u32_le(p, 696, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 700, 538976288);
effect(mmap) fn init_w_11(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 704, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 708, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 712, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 716, 543452769) + w29_rebuild_ke_k_put_u32_le(p, 720, 1702061426) + w29_rebuild_ke_k_put_u32_le(p, 724, 1394633825) + w29_rebuild_ke_k_put_u32_le(p, 728, 892485960) + w29_rebuild_ke_k_put_u32_le(p, 732, 1297437494) + w29_rebuild_ke_k_put_u32_le(p, 736, 1852383315) + w29_rebuild_ke_k_put_u32_le(p, 740, 1667327264) + w29_rebuild_ke_k_put_u32_le(p, 744, 1886724200) + w29_rebuild_ke_k_put_u32_le(p, 748, 1702125924) + w29_rebuild_ke_k_put_u32_le(p, 752, 1869881444) + w29_rebuild_ke_k_put_u32_le(p, 756, 796093551) + w29_rebuild_ke_k_put_u32_le(p, 760, 707621735) + w29_rebuild_ke_k_put_u32_le(p, 764, 1919509536);
effect(mmap) fn init_w_12(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 768, 170068526) + w29_rebuild_ke_k_put_u32_le(p, 772, 1700405283) + w29_rebuild_ke_k_put_u32_le(p, 776, 1847619442) + w29_rebuild_ke_k_put_u32_le(p, 780, 795173999) + w29_rebuild_ke_k_put_u32_le(p, 784, 1752463728) + w29_rebuild_ke_k_put_u32_le(p, 788, 1630498415) + w29_rebuild_ke_k_put_u32_le(p, 792, 1882155895) + w29_rebuild_ke_k_put_u32_le(p, 796, 543978085) + w29_rebuild_ke_k_put_u32_le(p, 800, 1701864804) + w29_rebuild_ke_k_put_u32_le(p, 804, 1852138606) + w29_rebuild_ke_k_put_u32_le(p, 808, 1936025955) + w29_rebuild_ke_k_put_u32_le(p, 812, 1702038062) + w29_rebuild_ke_k_put_u32_le(p, 816, 1697456244) + w29_rebuild_ke_k_put_u32_le(p, 820, 1292503669) + w29_rebuild_ke_k_put_u32_le(p, 824, 1027949647) + w29_rebuild_ke_k_put_u32_le(p, 828, 1701339938);
effect(mmap) fn init_w_13(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 832, 170027875) + w29_rebuild_ke_k_put_u32_le(p, 836, 1528850025) + w29_rebuild_ke_k_put_u32_le(p, 840, 589570592) + w29_rebuild_ke_k_put_u32_le(p, 844, 1731010594) + w29_rebuild_ke_k_put_u32_le(p, 848, 540090484) + w29_rebuild_ke_k_put_u32_le(p, 852, 1948269405) + w29_rebuild_ke_k_put_u32_le(p, 856, 175007080) + w29_rebuild_ke_k_put_u32_le(p, 860, 1667571744) + w29_rebuild_ke_k_put_u32_le(p, 864, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 868, 1734439765) + w29_rebuild_ke_k_put_u32_le(p, 872, 606091877) + w29_rebuild_ke_k_put_u32_le(p, 876, 760946736) + w29_rebuild_ke_k_put_u32_le(p, 880, 1701339949) + w29_rebuild_ke_k_put_u32_le(p, 884, 763128675) + w29_rebuild_ke_k_put_u32_le(p, 888, 1886413101) + w29_rebuild_ke_k_put_u32_le(p, 892, 576551276);
effect(mmap) fn init_w_14(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 896, 841367072) + w29_rebuild_ke_k_put_u32_le(p, 900, 1696604170) + w29_rebuild_ke_k_put_u32_le(p, 904, 544500088) + w29_rebuild_ke_k_put_u32_le(p, 908, 1768294962) + w29_rebuild_ke_k_put_u32_le(p, 912, 543582474) + w29_rebuild_ke_k_put_u32_le(p, 916, 606216283) + w29_rebuild_ke_k_put_u32_le(p, 920, 757080611) + w29_rebuild_ke_k_put_u32_le(p, 924, 824209765) + w29_rebuild_ke_k_put_u32_le(p, 928, 540761376) + w29_rebuild_ke_k_put_u32_le(p, 932, 1852139636) + w29_rebuild_ke_k_put_u32_le(p, 936, 1663049738) + w29_rebuild_ke_k_put_u32_le(p, 940, 543519585) + w29_rebuild_ke_k_put_u32_le(p, 944, 573645858) + w29_rebuild_ke_k_put_u32_le(p, 948, 175008032) + w29_rebuild_ke_k_put_u32_le(p, 952, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 956, 1751330093);
effect(mmap) fn init_w_15(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 960, 694903653) + w29_rebuild_ke_k_put_u32_le(p, 964, 1146047776) + w29_rebuild_ke_k_put_u32_le(p, 968, 1663188293) + w29_rebuild_ke_k_put_u32_le(p, 972, 1801676136) + w29_rebuild_ke_k_put_u32_le(p, 976, 993730594) + w29_rebuild_ke_k_put_u32_le(p, 980, 538976266) + w29_rebuild_ke_k_put_u32_le(p, 984, 1630350624) + w29_rebuild_ke_k_put_u32_le(p, 988, 2037149808) + w29_rebuild_ke_k_put_u32_le(p, 992, 1330454569) + w29_rebuild_ke_k_put_u32_le(p, 996, 574440772) + w29_rebuild_ke_k_put_u32_le(p, 1000, 1819308129) + w29_rebuild_ke_k_put_u32_le(p, 1004, 991961721) + w29_rebuild_ke_k_put_u32_le(p, 1008, 538970683) + w29_rebuild_ke_k_put_u32_le(p, 1012, 690626592) + w29_rebuild_ke_k_put_u32_le(p, 1016, 1751344416) + w29_rebuild_ke_k_put_u32_le(p, 1020, 1428299887);
effect(mmap) fn init_w_16(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1024, 1701273971) + w29_rebuild_ke_k_put_u32_le(p, 1028, 807673914) + w29_rebuild_ke_k_put_u32_le(p, 1032, 757947168) + w29_rebuild_ke_k_put_u32_le(p, 1036, 1667590243) + w29_rebuild_ke_k_put_u32_le(p, 1040, 757955691) + w29_rebuild_ke_k_put_u32_le(p, 1044, 1819308129) + w29_rebuild_ke_k_put_u32_le(p, 1048, 539123065) + w29_rebuild_ke_k_put_u32_le(p, 1052, 993142334) + w29_rebuild_ke_k_put_u32_le(p, 1056, 1769497888) + w29_rebuild_ke_k_put_u32_le(p, 1060, 540156020) + w29_rebuild_ke_k_put_u32_le(p, 1064, 537541435) + w29_rebuild_ke_k_put_u32_le(p, 1068, 1634952480) + w29_rebuild_ke_k_put_u32_le(p, 1072, 1768295011) + w29_rebuild_ke_k_put_u32_le(p, 1076, 1163004426) + w29_rebuild_ke_k_put_u32_le(p, 1080, 1381977936) + w29_rebuild_ke_k_put_u32_le(p, 1084, 1028935503);
effect(mmap) fn init_w_17(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1088, 1920151330) + w29_rebuild_ke_k_put_u32_le(p, 1092, 1919954806) + w29_rebuild_ke_k_put_u32_le(p, 1096, 1667590767) + w29_rebuild_ke_k_put_u32_le(p, 1100, 1731162996) + w29_rebuild_ke_k_put_u32_le(p, 1104, 1868770675) + w29_rebuild_ke_k_put_u32_le(p, 1108, 170026340) + w29_rebuild_ke_k_put_u32_le(p, 1112, 1347243843) + w29_rebuild_ke_k_put_u32_le(p, 1116, 1380273225) + w29_rebuild_ke_k_put_u32_le(p, 1120, 1378099773) + w29_rebuild_ke_k_put_u32_le(p, 1124, 1599033413) + w29_rebuild_ke_k_put_u32_le(p, 1128, 1414483794) + w29_rebuild_ke_k_put_u32_le(p, 1132, 1919120175) + w29_rebuild_ke_k_put_u32_le(p, 1136, 1937010793) + w29_rebuild_ke_k_put_u32_le(p, 1140, 762537775) + w29_rebuild_ke_k_put_u32_le(p, 1144, 1718379891) + w29_rebuild_ke_k_put_u32_le(p, 1148, 1953722216);
effect(mmap) fn init_w_18(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1152, 1836016429) + w29_rebuild_ke_k_put_u32_le(p, 1156, 1701603696) + w29_rebuild_ke_k_put_u32_le(p, 1160, 577270574) + w29_rebuild_ke_k_put_u32_le(p, 1164, 1347245066) + w29_rebuild_ke_k_put_u32_le(p, 1168, 606223684) + w29_rebuild_ke_k_put_u32_le(p, 1172, 1953197352) + w29_rebuild_ke_k_put_u32_le(p, 1176, 544238949) + w29_rebuild_ke_k_put_u32_le(p, 1180, 572548141) + w29_rebuild_ke_k_put_u32_le(p, 1184, 1297382180) + w29_rebuild_ke_k_put_u32_le(p, 1188, 1380533328) + w29_rebuild_ke_k_put_u32_le(p, 1192, 1949248826) + w29_rebuild_ke_k_put_u32_le(p, 1196, 796749933) + w29_rebuild_ke_k_put_u32_le(p, 1200, 1915581287) + w29_rebuild_ke_k_put_u32_le(p, 1204, 1769300581) + w29_rebuild_ke_k_put_u32_le(p, 1208, 1798136940) + w29_rebuild_ke_k_put_u32_le(p, 1212, 1701737061);
effect(mmap) fn init_w_19(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1216, 1479439212) + w29_rebuild_ke_k_put_u32_le(p, 1220, 1482184792) + w29_rebuild_ke_k_put_u32_le(p, 1224, 573121112) + w29_rebuild_ke_k_put_u32_le(p, 1228, 1634890762) + w29_rebuild_ke_k_put_u32_le(p, 1232, 1915166832) + w29_rebuild_ke_k_put_u32_le(p, 1236, 1915560045) + w29_rebuild_ke_k_put_u32_le(p, 1240, 606216294) + w29_rebuild_ke_k_put_u32_le(p, 1244, 1146113364) + w29_rebuild_ke_k_put_u32_le(p, 1248, 1159735074) + w29_rebuild_ke_k_put_u32_le(p, 1252, 542394712) + w29_rebuild_ke_k_put_u32_le(p, 1256, 542135624) + w29_rebuild_ke_k_put_u32_le(p, 1260, 542395977) + w29_rebuild_ke_k_put_u32_le(p, 1264, 1297237332) + w29_rebuild_ke_k_put_u32_le(p, 1268, 542837258) + w29_rebuild_ke_k_put_u32_le(p, 1272, 572548653) + w29_rebuild_ke_k_put_u32_le(p, 1276, 1297040164);
effect(mmap) fn init_w_20(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1280, 1162627408) + w29_rebuild_ke_k_put_u32_le(p, 1284, 1562387026) + w29_rebuild_ke_k_put_u32_le(p, 1288, 545029152) + w29_rebuild_ke_k_put_u32_le(p, 1292, 1667571835) + w29_rebuild_ke_k_put_u32_le(p, 1296, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 1300, 1381978951) + w29_rebuild_ke_k_put_u32_le(p, 1304, 1230324293) + w29_rebuild_ke_k_put_u32_le(p, 1308, 1264534604) + w29_rebuild_ke_k_put_u32_le(p, 1312, 1162760773) + w29_rebuild_ke_k_put_u32_le(p, 1316, 1178424140) + w29_rebuild_ke_k_put_u32_le(p, 1320, 541870401) + w29_rebuild_ke_k_put_u32_le(p, 1324, 1936943469) + w29_rebuild_ke_k_put_u32_le(p, 1328, 1030188649) + w29_rebuild_ke_k_put_u32_le(p, 1332, 1297040164) + w29_rebuild_ke_k_put_u32_le(p, 1336, 1162627408) + w29_rebuild_ke_k_put_u32_le(p, 1340, 1042293330);
effect(mmap) fn init_w_21(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1344, 540750374) + w29_rebuild_ke_k_put_u32_le(p, 1348, 1953069157) + w29_rebuild_ke_k_put_u32_le(p, 1352, 540750112) + w29_rebuild_ke_k_put_u32_le(p, 1356, 1326058109) + w29_rebuild_ke_k_put_u32_le(p, 1360, 1331647312) + w29_rebuild_ke_k_put_u32_le(p, 1364, 1279476050) + w29_rebuild_ke_k_put_u32_le(p, 1368, 606223685) + w29_rebuild_ke_k_put_u32_le(p, 1372, 1330660690) + w29_rebuild_ke_k_put_u32_le(p, 1376, 1330598495) + w29_rebuild_ke_k_put_u32_le(p, 1380, 2019897172) + w29_rebuild_ke_k_put_u32_le(p, 1384, 1819307361) + w29_rebuild_ke_k_put_u32_le(p, 1388, 2049930085) + w29_rebuild_ke_k_put_u32_le(p, 1392, 762278501) + w29_rebuild_ke_k_put_u32_le(p, 1396, 1667393900) + w29_rebuild_ke_k_put_u32_le(p, 1400, 1936748335) + w29_rebuild_ke_k_put_u32_le(p, 1404, 1819242591);
effect(mmap) fn init_w_22(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1408, 1601790825) + w29_rebuild_ke_k_put_u32_le(p, 1412, 1667330671) + w29_rebuild_ke_k_put_u32_le(p, 1416, 1734305132) + w29_rebuild_ke_k_put_u32_le(p, 1420, 1818570355) + w29_rebuild_ke_k_put_u32_le(p, 1424, 1527390822) + w29_rebuild_ke_k_put_u32_le(p, 1428, 544746784) + w29_rebuild_ke_k_put_u32_le(p, 1432, 1347363874) + w29_rebuild_ke_k_put_u32_le(p, 1436, 1380933459) + w29_rebuild_ke_k_put_u32_le(p, 1440, 1162625857) + w29_rebuild_ke_k_put_u32_le(p, 1444, 542973986) + w29_rebuild_ke_k_put_u32_le(p, 1448, 2065726588) + w29_rebuild_ke_k_put_u32_le(p, 1452, 1751344416) + w29_rebuild_ke_k_put_u32_le(p, 1456, 1193418863) + w29_rebuild_ke_k_put_u32_le(p, 1460, 1163026259) + w29_rebuild_ke_k_put_u32_le(p, 1464, 1279874370) + w29_rebuild_ke_k_put_u32_le(p, 1468, 1162567492);
effect(mmap) fn init_w_23(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1472, 1279610450) + w29_rebuild_ke_k_put_u32_le(p, 1476, 1095122259) + w29_rebuild_ke_k_put_u32_le(p, 1480, 1830833225) + w29_rebuild_ke_k_put_u32_le(p, 1484, 1769173865) + w29_rebuild_ke_k_put_u32_le(p, 1488, 1868523374) + w29_rebuild_ke_k_put_u32_le(p, 1492, 1818452338) + w29_rebuild_ke_k_put_u32_le(p, 1496, 1327775077) + w29_rebuild_ke_k_put_u32_le(p, 1500, 1331647312) + w29_rebuild_ke_k_put_u32_le(p, 1504, 1279476050) + w29_rebuild_ke_k_put_u32_le(p, 1508, 1042293317) + w29_rebuild_ke_k_put_u32_le(p, 1512, 540750374) + w29_rebuild_ke_k_put_u32_le(p, 1516, 1953069157) + w29_rebuild_ke_k_put_u32_le(p, 1520, 540750112) + w29_rebuild_ke_k_put_u32_le(p, 1524, 1885276797) + w29_rebuild_ke_k_put_u32_le(p, 1528, 690500147) + w29_rebuild_ke_k_put_u32_le(p, 1532, 1595964192);
effect(mmap) fn init_w_24(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1536, 606223734) + w29_rebuild_ke_k_put_u32_le(p, 1540, 540746289) + w29_rebuild_ke_k_put_u32_le(p, 1544, 1852404336) + w29_rebuild_ke_k_put_u32_le(p, 1548, 572548724) + w29_rebuild_ke_k_put_u32_le(p, 1552, 673471580) + w29_rebuild_ke_k_put_u32_le(p, 1556, 1852404336) + w29_rebuild_ke_k_put_u32_le(p, 1560, 656434804) + w29_rebuild_ke_k_put_u32_le(p, 1564, 1865625637) + w29_rebuild_ke_k_put_u32_le(p, 1568, 673456167) + w29_rebuild_ke_k_put_u32_le(p, 1572, 544628520) + w29_rebuild_ke_k_put_u32_le(p, 1576, 892477478) + w29_rebuild_ke_k_put_u32_le(p, 1580, 690563381) + w29_rebuild_ke_k_put_u32_le(p, 1584, 673471580) + w29_rebuild_ke_k_put_u32_le(p, 1588, 1852404336) + w29_rebuild_ke_k_put_u32_le(p, 1592, 656434804) + w29_rebuild_ke_k_put_u32_le(p, 1596, 1865625637);
effect(mmap) fn init_w_25(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1600, 673456167) + w29_rebuild_ke_k_put_u32_le(p, 1604, 1985947688) + w29_rebuild_ke_k_put_u32_le(p, 1608, 540950048) + w29_rebuild_ke_k_put_u32_le(p, 1612, 639641912) + w29_rebuild_ke_k_put_u32_le(p, 1616, 892678688) + w29_rebuild_ke_k_put_u32_le(p, 1620, 1546201385) + w29_rebuild_ke_k_put_u32_le(p, 1624, 1881678940) + w29_rebuild_ke_k_put_u32_le(p, 1628, 1953393010) + w29_rebuild_ke_k_put_u32_le(p, 1632, 623321190) + w29_rebuild_ke_k_put_u32_le(p, 1636, 661599024) + w29_rebuild_ke_k_put_u32_le(p, 1640, 673719328) + w29_rebuild_ke_k_put_u32_le(p, 1644, 544628520) + w29_rebuild_ke_k_put_u32_le(p, 1648, 824196670) + w29_rebuild_ke_k_put_u32_le(p, 1652, 639641910) + w29_rebuild_ke_k_put_u32_le(p, 1656, 892678688) + w29_rebuild_ke_k_put_u32_le(p, 1660, 1546201385);
effect(mmap) fn init_w_26(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1664, 1881678940) + w29_rebuild_ke_k_put_u32_le(p, 1668, 1953393010) + w29_rebuild_ke_k_put_u32_le(p, 1672, 623321190) + w29_rebuild_ke_k_put_u32_le(p, 1676, 661599024) + w29_rebuild_ke_k_put_u32_le(p, 1680, 673719328) + w29_rebuild_ke_k_put_u32_le(p, 1684, 544628520) + w29_rebuild_ke_k_put_u32_le(p, 1688, 840973886) + w29_rebuild_ke_k_put_u32_le(p, 1692, 639641908) + w29_rebuild_ke_k_put_u32_le(p, 1696, 892678688) + w29_rebuild_ke_k_put_u32_le(p, 1700, 573122857) + w29_rebuild_ke_k_put_u32_le(p, 1704, 175972411) + w29_rebuild_ke_k_put_u32_le(p, 1708, 1667590243) + w29_rebuild_ke_k_put_u32_le(p, 1712, 1702518635) + w29_rebuild_ke_k_put_u32_le(p, 1716, 1818193778) + w29_rebuild_ke_k_put_u32_le(p, 1720, 677601897) + w29_rebuild_ke_k_put_u32_le(p, 1724, 175841321);
effect(mmap) fn init_w_27(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1728, 1700732960) + w29_rebuild_ke_k_put_u32_le(p, 1732, 574449260) + w29_rebuild_ke_k_put_u32_le(p, 1736, 170012964) + w29_rebuild_ke_k_put_u32_le(p, 1740, 1767841824) + w29_rebuild_ke_k_put_u32_le(p, 1744, 673456701) + w29_rebuild_ke_k_put_u32_le(p, 1748, 1684104562) + w29_rebuild_ke_k_put_u32_le(p, 1752, 543583333) + w29_rebuild_ke_k_put_u32_le(p, 1756, 542600237) + w29_rebuild_ke_k_put_u32_le(p, 1760, 1700733986) + w29_rebuild_ke_k_put_u32_le(p, 1764, 539125356) + w29_rebuild_ke_k_put_u32_le(p, 1768, 1680817714) + w29_rebuild_ke_k_put_u32_le(p, 1772, 1848604261) + w29_rebuild_ke_k_put_u32_le(p, 1776, 543976565) + w29_rebuild_ke_k_put_u32_le(p, 1780, 1919361148) + w29_rebuild_ke_k_put_u32_le(p, 1784, 757100645) + w29_rebuild_ke_k_put_u32_le(p, 1788, 1227300963);
effect(mmap) fn init_w_28(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1792, 1380275278) + w29_rebuild_ke_k_put_u32_le(p, 1796, 2082482000) + w29_rebuild_ke_k_put_u32_le(p, 1800, 1920213116) + w29_rebuild_ke_k_put_u32_le(p, 1804, 573138293) + w29_rebuild_ke_k_put_u32_le(p, 1808, 1595940874) + w29_rebuild_ke_k_put_u32_le(p, 1812, 606223716) + w29_rebuild_ke_k_put_u32_le(p, 1816, 1634038312) + w29_rebuild_ke_k_put_u32_le(p, 1820, 1718379876) + w29_rebuild_ke_k_put_u32_le(p, 1824, 1465068832) + w29_rebuild_ke_k_put_u32_le(p, 1828, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 1832, 577137765) + w29_rebuild_ke_k_put_u32_le(p, 1836, 792605216) + w29_rebuild_ke_k_put_u32_le(p, 1840, 796288356) + w29_rebuild_ke_k_put_u32_le(p, 1844, 1819047278) + w29_rebuild_ke_k_put_u32_le(p, 1848, 1730182176) + w29_rebuild_ke_k_put_u32_le(p, 1852, 544236914);
effect(mmap) fn init_w_29(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1856, 656433965) + w29_rebuild_ke_k_put_u32_le(p, 1860, 1095653700) + w29_rebuild_ke_k_put_u32_le(p, 1864, 658721101) + w29_rebuild_ke_k_put_u32_le(p, 1868, 545029152) + w29_rebuild_ke_k_put_u32_le(p, 1872, 1702195828) + w29_rebuild_ke_k_put_u32_le(p, 1876, 537535017) + w29_rebuild_ke_k_put_u32_le(p, 1880, 1030643488) + w29_rebuild_ke_k_put_u32_le(p, 1884, 1915233314) + w29_rebuild_ke_k_put_u32_le(p, 1888, 1701077349) + w29_rebuild_ke_k_put_u32_le(p, 1892, 757098092) + w29_rebuild_ke_k_put_u32_le(p, 1896, 572544868) + w29_rebuild_ke_k_put_u32_le(p, 1900, 1818582820) + w29_rebuild_ke_k_put_u32_le(p, 1904, 840966758) + w29_rebuild_ke_k_put_u32_le(p, 1908, 1701064510) + w29_rebuild_ke_k_put_u32_le(p, 1912, 1970155382) + w29_rebuild_ke_k_put_u32_le(p, 1916, 2082499692);
effect(mmap) fn init_w_30(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1920, 1701996320) + w29_rebuild_ke_k_put_u32_le(p, 1924, 1663901808) + w29_rebuild_ke_k_put_u32_le(p, 1928, 1162749728) + w29_rebuild_ke_k_put_u32_le(p, 1932, 1145390149) + w29_rebuild_ke_k_put_u32_le(p, 1936, 2088509479) + w29_rebuild_ke_k_put_u32_le(p, 1940, 1970435104) + w29_rebuild_ke_k_put_u32_le(p, 1944, 170010981) + w29_rebuild_ke_k_put_u32_le(p, 1948, 1918836768) + w29_rebuild_ke_k_put_u32_le(p, 1952, 574452581) + w29_rebuild_ke_k_put_u32_le(p, 1956, 2065704996) + w29_rebuild_ke_k_put_u32_le(p, 1960, 863002400) + w29_rebuild_ke_k_put_u32_le(p, 1964, 875962418) + w29_rebuild_ke_k_put_u32_le(p, 1968, 1885282363) + w29_rebuild_ke_k_put_u32_le(p, 1972, 807416371) + w29_rebuild_ke_k_put_u32_le(p, 1976, 1885282363) + w29_rebuild_ke_k_put_u32_le(p, 1980, 891302451);
effect(mmap) fn init_w_31(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 1984, 1885282363) + w29_rebuild_ke_k_put_u32_le(p, 1988, 572535347) + w29_rebuild_ke_k_put_u32_le(p, 1992, 577330980) + w29_rebuild_ke_k_put_u32_le(p, 1996, 1885282363) + w29_rebuild_ke_k_put_u32_le(p, 2000, 572535347) + w29_rebuild_ke_k_put_u32_le(p, 2004, 577003300) + w29_rebuild_ke_k_put_u32_le(p, 2008, 1885282363) + w29_rebuild_ke_k_put_u32_le(p, 2012, 572535347) + w29_rebuild_ke_k_put_u32_le(p, 2016, 577658660) + w29_rebuild_ke_k_put_u32_le(p, 2020, 1684283451) + w29_rebuild_ke_k_put_u32_le(p, 2024, 1030121760) + w29_rebuild_ke_k_put_u32_le(p, 2028, 1986356271) + w29_rebuild_ke_k_put_u32_le(p, 2032, 1919253039) + w29_rebuild_ke_k_put_u32_le(p, 2036, 1935810671) + w29_rebuild_ke_k_put_u32_le(p, 2040, 808727101) + w29_rebuild_ke_k_put_u32_le(p, 2044, 1970234144);
effect(mmap) fn init_w_32(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2048, 826111086) + w29_rebuild_ke_k_put_u32_le(p, 2052, 792605216) + w29_rebuild_ke_k_put_u32_le(p, 2056, 796288356) + w29_rebuild_ke_k_put_u32_le(p, 2060, 1819047278) + w29_rebuild_ke_k_put_u32_le(p, 2064, 545071163) + w29_rebuild_ke_k_put_u32_le(p, 2068, 1852121212) + w29_rebuild_ke_k_put_u32_le(p, 2072, 1764565110) + w29_rebuild_ke_k_put_u32_le(p, 2076, 1413566496) + w29_rebuild_ke_k_put_u32_le(p, 2080, 572669256) + w29_rebuild_ke_k_put_u32_le(p, 2084, 1327768096) + w29_rebuild_ke_k_put_u32_le(p, 2088, 1331647312) + w29_rebuild_ke_k_put_u32_le(p, 2092, 1279476050) + w29_rebuild_ke_k_put_u32_le(p, 2096, 2082480709) + w29_rebuild_ke_k_put_u32_le(p, 2100, 543452960) + w29_rebuild_ke_k_put_u32_le(p, 2104, 544096557) + w29_rebuild_ke_k_put_u32_le(p, 2108, 757102125);
effect(mmap) fn init_w_33(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2112, 540549198) + w29_rebuild_ke_k_put_u32_le(p, 2116, 1679848493) + w29_rebuild_ke_k_put_u32_le(p, 2120, 545005620) + w29_rebuild_ke_k_put_u32_le(p, 2124, 757101172) + w29_rebuild_ke_k_put_u32_le(p, 2128, 539435123) + w29_rebuild_ke_k_put_u32_le(p, 2132, 573120551) + w29_rebuild_ke_k_put_u32_le(p, 2136, 1931485194) + w29_rebuild_ke_k_put_u32_le(p, 2140, 757101669) + w29_rebuild_ke_k_put_u32_le(p, 2144, 1596203053) + w29_rebuild_ke_k_put_u32_le(p, 2148, 175334770) + w29_rebuild_ke_k_put_u32_le(p, 2152, 1718165536) + w29_rebuild_ke_k_put_u32_le(p, 2156, 572545824) + w29_rebuild_ke_k_put_u32_le(p, 2160, 976321316) + w29_rebuild_ke_k_put_u32_le(p, 2164, 578630189) + w29_rebuild_ke_k_put_u32_le(p, 2168, 540877088) + w29_rebuild_ke_k_put_u32_le(p, 2172, 539111458);
effect(mmap) fn init_w_34(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2176, 2088509533) + w29_rebuild_ke_k_put_u32_le(p, 2180, 572545824) + w29_rebuild_ke_k_put_u32_le(p, 2184, 976386852) + w29_rebuild_ke_k_put_u32_le(p, 2188, 578629677) + w29_rebuild_ke_k_put_u32_le(p, 2192, 540877088) + w29_rebuild_ke_k_put_u32_le(p, 2196, 539111714) + w29_rebuild_ke_k_put_u32_le(p, 2200, 1948269405) + w29_rebuild_ke_k_put_u32_le(p, 2204, 175007080) + w29_rebuild_ke_k_put_u32_le(p, 2208, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 2212, 1869112165) + w29_rebuild_ke_k_put_u32_le(p, 2216, 1397170720) + w29_rebuild_ke_k_put_u32_le(p, 2220, 1111839327) + w29_rebuild_ke_k_put_u32_le(p, 2224, 1145850197) + w29_rebuild_ke_k_put_u32_le(p, 2228, 1380272991) + w29_rebuild_ke_k_put_u32_le(p, 2232, 1397507406) + w29_rebuild_ke_k_put_u32_le(p, 2236, 1229014589);
effect(mmap) fn init_w_35(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2240, 1702502476) + w29_rebuild_ke_k_put_u32_le(p, 2244, 1818193778) + w29_rebuild_ke_k_put_u32_le(p, 2248, 1600348777) + w29_rebuild_ke_k_put_u32_le(p, 2252, 1667330671) + w29_rebuild_ke_k_put_u32_le(p, 2256, 608003436) + w29_rebuild_ke_k_put_u32_le(p, 2260, 1718379871) + w29_rebuild_ke_k_put_u32_le(p, 2264, 1029927456) + w29_rebuild_ke_k_put_u32_le(p, 2268, 976321316) + w29_rebuild_ke_k_put_u32_le(p, 2272, 545079085) + w29_rebuild_ke_k_put_u32_le(p, 2276, 608004975) + w29_rebuild_ke_k_put_u32_le(p, 2280, 758788731) + w29_rebuild_ke_k_put_u32_le(p, 2284, 539131199) + w29_rebuild_ke_k_put_u32_le(p, 2288, 171058750) + w29_rebuild_ke_k_put_u32_le(p, 2292, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 2296, 1953069157) + w29_rebuild_ke_k_put_u32_le(p, 2300, 537538848);
effect(mmap) fn init_w_36(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2304, 174679584) + w29_rebuild_ke_k_put_u32_le(p, 2308, 1913260669) + w29_rebuild_ke_k_put_u32_le(p, 2312, 1634038629) + w29_rebuild_ke_k_put_u32_le(p, 2316, 1768185708) + w29_rebuild_ke_k_put_u32_le(p, 2320, 539568242) + w29_rebuild_ke_k_put_u32_le(p, 2324, 538970747) + w29_rebuild_ke_k_put_u32_le(p, 2328, 1919509599) + w29_rebuild_ke_k_put_u32_le(p, 2332, 824451645) + w29_rebuild_ke_k_put_u32_le(p, 2336, 538970658) + w29_rebuild_ke_k_put_u32_le(p, 2340, 1886221407) + w29_rebuild_ke_k_put_u32_le(p, 2344, 1836413791) + w29_rebuild_ke_k_put_u32_le(p, 2348, 606223731) + w29_rebuild_ke_k_put_u32_le(p, 2352, 1146113364) + w29_rebuild_ke_k_put_u32_le(p, 2356, 1836413743) + w29_rebuild_ke_k_put_u32_le(p, 2360, 606350963) + w29_rebuild_ke_k_put_u32_le(p, 2364, 538970658);
effect(mmap) fn init_w_37(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2368, 540942394) + w29_rebuild_ke_k_put_u32_le(p, 2372, 1952392226) + w29_rebuild_ke_k_put_u32_le(p, 2376, 1935634541) + w29_rebuild_ke_k_put_u32_le(p, 2380, 577990005) + w29_rebuild_ke_k_put_u32_le(p, 2384, 1998594058) + w29_rebuild_ke_k_put_u32_le(p, 2388, 1701603688) + w29_rebuild_ke_k_put_u32_le(p, 2392, 1397115168) + w29_rebuild_ke_k_put_u32_le(p, 2396, 1701978173) + w29_rebuild_ke_k_put_u32_le(p, 2400, 757097569) + w29_rebuild_ke_k_put_u32_le(p, 2404, 1818173554) + w29_rebuild_ke_k_put_u32_le(p, 2408, 543518313) + w29_rebuild_ke_k_put_u32_le(p, 2412, 1528855676) + w29_rebuild_ke_k_put_u32_le(p, 2416, 544091424) + w29_rebuild_ke_k_put_u32_le(p, 2420, 1818174498) + w29_rebuild_ke_k_put_u32_le(p, 2424, 577072745) + w29_rebuild_ke_k_put_u32_le(p, 2428, 540761376);
effect(mmap) fn init_w_38(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2432, 537554788) + w29_rebuild_ke_k_put_u32_le(p, 2436, 1528832032) + w29_rebuild_ke_k_put_u32_le(p, 2440, 544091424) + w29_rebuild_ke_k_put_u32_le(p, 2444, 1818174498) + w29_rebuild_ke_k_put_u32_le(p, 2448, 577072745) + w29_rebuild_ke_k_put_u32_le(p, 2452, 2082495776) + w29_rebuild_ke_k_put_u32_le(p, 2456, 1868767356) + w29_rebuild_ke_k_put_u32_le(p, 2460, 1852404846) + w29_rebuild_ke_k_put_u32_le(p, 2464, 537552245) + w29_rebuild_ke_k_put_u32_le(p, 2468, 1595940896) + w29_rebuild_ke_k_put_u32_le(p, 2472, 1701603686) + w29_rebuild_ke_k_put_u32_le(p, 2476, 2065965629) + w29_rebuild_ke_k_put_u32_le(p, 2480, 1852402783) + w29_rebuild_ke_k_put_u32_le(p, 2484, 539632485) + w29_rebuild_ke_k_put_u32_le(p, 2488, 170032416) + w29_rebuild_ke_k_put_u32_le(p, 2492, 538976288);
effect(mmap) fn init_w_39(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2496, 574449759) + w29_rebuild_ke_k_put_u32_le(p, 2500, 606218276) + w29_rebuild_ke_k_put_u32_le(p, 2504, 1330660690) + w29_rebuild_ke_k_put_u32_le(p, 2508, 1330598495) + w29_rebuild_ke_k_put_u32_le(p, 2512, 1702047572) + w29_rebuild_ke_k_put_u32_le(p, 2516, 1869112940) + w29_rebuild_ke_k_put_u32_le(p, 2520, 1882027123) + w29_rebuild_ke_k_put_u32_le(p, 2524, 761623157) + w29_rebuild_ke_k_put_u32_le(p, 2528, 1647276903) + w29_rebuild_ke_k_put_u32_le(p, 2532, 1731161705) + w29_rebuild_ke_k_put_u32_le(p, 2536, 1852137331) + w29_rebuild_ke_k_put_u32_le(p, 2540, 2019909494) + w29_rebuild_ke_k_put_u32_le(p, 2544, 1697538917) + w29_rebuild_ke_k_put_u32_le(p, 2548, 539125356) + w29_rebuild_ke_k_put_u32_le(p, 2552, 1163011106) + w29_rebuild_ke_k_put_u32_le(p, 2556, 1381977936);
effect(mmap) fn init_w_40(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2560, 794054479) + w29_rebuild_ke_k_put_u32_le(p, 2564, 1769104243) + w29_rebuild_ke_k_put_u32_le(p, 2568, 796095600) + w29_rebuild_ke_k_put_u32_le(p, 2572, 1701999984) + w29_rebuild_ke_k_put_u32_le(p, 2576, 796092205) + w29_rebuild_ke_k_put_u32_le(p, 2580, 1918858087) + w29_rebuild_ke_k_put_u32_le(p, 2584, 1634036837) + w29_rebuild_ke_k_put_u32_le(p, 2588, 1935631731) + w29_rebuild_ke_k_put_u32_le(p, 2592, 778854757) + w29_rebuild_ke_k_put_u32_le(p, 2596, 577137765) + w29_rebuild_ke_k_put_u32_le(p, 2600, 1932340512) + w29_rebuild_ke_k_put_u32_le(p, 2604, 892494184) + w29_rebuild_ke_k_put_u32_le(p, 2608, 606216246) + w29_rebuild_ke_k_put_u32_le(p, 2612, 1919509599) + w29_rebuild_ke_k_put_u32_le(p, 2616, 1717511215) + w29_rebuild_ke_k_put_u32_le(p, 2620, 577072233);
effect(mmap) fn init_w_41(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2624, 537535017) + w29_rebuild_ke_k_put_u32_le(p, 2628, 1881153568) + w29_rebuild_ke_k_put_u32_le(p, 2632, 1953393010) + w29_rebuild_ke_k_put_u32_le(p, 2636, 623321190) + w29_rebuild_ke_k_put_u32_le(p, 2640, 622862451) + w29_rebuild_ke_k_put_u32_le(p, 2644, 661544051) + w29_rebuild_ke_k_put_u32_le(p, 2648, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 2652, 572531304) + w29_rebuild_ke_k_put_u32_le(p, 2656, 1768316708) + w29_rebuild_ke_k_put_u32_le(p, 2660, 539125100) + w29_rebuild_ke_k_put_u32_le(p, 2664, 572538430) + w29_rebuild_ke_k_put_u32_le(p, 2668, 1836343076) + w29_rebuild_ke_k_put_u32_le(p, 2672, 1970495344) + w29_rebuild_ke_k_put_u32_le(p, 2676, 170029933) + w29_rebuild_ke_k_put_u32_le(p, 2680, 1868832800) + w29_rebuild_ke_k_put_u32_le(p, 2684, 1008756078);
effect(mmap) fn init_w_42(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2688, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 2692, 796027236) + w29_rebuild_ke_k_put_u32_le(p, 2696, 843139155) + w29_rebuild_ke_k_put_u32_le(p, 2700, 1431516725) + w29_rebuild_ke_k_put_u32_le(p, 2704, 170021709) + w29_rebuild_ke_k_put_u32_le(p, 2708, 1986863136) + w29_rebuild_ke_k_put_u32_le(p, 2712, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 2716, 1601203572) + w29_rebuild_ke_k_put_u32_le(p, 2720, 1936553331) + w29_rebuild_ke_k_put_u32_le(p, 2724, 606216226) + w29_rebuild_ke_k_put_u32_le(p, 2728, 1919509599) + w29_rebuild_ke_k_put_u32_le(p, 2732, 1095258927) + w29_rebuild_ke_k_put_u32_le(p, 2736, 1396061490) + w29_rebuild_ke_k_put_u32_le(p, 2740, 575884629) + w29_rebuild_ke_k_put_u32_le(p, 2744, 168459530) + w29_rebuild_ke_k_put_u32_le(p, 2748, 1718186596);
effect(mmap) fn init_w_43(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2752, 170933620) + w29_rebuild_ke_k_put_u32_le(p, 2756, 1633972341) + w29_rebuild_ke_k_put_u32_le(p, 2760, 1029989748) + w29_rebuild_ke_k_put_u32_le(p, 2764, 1701513776) + w29_rebuild_ke_k_put_u32_le(p, 2768, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 2772, 170933619) + w29_rebuild_ke_k_put_u32_le(p, 2776, 1853453066) + w29_rebuild_ke_k_put_u32_le(p, 2780, 1936154467) + w29_rebuild_ke_k_put_u32_le(p, 2784, 1919249247) + w29_rebuild_ke_k_put_u32_le(p, 2788, 678192494) + w29_rebuild_ke_k_put_u32_le(p, 2792, 175841321) + w29_rebuild_ke_k_put_u32_le(p, 2796, 1851727904) + w29_rebuild_ke_k_put_u32_le(p, 2800, 1030057313) + w29_rebuild_ke_k_put_u32_le(p, 2804, 573645858) + w29_rebuild_ke_k_put_u32_le(p, 2808, 1595940874) + w29_rebuild_ke_k_put_u32_le(p, 2812, 1030908260);
effect(mmap) fn init_w_44(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2816, 1163011106) + w29_rebuild_ke_k_put_u32_le(p, 2820, 1381977936) + w29_rebuild_ke_k_put_u32_le(p, 2824, 794054479) + w29_rebuild_ke_k_put_u32_le(p, 2828, 170013220) + w29_rebuild_ke_k_put_u32_le(p, 2832, 1935613984) + w29_rebuild_ke_k_put_u32_le(p, 2836, 574448498) + w29_rebuild_ke_k_put_u32_le(p, 2840, 1768185636) + w29_rebuild_ke_k_put_u32_le(p, 2844, 858009458) + w29_rebuild_ke_k_put_u32_le(p, 2848, 538970658) + w29_rebuild_ke_k_put_u32_le(p, 2852, 1718379871) + w29_rebuild_ke_k_put_u32_le(p, 2856, 1596203581) + w29_rebuild_ke_k_put_u32_le(p, 2860, 796027236) + w29_rebuild_ke_k_put_u32_le(p, 2864, 170013732) + w29_rebuild_ke_k_put_u32_le(p, 2868, 1868505120) + w29_rebuild_ke_k_put_u32_le(p, 2872, 574448754) + w29_rebuild_ke_k_put_u32_le(p, 2876, 170013988);
effect(mmap) fn init_w_45(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2880, 1918836768) + w29_rebuild_ke_k_put_u32_le(p, 2884, 1030973285) + w29_rebuild_ke_k_put_u32_le(p, 2888, 573973538) + w29_rebuild_ke_k_put_u32_le(p, 2892, 1595940874) + w29_rebuild_ke_k_put_u32_le(p, 2896, 1030972275) + w29_rebuild_ke_k_put_u32_le(p, 2900, 574039074) + w29_rebuild_ke_k_put_u32_le(p, 2904, 1595940874) + w29_rebuild_ke_k_put_u32_le(p, 2908, 1030710631) + w29_rebuild_ke_k_put_u32_le(p, 2912, 574104610) + w29_rebuild_ke_k_put_u32_le(p, 2916, 538970634) + w29_rebuild_ke_k_put_u32_le(p, 2920, 1714233435) + w29_rebuild_ke_k_put_u32_le(p, 2924, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 2928, 576942707) + w29_rebuild_ke_k_put_u32_le(p, 2932, 2082495776) + w29_rebuild_ke_k_put_u32_le(p, 2936, 544940156) + w29_rebuild_ke_k_put_u32_le(p, 2940, 1869112165);
effect(mmap) fn init_w_46(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 2944, 1397170720) + w29_rebuild_ke_k_put_u32_le(p, 2948, 1111839327) + w29_rebuild_ke_k_put_u32_le(p, 2952, 1145850197) + w29_rebuild_ke_k_put_u32_le(p, 2956, 1380272991) + w29_rebuild_ke_k_put_u32_le(p, 2960, 1397507406) + w29_rebuild_ke_k_put_u32_le(p, 2964, 1229014589) + w29_rebuild_ke_k_put_u32_le(p, 2968, 1768759372) + w29_rebuild_ke_k_put_u32_le(p, 2972, 1852404595) + w29_rebuild_ke_k_put_u32_le(p, 2976, 1596210535) + w29_rebuild_ke_k_put_u32_le(p, 2980, 576942707) + w29_rebuild_ke_k_put_u32_le(p, 2984, 841367072) + w29_rebuild_ke_k_put_u32_le(p, 2988, 2019893307) + w29_rebuild_ke_k_put_u32_le(p, 2992, 824210537) + w29_rebuild_ke_k_put_u32_le(p, 2996, 175972411) + w29_rebuild_ke_k_put_u32_le(p, 3000, 542842912) + w29_rebuild_ke_k_put_u32_le(p, 3004, 572548653);
effect(mmap) fn init_w_47(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3008, 1818582820) + w29_rebuild_ke_k_put_u32_le(p, 3012, 1562387046) + w29_rebuild_ke_k_put_u32_le(p, 3016, 545029152) + w29_rebuild_ke_k_put_u32_le(p, 3020, 1667571835) + w29_rebuild_ke_k_put_u32_le(p, 3024, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 3028, 1381978951) + w29_rebuild_ke_k_put_u32_le(p, 3032, 1230324293) + w29_rebuild_ke_k_put_u32_le(p, 3036, 1264534604) + w29_rebuild_ke_k_put_u32_le(p, 3040, 1162760773) + w29_rebuild_ke_k_put_u32_le(p, 3044, 1178424140) + w29_rebuild_ke_k_put_u32_le(p, 3048, 541870401) + w29_rebuild_ke_k_put_u32_le(p, 3052, 1936943469) + w29_rebuild_ke_k_put_u32_le(p, 3056, 1030188649) + w29_rebuild_ke_k_put_u32_le(p, 3060, 1818582820) + w29_rebuild_ke_k_put_u32_le(p, 3064, 1042293350) + w29_rebuild_ke_k_put_u32_le(p, 3068, 540750374);
effect(mmap) fn init_w_48(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3072, 1953069157) + w29_rebuild_ke_k_put_u32_le(p, 3076, 540750112) + w29_rebuild_ke_k_put_u32_le(p, 3080, 537528957) + w29_rebuild_ke_k_put_u32_le(p, 3084, 829579040) + w29_rebuild_ke_k_put_u32_le(p, 3088, 1411654205) + w29_rebuild_ke_k_put_u32_le(p, 3092, 793006157) + w29_rebuild_ke_k_put_u32_le(p, 3096, 1851751204) + w29_rebuild_ke_k_put_u32_le(p, 3100, 2103799137) + w29_rebuild_ke_k_put_u32_le(p, 3104, 1697526111) + w29_rebuild_ke_k_put_u32_le(p, 3108, 170026604) + w29_rebuild_ke_k_put_u32_le(p, 3112, 1918836768) + w29_rebuild_ke_k_put_u32_le(p, 3116, 606223666) + w29_rebuild_ke_k_put_u32_le(p, 3120, 1146113364) + w29_rebuild_ke_k_put_u32_le(p, 3124, 1601905711) + w29_rebuild_ke_k_put_u32_le(p, 3128, 1701667182) + w29_rebuild_ke_k_put_u32_le(p, 3132, 775053181);
effect(mmap) fn init_w_49(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3136, 577137765) + w29_rebuild_ke_k_put_u32_le(p, 3140, 1763713034) + w29_rebuild_ke_k_put_u32_le(p, 3144, 542842982) + w29_rebuild_ke_k_put_u32_le(p, 3148, 572550701) + w29_rebuild_ke_k_put_u32_le(p, 3152, 1701273380) + w29_rebuild_ke_k_put_u32_le(p, 3156, 1562387055) + w29_rebuild_ke_k_put_u32_le(p, 3160, 1752440891) + w29_rebuild_ke_k_put_u32_le(p, 3164, 537554533) + w29_rebuild_ke_k_put_u32_le(p, 3168, 1931485216) + w29_rebuild_ke_k_put_u32_le(p, 3172, 606216296) + w29_rebuild_ke_k_put_u32_le(p, 3176, 1347243843) + w29_rebuild_ke_k_put_u32_le(p, 3180, 1380273225) + w29_rebuild_ke_k_put_u32_le(p, 3184, 606216226) + w29_rebuild_ke_k_put_u32_le(p, 3188, 1668445023) + w29_rebuild_ke_k_put_u32_le(p, 3192, 606216226) + w29_rebuild_ke_k_put_u32_le(p, 3196, 573665887);
effect(mmap) fn init_w_50(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3200, 1865231648) + w29_rebuild_ke_k_put_u32_le(p, 3204, 1852400754) + w29_rebuild_ke_k_put_u32_le(p, 3208, 572550241) + w29_rebuild_ke_k_put_u32_le(p, 3212, 1919901476) + w29_rebuild_ke_k_put_u32_le(p, 3216, 757080676) + w29_rebuild_ke_k_put_u32_le(p, 3220, 1734701613) + w29_rebuild_ke_k_put_u32_le(p, 3224, 1936617321) + w29_rebuild_ke_k_put_u32_le(p, 3228, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3232, 1936156018) + w29_rebuild_ke_k_put_u32_le(p, 3236, 757932066) + w29_rebuild_ke_k_put_u32_le(p, 3240, 1818321779) + w29_rebuild_ke_k_put_u32_le(p, 3244, 544436833) + w29_rebuild_ke_k_put_u32_le(p, 3248, 1935615010) + w29_rebuild_ke_k_put_u32_le(p, 3252, 539128675) + w29_rebuild_ke_k_put_u32_le(p, 3256, 1701260589) + w29_rebuild_ke_k_put_u32_le(p, 3260, 606216303);
effect(mmap) fn init_w_51(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3264, 1868916575) + w29_rebuild_ke_k_put_u32_le(p, 3268, 757932066) + w29_rebuild_ke_k_put_u32_le(p, 3272, 1818321779) + w29_rebuild_ke_k_put_u32_le(p, 3276, 1915581025) + w29_rebuild_ke_k_put_u32_le(p, 3280, 1819636581) + w29_rebuild_ke_k_put_u32_le(p, 3284, 792600692) + w29_rebuild_ke_k_put_u32_le(p, 3288, 796288356) + w29_rebuild_ke_k_put_u32_le(p, 3292, 1819047278) + w29_rebuild_ke_k_put_u32_le(p, 3296, 538976266) + w29_rebuild_ke_k_put_u32_le(p, 3300, 543716128) + w29_rebuild_ke_k_put_u32_le(p, 3304, 1329800226) + w29_rebuild_ke_k_put_u32_le(p, 3308, 1279873101) + w29_rebuild_ke_k_put_u32_le(p, 3312, 539120197) + w29_rebuild_ke_k_put_u32_le(p, 3316, 1935615010) + w29_rebuild_ke_k_put_u32_le(p, 3320, 539124594) + w29_rebuild_ke_k_put_u32_le(p, 3324, 1918837794);
effect(mmap) fn init_w_52(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3328, 757080626) + w29_rebuild_ke_k_put_u32_le(p, 3332, 1685221165) + w29_rebuild_ke_k_put_u32_le(p, 3336, 1818324585) + w29_rebuild_ke_k_put_u32_le(p, 3340, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3344, 577008239) + w29_rebuild_ke_k_put_u32_le(p, 3348, 1915563296) + w29_rebuild_ke_k_put_u32_le(p, 3352, 1869178725) + w29_rebuild_ke_k_put_u32_le(p, 3356, 572552046) + w29_rebuild_ke_k_put_u32_le(p, 3360, 1701994276) + w29_rebuild_ke_k_put_u32_le(p, 3364, 539128679) + w29_rebuild_ke_k_put_u32_le(p, 3368, 1668492589) + w29_rebuild_ke_k_put_u32_le(p, 3372, 1918987361) + w29_rebuild_ke_k_put_u32_le(p, 3376, 606216307) + w29_rebuild_ke_k_put_u32_le(p, 3380, 1935897439) + w29_rebuild_ke_k_put_u32_le(p, 3384, 757932066) + w29_rebuild_ke_k_put_u32_le(p, 3388, 544171367);
effect(mmap) fn init_w_53(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3392, 1734288418) + w29_rebuild_ke_k_put_u32_le(p, 3396, 539127653) + w29_rebuild_ke_k_put_u32_le(p, 3400, 1668492589) + w29_rebuild_ke_k_put_u32_le(p, 3404, 1918987361) + w29_rebuild_ke_k_put_u32_le(p, 3408, 1936028205) + w29_rebuild_ke_k_put_u32_le(p, 3412, 544500853) + w29_rebuild_ke_k_put_u32_le(p, 3416, 1701064510) + w29_rebuild_ke_k_put_u32_le(p, 3420, 1970155382) + w29_rebuild_ke_k_put_u32_le(p, 3424, 537554028) + w29_rebuild_ke_k_put_u32_le(p, 3428, 1936483616) + w29_rebuild_ke_k_put_u32_le(p, 3432, 538970725) + w29_rebuild_ke_k_put_u32_le(p, 3436, 1752375328) + w29_rebuild_ke_k_put_u32_le(p, 3440, 1126441504) + w29_rebuild_ke_k_put_u32_le(p, 3444, 1229999439) + w29_rebuild_ke_k_put_u32_le(p, 3448, 575817036) + w29_rebuild_ke_k_put_u32_le(p, 3452, 1596203552);
effect(mmap) fn init_w_54(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3456, 576942707) + w29_rebuild_ke_k_put_u32_le(p, 3460, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3464, 539111794) + w29_rebuild_ke_k_put_u32_le(p, 3468, 1919888685) + w29_rebuild_ke_k_put_u32_le(p, 3472, 1634625892) + w29_rebuild_ke_k_put_u32_le(p, 3476, 606216300) + w29_rebuild_ke_k_put_u32_le(p, 3480, 1685221215) + w29_rebuild_ke_k_put_u32_le(p, 3484, 757932066) + w29_rebuild_ke_k_put_u32_le(p, 3488, 1768383858) + w29_rebuild_ke_k_put_u32_le(p, 3492, 544435823) + w29_rebuild_ke_k_put_u32_le(p, 3496, 1918837794) + w29_rebuild_ke_k_put_u32_le(p, 3500, 577988453) + w29_rebuild_ke_k_put_u32_le(p, 3504, 1932340512) + w29_rebuild_ke_k_put_u32_le(p, 3508, 1634492771) + w29_rebuild_ke_k_put_u32_le(p, 3512, 572552050) + w29_rebuild_ke_k_put_u32_le(p, 3516, 1668505380);
effect(mmap) fn init_w_55(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3520, 757080691) + w29_rebuild_ke_k_put_u32_le(p, 3524, 1633907501) + w29_rebuild_ke_k_put_u32_le(p, 3528, 762470764) + w29_rebuild_ke_k_put_u32_le(p, 3532, 1970496882) + w29_rebuild_ke_k_put_u32_le(p, 3536, 1042314348) + w29_rebuild_ke_k_put_u32_le(p, 3540, 1986356271) + w29_rebuild_ke_k_put_u32_le(p, 3544, 1819635247) + w29_rebuild_ke_k_put_u32_le(p, 3548, 538970732) + w29_rebuild_ke_k_put_u32_le(p, 3552, 1752375328) + w29_rebuild_ke_k_put_u32_le(p, 3556, 1126441504) + w29_rebuild_ke_k_put_u32_le(p, 3560, 1229999439) + w29_rebuild_ke_k_put_u32_le(p, 3564, 575817036) + w29_rebuild_ke_k_put_u32_le(p, 3568, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3572, 576942707) + w29_rebuild_ke_k_put_u32_le(p, 3576, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3580, 539112050);
effect(mmap) fn init_w_56(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3584, 1919888685) + w29_rebuild_ke_k_put_u32_le(p, 3588, 1634625892) + w29_rebuild_ke_k_put_u32_le(p, 3592, 606216300) + w29_rebuild_ke_k_put_u32_le(p, 3596, 1685221215) + w29_rebuild_ke_k_put_u32_le(p, 3600, 757932066) + w29_rebuild_ke_k_put_u32_le(p, 3604, 1768383858) + w29_rebuild_ke_k_put_u32_le(p, 3608, 544435823) + w29_rebuild_ke_k_put_u32_le(p, 3612, 1918837794) + w29_rebuild_ke_k_put_u32_le(p, 3616, 577988453) + w29_rebuild_ke_k_put_u32_le(p, 3620, 1932340512) + w29_rebuild_ke_k_put_u32_le(p, 3624, 1634492771) + w29_rebuild_ke_k_put_u32_le(p, 3628, 572552050) + w29_rebuild_ke_k_put_u32_le(p, 3632, 1668505380) + w29_rebuild_ke_k_put_u32_le(p, 3636, 757080691) + w29_rebuild_ke_k_put_u32_le(p, 3640, 1633907501) + w29_rebuild_ke_k_put_u32_le(p, 3644, 762470764);
effect(mmap) fn init_w_57(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3648, 1970496882) + w29_rebuild_ke_k_put_u32_le(p, 3652, 1042314348) + w29_rebuild_ke_k_put_u32_le(p, 3656, 1986356271) + w29_rebuild_ke_k_put_u32_le(p, 3660, 1819635247) + w29_rebuild_ke_k_put_u32_le(p, 3664, 538970732) + w29_rebuild_ke_k_put_u32_le(p, 3668, 168454502) + w29_rebuild_ke_k_put_u32_le(p, 3672, 1751064608) + w29_rebuild_ke_k_put_u32_le(p, 3676, 606223665) + w29_rebuild_ke_k_put_u32_le(p, 3680, 1378099752) + w29_rebuild_ke_k_put_u32_le(p, 3684, 1599033413) + w29_rebuild_ke_k_put_u32_le(p, 3688, 1414483794) + w29_rebuild_ke_k_put_u32_le(p, 3692, 1818587951) + w29_rebuild_ke_k_put_u32_le(p, 3696, 1936681062) + w29_rebuild_ke_k_put_u32_le(p, 3700, 1970285940) + w29_rebuild_ke_k_put_u32_le(p, 3704, 1731028338) + w29_rebuild_ke_k_put_u32_le(p, 3708, 1768042355);
effect(mmap) fn init_w_58(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3712, 1936142190) + w29_rebuild_ke_k_put_u32_le(p, 3716, 1986946399) + w29_rebuild_ke_k_put_u32_le(p, 3720, 1702389087) + w29_rebuild_ke_k_put_u32_le(p, 3724, 1818570339) + w29_rebuild_ke_k_put_u32_le(p, 3728, 572531302) + w29_rebuild_ke_k_put_u32_le(p, 3732, 1346720292) + w29_rebuild_ke_k_put_u32_le(p, 3736, 1330798415) + w29_rebuild_ke_k_put_u32_le(p, 3740, 1932481615) + w29_rebuild_ke_k_put_u32_le(p, 3744, 1885958755) + w29_rebuild_ke_k_put_u32_le(p, 3748, 1882157940) + w29_rebuild_ke_k_put_u32_le(p, 3752, 761623157) + w29_rebuild_ke_k_put_u32_le(p, 3756, 1731162983) + w29_rebuild_ke_k_put_u32_le(p, 3760, 1701994355) + w29_rebuild_ke_k_put_u32_le(p, 3764, 1935762796) + w29_rebuild_ke_k_put_u32_le(p, 3768, 1702059877) + w29_rebuild_ke_k_put_u32_le(p, 3772, 1697541217);
effect(mmap) fn init_w_59(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3776, 539125356) + w29_rebuild_ke_k_put_u32_le(p, 3780, 1752378669) + w29_rebuild_ke_k_put_u32_le(p, 3784, 909455969) + w29_rebuild_ke_k_put_u32_le(p, 3788, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3792, 690106738) + w29_rebuild_ke_k_put_u32_le(p, 3796, 538970658) + w29_rebuild_ke_k_put_u32_le(p, 3800, 1026713695) + w29_rebuild_ke_k_put_u32_le(p, 3804, 573056034) + w29_rebuild_ke_k_put_u32_le(p, 3808, 1346720292) + w29_rebuild_ke_k_put_u32_le(p, 3812, 1330798415) + w29_rebuild_ke_k_put_u32_le(p, 3816, 1932481615) + w29_rebuild_ke_k_put_u32_le(p, 3820, 1751542885) + w29_rebuild_ke_k_put_u32_le(p, 3824, 762606447) + w29_rebuild_ke_k_put_u32_le(p, 3828, 1701999984) + w29_rebuild_ke_k_put_u32_le(p, 3832, 796092205) + w29_rebuild_ke_k_put_u32_le(p, 3836, 795765090);
effect(mmap) fn init_w_60(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3840, 1700754279) + w29_rebuild_ke_k_put_u32_le(p, 3844, 1700755054) + w29_rebuild_ke_k_put_u32_le(p, 3848, 778265976) + w29_rebuild_ke_k_put_u32_le(p, 3852, 577137765) + w29_rebuild_ke_k_put_u32_le(p, 3856, 1378099744) + w29_rebuild_ke_k_put_u32_le(p, 3860, 1599033413) + w29_rebuild_ke_k_put_u32_le(p, 3864, 1414483794) + w29_rebuild_ke_k_put_u32_le(p, 3868, 1919120175) + w29_rebuild_ke_k_put_u32_le(p, 3872, 1937010793) + w29_rebuild_ke_k_put_u32_le(p, 3876, 1920299055) + w29_rebuild_ke_k_put_u32_le(p, 3880, 1936141669) + w29_rebuild_ke_k_put_u32_le(p, 3884, 1601398575) + w29_rebuild_ke_k_put_u32_le(p, 3888, 1701602674) + w29_rebuild_ke_k_put_u32_le(p, 3892, 1600484193) + w29_rebuild_ke_k_put_u32_le(p, 3896, 1818322291) + w29_rebuild_ke_k_put_u32_le(p, 3900, 1718379822);
effect(mmap) fn init_w_61(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3904, 757932066) + w29_rebuild_ke_k_put_u32_le(p, 3908, 845244531) + w29_rebuild_ke_k_put_u32_le(p, 3912, 572536373) + w29_rebuild_ke_k_put_u32_le(p, 3916, 846356260) + w29_rebuild_ke_k_put_u32_le(p, 3920, 170010914) + w29_rebuild_ke_k_put_u32_le(p, 3924, 542842912) + w29_rebuild_ke_k_put_u32_le(p, 3928, 1751065634) + w29_rebuild_ke_k_put_u32_le(p, 3932, 1025516081) + w29_rebuild_ke_k_put_u32_le(p, 3936, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 3940, 539112040) + w29_rebuild_ke_k_put_u32_le(p, 3944, 2088509533) + w29_rebuild_ke_k_put_u32_le(p, 3948, 1696627488) + w29_rebuild_ke_k_put_u32_le(p, 3952, 544172131) + w29_rebuild_ke_k_put_u32_le(p, 3956, 1599293218) + w29_rebuild_ke_k_put_u32_le(p, 3960, 1430406482) + w29_rebuild_ke_k_put_u32_le(p, 3964, 1598311497);
effect(mmap) fn init_w_62(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 3968, 1314014539) + w29_rebuild_ke_k_put_u32_le(p, 3972, 1028869189) + w29_rebuild_ke_k_put_u32_le(p, 3976, 1279869254) + w29_rebuild_ke_k_put_u32_le(p, 3980, 1852796448) + w29_rebuild_ke_k_put_u32_le(p, 3984, 1702126948) + w29_rebuild_ke_k_put_u32_le(p, 3988, 1852403058) + w29_rebuild_ke_k_put_u32_le(p, 3992, 1769239401) + w29_rebuild_ke_k_put_u32_le(p, 3996, 1596210531) + w29_rebuild_ke_k_put_u32_le(p, 4000, 1701667182) + w29_rebuild_ke_k_put_u32_le(p, 4004, 1026648096) + w29_rebuild_ke_k_put_u32_le(p, 4008, 828923684) + w29_rebuild_ke_k_put_u32_le(p, 4012, 1026713632) + w29_rebuild_ke_k_put_u32_le(p, 4016, 845700900) + w29_rebuild_ke_k_put_u32_le(p, 4020, 641605666) + w29_rebuild_ke_k_put_u32_le(p, 4024, 1696611122) + w29_rebuild_ke_k_put_u32_le(p, 4028, 544500088);
effect(mmap) fn init_w_63(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4032, 2099264305) + w29_rebuild_ke_k_put_u32_le(p, 4036, 1663049738) + w29_rebuild_ke_k_put_u32_le(p, 4040, 1801676136) + w29_rebuild_ke_k_put_u32_le(p, 4044, 1919253087) + w29_rebuild_ke_k_put_u32_le(p, 4048, 1768709999) + w29_rebuild_ke_k_put_u32_le(p, 4052, 572547938) + w29_rebuild_ke_k_put_u32_le(p, 4056, 829579044) + w29_rebuild_ke_k_put_u32_le(p, 4060, 537528866) + w29_rebuild_ke_k_put_u32_le(p, 4064, 1969446688) + w29_rebuild_ke_k_put_u32_le(p, 4068, 606223730) + w29_rebuild_ke_k_put_u32_le(p, 4072, 1378099752) + w29_rebuild_ke_k_put_u32_le(p, 4076, 1599033413) + w29_rebuild_ke_k_put_u32_le(p, 4080, 1414483794) + w29_rebuild_ke_k_put_u32_le(p, 4084, 1818587951) + w29_rebuild_ke_k_put_u32_le(p, 4088, 1936681062) + w29_rebuild_ke_k_put_u32_le(p, 4092, 1970285940);
effect(mmap) fn init_w_64(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4096, 1731028338) + w29_rebuild_ke_k_put_u32_le(p, 4100, 1768042355) + w29_rebuild_ke_k_put_u32_le(p, 4104, 1936142190) + w29_rebuild_ke_k_put_u32_le(p, 4108, 1986946399) + w29_rebuild_ke_k_put_u32_le(p, 4112, 1702389087) + w29_rebuild_ke_k_put_u32_le(p, 4116, 1818570339) + w29_rebuild_ke_k_put_u32_le(p, 4120, 572531302) + w29_rebuild_ke_k_put_u32_le(p, 4124, 1346720292) + w29_rebuild_ke_k_put_u32_le(p, 4128, 1330798415) + w29_rebuild_ke_k_put_u32_le(p, 4132, 1932481615) + w29_rebuild_ke_k_put_u32_le(p, 4136, 1885958755) + w29_rebuild_ke_k_put_u32_le(p, 4140, 1882157940) + w29_rebuild_ke_k_put_u32_le(p, 4144, 761623157) + w29_rebuild_ke_k_put_u32_le(p, 4148, 1731162983) + w29_rebuild_ke_k_put_u32_le(p, 4152, 1701994355) + w29_rebuild_ke_k_put_u32_le(p, 4156, 1935762796);
effect(mmap) fn init_w_65(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4160, 1702059877) + w29_rebuild_ke_k_put_u32_le(p, 4164, 1697541217) + w29_rebuild_ke_k_put_u32_le(p, 4168, 539125356) + w29_rebuild_ke_k_put_u32_le(p, 4172, 1752378669) + w29_rebuild_ke_k_put_u32_le(p, 4176, 909455969) + w29_rebuild_ke_k_put_u32_le(p, 4180, 1596203552) + w29_rebuild_ke_k_put_u32_le(p, 4184, 577137765) + w29_rebuild_ke_k_put_u32_le(p, 4188, 537535017) + w29_rebuild_ke_k_put_u32_le(p, 4192, 543582496) + w29_rebuild_ke_k_put_u32_le(p, 4196, 606216283) + w29_rebuild_ke_k_put_u32_le(p, 4200, 573663327) + w29_rebuild_ke_k_put_u32_le(p, 4204, 540877088) + w29_rebuild_ke_k_put_u32_le(p, 4208, 1667179554) + w29_rebuild_ke_k_put_u32_le(p, 4212, 539128437) + w29_rebuild_ke_k_put_u32_le(p, 4216, 1948269405) + w29_rebuild_ke_k_put_u32_le(p, 4220, 175007080);
effect(mmap) fn init_w_66(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4224, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4228, 1528850025) + w29_rebuild_ke_k_put_u32_le(p, 4232, 1294213664) + w29_rebuild_ke_k_put_u32_le(p, 4236, 574964815) + w29_rebuild_ke_k_put_u32_le(p, 4240, 572538144) + w29_rebuild_ke_k_put_u32_le(p, 4244, 1819308129) + w29_rebuild_ke_k_put_u32_le(p, 4248, 1562387065) + w29_rebuild_ke_k_put_u32_le(p, 4252, 1752440891) + w29_rebuild_ke_k_put_u32_le(p, 4256, 537554533) + w29_rebuild_ke_k_put_u32_le(p, 4260, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4264, 544236320) + w29_rebuild_ke_k_put_u32_le(p, 4268, 572548653) + w29_rebuild_ke_k_put_u32_le(p, 4272, 829579044) + w29_rebuild_ke_k_put_u32_le(p, 4276, 606216226) + w29_rebuild_ke_k_put_u32_le(p, 4280, 1718379871) + w29_rebuild_ke_k_put_u32_le(p, 4284, 538970658);
effect(mmap) fn init_w_67(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4288, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4292, 1869441123) + w29_rebuild_ke_k_put_u32_le(p, 4296, 925900900) + w29_rebuild_ke_k_put_u32_le(p, 4300, 572536117) + w29_rebuild_ke_k_put_u32_le(p, 4304, 1818582820) + w29_rebuild_ke_k_put_u32_le(p, 4308, 537535078) + w29_rebuild_ke_k_put_u32_le(p, 4312, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4316, 1936028192) + w29_rebuild_ke_k_put_u32_le(p, 4320, 1600938341) + w29_rebuild_ke_k_put_u32_le(p, 4324, 544368996) + w29_rebuild_ke_k_put_u32_le(p, 4328, 1683956770) + w29_rebuild_ke_k_put_u32_le(p, 4332, 170029673) + w29_rebuild_ke_k_put_u32_le(p, 4336, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4340, 1886724128) + w29_rebuild_ke_k_put_u32_le(p, 4344, 1702125924) + w29_rebuild_ke_k_put_u32_le(p, 4348, 673463652);
effect(mmap) fn init_w_68(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4352, 1685091624) + w29_rebuild_ke_k_put_u32_le(p, 4356, 1684370529) + w29_rebuild_ke_k_put_u32_le(p, 4360, 824191776) + w29_rebuild_ke_k_put_u32_le(p, 4364, 537536809) + w29_rebuild_ke_k_put_u32_le(p, 4368, 1696604192) + w29_rebuild_ke_k_put_u32_le(p, 4372, 174420844) + w29_rebuild_ke_k_put_u32_le(p, 4376, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4380, 1667571744) + w29_rebuild_ke_k_put_u32_le(p, 4384, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 4388, 1381978951) + w29_rebuild_ke_k_put_u32_le(p, 4392, 1230324293) + w29_rebuild_ke_k_put_u32_le(p, 4396, 1264534604) + w29_rebuild_ke_k_put_u32_le(p, 4400, 1162760773) + w29_rebuild_ke_k_put_u32_le(p, 4404, 1144869708) + w29_rebuild_ke_k_put_u32_le(p, 4408, 1413892434) + w29_rebuild_ke_k_put_u32_le(p, 4412, 1918989344);
effect(mmap) fn init_w_69(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4416, 1031038311) + w29_rebuild_ke_k_put_u32_le(p, 4420, 1634623268) + w29_rebuild_ke_k_put_u32_le(p, 4424, 1663067501) + w29_rebuild_ke_k_put_u32_le(p, 4428, 1768779119) + w29_rebuild_ke_k_put_u32_le(p, 4432, 1684370548) + w29_rebuild_ke_k_put_u32_le(p, 4436, 1667179581) + w29_rebuild_ke_k_put_u32_le(p, 4440, 1914729077) + w29_rebuild_ke_k_put_u32_le(p, 4444, 1769300581) + w29_rebuild_ke_k_put_u32_le(p, 4448, 608007276) + w29_rebuild_ke_k_put_u32_le(p, 4452, 573663327) + w29_rebuild_ke_k_put_u32_le(p, 4456, 841367072) + w29_rebuild_ke_k_put_u32_le(p, 4460, 538976266) + w29_rebuild_ke_k_put_u32_le(p, 4464, 1679826976) + w29_rebuild_ke_k_put_u32_le(p, 4468, 1952868722) + w29_rebuild_ke_k_put_u32_le(p, 4472, 673719357) + w29_rebuild_ke_k_put_u32_le(p, 4476, 1718186596);
effect(mmap) fn init_w_70(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4480, 539697268) + w29_rebuild_ke_k_put_u32_le(p, 4484, 170469681) + w29_rebuild_ke_k_put_u32_le(p, 4488, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4492, 537553254) + w29_rebuild_ke_k_put_u32_le(p, 4496, 174679584) + w29_rebuild_ke_k_put_u32_le(p, 4500, 1797267466) + w29_rebuild_ke_k_put_u32_le(p, 4504, 1701737061) + w29_rebuild_ke_k_put_u32_le(p, 4508, 608007020) + w29_rebuild_ke_k_put_u32_le(p, 4512, 1701521448) + w29_rebuild_ke_k_put_u32_le(p, 4516, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4520, 539697267) + w29_rebuild_ke_k_put_u32_le(p, 4524, 170469681) + w29_rebuild_ke_k_put_u32_le(p, 4528, 1930037885) + w29_rebuild_ke_k_put_u32_le(p, 4532, 1600351865) + w29_rebuild_ke_k_put_u32_le(p, 4536, 1801417575) + w29_rebuild_ke_k_put_u32_le(p, 4540, 1701737061);
effect(mmap) fn init_w_71(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4544, 1730289772) + w29_rebuild_ke_k_put_u32_le(p, 4548, 1969315699) + w29_rebuild_ke_k_put_u32_le(p, 4552, 1919903860) + w29_rebuild_ke_k_put_u32_le(p, 4556, 1600613993) + w29_rebuild_ke_k_put_u32_le(p, 4560, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 4564, 539126885) + w29_rebuild_ke_k_put_u32_le(p, 4568, 572530720) + w29_rebuild_ke_k_put_u32_le(p, 4572, 1819242356) + w29_rebuild_ke_k_put_u32_le(p, 4576, 1936142195) + w29_rebuild_ke_k_put_u32_le(p, 4580, 1952542253) + w29_rebuild_ke_k_put_u32_le(p, 4584, 761624169) + w29_rebuild_ke_k_put_u32_le(p, 4588, 1752462689) + w29_rebuild_ke_k_put_u32_le(p, 4592, 1852404335) + w29_rebuild_ke_k_put_u32_le(p, 4596, 572531303) + w29_rebuild_ke_k_put_u32_le(p, 4600, 1752462689) + w29_rebuild_ke_k_put_u32_le(p, 4604, 1852404335);
effect(mmap) fn init_w_72(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4608, 1701535591) + w29_rebuild_ke_k_put_u32_le(p, 4612, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4616, 577988398) + w29_rebuild_ke_k_put_u32_le(p, 4620, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4624, 1601398562) + w29_rebuild_ke_k_put_u32_le(p, 4628, 1752462689) + w29_rebuild_ke_k_put_u32_le(p, 4632, 1852404335) + w29_rebuild_ke_k_put_u32_le(p, 4636, 1701535591) + w29_rebuild_ke_k_put_u32_le(p, 4640, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4644, 1718379822) + w29_rebuild_ke_k_put_u32_le(p, 4648, 538976290) + w29_rebuild_ke_k_put_u32_le(p, 4652, 538980384) + w29_rebuild_ke_k_put_u32_le(p, 4656, 540024881) + w29_rebuild_ke_k_put_u32_le(p, 4660, 892679714) + w29_rebuild_ke_k_put_u32_le(p, 4664, 808203827) + w29_rebuild_ke_k_put_u32_le(p, 4668, 170012716);
effect(mmap) fn init_w_73(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4672, 1668184435) + w29_rebuild_ke_k_put_u32_le(p, 4676, 1601398623) + w29_rebuild_ke_k_put_u32_le(p, 4680, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 4684, 572550245) + w29_rebuild_ke_k_put_u32_le(p, 4688, 1935635303) + w29_rebuild_ke_k_put_u32_le(p, 4692, 1868721529) + w29_rebuild_ke_k_put_u32_le(p, 4696, 1953718124) + w29_rebuild_ke_k_put_u32_le(p, 4700, 1600483951) + w29_rebuild_ke_k_put_u32_le(p, 4704, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 4708, 539126885) + w29_rebuild_ke_k_put_u32_le(p, 4712, 1869575202) + w29_rebuild_ke_k_put_u32_le(p, 4716, 1731162988) + w29_rebuild_ke_k_put_u32_le(p, 4720, 2037591411) + w29_rebuild_ke_k_put_u32_le(p, 4724, 1819239021) + w29_rebuild_ke_k_put_u32_le(p, 4728, 1869902637) + w29_rebuild_ke_k_put_u32_le(p, 4732, 539125106);
effect(mmap) fn init_w_74(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4736, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4740, 1836675874) + w29_rebuild_ke_k_put_u32_le(p, 4744, 1600941922) + w29_rebuild_ke_k_put_u32_le(p, 4748, 1919906931) + w29_rebuild_ke_k_put_u32_le(p, 4752, 1701535589) + w29_rebuild_ke_k_put_u32_le(p, 4756, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4760, 577988398) + w29_rebuild_ke_k_put_u32_le(p, 4764, 1936138784) + w29_rebuild_ke_k_put_u32_le(p, 4768, 1836675935) + w29_rebuild_ke_k_put_u32_le(p, 4772, 1600941922) + w29_rebuild_ke_k_put_u32_le(p, 4776, 1919906931) + w29_rebuild_ke_k_put_u32_le(p, 4780, 1701535589) + w29_rebuild_ke_k_put_u32_le(p, 4784, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4788, 1718379822) + w29_rebuild_ke_k_put_u32_le(p, 4792, 540024866) + w29_rebuild_ke_k_put_u32_le(p, 4796, 807416096);
effect(mmap) fn init_w_75(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4800, 842211872) + w29_rebuild_ke_k_put_u32_le(p, 4804, 808202284) + w29_rebuild_ke_k_put_u32_le(p, 4808, 2037582370) + w29_rebuild_ke_k_put_u32_le(p, 4812, 1734304622) + w29_rebuild_ke_k_put_u32_le(p, 4816, 1701535603) + w29_rebuild_ke_k_put_u32_le(p, 4820, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4824, 1936138784) + w29_rebuild_ke_k_put_u32_le(p, 4828, 1885430623) + w29_rebuild_ke_k_put_u32_le(p, 4832, 1802466399) + w29_rebuild_ke_k_put_u32_le(p, 4836, 1801416293) + w29_rebuild_ke_k_put_u32_le(p, 4840, 1701737061) + w29_rebuild_ke_k_put_u32_le(p, 4844, 538976876) + w29_rebuild_ke_k_put_u32_le(p, 4848, 1948393504) + w29_rebuild_ke_k_put_u32_le(p, 4852, 1936486255) + w29_rebuild_ke_k_put_u32_le(p, 4856, 762537775) + w29_rebuild_ke_k_put_u32_le(p, 4860, 762339683);
effect(mmap) fn init_w_76(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4864, 1953396082) + w29_rebuild_ke_k_put_u32_le(p, 4868, 577072489) + w29_rebuild_ke_k_put_u32_le(p, 4872, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4876, 1663180832) + w29_rebuild_ke_k_put_u32_le(p, 4880, 1952411745) + w29_rebuild_ke_k_put_u32_le(p, 4884, 1852140399) + w29_rebuild_ke_k_put_u32_le(p, 4888, 1919249247) + w29_rebuild_ke_k_put_u32_le(p, 4892, 778855790) + w29_rebuild_ke_k_put_u32_le(p, 4896, 539128679) + w29_rebuild_ke_k_put_u32_le(p, 4900, 572530720) + w29_rebuild_ke_k_put_u32_le(p, 4904, 1667199847) + w29_rebuild_ke_k_put_u32_le(p, 4908, 1952411745) + w29_rebuild_ke_k_put_u32_le(p, 4912, 1852140399) + w29_rebuild_ke_k_put_u32_le(p, 4916, 1919249247) + w29_rebuild_ke_k_put_u32_le(p, 4920, 778855790) + w29_rebuild_ke_k_put_u32_le(p, 4924, 577137765);
effect(mmap) fn init_w_77(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4928, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 4932, 807416109) + w29_rebuild_ke_k_put_u32_le(p, 4936, 572536096) + w29_rebuild_ke_k_put_u32_le(p, 4940, 2037582370) + w29_rebuild_ke_k_put_u32_le(p, 4944, 1734304622) + w29_rebuild_ke_k_put_u32_le(p, 4948, 1701535603) + w29_rebuild_ke_k_put_u32_le(p, 4952, 1818586738) + w29_rebuild_ke_k_put_u32_le(p, 4956, 1936138784) + w29_rebuild_ke_k_put_u32_le(p, 4960, 1701994847) + w29_rebuild_ke_k_put_u32_le(p, 4964, 1935630702) + w29_rebuild_ke_k_put_u32_le(p, 4968, 1701998435) + w29_rebuild_ke_k_put_u32_le(p, 4972, 1919249247) + w29_rebuild_ke_k_put_u32_le(p, 4976, 577529198) + w29_rebuild_ke_k_put_u32_le(p, 4980, 1948393504) + w29_rebuild_ke_k_put_u32_le(p, 4984, 1936486255) + w29_rebuild_ke_k_put_u32_le(p, 4988, 762537775);
effect(mmap) fn init_w_78(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 4992, 1852142177) + w29_rebuild_ke_k_put_u32_le(p, 4996, 538976865) + w29_rebuild_ke_k_put_u32_le(p, 5000, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 5004, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 5008, 1629626400) + w29_rebuild_ke_k_put_u32_le(p, 5012, 1634624882) + w29_rebuild_ke_k_put_u32_le(p, 5016, 1868788575) + w29_rebuild_ke_k_put_u32_le(p, 5020, 1801414002) + w29_rebuild_ke_k_put_u32_le(p, 5024, 1701737061) + w29_rebuild_ke_k_put_u32_le(p, 5028, 1936141932) + w29_rebuild_ke_k_put_u32_le(p, 5032, 572530722) + w29_rebuild_ke_k_put_u32_le(p, 5036, 1633645415) + w29_rebuild_ke_k_put_u32_le(p, 5040, 1634624882) + w29_rebuild_ke_k_put_u32_le(p, 5044, 1868788575) + w29_rebuild_ke_k_put_u32_le(p, 5048, 1801414002) + w29_rebuild_ke_k_put_u32_le(p, 5052, 1701737061);
effect(mmap) fn init_w_79(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5056, 1818570348) + w29_rebuild_ke_k_put_u32_le(p, 5060, 538976870) + w29_rebuild_ke_k_put_u32_le(p, 5064, 807416109) + w29_rebuild_ke_k_put_u32_le(p, 5068, 572536096) + w29_rebuild_ke_k_put_u32_le(p, 5072, 587860514) + w29_rebuild_ke_k_put_u32_le(p, 5076, 1919243808) + w29_rebuild_ke_k_put_u32_le(p, 5080, 544826985) + w29_rebuild_ke_k_put_u32_le(p, 5084, 1935635303) + w29_rebuild_ke_k_put_u32_le(p, 5088, 1868721529) + w29_rebuild_ke_k_put_u32_le(p, 5092, 1953718124) + w29_rebuild_ke_k_put_u32_le(p, 5096, 1600483951) + w29_rebuild_ke_k_put_u32_le(p, 5100, 1701998435) + w29_rebuild_ke_k_put_u32_le(p, 5104, 1718379822) + w29_rebuild_ke_k_put_u32_le(p, 5108, 544434464) + w29_rebuild_ke_k_put_u32_le(p, 5112, 1869768058) + w29_rebuild_ke_k_put_u32_le(p, 5116, 1651076141);
effect(mmap) fn init_w_80(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5120, 1851859043) + w29_rebuild_ke_k_put_u32_le(p, 5124, 1213407332) + w29_rebuild_ke_k_put_u32_le(p, 5128, 909455937) + w29_rebuild_ke_k_put_u32_le(p, 5132, 1397577043) + w29_rebuild_ke_k_put_u32_le(p, 5136, 1935765536) + w29_rebuild_ke_k_put_u32_le(p, 5140, 544433523) + w29_rebuild_ke_k_put_u32_le(p, 5144, 1629515369) + w29_rebuild_ke_k_put_u32_le(p, 5148, 874540140) + w29_rebuild_ke_k_put_u32_le(p, 5152, 1869575200) + w29_rebuild_ke_k_put_u32_le(p, 5156, 1731162988) + w29_rebuild_ke_k_put_u32_le(p, 5160, 539635059) + w29_rebuild_ke_k_put_u32_le(p, 5164, 1936877924) + w29_rebuild_ke_k_put_u32_le(p, 5168, 1380926218) + w29_rebuild_ke_k_put_u32_le(p, 5172, 1279614789) + w29_rebuild_ke_k_put_u32_le(p, 5176, 606223686) + w29_rebuild_ke_k_put_u32_le(p, 5180, 1330660690);
effect(mmap) fn init_w_81(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5184, 1330598495) + w29_rebuild_ke_k_put_u32_le(p, 5188, 1869885268) + w29_rebuild_ke_k_put_u32_le(p, 5192, 796093551) + w29_rebuild_ke_k_put_u32_le(p, 5196, 1932358503) + w29_rebuild_ke_k_put_u32_le(p, 5200, 1868721529) + w29_rebuild_ke_k_put_u32_le(p, 5204, 1953705324) + w29_rebuild_ke_k_put_u32_le(p, 5208, 795177583) + w29_rebuild_ke_k_put_u32_le(p, 5212, 1935635303) + w29_rebuild_ke_k_put_u32_le(p, 5216, 1868721529) + w29_rebuild_ke_k_put_u32_le(p, 5220, 1953718124) + w29_rebuild_ke_k_put_u32_le(p, 5224, 1600483951) + w29_rebuild_ke_k_put_u32_le(p, 5228, 1701998435) + w29_rebuild_ke_k_put_u32_le(p, 5232, 1718379822) + w29_rebuild_ke_k_put_u32_le(p, 5236, 542837282) + w29_rebuild_ke_k_put_u32_le(p, 5240, 572553261) + w29_rebuild_ke_k_put_u32_le(p, 5244, 1380926244);
effect(mmap) fn init_w_82(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5248, 1279614789) + w29_rebuild_ke_k_put_u32_le(p, 5252, 1562387014) + w29_rebuild_ke_k_put_u32_le(p, 5256, 545029152) + w29_rebuild_ke_k_put_u32_le(p, 5260, 1667571835) + w29_rebuild_ke_k_put_u32_le(p, 5264, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 5268, 1381978951) + w29_rebuild_ke_k_put_u32_le(p, 5272, 1230324293) + w29_rebuild_ke_k_put_u32_le(p, 5276, 1264534604) + w29_rebuild_ke_k_put_u32_le(p, 5280, 1162760773) + w29_rebuild_ke_k_put_u32_le(p, 5284, 1178424140) + w29_rebuild_ke_k_put_u32_le(p, 5288, 541870401) + w29_rebuild_ke_k_put_u32_le(p, 5292, 1936943469) + w29_rebuild_ke_k_put_u32_le(p, 5296, 1030188649) + w29_rebuild_ke_k_put_u32_le(p, 5300, 1380926244) + w29_rebuild_ke_k_put_u32_le(p, 5304, 1279614789) + w29_rebuild_ke_k_put_u32_le(p, 5308, 1042293318);
effect(mmap) fn init_w_83(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5312, 540750374) + w29_rebuild_ke_k_put_u32_le(p, 5316, 1953069157) + w29_rebuild_ke_k_put_u32_le(p, 5320, 540750112) + w29_rebuild_ke_k_put_u32_le(p, 5324, 1751321213) + w29_rebuild_ke_k_put_u32_le(p, 5328, 1600873317) + w29_rebuild_ke_k_put_u32_le(p, 5332, 1869768058) + w29_rebuild_ke_k_put_u32_le(p, 5336, 1651076191) + w29_rebuild_ke_k_put_u32_le(p, 5340, 606216291) + w29_rebuild_ke_k_put_u32_le(p, 5344, 1163022147) + w29_rebuild_ke_k_put_u32_le(p, 5348, 1179403615) + w29_rebuild_ke_k_put_u32_le(p, 5352, 1158285858) + w29_rebuild_ke_k_put_u32_le(p, 5356, 1163875918) + w29_rebuild_ke_k_put_u32_le(p, 5360, 1027818840) + w29_rebuild_ke_k_put_u32_le(p, 5364, 1163011106) + w29_rebuild_ke_k_put_u32_le(p, 5368, 1381977936) + w29_rebuild_ke_k_put_u32_le(p, 5372, 794054479);
effect(mmap) fn init_w_84(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5376, 1718379891) + w29_rebuild_ke_k_put_u32_le(p, 5380, 1953722216) + w29_rebuild_ke_k_put_u32_le(p, 5384, 1920299053) + w29_rebuild_ke_k_put_u32_le(p, 5388, 1936141669) + w29_rebuild_ke_k_put_u32_le(p, 5392, 1852400175) + w29_rebuild_ke_k_put_u32_le(p, 5396, 1601398575) + w29_rebuild_ke_k_put_u32_le(p, 5400, 1601597029) + w29_rebuild_ke_k_put_u32_le(p, 5404, 1667594341) + w29_rebuild_ke_k_put_u32_le(p, 5408, 1718379822) + w29_rebuild_ke_k_put_u32_le(p, 5412, 1163069986) + w29_rebuild_ke_k_put_u32_le(p, 5416, 1163873345) + w29_rebuild_ke_k_put_u32_le(p, 5420, 574441036) + w29_rebuild_ke_k_put_u32_le(p, 5424, 1346720292) + w29_rebuild_ke_k_put_u32_le(p, 5428, 1330798415) + w29_rebuild_ke_k_put_u32_le(p, 5432, 1932481615) + w29_rebuild_ke_k_put_u32_le(p, 5436, 1885958755);
effect(mmap) fn init_w_85(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5440, 1882157940) + w29_rebuild_ke_k_put_u32_le(p, 5444, 761623157) + w29_rebuild_ke_k_put_u32_le(p, 5448, 1731162983) + w29_rebuild_ke_k_put_u32_le(p, 5452, 1701994355) + w29_rebuild_ke_k_put_u32_le(p, 5456, 1935762796) + w29_rebuild_ke_k_put_u32_le(p, 5460, 1702059877) + w29_rebuild_ke_k_put_u32_le(p, 5464, 1697541217) + w29_rebuild_ke_k_put_u32_le(p, 5468, 170026604) + w29_rebuild_ke_k_put_u32_le(p, 5472, 544370534) + w29_rebuild_ke_k_put_u32_le(p, 5476, 1763730527) + w29_rebuild_ke_k_put_u32_le(p, 5480, 173809774) + w29_rebuild_ke_k_put_u32_le(p, 5484, 606216224) + w29_rebuild_ke_k_put_u32_le(p, 5488, 1330660690) + w29_rebuild_ke_k_put_u32_le(p, 5492, 1330598495) + w29_rebuild_ke_k_put_u32_le(p, 5496, 1869885268) + w29_rebuild_ke_k_put_u32_le(p, 5500, 796093551);
effect(mmap) fn init_w_86(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5504, 1848472423) + w29_rebuild_ke_k_put_u32_le(p, 5508, 1986622561) + w29_rebuild_ke_k_put_u32_le(p, 5512, 1969302885) + w29_rebuild_ke_k_put_u32_le(p, 5516, 1919903860) + w29_rebuild_ke_k_put_u32_le(p, 5520, 577203817) + w29_rebuild_ke_k_put_u32_le(p, 5524, 537549856) + w29_rebuild_ke_k_put_u32_le(p, 5528, 1378099744) + w29_rebuild_ke_k_put_u32_le(p, 5532, 1599033413) + w29_rebuild_ke_k_put_u32_le(p, 5536, 1414483794) + w29_rebuild_ke_k_put_u32_le(p, 5540, 1869575215) + w29_rebuild_ke_k_put_u32_le(p, 5544, 1731162988) + w29_rebuild_ke_k_put_u32_le(p, 5548, 2037591411) + w29_rebuild_ke_k_put_u32_le(p, 5552, 1819239021) + w29_rebuild_ke_k_put_u32_le(p, 5556, 1869902637) + w29_rebuild_ke_k_put_u32_le(p, 5560, 539125106) + w29_rebuild_ke_k_put_u32_le(p, 5564, 538970716);
effect(mmap) fn init_w_87(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5568, 1163011106) + w29_rebuild_ke_k_put_u32_le(p, 5572, 1381977936) + w29_rebuild_ke_k_put_u32_le(p, 5576, 794054479) + w29_rebuild_ke_k_put_u32_le(p, 5580, 1819242356) + w29_rebuild_ke_k_put_u32_le(p, 5584, 1936142195) + w29_rebuild_ke_k_put_u32_le(p, 5588, 1885430573) + w29_rebuild_ke_k_put_u32_le(p, 5592, 1853190701) + w29_rebuild_ke_k_put_u32_le(p, 5596, 1701669236) + w29_rebuild_ke_k_put_u32_le(p, 5600, 173809698) + w29_rebuild_ke_k_put_u32_le(p, 5604, 606216224) + w29_rebuild_ke_k_put_u32_le(p, 5608, 1330660690) + w29_rebuild_ke_k_put_u32_le(p, 5612, 1330598495) + w29_rebuild_ke_k_put_u32_le(p, 5616, 1869885268) + w29_rebuild_ke_k_put_u32_le(p, 5620, 796093551) + w29_rebuild_ke_k_put_u32_le(p, 5624, 1630368615) + w29_rebuild_ke_k_put_u32_le(p, 5628, 1634624882);
effect(mmap) fn init_w_88(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5632, 1679833890) + w29_rebuild_ke_k_put_u32_le(p, 5636, 538970735) + w29_rebuild_ke_k_put_u32_le(p, 5640, 555771497) + w29_rebuild_ke_k_put_u32_le(p, 5644, 1159995936) + w29_rebuild_ke_k_put_u32_le(p, 5648, 1163875918) + w29_rebuild_ke_k_put_u32_le(p, 5652, 574834008) + w29_rebuild_ke_k_put_u32_le(p, 5656, 1394876960) + w29_rebuild_ke_k_put_u32_le(p, 5660, 1598832965) + w29_rebuild_ke_k_put_u32_le(p, 5664, 575032389) + w29_rebuild_ke_k_put_u32_le(p, 5668, 1932340512) + w29_rebuild_ke_k_put_u32_le(p, 5672, 544435573) + w29_rebuild_ke_k_put_u32_le(p, 5676, 1683956770) + w29_rebuild_ke_k_put_u32_le(p, 5680, 792600610) + w29_rebuild_ke_k_put_u32_le(p, 5684, 796288356) + w29_rebuild_ke_k_put_u32_le(p, 5688, 1819047278) + w29_rebuild_ke_k_put_u32_le(p, 5692, 641610272);
effect(mmap) fn init_w_89(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5696, 1948269361) + w29_rebuild_ke_k_put_u32_le(p, 5700, 175007080) + w29_rebuild_ke_k_put_u32_le(p, 5704, 538976288) + w29_rebuild_ke_k_put_u32_le(p, 5708, 1869112165) + w29_rebuild_ke_k_put_u32_le(p, 5712, 1397170720) + w29_rebuild_ke_k_put_u32_le(p, 5716, 1111839327) + w29_rebuild_ke_k_put_u32_le(p, 5720, 1145850197) + w29_rebuild_ke_k_put_u32_le(p, 5724, 1380272991) + w29_rebuild_ke_k_put_u32_le(p, 5728, 1397507406) + w29_rebuild_ke_k_put_u32_le(p, 5732, 1229014589) + w29_rebuild_ke_k_put_u32_le(p, 5736, 1752375372) + w29_rebuild_ke_k_put_u32_le(p, 5740, 909455969) + w29_rebuild_ke_k_put_u32_le(p, 5744, 1936553331) + w29_rebuild_ke_k_put_u32_le(p, 5748, 1767990879) + w29_rebuild_ke_k_put_u32_le(p, 5752, 1029989740) + w29_rebuild_ke_k_put_u32_le(p, 5756, 577003300);
effect(mmap) fn init_w_90(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5760, 841367072) + w29_rebuild_ke_k_put_u32_le(p, 5764, 538976266) + w29_rebuild_ke_k_put_u32_le(p, 5768, 1769497888) + w29_rebuild_ke_k_put_u32_le(p, 5772, 170991732) + w29_rebuild_ke_k_put_u32_le(p, 5776, 1768300576) + w29_rebuild_ke_k_put_u32_le(p, 5780, 1852793866) + w29_rebuild_ke_k_put_u32_le(p, 5784, 1762265701) + w29_rebuild_ke_k_put_u32_le(p, 5788, 542842982) + w29_rebuild_ke_k_put_u32_le(p, 5792, 1330455586) + w29_rebuild_ke_k_put_u32_le(p, 5796, 539116868) + w29_rebuild_ke_k_put_u32_le(p, 5800, 1663180861) + w29_rebuild_ke_k_put_u32_le(p, 5804, 1801676136) + w29_rebuild_ke_k_put_u32_le(p, 5808, 542973986) + w29_rebuild_ke_k_put_u32_le(p, 5812, 1528833574) + w29_rebuild_ke_k_put_u32_le(p, 5816, 1680089632) + w29_rebuild_ke_k_put_u32_le(p, 5820, 1952868722);
effect(mmap) fn init_w_91(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5824, 1848451106) + w29_rebuild_ke_k_put_u32_le(p, 5828, 540024933) + w29_rebuild_ke_k_put_u32_le(p, 5832, 1948269405) + w29_rebuild_ke_k_put_u32_le(p, 5836, 175007080) + w29_rebuild_ke_k_put_u32_le(p, 5840, 1667571744) + w29_rebuild_ke_k_put_u32_le(p, 5844, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 5848, 1381978951) + w29_rebuild_ke_k_put_u32_le(p, 5852, 1230324293) + w29_rebuild_ke_k_put_u32_le(p, 5856, 1264534604) + w29_rebuild_ke_k_put_u32_le(p, 5860, 1162760773) + w29_rebuild_ke_k_put_u32_le(p, 5864, 1178424140) + w29_rebuild_ke_k_put_u32_le(p, 5868, 541870401) + w29_rebuild_ke_k_put_u32_le(p, 5872, 1701080941) + w29_rebuild_ke_k_put_u32_le(p, 5876, 1701339965) + w29_rebuild_ke_k_put_u32_le(p, 5880, 1797286755) + w29_rebuild_ke_k_put_u32_le(p, 5884, 1701737061);
effect(mmap) fn init_w_92(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5888, 608007020) + w29_rebuild_ke_k_put_u32_le(p, 5892, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 5896, 544435301) + w29_rebuild_ke_k_put_u32_le(p, 5900, 1701998435) + w29_rebuild_ke_k_put_u32_le(p, 5904, 1679831357) + w29_rebuild_ke_k_put_u32_le(p, 5908, 1952868722) + w29_rebuild_ke_k_put_u32_le(p, 5912, 1919165501) + w29_rebuild_ke_k_put_u32_le(p, 5916, 578053737) + w29_rebuild_ke_k_put_u32_le(p, 5920, 841367072) + w29_rebuild_ke_k_put_u32_le(p, 5924, 1696604170) + w29_rebuild_ke_k_put_u32_le(p, 5928, 544500088) + w29_rebuild_ke_k_put_u32_le(p, 5932, 1768294961) + w29_rebuild_ke_k_put_u32_le(p, 5936, 1667566090) + w29_rebuild_ke_k_put_u32_le(p, 5940, 572551016) + w29_rebuild_ke_k_put_u32_le(p, 5944, 1381978951) + w29_rebuild_ke_k_put_u32_le(p, 5948, 1230324293);
effect(mmap) fn init_w_93(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 5952, 1264534604) + w29_rebuild_ke_k_put_u32_le(p, 5956, 1162760773) + w29_rebuild_ke_k_put_u32_le(p, 5960, 1346196300) + w29_rebuild_ke_k_put_u32_le(p, 5964, 542331713) + w29_rebuild_ke_k_put_u32_le(p, 5968, 1701080941) + w29_rebuild_ke_k_put_u32_le(p, 5972, 1330455613) + w29_rebuild_ke_k_put_u32_le(p, 5976, 1797276996) + w29_rebuild_ke_k_put_u32_le(p, 5980, 1701737061) + w29_rebuild_ke_k_put_u32_le(p, 5984, 608007020) + w29_rebuild_ke_k_put_u32_le(p, 5988, 1852990827) + w29_rebuild_ke_k_put_u32_le(p, 5992, 544435301) + w29_rebuild_ke_k_put_u32_le(p, 5996, 1701998435) + w29_rebuild_ke_k_put_u32_le(p, 6000, 2048930109) + w29_rebuild_ke_k_put_u32_le(p, 6004, 1601139301) + w29_rebuild_ke_k_put_u32_le(p, 6008, 1667393900) + w29_rebuild_ke_k_put_u32_le(p, 6012, 1679831357);
effect(mmap) fn init_w_94(p:int) -> int = w29_rebuild_ke_k_put_u32_le(p, 6016, 826111077) + w29_rebuild_ke_k_put_u32_le(p, 6020, 1769104416) + w29_rebuild_ke_k_put_u32_le(p, 6024, 608007270) + w29_rebuild_ke_k_put_u32_le(p, 6028, 1718186596) + w29_rebuild_ke_k_put_u32_le(p, 6032, 1886724212) + w29_rebuild_ke_k_put_u32_le(p, 6036, 1702125924) + w29_rebuild_ke_k_put_u32_le(p, 6040, 1965309284) + w29_rebuild_ke_k_put_u32_le(p, 6044, 1952539760) + w29_rebuild_ke_k_put_u32_le(p, 6048, 170026085) + w29_rebuild_ke_k_put_u32_le(p, 6052, 0);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p);
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p);
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
/// Rebuild kernels deterministically.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let argv = mem + 32768 + ip * 0 in
  let envp = mem + 33792 in
  let st = mem + 34816 in
  let ua = w29_rebuild_ke_k_put_u64_le(argv, 0, pool + 0) + w29_rebuild_ke_k_put_u64_le(argv, 8, pool + 10) + w29_rebuild_ke_k_put_u64_le(argv, 16, pool + 187) + w29_rebuild_ke_k_put_u64_le(argv, 24, pool + 13) in
  let us = w29_rebuild_ke_k_put_u64_le(st, 0, argc) + w29_rebuild_ke_k_put_u64_le(st, 8, argv) in
  let ncopied = iterate(copy_arg_step, 16 + (ua + us) * 0, 0, st) in
  let un = w29_rebuild_ke_k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = w29_rebuild_ke_k_put_u64_le(envp, 0, pool + 15) + w29_rebuild_ke_k_put_u64_le(envp, 8, pool + 81) + w29_rebuild_ke_k_put_u64_le(envp, 16, pool + 108) + w29_rebuild_ke_k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
