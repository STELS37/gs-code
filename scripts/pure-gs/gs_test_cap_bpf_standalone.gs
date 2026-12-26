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

fn cpy_step(acc:int, i:int, st:int) -> int =
  let src = rd_u64(st, 0) in
  let dst = rd_u64(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

fn mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = wr_u64(tmp, 0, src) + wr_u64(tmp, 8, dst) in
  iterate(cpy_step, n + u * 0, 0, tmp);

fn eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u64(st, 0) in
  let b = rd_u64(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

fn mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = wr_u64(tmp, 0, a) + wr_u64(tmp, 8, b) in
  iterate(eq_step, n + u * 0, 1, tmp);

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

fn fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = rd_u64(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = wr_u64(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

fn rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = rd_u64(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

effect(fs_rw, mem) fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = wr_u64(st, 16, sz) in
  let cnt = iterate(fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = wr_u64(st, 24, cnt) in
  let u2 = iterate(rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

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

fn read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

fn write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

effect(proc, mem, fs_ro, fs_rw) fn run_ctx(ctx:int) -> int =
  let st = rd_u64(ctx, 8) in
  let pfd = rd_u64(ctx, 16) in
  let wstat = rd_u64(ctx, 24) in
  let argv = rd_u64(ctx, 32) in
  let envp0 = rd_u64(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : rd_u64(ctx, 40) in
  let out_b = rd_u64(ctx, 48) in
  let out_cap = rd_u64(ctx, 56) in
  let in_b = rd_u64(ctx, 64) in
  let in_len = rd_u64(ctx, 72) in
  let cwd_opt = rd_u64(ctx, 80) in
  let argv0 = rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = rd_u32(pfd + (r0 + r1) * 0, 0) in
  let pw = rd_u32(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? rd_u32(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? rd_u32(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
  let pid = sys_fork() + (pr + pw + ir + iw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let ch = cwd_opt != 0 ? sys_chdir(cwd_opt + c0 * 0) : (0 + c0 * 0) in
    let d1 = sys_dup2(pw + ch * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let c2 = in_len > 0 ? sys_close(iw + c1 * 0) : (0 + c1 * 0) in
    let d0 = in_len > 0 ? sys_dup2(ir + c2 * 0, 0) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(ir + d0 * 0) : (0 + d0 * 0) in
    let ex = sys_execve(argv0 + c3 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let c2 = in_len > 0 ? sys_close(ir + c1 * 0) : (0 + c1 * 0) in
    let w_in = in_len > 0 ? sys_write(iw + c2 * 0, in_b, in_len) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(iw + w_in * 0) : (0 + w_in * 0) in
    let n = read_all_fd(pr + c3 * 0, out_b, out_cap, st) in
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
  let ui = wr_u64(ctx, 64, 0) + wr_u64(ctx, 72, 0) in
  let ua = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 8) + wr_u64(argv, 16, cmd) + wr_u64(argv, 24, 0) in
  run_ctx(ctx + (ui + ua) * 0);

fn file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 :
  let c = sys_close(fd) in
  1 + c * 0;
fn set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn init_c_0(p:int) -> int = set_b(p, 0, 47) + set_b(p, 1, 98) + set_b(p, 2, 105) + set_b(p, 3, 110) + set_b(p, 4, 47) + set_b(p, 5, 115) + set_b(p, 6, 104) + set_b(p, 7, 0) + set_b(p, 8, 45) + set_b(p, 9, 99) + set_b(p, 10, 0) + set_b(p, 11, 80) + set_b(p, 12, 65) + set_b(p, 13, 84) + set_b(p, 14, 72) + set_b(p, 15, 61) + set_b(p, 16, 47) + set_b(p, 17, 117) + set_b(p, 18, 115) + set_b(p, 19, 114) + set_b(p, 20, 47) + set_b(p, 21, 108) + set_b(p, 22, 111) + set_b(p, 23, 99) + set_b(p, 24, 97) + set_b(p, 25, 108) + set_b(p, 26, 47) + set_b(p, 27, 115) + set_b(p, 28, 98) + set_b(p, 29, 105) + set_b(p, 30, 110) + set_b(p, 31, 58);
fn init_c_1(p:int) -> int = set_b(p, 32, 47) + set_b(p, 33, 117) + set_b(p, 34, 115) + set_b(p, 35, 114) + set_b(p, 36, 47) + set_b(p, 37, 108) + set_b(p, 38, 111) + set_b(p, 39, 99) + set_b(p, 40, 97) + set_b(p, 41, 108) + set_b(p, 42, 47) + set_b(p, 43, 98) + set_b(p, 44, 105) + set_b(p, 45, 110) + set_b(p, 46, 58) + set_b(p, 47, 47) + set_b(p, 48, 117) + set_b(p, 49, 115) + set_b(p, 50, 114) + set_b(p, 51, 47) + set_b(p, 52, 115) + set_b(p, 53, 98) + set_b(p, 54, 105) + set_b(p, 55, 110) + set_b(p, 56, 58) + set_b(p, 57, 47) + set_b(p, 58, 117) + set_b(p, 59, 115) + set_b(p, 60, 114) + set_b(p, 61, 47) + set_b(p, 62, 98) + set_b(p, 63, 105);
fn init_c_2(p:int) -> int = set_b(p, 64, 110) + set_b(p, 65, 58) + set_b(p, 66, 47) + set_b(p, 67, 115) + set_b(p, 68, 98) + set_b(p, 69, 105) + set_b(p, 70, 110) + set_b(p, 71, 58) + set_b(p, 72, 47) + set_b(p, 73, 98) + set_b(p, 74, 105) + set_b(p, 75, 110) + set_b(p, 76, 0) + set_b(p, 77, 115) + set_b(p, 78, 101) + set_b(p, 79, 116) + set_b(p, 80, 32) + set_b(p, 81, 45) + set_b(p, 82, 101) + set_b(p, 83, 117) + set_b(p, 84, 59) + set_b(p, 85, 32) + set_b(p, 86, 82) + set_b(p, 87, 61) + set_b(p, 88, 47) + set_b(p, 89, 115) + set_b(p, 90, 114) + set_b(p, 91, 118) + set_b(p, 92, 47) + set_b(p, 93, 112) + set_b(p, 94, 114) + set_b(p, 95, 111);
fn init_c_3(p:int) -> int = set_b(p, 96, 106) + set_b(p, 97, 101) + set_b(p, 98, 99) + set_b(p, 99, 116) + set_b(p, 100, 115) + set_b(p, 101, 47) + set_b(p, 102, 103) + set_b(p, 103, 115) + set_b(p, 104, 45) + set_b(p, 105, 99) + set_b(p, 106, 111) + set_b(p, 107, 100) + set_b(p, 108, 101) + set_b(p, 109, 59) + set_b(p, 110, 32) + set_b(p, 111, 87) + set_b(p, 112, 61) + set_b(p, 113, 47) + set_b(p, 114, 116) + set_b(p, 115, 109) + set_b(p, 116, 112) + set_b(p, 117, 47) + set_b(p, 118, 103) + set_b(p, 119, 115) + set_b(p, 120, 45) + set_b(p, 121, 99) + set_b(p, 122, 97) + set_b(p, 123, 112) + set_b(p, 124, 98) + set_b(p, 125, 112) + set_b(p, 126, 102) + set_b(p, 127, 45);
fn init_c_4(p:int) -> int = set_b(p, 128, 98) + set_b(p, 129, 51) + set_b(p, 130, 59) + set_b(p, 131, 32) + set_b(p, 132, 114) + set_b(p, 133, 109) + set_b(p, 134, 32) + set_b(p, 135, 45) + set_b(p, 136, 114) + set_b(p, 137, 102) + set_b(p, 138, 32) + set_b(p, 139, 34) + set_b(p, 140, 36) + set_b(p, 141, 87) + set_b(p, 142, 34) + set_b(p, 143, 59) + set_b(p, 144, 32) + set_b(p, 145, 109) + set_b(p, 146, 107) + set_b(p, 147, 100) + set_b(p, 148, 105) + set_b(p, 149, 114) + set_b(p, 150, 32) + set_b(p, 151, 45) + set_b(p, 152, 112) + set_b(p, 153, 32) + set_b(p, 154, 34) + set_b(p, 155, 36) + set_b(p, 156, 87) + set_b(p, 157, 47) + set_b(p, 158, 112) + set_b(p, 159, 117);
fn init_c_5(p:int) -> int = set_b(p, 160, 114) + set_b(p, 161, 101) + set_b(p, 162, 49) + set_b(p, 163, 34) + set_b(p, 164, 32) + set_b(p, 165, 34) + set_b(p, 166, 36) + set_b(p, 167, 87) + set_b(p, 168, 47) + set_b(p, 169, 112) + set_b(p, 170, 117) + set_b(p, 171, 114) + set_b(p, 172, 101) + set_b(p, 173, 50) + set_b(p, 174, 34) + set_b(p, 175, 32) + set_b(p, 176, 34) + set_b(p, 177, 36) + set_b(p, 178, 87) + set_b(p, 179, 47) + set_b(p, 180, 109) + set_b(p, 181, 97) + set_b(p, 182, 110) + set_b(p, 183, 49) + set_b(p, 184, 34) + set_b(p, 185, 32) + set_b(p, 186, 34) + set_b(p, 187, 36) + set_b(p, 188, 87) + set_b(p, 189, 47) + set_b(p, 190, 109) + set_b(p, 191, 97);
fn init_c_6(p:int) -> int = set_b(p, 192, 110) + set_b(p, 193, 50) + set_b(p, 194, 34) + set_b(p, 195, 59) + set_b(p, 196, 32) + set_b(p, 197, 71) + set_b(p, 198, 69) + set_b(p, 199, 78) + set_b(p, 200, 61) + set_b(p, 201, 34) + set_b(p, 202, 36) + set_b(p, 203, 82) + set_b(p, 204, 47) + set_b(p, 205, 115) + set_b(p, 206, 99) + set_b(p, 207, 114) + set_b(p, 208, 105) + set_b(p, 209, 112) + set_b(p, 210, 116) + set_b(p, 211, 115) + set_b(p, 212, 47) + set_b(p, 213, 103) + set_b(p, 214, 115) + set_b(p, 215, 45) + set_b(p, 216, 99) + set_b(p, 217, 97) + set_b(p, 218, 112) + set_b(p, 219, 45) + set_b(p, 220, 98) + set_b(p, 221, 112) + set_b(p, 222, 102) + set_b(p, 223, 45);
fn init_c_7(p:int) -> int = set_b(p, 224, 103) + set_b(p, 225, 101) + set_b(p, 226, 110) + set_b(p, 227, 46) + set_b(p, 228, 115) + set_b(p, 229, 104) + set_b(p, 230, 34) + set_b(p, 231, 59) + set_b(p, 232, 32) + set_b(p, 233, 77) + set_b(p, 234, 65) + set_b(p, 235, 78) + set_b(p, 236, 61) + set_b(p, 237, 34) + set_b(p, 238, 36) + set_b(p, 239, 82) + set_b(p, 240, 47) + set_b(p, 241, 101) + set_b(p, 242, 120) + set_b(p, 243, 97) + set_b(p, 244, 109) + set_b(p, 245, 112) + set_b(p, 246, 108) + set_b(p, 247, 101) + set_b(p, 248, 115) + set_b(p, 249, 47) + set_b(p, 250, 99) + set_b(p, 251, 97) + set_b(p, 252, 112) + set_b(p, 253, 45) + set_b(p, 254, 105) + set_b(p, 255, 111);
fn init_c_8(p:int) -> int = set_b(p, 256, 45) + set_b(p, 257, 115) + set_b(p, 258, 101) + set_b(p, 259, 114) + set_b(p, 260, 118) + set_b(p, 261, 105) + set_b(p, 262, 99) + set_b(p, 263, 101) + set_b(p, 264, 47) + set_b(p, 265, 109) + set_b(p, 266, 97) + set_b(p, 267, 110) + set_b(p, 268, 105) + set_b(p, 269, 102) + set_b(p, 270, 101) + set_b(p, 271, 115) + set_b(p, 272, 116) + set_b(p, 273, 46) + set_b(p, 274, 106) + set_b(p, 275, 115) + set_b(p, 276, 111) + set_b(p, 277, 110) + set_b(p, 278, 34) + set_b(p, 279, 59) + set_b(p, 280, 32) + set_b(p, 281, 83) + set_b(p, 282, 82) + set_b(p, 283, 67) + set_b(p, 284, 61) + set_b(p, 285, 34) + set_b(p, 286, 36) + set_b(p, 287, 82);
fn init_c_9(p:int) -> int = set_b(p, 288, 47) + set_b(p, 289, 101) + set_b(p, 290, 120) + set_b(p, 291, 97) + set_b(p, 292, 109) + set_b(p, 293, 112) + set_b(p, 294, 108) + set_b(p, 295, 101) + set_b(p, 296, 115) + set_b(p, 297, 47) + set_b(p, 298, 99) + set_b(p, 299, 97) + set_b(p, 300, 112) + set_b(p, 301, 45) + set_b(p, 302, 105) + set_b(p, 303, 111) + set_b(p, 304, 45) + set_b(p, 305, 115) + set_b(p, 306, 101) + set_b(p, 307, 114) + set_b(p, 308, 118) + set_b(p, 309, 105) + set_b(p, 310, 99) + set_b(p, 311, 101) + set_b(p, 312, 47) + set_b(p, 313, 99) + set_b(p, 314, 97) + set_b(p, 315, 112) + set_b(p, 316, 95) + set_b(p, 317, 105) + set_b(p, 318, 111) + set_b(p, 319, 95);
fn init_c_10(p:int) -> int = set_b(p, 320, 98) + set_b(p, 321, 112) + set_b(p, 322, 102) + set_b(p, 323, 95) + set_b(p, 324, 115) + set_b(p, 325, 116) + set_b(p, 326, 97) + set_b(p, 327, 110) + set_b(p, 328, 100) + set_b(p, 329, 97) + set_b(p, 330, 108) + set_b(p, 331, 111) + set_b(p, 332, 110) + set_b(p, 333, 101) + set_b(p, 334, 46) + set_b(p, 335, 99) + set_b(p, 336, 34) + set_b(p, 337, 59) + set_b(p, 338, 32) + set_b(p, 339, 83) + set_b(p, 340, 69) + set_b(p, 341, 65) + set_b(p, 342, 76) + set_b(p, 343, 61) + set_b(p, 344, 34) + set_b(p, 345, 36) + set_b(p, 346, 82) + set_b(p, 347, 47) + set_b(p, 348, 115) + set_b(p, 349, 99) + set_b(p, 350, 114) + set_b(p, 351, 105);
fn init_c_11(p:int) -> int = set_b(p, 352, 112) + set_b(p, 353, 116) + set_b(p, 354, 115) + set_b(p, 355, 47) + set_b(p, 356, 112) + set_b(p, 357, 117) + set_b(p, 358, 114) + set_b(p, 359, 101) + set_b(p, 360, 45) + set_b(p, 361, 103) + set_b(p, 362, 115) + set_b(p, 363, 47) + set_b(p, 364, 103) + set_b(p, 365, 115) + set_b(p, 366, 95) + set_b(p, 367, 114) + set_b(p, 368, 101) + set_b(p, 369, 108) + set_b(p, 370, 101) + set_b(p, 371, 97) + set_b(p, 372, 115) + set_b(p, 373, 101) + set_b(p, 374, 95) + set_b(p, 375, 115) + set_b(p, 376, 101) + set_b(p, 377, 97) + set_b(p, 378, 108) + set_b(p, 379, 46) + set_b(p, 380, 101) + set_b(p, 381, 108) + set_b(p, 382, 102) + set_b(p, 383, 34);
fn init_c_12(p:int) -> int = set_b(p, 384, 59) + set_b(p, 385, 32) + set_b(p, 386, 69) + set_b(p, 387, 78) + set_b(p, 388, 86) + set_b(p, 389, 61) + set_b(p, 390, 34) + set_b(p, 391, 36) + set_b(p, 392, 82) + set_b(p, 393, 47) + set_b(p, 394, 115) + set_b(p, 395, 101) + set_b(p, 396, 108) + set_b(p, 397, 102) + set_b(p, 398, 104) + set_b(p, 399, 111) + set_b(p, 400, 115) + set_b(p, 401, 116) + set_b(p, 402, 45) + set_b(p, 403, 112) + set_b(p, 404, 117) + set_b(p, 405, 114) + set_b(p, 406, 101) + set_b(p, 407, 45) + set_b(p, 408, 103) + set_b(p, 409, 115) + set_b(p, 410, 47) + set_b(p, 411, 98) + set_b(p, 412, 105) + set_b(p, 413, 110) + set_b(p, 414, 47) + set_b(p, 415, 103);
fn init_c_13(p:int) -> int = set_b(p, 416, 115) + set_b(p, 417, 95) + set_b(p, 418, 101) + set_b(p, 419, 110) + set_b(p, 420, 118) + set_b(p, 421, 95) + set_b(p, 422, 101) + set_b(p, 423, 120) + set_b(p, 424, 101) + set_b(p, 425, 99) + set_b(p, 426, 46) + set_b(p, 427, 101) + set_b(p, 428, 108) + set_b(p, 429, 102) + set_b(p, 430, 34) + set_b(p, 431, 59) + set_b(p, 432, 32) + set_b(p, 433, 112) + set_b(p, 434, 114) + set_b(p, 435, 105) + set_b(p, 436, 110) + set_b(p, 437, 116) + set_b(p, 438, 102) + set_b(p, 439, 32) + set_b(p, 440, 39) + set_b(p, 441, 123) + set_b(p, 442, 34) + set_b(p, 443, 110) + set_b(p, 444, 97) + set_b(p, 445, 109) + set_b(p, 446, 101) + set_b(p, 447, 34);
fn init_c_14(p:int) -> int = set_b(p, 448, 58) + set_b(p, 449, 34) + set_b(p, 450, 98) + set_b(p, 451, 97) + set_b(p, 452, 100) + set_b(p, 453, 34) + set_b(p, 454, 44) + set_b(p, 455, 34) + set_b(p, 456, 99) + set_b(p, 457, 97) + set_b(p, 458, 112) + set_b(p, 459, 115) + set_b(p, 460, 34) + set_b(p, 461, 58) + set_b(p, 462, 91) + set_b(p, 463, 34) + set_b(p, 464, 99) + set_b(p, 465, 97) + set_b(p, 466, 112) + set_b(p, 467, 58) + set_b(p, 468, 104) + set_b(p, 469, 116) + set_b(p, 470, 116) + set_b(p, 471, 112) + set_b(p, 472, 49) + set_b(p, 473, 34) + set_b(p, 474, 44) + set_b(p, 475, 34) + set_b(p, 476, 99) + set_b(p, 477, 97) + set_b(p, 478, 112) + set_b(p, 479, 58);
fn init_c_15(p:int) -> int = set_b(p, 480, 101) + set_b(p, 481, 120) + set_b(p, 482, 101) + set_b(p, 483, 99) + set_b(p, 484, 34) + set_b(p, 485, 93) + set_b(p, 486, 125) + set_b(p, 487, 92) + set_b(p, 488, 110) + set_b(p, 489, 39) + set_b(p, 490, 32) + set_b(p, 491, 62) + set_b(p, 492, 32) + set_b(p, 493, 34) + set_b(p, 494, 36) + set_b(p, 495, 87) + set_b(p, 496, 47) + set_b(p, 497, 98) + set_b(p, 498, 97) + set_b(p, 499, 100) + set_b(p, 500, 46) + set_b(p, 501, 106) + set_b(p, 502, 115) + set_b(p, 503, 111) + set_b(p, 504, 110) + set_b(p, 505, 34) + set_b(p, 506, 59) + set_b(p, 507, 32) + set_b(p, 508, 105) + set_b(p, 509, 102) + set_b(p, 510, 32) + set_b(p, 511, 115);
fn init_c_16(p:int) -> int = set_b(p, 512, 104) + set_b(p, 513, 32) + set_b(p, 514, 34) + set_b(p, 515, 36) + set_b(p, 516, 71) + set_b(p, 517, 69) + set_b(p, 518, 78) + set_b(p, 519, 34) + set_b(p, 520, 32) + set_b(p, 521, 34) + set_b(p, 522, 36) + set_b(p, 523, 87) + set_b(p, 524, 47) + set_b(p, 525, 98) + set_b(p, 526, 97) + set_b(p, 527, 100) + set_b(p, 528, 46) + set_b(p, 529, 106) + set_b(p, 530, 115) + set_b(p, 531, 111) + set_b(p, 532, 110) + set_b(p, 533, 34) + set_b(p, 534, 32) + set_b(p, 535, 34) + set_b(p, 536, 36) + set_b(p, 537, 87) + set_b(p, 538, 47) + set_b(p, 539, 98) + set_b(p, 540, 97) + set_b(p, 541, 100) + set_b(p, 542, 46) + set_b(p, 543, 104);
fn init_c_17(p:int) -> int = set_b(p, 544, 34) + set_b(p, 545, 32) + set_b(p, 546, 62) + set_b(p, 547, 47) + set_b(p, 548, 100) + set_b(p, 549, 101) + set_b(p, 550, 118) + set_b(p, 551, 47) + set_b(p, 552, 110) + set_b(p, 553, 117) + set_b(p, 554, 108) + set_b(p, 555, 108) + set_b(p, 556, 32) + set_b(p, 557, 50) + set_b(p, 558, 62) + set_b(p, 559, 38) + set_b(p, 560, 49) + set_b(p, 561, 59) + set_b(p, 562, 32) + set_b(p, 563, 116) + set_b(p, 564, 104) + set_b(p, 565, 101) + set_b(p, 566, 110) + set_b(p, 567, 32) + set_b(p, 568, 101) + set_b(p, 569, 120) + set_b(p, 570, 105) + set_b(p, 571, 116) + set_b(p, 572, 32) + set_b(p, 573, 50) + set_b(p, 574, 59) + set_b(p, 575, 32);
fn init_c_18(p:int) -> int = set_b(p, 576, 102) + set_b(p, 577, 105) + set_b(p, 578, 59) + set_b(p, 579, 32) + set_b(p, 580, 116) + set_b(p, 581, 101) + set_b(p, 582, 115) + set_b(p, 583, 116) + set_b(p, 584, 32) + set_b(p, 585, 33) + set_b(p, 586, 32) + set_b(p, 587, 45) + set_b(p, 588, 101) + set_b(p, 589, 32) + set_b(p, 590, 34) + set_b(p, 591, 36) + set_b(p, 592, 87) + set_b(p, 593, 47) + set_b(p, 594, 98) + set_b(p, 595, 97) + set_b(p, 596, 100) + set_b(p, 597, 46) + set_b(p, 598, 104) + set_b(p, 599, 34) + set_b(p, 600, 59) + set_b(p, 601, 32) + set_b(p, 602, 115) + set_b(p, 603, 104) + set_b(p, 604, 32) + set_b(p, 605, 34) + set_b(p, 606, 36) + set_b(p, 607, 71);
fn init_c_19(p:int) -> int = set_b(p, 608, 69) + set_b(p, 609, 78) + set_b(p, 610, 34) + set_b(p, 611, 32) + set_b(p, 612, 34) + set_b(p, 613, 36) + set_b(p, 614, 77) + set_b(p, 615, 65) + set_b(p, 616, 78) + set_b(p, 617, 34) + set_b(p, 618, 32) + set_b(p, 619, 34) + set_b(p, 620, 36) + set_b(p, 621, 87) + set_b(p, 622, 47) + set_b(p, 623, 112) + set_b(p, 624, 117) + set_b(p, 625, 114) + set_b(p, 626, 101) + set_b(p, 627, 49) + set_b(p, 628, 47) + set_b(p, 629, 103) + set_b(p, 630, 115) + set_b(p, 631, 95) + set_b(p, 632, 99) + set_b(p, 633, 97) + set_b(p, 634, 112) + set_b(p, 635, 95) + set_b(p, 636, 98) + set_b(p, 637, 112) + set_b(p, 638, 102) + set_b(p, 639, 95);
fn init_c_20(p:int) -> int = set_b(p, 640, 103) + set_b(p, 641, 101) + set_b(p, 642, 110) + set_b(p, 643, 46) + set_b(p, 644, 104) + set_b(p, 645, 34) + set_b(p, 646, 32) + set_b(p, 647, 45) + set_b(p, 648, 45) + set_b(p, 649, 112) + set_b(p, 650, 114) + set_b(p, 651, 111) + set_b(p, 652, 102) + set_b(p, 653, 105) + set_b(p, 654, 108) + set_b(p, 655, 101) + set_b(p, 656, 32) + set_b(p, 657, 112) + set_b(p, 658, 117) + set_b(p, 659, 114) + set_b(p, 660, 101) + set_b(p, 661, 45) + set_b(p, 662, 107) + set_b(p, 663, 118) + set_b(p, 664, 59) + set_b(p, 665, 32) + set_b(p, 666, 115) + set_b(p, 667, 104) + set_b(p, 668, 32) + set_b(p, 669, 34) + set_b(p, 670, 36) + set_b(p, 671, 71);
fn init_c_21(p:int) -> int = set_b(p, 672, 69) + set_b(p, 673, 78) + set_b(p, 674, 34) + set_b(p, 675, 32) + set_b(p, 676, 34) + set_b(p, 677, 36) + set_b(p, 678, 77) + set_b(p, 679, 65) + set_b(p, 680, 78) + set_b(p, 681, 34) + set_b(p, 682, 32) + set_b(p, 683, 34) + set_b(p, 684, 36) + set_b(p, 685, 87) + set_b(p, 686, 47) + set_b(p, 687, 112) + set_b(p, 688, 117) + set_b(p, 689, 114) + set_b(p, 690, 101) + set_b(p, 691, 50) + set_b(p, 692, 47) + set_b(p, 693, 103) + set_b(p, 694, 115) + set_b(p, 695, 95) + set_b(p, 696, 99) + set_b(p, 697, 97) + set_b(p, 698, 112) + set_b(p, 699, 95) + set_b(p, 700, 98) + set_b(p, 701, 112) + set_b(p, 702, 102) + set_b(p, 703, 95);
fn init_c_22(p:int) -> int = set_b(p, 704, 103) + set_b(p, 705, 101) + set_b(p, 706, 110) + set_b(p, 707, 46) + set_b(p, 708, 104) + set_b(p, 709, 34) + set_b(p, 710, 32) + set_b(p, 711, 45) + set_b(p, 712, 45) + set_b(p, 713, 112) + set_b(p, 714, 114) + set_b(p, 715, 111) + set_b(p, 716, 102) + set_b(p, 717, 105) + set_b(p, 718, 108) + set_b(p, 719, 101) + set_b(p, 720, 32) + set_b(p, 721, 112) + set_b(p, 722, 117) + set_b(p, 723, 114) + set_b(p, 724, 101) + set_b(p, 725, 45) + set_b(p, 726, 107) + set_b(p, 727, 118) + set_b(p, 728, 59) + set_b(p, 729, 32) + set_b(p, 730, 115) + set_b(p, 731, 104) + set_b(p, 732, 32) + set_b(p, 733, 34) + set_b(p, 734, 36) + set_b(p, 735, 71);
fn init_c_23(p:int) -> int = set_b(p, 736, 69) + set_b(p, 737, 78) + set_b(p, 738, 34) + set_b(p, 739, 32) + set_b(p, 740, 34) + set_b(p, 741, 36) + set_b(p, 742, 77) + set_b(p, 743, 65) + set_b(p, 744, 78) + set_b(p, 745, 34) + set_b(p, 746, 32) + set_b(p, 747, 34) + set_b(p, 748, 36) + set_b(p, 749, 87) + set_b(p, 750, 47) + set_b(p, 751, 109) + set_b(p, 752, 97) + set_b(p, 753, 110) + set_b(p, 754, 49) + set_b(p, 755, 47) + set_b(p, 756, 103) + set_b(p, 757, 115) + set_b(p, 758, 95) + set_b(p, 759, 99) + set_b(p, 760, 97) + set_b(p, 761, 112) + set_b(p, 762, 95) + set_b(p, 763, 98) + set_b(p, 764, 112) + set_b(p, 765, 102) + set_b(p, 766, 95) + set_b(p, 767, 103);
fn init_c_24(p:int) -> int = set_b(p, 768, 101) + set_b(p, 769, 110) + set_b(p, 770, 46) + set_b(p, 771, 104) + set_b(p, 772, 34) + set_b(p, 773, 32) + set_b(p, 774, 45) + set_b(p, 775, 45) + set_b(p, 776, 112) + set_b(p, 777, 114) + set_b(p, 778, 111) + set_b(p, 779, 102) + set_b(p, 780, 105) + set_b(p, 781, 108) + set_b(p, 782, 101) + set_b(p, 783, 32) + set_b(p, 784, 109) + set_b(p, 785, 97) + set_b(p, 786, 110) + set_b(p, 787, 105) + set_b(p, 788, 102) + set_b(p, 789, 101) + set_b(p, 790, 115) + set_b(p, 791, 116) + set_b(p, 792, 59) + set_b(p, 793, 32) + set_b(p, 794, 115) + set_b(p, 795, 104) + set_b(p, 796, 32) + set_b(p, 797, 34) + set_b(p, 798, 36) + set_b(p, 799, 71);
fn init_c_25(p:int) -> int = set_b(p, 800, 69) + set_b(p, 801, 78) + set_b(p, 802, 34) + set_b(p, 803, 32) + set_b(p, 804, 34) + set_b(p, 805, 36) + set_b(p, 806, 77) + set_b(p, 807, 65) + set_b(p, 808, 78) + set_b(p, 809, 34) + set_b(p, 810, 32) + set_b(p, 811, 34) + set_b(p, 812, 36) + set_b(p, 813, 87) + set_b(p, 814, 47) + set_b(p, 815, 109) + set_b(p, 816, 97) + set_b(p, 817, 110) + set_b(p, 818, 50) + set_b(p, 819, 47) + set_b(p, 820, 103) + set_b(p, 821, 115) + set_b(p, 822, 95) + set_b(p, 823, 99) + set_b(p, 824, 97) + set_b(p, 825, 112) + set_b(p, 826, 95) + set_b(p, 827, 98) + set_b(p, 828, 112) + set_b(p, 829, 102) + set_b(p, 830, 95) + set_b(p, 831, 103);
fn init_c_26(p:int) -> int = set_b(p, 832, 101) + set_b(p, 833, 110) + set_b(p, 834, 46) + set_b(p, 835, 104) + set_b(p, 836, 34) + set_b(p, 837, 32) + set_b(p, 838, 45) + set_b(p, 839, 45) + set_b(p, 840, 112) + set_b(p, 841, 114) + set_b(p, 842, 111) + set_b(p, 843, 102) + set_b(p, 844, 105) + set_b(p, 845, 108) + set_b(p, 846, 101) + set_b(p, 847, 32) + set_b(p, 848, 109) + set_b(p, 849, 97) + set_b(p, 850, 110) + set_b(p, 851, 105) + set_b(p, 852, 102) + set_b(p, 853, 101) + set_b(p, 854, 115) + set_b(p, 855, 116) + set_b(p, 856, 59) + set_b(p, 857, 32) + set_b(p, 858, 116) + set_b(p, 859, 101) + set_b(p, 860, 115) + set_b(p, 861, 116) + set_b(p, 862, 32) + set_b(p, 863, 34);
fn init_c_27(p:int) -> int = set_b(p, 864, 36) + set_b(p, 865, 40) + set_b(p, 866, 36) + set_b(p, 867, 69) + set_b(p, 868, 78) + set_b(p, 869, 86) + set_b(p, 870, 32) + set_b(p, 871, 36) + set_b(p, 872, 83) + set_b(p, 873, 69) + set_b(p, 874, 65) + set_b(p, 875, 76) + set_b(p, 876, 32) + set_b(p, 877, 45) + set_b(p, 878, 45) + set_b(p, 879, 115) + set_b(p, 880, 104) + set_b(p, 881, 97) + set_b(p, 882, 50) + set_b(p, 883, 53) + set_b(p, 884, 54) + set_b(p, 885, 32) + set_b(p, 886, 36) + set_b(p, 887, 87) + set_b(p, 888, 47) + set_b(p, 889, 112) + set_b(p, 890, 117) + set_b(p, 891, 114) + set_b(p, 892, 101) + set_b(p, 893, 49) + set_b(p, 894, 47) + set_b(p, 895, 103);
fn init_c_28(p:int) -> int = set_b(p, 896, 115) + set_b(p, 897, 95) + set_b(p, 898, 99) + set_b(p, 899, 97) + set_b(p, 900, 112) + set_b(p, 901, 95) + set_b(p, 902, 98) + set_b(p, 903, 112) + set_b(p, 904, 102) + set_b(p, 905, 95) + set_b(p, 906, 103) + set_b(p, 907, 101) + set_b(p, 908, 110) + set_b(p, 909, 46) + set_b(p, 910, 104) + set_b(p, 911, 41) + set_b(p, 912, 34) + set_b(p, 913, 32) + set_b(p, 914, 61) + set_b(p, 915, 32) + set_b(p, 916, 34) + set_b(p, 917, 36) + set_b(p, 918, 40) + set_b(p, 919, 36) + set_b(p, 920, 69) + set_b(p, 921, 78) + set_b(p, 922, 86) + set_b(p, 923, 32) + set_b(p, 924, 36) + set_b(p, 925, 83) + set_b(p, 926, 69) + set_b(p, 927, 65);
fn init_c_29(p:int) -> int = set_b(p, 928, 76) + set_b(p, 929, 32) + set_b(p, 930, 45) + set_b(p, 931, 45) + set_b(p, 932, 115) + set_b(p, 933, 104) + set_b(p, 934, 97) + set_b(p, 935, 50) + set_b(p, 936, 53) + set_b(p, 937, 54) + set_b(p, 938, 32) + set_b(p, 939, 36) + set_b(p, 940, 87) + set_b(p, 941, 47) + set_b(p, 942, 112) + set_b(p, 943, 117) + set_b(p, 944, 114) + set_b(p, 945, 101) + set_b(p, 946, 50) + set_b(p, 947, 47) + set_b(p, 948, 103) + set_b(p, 949, 115) + set_b(p, 950, 95) + set_b(p, 951, 99) + set_b(p, 952, 97) + set_b(p, 953, 112) + set_b(p, 954, 95) + set_b(p, 955, 98) + set_b(p, 956, 112) + set_b(p, 957, 102) + set_b(p, 958, 95) + set_b(p, 959, 103);
fn init_c_30(p:int) -> int = set_b(p, 960, 101) + set_b(p, 961, 110) + set_b(p, 962, 46) + set_b(p, 963, 104) + set_b(p, 964, 41) + set_b(p, 965, 34) + set_b(p, 966, 59) + set_b(p, 967, 32) + set_b(p, 968, 116) + set_b(p, 969, 101) + set_b(p, 970, 115) + set_b(p, 971, 116) + set_b(p, 972, 32) + set_b(p, 973, 34) + set_b(p, 974, 36) + set_b(p, 975, 40) + set_b(p, 976, 36) + set_b(p, 977, 69) + set_b(p, 978, 78) + set_b(p, 979, 86) + set_b(p, 980, 32) + set_b(p, 981, 36) + set_b(p, 982, 83) + set_b(p, 983, 69) + set_b(p, 984, 65) + set_b(p, 985, 76) + set_b(p, 986, 32) + set_b(p, 987, 45) + set_b(p, 988, 45) + set_b(p, 989, 115) + set_b(p, 990, 104) + set_b(p, 991, 97);
fn init_c_31(p:int) -> int = set_b(p, 992, 50) + set_b(p, 993, 53) + set_b(p, 994, 54) + set_b(p, 995, 32) + set_b(p, 996, 36) + set_b(p, 997, 87) + set_b(p, 998, 47) + set_b(p, 999, 109) + set_b(p, 1000, 97) + set_b(p, 1001, 110) + set_b(p, 1002, 49) + set_b(p, 1003, 47) + set_b(p, 1004, 103) + set_b(p, 1005, 115) + set_b(p, 1006, 95) + set_b(p, 1007, 99) + set_b(p, 1008, 97) + set_b(p, 1009, 112) + set_b(p, 1010, 95) + set_b(p, 1011, 98) + set_b(p, 1012, 112) + set_b(p, 1013, 102) + set_b(p, 1014, 95) + set_b(p, 1015, 103) + set_b(p, 1016, 101) + set_b(p, 1017, 110) + set_b(p, 1018, 46) + set_b(p, 1019, 104) + set_b(p, 1020, 41) + set_b(p, 1021, 34) + set_b(p, 1022, 32) + set_b(p, 1023, 61);
fn init_c_32(p:int) -> int = set_b(p, 1024, 32) + set_b(p, 1025, 34) + set_b(p, 1026, 36) + set_b(p, 1027, 40) + set_b(p, 1028, 36) + set_b(p, 1029, 69) + set_b(p, 1030, 78) + set_b(p, 1031, 86) + set_b(p, 1032, 32) + set_b(p, 1033, 36) + set_b(p, 1034, 83) + set_b(p, 1035, 69) + set_b(p, 1036, 65) + set_b(p, 1037, 76) + set_b(p, 1038, 32) + set_b(p, 1039, 45) + set_b(p, 1040, 45) + set_b(p, 1041, 115) + set_b(p, 1042, 104) + set_b(p, 1043, 97) + set_b(p, 1044, 50) + set_b(p, 1045, 53) + set_b(p, 1046, 54) + set_b(p, 1047, 32) + set_b(p, 1048, 36) + set_b(p, 1049, 87) + set_b(p, 1050, 47) + set_b(p, 1051, 109) + set_b(p, 1052, 97) + set_b(p, 1053, 110) + set_b(p, 1054, 50) + set_b(p, 1055, 47);
fn init_c_33(p:int) -> int = set_b(p, 1056, 103) + set_b(p, 1057, 115) + set_b(p, 1058, 95) + set_b(p, 1059, 99) + set_b(p, 1060, 97) + set_b(p, 1061, 112) + set_b(p, 1062, 95) + set_b(p, 1063, 98) + set_b(p, 1064, 112) + set_b(p, 1065, 102) + set_b(p, 1066, 95) + set_b(p, 1067, 103) + set_b(p, 1068, 101) + set_b(p, 1069, 110) + set_b(p, 1070, 46) + set_b(p, 1071, 104) + set_b(p, 1072, 41) + set_b(p, 1073, 34) + set_b(p, 1074, 59) + set_b(p, 1075, 32) + set_b(p, 1076, 67) + set_b(p, 1077, 70) + set_b(p, 1078, 61) + set_b(p, 1079, 34) + set_b(p, 1080, 45) + set_b(p, 1081, 110) + set_b(p, 1082, 111) + set_b(p, 1083, 115) + set_b(p, 1084, 116) + set_b(p, 1085, 100) + set_b(p, 1086, 108) + set_b(p, 1087, 105);
fn init_c_34(p:int) -> int = set_b(p, 1088, 98) + set_b(p, 1089, 32) + set_b(p, 1090, 45) + set_b(p, 1091, 115) + set_b(p, 1092, 116) + set_b(p, 1093, 97) + set_b(p, 1094, 116) + set_b(p, 1095, 105) + set_b(p, 1096, 99) + set_b(p, 1097, 32) + set_b(p, 1098, 45) + set_b(p, 1099, 79) + set_b(p, 1100, 115) + set_b(p, 1101, 32) + set_b(p, 1102, 45) + set_b(p, 1103, 102) + set_b(p, 1104, 102) + set_b(p, 1105, 114) + set_b(p, 1106, 101) + set_b(p, 1107, 101) + set_b(p, 1108, 115) + set_b(p, 1109, 116) + set_b(p, 1110, 97) + set_b(p, 1111, 110) + set_b(p, 1112, 100) + set_b(p, 1113, 105) + set_b(p, 1114, 110) + set_b(p, 1115, 103) + set_b(p, 1116, 32) + set_b(p, 1117, 45) + set_b(p, 1118, 102) + set_b(p, 1119, 110);
fn init_c_35(p:int) -> int = set_b(p, 1120, 111) + set_b(p, 1121, 45) + set_b(p, 1122, 98) + set_b(p, 1123, 117) + set_b(p, 1124, 105) + set_b(p, 1125, 108) + set_b(p, 1126, 116) + set_b(p, 1127, 105) + set_b(p, 1128, 110) + set_b(p, 1129, 32) + set_b(p, 1130, 45) + set_b(p, 1131, 102) + set_b(p, 1132, 110) + set_b(p, 1133, 111) + set_b(p, 1134, 45) + set_b(p, 1135, 115) + set_b(p, 1136, 116) + set_b(p, 1137, 97) + set_b(p, 1138, 99) + set_b(p, 1139, 107) + set_b(p, 1140, 45) + set_b(p, 1141, 112) + set_b(p, 1142, 114) + set_b(p, 1143, 111) + set_b(p, 1144, 116) + set_b(p, 1145, 101) + set_b(p, 1146, 99) + set_b(p, 1147, 116) + set_b(p, 1148, 111) + set_b(p, 1149, 114) + set_b(p, 1150, 32) + set_b(p, 1151, 45);
fn init_c_36(p:int) -> int = set_b(p, 1152, 102) + set_b(p, 1153, 110) + set_b(p, 1154, 111) + set_b(p, 1155, 45) + set_b(p, 1156, 97) + set_b(p, 1157, 115) + set_b(p, 1158, 121) + set_b(p, 1159, 110) + set_b(p, 1160, 99) + set_b(p, 1161, 104) + set_b(p, 1162, 114) + set_b(p, 1163, 111) + set_b(p, 1164, 110) + set_b(p, 1165, 111) + set_b(p, 1166, 117) + set_b(p, 1167, 115) + set_b(p, 1168, 45) + set_b(p, 1169, 117) + set_b(p, 1170, 110) + set_b(p, 1171, 119) + set_b(p, 1172, 105) + set_b(p, 1173, 110) + set_b(p, 1174, 100) + set_b(p, 1175, 45) + set_b(p, 1176, 116) + set_b(p, 1177, 97) + set_b(p, 1178, 98) + set_b(p, 1179, 108) + set_b(p, 1180, 101) + set_b(p, 1181, 115) + set_b(p, 1182, 34) + set_b(p, 1183, 59);
