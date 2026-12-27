import "std/arena.gs"
import "std/slice.gs"

// std/arena.gs — std/kit Layer 2 core: syscalls, bump allocator, Slice{ptr,len}, StrBuf.
// Pure-GS zero-libc; uses iterate(step_fn, count, init_acc, ctx) where step_fn(acc, i, ctx) -> acc.
// Avoids colliding with shared_sha256_pure.gs helpers (rd_u*_le, s256_*).



effect(mmap)
/// Writes a little-endian 32-bit unsigned integer into buffer b at offset off.
fn w29_symstore_b_k_put_u32_le(b:int, o:int, v:int) -> int =
  bslice_put_u32_le(b, o, v) & 0;

effect(mmap)
/// Reads a little-endian 32-bit unsigned integer from buffer b at offset off.
fn w29_symstore_b_k_get_u32_le(b:int, o:int) -> int =
  bslice_get_u32_le(b, o);

effect(mmap)
/// Writes a little-endian 64-bit unsigned integer into buffer b at offset off.
fn w29_symstore_b_k_put_u64_le(b:int, o:int, v:int) -> int =
  bslice_put_u64_le(b, o, v) & 0;

effect(mmap)
/// Reads a little-endian 64-bit unsigned integer from buffer b at offset off.
fn w29_symstore_b_k_get_u64_le(b:int, o:int) -> int =
  bslice_get_u64_le(b, o);

// --- Bump allocator (header 32 B: a+0=cap, a+8=cur, a+16=alloc_count, a+24=hwm) ---
effect(mmap)
/// Initializes a linear bump-allocator arena descriptor in buffer b.
fn w29_symstore_b_arena_init(base:int, cap:int) -> int =
  let _0 = w29_symstore_b_k_put_u64_le(base, 0, cap) in
  let _1 = w29_symstore_b_k_put_u64_le(base, 8, 32) in
  let _2 = w29_symstore_b_k_put_u64_le(base, 16, 0) in
  let _3 = w29_symstore_b_k_put_u64_le(base, 24, 32) in
  base + ((_0 + _1 + _2 + _3) & 0);


effect(mmap)
/// Allocates an aligned byte range from the arena and returns its offset.
fn w29_symstore_b_arena_alloc(a:int, sz:int) -> int =
  a <= 0 || sz <= 0 ? 0 :
  let cap = w29_symstore_b_k_get_u64_le(a, 0) in
  let cur = w29_symstore_b_k_get_u64_le(a, 8) in
  let aligned = (sz + 7) & (0 - 8) in
  let next = cur + aligned in
  next > cap || next < cur ? 0 :
  let _u = w29_symstore_b_k_put_u64_le(a, 8, next) in
  let cnt = w29_symstore_b_k_get_u64_le(a, 16) in
  let _c = w29_symstore_b_k_put_u64_le(a, 16, cnt + 1 + (_u & 0)) in
  let hwm = w29_symstore_b_k_get_u64_le(a, 24) in
  let _h = next > hwm ? w29_symstore_b_k_put_u64_le(a, 24, next + (_c & 0)) : (_c & 0) in
  a + cur + (_h & 0);

effect(mmap)
/// Resets the arena bump cursor back to zero.
fn w29_symstore_b_arena_reset(a:int) -> int = a <= 0 ? 0 : w29_symstore_b_k_put_u64_le(a, 8, 32);

effect(mmap)
/// Copies bytes into the arena and returns the allocated slice offset.
fn w29_symstore_b_arena_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : n + w29_symstore_b_k_memcpy(dst, 0, src, 0, n);

// --- Slice{ptr, len} (16 B: s+0=ptr, s+8=len) ---
effect(mmap)
/// Packs pointer offset and length into a slice descriptor handle.
fn w29_symstore_b_slice_make(out:int, ptr:int, len:int) -> int =
  let _0 = w29_symstore_b_k_put_u64_le(out, 0, ptr) in
  let _1 = w29_symstore_b_k_put_u64_le(out, 8, len) in
  out + ((_0 + _1) & 0);


// --- Memory / string iterate(step_fn, count, acc, ctx) helpers ---
effect(mmap)
/// Fills n bytes of buffer b starting at off with byte value v.
fn w29_symstore_b_k_memset(dst:int, off:int, val:int, n:int) -> int =
  n <= 0 ? 0 : (bslice_fill_n(dst, off, n, val) & 0);

effect(mmap)
/// Copies n bytes from src to dst inside buffer b.
fn w29_symstore_b_k_memcpy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (bslice_copy_n(dst, doff, src, soff, n) & 0);

effect(mmap)
/// Returns 1 if two n-byte buffer ranges are byte-for-byte equal.
fn w29_symstore_b_k_memeq(a:int, aoff:int, b:int, boff:int, n:int, scr:int) -> int =
  n <= 0 ? 1 : (bslice_cmp_n(a, aoff, b, boff, n) == 0 ? 1 : 0);

effect(mmap)
/// Returns 1 if two slice descriptors contain identical byte sequences.
fn w29_symstore_b_slice_eq(a:int, b:int, scr:int) -> int =
  let la = slice_len(a) in
  la != slice_len(b) ? 0 :
  w29_symstore_b_k_memeq(slice_ptr(a), 0, slice_ptr(b), 0, la, scr);

effect(mmap)
/// Returns byte length of a NUL-terminated string up to cap.
fn w29_symstore_b_k_cstr_len(buf:int, off:int, maxn:int, scr:int) -> int =
  maxn <= 0 ? 0 : bslice_cstr_len(buf + off, maxn);

effect(mmap)
/// Returns 1 if two NUL-terminated strings match identically.
fn w29_symstore_b_k_cstr_eq(a:int, aoff:int, b:int, boff:int, maxn:int, scr:int) -> int =
  maxn <= 0 ? 0 : bslice_cstr_eq(a + aoff, b + boff, maxn);

effect(mmap)
/// Writes a NUL-terminated string into buffer b at offset off.
fn w29_symstore_b_k_put_cstr(dst:int, off:int, src:int, soff:int, scr:int) -> int =
  k_put_cstr(dst, off, src, soff, scr);

effect(mmap)
/// Formats signed 64-bit integer v as decimal ASCII into buffer b.
fn w29_symstore_b_k_put_i64(buf:int, off:int, v:int, scr:int) -> int =
  k_put_i64(buf, off, v, scr);

// Parse signed integer at buf+off. scr (32 B): scr+0=acc(u64), scr+8=ok(u32), scr+12=done(u32)
effect(mmap)
/// Parses a signed decimal 64-bit integer from buffer slice.
fn w29_symstore_b_k_parse_i64(buf:int, off:int, maxn:int, scr:int) -> int =
  k_parse_i64(buf, off, maxn, scr);

// --- StrBuf (24 B header: sb+0=buf_ptr, sb+8=len, sb+16=cap) ---
effect(mmap)
/// Initializes a bounded string builder descriptor inside the arena.
fn w29_symstore_b_sb_init(sb:int, buf:int, cap:int) -> int =
  let _0 = w29_symstore_b_k_put_u64_le(sb, 0, buf) in
  let _1 = w29_symstore_b_k_put_u64_le(sb, 8, 0) in
  let _2 = w29_symstore_b_k_put_u64_le(sb, 16, cap) in
  sb + ((_0 + _1 + _2) & 0);


effect(mmap)
/// Appends one byte to the string builder if capacity allows.
fn w29_symstore_b_sb_push_byte(sb:int, c:int) -> int =
  let ln = sb_len(sb) in
  ln >= sb_cap(sb) ? (0 - 1) :
  let _w = ksb(sb_ptr(sb), ln, c) in
  w29_symstore_b_k_put_u64_le(sb, 8, ln + 1 + (_w & 0));

effect(mmap)
/// Appends a byte slice to the string builder if capacity allows.
fn w29_symstore_b_sb_push_slice(sb:int, ptr:int, n:int) -> int =
  let ln = sb_len(sb) in
  ln + n > sb_cap(sb) ? (0 - 1) :
  let _c = w29_symstore_b_k_memcpy(sb_ptr(sb), ln, ptr, 0, n) in
  w29_symstore_b_k_put_u64_le(sb, 8, ln + n + (_c & 0));

effect(mmap)
/// Appends a NUL-terminated C string to the string builder.
fn w29_symstore_b_sb_push_cstr(sb:int, src:int, scr:int) -> int =
  let n = w29_symstore_b_k_cstr_len(src, 0, 4096, scr) in
  w29_symstore_b_sb_push_slice(sb, src, n);

effect(mmap)
/// Formats and appends a signed 64-bit integer to the string builder.
fn w29_symstore_b_sb_push_i64(sb:int, v:int, scr:int) -> int =
  let ln = sb_len(sb) in
  ln + 24 > sb_cap(sb) ? (0 - 1) :
  let e = w29_symstore_b_k_put_i64(sb_ptr(sb), ln, v, scr) in
  w29_symstore_b_k_put_u64_le(sb, 8, e);

effect(mmap)

// --- write_all_fd ---
effect(write,mmap)
/// Performs one write syscall iteration to drain remaining bytes to fd.
fn w29_symstore_b_k_write_all_s(buf:int, i:int, scr:int) -> int =
  let err = w29_symstore_b_k_get_u32_le(scr, 8) in
  let rem = w29_symstore_b_k_get_u32_le(scr, 4) in
  let _u = err != 0 || rem == 0 ? 0 :
    let w = k_fx_write(w29_symstore_b_k_get_u32_le(scr, 12), buf + w29_symstore_b_k_get_u32_le(scr, 0), rem) in
    w <= 0 ? w29_symstore_b_k_put_u32_le(scr, 8, 1) :
    let _o = w29_symstore_b_k_put_u32_le(scr, 0, w29_symstore_b_k_get_u32_le(scr, 0) + w) in
    w29_symstore_b_k_put_u32_le(scr, 4, rem - w + (_o & 0)) in
  buf + (_u & 0);

effect(write,mmap)
/// Writes all n bytes from buffer ptr to file descriptor fd.
fn w29_symstore_b_k_write_all_fd(fd:int, buf:int, off:int, n:int, scr:int) -> int =
  n <= 0 ? 0 :
  let _0 = w29_symstore_b_k_put_u32_le(scr, 0, off) in
  let _1 = w29_symstore_b_k_put_u32_le(scr, 4, n) in
  let _2 = w29_symstore_b_k_put_u32_le(scr, 8, 0) in
  let _3 = w29_symstore_b_k_put_u32_le(scr, 12, fd) in
  let _it = iterate(w29_symstore_b_k_write_all_s, 64, buf, scr + ((_0 + _1 + _2 + _3) & 0)) in
  let err = w29_symstore_b_k_get_u32_le(scr, 8 + (_it & 0)) in
  let rem = w29_symstore_b_k_get_u32_le(scr, 4 + (_it & 0)) in
  err == 0 && rem == 0 ? 0 : (0 - 1);

effect(write,mmap)
/// Writes n bytes from buffer ptr to stdout.
fn w29_symstore_b_k_print_buf(buf:int, len:int, scr:int) -> int = w29_symstore_b_k_write_all_fd(1, buf, 0, len, scr);

// --- Ergonomic ASCII & path builders (zero-libc) ---
effect(mmap)

effect(mmap)
/// Appends 4 literal ASCII bytes to the staging buffer.
fn w29_symstore_b_k_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  k_p2(b, k_p2(b, o, c0, c1), c2, c3);

effect(mmap)
/// Appends 8 literal ASCII bytes to the staging buffer.
fn w29_symstore_b_k_p8(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  w29_symstore_b_k_p4(b, w29_symstore_b_k_p4(b, o, c0, c1, c2, c3), c4, c5, c6, c7);

effect(mmap)
/// Appends a terminating NUL byte to the staging buffer.
fn w29_symstore_b_k_pz(b:int, o:int) -> int =
  let _0 = ksb(b, o, 0) in
  o + 1 + (_0 & 0);

effect(mmap)
/// Joins two path segments with '/' into the destination buffer.
fn w29_symstore_b_k_path_join(dst:int, dir:int, suf:int, scr:int) -> int =
  let o1 = w29_symstore_b_k_put_cstr(dst, 0, dir, 0, scr) in
  let _s = ksb(dst, o1, 47) in
  let o2 = w29_symstore_b_k_put_cstr(dst + (_s & 0), o1 + 1, suf, 0, scr) in
  let _z = ksb(dst, o2, 0) in
  o2 + (_z & 0);

// --- Mission 4.1: safe ByteSlice allocation & remaining-capacity helpers ---
effect(mmap)
/// Returns remaining free bytes available in the arena.
fn w29_symstore_b_arena_remaining(a:int) -> int =
  a <= 0 ? 0 :
  let cap = w29_symstore_b_k_get_u64_le(a, 0) in
  let cur = w29_symstore_b_k_get_u64_le(a, 8) in
  cur >= cap ? 0 : (cap - cur);

// Allocates sz bytes from arena a and writes {ptr, sz} into out_hdr (16 B).
// Returns 0 on OK, 401 on invalid sz/out_hdr, 402 on invalid arena or OOM.
effect(mmap)
/// Allocates a slice descriptor backed by n arena bytes.
fn w29_symstore_b_arena_alloc_slice(a:int, out_hdr:int, sz:int) -> int =
  (out_hdr <= 0 || sz <= 0) ? 401 :
  (a <= 0) ? 402 :
  let p = w29_symstore_b_arena_alloc(a, sz) in
  p <= 0 ? 402 :
  let _w = w29_symstore_b_slice_make(out_hdr, p, sz) in
  (_w & 0);
// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
/// Advance substring search state over haystack buffer by one position.
effect(mmap) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = w29_symstore_b_k_get_u64_le(st, 0) in
  let hlen = w29_symstore_b_k_get_u64_le(st, 8) in
  let ndl = w29_symstore_b_k_get_u64_le(st, 16) in
  let nlen = w29_symstore_b_k_get_u64_le(st, 24) in
  let off = w29_symstore_b_k_get_u64_le(st, 32) in
  let pos = w29_symstore_b_k_get_u64_le(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = w29_symstore_b_k_put_u64_le(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = w29_symstore_b_k_put_u64_le(st, 32, 0) + w29_symstore_b_k_put_u64_le(st, 40, pos + 1) in
    acc + u * 0
  );

/// Search haystack hay[0..hlen] for needle ndl[0..nlen] and return match offset or -1.
effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = w29_symstore_b_k_put_u64_le(st, 0, hay) + w29_symstore_b_k_put_u64_le(st, 8, hlen) + w29_symstore_b_k_put_u64_le(st, 16, ndl) + w29_symstore_b_k_put_u64_le(st, 24, nlen) + w29_symstore_b_k_put_u64_le(st, 32, 0) + w29_symstore_b_k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

/// Write a NUL-terminated C string s to file descriptor fd.
effect(fs_rw, mem) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

/// Read one chunk from file descriptor into destination buffer step-by-step.
effect(fs_ro, mmap) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = w29_symstore_b_k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = w29_symstore_b_k_get_u64_le(st, 8) in
  let dst = w29_symstore_b_k_get_u64_le(st, 16) in
  let cap = w29_symstore_b_k_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = w29_symstore_b_k_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = w29_symstore_b_k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

/// Read all available bytes from fd into dst up to cap bytes using state buffer st.
effect(mmap) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = w29_symstore_b_k_put_u64_le(st, 0, 0) + w29_symstore_b_k_put_u64_le(st, 8, fd) + w29_symstore_b_k_put_u64_le(st, 16, dst) + w29_symstore_b_k_put_u64_le(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

/// Execute the configured verification command context and capture its exit status and output.
effect(proc, fs_ro, mmap) fn run_ctx(ctx:int) -> int =
  let st = w29_symstore_b_k_get_u64_le(ctx, 8) in
  let pfd = w29_symstore_b_k_get_u64_le(ctx, 16) in
  let wstat = w29_symstore_b_k_get_u64_le(ctx, 24) in
  let argv = w29_symstore_b_k_get_u64_le(ctx, 32) in
  let envp = w29_symstore_b_k_get_u64_le(ctx, 40) in
  let out_b = w29_symstore_b_k_get_u64_le(ctx, 48) in
  let out_cap = w29_symstore_b_k_get_u64_le(ctx, 56) in
  let argv0 = w29_symstore_b_k_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = w29_symstore_b_k_get_u32_le(pfd + r0 * 0, 0) in
  let pw = w29_symstore_b_k_get_u32_le(pfd + r0 * 0, 4) in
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
    let raw_st = w29_symstore_b_k_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = w29_symstore_b_k_put_u64_le(ctx, 96, n) + w29_symstore_b_k_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

/// Emit error message msg to stderr and return failure exit code rc.
effect(fs_rw, mem) fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

/// Return 1 if captured output in ctx contains token tok of length tlen.
effect(mmap) fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(w29_symstore_b_k_get_u64_le(ctx, 48), w29_symstore_b_k_get_u64_le(ctx, 96), tok, tlen, w29_symstore_b_k_get_u64_le(ctx, 8) + 64);

/// Execute verification command cmd under the runner context ctx.
effect(fs_ro, proc, mmap) fn run_sh(ctx:int, cmd:int) -> int =
  let pool = w29_symstore_b_k_get_u64_le(ctx, 0) in
  let argv = w29_symstore_b_k_get_u64_le(ctx, 32) in
  let ua = w29_symstore_b_k_put_u64_le(argv, 0, pool + 0) + w29_symstore_b_k_put_u64_le(argv, 8, pool + 10) + w29_symstore_b_k_put_u64_le(argv, 16, cmd) + w29_symstore_b_k_put_u64_le(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
/// Populate embedded constant pool chunk init_w_0 at bytes 0..64 of buffer p.
effect(mmap) fn init_w_0(p:int) -> int = (buf_set_u64(p, 0, 8314034342958031407) & 0) + (buf_set_u64(p, 8, 6071221735266254952) & 0) + (buf_set_u64(p, 16, 7795575320214453576) & 0) + (buf_set_u64(p, 24, 7593758569219056495) & 0) + (buf_set_u64(p, 32, 7795575320214452846) & 0) + (buf_set_u64(p, 40, 7955998172547998575) & 0) + (buf_set_u64(p, 48, 7094066006648500026) & 0) + (buf_set_u64(p, 56, 3418922014268354153) & 0);
/// Populate embedded constant pool chunk init_w_1 at bytes 64..128 of buffer p.
effect(mmap) fn init_w_1(p:int) -> int = (buf_set_u64(p, 64, 7593758568381049186) & 0) + (buf_set_u64(p, 72, 8286744713259596398) & 0) + (buf_set_u64(p, 80, 7311066423485297765) & 0) + (buf_set_u64(p, 88, 8387236369871038834) & 0) + (buf_set_u64(p, 96, 5927672838934048032) & 0) + (buf_set_u64(p, 104, 4418674742409842761) & 0) + (buf_set_u64(p, 112, 8246143103488175906) & 0) + (buf_set_u64(p, 120, 7435288453532969583) & 0);
/// Populate embedded constant pool chunk init_w_2 at bytes 128..192 of buffer p.
effect(mmap) fn init_w_2(p:int) -> int = (buf_set_u64(p, 128, 8299964120307019123) & 0) + (buf_set_u64(p, 136, 730273033526800995) & 0) + (buf_set_u64(p, 144, 5929345560637034322) & 0) + (buf_set_u64(p, 152, 8083810090084147773) & 0) + (buf_set_u64(p, 160, 3419204512356396914) & 0) + (buf_set_u64(p, 168, 2478497599505396583) & 0) + (buf_set_u64(p, 176, 5918893457056809738) & 0) + (buf_set_u64(p, 184, 3409868425878851407) & 0);
/// Populate embedded constant pool chunk init_w_3 at bytes 192..256 of buffer p.
effect(mmap) fn init_w_3(p:int) -> int = (buf_set_u64(p, 192, 8315667409749897076) & 0) + (buf_set_u64(p, 200, 3273113497725661997) & 0) + (buf_set_u64(p, 208, 8315667349721019507) & 0) + (buf_set_u64(p, 216, 8245937481845404511) & 0) + (buf_set_u64(p, 224, 7810700201834012517) & 0) + (buf_set_u64(p, 232, 4996261454291804774) & 0) + (buf_set_u64(p, 240, 6075161636558224722) & 0) + (buf_set_u64(p, 248, 7810775775825183839) & 0);
/// Populate embedded constant pool chunk init_w_4 at bytes 256..320 of buffer p.
effect(mmap) fn init_w_4(p:int) -> int = (buf_set_u64(p, 256, 8462313678005299302) & 0) + (buf_set_u64(p, 264, 7593684094398850418) & 0) + (buf_set_u64(p, 272, 7598245882448260974) & 0) + (buf_set_u64(p, 280, 7290821404490098038) & 0) + (buf_set_u64(p, 288, 5282231212090484332) & 0) + (buf_set_u64(p, 296, 5918893457074767174) & 0) + (buf_set_u64(p, 304, 3409868425878851407) & 0) + (buf_set_u64(p, 312, 7597116742995047539) & 0);
/// Populate embedded constant pool chunk init_w_5 at bytes 320..384 of buffer p.
effect(mmap) fn init_w_5(p:int) -> int = (buf_set_u64(p, 320, 8535293461668259174) & 0) + (buf_set_u64(p, 328, 6864695609866193442) & 0) + (buf_set_u64(p, 336, 5927672949208074323) & 0) + (buf_set_u64(p, 344, 3409868425878851657) & 0) + (buf_set_u64(p, 352, 7236274654156780391) & 0) + (buf_set_u64(p, 360, 3251699030046569262) & 0) + (buf_set_u64(p, 368, 2473392376981364856) & 0) + (buf_set_u64(p, 376, 2340500150379633952) & 0);
/// Populate embedded constant pool chunk init_w_6 at bytes 384..448 of buffer p.
effect(mmap) fn init_w_6(p:int) -> int = (buf_set_u64(p, 384, 6000802551197885285) & 0) + (buf_set_u64(p, 392, 5931051951026951007) & 0) + (buf_set_u64(p, 400, 4414737412576665413) & 0) + (buf_set_u64(p, 408, 8316298172402581830) & 0) + (buf_set_u64(p, 416, 8314035648510978419) & 0) + (buf_set_u64(p, 424, 4476615770578822205) & 0) + (buf_set_u64(p, 432, 8388368156682039846) & 0) + (buf_set_u64(p, 440, 2331468764622303520) & 0);
/// Populate embedded constant pool chunk init_w_7 at bytes 448..512 of buffer p.
effect(mmap) fn init_w_7(p:int) -> int = (buf_set_u64(p, 448, 5283360234841077805) & 0) + (buf_set_u64(p, 456, 8944251252553958742) & 0) + (buf_set_u64(p, 464, 8027775621775695996) & 0) + (buf_set_u64(p, 472, 5573577682731868704) & 0) + (buf_set_u64(p, 480, 6143577593025090643) & 0) + (buf_set_u64(p, 488, 5496996590113803337) & 0) + (buf_set_u64(p, 496, 7453010377923194144) & 0) + (buf_set_u64(p, 504, 4427712942908269663) & 0);
/// Populate embedded constant pool chunk init_w_8 at bytes 512..576 of buffer p.
effect(mmap) fn init_w_8(p:int) -> int = (buf_set_u64(p, 512, 2473115382279455780) & 0) + (buf_set_u64(p, 520, 8675375695815654944) & 0) + (buf_set_u64(p, 528, 755795751067481193) & 0) + (buf_set_u64(p, 536, 2916473745536022899) & 0) + (buf_set_u64(p, 544, 2467246226810806313) & 0) + (buf_set_u64(p, 552, 4261105838853290788) & 0) + (buf_set_u64(p, 560, 6880132585216499488) & 0) + (buf_set_u64(p, 568, 4261106132051699051) & 0);
/// Populate embedded constant pool chunk init_w_9 at bytes 576..640 of buffer p.
effect(mmap) fn init_w_9(p:int) -> int = (buf_set_u64(p, 576, 2459595916893445920) & 0) + (buf_set_u64(p, 584, 2334391181841473595) & 0) + (buf_set_u64(p, 592, 7017488307166657338) & 0) + (buf_set_u64(p, 600, 2480180628593599859) & 0) + (buf_set_u64(p, 608, 2317716816214780192) & 0) + (buf_set_u64(p, 616, 2467256218597400617) & 0) + (buf_set_u64(p, 624, 2629385805182761764) & 0) + (buf_set_u64(p, 632, 9019073040350928763) & 0);
/// Populate embedded constant pool chunk init_w_10 at bytes 640..704 of buffer p.
effect(mmap) fn init_w_10(p:int) -> int = (buf_set_u64(p, 640, 4425735650857344863) & 0) + (buf_set_u64(p, 648, 3398567812874839074) & 0) + (buf_set_u64(p, 656, 2317700397002662525) & 0) + (buf_set_u64(p, 664, 2467256218597400617) & 0) + (buf_set_u64(p, 672, 2629385805182761764) & 0) + (buf_set_u64(p, 680, 7070716434290794363) & 0) + (buf_set_u64(p, 688, 2322515043266159986) & 0) + (buf_set_u64(p, 696, 8026575875323556709) & 0);
/// Populate embedded constant pool chunk init_w_11 at bytes 704..768 of buffer p.
effect(mmap) fn init_w_11(p:int) -> int = (buf_set_u64(p, 704, 7956016042629358958) & 0) + (buf_set_u64(p, 712, 2316947136712828532) & 0) + (buf_set_u64(p, 720, 730274137315943458) & 0) + (buf_set_u64(p, 728, 7308039744132418173) & 0) + (buf_set_u64(p, 736, 8097310980463550329) & 0) + (buf_set_u64(p, 744, 755232723658372193) & 0) + (buf_set_u64(p, 752, 730200120850477151) & 0) + (buf_set_u64(p, 760, 8873254813033656927) & 0);
/// Populate embedded constant pool chunk init_w_12 at bytes 768..832 of buffer p.
effect(mmap) fn init_w_12(p:int) -> int = (buf_set_u64(p, 768, 6075161636558303327) & 0) + (buf_set_u64(p, 776, 730283731784909919) & 0) + (buf_set_u64(p, 784, 730183736660815199) & 0) + (buf_set_u64(p, 792, 2334603073829234281) & 0) + (buf_set_u64(p, 800, 4991757837438624802) & 0) + (buf_set_u64(p, 808, 8367753378811499603) & 0) + (buf_set_u64(p, 816, 7089075240003593576) & 0) + (buf_set_u64(p, 824, 7956016042762052157) & 0);
/// Populate embedded constant pool chunk init_w_13 at bytes 832..896 of buffer p.
effect(mmap) fn init_w_13(p:int) -> int = (buf_set_u64(p, 832, 2965466818789009012) & 0) + (buf_set_u64(p, 840, 2334391181841467938) & 0) + (buf_set_u64(p, 848, 8385460760663508553) & 0) + (buf_set_u64(p, 856, 7233174017373528673) & 0) + (buf_set_u64(p, 864, 6854598888191569184) & 0) + (buf_set_u64(p, 872, 2338620986059858034) & 0) + (buf_set_u64(p, 880, 2336854873642925180) & 0) + (buf_set_u64(p, 888, 4277610553307767842) & 0);
/// Populate embedded constant pool chunk init_w_14 at bytes 896..960 of buffer p.
effect(mmap) fn init_w_14(p:int) -> int = (buf_set_u64(p, 896, 6566360858038854688) & 0) + (buf_set_u64(p, 904, 4404558310186164768) & 0) + (buf_set_u64(p, 912, 2480469036671181344) & 0) + (buf_set_u64(p, 920, 7954879164786105632) & 0) + (buf_set_u64(p, 928, 2603711036149030666) & 0) + (buf_set_u64(p, 936, 7018141359729175903) & 0) + (buf_set_u64(p, 944, 7957689062467701355) & 0) + (buf_set_u64(p, 952, 4705456914660335717) & 0);
/// Populate embedded constant pool chunk init_w_15 at bytes 960..1024 of buffer p.
effect(mmap) fn init_w_15(p:int) -> int = (buf_set_u64(p, 960, 730238806208694606) & 0) + (buf_set_u64(p, 968, 2331492856315406694) & 0) + (buf_set_u64(p, 976, 8029178319467474477) & 0) + (buf_set_u64(p, 984, 7526676316580487780) & 0) + (buf_set_u64(p, 992, 7737023053234335333) & 0) + (buf_set_u64(p, 1000, 8029178319467477349) & 0) + (buf_set_u64(p, 1008, 749131822415880804) & 0) + (buf_set_u64(p, 1016, 2340012993232599411) & 0);
/// Populate embedded constant pool chunk init_w_16 at bytes 1024..1088 of buffer p.
effect(mmap) fn init_w_16(p:int) -> int = (buf_set_u64(p, 1024, 7594768964637369378) & 0) + (buf_set_u64(p, 1032, 7592897917745790218) & 0) + (buf_set_u64(p, 1040, 755232723659155822) & 0) + (buf_set_u64(p, 1048, 3251636465286914139) & 0) + (buf_set_u64(p, 1056, 8944251252802351461) & 0) + (buf_set_u64(p, 1064, 8027775621775695996) & 0) + (buf_set_u64(p, 1072, 4207883095092044320) & 0) + (buf_set_u64(p, 1080, 8388357178744906784) & 0);
/// Populate embedded constant pool chunk init_w_17 at bytes 1088..1152 of buffer p.
effect(mmap) fn init_w_17(p:int) -> int = (buf_set_u64(p, 1088, 6874026229271575584) & 0) + (buf_set_u64(p, 1096, 2755675353445984612) & 0) + (buf_set_u64(p, 1104, 2338610072325733170) & 0) + (buf_set_u64(p, 1112, 4838029328147036978) & 0) + (buf_set_u64(p, 1120, 8388357178744001345) & 0) + (buf_set_u64(p, 1128, 755771454437728800) & 0) + (buf_set_u64(p, 1136, 7306930319282957667) & 0) + (buf_set_u64(p, 1144, 2965730805938091123) & 0);
/// Populate embedded constant pool chunk init_w_18 at bytes 1152..1216 of buffer p.
effect(mmap) fn init_w_18(p:int) -> int = (buf_set_u64(p, 1152, 2532186412850772768) & 0) + (buf_set_u64(p, 1160, 2319670954473365538) & 0) + (buf_set_u64(p, 1168, 7286959576543141981) & 0) + (buf_set_u64(p, 1176, 7022049849062156387) & 0) + (buf_set_u64(p, 1184, 7575107504954828135) & 0) + (buf_set_u64(p, 1192, 8391100508896847726) & 0) + (buf_set_u64(p, 1200, 7310027691115946084) & 0) + (buf_set_u64(p, 1208, 4476615681209099359) & 0);
/// Populate embedded constant pool chunk init_w_19 at bytes 1216..1280 of buffer p.
effect(mmap) fn init_w_19(p:int) -> int = (buf_set_u64(p, 1216, 8388368156682039846) & 0) + (buf_set_u64(p, 1224, 6076211854780871200) & 0) + (buf_set_u64(p, 1232, 2463790200623813199) & 0) + (buf_set_u64(p, 1240, 2603679157789416202) & 0) + (buf_set_u64(p, 1248, 6076276490432823629) & 0) + (buf_set_u64(p, 1256, 8872228138480640034) & 0) + (buf_set_u64(p, 1264, 5125694988765848864) & 0) + (buf_set_u64(p, 1272, 5716285418716225363) & 0);
/// Populate embedded constant pool chunk init_w_20 at bytes 1280..1344 of buffer p.
effect(mmap) fn init_w_20(p:int) -> int = (buf_set_u64(p, 1280, 4921389123343697234) & 0) + (buf_set_u64(p, 1288, 7596763658462512701) & 0) + (buf_set_u64(p, 1296, 7020372291979146099) & 0) + (buf_set_u64(p, 1304, 2611371397916027246) & 0) + (buf_set_u64(p, 1312, 6076276490432823629) & 0) + (buf_set_u64(p, 1320, 7286889283661471778) & 0) + (buf_set_u64(p, 1328, 9016271536179669368) & 0) + (buf_set_u64(p, 1336, 2315504698186277386) & 0);
/// Populate embedded constant pool chunk init_w_21 at bytes 1344..1408 of buffer p.
effect(mmap) fn init_w_21(p:int) -> int = (buf_set_u64(p, 1344, 5990950927096966761) & 0) + (buf_set_u64(p, 1352, 3404193699902672724) & 0) + (buf_set_u64(p, 1360, 7812748569684108644) & 0) + (buf_set_u64(p, 1368, 8577721480246084362) & 0) + (buf_set_u64(p, 1376, 6000563957007149416) & 0) + (buf_set_u64(p, 1384, 7956016042762052157) & 0) + (buf_set_u64(p, 1392, 2965466818789009012) & 0) + (buf_set_u64(p, 1400, 3251709300438081570) & 0);
/// Populate embedded constant pool chunk init_w_22 at bytes 1408..1472 of buffer p.
effect(mmap) fn init_w_22(p:int) -> int = (buf_set_u64(p, 1408, 7309940760913977458) & 0) + (buf_set_u64(p, 1416, 4284176025083912300) & 0) + (buf_set_u64(p, 1424, 7310293698157175840) & 0) + (buf_set_u64(p, 1432, 2315523588157088288) & 0) + (buf_set_u64(p, 1440, 2548047975226699369) & 0) + (buf_set_u64(p, 1448, 7598819895964346666) & 0) + (buf_set_u64(p, 1456, 7280696872730457454) & 0) + (buf_set_u64(p, 1464, 4414462576363266419) & 0);
/// Populate embedded constant pool chunk init_w_23 at bytes 1472..1536 of buffer p.
effect(mmap) fn init_w_23(p:int) -> int = (buf_set_u64(p, 1472, 4926749216976544802) & 0) + (buf_set_u64(p, 1480, 2480469035682058825) & 0) + (buf_set_u64(p, 1488, 2603679157789416202) & 0) + (buf_set_u64(p, 1496, 8944251252552979027) & 0) + (buf_set_u64(p, 1504, 8027775621775695996) & 0) + (buf_set_u64(p, 1512, 5573577682731868704) & 0) + (buf_set_u64(p, 1520, 6143577593025090643) & 0) + (buf_set_u64(p, 1528, 5496996590113803337) & 0);
/// Populate embedded constant pool chunk init_w_24 at bytes 1536..1600 of buffer p.
effect(mmap) fn init_w_24(p:int) -> int = (buf_set_u64(p, 1536, 7453010377923194144) & 0) + (buf_set_u64(p, 1544, 5932124980257125215) & 0) + (buf_set_u64(p, 1552, 2322505172672062019) & 0) + (buf_set_u64(p, 1560, 2322504048301406309) & 0) + (buf_set_u64(p, 1568, 2603710988197497469) & 0) + (buf_set_u64(p, 1576, 8747515908839797544) & 0) + (buf_set_u64(p, 1584, 2964041934498439712) & 0) + (buf_set_u64(p, 1592, 2473392376981359138) & 0);
/// Populate embedded constant pool chunk init_w_25 at bytes 1600..1664 of buffer p.
effect(mmap) fn init_w_25(p:int) -> int = (buf_set_u64(p, 1600, 5990950927097753632) & 0) + (buf_set_u64(p, 1608, 2603678866137567060) & 0) + (buf_set_u64(p, 1616, 5990950925720175947) & 0) + (buf_set_u64(p, 1624, 8316509333728936786) & 0) + (buf_set_u64(p, 1632, 8531335223191826031) & 0) + (buf_set_u64(p, 1640, 5639362619190373935) & 0) + (buf_set_u64(p, 1648, 6074866787120594260) & 0) + (buf_set_u64(p, 1656, 7208619410454489888) & 0);
/// Populate embedded constant pool chunk init_w_26 at bytes 1664..1728 of buffer p.
effect(mmap) fn init_w_26(p:int) -> int = (buf_set_u64(p, 1664, 2603678977187212911) & 0) + (buf_set_u64(p, 1672, 6076276490432823629) & 0) + (buf_set_u64(p, 1680, 2603710983885621794) & 0) + (buf_set_u64(p, 1688, 2315504698186277416) & 0) + (buf_set_u64(p, 1696, 2603679236042813033) & 0) + (buf_set_u64(p, 1704, 2461536352463705171) & 0) + (buf_set_u64(p, 1712, 5125694988765848842) & 0) + (buf_set_u64(p, 1720, 5716285418716225363) & 0);
/// Populate embedded constant pool chunk init_w_27 at bytes 1728..1792 of buffer p.
effect(mmap) fn init_w_27(p:int) -> int = (buf_set_u64(p, 1728, 6000280480105055570) & 0) + (buf_set_u64(p, 1736, 4706328974283988820) & 0) + (buf_set_u64(p, 1744, 7815263158106346323) & 0) + (buf_set_u64(p, 1752, 2329572957535171429) & 0) + (buf_set_u64(p, 1760, 755771455094147364) & 0) + (buf_set_u64(p, 1768, 7811904094018497891) & 0) + (buf_set_u64(p, 1776, 2331468756031187044) & 0) + (buf_set_u64(p, 1784, 7306858536466850850) & 0);
/// Populate embedded constant pool chunk init_w_28 at bytes 1792..1856 of buffer p.
effect(mmap) fn init_w_28(p:int) -> int = (buf_set_u64(p, 1792, 2340882384769004320) & 0) + (buf_set_u64(p, 1800, 2459087890679144571) & 0) + (buf_set_u64(p, 1808, 2603144791820694357) & 0) + (buf_set_u64(p, 1816, 2334109707081490480) & 0) + (buf_set_u64(p, 1824, 7232611068750885692) & 0) + (buf_set_u64(p, 1832, 8389754464751219305) & 0) + (buf_set_u64(p, 1840, 4332531506903677298) & 0) + (buf_set_u64(p, 1848, 4496400459802899823) & 0);
/// Populate embedded constant pool chunk init_w_29 at bytes 1856..1920 of buffer p.
effect(mmap) fn init_w_29(p:int) -> int = (buf_set_u64(p, 1856, 8243124888234384160) & 0) + (buf_set_u64(p, 1864, 3327724062526694944) & 0) + (buf_set_u64(p, 1872, 4265513845342231854) & 0) + (buf_set_u64(p, 1880, 4265507481431074080) & 0) + (buf_set_u64(p, 1888, 4995142160296344864) & 0) + (buf_set_u64(p, 1896, 5639925250321031741) & 0) + (buf_set_u64(p, 1904, 2464071675601834580) & 0) + (buf_set_u64(p, 1912, 3685108041899134730) & 0);
/// Populate embedded constant pool chunk init_w_30 at bytes 1920..1984 of buffer p.
effect(mmap) fn init_w_30(p:int) -> int = (buf_set_u64(p, 1920, 2338606709422098978) & 0) + (buf_set_u64(p, 1928, 2459077740546689587) & 0) + (buf_set_u64(p, 1936, 2315511368558462244) & 0) + (buf_set_u64(p, 1944, 7286959576543141981) & 0) + (buf_set_u64(p, 1952, 6868912068568770659) & 0) + (buf_set_u64(p, 1960, 4995142160300726611) & 0) + (buf_set_u64(p, 1968, 5061276650672833119) & 0) + (buf_set_u64(p, 1976, 8319108854097660225) & 0);
/// Populate embedded constant pool chunk init_w_31 at bytes 1984..2048 of buffer p.
effect(mmap) fn init_w_31(p:int) -> int = (buf_set_u64(p, 1984, 8247338199293587049) & 0) + (buf_set_u64(p, 1992, 6436299512610045305) & 0) + (buf_set_u64(p, 2000, 7286889283661471778) & 0) + (buf_set_u64(p, 2008, 9016271536179669368) & 0) + (buf_set_u64(p, 2016, 2603710928286340874) & 0) + (buf_set_u64(p, 2024, 2337488489117609256) & 0) + (buf_set_u64(p, 2032, 5572214034085733421) & 0) + (buf_set_u64(p, 2040, 8371959960816927824) & 0);
/// Populate embedded constant pool chunk init_w_32 at bytes 2048..2112 of buffer p.
effect(mmap) fn init_w_32(p:int) -> int = (buf_set_u64(p, 2048, 8299416575329267821) & 0) + (buf_set_u64(p, 2056, 3270858429574573433) & 0) + (buf_set_u64(p, 2064, 2964028641225758808) & 0) + (buf_set_u64(p, 2072, 2819376930568276514) & 0) + (buf_set_u64(p, 2080, 2459078037113695602) & 0) + (buf_set_u64(p, 2088, 2316858240204232484) & 0) + (buf_set_u64(p, 2096, 5784104107581724741) & 0) + (buf_set_u64(p, 2104, 4765971861465087315) & 0);
/// Populate embedded constant pool chunk init_w_33 at bytes 2112..2176 of buffer p.
effect(mmap) fn init_w_33(p:int) -> int = (buf_set_u64(p, 2112, 2470316064245565781) & 0) + (buf_set_u64(p, 2120, 3275369725628853536) & 0) + (buf_set_u64(p, 2128, 4982144610549654884) & 0) + (buf_set_u64(p, 2136, 730191317091636302) & 0) + (buf_set_u64(p, 2144, 5644504858759284036) & 0) + (buf_set_u64(p, 2152, 2338605651278708052) & 0) + (buf_set_u64(p, 2160, 8387220026240806189) & 0) + (buf_set_u64(p, 2168, 7308332226908742445) & 0);
/// Populate embedded constant pool chunk init_w_34 at bytes 2176..2240 of buffer p.
effect(mmap) fn init_w_34(p:int) -> int = (buf_set_u64(p, 2176, 6436299512610038304) & 0) + (buf_set_u64(p, 2184, 2473695893730238498) & 0) + (buf_set_u64(p, 2192, 4991125429254627872) & 0) + (buf_set_u64(p, 2200, 5070864422131228496) & 0) + (buf_set_u64(p, 2208, 5717077981445573705) & 0) + (buf_set_u64(p, 2216, 3347142528841239378) & 0) + (buf_set_u64(p, 2224, 8246102060814264684) & 0) + (buf_set_u64(p, 2232, 8297080908611350121) & 0);
/// Populate embedded constant pool chunk init_w_35 at bytes 2240..2304 of buffer p.
effect(mmap) fn init_w_35(p:int) -> int = (buf_set_u64(p, 2240, 4991154016020295260) & 0) + (buf_set_u64(p, 2248, 2603678985772749648) & 0) + (buf_set_u64(p, 2256, 6076280914618369348) & 0) + (buf_set_u64(p, 2264, 4902768825374164575) & 0) + (buf_set_u64(p, 2272, 6868912275279794245) & 0) + (buf_set_u64(p, 2280, 6279181427012290886) & 0) + (buf_set_u64(p, 2288, 6877108111959347791) & 0) + (buf_set_u64(p, 2296, 8392585648458396257) & 0);
/// Populate embedded constant pool chunk init_w_36 at bytes 2304..2368 of buffer p.
effect(mmap) fn init_w_36(p:int) -> int = (buf_set_u64(p, 2304, 2603678985774303778) & 0) + (buf_set_u64(p, 2312, 6000855469219923268) & 0) + (buf_set_u64(p, 2320, 8577706121308489311) & 0) + (buf_set_u64(p, 2328, 6000563957007149416) & 0) + (buf_set_u64(p, 2336, 3251709300438081597) & 0) + (buf_set_u64(p, 2344, 7021216755412639858) & 0) + (buf_set_u64(p, 2352, 6560178283046725748) & 0) + (buf_set_u64(p, 2360, 7306004224493366560) & 0);
/// Populate embedded constant pool chunk init_w_37 at bytes 2368..2432 of buffer p.
effect(mmap) fn init_w_37(p:int) -> int = (buf_set_u64(p, 2368, 2315528007482105712) & 0) + (buf_set_u64(p, 2376, 7957688057765568605) & 0) + (buf_set_u64(p, 2384, 4993096042748471668) & 0) + (buf_set_u64(p, 2392, 7888462838558244185) & 0) + (buf_set_u64(p, 2400, 8030593645799631711) & 0) + (buf_set_u64(p, 2408, 2459080245604540269) & 0) + (buf_set_u64(p, 2416, 8386107536350471204) & 0) + (buf_set_u64(p, 2424, 5789453230809883240) & 0);
/// Populate embedded constant pool chunk init_w_38 at bytes 2432..2496 of buffer p.
effect(mmap) fn init_w_38(p:int) -> int = (buf_set_u64(p, 2432, 5211613940623360837) & 0) + (buf_set_u64(p, 2440, 4838029455503015233) & 0) + (buf_set_u64(p, 2448, 2338605600107287361) & 0) + (buf_set_u64(p, 2456, 2469470471353213986) & 0) + (buf_set_u64(p, 2464, 2315511312570130976) & 0) + (buf_set_u64(p, 2472, 7957628962974412077) & 0) + (buf_set_u64(p, 2480, 6071218478590294380) & 0) + (buf_set_u64(p, 2488, 3407908043753792061) & 0);
/// Populate embedded constant pool chunk init_w_39 at bytes 2496..2560 of buffer p.
effect(mmap) fn init_w_39(p:int) -> int = (buf_set_u64(p, 2496, 7435017857203403556) & 0) + (buf_set_u64(p, 2504, 5999150001103184499) & 0) + (buf_set_u64(p, 2512, 2603679218863120418) & 0) + (buf_set_u64(p, 2520, 2459003077673309267) & 0) + (buf_set_u64(p, 2528, 2323329789668444964) & 0) + (buf_set_u64(p, 2536, 4686596107500594210) & 0) + (buf_set_u64(p, 2544, 5211613974916060227) & 0) + (buf_set_u64(p, 2552, 5918893366071934273) & 0);
/// Populate embedded constant pool chunk init_w_40 at bytes 2560..2624 of buffer p.
effect(mmap) fn init_w_40(p:int) -> int = (buf_set_u64(p, 2560, 3409868425878851407) & 0) + (buf_set_u64(p, 2568, 8391173024907027827) & 0) + (buf_set_u64(p, 2576, 8315665150698156077) & 0) + (buf_set_u64(p, 2584, 6877954509338403375) & 0) + (buf_set_u64(p, 2592, 7162263159191268965) & 0) + (buf_set_u64(p, 2600, 2603678866692924718) & 0) + (buf_set_u64(p, 2608, 5929345560637034322) & 0) + (buf_set_u64(p, 2616, 8319398009853145903) & 0);
/// Populate embedded constant pool chunk init_w_41 at bytes 2624..2688 of buffer p.
effect(mmap) fn init_w_41(p:int) -> int = (buf_set_u64(p, 2624, 8315665150698156079) & 0) + (buf_set_u64(p, 2632, 7308327837217548079) & 0) + (buf_set_u64(p, 2640, 7809634775033279329) & 0) + (buf_set_u64(p, 2648, 3255293437778093358) & 0) + (buf_set_u64(p, 2656, 2459024998650701939) & 0) + (buf_set_u64(p, 2664, 730191317006634276) & 0) + (buf_set_u64(p, 2672, 4982144610141759081) & 0) + (buf_set_u64(p, 2680, 6864687960227663960) & 0);
/// Populate embedded constant pool chunk init_w_42 at bytes 2688..2752 of buffer p.
effect(mmap) fn init_w_42(p:int) -> int = (buf_set_u64(p, 2688, 2323049404690417747) & 0) + (buf_set_u64(p, 2696, 5494766840762672162) & 0) + (buf_set_u64(p, 2704, 4277610552568075103) & 0) + (buf_set_u64(p, 2712, 7162142251666666528) & 0) + (buf_set_u64(p, 2720, 6007611992915865448) & 0) + (buf_set_u64(p, 2728, 6864983707666828633) & 0) + (buf_set_u64(p, 2736, 4703514224382006594) & 0) + (buf_set_u64(p, 2744, 7881124974157646921) & 0);
/// Populate embedded constant pool chunk init_w_43 at bytes 2752..2816 of buffer p.
effect(mmap) fn init_w_43(p:int) -> int = (buf_set_u64(p, 2752, 2335225758293521257) & 0) + (buf_set_u64(p, 2760, 2611362584593267059) & 0) + (buf_set_u64(p, 2768, 7309474570952066379) & 0) + (buf_set_u64(p, 2776, 6360529894826669155) & 0) + (buf_set_u64(p, 2784, 6007595492492658000) & 0) + (buf_set_u64(p, 2792, 7022647164134244680) & 0) + (buf_set_u64(p, 2800, 4707761633318157676) & 0) + (buf_set_u64(p, 2808, 4476615693387915084) & 0);
/// Populate embedded constant pool chunk init_w_44 at bytes 2816..2880 of buffer p.
effect(mmap) fn init_w_44(p:int) -> int = (buf_set_u64(p, 2816, 2338610072324289062) & 0) + (buf_set_u64(p, 2824, 7595451658162014769) & 0) + (buf_set_u64(p, 2832, 2323104544132719980) & 0) + (buf_set_u64(p, 2840, 2337980773705016690) & 0) + (buf_set_u64(p, 2848, 6566385129267947871) & 0) + (buf_set_u64(p, 2856, 7592827225761525024) & 0) + (buf_set_u64(p, 2864, 8026575875218612844) & 0) + (buf_set_u64(p, 2872, 2603679154673115936) & 0);
/// Populate embedded constant pool chunk init_w_45 at bytes 2880..2944 of buffer p.
effect(mmap) fn init_w_45(p:int) -> int = (buf_set_u64(p, 2880, 2336920843389266271) & 0) + (buf_set_u64(p, 2888, 2338619929465284903) & 0) + (buf_set_u64(p, 2896, 3035491273976392231) & 0) + (buf_set_u64(p, 2904, 7382647088337657897) & 0) + (buf_set_u64(p, 2912, 2316941876653270816) & 0) + (buf_set_u64(p, 2920, 4260443096512144418) & 0) + (buf_set_u64(p, 2928, 2322559303038607419) & 0) + (buf_set_u64(p, 2936, 2459031506382647140) & 0);
/// Populate embedded constant pool chunk init_w_46 at bytes 2944..3008 of buffer p.
effect(mmap) fn init_w_46(p:int) -> int = (buf_set_u64(p, 2944, 2323329789584297252) & 0) + (buf_set_u64(p, 2952, 2607385526161318946) & 0) + (buf_set_u64(p, 2960, 8029406301551676283) & 0) + (buf_set_u64(p, 2968, 730272976585387369) & 0) + (buf_set_u64(p, 2976, 2819366016988574320) & 0) + (buf_set_u64(p, 2984, 2603678888300933925) & 0) + (buf_set_u64(p, 2992, 5438980760525754199) & 0) + (buf_set_u64(p, 3000, 7883955141705816389) & 0);
/// Populate embedded constant pool chunk init_w_47 at bytes 3008..3072 of buffer p.
effect(mmap) fn init_w_47(p:int) -> int = (buf_set_u64(p, 3008, 4485057611244711536) & 0) + (buf_set_u64(p, 3016, 4710571993679012384) & 0) + (buf_set_u64(p, 3024, 4993446653442869074) & 0) + (buf_set_u64(p, 3032, 5711513550800030242) & 0) + (buf_set_u64(p, 3040, 4911219529760394837) & 0) + (buf_set_u64(p, 3048, 6074886746290475077) & 0) + (buf_set_u64(p, 3056, 7208619410454489888) & 0) + (buf_set_u64(p, 3064, 2603678977187212911) & 0);
/// Populate embedded constant pool chunk init_w_48 at bytes 3072..3136 of buffer p.
effect(mmap) fn init_w_48(p:int) -> int = (buf_set_u64(p, 3072, 6076280914618369348) & 0) + (buf_set_u64(p, 3080, 4974826419412092511) & 0) + (buf_set_u64(p, 3088, 6071218844587938894) & 0) + (buf_set_u64(p, 3096, 3407908043753792061) & 0) + (buf_set_u64(p, 3104, 8026363936120270437) & 0) + (buf_set_u64(p, 3112, 7434990421642142317) & 0) + (buf_set_u64(p, 3120, 7308332192710140531) & 0) + (buf_set_u64(p, 3128, 7309940592937945376) & 0);
/// Populate embedded constant pool chunk init_w_49 at bytes 3136..3200 of buffer p.
effect(mmap) fn init_w_49(p:int) -> int = (buf_set_u64(p, 3136, 7592823171525403745) & 0) + (buf_set_u64(p, 3144, 3251699126047088748) & 0) + (buf_set_u64(p, 3152, 2480473352123326574) & 0) + (buf_set_u64(p, 3160, 7142831484837780768) & 0) + (buf_set_u64(p, 3168, 7592827225760953185) & 0) + (buf_set_u64(p, 3176, 7577060556656353900) & 0) + (buf_set_u64(p, 3184, 3037432158192889965) & 0) + (buf_set_u64(p, 3192, 2317429801179881513) & 0);
/// Populate embedded constant pool chunk init_w_50 at bytes 3200..3264 of buffer p.
effect(mmap) fn init_w_50(p:int) -> int = (buf_set_u64(p, 3200, 2819366016988574320) & 0) + (buf_set_u64(p, 3208, 2603678888300933925) & 0) + (buf_set_u64(p, 3216, 2322515042042145119) & 0) + (buf_set_u64(p, 3224, 8026575875323556709) & 0) + (buf_set_u64(p, 3232, 4982144609621665134) & 0) + (buf_set_u64(p, 3240, 2323329789669299278) & 0) + (buf_set_u64(p, 3248, 6870613228574286882) & 0) + (buf_set_u64(p, 3256, 4921663678590501197) & 0);
/// Populate embedded constant pool chunk init_w_51 at bytes 3264..3328 of buffer p.
effect(mmap) fn init_w_51(p:int) -> int = (buf_set_u64(p, 3264, 5717077981445772127) & 0) + (buf_set_u64(p, 3272, 7232620977286237010) & 0) + (buf_set_u64(p, 3280, 7526410471129639282) & 0) + (buf_set_u64(p, 3288, 7956016042264431138) & 0) + (buf_set_u64(p, 3296, 3251725534368917108) & 0) + (buf_set_u64(p, 3304, 7308332226908742445) & 0) + (buf_set_u64(p, 3312, 2316947136600810784) & 0) + (buf_set_u64(p, 3320, 4996261454293509922) & 0);
/// Populate embedded constant pool chunk init_w_52 at bytes 3328..3392 of buffer p.
effect(mmap) fn init_w_52(p:int) -> int = (buf_set_u64(p, 3328, 4982150115300091730) & 0) + (buf_set_u64(p, 3336, 6071218844587938894) & 0) + (buf_set_u64(p, 3344, 6147171766878872103) & 0) + (buf_set_u64(p, 3352, 7811889889131243348) & 0) + (buf_set_u64(p, 3360, 8223640347449303141) & 0) + (buf_set_u64(p, 3368, 7863410487531430245) & 0) + (buf_set_u64(p, 3376, 7598258711448264763) & 0) + (buf_set_u64(p, 3384, 3255293458078135406) & 0);
/// Populate embedded constant pool chunk init_w_53 at bytes 3392..3456 of buffer p.
effect(mmap) fn init_w_53(p:int) -> int = (buf_set_u64(p, 3392, 2316947136600630628) & 0) + (buf_set_u64(p, 3400, 7208611706290054946) & 0) + (buf_set_u64(p, 3408, 2603678977187212911) & 0) + (buf_set_u64(p, 3416, 6000855469219923268) & 0) + (buf_set_u64(p, 3424, 8073302963042993759) & 0) + (buf_set_u64(p, 3432, 2316856157717555570) & 0) + (buf_set_u64(p, 3440, 6360529777717637925) & 0) + (buf_set_u64(p, 3448, 5134468915308614228) & 0);
/// Populate embedded constant pool chunk init_w_54 at bytes 3456..3520 of buffer p.
effect(mmap) fn init_w_54(p:int) -> int = (buf_set_u64(p, 3456, 8389759096064713299) & 0) + (buf_set_u64(p, 3464, 9010057359454052454) & 0) + (buf_set_u64(p, 3472, 4921663790256242208) & 0) + (buf_set_u64(p, 3480, 7233669450477097823) & 0) + (buf_set_u64(p, 3488, 6869202533745959456) & 0) + (buf_set_u64(p, 3496, 2316580977785325892) & 0) + (buf_set_u64(p, 3504, 4921663790256253043) & 0) + (buf_set_u64(p, 3512, 6147143188169118559) & 0);
/// Populate embedded constant pool chunk init_w_55 at bytes 3520..3584 of buffer p.
effect(mmap) fn init_w_55(p:int) -> int = (buf_set_u64(p, 3520, 2603710885169160020) & 0) + (buf_set_u64(p, 3528, 6869202533745959464) & 0) + (buf_set_u64(p, 3536, 7380385434742966596) & 0) + (buf_set_u64(p, 3544, 8247621633128492904) & 0) + (buf_set_u64(p, 3552, 7955998172665818469) & 0) + (buf_set_u64(p, 3560, 6878806862527162159) & 0) + (buf_set_u64(p, 3568, 7380385139263895653) & 0) + (buf_set_u64(p, 3576, 6075161636558217250) & 0);
/// Populate embedded constant pool chunk init_w_56 at bytes 3584..3648 of buffer p.
effect(mmap) fn init_w_56(p:int) -> int = (buf_set_u64(p, 3584, 8242558390099330143) & 0) + (buf_set_u64(p, 3592, 8247621641701716073) & 0) + (buf_set_u64(p, 3600, 6877954509422144869) & 0) + (buf_set_u64(p, 3608, 6874027268401554802) & 0) + (buf_set_u64(p, 3616, 7380385139414623603) & 0) + (buf_set_u64(p, 3624, 3630297618525790242) & 0) + (buf_set_u64(p, 3632, 6076850288816305717) & 0) + (buf_set_u64(p, 3640, 6869209129607637282) & 0);
/// Populate embedded constant pool chunk init_w_57 at bytes 3648..3712 of buffer p.
effect(mmap) fn init_w_57(p:int) -> int = (buf_set_u64(p, 3648, 2603710962428303682) & 0) + (buf_set_u64(p, 3656, 5785245645445276200) & 0) + (buf_set_u64(p, 3664, 8462315730292203348) & 0) + (buf_set_u64(p, 3672, 8315667409661683058) & 0) + (buf_set_u64(p, 3680, 7290876423188997727) & 0) + (buf_set_u64(p, 3688, 6147171745370629740) & 0) + (buf_set_u64(p, 3696, 7521966896836059732) & 0) + (buf_set_u64(p, 3704, 6436593103722913903) & 0);
/// Populate embedded constant pool chunk init_w_58 at bytes 3712..3776 of buffer p.
effect(mmap) fn init_w_58(p:int) -> int = (buf_set_u64(p, 3712, 4782617549111317325) & 0) + (buf_set_u64(p, 3720, 5999164402703288661) & 0) + (buf_set_u64(p, 3728, 2611370285519347795) & 0) + (buf_set_u64(p, 3736, 5644504858759284036) & 0) + (buf_set_u64(p, 3744, 8873284675941245012) & 0) + (buf_set_u64(p, 3752, 4995716028262798671) & 0) + (buf_set_u64(p, 3760, 3630297618309086547) & 0) + (buf_set_u64(p, 3768, 6869209130045617717) & 0);
/// Populate embedded constant pool chunk init_w_59 at bytes 3776..3840 of buffer p.
effect(mmap) fn init_w_59(p:int) -> int = (buf_set_u64(p, 3776, 5695502161241262163) & 0) + (buf_set_u64(p, 3784, 5495307792096908112) & 0) + (buf_set_u64(p, 3792, 6075161636558224709) & 0) + (buf_set_u64(p, 3800, 7023474872802690143) & 0) + (buf_set_u64(p, 3808, 7312209117658771565) & 0) + (buf_set_u64(p, 3816, 3414681147402973042) & 0) + (buf_set_u64(p, 3824, 7596569199895605359) & 0) + (buf_set_u64(p, 3832, 7810193322913266019) & 0);
/// Populate embedded constant pool chunk init_w_60 at bytes 3840..3904 of buffer p.
effect(mmap) fn init_w_60(p:int) -> int = (buf_set_u64(p, 3840, 7380385139532455781) & 0) + (buf_set_u64(p, 3848, 2459097531755989538) & 0) + (buf_set_u64(p, 3856, 4706911831393849124) & 0) + (buf_set_u64(p, 3864, 8944251252553108547) & 0) + (buf_set_u64(p, 3872, 8027775621775695996) & 0) + (buf_set_u64(p, 3880, 5573577682731868704) & 0) + (buf_set_u64(p, 3888, 4996285587952456787) & 0) + (buf_set_u64(p, 3896, 5278577467559659858) & 0);
/// Populate embedded constant pool chunk init_w_61 at bytes 3904..3968 of buffer p.
effect(mmap) fn init_w_61(p:int) -> int = (buf_set_u64(p, 3904, 7956017156253884492) & 0) + (buf_set_u64(p, 3912, 7308325565498351463) & 0) + (buf_set_u64(p, 3920, 5931064045704520765) & 0) + (buf_set_u64(p, 3928, 2755675353560924993) & 0) + (buf_set_u64(p, 3936, 2338610072325733170) & 0) + (buf_set_u64(p, 3944, 3706566991979494193) & 0) + (buf_set_u64(p, 3952, 8529571932455643186) & 0) + (buf_set_u64(p, 3960, 8079522749542048317) & 0);
/// Populate embedded constant pool chunk init_w_62 at bytes 3968..4032 of buffer p.
effect(mmap) fn init_w_62(p:int) -> int = (buf_set_u64(p, 3968, 6638904425109678450) & 0) + (buf_set_u64(p, 3976, 8389759096066679900) & 0) + (buf_set_u64(p, 3984, 2841546171768840294) & 0) + (buf_set_u64(p, 3992, 2747325923763692576) & 0) + (buf_set_u64(p, 4000, 6640884382497583648) & 0) + (buf_set_u64(p, 4008, 8389759096066679900) & 0) + (buf_set_u64(p, 4016, 2841546171768840294) & 0) + (buf_set_u64(p, 4024, 2339161682542601248) & 0);
/// Populate embedded constant pool chunk init_w_63 at bytes 4032..4096 of buffer p.
effect(mmap) fn init_w_63(p:int) -> int = (buf_set_u64(p, 4032, 2316574419736084030) & 0) + (buf_set_u64(p, 4040, 6655239606108501298) & 0) + (buf_set_u64(p, 4048, 7382647088337659940) & 0) + (buf_set_u64(p, 4056, 2316942798947165984) & 0) + (buf_set_u64(p, 4064, 4476708180673964068) & 0) + (buf_set_u64(p, 4072, 2316574419703636030) & 0) + (buf_set_u64(p, 4080, 6655239606108501298) & 0) + (buf_set_u64(p, 4088, 7382647088337659940) & 0);
/// Populate embedded constant pool chunk init_w_64 at bytes 4096..4160 of buffer p.
effect(mmap) fn init_w_64(p:int) -> int = (buf_set_u64(p, 4096, 2316942798947165984) & 0) + (buf_set_u64(p, 4104, 4476708180673964068) & 0) + (buf_set_u64(p, 4112, 2316574419670147134) & 0) + (buf_set_u64(p, 4120, 4261013454207661362) & 0) + (buf_set_u64(p, 4128, 7738140083765280032) & 0) + (buf_set_u64(p, 4136, 7596551603732445791) & 0) + (buf_set_u64(p, 4144, 6848421561429943138) & 0) + (buf_set_u64(p, 4152, 2463790200626506082) & 0);
/// Populate embedded constant pool chunk init_w_65 at bytes 4160..4224 of buffer p.
effect(mmap) fn init_w_65(p:int) -> int = (buf_set_u64(p, 4160, 8225864448870014730) & 0) + (buf_set_u64(p, 4168, 3251711546705076581) & 0) + (buf_set_u64(p, 4176, 7593736530496083820) & 0) + (buf_set_u64(p, 4184, 7306016439677231726) & 0) + (buf_set_u64(p, 4192, 8944268073040228214) & 0) + (buf_set_u64(p, 4200, 7146403850817267488) & 0) + (buf_set_u64(p, 4208, 5787764699517495072) & 0) + (buf_set_u64(p, 4216, 8462954332658868263) & 0);
/// Populate embedded constant pool chunk init_w_66 at bytes 4224..4288 of buffer p.
effect(mmap) fn init_w_66(p:int) -> int = (buf_set_u64(p, 4224, 2467238530223581541) & 0) + (buf_set_u64(p, 4232, 7810759498220578852) & 0) + (buf_set_u64(p, 4240, 2603679094003277926) & 0) + (buf_set_u64(p, 4248, 4481679911440441951) & 0) + (buf_set_u64(p, 4256, 7815273878500238383) & 0) + (buf_set_u64(p, 4264, 8099005292147908716) & 0) + (buf_set_u64(p, 4272, 5645618542723411232) & 0) + (buf_set_u64(p, 4280, 8970079910819876161) & 0);
/// Populate embedded constant pool chunk init_w_67 at bytes 4288..4352 of buffer p.
effect(mmap) fn init_w_67(p:int) -> int = (buf_set_u64(p, 4288, 730191605326312480) & 0) + (buf_set_u64(p, 4296, 7309949280834121311) & 0) + (buf_set_u64(p, 4304, 7218461402022110305) & 0) + (buf_set_u64(p, 4312, 7955998377494323287) & 0) + (buf_set_u64(p, 4320, 8531335223192985634) & 0) + (buf_set_u64(p, 4328, 2340781556374007343) & 0) + (buf_set_u64(p, 4336, 2333758649255948903) & 0) + (buf_set_u64(p, 4344, 2829462625417776679) & 0);
/// Populate embedded constant pool chunk init_w_68 at bytes 4352..4416 of buffer p.
effect(mmap) fn init_w_68(p:int) -> int = (buf_set_u64(p, 4352, 7310875413192670240) & 0) + (buf_set_u64(p, 4360, 4427994400530506281) & 0) + (buf_set_u64(p, 4368, 8097226368228008994) & 0) + (buf_set_u64(p, 4376, 6854543728290312755) & 0) + (buf_set_u64(p, 4384, 6854543710742524784) & 0) + (buf_set_u64(p, 4392, 6854543732217361264) & 0) + (buf_set_u64(p, 4400, 7592827225757594480) & 0) + (buf_set_u64(p, 4408, 2319973315774528290) & 0);
/// Populate embedded constant pool chunk init_w_69 at bytes 4416..4480 of buffer p.
effect(mmap) fn init_w_69(p:int) -> int = (buf_set_u64(p, 4416, 6854543651756778530) & 0) + (buf_set_u64(p, 4424, 7953115195947234160) & 0) + (buf_set_u64(p, 4432, 7379465079971920674) & 0) + (buf_set_u64(p, 4440, 7312209130543132477) & 0) + (buf_set_u64(p, 4448, 3761136204584611698) & 0) + (buf_set_u64(p, 4456, 4428285784271036464) & 0) + (buf_set_u64(p, 4464, 8531335223192985649) & 0) + (buf_set_u64(p, 4472, 9016271790857874991) & 0);
/// Populate embedded constant pool chunk init_w_70 at bytes 4480..4544 of buffer p.
effect(mmap) fn init_w_70(p:int) -> int = (buf_set_u64(p, 4480, 3251729147476605984) & 0) + (buf_set_u64(p, 4488, 2467207697579122793) & 0) + (buf_set_u64(p, 4496, 6868922157508993058) & 0) + (buf_set_u64(p, 4504, 2315489352270041679) & 0) + (buf_set_u64(p, 4512, 7944680834805473404) & 0) + (buf_set_u64(p, 4520, 4044318421103815968) & 0) + (buf_set_u64(p, 4528, 8944206464603663648) & 0) + (buf_set_u64(p, 4536, 2819380004389024800) & 0);
/// Populate embedded constant pool chunk init_w_71 at bytes 4544..4608 of buffer p.
effect(mmap) fn init_w_71(p:int) -> int = (buf_set_u64(p, 4544, 7310197761987585824) & 0) + (buf_set_u64(p, 4552, 8241345563726782580) & 0) + (buf_set_u64(p, 4560, 2331492856315409253) & 0) + (buf_set_u64(p, 4568, 9021322731538031650) & 0) + (buf_set_u64(p, 4576, 2463506518031540258) & 0) + (buf_set_u64(p, 4584, 2331492951124892960) & 0) + (buf_set_u64(p, 4592, 9020759781601387554) & 0) + (buf_set_u64(p, 4600, 2463787993008250914) & 0);
/// Populate embedded constant pool chunk init_w_72 at bytes 4608..4672 of buffer p.
effect(mmap) fn init_w_72(p:int) -> int = (buf_set_u64(p, 4608, 7954879164786105632) & 0) + (buf_set_u64(p, 4616, 5125694988765848842) & 0) + (buf_set_u64(p, 4624, 5716285418716225363) & 0) + (buf_set_u64(p, 4632, 5064669713710138706) & 0) + (buf_set_u64(p, 4640, 8800117549393395033) & 0) + (buf_set_u64(p, 4648, 7161402271651033701) & 0) + (buf_set_u64(p, 4656, 7598805589634414175) & 0) + (buf_set_u64(p, 4664, 2611364757841669743) & 0);
/// Populate embedded constant pool chunk init_w_73 at bytes 4672..4736 of buffer p.
effect(mmap) fn init_w_73(p:int) -> int = (buf_set_u64(p, 4672, 6074873351009559135) & 0) + (buf_set_u64(p, 4680, 2335502491020448325) & 0) + (buf_set_u64(p, 4688, 2334095116136765764) & 0) + (buf_set_u64(p, 4696, 2611318423233578318) & 0) + (buf_set_u64(p, 4704, 8873284663152504415) & 0) + (buf_set_u64(p, 4712, 7741442006776101425) & 0) + (buf_set_u64(p, 4720, 9024981906252047421) & 0) + (buf_set_u64(p, 4728, 8675351467705376802) & 0);
/// Populate embedded constant pool chunk init_w_74 at bytes 4736..4800 of buffer p.
effect(mmap) fn init_w_74(p:int) -> int = (buf_set_u64(p, 4736, 750243006893814889) & 0) + (buf_set_u64(p, 4744, 7311135930019154557) & 0) + (buf_set_u64(p, 4752, 8872136519732062578) & 0) + (buf_set_u64(p, 4760, 5715670606077518602) & 0) + (buf_set_u64(p, 4768, 730236564220630095) & 0) + (buf_set_u64(p, 4776, 7312261859823151203) & 0) + (buf_set_u64(p, 4784, 2333817236837330802) & 0) + (buf_set_u64(p, 4792, 7136554300494521378) & 0);
/// Populate embedded constant pool chunk init_w_75 at bytes 4800..4864 of buffer p.
effect(mmap) fn init_w_75(p:int) -> int = (buf_set_u64(p, 4800, 8243129243213718888) & 0) + (buf_set_u64(p, 4808, 2459074670870945647) & 0) + (buf_set_u64(p, 4816, 2473115382279455780) & 0) + (buf_set_u64(p, 4824, 3251724727943392522) & 0) + (buf_set_u64(p, 4832, 6075161636558217328) & 0) + (buf_set_u64(p, 4840, 8315666017741784159) & 0) + (buf_set_u64(p, 4848, 730257588605772589) & 0) + (buf_set_u64(p, 4856, 5918893456923709271) & 0);
/// Populate embedded constant pool chunk init_w_76 at bytes 4864..4928 of buffer p.
effect(mmap) fn init_w_76(p:int) -> int = (buf_set_u64(p, 4864, 3409868425878851407) & 0) + (buf_set_u64(p, 4872, 7521962881231054638) & 0) + (buf_set_u64(p, 4880, 8751388474586574693) & 0) + (buf_set_u64(p, 4888, 3276762806965597805) & 0) + (buf_set_u64(p, 4896, 3251719267525207076) & 0) + (buf_set_u64(p, 4904, 5931055046973220466) & 0) + (buf_set_u64(p, 4912, 8244231005432062539) & 0) + (buf_set_u64(p, 4920, 5717077980961844512) & 0);
/// Populate embedded constant pool chunk init_w_77 at bytes 4928..4992 of buffer p.
effect(mmap) fn init_w_77(p:int) -> int = (buf_set_u64(p, 4928, 8097879447700654930) & 0) + (buf_set_u64(p, 4936, 7382012356512065312) & 0) + (buf_set_u64(p, 4944, 2471159321260728864) & 0) + (buf_set_u64(p, 4952, 5197246643975823399) & 0) + (buf_set_u64(p, 4960, 6061937793651724373) & 0) + (buf_set_u64(p, 4968, 5931051949902090821) & 0) + (buf_set_u64(p, 4976, 5427487736621841733) & 0) + (buf_set_u64(p, 4984, 7882154915909428015) & 0);
/// Populate embedded constant pool chunk init_w_78 at bytes 4992..5056 of buffer p.
effect(mmap) fn init_w_78(p:int) -> int = (buf_set_u64(p, 4992, 8391162025629802340) & 0) + (buf_set_u64(p, 5000, 5990950926829253471) & 0) + (buf_set_u64(p, 5008, 5711419894744108884) & 0) + (buf_set_u64(p, 5016, 755208564818333269) & 0) + (buf_set_u64(p, 5024, 2819366016988574320) & 0) + (buf_set_u64(p, 5032, 8295758548461186409) & 0) + (buf_set_u64(p, 5040, 6657287211482834036) & 0) + (buf_set_u64(p, 5048, 2338619929465284974) & 0);
/// Populate embedded constant pool chunk init_w_79 at bytes 5056..5120 of buffer p.
effect(mmap) fn init_w_79(p:int) -> int = (buf_set_u64(p, 5056, 6659823796605973619) & 0) + (buf_set_u64(p, 5064, 2338619929465284974) & 0) + (buf_set_u64(p, 5072, 6662070034437010547) & 0) + (buf_set_u64(p, 5080, 6074886746284894062) & 0) + (buf_set_u64(p, 5088, 7308332192710144829) & 0) + (buf_set_u64(p, 5096, 2892474507464165664) & 0) + (buf_set_u64(p, 5104, 2819366016988574320) & 0) + (buf_set_u64(p, 5112, 7309940476267164764) & 0);
/// Populate embedded constant pool chunk init_w_80 at bytes 5120..5184 of buffer p.
effect(mmap) fn init_w_80(p:int) -> int = (buf_set_u64(p, 5120, 8029109385426920545) & 0) + (buf_set_u64(p, 5128, 6854597815824228452) & 0) + (buf_set_u64(p, 5136, 8026575875609945458) & 0) + (buf_set_u64(p, 5144, 2603679154673115914) & 0) + (buf_set_u64(p, 5152, 751653774554328941) & 0) + (buf_set_u64(p, 5160, 8321572542837695010) & 0) + (buf_set_u64(p, 5168, 7308604914260730996) & 0) + (buf_set_u64(p, 5176, 7238537479272423725) & 0);
/// Populate embedded constant pool chunk init_w_81 at bytes 5184..5248 of buffer p.
effect(mmap) fn init_w_81(p:int) -> int = (buf_set_u64(p, 5184, 7290594892243428911) & 0) + (buf_set_u64(p, 5192, 8963694257213109870) & 0) + (buf_set_u64(p, 5200, 7165071358326764659) & 0) + (buf_set_u64(p, 5208, 7814437149850497916) & 0) + (buf_set_u64(p, 5216, 8389474034595951484) & 0) + (buf_set_u64(p, 5224, 7956018234390683689) & 0) + (buf_set_u64(p, 5232, 8315063536520815989) & 0) + (buf_set_u64(p, 5240, 4838029422064460641) & 0);
/// Populate embedded constant pool chunk init_w_82 at bytes 5248..5312 of buffer p.
effect(mmap) fn init_w_82(p:int) -> int = (buf_set_u64(p, 5248, 7434633891673953615) & 0) + (buf_set_u64(p, 5256, 2747298165592301669) & 0) + (buf_set_u64(p, 5264, 750800851225944102) & 0) + (buf_set_u64(p, 5272, 2819366016988574320) & 0) + (buf_set_u64(p, 5280, 2675266213502807401) & 0) + (buf_set_u64(p, 5288, 7864448370791570547) & 0) + (buf_set_u64(p, 5296, 5644504857330213999) & 0) + (buf_set_u64(p, 5304, 6147205856135232852) & 0);
/// Populate embedded constant pool chunk init_w_83 at bytes 5312..5376 of buffer p.
effect(mmap) fn init_w_83(p:int) -> int = (buf_set_u64(p, 5312, 2965955843832435790) & 0) + (buf_set_u64(p, 5320, 2322767127832912906) & 0) + (buf_set_u64(p, 5328, 4991757837438624802) & 0) + (buf_set_u64(p, 5336, 7956016042258617427) & 0) + (buf_set_u64(p, 5344, 7955167133869041268) & 0) + (buf_set_u64(p, 5352, 8245937481845404448) & 0) + (buf_set_u64(p, 5360, 2910840964965752677) & 0) + (buf_set_u64(p, 5368, 3251644511006833272) & 0);
/// Populate embedded constant pool chunk init_w_84 at bytes 5376..5440 of buffer p.
effect(mmap) fn init_w_84(p:int) -> int = (buf_set_u64(p, 5376, 6646504309509398590) & 0) + (buf_set_u64(p, 5384, 8389759096064714606) & 0) + (buf_set_u64(p, 5392, 7238537082906812518) & 0) + (buf_set_u64(p, 5400, 8245922002883933023) & 0) + (buf_set_u64(p, 5408, 8391085900316616811) & 0) + (buf_set_u64(p, 5416, 7020372313521872740) & 0) + (buf_set_u64(p, 5424, 2317427937871945592) & 0) + (buf_set_u64(p, 5432, 7883093082813702187) & 0);
/// Populate embedded constant pool chunk init_w_85 at bytes 5440..5504 of buffer p.
effect(mmap) fn init_w_85(p:int) -> int = (buf_set_u64(p, 5440, 7597114592122658676) & 0) + (buf_set_u64(p, 5448, 2967926204007211618) & 0) + (buf_set_u64(p, 5456, 2841309825405561632) & 0) + (buf_set_u64(p, 5464, 6279181302337928458) & 0) + (buf_set_u64(p, 5472, 8317708033585795663) & 0) + (buf_set_u64(p, 5480, 8314035648694938997) & 0) + (buf_set_u64(p, 5488, 4838029326625761070) & 0) + (buf_set_u64(p, 5496, 8388357178744001345) & 0);
/// Populate embedded constant pool chunk init_w_86 at bytes 5504..5568 of buffer p.
effect(mmap) fn init_w_86(p:int) -> int = (buf_set_u64(p, 5504, 4995142160298025504) & 0) + (buf_set_u64(p, 5512, 3420032447998205986) & 0) + (buf_set_u64(p, 5520, 5784104107986679150) & 0) + (buf_set_u64(p, 5528, 2603710966957427807) & 0) + (buf_set_u64(p, 5536, 4921389123339821608) & 0) + (buf_set_u64(p, 5544, 7794936146085565279) & 0) + (buf_set_u64(p, 5552, 8318259992687047529) & 0) + (buf_set_u64(p, 5560, 3407908043753792032) & 0);
/// Populate embedded constant pool chunk init_w_87 at bytes 5568..5632 of buffer p.
effect(mmap) fn init_w_87(p:int) -> int = (buf_set_u64(p, 5568, 8243115044186779491) & 0) + (buf_set_u64(p, 5576, 2482441268813194079) & 0) + (buf_set_u64(p, 5584, 5503205528094515753) & 0) + (buf_set_u64(p, 5592, 4993446653442937673) & 0) + (buf_set_u64(p, 5600, 3407908043753792061) & 0) + (buf_set_u64(p, 5608, 8679613459537161316) & 0) + (buf_set_u64(p, 5616, 8389759096064713332) & 0) + (buf_set_u64(p, 5624, 2841310064531677286) & 0);
/// Populate embedded constant pool chunk init_w_88 at bytes 5632..5696 of buffer p.
effect(mmap) fn init_w_88(p:int) -> int = (buf_set_u64(p, 5632, 5503205528096219680) & 0) + (buf_set_u64(p, 5640, 2459033704280118089) & 0) + (buf_set_u64(p, 5648, 6001411950700217380) & 0) + (buf_set_u64(p, 5656, 730222283536621396) & 0) + (buf_set_u64(p, 5664, 5644504858759284036) & 0) + (buf_set_u64(p, 5672, 6868065590271032660) & 0) + (buf_set_u64(p, 5680, 2603710962427775302) & 0) + (buf_set_u64(p, 5688, 8098989659185631063) & 0);
/// Populate embedded constant pool chunk init_w_89 at bytes 5696..5760 of buffer p.
effect(mmap) fn init_w_89(p:int) -> int = (buf_set_u64(p, 5696, 8371755636776068703) & 0) + (buf_set_u64(p, 5704, 2323329891419976824) & 0) + (buf_set_u64(p, 5712, 5280012411502601250) & 0) + (buf_set_u64(p, 5720, 7595451656969602380) & 0) + (buf_set_u64(p, 5728, 2323104544132719980) & 0) + (buf_set_u64(p, 5736, 2337980773705016690) & 0) + (buf_set_u64(p, 5744, 6560178283046727780) & 0) + (buf_set_u64(p, 5752, 8098637758910573856) & 0);
/// Populate embedded constant pool chunk init_w_90 at bytes 5760..5824 of buffer p.
effect(mmap) fn init_w_90(p:int) -> int = (buf_set_u64(p, 5760, 7142845881570369570) & 0) + (buf_set_u64(p, 5768, 749134030103146095) & 0) + (buf_set_u64(p, 5776, 8297922042906887499) & 0) + (buf_set_u64(p, 5784, 7376748191156235641) & 0) + (buf_set_u64(p, 5792, 7526748012508180338) & 0) + (buf_set_u64(p, 5800, 2461536537446457888) & 0) + (buf_set_u64(p, 5808, 2892474507415012618) & 0) + (buf_set_u64(p, 5816, 7430977126133867554) & 0);
/// Populate embedded constant pool chunk init_w_91 at bytes 5824..5888 of buffer p.
effect(mmap) fn init_w_91(p:int) -> int = (buf_set_u64(p, 5824, 5716285241696482405) & 0) + (buf_set_u64(p, 5832, 4993124340856931666) & 0) + (buf_set_u64(p, 5840, 7018986657124721241) & 0) + (buf_set_u64(p, 5848, 730191691074400045) & 0) + (buf_set_u64(p, 5856, 5717077981446553933) & 0) + (buf_set_u64(p, 5864, 6432630635028761426) & 0) + (buf_set_u64(p, 5872, 2603654677654875773) & 0) + (buf_set_u64(p, 5880, 8387223268759912771) & 0);
/// Populate embedded constant pool chunk init_w_92 at bytes 5888..5952 of buffer p.
effect(mmap) fn init_w_92(p:int) -> int = (buf_set_u64(p, 5888, 4995142160298025504) & 0) + (buf_set_u64(p, 5896, 2475085659247878178) & 0) + (buf_set_u64(p, 5904, 6071218590258839072) & 0) + (buf_set_u64(p, 5912, 2603710966688451106) & 0) + (buf_set_u64(p, 5920, 6869202533745959464) & 0) + (buf_set_u64(p, 5928, 7380385434742966596) & 0) + (buf_set_u64(p, 5936, 8247621633128492904) & 0) + (buf_set_u64(p, 5944, 7955998172665818469) & 0);
/// Populate embedded constant pool chunk init_w_93 at bytes 5952..6016 of buffer p.
effect(mmap) fn init_w_93(p:int) -> int = (buf_set_u64(p, 5952, 6878806862527162159) & 0) + (buf_set_u64(p, 5960, 7380385139263895653) & 0) + (buf_set_u64(p, 5968, 6075161636558217250) & 0) + (buf_set_u64(p, 5976, 8242558390099330143) & 0) + (buf_set_u64(p, 5984, 8247621641701716073) & 0) + (buf_set_u64(p, 5992, 6877954509422144869) & 0) + (buf_set_u64(p, 6000, 6874027268401554802) & 0) + (buf_set_u64(p, 6008, 7380385139414623603) & 0);
/// Populate embedded constant pool chunk init_w_94 at bytes 6016..6080 of buffer p.
effect(mmap) fn init_w_94(p:int) -> int = (buf_set_u64(p, 6016, 3630297618525790242) & 0) + (buf_set_u64(p, 6024, 6071218590258837045) & 0) + (buf_set_u64(p, 6032, 2603679109957691682) & 0) + (buf_set_u64(p, 6040, 2459032604768229445) & 0) + (buf_set_u64(p, 6048, 2332055513862455588) & 0) + (buf_set_u64(p, 6056, 7521966992817945724) & 0) + (buf_set_u64(p, 6064, 6436593103722913903) & 0) + (buf_set_u64(p, 6072, 6223769429869876045) & 0);
/// Populate embedded constant pool chunk init_w_95 at bytes 6080..6144 of buffer p.
effect(mmap) fn init_w_95(p:int) -> int = (buf_set_u64(p, 6080, 4703514314475655749) & 0) + (buf_set_u64(p, 6088, 7881124974157646921) & 0) + (buf_set_u64(p, 6096, 4424895985393431401) & 0) + (buf_set_u64(p, 6104, 2755675353896012580) & 0) + (buf_set_u64(p, 6112, 2338610072325733170) & 0) + (buf_set_u64(p, 6120, 7595451658492984113) & 0) + (buf_set_u64(p, 6128, 2323104544132719980) & 0) + (buf_set_u64(p, 6136, 2337980773705016690) & 0);
/// Populate embedded constant pool chunk init_w_96 at bytes 6144..6208 of buffer p.
effect(mmap) fn init_w_96(p:int) -> int = (buf_set_u64(p, 6144, 6566385129267947871) & 0) + (buf_set_u64(p, 6152, 7592827225761525024) & 0) + (buf_set_u64(p, 6160, 8026575875218612844) & 0) + (buf_set_u64(p, 6168, 2603679154673115936) & 0) + (buf_set_u64(p, 6176, 2336920843389266271) & 0) + (buf_set_u64(p, 6184, 2338619929465284903) & 0) + (buf_set_u64(p, 6192, 3035491273976392231) & 0) + (buf_set_u64(p, 6200, 7382647088337657897) & 0);
/// Populate embedded constant pool chunk init_w_97 at bytes 6208..6272 of buffer p.
effect(mmap) fn init_w_97(p:int) -> int = (buf_set_u64(p, 6208, 2316941876653270816) & 0) + (buf_set_u64(p, 6216, 4260443096512144418) & 0) + (buf_set_u64(p, 6224, 2322559303038607419) & 0) + (buf_set_u64(p, 6232, 2459031506382647140) & 0) + (buf_set_u64(p, 6240, 2323329789584297252) & 0) + (buf_set_u64(p, 6248, 2607385526161318946) & 0) + (buf_set_u64(p, 6256, 8029406301551676283) & 0) + (buf_set_u64(p, 6264, 730272976585387369) & 0);
/// Populate embedded constant pool chunk init_w_98 at bytes 6272..6336 of buffer p.
effect(mmap) fn init_w_98(p:int) -> int = (buf_set_u64(p, 6272, 2819366016988574320) & 0) + (buf_set_u64(p, 6280, 2603678888300933925) & 0) + (buf_set_u64(p, 6288, 5438980760525754199) & 0) + (buf_set_u64(p, 6296, 7883955141705816389) & 0) + (buf_set_u64(p, 6304, 4485057611244711536) & 0) + (buf_set_u64(p, 6312, 5070859963868652064) & 0) + (buf_set_u64(p, 6320, 4991125429575568457) & 0) + (buf_set_u64(p, 6328, 4419243262666301264) & 0);
/// Populate embedded constant pool chunk init_w_99 at bytes 6336..6400 of buffer p.
effect(mmap) fn init_w_99(p:int) -> int = (buf_set_u64(p, 6336, 4854687181755131940) & 0) + (buf_set_u64(p, 6344, 3539876724966577487) & 0) + (buf_set_u64(p, 6352, 2334393406560282921) & 0) + (buf_set_u64(p, 6360, 6868065590706315324) & 0) + (buf_set_u64(p, 6368, 5497002195432982860) & 0) + (buf_set_u64(p, 6376, 4910087016102371909) & 0) + (buf_set_u64(p, 6384, 6074886746290475077) & 0) + (buf_set_u64(p, 6392, 3473718307481002018) & 0);
/// Populate embedded constant pool chunk init_w_100 at bytes 6400..6464 of buffer p.
effect(mmap) fn init_w_100(p:int) -> int = (buf_set_u64(p, 6400, 2340500150379633952) & 0) + (buf_set_u64(p, 6408, 6000802551197885285) & 0) + (buf_set_u64(p, 6416, 5931051951026951007) & 0) + (buf_set_u64(p, 6424, 6432909735444766533) & 0) + (buf_set_u64(p, 6432, 7306000007520405053) & 0) + (buf_set_u64(p, 6440, 6868065590708106096) & 0) + (buf_set_u64(p, 6448, 4334750187807657795) & 0) + (buf_set_u64(p, 6456, 3613644058744401973) & 0);
/// Populate embedded constant pool chunk init_w_101 at bytes 6464..6528 of buffer p.
effect(mmap) fn init_w_101(p:int) -> int = (buf_set_u64(p, 6464, 3539957303453491259) & 0) + (buf_set_u64(p, 6472, 7811889889137205307) & 0) + (buf_set_u64(p, 6480, 8223640347449303141) & 0) + (buf_set_u64(p, 6488, 6854604171000439141) & 0) + (buf_set_u64(p, 6496, 2331492951124896873) & 0) + (buf_set_u64(p, 6504, 7811879637446848045) & 0) + (buf_set_u64(p, 6512, 2337196821226266658) & 0) + (buf_set_u64(p, 6520, 6855642055301095779) & 0);
/// Populate embedded constant pool chunk init_w_102 at bytes 6528..6592 of buffer p.
effect(mmap) fn init_w_102(p:int) -> int = (buf_set_u64(p, 6528, 2819374764523678825) & 0) + (buf_set_u64(p, 6536, 2819381401578663273) & 0) + (buf_set_u64(p, 6544, 2966218743344015658) & 0) + (buf_set_u64(p, 6552, 2334681474402512928) & 0) + (buf_set_u64(p, 6560, 2459008751495226663) & 0) + (buf_set_u64(p, 6568, 4268040404083498788) & 0) + (buf_set_u64(p, 6576, 7214831901070288160) & 0) + (buf_set_u64(p, 6584, 2603678977187212911) & 0);
/// Populate embedded constant pool chunk init_w_103 at bytes 6592..6656 of buffer p.
effect(mmap) fn init_w_103(p:int) -> int = (buf_set_u64(p, 6592, 7957688121365253975) & 0) + (buf_set_u64(p, 6600, 7017557589305947507) & 0) + (buf_set_u64(p, 6608, 2323329790106873459) & 0) + (buf_set_u64(p, 6616, 7291129138626634786) & 0) + (buf_set_u64(p, 6624, 7308325557026059374) & 0) + (buf_set_u64(p, 6632, 5911575339924876897) & 0) + (buf_set_u64(p, 6640, 5717077981444263509) & 0) + (buf_set_u64(p, 6648, 3328563050309438290) & 0);
/// Populate embedded constant pool chunk init_w_104 at bytes 6656..6720 of buffer p.
effect(mmap) fn init_w_104(p:int) -> int = (buf_set_u64(p, 6656, 3624928560925534323) & 0) + (buf_set_u64(p, 6664, 3407908043753792061) & 0) + (buf_set_u64(p, 6672, 2479358237119247730) & 0) + (buf_set_u64(p, 6680, 8389759096064736010) & 0) + (buf_set_u64(p, 6688, 3255293784575385702) & 0) + (buf_set_u64(p, 6696, 2334391181975056227) & 0) + (buf_set_u64(p, 6704, 2459008772041896741) & 0) + (buf_set_u64(p, 6712, 5928239357415924775) & 0);
/// Populate embedded constant pool chunk init_w_105 at bytes 6720..6784 of buffer p.
effect(mmap) fn init_w_105(p:int) -> int = (buf_set_u64(p, 6720, 5717078002464989735) & 0) + (buf_set_u64(p, 6728, 8751185043427117906) & 0) + (buf_set_u64(p, 6736, 7435001399427752799) & 0) + (buf_set_u64(p, 6744, 6279186807982794611) & 0) + (buf_set_u64(p, 6752, 3563602325552190031) & 0) + (buf_set_u64(p, 6760, 8577705992897979694) & 0) + (buf_set_u64(p, 6768, 6000563957007149416) & 0) + (buf_set_u64(p, 6776, 3251709300438081597) & 0);
/// Populate embedded constant pool chunk init_w_106 at bytes 6784..6848 of buffer p.
effect(mmap) fn init_w_106(p:int) -> int = (buf_set_u64(p, 6784, 2337196821227315314) & 0) + (buf_set_u64(p, 6792, 2819366016988574320) & 0) + (buf_set_u64(p, 6800, 2675261759432764704) & 0) + (buf_set_u64(p, 6808, 2840966690435508083) & 0) + (buf_set_u64(p, 6816, 2334393406561729314) & 0) + (buf_set_u64(p, 6824, 6868065590706315324) & 0) + (buf_set_u64(p, 6832, 8073303023055292742) & 0) + (buf_set_u64(p, 6840, 2316856157717555570) & 0);
/// Populate embedded constant pool chunk init_w_107 at bytes 6848..6912 of buffer p.
effect(mmap) fn init_w_107(p:int) -> int = (buf_set_u64(p, 6848, 7957694959391485229) & 0) + (buf_set_u64(p, 6856, 7166121103913394291) & 0) + (buf_set_u64(p, 6864, 2319670963284831329) & 0) + (buf_set_u64(p, 6872, 8241987958600838445) & 0) + (buf_set_u64(p, 6880, 6662069000490807853) & 0) + (buf_set_u64(p, 6888, 2459033705801983854) & 0) + (buf_set_u64(p, 6896, 8865936411595199012) & 0) + (buf_set_u64(p, 6904, 2334681474402512906) & 0);
/// Populate embedded constant pool chunk init_w_108 at bytes 6912..6976 of buffer p.
effect(mmap) fn init_w_108(p:int) -> int = (buf_set_u64(p, 6912, 8026308632745551143) & 0) + (buf_set_u64(p, 6920, 8297073508482642029) & 0) + (buf_set_u64(p, 6928, 2605088430953276704) & 0) + (buf_set_u64(p, 6936, 2461026179135132228) & 0) + (buf_set_u64(p, 6944, 5427487736622162464) & 0) + (buf_set_u64(p, 6952, 7160575465029002543) & 0) + (buf_set_u64(p, 6960, 2842729238918948204) & 0) + (buf_set_u64(p, 6968, 5931055047057219618) & 0);
/// Populate embedded constant pool chunk init_w_109 at bytes 6976..7040 of buffer p.
effect(mmap) fn init_w_109(p:int) -> int = (buf_set_u64(p, 6976, 7290820322527227723) & 0) + (buf_set_u64(p, 6984, 7595451656966727276) & 0) + (buf_set_u64(p, 6992, 2323104544132719980) & 0) + (buf_set_u64(p, 7000, 2337980773705016690) & 0) + (buf_set_u64(p, 7008, 8246126580508670829) & 0) + (buf_set_u64(p, 7016, 3251641951072841321) & 0) + (buf_set_u64(p, 7024, 2842656611055789101) & 0) + (buf_set_u64(p, 7032, 4261011547157373472) & 0);
/// Populate embedded constant pool chunk init_w_110 at bytes 7040..7104 of buffer p.
effect(mmap) fn init_w_110(p:int) -> int = (buf_set_u64(p, 7040, 2322767127832912928) & 0) + (buf_set_u64(p, 7048, 5280012411502601250) & 0) + (buf_set_u64(p, 7056, 7598258710155314508) & 0) + (buf_set_u64(p, 7064, 3255293458078135406) & 0) + (buf_set_u64(p, 7072, 2338334056324228466) & 0) + (buf_set_u64(p, 7080, 7809632575167471664) & 0) + (buf_set_u64(p, 7088, 3255293501028659809) & 0) + (buf_set_u64(p, 7096, 8227357857031480179) & 0);
/// Populate embedded constant pool chunk init_w_111 at bytes 7104..7168 of buffer p.
effect(mmap) fn init_w_111(p:int) -> int = (buf_set_u64(p, 7104, 2841310070022959973) & 0) + (buf_set_u64(p, 7112, 5918893332148288778) & 0) + (buf_set_u64(p, 7120, 2335242894152191573) & 0) + (buf_set_u64(p, 7128, 730200302096098338) & 0) + (buf_set_u64(p, 7136, 5644508023123634291) & 0) + (buf_set_u64(p, 7144, 2603710816444883506) & 0) + (buf_set_u64(p, 7152, 6869202533745959464) & 0) + (buf_set_u64(p, 7160, 7380385434742966596) & 0);
/// Populate embedded constant pool chunk init_w_112 at bytes 7168..7232 of buffer p.
effect(mmap) fn init_w_112(p:int) -> int = (buf_set_u64(p, 7168, 8247621633128492904) & 0) + (buf_set_u64(p, 7176, 7955998172665818469) & 0) + (buf_set_u64(p, 7184, 6878806862527162159) & 0) + (buf_set_u64(p, 7192, 7380385139263895653) & 0) + (buf_set_u64(p, 7200, 6075161636558217250) & 0) + (buf_set_u64(p, 7208, 8242558390099330143) & 0) + (buf_set_u64(p, 7216, 8247621641701716073) & 0) + (buf_set_u64(p, 7224, 6877954509422144869) & 0);
/// Populate embedded constant pool chunk init_w_113 at bytes 7232..7296 of buffer p.
effect(mmap) fn init_w_113(p:int) -> int = (buf_set_u64(p, 7232, 6874027268401554802) & 0) + (buf_set_u64(p, 7240, 7380385139414623603) & 0) + (buf_set_u64(p, 7248, 3630297618525790242) & 0) + (buf_set_u64(p, 7256, 5931055046973208117) & 0) + (buf_set_u64(p, 7264, 7290819223015599947) & 0) + (buf_set_u64(p, 7272, 3623157042054850156) & 0) + (buf_set_u64(p, 7280, 5715670606207525437) & 0) + (buf_set_u64(p, 7288, 8299943112900301903) & 0);
/// Populate embedded constant pool chunk init_w_114 at bytes 7296..7360 of buffer p.
effect(mmap) fn init_w_114(p:int) -> int = (buf_set_u64(p, 7296, 3275369751335300197) & 0) + (buf_set_u64(p, 7304, 3419189986777527664) & 0) + (buf_set_u64(p, 7312, 7304684007632824674) & 0) + (buf_set_u64(p, 7320, 3342626916210275950) & 0) + (buf_set_u64(p, 7328, 5918893331683109989) & 0) + (buf_set_u64(p, 7336, 3409868425878851407) & 0) + (buf_set_u64(p, 7344, 3419204568258601843) & 0) + (buf_set_u64(p, 7352, 3419189986777527664) & 0);
/// Populate embedded constant pool chunk init_w_115 at bytes 7360..7424 of buffer p.
effect(mmap) fn init_w_115(p:int) -> int = (buf_set_u64(p, 7360, 7018134777293140839) & 0) + (buf_set_u64(p, 7368, 3345155711584658803) & 0) + (buf_set_u64(p, 7376, 8299339304353033317) & 0) + (buf_set_u64(p, 7384, 2603678951766385000) & 0) + (buf_set_u64(p, 7392, 8391735729592618839) & 0) + (buf_set_u64(p, 7400, 2461536494635265586) & 0) + (buf_set_u64(p, 7408, 2463829791176940298) & 0) + (buf_set_u64(p, 7416, 2464111266153643296) & 0);
/// Populate embedded constant pool chunk init_w_116 at bytes 7424..7488 of buffer p.
effect(mmap) fn init_w_116(p:int) -> int = (buf_set_u64(p, 7424, 2340500150379633952) & 0) + (buf_set_u64(p, 7432, 6000802551197885285) & 0) + (buf_set_u64(p, 7440, 5931051951026951007) & 0) + (buf_set_u64(p, 7448, 6432909735444766533) & 0) + (buf_set_u64(p, 7456, 8029390697666790973) & 0) + (buf_set_u64(p, 7464, 7596853926513960046) & 0) + (buf_set_u64(p, 7472, 2603189889196583278) & 0) + (buf_set_u64(p, 7480, 5198315316813246792) & 0);
/// Populate embedded constant pool chunk init_w_117 at bytes 7488..7552 of buffer p.
effect(mmap) fn init_w_117(p:int) -> int = (buf_set_u64(p, 7488, 2322505172672062002) & 0) + (buf_set_u64(p, 7496, 2322504048301406309) & 0) + (buf_set_u64(p, 7504, 2467210923099556477) & 0) + (buf_set_u64(p, 7512, 5279449478897553956) & 0) + (buf_set_u64(p, 7520, 8027778951532457810) & 0) + (buf_set_u64(p, 7528, 3271146553073300595) & 0) + (buf_set_u64(p, 7536, 7435282908709876583) & 0) + (buf_set_u64(p, 7544, 7809078353464418163) & 0);
/// Populate embedded constant pool chunk init_w_118 at bytes 7552..7616 of buffer p.
effect(mmap) fn init_w_118(p:int) -> int = (buf_set_u64(p, 7552, 5695402502063992421) & 0) + (buf_set_u64(p, 7560, 6075161636558224708) & 0) + (buf_set_u64(p, 7568, 7810775775825183839) & 0) + (buf_set_u64(p, 7576, 8462313678005299302) & 0) + (buf_set_u64(p, 7584, 7593684094398850418) & 0) + (buf_set_u64(p, 7592, 6873741387022937966) & 0) + (buf_set_u64(p, 7600, 7380385139280405874) & 0) + (buf_set_u64(p, 7608, 6360594873015667234) & 0);
/// Populate embedded constant pool chunk init_w_119 at bytes 7616..7680 of buffer p.
effect(mmap) fn init_w_119(p:int) -> int = (buf_set_u64(p, 7616, 5714876767303189317) & 0) + (buf_set_u64(p, 7624, 7310238650615488340) & 0) + (buf_set_u64(p, 7632, 8083244945339082348) & 0) + (buf_set_u64(p, 7640, 7075000426602787445) & 0) + (buf_set_u64(p, 7648, 7954869266076888681) & 0) + (buf_set_u64(p, 7656, 7290874134222167926) & 0) + (buf_set_u64(p, 7664, 4706301339219682924) & 0) + (buf_set_u64(p, 7672, 2320539584680840003) & 0);
/// Populate embedded constant pool chunk init_w_120 at bytes 7680..7744 of buffer p.
effect(mmap) fn init_w_120(p:int) -> int = (buf_set_u64(p, 7680, 2603679252061630513) & 0) + (buf_set_u64(p, 7688, 4847377628909686341) & 0) + (buf_set_u64(p, 7696, 5427487736621834274) & 0) + (buf_set_u64(p, 7704, 7810699918686121775) & 0) + (buf_set_u64(p, 7712, 6279181302337905254) & 0) + (buf_set_u64(p, 7720, 3347429543438406223) & 0) + (buf_set_u64(p, 7728, 6000292282021865826) & 0) + (buf_set_u64(p, 7736, 4922192646860186173) & 0);
/// Populate embedded constant pool chunk init_w_121 at bytes 7744..7808 of buffer p.
effect(mmap) fn init_w_121(p:int) -> int = (buf_set_u64(p, 7744, 2322766916439580706) & 0) + (buf_set_u64(p, 7752, 8011705079005914146) & 0) + (buf_set_u64(p, 7760, 2315534557319689333) & 0) + (buf_set_u64(p, 7768, 7233174017379344508) & 0) + (buf_set_u64(p, 7776, 8318827349058661664) & 0) + (buf_set_u64(p, 7784, 4284176025083912308) & 0) + (buf_set_u64(p, 7792, 2334681474402512928) & 0) + (buf_set_u64(p, 7800, 7360045212526388519) & 0);
/// Populate embedded constant pool chunk init_w_122 at bytes 7808..7872 of buffer p.
effect(mmap) fn init_w_122(p:int) -> int = (buf_set_u64(p, 7808, 9016271473164382825) & 0) + (buf_set_u64(p, 7816, 4847368913979843113) & 0) + (buf_set_u64(p, 7824, 3616446791647774036) & 0) + (buf_set_u64(p, 7832, 6000292393685900042) & 0) + (buf_set_u64(p, 7840, 6360529777719058466) & 0) + (buf_set_u64(p, 7848, 2315488222978983248) & 0) + (buf_set_u64(p, 7856, 7286959576543141981) & 0) + (buf_set_u64(p, 7864, 6868912068568770659) & 0);
/// Populate embedded constant pool chunk init_w_123 at bytes 7872..7936 of buffer p.
effect(mmap) fn init_w_123(p:int) -> int = (buf_set_u64(p, 7872, 4995142160300726611) & 0) + (buf_set_u64(p, 7880, 4420641789967685215) & 0) + (buf_set_u64(p, 7888, 8390038019231007046) & 0) + (buf_set_u64(p, 7896, 8675375799216514109) & 0) + (buf_set_u64(p, 7904, 2611353745851901296) & 0) + (buf_set_u64(p, 7912, 4919430815874570309) & 0) + (buf_set_u64(p, 7920, 7286889283661471778) & 0) + (buf_set_u64(p, 7928, 9016271536179669368) & 0);
/// Populate embedded constant pool chunk init_w_124 at bytes 7936..8000 of buffer p.
effect(mmap) fn init_w_124(p:int) -> int = (buf_set_u64(p, 7936, 5125694988765848842) & 0) + (buf_set_u64(p, 7944, 5716285418716225363) & 0) + (buf_set_u64(p, 7952, 4782617411505309010) & 0) + (buf_set_u64(p, 7960, 5999164402703288661) & 0) + (buf_set_u64(p, 7968, 7308345369542074451) & 0) + (buf_set_u64(p, 7976, 6074886746286603635) & 0) + (buf_set_u64(p, 7984, 4910117059756909600) & 0) + (buf_set_u64(p, 7992, 6074886746290475077) & 0);
/// Populate embedded constant pool chunk init_w_125 at bytes 8000..8064 of buffer p.
effect(mmap) fn init_w_125(p:int) -> int = (buf_set_u64(p, 8000, 8462954457077212192) & 0) + (buf_set_u64(p, 8008, 2892504370793226341) & 0) + (buf_set_u64(p, 8016, 6075436514988467234) & 0) + (buf_set_u64(p, 8024, 8247621641145238623) & 0) + (buf_set_u64(p, 8032, 6877954509422144869) & 0) + (buf_set_u64(p, 8040, 7810700142124299110) & 0) + (buf_set_u64(p, 8048, 5931055046973203046) & 0) + (buf_set_u64(p, 8056, 7290819223015599947) & 0);
/// Populate embedded constant pool chunk init_w_126 at bytes 8064..8128 of buffer p.
effect(mmap) fn init_w_126(p:int) -> int = (buf_set_u64(p, 8064, 7526394870796281452) & 0) + (buf_set_u64(p, 8072, 3551128151502697057) & 0) + (buf_set_u64(p, 8080, 4995094782955320096) & 0) + (buf_set_u64(p, 8088, 2334668950606586451) & 0) + (buf_set_u64(p, 8096, 3251636465286914139) & 0) + (buf_set_u64(p, 8104, 2322552425684169836) & 0) + (buf_set_u64(p, 8112, 7521966898115078260) & 0) + (buf_set_u64(p, 8120, 7306916068409352303) & 0);
/// Populate embedded constant pool chunk init_w_127 at bytes 8128..8192 of buffer p.
effect(mmap) fn init_w_127(p:int) -> int = (buf_set_u64(p, 8128, 7956025594903535674) & 0) + (buf_set_u64(p, 8136, 8315166010923316329) & 0) + (buf_set_u64(p, 8144, 8458459821047491956) & 0) + (buf_set_u64(p, 8152, 7598247080894950505) & 0) + (buf_set_u64(p, 8160, 2462956821866707302) & 0) + (buf_set_u64(p, 8168, 7599935465653157408) & 0) + (buf_set_u64(p, 8176, 5983710941893763188) & 0) + (buf_set_u64(p, 8184, 730200120850465365) & 0);
/// Populate embedded constant pool chunk init_w_128 at bytes 8192..8256 of buffer p.
effect(mmap) fn init_w_128(p:int) -> int = (buf_set_u64(p, 8192, 7017464139424032883) & 0) + (buf_set_u64(p, 8200, 4779817994180126067) & 0) + (buf_set_u64(p, 8208, 7597125114943578146) & 0) + (buf_set_u64(p, 8216, 7592897917747210612) & 0) + (buf_set_u64(p, 8224, 2468012324791019886) & 0) + (buf_set_u64(p, 8232, 7306930317854194464) & 0) + (buf_set_u64(p, 8240, 2317493934570173555) & 0) + (buf_set_u64(p, 8248, 7306930319282957667) & 0);
/// Populate embedded constant pool chunk init_w_129 at bytes 8256..8320 of buffer p.
effect(mmap) fn init_w_129(p:int) -> int = (buf_set_u64(p, 8256, 2459075847858910323) & 0) + (buf_set_u64(p, 8264, 7064524090612269092) & 0) + (buf_set_u64(p, 8272, 6076211495147694453) & 0) + (buf_set_u64(p, 8280, 2463790200623813199) & 0) + (buf_set_u64(p, 8288, 4420655031284736059) & 0) + (buf_set_u64(p, 8296, 6147167454732887074) & 0) + (buf_set_u64(p, 8304, 2322487635884522836) & 0) + (buf_set_u64(p, 8312, 734966848498002035) & 0);
/// Populate embedded constant pool chunk init_w_130 at bytes 8320..8384 of buffer p.
effect(mmap) fn init_w_130(p:int) -> int = (buf_set_u64(p, 8320, 5496185129411041349) & 0) + (buf_set_u64(p, 8328, 2461819875787753281) & 0) + (buf_set_u64(p, 8336, 7599088108103885578) & 0) + (buf_set_u64(p, 8344, 5716285241696478316) & 0) + (buf_set_u64(p, 8352, 5639953837338019154) & 0) + (buf_set_u64(p, 8360, 5702720549568467540) & 0) + (buf_set_u64(p, 8368, 8505675971001734229) & 0) + (buf_set_u64(p, 8376, 7142754610395574885) & 0);
/// Populate embedded constant pool chunk init_w_131 at bytes 8384..8448 of buffer p.
effect(mmap) fn init_w_131(p:int) -> int = (buf_set_u64(p, 8384, 7379555244526494829) & 0) + (buf_set_u64(p, 8392, 2317429706690601081) & 0) + (buf_set_u64(p, 8400, 7950298239895888741) & 0) + (buf_set_u64(p, 8408, 8463143783581576811) & 0) + (buf_set_u64(p, 8416, 7236828773846311778) & 0) + (buf_set_u64(p, 8424, 2315486092656386106) & 0) + (buf_set_u64(p, 8432, 7599935560294213182) & 0) + (buf_set_u64(p, 8440, 7280696872727093364) & 0);
/// Populate embedded constant pool chunk init_w_132 at bytes 8448..8508 of buffer p.
effect(mmap) fn init_w_132(p:int) -> int = (buf_set_u64(p, 8448, 6868911922169995635) & 0) + (buf_set_u64(p, 8456, 4995142160300726611) & 0) + (buf_set_u64(p, 8464, 5284202714739393887) & 0) + (buf_set_u64(p, 8472, 23453963051156556) & 0) + (buf_set_u64(p, 8480, 6076285368299115335) & 0) + (buf_set_u64(p, 8488, 6864948480528699983) & 0) + (buf_set_u64(p, 8496, 4703514224382006594) & 0) + w29_symstore_b_k_put_u32_le(p, 8504, 674889);
/// Run pool initializer group init_g_0 covering chunks init_w_0..init_w_15.
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p) + init_w_4(p) + init_w_5(p) + init_w_6(p) + init_w_7(p) + init_w_8(p) + init_w_9(p) + init_w_10(p) + init_w_11(p) + init_w_12(p) + init_w_13(p) + init_w_14(p) + init_w_15(p);
/// Run pool initializer group init_g_1 covering chunks init_w_16..init_w_31.
effect(mmap) fn init_g_1(p:int) -> int = init_w_16(p) + init_w_17(p) + init_w_18(p) + init_w_19(p) + init_w_20(p) + init_w_21(p) + init_w_22(p) + init_w_23(p) + init_w_24(p) + init_w_25(p) + init_w_26(p) + init_w_27(p) + init_w_28(p) + init_w_29(p) + init_w_30(p) + init_w_31(p);
/// Run pool initializer group init_g_2 covering chunks init_w_32..init_w_47.
effect(mmap) fn init_g_2(p:int) -> int = init_w_32(p) + init_w_33(p) + init_w_34(p) + init_w_35(p) + init_w_36(p) + init_w_37(p) + init_w_38(p) + init_w_39(p) + init_w_40(p) + init_w_41(p) + init_w_42(p) + init_w_43(p) + init_w_44(p) + init_w_45(p) + init_w_46(p) + init_w_47(p);
/// Run pool initializer group init_g_3 covering chunks init_w_48..init_w_63.
effect(mmap) fn init_g_3(p:int) -> int = init_w_48(p) + init_w_49(p) + init_w_50(p) + init_w_51(p) + init_w_52(p) + init_w_53(p) + init_w_54(p) + init_w_55(p) + init_w_56(p) + init_w_57(p) + init_w_58(p) + init_w_59(p) + init_w_60(p) + init_w_61(p) + init_w_62(p) + init_w_63(p);
/// Run pool initializer group init_g_4 covering chunks init_w_64..init_w_79.
effect(mmap) fn init_g_4(p:int) -> int = init_w_64(p) + init_w_65(p) + init_w_66(p) + init_w_67(p) + init_w_68(p) + init_w_69(p) + init_w_70(p) + init_w_71(p) + init_w_72(p) + init_w_73(p) + init_w_74(p) + init_w_75(p) + init_w_76(p) + init_w_77(p) + init_w_78(p) + init_w_79(p);
/// Run pool initializer group init_g_5 covering chunks init_w_80..init_w_95.
effect(mmap) fn init_g_5(p:int) -> int = init_w_80(p) + init_w_81(p) + init_w_82(p) + init_w_83(p) + init_w_84(p) + init_w_85(p) + init_w_86(p) + init_w_87(p) + init_w_88(p) + init_w_89(p) + init_w_90(p) + init_w_91(p) + init_w_92(p) + init_w_93(p) + init_w_94(p) + init_w_95(p);
/// Run pool initializer group init_g_6 covering chunks init_w_96..init_w_111.
effect(mmap) fn init_g_6(p:int) -> int = init_w_96(p) + init_w_97(p) + init_w_98(p) + init_w_99(p) + init_w_100(p) + init_w_101(p) + init_w_102(p) + init_w_103(p) + init_w_104(p) + init_w_105(p) + init_w_106(p) + init_w_107(p) + init_w_108(p) + init_w_109(p) + init_w_110(p) + init_w_111(p);
/// Run pool initializer group init_g_7 covering chunks init_w_112..init_w_127.
effect(mmap) fn init_g_7(p:int) -> int = init_w_112(p) + init_w_113(p) + init_w_114(p) + init_w_115(p) + init_w_116(p) + init_w_117(p) + init_w_118(p) + init_w_119(p) + init_w_120(p) + init_w_121(p) + init_w_122(p) + init_w_123(p) + init_w_124(p) + init_w_125(p) + init_w_126(p) + init_w_127(p);
/// Run pool initializer group init_g_8 covering chunks init_w_128..init_w_132.
effect(mmap) fn init_g_8(p:int) -> int = init_w_128(p) + init_w_129(p) + init_w_130(p) + init_w_131(p) + init_w_132(p);
/// Aggregate and invoke all constant pool initializer groups init_g_0..init_g_8.
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p) + init_g_4(p) + init_g_5(p) + init_g_6(p) + init_g_7(p) + init_g_8(p);
/// Initialize the complete embedded constant pool in mapped buffer p.
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint verifying symbol store build determinism and digests.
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
  let uc = w29_symstore_b_k_put_u64_le(ctx, 0, pool) + w29_symstore_b_k_put_u64_le(ctx, 8, st) + w29_symstore_b_k_put_u64_le(ctx, 16, pfd) + w29_symstore_b_k_put_u64_le(ctx, 24, wstat) + w29_symstore_b_k_put_u64_le(ctx, 32, argv) + w29_symstore_b_k_put_u64_le(ctx, 40, envp) + w29_symstore_b_k_put_u64_le(ctx, 48, out_b) + w29_symstore_b_k_put_u64_le(ctx, 56, 65536) in
  let ue = w29_symstore_b_k_put_u64_le(envp, 0, pool + 13) + w29_symstore_b_k_put_u64_le(envp, 8, 0) in
  let rc = run_sh(ctx + (uc + ue) * 0, pool + 79) in
  let ok = has_tok(ctx, pool + 8453, 26) in
  let nout = w29_symstore_b_k_get_u64_le(ctx, 96) in
  rc != 0 || ok < 0 ? fail_msg(pool + 8480 + (rc + ok + nout) * 0, 1) :
  let w = sys_write(1, out_b + (rc + ok) * 0, nout) in
  sys_exit(0 + w * 0);
