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
// gs-machine-prove.sh -> pure-GS zero-libc CLI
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
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 1768042354) + k_put_u32_le(p, 68, 1932474990) + k_put_u32_le(p, 72, 980314466) + k_put_u32_le(p, 76, 1852400175) + k_put_u32_le(p, 80, 1297041408) + k_put_u32_le(p, 84, 1915698501) + k_put_u32_le(p, 88, 7630703) + k_put_u32_le(p, 92, 1096762188) + k_put_u32_le(p, 96, 1128090700) + k_put_u32_le(p, 100, 790700800) + k_put_u32_le(p, 104, 795765090) + k_put_u32_le(p, 108, 587884659) + k_put_u32_le(p, 112, 1818841120) + k_put_u32_le(p, 116, 544366956) + k_put_u32_le(p, 120, 1310734901) + k_put_u32_le(p, 124, 1986622561);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 1700405349) + k_put_u32_le(p, 132, 1278046066) + k_put_u32_le(p, 136, 543384169) + k_put_u32_le(p, 140, 541938502) + k_put_u32_le(p, 144, 1667327314) + k_put_u32_le(p, 148, 1768055144) + k_put_u32_le(p, 152, 2037672300) + k_put_u32_le(p, 156, 1698963500) + k_put_u32_le(p, 160, 1869374561) + k_put_u32_le(p, 164, 639658851) + k_put_u32_le(p, 168, 1986612256) + k_put_u32_le(p, 172, 1668246629) + k_put_u32_le(p, 176, 1917853803) + k_put_u32_le(p, 180, 1919252079) + k_put_u32_le(p, 184, 1734354976) + k_put_u32_le(p, 188, 1634541683);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 1852401763) + k_put_u32_le(p, 196, 1919954277) + k_put_u32_le(p, 200, 1617262191) + k_put_u32_le(p, 204, 587869737) + k_put_u32_le(p, 208, 1918980128) + k_put_u32_le(p, 212, 544433523) + k_put_u32_le(p, 216, 1919252069) + k_put_u32_le(p, 220, 1835016313) + k_put_u32_le(p, 224, 1768448865) + k_put_u32_le(p, 228, 1008756078) + k_put_u32_le(p, 232, 1701667150) + k_put_u32_le(p, 236, 544940094) + k_put_u32_le(p, 240, 539897390) + k_put_u32_le(p, 244, 1646289021) + k_put_u32_le(p, 248, 1801678700) + k_put_u32_le(p, 252, 544106784);
effect(mmap) fn init_w_4(p:int) -> int = k_put_u32_le(p, 256, 1818846780) + k_put_u32_le(p, 260, 1936141925) + k_put_u32_le(p, 264, 1864900670) + k_put_u32_le(p, 268, 757932146) + k_put_u32_le(p, 272, 544368996) + k_put_u32_le(p, 276, 1919509564) + k_put_u32_le(p, 280, 539765054) + k_put_u32_le(p, 284, 1801675120) + k_put_u32_le(p, 288, 1886593139) + k_put_u32_le(p, 292, 175401324) + k_put_u32_le(p, 296, 842211363) + k_put_u32_le(p, 300, 540160811) + k_put_u32_le(p, 304, 544500066) + k_put_u32_le(p, 308, 540571704) + k_put_u32_le(p, 312, 1851880052) + k_put_u32_le(p, 316, 1769236851);
effect(mmap) fn init_w_5(p:int) -> int = k_put_u32_le(p, 320, 1830841967) + k_put_u32_le(p, 324, 1769108577) + k_put_u32_le(p, 328, 745760099) + k_put_u32_le(p, 332, 1684955424) + k_put_u32_le(p, 336, 1869770784) + k_put_u32_le(p, 340, 544433526) + k_put_u32_le(p, 344, 1868963892) + k_put_u32_le(p, 348, 1818324338) + k_put_u32_le(p, 352, 1297303072) + k_put_u32_le(p, 356, 1986947360) + k_put_u32_le(p, 360, 1634300513) + k_put_u32_le(p, 364, 544437358) + k_put_u32_le(p, 368, 1701996900) + k_put_u32_le(p, 372, 2037150819) + k_put_u32_le(p, 376, 1936615712) + k_put_u32_le(p, 380, 174417001);
effect(mmap) fn init_w_6(p:int) -> int = k_put_u32_le(p, 384, 1868767267) + k_put_u32_le(p, 388, 1818849389) + k_put_u32_le(p, 392, 2048943205) + k_put_u32_le(p, 396, 762278501) + k_put_u32_le(p, 400, 1667393900) + k_put_u32_le(p, 404, 1179403552) + k_put_u32_le(p, 408, 673199158) + k_put_u32_le(p, 412, 1667329376) + k_put_u32_le(p, 416, 1701734760) + k_put_u32_le(p, 420, 1634038367) + k_put_u32_le(p, 424, 1650550883) + k_put_u32_le(p, 428, 1953066089) + k_put_u32_le(p, 432, 1702256505) + k_put_u32_le(p, 436, 1768319346) + k_put_u32_le(p, 440, 1697542757) + k_put_u32_le(p, 444, 694183532);
effect(mmap) fn init_w_7(p:int) -> int = k_put_u32_le(p, 448, 539167290) + k_put_u32_le(p, 452, 808722464) + k_put_u32_le(p, 456, 1853169713) + k_put_u32_le(p, 460, 1667327346) + k_put_u32_le(p, 464, 1818386792) + k_put_u32_le(p, 468, 1953718117) + k_put_u32_le(p, 472, 543519841) + k_put_u32_le(p, 476, 808722556) + k_put_u32_le(p, 480, 1701060658) + k_put_u32_le(p, 484, 1869374561) + k_put_u32_le(p, 488, 1935633251) + k_put_u32_le(p, 492, 1702125940) + k_put_u32_le(p, 496, 874544160) + k_put_u32_le(p, 500, 1948267312) + k_put_u32_le(p, 504, 1768780389) + k_put_u32_le(p, 508, 1600938350);
effect(mmap) fn init_w_8(p:int) -> int = k_put_u32_le(p, 512, 1633907557) + k_put_u32_le(p, 516, 2082497904) + k_put_u32_le(p, 520, 875574304) + k_put_u32_le(p, 524, 1986620448) + k_put_u32_le(p, 528, 1668246629) + k_put_u32_le(p, 532, 1869504363) + k_put_u32_le(p, 536, 1919251551) + k_put_u32_le(p, 540, 1634625901) + k_put_u32_le(p, 544, 170068588) + k_put_u32_le(p, 548, 1934958627) + k_put_u32_le(p, 552, 979724129) + k_put_u32_le(p, 556, 538977034) + k_put_u32_le(p, 560, 1919120160) + k_put_u32_le(p, 564, 1937010793) + k_put_u32_le(p, 568, 762537775) + k_put_u32_le(p, 572, 1751343469);
effect(mmap) fn init_w_9(p:int) -> int = k_put_u32_le(p, 576, 761622121) + k_put_u32_le(p, 580, 1987015280) + k_put_u32_le(p, 584, 1752378981) + k_put_u32_le(p, 588, 1768307744) + k_put_u32_le(p, 592, 1731093868) + k_put_u32_le(p, 596, 587873907) + k_put_u32_le(p, 600, 1931485216) + k_put_u32_le(p, 604, 1885958755) + k_put_u32_le(p, 608, 1731162996) + k_put_u32_le(p, 612, 1634545011) + k_put_u32_le(p, 616, 1852401763) + k_put_u32_le(p, 620, 1919954277) + k_put_u32_le(p, 624, 778401391) + k_put_u32_le(p, 628, 757098611) + k_put_u32_le(p, 632, 1919509549) + k_put_u32_le(p, 636, 1768176672);
effect(mmap) fn init_w_10(p:int) -> int = k_put_u32_le(p, 640, 1952671090) + k_put_u32_le(p, 644, 1048146543) + k_put_u32_le(p, 648, 1952805642) + k_put_u32_le(p, 652, 1969564960) + k_put_u32_le(p, 656, 1718159882) + k_put_u32_le(p, 660, 572545824) + k_put_u32_le(p, 664, 539108132) + k_put_u32_le(p, 668, 544500781) + k_put_u32_le(p, 672, 995958833) + k_put_u32_le(p, 676, 1701344288) + k_put_u32_le(p, 680, 538970734) + k_put_u32_le(p, 684, 1869112165) + k_put_u32_le(p, 688, 1934959136) + k_put_u32_le(p, 692, 979724129) + k_put_u32_le(p, 696, 1919120160) + k_put_u32_le(p, 700, 1937010793);
effect(mmap) fn init_w_11(p:int) -> int = k_put_u32_le(p, 704, 762537775) + k_put_u32_le(p, 708, 1751343469) + k_put_u32_le(p, 712, 761622121) + k_put_u32_le(p, 716, 1987015280) + k_put_u32_le(p, 720, 1752378981) + k_put_u32_le(p, 724, 1768307744) + k_put_u32_le(p, 728, 1731093868) + k_put_u32_le(p, 732, 2082487923) + k_put_u32_le(p, 736, 1680682272) + k_put_u32_le(p, 740, 1008759401) + k_put_u32_le(p, 744, 1701996900) + k_put_u32_le(p, 748, 1919906915) + k_put_u32_le(p, 752, 539115129) + k_put_u32_le(p, 756, 171058750) + k_put_u32_le(p, 760, 2019893280) + k_put_u32_le(p, 764, 840987753);
effect(mmap) fn init_w_12(p:int) -> int = k_put_u32_le(p, 768, 174679562) + k_put_u32_le(p, 772, 1380533258) + k_put_u32_le(p, 776, 1146047839) + k_put_u32_le(p, 780, 170933573) + k_put_u32_le(p, 784, 1528850025) + k_put_u32_le(p, 788, 824451616) + k_put_u32_le(p, 792, 540876834) + k_put_u32_le(p, 796, 1680682274) + k_put_u32_le(p, 800, 539128425) + k_put_u32_le(p, 804, 1948269405) + k_put_u32_le(p, 808, 175007080) + k_put_u32_le(p, 812, 542842912) + k_put_u32_le(p, 816, 572728354) + k_put_u32_le(p, 820, 1701260576) + k_put_u32_le(p, 824, 1562391072) + k_put_u32_le(p, 828, 545029152);
effect(mmap) fn init_w_13(p:int) -> int = k_put_u32_le(p, 832, 1667571835) + k_put_u32_le(p, 836, 572551016) + k_put_u32_le(p, 840, 1180652359) + k_put_u32_le(p, 844, 1348422995) + k_put_u32_le(p, 848, 1163284306) + k_put_u32_le(p, 852, 1381123423) + k_put_u32_le(p, 856, 540693071) + k_put_u32_le(p, 860, 1768172845) + k_put_u32_le(p, 864, 1701978226) + k_put_u32_le(p, 868, 1919513969) + k_put_u32_le(p, 872, 1008759653) + k_put_u32_le(p, 876, 1701996900) + k_put_u32_le(p, 880, 1919906915) + k_put_u32_le(p, 884, 539115129) + k_put_u32_le(p, 888, 993142334) + k_put_u32_le(p, 892, 1769497888);
effect(mmap) fn init_w_14(p:int) -> int = k_put_u32_le(p, 896, 993140852) + k_put_u32_le(p, 900, 537558304) + k_put_u32_le(p, 904, 1380533280) + k_put_u32_le(p, 908, 1146047839) + k_put_u32_le(p, 912, 170999109) + k_put_u32_le(p, 916, 1096032288) + k_put_u32_le(p, 920, 1413826386) + k_put_u32_le(p, 924, 841228861) + k_put_u32_le(p, 928, 1818561058) + k_put_u32_le(p, 932, 537552243) + k_put_u32_le(p, 936, 1380013088) + k_put_u32_le(p, 940, 1028932935) + k_put_u32_le(p, 944, 573645858) + k_put_u32_le(p, 948, 174679562) + k_put_u32_le(p, 952, 1380143882) + k_put_u32_le(p, 956, 1599361097);
effect(mmap) fn init_w_15(p:int) -> int = k_put_u32_le(p, 960, 1028802884) + k_put_u32_le(p, 964, 1920151330) + k_put_u32_le(p, 968, 1919954806) + k_put_u32_le(p, 972, 1667590767) + k_put_u32_le(p, 976, 1731162996) + k_put_u32_le(p, 980, 1868770675) + k_put_u32_le(p, 984, 1932485988) + k_put_u32_le(p, 988, 1885958755) + k_put_u32_le(p, 992, 170029940) + k_put_u32_le(p, 996, 1414483794) + k_put_u32_le(p, 1000, 1380533343) + k_put_u32_le(p, 1004, 1126704189) + k_put_u32_le(p, 1008, 1413566532) + k_put_u32_le(p, 1012, 1663057224) + k_put_u32_le(p, 1016, 757932132) + k_put_u32_le(p, 1020, 1394876960);
effect(mmap) fn init_w_16(p:int) -> int = k_put_u32_le(p, 1024, 1346982467) + k_put_u32_le(p, 1028, 1229217620) + k_put_u32_le(p, 1032, 774778706) + k_put_u32_le(p, 1036, 640032802) + k_put_u32_le(p, 1040, 1685549088) + k_put_u32_le(p, 1044, 1163266601) + k_put_u32_le(p, 1048, 1229343058) + k_put_u32_le(p, 1052, 574444101) + k_put_u32_le(p, 1056, 1330598436) + k_put_u32_le(p, 1060, 1229217620) + k_put_u32_le(p, 1064, 1702047570) + k_put_u32_le(p, 1068, 1869112940) + k_put_u32_le(p, 1072, 1882027123) + k_put_u32_le(p, 1076, 761623157) + k_put_u32_le(p, 1080, 1731162983) + k_put_u32_le(p, 1084, 1936028769);
effect(mmap) fn init_w_17(p:int) -> int = k_put_u32_le(p, 1088, 1919253039) + k_put_u32_le(p, 1092, 1684876655) + k_put_u32_le(p, 1096, 1835365165) + k_put_u32_le(p, 1100, 1769238113) + k_put_u32_le(p, 1104, 1634545507) + k_put_u32_le(p, 1108, 1852401763) + k_put_u32_le(p, 1112, 1701994341) + k_put_u32_le(p, 1116, 1634231137) + k_put_u32_le(p, 1120, 1768712546) + k_put_u32_le(p, 1124, 1985968500) + k_put_u32_le(p, 1128, 1718186597) + k_put_u32_le(p, 1132, 779249001) + k_put_u32_le(p, 1136, 577137765) + k_put_u32_le(p, 1140, 1128353802) + k_put_u32_le(p, 1144, 1162633035) + k_put_u32_le(p, 1148, 1378099773);
effect(mmap) fn init_w_18(p:int) -> int = k_put_u32_le(p, 1152, 1599360847) + k_put_u32_le(p, 1156, 793921860) + k_put_u32_le(p, 1160, 1718379891) + k_put_u32_le(p, 1164, 1953722216) + k_put_u32_le(p, 1168, 1920299053) + k_put_u32_le(p, 1172, 1936141669) + k_put_u32_le(p, 1176, 1852400175) + k_put_u32_le(p, 1180, 1601398575) + k_put_u32_le(p, 1184, 1801675120) + k_put_u32_le(p, 1188, 778398815) + k_put_u32_le(p, 1192, 577137765) + k_put_u32_le(p, 1196, 1598312202) + k_put_u32_le(p, 1200, 1145128274) + k_put_u32_le(p, 1204, 1378099773) + k_put_u32_le(p, 1208, 1599360847) + k_put_u32_le(p, 1212, 793921860);
effect(mmap) fn init_w_19(p:int) -> int = k_put_u32_le(p, 1216, 1718379891) + k_put_u32_le(p, 1220, 1953722216) + k_put_u32_le(p, 1224, 1920299053) + k_put_u32_le(p, 1228, 1936141669) + k_put_u32_le(p, 1232, 1852400175) + k_put_u32_le(p, 1236, 1601398575) + k_put_u32_le(p, 1240, 1918854255) + k_put_u32_le(p, 1244, 778330469) + k_put_u32_le(p, 1248, 577137765) + k_put_u32_le(p, 1252, 542837258) + k_put_u32_le(p, 1256, 572553261) + k_put_u32_le(p, 1260, 1380275748) + k_put_u32_le(p, 1264, 1162430025) + k_put_u32_le(p, 1268, 1562387026) + k_put_u32_le(p, 1272, 545029152) + k_put_u32_le(p, 1276, 1667571835);
effect(mmap) fn init_w_20(p:int) -> int = k_put_u32_le(p, 1280, 572551016) + k_put_u32_le(p, 1284, 1180652359) + k_put_u32_le(p, 1288, 1348422995) + k_put_u32_le(p, 1292, 1163284306) + k_put_u32_le(p, 1296, 1381123423) + k_put_u32_le(p, 1300, 540693071) + k_put_u32_le(p, 1304, 1936943469) + k_put_u32_le(p, 1308, 543649385) + k_put_u32_le(p, 1312, 1667594341) + k_put_u32_le(p, 1316, 1650553973) + k_put_u32_le(p, 1320, 540697964) + k_put_u32_le(p, 1324, 1380275748) + k_put_u32_le(p, 1328, 1162430025) + k_put_u32_le(p, 1332, 1042293330) + k_put_u32_le(p, 1336, 540750374) + k_put_u32_le(p, 1340, 1953069157);
effect(mmap) fn init_w_21(p:int) -> int = k_put_u32_le(p, 1344, 540750112) + k_put_u32_le(p, 1348, 542837373) + k_put_u32_le(p, 1352, 572553261) + k_put_u32_le(p, 1356, 1128353828) + k_put_u32_le(p, 1360, 1162633035) + k_put_u32_le(p, 1364, 542973986) + k_put_u32_le(p, 1368, 2065726588) + k_put_u32_le(p, 1372, 1751344416) + k_put_u32_le(p, 1376, 1193418863) + k_put_u32_le(p, 1380, 1397120851) + k_put_u32_le(p, 1384, 1380998989) + k_put_u32_le(p, 1388, 1598379599) + k_put_u32_le(p, 1392, 1330795077) + k_put_u32_le(p, 1396, 1830828626) + k_put_u32_le(p, 1400, 1769173865) + k_put_u32_le(p, 1404, 1696622446);
effect(mmap) fn init_w_22(p:int) -> int = k_put_u32_le(p, 1408, 1969448312) + k_put_u32_le(p, 1412, 1818386804) + k_put_u32_le(p, 1416, 606091877) + k_put_u32_le(p, 1420, 1262698832) + k_put_u32_le(p, 1424, 574966879) + k_put_u32_le(p, 1428, 841367072) + k_put_u32_le(p, 1432, 2019893307) + k_put_u32_le(p, 1436, 824210537) + k_put_u32_le(p, 1440, 175972411) + k_put_u32_le(p, 1444, 2016223323) + k_put_u32_le(p, 1448, 1327768096) + k_put_u32_le(p, 1452, 1163026244) + k_put_u32_le(p, 1456, 539116609) + k_put_u32_le(p, 1460, 2088509533) + k_put_u32_le(p, 1464, 1696627488) + k_put_u32_le(p, 1468, 544172131);
effect(mmap) fn init_w_23(p:int) -> int = k_put_u32_le(p, 1472, 1599293218) + k_put_u32_le(p, 1476, 1598903110) + k_put_u32_le(p, 1480, 1448038992) + k_put_u32_le(p, 1484, 1380278085) + k_put_u32_le(p, 1488, 978472786) + k_put_u32_le(p, 1492, 1936289056) + k_put_u32_le(p, 1496, 1735289203) + k_put_u32_le(p, 1500, 1702389024) + k_put_u32_le(p, 1504, 1635022179) + k_put_u32_le(p, 1508, 979725410) + k_put_u32_le(p, 1512, 1146037280) + k_put_u32_le(p, 1516, 1095062111) + k_put_u32_le(p, 1520, 1042293316) + k_put_u32_le(p, 1524, 540750374) + k_put_u32_le(p, 1528, 1953069157) + k_put_u32_le(p, 1532, 540750112);
effect(mmap) fn init_w_24(p:int) -> int = k_put_u32_le(p, 1536, 1762265725) + k_put_u32_le(p, 1540, 542842982) + k_put_u32_le(p, 1544, 1229202466) + k_put_u32_le(p, 1548, 1330470738) + k_put_u32_le(p, 1552, 539116868) + k_put_u32_le(p, 1556, 544302381) + k_put_u32_le(p, 1560, 995958833) + k_put_u32_le(p, 1564, 1701344288) + k_put_u32_le(p, 1568, 538970734) + k_put_u32_le(p, 1572, 1680679003) + k_put_u32_le(p, 1576, 1411654176) + k_put_u32_le(p, 1580, 1162302017) + k_put_u32_le(p, 1584, 1562387028) + k_put_u32_le(p, 1588, 545029152) + k_put_u32_le(p, 1592, 1667571835) + k_put_u32_le(p, 1596, 572551016);
effect(mmap) fn init_w_25(p:int) -> int = k_put_u32_le(p, 1600, 1180652359) + k_put_u32_le(p, 1604, 1348422995) + k_put_u32_le(p, 1608, 1163284306) + k_put_u32_le(p, 1612, 1381123423) + k_put_u32_le(p, 1616, 540693071) + k_put_u32_le(p, 1620, 1936943469) + k_put_u32_le(p, 1624, 543649385) + k_put_u32_le(p, 1628, 1701996900) + k_put_u32_le(p, 1632, 1919906915) + k_put_u32_le(p, 1636, 606091897) + k_put_u32_le(p, 1640, 1196573012) + k_put_u32_le(p, 1644, 539120709) + k_put_u32_le(p, 1648, 993142334) + k_put_u32_le(p, 1652, 1769497888) + k_put_u32_le(p, 1656, 993075316) + k_put_u32_le(p, 1660, 537558304);
effect(mmap) fn init_w_26(p:int) -> int = k_put_u32_le(p, 1664, 1768316704) + k_put_u32_le(p, 1668, 1030972780) + k_put_u32_le(p, 1672, 1595947824) + k_put_u32_le(p, 1676, 1936941424) + k_put_u32_le(p, 1680, 809329765) + k_put_u32_le(p, 1684, 1717510203) + k_put_u32_le(p, 1688, 1701603681) + k_put_u32_le(p, 1692, 170933604) + k_put_u32_le(p, 1696, 2002722848) + k_put_u32_le(p, 1700, 1600875617) + k_put_u32_le(p, 1704, 690516839) + k_put_u32_le(p, 1708, 537557792) + k_put_u32_le(p, 1712, 1595940896) + k_put_u32_le(p, 1716, 1683974007) + k_put_u32_le(p, 1720, 574452329) + k_put_u32_le(p, 1724, 992096548);
effect(mmap) fn init_w_27(p:int) -> int = k_put_u32_le(p, 1728, 1735876384) + k_put_u32_le(p, 1732, 1835364959) + k_put_u32_le(p, 1736, 841228861) + k_put_u32_le(p, 1740, 538970658) + k_put_u32_le(p, 1744, 1868963872) + k_put_u32_le(p, 1748, 2002722930) + k_put_u32_le(p, 1752, 543514471) + k_put_u32_le(p, 1756, 572550761) + k_put_u32_le(p, 1760, 1735876388) + k_put_u32_le(p, 1764, 1919509599) + k_put_u32_le(p, 1768, 992620322) + k_put_u32_le(p, 1772, 175072288) + k_put_u32_le(p, 1776, 538976288) + k_put_u32_le(p, 1780, 542842912) + k_put_u32_le(p, 1784, 572548397) + k_put_u32_le(p, 1788, 1735876388);
effect(mmap) fn init_w_28(p:int) -> int = k_put_u32_le(p, 1792, 539125087) + k_put_u32_le(p, 1796, 2088509533) + k_put_u32_le(p, 1800, 1852793632) + k_put_u32_le(p, 1804, 1970170228) + k_put_u32_le(p, 1808, 538970725) + k_put_u32_le(p, 1812, 538976288) + k_put_u32_le(p, 1816, 1528850025) + k_put_u32_le(p, 1820, 543567136) + k_put_u32_le(p, 1824, 2002723874) + k_put_u32_le(p, 1828, 577068903) + k_put_u32_le(p, 1832, 639655200) + k_put_u32_le(p, 1836, 542842918) + k_put_u32_le(p, 1840, 1601905698) + k_put_u32_le(p, 1844, 1700751223) + k_put_u32_le(p, 1848, 1936141861) + k_put_u32_le(p, 1852, 555754109);
effect(mmap) fn init_w_29(p:int) -> int = k_put_u32_le(p, 1856, 606216253) + k_put_u32_le(p, 1860, 1600616287) + k_put_u32_le(p, 1864, 1562387045) + k_put_u32_le(p, 1868, 1752440891) + k_put_u32_le(p, 1872, 537554533) + k_put_u32_le(p, 1876, 538976288) + k_put_u32_le(p, 1880, 1881153568) + k_put_u32_le(p, 1884, 1953393010) + k_put_u32_le(p, 1888, 623321190) + k_put_u32_le(p, 1892, 661544051) + k_put_u32_le(p, 1896, 1596203552) + k_put_u32_le(p, 1900, 1700751223) + k_put_u32_le(p, 1904, 538970658) + k_put_u32_le(p, 1908, 538976288) + k_put_u32_le(p, 1912, 1718185061) + k_put_u32_le(p, 1916, 757095200);
effect(mmap) fn init_w_30(p:int) -> int = k_put_u32_le(p, 1920, 606216292) + k_put_u32_le(p, 1924, 1600616287) + k_put_u32_le(p, 1928, 1562387045) + k_put_u32_le(p, 1932, 539371040) + k_put_u32_le(p, 1936, 539041883) + k_put_u32_le(p, 1940, 572541997) + k_put_u32_le(p, 1944, 1735876388) + k_put_u32_le(p, 1948, 539125087) + k_put_u32_le(p, 1952, 640032861) + k_put_u32_le(p, 1956, 572545824) + k_put_u32_le(p, 1960, 1735876388) + k_put_u32_le(p, 1964, 1835364959) + k_put_u32_le(p, 1968, 1731010594) + k_put_u32_le(p, 1972, 540090484) + k_put_u32_le(p, 1976, 1948269405) + k_put_u32_le(p, 1980, 175007080);
effect(mmap) fn init_w_31(p:int) -> int = k_put_u32_le(p, 1984, 538976288) + k_put_u32_le(p, 1988, 538976288) + k_put_u32_le(p, 1992, 1818326879) + k_put_u32_le(p, 1996, 1936154475) + k_put_u32_le(p, 2000, 1596203552) + k_put_u32_le(p, 2004, 1700751223) + k_put_u32_le(p, 2008, 673456162) + k_put_u32_le(p, 2012, 1735876392) + k_put_u32_le(p, 2016, 1835364959) + k_put_u32_le(p, 2020, 824192288) + k_put_u32_le(p, 2024, 537536809) + k_put_u32_le(p, 2028, 538976288) + k_put_u32_le(p, 2032, 174679584) + k_put_u32_le(p, 2036, 538976288) + k_put_u32_le(p, 2040, 1701736292) + k_put_u32_le(p, 2044, 2099257354);
effect(mmap) fn init_w_32(p:int) -> int = k_put_u32_le(p, 2048, 1713381386) + k_put_u32_le(p, 2052, 1595961967) + k_put_u32_le(p, 2056, 1852383334) + k_put_u32_le(p, 2060, 1596466208) + k_put_u32_le(p, 2064, 1802264951) + k_put_u32_le(p, 2068, 544434015) + k_put_u32_le(p, 2072, 1096033314) + k_put_u32_le(p, 2076, 1413826386) + k_put_u32_le(p, 2080, 540221474) + k_put_u32_le(p, 2084, 1129062524) + k_put_u32_le(p, 2088, 1280065887) + k_put_u32_le(p, 2092, 1931494205) + k_put_u32_le(p, 2096, 695497327) + k_put_u32_le(p, 2100, 1868832827) + k_put_u32_le(p, 2104, 538976266) + k_put_u32_le(p, 2108, 1835556640);
effect(mmap) fn init_w_33(p:int) -> int = k_put_u32_le(p, 2112, 540749885) + k_put_u32_le(p, 2116, 608007263) + k_put_u32_le(p, 2120, 1769107496) + k_put_u32_le(p, 2124, 543585390) + k_put_u32_le(p, 2128, 661937191) + k_put_u32_le(p, 2132, 1998601001) + k_put_u32_le(p, 2136, 1701603688) + k_put_u32_le(p, 2140, 1397115168) + k_put_u32_le(p, 2144, 1701978173) + k_put_u32_le(p, 2148, 757097569) + k_put_u32_le(p, 2152, 1834950770) + k_put_u32_le(p, 2156, 2088509548) + k_put_u32_le(p, 2160, 757095200) + k_put_u32_le(p, 2164, 606216302) + k_put_u32_le(p, 2168, 577531231) + k_put_u32_le(p, 2172, 540761376);
effect(mmap) fn init_w_34(p:int) -> int = k_put_u32_le(p, 2176, 1595961188) + k_put_u32_le(p, 2180, 574452845) + k_put_u32_le(p, 2184, 1834973988) + k_put_u32_le(p, 2188, 2065965932) + k_put_u32_le(p, 2192, 627862879) + k_put_u32_le(p, 2196, 1528912677) + k_put_u32_le(p, 2200, 1634759482) + k_put_u32_le(p, 2204, 1564108131) + k_put_u32_le(p, 2208, 2105354845) + k_put_u32_le(p, 2212, 1663056674) + k_put_u32_le(p, 2216, 543519585) + k_put_u32_le(p, 2220, 1834951714) + k_put_u32_le(p, 2224, 1763713652) + k_put_u32_le(p, 2228, 1830953070) + k_put_u32_le(p, 2232, 1768448865) + k_put_u32_le(p, 2236, 572548462);
effect(mmap) fn init_w_35(p:int) -> int = k_put_u32_le(p, 2240, 1512915291) + k_put_u32_le(p, 2244, 1601842529) + k_put_u32_le(p, 2248, 578562653) + k_put_u32_le(p, 2252, 1751343469) + k_put_u32_le(p, 2256, 610627177) + k_put_u32_le(p, 2260, 2104778619) + k_put_u32_le(p, 2264, 759257890) + k_put_u32_le(p, 2268, 2049794394) + k_put_u32_le(p, 2272, 690642271) + k_put_u32_le(p, 2276, 1835556640) + k_put_u32_le(p, 2280, 540750141) + k_put_u32_le(p, 2284, 1634038370) + k_put_u32_le(p, 2288, 993730667) + k_put_u32_le(p, 2292, 1634952480) + k_put_u32_le(p, 2296, 1679833955) + k_put_u32_le(p, 2300, 543518319);
effect(mmap) fn init_w_36(p:int) -> int = k_put_u32_le(p, 2304, 606216252) + k_put_u32_le(p, 2308, 992110175) + k_put_u32_le(p, 2312, 572545824) + k_put_u32_le(p, 2316, 1835556644) + k_put_u32_le(p, 2320, 1697456162) + k_put_u32_le(p, 2324, 540090481) + k_put_u32_le(p, 2328, 2088509533) + k_put_u32_le(p, 2332, 1852793632) + k_put_u32_le(p, 2336, 1970170228) + k_put_u32_le(p, 2340, 538970725) + k_put_u32_le(p, 2344, 1717510176) + k_put_u32_le(p, 2348, 1936026729) + k_put_u32_le(p, 2352, 673719357) + k_put_u32_le(p, 2356, 1818846815) + k_put_u32_le(p, 2360, 723546981) + k_put_u32_le(p, 2364, 690565408);
effect(mmap) fn init_w_37(p:int) -> int = k_put_u32_le(p, 2368, 538976266) + k_put_u32_le(p, 2372, 543582496) + k_put_u32_le(p, 2376, 1920151330) + k_put_u32_le(p, 2380, 1919954806) + k_put_u32_le(p, 2384, 1667590767) + k_put_u32_le(p, 2388, 1731162996) + k_put_u32_le(p, 2392, 1868770675) + k_put_u32_le(p, 2396, 1932485988) + k_put_u32_le(p, 2400, 1885958755) + k_put_u32_le(p, 2404, 1882157940) + k_put_u32_le(p, 2408, 761623157) + k_put_u32_le(p, 2412, 1731162983) + k_put_u32_le(p, 2416, 1634557811) + k_put_u32_le(p, 2420, 1852401763) + k_put_u32_le(p, 2424, 1919967077) + k_put_u32_le(p, 2428, 778401391);
effect(mmap) fn init_w_38(p:int) -> int = k_put_u32_le(p, 2432, 577137765) + k_put_u32_le(p, 2436, 1596203552) + k_put_u32_le(p, 2440, 540746342) + k_put_u32_le(p, 2444, 1852139636) + k_put_u32_le(p, 2448, 1634754336) + k_put_u32_le(p, 2452, 1684370291) + k_put_u32_le(p, 2456, 673719357) + k_put_u32_le(p, 2460, 1935765599) + k_put_u32_le(p, 2464, 543450483) + k_put_u32_le(p, 2468, 691085355) + k_put_u32_le(p, 2472, 1696611113) + k_put_u32_le(p, 2476, 543519596) + k_put_u32_le(p, 2480, 1767990879) + k_put_u32_le(p, 2484, 1029989740) + k_put_u32_le(p, 2488, 1596467236) + k_put_u32_le(p, 2492, 1818845542);
effect(mmap) fn init_w_39(p:int) -> int = k_put_u32_le(p, 2496, 723543141) + k_put_u32_le(p, 2500, 690565408) + k_put_u32_le(p, 2504, 1768300603) + k_put_u32_le(p, 2508, 1679826954) + k_put_u32_le(p, 2512, 174419567) + k_put_u32_le(p, 2516, 1718165536) + k_put_u32_le(p, 2520, 572545824) + k_put_u32_le(p, 2524, 1634098980) + k_put_u32_le(p, 2528, 1684368489) + k_put_u32_le(p, 2532, 1731010594) + k_put_u32_le(p, 2536, 540024948) + k_put_u32_le(p, 2540, 1948269405) + k_put_u32_le(p, 2544, 175007080) + k_put_u32_le(p, 2548, 538976288) + k_put_u32_le(p, 2552, 1869112165) + k_put_u32_le(p, 2556, 1397170720);
effect(mmap) fn init_w_40(p:int) -> int = k_put_u32_le(p, 2560, 1128353119) + k_put_u32_le(p, 2564, 1162758472) + k_put_u32_le(p, 2568, 1330794591) + k_put_u32_le(p, 2572, 1147094358) + k_put_u32_le(p, 2576, 1178423881) + k_put_u32_le(p, 2580, 541870401) + k_put_u32_le(p, 2584, 1701603686) + k_put_u32_le(p, 2588, 1596210547) + k_put_u32_le(p, 2592, 1936941424) + k_put_u32_le(p, 2596, 607085669) + k_put_u32_le(p, 2600, 1818846815) + k_put_u32_le(p, 2604, 1713402725) + k_put_u32_le(p, 2608, 1701603681) + k_put_u32_le(p, 2612, 1596210532) + k_put_u32_le(p, 2616, 1818845542) + k_put_u32_le(p, 2620, 1679844453);
effect(mmap) fn init_w_41(p:int) -> int = k_put_u32_le(p, 2624, 608006761) + k_put_u32_le(p, 2628, 1196573012) + k_put_u32_le(p, 2632, 539120709) + k_put_u32_le(p, 2636, 171058750) + k_put_u32_le(p, 2640, 538976288) + k_put_u32_le(p, 2644, 1953069157) + k_put_u32_le(p, 2648, 537538848) + k_put_u32_le(p, 2652, 174679584) + k_put_u32_le(p, 2656, 1667571744) + k_put_u32_le(p, 2660, 572551016) + k_put_u32_le(p, 2664, 1298092871) + k_put_u32_le(p, 2668, 1229472577) + k_put_u32_le(p, 2672, 1348420942) + k_put_u32_le(p, 2676, 1163284306) + k_put_u32_le(p, 2680, 1380533343) + k_put_u32_le(p, 2684, 1396789309);
effect(mmap) fn init_w_42(p:int) -> int = k_put_u32_le(p, 2688, 1768300627) + k_put_u32_le(p, 2692, 1030972780) + k_put_u32_le(p, 2696, 1634754340) + k_put_u32_le(p, 2700, 1684370291) + k_put_u32_le(p, 2704, 1717511215) + k_put_u32_le(p, 2708, 1936026729) + k_put_u32_le(p, 2712, 1919509536) + k_put_u32_le(p, 2716, 1096033341) + k_put_u32_le(p, 2720, 1413826386) + k_put_u32_le(p, 2724, 1919252000) + k_put_u32_le(p, 2728, 1701406313) + k_put_u32_le(p, 2732, 1634549106) + k_put_u32_le(p, 2736, 1852401763) + k_put_u32_le(p, 2740, 1701994341) + k_put_u32_le(p, 2744, 1634231137) + k_put_u32_le(p, 2748, 1768712546);
effect(mmap) fn init_w_43(p:int) -> int = k_put_u32_le(p, 2752, 1985968500) + k_put_u32_le(p, 2756, 1718186597) + k_put_u32_le(p, 2760, 779249001) + k_put_u32_le(p, 2764, 577137765) + k_put_u32_le(p, 2768, 1696604170) + k_put_u32_le(p, 2772, 544500088) + k_put_u32_le(p, 2776, 1768294960) + k_put_u32_le(p, 2780, 542837258) + k_put_u32_le(p, 2784, 572548653) + k_put_u32_le(p, 2788, 1380013092) + k_put_u32_le(p, 2792, 575948103) + k_put_u32_le(p, 2796, 2082495776) + k_put_u32_le(p, 2800, 544940156) + k_put_u32_le(p, 2804, 1869112165) + k_put_u32_le(p, 2808, 1397170720) + k_put_u32_le(p, 2812, 1297303135);
effect(mmap) fn init_w_44(p:int) -> int = k_put_u32_le(p, 2816, 1330794591) + k_put_u32_le(p, 2820, 1163871574) + k_put_u32_le(p, 2824, 1380930130) + k_put_u32_le(p, 2828, 1768759354) + k_put_u32_le(p, 2832, 1852404595) + k_put_u32_le(p, 2836, 1768300647) + k_put_u32_le(p, 2840, 540697964) + k_put_u32_le(p, 2844, 1380013092) + k_put_u32_le(p, 2848, 575948103) + k_put_u32_le(p, 2852, 841367072) + k_put_u32_le(p, 2856, 2019893307) + k_put_u32_le(p, 2860, 824210537) + k_put_u32_le(p, 2864, 175972411) + k_put_u32_le(p, 2868, 1684761866) + k_put_u32_le(p, 2872, 757101161) + k_put_u32_le(p, 2876, 606216304);
effect(mmap) fn init_w_45(p:int) -> int = k_put_u32_le(p, 2880, 1414483794) + k_put_u32_le(p, 2884, 1380533343) + k_put_u32_le(p, 2888, 1936141871) + k_put_u32_le(p, 2892, 1667326765) + k_put_u32_le(p, 2896, 170026344) + k_put_u32_le(p, 2900, 1263685463) + k_put_u32_le(p, 2904, 1378099773) + k_put_u32_le(p, 2908, 1599360847) + k_put_u32_le(p, 2912, 793921860) + k_put_u32_le(p, 2916, 762537774) + k_put_u32_le(p, 2920, 1751343459) + k_put_u32_le(p, 2924, 1731080037) + k_put_u32_le(p, 2928, 1936076147) + k_put_u32_le(p, 2932, 1919954285) + k_put_u32_le(p, 2936, 761624175) + k_put_u32_le(p, 2940, 170009636);
effect(mmap) fn init_w_46(p:int) -> int = k_put_u32_le(p, 2944, 1768188781) + k_put_u32_le(p, 2948, 1882005618) + k_put_u32_le(p, 2952, 1461985824) + k_put_u32_le(p, 2956, 575361615) + k_put_u32_le(p, 2960, 1634890762) + k_put_u32_le(p, 2964, 1915166832) + k_put_u32_le(p, 2968, 1915560045) + k_put_u32_le(p, 2972, 606216294) + k_put_u32_le(p, 2976, 1263685463) + k_put_u32_le(p, 2980, 1159735074) + k_put_u32_le(p, 2984, 542394712) + k_put_u32_le(p, 2988, 542135624) + k_put_u32_le(p, 2992, 542395977) + k_put_u32_le(p, 2996, 1297237332) + k_put_u32_le(p, 3000, 539167242) + k_put_u32_le(p, 3004, 1920235589);
effect(mmap) fn init_w_47(p:int) -> int = k_put_u32_le(p, 3008, 544498529) + k_put_u32_le(p, 3012, 543518319) + k_put_u32_le(p, 3016, 542528340) + k_put_u32_le(p, 3020, 544698226) + k_put_u32_le(p, 3024, 544367984) + k_put_u32_le(p, 3028, 1751343469) + k_put_u32_le(p, 3032, 979725929) + k_put_u32_le(p, 3036, 1835101728) + k_put_u32_le(p, 3040, 1920213093) + k_put_u32_le(p, 3044, 1601400417) + k_put_u32_le(p, 3048, 1948282732) + k_put_u32_le(p, 3052, 1936613746) + k_put_u32_le(p, 3056, 543778911) + k_put_u32_le(p, 3060, 1953066601) + k_put_u32_le(p, 3064, 2019846495) + k_put_u32_le(p, 3068, 1919251488);
effect(mmap) fn init_w_48(p:int) -> int = k_put_u32_le(p, 3072, 1634557805) + k_put_u32_le(p, 3076, 1931504499) + k_put_u32_le(p, 3080, 1702125940) + k_put_u32_le(p, 3084, 1935764831) + k_put_u32_le(p, 3088, 1936597099) + k_put_u32_le(p, 3092, 1702125940) + k_put_u32_le(p, 3096, 1953374323) + k_put_u32_le(p, 3100, 1936613746) + k_put_u32_le(p, 3104, 1920229130) + k_put_u32_le(p, 3108, 690515305) + k_put_u32_le(p, 3112, 537557792) + k_put_u32_le(p, 3116, 1031036704) + k_put_u32_le(p, 3120, 537538852) + k_put_u32_le(p, 3124, 1768453920) + k_put_u32_le(p, 3128, 975201644) + k_put_u32_le(p, 3132, 1868832827);
effect(mmap) fn init_w_49(p:int) -> int = k_put_u32_le(p, 3136, 538976266) + k_put_u32_le(p, 3140, 1935762208) + k_put_u32_le(p, 3144, 606216293) + k_put_u32_le(p, 3148, 539128927) + k_put_u32_le(p, 3152, 537554537) + k_put_u32_le(p, 3156, 538976288) + k_put_u32_le(p, 3160, 656418592) + k_put_u32_le(p, 3164, 153582634) + k_put_u32_le(p, 3168, 662448679) + k_put_u32_le(p, 3172, 690628362) + k_put_u32_le(p, 3176, 1031036704) + k_put_u32_le(p, 3180, 1952414500) + k_put_u32_le(p, 3184, 998063907) + k_put_u32_le(p, 3188, 538970683) + k_put_u32_le(p, 3192, 538976288) + k_put_u32_le(p, 3196, 1646274858);
effect(mmap) fn init_w_50(p:int) -> int = k_put_u32_le(p, 3200, 1801545074) + k_put_u32_le(p, 3204, 537541435) + k_put_u32_le(p, 3208, 1696604192) + k_put_u32_le(p, 3212, 174285171) + k_put_u32_le(p, 3216, 1868832800) + k_put_u32_le(p, 3220, 537552238) + k_put_u32_le(p, 3224, 1768453920) + k_put_u32_le(p, 3228, 975201644) + k_put_u32_le(p, 3232, 1868832827) + k_put_u32_le(p, 3236, 538976266) + k_put_u32_le(p, 3240, 1935762208) + k_put_u32_le(p, 3244, 606216293) + k_put_u32_le(p, 3248, 539128927) + k_put_u32_le(p, 3252, 537554537) + k_put_u32_le(p, 3256, 538976288) + k_put_u32_le(p, 3260, 539437600);
effect(mmap) fn init_w_51(p:int) -> int = k_put_u32_le(p, 3264, 657095719) + k_put_u32_le(p, 3268, 712779529) + k_put_u32_le(p, 3272, 690424359) + k_put_u32_le(p, 3276, 1031036704) + k_put_u32_le(p, 3280, 1952414500) + k_put_u32_le(p, 3284, 998063909) + k_put_u32_le(p, 3288, 538970683) + k_put_u32_le(p, 3292, 538976288) + k_put_u32_le(p, 3296, 1646274858) + k_put_u32_le(p, 3300, 1801545074) + k_put_u32_le(p, 3304, 537541435) + k_put_u32_le(p, 3308, 1696604192) + k_put_u32_le(p, 3312, 174285171) + k_put_u32_le(p, 3316, 1868832800) + k_put_u32_le(p, 3320, 537552238) + k_put_u32_le(p, 3324, 1769107488);
effect(mmap) fn init_w_52(p:int) -> int = k_put_u32_le(p, 3328, 543585390) + k_put_u32_le(p, 3332, 661857575) + k_put_u32_le(p, 3336, 1596203552) + k_put_u32_le(p, 3340, 2097816180) + k_put_u32_le(p, 3344, 1935608330) + k_put_u32_le(p, 3348, 1953720684) + k_put_u32_le(p, 3352, 1684300127) + k_put_u32_le(p, 3356, 2065705256) + k_put_u32_le(p, 3360, 1595940874) + k_put_u32_le(p, 3364, 608005486) + k_put_u32_le(p, 3368, 538970673) + k_put_u32_le(p, 3372, 1848451163) + k_put_u32_le(p, 3376, 1596203552) + k_put_u32_le(p, 3380, 539127150) + k_put_u32_le(p, 3384, 2088509533) + k_put_u32_le(p, 3388, 1952805408);
effect(mmap) fn init_w_53(p:int) -> int = k_put_u32_le(p, 3392, 544109173) + k_put_u32_le(p, 3396, 538970672) + k_put_u32_le(p, 3400, 1702060387) + k_put_u32_le(p, 3404, 606085664) + k_put_u32_le(p, 3408, 1768715103) + k_put_u32_le(p, 3412, 572552307) + k_put_u32_le(p, 3416, 175008032) + k_put_u32_le(p, 3420, 538976288) + k_put_u32_le(p, 3424, 606085674) + k_put_u32_le(p, 3428, 544042591) + k_put_u32_le(p, 3432, 539568674) + k_put_u32_le(p, 3436, 1970562418) + k_put_u32_le(p, 3440, 807431794) + k_put_u32_le(p, 3444, 537541435) + k_put_u32_le(p, 3448, 1634952480) + k_put_u32_le(p, 3452, 538970723);
effect(mmap) fn init_w_54(p:int) -> int = k_put_u32_le(p, 3456, 1768715103) + k_put_u32_le(p, 3460, 574452851) + k_put_u32_le(p, 3464, 1935637284) + k_put_u32_le(p, 3468, 1953720684) + k_put_u32_le(p, 3472, 1596205882) + k_put_u32_le(p, 3476, 1936288883) + k_put_u32_le(p, 3480, 612180084) + k_put_u32_le(p, 3484, 577597023) + k_put_u32_le(p, 3488, 1595940874) + k_put_u32_le(p, 3492, 1953391475) + k_put_u32_le(p, 3496, 673719357) + k_put_u32_le(p, 3500, 1852011359) + k_put_u32_le(p, 3504, 539697268) + k_put_u32_le(p, 3508, 170469681) + k_put_u32_le(p, 3512, 1594493565) + k_put_u32_le(p, 3516, 1936288883);
effect(mmap) fn init_w_55(p:int) -> int = k_put_u32_le(p, 3520, 1684627316) + k_put_u32_le(p, 3524, 539568248) + k_put_u32_le(p, 3528, 538970747) + k_put_u32_le(p, 3532, 1851881311) + k_put_u32_le(p, 3536, 824458612) + k_put_u32_le(p, 3540, 1595940874) + k_put_u32_le(p, 3544, 170933609) + k_put_u32_le(p, 3548, 1868963872) + k_put_u32_le(p, 3552, 1935614066) + k_put_u32_le(p, 3556, 544106784) + k_put_u32_le(p, 3560, 1819500324) + k_put_u32_le(p, 3564, 997487465) + k_put_u32_le(p, 3568, 175072288) + k_put_u32_le(p, 3572, 538976288) + k_put_u32_le(p, 3576, 1528850025) + k_put_u32_le(p, 3580, 1596203552);
effect(mmap) fn init_w_56(p:int) -> int = k_put_u32_le(p, 3584, 1025516147) + k_put_u32_le(p, 3588, 1596203552) + k_put_u32_le(p, 3592, 1953390967) + k_put_u32_le(p, 3596, 995958818) + k_put_u32_le(p, 3600, 1701344288) + k_put_u32_le(p, 3604, 538970734) + k_put_u32_le(p, 3608, 538976288) + k_put_u32_le(p, 3612, 1852404336) + k_put_u32_le(p, 3616, 656434804) + k_put_u32_le(p, 3620, 539452453) + k_put_u32_le(p, 3624, 1767842850) + k_put_u32_le(p, 3628, 538970658) + k_put_u32_le(p, 3632, 538976288) + k_put_u32_le(p, 3636, 1970562418) + k_put_u32_le(p, 3640, 807431794) + k_put_u32_le(p, 3644, 538976266);
effect(mmap) fn init_w_57(p:int) -> int = k_put_u32_le(p, 3648, 174679584) + k_put_u32_le(p, 3652, 538976288) + k_put_u32_le(p, 3656, 608004447) + k_put_u32_le(p, 3660, 1767843880) + k_put_u32_le(p, 3664, 824191776) + k_put_u32_le(p, 3668, 537536809) + k_put_u32_le(p, 3672, 1852793888) + k_put_u32_le(p, 3676, 538970725) + k_put_u32_le(p, 3680, 1852404336) + k_put_u32_le(p, 3684, 656434804) + k_put_u32_le(p, 3688, 539456293) + k_put_u32_le(p, 3692, 573648162) + k_put_u32_le(p, 3696, 168459530) + k_put_u32_le(p, 3700, 1970038367) + k_put_u32_le(p, 3704, 1834969203) + k_put_u32_le(p, 3708, 1768448865);
effect(mmap) fn init_w_58(p:int) -> int = k_put_u32_le(p, 3712, 690513262) + k_put_u32_le(p, 3716, 537557792) + k_put_u32_le(p, 3720, 757095200) + k_put_u32_le(p, 3724, 606216302) + k_put_u32_le(p, 3728, 1634626911) + k_put_u32_le(p, 3732, 539125101) + k_put_u32_le(p, 3736, 2088509533) + k_put_u32_le(p, 3740, 1952805408) + k_put_u32_le(p, 3744, 544109173) + k_put_u32_le(p, 3748, 538970672) + k_put_u32_le(p, 3752, 1768715103) + k_put_u32_le(p, 3756, 574452851) + k_put_u32_le(p, 3760, 538970658) + k_put_u32_le(p, 3764, 1852011359) + k_put_u32_le(p, 3768, 170933620) + k_put_u32_le(p, 3772, 1767841824);
effect(mmap) fn init_w_59(p:int) -> int = k_put_u32_le(p, 3776, 1601464686) + k_put_u32_le(p, 3780, 572669299) + k_put_u32_le(p, 3784, 1595940874) + k_put_u32_le(p, 3788, 1836213620) + k_put_u32_le(p, 3792, 572669299) + k_put_u32_le(p, 3796, 1595940874) + k_put_u32_le(p, 3800, 1030976116) + k_put_u32_le(p, 3804, 537535010) + k_put_u32_le(p, 3808, 1819238176) + k_put_u32_le(p, 3812, 1718181732) + k_put_u32_le(p, 3816, 1227111795) + k_put_u32_le(p, 3820, 537547590) + k_put_u32_le(p, 3824, 1397115168) + k_put_u32_le(p, 3828, 658188093) + k_put_u32_le(p, 3832, 1713381386) + k_put_u32_le(p, 3836, 1595961967);
effect(mmap) fn init_w_60(p:int) -> int = k_put_u32_le(p, 3840, 1953330291) + k_put_u32_le(p, 3844, 544106784) + k_put_u32_le(p, 3848, 1868717860) + k_put_u32_le(p, 3852, 540768612) + k_put_u32_le(p, 3856, 537554788) + k_put_u32_le(p, 3860, 1226842144) + k_put_u32_le(p, 3864, 607998790) + k_put_u32_le(p, 3868, 1684827999) + k_put_u32_le(p, 3872, 1936091487) + k_put_u32_le(p, 3876, 538976266) + k_put_u32_le(p, 3880, 1953718048) + k_put_u32_le(p, 3884, 1596466237) + k_put_u32_le(p, 3888, 1835627124) + k_put_u32_le(p, 3892, 1596203552) + k_put_u32_le(p, 3896, 1953330291) + k_put_u32_le(p, 3900, 537536802);
effect(mmap) fn init_w_61(p:int) -> int = k_put_u32_le(p, 3904, 1528832032) + k_put_u32_le(p, 3908, 544091424) + k_put_u32_le(p, 3912, 1935615010) + k_put_u32_le(p, 3916, 1562387060) + k_put_u32_le(p, 3920, 545029152) + k_put_u32_le(p, 3924, 1953394531) + k_put_u32_le(p, 3928, 1702194793) + k_put_u32_le(p, 3932, 538976266) + k_put_u32_le(p, 3936, 1935762208) + k_put_u32_le(p, 3940, 606216293) + k_put_u32_le(p, 3944, 578057055) + k_put_u32_le(p, 3948, 175008032) + k_put_u32_le(p, 3952, 538976288) + k_put_u32_le(p, 3956, 1931616288) + k_put_u32_le(p, 3960, 1702125940) + k_put_u32_le(p, 3964, 2083136032);
effect(mmap) fn init_w_62(p:int) -> int = k_put_u32_le(p, 3968, 1635021602) + k_put_u32_le(p, 3972, 571041140) + k_put_u32_le(p, 3976, 537536810) + k_put_u32_le(p, 3980, 538976288) + k_put_u32_le(p, 3984, 1595940896) + k_put_u32_le(p, 3988, 1030513014) + k_put_u32_le(p, 3992, 1935637284) + k_put_u32_le(p, 3996, 1953702772) + k_put_u32_le(p, 4000, 2103800929) + k_put_u32_le(p, 4004, 538976266) + k_put_u32_le(p, 4008, 538976288) + k_put_u32_le(p, 4012, 1635147552) + k_put_u32_le(p, 4016, 673463660) + k_put_u32_le(p, 4020, 1769108575) + k_put_u32_le(p, 4024, 606216301) + k_put_u32_le(p, 4028, 1818326623);
effect(mmap) fn init_w_63(p:int) -> int = k_put_u32_le(p, 4032, 537536802) + k_put_u32_le(p, 4036, 538976288) + k_put_u32_le(p, 4040, 1226842144) + k_put_u32_le(p, 4044, 658330438) + k_put_u32_le(p, 4048, 537536300) + k_put_u32_le(p, 4052, 538976288) + k_put_u32_le(p, 4056, 1713381408) + k_put_u32_le(p, 4060, 1595961967) + k_put_u32_le(p, 4064, 1763729779) + k_put_u32_le(p, 4068, 1596203118) + k_put_u32_le(p, 4072, 996958582) + k_put_u32_le(p, 4076, 175072288) + k_put_u32_le(p, 4080, 538976288) + k_put_u32_le(p, 4084, 538976288) + k_put_u32_le(p, 4088, 1179197472) + k_put_u32_le(p, 4092, 1596210515);
effect(mmap) fn init_w_64(p:int) -> int = k_put_u32_le(p, 4096, 1600416879) + k_put_u32_le(p, 4100, 175335017) + k_put_u32_le(p, 4104, 538976288) + k_put_u32_le(p, 4108, 538976288) + k_put_u32_le(p, 4112, 1935613984) + k_put_u32_le(p, 4116, 608005486) + k_put_u32_le(p, 4120, 1920229160) + k_put_u32_le(p, 4124, 572550505) + k_put_u32_le(p, 4128, 1634950948) + k_put_u32_le(p, 4132, 537536802) + k_put_u32_le(p, 4136, 538976288) + k_put_u32_le(p, 4140, 538976288) + k_put_u32_le(p, 4144, 1819500320) + k_put_u32_le(p, 4148, 1601467241) + k_put_u32_le(p, 4152, 543450209) + k_put_u32_le(p, 4156, 1935615010);
effect(mmap) fn init_w_65(p:int) -> int = k_put_u32_le(p, 4160, 170028398) + k_put_u32_le(p, 4164, 538976288) + k_put_u32_le(p, 4168, 538976288) + k_put_u32_le(p, 4172, 1701736292) + k_put_u32_le(p, 4176, 538976266) + k_put_u32_le(p, 4180, 538976288) + k_put_u32_le(p, 4184, 171653920) + k_put_u32_le(p, 4188, 538976288) + k_put_u32_le(p, 4192, 1763844128) + k_put_u32_le(p, 4196, 1769236846) + k_put_u32_le(p, 4200, 572550241) + k_put_u32_le(p, 4204, 1763867690) + k_put_u32_le(p, 4208, 1769236846) + k_put_u32_le(p, 4212, 571042913) + k_put_u32_le(p, 4216, 537536810) + k_put_u32_le(p, 4220, 538976288);
effect(mmap) fn init_w_66(p:int) -> int = k_put_u32_le(p, 4224, 1595940896) + k_put_u32_le(p, 4228, 1030513014) + k_put_u32_le(p, 4232, 1935637284) + k_put_u32_le(p, 4236, 1852384116) + k_put_u32_le(p, 4240, 1634301033) + k_put_u32_le(p, 4244, 537558380) + k_put_u32_le(p, 4248, 538976288) + k_put_u32_le(p, 4252, 1595940896) + k_put_u32_le(p, 4256, 1953066601) + k_put_u32_le(p, 4260, 608007007) + k_put_u32_le(p, 4264, 1920229160) + k_put_u32_le(p, 4268, 572550505) + k_put_u32_le(p, 4272, 1635147556) + k_put_u32_le(p, 4276, 170467948) + k_put_u32_le(p, 4280, 538976288) + k_put_u32_le(p, 4284, 538976288);
effect(mmap) fn init_w_67(p:int) -> int = k_put_u32_le(p, 4288, 537541435) + k_put_u32_le(p, 4292, 538976288) + k_put_u32_le(p, 4296, 1702109728) + k_put_u32_le(p, 4300, 1852403058) + k_put_u32_le(p, 4304, 572550241) + k_put_u32_le(p, 4308, 1948417066) + k_put_u32_le(p, 4312, 1768780389) + k_put_u32_le(p, 4316, 158097774) + k_put_u32_le(p, 4320, 170469922) + k_put_u32_le(p, 4324, 538976288) + k_put_u32_le(p, 4328, 538976288) + k_put_u32_le(p, 4332, 1818326623) + k_put_u32_le(p, 4336, 1601905725) + k_put_u32_le(p, 4340, 1948480627) + k_put_u32_le(p, 4344, 1768780389) + k_put_u32_le(p, 4348, 2104254830);
effect(mmap) fn init_w_68(p:int) -> int = k_put_u32_le(p, 4352, 538976266) + k_put_u32_le(p, 4356, 538976288) + k_put_u32_le(p, 4360, 1635147552) + k_put_u32_le(p, 4364, 673463660) + k_put_u32_le(p, 4368, 1769108575) + k_put_u32_le(p, 4372, 606216301) + k_put_u32_le(p, 4376, 1818326623) + k_put_u32_le(p, 4380, 537536802) + k_put_u32_le(p, 4384, 538976288) + k_put_u32_le(p, 4388, 1226842144) + k_put_u32_le(p, 4392, 658330438) + k_put_u32_le(p, 4396, 537536300) + k_put_u32_le(p, 4400, 538976288) + k_put_u32_le(p, 4404, 1713381408) + k_put_u32_le(p, 4408, 1595961967) + k_put_u32_le(p, 4412, 1763729779);
effect(mmap) fn init_w_69(p:int) -> int = k_put_u32_le(p, 4416, 1596203118) + k_put_u32_le(p, 4420, 996958582) + k_put_u32_le(p, 4424, 175072288) + k_put_u32_le(p, 4428, 538976288) + k_put_u32_le(p, 4432, 538976288) + k_put_u32_le(p, 4436, 1179197472) + k_put_u32_le(p, 4440, 1596210515) + k_put_u32_le(p, 4444, 1600416879) + k_put_u32_le(p, 4448, 175335017) + k_put_u32_le(p, 4452, 538976288) + k_put_u32_le(p, 4456, 538976288) + k_put_u32_le(p, 4460, 1935613984) + k_put_u32_le(p, 4464, 608005486) + k_put_u32_le(p, 4468, 1920229160) + k_put_u32_le(p, 4472, 572550505) + k_put_u32_le(p, 4476, 1634950948);
effect(mmap) fn init_w_70(p:int) -> int = k_put_u32_le(p, 4480, 537536802) + k_put_u32_le(p, 4484, 538976288) + k_put_u32_le(p, 4488, 538976288) + k_put_u32_le(p, 4492, 757095200) + k_put_u32_le(p, 4496, 606216302) + k_put_u32_le(p, 4500, 1835955039) + k_put_u32_le(p, 4504, 542973986) + k_put_u32_le(p, 4508, 1595942438) + k_put_u32_le(p, 4512, 1836213620) + k_put_u32_le(p, 4516, 606223731) + k_put_u32_le(p, 4520, 1702125435) + k_put_u32_le(p, 4524, 980643186) + k_put_u32_le(p, 4528, 1952392235) + k_put_u32_le(p, 4532, 1936552549) + k_put_u32_le(p, 4536, 1596226848) + k_put_u32_le(p, 4540, 577597043);
effect(mmap) fn init_w_71(p:int) -> int = k_put_u32_le(p, 4544, 538976266) + k_put_u32_le(p, 4548, 538976288) + k_put_u32_le(p, 4552, 1852793888) + k_put_u32_le(p, 4556, 538970725) + k_put_u32_le(p, 4560, 538976288) + k_put_u32_le(p, 4564, 993730592) + k_put_u32_le(p, 4568, 538976266) + k_put_u32_le(p, 4572, 572530720) + k_put_u32_le(p, 4576, 1851880052) + k_put_u32_le(p, 4580, 1769236851) + k_put_u32_le(p, 4584, 572550767) + k_put_u32_le(p, 4588, 1948417066) + k_put_u32_le(p, 4592, 1936613746) + k_put_u32_le(p, 4596, 1869182057) + k_put_u32_le(p, 4600, 706873710) + k_put_u32_le(p, 4604, 538970665);
effect(mmap) fn init_w_72(p:int) -> int = k_put_u32_le(p, 4608, 538976288) + k_put_u32_le(p, 4612, 1985945632) + k_put_u32_le(p, 4616, 608005217) + k_put_u32_le(p, 4620, 1953718139) + k_put_u32_le(p, 4624, 1634890787) + k_put_u32_le(p, 4628, 1953067886) + k_put_u32_le(p, 4632, 2104389481) + k_put_u32_le(p, 4636, 538976266) + k_put_u32_le(p, 4640, 538976288) + k_put_u32_le(p, 4644, 1635147552) + k_put_u32_le(p, 4648, 2065972588) + k_put_u32_le(p, 4652, 1818326623) + k_put_u32_le(p, 4656, 1864377637) + k_put_u32_le(p, 4660, 2099912814) + k_put_u32_le(p, 4664, 538976266) + k_put_u32_le(p, 4668, 538976288);
effect(mmap) fn init_w_73(p:int) -> int = k_put_u32_le(p, 4672, 1635147552) + k_put_u32_le(p, 4676, 2065972588) + k_put_u32_le(p, 4680, 1818326623) + k_put_u32_le(p, 4684, 1864377637) + k_put_u32_le(p, 4688, 2099906926) + k_put_u32_le(p, 4692, 538976266) + k_put_u32_le(p, 4696, 538976288) + k_put_u32_le(p, 4700, 1635147552) + k_put_u32_le(p, 4704, 2065972588) + k_put_u32_le(p, 4708, 1818326623) + k_put_u32_le(p, 4712, 1998595365) + k_put_u32_le(p, 4716, 544105832) + k_put_u32_le(p, 4720, 537558314) + k_put_u32_le(p, 4724, 538976288) + k_put_u32_le(p, 4728, 1595940896) + k_put_u32_le(p, 4732, 1030513014);
effect(mmap) fn init_w_74(p:int) -> int = k_put_u32_le(p, 4736, 1985968932) + k_put_u32_le(p, 4740, 623209569) + k_put_u32_le(p, 4744, 1701345056) + k_put_u32_le(p, 4748, 2099906926) + k_put_u32_le(p, 4752, 538976266) + k_put_u32_le(p, 4756, 538976288) + k_put_u32_le(p, 4760, 1935762208) + k_put_u32_le(p, 4764, 606216293) + k_put_u32_le(p, 4768, 1818326623) + k_put_u32_le(p, 4772, 1852383266) + k_put_u32_le(p, 4776, 538976266) + k_put_u32_le(p, 4780, 538976288) + k_put_u32_le(p, 4784, 706748448) + k_put_u32_le(p, 4788, 658386215) + k_put_u32_le(p, 4792, 537536810) + k_put_u32_le(p, 4796, 538976288);
effect(mmap) fn init_w_75(p:int) -> int = k_put_u32_le(p, 4800, 538976288) + k_put_u32_le(p, 4804, 1595940896) + k_put_u32_le(p, 4808, 673463660) + k_put_u32_le(p, 4812, 1769108575) + k_put_u32_le(p, 4816, 606216301) + k_put_u32_le(p, 4820, 1635147643) + k_put_u32_le(p, 4824, 757409132) + k_put_u32_le(p, 4828, 578628158) + k_put_u32_le(p, 4832, 538970665) + k_put_u32_le(p, 4836, 538976288) + k_put_u32_le(p, 4840, 538976288) + k_put_u32_le(p, 4844, 1918836768) + k_put_u32_le(p, 4848, 1596466237) + k_put_u32_le(p, 4852, 1835627124) + k_put_u32_le(p, 4856, 2065965600) + k_put_u32_le(p, 4860, 1818326623);
effect(mmap) fn init_w_76(p:int) -> int = k_put_u32_le(p, 4864, 1043147299) + k_put_u32_le(p, 4868, 170467965) + k_put_u32_le(p, 4872, 538976288) + k_put_u32_le(p, 4876, 538976288) + k_put_u32_le(p, 4880, 538976288) + k_put_u32_le(p, 4884, 1528850025) + k_put_u32_le(p, 4888, 544091424) + k_put_u32_le(p, 4892, 1818174498) + k_put_u32_le(p, 4896, 542973986) + k_put_u32_le(p, 4900, 1528833574) + k_put_u32_le(p, 4904, 544091424) + k_put_u32_le(p, 4908, 1918837794) + k_put_u32_le(p, 4912, 995958818) + k_put_u32_le(p, 4916, 1701344288) + k_put_u32_le(p, 4920, 538970734) + k_put_u32_le(p, 4924, 538976288);
effect(mmap) fn init_w_77(p:int) -> int = k_put_u32_le(p, 4928, 538976288) + k_put_u32_le(p, 4932, 538976288) + k_put_u32_le(p, 4936, 1768715103) + k_put_u32_le(p, 4940, 1633645683) + k_put_u32_le(p, 4944, 572548196) + k_put_u32_le(p, 4948, 577527588) + k_put_u32_le(p, 4952, 538976266) + k_put_u32_le(p, 4956, 538976288) + k_put_u32_le(p, 4960, 538976288) + k_put_u32_le(p, 4964, 1595940896) + k_put_u32_le(p, 4968, 1936288883) + k_put_u32_le(p, 4972, 1684103028) + k_put_u32_le(p, 4976, 606216292) + k_put_u32_le(p, 4980, 170029663) + k_put_u32_le(p, 4984, 538976288) + k_put_u32_le(p, 4988, 538976288);
effect(mmap) fn init_w_78(p:int) -> int = k_put_u32_le(p, 4992, 538976288) + k_put_u32_le(p, 4996, 1952391200) + k_put_u32_le(p, 5000, 574452594) + k_put_u32_le(p, 5004, 1952414500) + k_put_u32_le(p, 5008, 725250930) + k_put_u32_le(p, 5012, 1920229156) + k_put_u32_le(p, 5016, 612180083) + k_put_u32_le(p, 5020, 1043164255) + k_put_u32_le(p, 5024, 577920804) + k_put_u32_le(p, 5028, 538976266) + k_put_u32_le(p, 5032, 538976288) + k_put_u32_le(p, 5036, 538976288) + k_put_u32_le(p, 5040, 174679584) + k_put_u32_le(p, 5044, 538976288) + k_put_u32_le(p, 5048, 538976288) + k_put_u32_le(p, 5052, 538976288);
effect(mmap) fn init_w_79(p:int) -> int = k_put_u32_le(p, 5056, 537541435) + k_put_u32_le(p, 5060, 538976288) + k_put_u32_le(p, 5064, 1696604192) + k_put_u32_le(p, 5068, 174285171) + k_put_u32_le(p, 5072, 538976288) + k_put_u32_le(p, 5076, 538976288) + k_put_u32_le(p, 5080, 537541435) + k_put_u32_le(p, 5084, 1696604192) + k_put_u32_le(p, 5088, 174285171) + k_put_u32_le(p, 5092, 1868832800) + k_put_u32_le(p, 5096, 537552238) + k_put_u32_le(p, 5100, 1397115168) + k_put_u32_le(p, 5104, 1868506173) + k_put_u32_le(p, 5108, 1767859308) + k_put_u32_le(p, 5112, 168457062) + k_put_u32_le(p, 5116, 1718165536);
effect(mmap) fn init_w_80(p:int) -> int = k_put_u32_le(p, 5120, 572545824) + k_put_u32_le(p, 5124, 1668505380) + k_put_u32_le(p, 5128, 539128942) + k_put_u32_le(p, 5132, 544499501) + k_put_u32_le(p, 5136, 995958840) + k_put_u32_le(p, 5140, 1701344288) + k_put_u32_le(p, 5144, 538970734) + k_put_u32_le(p, 5148, 1851727904) + k_put_u32_le(p, 5152, 170933620) + k_put_u32_le(p, 5156, 538976288) + k_put_u32_le(p, 5160, 544370534) + k_put_u32_le(p, 5164, 1763734623) + k_put_u32_le(p, 5168, 1596203118) + k_put_u32_le(p, 5172, 997421684) + k_put_u32_le(p, 5176, 544171040) + k_put_u32_le(p, 5180, 1031040607);
effect(mmap) fn init_w_81(p:int) -> int = k_put_u32_le(p, 5184, 1596467236) + k_put_u32_le(p, 5188, 723547246) + k_put_u32_le(p, 5192, 690565408) + k_put_u32_le(p, 5196, 1868832827) + k_put_u32_le(p, 5200, 537552238) + k_put_u32_le(p, 5204, 1881153568) + k_put_u32_le(p, 5208, 1953393010) + k_put_u32_le(p, 5212, 623321190) + k_put_u32_le(p, 5216, 1400134771) + k_put_u32_le(p, 5220, 1548765515) + k_put_u32_le(p, 5224, 1952198772) + k_put_u32_le(p, 5228, 812932144) + k_put_u32_le(p, 5232, 1546679388) + k_put_u32_le(p, 5236, 1550067060) + k_put_u32_le(p, 5240, 1550067060) + k_put_u32_le(p, 5244, 572532590);
effect(mmap) fn init_w_82(p:int) -> int = k_put_u32_le(p, 5248, 1852661540) + k_put_u32_le(p, 5252, 577072481) + k_put_u32_le(p, 5256, 1596203552) + k_put_u32_le(p, 5260, 1953391475) + k_put_u32_le(p, 5264, 606216226) + k_put_u32_le(p, 5268, 578055775) + k_put_u32_le(p, 5272, 538976266) + k_put_u32_le(p, 5276, 1852661536) + k_put_u32_le(p, 5280, 1030057313) + k_put_u32_le(p, 5284, 537535010) + k_put_u32_le(p, 5288, 1914708000) + k_put_u32_le(p, 5292, 1920300133) + k_put_u32_le(p, 5296, 170926190) + k_put_u32_le(p, 5300, 1768300576) + k_put_u32_le(p, 5304, 538970634) + k_put_u32_le(p, 5308, 1869378655);
effect(mmap) fn init_w_83(p:int) -> int = k_put_u32_le(p, 5312, 540749885) + k_put_u32_le(p, 5316, 1768453215) + k_put_u32_le(p, 5320, 540749885) + k_put_u32_le(p, 5324, 1919251551) + k_put_u32_le(p, 5328, 1030578029) + k_put_u32_le(p, 5332, 1595947824) + k_put_u32_le(p, 5336, 1952543859) + k_put_u32_le(p, 5340, 1030578021) + k_put_u32_le(p, 5344, 1595947824) + k_put_u32_le(p, 5348, 1030319721) + k_put_u32_le(p, 5352, 1595947824) + k_put_u32_le(p, 5356, 809333870) + k_put_u32_le(p, 5360, 1763713034) + k_put_u32_le(p, 5364, 542842982) + k_put_u32_le(p, 5368, 572550701) + k_put_u32_le(p, 5372, 1852399396);
effect(mmap) fn init_w_84(p:int) -> int = k_put_u32_le(p, 5376, 1935635561) + k_put_u32_le(p, 5380, 995958818) + k_put_u32_le(p, 5384, 1701344288) + k_put_u32_le(p, 5388, 538970734) + k_put_u32_le(p, 5392, 1767841824) + k_put_u32_le(p, 5396, 608008292) + k_put_u32_le(p, 5400, 1819500328) + k_put_u32_le(p, 5404, 1601467241) + k_put_u32_le(p, 5408, 544760937) + k_put_u32_le(p, 5412, 1767842850) + k_put_u32_le(p, 5416, 1601464686) + k_put_u32_le(p, 5420, 170467955) + k_put_u32_le(p, 5424, 538976288) + k_put_u32_le(p, 5428, 606216283) + k_put_u32_le(p, 5432, 2019846495) + k_put_u32_le(p, 5436, 1731010594);
effect(mmap) fn init_w_85(p:int) -> int = k_put_u32_le(p, 5440, 540024933) + k_put_u32_le(p, 5444, 640032861) + k_put_u32_le(p, 5448, 1852399392) + k_put_u32_le(p, 5452, 1596210537) + k_put_u32_le(p, 5456, 175662185) + k_put_u32_le(p, 5460, 1768300576) + k_put_u32_le(p, 5464, 1595940874) + k_put_u32_le(p, 5468, 170933609) + k_put_u32_le(p, 5472, 1752637472) + k_put_u32_le(p, 5476, 543517801) + k_put_u32_le(p, 5480, 606216283) + k_put_u32_le(p, 5484, 539126111) + k_put_u32_le(p, 5488, 544500781) + k_put_u32_le(p, 5492, 1935615010) + k_put_u32_le(p, 5496, 578055779) + k_put_u32_le(p, 5500, 540761376);
effect(mmap) fn init_w_86(p:int) -> int = k_put_u32_le(p, 5504, 537554788) + k_put_u32_le(p, 5508, 1595940896) + k_put_u32_le(p, 5512, 1952543859) + k_put_u32_le(p, 5516, 1030578021) + k_put_u32_le(p, 5520, 1596467236) + k_put_u32_le(p, 5524, 1952543859) + k_put_u32_le(p, 5528, 544038757) + k_put_u32_le(p, 5532, 824713259) + k_put_u32_le(p, 5536, 540818464) + k_put_u32_le(p, 5540, 690579807) + k_put_u32_le(p, 5544, 538970665) + k_put_u32_le(p, 5548, 1767841824) + k_put_u32_le(p, 5552, 673719357) + k_put_u32_le(p, 5556, 723544415) + k_put_u32_le(p, 5560, 690565408) + k_put_u32_le(p, 5564, 1679826954);
effect(mmap) fn init_w_87(p:int) -> int = k_put_u32_le(p, 5568, 174419567) + k_put_u32_le(p, 5572, 1935613984) + k_put_u32_le(p, 5576, 1601070437) + k_put_u32_le(p, 5580, 1836213620) + k_put_u32_le(p, 5584, 170009149) + k_put_u32_le(p, 5588, 1868963872) + k_put_u32_le(p, 5592, 1952391282) + k_put_u32_le(p, 5596, 1763732846) + k_put_u32_le(p, 5600, 1596203118) + k_put_u32_le(p, 5604, 1836213620) + k_put_u32_le(p, 5608, 1679833971) + k_put_u32_le(p, 5612, 538970735) + k_put_u32_le(p, 5616, 1633886240) + k_put_u32_le(p, 5620, 572548467) + k_put_u32_le(p, 5624, 1935615008) + k_put_u32_le(p, 5628, 1601070437);
effect(mmap) fn init_w_88(p:int) -> int = k_put_u32_le(p, 5632, 1836213620) + k_put_u32_le(p, 5636, 1763713568) + k_put_u32_le(p, 5640, 573186158) + k_put_u32_le(p, 5644, 1952392224) + k_put_u32_le(p, 5648, 572550510) + k_put_u32_le(p, 5652, 1663052074) + k_put_u32_le(p, 5656, 1769238127) + k_put_u32_le(p, 5660, 996504942) + k_put_u32_le(p, 5664, 1936007227) + k_put_u32_le(p, 5668, 537551713) + k_put_u32_le(p, 5672, 1595940896) + k_put_u32_le(p, 5676, 1852138867) + k_put_u32_le(p, 5680, 1919251551) + k_put_u32_le(p, 5684, 606223725) + k_put_u32_le(p, 5688, 1702059899) + k_put_u32_le(p, 5692, 1952411237);
effect(mmap) fn init_w_89(p:int) -> int = k_put_u32_le(p, 5696, 980251237) + k_put_u32_le(p, 5700, 1935615019) + k_put_u32_le(p, 5704, 1601070437) + k_put_u32_le(p, 5708, 1836213620) + k_put_u32_le(p, 5712, 1596226848) + k_put_u32_le(p, 5716, 577597044) + k_put_u32_le(p, 5720, 538976266) + k_put_u32_le(p, 5724, 1684627232) + k_put_u32_le(p, 5728, 673463672) + k_put_u32_le(p, 5732, 1768715103) + k_put_u32_le(p, 5736, 1767863411) + k_put_u32_le(p, 5740, 572553316) + k_put_u32_le(p, 5744, 1853120292) + k_put_u32_le(p, 5748, 170467949) + k_put_u32_le(p, 5752, 538976288) + k_put_u32_le(p, 5756, 1528850025);
effect(mmap) fn init_w_90(p:int) -> int = k_put_u32_le(p, 5760, 1596203552) + k_put_u32_le(p, 5764, 578315369) + k_put_u32_le(p, 5768, 1701260576) + k_put_u32_le(p, 5772, 1562390560) + k_put_u32_le(p, 5776, 1752440891) + k_put_u32_le(p, 5780, 537554533) + k_put_u32_le(p, 5784, 538976288) + k_put_u32_le(p, 5788, 1702125344) + k_put_u32_le(p, 5792, 1834970482) + k_put_u32_le(p, 5796, 673719357) + k_put_u32_le(p, 5800, 1919251551) + k_put_u32_le(p, 5804, 544038765) + k_put_u32_le(p, 5808, 824713259) + k_put_u32_le(p, 5812, 540818464) + k_put_u32_le(p, 5816, 2019846495) + k_put_u32_le(p, 5820, 170469673);
effect(mmap) fn init_w_91(p:int) -> int = k_put_u32_le(p, 5824, 538976288) + k_put_u32_le(p, 5828, 537553254) + k_put_u32_le(p, 5832, 1852793888) + k_put_u32_le(p, 5836, 538970725) + k_put_u32_le(p, 5840, 1701147487) + k_put_u32_le(p, 5844, 1920229230) + k_put_u32_le(p, 5848, 170009149) + k_put_u32_le(p, 5852, 1868963872) + k_put_u32_le(p, 5856, 1952391282) + k_put_u32_le(p, 5860, 1852383346) + k_put_u32_le(p, 5864, 1952392224) + k_put_u32_le(p, 5868, 540767090) + k_put_u32_le(p, 5872, 537554788) + k_put_u32_le(p, 5876, 1595940896) + k_put_u32_le(p, 5880, 2065972588) + k_put_u32_le(p, 5884, 628257887);
effect(mmap) fn init_w_92(p:int) -> int = k_put_u32_le(p, 5888, 708717861) + k_put_u32_le(p, 5892, 538970749) + k_put_u32_le(p, 5896, 1918836768) + k_put_u32_le(p, 5900, 1601905725) + k_put_u32_le(p, 5904, 706966132) + k_put_u32_le(p, 5908, 175980077) + k_put_u32_le(p, 5912, 538976288) + k_put_u32_le(p, 5916, 1030319199) + k_put_u32_le(p, 5920, 1935616036) + k_put_u32_le(p, 5924, 1953720684) + k_put_u32_le(p, 5928, 2019846495) + k_put_u32_le(p, 5932, 1596203552) + k_put_u32_le(p, 5936, 170467948) + k_put_u32_le(p, 5940, 538976288) + k_put_u32_le(p, 5944, 1030320735) + k_put_u32_le(p, 5948, 1935616036);
effect(mmap) fn init_w_93(p:int) -> int = k_put_u32_le(p, 5952, 1953720684) + k_put_u32_le(p, 5956, 2019846495) + k_put_u32_le(p, 5960, 1596203552) + k_put_u32_le(p, 5964, 170467954) + k_put_u32_le(p, 5968, 538976288) + k_put_u32_le(p, 5972, 1528850025) + k_put_u32_le(p, 5976, 1596203552) + k_put_u32_le(p, 5980, 539126124) + k_put_u32_le(p, 5984, 543516461) + k_put_u32_le(p, 5988, 542974000) + k_put_u32_le(p, 5992, 1528833574) + k_put_u32_le(p, 5996, 1596203552) + k_put_u32_le(p, 6000, 539126130) + k_put_u32_le(p, 6004, 543516461) + k_put_u32_le(p, 6008, 995958832) + k_put_u32_le(p, 6012, 1701344288);
effect(mmap) fn init_w_94(p:int) -> int = k_put_u32_le(p, 6016, 538970734) + k_put_u32_le(p, 6020, 538976288) + k_put_u32_le(p, 6024, 2036689759) + k_put_u32_le(p, 6028, 2065965629) + k_put_u32_le(p, 6032, 2104061023) + k_put_u32_le(p, 6036, 1601905759) + k_put_u32_le(p, 6040, 578644338) + k_put_u32_le(p, 6044, 538976266) + k_put_u32_le(p, 6048, 1663049760) + k_put_u32_le(p, 6052, 543519585) + k_put_u32_le(p, 6056, 1596203042) + k_put_u32_le(p, 6060, 1852138867) + k_put_u32_le(p, 6064, 544371807) + k_put_u32_le(p, 6068, 1852383266) + k_put_u32_le(p, 6072, 539109920) + k_put_u32_le(p, 6076, 1701535524);
effect(mmap) fn init_w_95(p:int) -> int = k_put_u32_le(p, 6080, 706879609) + k_put_u32_le(p, 6084, 1868767273) + k_put_u32_le(p, 6088, 1852404846) + k_put_u32_le(p, 6092, 993748341) + k_put_u32_le(p, 6096, 1634952480) + k_put_u32_le(p, 6100, 538970723) + k_put_u32_le(p, 6104, 538976288) + k_put_u32_le(p, 6108, 1701147487) + k_put_u32_le(p, 6112, 1920229230) + k_put_u32_le(p, 6116, 2065965629) + k_put_u32_le(p, 6120, 1701147487) + k_put_u32_le(p, 6124, 1920229230) + k_put_u32_le(p, 6128, 1596205882) + k_put_u32_le(p, 6132, 1852138867) + k_put_u32_le(p, 6136, 544371807) + k_put_u32_le(p, 6140, 1801397373);
effect(mmap) fn init_w_96(p:int) -> int = k_put_u32_le(p, 6144, 170031461) + k_put_u32_le(p, 6148, 538976288) + k_put_u32_le(p, 6152, 1851727904) + k_put_u32_le(p, 6156, 673463668) + k_put_u32_le(p, 6160, 1953390376) + k_put_u32_le(p, 6164, 824191776) + k_put_u32_le(p, 6168, 537536809) + k_put_u32_le(p, 6172, 538976288) + k_put_u32_le(p, 6176, 543582496) + k_put_u32_le(p, 6180, 606216283) + k_put_u32_le(p, 6184, 577334367) + k_put_u32_le(p, 6188, 1953246496) + k_put_u32_le(p, 6192, 1562391584) + k_put_u32_le(p, 6196, 1752440891) + k_put_u32_le(p, 6200, 537554533) + k_put_u32_le(p, 6204, 538976288);
effect(mmap) fn init_w_97(p:int) -> int = k_put_u32_le(p, 6208, 1595940896) + k_put_u32_le(p, 6212, 1030712436) + k_put_u32_le(p, 6216, 1596467236) + k_put_u32_le(p, 6220, 544173172) + k_put_u32_le(p, 6224, 824713259) + k_put_u32_le(p, 6228, 540818464) + k_put_u32_le(p, 6232, 1768709928) + k_put_u32_le(p, 6236, 941632032) + k_put_u32_le(p, 6240, 1595943712) + k_put_u32_le(p, 6244, 690579826) + k_put_u32_le(p, 6248, 537536809) + k_put_u32_le(p, 6252, 538976288) + k_put_u32_le(p, 6256, 1936483616) + k_put_u32_le(p, 6260, 538970725) + k_put_u32_le(p, 6264, 538976288) + k_put_u32_le(p, 6268, 1952391200);
effect(mmap) fn init_w_98(p:int) -> int = k_put_u32_le(p, 6272, 608004456) + k_put_u32_le(p, 6276, 1952393256) + k_put_u32_le(p, 6280, 723544424) + k_put_u32_le(p, 6284, 540092448) + k_put_u32_le(p, 6288, 673201212) + k_put_u32_le(p, 6292, 1768709928) + k_put_u32_le(p, 6296, 874523936) + k_put_u32_le(p, 6300, 539631657) + k_put_u32_le(p, 6304, 539697208) + k_put_u32_le(p, 6308, 694776415) + k_put_u32_le(p, 6312, 170469673) + k_put_u32_le(p, 6316, 538976288) + k_put_u32_le(p, 6320, 1768300576) + k_put_u32_le(p, 6324, 538976266) + k_put_u32_le(p, 6328, 174679584) + k_put_u32_le(p, 6332, 1868832800);
effect(mmap) fn init_w_99(p:int) -> int = k_put_u32_le(p, 6336, 537552238) + k_put_u32_le(p, 6340, 1769107488) + k_put_u32_le(p, 6344, 543585390) + k_put_u32_le(p, 6348, 1551050023) + k_put_u32_le(p, 6352, 1551050100) + k_put_u32_le(p, 6356, 1551050100) + k_put_u32_le(p, 6360, 1550067060) + k_put_u32_le(p, 6364, 1550067060) + k_put_u32_le(p, 6368, 1550067060) + k_put_u32_le(p, 6372, 1550067060) + k_put_u32_le(p, 6376, 1550067060) + k_put_u32_le(p, 6380, 572532590) + k_put_u32_le(p, 6384, 1852661540) + k_put_u32_le(p, 6388, 577072481) + k_put_u32_le(p, 6392, 1596203552) + k_put_u32_le(p, 6396, 577727604);
effect(mmap) fn init_w_100(p:int) -> int = k_put_u32_le(p, 6400, 1596203552) + k_put_u32_le(p, 6404, 577333364) + k_put_u32_le(p, 6408, 1596203552) + k_put_u32_le(p, 6412, 577334889) + k_put_u32_le(p, 6416, 1596203552) + k_put_u32_le(p, 6420, 1836213620) + k_put_u32_le(p, 6424, 539127135) + k_put_u32_le(p, 6428, 1935615010) + k_put_u32_le(p, 6432, 1702125940) + k_put_u32_le(p, 6436, 539127135) + k_put_u32_le(p, 6440, 1935615010) + k_put_u32_le(p, 6444, 578055779) + k_put_u32_le(p, 6448, 1596203552) + k_put_u32_le(p, 6452, 170030190) + k_put_u32_le(p, 6456, 1834950688) + k_put_u32_le(p, 6460, 1701667182);
effect(mmap) fn init_w_101(p:int) -> int = k_put_u32_le(p, 6464, 170009149) + k_put_u32_le(p, 6468, 1594493565) + k_put_u32_le(p, 6472, 1835101805) + k_put_u32_le(p, 6476, 572669285) + k_put_u32_le(p, 6480, 1852399370) + k_put_u32_le(p, 6484, 809332063) + k_put_u32_le(p, 6488, 1868717834) + k_put_u32_le(p, 6492, 574454116) + k_put_u32_le(p, 6496, 1752631842) + k_put_u32_le(p, 6500, 543517801) + k_put_u32_le(p, 6504, 1028867657) + k_put_u32_le(p, 6508, 1634038304) + k_put_u32_le(p, 6512, 1915560036) + k_put_u32_le(p, 6516, 1768709920) + k_put_u32_le(p, 6520, 2082497902) + k_put_u32_le(p, 6524, 542843004);
effect(mmap) fn init_w_102(p:int) -> int = k_put_u32_le(p, 6528, 572550701) + k_put_u32_le(p, 6532, 1768709924) + k_put_u32_le(p, 6536, 539125102) + k_put_u32_le(p, 6540, 1679833949) + k_put_u32_le(p, 6544, 538970735) + k_put_u32_le(p, 6548, 1852402783) + k_put_u32_le(p, 6552, 2065972581) + k_put_u32_le(p, 6556, 1852402783) + k_put_u32_le(p, 6560, 790963557) + k_put_u32_le(p, 6564, 175974959) + k_put_u32_le(p, 6568, 1818173472) + k_put_u32_le(p, 6572, 1030057577) + k_put_u32_le(p, 6576, 1952393252) + k_put_u32_le(p, 6580, 544041330) + k_put_u32_le(p, 6584, 1818174498) + k_put_u32_le(p, 6588, 577072745);
effect(mmap) fn init_w_103(p:int) -> int = k_put_u32_le(p, 6592, 538970665) + k_put_u32_le(p, 6596, 1848451163) + k_put_u32_le(p, 6600, 1596203552) + k_put_u32_le(p, 6604, 1701734764) + k_put_u32_le(p, 6608, 542973986) + k_put_u32_le(p, 6612, 1663073404) + k_put_u32_le(p, 6616, 1769238127) + k_put_u32_le(p, 6620, 174421358) + k_put_u32_le(p, 6624, 1718165536) + k_put_u32_le(p, 6628, 572545824) + k_put_u32_le(p, 6632, 1852399396) + k_put_u32_le(p, 6636, 539127135) + k_put_u32_le(p, 6640, 544302381) + k_put_u32_le(p, 6644, 995958832) + k_put_u32_le(p, 6648, 1701344288) + k_put_u32_le(p, 6652, 538970734);
effect(mmap) fn init_w_104(p:int) -> int = k_put_u32_le(p, 6656, 1633886240) + k_put_u32_le(p, 6660, 572548467) + k_put_u32_le(p, 6664, 1768709924) + k_put_u32_le(p, 6668, 539125102) + k_put_u32_le(p, 6672, 537554537) + k_put_u32_le(p, 6676, 538976288) + k_put_u32_le(p, 6680, 1634542112) + k_put_u32_le(p, 6684, 1852401763) + k_put_u32_le(p, 6688, 706879589) + k_put_u32_le(p, 6692, 707230503) + k_put_u32_le(p, 6696, 1634542204) + k_put_u32_le(p, 6700, 1852401763) + k_put_u32_le(p, 6704, 706873701) + k_put_u32_le(p, 6708, 707230503) + k_put_u32_le(p, 6712, 538970665) + k_put_u32_le(p, 6716, 538976288);
effect(mmap) fn init_w_105(p:int) -> int = k_put_u32_le(p, 6720, 1952391200) + k_put_u32_le(p, 6724, 608006253) + k_put_u32_le(p, 6728, 1768710011) + k_put_u32_le(p, 6732, 1831036270) + k_put_u32_le(p, 6736, 1768448865) + k_put_u32_le(p, 6740, 175990126) + k_put_u32_le(p, 6744, 538976288) + k_put_u32_le(p, 6748, 538976288) + k_put_u32_le(p, 6752, 1886221407) + k_put_u32_le(p, 6756, 1601905725) + k_put_u32_le(p, 6760, 628125044) + k_put_u32_le(p, 6764, 712727589) + k_put_u32_le(p, 6768, 538970749) + k_put_u32_le(p, 6772, 538976288) + k_put_u32_le(p, 6776, 1834950688) + k_put_u32_le(p, 6780, 1701667182);
effect(mmap) fn init_w_106(p:int) -> int = k_put_u32_le(p, 6784, 1596466237) + k_put_u32_le(p, 6788, 1835627124) + k_put_u32_le(p, 6792, 1596203552) + k_put_u32_le(p, 6796, 577793396) + k_put_u32_le(p, 6800, 538970665) + k_put_u32_le(p, 6804, 538976288) + k_put_u32_le(p, 6808, 1633886240) + k_put_u32_le(p, 6812, 572548467) + k_put_u32_le(p, 6816, 1852661540) + k_put_u32_le(p, 6820, 577072481) + k_put_u32_le(p, 6824, 175008032) + k_put_u32_le(p, 6828, 538976288) + k_put_u32_le(p, 6832, 538976288) + k_put_u32_le(p, 6836, 656875552) + k_put_u32_le(p, 6840, 559622780) + k_put_u32_le(p, 6844, 1633299777);
effect(mmap) fn init_w_107(p:int) -> int = k_put_u32_le(p, 6848, 758151725) + k_put_u32_le(p, 6852, 710762297) + k_put_u32_le(p, 6856, 1834950697) + k_put_u32_le(p, 6860, 1701667182) + k_put_u32_le(p, 6864, 992092733) + k_put_u32_le(p, 6868, 1852793632) + k_put_u32_le(p, 6872, 1970170228) + k_put_u32_le(p, 6876, 171653989) + k_put_u32_le(p, 6880, 538976288) + k_put_u32_le(p, 6884, 538976288) + k_put_u32_le(p, 6888, 1667330917) + k_put_u32_le(p, 6892, 538976266) + k_put_u32_le(p, 6896, 538976288) + k_put_u32_le(p, 6900, 1852399392) + k_put_u32_le(p, 6904, 826109279) + k_put_u32_le(p, 6908, 538976266);
effect(mmap) fn init_w_108(p:int) -> int = k_put_u32_le(p, 6912, 538976288) + k_put_u32_le(p, 6916, 1868717856) + k_put_u32_le(p, 6920, 574454116) + k_put_u32_le(p, 6924, 538970658) + k_put_u32_le(p, 6928, 538976288) + k_put_u32_le(p, 6932, 1918836768) + k_put_u32_le(p, 6936, 1031041893) + k_put_u32_le(p, 6940, 1818196772) + k_put_u32_le(p, 6944, 593849961) + k_put_u32_le(p, 6948, 2105236522) + k_put_u32_le(p, 6952, 538976266) + k_put_u32_le(p, 6956, 538976288) + k_put_u32_le(p, 6960, 1935762208) + k_put_u32_le(p, 6964, 606216293) + k_put_u32_le(p, 6968, 1936028255) + k_put_u32_le(p, 6972, 1763713652);
effect(mmap) fn init_w_109(p:int) -> int = k_put_u32_le(p, 6976, 538970734) + k_put_u32_le(p, 6980, 538976288) + k_put_u32_le(p, 6984, 538976288) + k_put_u32_le(p, 6988, 662513450) + k_put_u32_le(p, 6992, 537536810) + k_put_u32_le(p, 6996, 538976288) + k_put_u32_le(p, 7000, 538976288) + k_put_u32_le(p, 7004, 1595940896) + k_put_u32_le(p, 7008, 2036625250) + k_put_u32_le(p, 7012, 1601905725) + k_put_u32_le(p, 7016, 1953719666) + k_put_u32_le(p, 7020, 2103190821) + k_put_u32_le(p, 7024, 537558314) + k_put_u32_le(p, 7028, 538976288) + k_put_u32_le(p, 7032, 538976288) + k_put_u32_le(p, 7036, 1595940896);
effect(mmap) fn init_w_110(p:int) -> int = k_put_u32_le(p, 7040, 1834970729) + k_put_u32_le(p, 7044, 537538621) + k_put_u32_le(p, 7048, 538976288) + k_put_u32_le(p, 7052, 538976288) + k_put_u32_le(p, 7056, 1595940896) + k_put_u32_le(p, 7060, 1937075302) + k_put_u32_le(p, 7064, 1634557800) + k_put_u32_le(p, 7068, 1852401763) + k_put_u32_le(p, 7072, 538970725) + k_put_u32_le(p, 7076, 538976288) + k_put_u32_le(p, 7080, 538976288) + k_put_u32_le(p, 7084, 993730592) + k_put_u32_le(p, 7088, 538976266) + k_put_u32_le(p, 7092, 538976288) + k_put_u32_le(p, 7096, 706748448) + k_put_u32_le(p, 7100, 538970665);
effect(mmap) fn init_w_111(p:int) -> int = k_put_u32_le(p, 7104, 538976288) + k_put_u32_le(p, 7108, 538976288) + k_put_u32_le(p, 7112, 1650401312) + k_put_u32_le(p, 7116, 1031365743) + k_put_u32_le(p, 7120, 1701994276) + k_put_u32_le(p, 7124, 537556083) + k_put_u32_le(p, 7128, 538976288) + k_put_u32_le(p, 7132, 538976288) + k_put_u32_le(p, 7136, 991961120) + k_put_u32_le(p, 7140, 538970683) + k_put_u32_le(p, 7144, 538976288) + k_put_u32_le(p, 7148, 1936007200) + k_put_u32_le(p, 7152, 537551713) + k_put_u32_le(p, 7156, 538976288) + k_put_u32_le(p, 7160, 991961120) + k_put_u32_le(p, 7164, 538970683);
effect(mmap) fn init_w_112(p:int) -> int = k_put_u32_le(p, 7168, 1936007200) + k_put_u32_le(p, 7172, 537551713) + k_put_u32_le(p, 7176, 1936483616) + k_put_u32_le(p, 7180, 538970725) + k_put_u32_le(p, 7184, 1633886240) + k_put_u32_le(p, 7188, 572548467) + k_put_u32_le(p, 7192, 1768709924) + k_put_u32_le(p, 7196, 539125102) + k_put_u32_le(p, 7200, 537554537) + k_put_u32_le(p, 7204, 538976288) + k_put_u32_le(p, 7208, 2099718688) + k_put_u32_le(p, 7212, 170469927) + k_put_u32_le(p, 7216, 538976288) + k_put_u32_le(p, 7220, 538976288) + k_put_u32_le(p, 7224, 1918988383) + k_put_u32_le(p, 7228, 2065972596);
effect(mmap) fn init_w_113(p:int) -> int = k_put_u32_le(p, 7232, 1852402783) + k_put_u32_le(p, 7236, 1545938277) + k_put_u32_le(p, 7240, 175975037) + k_put_u32_le(p, 7244, 538976288) + k_put_u32_le(p, 7248, 538976288) + k_put_u32_le(p, 7252, 1685021279) + k_put_u32_le(p, 7256, 606223737) + k_put_u32_le(p, 7260, 1685021279) + k_put_u32_le(p, 7264, 1596203129) + k_put_u32_le(p, 7268, 1953653104) + k_put_u32_le(p, 7272, 538970658) + k_put_u32_le(p, 7276, 538976288) + k_put_u32_le(p, 7280, 1767841824) + k_put_u32_le(p, 7284, 1030578030) + k_put_u32_le(p, 7288, 538970672) + k_put_u32_le(p, 7292, 538976288);
effect(mmap) fn init_w_114(p:int) -> int = k_put_u32_le(p, 7296, 1717510176) + k_put_u32_le(p, 7300, 1752397164) + k_put_u32_le(p, 7304, 1667329375) + k_put_u32_le(p, 7308, 1701734760) + k_put_u32_le(p, 7312, 538976266) + k_put_u32_le(p, 7316, 538976288) + k_put_u32_le(p, 7320, 171653920) + k_put_u32_le(p, 7324, 538976288) + k_put_u32_le(p, 7328, 690626592) + k_put_u32_le(p, 7332, 538976266) + k_put_u32_le(p, 7336, 538976288) + k_put_u32_le(p, 7340, 1868717856) + k_put_u32_le(p, 7344, 574454116) + k_put_u32_le(p, 7348, 1868717860) + k_put_u32_le(p, 7352, 606108004) + k_put_u32_le(p, 7356, 1852402783);
effect(mmap) fn init_w_115(p:int) -> int = k_put_u32_le(p, 7360, 537535077) + k_put_u32_le(p, 7364, 538976288) + k_put_u32_le(p, 7368, 991961120) + k_put_u32_le(p, 7372, 538970683) + k_put_u32_le(p, 7376, 1936007200) + k_put_u32_le(p, 7380, 537551713) + k_put_u32_le(p, 7384, 174679584) + k_put_u32_le(p, 7388, 1701736292) + k_put_u32_le(p, 7392, 572537888) + k_put_u32_le(p, 7396, 1380013092) + k_put_u32_le(p, 7400, 575948103) + k_put_u32_le(p, 7404, 572538400) + k_put_u32_le(p, 7408, 1380931364) + k_put_u32_le(p, 7412, 1634545483) + k_put_u32_le(p, 7416, 1852401763) + k_put_u32_le(p, 7420, 1949201253);
effect(mmap) fn init_w_116(p:int) -> int = k_put_u32_le(p, 7424, 170030707) + k_put_u32_le(p, 7428, 1396789258) + k_put_u32_le(p, 7432, 1027884371) + k_put_u32_le(p, 7436, 1176517424) + k_put_u32_le(p, 7440, 1162627393) + k_put_u32_le(p, 7444, 993017156) + k_put_u32_le(p, 7448, 1414485024) + k_put_u32_le(p, 7452, 809323585) + k_put_u32_le(p, 7456, 1768453898) + k_put_u32_le(p, 7460, 1226859884) + k_put_u32_le(p, 7464, 658330438) + k_put_u32_le(p, 7468, 1914709769) + k_put_u32_le(p, 7472, 543449445) + k_put_u32_le(p, 7476, 1595961901) + k_put_u32_le(p, 7480, 1595960941) + k_put_u32_le(p, 7484, 544173172);
effect(mmap) fn init_w_117(p:int) -> int = k_put_u32_le(p, 7488, 1768453215) + k_put_u32_le(p, 7492, 1852399392) + k_put_u32_le(p, 7496, 1952391273) + k_put_u32_le(p, 7500, 1935614061) + k_put_u32_le(p, 7504, 1851727981) + k_put_u32_le(p, 7508, 1851727987) + k_put_u32_le(p, 7512, 1679833972) + k_put_u32_le(p, 7516, 538970735) + k_put_u32_le(p, 7520, 1848451163) + k_put_u32_le(p, 7524, 2065965600) + k_put_u32_le(p, 7528, 980315487) + k_put_u32_le(p, 7532, 539131181) + k_put_u32_le(p, 7536, 2088509533) + k_put_u32_le(p, 7540, 1852793632) + k_put_u32_le(p, 7544, 1970170228) + k_put_u32_le(p, 7548, 538970725);
effect(mmap) fn init_w_118(p:int) -> int = k_put_u32_le(p, 7552, 1096044372) + k_put_u32_le(p, 7556, 673463628) + k_put_u32_le(p, 7560, 1414485032) + k_put_u32_le(p, 7564, 723536961) + k_put_u32_le(p, 7568, 690565408) + k_put_u32_le(p, 7572, 1763713034) + k_put_u32_le(p, 7576, 542842982) + k_put_u32_le(p, 7580, 1952392226) + k_put_u32_le(p, 7584, 539127660) + k_put_u32_le(p, 7588, 1394745405) + k_put_u32_le(p, 7592, 575686987) + k_put_u32_le(p, 7596, 540761376) + k_put_u32_le(p, 7600, 1852139636) + k_put_u32_le(p, 7604, 538976266) + k_put_u32_le(p, 7608, 1751344416) + k_put_u32_le(p, 7612, 1193418863);
effect(mmap) fn init_w_119(p:int) -> int = k_put_u32_le(p, 7616, 1095589715) + k_put_u32_le(p, 7620, 1313425475) + k_put_u32_le(p, 7624, 1380998981) + k_put_u32_le(p, 7628, 1027954255) + k_put_u32_le(p, 7632, 1346980691) + k_put_u32_le(p, 7636, 1667329312) + k_put_u32_le(p, 7640, 1701734760) + k_put_u32_le(p, 7644, 1834951741) + k_put_u32_le(p, 7648, 1953701998) + k_put_u32_le(p, 7652, 1936028769) + k_put_u32_le(p, 7656, 1851728957) + k_put_u32_le(p, 7660, 1042817139) + k_put_u32_le(p, 7664, 1634541624) + k_put_u32_le(p, 7668, 2020176500) + k_put_u32_le(p, 7672, 1835625504) + k_put_u32_le(p, 7676, 539587689);
effect(mmap) fn init_w_120(p:int) -> int = k_put_u32_le(p, 7680, 1701603686) + k_put_u32_le(p, 7684, 1096033341) + k_put_u32_le(p, 7688, 1413826386) + k_put_u32_le(p, 7692, 538970658) + k_put_u32_le(p, 7696, 1095770144) + k_put_u32_le(p, 7700, 1145394003) + k_put_u32_le(p, 7704, 673719357) + k_put_u32_le(p, 7708, 1397965136) + k_put_u32_le(p, 7712, 723534917) + k_put_u32_le(p, 7716, 690565408) + k_put_u32_le(p, 7720, 538976266) + k_put_u32_le(p, 7724, 1852793632) + k_put_u32_le(p, 7728, 1970170228) + k_put_u32_le(p, 7732, 538970725) + k_put_u32_le(p, 7736, 537553254) + k_put_u32_le(p, 7740, 1344545312);
effect(mmap) fn init_w_121(p:int) -> int = k_put_u32_le(p, 7744, 1598767937) + k_put_u32_le(p, 7748, 539116876) + k_put_u32_le(p, 7752, 540292725) + k_put_u32_le(p, 7756, 1952392226) + k_put_u32_le(p, 7760, 539127660) + k_put_u32_le(p, 7764, 1952392226) + k_put_u32_le(p, 7768, 539126120) + k_put_u32_le(p, 7772, 1767842850) + k_put_u32_le(p, 7776, 539126126) + k_put_u32_le(p, 7780, 1952392226) + k_put_u32_le(p, 7784, 572531309) + k_put_u32_le(p, 7788, 1836277540) + k_put_u32_le(p, 7792, 540942370) + k_put_u32_le(p, 7796, 1331110946) + k_put_u32_le(p, 7800, 1764707154) + k_put_u32_le(p, 7804, 1768042094);
effect(mmap) fn init_w_122(p:int) -> int = k_put_u32_le(p, 7808, 537535086) + k_put_u32_le(p, 7812, 1668439840) + k_put_u32_le(p, 7816, 573056061) + k_put_u32_le(p, 7820, 1380275748) + k_put_u32_le(p, 7824, 1162430025) + k_put_u32_le(p, 7828, 1008738898) + k_put_u32_le(p, 7832, 1461985824) + k_put_u32_le(p, 7836, 793465423) + k_put_u32_le(p, 7840, 1647210089) + k_put_u32_le(p, 7844, 539127401) + k_put_u32_le(p, 7848, 606216316) + k_put_u32_le(p, 7852, 1381975119) + k_put_u32_le(p, 7856, 574898501) + k_put_u32_le(p, 7860, 875981088) + k_put_u32_le(p, 7864, 538970665) + k_put_u32_le(p, 7868, 544499059);
effect(mmap) fn init_w_123(p:int) -> int = k_put_u32_le(p, 7872, 606088493) + k_put_u32_le(p, 7876, 996373087) + k_put_u32_le(p, 7880, 1668439840) + k_put_u32_le(p, 7884, 824451645) + k_put_u32_le(p, 7888, 538970658) + k_put_u32_le(p, 7892, 1528850025) + k_put_u32_le(p, 7896, 1596203552) + k_put_u32_le(p, 7900, 539124594) + k_put_u32_le(p, 7904, 807542845) + k_put_u32_le(p, 7908, 995958818) + k_put_u32_le(p, 7912, 1701344288) + k_put_u32_le(p, 7916, 538970734) + k_put_u32_le(p, 7920, 1095770144) + k_put_u32_le(p, 7924, 1145394003) + k_put_u32_le(p, 7928, 673719357) + k_put_u32_le(p, 7932, 1397965136);
effect(mmap) fn init_w_124(p:int) -> int = k_put_u32_le(p, 7936, 723534917) + k_put_u32_le(p, 7940, 690565408) + k_put_u32_le(p, 7944, 538976266) + k_put_u32_le(p, 7948, 1751344416) + k_put_u32_le(p, 7952, 1193418863) + k_put_u32_le(p, 7956, 1095589715) + k_put_u32_le(p, 7960, 1313425475) + k_put_u32_le(p, 7964, 1380998981) + k_put_u32_le(p, 7968, 1027954255) + k_put_u32_le(p, 7972, 1397965136) + k_put_u32_le(p, 7976, 1667329312) + k_put_u32_le(p, 7980, 1701734760) + k_put_u32_le(p, 7984, 1834951741) + k_put_u32_le(p, 7988, 1953701998) + k_put_u32_le(p, 7992, 1936028769) + k_put_u32_le(p, 7996, 1851728957);
effect(mmap) fn init_w_125(p:int) -> int = k_put_u32_le(p, 8000, 1920213107) + k_put_u32_le(p, 8004, 1030975073) + k_put_u32_le(p, 8008, 1953390372) + k_put_u32_le(p, 8012, 1029927456) + k_put_u32_le(p, 8016, 1768300592) + k_put_u32_le(p, 8020, 608003436) + k_put_u32_le(p, 8024, 1196573012) + k_put_u32_le(p, 8028, 170021957) + k_put_u32_le(p, 8032, 1818566688) + k_put_u32_le(p, 8036, 537552243) + k_put_u32_le(p, 8040, 1176510496) + k_put_u32_le(p, 8044, 1162627393) + k_put_u32_le(p, 8048, 673463620) + k_put_u32_le(p, 8052, 1229014568) + k_put_u32_le(p, 8056, 541345100) + k_put_u32_le(p, 8060, 691085355);
effect(mmap) fn init_w_126(p:int) -> int = k_put_u32_le(p, 8064, 538970665) + k_put_u32_le(p, 8068, 1918836768) + k_put_u32_le(p, 8072, 1869832549) + k_put_u32_le(p, 8076, 1663188334) + k_put_u32_le(p, 8080, 1600480367) + k_put_u32_le(p, 8084, 1668439844) + k_put_u32_le(p, 8088, 538970658) + k_put_u32_le(p, 8092, 1633886240) + k_put_u32_le(p, 8096, 572548467) + k_put_u32_le(p, 8100, 1668439844) + k_put_u32_le(p, 8104, 1852383266) + k_put_u32_le(p, 8108, 538976266) + k_put_u32_le(p, 8112, 874520608) + k_put_u32_le(p, 8116, 539570480) + k_put_u32_le(p, 8120, 1634038367) + k_put_u32_le(p, 8124, 1030647667);
effect(mmap) fn init_w_127(p:int) -> int = k_put_u32_le(p, 8128, 1919841570) + k_put_u32_le(p, 8132, 1751343461) + k_put_u32_le(p, 8136, 1701601889) + k_put_u32_le(p, 8140, 1635021663) + k_put_u32_le(p, 8144, 539125108) + k_put_u32_le(p, 8148, 537541435) + k_put_u32_le(p, 8152, 538976288) + k_put_u32_le(p, 8156, 842019872) + k_put_u32_le(p, 8160, 1918836777) + k_put_u32_le(p, 8164, 1869832549) + k_put_u32_le(p, 8168, 1679965550) + k_put_u32_le(p, 8172, 1818517861) + k_put_u32_le(p, 8176, 1600873327) + k_put_u32_le(p, 8180, 1952543859) + k_put_u32_le(p, 8184, 991961701) + k_put_u32_le(p, 8188, 538970683);
effect(mmap) fn init_w_128(p:int) -> int = k_put_u32_le(p, 8192, 538976288) + k_put_u32_le(p, 8196, 691220532) + k_put_u32_le(p, 8200, 1701994272) + k_put_u32_le(p, 8204, 1852797793) + k_put_u32_le(p, 8208, 1702109757) + k_put_u32_le(p, 8212, 1852403058) + k_put_u32_le(p, 8216, 1700752481) + k_put_u32_le(p, 8220, 1885430643) + k_put_u32_le(p, 8224, 991961701) + k_put_u32_le(p, 8228, 538970683) + k_put_u32_le(p, 8232, 538976288) + k_put_u32_le(p, 8236, 691286068) + k_put_u32_le(p, 8240, 1701994272) + k_put_u32_le(p, 8244, 1852797793) + k_put_u32_le(p, 8248, 1768694333) + k_put_u32_le(p, 8252, 1869374838);
effect(mmap) fn init_w_129(p:int) -> int = k_put_u32_le(p, 8256, 1851747171) + k_put_u32_le(p, 8260, 1634754415) + k_put_u32_le(p, 8264, 1952409716) + k_put_u32_le(p, 8268, 1702125423) + k_put_u32_le(p, 8272, 1852403058) + k_put_u32_le(p, 8276, 539126881) + k_put_u32_le(p, 8280, 537541435) + k_put_u32_le(p, 8284, 1696604192) + k_put_u32_le(p, 8288, 174285171) + k_put_u32_le(p, 8292, 538976288) + k_put_u32_le(p, 8296, 1869112165) + k_put_u32_le(p, 8300, 1397170720) + k_put_u32_le(p, 8304, 1128353119) + k_put_u32_le(p, 8308, 1162758472) + k_put_u32_le(p, 8312, 1330794591) + k_put_u32_le(p, 8316, 1178420566);
effect(mmap) fn init_w_130(p:int) -> int = k_put_u32_le(p, 8320, 541870401) + k_put_u32_le(p, 8324, 1751343469) + k_put_u32_le(p, 8328, 1030057577) + k_put_u32_le(p, 8332, 1852661540) + k_put_u32_le(p, 8336, 1635021600) + k_put_u32_le(p, 8340, 1030972788) + k_put_u32_le(p, 8344, 1936613156) + k_put_u32_le(p, 8348, 1634890784) + k_put_u32_le(p, 8352, 608007022) + k_put_u32_le(p, 8356, 544501343) + k_put_u32_le(p, 8360, 608002930) + k_put_u32_le(p, 8364, 543388255) + k_put_u32_le(p, 8368, 1935762802) + k_put_u32_le(p, 8372, 608005743) + k_put_u32_le(p, 8376, 1634038367) + k_put_u32_le(p, 8380, 544108403);
effect(mmap) fn init_w_131(p:int) -> int = k_put_u32_le(p, 8384, 1701603686) + k_put_u32_le(p, 8388, 1096033341) + k_put_u32_le(p, 8392, 1413826386) + k_put_u32_le(p, 8396, 641605666) + k_put_u32_le(p, 8400, 538970674) + k_put_u32_le(p, 8404, 1678403942) + k_put_u32_le(p, 8408, 543518319) + k_put_u32_le(p, 8412, 606216252) + k_put_u32_le(p, 8416, 1263685463) + k_put_u32_le(p, 8420, 1667329327) + k_put_u32_le(p, 8424, 1701734760) + k_put_u32_le(p, 8428, 1936993907) + k_put_u32_le(p, 8432, 168436342) + k_put_u32_le(p, 8436, 1528850025) + k_put_u32_le(p, 8440, 1176773152) + k_put_u32_le(p, 8444, 1162627393);
effect(mmap) fn init_w_132(p:int) -> int = k_put_u32_le(p, 8448, 757080644) + k_put_u32_le(p, 8452, 807433319) + k_put_u32_le(p, 8456, 540761376) + k_put_u32_le(p, 8460, 1852139636) + k_put_u32_le(p, 8464, 1696604170) + k_put_u32_le(p, 8468, 544500088) + k_put_u32_le(p, 8472, 1768294961) + k_put_u32_le(p, 8476, 1769497866) + k_put_u32_le(p, 8480, 170926196) + k_put_u32_le(p, 8484, 0);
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
