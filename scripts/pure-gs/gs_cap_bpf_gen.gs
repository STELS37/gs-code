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
// gs-cap-bpf-gen.sh -> pure-GS zero-libc CLI
// Pure-GS zero-libc CLI wrapper with full argv forwarding (Batch 11).
// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn copy_arg_step(acc:int, i:int, st:int) -> int =
  let argc = k_get_u64_le(st, 0) in
  let argv = k_get_u64_le(st, 8) in
  let ai = i + 1 in
  ai >= argc ? acc :
  let p = cli_argv_ptr(ai) in
  let u = k_put_u64_le(argv, (i + 4) * 8, p) in
  acc + 1 + u * 0;
effect(mmap) fn init_w_0(p:int) -> int = k_put_u32_le(p, 0, 1852400175) + k_put_u32_le(p, 4, 1935761967) + k_put_u32_le(p, 8, 1663893608) + k_put_u32_le(p, 12, 1342201600) + k_put_u32_le(p, 16, 1028150337) + k_put_u32_le(p, 20, 1920169263) + k_put_u32_le(p, 24, 1668246575) + k_put_u32_le(p, 28, 1932487777) + k_put_u32_le(p, 32, 980314466) + k_put_u32_le(p, 36, 1920169263) + k_put_u32_le(p, 40, 1668246575) + k_put_u32_le(p, 44, 1647275105) + k_put_u32_le(p, 48, 792358505) + k_put_u32_le(p, 52, 796029813) + k_put_u32_le(p, 56, 1852400243) + k_put_u32_le(p, 60, 1937059642);
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 1768042354) + k_put_u32_le(p, 68, 1932474990) + k_put_u32_le(p, 72, 980314466) + k_put_u32_le(p, 76, 1852400175) + k_put_u32_le(p, 80, 1297041408) + k_put_u32_le(p, 84, 1915698501) + k_put_u32_le(p, 88, 7630703) + k_put_u32_le(p, 92, 1096762188) + k_put_u32_le(p, 96, 1128090700) + k_put_u32_le(p, 100, 790700800) + k_put_u32_le(p, 104, 795765090) + k_put_u32_le(p, 108, 587884659) + k_put_u32_le(p, 112, 1920290848) + k_put_u32_le(p, 116, 1330654565) + k_put_u32_le(p, 120, 542656851) + k_put_u32_le(p, 124, 1869768058);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 1651076141) + k_put_u32_le(p, 132, 1818435683) + k_put_u32_le(p, 136, 1769173857) + k_put_u32_le(p, 140, 1346510947) + k_put_u32_le(p, 144, 1932009542) + k_put_u32_le(p, 148, 1868784485) + k_put_u32_le(p, 152, 1647145069) + k_put_u32_le(p, 156, 539584112) + k_put_u32_le(p, 160, 1701322819) + k_put_u32_le(p, 164, 1919247457) + k_put_u32_le(p, 168, 1852139296) + k_put_u32_le(p, 172, 1952543333) + k_put_u32_le(p, 176, 1713402479) + k_put_u32_le(p, 180, 544042866) + k_put_u32_le(p, 184, 1768841581) + k_put_u32_le(p, 188, 1953719654);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 1869834798) + k_put_u32_le(p, 196, 587869806) + k_put_u32_le(p, 200, 1634030112) + k_put_u32_le(p, 204, 572552036) + k_put_u32_le(p, 208, 1936744803) + k_put_u32_le(p, 212, 1919295522) + k_put_u32_le(p, 216, 1629515119) + k_put_u32_le(p, 220, 542328608) + k_put_u32_le(p, 224, 1634754915) + k_put_u32_le(p, 228, 1768712546) + k_put_u32_le(p, 232, 1830844788) + k_put_u32_le(p, 236, 1718185569) + k_put_u32_le(p, 240, 745829221) + k_put_u32_le(p, 244, 1818326560) + k_put_u32_le(p, 248, 1952539753) + k_put_u32_le(p, 252, 1713402725);
effect(mmap) fn init_w_4(p:int) -> int = k_put_u32_le(p, 256, 762079585) + k_put_u32_le(p, 260, 1936682083) + k_put_u32_le(p, 264, 1629512805) + k_put_u32_le(p, 268, 1852399975) + k_put_u32_le(p, 272, 1948284019) + k_put_u32_le(p, 276, 587883880) + k_put_u32_le(p, 280, 1668244512) + k_put_u32_le(p, 284, 1094922099) + k_put_u32_le(p, 288, 1229078864) + k_put_u32_le(p, 292, 1498696012) + k_put_u32_le(p, 296, 1599031647) + k_put_u32_le(p, 300, 1414419794) + k_put_u32_le(p, 304, 1598377289) + k_put_u32_le(p, 308, 1128616019) + k_put_u32_le(p, 312, 543452462) + k_put_u32_le(p, 316, 1869376609);
effect(mmap) fn init_w_5(p:int) -> int = k_put_u32_le(p, 320, 1936288887) + k_put_u32_le(p, 324, 1629498484) + k_put_u32_le(p, 328, 1696621678) + k_put_u32_le(p, 332, 1937009005) + k_put_u32_le(p, 336, 1679843616) + k_put_u32_le(p, 340, 1919251557) + k_put_u32_le(p, 344, 1768843629) + k_put_u32_le(p, 348, 1667855475) + k_put_u32_le(p, 352, 1713382154) + k_put_u32_le(p, 356, 1936024946) + k_put_u32_le(p, 360, 1684955508) + k_put_u32_le(p, 364, 543649385) + k_put_u32_le(p, 368, 1701322819) + k_put_u32_le(p, 372, 1919247457) + k_put_u32_le(p, 376, 1852793632) + k_put_u32_le(p, 380, 1852399988);
effect(mmap) fn init_w_6(p:int) -> int = k_put_u32_le(p, 384, 543649385) + k_put_u32_le(p, 388, 1920234336) + k_put_u32_le(p, 392, 544498549) + k_put_u32_le(p, 396, 1801678707) + k_put_u32_le(p, 400, 1818846815) + k_put_u32_le(p, 404, 544367988) + k_put_u32_le(p, 408, 1667199847) + k_put_u32_le(p, 412, 1650421857) + k_put_u32_le(p, 416, 1717528176) + k_put_u32_le(p, 420, 1702128745) + k_put_u32_le(p, 424, 1616730994) + k_put_u32_le(p, 428, 1629496074) + k_put_u32_le(p, 432, 1612735598) + k_put_u32_le(p, 436, 1667199847) + k_put_u32_le(p, 440, 1767862369) + k_put_u32_le(p, 444, 1635021678);
effect(mmap) fn init_w_7(p:int) -> int = k_put_u32_le(p, 448, 1935633516) + k_put_u32_le(p, 452, 1868784485) + k_put_u32_le(p, 456, 1650421869) + k_put_u32_le(p, 460, 690513520) + k_put_u32_le(p, 464, 1344807008) + k_put_u32_le(p, 468, 1163091794) + k_put_u32_le(p, 472, 1330536276) + k_put_u32_le(p, 476, 1464159839) + k_put_u32_le(p, 480, 1230131295) + k_put_u32_le(p, 484, 723538774) + k_put_u32_le(p, 488, 1128616736) + k_put_u32_le(p, 492, 1347243843) + k_put_u32_le(p, 496, 1413829471) + k_put_u32_le(p, 500, 1146047839) + k_put_u32_le(p, 504, 1229348677) + k_put_u32_le(p, 508, 1380275276);
effect(mmap) fn init_w_8(p:int) -> int = k_put_u32_le(p, 512, 587869737) + k_put_u32_le(p, 516, 1428169482) + k_put_u32_le(p, 520, 1701273971) + k_put_u32_le(p, 524, 539167290) + k_put_u32_le(p, 528, 1752375328) + k_put_u32_le(p, 532, 1919120160) + k_put_u32_le(p, 536, 1937010793) + k_put_u32_le(p, 540, 762537775) + k_put_u32_le(p, 544, 762339683) + k_put_u32_le(p, 548, 761688162) + k_put_u32_le(p, 552, 778986855) + k_put_u32_le(p, 556, 1008756851) + k_put_u32_le(p, 560, 1768841581) + k_put_u32_le(p, 564, 1953719654) + k_put_u32_le(p, 568, 1869834798) + k_put_u32_le(p, 572, 1528839790);
effect(mmap) fn init_w_9(p:int) -> int = k_put_u32_le(p, 576, 1886680431) + k_put_u32_le(p, 580, 1747874933) + k_put_u32_le(p, 584, 760946781) + k_put_u32_le(p, 588, 1869770797) + k_put_u32_le(p, 592, 1701603686) + k_put_u32_le(p, 596, 1851878688) + k_put_u32_le(p, 600, 1936025193) + k_put_u32_le(p, 604, 1970306164) + k_put_u32_le(p, 608, 1798137202) + k_put_u32_le(p, 612, 587881846) + k_put_u32_le(p, 616, 1159734026) + k_put_u32_le(p, 620, 544500088) + k_put_u32_le(p, 624, 762212206) + k_put_u32_le(p, 628, 1869768058) + k_put_u32_le(p, 632, 1634084896) + k_put_u32_le(p, 636, 1663921257);
effect(mmap) fn init_w_10(p:int) -> int = k_put_u32_le(p, 640, 1702063980) + k_put_u32_le(p, 644, 1864378724) + k_put_u32_le(p, 648, 1768759406) + k_put_u32_le(p, 652, 1852404595) + k_put_u32_le(p, 656, 1768300647) + k_put_u32_le(p, 660, 539780460) + k_put_u32_le(p, 664, 1953525093) + k_put_u32_le(p, 668, 1633886329) + k_put_u32_le(p, 672, 539784048) + k_put_u32_le(p, 676, 1965060719) + k_put_u32_le(p, 680, 1869507438) + k_put_u32_le(p, 684, 1714384503) + k_put_u32_le(p, 688, 1768059503) + k_put_u32_le(p, 692, 1852138596) + k_put_u32_le(p, 696, 1885430560) + k_put_u32_le(p, 700, 1818845793);
effect(mmap) fn init_w_11(p:int) -> int = k_put_u32_le(p, 704, 779711593) + k_put_u32_le(p, 708, 1952805642) + k_put_u32_le(p, 712, 1969564960) + k_put_u32_le(p, 716, 1718159882) + k_put_u32_le(p, 720, 572545824) + k_put_u32_le(p, 724, 539108132) + k_put_u32_le(p, 728, 544500781) + k_put_u32_le(p, 732, 995958833) + k_put_u32_le(p, 736, 1701344288) + k_put_u32_le(p, 740, 538970734) + k_put_u32_le(p, 744, 1869112165) + k_put_u32_le(p, 748, 1937056288) + k_put_u32_le(p, 752, 979724129) + k_put_u32_le(p, 756, 1919120160) + k_put_u32_le(p, 760, 1937010793) + k_put_u32_le(p, 764, 762537775);
effect(mmap) fn init_w_12(p:int) -> int = k_put_u32_le(p, 768, 762339683) + k_put_u32_le(p, 772, 761688162) + k_put_u32_le(p, 776, 778986855) + k_put_u32_le(p, 780, 1008756851) + k_put_u32_le(p, 784, 1768841581) + k_put_u32_le(p, 788, 1953719654) + k_put_u32_le(p, 792, 1869834798) + k_put_u32_le(p, 796, 1528839790) + k_put_u32_le(p, 800, 1886680431) + k_put_u32_le(p, 804, 1747874933) + k_put_u32_le(p, 808, 760946781) + k_put_u32_le(p, 812, 1869770797) + k_put_u32_le(p, 816, 1701603686) + k_put_u32_le(p, 820, 1851878688) + k_put_u32_le(p, 824, 1936025193) + k_put_u32_le(p, 828, 1970306164);
effect(mmap) fn init_w_13(p:int) -> int = k_put_u32_le(p, 832, 1798137202) + k_put_u32_le(p, 836, 539123062) + k_put_u32_le(p, 840, 171058750) + k_put_u32_le(p, 844, 2019893280) + k_put_u32_le(p, 848, 840987753) + k_put_u32_le(p, 852, 174679562) + k_put_u32_le(p, 856, 1312902410) + k_put_u32_le(p, 860, 1397048905) + k_put_u32_le(p, 864, 572669268) + k_put_u32_le(p, 868, 1414876938) + k_put_u32_le(p, 872, 170009149) + k_put_u32_le(p, 876, 1179603536) + k_put_u32_le(p, 880, 1027951689) + k_put_u32_le(p, 884, 1851878690) + k_put_u32_le(p, 888, 1936025193) + k_put_u32_le(p, 892, 1091183220);
effect(mmap) fn init_w_14(p:int) -> int = k_put_u32_le(p, 896, 1464814668) + k_put_u32_le(p, 900, 1096045407) + k_put_u32_le(p, 904, 809323331) + k_put_u32_le(p, 908, 1752631818) + k_put_u32_le(p, 912, 543517801) + k_put_u32_le(p, 916, 606216283) + k_put_u32_le(p, 920, 757080611) + k_put_u32_le(p, 924, 807433319) + k_put_u32_le(p, 928, 540761376) + k_put_u32_le(p, 932, 537554788) + k_put_u32_le(p, 936, 1935762208) + k_put_u32_le(p, 940, 606216293) + k_put_u32_le(p, 944, 1763713585) + k_put_u32_le(p, 948, 538970734) + k_put_u32_le(p, 952, 757932064) + k_put_u32_le(p, 956, 1869376609);
effect(mmap) fn init_w_15(p:int) -> int = k_put_u32_le(p, 960, 1953705335) + k_put_u32_le(p, 964, 762012513) + k_put_u32_le(p, 968, 1667458419) + k_put_u32_le(p, 972, 695233903) + k_put_u32_le(p, 976, 538976266) + k_put_u32_le(p, 980, 1092624416) + k_put_u32_le(p, 984, 1464814668) + k_put_u32_le(p, 988, 1096045407) + k_put_u32_le(p, 992, 826100547) + k_put_u32_le(p, 996, 538976266) + k_put_u32_le(p, 1000, 1931485216) + k_put_u32_le(p, 1004, 1952868712) + k_put_u32_le(p, 1008, 538976266) + k_put_u32_le(p, 1012, 991961120) + k_put_u32_le(p, 1016, 538970683) + k_put_u32_le(p, 1020, 757932064);
effect(mmap) fn init_w_16(p:int) -> int = k_put_u32_le(p, 1024, 1718579824) + k_put_u32_le(p, 1028, 694512745) + k_put_u32_le(p, 1032, 538976266) + k_put_u32_le(p, 1036, 1931485216) + k_put_u32_le(p, 1040, 1952868712) + k_put_u32_le(p, 1044, 538976266) + k_put_u32_le(p, 1048, 1528832032) + k_put_u32_le(p, 1052, 589570592) + k_put_u32_le(p, 1056, 1731010594) + k_put_u32_le(p, 1060, 540024948) + k_put_u32_le(p, 1064, 2088509533) + k_put_u32_le(p, 1068, 1696627488) + k_put_u32_le(p, 1072, 544172131) + k_put_u32_le(p, 1076, 1599293218) + k_put_u32_le(p, 1080, 1599095107) + k_put_u32_le(p, 1084, 1598443586);
effect(mmap) fn init_w_17(p:int) -> int = k_put_u32_le(p, 1088, 1028539719) + k_put_u32_le(p, 1092, 1279869254) + k_put_u32_le(p, 1096, 1634038304) + k_put_u32_le(p, 1100, 1030647667) + k_put_u32_le(p, 1104, 1936943469) + k_put_u32_le(p, 1108, 1600613993) + k_put_u32_le(p, 1112, 1718579824) + k_put_u32_le(p, 1116, 1600482409) + k_put_u32_le(p, 1120, 1970037110) + k_put_u32_le(p, 1124, 1042293349) + k_put_u32_le(p, 1128, 540750374) + k_put_u32_le(p, 1132, 1953069157) + k_put_u32_le(p, 1136, 540750368) + k_put_u32_le(p, 1140, 538970749) + k_put_u32_le(p, 1144, 538976288) + k_put_u32_le(p, 1148, 1179603536);
effect(mmap) fn init_w_18(p:int) -> int = k_put_u32_le(p, 1152, 1027951689) + k_put_u32_le(p, 1156, 573645858) + k_put_u32_le(p, 1160, 538976266) + k_put_u32_le(p, 1164, 1931485216) + k_put_u32_le(p, 1168, 1952868712) + k_put_u32_le(p, 1172, 538976266) + k_put_u32_le(p, 1176, 991961120) + k_put_u32_le(p, 1180, 538970683) + k_put_u32_le(p, 1184, 757932064) + k_put_u32_le(p, 1188, 1886152040) + k_put_u32_le(p, 1192, 694693244) + k_put_u32_le(p, 1196, 538976266) + k_put_u32_le(p, 1200, 1696604192) + k_put_u32_le(p, 1204, 544172131) + k_put_u32_le(p, 1208, 1634956578) + k_put_u32_le(p, 1212, 540697959);
effect(mmap) fn init_w_19(p:int) -> int = k_put_u32_le(p, 1216, 1769104243) + k_put_u32_le(p, 1220, 796095600) + k_put_u32_le(p, 1224, 1663923047) + k_put_u32_le(p, 1228, 1647145057) + k_put_u32_le(p, 1232, 1731028592) + k_put_u32_le(p, 1236, 1932422757) + k_put_u32_le(p, 1240, 1832657000) + k_put_u32_le(p, 1244, 1718185569) + k_put_u32_le(p, 1248, 779383653) + k_put_u32_le(p, 1252, 1852797802) + k_put_u32_le(p, 1256, 1868243006) + k_put_u32_le(p, 1260, 1970304117) + k_put_u32_le(p, 1264, 1567108724) + k_put_u32_le(p, 1268, 757947168) + k_put_u32_le(p, 1272, 1718579824) + k_put_u32_le(p, 1276, 543517801);
effect(mmap) fn init_w_20(p:int) -> int = k_put_u32_le(p, 1280, 1768841581) + k_put_u32_le(p, 1284, 1953719654) + k_put_u32_le(p, 1288, 1920299132) + k_put_u32_le(p, 1292, 1986735461) + k_put_u32_le(p, 1296, 537535069) + k_put_u32_le(p, 1300, 538976288) + k_put_u32_le(p, 1304, 1769497888) + k_put_u32_le(p, 1308, 170926196) + k_put_u32_le(p, 1312, 538976288) + k_put_u32_le(p, 1316, 993730592) + k_put_u32_le(p, 1320, 538976266) + k_put_u32_le(p, 1324, 170469920) + k_put_u32_le(p, 1328, 538976288) + k_put_u32_le(p, 1332, 1718165536) + k_put_u32_le(p, 1336, 757095200) + k_put_u32_le(p, 1340, 606216314);
effect(mmap) fn init_w_21(p:int) -> int = k_put_u32_le(p, 1344, 1229865293) + k_put_u32_le(p, 1348, 1414743366) + k_put_u32_le(p, 1352, 995958818) + k_put_u32_le(p, 1356, 1701344288) + k_put_u32_le(p, 1360, 538970734) + k_put_u32_le(p, 1364, 538976288) + k_put_u32_le(p, 1368, 1095573536) + k_put_u32_le(p, 1372, 1162234190) + k_put_u32_le(p, 1376, 574444627) + k_put_u32_le(p, 1380, 170012964) + k_put_u32_le(p, 1384, 538976288) + k_put_u32_le(p, 1388, 1818566688) + k_put_u32_le(p, 1392, 1528850025) + k_put_u32_le(p, 1396, 544877856) + k_put_u32_le(p, 1400, 1431249954) + k_put_u32_le(p, 1404, 1562387028);
effect(mmap) fn init_w_22(p:int) -> int = k_put_u32_le(p, 1408, 1752440891) + k_put_u32_le(p, 1412, 537554533) + k_put_u32_le(p, 1416, 538976288) + k_put_u32_le(p, 1420, 1327505440) + k_put_u32_le(p, 1424, 574444629) + k_put_u32_le(p, 1428, 170012964) + k_put_u32_le(p, 1432, 538976288) + k_put_u32_le(p, 1436, 1818566688) + k_put_u32_le(p, 1440, 537552243) + k_put_u32_le(p, 1444, 538976288) + k_put_u32_le(p, 1448, 1696604192) + k_put_u32_le(p, 1452, 544172131) + k_put_u32_le(p, 1456, 1599293218) + k_put_u32_le(p, 1460, 1599095107) + k_put_u32_le(p, 1464, 1598443586) + k_put_u32_le(p, 1468, 1028539719);
effect(mmap) fn init_w_23(p:int) -> int = k_put_u32_le(p, 1472, 1279869254) + k_put_u32_le(p, 1476, 1634038304) + k_put_u32_le(p, 1480, 1030647667) + k_put_u32_le(p, 1484, 2019913333) + k_put_u32_le(p, 1488, 1952671088) + k_put_u32_le(p, 1492, 1633641573) + k_put_u32_le(p, 1496, 1629513586) + k_put_u32_le(p, 1500, 608003954) + k_put_u32_le(p, 1504, 1042293297) + k_put_u32_le(p, 1508, 537539110) + k_put_u32_le(p, 1512, 538976288) + k_put_u32_le(p, 1516, 1696604192) + k_put_u32_le(p, 1520, 544500088) + k_put_u32_le(p, 1524, 538970674) + k_put_u32_le(p, 1528, 538976288) + k_put_u32_le(p, 1532, 537553254);
effect(mmap) fn init_w_24(p:int) -> int = k_put_u32_le(p, 1536, 538976288) + k_put_u32_le(p, 1540, 1768452896) + k_put_u32_le(p, 1544, 537556070) + k_put_u32_le(p, 1548, 538976288) + k_put_u32_le(p, 1552, 171653920) + k_put_u32_le(p, 1556, 1936007200) + k_put_u32_le(p, 1560, 1678402401) + k_put_u32_le(p, 1564, 174419567) + k_put_u32_le(p, 1568, 1935762186) + k_put_u32_le(p, 1572, 606216293) + k_put_u32_le(p, 1576, 1179603536) + k_put_u32_le(p, 1580, 574966857) + k_put_u32_le(p, 1584, 175008032) + k_put_u32_le(p, 1588, 1634541600) + k_put_u32_le(p, 1592, 1701210478) + k_put_u32_le(p, 1596, 1887204467);
effect(mmap) fn init_w_25(p:int) -> int = k_put_u32_le(p, 1600, 761623157) + k_put_u32_le(p, 1604, 539588203) + k_put_u32_le(p, 1608, 537541435) + k_put_u32_le(p, 1612, 539568672) + k_put_u32_le(p, 1616, 1869112165) + k_put_u32_le(p, 1620, 1397170720) + k_put_u32_le(p, 1624, 1346454367) + k_put_u32_le(p, 1628, 1179664991) + k_put_u32_le(p, 1632, 1313163103) + k_put_u32_le(p, 1636, 1229014589) + k_put_u32_le(p, 1640, 1701978188) + k_put_u32_le(p, 1644, 1852797793) + k_put_u32_le(p, 1648, 1986947389) + k_put_u32_le(p, 1652, 1684630625) + k_put_u32_le(p, 1656, 1869770847) + k_put_u32_le(p, 1660, 1701603686);
effect(mmap) fn init_w_26(p:int) -> int = k_put_u32_le(p, 1664, 1869770784) + k_put_u32_le(p, 1668, 1701603686) + k_put_u32_le(p, 1672, 1380983869) + k_put_u32_le(p, 1676, 1279870543) + k_put_u32_le(p, 1680, 1042293317) + k_put_u32_le(p, 1684, 540750374) + k_put_u32_le(p, 1688, 1953069157) + k_put_u32_le(p, 1692, 991965728) + k_put_u32_le(p, 1696, 1936001595) + k_put_u32_le(p, 1700, 168452961) + k_put_u32_le(p, 1704, 1528850025) + k_put_u32_le(p, 1708, 757080352) + k_put_u32_le(p, 1712, 606216294) + k_put_u32_le(p, 1716, 1229865293) + k_put_u32_le(p, 1720, 1414743366) + k_put_u32_le(p, 1724, 995958818);
effect(mmap) fn init_w_27(p:int) -> int = k_put_u32_le(p, 1728, 1701344288) + k_put_u32_le(p, 1732, 538970734) + k_put_u32_le(p, 1736, 1869112165) + k_put_u32_le(p, 1740, 1397170720) + k_put_u32_le(p, 1744, 1346454367) + k_put_u32_le(p, 1748, 1179664991) + k_put_u32_le(p, 1752, 1313163103) + k_put_u32_le(p, 1756, 1229014589) + k_put_u32_le(p, 1760, 1701978188) + k_put_u32_le(p, 1764, 1852797793) + k_put_u32_le(p, 1768, 1936289085) + k_put_u32_le(p, 1772, 1735289203) + k_put_u32_le(p, 1776, 1851878751) + k_put_u32_le(p, 1780, 1936025193) + k_put_u32_le(p, 1784, 1634738292) + k_put_u32_le(p, 1788, 608004212);
effect(mmap) fn init_w_28(p:int) -> int = k_put_u32_le(p, 1792, 1229865293) + k_put_u32_le(p, 1796, 1414743366) + k_put_u32_le(p, 1800, 641605666) + k_put_u32_le(p, 1804, 538970674) + k_put_u32_le(p, 1808, 1953069157) + k_put_u32_le(p, 1812, 1711943968) + k_put_u32_le(p, 1816, 1594493545) + k_put_u32_le(p, 1820, 1667198569) + k_put_u32_le(p, 1824, 1030975585) + k_put_u32_le(p, 1828, 1094912560) + k_put_u32_le(p, 1832, 1229741904) + k_put_u32_le(p, 1836, 574444627) + k_put_u32_le(p, 1840, 1752631842) + k_put_u32_le(p, 1844, 543517801) + k_put_u32_le(p, 1848, 1028867657) + k_put_u32_le(p, 1852, 1634038304);
effect(mmap) fn init_w_29(p:int) -> int = k_put_u32_le(p, 1856, 1915560036) + k_put_u32_le(p, 1860, 1768709920) + k_put_u32_le(p, 1864, 2082497902) + k_put_u32_le(p, 1868, 542843004) + k_put_u32_le(p, 1872, 572550701) + k_put_u32_le(p, 1876, 1768709924) + k_put_u32_le(p, 1880, 539125102) + k_put_u32_le(p, 1884, 1679833949) + k_put_u32_le(p, 1888, 538970735) + k_put_u32_le(p, 1892, 1528850025) + k_put_u32_le(p, 1896, 1596203552) + k_put_u32_le(p, 1900, 1667198569) + k_put_u32_le(p, 1904, 577990753) + k_put_u32_le(p, 1908, 1902456096) + k_put_u32_le(p, 1912, 1562390560) + k_put_u32_le(p, 1916, 1752440891);
effect(mmap) fn init_w_30(p:int) -> int = k_put_u32_le(p, 1920, 537554533) + k_put_u32_le(p, 1924, 1663049760) + k_put_u32_le(p, 1928, 543519585) + k_put_u32_le(p, 1932, 1818174498) + k_put_u32_le(p, 1936, 577072745) + k_put_u32_le(p, 1940, 175008032) + k_put_u32_le(p, 1944, 538976288) + k_put_u32_le(p, 1948, 657072160) + k_put_u32_le(p, 1952, 1885430562) + k_put_u32_le(p, 1956, 707207795) + k_put_u32_le(p, 1960, 539568698) + k_put_u32_le(p, 1964, 1601071455) + k_put_u32_le(p, 1968, 1936744803) + k_put_u32_le(p, 1972, 991965501) + k_put_u32_le(p, 1976, 538970683) + k_put_u32_le(p, 1980, 538976288);
effect(mmap) fn init_w_31(p:int) -> int = k_put_u32_le(p, 1984, 1663052074) + k_put_u32_le(p, 1988, 1769238127) + k_put_u32_le(p, 1992, 543520110) + k_put_u32_le(p, 1996, 537541435) + k_put_u32_le(p, 2000, 1696604192) + k_put_u32_le(p, 2004, 174285171) + k_put_u32_le(p, 2008, 1768300576) + k_put_u32_le(p, 2012, 1595940874) + k_put_u32_le(p, 2016, 1953719666) + k_put_u32_le(p, 2020, 1596203581) + k_put_u32_le(p, 2024, 1701734764) + k_put_u32_le(p, 2028, 538970658) + k_put_u32_le(p, 2032, 1818847351) + k_put_u32_le(p, 2036, 993665125) + k_put_u32_le(p, 2040, 175072288) + k_put_u32_le(p, 2044, 538976288);
effect(mmap) fn init_w_32(p:int) -> int = k_put_u32_le(p, 2048, 1702060387) + k_put_u32_le(p, 2052, 1596203552) + k_put_u32_le(p, 2056, 1953719666) + k_put_u32_le(p, 2060, 1852383266) + k_put_u32_le(p, 2064, 538976266) + k_put_u32_le(p, 2068, 706748448) + k_put_u32_le(p, 2072, 707207719) + k_put_u32_le(p, 2076, 707207719) + k_put_u32_le(p, 2080, 538970665) + k_put_u32_le(p, 2084, 538976288) + k_put_u32_le(p, 2088, 1633624096) + k_put_u32_le(p, 2092, 1919251558) + k_put_u32_le(p, 2096, 2065965629) + k_put_u32_le(p, 2100, 1936028255) + k_put_u32_le(p, 2104, 1546265460) + k_put_u32_le(p, 2108, 170032418);
effect(mmap) fn init_w_33(p:int) -> int = k_put_u32_le(p, 2112, 538976288) + k_put_u32_le(p, 2116, 538976288) + k_put_u32_le(p, 2120, 1802466399) + k_put_u32_le(p, 2124, 2065965629) + k_put_u32_le(p, 2128, 1952866655) + k_put_u32_le(p, 2132, 623211109) + k_put_u32_le(p, 2136, 2099913308) + k_put_u32_le(p, 2140, 538970658) + k_put_u32_le(p, 2144, 538976288) + k_put_u32_le(p, 2148, 1918836768) + k_put_u32_le(p, 2152, 1031041893) + k_put_u32_le(p, 2156, 1601905698) + k_put_u32_le(p, 2160, 1702127201) + k_put_u32_le(p, 2164, 1546265458) + k_put_u32_le(p, 2168, 170032418) + k_put_u32_le(p, 2172, 538976288);
effect(mmap) fn init_w_34(p:int) -> int = k_put_u32_le(p, 2176, 538976288) + k_put_u32_le(p, 2180, 1528850025) + k_put_u32_le(p, 2184, 1596203552) + k_put_u32_le(p, 2188, 577466228) + k_put_u32_le(p, 2192, 540877088) + k_put_u32_le(p, 2196, 1885430562) + k_put_u32_le(p, 2200, 1562387059) + k_put_u32_le(p, 2204, 539371040) + k_put_u32_le(p, 2208, 1848451163) + k_put_u32_le(p, 2212, 1596203552) + k_put_u32_le(p, 2216, 577466228) + k_put_u32_le(p, 2220, 540761376) + k_put_u32_le(p, 2224, 1852139636) + k_put_u32_le(p, 2228, 538976266) + k_put_u32_le(p, 2232, 538976288) + k_put_u32_le(p, 2236, 1763713056);
effect(mmap) fn init_w_35(p:int) -> int = k_put_u32_le(p, 2240, 542842982) + k_put_u32_le(p, 2244, 572550701) + k_put_u32_le(p, 2248, 1346454308) + k_put_u32_le(p, 2252, 1397312607) + k_put_u32_le(p, 2256, 1562387028) + k_put_u32_le(p, 2260, 1752440891) + k_put_u32_le(p, 2264, 537554533) + k_put_u32_le(p, 2268, 538976288) + k_put_u32_le(p, 2272, 538976288) + k_put_u32_le(p, 2276, 1126178848) + k_put_u32_le(p, 2280, 1281314881) + k_put_u32_le(p, 2284, 1028936521) + k_put_u32_le(p, 2288, 1132143650) + k_put_u32_le(p, 2292, 1281314881) + k_put_u32_le(p, 2296, 2102678345) + k_put_u32_le(p, 2300, 1601905674);
effect(mmap) fn init_w_36(p:int) -> int = k_put_u32_le(p, 2304, 2104192884) + k_put_u32_le(p, 2308, 538970658) + k_put_u32_le(p, 2312, 538976288) + k_put_u32_le(p, 2316, 538976288) + k_put_u32_le(p, 2320, 1702063205) + k_put_u32_le(p, 2324, 538976266) + k_put_u32_le(p, 2328, 538976288) + k_put_u32_le(p, 2332, 538976288) + k_put_u32_le(p, 2336, 1346454304) + k_put_u32_le(p, 2340, 1397312607) + k_put_u32_le(p, 2344, 606223700) + k_put_u32_le(p, 2348, 1802466399) + k_put_u32_le(p, 2352, 538970658) + k_put_u32_le(p, 2356, 538976288) + k_put_u32_le(p, 2360, 538976288) + k_put_u32_le(p, 2364, 537553254);
effect(mmap) fn init_w_37(p:int) -> int = k_put_u32_le(p, 2368, 538976288) + k_put_u32_le(p, 2372, 1713381408) + k_put_u32_le(p, 2376, 538970729) + k_put_u32_le(p, 2380, 538976288) + k_put_u32_le(p, 2384, 993730592) + k_put_u32_le(p, 2388, 538976266) + k_put_u32_le(p, 2392, 706748448) + k_put_u32_le(p, 2396, 1919033385) + k_put_u32_le(p, 2400, 543908197) + k_put_u32_le(p, 2404, 537541435) + k_put_u32_le(p, 2408, 1696604192) + k_put_u32_le(p, 2412, 174285171) + k_put_u32_le(p, 2416, 1868832800) + k_put_u32_le(p, 2420, 537552238) + k_put_u32_le(p, 2424, 1935762208) + k_put_u32_le(p, 2428, 606216293);
effect(mmap) fn init_w_38(p:int) -> int = k_put_u32_le(p, 2432, 1852402783) + k_put_u32_le(p, 2436, 1763713637) + k_put_u32_le(p, 2440, 538970734) + k_put_u32_le(p, 2444, 657072160) + k_put_u32_le(p, 2448, 690628445) + k_put_u32_le(p, 2452, 1701995040) + k_put_u32_le(p, 2456, 991980385) + k_put_u32_le(p, 2460, 538970683) + k_put_u32_le(p, 2464, 1667330917) + k_put_u32_le(p, 2468, 1852793866) + k_put_u32_le(p, 2472, 540811365) + k_put_u32_le(p, 2476, 1095574562) + k_put_u32_le(p, 2480, 1162234190) + k_put_u32_le(p, 2484, 170021971) + k_put_u32_le(p, 2488, 543582474) + k_put_u32_le(p, 2492, 2049777755);
effect(mmap) fn init_w_39(p:int) -> int = k_put_u32_le(p, 2496, 1126441504) + k_put_u32_le(p, 2500, 1281314881) + k_put_u32_le(p, 2504, 575951689) + k_put_u32_le(p, 2508, 540761376) + k_put_u32_le(p, 2512, 1852139636) + k_put_u32_le(p, 2516, 1696604170) + k_put_u32_le(p, 2520, 544172131) + k_put_u32_le(p, 2524, 1599293218) + k_put_u32_le(p, 2528, 1599095107) + k_put_u32_le(p, 2532, 1598443586) + k_put_u32_le(p, 2536, 1028539719) + k_put_u32_le(p, 2540, 1279869254) + k_put_u32_le(p, 2544, 1634038304) + k_put_u32_le(p, 2548, 1030647667) + k_put_u32_le(p, 2552, 1953525093) + k_put_u32_le(p, 2556, 1919901561);
effect(mmap) fn init_w_40(p:int) -> int = k_put_u32_le(p, 2560, 1936289119) + k_put_u32_le(p, 2564, 1735289203) + k_put_u32_le(p, 2568, 1885430623) + k_put_u32_le(p, 2572, 1634541683) + k_put_u32_le(p, 2576, 1701210478) + k_put_u32_le(p, 2580, 608007283) + k_put_u32_le(p, 2584, 1229865293) + k_put_u32_le(p, 2588, 1414743366) + k_put_u32_le(p, 2592, 641605666) + k_put_u32_le(p, 2596, 538970674) + k_put_u32_le(p, 2600, 1953069157) + k_put_u32_le(p, 2604, 1711943968) + k_put_u32_le(p, 2608, 1124731497) + k_put_u32_le(p, 2612, 1298092097) + k_put_u32_le(p, 2616, 1028346689) + k_put_u32_le(p, 2620, 1868958256);
effect(mmap) fn init_w_41(p:int) -> int = k_put_u32_le(p, 2624, 1667178610) + k_put_u32_le(p, 2628, 1763733601) + k_put_u32_le(p, 2632, 1126441070) + k_put_u32_le(p, 2636, 1281314881) + k_put_u32_le(p, 2640, 995382089) + k_put_u32_le(p, 2644, 175072288) + k_put_u32_le(p, 2648, 1633886240) + k_put_u32_le(p, 2652, 572548467) + k_put_u32_le(p, 2656, 1633902372) + k_put_u32_le(p, 2660, 1763713648) + k_put_u32_le(p, 2664, 538970734) + k_put_u32_le(p, 2668, 1633886240) + k_put_u32_le(p, 2672, 1970289264) + k_put_u32_le(p, 2676, 539583858) + k_put_u32_le(p, 2680, 537541435) + k_put_u32_le(p, 2684, 1663049760);
effect(mmap) fn init_w_42(p:int) -> int = k_put_u32_le(p, 2688, 1698328673) + k_put_u32_le(p, 2692, 1953391990) + k_put_u32_le(p, 2696, 1869573165) + k_put_u32_le(p, 2700, 1126181232) + k_put_u32_le(p, 2704, 1298092097) + k_put_u32_le(p, 2708, 1028346689) + k_put_u32_le(p, 2712, 539502628) + k_put_u32_le(p, 2716, 1599095107) + k_put_u32_le(p, 2720, 1263747405) + k_put_u32_le(p, 2724, 824212512) + k_put_u32_le(p, 2728, 539568416) + k_put_u32_le(p, 2732, 537541435) + k_put_u32_le(p, 2736, 1663049760) + k_put_u32_le(p, 2740, 1849323617) + k_put_u32_le(p, 2744, 1949135973) + k_put_u32_le(p, 2748, 539586659);
effect(mmap) fn init_w_43(p:int) -> int = k_put_u32_le(p, 2752, 1126178848) + k_put_u32_le(p, 2756, 1298092097) + k_put_u32_le(p, 2760, 1028346689) + k_put_u32_le(p, 2764, 539502628) + k_put_u32_le(p, 2768, 1599095107) + k_put_u32_le(p, 2772, 1263747405) + k_put_u32_le(p, 2776, 840989728) + k_put_u32_le(p, 2780, 539568416) + k_put_u32_le(p, 2784, 537541435) + k_put_u32_le(p, 2788, 1663049760) + k_put_u32_le(p, 2792, 1849323617) + k_put_u32_le(p, 2796, 1965913189) + k_put_u32_le(p, 2800, 695757166) + k_put_u32_le(p, 2804, 1126178848) + k_put_u32_le(p, 2808, 1298092097) + k_put_u32_le(p, 2812, 1028346689);
effect(mmap) fn init_w_44(p:int) -> int = k_put_u32_le(p, 2816, 539502628) + k_put_u32_le(p, 2820, 1599095107) + k_put_u32_le(p, 2824, 1263747405) + k_put_u32_le(p, 2828, 874544160) + k_put_u32_le(p, 2832, 539568416) + k_put_u32_le(p, 2836, 537541435) + k_put_u32_le(p, 2840, 1663049760) + k_put_u32_le(p, 2844, 1832546401) + k_put_u32_le(p, 2848, 762339693) + k_put_u32_le(p, 2852, 539588203) + k_put_u32_le(p, 2856, 1126178848) + k_put_u32_le(p, 2860, 1298092097) + k_put_u32_le(p, 2864, 1028346689) + k_put_u32_le(p, 2868, 539502628) + k_put_u32_le(p, 2872, 1599095107) + k_put_u32_le(p, 2876, 1263747405);
effect(mmap) fn init_w_45(p:int) -> int = k_put_u32_le(p, 2880, 941653024) + k_put_u32_le(p, 2884, 539568416) + k_put_u32_le(p, 2888, 537541435) + k_put_u32_le(p, 2892, 1663049760) + k_put_u32_le(p, 2896, 1748660321) + k_put_u32_le(p, 2900, 829453428) + k_put_u32_le(p, 2904, 538976297) + k_put_u32_le(p, 2908, 1126178848) + k_put_u32_le(p, 2912, 1298092097) + k_put_u32_le(p, 2916, 1028346689) + k_put_u32_le(p, 2920, 539502628) + k_put_u32_le(p, 2924, 1599095107) + k_put_u32_le(p, 2928, 1263747405) + k_put_u32_le(p, 2932, 824212512) + k_put_u32_le(p, 2936, 690561078) + k_put_u32_le(p, 2940, 171653920);
effect(mmap) fn init_w_46(p:int) -> int = k_put_u32_le(p, 2944, 538976288) + k_put_u32_le(p, 2948, 537536810) + k_put_u32_le(p, 2952, 538976288) + k_put_u32_le(p, 2956, 1751344416) + k_put_u32_le(p, 2960, 1193418863) + k_put_u32_le(p, 2964, 1094934355) + k_put_u32_le(p, 2968, 1346527056) + k_put_u32_le(p, 2972, 1162305350) + k_put_u32_le(p, 2976, 1095122254) + k_put_u32_le(p, 2980, 1914719305) + k_put_u32_le(p, 2984, 1869832549) + k_put_u32_le(p, 2988, 1868971374) + k_put_u32_le(p, 2992, 1684628082) + k_put_u32_le(p, 2996, 1601070436) + k_put_u32_le(p, 3000, 1969189487) + k_put_u32_le(p, 3004, 1869507438);
effect(mmap) fn init_w_47(p:int) -> int = k_put_u32_le(p, 3008, 1667198583) + k_put_u32_le(p, 3012, 1663070305) + k_put_u32_le(p, 3016, 608006241) + k_put_u32_le(p, 3020, 1885430623) + k_put_u32_le(p, 3024, 1851878688) + k_put_u32_le(p, 3028, 1936025193) + k_put_u32_le(p, 3032, 1294220660) + k_put_u32_le(p, 3036, 1179209281) + k_put_u32_le(p, 3040, 575951685) + k_put_u32_le(p, 3044, 841367072) + k_put_u32_le(p, 3048, 538976266) + k_put_u32_le(p, 3052, 1696604192) + k_put_u32_le(p, 3056, 544500088) + k_put_u32_le(p, 3060, 538970673) + k_put_u32_le(p, 3064, 538976288) + k_put_u32_le(p, 3068, 537541435);
effect(mmap) fn init_w_48(p:int) -> int = k_put_u32_le(p, 3072, 1634952480) + k_put_u32_le(p, 3076, 1868827235) + k_put_u32_le(p, 3080, 168453486) + k_put_u32_le(p, 3084, 1833246755) + k_put_u32_le(p, 3088, 1679848553) + k_put_u32_le(p, 3092, 1919251557) + k_put_u32_le(p, 3096, 1768843629) + k_put_u32_le(p, 3100, 1667855475) + k_put_u32_le(p, 3104, 1819042080) + k_put_u32_le(p, 3108, 1768716143) + k_put_u32_le(p, 3112, 1864397939) + k_put_u32_le(p, 3116, 1766596710) + k_put_u32_le(p, 3120, 544765294) + k_put_u32_le(p, 3124, 1597388920) + k_put_u32_le(p, 3128, 1931490358) + k_put_u32_le(p, 3132, 1633907577);
effect(mmap) fn init_w_49(p:int) -> int = k_put_u32_le(p, 3136, 544435308) + k_put_u32_le(p, 3140, 1919906600) + k_put_u32_le(p, 3144, 543450484) + k_put_u32_le(p, 3148, 1701016417) + k_put_u32_le(p, 3152, 1852400750) + k_put_u32_le(p, 3156, 1965042791) + k_put_u32_le(p, 3160, 1970366830) + k_put_u32_le(p, 3164, 170797413) + k_put_u32_le(p, 3168, 1632116771) + k_put_u32_le(p, 3172, 1680696434) + k_put_u32_le(p, 3176, 1701408357) + k_put_u32_le(p, 3180, 1667309668) + k_put_u32_le(p, 3184, 1936945010) + k_put_u32_le(p, 3188, 1280065824) + k_put_u32_le(p, 3192, 1869770784) + k_put_u32_le(p, 3196, 1701603686);
effect(mmap) fn init_w_50(p:int) -> int = k_put_u32_le(p, 3200, 1696610931) + k_put_u32_le(p, 3204, 1986225528) + k_put_u32_le(p, 3208, 959785061) + k_put_u32_le(p, 3212, 1696607273) + k_put_u32_le(p, 3216, 1986225528) + k_put_u32_le(p, 3220, 678715749) + k_put_u32_le(p, 3224, 691155507) + k_put_u32_le(p, 3228, 1953505324) + k_put_u32_le(p, 3232, 1701011826) + k_put_u32_le(p, 3236, 825241896) + k_put_u32_le(p, 3240, 587869225) + k_put_u32_le(p, 3244, 1718641184) + k_put_u32_le(p, 3248, 825373480) + k_put_u32_le(p, 3252, 1830825001) + k_put_u32_le(p, 3256, 1953396079) + k_put_u32_le(p, 3260, 892743976);
effect(mmap) fn init_w_51(p:int) -> int = k_put_u32_le(p, 3264, 1797270569) + k_put_u32_le(p, 3268, 1667594341) + k_put_u32_le(p, 3272, 1634692191) + k_put_u32_le(p, 3276, 875702372) + k_put_u32_le(p, 3280, 539765046) + k_put_u32_le(p, 3284, 1969188713) + k_put_u32_le(p, 3288, 1735289202) + k_put_u32_le(p, 3292, 1952805727) + k_put_u32_le(p, 3296, 875065461) + k_put_u32_le(p, 3300, 774452530) + k_put_u32_le(p, 3304, 1461723914) + k_put_u32_le(p, 3308, 1763727454) + k_put_u32_le(p, 3312, 1918989934) + k_put_u32_le(p, 3316, 1953390953) + k_put_u32_le(p, 3320, 1835868218) + k_put_u32_le(p, 3324, 958951521);
effect(mmap) fn init_w_52(p:int) -> int = k_put_u32_le(p, 3328, 1936269353) + k_put_u32_le(p, 3332, 1464615200) + k_put_u32_le(p, 3336, 542333249) + k_put_u32_le(p, 3340, 1918989671) + k_put_u32_le(p, 3344, 543450468) + k_put_u32_le(p, 3348, 673216866) + k_put_u32_le(p, 3352, 1936159329) + k_put_u32_le(p, 3356, 542978651) + k_put_u32_le(p, 3360, 1380982822) + k_put_u32_le(p, 3364, 1163875407) + k_put_u32_le(p, 3368, 692274520) + k_put_u32_le(p, 3372, 540884256) + k_put_u32_le(p, 3376, 1376398896) + k_put_u32_le(p, 3380, 1314871105) + k_put_u32_le(p, 3384, 574444370) + k_put_u32_le(p, 3388, 540090416);
effect(mmap) fn init_w_53(p:int) -> int = k_put_u32_le(p, 3392, 908079665) + k_put_u32_le(p, 3396, 858923056) + k_put_u32_le(p, 3400, 1208623665) + k_put_u32_le(p, 3404, 1163875137) + k_put_u32_le(p, 3408, 1414415702) + k_put_u32_le(p, 3412, 1208627261) + k_put_u32_le(p, 3416, 1415533377) + k_put_u32_le(p, 3420, 809324611) + k_put_u32_le(p, 3424, 1396787210) + k_put_u32_le(p, 3428, 1229870431) + k_put_u32_le(p, 3432, 170933592) + k_put_u32_le(p, 3436, 1599291720) + k_put_u32_le(p, 3440, 809326155) + k_put_u32_le(p, 3444, 1718159882) + k_put_u32_le(p, 3448, 572545824) + k_put_u32_le(p, 3452, 1330794532);
effect(mmap) fn init_w_54(p:int) -> int = k_put_u32_le(p, 3456, 1162627398) + k_put_u32_le(p, 3460, 540876834) + k_put_u32_le(p, 3464, 1920299042) + k_put_u32_le(p, 3468, 1986735461) + k_put_u32_le(p, 3472, 995958818) + k_put_u32_le(p, 3476, 1701344288) + k_put_u32_le(p, 3480, 538970734) + k_put_u32_le(p, 3484, 1951604771) + k_put_u32_le(p, 3488, 1952672114) + k_put_u32_le(p, 3492, 1818587936) + k_put_u32_le(p, 3496, 1868770662) + k_put_u32_le(p, 3500, 1767994478) + k_put_u32_le(p, 3504, 543450478) + k_put_u32_le(p, 3508, 1953396082) + k_put_u32_le(p, 3512, 543518057) + k_put_u32_le(p, 3516, 1718579824);
effect(mmap) fn init_w_55(p:int) -> int = k_put_u32_le(p, 3520, 543517801) + k_put_u32_le(p, 3524, 1769104740) + k_put_u32_le(p, 3528, 543450486) + k_put_u32_le(p, 3532, 1836020326) + k_put_u32_le(p, 3536, 1851878688) + k_put_u32_le(p, 3540, 1936025193) + k_put_u32_le(p, 3544, 537541236) + k_put_u32_le(p, 3548, 1797268256) + k_put_u32_le(p, 3552, 1936745829) + k_put_u32_le(p, 3556, 1869636896) + k_put_u32_le(p, 3560, 1667198060) + k_put_u32_le(p, 3564, 1952540018) + k_put_u32_le(p, 3568, 841494885) + k_put_u32_le(p, 3572, 740897081) + k_put_u32_le(p, 3576, 1869374240) + k_put_u32_le(p, 3580, 858285427);
effect(mmap) fn init_w_56(p:int) -> int = k_put_u32_le(p, 3584, 1830825001) + k_put_u32_le(p, 3588, 1634561653) + k_put_u32_le(p, 3592, 825305200) + k_put_u32_le(p, 3596, 1629498409) + k_put_u32_le(p, 3600, 1847616622) + k_put_u32_le(p, 3604, 1697476207) + k_put_u32_le(p, 3608, 543384952) + k_put_u32_le(p, 3612, 1885433197) + k_put_u32_le(p, 3616, 740899112) + k_put_u32_le(p, 3620, 589307914) + k_put_u32_le(p, 3624, 1768453920) + k_put_u32_le(p, 3628, 1679844716) + k_put_u32_le(p, 3632, 1769565797) + k_put_u32_le(p, 3636, 1696622446) + k_put_u32_le(p, 3640, 1986225528) + k_put_u32_le(p, 3644, 1881156709);
effect(mmap) fn init_w_57(p:int) -> int = k_put_u32_le(p, 3648, 1667330676) + k_put_u32_le(p, 3652, 1931488357) + k_put_u32_le(p, 3656, 1701536623) + k_put_u32_le(p, 3660, 1864379508) + k_put_u32_le(p, 3664, 1634624880) + k_put_u32_le(p, 3668, 1629498484) + k_put_u32_le(p, 3672, 1830839406) + k_put_u32_le(p, 3676, 678453613) + k_put_u32_le(p, 3680, 1414484560) + k_put_u32_le(p, 3684, 1163412831) + k_put_u32_le(p, 3688, 1998596419) + k_put_u32_le(p, 3692, 543716457) + k_put_u32_le(p, 3696, 1162888493) + k_put_u32_le(p, 3700, 170806610) + k_put_u32_le(p, 3704, 1095901216) + k_put_u32_le(p, 3708, 1380867927);
effect(mmap) fn init_w_58(p:int) -> int = k_put_u32_le(p, 3712, 606223699) + k_put_u32_le(p, 3716, 1599553874) + k_put_u32_le(p, 3720, 542331470) + k_put_u32_le(p, 3724, 825303091) + k_put_u32_le(p, 3728, 825831968) + k_put_u32_le(p, 3732, 538970658) + k_put_u32_le(p, 3736, 1528850025) + k_put_u32_le(p, 3740, 1092887072) + k_put_u32_le(p, 3744, 1464814668) + k_put_u32_le(p, 3748, 1096045407) + k_put_u32_le(p, 3752, 539118403) + k_put_u32_le(p, 3756, 544302381) + k_put_u32_le(p, 3760, 995958833) + k_put_u32_le(p, 3764, 1701344288) + k_put_u32_le(p, 3768, 538970734) + k_put_u32_le(p, 3772, 1095901216);
effect(mmap) fn init_w_59(p:int) -> int = k_put_u32_le(p, 3776, 1380867927) + k_put_u32_le(p, 3780, 606223699) + k_put_u32_le(p, 3784, 1599553874) + k_put_u32_le(p, 3788, 542331470) + k_put_u32_le(p, 3792, 540489009) + k_put_u32_le(p, 3796, 574042419) + k_put_u32_le(p, 3800, 1713381386) + k_put_u32_le(p, 3804, 1818561129) + k_put_u32_le(p, 3808, 537552243) + k_put_u32_le(p, 3812, 543582496) + k_put_u32_le(p, 3816, 673456219) + k_put_u32_le(p, 3820, 1094918184) + k_put_u32_le(p, 3824, 1095589712) + k_put_u32_le(p, 3828, 639650643) + k_put_u32_le(p, 3832, 689975584) + k_put_u32_le(p, 3836, 1848451113);
effect(mmap) fn init_w_60(p:int) -> int = k_put_u32_le(p, 3840, 540024933) + k_put_u32_le(p, 3844, 2088509533) + k_put_u32_le(p, 3848, 606100256) + k_put_u32_le(p, 3852, 1126180904) + k_put_u32_le(p, 3856, 1298092097) + k_put_u32_le(p, 3860, 541807425) + k_put_u32_le(p, 3864, 909189158) + k_put_u32_le(p, 3868, 539568416) + k_put_u32_le(p, 3872, 543518253) + k_put_u32_le(p, 3876, 995958832) + k_put_u32_le(p, 3880, 1701344288) + k_put_u32_le(p, 3884, 538970734) + k_put_u32_le(p, 3888, 1095245856) + k_put_u32_le(p, 3892, 1447386963) + k_put_u32_le(p, 3896, 1028935237) + k_put_u32_le(p, 3900, 538970673);
effect(mmap) fn init_w_61(p:int) -> int = k_put_u32_le(p, 3904, 1095901216) + k_put_u32_le(p, 3908, 1380867927) + k_put_u32_le(p, 3912, 606223699) + k_put_u32_le(p, 3916, 1599553874) + k_put_u32_le(p, 3920, 542331470) + k_put_u32_le(p, 3924, 842145843) + k_put_u32_le(p, 3928, 858923064) + k_put_u32_le(p, 3932, 858923058) + k_put_u32_le(p, 3936, 942809139) + k_put_u32_le(p, 3940, 959586353) + k_put_u32_le(p, 3944, 537535025) + k_put_u32_le(p, 3948, 174679584) + k_put_u32_le(p, 3952, 1718165536) + k_put_u32_le(p, 3956, 606100256) + k_put_u32_le(p, 3960, 1126180904) + k_put_u32_le(p, 3964, 1298092097);
effect(mmap) fn init_w_62(p:int) -> int = k_put_u32_le(p, 3968, 541807425) + k_put_u32_le(p, 3972, 540155942) + k_put_u32_le(p, 3976, 757082409) + k_put_u32_le(p, 3980, 807429486) + k_put_u32_le(p, 3984, 540761376) + k_put_u32_le(p, 3988, 1852139636) + k_put_u32_le(p, 3992, 538976266) + k_put_u32_le(p, 3996, 1396787232) + k_put_u32_le(p, 4000, 1346589791) + k_put_u32_le(p, 4004, 537538877) + k_put_u32_le(p, 4008, 1377837088) + k_put_u32_le(p, 4012, 1314871105) + k_put_u32_le(p, 4016, 574444370) + k_put_u32_le(p, 4020, 1463898660) + k_put_u32_le(p, 4024, 1397902943) + k_put_u32_le(p, 4028, 874525472);
effect(mmap) fn init_w_63(p:int) -> int = k_put_u32_le(p, 4032, 875831346) + k_put_u32_le(p, 4036, 540357664) + k_put_u32_le(p, 4040, 874526772) + k_put_u32_le(p, 4044, 808788025) + k_put_u32_le(p, 4048, 540095776) + k_put_u32_le(p, 4052, 891302453) + k_put_u32_le(p, 4056, 942809140) + k_put_u32_le(p, 4060, 537535032) + k_put_u32_le(p, 4064, 174679584) + k_put_u32_le(p, 4068, 1718165536) + k_put_u32_le(p, 4072, 606100256) + k_put_u32_le(p, 4076, 1126180904) + k_put_u32_le(p, 4080, 1298092097) + k_put_u32_le(p, 4084, 541807425) + k_put_u32_le(p, 4088, 540287014) + k_put_u32_le(p, 4092, 757082409);
effect(mmap) fn init_w_64(p:int) -> int = k_put_u32_le(p, 4096, 807429486) + k_put_u32_le(p, 4100, 540761376) + k_put_u32_le(p, 4104, 1852139636) + k_put_u32_le(p, 4108, 538976266) + k_put_u32_le(p, 4112, 1396787232) + k_put_u32_le(p, 4116, 1229870431) + k_put_u32_le(p, 4120, 170999128) + k_put_u32_le(p, 4124, 538976288) + k_put_u32_le(p, 4128, 1599553874) + k_put_u32_le(p, 4132, 1028870734) + k_put_u32_le(p, 4136, 1095902242) + k_put_u32_le(p, 4140, 1380867927) + k_put_u32_le(p, 4144, 540221523) + k_put_u32_le(p, 4148, 874525236) + k_put_u32_le(p, 4152, 892608564) + k_put_u32_le(p, 4156, 540554272);
effect(mmap) fn init_w_65(p:int) -> int = k_put_u32_le(p, 4160, 891304244) + k_put_u32_le(p, 4164, 909254704) + k_put_u32_le(p, 4168, 942809139) + k_put_u32_le(p, 4172, 537535032) + k_put_u32_le(p, 4176, 174679584) + k_put_u32_le(p, 4180, 1718165536) + k_put_u32_le(p, 4184, 606100256) + k_put_u32_le(p, 4188, 1126180904) + k_put_u32_le(p, 4192, 1298092097) + k_put_u32_le(p, 4196, 541807425) + k_put_u32_le(p, 4200, 540549158) + k_put_u32_le(p, 4204, 757082409) + k_put_u32_le(p, 4208, 807429486) + k_put_u32_le(p, 4212, 540761376) + k_put_u32_le(p, 4216, 1852139636) + k_put_u32_le(p, 4220, 538976266);
effect(mmap) fn init_w_66(p:int) -> int = k_put_u32_le(p, 4224, 1396787232) + k_put_u32_le(p, 4228, 1029065567) + k_put_u32_le(p, 4232, 538970673) + k_put_u32_le(p, 4236, 1095901216) + k_put_u32_le(p, 4240, 1380867927) + k_put_u32_le(p, 4244, 606223699) + k_put_u32_le(p, 4248, 1599553874) + k_put_u32_le(p, 4252, 542331470) + k_put_u32_le(p, 4256, 540352563) + k_put_u32_le(p, 4260, 824193329) + k_put_u32_le(p, 4264, 942743607) + k_put_u32_le(p, 4268, 540422688) + k_put_u32_le(p, 4272, 924857399) + k_put_u32_le(p, 4276, 926359605) + k_put_u32_le(p, 4280, 926233120) + k_put_u32_le(p, 4284, 909194016);
effect(mmap) fn init_w_67(p:int) -> int = k_put_u32_le(p, 4288, 538970658) + k_put_u32_le(p, 4292, 1711958374) + k_put_u32_le(p, 4296, 587860585) + k_put_u32_le(p, 4300, 1919898400) + k_put_u32_le(p, 4304, 539369588) + k_put_u32_le(p, 4308, 1969513828) + k_put_u32_le(p, 4312, 1667853424) + k_put_u32_le(p, 4316, 543519841) + k_put_u32_le(p, 4320, 1668512115) + k_put_u32_le(p, 4324, 543976545) + k_put_u32_le(p, 4328, 1651340654) + k_put_u32_le(p, 4332, 544436837) + k_put_u32_le(p, 4336, 1702126948) + k_put_u32_le(p, 4340, 1852403058) + k_put_u32_le(p, 4344, 1769239401) + k_put_u32_le(p, 4348, 1819042147);
effect(mmap) fn init_w_68(p:int) -> int = k_put_u32_le(p, 4352, 1679830137) + k_put_u32_le(p, 4356, 544239474) + k_put_u32_le(p, 4360, 544829025) + k_put_u32_le(p, 4364, 1685217640) + k_put_u32_le(p, 4368, 1852138541) + k_put_u32_le(p, 4372, 543450473) + k_put_u32_le(p, 4376, 170816110) + k_put_u32_le(p, 4380, 1330400321) + k_put_u32_le(p, 4384, 1380867927) + k_put_u32_le(p, 4388, 606223699) + k_put_u32_le(p, 4392, 1919903272) + k_put_u32_le(p, 4396, 1634885408) + k_put_u32_le(p, 4400, 1919836023) + k_put_u32_le(p, 4404, 544106784) + k_put_u32_le(p, 4408, 1463898660) + k_put_u32_le(p, 4412, 1397902943);
effect(mmap) fn init_w_69(p:int) -> int = k_put_u32_le(p, 4416, 1868832827) + k_put_u32_le(p, 4420, 1663049738) + k_put_u32_le(p, 4424, 543519585) + k_put_u32_le(p, 4428, 1918837794) + k_put_u32_le(p, 4432, 1851750241) + k_put_u32_le(p, 4436, 1763713650) + k_put_u32_le(p, 4440, 538970734) + k_put_u32_le(p, 4444, 656875552) + k_put_u32_le(p, 4448, 559622780) + k_put_u32_le(p, 4452, 1564028208) + k_put_u32_le(p, 4456, 1663052074) + k_put_u32_le(p, 4460, 1769238127) + k_put_u32_le(p, 4464, 543520110) + k_put_u32_le(p, 4468, 537541435) + k_put_u32_le(p, 4472, 891297824) + k_put_u32_le(p, 4476, 842234937);
effect(mmap) fn init_w_70(p:int) -> int = k_put_u32_le(p, 4480, 808549426) + k_put_u32_le(p, 4484, 842234929) + k_put_u32_le(p, 4488, 909212721) + k_put_u32_le(p, 4492, 875723829) + k_put_u32_le(p, 4496, 842300470) + k_put_u32_le(p, 4500, 2084142133) + k_put_u32_le(p, 4504, 539570484) + k_put_u32_le(p, 4508, 1953394531) + k_put_u32_le(p, 4512, 1702194793) + k_put_u32_le(p, 4516, 171653920) + k_put_u32_le(p, 4520, 538976288) + k_put_u32_le(p, 4524, 1881155882) + k_put_u32_le(p, 4528, 1953393010) + k_put_u32_le(p, 4532, 623321190) + k_put_u32_le(p, 4536, 661544036) + k_put_u32_le(p, 4540, 1596203552);
effect(mmap) fn init_w_71(p:int) -> int = k_put_u32_le(p, 4544, 1601659250) + k_put_u32_le(p, 4548, 539128430) + k_put_u32_le(p, 4552, 537541435) + k_put_u32_le(p, 4556, 1634952480) + k_put_u32_le(p, 4560, 1868827235) + k_put_u32_le(p, 4564, 2082497902) + k_put_u32_le(p, 4568, 1919906592) + k_put_u32_le(p, 4572, 1848451188) + k_put_u32_le(p, 4576, 170010997) + k_put_u32_le(p, 4580, 1280065802) + k_put_u32_le(p, 4584, 1130321743) + k_put_u32_le(p, 4588, 1414419791) + k_put_u32_le(p, 4592, 540749885) + k_put_u32_le(p, 4596, 1818847351) + k_put_u32_le(p, 4600, 1179197541) + k_put_u32_le(p, 4604, 1914715475);
effect(mmap) fn init_w_72(p:int) -> int = k_put_u32_le(p, 4608, 543449445) + k_put_u32_le(p, 4612, 1595961901) + k_put_u32_le(p, 4616, 2082499681) + k_put_u32_le(p, 4620, 542843004) + k_put_u32_le(p, 4624, 572550701) + k_put_u32_le(p, 4628, 1818320676) + k_put_u32_le(p, 4632, 995958818) + k_put_u32_le(p, 4636, 544171040) + k_put_u32_le(p, 4640, 1702060387) + k_put_u32_le(p, 4644, 1596203552) + k_put_u32_le(p, 4648, 539126881) + k_put_u32_le(p, 4652, 1528852073) + k_put_u32_le(p, 4656, 1564028208) + k_put_u32_le(p, 4660, 1092626730) + k_put_u32_le(p, 4664, 1464814668) + k_put_u32_le(p, 4668, 1431257951);
effect(mmap) fn init_w_73(p:int) -> int = k_put_u32_le(p, 4672, 607999054) + k_put_u32_le(p, 4676, 1279338536) + k_put_u32_le(p, 4680, 1599557452) + k_put_u32_le(p, 4684, 1314213699) + k_put_u32_le(p, 4688, 691088212) + k_put_u32_le(p, 4692, 993730601) + k_put_u32_le(p, 4696, 1634952480) + k_put_u32_le(p, 4700, 1679833955) + k_put_u32_le(p, 4704, 543518319) + k_put_u32_le(p, 4708, 1329937468) + k_put_u32_le(p, 4712, 1279352646) + k_put_u32_le(p, 4716, 1092880983) + k_put_u32_le(p, 4720, 1464814668) + k_put_u32_le(p, 4724, 1397902943) + k_put_u32_le(p, 4728, 1179600138) + k_put_u32_le(p, 4732, 1464615263);
effect(mmap) fn init_w_74(p:int) -> int = k_put_u32_le(p, 4736, 539167242) + k_put_u32_le(p, 4740, 1801678675) + k_put_u32_le(p, 4744, 1881175141) + k_put_u32_le(p, 4748, 1667853423) + k_put_u32_le(p, 4752, 587872889) + k_put_u32_le(p, 4756, 1226845472) + k_put_u32_le(p, 4760, 1970282606) + k_put_u32_le(p, 4764, 1798137202) + k_put_u32_le(p, 4768, 1919950966) + k_put_u32_le(p, 4772, 1818846831) + k_put_u32_le(p, 4776, 1931491941) + k_put_u32_le(p, 4780, 1701536623) + k_put_u32_le(p, 4784, 825501812) + k_put_u32_le(p, 4788, 1936269353) + k_put_u32_le(p, 4792, 1768779552) + k_put_u32_le(p, 4796, 1684370548);
effect(mmap) fn init_w_75(p:int) -> int = k_put_u32_le(p, 4800, 540945696) + k_put_u32_le(p, 4804, 1970562418) + k_put_u32_le(p, 4808, 544435826) + k_put_u32_le(p, 4812, 1162888493) + k_put_u32_le(p, 4816, 1713392978) + k_put_u32_le(p, 4820, 1629516399) + k_put_u32_le(p, 4824, 1679846508) + k_put_u32_le(p, 4828, 1767992687) + k_put_u32_le(p, 4832, 170816366) + k_put_u32_le(p, 4836, 539828259) + k_put_u32_le(p, 4840, 1830841929) + k_put_u32_le(p, 4844, 1718185569) + k_put_u32_le(p, 4848, 544502629) + k_put_u32_le(p, 4852, 1718579824) + k_put_u32_le(p, 4856, 979725417) + k_put_u32_le(p, 4860, 1668248352);
effect(mmap) fn init_w_76(p:int) -> int = k_put_u32_le(p, 4864, 678716779) + k_put_u32_le(p, 4868, 539570484) + k_put_u32_le(p, 4872, 1629516649) + k_put_u32_le(p, 4876, 2003790956) + k_put_u32_le(p, 4880, 1864393829) + k_put_u32_le(p, 4884, 544828526) + k_put_u32_le(p, 4888, 544370534) + k_put_u32_le(p, 4892, 1818453348) + k_put_u32_le(p, 4896, 1684370017) + k_put_u32_le(p, 4900, 1836016672) + k_put_u32_le(p, 4904, 1936615777) + k_put_u32_le(p, 4908, 539167290) + k_put_u32_le(p, 4912, 538976288) + k_put_u32_le(p, 4916, 980443491) + k_put_u32_le(p, 4920, 762602862) + k_put_u32_le(p, 4924, 544236404);
effect(mmap) fn init_w_77(p:int) -> int = k_put_u32_le(p, 4928, 540945696) + k_put_u32_le(p, 4932, 1230980673) + k_put_u32_le(p, 4936, 676611406) + k_put_u32_le(p, 4940, 539765042) + k_put_u32_le(p, 4944, 1230980673) + k_put_u32_le(p, 4948, 911492430) + k_put_u32_le(p, 4952, 691024168) + k_put_u32_le(p, 4956, 538977034) + k_put_u32_le(p, 4960, 1663049760) + k_put_u32_le(p, 4964, 1849323617) + k_put_u32_le(p, 4968, 1965913189) + k_put_u32_le(p, 4972, 544762222) + k_put_u32_le(p, 4976, 1092632109) + k_put_u32_le(p, 4980, 1314217798) + k_put_u32_le(p, 4984, 824727625) + k_put_u32_le(p, 4988, 1330842153);
effect(mmap) fn init_w_78(p:int) -> int = k_put_u32_le(p, 4992, 1147095875) + k_put_u32_le(p, 4996, 1229016399) + k_put_u32_le(p, 5000, 574444366) + k_put_u32_le(p, 5004, 1718159906) + k_put_u32_le(p, 5008, 572545824) + k_put_u32_le(p, 5012, 1330794532) + k_put_u32_le(p, 5016, 1162627398) + k_put_u32_le(p, 5020, 540876834) + k_put_u32_le(p, 5024, 1851878690) + k_put_u32_le(p, 5028, 1936025193) + k_put_u32_le(p, 5032, 1562387060) + k_put_u32_le(p, 5036, 1752440891) + k_put_u32_le(p, 5040, 537554533) + k_put_u32_le(p, 5044, 572545824) + k_put_u32_le(p, 5048, 1396787236) + k_put_u32_le(p, 5052, 1229870431);
effect(mmap) fn init_w_79(p:int) -> int = k_put_u32_le(p, 5056, 757080664) + k_put_u32_le(p, 5060, 824209765) + k_put_u32_le(p, 5064, 639655200) + k_put_u32_le(p, 5068, 1330847782) + k_put_u32_le(p, 5072, 1147095875) + k_put_u32_le(p, 5076, 1229016399) + k_put_u32_le(p, 5080, 574444366) + k_put_u32_le(p, 5084, 1129272100) + k_put_u32_le(p, 5088, 1329880907) + k_put_u32_le(p, 5092, 1313423693) + k_put_u32_le(p, 5096, 573644883) + k_put_u32_le(p, 5100, 1763713034) + k_put_u32_le(p, 5104, 542842982) + k_put_u32_le(p, 5108, 1095246882) + k_put_u32_le(p, 5112, 1129602899) + k_put_u32_le(p, 5116, 757080656);
effect(mmap) fn init_w_80(p:int) -> int = k_put_u32_le(p, 5120, 824209765) + k_put_u32_le(p, 5124, 540761376) + k_put_u32_le(p, 5128, 1852139636) + k_put_u32_le(p, 5132, 538976266) + k_put_u32_le(p, 5136, 1129272096) + k_put_u32_le(p, 5140, 1329880907) + k_put_u32_le(p, 5144, 1313423693) + k_put_u32_le(p, 5148, 606223699) + k_put_u32_le(p, 5152, 1262702419) + k_put_u32_le(p, 5156, 1297040479) + k_put_u32_le(p, 5160, 1397639489) + k_put_u32_le(p, 5164, 824193568) + k_put_u32_le(p, 5168, 537535024) + k_put_u32_le(p, 5172, 174679584) + k_put_u32_le(p, 5176, 1393191270) + k_put_u32_le(p, 5180, 1598767951);
effect(mmap) fn init_w_81(p:int) -> int = k_put_u32_le(p, 5184, 1598902084) + k_put_u32_le(p, 5188, 1314213699) + k_put_u32_le(p, 5192, 170933588) + k_put_u32_le(p, 5196, 544370534) + k_put_u32_le(p, 5200, 1763730527) + k_put_u32_le(p, 5204, 1394876526) + k_put_u32_le(p, 5208, 1598767951) + k_put_u32_le(p, 5212, 1095585604) + k_put_u32_le(p, 5216, 995315273) + k_put_u32_le(p, 5220, 175072288) + k_put_u32_le(p, 5224, 1330847776) + k_put_u32_le(p, 5228, 1147095875) + k_put_u32_le(p, 5232, 1130319183) + k_put_u32_le(p, 5236, 1414419791) + k_put_u32_le(p, 5240, 673719357) + k_put_u32_le(p, 5244, 1129272096);
effect(mmap) fn init_w_82(p:int) -> int = k_put_u32_le(p, 5248, 1329880907) + k_put_u32_le(p, 5252, 1329815373) + k_put_u32_le(p, 5256, 542395989) + k_put_u32_le(p, 5260, 540090411) + k_put_u32_le(p, 5264, 1678387497) + k_put_u32_le(p, 5268, 174419567) + k_put_u32_le(p, 5272, 1226842890) + k_put_u32_le(p, 5276, 1920234350) + k_put_u32_le(p, 5280, 1769235317) + k_put_u32_le(p, 5284, 1814064751) + k_put_u32_le(p, 5288, 1970239841) + k_put_u32_le(p, 5292, 587872884) + k_put_u32_le(p, 5296, 1528832032) + k_put_u32_le(p, 5300, 538991920) + k_put_u32_le(p, 5304, 538976288) + k_put_u32_le(p, 5308, 1461732428);
effect(mmap) fn init_w_83(p:int) -> int = k_put_u32_le(p, 5312, 1396850976) + k_put_u32_le(p, 5316, 673199136) + k_put_u32_le(p, 5320, 1751347809) + k_put_u32_le(p, 5324, 539167273) + k_put_u32_le(p, 5328, 828055584) + k_put_u32_le(p, 5332, 538976349) + k_put_u32_le(p, 5336, 1243619360) + k_put_u32_le(p, 5340, 1092636997) + k_put_u32_le(p, 5344, 1414087765) + k_put_u32_le(p, 5348, 1129464159) + k_put_u32_le(p, 5352, 945315656) + k_put_u32_le(p, 5356, 875978550) + k_put_u32_le(p, 5360, 540945696) + k_put_u32_le(p, 5364, 673198379) + k_put_u32_le(p, 5368, 1814065774) + k_put_u32_le(p, 5372, 694444399);
effect(mmap) fn init_w_84(p:int) -> int = k_put_u32_le(p, 5376, 1818566700) + k_put_u32_le(p, 5380, 723543411) + k_put_u32_le(p, 5384, 1680351280) + k_put_u32_le(p, 5388, 695823973) + k_put_u32_le(p, 5392, 538977034) + k_put_u32_le(p, 5396, 1563581216) + k_put_u32_le(p, 5400, 538976288) + k_put_u32_le(p, 5404, 1163010080) + k_put_u32_le(p, 5408, 1163075668) + k_put_u32_le(p, 5412, 1297040195) + k_put_u32_le(p, 5416, 1163026256) + k_put_u32_le(p, 5420, 1380278100) + k_put_u32_le(p, 5424, 1599032914) + k_put_u32_le(p, 5428, 1380274245) + k_put_u32_le(p, 5432, 539167309) + k_put_u32_le(p, 5436, 861610016);
effect(mmap) fn init_w_85(p:int) -> int = k_put_u32_le(p, 5440, 538976349) + k_put_u32_le(p, 5444, 1277173792) + k_put_u32_le(p, 5448, 542580804) + k_put_u32_le(p, 5452, 542327361) + k_put_u32_le(p, 5456, 1932009520) + k_put_u32_le(p, 5460, 1633907577) + k_put_u32_le(p, 5464, 1847618668) + k_put_u32_le(p, 5468, 587868530) + k_put_u32_le(p, 5472, 1528832032) + k_put_u32_le(p, 5476, 774774836) + k_put_u32_le(p, 5480, 1093350432) + k_put_u32_le(p, 5484, 1464814668) + k_put_u32_le(p, 5488, 1431257951) + k_put_u32_le(p, 5492, 825054286) + k_put_u32_le(p, 5496, 538976349) + k_put_u32_le(p, 5500, 542197066);
effect(mmap) fn init_w_86(p:int) -> int = k_put_u32_le(p, 5504, 1047686716) + k_put_u32_le(p, 5508, 540945696) + k_put_u32_le(p, 5512, 1886221674) + k_put_u32_le(p, 5516, 544175136) + k_put_u32_le(p, 5520, 1330400321) + k_put_u32_le(p, 5524, 539167319) + k_put_u32_le(p, 5528, 727392288) + k_put_u32_le(p, 5532, 1262702419) + k_put_u32_le(p, 5536, 1763713117) + k_put_u32_le(p, 5540, 1330847846) + k_put_u32_le(p, 5544, 1147095875) + k_put_u32_le(p, 5548, 1130319183) + k_put_u32_le(p, 5552, 1414419791) + k_put_u32_le(p, 5556, 807419424) + k_put_u32_le(p, 5560, 539167290) + k_put_u32_le(p, 5564, 538976288);
effect(mmap) fn init_w_87(p:int) -> int = k_put_u32_le(p, 5568, 538976288) + k_put_u32_le(p, 5572, 538976288) + k_put_u32_le(p, 5576, 1363495456) + k_put_u32_le(p, 5580, 540095520) + k_put_u32_le(p, 5584, 723533357) + k_put_u32_le(p, 5588, 1680351281) + k_put_u32_le(p, 5592, 1767992687) + k_put_u32_le(p, 5596, 1751326830) + k_put_u32_le(p, 5600, 694903653) + k_put_u32_le(p, 5604, 1818566700) + k_put_u32_le(p, 5608, 1931502963) + k_put_u32_le(p, 5612, 544237931) + k_put_u32_le(p, 5616, 1830842228) + k_put_u32_le(p, 5620, 544235885) + k_put_u32_le(p, 5624, 1667590243) + k_put_u32_le(p, 5628, 539167339);
effect(mmap) fn init_w_88(p:int) -> int = k_put_u32_le(p, 5632, 538976288) + k_put_u32_le(p, 5636, 538976288) + k_put_u32_le(p, 5640, 538976288) + k_put_u32_le(p, 5644, 541346848) + k_put_u32_le(p, 5648, 1111564375) + k_put_u32_le(p, 5652, 909189203) + k_put_u32_le(p, 5656, 1918969888) + k_put_u32_le(p, 5660, 811299687) + k_put_u32_le(p, 5664, 540876893) + k_put_u32_le(p, 5668, 1634561892) + k_put_u32_le(p, 5672, 170487401) + k_put_u32_le(p, 5676, 538976291) + k_put_u32_le(p, 5680, 538976288) + k_put_u32_le(p, 5684, 538976288) + k_put_u32_le(p, 5688, 1713381408) + k_put_u32_le(p, 5692, 1696625263);
effect(mmap) fn init_w_89(p:int) -> int = k_put_u32_le(p, 5696, 543712097) + k_put_u32_le(p, 5700, 1869376609) + k_put_u32_le(p, 5704, 543450487) + k_put_u32_le(p, 5708, 1634561892) + k_put_u32_le(p, 5712, 540700265) + k_put_u32_le(p, 5716, 542197066) + k_put_u32_le(p, 5720, 1836016700) + k_put_u32_le(p, 5724, 1043144766) + k_put_u32_le(p, 5728, 1836411424) + k_put_u32_le(p, 5732, 1869881456) + k_put_u32_le(p, 5736, 1280065824) + k_put_u32_le(p, 5740, 587880271) + k_put_u32_le(p, 5744, 538976288) + k_put_u32_le(p, 5748, 538976288) + k_put_u32_le(p, 5752, 538976288) + k_put_u32_le(p, 5756, 1163010080);
effect(mmap) fn init_w_90(p:int) -> int = k_put_u32_le(p, 5760, 1346707540) + k_put_u32_le(p, 5764, 172839493) + k_put_u32_le(p, 5768, 538976291) + k_put_u32_le(p, 5772, 1296903003) + k_put_u32_le(p, 5776, 542986305) + k_put_u32_le(p, 5780, 1363495456) + k_put_u32_le(p, 5784, 757086496) + k_put_u32_le(p, 5788, 824909886) + k_put_u32_le(p, 5792, 1919952928) + k_put_u32_le(p, 5796, 1663071343) + k_put_u32_le(p, 5800, 1801676136) + k_put_u32_le(p, 5804, 1696607273) + k_put_u32_le(p, 5808, 543519596) + k_put_u32_le(p, 5812, 673198123) + k_put_u32_le(p, 5816, 2037278052) + k_put_u32_le(p, 5820, 539167273);
effect(mmap) fn init_w_91(p:int) -> int = k_put_u32_le(p, 5824, 727392288) + k_put_u32_le(p, 5828, 538991921) + k_put_u32_le(p, 5832, 1377837088) + k_put_u32_le(p, 5836, 1159746629) + k_put_u32_le(p, 5840, 1297237328) + k_put_u32_le(p, 5844, 538977034) + k_put_u32_le(p, 5848, 841702176) + k_put_u32_le(p, 5852, 538976349) + k_put_u32_le(p, 5856, 1145839648) + k_put_u32_le(p, 5860, 1092638496) + k_put_u32_le(p, 5864, 857756482) + k_put_u32_le(p, 5868, 1630019634) + k_put_u32_le(p, 5872, 1534289778) + k_put_u32_le(p, 5876, 1025531186) + k_put_u32_le(p, 5880, 1869770784) + k_put_u32_le(p, 5884, 587868532);
effect(mmap) fn init_w_92(p:int) -> int = k_put_u32_le(p, 5888, 1528832032) + k_put_u32_le(p, 5892, 542978859) + k_put_u32_le(p, 5896, 538976288) + k_put_u32_le(p, 5900, 1413829450) + k_put_u32_le(p, 5904, 1330794528) + k_put_u32_le(p, 5908, 1480941396) + k_put_u32_le(p, 5912, 757089093) + k_put_u32_le(p, 5916, 824909886) + k_put_u32_le(p, 5920, 1701062688) + k_put_u32_le(p, 5924, 740915566) + k_put_u32_le(p, 5928, 1936483616) + k_put_u32_le(p, 5932, 808132709) + k_put_u32_le(p, 5936, 1279338528) + k_put_u32_le(p, 5940, 693587788) + k_put_u32_le(p, 5944, 538977034) + k_put_u32_le(p, 5948, 875256608);
effect(mmap) fn init_w_93(p:int) -> int = k_put_u32_le(p, 5952, 538976349) + k_put_u32_le(p, 5956, 1163010080) + k_put_u32_le(p, 5960, 1279336532) + k_put_u32_le(p, 5964, 173494092) + k_put_u32_le(p, 5968, 538976291) + k_put_u32_le(p, 5972, 1563765595) + k_put_u32_le(p, 5976, 538976288) + k_put_u32_le(p, 5980, 1413829152) + k_put_u32_le(p, 5984, 1162888480) + k_put_u32_le(p, 5988, 168447314) + k_put_u32_le(p, 5992, 1262702419) + k_put_u32_le(p, 5996, 1330397791) + k_put_u32_le(p, 6000, 809323331) + k_put_u32_le(p, 6004, 543582474) + k_put_u32_le(p, 6008, 606216283) + k_put_u32_le(p, 6012, 1262702419);
