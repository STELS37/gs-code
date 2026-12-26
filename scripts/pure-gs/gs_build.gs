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
// gs-build.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 12).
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
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 1768042354) + k_put_u32_le(p, 68, 1932474990) + k_put_u32_le(p, 72, 980314466) + k_put_u32_le(p, 76, 1852400175) + k_put_u32_le(p, 80, 1297041408) + k_put_u32_le(p, 84, 1915698501) + k_put_u32_le(p, 88, 7630703) + k_put_u32_le(p, 92, 1096762188) + k_put_u32_le(p, 96, 1128090700) + k_put_u32_le(p, 100, 790700800) + k_put_u32_le(p, 104, 795765090) + k_put_u32_le(p, 108, 587884659) + k_put_u32_le(p, 112, 1919244832) + k_put_u32_le(p, 116, 1701064047) + k_put_u32_le(p, 120, 1684956528) + k_put_u32_le(p, 124, 2036559461);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 1920299040) + k_put_u32_le(p, 132, 1397173605) + k_put_u32_le(p, 136, 1819634976) + k_put_u32_le(p, 140, 1831692660) + k_put_u32_le(p, 144, 1819632751) + k_put_u32_le(p, 148, 1969365093) + k_put_u32_le(p, 152, 543452265) + k_put_u32_le(p, 156, 1986622052) + k_put_u32_le(p, 160, 673215077) + k_put_u32_le(p, 164, 1310748526) + k_put_u32_le(p, 168, 744842351) + k_put_u32_le(p, 172, 544173600) + k_put_u32_le(p, 176, 1752463696) + k_put_u32_le(p, 180, 539782767) + k_put_u32_le(p, 184, 1814065006) + k_put_u32_le(p, 188, 694379113);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 539167278) + k_put_u32_le(p, 196, 1869833554) + k_put_u32_le(p, 200, 1936029292) + k_put_u32_le(p, 204, 1634890784) + k_put_u32_le(p, 208, 1953067886) + k_put_u32_le(p, 212, 543520361) + k_put_u32_le(p, 216, 1886218592) + k_put_u32_le(p, 220, 544502383) + k_put_u32_le(p, 224, 795112563) + k_put_u32_le(p, 228, 1835101756) + k_put_u32_le(p, 232, 543178341) + k_put_u32_le(p, 236, 543452769) + k_put_u32_le(p, 240, 1633906540) + k_put_u32_le(p, 244, 1767907436) + k_put_u32_le(p, 248, 1919905901) + k_put_u32_le(p, 252, 773988468);
effect(mmap) fn init_w_4(p:int) -> int = k_put_u32_le(p, 256, 1952542767) + k_put_u32_le(p, 260, 1936141928) + k_put_u32_le(p, 264, 1679843362) + k_put_u32_le(p, 268, 1667592809) + k_put_u32_le(p, 272, 1702259060) + k_put_u32_le(p, 276, 539167347) + k_put_u32_le(p, 280, 1767991137) + k_put_u32_le(p, 284, 544502638) + k_put_u32_le(p, 288, 795112563) + k_put_u32_le(p, 292, 1768841581) + k_put_u32_le(p, 296, 1953719654) + k_put_u32_le(p, 300, 1987277870) + k_put_u32_le(p, 304, 544106784) + k_put_u32_le(p, 308, 1702126948) + k_put_u32_le(p, 312, 1852403058) + k_put_u32_le(p, 316, 1769239401);
effect(mmap) fn init_w_5(p:int) -> int = k_put_u32_le(p, 320, 1869881443) + k_put_u32_le(p, 324, 1869377392) + k_put_u32_le(p, 328, 1633904999) + k_put_u32_le(p, 332, 1919885420) + k_put_u32_le(p, 336, 544367972) + k_put_u32_le(p, 340, 1752459639) + k_put_u32_le(p, 344, 1668899616) + k_put_u32_le(p, 348, 1679844716) + k_put_u32_le(p, 352, 1667593317) + k_put_u32_le(p, 356, 1852795252) + k_put_u32_le(p, 360, 539167276) + k_put_u32_le(p, 364, 1769108595) + k_put_u32_le(p, 368, 1763734384) + k_put_u32_le(p, 372, 1919905901) + k_put_u32_le(p, 376, 1768693876) + k_put_u32_le(p, 380, 544433518);
effect(mmap) fn init_w_6(p:int) -> int = k_put_u32_le(p, 384, 1869901417) + k_put_u32_le(p, 388, 1948279072) + k_put_u32_le(p, 392, 1869639013) + k_put_u32_le(p, 396, 2037539186) + k_put_u32_le(p, 400, 1953391904) + k_put_u32_le(p, 404, 1713404274) + k_put_u32_le(p, 408, 744844393) + k_put_u32_le(p, 412, 1684955424) + k_put_u32_le(p, 416, 1986947360) + k_put_u32_le(p, 420, 1936026479) + k_put_u32_le(p, 424, 762537760) + k_put_u32_le(p, 428, 1718379891) + k_put_u32_le(p, 432, 1953722216) + k_put_u32_le(p, 436, 1836016429) + k_put_u32_le(p, 440, 1701603696) + k_put_u32_le(p, 444, 778597166);
effect(mmap) fn init_w_7(p:int) -> int = k_put_u32_le(p, 448, 587866890) + k_put_u32_le(p, 452, 1634948384) + k_put_u32_le(p, 456, 171599207) + k_put_u32_le(p, 460, 538976291) + k_put_u32_le(p, 464, 1769104243) + k_put_u32_le(p, 468, 796095600) + k_put_u32_le(p, 472, 1647145831) + k_put_u32_le(p, 476, 1684826485) + k_put_u32_le(p, 480, 543716142) + k_put_u32_le(p, 484, 1768697133) + k_put_u32_le(p, 488, 1932358771) + k_put_u32_le(p, 492, 587883636) + k_put_u32_le(p, 496, 1931485216) + k_put_u32_le(p, 500, 1885958755) + k_put_u32_le(p, 504, 1731162996) + k_put_u32_le(p, 508, 1969368435);
effect(mmap) fn init_w_8(p:int) -> int = k_put_u32_le(p, 512, 778333289) + k_put_u32_le(p, 516, 757098611) + k_put_u32_le(p, 520, 1936288813) + k_put_u32_le(p, 524, 1701064052) + k_put_u32_le(p, 528, 1008759664) + k_put_u32_le(p, 532, 1920233061) + k_put_u32_le(p, 536, 1936141945) + k_put_u32_le(p, 540, 539167294) + k_put_u32_le(p, 544, 1668489248) + k_put_u32_le(p, 548, 1953524082) + k_put_u32_le(p, 552, 1936142195) + k_put_u32_le(p, 556, 1769300525) + k_put_u32_le(p, 560, 1932420204) + k_put_u32_le(p, 564, 1698439272) + k_put_u32_le(p, 568, 2037544046) + k_put_u32_le(p, 572, 1047750446);
effect(mmap) fn init_w_9(p:int) -> int = k_put_u32_le(p, 576, 1970224160) + k_put_u32_le(p, 580, 1953853556) + k_put_u32_le(p, 584, 1718379822) + k_put_u32_le(p, 588, 1734025278) + k_put_u32_le(p, 592, 1702047091) + k_put_u32_le(p, 596, 1869112940) + k_put_u32_le(p, 600, 1663923315) + k_put_u32_le(p, 604, 1768975727) + k_put_u32_le(p, 608, 1932420460) + k_put_u32_le(p, 612, 1886330984) + k_put_u32_le(p, 616, 1852795252) + k_put_u32_le(p, 620, 774778483) + k_put_u32_le(p, 624, 1930037853) + k_put_u32_le(p, 628, 757101669) + k_put_u32_le(p, 632, 168457573) + k_put_u32_le(p, 636, 1230127955);
effect(mmap) fn init_w_10(p:int) -> int = k_put_u32_le(p, 640, 1147098192) + k_put_u32_le(p, 644, 574444105) + k_put_u32_le(p, 648, 1163033380) + k_put_u32_le(p, 652, 1381977936) + k_put_u32_le(p, 656, 978603855) + k_put_u32_le(p, 660, 774843949) + k_put_u32_le(p, 664, 774843951) + k_put_u32_le(p, 668, 1668493181) + k_put_u32_le(p, 672, 1953524082) + k_put_u32_le(p, 676, 1376395891) + k_put_u32_le(p, 680, 1599360847) + k_put_u32_le(p, 684, 1028802884) + k_put_u32_le(p, 688, 1596466210) + k_put_u32_le(p, 692, 574451812) + k_put_u32_le(p, 696, 1380143908) + k_put_u32_le(p, 700, 1599361097);
effect(mmap) fn init_w_11(p:int) -> int = k_put_u32_le(p, 704, 575818052) + k_put_u32_le(p, 708, 1683955771) + k_put_u32_le(p, 712, 606223728) + k_put_u32_le(p, 716, 1885626235) + k_put_u32_le(p, 720, 578629413) + k_put_u32_le(p, 724, 1633886267) + k_put_u32_le(p, 728, 572548467) + k_put_u32_le(p, 732, 1885626148) + k_put_u32_le(p, 736, 1852383266) + k_put_u32_le(p, 740, 690102816) + k_put_u32_le(p, 744, 1769107488) + k_put_u32_le(p, 748, 543585390) + k_put_u32_le(p, 752, 1851535143) + k_put_u32_le(p, 756, 993730599) + k_put_u32_le(p, 760, 707734048) + k_put_u32_le(p, 764, 1683955753);
effect(mmap) fn init_w_12(p:int) -> int = k_put_u32_le(p, 768, 606223716) + k_put_u32_le(p, 772, 1885626235) + k_put_u32_le(p, 776, 2099916581) + k_put_u32_le(p, 780, 1881160482) + k_put_u32_le(p, 784, 1953393010) + k_put_u32_le(p, 788, 623321190) + k_put_u32_le(p, 792, 661544051) + k_put_u32_le(p, 796, 2065965600) + k_put_u32_le(p, 800, 979657823) + k_put_u32_le(p, 804, 578629421) + k_put_u32_le(p, 808, 540752672) + k_put_u32_le(p, 812, 1881155882) + k_put_u32_le(p, 816, 1953393010) + k_put_u32_le(p, 820, 774316134) + k_put_u32_le(p, 824, 539455068) + k_put_u32_le(p, 828, 1696611131);
effect(mmap) fn init_w_13(p:int) -> int = k_put_u32_le(p, 832, 694378867) + k_put_u32_le(p, 836, 1095567906) + k_put_u32_le(p, 840, 1162234190) + k_put_u32_le(p, 844, 574444627) + k_put_u32_le(p, 848, 1330598436) + k_put_u32_le(p, 852, 1229217620) + k_put_u32_le(p, 856, 1953705810) + k_put_u32_le(p, 860, 1634545508) + k_put_u32_le(p, 864, 1701210478) + k_put_u32_le(p, 868, 1949201523) + k_put_u32_le(p, 872, 170030707) + k_put_u32_le(p, 876, 1347243843) + k_put_u32_le(p, 880, 1380273225) + k_put_u32_le(p, 884, 1394876989) + k_put_u32_le(p, 888, 1346982467) + k_put_u32_le(p, 892, 1229217620);
effect(mmap) fn init_w_14(p:int) -> int = k_put_u32_le(p, 896, 1936142162) + k_put_u32_le(p, 900, 1818587949) + k_put_u32_le(p, 904, 1936681062) + k_put_u32_le(p, 908, 1868770676) + k_put_u32_le(p, 912, 1818849389) + k_put_u32_le(p, 916, 1752378981) + k_put_u32_le(p, 920, 1163004450) + k_put_u32_le(p, 924, 1146244931) + k_put_u32_le(p, 928, 1464814687) + k_put_u32_le(p, 932, 574444101) + k_put_u32_le(p, 936, 1380143908) + k_put_u32_le(p, 940, 1599361097) + k_put_u32_le(p, 944, 793921860) + k_put_u32_le(p, 948, 1701999984) + k_put_u32_le(p, 952, 796092205) + k_put_u32_le(p, 956, 1918858087);
effect(mmap) fn init_w_15(p:int) -> int = k_put_u32_le(p, 960, 1919902565) + k_put_u32_le(p, 964, 1869373284) + k_put_u32_le(p, 968, 1601332599) + k_put_u32_le(p, 972, 778660963) + k_put_u32_le(p, 976, 577137765) + k_put_u32_le(p, 980, 1296388874) + k_put_u32_le(p, 984, 1230261825) + k_put_u32_le(p, 988, 1330405187) + k_put_u32_le(p, 992, 1028801879) + k_put_u32_le(p, 996, 1129522210) + k_put_u32_le(p, 1000, 1414547794) + k_put_u32_le(p, 1004, 1380533343) + k_put_u32_le(p, 1008, 1920299055) + k_put_u32_le(p, 1012, 1936141669) + k_put_u32_le(p, 1016, 1601398575) + k_put_u32_le(p, 1020, 1634559347);
effect(mmap) fn init_w_16(p:int) -> int = k_put_u32_le(p, 1024, 1667855470) + k_put_u32_le(p, 1028, 2003790943) + k_put_u32_le(p, 1032, 1667199589) + k_put_u32_le(p, 1036, 1697540460) + k_put_u32_le(p, 1040, 170026604) + k_put_u32_le(p, 1044, 1162233413) + k_put_u32_le(p, 1048, 1113543747) + k_put_u32_le(p, 1052, 574441040) + k_put_u32_le(p, 1056, 1380143908) + k_put_u32_le(p, 1060, 1599361097) + k_put_u32_le(p, 1064, 793921860) + k_put_u32_le(p, 1068, 1701999984) + k_put_u32_le(p, 1072, 796092205) + k_put_u32_le(p, 1076, 1700754279) + k_put_u32_le(p, 1080, 1667589734) + k_put_u32_le(p, 1084, 1885495156);
effect(mmap) fn init_w_17(p:int) -> int = k_put_u32_le(p, 1088, 1818451814) + k_put_u32_le(p, 1092, 1818570345) + k_put_u32_le(p, 1096, 168436326) + k_put_u32_le(p, 1100, 1528850025) + k_put_u32_le(p, 1104, 757080352) + k_put_u32_le(p, 1108, 606216294) + k_put_u32_le(p, 1112, 1229865293) + k_put_u32_le(p, 1116, 1414743366) + k_put_u32_le(p, 1120, 995958818) + k_put_u32_le(p, 1124, 1701344288) + k_put_u32_le(p, 1128, 538970734) + k_put_u32_le(p, 1132, 1869112165) + k_put_u32_le(p, 1136, 1397170720) + k_put_u32_le(p, 1140, 1230324319) + k_put_u32_le(p, 1144, 1163871308) + k_put_u32_le(p, 1148, 1380930130);
effect(mmap) fn init_w_18(p:int) -> int = k_put_u32_le(p, 1152, 1768759354) + k_put_u32_le(p, 1156, 1852404595) + k_put_u32_le(p, 1160, 1953701991) + k_put_u32_le(p, 1164, 1651076196) + k_put_u32_le(p, 1168, 1851878688) + k_put_u32_le(p, 1172, 1936025193) + k_put_u32_le(p, 1176, 606091892) + k_put_u32_le(p, 1180, 1229865293) + k_put_u32_le(p, 1184, 1414743366) + k_put_u32_le(p, 1188, 641605666) + k_put_u32_le(p, 1192, 538970674) + k_put_u32_le(p, 1196, 1953069157) + k_put_u32_le(p, 1200, 1711943968) + k_put_u32_le(p, 1204, 1718159977) + k_put_u32_le(p, 1208, 555768608) + k_put_u32_le(p, 1212, 543567136);
effect(mmap) fn init_w_19(p:int) -> int = k_put_u32_le(p, 1216, 1329800226) + k_put_u32_le(p, 1220, 1279873101) + k_put_u32_le(p, 1224, 539120197) + k_put_u32_le(p, 1228, 1948269405) + k_put_u32_le(p, 1232, 175007080) + k_put_u32_le(p, 1236, 1667571744) + k_put_u32_le(p, 1240, 572551016) + k_put_u32_le(p, 1244, 1113543495) + k_put_u32_le(p, 1248, 1145850197) + k_put_u32_le(p, 1252, 1381123423) + k_put_u32_le(p, 1256, 540693071) + k_put_u32_le(p, 1260, 1936943469) + k_put_u32_le(p, 1264, 543649385) + k_put_u32_le(p, 1268, 1886220131) + k_put_u32_le(p, 1272, 1919249513) + k_put_u32_le(p, 1276, 1769104416);
effect(mmap) fn init_w_20(p:int) -> int = k_put_u32_le(p, 1280, 980575606) + k_put_u32_le(p, 1284, 1329800224) + k_put_u32_le(p, 1288, 1279873101) + k_put_u32_le(p, 1292, 539120197) + k_put_u32_le(p, 1296, 171058750) + k_put_u32_le(p, 1300, 2019893280) + k_put_u32_le(p, 1304, 824210537) + k_put_u32_le(p, 1308, 174679562) + k_put_u32_le(p, 1312, 1146047754) + k_put_u32_le(p, 1316, 1646411077) + k_put_u32_le(p, 1320, 1684826485) + k_put_u32_le(p, 1324, 1718159906) + k_put_u32_le(p, 1328, 572545824) + k_put_u32_le(p, 1332, 539108132) + k_put_u32_le(p, 1336, 544500781) + k_put_u32_le(p, 1340, 995958833);
effect(mmap) fn init_w_21(p:int) -> int = k_put_u32_le(p, 1344, 1701344288) + k_put_u32_le(p, 1348, 538970734) + k_put_u32_le(p, 1352, 1869112165) + k_put_u32_le(p, 1356, 1934959136) + k_put_u32_le(p, 1360, 979724129) + k_put_u32_le(p, 1364, 1919120160) + k_put_u32_le(p, 1368, 1937010793) + k_put_u32_le(p, 1372, 762537775) + k_put_u32_le(p, 1376, 1818850658) + k_put_u32_le(p, 1380, 1752378980) + k_put_u32_le(p, 1384, 757947168) + k_put_u32_le(p, 1388, 1953720684) + k_put_u32_le(p, 1392, 1685353261) + k_put_u32_le(p, 1396, 1814900092) + k_put_u32_le(p, 1400, 762606441) + k_put_u32_le(p, 1404, 1936745828);
effect(mmap) fn init_w_22(p:int) -> int = k_put_u32_le(p, 1408, 1852128288) + k_put_u32_le(p, 1412, 779711092) + k_put_u32_le(p, 1416, 2084467559) + k_put_u32_le(p, 1420, 1953391932) + k_put_u32_le(p, 1424, 1731098994) + k_put_u32_le(p, 1428, 1008746099) + k_put_u32_le(p, 1432, 1886680431) + k_put_u32_le(p, 1436, 1697543285) + k_put_u32_le(p, 1440, 540960364) + k_put_u32_le(p, 1444, 1953525595) + k_put_u32_le(p, 1448, 774778483) + k_put_u32_le(p, 1452, 539123037) + k_put_u32_le(p, 1456, 171058750) + k_put_u32_le(p, 1460, 2019893280) + k_put_u32_le(p, 1464, 840987753) + k_put_u32_le(p, 1468, 174679562);
effect(mmap) fn init_w_23(p:int) -> int = k_put_u32_le(p, 1472, 1935762186) + k_put_u32_le(p, 1476, 606216293) + k_put_u32_le(p, 1480, 1763713585) + k_put_u32_le(p, 1484, 538970734) + k_put_u32_le(p, 1488, 1768697133) + k_put_u32_le(p, 1492, 1932358771) + k_put_u32_le(p, 1496, 170484852) + k_put_u32_le(p, 1500, 538976288) + k_put_u32_le(p, 1504, 544498019) + k_put_u32_le(p, 1508, 1095574562) + k_put_u32_le(p, 1512, 1162234190) + k_put_u32_le(p, 1516, 170021971) + k_put_u32_le(p, 1520, 538976288) + k_put_u32_le(p, 1524, 1953069157) + k_put_u32_le(p, 1528, 537538592) + k_put_u32_le(p, 1532, 991961120);
effect(mmap) fn init_w_24(p:int) -> int = k_put_u32_le(p, 1536, 538970683) + k_put_u32_le(p, 1540, 1768697133) + k_put_u32_le(p, 1544, 1680700531) + k_put_u32_le(p, 1548, 695431269) + k_put_u32_le(p, 1552, 538976266) + k_put_u32_le(p, 1556, 543582496) + k_put_u32_le(p, 1560, 606216283) + k_put_u32_le(p, 1564, 757080611) + k_put_u32_le(p, 1568, 840987756) + k_put_u32_le(p, 1572, 540761376) + k_put_u32_le(p, 1576, 1852139636) + k_put_u32_le(p, 1580, 538976266) + k_put_u32_le(p, 1584, 1696604192) + k_put_u32_le(p, 1588, 544172131) + k_put_u32_le(p, 1592, 1634948386) + k_put_u32_le(p, 1596, 540697959);
effect(mmap) fn init_w_25(p:int) -> int = k_put_u32_le(p, 1600, 1769104243) + k_put_u32_le(p, 1604, 796095600) + k_put_u32_le(p, 1608, 1647145831) + k_put_u32_le(p, 1612, 1684826485) + k_put_u32_le(p, 1616, 543716142) + k_put_u32_le(p, 1620, 1768697133) + k_put_u32_le(p, 1624, 1680700531) + k_put_u32_le(p, 1628, 544436325) + k_put_u32_le(p, 1632, 1953391932) + k_put_u32_le(p, 1636, 1731098994) + k_put_u32_le(p, 1640, 539115123) + k_put_u32_le(p, 1644, 171058750) + k_put_u32_le(p, 1648, 538976288) + k_put_u32_le(p, 1652, 2019893280) + k_put_u32_le(p, 1656, 840987753) + k_put_u32_le(p, 1660, 538976266);
effect(mmap) fn init_w_26(p:int) -> int = k_put_u32_le(p, 1664, 174679584) + k_put_u32_le(p, 1668, 538976288) + k_put_u32_le(p, 1672, 1162104653) + k_put_u32_le(p, 1676, 1768694333) + k_put_u32_le(p, 1680, 1680700531) + k_put_u32_le(p, 1684, 577990757) + k_put_u32_le(p, 1688, 538976266) + k_put_u32_le(p, 1692, 1414415648) + k_put_u32_le(p, 1696, 574445906) + k_put_u32_le(p, 1700, 170013220) + k_put_u32_le(p, 1704, 538976288) + k_put_u32_le(p, 1708, 1028937039) + k_put_u32_le(p, 1712, 537535010) + k_put_u32_le(p, 1716, 1931485216) + k_put_u32_le(p, 1720, 1952868712) + k_put_u32_le(p, 1724, 537539104);
effect(mmap) fn init_w_27(p:int) -> int = k_put_u32_le(p, 1728, 991961120) + k_put_u32_le(p, 1732, 538970683) + k_put_u32_le(p, 1736, 537536810) + k_put_u32_le(p, 1740, 1763713056) + k_put_u32_le(p, 1744, 542842982) + k_put_u32_le(p, 1748, 572728354) + k_put_u32_le(p, 1752, 1953246496) + k_put_u32_le(p, 1756, 1562391072) + k_put_u32_le(p, 1760, 1752440891) + k_put_u32_le(p, 1764, 537554533) + k_put_u32_le(p, 1768, 538976288) + k_put_u32_le(p, 1772, 1751344416) + k_put_u32_le(p, 1776, 1428299887) + k_put_u32_le(p, 1780, 1701273971) + k_put_u32_le(p, 1784, 1668489274) + k_put_u32_le(p, 1788, 1953524082);
effect(mmap) fn init_w_28(p:int) -> int = k_put_u32_le(p, 1792, 1936142195) + k_put_u32_le(p, 1796, 1769300525) + k_put_u32_le(p, 1800, 1932420204) + k_put_u32_le(p, 1804, 1698439272) + k_put_u32_le(p, 1808, 2037544046) + k_put_u32_le(p, 1812, 1047750446) + k_put_u32_le(p, 1816, 1970224160) + k_put_u32_le(p, 1820, 1953853556) + k_put_u32_le(p, 1824, 1718379822) + k_put_u32_le(p, 1828, 1734025278) + k_put_u32_le(p, 1832, 1702047091) + k_put_u32_le(p, 1836, 1869112940) + k_put_u32_le(p, 1840, 1663923315) + k_put_u32_le(p, 1844, 1768975727) + k_put_u32_le(p, 1848, 1932420460) + k_put_u32_le(p, 1852, 1886330984);
effect(mmap) fn init_w_29(p:int) -> int = k_put_u32_le(p, 1856, 1852795252) + k_put_u32_le(p, 1860, 774778483) + k_put_u32_le(p, 1864, 1042293341) + k_put_u32_le(p, 1868, 537539110) + k_put_u32_le(p, 1872, 538976288) + k_put_u32_le(p, 1876, 1769497888) + k_put_u32_le(p, 1880, 171057268) + k_put_u32_le(p, 1884, 538976288) + k_put_u32_le(p, 1888, 537553254) + k_put_u32_le(p, 1892, 1159733280) + k_put_u32_le(p, 1896, 1498567758) + k_put_u32_le(p, 1900, 824451645) + k_put_u32_le(p, 1904, 538970658) + k_put_u32_le(p, 1908, 1431248928) + k_put_u32_le(p, 1912, 606223700) + k_put_u32_le(p, 1916, 537535026);
effect(mmap) fn init_w_30(p:int) -> int = k_put_u32_le(p, 1920, 1931485216) + k_put_u32_le(p, 1924, 1952868712) + k_put_u32_le(p, 1928, 537539104) + k_put_u32_le(p, 1932, 991961120) + k_put_u32_le(p, 1936, 1936001595) + k_put_u32_le(p, 1940, 168452961) + k_put_u32_le(p, 1944, 1528850025) + k_put_u32_le(p, 1948, 757080352) + k_put_u32_le(p, 1952, 606216294) + k_put_u32_le(p, 1956, 1381256773) + k_put_u32_le(p, 1960, 1562387033) + k_put_u32_le(p, 1964, 1752440891) + k_put_u32_le(p, 1968, 537554533) + k_put_u32_le(p, 1972, 1751344416) + k_put_u32_le(p, 1976, 1193418863) + k_put_u32_le(p, 1980, 1430413139);
effect(mmap) fn init_w_31(p:int) -> int = k_put_u32_le(p, 1984, 1598311497) + k_put_u32_le(p, 1988, 1330795077) + k_put_u32_le(p, 1992, 1830828626) + k_put_u32_le(p, 1996, 1769173865) + k_put_u32_le(p, 2000, 1696622446) + k_put_u32_le(p, 2004, 2037544046) + k_put_u32_le(p, 2008, 1970238240) + k_put_u32_le(p, 2012, 979723122) + k_put_u32_le(p, 2016, 1313154080) + k_put_u32_le(p, 2020, 576279124) + k_put_u32_le(p, 2024, 841367072) + k_put_u32_le(p, 2028, 1696604170) + k_put_u32_le(p, 2032, 544500088) + k_put_u32_le(p, 2036, 1768294961) + k_put_u32_le(p, 2040, 1802308106) + k_put_u32_le(p, 2044, 544368996);
effect(mmap) fn init_w_32(p:int) -> int = k_put_u32_le(p, 2048, 572551213) + k_put_u32_le(p, 2052, 1330598436) + k_put_u32_le(p, 2056, 1229217620) + k_put_u32_le(p, 2060, 1731080018) + k_put_u32_le(p, 2064, 1633889651) + k_put_u32_le(p, 2068, 577071203) + k_put_u32_le(p, 2072, 1380931338) + k_put_u32_le(p, 2076, 606223691) + k_put_u32_le(p, 2080, 1414483794) + k_put_u32_le(p, 2084, 1380533343) + k_put_u32_le(p, 2088, 1936141871) + k_put_u32_le(p, 2092, 1667326765) + k_put_u32_le(p, 2096, 774858088) + k_put_u32_le(p, 2100, 1647145831) + k_put_u32_le(p, 2104, 1684826485) + k_put_u32_le(p, 2108, 572793901);
effect(mmap) fn init_w_33(p:int) -> int = k_put_u32_le(p, 2112, 544043530) + k_put_u32_le(p, 2116, 543584813) + k_put_u32_le(p, 2120, 1331110946) + k_put_u32_le(p, 2124, 170019666) + k_put_u32_le(p, 2128, 1768188781) + k_put_u32_le(p, 2132, 1882005618) + k_put_u32_le(p, 2136, 1461985824) + k_put_u32_le(p, 2140, 575361615) + k_put_u32_le(p, 2144, 1634890762) + k_put_u32_le(p, 2148, 1915166832) + k_put_u32_le(p, 2152, 1915560045) + k_put_u32_le(p, 2156, 606216294) + k_put_u32_le(p, 2160, 1263685463) + k_put_u32_le(p, 2164, 1159735074) + k_put_u32_le(p, 2168, 542394712) + k_put_u32_le(p, 2172, 542135624);
effect(mmap) fn init_w_34(p:int) -> int = k_put_u32_le(p, 2176, 542395977) + k_put_u32_le(p, 2180, 1297237332) + k_put_u32_le(p, 2184, 1633880586) + k_put_u32_le(p, 2188, 1601073006) + k_put_u32_le(p, 2192, 1752457584) + k_put_u32_le(p, 2196, 2065705256) + k_put_u32_le(p, 2200, 1595940874) + k_put_u32_le(p, 2204, 574451811) + k_put_u32_le(p, 2208, 170012964) + k_put_u32_le(p, 2212, 1667178528) + k_put_u32_le(p, 2216, 606223716) + k_put_u32_le(p, 2220, 543449896) + k_put_u32_le(p, 2224, 1596466210) + k_put_u32_le(p, 2228, 574451812) + k_put_u32_le(p, 2232, 1885560612) + k_put_u32_le(p, 2236, 1595947810);
effect(mmap) fn init_w_35(p:int) -> int = k_put_u32_le(p, 2240, 574451812) + k_put_u32_le(p, 2244, 1683979044) + k_put_u32_le(p, 2248, 2100241776) + k_put_u32_le(p, 2252, 1663056674) + k_put_u32_le(p, 2256, 543519585) + k_put_u32_le(p, 2260, 1683956770) + k_put_u32_le(p, 2264, 1763713648) + k_put_u32_le(p, 2268, 572661870) + k_put_u32_le(p, 2272, 1919950889) + k_put_u32_le(p, 2276, 1718906473) + k_put_u32_le(p, 2280, 1546594080) + k_put_u32_le(p, 2284, 991962990) + k_put_u32_le(p, 2288, 791289915) + k_put_u32_le(p, 2292, 1595943210) + k_put_u32_le(p, 2296, 574448740) + k_put_u32_le(p, 2300, 1683979044);
effect(mmap) fn init_w_36(p:int) -> int = k_put_u32_le(p, 2304, 707732848) + k_put_u32_le(p, 2308, 540746365) + k_put_u32_le(p, 2312, 1852404336) + k_put_u32_le(p, 2316, 656434804) + k_put_u32_le(p, 2320, 1851552549) + k_put_u32_le(p, 2324, 606216231) + k_put_u32_le(p, 2328, 1684299643) + k_put_u32_le(p, 2332, 2100243770) + k_put_u32_le(p, 2336, 993730594) + k_put_u32_le(p, 2340, 539568672) + k_put_u32_le(p, 2344, 1852404336) + k_put_u32_le(p, 2348, 656434804) + k_put_u32_le(p, 2352, 661543982) + k_put_u32_le(p, 2356, 540752672) + k_put_u32_le(p, 2360, 1667330917) + k_put_u32_le(p, 2364, 639640105);
effect(mmap) fn init_w_37(p:int) -> int = k_put_u32_le(p, 2368, 2003836966) + k_put_u32_le(p, 2372, 170010980) + k_put_u32_le(p, 2376, 1667178528) + k_put_u32_le(p, 2380, 606223714) + k_put_u32_le(p, 2384, 1885560699) + k_put_u32_le(p, 2388, 578629413) + k_put_u32_le(p, 2392, 1667178555) + k_put_u32_le(p, 2396, 606223714) + k_put_u32_le(p, 2400, 1650679675) + k_put_u32_le(p, 2404, 791290659) + k_put_u32_le(p, 2408, 540746365) + k_put_u32_le(p, 2412, 1852404336) + k_put_u32_le(p, 2416, 656434804) + k_put_u32_le(p, 2420, 623866661) + k_put_u32_le(p, 2424, 661544051) + k_put_u32_le(p, 2428, 1596203552);
effect(mmap) fn init_w_38(p:int) -> int = k_put_u32_le(p, 2432, 539124835) + k_put_u32_le(p, 2436, 1601905698) + k_put_u32_le(p, 2440, 758800995) + k_put_u32_le(p, 2444, 170032431) + k_put_u32_le(p, 2448, 1158285949) + k_put_u32_le(p, 2452, 1498567758) + k_put_u32_le(p, 2456, 1312899935) + k_put_u32_le(p, 2460, 574443087) + k_put_u32_le(p, 2464, 1633888292) + k_put_u32_le(p, 2468, 1601073006) + k_put_u32_le(p, 2472, 1752457584) + k_put_u32_le(p, 2476, 1159995936) + k_put_u32_le(p, 2480, 1498567758) + k_put_u32_le(p, 2484, 170010914) + k_put_u32_le(p, 2488, 1162105423) + k_put_u32_le(p, 2492, 1229348690);
effect(mmap) fn init_w_39(p:int) -> int = k_put_u32_le(p, 2496, 574440780) + k_put_u32_le(p, 2500, 1380931364) + k_put_u32_le(p, 2504, 1919889227) + k_put_u32_le(p, 2508, 779248996) + k_put_u32_le(p, 2512, 578058356) + k_put_u32_le(p, 2516, 1430391306) + k_put_u32_le(p, 2520, 1598311497) + k_put_u32_le(p, 2524, 1397769540) + k_put_u32_le(p, 2528, 1179403615) + k_put_u32_le(p, 2532, 1394876989) + k_put_u32_le(p, 2536, 1346982467) + k_put_u32_le(p, 2540, 1229217620) + k_put_u32_le(p, 2544, 1970286418) + k_put_u32_le(p, 2548, 1731028338) + k_put_u32_le(p, 2552, 1936142195) + k_put_u32_le(p, 2556, 1769300575);
effect(mmap) fn init_w_40(p:int) -> int = k_put_u32_le(p, 2560, 1683973228) + k_put_u32_le(p, 2564, 779317349) + k_put_u32_le(p, 2568, 577137765) + k_put_u32_le(p, 2572, 543582474) + k_put_u32_le(p, 2576, 539041883) + k_put_u32_le(p, 2580, 572553261) + k_put_u32_le(p, 2584, 1230324260) + k_put_u32_le(p, 2588, 1147094092) + k_put_u32_le(p, 2592, 1599295557) + k_put_u32_le(p, 2596, 575032389) + k_put_u32_le(p, 2600, 540761376) + k_put_u32_le(p, 2604, 1852139636) + k_put_u32_le(p, 2608, 1696604170) + k_put_u32_le(p, 2612, 544172131) + k_put_u32_le(p, 2616, 1599293218) + k_put_u32_le(p, 2620, 1279874370);
effect(mmap) fn init_w_41(p:int) -> int = k_put_u32_le(p, 2624, 1380278084) + k_put_u32_le(p, 2628, 978472786) + k_put_u32_le(p, 2632, 1936289056) + k_put_u32_le(p, 2636, 1735289203) + k_put_u32_le(p, 2640, 1920299040) + k_put_u32_le(p, 2644, 1397173605) + k_put_u32_le(p, 2648, 1936028192) + k_put_u32_le(p, 2652, 1702259823) + k_put_u32_le(p, 2656, 606091890) + k_put_u32_le(p, 2660, 1279874370) + k_put_u32_le(p, 2664, 1162108740) + k_put_u32_le(p, 2668, 1163875152) + k_put_u32_le(p, 2672, 539117132) + k_put_u32_le(p, 2676, 171058750) + k_put_u32_le(p, 2680, 2019893280) + k_put_u32_le(p, 2684, 824210537);
effect(mmap) fn init_w_42(p:int) -> int = k_put_u32_le(p, 2688, 174679562) + k_put_u32_le(p, 2692, 1430397986) + k_put_u32_le(p, 2696, 1598311497) + k_put_u32_le(p, 2700, 1397769540) + k_put_u32_le(p, 2704, 1179403615) + k_put_u32_le(p, 2708, 606216226) + k_put_u32_le(p, 2712, 1414483794) + k_put_u32_le(p, 2716, 1380533343) + k_put_u32_le(p, 2720, 606216226) + k_put_u32_le(p, 2724, 1229865293) + k_put_u32_le(p, 2728, 1414743366) + k_put_u32_le(p, 2732, 606216226) + k_put_u32_le(p, 2736, 1381256773) + k_put_u32_le(p, 2740, 1094934361) + k_put_u32_le(p, 2744, 575557454) + k_put_u32_le(p, 2748, 572538400);
effect(mmap) fn init_w_43(p:int) -> int = k_put_u32_le(p, 2752, 1146244900) + k_put_u32_le(p, 2756, 1180652101) + k_put_u32_le(p, 2760, 574966857) + k_put_u32_le(p, 2764, 1718159882) + k_put_u32_le(p, 2768, 572545824) + k_put_u32_le(p, 2772, 1146047780) + k_put_u32_le(p, 2776, 1025516101) + k_put_u32_le(p, 2780, 1768694304) + k_put_u32_le(p, 2784, 1680700531) + k_put_u32_le(p, 2788, 577990757) + k_put_u32_le(p, 2792, 540761376) + k_put_u32_le(p, 2796, 1852139636) + k_put_u32_le(p, 2800, 1998594058) + k_put_u32_le(p, 2804, 1701603688) + k_put_u32_le(p, 2808, 1397115168) + k_put_u32_le(p, 2812, 1701978173);
effect(mmap) fn init_w_44(p:int) -> int = k_put_u32_le(p, 2816, 757097569) + k_put_u32_le(p, 2820, 1885282418) + k_put_u32_le(p, 2824, 1868832827) + k_put_u32_le(p, 2828, 538976266) + k_put_u32_le(p, 2832, 572545824) + k_put_u32_le(p, 2836, 577789732) + k_put_u32_le(p, 2840, 572538144) + k_put_u32_le(p, 2844, 1414415652) + k_put_u32_le(p, 2848, 1130322258) + k_put_u32_le(p, 2852, 1313820225) + k_put_u32_le(p, 2856, 542973986) + k_put_u32_le(p, 2860, 1663051302) + k_put_u32_le(p, 2864, 1769238127) + k_put_u32_le(p, 2868, 174421358) + k_put_u32_le(p, 2872, 538976288) + k_put_u32_le(p, 2876, 1852404336);
effect(mmap) fn init_w_45(p:int) -> int = k_put_u32_le(p, 2880, 656434804) + k_put_u32_le(p, 2884, 1851552549) + k_put_u32_le(p, 2888, 606216231) + k_put_u32_le(p, 2892, 170029151) + k_put_u32_le(p, 2896, 1868832800) + k_put_u32_le(p, 2900, 1008756078) + k_put_u32_le(p, 2904, 1327768096) + k_put_u32_le(p, 2908, 1380271186) + k_put_u32_le(p, 2912, 1279870559) + k_put_u32_le(p, 2916, 537535045) + k_put_u32_le(p, 2920, 1769497888) + k_put_u32_le(p, 2924, 170926196) + k_put_u32_le(p, 2928, 168454502) + k_put_u32_le(p, 2932, 1951604771) + k_put_u32_le(p, 2936, 544237938) + k_put_u32_le(p, 2940, 1886218592);
effect(mmap) fn init_w_46(p:int) -> int = k_put_u32_le(p, 2944, 544502383) + k_put_u32_le(p, 2948, 1613639214) + k_put_u32_le(p, 2952, 1852402720) + k_put_u32_le(p, 2956, 1763734373) + k_put_u32_le(p, 2960, 544175214) + k_put_u32_le(p, 2964, 1634036835) + k_put_u32_le(p, 2968, 1702109294) + k_put_u32_le(p, 2972, 1713401965) + k_put_u32_le(p, 2976, 1936026729) + k_put_u32_le(p, 2980, 1701998624) + k_put_u32_le(p, 2984, 1987208563) + k_put_u32_le(p, 2988, 543649385) + k_put_u32_le(p, 2992, 1869639540) + k_put_u32_le(p, 2996, 1685221152) + k_put_u32_le(p, 3000, 170685029) + k_put_u32_le(p, 3004, 1752440867);
effect(mmap) fn init_w_47(p:int) -> int = k_put_u32_le(p, 3008, 1914728037) + k_put_u32_le(p, 3012, 2048945781) + k_put_u32_le(p, 3016, 762278501) + k_put_u32_le(p, 3020, 1953722211) + k_put_u32_le(p, 3024, 1701994528) + k_put_u32_le(p, 3028, 1685221219) + k_put_u32_le(p, 3032, 1986015072) + k_put_u32_le(p, 3036, 1618437481) + k_put_u32_le(p, 3040, 1768054831) + k_put_u32_le(p, 3044, 1701406324) + k_put_u32_le(p, 3048, 543188076) + k_put_u32_le(p, 3052, 1702326124) + k_put_u32_le(p, 3056, 1735289202) + k_put_u32_le(p, 3060, 1701345056) + k_put_u32_le(p, 3064, 1919950958) + k_put_u32_le(p, 3068, 1852142437);
effect(mmap) fn init_w_48(p:int) -> int = k_put_u32_le(p, 3072, 1930047092) + k_put_u32_le(p, 3076, 1885958772) + k_put_u32_le(p, 3080, 1886218591) + k_put_u32_le(p, 3084, 1937011311) + k_put_u32_le(p, 3088, 2065705256) + k_put_u32_le(p, 3092, 1595940874) + k_put_u32_le(p, 3096, 673463668) + k_put_u32_le(p, 3100, 1852404336) + k_put_u32_le(p, 3104, 656434804) + k_put_u32_le(p, 3108, 690451548) + k_put_u32_le(p, 3112, 1752637499) + k_put_u32_le(p, 3116, 543517801) + k_put_u32_le(p, 3120, 1028867657) + k_put_u32_le(p, 3124, 1634038304) + k_put_u32_le(p, 3128, 1915560036) + k_put_u32_le(p, 3132, 1818844960);
effect(mmap) fn init_w_49(p:int) -> int = k_put_u32_le(p, 3136, 545029152) + k_put_u32_le(p, 3140, 1848451163) + k_put_u32_le(p, 3144, 1596203552) + k_put_u32_le(p, 3148, 539126889) + k_put_u32_le(p, 3152, 1679833949) + k_put_u32_le(p, 3156, 1767841903) + k_put_u32_le(p, 3160, 606223732) + k_put_u32_le(p, 3164, 1818845051) + k_put_u32_le(p, 3168, 1601905699) + k_put_u32_le(p, 3172, 623209577) + k_put_u32_le(p, 3176, 979050843) + k_put_u32_le(p, 3180, 1667330163) + k_put_u32_le(p, 3184, 1566390885) + k_put_u32_le(p, 3188, 578649386) + k_put_u32_le(p, 3192, 1633886267) + k_put_u32_le(p, 3196, 572548467);
effect(mmap) fn init_w_50(p:int) -> int = k_put_u32_le(p, 3200, 1953062692) + k_put_u32_le(p, 3204, 1852383266) + k_put_u32_le(p, 3208, 1835606560) + k_put_u32_le(p, 3212, 1953656688) + k_put_u32_le(p, 3216, 2083136032) + k_put_u32_le(p, 3220, 1886218530) + k_put_u32_le(p, 3224, 611611247) + k_put_u32_le(p, 3228, 2104778619) + k_put_u32_le(p, 3232, 539568674) + k_put_u32_le(p, 3236, 706755387) + k_put_u32_le(p, 3240, 1919950889) + k_put_u32_le(p, 3244, 1718906473) + k_put_u32_le(p, 3248, 1931814688) + k_put_u32_le(p, 3252, 539455068) + k_put_u32_le(p, 3256, 1767842850) + k_put_u32_le(p, 3260, 991961708);
effect(mmap) fn init_w_51(p:int) -> int = k_put_u32_le(p, 3264, 1936007227) + k_put_u32_le(p, 3268, 540762977) + k_put_u32_le(p, 3272, 1701736292) + k_put_u32_le(p, 3276, 572537888) + k_put_u32_le(p, 3280, 539111716) + k_put_u32_le(p, 3284, 606216254) + k_put_u32_le(p, 3288, 2097816114) + k_put_u32_le(p, 3292, 1869351434) + k_put_u32_le(p, 3296, 1601332599) + k_put_u32_le(p, 3300, 1868785010) + k_put_u32_le(p, 3304, 678650994) + k_put_u32_le(p, 3308, 175841321) + k_put_u32_le(p, 3312, 1935613984) + k_put_u32_le(p, 3316, 574448498) + k_put_u32_le(p, 3320, 170012964) + k_put_u32_le(p, 3324, 1683955744);
effect(mmap) fn init_w_52(p:int) -> int = k_put_u32_le(p, 3328, 574452851) + k_put_u32_le(p, 3332, 170013220) + k_put_u32_le(p, 3336, 1935613984) + k_put_u32_le(p, 3340, 1835362403) + k_put_u32_le(p, 3344, 1768709985) + k_put_u32_le(p, 3348, 574452851) + k_put_u32_le(p, 3352, 170013476) + k_put_u32_le(p, 3356, 1718165536) + k_put_u32_le(p, 3360, 555768608) + k_put_u32_le(p, 3364, 543567136) + k_put_u32_le(p, 3368, 1163011106) + k_put_u32_le(p, 3372, 1146244931) + k_put_u32_le(p, 3376, 1464814687) + k_put_u32_le(p, 3380, 539120197) + k_put_u32_le(p, 3384, 1948269405) + k_put_u32_le(p, 3388, 175007080);
effect(mmap) fn init_w_53(p:int) -> int = k_put_u32_le(p, 3392, 538976288) + k_put_u32_le(p, 3396, 572551267) + k_put_u32_le(p, 3400, 1920163620) + k_put_u32_le(p, 3404, 572531299) + k_put_u32_le(p, 3408, 1935957796) + k_put_u32_le(p, 3412, 537535092) + k_put_u32_le(p, 3416, 1914708000) + k_put_u32_le(p, 3420, 1920300133) + k_put_u32_le(p, 3424, 170926190) + k_put_u32_le(p, 3428, 1768300576) + k_put_u32_le(p, 3432, 1595940874) + k_put_u32_le(p, 3436, 1667592808) + k_put_u32_le(p, 3440, 540749885) + k_put_u32_le(p, 3444, 608007263) + k_put_u32_le(p, 3448, 1769107496) + k_put_u32_le(p, 3452, 543585390);
effect(mmap) fn init_w_54(p:int) -> int = k_put_u32_le(p, 3456, 661937191) + k_put_u32_le(p, 3460, 1998601001) + k_put_u32_le(p, 3464, 1701603688) + k_put_u32_le(p, 3468, 1397115168) + k_put_u32_le(p, 3472, 1701978173) + k_put_u32_le(p, 3476, 757097569) + k_put_u32_le(p, 3480, 1918836850) + k_put_u32_le(p, 3484, 2088509548) + k_put_u32_le(p, 3488, 757095200) + k_put_u32_le(p, 3492, 606216302) + k_put_u32_le(p, 3496, 577532511) + k_put_u32_le(p, 3500, 540761376) + k_put_u32_le(p, 3504, 1595961188) + k_put_u32_le(p, 3508, 574452850) + k_put_u32_le(p, 3512, 1918860068) + k_put_u32_le(p, 3516, 2065965932);
effect(mmap) fn init_w_55(p:int) -> int = k_put_u32_le(p, 3520, 627864159) + k_put_u32_le(p, 3524, 1528912677) + k_put_u32_le(p, 3528, 1634759482) + k_put_u32_le(p, 3532, 1564108131) + k_put_u32_le(p, 3536, 2105354845) + k_put_u32_le(p, 3540, 1663056674) + k_put_u32_le(p, 3544, 543519585) + k_put_u32_le(p, 3548, 1918837794) + k_put_u32_le(p, 3552, 1763713652) + k_put_u32_le(p, 3556, 1914839150) + k_put_u32_le(p, 3560, 1919902565) + k_put_u32_le(p, 3564, 1528963172) + k_put_u32_le(p, 3568, 1633299777) + k_put_u32_le(p, 3572, 1566538285) + k_put_u32_le(p, 3576, 1914862634) + k_put_u32_le(p, 3580, 1919902565);
effect(mmap) fn init_w_56(p:int) -> int = k_put_u32_le(p, 3584, 1601905764) + k_put_u32_le(p, 3588, 1528986996) + k_put_u32_le(p, 3592, 1633299777) + k_put_u32_le(p, 3596, 1566538285) + k_put_u32_le(p, 3600, 1981971498) + k_put_u32_le(p, 3604, 544695657) + k_put_u32_le(p, 3608, 759257890) + k_put_u32_le(p, 3612, 2049794394) + k_put_u32_le(p, 3616, 2083151199) + k_put_u32_le(p, 3620, 1701410338) + k_put_u32_le(p, 3624, 1601905783) + k_put_u32_le(p, 3628, 1528986996) + k_put_u32_le(p, 3632, 1633299777) + k_put_u32_le(p, 3636, 1566538285) + k_put_u32_le(p, 3640, 573209642) + k_put_u32_le(p, 3644, 706886202);
effect(mmap) fn init_w_57(p:int) -> int = k_put_u32_le(p, 3648, 1751064617) + k_put_u32_le(p, 3652, 1029924210) + k_put_u32_le(p, 3656, 1646279473) + k_put_u32_le(p, 3660, 1801545074) + k_put_u32_le(p, 3664, 540752672) + k_put_u32_le(p, 3668, 1667330917) + k_put_u32_le(p, 3672, 1868832827) + k_put_u32_le(p, 3676, 1008756078) + k_put_u32_le(p, 3680, 1596203552) + k_put_u32_le(p, 3684, 576942707) + k_put_u32_le(p, 3688, 1763713034) + k_put_u32_le(p, 3692, 542842982) + k_put_u32_le(p, 3696, 1932337185) + k_put_u32_le(p, 3700, 1596203552) + k_put_u32_le(p, 3704, 1701340019) + k_put_u32_le(p, 3708, 1818190189);
effect(mmap) fn init_w_58(p:int) -> int = k_put_u32_le(p, 3712, 578057065) + k_put_u32_le(p, 3716, 639655200) + k_put_u32_le(p, 3720, 542842918) + k_put_u32_le(p, 3724, 1751065634) + k_put_u32_le(p, 3728, 576939378) + k_put_u32_le(p, 3732, 1902456096) + k_put_u32_le(p, 3736, 1562390560) + k_put_u32_le(p, 3740, 1752440891) + k_put_u32_le(p, 3744, 537554533) + k_put_u32_le(p, 3748, 1663049760) + k_put_u32_le(p, 3752, 606216304) + k_put_u32_le(p, 3756, 1668445023) + k_put_u32_le(p, 3760, 606216226) + k_put_u32_le(p, 3764, 1953719391) + k_put_u32_le(p, 3768, 538970658) + k_put_u32_le(p, 3772, 1701978144);
effect(mmap) fn init_w_59(p:int) -> int = k_put_u32_le(p, 3776, 1852994932) + k_put_u32_le(p, 3780, 537538592) + k_put_u32_le(p, 3784, 174679584) + k_put_u32_le(p, 3788, 1818173472) + k_put_u32_le(p, 3792, 1029991779) + k_put_u32_le(p, 3796, 1331110946) + k_put_u32_le(p, 3800, 1915702098) + k_put_u32_le(p, 3804, 1818193525) + k_put_u32_le(p, 3808, 1919252335) + k_put_u32_le(p, 3812, 577270574) + k_put_u32_le(p, 3816, 2065702922) + k_put_u32_le(p, 3820, 538976266) + k_put_u32_le(p, 3824, 1769107488) + k_put_u32_le(p, 3828, 543585390) + k_put_u32_le(p, 3832, 790700839) + k_put_u32_le(p, 3836, 795765090);
effect(mmap) fn init_w_60(p:int) -> int = k_put_u32_le(p, 3840, 1851549811) + k_put_u32_le(p, 3844, 544499059) + k_put_u32_le(p, 3848, 1551197485) + k_put_u32_le(p, 3852, 1702389102) + k_put_u32_le(p, 3856, 1752375395) + k_put_u32_le(p, 3860, 824451616) + k_put_u32_le(p, 3864, 606216226) + k_put_u32_le(p, 3868, 572531250) + k_put_u32_le(p, 3872, 656552740) + k_put_u32_le(p, 3876, 538976266) + k_put_u32_le(p, 3880, 1768453920) + k_put_u32_le(p, 3884, 1226859884) + k_put_u32_le(p, 3888, 540889926) + k_put_u32_le(p, 3892, 1684104562) + k_put_u32_le(p, 3896, 544353568) + k_put_u32_le(p, 3900, 540767071);
effect(mmap) fn init_w_61(p:int) -> int = k_put_u32_le(p, 3904, 537554788) + k_put_u32_le(p, 3908, 538976288) + k_put_u32_le(p, 3912, 757095200) + k_put_u32_le(p, 3916, 606216302) + k_put_u32_le(p, 3920, 539128671) + k_put_u32_le(p, 3924, 2088509533) + k_put_u32_le(p, 3928, 1852793632) + k_put_u32_le(p, 3932, 1970170228) + k_put_u32_le(p, 3936, 538970725) + k_put_u32_le(p, 3940, 538976288) + k_put_u32_le(p, 3944, 1601270623) + k_put_u32_le(p, 3948, 574451305) + k_put_u32_le(p, 3952, 577986340) + k_put_u32_le(p, 3956, 1935614011) + k_put_u32_le(p, 3960, 1970233201) + k_put_u32_le(p, 3964, 572669300);
effect(mmap) fn init_w_62(p:int) -> int = k_put_u32_le(p, 3968, 538976266) + k_put_u32_le(p, 3972, 1998594080) + k_put_u32_le(p, 3976, 1701603688) + k_put_u32_le(p, 3980, 540752416) + k_put_u32_le(p, 3984, 1663070052) + k_put_u32_le(p, 3988, 543519585) + k_put_u32_le(p, 3992, 1935615010) + k_put_u32_le(p, 3996, 1852399473) + k_put_u32_le(p, 4000, 1852383266) + k_put_u32_le(p, 4004, 656550432) + k_put_u32_le(p, 4008, 539568674) + k_put_u32_le(p, 4012, 1601270623) + k_put_u32_le(p, 4016, 1031042415) + k_put_u32_le(p, 4020, 1549543202) + k_put_u32_le(p, 4024, 992093991) + k_put_u32_le(p, 4028, 1903386400);
effect(mmap) fn init_w_63(p:int) -> int = k_put_u32_le(p, 4032, 1030646111) + k_put_u32_le(p, 4036, 991961634) + k_put_u32_le(p, 4040, 690626619) + k_put_u32_le(p, 4044, 1702059808) + k_put_u32_le(p, 4048, 574448499) + k_put_u32_le(p, 4052, 1646279458) + k_put_u32_le(p, 4056, 1801545074) + k_put_u32_le(p, 4060, 540752672) + k_put_u32_le(p, 4064, 1667330917) + k_put_u32_le(p, 4068, 1868832827) + k_put_u32_le(p, 4072, 537552238) + k_put_u32_le(p, 4076, 538976288) + k_put_u32_le(p, 4080, 1769107488) + k_put_u32_le(p, 4084, 543585390) + k_put_u32_le(p, 4088, 757932066) + k_put_u32_le(p, 4092, 1701340019);
effect(mmap) fn init_w_64(p:int) -> int = k_put_u32_le(p, 4096, 656433517) + k_put_u32_le(p, 4100, 573010725) + k_put_u32_le(p, 4104, 1596203552) + k_put_u32_le(p, 4108, 1668506995) + k_put_u32_le(p, 4112, 538970658) + k_put_u32_le(p, 4116, 1868832800) + k_put_u32_le(p, 4120, 1008756078) + k_put_u32_le(p, 4124, 1596203552) + k_put_u32_le(p, 4128, 1701340019) + k_put_u32_le(p, 4132, 1818190189) + k_put_u32_le(p, 4136, 578057065) + k_put_u32_le(p, 4140, 538976266) + k_put_u32_le(p, 4144, 1769107488) + k_put_u32_le(p, 4148, 543585390) + k_put_u32_le(p, 4152, 661543975) + k_put_u32_le(p, 4156, 2099257354);
effect(mmap) fn init_w_65(p:int) -> int = k_put_u32_le(p, 4160, 572538400) + k_put_u32_le(p, 4164, 1668046628) + k_put_u32_le(p, 4168, 170026093) + k_put_u32_le(p, 4172, 1751326752) + k_put_u32_le(p, 4176, 543453037) + k_put_u32_le(p, 4180, 572553259) + k_put_u32_le(p, 4184, 1668046628) + k_put_u32_le(p, 4188, 170026093) + k_put_u32_le(p, 4192, 1752375328) + k_put_u32_le(p, 4196, 1596203552) + k_put_u32_le(p, 4200, 1684890476) + k_put_u32_le(p, 4204, 606216226) + k_put_u32_le(p, 4208, 1329808722) + k_put_u32_le(p, 4212, 1281311826) + k_put_u32_le(p, 4216, 1380276047) + k_put_u32_le(p, 4220, 606216226);
effect(mmap) fn init_w_66(p:int) -> int = k_put_u32_le(p, 4224, 1668445023) + k_put_u32_le(p, 4228, 606216226) + k_put_u32_le(p, 4232, 1953719391) + k_put_u32_le(p, 4236, 175966754) + k_put_u32_le(p, 4240, 2003790858) + k_put_u32_le(p, 4244, 1935635045) + k_put_u32_le(p, 4248, 1851878757) + k_put_u32_le(p, 4252, 677603700) + k_put_u32_le(p, 4256, 175841321) + k_put_u32_le(p, 4260, 1935613984) + k_put_u32_le(p, 4264, 574448498) + k_put_u32_le(p, 4268, 170012964) + k_put_u32_le(p, 4272, 1683955744) + k_put_u32_le(p, 4276, 574452851) + k_put_u32_le(p, 4280, 170013220) + k_put_u32_le(p, 4284, 1935613984);
effect(mmap) fn init_w_67(p:int) -> int = k_put_u32_le(p, 4288, 1835362403) + k_put_u32_le(p, 4292, 1768709985) + k_put_u32_le(p, 4296, 574452851) + k_put_u32_le(p, 4300, 170013476) + k_put_u32_le(p, 4304, 1718165536) + k_put_u32_le(p, 4308, 555768608) + k_put_u32_le(p, 4312, 543567136) + k_put_u32_le(p, 4316, 1163076642) + k_put_u32_le(p, 4320, 1414414669) + k_put_u32_le(p, 4324, 1281311561) + k_put_u32_le(p, 4328, 1380276047) + k_put_u32_le(p, 4332, 995958818) + k_put_u32_le(p, 4336, 1701344288) + k_put_u32_le(p, 4340, 538970734) + k_put_u32_le(p, 4344, 1885544480) + k_put_u32_le(p, 4348, 1596203552);
effect(mmap) fn init_w_68(p:int) -> int = k_put_u32_le(p, 4352, 576942707) + k_put_u32_le(p, 4356, 1596203552) + k_put_u32_le(p, 4360, 578057060) + k_put_u32_le(p, 4364, 538976266) + k_put_u32_le(p, 4368, 1952805408) + k_put_u32_le(p, 4372, 544109173) + k_put_u32_le(p, 4376, 538970672) + k_put_u32_le(p, 4380, 537553254) + k_put_u32_le(p, 4384, 1936219936) + k_put_u32_le(p, 4388, 809332069) + k_put_u32_le(p, 4392, 1952391227) + k_put_u32_le(p, 4396, 1881678909) + k_put_u32_le(p, 4400, 1953393010) + k_put_u32_le(p, 4404, 1546068070) + k_put_u32_le(p, 4408, 992552820) + k_put_u32_le(p, 4412, 1768453920);
effect(mmap) fn init_w_69(p:int) -> int = k_put_u32_le(p, 4416, 1226859884) + k_put_u32_le(p, 4420, 540889926) + k_put_u32_le(p, 4424, 1684104562) + k_put_u32_le(p, 4428, 544353568) + k_put_u32_le(p, 4432, 543978335) + k_put_u32_le(p, 4436, 1528855676) + k_put_u32_le(p, 4440, 544091424) + k_put_u32_le(p, 4444, 1935615010) + k_put_u32_le(p, 4448, 1562387052) + k_put_u32_le(p, 4452, 1868832827) + k_put_u32_le(p, 4456, 1953718048) + k_put_u32_le(p, 4460, 2065965629) + k_put_u32_le(p, 4464, 594309983) + k_put_u32_le(p, 4468, 1935637284) + k_put_u32_le(p, 4472, 1529161068) + k_put_u32_le(p, 4476, 1933204257);
effect(mmap) fn init_w_70(p:int) -> int = k_put_u32_le(p, 4480, 1701011824) + k_put_u32_le(p, 4484, 710761786) + k_put_u32_le(p, 4488, 992116093) + k_put_u32_le(p, 4492, 1935762208) + k_put_u32_le(p, 4496, 606216293) + k_put_u32_le(p, 4500, 578057055) + k_put_u32_le(p, 4504, 544106784) + k_put_u32_le(p, 4508, 1970169122) + k_put_u32_le(p, 4512, 706879597) + k_put_u32_le(p, 4516, 1852121724) + k_put_u32_le(p, 4520, 2065984885) + k_put_u32_le(p, 4524, 578647135) + k_put_u32_le(p, 4528, 1830976554) + k_put_u32_le(p, 4532, 1768448865) + k_put_u32_le(p, 4536, 572548462) + k_put_u32_le(p, 4540, 1830976554);
effect(mmap) fn init_w_71(p:int) -> int = k_put_u32_le(p, 4544, 1768448865) + k_put_u32_le(p, 4548, 2065982830) + k_put_u32_le(p, 4552, 578647135) + k_put_u32_le(p, 4556, 1948417066) + k_put_u32_le(p, 4560, 1819242607) + k_put_u32_le(p, 4564, 544827247) + k_put_u32_le(p, 4568, 578562594) + k_put_u32_le(p, 4572, 1869639540) + k_put_u32_le(p, 4576, 2036821868) + k_put_u32_le(p, 4580, 1952414500) + k_put_u32_le(p, 4584, 2083136125) + k_put_u32_le(p, 4588, 2002873378) + k_put_u32_le(p, 4592, 2083136032) + k_put_u32_le(p, 4596, 2002873378) + k_put_u32_le(p, 4600, 1952414500) + k_put_u32_le(p, 4604, 2083136125);
effect(mmap) fn init_w_72(p:int) -> int = k_put_u32_le(p, 4608, 1685024290) + k_put_u32_le(p, 4612, 706881637) + k_put_u32_le(p, 4616, 1869488764) + k_put_u32_le(p, 4620, 2065982820) + k_put_u32_le(p, 4624, 578647135) + k_put_u32_le(p, 4628, 573209642) + k_put_u32_le(p, 4632, 1952541984) + k_put_u32_le(p, 4636, 573073507) + k_put_u32_le(p, 4640, 573209642) + k_put_u32_le(p, 4644, 1952541984) + k_put_u32_le(p, 4648, 673212515) + k_put_u32_le(p, 4652, 712780322) + k_put_u32_le(p, 4656, 1601905698) + k_put_u32_le(p, 4660, 1634565492) + k_put_u32_le(p, 4664, 677929844) + k_put_u32_le(p, 4668, 712780322);
effect(mmap) fn init_w_73(p:int) -> int = k_put_u32_le(p, 4672, 1664760354) + k_put_u32_le(p, 4676, 1952411233) + k_put_u32_le(p, 4680, 1936613746) + k_put_u32_le(p, 4684, 1869182057) + k_put_u32_le(p, 4688, 706881646) + k_put_u32_le(p, 4692, 1751064617) + k_put_u32_le(p, 4696, 1030579571) + k_put_u32_le(p, 4700, 1646279473) + k_put_u32_le(p, 4704, 1801545074) + k_put_u32_le(p, 4708, 540752672) + k_put_u32_le(p, 4712, 1667330917) + k_put_u32_le(p, 4716, 1868832827) + k_put_u32_le(p, 4720, 1008756078) + k_put_u32_le(p, 4724, 1596203552) + k_put_u32_le(p, 4728, 576942707) + k_put_u32_le(p, 4732, 1763713034);
effect(mmap) fn init_w_74(p:int) -> int = k_put_u32_le(p, 4736, 542842982) + k_put_u32_le(p, 4740, 1932337185) + k_put_u32_le(p, 4744, 1596203552) + k_put_u32_le(p, 4748, 1701340019) + k_put_u32_le(p, 4752, 1818190189) + k_put_u32_le(p, 4756, 578057065) + k_put_u32_le(p, 4760, 639655200) + k_put_u32_le(p, 4764, 542842918) + k_put_u32_le(p, 4768, 1751065634) + k_put_u32_le(p, 4772, 577594739) + k_put_u32_le(p, 4776, 1902456096) + k_put_u32_le(p, 4780, 1562390560) + k_put_u32_le(p, 4784, 1752440891) + k_put_u32_le(p, 4788, 537554533) + k_put_u32_le(p, 4792, 1663049760) + k_put_u32_le(p, 4796, 606216304);
effect(mmap) fn init_w_75(p:int) -> int = k_put_u32_le(p, 4800, 1668445023) + k_put_u32_le(p, 4804, 606216226) + k_put_u32_le(p, 4808, 1953719391) + k_put_u32_le(p, 4812, 538970658) + k_put_u32_le(p, 4816, 1701978144) + k_put_u32_le(p, 4820, 1852994932) + k_put_u32_le(p, 4824, 537538592) + k_put_u32_le(p, 4828, 174679584) + k_put_u32_le(p, 4832, 1935613984) + k_put_u32_le(p, 4836, 1029991779) + k_put_u32_le(p, 4840, 1331110946) + k_put_u32_le(p, 4844, 1915702098) + k_put_u32_le(p, 4848, 1935634037) + k_put_u32_le(p, 4852, 1818193253) + k_put_u32_le(p, 4856, 1919252335) + k_put_u32_le(p, 4860, 577270574);
effect(mmap) fn init_w_76(p:int) -> int = k_put_u32_le(p, 4864, 2065702922) + k_put_u32_le(p, 4868, 538976266) + k_put_u32_le(p, 4872, 1769107488) + k_put_u32_le(p, 4876, 543585390) + k_put_u32_le(p, 4880, 790700839) + k_put_u32_le(p, 4884, 795765090) + k_put_u32_le(p, 4888, 1851549811) + k_put_u32_le(p, 4892, 544499059) + k_put_u32_le(p, 4896, 1551197485) + k_put_u32_le(p, 4900, 1702389102) + k_put_u32_le(p, 4904, 1752375395) + k_put_u32_le(p, 4908, 824451616) + k_put_u32_le(p, 4912, 606216226) + k_put_u32_le(p, 4916, 572531250) + k_put_u32_le(p, 4920, 656552740) + k_put_u32_le(p, 4924, 538976266);
effect(mmap) fn init_w_77(p:int) -> int = k_put_u32_le(p, 4928, 1768453920) + k_put_u32_le(p, 4932, 1226859884) + k_put_u32_le(p, 4936, 540889926) + k_put_u32_le(p, 4940, 1684104562) + k_put_u32_le(p, 4944, 544353568) + k_put_u32_le(p, 4948, 540767071) + k_put_u32_le(p, 4952, 537554788) + k_put_u32_le(p, 4956, 538976288) + k_put_u32_le(p, 4960, 757095200) + k_put_u32_le(p, 4964, 606216302) + k_put_u32_le(p, 4968, 539128671) + k_put_u32_le(p, 4972, 2088509533) + k_put_u32_le(p, 4976, 1852793632) + k_put_u32_le(p, 4980, 1970170228) + k_put_u32_le(p, 4984, 538970725) + k_put_u32_le(p, 4988, 538976288);
effect(mmap) fn init_w_78(p:int) -> int = k_put_u32_le(p, 4992, 1601270623) + k_put_u32_le(p, 4996, 574451305) + k_put_u32_le(p, 5000, 577986340) + k_put_u32_le(p, 5004, 1935614011) + k_put_u32_le(p, 5008, 1970233201) + k_put_u32_le(p, 5012, 572669300) + k_put_u32_le(p, 5016, 538976266) + k_put_u32_le(p, 5020, 1998594080) + k_put_u32_le(p, 5024, 1701603688) + k_put_u32_le(p, 5028, 540752416) + k_put_u32_le(p, 5032, 1663070052) + k_put_u32_le(p, 5036, 543519585) + k_put_u32_le(p, 5040, 1935615010) + k_put_u32_le(p, 5044, 1852399473) + k_put_u32_le(p, 5048, 1852383266) + k_put_u32_le(p, 5052, 656550432);
effect(mmap) fn init_w_79(p:int) -> int = k_put_u32_le(p, 5056, 539568674) + k_put_u32_le(p, 5060, 1601270623) + k_put_u32_le(p, 5064, 1031042415) + k_put_u32_le(p, 5068, 1549543202) + k_put_u32_le(p, 5072, 992093991) + k_put_u32_le(p, 5076, 1903386400) + k_put_u32_le(p, 5080, 1030646111) + k_put_u32_le(p, 5084, 991961634) + k_put_u32_le(p, 5088, 690626619) + k_put_u32_le(p, 5092, 1702059808) + k_put_u32_le(p, 5096, 574448499) + k_put_u32_le(p, 5100, 1646279458) + k_put_u32_le(p, 5104, 1801545074) + k_put_u32_le(p, 5108, 540752672) + k_put_u32_le(p, 5112, 1667330917) + k_put_u32_le(p, 5116, 1868832827);
effect(mmap) fn init_w_80(p:int) -> int = k_put_u32_le(p, 5120, 537552238) + k_put_u32_le(p, 5124, 538976288) + k_put_u32_le(p, 5128, 1769107488) + k_put_u32_le(p, 5132, 543585390) + k_put_u32_le(p, 5136, 757932066) + k_put_u32_le(p, 5140, 1701340019) + k_put_u32_le(p, 5144, 656433517) + k_put_u32_le(p, 5148, 573010725) + k_put_u32_le(p, 5152, 1596203552) + k_put_u32_le(p, 5156, 1668506995) + k_put_u32_le(p, 5160, 538970658) + k_put_u32_le(p, 5164, 1868832800) + k_put_u32_le(p, 5168, 1008756078) + k_put_u32_le(p, 5172, 1596203552) + k_put_u32_le(p, 5176, 1701340019) + k_put_u32_le(p, 5180, 1818190189);
effect(mmap) fn init_w_81(p:int) -> int = k_put_u32_le(p, 5184, 578057065) + k_put_u32_le(p, 5188, 538976266) + k_put_u32_le(p, 5192, 1769107488) + k_put_u32_le(p, 5196, 543585390) + k_put_u32_le(p, 5200, 661543975) + k_put_u32_le(p, 5204, 2099257354) + k_put_u32_le(p, 5208, 572538400) + k_put_u32_le(p, 5212, 1668505380) + k_put_u32_le(p, 5216, 170026093) + k_put_u32_le(p, 5220, 1751326752) + k_put_u32_le(p, 5224, 543453037) + k_put_u32_le(p, 5228, 572553259) + k_put_u32_le(p, 5232, 1668505380) + k_put_u32_le(p, 5236, 170026093) + k_put_u32_le(p, 5240, 1752375328) + k_put_u32_le(p, 5244, 1596203552);
effect(mmap) fn init_w_82(p:int) -> int = k_put_u32_le(p, 5248, 1684890483) + k_put_u32_le(p, 5252, 606216226) + k_put_u32_le(p, 5256, 1095583059) + k_put_u32_le(p, 5260, 1128879182) + k_put_u32_le(p, 5264, 1464814687) + k_put_u32_le(p, 5268, 539120197) + k_put_u32_le(p, 5272, 1935615010) + k_put_u32_le(p, 5276, 539124594) + k_put_u32_le(p, 5280, 1683956770) + k_put_u32_le(p, 5284, 170030195) + k_put_u32_le(p, 5288, 1141508733) + k_put_u32_le(p, 5292, 1230983237) + k_put_u32_le(p, 5296, 809326660) + k_put_u32_le(p, 5300, 1701076746) + k_put_u32_le(p, 5304, 1918984048) + k_put_u32_le(p, 5308, 574452583);
effect(mmap) fn init_w_83(p:int) -> int = k_put_u32_le(p, 5312, 1380931364) + k_put_u32_le(p, 5316, 1701064523) + k_put_u32_le(p, 5320, 1918984048) + k_put_u32_le(p, 5324, 1949201255) + k_put_u32_le(p, 5328, 170030200) + k_put_u32_le(p, 5332, 1751348063) + k_put_u32_le(p, 5336, 1600220517) + k_put_u32_le(p, 5340, 1936745828) + k_put_u32_le(p, 5344, 1461985853) + k_put_u32_le(p, 5348, 793465423) + k_put_u32_le(p, 5352, 1701340019) + k_put_u32_le(p, 5356, 1683972461) + k_put_u32_le(p, 5360, 779317349) + k_put_u32_le(p, 5364, 578058356) + k_put_u32_le(p, 5368, 1702059786) + k_put_u32_le(p, 5372, 1701076845);
effect(mmap) fn init_w_84(p:int) -> int = k_put_u32_le(p, 5376, 574452592) + k_put_u32_le(p, 5380, 1380931364) + k_put_u32_le(p, 5384, 1702047563) + k_put_u32_le(p, 5388, 1701076845) + k_put_u32_le(p, 5392, 1949201264) + k_put_u32_le(p, 5396, 170030200) + k_put_u32_le(p, 5400, 540942394) + k_put_u32_le(p, 5404, 1683956770) + k_put_u32_le(p, 5408, 1633644645) + k_put_u32_le(p, 5412, 577988466) + k_put_u32_le(p, 5416, 1042299402) + k_put_u32_le(p, 5420, 1596203552) + k_put_u32_le(p, 5424, 1701340019) + k_put_u32_le(p, 5428, 1683972461) + k_put_u32_le(p, 5432, 577990757) + k_put_u32_le(p, 5436, 1042299402);
effect(mmap) fn init_w_85(p:int) -> int = k_put_u32_le(p, 5440, 1596203552) + k_put_u32_le(p, 5444, 1601004915) + k_put_u32_le(p, 5448, 1936745828) + k_put_u32_le(p, 5452, 1752631842) + k_put_u32_le(p, 5456, 543517801) + k_put_u32_le(p, 5460, 1028867657) + k_put_u32_le(p, 5464, 1634038304) + k_put_u32_le(p, 5468, 1915560036) + k_put_u32_le(p, 5472, 997220128) + k_put_u32_le(p, 5476, 175072288) + k_put_u32_le(p, 5480, 542842912) + k_put_u32_le(p, 5484, 1885283362) + k_put_u32_le(p, 5488, 540876834) + k_put_u32_le(p, 5492, 1313154082) + k_put_u32_le(p, 5496, 1599689300) + k_put_u32_le(p, 5500, 1330528579);
effect(mmap) fn init_w_86(p:int) -> int = k_put_u32_le(p, 5504, 1562387022) + k_put_u32_le(p, 5508, 539371040) + k_put_u32_le(p, 5512, 1953394531) + k_put_u32_le(p, 5516, 1702194793) + k_put_u32_le(p, 5520, 1142956042) + k_put_u32_le(p, 5524, 1230983237) + k_put_u32_le(p, 5528, 608000068) + k_put_u32_le(p, 5532, 1162094632) + k_put_u32_le(p, 5536, 1145659216) + k_put_u32_le(p, 5540, 539697240) + k_put_u32_le(p, 5544, 170469681) + k_put_u32_le(p, 5548, 1918836768) + k_put_u32_le(p, 5552, 574453601) + k_put_u32_le(p, 5556, 1380931364) + k_put_u32_le(p, 5560, 1701064523) + k_put_u32_le(p, 5564, 2065981296);
effect(mmap) fn init_w_87(p:int) -> int = k_put_u32_le(p, 5568, 1599096132) + k_put_u32_le(p, 5572, 2102936649) + k_put_u32_le(p, 5576, 2002874926) + k_put_u32_le(p, 5580, 577988398) + k_put_u32_le(p, 5584, 1595940874) + k_put_u32_le(p, 5588, 1030579571) + k_put_u32_le(p, 5592, 1331110946) + k_put_u32_le(p, 5596, 1680821074) + k_put_u32_le(p, 5600, 610234469) + k_put_u32_le(p, 5604, 1346716795) + k_put_u32_le(p, 5608, 1480870239) + k_put_u32_le(p, 5612, 1702047357) + k_put_u32_le(p, 5616, 1936141933) + k_put_u32_le(p, 5620, 538970658) + k_put_u32_le(p, 5624, 1701602143) + k_put_u32_le(p, 5628, 574451297);
effect(mmap) fn init_w_88(p:int) -> int = k_put_u32_le(p, 5632, 1380931364) + k_put_u32_le(p, 5636, 1701064523) + k_put_u32_le(p, 5640, 2065981296) + k_put_u32_le(p, 5644, 1599096132) + k_put_u32_le(p, 5648, 2102936649) + k_put_u32_le(p, 5652, 577988398) + k_put_u32_le(p, 5656, 1931485194) + k_put_u32_le(p, 5660, 1885958772) + k_put_u32_le(p, 5664, 1886218591) + k_put_u32_le(p, 5668, 1937011311) + k_put_u32_le(p, 5672, 1596203552) + k_put_u32_le(p, 5676, 572531312) + k_put_u32_le(p, 5680, 1634885412) + k_put_u32_le(p, 5684, 537535095) + k_put_u32_le(p, 5688, 2003790880) + k_put_u32_le(p, 5692, 1935635045);
effect(mmap) fn init_w_89(p:int) -> int = k_put_u32_le(p, 5696, 1851878757) + k_put_u32_le(p, 5700, 543385972) + k_put_u32_le(p, 5704, 1918837794) + k_put_u32_le(p, 5708, 539129697) + k_put_u32_le(p, 5712, 1935615010) + k_put_u32_le(p, 5716, 539127141) + k_put_u32_le(p, 5720, 1935615010) + k_put_u32_le(p, 5724, 1683975525) + k_put_u32_le(p, 5728, 577990757) + k_put_u32_le(p, 5732, 1814044682) + k_put_u32_le(p, 5736, 1919252335) + k_put_u32_le(p, 5740, 1667592799) + k_put_u32_le(p, 5744, 1935962735) + k_put_u32_le(p, 5748, 1596203552) + k_put_u32_le(p, 5752, 577594739) + k_put_u32_le(p, 5756, 1596203552);
effect(mmap) fn init_w_90(p:int) -> int = k_put_u32_le(p, 5760, 1634036835) + k_put_u32_le(p, 5764, 572531310) + k_put_u32_le(p, 5768, 1668505380) + k_put_u32_le(p, 5772, 1634559336) + k_put_u32_le(p, 5776, 1885693023) + k_put_u32_le(p, 5780, 537535091) + k_put_u32_le(p, 5784, 1701338912) + k_put_u32_le(p, 5788, 809333869) + k_put_u32_le(p, 5792, 1952391227) + k_put_u32_le(p, 5796, 1881678909) + k_put_u32_le(p, 5800, 1953393010) + k_put_u32_le(p, 5804, 1546068070) + k_put_u32_le(p, 5808, 992552820) + k_put_u32_le(p, 5812, 1768453920) + k_put_u32_le(p, 5816, 1226859884) + k_put_u32_le(p, 5820, 540889926);
effect(mmap) fn init_w_91(p:int) -> int = k_put_u32_le(p, 5824, 1684104562) + k_put_u32_le(p, 5828, 544353568) + k_put_u32_le(p, 5832, 543978335) + k_put_u32_le(p, 5836, 1528855676) + k_put_u32_le(p, 5840, 544091424) + k_put_u32_le(p, 5844, 1935615010) + k_put_u32_le(p, 5848, 1562387052) + k_put_u32_le(p, 5852, 1868832827) + k_put_u32_le(p, 5856, 1953718048) + k_put_u32_le(p, 5860, 2065965629) + k_put_u32_le(p, 5864, 594309983) + k_put_u32_le(p, 5868, 1935637284) + k_put_u32_le(p, 5872, 1529161068) + k_put_u32_le(p, 5876, 1933204257) + k_put_u32_le(p, 5880, 1701011824) + k_put_u32_le(p, 5884, 710761786);
effect(mmap) fn init_w_92(p:int) -> int = k_put_u32_le(p, 5888, 992116093) + k_put_u32_le(p, 5892, 1935762208) + k_put_u32_le(p, 5896, 606216293) + k_put_u32_le(p, 5900, 578057055) + k_put_u32_le(p, 5904, 544106784) + k_put_u32_le(p, 5908, 1970169122) + k_put_u32_le(p, 5912, 1528963181) + k_put_u32_le(p, 5916, 1633299777) + k_put_u32_le(p, 5920, 1566538285) + k_put_u32_le(p, 5924, 1696758826) + k_put_u32_le(p, 5928, 611153262) + k_put_u32_le(p, 5932, 2104778619) + k_put_u32_le(p, 5936, 759257890) + k_put_u32_le(p, 5940, 2049794394) + k_put_u32_le(p, 5944, 2083151199) + k_put_u32_le(p, 5948, 1667329314);
effect(mmap) fn init_w_93(p:int) -> int = k_put_u32_le(p, 5952, 1701734760) + k_put_u32_le(p, 5956, 1096491552) + k_put_u32_le(p, 5960, 761354797) + k_put_u32_le(p, 5964, 710762362) + k_put_u32_le(p, 5968, 1634542204) + k_put_u32_le(p, 5972, 1852401763) + k_put_u32_le(p, 5976, 1601905765) + k_put_u32_le(p, 5980, 1528986996) + k_put_u32_le(p, 5984, 1633299777) + k_put_u32_le(p, 5988, 1566538285) + k_put_u32_le(p, 5992, 1948417066) + k_put_u32_le(p, 5996, 1819242607) + k_put_u32_le(p, 6000, 544827247) + k_put_u32_le(p, 6004, 759257890) + k_put_u32_le(p, 6008, 2049794394) + k_put_u32_le(p, 6012, 2083151199);
effect(mmap) fn init_w_94(p:int) -> int = k_put_u32_le(p, 6016, 1886352418) + k_put_u32_le(p, 6020, 1735355503) + k_put_u32_le(p, 6024, 1601905785) + k_put_u32_le(p, 6028, 1528986996) + k_put_u32_le(p, 6032, 1633299777) + k_put_u32_le(p, 6036, 1566538285) + k_put_u32_le(p, 6040, 1595943210) + k_put_u32_le(p, 6044, 1953326440) + k_put_u32_le(p, 6048, 540750141) + k_put_u32_le(p, 6052, 1634038370) + k_put_u32_le(p, 6056, 993730667) + k_put_u32_le(p, 6060, 1634952480) + k_put_u32_le(p, 6064, 1679833955) + k_put_u32_le(p, 6068, 543518319) + k_put_u32_le(p, 6072, 606216252) + k_put_u32_le(p, 6076, 2002874975);
effect(mmap) fn init_w_95(p:int) -> int = k_put_u32_le(p, 6080, 538970658) + k_put_u32_le(p, 6084, 1528850025) + k_put_u32_le(p, 6088, 1596203552) + k_put_u32_le(p, 6092, 1953326440) + k_put_u32_le(p, 6096, 1697456162) + k_put_u32_le(p, 6100, 540090481) + k_put_u32_le(p, 6104, 1948269405) + k_put_u32_le(p, 6108, 175007080) + k_put_u32_le(p, 6112, 538976288) + k_put_u32_le(p, 6116, 1852404336) + k_put_u32_le(p, 6120, 656434804) + k_put_u32_le(p, 6124, 1851552549) + k_put_u32_le(p, 6128, 606216231) + k_put_u32_le(p, 6132, 2002874975) + k_put_u32_le(p, 6136, 1044258850) + k_put_u32_le(p, 6140, 1596203552);
effect(mmap) fn init_w_96(p:int) -> int = k_put_u32_le(p, 6144, 1601004915) + k_put_u32_le(p, 6148, 1936745828) + k_put_u32_le(p, 6152, 538970658) + k_put_u32_le(p, 6156, 537553254) + k_put_u32_le(p, 6160, 1919442720) + k_put_u32_le(p, 6164, 1026712421) + k_put_u32_le(p, 6168, 1595947824) + k_put_u32_le(p, 6172, 673463668) + k_put_u32_le(p, 6176, 1852404336) + k_put_u32_le(p, 6180, 656434804) + k_put_u32_le(p, 6184, 690451548) + k_put_u32_le(p, 6188, 1752637499) + k_put_u32_le(p, 6192, 543517801) + k_put_u32_le(p, 6196, 1028867657) + k_put_u32_le(p, 6200, 1634038304) + k_put_u32_le(p, 6204, 1915560036);
effect(mmap) fn init_w_97(p:int) -> int = k_put_u32_le(p, 6208, 1819434784) + k_put_u32_le(p, 6212, 545029152) + k_put_u32_le(p, 6216, 1848451163) + k_put_u32_le(p, 6220, 1596203552) + k_put_u32_le(p, 6224, 539126898) + k_put_u32_le(p, 6228, 1679833949) + k_put_u32_le(p, 6232, 1918836847) + k_put_u32_le(p, 6236, 606223732) + k_put_u32_le(p, 6240, 1819434875) + k_put_u32_le(p, 6244, 1601905699) + k_put_u32_le(p, 6248, 623209586) + k_put_u32_le(p, 6252, 979050843) + k_put_u32_le(p, 6256, 1667330163) + k_put_u32_le(p, 6260, 1566390885) + k_put_u32_le(p, 6264, 578649386) + k_put_u32_le(p, 6268, 1633886267);
effect(mmap) fn init_w_98(p:int) -> int = k_put_u32_le(p, 6272, 572548467) + k_put_u32_le(p, 6276, 1953652516) + k_put_u32_le(p, 6280, 1852383266) + k_put_u32_le(p, 6284, 1701978656) + k_put_u32_le(p, 6288, 1685221219) + k_put_u32_le(p, 6292, 1096491552) + k_put_u32_le(p, 6296, 761354797) + k_put_u32_le(p, 6300, 710762362) + k_put_u32_le(p, 6304, 1701978748) + k_put_u32_le(p, 6308, 1685221219) + k_put_u32_le(p, 6312, 1952414500) + k_put_u32_le(p, 6316, 1096491645) + k_put_u32_le(p, 6320, 761354797) + k_put_u32_le(p, 6324, 710762362) + k_put_u32_le(p, 6328, 1769349756) + k_put_u32_le(p, 6332, 572553061);
effect(mmap) fn init_w_99(p:int) -> int = k_put_u32_le(p, 6336, 1512915291) + k_put_u32_le(p, 6340, 1601842529) + k_put_u32_le(p, 6344, 578562653) + k_put_u32_le(p, 6348, 2003134838) + k_put_u32_le(p, 6352, 1952414500) + k_put_u32_le(p, 6356, 1096491645) + k_put_u32_le(p, 6360, 761354797) + k_put_u32_le(p, 6364, 710762362) + k_put_u32_le(p, 6368, 975317628) + k_put_u32_le(p, 6372, 690627130) + k_put_u32_le(p, 6376, 1919442720) + k_put_u32_le(p, 6380, 1026712421) + k_put_u32_le(p, 6384, 1646279473) + k_put_u32_le(p, 6388, 1801545074) + k_put_u32_le(p, 6392, 540752672) + k_put_u32_le(p, 6396, 1667330917);
effect(mmap) fn init_w_100(p:int) -> int = k_put_u32_le(p, 6400, 1868832827) + k_put_u32_le(p, 6404, 1008756078) + k_put_u32_le(p, 6408, 1596203552) + k_put_u32_le(p, 6412, 577594739) + k_put_u32_le(p, 6416, 1763713034) + k_put_u32_le(p, 6420, 542842982) + k_put_u32_le(p, 6424, 1751065634) + k_put_u32_le(p, 6428, 845374834) + k_put_u32_le(p, 6432, 1697456162) + k_put_u32_le(p, 6436, 540090481) + k_put_u32_le(p, 6440, 1948269405) + k_put_u32_le(p, 6444, 175007080) + k_put_u32_le(p, 6448, 538976288) + k_put_u32_le(p, 6452, 1852404336) + k_put_u32_le(p, 6456, 656434804) + k_put_u32_le(p, 6460, 1851552549);
effect(mmap) fn init_w_101(p:int) -> int = k_put_u32_le(p, 6464, 606216231) + k_put_u32_le(p, 6468, 1835365215) + k_put_u32_le(p, 6472, 1044258850) + k_put_u32_le(p, 6476, 1596203552) + k_put_u32_le(p, 6480, 1701340019) + k_put_u32_le(p, 6484, 1683972461) + k_put_u32_le(p, 6488, 577990757) + k_put_u32_le(p, 6492, 1713381386) + k_put_u32_le(p, 6496, 538970729) + k_put_u32_le(p, 6500, 1852404336) + k_put_u32_le(p, 6504, 656434804) + k_put_u32_le(p, 6508, 1851552549) + k_put_u32_le(p, 6512, 606216231) + k_put_u32_le(p, 6516, 1701602143) + k_put_u32_le(p, 6520, 539127393) + k_put_u32_le(p, 6524, 572538430);
effect(mmap) fn init_w_102(p:int) -> int = k_put_u32_le(p, 6528, 1701076772) + k_put_u32_le(p, 6532, 1918984048) + k_put_u32_le(p, 6536, 170029927) + k_put_u32_le(p, 6540, 1701736292) + k_put_u32_le(p, 6544, 572537888) + k_put_u32_le(p, 6548, 1146244900) + k_put_u32_le(p, 6552, 1180652101) + k_put_u32_le(p, 6556, 574966857) + k_put_u32_le(p, 6560, 1313147402) + k_put_u32_le(p, 6564, 1599689300) + k_put_u32_le(p, 6568, 1029128530) + k_put_u32_le(p, 6572, 1331110946) + k_put_u32_le(p, 6576, 1697598290) + k_put_u32_le(p, 6580, 2037544046) + k_put_u32_le(p, 6584, 2002874926) + k_put_u32_le(p, 6588, 577988398);
effect(mmap) fn init_w_103(p:int) -> int = k_put_u32_le(p, 6592, 1414415626) + k_put_u32_le(p, 6596, 1398757714) + k_put_u32_le(p, 6600, 574442821) + k_put_u32_le(p, 6604, 1380931364) + k_put_u32_le(p, 6608, 1852125003) + k_put_u32_le(p, 6612, 779711092) + k_put_u32_le(p, 6616, 778921331) + k_put_u32_le(p, 6620, 170029927) + k_put_u32_le(p, 6624, 1381256773) + k_put_u32_le(p, 6628, 1163026265) + k_put_u32_le(p, 6632, 606223683) + k_put_u32_le(p, 6636, 1263685463) + k_put_u32_le(p, 6640, 1953391919) + k_put_u32_le(p, 6644, 1915648370) + k_put_u32_le(p, 6648, 1731093349) + k_put_u32_le(p, 6652, 1158292083);
effect(mmap) fn init_w_104(p:int) -> int = k_put_u32_le(p, 6656, 1498567758) + k_put_u32_le(p, 6660, 1162625887) + k_put_u32_le(p, 6664, 574443073) + k_put_u32_le(p, 6668, 1380931364) + k_put_u32_le(p, 6672, 1852125003) + k_put_u32_le(p, 6676, 779711092) + k_put_u32_le(p, 6680, 170029927) + k_put_u32_le(p, 6684, 1769108595) + k_put_u32_le(p, 6688, 1835622256) + k_put_u32_le(p, 6692, 1953656688) + k_put_u32_le(p, 6696, 606216307) + k_put_u32_le(p, 6700, 1381256773) + k_put_u32_le(p, 6704, 1094934361) + k_put_u32_le(p, 6708, 575557454) + k_put_u32_le(p, 6712, 1159995936) + k_put_u32_le(p, 6716, 1498567758);
effect(mmap) fn init_w_105(p:int) -> int = k_put_u32_le(p, 6720, 1463898719) + k_put_u32_le(p, 6724, 1869351458) + k_put_u32_le(p, 6728, 1601332599) + k_put_u32_le(p, 6732, 1634559347) + k_put_u32_le(p, 6736, 1667855470) + k_put_u32_le(p, 6740, 1159995936) + k_put_u32_le(p, 6744, 1498567758) + k_put_u32_le(p, 6748, 1463898719) + k_put_u32_le(p, 6752, 606216226) + k_put_u32_le(p, 6756, 1381256773) + k_put_u32_le(p, 6760, 1163091801) + k_put_u32_le(p, 6764, 572531277) + k_put_u32_le(p, 6768, 1702059812) + k_put_u32_le(p, 6772, 1701076845) + k_put_u32_le(p, 6776, 170029936) + k_put_u32_le(p, 6780, 1702326124);
effect(mmap) fn init_w_106(p:int) -> int = k_put_u32_le(p, 6784, 1701994354) + k_put_u32_le(p, 6788, 1685221219) + k_put_u32_le(p, 6792, 606216307) + k_put_u32_le(p, 6796, 1381256773) + k_put_u32_le(p, 6800, 1163091801) + k_put_u32_le(p, 6804, 572531277) + k_put_u32_le(p, 6808, 1414415652) + k_put_u32_le(p, 6812, 1381980498) + k_put_u32_le(p, 6816, 539116357) + k_put_u32_le(p, 6820, 1935615010) + k_put_u32_le(p, 6824, 1835362403) + k_put_u32_le(p, 6828, 1701076833) + k_put_u32_le(p, 6832, 170029936) + k_put_u32_le(p, 6836, 1717921887) + k_put_u32_le(p, 6840, 993017190) + k_put_u32_le(p, 6844, 1031036704);
effect(mmap) fn init_w_107(p:int) -> int = k_put_u32_le(p, 6848, 1919952932) + k_put_u32_le(p, 6852, 1718906473) + k_put_u32_le(p, 6856, 1952196384) + k_put_u32_le(p, 6860, 540748071) + k_put_u32_le(p, 6864, 1818847351) + k_put_u32_le(p, 6868, 1179197541) + k_put_u32_le(p, 6872, 1914715475) + k_put_u32_le(p, 6876, 543449445) + k_put_u32_le(p, 6880, 1595961901) + k_put_u32_le(p, 6884, 2082499685) + k_put_u32_le(p, 6888, 542843004) + k_put_u32_le(p, 6892, 572550701) + k_put_u32_le(p, 6896, 1818582820) + k_put_u32_le(p, 6900, 995958818) + k_put_u32_le(p, 6904, 544171040) + k_put_u32_le(p, 6908, 1031038303);
effect(mmap) fn init_w_108(p:int) -> int = k_put_u32_le(p, 6912, 1601905698) + k_put_u32_le(p, 6916, 606301285) + k_put_u32_le(p, 6920, 1818582907) + k_put_u32_le(p, 6924, 559621413) + k_put_u32_le(p, 6928, 1886599771) + k_put_u32_le(p, 6932, 979723105) + k_put_u32_le(p, 6936, 2099928413) + k_put_u32_le(p, 6940, 540746365) + k_put_u32_le(p, 6944, 1702060387) + k_put_u32_le(p, 6948, 1596203552) + k_put_u32_le(p, 6952, 539128933) + k_put_u32_le(p, 6956, 572550761) + k_put_u32_le(p, 6960, 1701209701) + k_put_u32_le(p, 6964, 573076579) + k_put_u32_le(p, 6968, 1696758826) + k_put_u32_le(p, 6972, 1667589734);
effect(mmap) fn init_w_109(p:int) -> int = k_put_u32_le(p, 6976, 573055092) + k_put_u32_le(p, 6980, 1696758826) + k_put_u32_le(p, 6984, 1667589734) + k_put_u32_le(p, 6988, 1601905780) + k_put_u32_le(p, 6992, 573078900) + k_put_u32_le(p, 6996, 1595943210) + k_put_u32_le(p, 7000, 1717986664) + k_put_u32_le(p, 7004, 540750141) + k_put_u32_le(p, 7008, 1634038370) + k_put_u32_le(p, 7012, 993730667) + k_put_u32_le(p, 7016, 1634952480) + k_put_u32_le(p, 7020, 1679833955) + k_put_u32_le(p, 7024, 543518319) + k_put_u32_le(p, 7028, 606216252) + k_put_u32_le(p, 7032, 1381256773) + k_put_u32_le(p, 7036, 1163026265);
effect(mmap) fn init_w_110(p:int) -> int = k_put_u32_le(p, 7040, 1762271811) + k_put_u32_le(p, 7044, 542842982) + k_put_u32_le(p, 7048, 572548653) + k_put_u32_le(p, 7052, 1179010340) + k_put_u32_le(p, 7056, 1599357765) + k_put_u32_le(p, 7060, 575033410) + k_put_u32_le(p, 7064, 639655200) + k_put_u32_le(p, 7068, 542842918) + k_put_u32_le(p, 7072, 1751065634) + k_put_u32_le(p, 7076, 577136229) + k_put_u32_le(p, 7080, 1902456096) + k_put_u32_le(p, 7084, 1562390816) + k_put_u32_le(p, 7088, 1752440891) + k_put_u32_le(p, 7092, 537554533) + k_put_u32_le(p, 7096, 1159995936) + k_put_u32_le(p, 7100, 1128613446);
effect(mmap) fn init_w_111(p:int) -> int = k_put_u32_le(p, 7104, 1346527060) + k_put_u32_le(p, 7108, 757080646) + k_put_u32_le(p, 7112, 1701339949) + k_put_u32_le(p, 7116, 572549987) + k_put_u32_le(p, 7120, 1414415652) + k_put_u32_le(p, 7124, 1381980498) + k_put_u32_le(p, 7128, 539116357) + k_put_u32_le(p, 7132, 1701064510) + k_put_u32_le(p, 7136, 1970155382) + k_put_u32_le(p, 7140, 537554028) + k_put_u32_le(p, 7144, 1159995936) + k_put_u32_le(p, 7148, 1128613446) + k_put_u32_le(p, 7152, 1346527060) + k_put_u32_le(p, 7156, 757080646) + k_put_u32_le(p, 7160, 1920234285) + k_put_u32_le(p, 7164, 572551273);
effect(mmap) fn init_w_112(p:int) -> int = k_put_u32_le(p, 7168, 1414415652) + k_put_u32_le(p, 7172, 1381980498) + k_put_u32_le(p, 7176, 539116357) + k_put_u32_le(p, 7180, 1313154082) + k_put_u32_le(p, 7184, 1599689300) + k_put_u32_le(p, 7188, 1095060547) + k_put_u32_le(p, 7192, 1695162958) + k_put_u32_le(p, 7196, 174420844) + k_put_u32_le(p, 7200, 1885544480) + k_put_u32_le(p, 7204, 1159995936) + k_put_u32_le(p, 7208, 1498567758) + k_put_u32_le(p, 7212, 1128616543) + k_put_u32_le(p, 7216, 606216226) + k_put_u32_le(p, 7220, 1381256773) + k_put_u32_le(p, 7224, 1279483737) + k_put_u32_le(p, 7228, 575553861);
effect(mmap) fn init_w_113(p:int) -> int = k_put_u32_le(p, 7232, 174679562) + k_put_u32_le(p, 7236, 1109402378) + k_put_u32_le(p, 7240, 1684826485) + k_put_u32_le(p, 7244, 1836016416) + k_put_u32_le(p, 7248, 1701603696) + k_put_u32_le(p, 7252, 1852383346) + k_put_u32_le(p, 7256, 1633906550) + k_put_u32_le(p, 7260, 1852795252) + k_put_u32_le(p, 7264, 1953068832) + k_put_u32_le(p, 7268, 757932136) + k_put_u32_le(p, 7272, 544236900) + k_put_u32_le(p, 7276, 544370534) + k_put_u32_le(p, 7280, 1919252069) + k_put_u32_le(p, 7284, 1701978233) + k_put_u32_le(p, 7288, 1986817907) + k_put_u32_le(p, 7292, 1679844453);
effect(mmap) fn init_w_114(p:int) -> int = k_put_u32_le(p, 7296, 1852141669) + k_put_u32_le(p, 7300, 1668179300) + k_put_u32_le(p, 7304, 1667172985) + k_put_u32_le(p, 7308, 1717527661) + k_put_u32_le(p, 7312, 1030057065) + k_put_u32_le(p, 7316, 1331110946) + k_put_u32_le(p, 7320, 1915702098) + k_put_u32_le(p, 7324, 1667198581) + k_put_u32_le(p, 7328, 1768975727) + k_put_u32_le(p, 7332, 1932420460) + k_put_u32_le(p, 7336, 2064261736) + k_put_u32_le(p, 7340, 1881153546) + k_put_u32_le(p, 7344, 1953393010) + k_put_u32_le(p, 7348, 589766758) + k_put_u32_le(p, 7352, 1768042273) + k_put_u32_le(p, 7356, 1752379246);
effect(mmap) fn init_w_115(p:int) -> int = k_put_u32_le(p, 7360, 1702063708) + k_put_u32_le(p, 7364, 1697456244) + k_put_u32_le(p, 7368, 1701731445) + k_put_u32_le(p, 7372, 543384952) + k_put_u32_le(p, 7376, 573645858) + k_put_u32_le(p, 7380, 841228832) + k_put_u32_le(p, 7384, 606216226) + k_put_u32_le(p, 7388, 170336819) + k_put_u32_le(p, 7392, 1868963872) + k_put_u32_le(p, 7396, 1633624178) + k_put_u32_le(p, 7400, 1763731314) + k_put_u32_le(p, 7404, 606216302) + k_put_u32_le(p, 7408, 540746304) + k_put_u32_le(p, 7412, 537554788) + k_put_u32_le(p, 7416, 1595940896) + k_put_u32_le(p, 7420, 1767862643);
effect(mmap) fn init_w_116(p:int) -> int = k_put_u32_le(p, 7424, 606223726) + k_put_u32_le(p, 7428, 1735549279) + k_put_u32_le(p, 7432, 1595947810) + k_put_u32_le(p, 7436, 1868525939) + k_put_u32_le(p, 7440, 574452853) + k_put_u32_le(p, 7444, 538970658) + k_put_u32_le(p, 7448, 1752637472) + k_put_u32_le(p, 7452, 543517801) + k_put_u32_le(p, 7456, 1679833914) + k_put_u32_le(p, 7460, 1633886319) + k_put_u32_le(p, 7464, 572548467) + k_put_u32_le(p, 7468, 1903386404) + k_put_u32_le(p, 7472, 577661279) + k_put_u32_le(p, 7476, 544106784) + k_put_u32_le(p, 7480, 572989994) + k_put_u32_le(p, 7484, 1595943210);
effect(mmap) fn init_w_117(p:int) -> int = k_put_u32_le(p, 7488, 1868525939) + k_put_u32_le(p, 7492, 574452853) + k_put_u32_le(p, 7496, 1935637284) + k_put_u32_le(p, 7500, 1970233201) + k_put_u32_le(p, 7504, 2065988980) + k_put_u32_le(p, 7508, 1601270623) + k_put_u32_le(p, 7512, 623210089) + k_put_u32_le(p, 7516, 2099914588) + k_put_u32_le(p, 7520, 660364327) + k_put_u32_le(p, 7524, 540746279) + k_put_u32_le(p, 7528, 1601270623) + k_put_u32_le(p, 7532, 574451305) + k_put_u32_le(p, 7536, 1935637284) + k_put_u32_le(p, 7540, 1852399473) + k_put_u32_le(p, 7544, 660351523) + k_put_u32_le(p, 7548, 991961725);
effect(mmap) fn init_w_118(p:int) -> int = k_put_u32_le(p, 7552, 690626619) + k_put_u32_le(p, 7556, 1936023328) + k_put_u32_le(p, 7560, 1701863779) + k_put_u32_le(p, 7564, 606223716) + k_put_u32_le(p, 7568, 1903386491) + k_put_u32_le(p, 7572, 1953853279) + k_put_u32_le(p, 7576, 1601905789) + k_put_u32_le(p, 7580, 1767862643) + k_put_u32_le(p, 7584, 992116078) + k_put_u32_le(p, 7588, 1701995040) + k_put_u32_le(p, 7592, 991980385) + k_put_u32_le(p, 7596, 1936007227) + k_put_u32_le(p, 7600, 540762977) + k_put_u32_le(p, 7604, 1701736292) + k_put_u32_le(p, 7608, 538976266) + k_put_u32_le(p, 7612, 1769107488);
effect(mmap) fn init_w_119(p:int) -> int = k_put_u32_le(p, 7616, 543585390) + k_put_u32_le(p, 7620, 623321122) + k_put_u32_le(p, 7624, 539109235) + k_put_u32_le(p, 7628, 1700733986) + k_put_u32_le(p, 7632, 1885430643) + k_put_u32_le(p, 7636, 170026085) + k_put_u32_le(p, 7640, 1868832800) + k_put_u32_le(p, 7644, 537552238) + k_put_u32_le(p, 7648, 1768453920) + k_put_u32_le(p, 7652, 1226859884) + k_put_u32_le(p, 7656, 540889926) + k_put_u32_le(p, 7660, 1684104562) + k_put_u32_le(p, 7664, 544353568) + k_put_u32_le(p, 7668, 540763231) + k_put_u32_le(p, 7672, 537554788) + k_put_u32_le(p, 7676, 1595940896);
effect(mmap) fn init_w_120(p:int) -> int = k_put_u32_le(p, 7680, 1767862643) + k_put_u32_le(p, 7684, 606223726) + k_put_u32_le(p, 7688, 992109663) + k_put_u32_le(p, 7692, 1903386400) + k_put_u32_le(p, 7696, 1953853279) + k_put_u32_le(p, 7700, 170009149) + k_put_u32_le(p, 7704, 538976288) + k_put_u32_le(p, 7708, 1818847351) + k_put_u32_le(p, 7712, 993665125) + k_put_u32_le(p, 7716, 544171040) + k_put_u32_le(p, 7720, 1702060387) + k_put_u32_le(p, 7724, 1596203552) + k_put_u32_le(p, 7728, 1767862643) + k_put_u32_le(p, 7732, 1763713646) + k_put_u32_le(p, 7736, 573186158) + k_put_u32_le(p, 7740, 690627111);
effect(mmap) fn init_w_121(p:int) -> int = k_put_u32_le(p, 7744, 1903386400) + k_put_u32_le(p, 7748, 1953853279) + k_put_u32_le(p, 7752, 2065965629) + k_put_u32_le(p, 7756, 1601270623) + k_put_u32_le(p, 7760, 2104784239) + k_put_u32_le(p, 7764, 1935637284) + k_put_u32_le(p, 7768, 1852399473) + k_put_u32_le(p, 7772, 660350245) + k_put_u32_le(p, 7776, 1546091818) + k_put_u32_le(p, 7780, 572991324) + k_put_u32_le(p, 7784, 1935614011) + k_put_u32_le(p, 7788, 1852399473) + k_put_u32_le(p, 7792, 2065965629) + k_put_u32_le(p, 7796, 1601270623) + k_put_u32_le(p, 7800, 706965097) + k_put_u32_le(p, 7804, 578627420);
effect(mmap) fn init_w_122(p:int) -> int = k_put_u32_le(p, 7808, 540752672) + k_put_u32_le(p, 7812, 1595943210) + k_put_u32_le(p, 7816, 1668506980) + k_put_u32_le(p, 7820, 1684369505) + k_put_u32_le(p, 7824, 2065965629) + k_put_u32_le(p, 7828, 1601270623) + k_put_u32_le(p, 7832, 2104784239) + k_put_u32_le(p, 7836, 1935637284) + k_put_u32_le(p, 7840, 1852399473) + k_put_u32_le(p, 7844, 540746365) + k_put_u32_le(p, 7848, 1634038370) + k_put_u32_le(p, 7852, 993730667) + k_put_u32_le(p, 7856, 1634952480) + k_put_u32_le(p, 7860, 1679833955) + k_put_u32_le(p, 7864, 174419567) + k_put_u32_le(p, 7868, 538976288);
effect(mmap) fn init_w_123(p:int) -> int = k_put_u32_le(p, 7872, 1852404336) + k_put_u32_le(p, 7876, 572548724) + k_put_u32_le(p, 7880, 1680682272) + k_put_u32_le(p, 7884, 656437349) + k_put_u32_le(p, 7888, 573010725) + k_put_u32_le(p, 7892, 1596203552) + k_put_u32_le(p, 7896, 1668506980) + k_put_u32_le(p, 7900, 1684369505) + k_put_u32_le(p, 7904, 538970658) + k_put_u32_le(p, 7908, 1701736292) + k_put_u32_le(p, 7912, 572537888) + k_put_u32_le(p, 7916, 1701076772) + k_put_u32_le(p, 7920, 1918984048) + k_put_u32_le(p, 7924, 170029927) + k_put_u32_le(p, 7928, 1919950880) + k_put_u32_le(p, 7932, 1718906473);
effect(mmap) fn init_w_124(p:int) -> int = k_put_u32_le(p, 7936, 1851533088) + k_put_u32_le(p, 7940, 545065511) + k_put_u32_le(p, 7944, 606216254) + k_put_u32_le(p, 7948, 1684890463) + k_put_u32_le(p, 7952, 1818846815) + k_put_u32_le(p, 7956, 1661608549) + k_put_u32_le(p, 7960, 1685024104) + k_put_u32_le(p, 7964, 544746272) + k_put_u32_le(p, 7968, 1667179554) + k_put_u32_le(p, 7972, 1717527661) + k_put_u32_le(p, 7976, 577072233) + k_put_u32_le(p, 7980, 1752369674) + k_put_u32_le(p, 7984, 1596203552) + k_put_u32_le(p, 7988, 1600417123) + k_put_u32_le(p, 7992, 1701603686) + k_put_u32_le(p, 7996, 606216226);
effect(mmap) fn init_w_125(p:int) -> int = k_put_u32_le(p, 8000, 1347243843) + k_put_u32_le(p, 8004, 1380273225) + k_put_u32_le(p, 8008, 606216226) + k_put_u32_le(p, 8012, 1381256773) + k_put_u32_le(p, 8016, 1279483737) + k_put_u32_le(p, 8020, 575553861) + k_put_u32_le(p, 8024, 1327768096) + k_put_u32_le(p, 8028, 170021973) + k_put_u32_le(p, 8032, 0);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p) + init_w_95(p);
effect(mmap) fn init_g_6(p:int) -> int = init_w_96(p) + init_w_97(p) + init_w_98(p) + init_w_99(p) + init_w_100(p) + init_w_101(p) + init_w_102(p) + init_w_103(p) + init_w_104(p) + init_w_105(p) + init_w_106(p) + init_w_107(p) + init_w_108(p) + init_w_109(p) + init_w_110(p) + init_w_111(p);
effect(mmap) fn init_g_7(p:int) -> int = init_w_112(p) + init_w_113(p) + init_w_114(p) + init_w_115(p) + init_w_116(p) + init_w_117(p) + init_w_118(p) + init_w_119(p) + init_w_120(p) + init_w_121(p) + init_w_122(p) + init_w_123(p) + init_w_124(p) + init_w_125(p);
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
  let ncopied = iterate(copy_arg_step, 32 + (ua + us) * 0, 0, st) in
  let un = k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 15) + k_put_u64_le(envp, 8, pool + 81) + k_put_u64_le(envp, 16, pool + 92) + k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
