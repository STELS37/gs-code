// std/arena.gs — std/kit Layer 2 core: syscalls, bump allocator, Slice{ptr,len}, StrBuf.
// Pure-GS zero-libc; uses iterate(step_fn, count, init_acc, ctx) where step_fn(acc, i, ctx) -> acc.
// Avoids colliding with shared_sha256_pure.gs helpers (rd_u*_le, s256_*).

/// Open file relative to dirfd via sys_openat.
effect(openat) fn k_fx_openat(dirfd:int, p:int, flags:int, mode:int) -> int = sys_openat(dirfd, p, flags, mode);
/// Close file descriptor via sys_close.
effect(close) fn k_fx_close(fd:int) -> int = sys_close(fd);
/// Read bytes from fd into buf via sys_read.
effect(read) fn k_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Write bytes from buf to fd via sys_write.
effect(write) fn k_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Query file metadata for fd via sys_fstat.
effect(fstat) fn k_fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Apply or release advisory lock on fd via sys_flock.
effect(fstat) fn k_fx_flock(fd:int, op:int) -> int = sys_flock(fd, op);
/// Create directory relative to dirfd via sys_mkdirat.
effect(mkdirat) fn k_fx_mkdirat(dirfd:int, p:int, mode:int) -> int = sys_mkdirat(dirfd, p, mode);
/// Flush file data and metadata to disk via sys_fsync.
effect(fsync) fn k_fx_fsync(fd:int) -> int = sys_fsync(fd);
/// Atomically rename path via sys_rename.
effect(rename) fn k_fx_rename(oldp:int, newp:int) -> int = sys_rename(oldp, newp);
/// Remove directory entry relative to dirfd via sys_unlinkat.
effect(unlinkat) fn k_fx_unlinkat(dirfd:int, p:int, flags:int) -> int = sys_unlinkat(dirfd, p, flags);
/// Create symbolic link relative to dirfd via sys_symlinkat.
effect(unlinkat) fn k_fx_symlinkat(tgt:int, dirfd:int, linkp:int) -> int = sys_symlinkat(tgt, dirfd, linkp);
/// Read directory entries into buf via sys_getdents64.
effect(openat) fn k_fx_getdents64(fd:int, buf:int, n:int) -> int = sys_getdents64(fd, buf, n);
/// Fork current process via sys_fork.
effect(proc) fn k_fx_fork() -> int = sys_fork();
/// Create pipe pair with flags via sys_pipe2.
effect(proc) fn k_fx_pipe2(fds:int, flags:int) -> int = sys_pipe2(fds, flags);
/// Duplicate file descriptor to target slot via sys_dup2.
effect(proc) fn k_fx_dup2(oldfd:int, newfd:int) -> int = sys_dup2(oldfd, newfd);
/// Replace process image via sys_execve.
effect(proc) fn k_fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Wait for child process state change via sys_wait4.
effect(proc) fn k_fx_wait4(pid:int, st:int, opts:int) -> int = sys_wait4(pid, st, opts, 0);
/// Return current process ID via sys_getpid.
effect(proc) fn k_fx_getpid() -> int = sys_getpid();
/// Write current working directory path into buf via sys_getcwd.
effect(proc) fn k_fx_getcwd(buf:int, sz:int) -> int = sys_getcwd(buf, sz);
/// Change current working directory via sys_chdir.
effect(proc) fn k_fx_chdir(p:int) -> int = sys_chdir(p);
/// Send signal to process or group via sys_kill.
effect(kill) fn k_fx_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
/// Sleep for requested interval via sys_nanosleep.
effect(nanosleep) fn k_fx_nanosleep(req:int, rem:int) -> int = sys_nanosleep(req, rem);
/// Read monotonic clock timestamp via sys_clock_gettime.
effect(clock_gettime) fn k_fx_clock_mono(ts:int) -> int = sys_clock_gettime(1, ts);
/// Terminate current process with exit status via sys_exit.
effect(exit_group) fn k_fx_exit(code:int) -> int = sys_exit(code);
/// Allocate anonymous read-write memory mapping via sys_mmap_rw.
effect(mmap) fn k_fx_mmap(sz:int) -> int = sys_mmap_rw(sz);

/// Read unsigned byte from buffer at offset.
effect(mmap) fn kb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write unsigned byte into buffer at offset.
effect(mmap) fn ksb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Arena bump-allocator memory: k put u32 le. params: (b:int, o:int, v:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k put u32 le. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn k_put_u32_le(b:int, o:int, v:int) -> int =
  let _0 = ksb(b, o, v & 255) in
  let _1 = ksb(b, o + 1, (v >> 8) & 255) in
  let _2 = ksb(b, o + 2, (v >> 16) & 255) in
  let _3 = ksb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

/// Arena bump-allocator memory: k get u32 le. params: (b:int, o:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k get u32 le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn k_get_u32_le(b:int, o:int) -> int =
  let r = o & 7 in
  r <= 4 ? ((buf_u64(b, o & -8) >> (r << 3)) & 4294967295) :
  (kb(b, o) | (kb(b, o + 1) << 8) | (kb(b, o + 2) << 16) | (kb(b, o + 3) << 24));

/// Arena bump-allocator memory: k put u64 le. params: (b:int, o:int, v:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k put u64 le. Params: (b, o, v). Returns: int (negative/non-zero signals contract error).
fn k_put_u64_le(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;

/// Arena bump-allocator memory: k get u64 le. params: (b:int, o:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k get u64 le. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn k_get_u64_le(b:int, o:int) -> int =
  buf_u64(b, o);

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---
/// Arena bump-allocator memory: arena init. params: (base:int, cap:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] arena init. Params: (base, cap). Returns: int (negative/non-zero signals contract error).
fn arena_init(base:int, cap:int) -> int =
  let _0 = k_put_u64_le(base, 0, cap) in
  let _1 = k_put_u64_le(base, 8, 32) in
  let _2 = k_put_u64_le(base, 16, 0) in
  let _3 = k_put_u64_le(base, 24, 32) in
  base + ((_0 + _1 + _2 + _3) & 0);

/// Return total byte capacity of arena.
effect(mmap) fn arena_cap(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 0);
/// Return currently allocated bytes in arena.
effect(mmap) fn arena_used(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 8);
/// Return total allocation count in arena.
effect(mmap) fn arena_allocs(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 16);
/// Return peak byte usage high-water mark of arena.
effect(mmap) fn arena_hwm(a:int) -> int = a <= 0 ? 0 : k_get_u64_le(a, 24);

/// Arena bump-allocator memory: arena alloc. params: (a:int, sz:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] arena alloc. Params: (a, sz). Returns: int (negative/non-zero signals contract error).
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

/// Arena bump-allocator memory: arena reset. params: (a:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] arena reset. Params: (a). Returns: int (negative/non-zero signals contract error).
fn arena_reset(a:int) -> int = a <= 0 ? 0 : k_put_u64_le(a, 8, 32);

/// Arena bump-allocator memory: arena copy. params: (dst:int, src:int, n:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] arena copy. Params: (dst, src, n). Returns: int (negative/non-zero signals contract error).
fn arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : n + k_memcpy(dst, 0, src, 0, n);

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---
/// Arena bump-allocator memory: slice make. params: (out:int, ptr:int, len:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] slice make. Params: (out, ptr, len). Returns: int (negative/non-zero signals contract error).
fn slice_make(out:int, ptr:int, len:int) -> int =
  let _0 = k_put_u64_le(out, 0, ptr) in
  let _1 = k_put_u64_le(out, 8, len) in
  out + ((_0 + _1) & 0);

/// Return base pointer of slice descriptor.
effect(mmap) fn slice_ptr(s:int) -> int = k_get_u64_le(s, 0);
/// Return byte length of slice descriptor.
effect(mmap) fn slice_len(s:int) -> int = k_get_u64_le(s, 8);

// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---
/// Arena bump-allocator memory: k memset s. params: (dst:int, i:int, val:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k memset s. Params: (dst, i, val). Returns: int (negative/non-zero signals contract error).
fn k_memset_s(dst:int, i:int, val:int) -> int =
  let _w = ksb(dst, i, val) in dst + (_w & 0);

/// Arena bump-allocator memory: k memset. params: (dst:int, off:int, val:int, n:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k memset. Params: (dst, off, val, n). Returns: int (negative/non-zero signals contract error).
fn k_memset(dst:int, off:int, val:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(k_memset_s, n, dst + off, val) & 0);

/// Arena bump-allocator memory: k memcpy s. params: (dst:int, i:int, src:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k memcpy s. Params: (dst, i, src). Returns: int (negative/non-zero signals contract error).
fn k_memcpy_s(dst:int, i:int, src:int) -> int =
  let _w = ksb(dst, i, kb(src, i)) in dst + (_w & 0);

/// Arena bump-allocator memory: k memcpy. params: (dst:int, doff:int, src:int, soff:int, n:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k memcpy. Params: (dst, doff, src, soff, n). Returns: int (negative/non-zero signals contract error).
fn k_memcpy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(k_memcpy_s, n, dst + doff, src + soff) & 0);

/// Arena bump-allocator memory: k memeq s. params: (a:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k memeq s. Params: (a, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_memeq_s(a:int, i:int, scr:int) -> int =
  let b = k_get_u64_le(scr, 8) in
  let _u = kb(a, i) != kb(b, i) ? k_put_u32_le(scr, 0, 0) : 0 in
  a + (_u & 0);

/// Arena bump-allocator memory: k memeq. params: (a:int, aoff:int, b:int, boff:int, n:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k memeq. Params: (a, aoff, b, boff, n, scr). Returns: int (negative/non-zero signals contract error).
fn k_memeq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 1) in
  let _1 = k_put_u64_le(scr, 8, b + boff) in
  let _it = n > 0 ? iterate(k_memeq_s, n, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  k_get_u32_le(scr, 0 + (_it & 0));

/// Arena bump-allocator memory: slice eq. params: (a:int, b:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] slice eq. Params: (a, b, scr). Returns: int (negative/non-zero signals contract error).
fn slice_eq(a:int, b:int, scr:int) -> int =
  let la = slice_len(a) in
  la != slice_len(b) ? 0 :
  k_memeq(slice_ptr(a), 0, slice_ptr(b), 0, la, scr);

/// Arena bump-allocator memory: k cstr len s. params: (buf:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k cstr len s. Params: (buf, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_cstr_len_s(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) == 1 ? 0 :
    kb(buf, i) == 0 ? k_put_u32_le(scr, 0, 1) :
    k_put_u32_le(scr, 4, k_get_u32_le(scr, 4) + 1) in
  buf + (_u & 0);

/// Arena bump-allocator memory: k cstr len. params: (buf:int, off:int, maxn:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k cstr len. Params: (buf, off, maxn, scr). Returns: int (negative/non-zero signals contract error).
fn k_cstr_len(buf:int, off:int, maxn:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _it = maxn > 0 ? iterate(k_cstr_len_s, maxn, buf + off, scr + ((_0 + _1) & 0)) : 0 in
  k_get_u32_le(scr, 4 + (_it & 0));

/// Arena bump-allocator memory: k cstr eq s. params: (a:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k cstr eq s. Params: (a, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_cstr_eq_s(a:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) != 0 ? 0 :
    let b = k_get_u64_le(scr, 8) in
    let ca = kb(a, i) in
    let cb = kb(b, i) in
    ca != cb ? k_put_u32_le(scr, 0, 2) :
    ca == 0 ? k_put_u32_le(scr, 0, 1) : 0 in
  a + (_u & 0);

/// Arena bump-allocator memory: k cstr eq. params: (a:int, aoff:int, b:int, boff:int, maxn:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k cstr eq. Params: (a, aoff, b, boff, maxn, scr). Returns: int (negative/non-zero signals contract error).
fn k_cstr_eq(a:int, aoff:int, b:int, boff:int, maxn:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u64_le(scr, 8, b + boff) in
  let _it = maxn > 0 ? iterate(k_cstr_eq_s, maxn, a + aoff, scr + ((_0 + _1) & 0)) : 0 in
  k_get_u32_le(scr, 0 + (_it & 0)) == 1 ? 1 : 0;

/// Arena bump-allocator memory: k put cstr s. params: (dst:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k put cstr s. Params: (dst, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_put_cstr_s(dst:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 0) == 1 ? 0 :
    let src = k_get_u64_le(scr, 8) in
    let c = kb(src, i) in
    c == 0 ? k_put_u32_le(scr, 0, 1) :
    let _w = ksb(dst, i, c) in
    k_put_u32_le(scr, 4, i + 1 + (_w & 0)) in
  dst + (_u & 0);

/// Arena bump-allocator memory: k put cstr. params: (dst:int, off:int, src:int, soff:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k put cstr. Params: (dst, off, src, soff, scr). Returns: int (negative/non-zero signals contract error).
fn k_put_cstr(dst:int, off:int, src:int, soff:int, scr:int) -> int =
  let _0 = k_put_u32_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 4, 0) in
  let _2 = k_put_u64_le(scr, 8, src + soff) in
  let _it = iterate(k_put_cstr_s, 4096, dst + off, scr + ((_0 + _1 + _2) & 0)) in
  off + k_get_u32_le(scr, 4 + (_it & 0));

/// Internal reversed magnitude digit step: signed working quotient at scratch+0, digit count at +8.
/// Write the magnitude of the signed remainder (-9..9), update quotient/count, and return the same scratch address.
effect(mmap) fn k_put_dec_rev_s(scr:int, i:int, unused:int) -> int =
  let v = k_get_u64_le(scr, 0) in
  let cnt = k_get_u32_le(scr, 8) in
  let _u = v == 0 && cnt > 0 ? 0 :
    let d = v % 10 in
    let _w = ksb(scr, 12 + cnt, 48 + (d < 0 ? 0 - d : d)) in
    let _v = k_put_u64_le(scr, 0, v / 10) in
    k_put_u32_le(scr, 8, cnt + 1 + ((_w + _v) & 0)) in
  scr + (_u & 0);

/// Arena bump-allocator memory: k put dec copy s. params: (dst:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k put dec copy s. Params: (dst, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_put_dec_copy_s(dst:int, i:int, scr:int) -> int =
  let cnt = k_get_u32_le(scr, 8) in
  let _w = ksb(dst, i, kb(scr, 12 + cnt - 1 - i)) in
  dst + (_w & 0);

/// Format any signed i64 as ASCII decimal at buf+off, with optional minus and no NUL terminator.
/// Caller provides enough output space (1..20 bytes) and disjoint 32-byte scratch; return end offset, not a status.
effect(mmap) fn k_put_i64(buf:int, off:int, v:int, scr:int) -> int =
  let neg = v < 0 ? 1 : 0 in
  let work = v > 0 ? (0 - v) : v in
  let o0 = neg == 1 ? (let _m = ksb(buf, off, 45) in off + 1 + (_m & 0)) : off in
  let _0 = k_put_u64_le(scr, 0, work) in
  let _1 = k_put_u32_le(scr, 8, 0) in
  let _r = iterate(k_put_dec_rev_s, 20, scr + ((_0 + _1) & 0), 0) in
  let cnt = k_get_u32_le(scr, 8 + (_r & 0)) in
  let _c = iterate(k_put_dec_copy_s, cnt, buf + o0, scr) in
  o0 + cnt + (_c & 0);

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)
/// Arena bump-allocator memory: k parse i64 s. params: (buf:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k parse i64 s. Params: (buf, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_parse_i64_s(buf:int, i:int, scr:int) -> int =
  let _u = k_get_u32_le(scr, 12) == 1 ? 0 :
    let c = kb(buf, i) in
    c >= 48 && c <= 57 ?
      let acc = k_get_u64_le(scr, 0) in
      let _a = k_put_u64_le(scr, 0, acc * 10 + (c - 48)) in
      k_put_u32_le(scr, 8, 1 + (_a & 0)) :
      k_put_u32_le(scr, 12, 1) in
  buf + (_u & 0);

/// Arena bump-allocator memory: k parse i64. params: (buf:int, off:int, maxn:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k parse i64. Params: (buf, off, maxn, scr). Returns: int (negative/non-zero signals contract error).
fn k_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  let neg = kb(buf, off) == 45 ? 1 : 0 in
  let o0 = neg == 1 ? off + 1 : off in
  let _0 = k_put_u64_le(scr, 0, 0) in
  let _1 = k_put_u32_le(scr, 8, 0) in
  let _2 = k_put_u32_le(scr, 12, 0) in
  let _it = maxn > 0 ? iterate(k_parse_i64_s, maxn, buf + o0, scr + ((_0 + _1 + _2) & 0)) : 0 in
  k_get_u32_le(scr, 8 + (_it & 0)) == 1 ?
    (neg == 1 ? (0 - k_get_u64_le(scr, 0)) : k_get_u64_le(scr, 0)) : 0;

// Exact decimal text contract (opt-in; k_parse_i64 retains legacy prefix semantics).
// Caller owns a valid disjoint 32-byte scratch and a valid input span.
// Scratch: +0 final value/word or zero on error, +8 u32 status
// (1 success, 0 syntax, 2 range, 3 argument), +12 internal mode,
// +16 consumed prefix bytes including a recognized minus sign.
// First non-digit or overflowing digit is not consumed. Status distinguishes
// valid zero from failure. Neither API accepts plus, whitespace or trailing bytes.

/// Check an exact decimal extension before multiplication; mode 2 is a u64 word.
fn k_dec_exact_digit_ok(acc:int,d:int,mode:int)->int =
  d<0||d>9||mode<0||mode>2 ? 0 :
  mode==2 ? (acc>=0&&(acc<1844674407370955161||(acc==1844674407370955161&&d<=5)) ? 1:0) :
  (acc<=0&&(acc > -922337203685477580||(acc == -922337203685477580&&d<=7+mode)) ? 1:0);

/// Exact decimal transition: sticky syntax/range failure, no partial result publication.
effect(mmap) fn k_dec_exact_step(buf:int,i:int,scr:int)->int =
  let u=k_get_u32_le(scr,8)!=1 ? 0 :
    let ch=kb(buf,i) in
    ch<48||ch>57 ? k_put_u32_le(scr,8,0) :
    let acc=k_get_u64_le(scr,0) in let mode=k_get_u32_le(scr,12) in let digit=ch-48 in
    k_dec_exact_digit_ok(acc,digit,mode)!=1 ? k_put_u32_le(scr,8,2) :
    let value=mode==2 ? acc*10+digit : acc*10-digit in
    let a=k_put_u64_le(scr,0,value) in
    k_put_u64_le(scr,16+(a&0),k_get_u64_le(scr,16)+1) in
  buf+(u&0);

/// Read initialized exact parse scratch status: 1 success, 0 syntax, 2 range, 3 argument (also null scratch).
effect(mmap) fn k_decimal_exact_status(scr:int)->int =
  scr==0 ? 3 : k_get_u32_le(scr,8);

/// Read the exact parse consumed prefix byte count, including a recognized minus; null scratch returns 0.
/// The first nondigit or overflowing digit is not consumed.
effect(mmap) fn k_decimal_exact_consumed(scr:int)->int =
  scr==0 ? 0 : k_get_u64_le(scr,16);

/// Shared exact parser, word=0 signed, word=1 unsigned bits. Return value or zero on failure; inspect scratch status.
effect(mmap) fn k_decimal_exact_parse(buf:int,off:int,n:int,scr:int,word:int)->int =
  scr==0 ? 0 :
  let bad=off<0||n<0||(n>0&&buf==0)||off>9223372036854775807-n||(word!=0&&word!=1) in
  let neg=bad||word==1||n==0 ? 0 : kb(buf,off)==45 ? 1:0 in
  let mode=word==1 ? 2:neg in
  let status=bad ? 3:n<=neg ? 0:1 in
  let a=k_put_u64_le(scr,0,0) in let b=k_put_u32_le(scr,8,status) in
  let c=k_put_u32_le(scr,12,mode) in let d=k_put_u64_le(scr,16,neg) in
  let it=status!=1 ? 0 : iterate(k_dec_exact_step,n-neg,buf+off+neg,scr+((a+b+c+d)&0)) in
  k_decimal_exact_status(scr+(it&0))!=1 ? k_put_u64_le(scr,0,0)&0 :
  let acc=k_get_u64_le(scr,0) in let value=mode==0 ? 0-acc:acc in
  let w=k_put_u64_le(scr,0,value) in value+(w&0);

/// Parse full signed i64 decimal span: optional minus, then digits (at least one); leading zeros allowed.
/// Return signed value or zero on failure; status 1 distinguishes valid zero. Caller owns readable input and disjoint 32-byte scratch.
effect(mmap) fn k_parse_i64_exact(buf:int,off:int,n:int,scr:int)->int =
  k_decimal_exact_parse(buf,off,n,scr,0);

/// Parse full unsigned decimal digits in 0..2^64-1 into the existing i64 bit word; leading zeros allowed.
/// Negative words can be valid bit representations, not new unsigned arithmetic; zero on failure. Read status separately.
effect(mmap) fn k_parse_u64_bits_exact(buf:int,off:int,n:int,scr:int)->int =
  k_decimal_exact_parse(buf,off,n,scr,1);

// Exact fixed-scale signed coefficient text (opt-in, independent of rounding).
/// A scale 1..18 parse accepts its point only at the declared fractional boundary.
/// At the point the digit accumulator stays unchanged; consumed counts the point.
effect(mmap) fn k_scaled_i64_step(buf:int,i:int,scr:int,dot:int)->int =
  i!=dot ? k_dec_exact_step(buf,i,scr) :
  let u=k_get_u32_le(scr,8)!=1 ? 0 :
    kb(buf,i)!=46 ? k_put_u32_le(scr,8,0) :
    k_put_u64_le(scr,16,k_get_u64_le(scr,16)+1) in
  buf+(u&0);

/// Exact fixed scale 0..18: optional minus, >=1 ASCII integer digit, and (scale>0) point plus exactly scale digits.
/// Return signed i64 coefficient (value times 10^scale), or 0 on failure; no rounding. Leading zeros allowed.
/// Caller owns readable span and disjoint 32-byte scratch. Status: 1 success, 0 syntax, 2 overflow, 3 argument.
/// Consumed prefix includes sign and point; short span returns syntax with consumed sign only; first failing byte not consumed.
/// Scale zero delegates to k_parse_i64_exact unchanged; negative zero returns zero.
effect(mmap) fn k_parse_i64_scaled_exact(buf:int,off:int,n:int,scale:int,scr:int)->int =
  scale==0 ? k_parse_i64_exact(buf,off,n,scr) : scr==0 ? 0 :
  let bad=scale<0||scale>18||off<0||n<0||(n>0&&buf==0)||off>9223372036854775807-n in
  let neg=bad||n==0 ? 0 : kb(buf,off)==45 ? 1:0 in
  let status=bad ? 3 : n<=neg+scale+1 ? 0 : 1 in
  let a=k_put_u64_le(scr,0,0) in let b=k_put_u32_le(scr,8,status) in
  let c=k_put_u32_le(scr,12,neg) in let d=k_put_u64_le(scr,16,neg) in
  let it=status!=1 ? 0 : iterate(k_scaled_i64_step,n-neg,buf+off+neg,scr+((a+b+c+d)&0),n-neg-scale-1) in
  k_decimal_exact_status(scr+(it&0))!=1 ? k_put_u64_le(scr,0,0)&0 :
  let acc=k_get_u64_le(scr,0) in let value=neg==0 ? 0-acc:acc in
  let w=k_put_u64_le(scr,0,value) in value+(w&0);

/// Count signed-magnitude decimal digits excluding sign; compare nonpositive magnitude without negating INT64_MIN.
fn k_scaled_i64_digits(v:int)->int =
  let n=v>0 ? 0-v : v in
  n<=-1000000000000000000 ? 19 :
  n<=-100000000000000000 ? 18 :
  n<=-10000000000000000 ? 17 :
  n<=-1000000000000000 ? 16 :
  n<=-100000000000000 ? 15 :
  n<=-10000000000000 ? 14 :
  n<=-1000000000000 ? 13 :
  n<=-100000000000 ? 12 :
  n<=-10000000000 ? 11 :
  n<=-1000000000 ? 10 :
  n<=-100000000 ? 9 :
  n<=-10000000 ? 8 :
  n<=-1000000 ? 7 :
  n<=-100000 ? 6 :
  n<=-10000 ? 5 :
  n<=-1000 ? 4 :
  n<=-100 ? 3 :
  n<=-10 ? 2 : 1;

/// Emit one digit from the unsigned ASCII magnitude, padding left with zero and inserting around the point.
effect(mmap) fn k_scaled_i64_copy(dst:int,i:int,src:int,pad:int,whole:int,scale:int)->int =
  let j=i+(scale>0&&i>=whole ? 1:0) in
  let w=ksb(dst,j,i<pad ? 48 : kb(src,i-pad)) in dst+(w&0);

/// Format signed coefficient at scale 0..18 with exactly scale fraction digits, canonical leading zero, optional minus; no NUL.
/// cap is available bytes from off; caller supplies that writable span and disjoint 64-byte scratch.
/// Return end offset or -1 on invalid scale/length/capacity without changing destination or scratch. No rounding.
effect(mmap) fn k_put_i64_scaled_exact(buf:int,off:int,cap:int,v:int,scale:int,scr:int)->int =
  scale<0||scale>18||off<0||cap<0 ? -1 :
  let digits=k_scaled_i64_digits(v) in let neg=v<0 ? 1:0 in
  let padded=digits>scale ? digits : scale+1 in
  let count=padded+neg+(scale>0 ? 1:0) in
  cap<count||off>9223372036854775807-count ? -1 :
  scale==0 ? k_put_i64(buf,off,v,scr) :
  let e=k_put_i64(scr+32,0,v,scr) in
  let dst=buf+off+(e&0) in
  let a=neg==1 ? ksb(dst,0,45) : 0 in
  let b=ksb(dst,neg+padded-scale,46) in
  let c=iterate(k_scaled_i64_copy,padded,dst+neg+((a+b)&0),scr+32+neg,padded-digits,padded-scale,scale) in
  off+count+(c&0);

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---
/// Arena bump-allocator memory: sb init. params: (sb:int, buf:int, cap:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] sb init. Params: (sb, buf, cap). Returns: int (negative/non-zero signals contract error).
fn sb_init(sb:int, buf:int, cap:int) -> int =
  let _0 = k_put_u64_le(sb, 0, buf) in
  let _1 = k_put_u64_le(sb, 8, 0) in
  let _2 = k_put_u64_le(sb, 16, cap) in
  sb + ((_0 + _1 + _2) & 0);

/// Return backing buffer pointer of string builder.
effect(mmap) fn sb_ptr(sb:int) -> int = k_get_u64_le(sb, 0);
/// Return current byte length of string builder.
effect(mmap) fn sb_len(sb:int) -> int = k_get_u64_le(sb, 8);
/// Return total byte capacity of string builder.
effect(mmap) fn sb_cap(sb:int) -> int = k_get_u64_le(sb, 16);

/// Arena bump-allocator memory: sb push byte. params: (sb:int, c:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] sb push byte. Params: (sb, c). Returns: int (negative/non-zero signals contract error).
fn sb_push_byte(sb:int, c:int) -> int =
  let ln = sb_len(sb) in
  ln >= sb_cap(sb) ? (0 - 1) :
  let _w = ksb(sb_ptr(sb), ln, c) in
  k_put_u64_le(sb, 8, ln + 1 + (_w & 0));

/// Arena bump-allocator memory: sb push slice. params: (sb:int, ptr:int, n:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] sb push slice. Params: (sb, ptr, n). Returns: int (negative/non-zero signals contract error).
fn sb_push_slice(sb:int, ptr:int, n:int) -> int =
  let ln = sb_len(sb) in
  ln + n > sb_cap(sb) ? (0 - 1) :
  let _c = k_memcpy(sb_ptr(sb), ln, ptr, 0, n) in
  k_put_u64_le(sb, 8, ln + n + (_c & 0));

/// Append complete readable C string of length<=4096 (NUL excluded); return 0 or -1 with builder unchanged if too long or no room.
effect(mmap) fn sb_push_cstr(sb:int, src:int, scr:int) -> int =
  let n = k_cstr_len(src, 0, 4097, scr) in
  n > 4096 ? (0 - 1) : sb_push_slice(sb, src, n);

/// Internal power-of-ten step; sb_push_i64 calls it at most 18 times starting at one.
fn sb_i64_fit_pow10_step(power:int, i:int) -> int = power * 10;

/// Caller provides a valid StrBuf and disjoint caller-owned 32-byte scratch.
/// Append signed decimal ASCII when it fits, excluding NUL; return 0 or -1 without mutation on insufficient room.
effect(mmap) fn sb_push_i64(sb:int, v:int, scr:int) -> int =
  let ln = sb_len(sb) in
  let cap = sb_cap(sb) in
  (ln < 0 || cap < ln) ? (0 - 1) :
  let digits = cap - ln - (v < 0 ? 1 : 0) in
  digits < 1 ? (0 - 1) :
  let limit = digits >= 19 ? 0 : iterate(sb_i64_fit_pow10_step, digits, 1) in
  (digits < 19 && (v < 0 ? v <= (0 - limit) : v >= limit)) ? (0 - 1) :
  let e = k_put_i64(sb_ptr(sb), ln, v, scr) in
  k_put_u64_le(sb, 8, e);

/// Legacy best-effort termination of a valid caller-owned StrBuf.
/// Writes NUL if len<cap and always returns backing pointer, even when full; no NUL guarantee on exact fit.
effect(mmap) fn sb_finish_cstr(sb:int) -> int =
  let ln = sb_len(sb) in
  let _z = ln < sb_cap(sb) ? ksb(sb_ptr(sb), ln, 0) : 0 in
  sb_ptr(sb) + (_z & 0);

/// Checked terminator for valid caller-owned StrBuf (0<=len<=cap, fully backed); returns backing pointer only if len<cap.
/// Writes NUL exactly at len, preserves prefix and metadata (including embedded NULs); full returns 0 without writes.
effect(mmap) fn sb_finish_cstr_checked_v1(sb:int)->int =
  let ln=sb_len(sb) in
  ln>=sb_cap(sb) ? 0 :
  let ptr=sb_ptr(sb) in let z=ksb(ptr,ln,0) in ptr+(z&0);

// --- write_all_fd ---
/// Arena bump-allocator memory: k write all s. params: (buf:int, i:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(write,mmap)
/// [arena] k write all s. Params: (buf, i, scr). Returns: int (negative/non-zero signals contract error).
fn k_write_all_s(buf:int, i:int, scr:int) -> int =
  let err = k_get_u32_le(scr, 8) in
  let rem = k_get_u32_le(scr, 4) in
  let _u = err != 0 || rem == 0 ? 0 :
    let w = k_fx_write(k_get_u32_le(scr, 12), buf + k_get_u32_le(scr, 0), rem) in
    w <= 0 ? k_put_u32_le(scr, 8, 1) :
    let _o = k_put_u32_le(scr, 0, k_get_u32_le(scr, 0) + w) in
    k_put_u32_le(scr, 4, rem - w + (_o & 0)) in
  buf + (_u & 0);

/// Arena bump-allocator memory: k write all fd. params: (fd:int, buf:int, off:int, n:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(write,mmap)
/// [arena] k write all fd. Params: (fd, buf, off, n, scr). Returns: int (negative/non-zero signals contract error).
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

/// Arena bump-allocator memory: k print buf. params: (buf:int, len:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(write,mmap)
/// [arena] k print buf. Params: (buf, len, scr). Returns: int (negative/non-zero signals contract error).
fn k_print_buf(buf:int, len:int, scr:int) -> int = k_write_all_fd(1, buf, 0, len, scr);

// --- Ergonomic ASCII & path builders (zero-libc) ---
/// Arena bump-allocator memory: k p2. params: (b:int, o:int, c0:int, c1:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k p2. Params: (b, o, c0, c1). Returns: int (negative/non-zero signals contract error).
fn k_p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = ksb(b, o, c0) in
  let _1 = ksb(b, o + 1, c1) in
  o + 2 + ((_0 + _1) & 0);

/// Arena bump-allocator memory: k p4. params: (b:int, o:int, c0:int, c1:int, c2:int, c3:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k p4. Params: (b, o, c0, c1, c2, c3). Returns: int (negative/non-zero signals contract error).
fn k_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  k_p2(b, k_p2(b, o, c0, c1), c2, c3);

/// Arena bump-allocator memory: k p8. params: (b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k p8. Params: (b, o, c0, c1, c2, c3, c4, c5, c6, c7). Returns: int (negative/non-zero signals contract error).
fn k_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  k_p4(b, k_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

/// Arena bump-allocator memory: k pz. params: (b:int, o:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k pz. Params: (b, o). Returns: int (negative/non-zero signals contract error).
fn k_pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

/// Arena bump-allocator memory: k path join. params: (dst:int, dir:int, suf:int, scr:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] k path join. Params: (dst, dir, suf, scr). Returns: int (negative/non-zero signals contract error).
fn k_path_join(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---
/// Arena bump-allocator memory: arena remaining. params: (a:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] arena remaining. Params: (a). Returns: int (negative/non-zero signals contract error).
fn arena_remaining(a:int) -> int =
  a <= 0 ? 0 :
  let cap = k_get_u64_le(a, 0) in
  let cur = k_get_u64_le(a, 8) in
  cur >= cap ? 0 : (cap - cur);

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
/// Arena bump-allocator memory: arena alloc slice. params: (a:int, out_hdr:int, sz:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(mmap)
/// [arena] arena alloc slice. Params: (a, out_hdr, sz). Returns: int (negative/non-zero signals contract error).
fn arena_alloc_slice(a:int, out_hdr:int, sz:int) -> int =
  (out_hdr <= 0 || sz <= 0) ? 401 :
  (a <= 0) ? 402 :
  let p = arena_alloc(a, sz) in
  p <= 0 ? 402 :
  let _w = slice_make(out_hdr, p, sz) in
  (_w & 0);

/// Iterative sys_write step using a 24-byte ctx {fd:u32@0, off:u32@4, buf:u64@8, total:u32@16}.
effect(mmap, write)
/// Writes one chunk into fd during ctx write loop.
fn k_ctx_write_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  (acc < 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_write(fd, buf + off, total - off) in
  (n <= 0 || n > total - off) ? (0 - 1) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

/// Iterative sys_read step using a 24-byte ctx {fd:u32@0, off:u32@4, buf:u64@8, total:u32@16, eof:u32@20}.
effect(mmap, read)
/// Reads one chunk from fd during ctx read loop.
fn k_ctx_read_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  let eof = k_get_u32_le(ctx, 20) in
  (eof != 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_read(fd, buf + off, total - off) in
  n <= 0 ?
    let _ef = k_put_u32_le(ctx, 20, 1) in
    acc + (_ef & 0) :
  n > total - off ?
    let _ef = k_put_u32_le(ctx, 20, 1) in
    acc + (_ef & 0) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

/// Writes len bytes from buf to fd using 24-byte scratch ctx and k_ctx_write_step (up to 16 iterations).
effect(mmap, write)
/// Writes full buffer len bytes to fd using ctx scratch.
fn k_ctx_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(k_ctx_write_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Reads up to len bytes from fd into buf using 24-byte scratch ctx and k_ctx_read_step (up to 16 iterations).
effect(mmap, read)
/// Reads exact buffer len bytes from fd using ctx scratch.
fn k_ctx_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(k_ctx_read_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

/// Opens a 127.0.0.1 ephemeral TCP listener socket, stores fd in fd_slot, updates addr_ptr/alen_ptr via getsockname. Returns 1 on success, 0 on error.
effect(mmap, net_tcp)
/// Opens and binds a loopback TCP server socket.
fn k_tcp_srv_open_lo(addr_ptr:int, alen_ptr:int, fd_slot:int) -> int =
  let _z0 = k_put_u64_le(addr_ptr, 0, 0) in
  let _z1 = k_put_u64_le(addr_ptr, 8, 0) in
  let _f0 = ksb(addr_ptr, 0, 2) in
  let _a0 = ksb(addr_ptr, 4, 127) in
  let _a3 = ksb(addr_ptr, 7, 1) in
  let _al = k_put_u32_le(alen_ptr, 0, 16) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, addr_ptr, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let rg = rl == 0 ? sys_getsockname(srv, addr_ptr, alen_ptr) : (0 - 1) in
  let _s0 = k_put_u32_le(fd_slot, 0, srv) in
  (rg == 0 ? 1 : 0) + ((_z0 + _z1 + _f0 + _a0 + _a3 + _al + _s0) & 0);

/// Connects TCP to addr_ptr, sends 24-byte request from cbuf, reads 20-byte response into cbuf+64, copies 5 u32 words to out_ptr. Returns word 0 (or 999 on short read).
effect(mmap, net_tcp, write, read, close)
/// Sends a 24-byte TCP RPC request and reads a 20-byte response.
fn k_tcp_rpc_send_24_20(addr_ptr:int, cbuf:int, out_ptr:int, ioctx:int) -> int =
  let cli = sys_socket(2, 1, 0) in
  let rc = cli >= 0 ? sys_connect(cli, addr_ptr, 16) : (0 - 1) in
  let rsp = cbuf + 64 in
  let wn = rc == 0 ? k_ctx_write_all(cli, cbuf, 24, ioctx) : 0 in
  let rn = wn == 24 ? k_ctx_read_exact(cli, rsp, 20, ioctx) : 0 in
  let _cc = cli >= 0 ? sys_close(cli) : 0 in
  let _o0 = k_put_u32_le(out_ptr, 0, rn == 20 ? k_get_u32_le(rsp, 0) : 999) in
  let _o1 = k_put_u32_le(out_ptr, 4, rn == 20 ? k_get_u32_le(rsp, 4) : 0) in
  let _o2 = k_put_u32_le(out_ptr, 8, rn == 20 ? k_get_u32_le(rsp, 8) : 0) in
  let _o3 = k_put_u32_le(out_ptr, 12, rn == 20 ? k_get_u32_le(rsp, 12) : 0) in
  let _o4 = k_put_u32_le(out_ptr, 16, rn == 20 ? k_get_u32_le(rsp, 16) : 0) in
  k_get_u32_le(out_ptr, 0) + ((_cc + _o0 + _o1 + _o2 + _o3 + _o4) & 0);

/// Copy one CLI argv pointer (index i+1) into argv[(i+4)*8] for iterate().
effect(mmap)
/// Copies one argument byte in the k_copy_arg loop.
fn k_copy_arg_step(acc:int, i:int, st:int) -> int =
  let argc = k_get_u64_le(st, 0) in
  let argv = k_get_u64_le(st, 8) in
  let ai = i + 1 in
  ai >= argc ? acc :
  let p = cli_argv_ptr(ai) in
  let u = k_put_u64_le(argv, (i + 4) * 8, p) in
  acc + 1 + u * 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Execute target tool from initialized 64 KiB CLI pool buffer.
fn k_exec_pool_main(argc:int, pool:int) -> int =
  let argv = pool + 32768 in
  let envp = pool + 33792 in
  let st = pool + 34816 in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 10) + k_put_u64_le(argv, 16, pool + 101) + k_put_u64_le(argv, 24, pool + 13) in
  let us = k_put_u64_le(st, 0, argc) + k_put_u64_le(st, 8, argv) in
  let ncopied = iterate(k_copy_arg_step, 16 + (ua + us) * 0, 0, st) in
  let un = k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 15) + k_put_u64_le(envp, 8, pool + 81) + k_put_u64_le(envp, 16, pool + 92) + k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);

/// Substring search step using k_get_u64_le / k_put_u64_le state st.
effect(mmap) fn k_find_sub_step(acc:int, i:int, st:int) -> int =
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

/// Buffered read-all step (8192-byte chunks) using k_get_u64_le / k_put_u64_le state st.
effect(fs_ro, mmap) fn k_read_all_8k_step(acc:int, i:int, st:int) -> int =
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
  n > chunk ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

/// Scans one byte of /proc/self/environ buffer for matching KEY= entry.
effect(mmap) fn k_scan_env_entry_step(acc:int, k:int, b:int) -> int =
  let st = acc / 1048576 in
  let pos = acc % 1048576 in
  (st == 1 || st == 3) ? acc :
  let elen = k_get_u32_le(b, 12) in
  let klen = k_get_u32_le(b, 16) in
  pos >= elen ? (3145728 + pos) :
  st == 2 ? (
    buf_byte(b, 16384 + pos) == 0 ? (pos + 1) : (2097152 + pos + 1)
  ) : (
    let ok_fit = (pos + klen <= elen) ? 1 : 0 in
    let matched = (ok_fit == 1 && buf_eq_slice(b, 16384 + pos, 82100, klen) == 1) ? 1 : 0 in
    matched == 1 ? (1048576 + pos + klen) :
    buf_byte(b, 16384 + pos) == 0 ? (pos + 1) : (2097152 + pos + 1)
  );

/// [arena] Shared byte-slice search iterate step (ctx@0=hay, 8=needle, 16=hlen, 20=nlen, 32=scratch).
fn k_find_step(acc:int, i:int, ctx:int) -> int =
  acc != 0 ? acc :
  let hlen = k_get_u32_le(ctx, 16) in
  let nlen = k_get_u32_le(ctx, 20) in
  i + nlen > hlen ? 0 :
  k_memeq(k_get_u64_le(ctx, 0), i, k_get_u64_le(ctx, 8), 0, nlen, ctx + 32);

/// [arena] Shared byte-slice substring containment check using k_find_step.
fn k_bytes_contains(hay:int, hlen:int, needle:int, nlen:int, scr:int) -> int =
  hlen < nlen ? 0 :
  let _0 = k_put_u64_le(scr, 0, hay) in
  let _1 = k_put_u64_le(scr, 8, needle) in
  let _2 = k_put_u32_le(scr, 16, hlen) in
  let _3 = k_put_u32_le(scr, 20, nlen) in
  let lim = hlen - nlen + 1 in
  iterate(k_find_step, lim, 0, scr + ((_0 + _1 + _2 + _3) & 0));

/// [arena] Compares byte i at offsets k_get_u32_le(b,0) and k_get_u32_le(b,4).
effect(mmap) fn k_cmp_buf_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let o1 = k_get_u32_le(b, 0) in
  let o2 = k_get_u32_le(b, 4) in
  buf_byte(b, o1 + i) == buf_byte(b, o2 + i) ? 1 : 0;
