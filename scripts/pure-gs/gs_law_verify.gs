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
// gs-law-verify.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 10).
// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn copy_arg_step(acc:int, i:int, st:int) -> int =
  let argc = k_get_u64_le(st, 0) in
  let argv = k_get_u64_le(st, 8) in
  let ai = i + 1 in
  ai >= argc ? acc :
  let p = cli_argv_ptr(ai) in
  let u = k_put_u64_le(argv, (i + 4) * 8, p) in
  acc + 1 + u * 0;
effect(mmap) fn init_w_0(p:int) -> int = k_put_u32_le(p, 0, 1852400175) + k_put_u32_le(p, 4, 1935761967) + k_put_u32_le(p, 8, 1663893608) + k_put_u32_le(p, 12, 1342201600) + k_put_u32_le(p, 16, 1028150337) + k_put_u32_le(p, 20, 1920169263) + k_put_u32_le(p, 24, 1668246575) + k_put_u32_le(p, 28, 1932487777) + k_put_u32_le(p, 32, 980314466) + k_put_u32_le(p, 36, 1920169263) + k_put_u32_le(p, 40, 1668246575) + k_put_u32_le(p, 44, 1647275105) + k_put_u32_le(p, 48, 792358505) + k_put_u32_le(p, 52, 796029813) + k_put_u32_le(p, 56, 1852400243) + k_put_u32_le(p, 60, 1937059642);
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 1768042354) + k_put_u32_le(p, 68, 1932474990) + k_put_u32_le(p, 72, 980314466) + k_put_u32_le(p, 76, 1852400175) + k_put_u32_le(p, 80, 1297041408) + k_put_u32_le(p, 84, 1915698501) + k_put_u32_le(p, 88, 7630703) + k_put_u32_le(p, 92, 1096762188) + k_put_u32_le(p, 96, 1128090700) + k_put_u32_le(p, 100, 790700800) + k_put_u32_le(p, 104, 795765090) + k_put_u32_le(p, 108, 587884659) + k_put_u32_le(p, 112, 1818841120) + k_put_u32_le(p, 116, 544366956) + k_put_u32_le(p, 120, 1159739957) + k_put_u32_le(p, 124, 1969448312);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 1818386804) + k_put_u32_le(p, 132, 1866735717) + k_put_u32_le(p, 136, 1852399981) + k_put_u32_le(p, 140, 2002865184) + k_put_u32_le(p, 144, 1461724704) + k_put_u32_le(p, 148, 1701737577) + k_put_u32_le(p, 152, 1444967283) + k_put_u32_le(p, 156, 1718186597) + k_put_u32_le(p, 160, 544367977) + k_put_u32_le(p, 164, 1866670123) + k_put_u32_le(p, 168, 1702129269) + k_put_u32_le(p, 172, 1635280242) + k_put_u32_le(p, 176, 1701605485) + k_put_u32_le(p, 180, 1735279904) + k_put_u32_le(p, 184, 778399337) + k_put_u32_le(p, 188, 1344283402);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 543519349) + k_put_u32_le(p, 196, 1230196560) + k_put_u32_le(p, 200, 1752375384) + k_put_u32_le(p, 204, 1881156384) + k_put_u32_le(p, 208, 761623157) + k_put_u32_le(p, 212, 1730171719) + k_put_u32_le(p, 216, 1634492275) + k_put_u32_le(p, 220, 2019909495) + k_put_u32_le(p, 224, 1667330676) + k_put_u32_le(p, 228, 1818570356) + k_put_u32_le(p, 232, 539697254) + k_put_u32_le(p, 236, 1869768058) + k_put_u32_le(p, 240, 1651076141) + k_put_u32_le(p, 244, 1397170275) + k_put_u32_le(p, 248, 758207264) + k_put_u32_le(p, 252, 1663055187);
effect(mmap) fn init_w_4(p:int) -> int = k_put_u32_le(p, 256, 1768975727) + k_put_u32_le(p, 260, 544367980) + k_put_u32_le(p, 264, 1629499432) + k_put_u32_le(p, 268, 539782007) + k_put_u32_le(p, 272, 1867391024) + k_put_u32_le(p, 276, 539780452) + k_put_u32_le(p, 280, 2035294256) + k_put_u32_le(p, 284, 1852794996) + k_put_u32_le(p, 288, 540024876) + k_put_u32_le(p, 292, 544695662) + k_put_u32_le(p, 296, 539779886) + k_put_u32_le(p, 300, 1949245488) + k_put_u32_le(p, 304, 774467693) + k_put_u32_le(p, 308, 587866890) + k_put_u32_le(p, 312, 1918980128) + k_put_u32_le(p, 316, 544433523);
effect(mmap) fn init_w_5(p:int) -> int = k_put_u32_le(p, 320, 543976545) + k_put_u32_le(p, 324, 2002873440) + k_put_u32_le(p, 328, 1634614304) + k_put_u32_le(p, 332, 540960109) + k_put_u32_le(p, 336, 1768038523) + k_put_u32_le(p, 340, 980640878) + k_put_u32_le(p, 344, 1852193824) + k_put_u32_le(p, 348, 1528838974) + k_put_u32_le(p, 352, 1852139639) + k_put_u32_le(p, 356, 1698439226) + k_put_u32_le(p, 360, 542980926) + k_put_u32_le(p, 364, 1937075547) + k_put_u32_le(p, 368, 1008745076) + k_put_u32_le(p, 372, 1564163685) + k_put_u32_le(p, 376, 1868978976) + k_put_u32_le(p, 380, 1684628082);
effect(mmap) fn init_w_6(p:int) -> int = k_put_u32_le(p, 384, 1698439226) + k_put_u32_le(p, 388, 542980926) + k_put_u32_le(p, 392, 1853122935) + k_put_u32_le(p, 396, 980644709) + k_put_u32_le(p, 400, 744564768) + k_put_u32_le(p, 404, 539779616) + k_put_u32_le(p, 408, 690892334) + k_put_u32_le(p, 412, 540949792) + k_put_u32_le(p, 416, 1701869669) + k_put_u32_le(p, 420, 1684370531) + k_put_u32_le(p, 424, 1618812987) + k_put_u32_le(p, 428, 1646273290) + k_put_u32_le(p, 432, 1801678700) + k_put_u32_le(p, 436, 1852383347) + k_put_u32_le(p, 440, 1852128288) + k_put_u32_le(p, 444, 779711092);
effect(mmap) fn init_w_7(p:int) -> int = k_put_u32_le(p, 448, 540963687) + k_put_u32_le(p, 452, 1970040872) + k_put_u32_le(p, 456, 1920213107) + k_put_u32_le(p, 460, 1769172577) + k_put_u32_le(p, 464, 1702259060) + k_put_u32_le(p, 468, 1668246560) + k_put_u32_le(p, 472, 1763732577) + k_put_u32_le(p, 476, 1919905901) + k_put_u32_le(p, 480, 740914036) + k_put_u32_le(p, 484, 1836016416) + k_put_u32_le(p, 488, 1701603696) + k_put_u32_le(p, 492, 543236211) + k_put_u32_le(p, 496, 1869768058) + k_put_u32_le(p, 500, 1651076141) + k_put_u32_le(p, 504, 1970282595) + k_put_u32_le(p, 508, 1194157426);
effect(mmap) fn init_w_8(p:int) -> int = k_put_u32_le(p, 512, 539167315) + k_put_u32_le(p, 516, 1769104758) + k_put_u32_le(p, 520, 1633904998) + k_put_u32_le(p, 524, 1852795252) + k_put_u32_le(p, 528, 1918986272) + k_put_u32_le(p, 532, 1936942446) + k_put_u32_le(p, 536, 1634301472) + k_put_u32_le(p, 540, 758207264) + k_put_u32_le(p, 544, 539768147) + k_put_u32_le(p, 548, 1667594341) + k_put_u32_le(p, 552, 1936028789) + k_put_u32_le(p, 556, 544500000) + k_put_u32_le(p, 560, 1769234798) + k_put_u32_le(p, 564, 2037146998) + k_put_u32_le(p, 568, 544108320) + k_put_u32_le(p, 572, 543516788);
effect(mmap) fn init_w_9(p:int) -> int = k_put_u32_le(p, 576, 743788611) + k_put_u32_le(p, 580, 1684955424) + k_put_u32_le(p, 584, 1767990816) + k_put_u32_le(p, 588, 1663071084) + k_put_u32_le(p, 592, 1702063980) + k_put_u32_le(p, 596, 539167332) + k_put_u32_le(p, 600, 1752459639) + k_put_u32_le(p, 604, 544104736) + k_put_u32_le(p, 608, 1667332197) + k_put_u32_le(p, 612, 1868767348) + k_put_u32_le(p, 616, 1702129269) + k_put_u32_le(p, 620, 1635280242) + k_put_u32_le(p, 624, 1701605485) + k_put_u32_le(p, 628, 544108320) + k_put_u32_le(p, 632, 544829025) + k_put_u32_le(p, 636, 1819240822);
effect(mmap) fn init_w_10(p:int) -> int = k_put_u32_le(p, 640, 1869182049) + k_put_u32_le(p, 644, 587869806) + k_put_u32_le(p, 648, 1428169482) + k_put_u32_le(p, 652, 1701273971) + k_put_u32_le(p, 656, 539167290) + k_put_u32_le(p, 660, 1668489248) + k_put_u32_le(p, 664, 1953524082) + k_put_u32_le(p, 668, 1936142195) + k_put_u32_le(p, 672, 2002873389) + k_put_u32_le(p, 676, 1919252013) + k_put_u32_le(p, 680, 779708009) + k_put_u32_le(p, 684, 1008756851) + k_put_u32_le(p, 688, 1920233061) + k_put_u32_le(p, 692, 1936141945) + k_put_u32_le(p, 696, 539167294) + k_put_u32_le(p, 700, 1668489248);
effect(mmap) fn init_w_11(p:int) -> int = k_put_u32_le(p, 704, 1953524082) + k_put_u32_le(p, 708, 1936142195) + k_put_u32_le(p, 712, 2002873389) + k_put_u32_le(p, 716, 1919252013) + k_put_u32_le(p, 720, 779708009) + k_put_u32_le(p, 724, 757098611) + k_put_u32_le(p, 728, 1919509549) + k_put_u32_le(p, 732, 1768176672) + k_put_u32_le(p, 736, 1952671090) + k_put_u32_le(p, 740, 1048146543) + k_put_u32_le(p, 744, 1952805642) + k_put_u32_le(p, 748, 1969564960) + k_put_u32_le(p, 752, 1718159882) + k_put_u32_le(p, 756, 572545824) + k_put_u32_le(p, 760, 539108132) + k_put_u32_le(p, 764, 544500781);
effect(mmap) fn init_w_12(p:int) -> int = k_put_u32_le(p, 768, 995958833) + k_put_u32_le(p, 772, 1701344288) + k_put_u32_le(p, 776, 538970734) + k_put_u32_le(p, 780, 1869112165) + k_put_u32_le(p, 784, 1934959136) + k_put_u32_le(p, 788, 979724129) + k_put_u32_le(p, 792, 1919120160) + k_put_u32_le(p, 796, 1937010793) + k_put_u32_le(p, 800, 762537775) + k_put_u32_le(p, 804, 762798444) + k_put_u32_le(p, 808, 1769104758) + k_put_u32_le(p, 812, 1932425574) + k_put_u32_le(p, 816, 1698439272) + k_put_u32_le(p, 820, 2037544046) + k_put_u32_le(p, 824, 1047750446) + k_put_u32_le(p, 828, 757103648);
effect(mmap) fn init_w_13(p:int) -> int = k_put_u32_le(p, 832, 1919509549) + k_put_u32_le(p, 836, 1768176672) + k_put_u32_le(p, 840, 1952671090) + k_put_u32_le(p, 844, 1048146543) + k_put_u32_le(p, 848, 641605666) + k_put_u32_le(p, 852, 538970674) + k_put_u32_le(p, 856, 1953069157) + k_put_u32_le(p, 860, 1711944224) + k_put_u32_le(p, 864, 1762265705) + k_put_u32_le(p, 868, 542842982) + k_put_u32_le(p, 872, 573645858) + k_put_u32_le(p, 876, 572538144) + k_put_u32_le(p, 880, 1768172845) + k_put_u32_le(p, 884, 1562387058) + k_put_u32_le(p, 888, 1752440891) + k_put_u32_le(p, 892, 537554533);
effect(mmap) fn init_w_14(p:int) -> int = k_put_u32_le(p, 896, 572545824) + k_put_u32_le(p, 900, 539108132) + k_put_u32_le(p, 904, 543516461) + k_put_u32_le(p, 908, 542974002) + k_put_u32_le(p, 912, 2065726588) + k_put_u32_le(p, 916, 1751344416) + k_put_u32_le(p, 920, 1193418863) + k_put_u32_le(p, 924, 1095524179) + k_put_u32_le(p, 928, 1380278103) + k_put_u32_le(p, 932, 978472786) + k_put_u32_le(p, 936, 1680682272) + k_put_u32_le(p, 940, 1914729065) + k_put_u32_le(p, 944, 1769304421) + k_put_u32_le(p, 948, 544433522) + k_put_u32_le(p, 952, 1919509564) + k_put_u32_le(p, 956, 1869898597);
effect(mmap) fn init_w_15(p:int) -> int = k_put_u32_le(p, 960, 574519666) + k_put_u32_le(p, 964, 841367072) + k_put_u32_le(p, 968, 2019893307) + k_put_u32_le(p, 972, 840987753) + k_put_u32_le(p, 976, 175972411) + k_put_u32_le(p, 980, 1229201440) + k_put_u32_le(p, 984, 1096048466) + k_put_u32_le(p, 988, 1413826386) + k_put_u32_le(p, 992, 841228861) + k_put_u32_le(p, 996, 538970658) + k_put_u32_le(p, 1000, 1680679003) + k_put_u32_le(p, 1004, 1143218720) + k_put_u32_le(p, 1008, 1415533129) + k_put_u32_le(p, 1012, 1162302017) + k_put_u32_le(p, 1016, 1562387028) + k_put_u32_le(p, 1020, 545029152);
effect(mmap) fn init_w_16(p:int) -> int = k_put_u32_le(p, 1024, 1667571835) + k_put_u32_le(p, 1028, 572551016) + k_put_u32_le(p, 1032, 1281315655) + k_put_u32_le(p, 1036, 1163876161) + k_put_u32_le(p, 1040, 1380930130) + k_put_u32_le(p, 1044, 1768759354) + k_put_u32_le(p, 1048, 1852404595) + k_put_u32_le(p, 1052, 1768169575) + k_put_u32_le(p, 1056, 1952671090) + k_put_u32_le(p, 1060, 981037679) + k_put_u32_le(p, 1064, 1229202464) + k_put_u32_le(p, 1068, 1096048466) + k_put_u32_le(p, 1072, 1413826386) + k_put_u32_le(p, 1076, 641605666) + k_put_u32_le(p, 1080, 1696611122) + k_put_u32_le(p, 1084, 544500088);
effect(mmap) fn init_w_17(p:int) -> int = k_put_u32_le(p, 1088, 2099264305) + k_put_u32_le(p, 1092, 1595940874) + k_put_u32_le(p, 1096, 1919509619) + k_put_u32_le(p, 1100, 1932468797) + k_put_u32_le(p, 1104, 1882158706) + k_put_u32_le(p, 1108, 1701474162) + k_put_u32_le(p, 1112, 796095587) + k_put_u32_le(p, 1116, 1663923047) + k_put_u32_le(p, 1120, 795173999) + k_put_u32_le(p, 1124, 1769104243) + k_put_u32_le(p, 1128, 577991792) + k_put_u32_le(p, 1132, 1595940874) + k_put_u32_le(p, 1136, 1919509618) + k_put_u32_le(p, 1140, 1126704189) + k_put_u32_le(p, 1144, 1413566532) + k_put_u32_le(p, 1148, 1663057224);
effect(mmap) fn init_w_18(p:int) -> int = k_put_u32_le(p, 1152, 757932132) + k_put_u32_le(p, 1156, 1596203552) + k_put_u32_le(p, 1160, 1919509619) + k_put_u32_le(p, 1164, 573451823) + k_put_u32_le(p, 1168, 539371040) + k_put_u32_le(p, 1172, 694450032) + k_put_u32_le(p, 1176, 1830821898) + k_put_u32_le(p, 1180, 1919509611) + k_put_u32_le(p, 1184, 544222496) + k_put_u32_le(p, 1188, 1918837794) + k_put_u32_le(p, 1192, 796027236) + k_put_u32_le(p, 1196, 762537774) + k_put_u32_le(p, 1200, 1751343459) + k_put_u32_le(p, 1204, 537535077) + k_put_u32_le(p, 1208, 2003066656) + k_put_u32_le(p, 1212, 1030451823);
effect(mmap) fn init_w_19(p:int) -> int = k_put_u32_le(p, 1216, 1918837794) + k_put_u32_le(p, 1220, 796027236) + k_put_u32_le(p, 1224, 762537774) + k_put_u32_le(p, 1228, 1751343459) + k_put_u32_le(p, 1232, 1731080037) + k_put_u32_le(p, 1236, 1634479475) + k_put_u32_le(p, 1240, 1768172919) + k_put_u32_le(p, 1244, 606350706) + k_put_u32_le(p, 1248, 538970658) + k_put_u32_le(p, 1252, 1768188781) + k_put_u32_le(p, 1256, 1882005618) + k_put_u32_le(p, 1260, 1596203552) + k_put_u32_le(p, 1264, 1919907684) + k_put_u32_le(p, 1268, 537535083) + k_put_u32_le(p, 1272, 1634890784) + k_put_u32_le(p, 1276, 1915166832);
effect(mmap) fn init_w_20(p:int) -> int = k_put_u32_le(p, 1280, 1915560045) + k_put_u32_le(p, 1284, 606216294) + k_put_u32_le(p, 1288, 1870095455) + k_put_u32_le(p, 1292, 656567154) + k_put_u32_le(p, 1296, 1230521632) + k_put_u32_le(p, 1300, 1430790228) + k_put_u32_le(p, 1304, 1313415248) + k_put_u32_le(p, 1308, 1163141204) + k_put_u32_le(p, 1312, 537546066) + k_put_u32_le(p, 1316, 1768316704) + k_put_u32_le(p, 1320, 1030972780) + k_put_u32_le(p, 1324, 1595947824) + k_put_u32_le(p, 1328, 1935960432) + k_put_u32_le(p, 1332, 170009149) + k_put_u32_le(p, 1336, 2002722848) + k_put_u32_le(p, 1340, 1600875617);
effect(mmap) fn init_w_21(p:int) -> int = k_put_u32_le(p, 1344, 690516839) + k_put_u32_le(p, 1348, 537557792) + k_put_u32_le(p, 1352, 1814044704) + k_put_u32_le(p, 1356, 1818321775) + k_put_u32_le(p, 1360, 1735876384) + k_put_u32_le(p, 1364, 1919509599) + k_put_u32_le(p, 1368, 824451645) + k_put_u32_le(p, 1372, 2002722850) + k_put_u32_le(p, 1376, 1701994343) + k_put_u32_le(p, 1380, 606223725) + k_put_u32_le(p, 1384, 1595941426) + k_put_u32_le(p, 1388, 1700751223) + k_put_u32_le(p, 1392, 538976266) + k_put_u32_le(p, 1396, 1919903264) + k_put_u32_le(p, 1400, 1735876384) + k_put_u32_le(p, 1404, 1763730783);
effect(mmap) fn init_w_22(p:int) -> int = k_put_u32_le(p, 1408, 606216302) + k_put_u32_le(p, 1412, 1600616287) + k_put_u32_le(p, 1416, 577923428) + k_put_u32_le(p, 1420, 540748335) + k_put_u32_le(p, 1424, 537554788) + k_put_u32_le(p, 1428, 538976288) + k_put_u32_le(p, 1432, 757095200) + k_put_u32_le(p, 1436, 606216293) + k_put_u32_le(p, 1440, 1600616287) + k_put_u32_le(p, 1444, 1562387045) + k_put_u32_le(p, 1448, 545029152) + k_put_u32_le(p, 1452, 1953394531) + k_put_u32_le(p, 1456, 1702194793) + k_put_u32_le(p, 1460, 538976266) + k_put_u32_le(p, 1464, 1763713056) + k_put_u32_le(p, 1468, 542842982);
effect(mmap) fn init_w_23(p:int) -> int = k_put_u32_le(p, 1472, 572548653) + k_put_u32_le(p, 1476, 1735876388) + k_put_u32_le(p, 1480, 539125087) + k_put_u32_le(p, 1484, 640032861) + k_put_u32_le(p, 1488, 572545824) + k_put_u32_le(p, 1492, 2002746148) + k_put_u32_le(p, 1496, 627400551) + k_put_u32_le(p, 1500, 2104715054) + k_put_u32_le(p, 1504, 1025581090) + k_put_u32_le(p, 1508, 1596203552) + k_put_u32_le(p, 1512, 1700751223) + k_put_u32_le(p, 1516, 995958818) + k_put_u32_le(p, 1520, 1701344288) + k_put_u32_le(p, 1524, 538970734) + k_put_u32_le(p, 1528, 538976288) + k_put_u32_le(p, 1532, 1919950880);
effect(mmap) fn init_w_24(p:int) -> int = k_put_u32_le(p, 1536, 1718906473) + k_put_u32_le(p, 1540, 1931814688) + k_put_u32_le(p, 1544, 539455068) + k_put_u32_le(p, 1548, 2002723874) + k_put_u32_le(p, 1552, 577068903) + k_put_u32_le(p, 1556, 538976266) + k_put_u32_le(p, 1560, 1696604192) + k_put_u32_le(p, 1564, 543582572) + k_put_u32_le(p, 1568, 1680679003) + k_put_u32_le(p, 1572, 1596203552) + k_put_u32_le(p, 1576, 1700751223) + k_put_u32_le(p, 1580, 542973986) + k_put_u32_le(p, 1584, 1528833574) + k_put_u32_le(p, 1588, 757080352) + k_put_u32_le(p, 1592, 606216268) + k_put_u32_le(p, 1596, 1600616287);
effect(mmap) fn init_w_25(p:int) -> int = k_put_u32_le(p, 1600, 1562387045) + k_put_u32_le(p, 1604, 539371040) + k_put_u32_le(p, 1608, 606216283) + k_put_u32_le(p, 1612, 1600616287) + k_put_u32_le(p, 1616, 577594738) + k_put_u32_le(p, 1620, 1952918816) + k_put_u32_le(p, 1624, 1562390816) + k_put_u32_le(p, 1628, 1752440891) + k_put_u32_le(p, 1632, 537554533) + k_put_u32_le(p, 1636, 538976288) + k_put_u32_le(p, 1640, 1595940896) + k_put_u32_le(p, 1644, 1802264951) + k_put_u32_le(p, 1648, 544434015) + k_put_u32_le(p, 1652, 2002723874) + k_put_u32_le(p, 1656, 577068903) + k_put_u32_le(p, 1660, 673719328);
effect(mmap) fn init_w_26(p:int) -> int = k_put_u32_le(p, 1664, 1600616287) + k_put_u32_le(p, 1668, 544040306) + k_put_u32_le(p, 1672, 691085357) + k_put_u32_le(p, 1676, 538970665) + k_put_u32_le(p, 1680, 538976288) + k_put_u32_le(p, 1684, 537553254) + k_put_u32_le(p, 1688, 1679826976) + k_put_u32_le(p, 1692, 174419567) + k_put_u32_le(p, 1696, 175972384) + k_put_u32_le(p, 1700, 1868963872) + k_put_u32_le(p, 1704, 1717510258) + k_put_u32_le(p, 1708, 544106784) + k_put_u32_le(p, 1712, 2002724900) + k_put_u32_le(p, 1716, 1600875617) + k_put_u32_le(p, 1720, 572552039) + k_put_u32_le(p, 1724, 1380533284);
effect(mmap) fn init_w_27(p:int) -> int = k_put_u32_le(p, 1728, 1380013151) + k_put_u32_le(p, 1732, 575948103) + k_put_u32_le(p, 1736, 2082485024) + k_put_u32_le(p, 1740, 1598245920) + k_put_u32_le(p, 1744, 1028410433) + k_put_u32_le(p, 1748, 1869815875) + k_put_u32_le(p, 1752, 992572530) + k_put_u32_le(p, 1756, 175072288) + k_put_u32_le(p, 1760, 538976288) + k_put_u32_le(p, 1764, 1030514783) + k_put_u32_le(p, 1768, 1595947824) + k_put_u32_le(p, 1772, 1029857652) + k_put_u32_le(p, 1776, 1919952932) + k_put_u32_le(p, 1780, 1718906473) + k_put_u32_le(p, 1784, 1952196384) + k_put_u32_le(p, 1788, 540748071);
effect(mmap) fn init_w_28(p:int) -> int = k_put_u32_le(p, 1792, 1818847351) + k_put_u32_le(p, 1796, 1179197541) + k_put_u32_le(p, 1800, 1914715475) + k_put_u32_le(p, 1804, 543449445) + k_put_u32_le(p, 1808, 1595961901) + k_put_u32_le(p, 1812, 2082499692) + k_put_u32_le(p, 1816, 542843004) + k_put_u32_le(p, 1820, 572550701) + k_put_u32_le(p, 1824, 1819041572) + k_put_u32_le(p, 1828, 995958818) + k_put_u32_le(p, 1832, 544171040) + k_put_u32_le(p, 1836, 1031040095) + k_put_u32_le(p, 1840, 1601905698) + k_put_u32_le(p, 1844, 606301292) + k_put_u32_le(p, 1848, 1819041659) + k_put_u32_le(p, 1852, 559621413);
effect(mmap) fn init_w_29(p:int) -> int = k_put_u32_le(p, 1856, 1886599771) + k_put_u32_le(p, 1860, 979723105) + k_put_u32_le(p, 1864, 2099928413) + k_put_u32_le(p, 1868, 540746365) + k_put_u32_le(p, 1872, 1702060387) + k_put_u32_le(p, 1876, 1596203552) + k_put_u32_le(p, 1880, 539128940) + k_put_u32_le(p, 1884, 572550761) + k_put_u32_le(p, 1888, 544694636) + k_put_u32_le(p, 1892, 759257890) + k_put_u32_le(p, 1896, 2049794394) + k_put_u32_le(p, 1900, 2083151199) + k_put_u32_le(p, 1904, 2002873378) + k_put_u32_le(p, 1908, 1952414500) + k_put_u32_le(p, 1912, 578642529) + k_put_u32_le(p, 1916, 1512915291);
effect(mmap) fn init_w_30(p:int) -> int = k_put_u32_le(p, 1920, 1601842529) + k_put_u32_le(p, 1924, 539568733) + k_put_u32_le(p, 1928, 1030514783) + k_put_u32_le(p, 1932, 1646279473) + k_put_u32_le(p, 1936, 1801545074) + k_put_u32_le(p, 1940, 540752672) + k_put_u32_le(p, 1944, 1667330917) + k_put_u32_le(p, 1948, 1868832827) + k_put_u32_le(p, 1952, 1008756078) + k_put_u32_le(p, 1956, 1596203552) + k_put_u32_le(p, 1960, 540746342) + k_put_u32_le(p, 1964, 606216283) + k_put_u32_le(p, 1968, 577529951) + k_put_u32_le(p, 1972, 1902456096) + k_put_u32_le(p, 1976, 1562390816) + k_put_u32_le(p, 1980, 545029152);
effect(mmap) fn init_w_31(p:int) -> int = k_put_u32_le(p, 1984, 1953394531) + k_put_u32_le(p, 1988, 1702194793) + k_put_u32_le(p, 1992, 538976266) + k_put_u32_le(p, 1996, 1768316704) + k_put_u32_le(p, 2000, 1030972780) + k_put_u32_le(p, 2004, 1596467236) + k_put_u32_le(p, 2008, 1701603686) + k_put_u32_le(p, 2012, 539697267) + k_put_u32_le(p, 2016, 170469681) + k_put_u32_le(p, 2020, 538976288) + k_put_u32_le(p, 2024, 2019846495) + k_put_u32_le(p, 2028, 1881678909) + k_put_u32_le(p, 2032, 1953393010) + k_put_u32_le(p, 2036, 623321190) + k_put_u32_le(p, 2040, 660878384) + k_put_u32_le(p, 2044, 1596203552);
effect(mmap) fn init_w_32(p:int) -> int = k_put_u32_le(p, 2048, 1701603686) + k_put_u32_le(p, 2052, 170467955) + k_put_u32_le(p, 2056, 538976288) + k_put_u32_le(p, 2060, 538970664) + k_put_u32_le(p, 2064, 538976288) + k_put_u32_le(p, 2068, 572548713) + k_put_u32_le(p, 2072, 1987212079) + k_put_u32_le(p, 2076, 1869770799) + k_put_u32_le(p, 2080, 1952671082) + k_put_u32_le(p, 2084, 1936142195) + k_put_u32_le(p, 2088, 1685021485) + k_put_u32_le(p, 2092, 1668493157) + k_put_u32_le(p, 2096, 1953524082) + k_put_u32_le(p, 2100, 1970286451) + k_put_u32_le(p, 2104, 1731028338) + k_put_u32_le(p, 2108, 1936142195);
effect(mmap) fn init_w_33(p:int) -> int = k_put_u32_le(p, 2112, 2002873439) + k_put_u32_le(p, 2116, 1919252063) + k_put_u32_le(p, 2120, 779708009) + k_put_u32_le(p, 2124, 577137765) + k_put_u32_le(p, 2128, 1596203552) + k_put_u32_le(p, 2132, 1042293350) + k_put_u32_le(p, 2136, 1596203552) + k_put_u32_le(p, 2140, 1919907684) + k_put_u32_le(p, 2144, 1596206955) + k_put_u32_le(p, 2148, 779641961) + k_put_u32_le(p, 2152, 578057583) + k_put_u32_le(p, 2156, 540946976) + k_put_u32_le(p, 2160, 1683956770) + k_put_u32_le(p, 2164, 1802661751) + k_put_u32_le(p, 2168, 1767842863) + k_put_u32_le(p, 2172, 1697544292);
effect(mmap) fn init_w_34(p:int) -> int = k_put_u32_le(p, 2176, 992113266) + k_put_u32_le(p, 2180, 1701344288) + k_put_u32_le(p, 2184, 538970734) + k_put_u32_le(p, 2188, 538976288) + k_put_u32_le(p, 2192, 1667571744) + k_put_u32_le(p, 2196, 807432040) + k_put_u32_le(p, 2200, 572538400) + k_put_u32_le(p, 2204, 2003066660) + k_put_u32_le(p, 2208, 795570799) + k_put_u32_le(p, 2212, 1684627236) + k_put_u32_le(p, 2216, 1668427384) + k_put_u32_le(p, 2220, 538970658) + k_put_u32_le(p, 2224, 538976288) + k_put_u32_le(p, 2228, 1702063205) + k_put_u32_le(p, 2232, 538976266) + k_put_u32_le(p, 2236, 538976288);
effect(mmap) fn init_w_35(p:int) -> int = k_put_u32_le(p, 2240, 1751344416) + k_put_u32_le(p, 2244, 1059332207) + k_put_u32_le(p, 2248, 572538400) + k_put_u32_le(p, 2252, 2003066660) + k_put_u32_le(p, 2256, 795570799) + k_put_u32_le(p, 2260, 1684627236) + k_put_u32_le(p, 2264, 1668427384) + k_put_u32_le(p, 2268, 538970658) + k_put_u32_le(p, 2272, 538976288) + k_put_u32_le(p, 2276, 537553254) + k_put_u32_le(p, 2280, 689971232) + k_put_u32_le(p, 2284, 537536032) + k_put_u32_le(p, 2288, 1595940896) + k_put_u32_le(p, 2292, 1935960432) + k_put_u32_le(p, 2296, 1596203581) + k_put_u32_le(p, 2300, 1935960432);
effect(mmap) fn init_w_36(p:int) -> int = k_put_u32_le(p, 2304, 572597280) + k_put_u32_le(p, 2308, 1679826954) + k_put_u32_le(p, 2312, 174419567) + k_put_u32_le(p, 2316, 1717510176) + k_put_u32_le(p, 2320, 1701603681) + k_put_u32_le(p, 2324, 170933604) + k_put_u32_le(p, 2328, 1868963872) + k_put_u32_le(p, 2332, 1885282418) + k_put_u32_le(p, 2336, 544106784) + k_put_u32_le(p, 2340, 1768972068) + k_put_u32_le(p, 2344, 540767076) + k_put_u32_le(p, 2348, 537554788) + k_put_u32_le(p, 2352, 1998594080) + k_put_u32_le(p, 2356, 544500065) + k_put_u32_le(p, 2360, 1885283362) + k_put_u32_le(p, 2364, 2088509474);
effect(mmap) fn init_w_37(p:int) -> int = k_put_u32_le(p, 2368, 1634098976) + k_put_u32_le(p, 2372, 1684368489) + k_put_u32_le(p, 2376, 537538877) + k_put_u32_le(p, 2380, 1852793888) + k_put_u32_le(p, 2384, 538970725) + k_put_u32_le(p, 2388, 1935765599) + k_put_u32_le(p, 2392, 1029989747) + k_put_u32_le(p, 2396, 1595947824) + k_put_u32_le(p, 2400, 1937203564) + k_put_u32_le(p, 2404, 540749885) + k_put_u32_le(p, 2408, 1953068895) + k_put_u32_le(p, 2412, 170933619) + k_put_u32_le(p, 2416, 1767841824) + k_put_u32_le(p, 2420, 537538877) + k_put_u32_le(p, 2424, 1768453920) + k_put_u32_le(p, 2428, 1528849772);
effect(mmap) fn init_w_38(p:int) -> int = k_put_u32_le(p, 2432, 1596203552) + k_put_u32_le(p, 2436, 757080681) + k_put_u32_le(p, 2440, 572548460) + k_put_u32_le(p, 2444, 1768316708) + k_put_u32_le(p, 2448, 577987948) + k_put_u32_le(p, 2452, 540761376) + k_put_u32_le(p, 2456, 537554788) + k_put_u32_le(p, 2460, 1595940896) + k_put_u32_le(p, 2464, 1031300201) + k_put_u32_le(p, 2468, 1919952932) + k_put_u32_le(p, 2472, 1718906473) + k_put_u32_le(p, 2476, 807741216) + k_put_u32_le(p, 2480, 539452468) + k_put_u32_le(p, 2484, 1767842850) + k_put_u32_le(p, 2488, 537536802) + k_put_u32_le(p, 2492, 1528832032);
effect(mmap) fn init_w_39(p:int) -> int = k_put_u32_le(p, 2496, 544419104) + k_put_u32_le(p, 2500, 1683956770) + k_put_u32_le(p, 2504, 1802661751) + k_put_u32_le(p, 2508, 1767842863) + k_put_u32_le(p, 2512, 1865316452) + k_put_u32_le(p, 2516, 539128949) + k_put_u32_le(p, 2520, 640032861) + k_put_u32_le(p, 2524, 1952539424) + k_put_u32_le(p, 2528, 1596203552) + k_put_u32_le(p, 2532, 1919907684) + k_put_u32_le(p, 2536, 1596206955) + k_put_u32_le(p, 2540, 779641961) + k_put_u32_le(p, 2544, 578057583) + k_put_u32_le(p, 2548, 538976266) + k_put_u32_le(p, 2552, 757095200) + k_put_u32_le(p, 2556, 606216307);
effect(mmap) fn init_w_40(p:int) -> int = k_put_u32_le(p, 2560, 1870095455) + k_put_u32_le(p, 2564, 607087474) + k_put_u32_le(p, 2568, 2019846495) + k_put_u32_le(p, 2572, 1920099630) + k_put_u32_le(p, 2576, 542973986) + k_put_u32_le(p, 2580, 1663051302) + k_put_u32_le(p, 2584, 572552289) + k_put_u32_le(p, 2588, 2003066660) + k_put_u32_le(p, 2592, 795570799) + k_put_u32_le(p, 2596, 1684627236) + k_put_u32_le(p, 2600, 1919233656) + k_put_u32_le(p, 2604, 1042293362) + k_put_u32_le(p, 2608, 537539110) + k_put_u32_le(p, 2612, 1595940896) + k_put_u32_le(p, 2616, 826106738) + k_put_u32_le(p, 2620, 538976266);
effect(mmap) fn init_w_41(p:int) -> int = k_put_u32_le(p, 2624, 757095200) + k_put_u32_le(p, 2628, 606216294) + k_put_u32_le(p, 2632, 1870095455) + k_put_u32_le(p, 2636, 607087474) + k_put_u32_le(p, 2640, 2019846495) + k_put_u32_le(p, 2644, 576942638) + k_put_u32_le(p, 2648, 639655200) + k_put_u32_le(p, 2652, 1179197478) + k_put_u32_le(p, 2656, 1914715475) + k_put_u32_le(p, 2660, 543449445) + k_put_u32_le(p, 2664, 1595961901) + k_put_u32_le(p, 2668, 1008755570) + k_put_u32_le(p, 2672, 1596203552) + k_put_u32_le(p, 2676, 1919907684) + k_put_u32_le(p, 2680, 1596206955) + k_put_u32_le(p, 2684, 779641961);
effect(mmap) fn init_w_42(p:int) -> int = k_put_u32_le(p, 2688, 170025842) + k_put_u32_le(p, 2692, 538976288) + k_put_u32_le(p, 2696, 1528850025) + k_put_u32_le(p, 2700, 1596203552) + k_put_u32_le(p, 2704, 539124594) + k_put_u32_le(p, 2708, 544302381) + k_put_u32_le(p, 2712, 995958832) + k_put_u32_le(p, 2716, 1701344288) + k_put_u32_le(p, 2720, 538970734) + k_put_u32_le(p, 2724, 538976288) + k_put_u32_le(p, 2728, 1935765599) + k_put_u32_le(p, 2732, 1029989747) + k_put_u32_le(p, 2736, 1596467236) + k_put_u32_le(p, 2740, 1936941424) + k_put_u32_le(p, 2744, 723543141) + k_put_u32_le(p, 2748, 690565408);
effect(mmap) fn init_w_43(p:int) -> int = k_put_u32_le(p, 2752, 538976266) + k_put_u32_le(p, 2756, 1595940896) + k_put_u32_le(p, 2760, 1701734764) + k_put_u32_le(p, 2764, 992092733) + k_put_u32_le(p, 2768, 1768453920) + k_put_u32_le(p, 2772, 1226859884) + k_put_u32_le(p, 2776, 540889926) + k_put_u32_le(p, 2780, 1684104562) + k_put_u32_le(p, 2784, 544353568) + k_put_u32_le(p, 2788, 543978591) + k_put_u32_le(p, 2792, 1528855676) + k_put_u32_le(p, 2796, 544091424) + k_put_u32_le(p, 2800, 1952392226) + k_put_u32_le(p, 2804, 1562387052) + k_put_u32_le(p, 2808, 1868832827) + k_put_u32_le(p, 2812, 1768709920);
effect(mmap) fn init_w_44(p:int) -> int = k_put_u32_le(p, 2816, 574449006) + k_put_u32_le(p, 2820, 1819565860) + k_put_u32_le(p, 2824, 1679833890) + k_put_u32_le(p, 2828, 543518319) + k_put_u32_le(p, 2832, 606216252) + k_put_u32_le(p, 2836, 1870095455) + k_put_u32_le(p, 2840, 607087474) + k_put_u32_le(p, 2844, 2019846495) + k_put_u32_le(p, 2848, 1953853230) + k_put_u32_le(p, 2852, 538970658) + k_put_u32_le(p, 2856, 538976288) + k_put_u32_le(p, 2860, 1030514271) + k_put_u32_le(p, 2864, 1595947824) + k_put_u32_le(p, 2868, 809334630) + k_put_u32_le(p, 2872, 538976266) + k_put_u32_le(p, 2876, 1713381408);
effect(mmap) fn init_w_45(p:int) -> int = k_put_u32_le(p, 2880, 1595961967) + k_put_u32_le(p, 2884, 543911796) + k_put_u32_le(p, 2888, 606105193) + k_put_u32_le(p, 2892, 1852402783) + k_put_u32_le(p, 2896, 1679833957) + k_put_u32_le(p, 2900, 538970735) + k_put_u32_le(p, 2904, 538976288) + k_put_u32_le(p, 2908, 1633886240) + k_put_u32_le(p, 2912, 572548467) + k_put_u32_le(p, 2916, 1869897508) + k_put_u32_le(p, 2920, 1763713643) + k_put_u32_le(p, 2924, 538970734) + k_put_u32_le(p, 2928, 538976288) + k_put_u32_le(p, 2932, 538976288) + k_put_u32_le(p, 2936, 1937203564) + k_put_u32_le(p, 2940, 539568701);
effect(mmap) fn init_w_46(p:int) -> int = k_put_u32_le(p, 2944, 1030514271) + k_put_u32_le(p, 2948, 1952414500) + k_put_u32_le(p, 2952, 706964335) + k_put_u32_le(p, 2956, 991984957) + k_put_u32_le(p, 2960, 538970683) + k_put_u32_le(p, 2964, 538976288) + k_put_u32_le(p, 2968, 538976288) + k_put_u32_le(p, 2972, 1853122935) + k_put_u32_le(p, 2976, 1702064997) + k_put_u32_le(p, 2980, 690634099) + k_put_u32_le(p, 2984, 2003197728) + k_put_u32_le(p, 2988, 1601905725) + k_put_u32_le(p, 2992, 594243444) + k_put_u32_le(p, 2996, 545078570) + k_put_u32_le(p, 3000, 537541435) + k_put_u32_le(p, 3004, 538976288);
effect(mmap) fn init_w_47(p:int) -> int = k_put_u32_le(p, 3008, 1696604192) + k_put_u32_le(p, 3012, 174285171) + k_put_u32_le(p, 3016, 538976288) + k_put_u32_le(p, 3020, 1868832800) + k_put_u32_le(p, 3024, 537552238) + k_put_u32_le(p, 3028, 538976288) + k_put_u32_le(p, 3032, 1634492192) + k_put_u32_le(p, 3036, 608007031) + k_put_u32_le(p, 3040, 1818175528) + k_put_u32_le(p, 3044, 544438113) + k_put_u32_le(p, 3048, 2065965099) + k_put_u32_le(p, 3052, 980182623) + k_put_u32_le(p, 3056, 696070189) + k_put_u32_le(p, 3060, 538970665) + k_put_u32_le(p, 3064, 538976288) + k_put_u32_le(p, 3068, 1953068895);
effect(mmap) fn init_w_48(p:int) -> int = k_put_u32_le(p, 3072, 673463667) + k_put_u32_le(p, 3076, 1769430824) + k_put_u32_le(p, 3080, 723546996) + k_put_u32_le(p, 3084, 1601905696) + k_put_u32_le(p, 3088, 758806374) + k_put_u32_le(p, 3092, 690584880) + k_put_u32_le(p, 3096, 538976266) + k_put_u32_le(p, 3100, 1936483616) + k_put_u32_le(p, 3104, 538970725) + k_put_u32_le(p, 3108, 538976288) + k_put_u32_le(p, 3112, 1767990879) + k_put_u32_le(p, 3116, 1029989740) + k_put_u32_le(p, 3120, 1596467236) + k_put_u32_le(p, 3124, 1818845542) + k_put_u32_le(p, 3128, 723543141) + k_put_u32_le(p, 3132, 690565408);
effect(mmap) fn init_w_49(p:int) -> int = k_put_u32_le(p, 3136, 538976266) + k_put_u32_le(p, 3140, 174679584) + k_put_u32_le(p, 3144, 538976288) + k_put_u32_le(p, 3148, 608004447) + k_put_u32_le(p, 3152, 1767843880) + k_put_u32_le(p, 3156, 824191776) + k_put_u32_le(p, 3160, 537536809) + k_put_u32_le(p, 3164, 1852793888) + k_put_u32_le(p, 3168, 538970725) + k_put_u32_le(p, 3172, 1528850025) + k_put_u32_le(p, 3176, 1596203552) + k_put_u32_le(p, 3180, 1818845542) + k_put_u32_le(p, 3184, 539124837) + k_put_u32_le(p, 3188, 544499501) + k_put_u32_le(p, 3192, 995958832) + k_put_u32_le(p, 3196, 1701344288);
effect(mmap) fn init_w_50(p:int) -> int = k_put_u32_le(p, 3200, 538970734) + k_put_u32_le(p, 3204, 1667571744) + k_put_u32_le(p, 3208, 572551016) + k_put_u32_le(p, 3212, 1281315655) + k_put_u32_le(p, 3216, 1449088833) + k_put_u32_le(p, 3220, 1179210309) + k_put_u32_le(p, 3224, 1229217625) + k_put_u32_le(p, 3228, 1095122258) + k_put_u32_le(p, 3232, 1713392713) + k_put_u32_le(p, 3236, 1936026729) + k_put_u32_le(p, 3240, 1885283389) + k_put_u32_le(p, 3244, 1702064993) + k_put_u32_le(p, 3248, 1596206948) + k_put_u32_le(p, 3252, 1701603686) + k_put_u32_le(p, 3256, 1634476147) + k_put_u32_le(p, 3260, 608007031);
effect(mmap) fn init_w_51(p:int) -> int = k_put_u32_le(p, 3264, 2002873439) + k_put_u32_le(p, 3268, 1769414771) + k_put_u32_le(p, 3272, 1936027252) + k_put_u32_le(p, 3276, 1030972787) + k_put_u32_le(p, 3280, 1769430820) + k_put_u32_le(p, 3284, 1679848308) + k_put_u32_le(p, 3288, 608006761) + k_put_u32_le(p, 3292, 1599228228) + k_put_u32_le(p, 3296, 1196573012) + k_put_u32_le(p, 3300, 539120709) + k_put_u32_le(p, 3304, 171058750) + k_put_u32_le(p, 3308, 538976288) + k_put_u32_le(p, 3312, 1953069157) + k_put_u32_le(p, 3316, 537538848) + k_put_u32_le(p, 3320, 174679584) + k_put_u32_le(p, 3324, 1667571744);
effect(mmap) fn init_w_52(p:int) -> int = k_put_u32_le(p, 3328, 572551016) + k_put_u32_le(p, 3332, 1281315655) + k_put_u32_le(p, 3336, 1449088833) + k_put_u32_le(p, 3340, 1179210309) + k_put_u32_le(p, 3344, 1229217625) + k_put_u32_le(p, 3348, 1095777618) + k_put_u32_le(p, 3352, 1713394515) + k_put_u32_le(p, 3356, 1936026729) + k_put_u32_le(p, 3360, 1885283389) + k_put_u32_le(p, 3364, 1702064993) + k_put_u32_le(p, 3368, 1596206948) + k_put_u32_le(p, 3372, 1701603686) + k_put_u32_le(p, 3376, 1634476147) + k_put_u32_le(p, 3380, 608007031) + k_put_u32_le(p, 3384, 2002873439) + k_put_u32_le(p, 3388, 1769414771);
effect(mmap) fn init_w_53(p:int) -> int = k_put_u32_le(p, 3392, 1936027252) + k_put_u32_le(p, 3396, 1030972787) + k_put_u32_le(p, 3400, 1769430820) + k_put_u32_le(p, 3404, 1679848308) + k_put_u32_le(p, 3408, 608006761) + k_put_u32_le(p, 3412, 1599228228) + k_put_u32_le(p, 3416, 1196573012) + k_put_u32_le(p, 3420, 170021957) + k_put_u32_le(p, 3424, 2019893280) + k_put_u32_le(p, 3428, 807433321) + k_put_u32_le(p, 3432, 174679562) + k_put_u32_le(p, 3436, 1414415626) + k_put_u32_le(p, 3440, 574445906) + k_put_u32_le(p, 3444, 170012964) + k_put_u32_le(p, 3448, 1714233435) + k_put_u32_le(p, 3452, 1159995936);
effect(mmap) fn init_w_54(p:int) -> int = k_put_u32_le(p, 3456, 1498567758) + k_put_u32_le(p, 3460, 542973986) + k_put_u32_le(p, 3464, 2065726588) + k_put_u32_le(p, 3468, 1751344416) + k_put_u32_le(p, 3472, 1193418863) + k_put_u32_le(p, 3476, 1095524179) + k_put_u32_le(p, 3480, 1380278103) + k_put_u32_le(p, 3484, 978472786) + k_put_u32_le(p, 3488, 1936289056) + k_put_u32_le(p, 3492, 1735289203) + k_put_u32_le(p, 3496, 1818846752) + k_put_u32_le(p, 3500, 606091877) + k_put_u32_le(p, 3504, 1381256773) + k_put_u32_le(p, 3508, 1042293337) + k_put_u32_le(p, 3512, 540750374) + k_put_u32_le(p, 3516, 1953069157);
effect(mmap) fn init_w_55(p:int) -> int = k_put_u32_le(p, 3520, 540750112) + k_put_u32_le(p, 3524, 1393166973) + k_put_u32_le(p, 3528, 1346982467) + k_put_u32_le(p, 3532, 1229217620) + k_put_u32_le(p, 3536, 790773074) + k_put_u32_le(p, 3540, 796291699) + k_put_u32_le(p, 3544, 1785688688) + k_put_u32_le(p, 3548, 1937007461) + k_put_u32_le(p, 3552, 762537775) + k_put_u32_le(p, 3556, 1701080931) + k_put_u32_le(p, 3560, 1919120175) + k_put_u32_le(p, 3564, 1937010793) + k_put_u32_le(p, 3568, 1330776610) + k_put_u32_le(p, 3572, 1147098191) + k_put_u32_le(p, 3576, 607998537) + k_put_u32_le(p, 3580, 1346650920);
effect(mmap) fn init_w_56(p:int) -> int = k_put_u32_le(p, 3584, 1028150337) + k_put_u32_le(p, 3588, 543449888) + k_put_u32_le(p, 3592, 572534061) + k_put_u32_le(p, 3596, 1380143908) + k_put_u32_le(p, 3600, 1599361097) + k_put_u32_le(p, 3604, 793921860) + k_put_u32_le(p, 3608, 539110958) + k_put_u32_le(p, 3612, 1881155110) + k_put_u32_le(p, 3616, 170484855) + k_put_u32_le(p, 3620, 1598899539) + k_put_u32_le(p, 3624, 1163349836) + k_put_u32_le(p, 3628, 606223698) + k_put_u32_le(p, 3632, 1230127955) + k_put_u32_le(p, 3636, 1147098192) + k_put_u32_le(p, 3640, 1882149449) + k_put_u32_le(p, 3644, 761623157);
effect(mmap) fn init_w_57(p:int) -> int = k_put_u32_le(p, 3648, 1731162983) + k_put_u32_le(p, 3652, 1702059891) + k_put_u32_le(p, 3656, 1953390957) + k_put_u32_le(p, 3660, 1818190697) + k_put_u32_le(p, 3664, 1919252335) + k_put_u32_le(p, 3668, 1768711007) + k_put_u32_le(p, 3672, 1718379822) + k_put_u32_le(p, 3676, 1163004450) + k_put_u32_le(p, 3680, 1330405187) + k_put_u32_le(p, 3684, 1028801879) + k_put_u32_le(p, 3688, 1129522210) + k_put_u32_le(p, 3692, 1414547794) + k_put_u32_le(p, 3696, 1380533343) + k_put_u32_le(p, 3700, 1920299055) + k_put_u32_le(p, 3704, 1936141669) + k_put_u32_le(p, 3708, 1601398575);
effect(mmap) fn init_w_58(p:int) -> int = k_put_u32_le(p, 3712, 1868785010) + k_put_u32_le(p, 3716, 1818190962) + k_put_u32_le(p, 3720, 1919252335) + k_put_u32_le(p, 3724, 1768711007) + k_put_u32_le(p, 3728, 1718379822) + k_put_u32_le(p, 3732, 1178929698) + k_put_u32_le(p, 3736, 1346527046) + k_put_u32_le(p, 3740, 606223686) + k_put_u32_le(p, 3744, 1230127955) + k_put_u32_le(p, 3748, 1147098192) + k_put_u32_le(p, 3752, 1882149449) + k_put_u32_le(p, 3756, 761623157) + k_put_u32_le(p, 3760, 1731162983) + k_put_u32_le(p, 3764, 1717919603) + k_put_u32_le(p, 3768, 1952671078) + k_put_u32_le(p, 3772, 1718641247);
effect(mmap) fn init_w_59(p:int) -> int = k_put_u32_le(p, 3776, 1768711007) + k_put_u32_le(p, 3780, 1718379822) + k_put_u32_le(p, 3784, 1430391330) + k_put_u32_le(p, 3788, 1598311497) + k_put_u32_le(p, 3792, 1028017221) + k_put_u32_le(p, 3796, 1129522210) + k_put_u32_le(p, 3800, 1414547794) + k_put_u32_le(p, 3804, 1380533343) + k_put_u32_le(p, 3808, 1920299055) + k_put_u32_le(p, 3812, 1936141669) + k_put_u32_le(p, 3816, 1601398575) + k_put_u32_le(p, 3820, 1818850658) + k_put_u32_le(p, 3824, 1818570340) + k_put_u32_le(p, 3828, 168436326) + k_put_u32_le(p, 3832, 1768188781) + k_put_u32_le(p, 3836, 1882005618);
effect(mmap) fn init_w_60(p:int) -> int = k_put_u32_le(p, 3840, 1378099744) + k_put_u32_le(p, 3844, 1599360847) + k_put_u32_le(p, 3848, 793921860) + k_put_u32_le(p, 3852, 762537774) + k_put_u32_le(p, 3856, 1751343459) + k_put_u32_le(p, 3860, 1460281957) + k_put_u32_le(p, 3864, 1028346447) + k_put_u32_le(p, 3868, 1330783266) + k_put_u32_le(p, 3872, 1147098191) + k_put_u32_le(p, 3876, 774853193) + k_put_u32_le(p, 3880, 1663923047) + k_put_u32_le(p, 3884, 1701340001) + k_put_u32_le(p, 3888, 1936141871) + k_put_u32_le(p, 3892, 2002873389) + k_put_u32_le(p, 3896, 1919252013) + k_put_u32_le(p, 3900, 762930793);
effect(mmap) fn init_w_61(p:int) -> int = k_put_u32_le(p, 3904, 170009636) + k_put_u32_le(p, 3908, 1768188781) + k_put_u32_le(p, 3912, 1882005618) + k_put_u32_le(p, 3916, 1461985824) + k_put_u32_le(p, 3920, 575361615) + k_put_u32_le(p, 3924, 1634890762) + k_put_u32_le(p, 3928, 1915166832) + k_put_u32_le(p, 3932, 1915560045) + k_put_u32_le(p, 3936, 606216294) + k_put_u32_le(p, 3940, 1263685463) + k_put_u32_le(p, 3944, 1159735074) + k_put_u32_le(p, 3948, 542394712) + k_put_u32_le(p, 3952, 542135624) + k_put_u32_le(p, 3956, 542395977) + k_put_u32_le(p, 3960, 1297237332) + k_put_u32_le(p, 3964, 539167242);
effect(mmap) fn init_w_62(p:int) -> int = k_put_u32_le(p, 3968, 1819045699) + k_put_u32_le(p, 3972, 544498533) + k_put_u32_le(p, 3976, 1851880052) + k_put_u32_le(p, 3980, 1769236851) + k_put_u32_le(p, 3984, 1814062454) + k_put_u32_le(p, 3988, 1818321775) + k_put_u32_le(p, 3992, 1886218528) + k_put_u32_le(p, 3996, 1937011311) + k_put_u32_le(p, 4000, 1696607008) + k_put_u32_le(p, 4004, 2037544046) + k_put_u32_le(p, 4008, 1279870474) + k_put_u32_le(p, 4012, 574444357) + k_put_u32_le(p, 4016, 1718159906) + k_put_u32_le(p, 4020, 757095200) + k_put_u32_le(p, 4024, 606216312) + k_put_u32_le(p, 4028, 1279874370);
effect(mmap) fn init_w_63(p:int) -> int = k_put_u32_le(p, 4032, 1279614788) + k_put_u32_le(p, 4036, 1562387014) + k_put_u32_le(p, 4040, 1752440891) + k_put_u32_le(p, 4044, 537554533) + k_put_u32_le(p, 4048, 1346716704) + k_put_u32_le(p, 4052, 673463635) + k_put_u32_le(p, 4056, 1430397986) + k_put_u32_le(p, 4060, 1598311497) + k_put_u32_le(p, 4064, 575032389) + k_put_u32_le(p, 4068, 1814900000) + k_put_u32_le(p, 4072, 762606441) + k_put_u32_le(p, 4076, 1936745828) + k_put_u32_le(p, 4080, 1159995936) + k_put_u32_le(p, 4084, 1498567758) + k_put_u32_le(p, 4088, 1043472418) + k_put_u32_le(p, 4092, 1986356271);
effect(mmap) fn init_w_64(p:int) -> int = k_put_u32_le(p, 4096, 1819635247) + k_put_u32_le(p, 4100, 2088509548) + k_put_u32_le(p, 4104, 1970435104) + k_put_u32_le(p, 4108, 537536869) + k_put_u32_le(p, 4112, 543582496) + k_put_u32_le(p, 4116, 1848451163) + k_put_u32_le(p, 4120, 1143218720) + k_put_u32_le(p, 4124, 575885381) + k_put_u32_le(p, 4128, 540761376) + k_put_u32_le(p, 4132, 1852139636) + k_put_u32_le(p, 4136, 538976266) + k_put_u32_le(p, 4140, 1279870496) + k_put_u32_le(p, 4144, 574444357) + k_put_u32_le(p, 4148, 1346716708) + k_put_u32_le(p, 4152, 1159989843) + k_put_u32_le(p, 4156, 1498567758);
effect(mmap) fn init_w_65(p:int) -> int = k_put_u32_le(p, 4160, 538970658) + k_put_u32_le(p, 4164, 1702063205) + k_put_u32_le(p, 4168, 538976266) + k_put_u32_le(p, 4172, 1279870496) + k_put_u32_le(p, 4176, 574444357) + k_put_u32_le(p, 4180, 1414415652) + k_put_u32_le(p, 4184, 170023250) + k_put_u32_le(p, 4188, 1768300576) + k_put_u32_le(p, 4192, 1936483594) + k_put_u32_le(p, 4196, 538970725) + k_put_u32_le(p, 4200, 1162627398) + k_put_u32_le(p, 4204, 606223699) + k_put_u32_le(p, 4208, 1381256773) + k_put_u32_le(p, 4212, 1711940185) + k_put_u32_le(p, 4216, 587860585) + k_put_u32_le(p, 4220, 1702122272);
effect(mmap) fn init_w_66(p:int) -> int = k_put_u32_le(p, 4224, 976298096) + k_put_u32_le(p, 4228, 1918980128) + k_put_u32_le(p, 4232, 1814062451) + k_put_u32_le(p, 4236, 745764705) + k_put_u32_le(p, 4240, 1918989344) + k_put_u32_le(p, 4244, 544499047) + k_put_u32_le(p, 4248, 1881173606) + k_put_u32_le(p, 4252, 1835102817) + k_put_u32_le(p, 4256, 1919251557) + k_put_u32_le(p, 4260, 1936288800) + k_put_u32_le(p, 4264, 539784052) + k_put_u32_le(p, 4268, 543452769) + k_put_u32_le(p, 4272, 1701733735) + k_put_u32_le(p, 4276, 1702125938) + k_put_u32_le(p, 4280, 1918986272) + k_put_u32_le(p, 4284, 1936942446);
effect(mmap) fn init_w_67(p:int) -> int = k_put_u32_le(p, 4288, 1998596896) + k_put_u32_le(p, 4292, 1701737577) + k_put_u32_le(p, 4296, 1830843251) + k_put_u32_le(p, 4300, 1684108389) + k_put_u32_le(p, 4304, 543257697) + k_put_u32_le(p, 4308, 173429588) + k_put_u32_le(p, 4312, 1314013512) + k_put_u32_le(p, 4316, 1599296325) + k_put_u32_le(p, 4320, 1029128530) + k_put_u32_le(p, 4324, 1331110946) + k_put_u32_le(p, 4328, 1815038802) + k_put_u32_le(p, 4332, 1751086945) + k_put_u32_le(p, 4336, 1701737057) + k_put_u32_le(p, 4340, 1915646835) + k_put_u32_le(p, 4344, 1731098465) + k_put_u32_le(p, 4348, 1292509811);
effect(mmap) fn init_w_68(p:int) -> int = k_put_u32_le(p, 4352, 1598116933) + k_put_u32_le(p, 4356, 1029067604) + k_put_u32_le(p, 4360, 1331110946) + k_put_u32_le(p, 4364, 1815038802) + k_put_u32_le(p, 4368, 1834973025) + k_put_u32_le(p, 4372, 778138725) + k_put_u32_le(p, 4376, 578188148) + k_put_u32_le(p, 4380, 1431257866) + k_put_u32_le(p, 4384, 1599296590) + k_put_u32_le(p, 4388, 1162627398) + k_put_u32_le(p, 4392, 1461985853) + k_put_u32_le(p, 4396, 793465423) + k_put_u32_le(p, 4400, 1601659244) + k_put_u32_le(p, 4404, 1853189987) + k_put_u32_le(p, 4408, 1949201268) + k_put_u32_le(p, 4412, 170030200);
effect(mmap) fn init_w_69(p:int) -> int = k_put_u32_le(p, 4416, 1463897098) + k_put_u32_le(p, 4420, 1415071071) + k_put_u32_le(p, 4424, 1413693778) + k_put_u32_le(p, 4428, 1179403615) + k_put_u32_le(p, 4432, 1394876989) + k_put_u32_le(p, 4436, 1346982467) + k_put_u32_le(p, 4440, 1229217620) + k_put_u32_le(p, 4444, 1970286418) + k_put_u32_le(p, 4448, 1731028338) + k_put_u32_le(p, 4452, 1936142195) + k_put_u32_le(p, 4456, 2002873439) + k_put_u32_le(p, 4460, 1954047327) + k_put_u32_le(p, 4464, 1952670066) + k_put_u32_le(p, 4468, 1718379822) + k_put_u32_le(p, 4472, 1818167842) + k_put_u32_le(p, 4476, 1633646433);
effect(mmap) fn init_w_70(p:int) -> int = k_put_u32_le(p, 4480, 1030973298) + k_put_u32_le(p, 4484, 1997152802) + k_put_u32_le(p, 4488, 1701603688) + k_put_u32_le(p, 4492, 1397115168) + k_put_u32_le(p, 4496, 1701978173) + k_put_u32_le(p, 4500, 757097569) + k_put_u32_le(p, 4504, 1818173554) + k_put_u32_le(p, 4508, 2088509542) + k_put_u32_le(p, 4512, 757095200) + k_put_u32_le(p, 4516, 606216302) + k_put_u32_le(p, 4520, 577137759) + k_put_u32_le(p, 4524, 540761376) + k_put_u32_le(p, 4528, 537554788) + k_put_u32_le(p, 4532, 757095200) + k_put_u32_le(p, 4536, 606216302) + k_put_u32_le(p, 4540, 577137759);
effect(mmap) fn init_w_71(p:int) -> int = k_put_u32_le(p, 4544, 639655200) + k_put_u32_le(p, 4548, 542842918) + k_put_u32_le(p, 4552, 572548653) + k_put_u32_le(p, 4556, 1718378276) + k_put_u32_le(p, 4560, 542973986) + k_put_u32_le(p, 4564, 1595942438) + k_put_u32_le(p, 4568, 1601659244) + k_put_u32_le(p, 4572, 1936159329) + k_put_u32_le(p, 4576, 1596203581) + k_put_u32_le(p, 4580, 1601659244) + k_put_u32_le(p, 4584, 1936159329) + k_put_u32_le(p, 4588, 1818174496) + k_put_u32_le(p, 4592, 1678385766) + k_put_u32_le(p, 4596, 543518319) + k_put_u32_le(p, 4600, 1329937468) + k_put_u32_le(p, 4604, 1095524166);
effect(mmap) fn init_w_72(p:int) -> int = k_put_u32_le(p, 4608, 604653143) + k_put_u32_le(p, 4612, 1162627398) + k_put_u32_le(p, 4616, 1329924691) + k_put_u32_le(p, 4620, 1095524166) + k_put_u32_le(p, 4624, 1930053207) + k_put_u32_le(p, 4628, 757101669) + k_put_u32_le(p, 4632, 539167334) + k_put_u32_le(p, 4636, 1818585203) + k_put_u32_le(p, 4640, 1701340012) + k_put_u32_le(p, 4644, 1679846243) + k_put_u32_le(p, 4648, 1650553705) + k_put_u32_le(p, 4652, 1396532588) + k_put_u32_le(p, 4656, 942682691) + k_put_u32_le(p, 4660, 1852115510) + k_put_u32_le(p, 4664, 1764565110) + k_put_u32_le(p, 4668, 1413566496);
effect(mmap) fn init_w_73(p:int) -> int = k_put_u32_le(p, 4672, 572669256) + k_put_u32_le(p, 4676, 1277436448) + k_put_u32_le(p, 4680, 1163876161) + k_put_u32_le(p, 4684, 1095914584) + k_put_u32_le(p, 4688, 1163875395) + k_put_u32_le(p, 4692, 539117132) + k_put_u32_le(p, 4696, 1095246882) + k_put_u32_le(p, 4700, 1397050962) + k_put_u32_le(p, 4704, 1095917395) + k_put_u32_le(p, 4708, 572531287) + k_put_u32_le(p, 4712, 1413827876) + k_put_u32_le(p, 4716, 1398038337) + k_put_u32_le(p, 4720, 572531286) + k_put_u32_le(p, 4724, 1431257892) + k_put_u32_le(p, 4728, 1599296590) + k_put_u32_le(p, 4732, 1162627398);
effect(mmap) fn init_w_74(p:int) -> int = k_put_u32_le(p, 4736, 1596203042) + k_put_u32_le(p, 4740, 1601659244) + k_put_u32_le(p, 4744, 1936159329) + k_put_u32_le(p, 4748, 1952805642) + k_put_u32_le(p, 4752, 174467872) + k_put_u32_le(p, 4756, 1952805642) + k_put_u32_le(p, 4760, 539831584) + k_put_u32_le(p, 4764, 1633888292) + k_put_u32_le(p, 4768, 606216308) + k_put_u32_le(p, 4772, 1314213699) + k_put_u32_le(p, 4776, 1180652372) + k_put_u32_le(p, 4780, 574966857) + k_put_u32_le(p, 4784, 1095502377) + k_put_u32_le(p, 4788, 1028546391) + k_put_u32_le(p, 4792, 573645858) + k_put_u32_le(p, 4796, 1414485002);
effect(mmap) fn init_w_75(p:int) -> int = k_put_u32_le(p, 4800, 1465863233) + k_put_u32_le(p, 4804, 841228861) + k_put_u32_le(p, 4808, 1762265634) + k_put_u32_le(p, 4812, 542842982) + k_put_u32_le(p, 4816, 1095509026) + k_put_u32_le(p, 4820, 575561559) + k_put_u32_le(p, 4824, 1902456096) + k_put_u32_le(p, 4828, 1562390560) + k_put_u32_le(p, 4832, 1752440891) + k_put_u32_le(p, 4836, 537554533) + k_put_u32_le(p, 4840, 1751344416) + k_put_u32_le(p, 4844, 1193418863) + k_put_u32_le(p, 4848, 1095524179) + k_put_u32_le(p, 4852, 1163288407) + k_put_u32_le(p, 4856, 1497778514) + k_put_u32_le(p, 4860, 1396789309);
effect(mmap) fn init_w_76(p:int) -> int = k_put_u32_le(p, 4864, 1634476115) + k_put_u32_le(p, 4868, 809333623) + k_put_u32_le(p, 4872, 1953068832) + k_put_u32_le(p, 4876, 1936942446) + k_put_u32_le(p, 4880, 809333605) + k_put_u32_le(p, 4884, 1818846752) + k_put_u32_le(p, 4888, 1160002917) + k_put_u32_le(p, 4892, 1498567758) + k_put_u32_le(p, 4896, 538970658) + k_put_u32_le(p, 4900, 1953069157) + k_put_u32_le(p, 4904, 1711943712) + k_put_u32_le(p, 4908, 587860585) + k_put_u32_le(p, 4912, 1702122272) + k_put_u32_le(p, 4916, 976363632) + k_put_u32_le(p, 4920, 2003782688) + k_put_u32_le(p, 4924, 1931506277);
effect(mmap) fn init_w_77(p:int) -> int = k_put_u32_le(p, 4928, 1851878757) + k_put_u32_le(p, 4932, 543385972) + k_put_u32_le(p, 4936, 1936617315) + k_put_u32_le(p, 4940, 1668641396) + k_put_u32_le(p, 4944, 757101428) + k_put_u32_le(p, 4948, 1701978174) + k_put_u32_le(p, 4952, 1685221219) + k_put_u32_le(p, 4956, 1043144819) + k_put_u32_le(p, 4960, 1920234272) + k_put_u32_le(p, 4964, 1696624745) + k_put_u32_le(p, 4968, 1667589734) + k_put_u32_le(p, 4972, 757101428) + k_put_u32_le(p, 4976, 1868767294) + k_put_u32_le(p, 4980, 1818849389) + k_put_u32_le(p, 4984, 1869881445) + k_put_u32_le(p, 4988, 1919253024);
effect(mmap) fn init_w_78(p:int) -> int = k_put_u32_le(p, 4992, 1768697199) + k_put_u32_le(p, 4996, 1159750498) + k_put_u32_le(p, 5000, 875972172) + k_put_u32_le(p, 5004, 1380009994) + k_put_u32_le(p, 5008, 1397966158) + k_put_u32_le(p, 5012, 1296388959) + k_put_u32_le(p, 5016, 1461985853) + k_put_u32_le(p, 5020, 793465423) + k_put_u32_le(p, 5024, 1601659244) + k_put_u32_le(p, 5028, 1852989800) + k_put_u32_le(p, 5032, 779318117) + k_put_u32_le(p, 5036, 778921331) + k_put_u32_le(p, 5040, 170029927) + k_put_u32_le(p, 5044, 1314013512) + k_put_u32_le(p, 5048, 1599296325) + k_put_u32_le(p, 5052, 1027818834);
effect(mmap) fn init_w_79(p:int) -> int = k_put_u32_le(p, 5056, 1331110946) + k_put_u32_le(p, 5060, 1815038802) + k_put_u32_le(p, 5064, 1751086945) + k_put_u32_le(p, 5068, 1701737057) + k_put_u32_le(p, 5072, 1915646835) + k_put_u32_le(p, 5076, 1731093349) + k_put_u32_le(p, 5080, 1208623731) + k_put_u32_le(p, 5084, 1162760769) + k_put_u32_le(p, 5088, 1130320723) + k_put_u32_le(p, 5092, 1312900428) + k_put_u32_le(p, 5096, 1461985853) + k_put_u32_le(p, 5100, 793465423) + k_put_u32_le(p, 5104, 1601659244) + k_put_u32_le(p, 5108, 1852989800) + k_put_u32_le(p, 5112, 779318117) + k_put_u32_le(p, 5116, 1634036835);
effect(mmap) fn init_w_80(p:int) -> int = k_put_u32_le(p, 5120, 1936141934) + k_put_u32_le(p, 5124, 1095240226) + k_put_u32_le(p, 5128, 1397050962) + k_put_u32_le(p, 5132, 1279614803) + k_put_u32_le(p, 5136, 606223686) + k_put_u32_le(p, 5140, 1263685463) + k_put_u32_le(p, 5144, 2002873391) + k_put_u32_le(p, 5148, 1918986335) + k_put_u32_le(p, 5152, 1936942446) + k_put_u32_le(p, 5156, 1718379822) + k_put_u32_le(p, 5160, 571083298) + k_put_u32_le(p, 5164, 1296388900) + k_put_u32_le(p, 5168, 1464814687) + k_put_u32_le(p, 5172, 539120197) + k_put_u32_le(p, 5176, 1095246882) + k_put_u32_le(p, 5180, 1397050962);
effect(mmap) fn init_w_81(p:int) -> int = k_put_u32_le(p, 5184, 1095917395) + k_put_u32_le(p, 5188, 572531287) + k_put_u32_le(p, 5192, 1380010020) + k_put_u32_le(p, 5196, 1397966158) + k_put_u32_le(p, 5200, 1296388959) + k_put_u32_le(p, 5204, 606210594) + k_put_u32_le(p, 5208, 1598244178) + k_put_u32_le(p, 5212, 1163349836) + k_put_u32_le(p, 5216, 572531282) + k_put_u32_le(p, 5220, 1380010020) + k_put_u32_le(p, 5224, 1397966158) + k_put_u32_le(p, 5228, 1296388959) + k_put_u32_le(p, 5232, 606216226) + k_put_u32_le(p, 5236, 1314013512) + k_put_u32_le(p, 5240, 1599296325) + k_put_u32_le(p, 5244, 574834002);
effect(mmap) fn init_w_82(p:int) -> int = k_put_u32_le(p, 5248, 1701338890) + k_put_u32_le(p, 5252, 540749885) + k_put_u32_le(p, 5256, 1650553951) + k_put_u32_le(p, 5260, 1881678909) + k_put_u32_le(p, 5264, 1953393010) + k_put_u32_le(p, 5268, 1546068070) + k_put_u32_le(p, 5272, 992552820) + k_put_u32_le(p, 5276, 1768453920) + k_put_u32_le(p, 5280, 1226859884) + k_put_u32_le(p, 5284, 540889926) + k_put_u32_le(p, 5288, 1684104562) + k_put_u32_le(p, 5292, 544353568) + k_put_u32_le(p, 5296, 543974751) + k_put_u32_le(p, 5300, 1528855676) + k_put_u32_le(p, 5304, 544091424) + k_put_u32_le(p, 5308, 1700733986);
effect(mmap) fn init_w_83(p:int) -> int = k_put_u32_le(p, 5312, 1562387052) + k_put_u32_le(p, 5316, 1868832827) + k_put_u32_le(p, 5320, 1952800544) + k_put_u32_le(p, 5324, 2065965629) + k_put_u32_le(p, 5328, 594306399) + k_put_u32_le(p, 5332, 1700756260) + k_put_u32_le(p, 5336, 1529161068) + k_put_u32_le(p, 5340, 1933204257) + k_put_u32_le(p, 5344, 1701011824) + k_put_u32_le(p, 5348, 710761786) + k_put_u32_le(p, 5352, 992116093) + k_put_u32_le(p, 5356, 1935762208) + k_put_u32_le(p, 5360, 606216293) + k_put_u32_le(p, 5364, 578053471) + k_put_u32_le(p, 5368, 544106784) + k_put_u32_le(p, 5372, 1717986594);
effect(mmap) fn init_w_84(p:int) -> int = k_put_u32_le(p, 5376, 678716261) + k_put_u32_le(p, 5380, 578562594) + k_put_u32_le(p, 5384, 1701209701) + k_put_u32_le(p, 5388, 673215587) + k_put_u32_le(p, 5392, 578562594) + k_put_u32_le(p, 5396, 1701209701) + k_put_u32_le(p, 5400, 2065986659) + k_put_u32_le(p, 5404, 1650553951) + k_put_u32_le(p, 5408, 706881661) + k_put_u32_le(p, 5412, 1751064617) + k_put_u32_le(p, 5416, 993082725) + k_put_u32_le(p, 5420, 1701995040) + k_put_u32_le(p, 5424, 991980385) + k_put_u32_le(p, 5428, 1936007227) + k_put_u32_le(p, 5432, 540762977) + k_put_u32_le(p, 5436, 1701736292);
effect(mmap) fn init_w_85(p:int) -> int = k_put_u32_le(p, 5440, 572537888) + k_put_u32_le(p, 5444, 1380010020) + k_put_u32_le(p, 5448, 1397966158) + k_put_u32_le(p, 5452, 1128616543) + k_put_u32_le(p, 5456, 1718159906) + k_put_u32_le(p, 5460, 757095200) + k_put_u32_le(p, 5464, 606216294) + k_put_u32_le(p, 5468, 1598441029) + k_put_u32_le(p, 5472, 575033410) + k_put_u32_le(p, 5476, 639655200) + k_put_u32_le(p, 5480, 542842918) + k_put_u32_le(p, 5484, 1751065634) + k_put_u32_le(p, 5488, 757080677) + k_put_u32_le(p, 5492, 824209765) + k_put_u32_le(p, 5496, 540761376) + k_put_u32_le(p, 5500, 1852139636);
effect(mmap) fn init_w_86(p:int) -> int = k_put_u32_le(p, 5504, 572530698) + k_put_u32_le(p, 5508, 1179010340) + k_put_u32_le(p, 5512, 1179664991) + k_put_u32_le(p, 5516, 757932066) + k_put_u32_le(p, 5520, 1769108595) + k_put_u32_le(p, 5524, 606216304) + k_put_u32_le(p, 5528, 1314013512) + k_put_u32_le(p, 5532, 1599296325) + k_put_u32_le(p, 5536, 574834002) + k_put_u32_le(p, 5540, 1210327584) + k_put_u32_le(p, 5544, 1162760769) + k_put_u32_le(p, 5548, 1130320723) + k_put_u32_le(p, 5552, 1312900428) + k_put_u32_le(p, 5556, 1818561058) + k_put_u32_le(p, 5560, 537552243) + k_put_u32_le(p, 5564, 544236320);
effect(mmap) fn init_w_87(p:int) -> int = k_put_u32_le(p, 5568, 1095246882) + k_put_u32_le(p, 5572, 1397050962) + k_put_u32_le(p, 5576, 1163026259) + k_put_u32_le(p, 5580, 572531267) + k_put_u32_le(p, 5584, 1380010020) + k_put_u32_le(p, 5588, 1397966158) + k_put_u32_le(p, 5592, 1162625887) + k_put_u32_le(p, 5596, 170020417) + k_put_u32_le(p, 5600, 168454502) + k_put_u32_le(p, 5604, 1146244951) + k_put_u32_le(p, 5608, 673463635) + k_put_u32_le(p, 5612, 1414485032) + k_put_u32_le(p, 5616, 1465863233) + k_put_u32_le(p, 5620, 840968736) + k_put_u32_le(p, 5624, 1930045737) + k_put_u32_le(p, 5628, 606216296);
effect(mmap) fn init_w_88(p:int) -> int = k_put_u32_le(p, 5632, 1230127955) + k_put_u32_le(p, 5636, 1147098192) + k_put_u32_le(p, 5640, 1731154505) + k_put_u32_le(p, 5644, 1702047091) + k_put_u32_le(p, 5648, 1869112940) + k_put_u32_le(p, 5652, 1663923315) + k_put_u32_le(p, 5656, 1768975727) + k_put_u32_le(p, 5660, 1932420460) + k_put_u32_le(p, 5664, 572531304) + k_put_u32_le(p, 5668, 1380010020) + k_put_u32_le(p, 5672, 1397966158) + k_put_u32_le(p, 5676, 1162625887) + k_put_u32_le(p, 5680, 539119169) + k_put_u32_le(p, 5684, 1095246882) + k_put_u32_le(p, 5688, 1397050962) + k_put_u32_le(p, 5692, 1279614803);
effect(mmap) fn init_w_89(p:int) -> int = k_put_u32_le(p, 5696, 1545609798) + k_put_u32_le(p, 5700, 757080074) + k_put_u32_le(p, 5704, 1685221165) + k_put_u32_le(p, 5708, 1818324585) + k_put_u32_le(p, 5712, 540093728) + k_put_u32_le(p, 5716, 1701981485) + k_put_u32_le(p, 5720, 1852795239) + k_put_u32_le(p, 5724, 540090483) + k_put_u32_le(p, 5728, 1668492589) + k_put_u32_le(p, 5732, 1918987361) + k_put_u32_le(p, 5736, 540024947) + k_put_u32_le(p, 5740, 1701260589) + k_put_u32_le(p, 5744, 606216303) + k_put_u32_le(p, 5748, 1380931451) + k_put_u32_le(p, 5752, 746410820) + k_put_u32_le(p, 5756, 573582384);
effect(mmap) fn init_w_90(p:int) -> int = k_put_u32_le(p, 5760, 1915563296) + k_put_u32_le(p, 5764, 1869178725) + k_put_u32_le(p, 5768, 1701981550) + k_put_u32_le(p, 5772, 1953265011) + k_put_u32_le(p, 5776, 1680817696) + k_put_u32_le(p, 5780, 1848604261) + k_put_u32_le(p, 5784, 174877813) + k_put_u32_le(p, 5788, 1394615050) + k_put_u32_le(p, 5792, 544236916) + k_put_u32_le(p, 5796, 1159739955) + k_put_u32_le(p, 5800, 1969448312) + k_put_u32_le(p, 5804, 2048943476) + k_put_u32_le(p, 5808, 762278501) + k_put_u32_le(p, 5812, 1667393900) + k_put_u32_le(p, 5816, 1179403552) + k_put_u32_le(p, 5820, 1746940982);
effect(mmap) fn init_w_91(p:int) -> int = k_put_u32_le(p, 5824, 1701737057) + k_put_u32_le(p, 5828, 1864397683) + k_put_u32_le(p, 5832, 1701978222) + k_put_u32_le(p, 5836, 1126198369) + k_put_u32_le(p, 5840, 1695176016) + k_put_u32_le(p, 5844, 1601464685) + k_put_u32_le(p, 5848, 1702132066) + k_put_u32_le(p, 5852, 2065705256) + k_put_u32_le(p, 5856, 1769107488) + k_put_u32_le(p, 5860, 543585390) + k_put_u32_le(p, 5864, 610032674) + k_put_u32_le(p, 5868, 1769107496) + k_put_u32_le(p, 5872, 543585390) + k_put_u32_le(p, 5876, 858793255) + k_put_u32_le(p, 5880, 572532591) + k_put_u32_le(p, 5884, 690106660);
effect(mmap) fn init_w_92(p:int) -> int = k_put_u32_le(p, 5888, 2099264290) + k_put_u32_le(p, 5892, 1768776970) + k_put_u32_le(p, 5896, 913661812) + k_put_u32_le(p, 5900, 1701601076) + k_put_u32_le(p, 5904, 2065705256) + k_put_u32_le(p, 5908, 1595940874) + k_put_u32_le(p, 5912, 606223734) + k_put_u32_le(p, 5916, 540746289) + k_put_u32_le(p, 5920, 809331039) + k_put_u32_le(p, 5924, 1998594058) + k_put_u32_le(p, 5928, 1701603688) + k_put_u32_le(p, 5932, 572545824) + k_put_u32_le(p, 5936, 577330980) + k_put_u32_le(p, 5940, 1953246496) + k_put_u32_le(p, 5944, 1562392608) + k_put_u32_le(p, 5948, 1868832827);
effect(mmap) fn init_w_93(p:int) -> int = k_put_u32_le(p, 5952, 1768776992) + k_put_u32_le(p, 5956, 2036490100) + k_put_u32_le(p, 5960, 606102900) + k_put_u32_le(p, 5964, 1985947688) + k_put_u32_le(p, 5968, 840967712) + k_put_u32_le(p, 5972, 690566453) + k_put_u32_le(p, 5976, 1985945659) + k_put_u32_le(p, 5980, 673719357) + k_put_u32_le(p, 5984, 1042314847) + k_put_u32_le(p, 5988, 691544126) + k_put_u32_le(p, 5992, 1595947817) + k_put_u32_le(p, 5996, 673463657) + k_put_u32_le(p, 6000, 543776552) + k_put_u32_le(p, 6004, 691085355) + k_put_u32_le(p, 6008, 1679833897) + k_put_u32_le(p, 6012, 174419567);
effect(mmap) fn init_w_94(p:int) -> int = k_put_u32_le(p, 6016, 1835338365) + k_put_u32_le(p, 6020, 1767863401) + k_put_u32_le(p, 6024, 1818178099) + k_put_u32_le(p, 6028, 539568229) + k_put_u32_le(p, 6032, 538970747) + k_put_u32_le(p, 6036, 574453343) + k_put_u32_le(p, 6040, 992096548) + k_put_u32_le(p, 6044, 572545824) + k_put_u32_le(p, 6048, 578182948) + k_put_u32_le(p, 6052, 1953246496) + k_put_u32_le(p, 6056, 1562390560) + k_put_u32_le(p, 6060, 539371040) + k_put_u32_le(p, 6064, 608007775) + k_put_u32_le(p, 6068, 842278952) + k_put_u32_le(p, 6072, 909718585) + k_put_u32_le(p, 6076, 909718071);
effect(mmap) fn init_w_95(p:int) -> int = k_put_u32_le(p, 6080, 1595943712) + k_put_u32_le(p, 6084, 170469750) + k_put_u32_le(p, 6088, 1835343904) + k_put_u32_le(p, 6092, 1650422889) + k_put_u32_le(p, 6096, 543519865) + k_put_u32_le(p, 6100, 1596467236) + k_put_u32_le(p, 6104, 539369590) + k_put_u32_le(p, 6108, 691352882) + k_put_u32_le(p, 6112, 1696611113) + k_put_u32_le(p, 6116, 1601464685) + k_put_u32_le(p, 6120, 1702132066) + k_put_u32_le(p, 6124, 673719328) + k_put_u32_le(p, 6128, 544628520) + k_put_u32_le(p, 6132, 941637182) + k_put_u32_le(p, 6136, 539369513) + k_put_u32_le(p, 6140, 691352882);
effect(mmap) fn init_w_96(p:int) -> int = k_put_u32_le(p, 6144, 538970665) + k_put_u32_le(p, 6148, 1953066341) + k_put_u32_le(p, 6152, 1954112095) + k_put_u32_le(p, 6156, 673456229) + k_put_u32_le(p, 6160, 1985947688) + k_put_u32_le(p, 6164, 540950048) + k_put_u32_le(p, 6168, 539571761) + k_put_u32_le(p, 6172, 892477478) + k_put_u32_le(p, 6176, 992553269) + k_put_u32_le(p, 6180, 1768776992) + k_put_u32_le(p, 6184, 2036490100) + k_put_u32_le(p, 6188, 606102900) + k_put_u32_le(p, 6192, 1596467240) + k_put_u32_le(p, 6196, 1044258934) + k_put_u32_le(p, 6200, 691286560) + k_put_u32_le(p, 6204, 840967712);
effect(mmap) fn init_w_97(p:int) -> int = k_put_u32_le(p, 6208, 690566453) + k_put_u32_le(p, 6212, 1913289994) + k_put_u32_le(p, 6216, 1600414053) + k_put_u32_le(p, 6220, 1597125481) + k_put_u32_le(p, 6224, 690513260) + k_put_u32_le(p, 6228, 1595964192) + k_put_u32_le(p, 6232, 673463670) + k_put_u32_le(p, 6236, 757097583) + k_put_u32_le(p, 6240, 757100097) + k_put_u32_le(p, 6244, 540304500) + k_put_u32_le(p, 6248, 606104109) + k_put_u32_le(p, 6252, 606087208) + k_put_u32_le(p, 6256, 539697203) + k_put_u32_le(p, 6260, 706753060) + k_put_u32_le(p, 6264, 689976352) + k_put_u32_le(p, 6268, 1311580201);
effect(mmap) fn init_w_98(p:int) -> int = k_put_u32_le(p, 6272, 572535840) + k_put_u32_le(p, 6276, 690106660) + k_put_u32_le(p, 6280, 1702043707) + k_put_u32_le(p, 6284, 757932148) + k_put_u32_le(p, 6288, 1985946656) + k_put_u32_le(p, 6292, 1919950907) + k_put_u32_le(p, 6296, 1718906473) + k_put_u32_le(p, 6300, 1931814688) + k_put_u32_le(p, 6304, 606216231) + k_put_u32_le(p, 6308, 758788475) + k_put_u32_le(p, 6312, 540746365) + k_put_u32_le(p, 6316, 2064255613) + k_put_u32_le(p, 6320, 1696604170) + k_put_u32_le(p, 6324, 1601464685) + k_put_u32_le(p, 6328, 1597257333) + k_put_u32_le(p, 6332, 572548460);
effect(mmap) fn init_w_99(p:int) -> int = k_put_u32_le(p, 6336, 1380931364) + k_put_u32_le(p, 6340, 170021700) + k_put_u32_le(p, 6344, 1801396256) + k_put_u32_le(p, 6348, 537538621) + k_put_u32_le(p, 6352, 1768453920) + k_put_u32_le(p, 6356, 1528849772) + k_put_u32_le(p, 6360, 1596203552) + k_put_u32_le(p, 6364, 757080683) + k_put_u32_le(p, 6368, 572552300) + k_put_u32_le(p, 6372, 1380931364) + k_put_u32_le(p, 6376, 539120452) + k_put_u32_le(p, 6380, 1679833949) + k_put_u32_le(p, 6384, 538970735) + k_put_u32_le(p, 6388, 1835343904) + k_put_u32_le(p, 6392, 1767863401) + k_put_u32_le(p, 6396, 1818178099);
effect(mmap) fn init_w_100(p:int) -> int = k_put_u32_le(p, 6400, 170926181) + k_put_u32_le(p, 6404, 538976288) + k_put_u32_le(p, 6408, 608004959) + k_put_u32_le(p, 6412, 1801398312) + k_put_u32_le(p, 6416, 824191776) + k_put_u32_le(p, 6420, 537536809) + k_put_u32_le(p, 6424, 1852793888) + k_put_u32_le(p, 6428, 545065573) + k_put_u32_le(p, 6432, 606216254) + k_put_u32_le(p, 6436, 1263685463) + k_put_u32_le(p, 6440, 778987823) + k_put_u32_le(p, 6444, 577661282) + k_put_u32_le(p, 6448, 606210570) + k_put_u32_le(p, 6452, 1314013512) + k_put_u32_le(p, 6456, 1599296325) + k_put_u32_le(p, 6460, 575032389);
effect(mmap) fn init_w_101(p:int) -> int = k_put_u32_le(p, 6464, 572537888) + k_put_u32_le(p, 6468, 1380931364) + k_put_u32_le(p, 6472, 1852387147) + k_put_u32_le(p, 6476, 1852400174) + k_put_u32_le(p, 6480, 540942370) + k_put_u32_le(p, 6484, 1331110946) + k_put_u32_le(p, 6488, 1865370450) + k_put_u32_le(p, 6492, 1647211637) + k_put_u32_le(p, 6496, 170028649) + k_put_u32_le(p, 6500, 1414876938) + k_put_u32_le(p, 6504, 1029329759) + k_put_u32_le(p, 6508, 606218276) + k_put_u32_le(p, 6512, 1230127955) + k_put_u32_le(p, 6516, 1147098192) + k_put_u32_le(p, 6520, 1882149449) + k_put_u32_le(p, 6524, 761623157);
effect(mmap) fn init_w_102(p:int) -> int = k_put_u32_le(p, 6528, 1731162983) + k_put_u32_le(p, 6532, 1936088947) + k_put_u32_le(p, 6536, 778402409) + k_put_u32_le(p, 6540, 577137765) + k_put_u32_le(p, 6544, 1461985824) + k_put_u32_le(p, 6548, 793465423) + k_put_u32_le(p, 6552, 779384175) + k_put_u32_le(p, 6556, 577661282) + k_put_u32_le(p, 6560, 1145571881) + k_put_u32_le(p, 6564, 170933586) + k_put_u32_le(p, 6568, 606216283) + k_put_u32_le(p, 6572, 1599362383) + k_put_u32_le(p, 6576, 539122259) + k_put_u32_le(p, 6580, 544302381) + k_put_u32_le(p, 6584, 942155812) + k_put_u32_le(p, 6588, 1461725984);
effect(mmap) fn init_w_103(p:int) -> int = k_put_u32_le(p, 6592, 1396986447) + k_put_u32_le(p, 6596, 874523168) + k_put_u32_le(p, 6600, 1562388777) + k_put_u32_le(p, 6604, 539371040) + k_put_u32_le(p, 6608, 1028801608) + k_put_u32_le(p, 6612, 587860536) + k_put_u32_le(p, 6616, 1702122272) + k_put_u32_le(p, 6620, 976494704) + k_put_u32_le(p, 6624, 1936607520) + k_put_u32_le(p, 6628, 1952671088) + k_put_u32_le(p, 6632, 1702257952) + k_put_u32_le(p, 6636, 1998616946) + k_put_u32_le(p, 6640, 1701737577) + k_put_u32_le(p, 6644, 1914729331) + k_put_u32_le(p, 6648, 1819636581) + k_put_u32_le(p, 6652, 1851859060);
effect(mmap) fn init_w_104(p:int) -> int = k_put_u32_le(p, 6656, 1701978212) + k_put_u32_le(p, 6660, 1953656688) + k_put_u32_le(p, 6664, 1635280160) + k_put_u32_le(p, 6668, 1663071331) + k_put_u32_le(p, 6672, 1953396079) + k_put_u32_le(p, 6676, 2019914341) + k_put_u32_le(p, 6680, 1819307361) + k_put_u32_le(p, 6684, 1864397669) + k_put_u32_le(p, 6688, 1769349230) + k_put_u32_le(p, 6692, 1952541807) + k_put_u32_le(p, 6696, 175009641) + k_put_u32_le(p, 6700, 1279869254) + k_put_u32_le(p, 6704, 170933587) + k_put_u32_le(p, 6708, 1818847351) + k_put_u32_le(p, 6712, 1179197541) + k_put_u32_le(p, 6716, 153566547);
effect(mmap) fn init_w_105(p:int) -> int = k_put_u32_le(p, 6720, 1701978151) + k_put_u32_le(p, 6724, 757097569) + k_put_u32_le(p, 6728, 2002722930) + k_put_u32_le(p, 6732, 1818173545) + k_put_u32_le(p, 6736, 1701667182) + k_put_u32_le(p, 6740, 1769430816) + k_put_u32_le(p, 6744, 1595963492) + k_put_u32_le(p, 6748, 544106100) + k_put_u32_le(p, 6752, 1852405599) + k_put_u32_le(p, 6756, 1702321952) + k_put_u32_le(p, 6760, 540766328) + k_put_u32_le(p, 6764, 537554788) + k_put_u32_le(p, 6768, 1718574880) + k_put_u32_le(p, 6772, 1701994342) + k_put_u32_le(p, 6776, 673463667) + k_put_u32_le(p, 6780, 1596465192);
effect(mmap) fn init_w_106(p:int) -> int = k_put_u32_le(p, 6784, 757098871) + k_put_u32_le(p, 6788, 539570464) + k_put_u32_le(p, 6792, 540155946) + k_put_u32_le(p, 6796, 537536809) + k_put_u32_le(p, 6800, 1718574880) + k_put_u32_le(p, 6804, 1751342950) + k_put_u32_le(p, 6808, 673463659) + k_put_u32_le(p, 6812, 1868505128) + k_put_u32_le(p, 6816, 1918854758) + k_put_u32_le(p, 6820, 723546981) + k_put_u32_le(p, 6824, 689975584) + k_put_u32_le(p, 6828, 538970665) + k_put_u32_le(p, 6832, 1953458015) + k_put_u32_le(p, 6836, 1915233341) + k_put_u32_le(p, 6840, 1600414053) + k_put_u32_le(p, 6844, 1597125481);
effect(mmap) fn init_w_107(p:int) -> int = k_put_u32_le(p, 6848, 572548460) + k_put_u32_le(p, 6852, 1380931364) + k_put_u32_le(p, 6856, 1970220875) + k_put_u32_le(p, 6860, 1768042100) + k_put_u32_le(p, 6864, 572531310) + k_put_u32_le(p, 6868, 1718574884) + k_put_u32_le(p, 6872, 1701994342) + k_put_u32_le(p, 6876, 572531315) + k_put_u32_le(p, 6880, 1380206628) + k_put_u32_le(p, 6884, 537536802) + k_put_u32_le(p, 6888, 1868783392) + k_put_u32_le(p, 6892, 608003428) + k_put_u32_le(p, 6896, 1634038312) + k_put_u32_le(p, 6900, 862543716) + k_put_u32_le(p, 6904, 1701601074) + k_put_u32_le(p, 6908, 1461985824);
effect(mmap) fn init_w_108(p:int) -> int = k_put_u32_le(p, 6912, 793465423) + k_put_u32_le(p, 6916, 779384175) + k_put_u32_le(p, 6920, 577661282) + k_put_u32_le(p, 6924, 1596203552) + k_put_u32_le(p, 6928, 1600546415) + k_put_u32_le(p, 6932, 577464419) + k_put_u32_le(p, 6936, 1210327584) + k_put_u32_le(p, 6940, 690115140) + k_put_u32_le(p, 6944, 1763713034) + k_put_u32_le(p, 6948, 542842982) + k_put_u32_le(p, 6952, 1667179554) + k_put_u32_le(p, 6956, 577070191) + k_put_u32_le(p, 6960, 1701719328) + k_put_u32_le(p, 6964, 1562390560) + k_put_u32_le(p, 6968, 1752440891) + k_put_u32_le(p, 6972, 537554533);
effect(mmap) fn init_w_109(p:int) -> int = k_put_u32_le(p, 6976, 1176510496) + k_put_u32_le(p, 6980, 1397508417) + k_put_u32_le(p, 6984, 673719357) + k_put_u32_le(p, 6988, 1279869254) + k_put_u32_le(p, 6992, 539697235) + k_put_u32_le(p, 6996, 170469681) + k_put_u32_le(p, 7000, 538976288) + k_put_u32_le(p, 7004, 1702060387) + k_put_u32_le(p, 7008, 1596203552) + k_put_u32_le(p, 7012, 1701080931) + k_put_u32_le(p, 7016, 1852383266) + k_put_u32_le(p, 7020, 538976266) + k_put_u32_le(p, 7024, 824188960) + k_put_u32_le(p, 7028, 1918836777) + k_put_u32_le(p, 7032, 1869832549) + k_put_u32_le(p, 7036, 1998732654);
effect(mmap) fn init_w_110(p:int) -> int = k_put_u32_le(p, 7040, 1701737577) + k_put_u32_le(p, 7044, 1834972019) + k_put_u32_le(p, 7048, 1634562921) + k_put_u32_le(p, 7052, 577266548) + k_put_u32_le(p, 7056, 171653920) + k_put_u32_le(p, 7060, 538976288) + k_put_u32_le(p, 7064, 691150880) + k_put_u32_le(p, 7068, 1701994272) + k_put_u32_le(p, 7072, 1852797793) + k_put_u32_le(p, 7076, 1970086461) + k_put_u32_le(p, 7080, 1717531763) + k_put_u32_le(p, 7084, 1701603681) + k_put_u32_le(p, 7088, 991961700) + k_put_u32_le(p, 7092, 538970683) + k_put_u32_le(p, 7096, 538976288) + k_put_u32_le(p, 7100, 1595943219);
effect(mmap) fn init_w_111(p:int) -> int = k_put_u32_le(p, 7104, 1935762802) + k_put_u32_le(p, 7108, 574451311) + k_put_u32_le(p, 7112, 1651666790) + k_put_u32_le(p, 7116, 1952408681) + k_put_u32_le(p, 7120, 1734830450) + k_put_u32_le(p, 7124, 1684370021) + k_put_u32_le(p, 7128, 993730594) + k_put_u32_le(p, 7132, 538976266) + k_put_u32_le(p, 7136, 706748448) + k_put_u32_le(p, 7140, 1918836777) + k_put_u32_le(p, 7144, 1869832549) + k_put_u32_le(p, 7148, 1663188334) + k_put_u32_le(p, 7152, 1600480367) + k_put_u32_le(p, 7156, 1868783396) + k_put_u32_le(p, 7160, 539125092) + k_put_u32_le(p, 7164, 537541435);
effect(mmap) fn init_w_112(p:int) -> int = k_put_u32_le(p, 7168, 1696604192) + k_put_u32_le(p, 7172, 174285171) + k_put_u32_le(p, 7176, 538976288) + k_put_u32_le(p, 7180, 1869112165) + k_put_u32_le(p, 7184, 1397170720) + k_put_u32_le(p, 7188, 1463897183) + k_put_u32_le(p, 7192, 1330206303) + k_put_u32_le(p, 7196, 1230258508) + k_put_u32_le(p, 7200, 1814056527) + k_put_u32_le(p, 7204, 608008033) + k_put_u32_le(p, 7208, 1634626655) + k_put_u32_le(p, 7212, 1713399149) + k_put_u32_le(p, 7216, 1596210542) + k_put_u32_le(p, 7220, 544106100) + k_put_u32_le(p, 7224, 1853122935) + k_put_u32_le(p, 7228, 1030976357);
effect(mmap) fn init_w_113(p:int) -> int = k_put_u32_le(p, 7232, 2002723875) + k_put_u32_le(p, 7236, 544760937) + k_put_u32_le(p, 7240, 1970302569) + k_put_u32_le(p, 7244, 606616948) + k_put_u32_le(p, 7248, 1852405599) + k_put_u32_le(p, 7252, 1869029417) + k_put_u32_le(p, 7256, 1596210548) + k_put_u32_le(p, 7260, 544501607) + k_put_u32_le(p, 7264, 1701869669) + k_put_u32_le(p, 7268, 1684370531) + k_put_u32_le(p, 7272, 2002723901) + k_put_u32_le(p, 7276, 544241765) + k_put_u32_le(p, 7280, 1935762802) + k_put_u32_le(p, 7284, 608005743) + k_put_u32_le(p, 7288, 1634038367) + k_put_u32_le(p, 7292, 577662835);
effect(mmap) fn init_w_114(p:int) -> int = k_put_u32_le(p, 7296, 841367072) + k_put_u32_le(p, 7300, 1713381386) + k_put_u32_le(p, 7304, 1868827241) + k_put_u32_le(p, 7308, 1008756078) + k_put_u32_le(p, 7312, 1294213664) + k_put_u32_le(p, 7316, 1598116933) + k_put_u32_le(p, 7320, 576082772) + k_put_u32_le(p, 7324, 1718159882) + k_put_u32_le(p, 7328, 572545824) + k_put_u32_le(p, 7332, 1229014564) + k_put_u32_le(p, 7336, 539120460) + k_put_u32_le(p, 7340, 544499501) + k_put_u32_le(p, 7344, 995958832) + k_put_u32_le(p, 7348, 1701344288) + k_put_u32_le(p, 7352, 538970734) + k_put_u32_le(p, 7356, 1869112165);
effect(mmap) fn init_w_115(p:int) -> int = k_put_u32_le(p, 7360, 1397170720) + k_put_u32_le(p, 7364, 1463897183) + k_put_u32_le(p, 7368, 1380275807) + k_put_u32_le(p, 7372, 1029260873) + k_put_u32_le(p, 7376, 1279869254) + k_put_u32_le(p, 7380, 2002873376) + k_put_u32_le(p, 7384, 1277443443) + k_put_u32_le(p, 7388, 1314871105) + k_put_u32_le(p, 7392, 1953068832) + k_put_u32_le(p, 7396, 1936942446) + k_put_u32_le(p, 7400, 608007013) + k_put_u32_le(p, 7404, 1096044372) + k_put_u32_le(p, 7408, 542596940) + k_put_u32_le(p, 7412, 1819240822) + k_put_u32_le(p, 7416, 1869182049) + k_put_u32_le(p, 7420, 608007022);
effect(mmap) fn init_w_116(p:int) -> int = k_put_u32_le(p, 7424, 1279869254) + k_put_u32_le(p, 7428, 1768300627) + k_put_u32_le(p, 7432, 608003436) + k_put_u32_le(p, 7436, 1381256773) + k_put_u32_le(p, 7440, 1042293337) + k_put_u32_le(p, 7444, 537539110) + k_put_u32_le(p, 7448, 1769497888) + k_put_u32_le(p, 7452, 170991732) + k_put_u32_le(p, 7456, 168454502) + k_put_u32_le(p, 7460, 1869112165) + k_put_u32_le(p, 7464, 1397170720) + k_put_u32_le(p, 7468, 1463897183) + k_put_u32_le(p, 7472, 1380275807) + k_put_u32_le(p, 7476, 1029260873) + k_put_u32_le(p, 7480, 1397965136) + k_put_u32_le(p, 7484, 2002873376);
effect(mmap) fn init_w_117(p:int) -> int = k_put_u32_le(p, 7488, 1277443443) + k_put_u32_le(p, 7492, 1314871105) + k_put_u32_le(p, 7496, 1953068832) + k_put_u32_le(p, 7500, 1936942446) + k_put_u32_le(p, 7504, 608007013) + k_put_u32_le(p, 7508, 1096044372) + k_put_u32_le(p, 7512, 542596940) + k_put_u32_le(p, 7516, 1701603686) + k_put_u32_le(p, 7520, 1313154109) + k_put_u32_le(p, 7524, 576279124) + k_put_u32_le(p, 7528, 10);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p) + init_w_95(p);
effect(mmap) fn init_g_6(p:int) -> int = init_w_96(p) + init_w_97(p) + init_w_98(p) + init_w_99(p) + init_w_100(p) + init_w_101(p) + init_w_102(p) + init_w_103(p) + init_w_104(p) + init_w_105(p) + init_w_106(p) + init_w_107(p) + init_w_108(p) + init_w_109(p) + init_w_110(p) + init_w_111(p);
effect(mmap) fn init_g_7(p:int) -> int = init_w_112(p) + init_w_113(p) + init_w_114(p) + init_w_115(p) + init_w_116(p) + init_w_117(p);
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p) + init_g_6(p) + init_g_7(p);
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let argv = mem + 32768 + ip * 0 in
  let envp = mem + 33792 in
  let st = mem + 34816 in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 10) + k_put_u64_le(argv, 16, pool + 101) + k_put_u64_le(argv, 24, pool + 13) in
  let us = k_put_u64_le(st, 0, argc) + k_put_u64_le(st, 8, argv) in
  let ncopied = iterate(copy_arg_step, 16 + (ua + us) * 0, 0, st) in
  let un = k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 15) + k_put_u64_le(envp, 8, pool + 81) + k_put_u64_le(envp, 16, pool + 92) + k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
