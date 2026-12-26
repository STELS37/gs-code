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
// gs-build-cli.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 11).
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
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 1768042354) + k_put_u32_le(p, 68, 1932474990) + k_put_u32_le(p, 72, 980314466) + k_put_u32_le(p, 76, 1852400175) + k_put_u32_le(p, 80, 1297041408) + k_put_u32_le(p, 84, 1915698501) + k_put_u32_le(p, 88, 7630703) + k_put_u32_le(p, 92, 1096762188) + k_put_u32_le(p, 96, 1128090700) + k_put_u32_le(p, 100, 790700800) + k_put_u32_le(p, 104, 795765090) + k_put_u32_le(p, 108, 587884659) + k_put_u32_le(p, 112, 1768838432) + k_put_u32_le(p, 116, 1684367718) + k_put_u32_le(p, 120, 1920299040) + k_put_u32_le(p, 124, 1397173605);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 1919253024) + k_put_u32_le(p, 132, 1768697199) + k_put_u32_le(p, 136, 1126196066) + k_put_u32_le(p, 140, 1646283084) + k_put_u32_le(p, 144, 1684826485) + k_put_u32_le(p, 148, 1702043692) + k_put_u32_le(p, 152, 1836016483) + k_put_u32_le(p, 156, 1346514288) + k_put_u32_le(p, 160, 1751326790) + k_put_u32_le(p, 164, 745235301) + k_put_u32_le(p, 168, 1952801824) + k_put_u32_le(p, 172, 1768780389) + k_put_u32_le(p, 176, 1836280174) + k_put_u32_le(p, 180, 1931486752) + k_put_u32_le(p, 184, 1701539693) + k_put_u32_le(p, 188, 1919252000);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 1701406313) + k_put_u32_le(p, 196, 587869810) + k_put_u32_le(p, 200, 1919244832) + k_put_u32_le(p, 204, 1701716079) + k_put_u32_le(p, 208, 541270135) + k_put_u32_le(p, 212, 1701603686) + k_put_u32_le(p, 216, 2048928883) + k_put_u32_le(p, 220, 544174693) + k_put_u32_le(p, 224, 1701080910) + k_put_u32_le(p, 228, 745761326) + k_put_u32_le(p, 232, 1919253024) + k_put_u32_le(p, 236, 2035294319) + k_put_u32_le(p, 240, 1852794996) + k_put_u32_le(p, 244, 1702502444) + k_put_u32_le(p, 248, 1814065010) + k_put_u32_le(p, 252, 543384169);
effect(mmap) fn init_w_4(p:int) -> int = k_put_u32_le(p, 256, 1953396082) + k_put_u32_le(p, 260, 778399081) + k_put_u32_le(p, 264, 587866890) + k_put_u32_le(p, 268, 1634883360) + k_put_u32_le(p, 272, 1931506544) + k_put_u32_le(p, 276, 1885958755) + k_put_u32_le(p, 280, 1731162996) + k_put_u32_le(p, 284, 1969368435) + k_put_u32_le(p, 288, 778333289) + k_put_u32_le(p, 292, 673212531) + k_put_u32_le(p, 296, 1667852407) + k_put_u32_le(p, 300, 1701978216) + k_put_u32_le(p, 304, 1986817907) + k_put_u32_le(p, 308, 1763734373) + k_put_u32_le(p, 312, 1919905901) + k_put_u32_le(p, 316, 539784052);
effect(mmap) fn init_w_5(p:int) -> int = k_put_u32_le(p, 320, 1702326124) + k_put_u32_le(p, 324, 1914729330) + k_put_u32_le(p, 328, 1919902565) + k_put_u32_le(p, 332, 1769353060) + k_put_u32_le(p, 336, 1647277925) + k_put_u32_le(p, 340, 1768322153) + k_put_u32_le(p, 344, 744778853) + k_put_u32_le(p, 348, 1663050506) + k_put_u32_le(p, 352, 1801676136) + k_put_u32_le(p, 356, 1953705843) + k_put_u32_le(p, 360, 1936746866) + k_put_u32_le(p, 364, 1717986592) + k_put_u32_le(p, 368, 678716261) + k_put_u32_le(p, 372, 690892334) + k_put_u32_le(p, 376, 1851858988) + k_put_u32_le(p, 380, 1868767332);
effect(mmap) fn init_w_6(p:int) -> int = k_put_u32_le(p, 384, 1818849389) + k_put_u32_le(p, 388, 1981838181) + k_put_u32_le(p, 392, 1931501929) + k_put_u32_le(p, 396, 1751542885) + k_put_u32_le(p, 400, 762606447) + k_put_u32_le(p, 404, 1701999984) + k_put_u32_le(p, 408, 796092205) + k_put_u32_le(p, 412, 795765090) + k_put_u32_le(p, 416, 1683977063) + k_put_u32_le(p, 420, 1702259058) + k_put_u32_le(p, 424, 863002482) + k_put_u32_le(p, 428, 1718379822) + k_put_u32_le(p, 432, 539167273) + k_put_u32_le(p, 436, 1752459639) + k_put_u32_le(p, 440, 539167290) + k_put_u32_le(p, 444, 774971424);
effect(mmap) fn init_w_7(p:int) -> int = k_put_u32_le(p, 448, 1768838432) + k_put_u32_le(p, 452, 1684367718) + k_put_u32_le(p, 456, 1717986592) + k_put_u32_le(p, 460, 678716261) + k_put_u32_le(p, 464, 690892334) + k_put_u32_le(p, 468, 1818326560) + k_put_u32_le(p, 472, 1952539753) + k_put_u32_le(p, 476, 544108393) + k_put_u32_le(p, 480, 1601398312) + k_put_u32_le(p, 484, 790654834) + k_put_u32_le(p, 488, 1601398304) + k_put_u32_le(p, 492, 1684104562) + k_put_u32_le(p, 496, 1914711840) + k_put_u32_le(p, 500, 1931507553) + k_put_u32_le(p, 504, 1633907577) + k_put_u32_le(p, 508, 695430252);
effect(mmap) fn init_w_8(p:int) -> int = k_put_u32_le(p, 512, 1864377888) + k_put_u32_le(p, 516, 1869182064) + k_put_u32_le(p, 520, 543973742) + k_put_u32_le(p, 524, 1885482285) + k_put_u32_le(p, 528, 1970220390) + k_put_u32_le(p, 532, 539167348) + k_put_u32_le(p, 536, 775036960) + k_put_u32_le(p, 540, 1953517344) + k_put_u32_le(p, 544, 1634627433) + k_put_u32_le(p, 548, 757932140) + k_put_u32_le(p, 552, 543779939) + k_put_u32_le(p, 556, 1936941424) + k_put_u32_le(p, 560, 1919448109) + k_put_u32_le(p, 564, 1751610735) + k_put_u32_le(p, 568, 1769416736) + k_put_u32_le(p, 572, 1696622708);
effect(mmap) fn init_w_9(p:int) -> int = k_put_u32_le(p, 576, 1768714360) + k_put_u32_le(p, 580, 544500067) + k_put_u32_le(p, 584, 1663055187) + k_put_u32_le(p, 588, 1650552929) + k_put_u32_le(p, 592, 1953066089) + k_put_u32_le(p, 596, 1919950969) + k_put_u32_le(p, 600, 1751330149) + k_put_u32_le(p, 604, 694903653) + k_put_u32_le(p, 608, 538977034) + k_put_u32_le(p, 612, 539898656) + k_put_u32_le(p, 616, 1869768026) + k_put_u32_le(p, 620, 1651076141) + k_put_u32_le(p, 624, 1279598691) + k_put_u32_le(p, 628, 540292678) + k_put_u32_le(p, 632, 1769104758) + k_put_u32_le(p, 636, 1633904998);
effect(mmap) fn init_w_10(p:int) -> int = k_put_u32_le(p, 640, 1852795252) + k_put_u32_le(p, 644, 1313417248) + k_put_u32_le(p, 648, 1347568980) + k_put_u32_le(p, 652, 539766845) + k_put_u32_le(p, 656, 1095653700) + k_put_u32_le(p, 660, 1027819853) + k_put_u32_le(p, 664, 1310731312) + k_put_u32_le(p, 668, 1162102085) + k_put_u32_le(p, 672, 691027268) + k_put_u32_le(p, 676, 538977034) + k_put_u32_le(p, 680, 539898912) + k_put_u32_le(p, 684, 1818326340) + k_put_u32_le(p, 688, 1769300525) + k_put_u32_le(p, 692, 1646290028) + k_put_u32_le(p, 696, 761623673) + k_put_u32_le(p, 700, 1667332197);
effect(mmap) fn init_w_11(p:int) -> int = k_put_u32_le(p, 704, 1701060724) + k_put_u32_le(p, 708, 1836213620) + k_put_u32_le(p, 712, 1936289385) + k_put_u32_le(p, 716, 1751326829) + k_put_u32_le(p, 720, 543908709) + k_put_u32_le(p, 724, 1886217000) + k_put_u32_le(p, 728, 544419104) + k_put_u32_le(p, 732, 1752375339) + k_put_u32_le(p, 736, 909455969) + k_put_u32_le(p, 740, 695039347) + k_put_u32_le(p, 744, 538977034) + k_put_u32_le(p, 748, 539899168) + k_put_u32_le(p, 752, 1769238607) + k_put_u32_le(p, 756, 1818324591) + k_put_u32_le(p, 760, 1869834528) + k_put_u32_le(p, 764, 1702125932);
effect(mmap) fn init_w_12(p:int) -> int = k_put_u32_le(p, 768, 1836261476) + k_put_u32_le(p, 772, 543517551) + k_put_u32_le(p, 776, 1667594341) + k_put_u32_le(p, 780, 1869182069) + k_put_u32_le(p, 784, 1751326830) + k_put_u32_le(p, 788, 543908709) + k_put_u32_le(p, 792, 1697459496) + k_put_u32_le(p, 796, 1667592312) + k_put_u32_le(p, 800, 1668427124) + k_put_u32_le(p, 804, 1047411744) + k_put_u32_le(p, 808, 757947168) + k_put_u32_le(p, 812, 1918975008) + k_put_u32_le(p, 816, 774796135) + k_put_u32_le(p, 820, 693976622) + k_put_u32_le(p, 824, 587866890) + k_put_u32_le(p, 828, 1634948384);
effect(mmap) fn init_w_13(p:int) -> int = k_put_u32_le(p, 832, 171599207) + k_put_u32_le(p, 836, 538976291) + k_put_u32_le(p, 840, 1769104243) + k_put_u32_le(p, 844, 796095600) + k_put_u32_le(p, 848, 1647145831) + k_put_u32_le(p, 852, 1684826485) + k_put_u32_le(p, 856, 1768710957) + k_put_u32_le(p, 860, 543716142) + k_put_u32_le(p, 864, 1953391932) + k_put_u32_le(p, 868, 1731098994) + k_put_u32_le(p, 872, 1008746099) + k_put_u32_le(p, 876, 1886680431) + k_put_u32_le(p, 880, 1697543285) + k_put_u32_le(p, 884, 540960364) + k_put_u32_le(p, 888, 1953525595) + k_put_u32_le(p, 892, 1936617321);
effect(mmap) fn init_w_14(p:int) -> int = k_put_u32_le(p, 896, 760946781) + k_put_u32_le(p, 900, 1933320237) + k_put_u32_le(p, 904, 1701539693) + k_put_u32_le(p, 908, 1735549216) + k_put_u32_le(p, 912, 774778483) + k_put_u32_le(p, 916, 587881790) + k_put_u32_le(p, 920, 1953517344) + k_put_u32_le(p, 924, 1936617321) + k_put_u32_le(p, 928, 539167290) + k_put_u32_le(p, 932, 757932064) + k_put_u32_le(p, 936, 1768190575) + k_put_u32_le(p, 940, 543973742) + k_put_u32_le(p, 944, 540962364) + k_put_u32_le(p, 948, 538976288) + k_put_u32_le(p, 952, 807411744) + k_put_u32_le(p, 956, 1935761965);
effect(mmap) fn init_w_15(p:int) -> int = k_put_u32_le(p, 960, 1713398885) + k_put_u32_le(p, 964, 1952673397) + k_put_u32_le(p, 968, 544108393) + k_put_u32_le(p, 972, 1768190575) + k_put_u32_le(p, 976, 543973742) + k_put_u32_le(p, 980, 1919903272) + k_put_u32_le(p, 984, 1685217655) + k_put_u32_le(p, 988, 1948279909) + k_put_u32_le(p, 992, 1936138351) + k_put_u32_le(p, 996, 1769300525) + k_put_u32_le(p, 1000, 1932420204) + k_put_u32_le(p, 1004, 587868520) + k_put_u32_le(p, 1008, 757080096) + k_put_u32_le(p, 1012, 1734701613) + k_put_u32_le(p, 1016, 1936617321) + k_put_u32_le(p, 1020, 1047411744);
effect(mmap) fn init_w_16(p:int) -> int = k_put_u32_le(p, 1024, 538976288) + k_put_u32_le(p, 1028, 538976288) + k_put_u32_le(p, 1032, 1651340622) + k_put_u32_le(p, 1036, 1864397413) + k_put_u32_le(p, 1040, 1701978214) + k_put_u32_le(p, 1044, 1852795239) + k_put_u32_le(p, 1048, 1886284064) + k_put_u32_le(p, 1052, 544437365) + k_put_u32_le(p, 1056, 1919903272) + k_put_u32_le(p, 1060, 1685217655) + k_put_u32_le(p, 1064, 170484837) + k_put_u32_le(p, 1068, 538976291) + k_put_u32_le(p, 1072, 1668492589) + k_put_u32_le(p, 1076, 1918987361) + k_put_u32_le(p, 1080, 1849434227) + k_put_u32_le(p, 1084, 538976318);
effect(mmap) fn init_w_17(p:int) -> int = k_put_u32_le(p, 1088, 538976288) + k_put_u32_le(p, 1092, 1836404256) + k_put_u32_le(p, 1096, 544367970) + k_put_u32_le(p, 1100, 1931503215) + k_put_u32_le(p, 1104, 1634492771) + k_put_u32_le(p, 1108, 1852383346) + k_put_u32_le(p, 1112, 1937012080) + k_put_u32_le(p, 1116, 1868965920) + k_put_u32_le(p, 1120, 1918990194) + k_put_u32_le(p, 1124, 694445412) + k_put_u32_le(p, 1128, 538977034) + k_put_u32_le(p, 1132, 1647127840) + k_put_u32_le(p, 1136, 762081135) + k_put_u32_le(p, 1140, 1802723693) + k_put_u32_le(p, 1144, 1047411744) + k_put_u32_le(p, 1148, 538976288);
effect(mmap) fn init_w_18(p:int) -> int = k_put_u32_le(p, 1152, 1765941280) + k_put_u32_le(p, 1156, 1935764852) + k_put_u32_le(p, 1160, 1718558827) + k_put_u32_le(p, 1164, 1869570592) + k_put_u32_le(p, 1168, 1851876716) + k_put_u32_le(p, 1172, 1633907488) + k_put_u32_le(p, 1176, 544366956) + k_put_u32_le(p, 1180, 1970302569) + k_put_u32_le(p, 1184, 673215348) + k_put_u32_le(p, 1188, 2003988326) + k_put_u32_le(p, 1192, 1701081697) + k_put_u32_le(p, 1196, 587868516) + k_put_u32_le(p, 1200, 757080096) + k_put_u32_le(p, 1204, 1868916525) + k_put_u32_le(p, 1208, 812071968) + k_put_u32_le(p, 1212, 929508910);
effect(mmap) fn init_w_19(p:int) -> int = k_put_u32_le(p, 1216, 538976318) + k_put_u32_le(p, 1220, 538976288) + k_put_u32_le(p, 1224, 1869833554) + k_put_u32_le(p, 1228, 1919252076) + k_put_u32_le(p, 1232, 1734701600) + k_put_u32_le(p, 1236, 544108393) + k_put_u32_le(p, 1240, 1836016999) + k_put_u32_le(p, 1244, 2037544037) + k_put_u32_le(p, 1248, 1919907616) + k_put_u32_le(p, 1252, 673215332) + k_put_u32_le(p, 1256, 2003988326) + k_put_u32_le(p, 1260, 1701081697) + k_put_u32_le(p, 1264, 587868516) + k_put_u32_le(p, 1268, 757080096) + k_put_u32_le(p, 1272, 1633907501) + k_put_u32_le(p, 1276, 762470764);
effect(mmap) fn init_w_20(p:int) -> int = k_put_u32_le(p, 1280, 1970496882) + k_put_u32_le(p, 1284, 538997868) + k_put_u32_le(p, 1288, 538976288) + k_put_u32_le(p, 1292, 1920233029) + k_put_u32_le(p, 1296, 1701978233) + k_put_u32_le(p, 1300, 1852994932) + k_put_u32_le(p, 1304, 1668489331) + k_put_u32_le(p, 1308, 1918987361) + k_put_u32_le(p, 1312, 875981088) + k_put_u32_le(p, 1316, 1868965920) + k_put_u32_le(p, 1320, 1918990194) + k_put_u32_le(p, 1324, 694445412) + k_put_u32_le(p, 1328, 538977034) + k_put_u32_le(p, 1332, 1915563296) + k_put_u32_le(p, 1336, 1869178725) + k_put_u32_le(p, 1340, 1701981550);
effect(mmap) fn init_w_21(p:int) -> int = k_put_u32_le(p, 1344, 1953265011) + k_put_u32_le(p, 1348, 538976288) + k_put_u32_le(p, 1352, 1850023968) + k_put_u32_le(p, 1356, 544830068) + k_put_u32_le(p, 1360, 1970562418) + k_put_u32_le(p, 1364, 544435826) + k_put_u32_le(p, 1368, 1768383858) + k_put_u32_le(p, 1372, 1646292591) + k_put_u32_le(p, 1376, 1701209717) + k_put_u32_le(p, 1380, 1713905778) + k_put_u32_le(p, 1384, 1635218031) + k_put_u32_le(p, 1388, 1684366450) + k_put_u32_le(p, 1392, 539167273) + k_put_u32_le(p, 1396, 757932064) + k_put_u32_le(p, 1400, 1869768058) + k_put_u32_le(p, 1404, 1853321005);
effect(mmap) fn init_w_22(p:int) -> int = k_put_u32_le(p, 1408, 538993765) + k_put_u32_le(p, 1412, 538976288) + k_put_u32_le(p, 1416, 1512054816) + k_put_u32_le(p, 1420, 762278501) + k_put_u32_le(p, 1424, 1953066601) + k_put_u32_le(p, 1428, 1768710505) + k_put_u32_le(p, 1432, 1864394106) + k_put_u32_le(p, 1436, 1684369015) + k_put_u32_le(p, 1440, 1953853216) + k_put_u32_le(p, 1444, 544503152) + k_put_u32_le(p, 1448, 1768383858) + k_put_u32_le(p, 1452, 673214063) + k_put_u32_le(p, 1456, 2003988326) + k_put_u32_le(p, 1460, 1701081697) + k_put_u32_le(p, 1464, 587868516) + k_put_u32_le(p, 1468, 757080096);
effect(mmap) fn init_w_23(p:int) -> int = k_put_u32_le(p, 1472, 762277421) + k_put_u32_le(p, 1476, 1819243369) + k_put_u32_le(p, 1480, 543519841) + k_put_u32_le(p, 1484, 538976288) + k_put_u32_le(p, 1488, 538976288) + k_put_u32_le(p, 1492, 1634953540) + k_put_u32_le(p, 1496, 543517794) + k_put_u32_le(p, 1500, 1667458419) + k_put_u32_le(p, 1504, 762342767) + k_put_u32_le(p, 1508, 541478978) + k_put_u32_le(p, 1512, 1819243369) + k_put_u32_le(p, 1516, 1869182049) + k_put_u32_le(p, 1520, 1713905774) + k_put_u32_le(p, 1524, 1635218031) + k_put_u32_le(p, 1528, 1684366450) + k_put_u32_le(p, 1532, 539167273);
effect(mmap) fn init_w_24(p:int) -> int = k_put_u32_le(p, 1536, 757932064) + k_put_u32_le(p, 1540, 762209639) + k_put_u32_le(p, 1544, 544368996) + k_put_u32_le(p, 1548, 1919509564) + k_put_u32_le(p, 1552, 538976318) + k_put_u32_le(p, 1556, 1327505440) + k_put_u32_le(p, 1560, 1920099702) + k_put_u32_le(p, 1564, 543515753) + k_put_u32_le(p, 1568, 1886220131) + k_put_u32_le(p, 1572, 1919249513) + k_put_u32_le(p, 1576, 1635021600) + k_put_u32_le(p, 1580, 1679844711) + k_put_u32_le(p, 1584, 1667592809) + k_put_u32_le(p, 1588, 2037542772) + k_put_u32_le(p, 1592, 1868965920) + k_put_u32_le(p, 1596, 1918990194);
effect(mmap) fn init_w_25(p:int) -> int = k_put_u32_le(p, 1600, 694445412) + k_put_u32_le(p, 1604, 538977034) + k_put_u32_le(p, 1608, 1814900000) + k_put_u32_le(p, 1612, 1667327845) + k_put_u32_le(p, 1616, 1701260665) + k_put_u32_le(p, 1620, 538976366) + k_put_u32_le(p, 1624, 538976288) + k_put_u32_le(p, 1628, 1934958624) + k_put_u32_le(p, 1632, 1701584997) + k_put_u32_le(p, 1636, 2036556135) + k_put_u32_le(p, 1640, 1668444960) + k_put_u32_le(p, 1644, 1852139311) + k_put_u32_le(p, 1648, 1952543333) + k_put_u32_le(p, 1652, 539976805) + k_put_u32_le(p, 1656, 1734440051) + k_put_u32_le(p, 1660, 673215333);
effect(mmap) fn init_w_26(p:int) -> int = k_put_u32_le(p, 1664, 2003988326) + k_put_u32_le(p, 1668, 1701081697) + k_put_u32_le(p, 1672, 587868516) + k_put_u32_le(p, 1676, 757080096) + k_put_u32_le(p, 1680, 1768710957) + k_put_u32_le(p, 1684, 538976288) + k_put_u32_le(p, 1688, 538976288) + k_put_u32_le(p, 1692, 538976288) + k_put_u32_le(p, 1696, 538976288) + k_put_u32_le(p, 1700, 1970365778) + k_put_u32_le(p, 1704, 544502629) + k_put_u32_le(p, 1708, 1701996900) + k_put_u32_le(p, 1712, 1277195363) + k_put_u32_le(p, 1716, 2020961897) + k_put_u32_le(p, 1720, 1635021600) + k_put_u32_le(p, 1724, 1629514595);
effect(mmap) fn init_w_27(p:int) -> int = k_put_u32_le(p, 1728, 795043698) + k_put_u32_le(p, 1732, 1986490977) + k_put_u32_le(p, 1736, 1953391904) + k_put_u32_le(p, 1740, 673216882) + k_put_u32_le(p, 1744, 757085523) + k_put_u32_le(p, 1748, 1768710957) + k_put_u32_le(p, 1752, 1634493984) + k_put_u32_le(p, 1756, 587868519) + k_put_u32_le(p, 1760, 757080096) + k_put_u32_le(p, 1764, 1902473773) + k_put_u32_le(p, 1768, 1701996917) + k_put_u32_le(p, 1772, 1768710957) + k_put_u32_le(p, 1776, 538976288) + k_put_u32_le(p, 1780, 538976288) + k_put_u32_le(p, 1784, 1818845510) + k_put_u32_le(p, 1788, 1869374240);
effect(mmap) fn init_w_28(p:int) -> int = k_put_u32_le(p, 1792, 543450483) + k_put_u32_le(p, 1796, 1769497896) + k_put_u32_le(p, 1800, 691216500) + k_put_u32_le(p, 1804, 543582496) + k_put_u32_le(p, 1808, 1701080693) + k_put_u32_le(p, 1812, 1769565298) + k_put_u32_le(p, 1816, 1663068014) + k_put_u32_le(p, 1820, 1768975727) + k_put_u32_le(p, 1824, 544367980) + k_put_u32_le(p, 1828, 1801675116) + k_put_u32_le(p, 1832, 757932147) + k_put_u32_le(p, 1836, 543779939) + k_put_u32_le(p, 1840, 1886418291) + k_put_u32_le(p, 1844, 175403631) + k_put_u32_le(p, 1848, 538976291) + k_put_u32_le(p, 1852, 1869491501);
effect(mmap) fn init_w_29(p:int) -> int = k_put_u32_le(p, 1856, 1935762989) + k_put_u32_le(p, 1860, 1634479476) + k_put_u32_le(p, 1864, 1751346805) + k_put_u32_le(p, 1868, 538997349) + k_put_u32_le(p, 1872, 1919895072) + k_put_u32_le(p, 1876, 891315555) + k_put_u32_le(p, 1880, 1635021613) + k_put_u32_le(p, 1884, 1847616871) + k_put_u32_le(p, 1888, 1986622561) + k_put_u32_le(p, 1892, 1751326821) + k_put_u32_le(p, 1896, 544106849) + k_put_u32_le(p, 1900, 1599293224) + k_put_u32_le(p, 1904, 1180651342) + k_put_u32_le(p, 1908, 1599361857) + k_put_u32_le(p, 1912, 1314210124) + k_put_u32_le(p, 1916, 1380272195);
effect(mmap) fn init_w_30(p:int) -> int = k_put_u32_le(p, 1920, 170471741) + k_put_u32_le(p, 1924, 538976291) + k_put_u32_le(p, 1928, 1869491501) + k_put_u32_le(p, 1932, 1952801837) + k_put_u32_le(p, 1936, 538976288) + k_put_u32_le(p, 1940, 538976288) + k_put_u32_le(p, 1944, 538976288) + k_put_u32_le(p, 1948, 1768641312) + k_put_u32_le(p, 1952, 1969496176) + k_put_u32_le(p, 1956, 1647144033) + k_put_u32_le(p, 1960, 1684826485) + k_put_u32_le(p, 1964, 1954112032) + k_put_u32_le(p, 1968, 2019896677) + k_put_u32_le(p, 1972, 544498529) + k_put_u32_le(p, 1976, 1702126948) + k_put_u32_le(p, 1980, 1852403058);
effect(mmap) fn init_w_31(p:int) -> int = k_put_u32_le(p, 1984, 544043881) + k_put_u32_le(p, 1988, 1667590243) + k_put_u32_le(p, 1992, 539167339) + k_put_u32_le(p, 1996, 757932064) + k_put_u32_le(p, 2000, 761688162) + k_put_u32_le(p, 2004, 544503151) + k_put_u32_le(p, 2008, 1952542780) + k_put_u32_le(p, 2012, 538984040) + k_put_u32_le(p, 2016, 1159733280) + k_put_u32_le(p, 2020, 544500077) + k_put_u32_le(p, 2024, 1667458419) + k_put_u32_le(p, 2028, 762342767) + k_put_u32_le(p, 2032, 541478978) + k_put_u32_le(p, 2036, 1634625890) + k_put_u32_le(p, 2040, 1998616946) + k_put_u32_le(p, 2044, 544105832);
effect(mmap) fn init_w_32(p:int) -> int = k_put_u32_le(p, 2048, 1701209701) + k_put_u32_le(p, 2052, 774403171) + k_put_u32_le(p, 2056, 539569710) + k_put_u32_le(p, 2060, 1881174889) + k_put_u32_le(p, 2064, 1702061426) + k_put_u32_le(p, 2068, 587887726) + k_put_u32_le(p, 2072, 757080096) + k_put_u32_le(p, 2076, 1886938413) + k_put_u32_le(p, 2080, 762602341) + k_put_u32_le(p, 2084, 1008755570) + k_put_u32_le(p, 2088, 538984046) + k_put_u32_le(p, 2092, 538976288) + k_put_u32_le(p, 2096, 544109906) + k_put_u32_le(p, 2100, 1886220131) + k_put_u32_le(p, 2104, 1684368489) + k_put_u32_le(p, 2108, 1179403552);
effect(mmap) fn init_w_33(p:int) -> int = k_put_u32_le(p, 2112, 1684960544) + k_put_u32_le(p, 2116, 1696625253) + k_put_u32_le(p, 2120, 757102190) + k_put_u32_le(p, 2124, 1095770217) + k_put_u32_le(p, 2128, 574441556) + k_put_u32_le(p, 2132, 1851858978) + k_put_u32_le(p, 2136, 1935745124) + k_put_u32_le(p, 2140, 1953654131) + k_put_u32_le(p, 2144, 1769497888) + k_put_u32_le(p, 2148, 1868767348) + k_put_u32_le(p, 2152, 587883876) + k_put_u32_le(p, 2156, 757080096) + k_put_u32_le(p, 2160, 1818585133) + k_put_u32_le(p, 2164, 538976368) + k_put_u32_le(p, 2168, 538976288) + k_put_u32_le(p, 2172, 538976288);
effect(mmap) fn init_w_34(p:int) -> int = k_put_u32_le(p, 2176, 538976288) + k_put_u32_le(p, 2180, 2003789907) + k_put_u32_le(p, 2184, 1768453152) + k_put_u32_le(p, 2188, 1701322867) + k_put_u32_le(p, 2192, 1948282988) + k_put_u32_le(p, 2196, 175405157) + k_put_u32_le(p, 2200, 1952805642) + k_put_u32_le(p, 2204, 1969564960) + k_put_u32_le(p, 2208, 1129515530) + k_put_u32_le(p, 2212, 1414547794) + k_put_u32_le(p, 2216, 1380533343) + k_put_u32_le(p, 2220, 1932468797) + k_put_u32_le(p, 2224, 1882158706) + k_put_u32_le(p, 2228, 1701474162) + k_put_u32_le(p, 2232, 796095587) + k_put_u32_le(p, 2236, 1663923047);
effect(mmap) fn init_w_35(p:int) -> int = k_put_u32_le(p, 2240, 795173999) + k_put_u32_le(p, 2244, 1769104243) + k_put_u32_le(p, 2248, 577991792) + k_put_u32_le(p, 2252, 1330598410) + k_put_u32_le(p, 2256, 1229217620) + k_put_u32_le(p, 2260, 606223698) + k_put_u32_le(p, 2264, 1885626152) + k_put_u32_le(p, 2268, 1394876989) + k_put_u32_le(p, 2272, 1346982467) + k_put_u32_le(p, 2276, 1229217620) + k_put_u32_le(p, 2280, 540746322) + k_put_u32_le(p, 2284, 1030775903) + k_put_u32_le(p, 2288, 1601905698) + k_put_u32_le(p, 2292, 790982756) + k_put_u32_le(p, 2296, 540746365) + k_put_u32_le(p, 2300, 1702060387);
effect(mmap) fn init_w_36(p:int) -> int = k_put_u32_le(p, 2304, 1596203552) + k_put_u32_le(p, 2308, 539127908) + k_put_u32_le(p, 2312, 572550761) + k_put_u32_le(p, 2316, 1881155874) + k_put_u32_le(p, 2320, 1953393010) + k_put_u32_le(p, 2324, 791093350) + k_put_u32_le(p, 2328, 539455068) + k_put_u32_le(p, 2332, 706755387) + k_put_u32_le(p, 2336, 539568687) + k_put_u32_le(p, 2340, 1029989471) + k_put_u32_le(p, 2344, 1601905698) + k_put_u32_le(p, 2348, 790982756) + k_put_u32_le(p, 2352, 992116010) + k_put_u32_le(p, 2356, 1769107488) + k_put_u32_le(p, 2360, 543585390) + k_put_u32_le(p, 2364, 1551050023);
effect(mmap) fn init_w_37(p:int) -> int = k_put_u32_le(p, 2368, 572532590) + k_put_u32_le(p, 2372, 1683979044) + k_put_u32_le(p, 2376, 791493220) + k_put_u32_le(p, 2380, 991961725) + k_put_u32_le(p, 2384, 690626619) + k_put_u32_le(p, 2388, 1769107488) + k_put_u32_le(p, 2392, 543585390) + k_put_u32_le(p, 2396, 1851534887) + k_put_u32_le(p, 2400, 993730599) + k_put_u32_le(p, 2404, 1634952480) + k_put_u32_le(p, 2408, 170010979) + k_put_u32_le(p, 2412, 1113543495) + k_put_u32_le(p, 2416, 1145850197) + k_put_u32_le(p, 2420, 1394876989) + k_put_u32_le(p, 2424, 1346982467) + k_put_u32_le(p, 2428, 1229217620);
effect(mmap) fn init_w_38(p:int) -> int = k_put_u32_le(p, 2432, 1936142162) + k_put_u32_le(p, 2436, 1769300525) + k_put_u32_le(p, 2440, 1932420204) + k_put_u32_le(p, 2444, 1191846504) + k_put_u32_le(p, 2448, 1329815379) + k_put_u32_le(p, 2452, 1279873101) + k_put_u32_le(p, 2456, 606223685) + k_put_u32_le(p, 2460, 1230127955) + k_put_u32_le(p, 2464, 1147098192) + k_put_u32_le(p, 2468, 1731154505) + k_put_u32_le(p, 2472, 1702047091) + k_put_u32_le(p, 2476, 1869112940) + k_put_u32_le(p, 2480, 1663923315) + k_put_u32_le(p, 2484, 1768975727) + k_put_u32_le(p, 2488, 1932420460) + k_put_u32_le(p, 2492, 1158292072);
effect(mmap) fn init_w_39(p:int) -> int = k_put_u32_le(p, 2496, 1128613446) + k_put_u32_le(p, 2500, 1346527060) + k_put_u32_le(p, 2504, 606223686) + k_put_u32_le(p, 2508, 1230127955) + k_put_u32_le(p, 2512, 1147098192) + k_put_u32_le(p, 2516, 1882149449) + k_put_u32_le(p, 2520, 761623157) + k_put_u32_le(p, 2524, 1731162983) + k_put_u32_le(p, 2528, 1717919603) + k_put_u32_le(p, 2532, 1952671078) + k_put_u32_le(p, 2536, 1718641247) + k_put_u32_le(p, 2540, 1768711007) + k_put_u32_le(p, 2544, 1718379822) + k_put_u32_le(p, 2548, 1963592226) + k_put_u32_le(p, 2552, 1701273971) + k_put_u32_le(p, 2556, 2065705256);
effect(mmap) fn init_w_40(p:int) -> int = k_put_u32_le(p, 2560, 1696604170) + k_put_u32_le(p, 2564, 544172131) + k_put_u32_le(p, 2568, 1634948386) + k_put_u32_le(p, 2572, 540697959) + k_put_u32_le(p, 2576, 1769104243) + k_put_u32_le(p, 2580, 796095600) + k_put_u32_le(p, 2584, 1647145831) + k_put_u32_le(p, 2588, 1684826485) + k_put_u32_le(p, 2592, 1768710957) + k_put_u32_le(p, 2596, 543716142) + k_put_u32_le(p, 2600, 1953391932) + k_put_u32_le(p, 2604, 1731098994) + k_put_u32_le(p, 2608, 1008746099) + k_put_u32_le(p, 2612, 1886680431) + k_put_u32_le(p, 2616, 1697543285) + k_put_u32_le(p, 2620, 540960364);
effect(mmap) fn init_w_41(p:int) -> int = k_put_u32_le(p, 2624, 1663905115) + k_put_u32_le(p, 2628, 542992748) + k_put_u32_le(p, 2632, 1915563355) + k_put_u32_le(p, 2636, 1769304421) + k_put_u32_le(p, 2640, 1663919474) + k_put_u32_le(p, 2644, 542992748) + k_put_u32_le(p, 2648, 1915563355) + k_put_u32_le(p, 2652, 1869178725) + k_put_u32_le(p, 2656, 1310749550) + k_put_u32_le(p, 2660, 1932340512) + k_put_u32_le(p, 2664, 1634492771) + k_put_u32_le(p, 2668, 1310749554) + k_put_u32_le(p, 2672, 1932340512) + k_put_u32_le(p, 2676, 1634492771) + k_put_u32_le(p, 2680, 1701981554) + k_put_u32_le(p, 2684, 1953265011);
effect(mmap) fn init_w_42(p:int) -> int = k_put_u32_le(p, 2688, 1915563388) + k_put_u32_le(p, 2692, 1869178725) + k_put_u32_le(p, 2696, 1701981550) + k_put_u32_le(p, 2700, 1953265011) + k_put_u32_le(p, 2704, 1731013920) + k_put_u32_le(p, 2708, 1193308005) + k_put_u32_le(p, 2712, 760946781) + k_put_u32_le(p, 2716, 1718641197) + k_put_u32_le(p, 2720, 1953853229) + k_put_u32_le(p, 2724, 1279870496) + k_put_u32_le(p, 2728, 1528847685) + k_put_u32_le(p, 2732, 2019896621) + k_put_u32_le(p, 2736, 1952671088) + k_put_u32_le(p, 2740, 543388205) + k_put_u32_le(p, 2744, 760946766) + k_put_u32_le(p, 2748, 1379999789);
effect(mmap) fn init_w_43(p:int) -> int = k_put_u32_le(p, 2752, 774787911) + k_put_u32_le(p, 2756, 542989614) + k_put_u32_le(p, 2760, 1848454491) + k_put_u32_le(p, 2764, 1701064047) + k_put_u32_le(p, 2768, 1528847732) + k_put_u32_le(p, 2772, 1869491501) + k_put_u32_le(p, 2776, 1935762989) + k_put_u32_le(p, 2780, 1634479476) + k_put_u32_le(p, 2784, 1751346805) + k_put_u32_le(p, 2788, 576549477) + k_put_u32_le(p, 2792, 841367072) + k_put_u32_le(p, 2796, 168459530) + k_put_u32_le(p, 2800, 1528850025) + k_put_u32_le(p, 2804, 589570592) + k_put_u32_le(p, 2808, 1814896674) + k_put_u32_le(p, 2812, 540090484);
effect(mmap) fn init_w_44(p:int) -> int = k_put_u32_le(p, 2816, 1948269405) + k_put_u32_le(p, 2820, 175007080) + k_put_u32_le(p, 2824, 1937055776) + k_put_u32_le(p, 2828, 174417761) + k_put_u32_le(p, 2832, 2019893280) + k_put_u32_le(p, 2836, 840987753) + k_put_u32_le(p, 2840, 174679562) + k_put_u32_le(p, 2844, 543582474) + k_put_u32_le(p, 2848, 606216283) + k_put_u32_le(p, 2852, 1025516081) + k_put_u32_le(p, 2856, 757932576) + k_put_u32_le(p, 2860, 1886152040) + k_put_u32_le(p, 2864, 542973986) + k_put_u32_le(p, 2868, 1528855676) + k_put_u32_le(p, 2872, 824451616) + k_put_u32_le(p, 2876, 540876834);
effect(mmap) fn init_w_45(p:int) -> int = k_put_u32_le(p, 2880, 577252642) + k_put_u32_le(p, 2884, 540761376) + k_put_u32_le(p, 2888, 1852139636) + k_put_u32_le(p, 2892, 1965039626) + k_put_u32_le(p, 2896, 1701273971) + k_put_u32_le(p, 2900, 1696604170) + k_put_u32_le(p, 2904, 544500088) + k_put_u32_le(p, 2908, 1768294960) + k_put_u32_le(p, 2912, 1718159882) + k_put_u32_le(p, 2916, 572545824) + k_put_u32_le(p, 2920, 539108132) + k_put_u32_le(p, 2924, 544500781) + k_put_u32_le(p, 2928, 995958834) + k_put_u32_le(p, 2932, 1701344288) + k_put_u32_le(p, 2936, 538970734) + k_put_u32_le(p, 2940, 1734439797);
effect(mmap) fn init_w_46(p:int) -> int = k_put_u32_le(p, 2944, 538970725) + k_put_u32_le(p, 2948, 1953069157) + k_put_u32_le(p, 2952, 1711944224) + k_put_u32_le(p, 2956, 1158285929) + k_put_u32_le(p, 2960, 1498567758) + k_put_u32_le(p, 2964, 824451645) + k_put_u32_le(p, 2968, 1431243298) + k_put_u32_le(p, 2972, 606223700) + k_put_u32_le(p, 2976, 1930043954) + k_put_u32_le(p, 2980, 1952868712) + k_put_u32_le(p, 2984, 168440352) + k_put_u32_le(p, 2988, 1528850025) + k_put_u32_le(p, 2992, 757080352) + k_put_u32_le(p, 2996, 606216294) + k_put_u32_le(p, 3000, 1381256773) + k_put_u32_le(p, 3004, 1562387033);
effect(mmap) fn init_w_47(p:int) -> int = k_put_u32_le(p, 3008, 1752440891) + k_put_u32_le(p, 3012, 537554533) + k_put_u32_le(p, 3016, 1751344416) + k_put_u32_le(p, 3020, 1193418863) + k_put_u32_le(p, 3024, 1430413139) + k_put_u32_le(p, 3028, 1598311497) + k_put_u32_le(p, 3032, 1028213827) + k_put_u32_le(p, 3036, 1279869254) + k_put_u32_le(p, 3040, 1634038304) + k_put_u32_le(p, 3044, 1030647667) + k_put_u32_le(p, 3048, 1936943469) + k_put_u32_le(p, 3052, 1600613993) + k_put_u32_le(p, 3056, 1920233061) + k_put_u32_le(p, 3060, 1768300665) + k_put_u32_le(p, 3064, 608003436) + k_put_u32_le(p, 3068, 1381256773);
effect(mmap) fn init_w_48(p:int) -> int = k_put_u32_le(p, 3072, 1042293337) + k_put_u32_le(p, 3076, 537539110) + k_put_u32_le(p, 3080, 1769497888) + k_put_u32_le(p, 3084, 170991732) + k_put_u32_le(p, 3088, 1762290022) + k_put_u32_le(p, 3092, 542842982) + k_put_u32_le(p, 3096, 1714233377) + k_put_u32_le(p, 3100, 1193550368) + k_put_u32_le(p, 3104, 1430413139) + k_put_u32_le(p, 3108, 574901321) + k_put_u32_le(p, 3112, 540761376) + k_put_u32_le(p, 3116, 1852139636) + k_put_u32_le(p, 3120, 1696604170) + k_put_u32_le(p, 3124, 544172131) + k_put_u32_le(p, 3128, 1599293218) + k_put_u32_le(p, 3132, 1279874370);
effect(mmap) fn init_w_49(p:int) -> int = k_put_u32_le(p, 3136, 1279483716) + k_put_u32_le(p, 3140, 1095122249) + k_put_u32_le(p, 3144, 1914719305) + k_put_u32_le(p, 3148, 1869832549) + k_put_u32_le(p, 3152, 1768766830) + k_put_u32_le(p, 3156, 1852404595) + k_put_u32_le(p, 3160, 1936154471) + k_put_u32_le(p, 3164, 1769300575) + k_put_u32_le(p, 3168, 1713398892) + k_put_u32_le(p, 3172, 1030057065) + k_put_u32_le(p, 3176, 1599293220) + k_put_u32_le(p, 3180, 1279874370) + k_put_u32_le(p, 3184, 1042293316) + k_put_u32_le(p, 3188, 537539110) + k_put_u32_le(p, 3192, 1769497888) + k_put_u32_le(p, 3196, 170991732);
effect(mmap) fn init_w_50(p:int) -> int = k_put_u32_le(p, 3200, 168454502) + k_put_u32_le(p, 3204, 1147096900) + k_put_u32_le(p, 3208, 826102853) + k_put_u32_le(p, 3212, 1599032842) + k_put_u32_le(p, 3216, 1414742342) + k_put_u32_le(p, 3220, 1460285501) + k_put_u32_le(p, 3224, 1599360577) + k_put_u32_le(p, 3228, 1028213827) + k_put_u32_le(p, 3232, 1163004464) + k_put_u32_le(p, 3236, 1380537681) + k_put_u32_le(p, 3240, 1279483717) + k_put_u32_le(p, 3244, 170933577) + k_put_u32_le(p, 3248, 1598443586) + k_put_u32_le(p, 3252, 1028937039) + k_put_u32_le(p, 3256, 1158292002) + k_put_u32_le(p, 3260, 1128616024);
effect(mmap) fn init_w_51(p:int) -> int = k_put_u32_le(p, 3264, 1129471828) + k_put_u32_le(p, 3268, 170009149) + k_put_u32_le(p, 3272, 1598314310) + k_put_u32_le(p, 3276, 1314213699) + k_put_u32_le(p, 3280, 170933588) + k_put_u32_le(p, 3284, 1684761866) + k_put_u32_le(p, 3288, 757101161) + k_put_u32_le(p, 3292, 606216304) + k_put_u32_le(p, 3296, 1414483794) + k_put_u32_le(p, 3300, 1380533343) + k_put_u32_le(p, 3304, 1936141871) + k_put_u32_le(p, 3308, 1667326765) + k_put_u32_le(p, 3312, 170026344) + k_put_u32_le(p, 3316, 1263685463) + k_put_u32_le(p, 3320, 1378099773) + k_put_u32_le(p, 3324, 1599360847);
effect(mmap) fn init_w_52(p:int) -> int = k_put_u32_le(p, 3328, 793921860) + k_put_u32_le(p, 3332, 762537774) + k_put_u32_le(p, 3336, 1751343459) + k_put_u32_le(p, 3340, 1731080037) + k_put_u32_le(p, 3344, 1969368435) + k_put_u32_le(p, 3348, 761556073) + k_put_u32_le(p, 3352, 761883747) + k_put_u32_le(p, 3356, 170009636) + k_put_u32_le(p, 3360, 757099890) + k_put_u32_le(p, 3364, 572548722) + k_put_u32_le(p, 3368, 1380931364) + k_put_u32_le(p, 3372, 1829380683) + k_put_u32_le(p, 3376, 1919509611) + k_put_u32_le(p, 3380, 544222496) + k_put_u32_le(p, 3384, 1331110946) + k_put_u32_le(p, 3388, 170019666);
effect(mmap) fn init_w_53(p:int) -> int = k_put_u32_le(p, 3392, 1885434484) + k_put_u32_le(p, 3396, 1836197664) + k_put_u32_le(p, 3400, 1718758688) + k_put_u32_le(p, 3404, 1461985824) + k_put_u32_le(p, 3408, 575361615) + k_put_u32_le(p, 3412, 1480925223) + k_put_u32_le(p, 3416, 1210078281) + k_put_u32_le(p, 3420, 1226854485) + k_put_u32_le(p, 3424, 1411404878) + k_put_u32_le(p, 3428, 172839493) + k_put_u32_le(p, 3432, 1146570250) + k_put_u32_le(p, 3436, 1279870559) + k_put_u32_le(p, 3440, 606223685) + k_put_u32_le(p, 3444, 1263685463) + k_put_u32_le(p, 3448, 1685546543) + k_put_u32_le(p, 3452, 1735549279);
effect(mmap) fn init_w_54(p:int) -> int = k_put_u32_le(p, 3456, 2020879987) + k_put_u32_le(p, 3460, 973742708) + k_put_u32_le(p, 3464, 572538400) + k_put_u32_le(p, 3468, 1146570276) + k_put_u32_le(p, 3472, 1279870559) + k_put_u32_le(p, 3476, 1393173061) + k_put_u32_le(p, 3480, 1162563405) + k_put_u32_le(p, 3484, 1196573023) + k_put_u32_le(p, 3488, 1229348691) + k_put_u32_le(p, 3492, 574440780) + k_put_u32_le(p, 3496, 1380931364) + k_put_u32_le(p, 3500, 1836265291) + k_put_u32_le(p, 3504, 1600482159) + k_put_u32_le(p, 3508, 1936159329) + k_put_u32_le(p, 3512, 1954051118) + k_put_u32_le(p, 3516, 540674594);
effect(mmap) fn init_w_55(p:int) -> int = k_put_u32_le(p, 3520, 606216254) + k_put_u32_le(p, 3524, 1263488339) + k_put_u32_le(p, 3528, 1380015941) + k_put_u32_le(p, 3532, 1180652359) + k_put_u32_le(p, 3536, 574966857) + k_put_u32_le(p, 3540, 1885407754) + k_put_u32_le(p, 3544, 1684956528) + k_put_u32_le(p, 3548, 1852402783) + k_put_u32_le(p, 3552, 539568229) + k_put_u32_le(p, 3556, 538970747) + k_put_u32_le(p, 3560, 1852404336) + k_put_u32_le(p, 3564, 656434804) + k_put_u32_le(p, 3568, 1851552549) + k_put_u32_le(p, 3572, 606216231) + k_put_u32_le(p, 3576, 1042293297) + k_put_u32_le(p, 3580, 606216254);
effect(mmap) fn init_w_56(p:int) -> int = k_put_u32_le(p, 3584, 2097816114) + k_put_u32_le(p, 3588, 1752631818) + k_put_u32_le(p, 3592, 543517801) + k_put_u32_le(p, 3596, 606216283) + k_put_u32_le(p, 3600, 757080611) + k_put_u32_le(p, 3604, 807433319) + k_put_u32_le(p, 3608, 540761376) + k_put_u32_le(p, 3612, 537554788) + k_put_u32_le(p, 3616, 1935762208) + k_put_u32_le(p, 3620, 606216293) + k_put_u32_le(p, 3624, 1763713585) + k_put_u32_le(p, 3628, 538970734) + k_put_u32_le(p, 3632, 757932064) + k_put_u32_le(p, 3636, 1768190575) + k_put_u32_le(p, 3640, 2087477614) + k_put_u32_le(p, 3644, 1701981485);
effect(mmap) fn init_w_57(p:int) -> int = k_put_u32_le(p, 3648, 1852795239) + k_put_u32_le(p, 3652, 757955699) + k_put_u32_le(p, 3656, 1818321779) + k_put_u32_le(p, 3660, 2087940705) + k_put_u32_le(p, 3664, 1868705069) + k_put_u32_le(p, 3668, 1831693423) + k_put_u32_le(p, 3672, 2087416673) + k_put_u32_le(p, 3676, 1701260589) + k_put_u32_le(p, 3680, 757955695) + k_put_u32_le(p, 3684, 762209639) + k_put_u32_le(p, 3688, 695363940) + k_put_u32_le(p, 3692, 538976266) + k_put_u32_le(p, 3696, 1763713056) + k_put_u32_le(p, 3700, 542842982) + k_put_u32_le(p, 3704, 572728354) + k_put_u32_le(p, 3708, 1953246496);
effect(mmap) fn init_w_58(p:int) -> int = k_put_u32_le(p, 3712, 1562391072) + k_put_u32_le(p, 3716, 1752440891) + k_put_u32_le(p, 3720, 537554533) + k_put_u32_le(p, 3724, 538976288) + k_put_u32_le(p, 3728, 1696604192) + k_put_u32_le(p, 3732, 544172131) + k_put_u32_le(p, 3736, 1599293218) + k_put_u32_le(p, 3740, 1279874370) + k_put_u32_le(p, 3744, 1279483716) + k_put_u32_le(p, 3748, 1095122249) + k_put_u32_le(p, 3752, 1914719305) + k_put_u32_le(p, 3756, 1869832549) + k_put_u32_le(p, 3760, 1768766830) + k_put_u32_le(p, 3764, 1852404595) + k_put_u32_le(p, 3768, 1886347111) + k_put_u32_le(p, 3772, 1852795252);
effect(mmap) fn init_w_59(p:int) -> int = k_put_u32_le(p, 3776, 1818326623) + k_put_u32_le(p, 3780, 1864394101) + k_put_u32_le(p, 3784, 608007280) + k_put_u32_le(p, 3788, 1042293297) + k_put_u32_le(p, 3792, 537539110) + k_put_u32_le(p, 3796, 538976288) + k_put_u32_le(p, 3800, 1696604192) + k_put_u32_le(p, 3804, 544500088) + k_put_u32_le(p, 3808, 538970674) + k_put_u32_le(p, 3812, 538976288) + k_put_u32_le(p, 3816, 537553254) + k_put_u32_le(p, 3820, 538976288) + k_put_u32_le(p, 3824, 1886413088) + k_put_u32_le(p, 3828, 1600417381) + k_put_u32_le(p, 3832, 1701734764) + k_put_u32_le(p, 3836, 824451616);
effect(mmap) fn init_w_60(p:int) -> int = k_put_u32_le(p, 3840, 606216226) + k_put_u32_le(p, 3844, 1598314310) + k_put_u32_le(p, 3848, 1162627398) + k_put_u32_le(p, 3852, 538970658) + k_put_u32_le(p, 3856, 538976288) + k_put_u32_le(p, 3860, 1701867617) + k_put_u32_le(p, 3864, 1818190958) + k_put_u32_le(p, 3868, 543518313) + k_put_u32_le(p, 3872, 573711394) + k_put_u32_le(p, 3876, 1176773152) + k_put_u32_le(p, 3880, 1180648535) + k_put_u32_le(p, 3884, 574966857) + k_put_u32_le(p, 3888, 538976266) + k_put_u32_le(p, 3892, 1176510496) + k_put_u32_le(p, 3896, 1130316887) + k_put_u32_le(p, 3900, 1414419791);
effect(mmap) fn init_w_61(p:int) -> int = k_put_u32_le(p, 3904, 673719357) + k_put_u32_le(p, 3908, 1598314310) + k_put_u32_le(p, 3912, 1314213699) + k_put_u32_le(p, 3916, 539697236) + k_put_u32_le(p, 3920, 170469682) + k_put_u32_le(p, 3924, 538976288) + k_put_u32_le(p, 3928, 1752375328) + k_put_u32_le(p, 3932, 544499305) + k_put_u32_le(p, 3936, 538970674) + k_put_u32_le(p, 3940, 538976288) + k_put_u32_le(p, 3944, 537541435) + k_put_u32_le(p, 3948, 757080096) + k_put_u32_le(p, 3952, 1633907501) + k_put_u32_le(p, 3956, 762470764) + k_put_u32_le(p, 3960, 1970496882) + k_put_u32_le(p, 3964, 763130988);
effect(mmap) fn init_w_62(p:int) -> int = k_put_u32_le(p, 3968, 1734701613) + k_put_u32_le(p, 3972, 762212201) + k_put_u32_le(p, 3976, 1970496882) + k_put_u32_le(p, 3980, 763130988) + k_put_u32_le(p, 3984, 1919253037) + k_put_u32_le(p, 3988, 2003774831) + k_put_u32_le(p, 3992, 2086954350) + k_put_u32_le(p, 3996, 1869491501) + k_put_u32_le(p, 4000, 1869834541) + k_put_u32_le(p, 4004, 1702125932) + k_put_u32_le(p, 4008, 1814900092) + k_put_u32_le(p, 4012, 1667327845) + k_put_u32_le(p, 4016, 1701260665) + k_put_u32_le(p, 4020, 537536878) + k_put_u32_le(p, 4024, 538976288) + k_put_u32_le(p, 4028, 1886413088);
effect(mmap) fn init_w_63(p:int) -> int = k_put_u32_le(p, 4032, 1600417381) + k_put_u32_le(p, 4036, 1701734764) + k_put_u32_le(p, 4040, 824451616) + k_put_u32_le(p, 4044, 606216226) + k_put_u32_le(p, 4048, 1598314310) + k_put_u32_le(p, 4052, 1162627398) + k_put_u32_le(p, 4056, 538970658) + k_put_u32_le(p, 4060, 538976288) + k_put_u32_le(p, 4064, 1598314310) + k_put_u32_le(p, 4068, 1314213699) + k_put_u32_le(p, 4072, 673463636) + k_put_u32_le(p, 4076, 1146570280) + k_put_u32_le(p, 4080, 1431257951) + k_put_u32_le(p, 4084, 723539022) + k_put_u32_le(p, 4088, 690565408) + k_put_u32_le(p, 4092, 538976266);
effect(mmap) fn init_w_64(p:int) -> int = k_put_u32_le(p, 4096, 1931485216) + k_put_u32_le(p, 4100, 1952868712) + k_put_u32_le(p, 4104, 538976266) + k_put_u32_le(p, 4108, 991961120) + k_put_u32_le(p, 4112, 538970683) + k_put_u32_le(p, 4116, 757932064) + k_put_u32_le(p, 4120, 694774883) + k_put_u32_le(p, 4124, 538976266) + k_put_u32_le(p, 4128, 1461723168) + k_put_u32_le(p, 4132, 1599360577) + k_put_u32_le(p, 4136, 1028213827) + k_put_u32_le(p, 4140, 538970673) + k_put_u32_le(p, 4144, 538976288) + k_put_u32_le(p, 4148, 1718184051) + k_put_u32_le(p, 4152, 538970740) + k_put_u32_le(p, 4156, 538976288);
effect(mmap) fn init_w_65(p:int) -> int = k_put_u32_le(p, 4160, 537541435) + k_put_u32_le(p, 4164, 757080096) + k_put_u32_le(p, 4168, 1902473773) + k_put_u32_le(p, 4172, 1701996917) + k_put_u32_le(p, 4176, 1768710957) + k_put_u32_le(p, 4180, 538970665) + k_put_u32_le(p, 4184, 538976288) + k_put_u32_le(p, 4188, 1414414679) + k_put_u32_le(p, 4192, 1229734751) + k_put_u32_le(p, 4196, 537538877) + k_put_u32_le(p, 4200, 538976288) + k_put_u32_le(p, 4204, 1363497504) + k_put_u32_le(p, 4208, 1163020629) + k_put_u32_le(p, 4212, 1229734751) + k_put_u32_le(p, 4216, 537538877) + k_put_u32_le(p, 4220, 538976288);
effect(mmap) fn init_w_66(p:int) -> int = k_put_u32_le(p, 4224, 1768452896) + k_put_u32_le(p, 4228, 537556070) + k_put_u32_le(p, 4232, 538976288) + k_put_u32_le(p, 4236, 171653920) + k_put_u32_le(p, 4240, 538976288) + k_put_u32_le(p, 4244, 1869491501) + k_put_u32_le(p, 4248, 1935762989) + k_put_u32_le(p, 4252, 1634479476) + k_put_u32_le(p, 4256, 1751346805) + k_put_u32_le(p, 4260, 170488421) + k_put_u32_le(p, 4264, 538976288) + k_put_u32_le(p, 4268, 1330520096) + k_put_u32_le(p, 4272, 1396786783) + k_put_u32_le(p, 4276, 170999124) + k_put_u32_le(p, 4280, 538976288) + k_put_u32_le(p, 4284, 1752375328);
effect(mmap) fn init_w_67(p:int) -> int = k_put_u32_le(p, 4288, 175400553) + k_put_u32_le(p, 4292, 538976288) + k_put_u32_le(p, 4296, 993730592) + k_put_u32_le(p, 4300, 538976266) + k_put_u32_le(p, 4304, 1848454432) + k_put_u32_le(p, 4308, 1701064047) + k_put_u32_le(p, 4312, 537536884) + k_put_u32_le(p, 4316, 538976288) + k_put_u32_le(p, 4320, 1599030304) + k_put_u32_le(p, 4324, 1028932932) + k_put_u32_le(p, 4328, 538970672) + k_put_u32_le(p, 4332, 538976288) + k_put_u32_le(p, 4336, 1718184051) + k_put_u32_le(p, 4340, 538970740) + k_put_u32_le(p, 4344, 538976288) + k_put_u32_le(p, 4348, 537541435);
effect(mmap) fn init_w_68(p:int) -> int = k_put_u32_le(p, 4352, 757080096) + k_put_u32_le(p, 4356, 1718641197) + k_put_u32_le(p, 4360, 1953853229) + k_put_u32_le(p, 4364, 538970665) + k_put_u32_le(p, 4368, 538976288) + k_put_u32_le(p, 4372, 1528850025) + k_put_u32_le(p, 4376, 589570592) + k_put_u32_le(p, 4380, 1814896674) + k_put_u32_le(p, 4384, 540156020) + k_put_u32_le(p, 4388, 1948269405) + k_put_u32_le(p, 4392, 175007080) + k_put_u32_le(p, 4396, 538976288) + k_put_u32_le(p, 4400, 538976288) + k_put_u32_le(p, 4404, 1869112165) + k_put_u32_le(p, 4408, 1397170720) + k_put_u32_le(p, 4412, 1230324319);
effect(mmap) fn init_w_69(p:int) -> int = k_put_u32_le(p, 4416, 1130316876) + k_put_u32_le(p, 4420, 1178421580) + k_put_u32_le(p, 4424, 541870401) + k_put_u32_le(p, 4428, 1935762802) + k_put_u32_le(p, 4432, 1832742511) + k_put_u32_le(p, 4436, 1769173865) + k_put_u32_le(p, 4440, 1868523374) + k_put_u32_le(p, 4444, 1869182064) + k_put_u32_le(p, 4448, 1635147630) + k_put_u32_le(p, 4452, 543520108) + k_put_u32_le(p, 4456, 1031041135) + k_put_u32_le(p, 4460, 1885482285) + k_put_u32_le(p, 4464, 1970220390) + k_put_u32_le(p, 4468, 1042293364) + k_put_u32_le(p, 4472, 537539110) + k_put_u32_le(p, 4476, 538976288);
effect(mmap) fn init_w_70(p:int) -> int = k_put_u32_le(p, 4480, 1696604192) + k_put_u32_le(p, 4484, 544500088) + k_put_u32_le(p, 4488, 538970674) + k_put_u32_le(p, 4492, 538976288) + k_put_u32_le(p, 4496, 537553254) + k_put_u32_le(p, 4500, 538976288) + k_put_u32_le(p, 4504, 1179664928) + k_put_u32_le(p, 4508, 1414877023) + k_put_u32_le(p, 4512, 841228861) + k_put_u32_le(p, 4516, 538970658) + k_put_u32_le(p, 4520, 538976288) + k_put_u32_le(p, 4524, 1718184051) + k_put_u32_le(p, 4528, 171057268) + k_put_u32_le(p, 4532, 538976288) + k_put_u32_le(p, 4536, 993730592) + k_put_u32_le(p, 4540, 538976266);
effect(mmap) fn init_w_71(p:int) -> int = k_put_u32_le(p, 4544, 1697459488) + k_put_u32_le(p, 4548, 1667592312) + k_put_u32_le(p, 4552, 1668427124) + k_put_u32_le(p, 4556, 538970665) + k_put_u32_le(p, 4560, 538976288) + k_put_u32_le(p, 4564, 1528850025) + k_put_u32_le(p, 4568, 589570592) + k_put_u32_le(p, 4572, 1814896674) + k_put_u32_le(p, 4576, 540156020) + k_put_u32_le(p, 4580, 1948269405) + k_put_u32_le(p, 4584, 175007080) + k_put_u32_le(p, 4588, 538976288) + k_put_u32_le(p, 4592, 538976288) + k_put_u32_le(p, 4596, 1869112165) + k_put_u32_le(p, 4600, 1397170720) + k_put_u32_le(p, 4604, 1230324319);
effect(mmap) fn init_w_72(p:int) -> int = k_put_u32_le(p, 4608, 1130316876) + k_put_u32_le(p, 4612, 1178421580) + k_put_u32_le(p, 4616, 541870401) + k_put_u32_le(p, 4620, 1935762802) + k_put_u32_le(p, 4624, 1832742511) + k_put_u32_le(p, 4628, 1769173865) + k_put_u32_le(p, 4632, 1868523374) + k_put_u32_le(p, 4636, 1869182064) + k_put_u32_le(p, 4640, 1635147630) + k_put_u32_le(p, 4644, 543520108) + k_put_u32_le(p, 4648, 1031041135) + k_put_u32_le(p, 4652, 2019896621) + k_put_u32_le(p, 4656, 1952671088) + k_put_u32_le(p, 4660, 576942637) + k_put_u32_le(p, 4664, 841367072) + k_put_u32_le(p, 4668, 538976266);
effect(mmap) fn init_w_73(p:int) -> int = k_put_u32_le(p, 4672, 538976288) + k_put_u32_le(p, 4676, 1769497888) + k_put_u32_le(p, 4680, 171057268) + k_put_u32_le(p, 4684, 538976288) + k_put_u32_le(p, 4688, 1768300576) + k_put_u32_le(p, 4692, 538976266) + k_put_u32_le(p, 4696, 1159733280) + k_put_u32_le(p, 4700, 1128616024) + k_put_u32_le(p, 4704, 1129471828) + k_put_u32_le(p, 4708, 841228861) + k_put_u32_le(p, 4712, 538970658) + k_put_u32_le(p, 4716, 538976288) + k_put_u32_le(p, 4720, 1718184051) + k_put_u32_le(p, 4724, 171057268) + k_put_u32_le(p, 4728, 538976288) + k_put_u32_le(p, 4732, 993730592);
effect(mmap) fn init_w_74(p:int) -> int = k_put_u32_le(p, 4736, 538976266) + k_put_u32_le(p, 4740, 690826528) + k_put_u32_le(p, 4744, 538976266) + k_put_u32_le(p, 4748, 1931485216) + k_put_u32_le(p, 4752, 1952868712) + k_put_u32_le(p, 4756, 538976266) + k_put_u32_le(p, 4760, 1998594080) + k_put_u32_le(p, 4764, 1701603688) + k_put_u32_le(p, 4768, 572545824) + k_put_u32_le(p, 4772, 539108132) + k_put_u32_le(p, 4776, 544499501) + k_put_u32_le(p, 4780, 995958832) + k_put_u32_le(p, 4784, 175072288) + k_put_u32_le(p, 4788, 538976288) + k_put_u32_le(p, 4792, 538976288) + k_put_u32_le(p, 4796, 1701867617);
effect(mmap) fn init_w_75(p:int) -> int = k_put_u32_le(p, 4800, 1818190958) + k_put_u32_le(p, 4804, 543518313) + k_put_u32_le(p, 4808, 573645858) + k_put_u32_le(p, 4812, 1394876960) + k_put_u32_le(p, 4816, 1162563405) + k_put_u32_le(p, 4820, 1196573023) + k_put_u32_le(p, 4824, 1229348691) + k_put_u32_le(p, 4828, 170018124) + k_put_u32_le(p, 4832, 538976288) + k_put_u32_le(p, 4836, 538976288) + k_put_u32_le(p, 4840, 1718184051) + k_put_u32_le(p, 4844, 538970740) + k_put_u32_le(p, 4848, 538976288) + k_put_u32_le(p, 4852, 1701736292) + k_put_u32_le(p, 4856, 538976266) + k_put_u32_le(p, 4860, 991961120);
effect(mmap) fn init_w_76(p:int) -> int = k_put_u32_le(p, 4864, 538970683) + k_put_u32_le(p, 4868, 690626592) + k_put_u32_le(p, 4872, 538976266) + k_put_u32_le(p, 4876, 1696604192) + k_put_u32_le(p, 4880, 544172131) + k_put_u32_le(p, 4884, 1599293218) + k_put_u32_le(p, 4888, 1279874370) + k_put_u32_le(p, 4892, 1279483716) + k_put_u32_le(p, 4896, 1095122249) + k_put_u32_le(p, 4900, 1914719305) + k_put_u32_le(p, 4904, 1869832549) + k_put_u32_le(p, 4908, 1853177198) + k_put_u32_le(p, 4912, 2003791467) + k_put_u32_le(p, 4916, 1886347118) + k_put_u32_le(p, 4920, 1852795252) + k_put_u32_le(p, 4924, 1953525536);
effect(mmap) fn init_w_77(p:int) -> int = k_put_u32_le(p, 4928, 573645885) + k_put_u32_le(p, 4932, 841367072) + k_put_u32_le(p, 4936, 538976266) + k_put_u32_le(p, 4940, 1696604192) + k_put_u32_le(p, 4944, 544500088) + k_put_u32_le(p, 4948, 538970674) + k_put_u32_le(p, 4952, 538976288) + k_put_u32_le(p, 4956, 537541435) + k_put_u32_le(p, 4960, 1634952480) + k_put_u32_le(p, 4964, 1868827235) + k_put_u32_le(p, 4968, 168453486) + k_put_u32_le(p, 4972, 774905891) + k_put_u32_le(p, 4976, 1701990432) + k_put_u32_le(p, 4980, 1701339949) + k_put_u32_le(p, 4984, 1394633571) + k_put_u32_le(p, 4988, 757932085);
effect(mmap) fn init_w_78(p:int) -> int = k_put_u32_le(p, 4992, 543779939) + k_put_u32_le(p, 4996, 1634754915) + k_put_u32_le(p, 5000, 1768712546) + k_put_u32_le(p, 5004, 1124759924) + k_put_u32_le(p, 5008, 1398753612) + k_put_u32_le(p, 5012, 1163149652) + k_put_u32_le(p, 5016, 1718559293) + k_put_u32_le(p, 5020, 1762271846) + k_put_u32_le(p, 5024, 542842982) + k_put_u32_le(p, 5028, 1096229922) + k_put_u32_le(p, 5032, 1130320974) + k_put_u32_le(p, 5036, 539117900) + k_put_u32_le(p, 5040, 824320061) + k_put_u32_le(p, 5044, 995958818) + k_put_u32_le(p, 5048, 1701344288) + k_put_u32_le(p, 5052, 538970734);
effect(mmap) fn init_w_79(p:int) -> int = k_put_u32_le(p, 5056, 1818454111) + k_put_u32_le(p, 5060, 993017193) + k_put_u32_le(p, 5064, 543582496) + k_put_u32_le(p, 5068, 1714233435) + k_put_u32_le(p, 5072, 1193550368) + k_put_u32_le(p, 5076, 1329815379) + k_put_u32_le(p, 5080, 1279873101) + k_put_u32_le(p, 5084, 1562387013) + k_put_u32_le(p, 5088, 1752440891) + k_put_u32_le(p, 5092, 1998614117) + k_put_u32_le(p, 5096, 1701603688) + k_put_u32_le(p, 5100, 1397115168) + k_put_u32_le(p, 5104, 1701978173) + k_put_u32_le(p, 5108, 757097569) + k_put_u32_le(p, 5112, 1667178610) + k_put_u32_le(p, 5116, 2088509548);
effect(mmap) fn init_w_80(p:int) -> int = k_put_u32_le(p, 5120, 757095200) + k_put_u32_le(p, 5124, 606216302) + k_put_u32_le(p, 5128, 577528671) + k_put_u32_le(p, 5132, 540761376) + k_put_u32_le(p, 5136, 1663070052) + k_put_u32_le(p, 5140, 543519585) + k_put_u32_le(p, 5144, 1667179554) + k_put_u32_le(p, 5148, 1763713644) + k_put_u32_le(p, 5152, 757735534) + k_put_u32_le(p, 5156, 1768710957) + k_put_u32_le(p, 5160, 1595943210) + k_put_u32_le(p, 5164, 1768711016) + k_put_u32_le(p, 5168, 540750141) + k_put_u32_le(p, 5172, 1634038370) + k_put_u32_le(p, 5176, 993730667) + k_put_u32_le(p, 5180, 1634952480);
effect(mmap) fn init_w_81(p:int) -> int = k_put_u32_le(p, 5184, 1679833955) + k_put_u32_le(p, 5188, 543518319) + k_put_u32_le(p, 5192, 606216252) + k_put_u32_le(p, 5196, 1130320711) + k_put_u32_le(p, 5200, 1229999439) + k_put_u32_le(p, 5204, 992101708) + k_put_u32_le(p, 5208, 174679584) + k_put_u32_le(p, 5212, 1718165536) + k_put_u32_le(p, 5216, 572545824) + k_put_u32_le(p, 5220, 1667784484) + k_put_u32_le(p, 5224, 539126124) + k_put_u32_le(p, 5228, 544302381) + k_put_u32_le(p, 5232, 995958833) + k_put_u32_le(p, 5236, 1701344288) + k_put_u32_le(p, 5240, 538970734) + k_put_u32_le(p, 5244, 1885413408);
effect(mmap) fn init_w_82(p:int) -> int = k_put_u32_le(p, 5248, 1684956528) + k_put_u32_le(p, 5252, 1852402783) + k_put_u32_le(p, 5256, 757211237) + k_put_u32_le(p, 5260, 1768710957) + k_put_u32_le(p, 5264, 606216226) + k_put_u32_le(p, 5268, 1598314310) + k_put_u32_le(p, 5272, 1162627398) + k_put_u32_le(p, 5276, 538970658) + k_put_u32_le(p, 5280, 1464213536) + k_put_u32_le(p, 5284, 1329815364) + k_put_u32_le(p, 5288, 1028935253) + k_put_u32_le(p, 5292, 1177036836) + k_put_u32_le(p, 5296, 1130316887) + k_put_u32_le(p, 5300, 1414419791) + k_put_u32_le(p, 5304, 824191776) + k_put_u32_le(p, 5308, 537536809);
effect(mmap) fn init_w_83(p:int) -> int = k_put_u32_le(p, 5312, 1126178848) + k_put_u32_le(p, 5316, 1398753612) + k_put_u32_le(p, 5320, 1163149652) + k_put_u32_le(p, 5324, 1852121661) + k_put_u32_le(p, 5328, 1701601889) + k_put_u32_le(p, 5332, 537535076) + k_put_u32_le(p, 5336, 1936483616) + k_put_u32_le(p, 5340, 538970725) + k_put_u32_le(p, 5344, 1279467552) + k_put_u32_le(p, 5348, 1414750025) + k_put_u32_le(p, 5352, 1027953729) + k_put_u32_le(p, 5356, 1852141602) + k_put_u32_le(p, 5360, 1735289188) + k_put_u32_le(p, 5364, 573928287) + k_put_u32_le(p, 5368, 538976266) + k_put_u32_le(p, 5372, 543582496);
effect(mmap) fn init_w_84(p:int) -> int = k_put_u32_le(p, 5376, 606216283) + k_put_u32_le(p, 5380, 1431389522) + k_put_u32_le(p, 5384, 1598378569) + k_put_u32_le(p, 5388, 575228995) + k_put_u32_le(p, 5392, 572538144) + k_put_u32_le(p, 5396, 1562386993) + k_put_u32_le(p, 5400, 1752440891) + k_put_u32_le(p, 5404, 537554533) + k_put_u32_le(p, 5408, 538976288) + k_put_u32_le(p, 5412, 1751344416) + k_put_u32_le(p, 5416, 1193418863) + k_put_u32_le(p, 5420, 1430413139) + k_put_u32_le(p, 5424, 1598311497) + k_put_u32_le(p, 5428, 1028213827) + k_put_u32_le(p, 5432, 1279869254) + k_put_u32_le(p, 5436, 1634038304);
effect(mmap) fn init_w_85(p:int) -> int = k_put_u32_le(p, 5440, 1030647667) + k_put_u32_le(p, 5444, 1600744547) + k_put_u32_le(p, 5448, 1734437990) + k_put_u32_le(p, 5452, 1936618847) + k_put_u32_le(p, 5456, 1869639797) + k_put_u32_le(p, 5460, 1684370546) + k_put_u32_le(p, 5464, 1601071455) + k_put_u32_le(p, 5468, 1696609651) + k_put_u32_le(p, 5472, 608003692) + k_put_u32_le(p, 5476, 575952207) + k_put_u32_le(p, 5480, 841367072) + k_put_u32_le(p, 5484, 538976266) + k_put_u32_le(p, 5488, 1696604192) + k_put_u32_le(p, 5492, 544500088) + k_put_u32_le(p, 5496, 538970675) + k_put_u32_le(p, 5500, 1768300576);
effect(mmap) fn init_w_86(p:int) -> int = k_put_u32_le(p, 5504, 538976266) + k_put_u32_le(p, 5508, 1751344416) + k_put_u32_le(p, 5512, 1193418863) + k_put_u32_le(p, 5516, 1430413139) + k_put_u32_le(p, 5520, 1598311497) + k_put_u32_le(p, 5524, 1028213827) + k_put_u32_le(p, 5528, 1314013527) + k_put_u32_le(p, 5532, 1768710944) + k_put_u32_le(p, 5536, 1634494047) + k_put_u32_le(p, 5540, 1853177191) + k_put_u32_le(p, 5544, 1886418291) + k_put_u32_le(p, 5548, 1702130287) + k_put_u32_le(p, 5552, 1852399460) + k_put_u32_le(p, 5556, 1597338463) + k_put_u32_le(p, 5560, 1819042150) + k_put_u32_le(p, 5564, 1600613993);
effect(mmap) fn init_w_87(p:int) -> int = k_put_u32_le(p, 5568, 1801675106) + k_put_u32_le(p, 5572, 1601139807) + k_put_u32_le(p, 5576, 1701996919) + k_put_u32_le(p, 5580, 1768055135) + k_put_u32_le(p, 5584, 1953391904) + k_put_u32_le(p, 5588, 608008562) + k_put_u32_le(p, 5592, 1381256773) + k_put_u32_le(p, 5596, 1042293337) + k_put_u32_le(p, 5600, 537539110) + k_put_u32_le(p, 5604, 174679584) + k_put_u32_le(p, 5608, 168454502) + k_put_u32_le(p, 5612, 774971427) + k_put_u32_le(p, 5616, 1635013408) + k_put_u32_le(p, 5620, 543385972) + k_put_u32_le(p, 5624, 1718185589) + k_put_u32_le(p, 5628, 543450473);
effect(mmap) fn init_w_88(p:int) -> int = k_put_u32_le(p, 5632, 1701209701) + k_put_u32_le(p, 5636, 774403171) + k_put_u32_le(p, 5640, 539569710) + k_put_u32_le(p, 5644, 1667590243) + k_put_u32_le(p, 5648, 1851859051) + k_put_u32_le(p, 5652, 1886330980) + k_put_u32_le(p, 5656, 1852795252) + k_put_u32_le(p, 5660, 1109421153) + k_put_u32_le(p, 5664, 1646282320) + k_put_u32_le(p, 5668, 1918987881) + k_put_u32_le(p, 5672, 1835343993) + k_put_u32_le(p, 5676, 1769173865) + k_put_u32_le(p, 5680, 1158311535) + k_put_u32_le(p, 5684, 1128613446) + k_put_u32_le(p, 5688, 1414750036) + k_put_u32_le(p, 5692, 1027953729);
effect(mmap) fn init_w_89(p:int) -> int = k_put_u32_le(p, 5696, 1852796450) + k_put_u32_le(p, 5700, 1594499685) + k_put_u32_le(p, 5704, 809330024) + k_put_u32_le(p, 5708, 1952391227) + k_put_u32_le(p, 5712, 608002657) + k_put_u32_le(p, 5716, 1769107496) + k_put_u32_le(p, 5720, 543585390) + k_put_u32_le(p, 5724, 661937191) + k_put_u32_le(p, 5728, 1998601001) + k_put_u32_le(p, 5732, 1701603688) + k_put_u32_le(p, 5736, 1397115168) + k_put_u32_le(p, 5740, 1701978173) + k_put_u32_le(p, 5744, 757097569) + k_put_u32_le(p, 5748, 1700733042) + k_put_u32_le(p, 5752, 2088509548) + k_put_u32_le(p, 5756, 757095200);
effect(mmap) fn init_w_90(p:int) -> int = k_put_u32_le(p, 5760, 606216302) + k_put_u32_le(p, 5764, 577529183) + k_put_u32_le(p, 5768, 540761376) + k_put_u32_le(p, 5772, 1595961188) + k_put_u32_le(p, 5776, 574452837) + k_put_u32_le(p, 5780, 1700756260) + k_put_u32_le(p, 5784, 2065965932) + k_put_u32_le(p, 5788, 627860831) + k_put_u32_le(p, 5792, 1528912677) + k_put_u32_le(p, 5796, 1634759482) + k_put_u32_le(p, 5800, 1564108131) + k_put_u32_le(p, 5804, 2105354845) + k_put_u32_le(p, 5808, 1663056674) + k_put_u32_le(p, 5812, 543519585) + k_put_u32_le(p, 5816, 1700733986) + k_put_u32_le(p, 5820, 1763713652);
effect(mmap) fn init_w_91(p:int) -> int = k_put_u32_le(p, 5824, 1696735342) + k_put_u32_le(p, 5828, 1667589734) + k_put_u32_le(p, 5832, 706881652) + k_put_u32_le(p, 5836, 1717903996) + k_put_u32_le(p, 5840, 1952671078) + k_put_u32_le(p, 5844, 706881568) + k_put_u32_le(p, 5848, 1717903996) + k_put_u32_le(p, 5852, 1952671078) + k_put_u32_le(p, 5856, 1952414500) + k_put_u32_le(p, 5860, 679305825) + k_put_u32_le(p, 5864, 539568674) + k_put_u32_le(p, 5868, 1030056031) + k_put_u32_le(p, 5872, 1646279473) + k_put_u32_le(p, 5876, 1801545074) + k_put_u32_le(p, 5880, 540752672) + k_put_u32_le(p, 5884, 1667330917);
effect(mmap) fn init_w_92(p:int) -> int = k_put_u32_le(p, 5888, 1868832827) + k_put_u32_le(p, 5892, 1008756078) + k_put_u32_le(p, 5896, 1159995936) + k_put_u32_le(p, 5900, 1498567758) + k_put_u32_le(p, 5904, 1718159906) + k_put_u32_le(p, 5908, 572545824) + k_put_u32_le(p, 5912, 1701338916) + k_put_u32_le(p, 5916, 1697456162) + k_put_u32_le(p, 5920, 540090481) + k_put_u32_le(p, 5924, 1948269405) + k_put_u32_le(p, 5928, 175007080) + k_put_u32_le(p, 5932, 1718165536) + k_put_u32_le(p, 5936, 757095200) + k_put_u32_le(p, 5940, 606216294) + k_put_u32_le(p, 5944, 1162233413) + k_put_u32_le(p, 5948, 1113543747);
effect(mmap) fn init_w_93(p:int) -> int = k_put_u32_le(p, 5952, 539117136) + k_put_u32_le(p, 5956, 1948269405) + k_put_u32_le(p, 5960, 175007080) + k_put_u32_le(p, 5964, 538976288) + k_put_u32_le(p, 5968, 1178936354) + k_put_u32_le(p, 5972, 1413694790) + k_put_u32_le(p, 5976, 1179664991) + k_put_u32_le(p, 5980, 757932066) + k_put_u32_le(p, 5984, 1667590243) + k_put_u32_le(p, 5988, 606216299) + k_put_u32_le(p, 5992, 1381256773) + k_put_u32_le(p, 5996, 1042293337) + k_put_u32_le(p, 6000, 1986356271) + k_put_u32_le(p, 6004, 1819635247) + k_put_u32_le(p, 6008, 538970732) + k_put_u32_le(p, 6012, 1718165536);
effect(mmap) fn init_w_94(p:int) -> int = k_put_u32_le(p, 6016, 757095200) + k_put_u32_le(p, 6020, 606216302) + k_put_u32_le(p, 6024, 1598443586) + k_put_u32_le(p, 6028, 575952207) + k_put_u32_le(p, 6032, 540761376) + k_put_u32_le(p, 6036, 1852139636) + k_put_u32_le(p, 6040, 538976266) + k_put_u32_le(p, 6044, 572530720) + k_put_u32_le(p, 6048, 1179010340) + k_put_u32_le(p, 6052, 1599357765) + k_put_u32_le(p, 6056, 575033410) + k_put_u32_le(p, 6060, 1697459488) + k_put_u32_le(p, 6064, 762603885) + k_put_u32_le(p, 6068, 761688162) + k_put_u32_le(p, 6072, 544106850) + k_put_u32_le(p, 6076, 1313154082);
effect(mmap) fn init_w_95(p:int) -> int = k_put_u32_le(p, 6080, 576279124) + k_put_u32_le(p, 6084, 1109664288) + k_put_u32_le(p, 6088, 1331643984) + k_put_u32_le(p, 6092, 170021973) + k_put_u32_le(p, 6096, 538976288) + k_put_u32_le(p, 6100, 537553254) + k_put_u32_le(p, 6104, 1159733280) + k_put_u32_le(p, 6108, 1128613446) + k_put_u32_le(p, 6112, 1414750036) + k_put_u32_le(p, 6116, 1027953729) + k_put_u32_le(p, 6120, 1701339938) + k_put_u32_le(p, 6124, 1684368227) + k_put_u32_le(p, 6128, 538970658) + k_put_u32_le(p, 6132, 1702063205) + k_put_u32_le(p, 6136, 538976266) + k_put_u32_le(p, 6140, 1179010336);
effect(mmap) fn init_w_96(p:int) -> int = k_put_u32_le(p, 6144, 1599357765) + k_put_u32_le(p, 6148, 1413567571) + k_put_u32_le(p, 6152, 1679965509) + k_put_u32_le(p, 6156, 1702259058) + k_put_u32_le(p, 6160, 537535090) + k_put_u32_le(p, 6164, 174679584) + k_put_u32_le(p, 6168, 168454502) + k_put_u32_le(p, 6172, 1699225635) + k_put_u32_le(p, 6176, 1919250540) + k_put_u32_le(p, 6180, 544175136) + k_put_u32_le(p, 6184, 1870032489) + k_put_u32_le(p, 6188, 1730176363) + k_put_u32_le(p, 6192, 1969368435) + k_put_u32_le(p, 6196, 778333289) + k_put_u32_le(p, 6200, 1998612595) + k_put_u32_le(p, 6204, 543716457);
effect(mmap) fn init_w_97(p:int) -> int = k_put_u32_le(p, 6208, 2003988326) + k_put_u32_le(p, 6212, 1701081697) + k_put_u32_le(p, 6216, 1918967908) + k_put_u32_le(p, 6220, 1701672295) + k_put_u32_le(p, 6224, 544437358) + k_put_u32_le(p, 6228, 1701208435) + k_put_u32_le(p, 6232, 673216876) + k_put_u32_le(p, 6236, 1230196560) + k_put_u32_le(p, 6240, 1752375384) + k_put_u32_le(p, 6244, 1869488172) + k_put_u32_le(p, 6248, 1635149088) + k_put_u32_le(p, 6252, 1913268588) + k_put_u32_le(p, 6256, 1650421365) + k_put_u32_le(p, 6260, 1684826485) + k_put_u32_le(p, 6264, 2065705256) + k_put_u32_le(p, 6268, 1595940874);
effect(mmap) fn init_w_98(p:int) -> int = k_put_u32_le(p, 6272, 1601467759) + k_put_u32_le(p, 6276, 1752457584) + k_put_u32_le(p, 6280, 824451645) + k_put_u32_le(p, 6284, 538970658) + k_put_u32_le(p, 6288, 1684890463) + k_put_u32_le(p, 6292, 1461985853) + k_put_u32_le(p, 6296, 793465423) + k_put_u32_le(p, 6300, 1601074546) + k_put_u32_le(p, 6304, 1650422631) + k_put_u32_le(p, 6308, 1684826485) + k_put_u32_le(p, 6312, 577270574) + k_put_u32_le(p, 6316, 2065702922) + k_put_u32_le(p, 6320, 538976266) + k_put_u32_le(p, 6324, 1769107488) + k_put_u32_le(p, 6328, 543585390) + k_put_u32_le(p, 6332, 790700839);
effect(mmap) fn init_w_99(p:int) -> int = k_put_u32_le(p, 6336, 795765090) + k_put_u32_le(p, 6340, 1851549811) + k_put_u32_le(p, 6344, 544499059) + k_put_u32_le(p, 6348, 1551197485) + k_put_u32_le(p, 6352, 537536366) + k_put_u32_le(p, 6356, 1763713056) + k_put_u32_le(p, 6360, 542842982) + k_put_u32_le(p, 6364, 1330521122) + k_put_u32_le(p, 6368, 1396786783) + k_put_u32_le(p, 6372, 1025516116) + k_put_u32_le(p, 6376, 573645344) + k_put_u32_le(p, 6380, 540761376) + k_put_u32_le(p, 6384, 1852139636) + k_put_u32_le(p, 6388, 538976266) + k_put_u32_le(p, 6392, 1881153568) + k_put_u32_le(p, 6396, 1953393010);
effect(mmap) fn init_w_100(p:int) -> int = k_put_u32_le(p, 6400, 1193746534) + k_put_u32_le(p, 6404, 1330536275) + k_put_u32_le(p, 6408, 1396786783) + k_put_u32_le(p, 6412, 1095524180) + k_put_u32_le(p, 6416, 1212370517) + k_put_u32_le(p, 6420, 826102341) + k_put_u32_le(p, 6424, 537536288) + k_put_u32_le(p, 6428, 1713381408) + k_put_u32_le(p, 6432, 538970729) + k_put_u32_le(p, 6436, 1919950880) + k_put_u32_le(p, 6440, 1718906473) + k_put_u32_le(p, 6444, 2019895072) + k_put_u32_le(p, 6448, 1931502437) + k_put_u32_le(p, 6452, 606216296) + k_put_u32_le(p, 6456, 572531249) + k_put_u32_le(p, 6460, 539111972);
effect(mmap) fn init_w_101(p:int) -> int = k_put_u32_le(p, 6464, 573776930) + k_put_u32_le(p, 6468, 538970663) + k_put_u32_le(p, 6472, 1718165536) + k_put_u32_le(p, 6476, 572545824) + k_put_u32_le(p, 6480, 1146570276) + k_put_u32_le(p, 6484, 1431257951) + k_put_u32_le(p, 6488, 539120718) + k_put_u32_le(p, 6492, 544499501) + k_put_u32_le(p, 6496, 995958832) + k_put_u32_le(p, 6500, 1701344288) + k_put_u32_le(p, 6504, 538970734) + k_put_u32_le(p, 6508, 538976288) + k_put_u32_le(p, 6512, 1818847351) + k_put_u32_le(p, 6516, 1179197541) + k_put_u32_le(p, 6520, 1914715475) + k_put_u32_le(p, 6524, 543449445);
effect(mmap) fn init_w_102(p:int) -> int = k_put_u32_le(p, 6528, 1595961901) + k_put_u32_le(p, 6532, 1679833953) + k_put_u32_le(p, 6536, 538970735) + k_put_u32_le(p, 6540, 538976288) + k_put_u32_le(p, 6544, 1700732960) + k_put_u32_le(p, 6548, 574448499) + k_put_u32_le(p, 6552, 1595947810) + k_put_u32_le(p, 6556, 606223730) + k_put_u32_le(p, 6560, 992108895) + k_put_u32_le(p, 6564, 1768453920) + k_put_u32_le(p, 6568, 975201644) + k_put_u32_le(p, 6572, 1868832827) + k_put_u32_le(p, 6576, 1935762208) + k_put_u32_le(p, 6580, 606216293) + k_put_u32_le(p, 6584, 539128415) + k_put_u32_le(p, 6588, 706768489);
effect(mmap) fn init_w_103(p:int) -> int = k_put_u32_le(p, 6592, 539633500) + k_put_u32_le(p, 6596, 1700732969) + k_put_u32_le(p, 6600, 574448499) + k_put_u32_le(p, 6604, 1700756260) + k_put_u32_le(p, 6608, 612197235) + k_put_u32_le(p, 6612, 628252539) + k_put_u32_le(p, 6616, 707222565) + k_put_u32_le(p, 6620, 1549543293) + k_put_u32_le(p, 6624, 992093991) + k_put_u32_le(p, 6628, 1030905632) + k_put_u32_le(p, 6632, 1601905698) + k_put_u32_le(p, 6636, 1546265458) + k_put_u32_le(p, 6640, 539131175) + k_put_u32_le(p, 6644, 706755387) + k_put_u32_le(p, 6648, 1595943200) + k_put_u32_le(p, 6652, 1029927781);
effect(mmap) fn init_w_104(p:int) -> int = k_put_u32_le(p, 6656, 1601905698) + k_put_u32_le(p, 6660, 2103669605) + k_put_u32_le(p, 6664, 1918860068) + k_put_u32_le(p, 6668, 540746365) + k_put_u32_le(p, 6672, 1634038370) + k_put_u32_le(p, 6676, 993730667) + k_put_u32_le(p, 6680, 1634952480) + k_put_u32_le(p, 6684, 1679833955) + k_put_u32_le(p, 6688, 174419567) + k_put_u32_le(p, 6692, 538976288) + k_put_u32_le(p, 6696, 538976288) + k_put_u32_le(p, 6700, 1852404336) + k_put_u32_le(p, 6704, 572548724) + k_put_u32_le(p, 6708, 1931814688) + k_put_u32_le(p, 6712, 572531239) + k_put_u32_le(p, 6716, 1936023332);
effect(mmap) fn init_w_105(p:int) -> int = k_put_u32_le(p, 6720, 537535075) + k_put_u32_le(p, 6724, 538976288) + k_put_u32_le(p, 6728, 1852793888) + k_put_u32_le(p, 6732, 540811365) + k_put_u32_le(p, 6736, 1464214562) + k_put_u32_le(p, 6740, 1229348676) + k_put_u32_le(p, 6744, 170018124) + k_put_u32_le(p, 6748, 538976288) + k_put_u32_le(p, 6752, 537553254) + k_put_u32_le(p, 6756, 1881153568) + k_put_u32_le(p, 6760, 1953393010) + k_put_u32_le(p, 6764, 1546068070) + k_put_u32_le(p, 6768, 537536366) + k_put_u32_le(p, 6772, 1042316576) + k_put_u32_le(p, 6776, 1596203552) + k_put_u32_le(p, 6780, 577006947);
effect(mmap) fn init_w_106(p:int) -> int = k_put_u32_le(p, 6784, 1663049738) + k_put_u32_le(p, 6788, 1685024104) + k_put_u32_le(p, 6792, 544746272) + k_put_u32_le(p, 6796, 1667179554) + k_put_u32_le(p, 6800, 170026093) + k_put_u32_le(p, 6804, 1752375328) + k_put_u32_le(p, 6808, 1596203552) + k_put_u32_le(p, 6812, 577006947) + k_put_u32_le(p, 6816, 1193550368) + k_put_u32_le(p, 6820, 1430413139) + k_put_u32_le(p, 6824, 574901321) + k_put_u32_le(p, 6828, 1159995936) + k_put_u32_le(p, 6832, 1498567758) + k_put_u32_le(p, 6836, 606216226) + k_put_u32_le(p, 6840, 1953853279) + k_put_u32_le(p, 6844, 1952542815);
effect(mmap) fn init_w_107(p:int) -> int = k_put_u32_le(p, 6848, 2097816168) + k_put_u32_le(p, 6852, 539167242) + k_put_u32_le(p, 6856, 1344286258) + k_put_u32_le(p, 6860, 1634560370) + k_put_u32_le(p, 6864, 1663072626) + k_put_u32_le(p, 6868, 1768975727) + k_put_u32_le(p, 6872, 1913283948) + k_put_u32_le(p, 6876, 1650421365) + k_put_u32_le(p, 6880, 1684826485) + k_put_u32_le(p, 6884, 1327768096) + k_put_u32_le(p, 6888, 170021973) + k_put_u32_le(p, 6892, 1528850025) + k_put_u32_le(p, 6896, 757080352) + k_put_u32_le(p, 6900, 606216294) + k_put_u32_le(p, 6904, 575952207) + k_put_u32_le(p, 6908, 540761376);
effect(mmap) fn init_w_108(p:int) -> int = k_put_u32_le(p, 6912, 1852139636) + k_put_u32_le(p, 6916, 1696604170) + k_put_u32_le(p, 6920, 544172131) + k_put_u32_le(p, 6924, 1599293218) + k_put_u32_le(p, 6928, 1279874370) + k_put_u32_le(p, 6932, 1279483716) + k_put_u32_le(p, 6936, 1095122249) + k_put_u32_le(p, 6940, 1914719305) + k_put_u32_le(p, 6944, 1869832549) + k_put_u32_le(p, 6948, 1768766830) + k_put_u32_le(p, 6952, 1852404595) + k_put_u32_le(p, 6956, 1970233191) + k_put_u32_le(p, 6960, 1953853556) + k_put_u32_le(p, 6964, 1718379808) + k_put_u32_le(p, 6968, 1431249981) + k_put_u32_le(p, 6972, 1042293332);
effect(mmap) fn init_w_109(p:int) -> int = k_put_u32_le(p, 6976, 537539110) + k_put_u32_le(p, 6980, 1769497888) + k_put_u32_le(p, 6984, 170991732) + k_put_u32_le(p, 6988, 168454502) + k_put_u32_le(p, 6992, 775102499) + k_put_u32_le(p, 6996, 1919244832) + k_put_u32_le(p, 7000, 1768697199) + k_put_u32_le(p, 7004, 1159750498) + k_put_u32_le(p, 7008, 875972172) + k_put_u32_le(p, 7012, 1919252000) + k_put_u32_le(p, 7016, 1667851881) + k_put_u32_le(p, 7020, 1869182049) + k_put_u32_le(p, 7024, 1769349230) + k_put_u32_le(p, 7028, 1970282593) + k_put_u32_le(p, 7032, 1194157426) + k_put_u32_le(p, 7036, 1919885395);
effect(mmap) fn init_w_110(p:int) -> int = k_put_u32_le(p, 7040, 1701602145) + k_put_u32_le(p, 7044, 1313417248) + k_put_u32_le(p, 7048, 1347568980) + k_put_u32_le(p, 7052, 539766845) + k_put_u32_le(p, 7056, 1095653700) + k_put_u32_le(p, 7060, 1027819853) + k_put_u32_le(p, 7064, 1310731312) + k_put_u32_le(p, 7068, 1162102085) + k_put_u32_le(p, 7072, 691027268) + k_put_u32_le(p, 7076, 1397772042) + k_put_u32_le(p, 7080, 1095913311) + k_put_u32_le(p, 7084, 1027951683) + k_put_u32_le(p, 7088, 1330783266) + k_put_u32_le(p, 7092, 1147098191) + k_put_u32_le(p, 7096, 1697600073) + k_put_u32_le(p, 7100, 1886216568);
effect(mmap) fn init_w_111(p:int) -> int = k_put_u32_le(p, 7104, 796091756) + k_put_u32_le(p, 7108, 1869768058) + k_put_u32_le(p, 7112, 1651076141) + k_put_u32_le(p, 7116, 1886334819) + k_put_u32_le(p, 7120, 1869635443) + k_put_u32_le(p, 7124, 2036558188) + k_put_u32_le(p, 7128, 1634889567) + k_put_u32_le(p, 7132, 1600482403) + k_put_u32_le(p, 7136, 1697543015) + k_put_u32_le(p, 7140, 170026604) + k_put_u32_le(p, 7144, 2016223323) + k_put_u32_le(p, 7148, 1327768096) + k_put_u32_le(p, 7152, 1331647312) + k_put_u32_le(p, 7156, 1279476050) + k_put_u32_le(p, 7160, 1562387013) + k_put_u32_le(p, 7164, 545029152);
effect(mmap) fn init_w_112(p:int) -> int = k_put_u32_le(p, 7168, 1667571835) + k_put_u32_le(p, 7172, 572551016) + k_put_u32_le(p, 7176, 1113543495) + k_put_u32_le(p, 7180, 1145850197) + k_put_u32_le(p, 7184, 1229734751) + k_put_u32_le(p, 7188, 1229014589) + k_put_u32_le(p, 7192, 1701978188) + k_put_u32_le(p, 7196, 1852797793) + k_put_u32_le(p, 7200, 1936289085) + k_put_u32_le(p, 7204, 1735289203) + k_put_u32_le(p, 7208, 1634889567) + k_put_u32_le(p, 7212, 543517795) + k_put_u32_le(p, 7216, 1667330671) + k_put_u32_le(p, 7220, 608003436) + k_put_u32_le(p, 7224, 1599295567) + k_put_u32_le(p, 7228, 1128354383);
effect(mmap) fn init_w_113(p:int) -> int = k_put_u32_le(p, 7232, 539116876) + k_put_u32_le(p, 7236, 993142334) + k_put_u32_le(p, 7240, 1769497888) + k_put_u32_le(p, 7244, 993075316) + k_put_u32_le(p, 7248, 1594522912) + k_put_u32_le(p, 7252, 674378608) + k_put_u32_le(p, 7256, 544940073) + k_put_u32_le(p, 7260, 574453343) + k_put_u32_le(p, 7264, 992096548) + k_put_u32_le(p, 7268, 1769107488) + k_put_u32_le(p, 7272, 543585390) + k_put_u32_le(p, 7276, 610032674) + k_put_u32_le(p, 7280, 1769107496) + k_put_u32_le(p, 7284, 543585390) + k_put_u32_le(p, 7288, 858793255) + k_put_u32_le(p, 7292, 606087023);
effect(mmap) fn init_w_114(p:int) -> int = k_put_u32_le(p, 7296, 1985947688) + k_put_u32_le(p, 7300, 840967712) + k_put_u32_le(p, 7304, 690566453) + k_put_u32_le(p, 7308, 610032681) + k_put_u32_le(p, 7312, 1769107496) + k_put_u32_le(p, 7316, 543585390) + k_put_u32_le(p, 7320, 858793255) + k_put_u32_le(p, 7324, 606087023) + k_put_u32_le(p, 7328, 1596467240) + k_put_u32_le(p, 7332, 1044258934) + k_put_u32_le(p, 7336, 539572256) + k_put_u32_le(p, 7340, 892477478) + k_put_u32_le(p, 7344, 690563381) + k_put_u32_le(p, 7348, 673471580) + k_put_u32_le(p, 7352, 1852404336) + k_put_u32_le(p, 7356, 656434804);
effect(mmap) fn init_w_115(p:int) -> int = k_put_u32_le(p, 7360, 1865625637) + k_put_u32_le(p, 7364, 673456167) + k_put_u32_le(p, 7368, 1985947688) + k_put_u32_le(p, 7372, 540950048) + k_put_u32_le(p, 7376, 539571761) + k_put_u32_le(p, 7380, 892477478) + k_put_u32_le(p, 7384, 690563381) + k_put_u32_le(p, 7388, 673471580) + k_put_u32_le(p, 7392, 1852404336) + k_put_u32_le(p, 7396, 656434804) + k_put_u32_le(p, 7400, 1865625637) + k_put_u32_le(p, 7404, 673456167) + k_put_u32_le(p, 7408, 1985947688) + k_put_u32_le(p, 7412, 540950048) + k_put_u32_le(p, 7416, 539571250) + k_put_u32_le(p, 7420, 892477478);
effect(mmap) fn init_w_116(p:int) -> int = k_put_u32_le(p, 7424, 690563381) + k_put_u32_le(p, 7428, 2099264290) + k_put_u32_le(p, 7432, 543582474) + k_put_u32_le(p, 7436, 1835888483) + k_put_u32_le(p, 7440, 543452769) + k_put_u32_le(p, 7444, 1914730029) + k_put_u32_le(p, 7448, 1701077349) + k_put_u32_le(p, 7452, 1042310764) + k_put_u32_le(p, 7456, 1986356271) + k_put_u32_le(p, 7460, 1819635247) + k_put_u32_le(p, 7464, 1043472492) + k_put_u32_le(p, 7468, 540750118) + k_put_u32_le(p, 7472, 1852139636) + k_put_u32_le(p, 7476, 1595940874) + k_put_u32_le(p, 7480, 606223721) + k_put_u32_le(p, 7484, 1634038312);
effect(mmap) fn init_w_117(p:int) -> int = k_put_u32_le(p, 7488, 1718379876) + k_put_u32_le(p, 7492, 1466707232) + k_put_u32_le(p, 7496, 1327768096) + k_put_u32_le(p, 7500, 539120725) + k_put_u32_le(p, 7504, 1680817714) + k_put_u32_le(p, 7508, 1848604261) + k_put_u32_le(p, 7512, 543976565) + k_put_u32_le(p, 7516, 1919361148) + k_put_u32_le(p, 7520, 757100645) + k_put_u32_le(p, 7524, 1227300963) + k_put_u32_le(p, 7528, 1380275278) + k_put_u32_le(p, 7532, 2082482000) + k_put_u32_le(p, 7536, 1920213116) + k_put_u32_le(p, 7540, 573138293) + k_put_u32_le(p, 7544, 1595940874) + k_put_u32_le(p, 7548, 606223716);
effect(mmap) fn init_w_118(p:int) -> int = k_put_u32_le(p, 7552, 1634038312) + k_put_u32_le(p, 7556, 1718379876) + k_put_u32_le(p, 7560, 1465068832) + k_put_u32_le(p, 7564, 1327768096) + k_put_u32_le(p, 7568, 539120725) + k_put_u32_le(p, 7572, 1680817714) + k_put_u32_le(p, 7576, 1848604261) + k_put_u32_le(p, 7580, 543976565) + k_put_u32_le(p, 7584, 1919361148) + k_put_u32_le(p, 7588, 757100645) + k_put_u32_le(p, 7592, 1143414883) + k_put_u32_le(p, 7596, 1296125529) + k_put_u32_le(p, 7600, 539444041) + k_put_u32_le(p, 7604, 1948286076) + k_put_u32_le(p, 7608, 694515058) + k_put_u32_le(p, 7612, 538970658);
effect(mmap) fn init_w_119(p:int) -> int = k_put_u32_le(p, 7616, 574451295) + k_put_u32_le(p, 7620, 1701980196) + k_put_u32_le(p, 7624, 1818584161) + k_put_u32_le(p, 7628, 1680679014) + k_put_u32_le(p, 7632, 606216279) + k_put_u32_le(p, 7636, 575952207) + k_put_u32_le(p, 7640, 792605216) + k_put_u32_le(p, 7644, 796288356) + k_put_u32_le(p, 7648, 1819047278) + k_put_u32_le(p, 7652, 1730182176) + k_put_u32_le(p, 7656, 544236914) + k_put_u32_le(p, 7660, 656433965) + k_put_u32_le(p, 7664, 1145390414) + k_put_u32_le(p, 7668, 539444293) + k_put_u32_le(p, 7672, 1948286076) + k_put_u32_le(p, 7676, 694515058);
effect(mmap) fn init_w_120(p:int) -> int = k_put_u32_le(p, 7680, 538970658) + k_put_u32_le(p, 7684, 1936028255) + k_put_u32_le(p, 7688, 673456701) + k_put_u32_le(p, 7692, 1595964192) + k_put_u32_le(p, 7696, 540160880) + k_put_u32_le(p, 7700, 540750902) + k_put_u32_le(p, 7704, 842231903) + k_put_u32_le(p, 7708, 540749856) + k_put_u32_le(p, 7712, 842231903) + k_put_u32_le(p, 7716, 540751136) + k_put_u32_le(p, 7720, 842231903) + k_put_u32_le(p, 7724, 1596203552) + k_put_u32_le(p, 7728, 540746345) + k_put_u32_le(p, 7732, 842231903) + k_put_u32_le(p, 7736, 1596203552) + k_put_u32_le(p, 7740, 540746340);
effect(mmap) fn init_w_121(p:int) -> int = k_put_u32_le(p, 7744, 842231903) + k_put_u32_le(p, 7748, 1596203552) + k_put_u32_le(p, 7752, 540746350) + k_put_u32_le(p, 7756, 1763730532) + k_put_u32_le(p, 7760, 1680817510) + k_put_u32_le(p, 7764, 2049930853) + k_put_u32_le(p, 7768, 544174693) + k_put_u32_le(p, 7772, 842888034) + k_put_u32_le(p, 7776, 1663053876) + k_put_u32_le(p, 7780, 1953396079) + k_put_u32_le(p, 7784, 840970557) + k_put_u32_le(p, 7788, 1701064510) + k_put_u32_le(p, 7792, 1970155382) + k_put_u32_le(p, 7796, 540765292) + k_put_u32_le(p, 7800, 545005693) + k_put_u32_le(p, 7804, 544632421);
effect(mmap) fn init_w_122(p:int) -> int = k_put_u32_le(p, 7808, 1344301357) + k_put_u32_le(p, 7812, 1028150337) + k_put_u32_le(p, 7816, 572531234) + k_put_u32_le(p, 7820, 1397772068) + k_put_u32_le(p, 7824, 1095913311) + k_put_u32_le(p, 7828, 574966851) + k_put_u32_le(p, 7832, 1864399904) + k_put_u32_le(p, 7836, 1093476452) + k_put_u32_le(p, 7840, 1982668910) + k_put_u32_le(p, 7844, 541994272) + k_put_u32_le(p, 7848, 1949114424) + k_put_u32_le(p, 7852, 540304416) + k_put_u32_le(p, 7856, 1920213116) + k_put_u32_le(p, 7860, 544419104) + k_put_u32_le(p, 7864, 539435047) + k_put_u32_le(p, 7868, 537535017);
effect(mmap) fn init_w_123(p:int) -> int = k_put_u32_le(p, 7872, 1952805664) + k_put_u32_le(p, 7876, 539831584) + k_put_u32_le(p, 7880, 1701994276) + k_put_u32_le(p, 7884, 538970739) + k_put_u32_le(p, 7888, 1528850025) + k_put_u32_le(p, 7892, 2065965600) + k_put_u32_le(p, 7896, 841824817) + k_put_u32_le(p, 7900, 555754109) + k_put_u32_le(p, 7904, 807542845) + k_put_u32_le(p, 7908, 542973986) + k_put_u32_le(p, 7912, 1528855676) + k_put_u32_le(p, 7916, 2065965600) + k_put_u32_le(p, 7920, 808270386) + k_put_u32_le(p, 7924, 555754109) + k_put_u32_le(p, 7928, 824320061) + k_put_u32_le(p, 7932, 995958818);
effect(mmap) fn init_w_124(p:int) -> int = k_put_u32_le(p, 7936, 1701344288) + k_put_u32_le(p, 7940, 538970734) + k_put_u32_le(p, 7944, 1667571744) + k_put_u32_le(p, 7948, 572551016) + k_put_u32_le(p, 7952, 1113543495) + k_put_u32_le(p, 7956, 1145850197) + k_put_u32_le(p, 7960, 1229734751) + k_put_u32_le(p, 7964, 1229014589) + k_put_u32_le(p, 7968, 1701978188) + k_put_u32_le(p, 7972, 1852797793) + k_put_u32_le(p, 7976, 1718379837) + k_put_u32_le(p, 7980, 1953459807) + k_put_u32_le(p, 7984, 1919253087) + k_put_u32_le(p, 7988, 1768709999) + k_put_u32_le(p, 7992, 1696621410) + k_put_u32_le(p, 7996, 608003692);
effect(mmap) fn init_w_125(p:int) -> int = k_put_u32_le(p, 8000, 542397775) + k_put_u32_le(p, 8004, 608002930) + k_put_u32_le(p, 8008, 758788475) + k_put_u32_le(p, 8012, 1864400191) + k_put_u32_le(p, 8016, 2065972587) + k_put_u32_le(p, 8020, 1059928626) + k_put_u32_le(p, 8024, 1042293373) + k_put_u32_le(p, 8028, 537539110) + k_put_u32_le(p, 8032, 1696604192) + k_put_u32_le(p, 8036, 544500088) + k_put_u32_le(p, 8040, 538970673) + k_put_u32_le(p, 8044, 1711958374) + k_put_u32_le(p, 8048, 587860585) + k_put_u32_le(p, 8052, 539898912) + k_put_u32_le(p, 8056, 1818326340) + k_put_u32_le(p, 8060, 1769300525);
effect(mmap) fn init_w_126(p:int) -> int = k_put_u32_le(p, 8064, 1679844460) + k_put_u32_le(p, 8068, 1919251557) + k_put_u32_le(p, 8072, 1768843629) + k_put_u32_le(p, 8076, 1663069555) + k_put_u32_le(p, 8080, 1801676136) + k_put_u32_le(p, 8084, 1413825546) + k_put_u32_le(p, 8088, 1096045407) + k_put_u32_le(p, 8092, 574440788) + k_put_u32_le(p, 8096, 1885956979) + k_put_u32_le(p, 8100, 1718159906) + k_put_u32_le(p, 8104, 572545824) + k_put_u32_le(p, 8108, 1599030308) + k_put_u32_le(p, 8112, 575948100) + k_put_u32_le(p, 8116, 572538144) + k_put_u32_le(p, 8120, 1562386993) + k_put_u32_le(p, 8124, 1752440891);
effect(mmap) fn init_w_127(p:int) -> int = k_put_u32_le(p, 8128, 537554533) + k_put_u32_le(p, 8132, 1414876960) + k_put_u32_le(p, 8136, 606223666) + k_put_u32_le(p, 8140, 1263685463) + k_put_u32_le(p, 8144, 1952801839) + k_put_u32_le(p, 8148, 1650815583) + k_put_u32_le(p, 8152, 1684826485) + k_put_u32_le(p, 8156, 1718379822) + k_put_u32_le(p, 8160, 538970658) + k_put_u32_le(p, 8164, 1601074546) + k_put_u32_le(p, 8168, 1818850658) + k_put_u32_le(p, 8172, 606216292) + k_put_u32_le(p, 8176, 844387663) + k_put_u32_le(p, 8180, 538970658) + k_put_u32_le(p, 8184, 555771497) + k_put_u32_le(p, 8188, 1886216992);
effect(mmap) fn init_w_128(p:int) -> int = k_put_u32_le(p, 8192, 544419104) + k_put_u32_le(p, 8196, 1431249954) + k_put_u32_le(p, 8200, 572531284) + k_put_u32_le(p, 8204, 1414876964) + k_put_u32_le(p, 8208, 540746290) + k_put_u32_le(p, 8212, 1852139636) + k_put_u32_le(p, 8216, 538976266) + k_put_u32_le(p, 8220, 1751344416) + k_put_u32_le(p, 8224, 1193418863) + k_put_u32_le(p, 8228, 1430413139) + k_put_u32_le(p, 8232, 1598311497) + k_put_u32_le(p, 8236, 1028213827) + k_put_u32_le(p, 8240, 1279869254) + k_put_u32_le(p, 8244, 1634038304) + k_put_u32_le(p, 8248, 1030647667) + k_put_u32_le(p, 8252, 1684959086);
effect(mmap) fn init_w_129(p:int) -> int = k_put_u32_le(p, 8256, 1919251557) + k_put_u32_le(p, 8260, 1768843629) + k_put_u32_le(p, 8264, 1667855475) + k_put_u32_le(p, 8268, 1718379808) + k_put_u32_le(p, 8272, 1431249981) + k_put_u32_le(p, 8276, 1042293332) + k_put_u32_le(p, 8280, 537539110) + k_put_u32_le(p, 8284, 1696604192) + k_put_u32_le(p, 8288, 544500088) + k_put_u32_le(p, 8292, 538970673) + k_put_u32_le(p, 8296, 537553254) + k_put_u32_le(p, 8300, 1413825568) + k_put_u32_le(p, 8304, 1096045407) + k_put_u32_le(p, 8308, 574440788) + k_put_u32_le(p, 8312, 1702195828) + k_put_u32_le(p, 8316, 1768294946);
effect(mmap) fn init_w_130(p:int) -> int = k_put_u32_le(p, 8320, 1497500170) + k_put_u32_le(p, 8324, 1028867412) + k_put_u32_le(p, 8328, 573056034) + k_put_u32_le(p, 8332, 1380143908) + k_put_u32_le(p, 8336, 1599361097) + k_put_u32_le(p, 8340, 793921860) + k_put_u32_le(p, 8344, 1701999984) + k_put_u32_le(p, 8348, 796092205) + k_put_u32_le(p, 8352, 1717531495) + k_put_u32_le(p, 8356, 1702521203) + k_put_u32_le(p, 8360, 1718379822) + k_put_u32_le(p, 8364, 606216226) + k_put_u32_le(p, 8368, 575952207) + k_put_u32_le(p, 8372, 1393173033) + k_put_u32_le(p, 8376, 892485960) + k_put_u32_le(p, 8380, 606223670);
effect(mmap) fn init_w_131(p:int) -> int = k_put_u32_le(p, 8384, 1378099752) + k_put_u32_le(p, 8388, 1599360847) + k_put_u32_le(p, 8392, 793921860) + k_put_u32_le(p, 8396, 1718379891) + k_put_u32_le(p, 8400, 1953722216) + k_put_u32_le(p, 8404, 1920299053) + k_put_u32_le(p, 8408, 1936141669) + k_put_u32_le(p, 8412, 1852400175) + k_put_u32_le(p, 8416, 1601398575) + k_put_u32_le(p, 8420, 1601597029) + k_put_u32_le(p, 8424, 1667594341) + k_put_u32_le(p, 8428, 1718379822) + k_put_u32_le(p, 8432, 606216226) + k_put_u32_le(p, 8436, 1414483794) + k_put_u32_le(p, 8440, 1380533343) + k_put_u32_le(p, 8444, 1919120175);
effect(mmap) fn init_w_132(p:int) -> int = k_put_u32_le(p, 8448, 1937010793) + k_put_u32_le(p, 8452, 1920299055) + k_put_u32_le(p, 8456, 1936141669) + k_put_u32_le(p, 8460, 1601398575) + k_put_u32_le(p, 8464, 1701602674) + k_put_u32_le(p, 8468, 1600484193) + k_put_u32_le(p, 8472, 1818322291) + k_put_u32_le(p, 8476, 1718379822) + k_put_u32_le(p, 8480, 757932066) + k_put_u32_le(p, 8484, 845244531) + k_put_u32_le(p, 8488, 572536373) + k_put_u32_le(p, 8492, 1414876964) + k_put_u32_le(p, 8496, 170010914) + k_put_u32_le(p, 8500, 891298570) + k_put_u32_le(p, 8504, 1884233774) + k_put_u32_le(p, 8508, 1852795252);
effect(mmap) fn init_w_133(p:int) -> int = k_put_u32_le(p, 8512, 1763732577) + k_put_u32_le(p, 8516, 1634496371) + k_put_u32_le(p, 8520, 543450484) + k_put_u32_le(p, 8524, 1802464627) + k_put_u32_le(p, 8528, 1702109285) + k_put_u32_le(p, 8532, 1965061235) + k_put_u32_le(p, 8536, 1919247470) + k_put_u32_le(p, 8540, 1986946336) + k_put_u32_le(p, 8544, 543763744) + k_put_u32_le(p, 8548, 1213481296) + k_put_u32_le(p, 8552, 170009149) + k_put_u32_le(p, 8556, 1398752082) + k_put_u32_le(p, 8560, 1163149652) + k_put_u32_le(p, 8564, 1802707517) + k_put_u32_le(p, 8568, 170029161) + k_put_u32_le(p, 8572, 1528850025);
effect(mmap) fn init_w_134(p:int) -> int = k_put_u32_le(p, 8576, 544091424) + k_put_u32_le(p, 8580, 1480926242) + k_put_u32_le(p, 8584, 1413694800) + k_put_u32_le(p, 8588, 574837343) + k_put_u32_le(p, 8592, 540761376) + k_put_u32_le(p, 8596, 1852139636) + k_put_u32_le(p, 8600, 1595940874) + k_put_u32_le(p, 8604, 1030649202) + k_put_u32_le(p, 8608, 1331110946) + k_put_u32_le(p, 8612, 1915702098) + k_put_u32_le(p, 8616, 1935634037) + k_put_u32_le(p, 8620, 1701539693) + k_put_u32_le(p, 8624, 577270574) + k_put_u32_le(p, 8628, 2065702922) + k_put_u32_le(p, 8632, 538976266) + k_put_u32_le(p, 8636, 1769107488);
effect(mmap) fn init_w_135(p:int) -> int = k_put_u32_le(p, 8640, 543585390) + k_put_u32_le(p, 8644, 790700839) + k_put_u32_le(p, 8648, 795765090) + k_put_u32_le(p, 8652, 1851549811) + k_put_u32_le(p, 8656, 544499059) + k_put_u32_le(p, 8660, 1851548971) + k_put_u32_le(p, 8664, 544632421) + k_put_u32_le(p, 8668, 1344301357) + k_put_u32_le(p, 8672, 1028150337) + k_put_u32_le(p, 8676, 572531234) + k_put_u32_le(p, 8680, 656552228) + k_put_u32_le(p, 8684, 538976266) + k_put_u32_le(p, 8688, 1768453920) + k_put_u32_le(p, 8692, 1226859884) + k_put_u32_le(p, 8696, 540889926) + k_put_u32_le(p, 8700, 1684104562);
effect(mmap) fn init_w_136(p:int) -> int = k_put_u32_le(p, 8704, 544353568) + k_put_u32_le(p, 8708, 996242271) + k_put_u32_le(p, 8712, 175072288) + k_put_u32_le(p, 8716, 538976288) + k_put_u32_le(p, 8720, 1935613984) + k_put_u32_le(p, 8724, 1029927781) + k_put_u32_le(p, 8728, 540746274) + k_put_u32_le(p, 8732, 574452319) + k_put_u32_le(p, 8736, 1634950948) + k_put_u32_le(p, 8740, 1998600994) + k_put_u32_le(p, 8744, 1701603688) + k_put_u32_le(p, 8748, 540752416) + k_put_u32_le(p, 8752, 1663070052) + k_put_u32_le(p, 8756, 543519585) + k_put_u32_le(p, 8760, 1918837794) + k_put_u32_le(p, 8764, 1852383266);
effect(mmap) fn init_w_137(p:int) -> int = k_put_u32_le(p, 8768, 660351520) + k_put_u32_le(p, 8772, 539566122) + k_put_u32_le(p, 8776, 1936028511) + k_put_u32_le(p, 8780, 606223715) + k_put_u32_le(p, 8784, 1702059899) + k_put_u32_le(p, 8788, 612197235) + k_put_u32_le(p, 8792, 628252539) + k_put_u32_le(p, 8796, 707222565) + k_put_u32_le(p, 8800, 1549543293) + k_put_u32_le(p, 8804, 992093991) + k_put_u32_le(p, 8808, 1030905632) + k_put_u32_le(p, 8812, 1601905698) + k_put_u32_le(p, 8816, 1546265458) + k_put_u32_le(p, 8820, 539131175) + k_put_u32_le(p, 8824, 706755387) + k_put_u32_le(p, 8828, 1595943200);
effect(mmap) fn init_w_138(p:int) -> int = k_put_u32_le(p, 8832, 1668506995) + k_put_u32_le(p, 8836, 2065965629) + k_put_u32_le(p, 8840, 1936028511) + k_put_u32_le(p, 8844, 2065988963) + k_put_u32_le(p, 8848, 578646623) + k_put_u32_le(p, 8852, 1919033403) + k_put_u32_le(p, 8856, 543908197) + k_put_u32_le(p, 8860, 1696611131) + k_put_u32_le(p, 8864, 996368755) + k_put_u32_le(p, 8868, 1852793888) + k_put_u32_le(p, 8872, 538970725) + k_put_u32_le(p, 8876, 538976288) + k_put_u32_le(p, 8880, 1852404336) + k_put_u32_le(p, 8884, 572548724) + k_put_u32_le(p, 8888, 1931814688) + k_put_u32_le(p, 8892, 572531239);
effect(mmap) fn init_w_139(p:int) -> int = k_put_u32_le(p, 8896, 1702059812) + k_put_u32_le(p, 8900, 170025843) + k_put_u32_le(p, 8904, 538976288) + k_put_u32_le(p, 8908, 1701736292) + k_put_u32_le(p, 8912, 572537888) + k_put_u32_le(p, 8916, 1330467620) + k_put_u32_le(p, 8920, 1096762699) + k_put_u32_le(p, 8924, 1599293266) + k_put_u32_le(p, 8928, 1162627398) + k_put_u32_le(p, 8932, 538970658) + k_put_u32_le(p, 8936, 1919950880) + k_put_u32_le(p, 8940, 1718906473) + k_put_u32_le(p, 8944, 1008740128) + k_put_u32_le(p, 8948, 1701064480) + k_put_u32_le(p, 8952, 1970155382) + k_put_u32_le(p, 8956, 1042312300);
effect(mmap) fn init_w_140(p:int) -> int = k_put_u32_le(p, 8960, 1986356271) + k_put_u32_le(p, 8964, 1819635247) + k_put_u32_le(p, 8968, 1043472492) + k_put_u32_le(p, 8972, 1851535654) + k_put_u32_le(p, 8976, 1852404336) + k_put_u32_le(p, 8980, 572548724) + k_put_u32_le(p, 8984, 1551050021) + k_put_u32_le(p, 8988, 539127388) + k_put_u32_le(p, 8992, 574563362) + k_put_u32_le(p, 8996, 170356316) + k_put_u32_le(p, 9000, 545071136) + k_put_u32_le(p, 9004, 606216254) + k_put_u32_le(p, 9008, 1853190751) + k_put_u32_le(p, 9012, 538970658) + k_put_u32_le(p, 9016, 1869441123) + k_put_u32_le(p, 9020, 2016092260);
effect(mmap) fn init_w_141(p:int) -> int = k_put_u32_le(p, 9024, 1596203552) + k_put_u32_le(p, 9028, 577664370) + k_put_u32_le(p, 9032, 1193287690) + k_put_u32_le(p, 9036, 1381979215) + k_put_u32_le(p, 9040, 606223683) + k_put_u32_le(p, 9044, 543716136) + k_put_u32_le(p, 9048, 1918837794) + k_put_u32_le(p, 9052, 539127413) + k_put_u32_le(p, 9056, 1431249954) + k_put_u32_le(p, 9060, 573121108) + k_put_u32_le(p, 9064, 1763713034) + k_put_u32_le(p, 9068, 542842982) + k_put_u32_le(p, 9072, 1330062370) + k_put_u32_le(p, 9076, 1129471828) + k_put_u32_le(p, 9080, 1025581090) + k_put_u32_le(p, 9084, 1159995936);
effect(mmap) fn init_w_142(p:int) -> int = k_put_u32_le(p, 9088, 1128616024) + k_put_u32_le(p, 9092, 1129471828) + k_put_u32_le(p, 9096, 995958818) + k_put_u32_le(p, 9100, 1701344288) + k_put_u32_le(p, 9104, 538970734) + k_put_u32_le(p, 9108, 1667571744) + k_put_u32_le(p, 9112, 572551016) + k_put_u32_le(p, 9116, 1113543495) + k_put_u32_le(p, 9120, 1145850197) + k_put_u32_le(p, 9124, 1229734751) + k_put_u32_le(p, 9128, 1229014589) + k_put_u32_le(p, 9132, 1701978188) + k_put_u32_le(p, 9136, 1852797793) + k_put_u32_le(p, 9140, 1869443901) + k_put_u32_le(p, 9144, 1918854507) + k_put_u32_le(p, 9148, 1768775523);
effect(mmap) fn init_w_143(p:int) -> int = k_put_u32_le(p, 9152, 1952542067) + k_put_u32_le(p, 9156, 1696622691) + k_put_u32_le(p, 9160, 1667592312) + k_put_u32_le(p, 9164, 1029989748) + k_put_u32_le(p, 9168, 1347962148) + k_put_u32_le(p, 9172, 1599357765) + k_put_u32_le(p, 9176, 1730167634) + k_put_u32_le(p, 9180, 608007279) + k_put_u32_le(p, 9184, 1599360839) + k_put_u32_le(p, 9188, 1696613202) + k_put_u32_le(p, 9192, 608003692) + k_put_u32_le(p, 9196, 575952207) + k_put_u32_le(p, 9200, 841367072) + k_put_u32_le(p, 9204, 538976266) + k_put_u32_le(p, 9208, 1769497888) + k_put_u32_le(p, 9212, 170991732);
effect(mmap) fn init_w_144(p:int) -> int = k_put_u32_le(p, 9216, 1768300576) + k_put_u32_le(p, 9220, 1377837066) + k_put_u32_le(p, 9224, 1414750019) + k_put_u32_le(p, 9228, 1027953729) + k_put_u32_le(p, 9232, 1330062370) + k_put_u32_le(p, 9236, 1129471828) + k_put_u32_le(p, 9240, 1768294946) + k_put_u32_le(p, 9244, 1919945226) + k_put_u32_le(p, 9248, 1718906473) + k_put_u32_le(p, 9252, 1397172000) + k_put_u32_le(p, 9256, 1230324319) + k_put_u32_le(p, 9260, 1130316876) + k_put_u32_le(p, 9264, 1346193740) + k_put_u32_le(p, 9268, 542331713) + k_put_u32_le(p, 9272, 1030122597) + k_put_u32_le(p, 9276, 1646293797);
effect(mmap) fn init_w_145(p:int) -> int = k_put_u32_le(p, 9280, 1936028793) + k_put_u32_le(p, 9284, 544417085) + k_put_u32_le(p, 9288, 845244531) + k_put_u32_le(p, 9292, 624768565) + k_put_u32_le(p, 9296, 1701060723) + k_put_u32_le(p, 9300, 1931820404) + k_put_u32_le(p, 9304, 1919253024) + k_put_u32_le(p, 9308, 1768709999) + k_put_u32_le(p, 9312, 1329423202) + k_put_u32_le(p, 9316, 1717903435) + k_put_u32_le(p, 9320, 1952671078) + k_put_u32_le(p, 9324, 544417085) + k_put_u32_le(p, 9328, 1030319203) + k_put_u32_le(p, 9332, 1914729253) + k_put_u32_le(p, 9336, 1931820387) + k_put_u32_le(p, 9340, 539455068);
effect(mmap) fn init_w_146(p:int) -> int = k_put_u32_le(p, 9344, 538970716) + k_put_u32_le(p, 9348, 1431249954) + k_put_u32_le(p, 9352, 572531284) + k_put_u32_le(p, 9356, 1415135780) + k_put_u32_le(p, 9360, 539120453) + k_put_u32_le(p, 9364, 1213408290) + k_put_u32_le(p, 9368, 909455937) + k_put_u32_le(p, 9372, 606216226) + k_put_u32_le(p, 9376, 1599358276) + k_put_u32_le(p, 9380, 1413567571) + k_put_u32_le(p, 9384, 572531269) + k_put_u32_le(p, 9388, 1179010340) + k_put_u32_le(p, 9392, 1599357765) + k_put_u32_le(p, 9396, 1413567571) + k_put_u32_le(p, 9400, 572531269) + k_put_u32_le(p, 9404, 1229734692);
effect(mmap) fn init_w_147(p:int) -> int = k_put_u32_le(p, 9408, 1096045407) + k_put_u32_le(p, 9412, 539116884) + k_put_u32_le(p, 9416, 1129456674) + k_put_u32_le(p, 9420, 1096045407) + k_put_u32_le(p, 9424, 170018132) + k_put_u32_le(p, 9428, 0);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p) + init_w_95(p);
effect(mmap) fn init_g_6(p:int) -> int = init_w_96(p) + init_w_97(p) + init_w_98(p) + init_w_99(p) + init_w_100(p) + init_w_101(p) + init_w_102(p) + init_w_103(p) + init_w_104(p) + init_w_105(p) + init_w_106(p) + init_w_107(p) + init_w_108(p) + init_w_109(p) + init_w_110(p) + init_w_111(p);
effect(mmap) fn init_g_7(p:int) -> int = init_w_112(p) + init_w_113(p) + init_w_114(p) + init_w_115(p) + init_w_116(p) + init_w_117(p) + init_w_118(p) + init_w_119(p) + init_w_120(p) + init_w_121(p) + init_w_122(p) + init_w_123(p) + init_w_124(p) + init_w_125(p) + init_w_126(p) + init_w_127(p);
effect(mmap) fn init_g_8(p:int) -> int = init_w_128(p) + init_w_129(p) + init_w_130(p) + init_w_131(p) + init_w_132(p) + init_w_133(p) + init_w_134(p) + init_w_135(p) + init_w_136(p) + init_w_137(p) + init_w_138(p) + init_w_139(p) + init_w_140(p) + init_w_141(p) + init_w_142(p) + init_w_143(p);
effect(mmap) fn init_g_9(p:int) -> int = init_w_144(p) + init_w_145(p) + init_w_146(p) + init_w_147(p);
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p) + init_g_6(p) + init_g_7(p) + init_g_8(p) + init_g_9(p);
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
