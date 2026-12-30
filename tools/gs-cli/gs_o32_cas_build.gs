// tools/gs-cli/gs_o32_cas_build.gs
// Phase 1 Revolution Core: Zero-Shell Pure-GS Content-Addressed Incremental Build Driver
// Zero libc, zero /bin/sh, DET=2/2, EF_PROC (fork+execve+wait4) + EF_TIME (CLOCK_MONOTONIC)
//
// CLI:
//   gs_o32_cas_build selftest
//   gs_o32_cas_build <src.gs> <cache_dir> <out.elf>
//
// Output:
//   GS_CAS_BUILD status=HIT|MISS elapsed_us=<N> bytes=<B> key=<32hex>

import "std/slice.gs"

/// Read unsigned byte from buffer at the given offset.
effect(mmap) fn w27_o32b_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write low 8 bits of value v to buffer at the given offset.
effect(mmap) fn w27_o32b_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Write little-endian 64-bit integer v to buffer at the given offset.
effect(mmap) fn w27_o32b_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Return length of null-terminated C string at pointer p.
effect(mmap) fn w27_o32b_cstr_len(p:int) -> int = bslice_cstr_len(p, 512);

/// Loop step helper accumulating copy state.
effect(mmap) fn w27_o32b_copy_step(acc:int, i:int, base:int) -> int =
  let src = buf_u64(base, 0) in
  let dst = buf_u64(base, 8) in
  acc + w27_o32b_sb(dst, i, w27_o32b_ub(src, i));

/// Copy copy bytes bytes into the destination buffer.
effect(mmap) fn w27_o32b_copy_bytes(base:int, dst:int, src:int, n:int) -> int =
  let u0 = buf_set_u64(base, 0, src) in
  let u1 = buf_set_u64(base, 8, dst) in
  let u2 = iterate(w27_o32b_copy_step, n, 0, base) in
  n + ((u0 + u1 + u2) & 0);

// Dual 64-bit content hash (128-bit CAS key)
/// Iterative step helper for hash a.
effect(mmap) fn hash_a_step(h:int, i:int, src:int) -> int =
  let c = w27_o32b_ub(src, i) in
  ((h ^ c) * 1099511628211) & 9223372036854775807;

/// Mix one byte c into hash a.
effect(mmap) fn hash_a1(h:int, c:int) -> int =
  ((h ^ c) * 1099511628211) & 9223372036854775807;

/// 8-byte unrolled step helper for hash a (bit-identical to hash_a_step).
effect(mmap) fn hash_a8_step(h:int, i:int, src:int) -> int =
  let w = buf_u64(src, i << 3) in
  let h0 = hash_a1(h, w & 255) in
  let h1 = hash_a1(h0, (w >> 8) & 255) in
  let h2 = hash_a1(h1, (w >> 16) & 255) in
  let h3 = hash_a1(h2, (w >> 24) & 255) in
  let h4 = hash_a1(h3, (w >> 32) & 255) in
  let h5 = hash_a1(h4, (w >> 40) & 255) in
  let h6 = hash_a1(h5, (w >> 48) & 255) in
  hash_a1(h6, (w >> 56) & 255);

/// Compute hash a over src[0..slen-1] using 8-byte unrolled blocks + tail.
effect(mmap) fn hash_a_fast(src:int, slen:int, seed:int) -> int =
  let q = slen >> 3 in
  let rem = slen & 7 in
  let hq = q > 0 ? iterate(hash_a8_step, q, seed, src) : seed in
  rem > 0 ? iterate(hash_a_step, rem, hq, src + (q << 3)) : hq;

/// Iterative step helper for hash b.
effect(mmap) fn hash_b_step(h:int, i:int, src:int) -> int =
  let c = w27_o32b_ub(src, i) in
  (((h * 6364136223846793005) + 1442695040888963407) ^ (c + i * 131)) & 9223372036854775807;

/// Mix one byte c at index idx into hash b.
effect(mmap) fn hash_b1(h:int, c:int, idx:int) -> int =
  (((h * 6364136223846793005) + 1442695040888963407) ^ (c + idx * 131)) & 9223372036854775807;

/// 8-byte unrolled step helper for hash b (bit-identical to hash_b_step).
effect(mmap) fn hash_b8_step(h:int, i:int, src:int) -> int =
  let o = i << 3 in
  let w = buf_u64(src, o) in
  let h0 = hash_b1(h, w & 255, o) in
  let h1 = hash_b1(h0, (w >> 8) & 255, o + 1) in
  let h2 = hash_b1(h1, (w >> 16) & 255, o + 2) in
  let h3 = hash_b1(h2, (w >> 24) & 255, o + 3) in
  let h4 = hash_b1(h3, (w >> 32) & 255, o + 4) in
  let h5 = hash_b1(h4, (w >> 40) & 255, o + 5) in
  let h6 = hash_b1(h5, (w >> 48) & 255, o + 6) in
  hash_b1(h6, (w >> 56) & 255, o + 7);

/// Compute hash b over src[0..slen-1] using 8-byte unrolled blocks + tail.
effect(mmap) fn hash_b_fast(src:int, slen:int, seed:int) -> int =
  let q = slen >> 3 in
  let off = q << 3 in
  let rem = slen & 7 in
  let h0 = q > 0 ? iterate(hash_b8_step, q, seed, src) : seed in
  let h1 = rem > 0 ? hash_b1(h0, w27_o32b_ub(src, off), off) : h0 in
  let h2 = rem > 1 ? hash_b1(h1, w27_o32b_ub(src, off + 1), off + 1) : h1 in
  let h3 = rem > 2 ? hash_b1(h2, w27_o32b_ub(src, off + 2), off + 2) : h2 in
  let h4 = rem > 3 ? hash_b1(h3, w27_o32b_ub(src, off + 3), off + 3) : h3 in
  let h5 = rem > 4 ? hash_b1(h4, w27_o32b_ub(src, off + 4), off + 4) : h4 in
  let h6 = rem > 5 ? hash_b1(h5, w27_o32b_ub(src, off + 5), off + 5) : h5 in
  rem > 6 ? hash_b1(h6, w27_o32b_ub(src, off + 6), off + 6) : h6;

/// Format hex ch into the output buffer.
/// Loop step helper accumulating write hex16 state.
effect(mmap) fn write_hex16_step(acc:int, i:int, base:int) -> int =
  let val = buf_u64(base, 16) in
  let dst = buf_u64(base, 24) in
  let shift = (15 - i) * 4 in
  acc + w27_o32b_sb(dst, i, bslice_hex_ch((val >> shift) & 15));

/// Write hex16 into the target buffer or fd.
effect(mmap) fn write_hex16(base:int, dst:int, val:int) -> int =
  let u0 = buf_set_u64(base, 16, val) in
  let u1 = buf_set_u64(base, 24, dst) in
  let u2 = iterate(write_hex16_step, 16, 0, base) in
  16 + ((u0 + u1 + u2) & 0);

/// Perform compute cas key (effect: mmap).
effect(mmap) fn compute_cas_key(base:int, src:int, slen:int, key_dst:int) -> int =
  let ha = hash_a_fast(src, slen, 2166136261 ^ slen) in
  let hb = hash_b_fast(src, slen, 1315423911 ^ (slen * 2654435761)) in
  let u0 = write_hex16(base, key_dst, ha) in
  let u1 = write_hex16(base, key_dst + 16, hb) in
  let u2 = w27_o32b_sb(key_dst, 32, 0) in
  32 + ((u0 + u1 + u2) & 0);

// Fail-closed ELF64 header check (\x7fELF, class=2)
/// Predicate checking whether valid elf64 holds.
effect(mmap) fn w27_o32b_is_valid_elf64(buf:int, sz:int) -> int =
  (sz >= 120 && w27_o32b_ub(buf, 0) == 127 && w27_o32b_ub(buf, 1) == 69 &&
   w27_o32b_ub(buf, 2) == 76 && w27_o32b_ub(buf, 3) == 70 && w27_o32b_ub(buf, 4) == 2) ? 1 : 0;

// Read entire file into buf (up to cap bytes, returns bytes read or <0 on error)
/// Loop step helper accumulating read loop state.
effect(mmap, fs_ro, read) fn w27_o32b_read_loop_step(acc:int, i:int, base:int) -> int =
  acc < 0 ? acc :
  let done = buf_u64(base, 32) in
  done != 0 ? acc :
  let fd = buf_u64(base, 40) in
  let dst = buf_u64(base, 48) in
  let cap = buf_u64(base, 56) in
  let rem = cap - acc in
  rem <= 0 ? (let u = w27_o32b_wr64(base, 32, 1) in acc + (u & 0)) :
  let chunk = rem > 65536 ? 65536 : rem in
  let r = sys_read(fd, dst + acc, chunk) in
  r < 0 ? (0 - 1) :
  r == 0 ? (let u = w27_o32b_wr64(base, 32, 1) in acc + (u & 0)) :
  r > chunk ? (let u = w27_o32b_wr64(base, 32, 1) in acc + (u & 0)) :
  acc + r;

/// Perform gocbw16 read file all (effect: mmap, fs_ro, read).
effect(mmap, fs_ro, read) fn gocbw16_read_file_all(base:int, path:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let u0 = buf_set_u64(base, 32, 0) in
  let u1 = buf_set_u64(base, 40, fd) in
  let u2 = buf_set_u64(base, 48, dst) in
  let u3 = buf_set_u64(base, 56, cap) in
  let n = iterate(w27_o32b_read_loop_step, 32, 0, base) in
  let uc = sys_close(fd) in
  n + ((u0 + u1 + u2 + u3 + uc) & 0);

/// Step helper writing remaining bytes of a single 64 KiB chunk.
effect(mmap, fs_rw, write) fn cas_write_all_step(acc:int, i:int, base:int) -> int =
  acc < 0 ? acc :
  let rem = buf_u64(base + 655360, 24) - acc in
  rem <= 0 ? acc :
  let fd = buf_u64(base + 655360, 0) in
  let buf = buf_u64(base + 655360, 8) in
  let w = sys_write(fd, buf + acc, rem) in
  w <= 0 ? (0 - 1) :
  w > rem ? (0 - 1) :
  acc + w;

/// Write exactly n bytes from buf to fd, handling short writes (fail-closed).
effect(mmap, fs_rw, write) fn cas_write_all(base:int, fd:int, buf:int, n:int) -> int =
  n < 0 ? (0 - 1) :
  n == 0 ? 0 :
  let u0 = buf_set_u64(base + 655360, 0, fd) in
  let u1 = buf_set_u64(base + 655360, 8, buf) in
  let u2 = buf_set_u64(base + 655360, 24, n) in
  let written = iterate(cas_write_all_step, 64, 0, base) in
  (written == n ? 0 : (0 - 1)) + ((u0 + u1 + u2) & 0);

/// Loop step streaming 64 KiB chunks from src_fd to dst_fd (fail-closed on partial/error).
effect(mmap, fs_ro, fs_rw, read, write) fn cas_stream_copy_step(acc:int, i:int, base:int) -> int =
  acc < 0 ? acc :
  let done = buf_u64(base, 32) in
  done != 0 ? acc :
  let src_fd = buf_u64(base, 40) in
  let dst_fd = buf_u64(base, 48) in
  let buf = buf_u64(base, 56) in
  let r = sys_read(src_fd, buf, 65536) in
  r < 0 ? (0 - 3) :
  r == 0 ? (let u = w27_o32b_wr64(base, 32, 1) in acc + (u & 0)) :
  r > 65536 ? (0 - 3) :
  let w = cas_write_all(base, dst_fd, buf, r) in
  w != 0 ? (0 - 4) :
  acc + r;

/// Stream-copy a validated ELF64 file in 64 KiB chunks (max 256 MiB, fail-closed).
/// Returns >0 total bytes copied, -1 if missing/invalid ELF64 header, <=-2 on I/O or size limit error.
effect(mmap, fs_ro, fs_rw, read, write) fn cas_stream_copy_elf(base:int, src_path:int, dst_path:int, mode:int, buf:int) -> int =
  let src_fd = sys_openat(0 - 100, src_path, 655360, 0) in
  src_fd < 0 ? (0 - 1) :
  let r0 = sys_read(src_fd, buf, 65536) in
  (r0 <= 0 || r0 > 65536 || w27_o32b_is_valid_elf64(buf, r0) != 1) ? (let uc = sys_close(src_fd) in (0 - 1) + (uc & 0)) :
  let dst_fd = sys_openat(0 - 100, dst_path, 655937, mode) in
  dst_fd < 0 ? (let uc = sys_close(src_fd) in (0 - 2) + (uc & 0)) :
  let w0 = cas_write_all(base, dst_fd, buf, r0) in
  w0 != 0 ? (let uc = sys_close(dst_fd) + sys_close(src_fd) in (0 - 4) + (uc & 0)) :
  let u0 = buf_set_u64(base, 32, 0) in
  let u1 = buf_set_u64(base, 40, src_fd) in
  let u2 = buf_set_u64(base, 48, dst_fd) in
  let u3 = buf_set_u64(base, 56, buf) in
  let n = iterate(cas_stream_copy_step, 4096, r0, base) in
  let done = buf_u64(base, 32) in
  let uc = sys_close(dst_fd) + sys_close(src_fd) in
  n < 0 ? (n + ((u0 + u1 + u2 + u3 + uc) & 0)) :
  done != 1 ? ((0 - 5) + ((u0 + u1 + u2 + u3 + uc) & 0)) :
  n + ((u0 + u1 + u2 + u3 + uc) & 0);

/// Write file all into the target buffer or fd.
effect(mmap, fs_rw, write, read) fn w27_o32b_write_file_all(path:int, buf:int, n:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, mode) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, buf, n) in
  let uc = sys_close(fd) in
  (w == n ? 0 : (0 - 2)) + (uc & 0);

// Monotonic clock in microseconds
/// Perform now us (effect: mmap, time).
effect(mmap, time) fn w27_o32b_now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  let sec = buf_u64(ts, 0) in
  let nsec = buf_u64(ts, 8) in
  sec * 1000000 + (nsec / 1000) + (r & 0);

// Decimal formatter (up to 16 digits)
/// Format fmt dec digits into the output buffer.
effect(mmap) fn fmt_dec_digits(v:int, tmp:int, idx:int) -> int =
  let d = v - (v / 10) * 10 in
  let u = w27_o32b_sb(tmp, idx, 48 + d) in
  v / 10 + (u & 0);

/// Iterative step helper for fmt dec.
effect(mmap) fn w27_o32b_fmt_dec_step(st:int, i:int, base:int) -> int =
  let v = st >> 8 in
  let cnt = st & 255 in
  (v == 0 && cnt > 0) ? st :
  let nv = fmt_dec_digits(v, base + 2400, cnt) in
  (nv << 8) | (cnt + 1);

/// Loop step helper accumulating fmt dec rev state.
effect(mmap) fn fmt_dec_rev_step(acc:int, i:int, base:int) -> int =
  let dst = buf_u64(base, 112) in
  let cnt = buf_u64(base, 120) in
  acc + w27_o32b_sb(dst, i, w27_o32b_ub(base + 2400, cnt - 1 - i));

/// Format fmt dec into the output buffer.
effect(mmap) fn fmt_dec(base:int, dst:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(w27_o32b_fmt_dec_step, 18, v << 8, base) in
  let cnt = st & 255 in
  let u0 = buf_set_u64(base, 112, dst) in
  let u1 = buf_set_u64(base, 120, cnt) in
  let u2 = iterate(fmt_dec_rev_step, cnt, 0, base) in
  cnt + ((u0 + u1 + u2) & 0);

// Static string writers for gs-seed argv (zero-shell direct execve)
/// Put seed path into the target buffer or fd.
effect(mmap) fn put_seed_path(p:int) -> int =
  let a = w27_o32b_wr64(p, 0, 8391178552680263470) + w27_o32b_wr64(p, 8, 8299416575328412018) in
  let b = buf_set_u64(p, 16, 6860733171171091813) + buf_set_u64(p, 23, 28829629447157343) in
  (a + b) & 0;

/// Put seed flags into the target buffer or fd.
effect(mmap) fn put_seed_flags(base:int) -> int =
  let f1 = base + 1280 in
  let u1 = buf_set_u64(f1, 0, 8026308938844876077) + buf_set_u64(f1, 6, 28548172761362275) in
  let f2 = base + 1312 in
  let u2 = w27_o32b_sb(f2, 0, 45) + w27_o32b_sb(f2, 1, 45) + w27_o32b_sb(f2, 2, 99) + w27_o32b_sb(f2, 3, 108) +
           buf_set_byte(f2, 4, 105) + buf_set_byte(f2, 5, 0) in
  let f3 = base + 1344 in
  let u3 = buf_set_u64(f3, 0, 7957694959391485229) + buf_set_u64(f3, 2, 32491047110534514) in
  let f4 = base + 1376 in
  let u4 = w27_o32b_sb(f4, 0, 48) + w27_o32b_sb(f4, 1, 0) in
  let f5 = base + 1408 in
  let u5 = buf_set_u64(f5, 0, 8241987958600838445) + buf_set_u64(f5, 2, 32495385077441395) in
  (u1 + u2 + u3 + u4 + u5) & 0;

/// Return 1 if argument string equals `--stdin-filter`.
effect(mmap) fn is_stdin_filter_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 116 && buf_byte(p, 4) == 100 && buf_byte(p, 5) == 105 &&
   buf_byte(p, 6) == 110 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 102 &&
   buf_byte(p, 9) == 105 && buf_byte(p, 10) == 108 && buf_byte(p, 11) == 116 &&
   buf_byte(p, 12) == 101 && buf_byte(p, 13) == 114 && buf_byte(p, 14) == 0) ? 1 : 0;

/// Return 1 if argument string equals `--cli`.
effect(mmap) fn is_cli_mode_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 108 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 0) ? 1 : 0;

/// Spawn seed compile and return status code (stdin_filter=1 omits --cli --regions 0 --scalars 0).
effect(mmap, proc, fork, execve, wait4, exit_group) fn spawn_seed_compile(base:int, src_path:int, cache_path:int, stdin_filter:int) -> int =
  let sp = base + 1024 in
  let u0 = put_seed_path(sp) in
  let u1 = put_seed_flags(base) in
  let av = base + 1536 in
  let ev = base + 1664 in
  let a0 = buf_set_u64(av, 0, sp) in
  let a1 = buf_set_u64(av, 8, base + 1280) in
  let a2 = buf_set_u64(av, 16, src_path) in
  let a3 = buf_set_u64(av, 24, cache_path) in
  let a_tail = stdin_filter == 1 ? buf_set_u64(av, 32, 0) : (
    buf_set_u64(av, 32, base + 1312) +
    buf_set_u64(av, 40, base + 1344) +
    buf_set_u64(av, 48, base + 1376) +
    buf_set_u64(av, 56, base + 1408) +
    buf_set_u64(av, 64, base + 1376) +
    buf_set_u64(av, 72, 0)
  ) in
  let e0 = buf_set_u64(ev, 0, 0) in
  let z = (u0 + u1 + a0 + a1 + a2 + a3 + a_tail + e0) & 0 in
  let pid = sys_fork() + z in
  pid < 0 ? (0 - 10) :
  pid == 0 ? (
    let ex = sys_execve(sp, av, ev) in
    sys_exit(ex != 0 ? 127 : 0)
  ) : (
    let ws = base + 96 in
    let wp = sys_wait4(pid, ws, 0, 0) in
    let st = buf_u64(ws, 0) & 65535 in
    (wp > 0 && st == 0) ? 0 : (0 - 11)
  );

/// Emit diagnostic output for print result.
effect(mmap, write) fn print_result(base:int, hit:int, elapsed_us:int, nbytes:int, key_ptr:int) -> int =
  let m = base + 2048 in
  let p0 = w27_o32b_wr64(m, 0, 4782632869059056455) + w27_o32b_wr64(m, 8, 7022364301399443797) + w27_o32b_sb(m, 16, 116) + w27_o32b_sb(m, 17, 117) + w27_o32b_sb(m, 18, 115) + w27_o32b_sb(m, 19, 61) in
  let p1 = hit == 1 ?
    (let u = w27_o32b_sb(m, 20, 72) + w27_o32b_sb(m, 21, 73) + w27_o32b_sb(m, 22, 84) in 23 + (u & 0)) :
    (let u = w27_o32b_sb(m, 20, 77) + w27_o32b_sb(m, 21, 73) + w27_o32b_sb(m, 22, 83) + w27_o32b_sb(m, 23, 83) in 24 + (u & 0)) in
  let p2 = buf_set_u64(m, p1, 7234315302948594976) + buf_set_u64(m, p1 + 4, 4428011911202042736) in
  let p3 = p1 + 12 + fmt_dec(base, m + p1 + 12, elapsed_us) in
  let p4 = w27_o32b_sb(m, p3, 32) + w27_o32b_sb(m, p3 + 1, 98) + w27_o32b_sb(m, p3 + 2, 121) + w27_o32b_sb(m, p3 + 3, 116) +
           buf_set_byte(m, p3 + 4, 101) + buf_set_byte(m, p3 + 5, 115) + buf_set_byte(m, p3 + 6, 61) in
  let p5 = p3 + 7 + fmt_dec(base, m + p3 + 7, nbytes) in
  let p6 = w27_o32b_sb(m, p5, 32) + w27_o32b_sb(m, p5 + 1, 107) + w27_o32b_sb(m, p5 + 2, 101) + w27_o32b_sb(m, p5 + 3, 121) +
           buf_set_byte(m, p5 + 4, 61) in
  let p7 = p5 + 5 + w27_o32b_copy_bytes(base, m + p5 + 5, key_ptr, 32) in
  let p8 = w27_o32b_sb(m, p7, 10) in
  let total = p7 + 1 in
  let w = sys_write(1, m + ((p0 + p2 + p4 + p6 + p8) & 0), total) in
  w == total ? 0 : 1;

/// Run selftest and return status code.
effect(mmap, write) fn w27_o32b_run_selftest(base:int) -> int =
  let b1 = base + 4096 in
  let b2 = base + 4224 in
  let u0 = w27_o32b_sb(b1, 0, 102) + w27_o32b_sb(b1, 1, 110) + w27_o32b_sb(b1, 2, 32) + w27_o32b_sb(b1, 3, 109) in
  let u1 = w27_o32b_sb(b2, 0, 102) + w27_o32b_sb(b2, 1, 110) + w27_o32b_sb(b2, 2, 32) + w27_o32b_sb(b2, 3, 120) in
  let k1 = base + 4352 in
  let k2 = base + 4416 in
  let k3 = base + 4480 in
  let r1 = compute_cas_key(base, b1, 4, k1) in
  let r2 = compute_cas_key(base, b1, 4, k2) in
  let r3 = compute_cas_key(base, b2, 4, k3) in
  (buf_u64(k1, 0) != buf_u64(k2, 0) || buf_u64(k1, 8) != buf_u64(k2, 8)) ? 11 :
  (buf_u64(k1, 0) == buf_u64(k3, 0) && buf_u64(k1, 8) == buf_u64(k3, 8)) ? 12 :
  let ebuf = base + 4608 in
  let ue = w27_o32b_sb(ebuf, 0, 127) + w27_o32b_sb(ebuf, 1, 69) + w27_o32b_sb(ebuf, 2, 76) + w27_o32b_sb(ebuf, 3, 70) + w27_o32b_sb(ebuf, 4, 2) in
  w27_o32b_is_valid_elf64(ebuf, 120) != 1 ? 13 :
  let ut = w27_o32b_sb(ebuf, 0, 0) in
  w27_o32b_is_valid_elf64(ebuf, 120) != 0 ? 14 :
  let m = base + 2048 in
  let ms = w27_o32b_wr64(m, 0, 4782632869059056455) + w27_o32b_wr64(m, 8, 5495890588908407125) + w27_o32b_wr64(m, 16, 4706366426381112390) + w27_o32b_sb(m, 24, 83) + w27_o32b_sb(m, 25, 83) + w27_o32b_sb(m, 26, 10) in
  let w = sys_write(1, m + ((u0 + u1 + r1 + r2 + r3 + ue + ut + ms) & 0), 27) in
  w == 27 ? 0 : 15;

// Check if arg is "--peer"
/// Predicate checking whether peer flag holds.
effect(mmap) fn is_peer_flag(p:int) -> int =
  (w27_o32b_ub(p, 0) == 45 && w27_o32b_ub(p, 1) == 45 && w27_o32b_ub(p, 2) == 112 &&
   w27_o32b_ub(p, 3) == 101 && w27_o32b_ub(p, 4) == 101 && w27_o32b_ub(p, 5) == 114 && w27_o32b_ub(p, 6) == 0) ? 1 : 0;

// Static writers for <root>/local/libexec/gs/gsd_cas_bridge.elf and "--fetch"
/// Put bridge path into the target buffer or fd.
effect(mmap) fn put_bridge_path(p:int) -> int =
  let a = buf_set_u64(p, 0, 7165064483209180463) + buf_set_u64(p, 4, 7795568645537492015) in
  let b = buf_set_u64(p, 12, 7435270797274735209) + buf_set_u64(p, 16, 8315667409661813605) in
  let c = w27_o32b_wr64(p, 24, 8242255217201209188) + w27_o32b_wr64(p, 32, 7380385139297576041) + w27_o32b_sb(p, 40, 0) in
  (a + b + c) & 0;

/// Put fetch flag into the target buffer or fd.
effect(mmap) fn put_fetch_flag(p:int) -> int = (w27_o32b_wr64(p, 0, 29382749146459437)) & 0;

// Static writers for embedded gsd.service defaults: port "39418" and "<root>/var-lib/gsd/auth.key"
/// Put default port into the target buffer or fd.
effect(mmap) fn put_default_port(p:int) -> int =
  (w27_o32b_sb(p, 0, 51) + w27_o32b_sb(p, 1, 57) + w27_o32b_sb(p, 2, 52) + w27_o32b_sb(p, 3, 49) +
   buf_set_byte(p, 4, 56) + buf_set_byte(p, 5, 0)) & 0;

/// Put default key path into the target buffer or fd.
effect(mmap) fn put_default_key_path(p:int) -> int =
  let a = buf_set_u64(p, 0, 7091318039309809199) + buf_set_u64(p, 4, 7238242479326719023) in
  let b = buf_set_u64(p, 12, 7307985846504087855) + buf_set_u64(p, 14, 34169983196492917) in
  (a + b) & 0;

// Spawn zero-shell PQC-Only SHAKE256 CAS fetch from peer(s)
// Note: net_tcp/socket/connect must be in effect() so inherited seccomp-BPF allows AF_INET in child.
/// Spawn peer fetch and return status code.
effect(mmap, net_tcp, socket, connect, proc, fork, execve, wait4, exit_group) fn spawn_peer_fetch(base:int, ip_ptr:int, port_ptr:int, key_ptr:int, cpath:int, kfile_ptr:int) -> int =
  let bp = base + 3072 in
  let ff = base + 3136 in
  let u0 = put_bridge_path(bp) + put_fetch_flag(ff) + w27_o32b_sb(key_ptr, 32, 0) in
  let av = base + 3200 in
  let ev = base + 3328 in
  let a0 = w27_o32b_wr64(av, 0, bp) + w27_o32b_wr64(av, 8, ff) + w27_o32b_wr64(av, 16, ip_ptr) + w27_o32b_wr64(av, 24, port_ptr) in
  let a1 = w27_o32b_wr64(av, 32, key_ptr) + w27_o32b_wr64(av, 40, cpath) + w27_o32b_wr64(av, 48, kfile_ptr) + w27_o32b_wr64(av, 56, 0) in
  let e0 = buf_set_u64(ev, 0, 0) in
  let pid = sys_fork() + ((u0 + a0 + a1 + e0) & 0) in
  pid < 0 ? (0 - 10) :
  pid == 0 ? (
    let ex = sys_execve(bp, av, ev) in
    sys_exit(ex != 0 ? 127 : 0)
  ) : (
    let ws = base + 96 in
    let wp = sys_wait4(pid, ws, 0, 0) in
    let sig = w27_o32b_ub(ws, 0) & 127 in
    let code = w27_o32b_ub(ws, 1) in
    wp <= 0 ? (0 - 11) : sig != 0 ? (128 + sig) : code
  );

/// Emit diagnostic output for print remote hit.
effect(mmap, write) fn print_remote_hit(base:int, elapsed_us:int, nbytes:int, key_ptr:int) -> int =
  let m = base + 2048 in
  let p0 = w27_o32b_wr64(m, 0, 4782632869059056455) + w27_o32b_wr64(m, 8, 7022364301399443797) + w27_o32b_sb(m, 16, 116) + w27_o32b_sb(m, 17, 117) + w27_o32b_sb(m, 18, 115) + w27_o32b_sb(m, 19, 61) in
  let p1 = buf_set_u64(m, 20, 5214963121928357202) + buf_set_u64(m, 22, 6073465146508070733) in
  let p2 = buf_set_u64(m, 30, 7234315302948594976) + buf_set_u64(m, 34, 4428011911202042736) in
  let p3 = 42 + fmt_dec(base, m + 42, elapsed_us) in
  let p4 = w27_o32b_sb(m, p3, 32) + w27_o32b_sb(m, p3 + 1, 98) + w27_o32b_sb(m, p3 + 2, 121) + w27_o32b_sb(m, p3 + 3, 116) +
           buf_set_byte(m, p3 + 4, 101) + buf_set_byte(m, p3 + 5, 115) + buf_set_byte(m, p3 + 6, 61) in
  let p5 = p3 + 7 + fmt_dec(base, m + p3 + 7, nbytes) in
  let p6 = w27_o32b_sb(m, p5, 32) + w27_o32b_sb(m, p5 + 1, 107) + w27_o32b_sb(m, p5 + 2, 101) + w27_o32b_sb(m, p5 + 3, 121) +
           buf_set_byte(m, p5 + 4, 61) in
  let p7 = p5 + 5 + w27_o32b_copy_bytes(base, m + p5 + 5, key_ptr, 32) in
  let p8 = buf_set_u64(m, p7, 4704101333914972192) + buf_set_u64(m, p7 + 6, 735834079148851528) in
  let total = p7 + 14 in
  let w = sys_write(1, m + ((p0 + p1 + p2 + p4 + p6 + p8) & 0), total) in
  w == total ? 0 : 1;


// Automatic cross-module dependency closure for `emit-lib` (reuses tools/gs-cli/gs_dep_resolver.gs).
// CLI: gs_o32_cas_build --emit-lib <src.gs> <cache_dir> [o32_backend.elf] [dep_resolver.elf]

/// Read little-endian 32-bit integer from buffer at offset o.
effect(mmap) fn dc_rd32(b:int, o:int) -> int =
  w27_o32b_ub(b, o) | (w27_o32b_ub(b, o + 1) << 8) |
  (w27_o32b_ub(b, o + 2) << 16) | (w27_o32b_ub(b, o + 3) << 24);

/// Check whether c-string p equals "--emit-lib".
effect(mmap) fn dc_is_emit_lib_flag(p:int) -> int =
  (buf_u64(p, 0) == 7795014526203931949 && buf_u64(p, 3) == 27700461057632621) ? 1 : 0;

/// Return 1 if null-terminated strings a and b are identical, else 0.
effect(mmap) fn dc_streq(db:int, a:int, b:int) -> int = bslice_cstr_eq(a, b, 512) + (db & 0);

/// Check whether line bytes at p..p+len start with "std/", "tools/", "integration/", or "selfhost-pure-gs/src-clusters/".
effect(mmap) fn dc_is_allowed_dep(p:int, len:int) -> int =
  (len >= 5 &&
   w27_o32b_ub(p, 0) == 115 && w27_o32b_ub(p, 1) == 116 &&
   w27_o32b_ub(p, 2) == 100 && w27_o32b_ub(p, 3) == 47) ? 1 :
  (len >= 7 &&
   w27_o32b_ub(p, 0) == 116 && w27_o32b_ub(p, 1) == 111 &&
   w27_o32b_ub(p, 2) == 111 && w27_o32b_ub(p, 3) == 108 &&
   w27_o32b_ub(p, 4) == 115 && w27_o32b_ub(p, 5) == 47) ? 1 :
  (len >= 13 && buf_u64(p, 0) == 8386109769549901417 && buf_u64(p, 4) == 3417791665935577703) ? 1 :
  (len >= 31 &&
   buf_u64(p, 0) == 8391173024907027827 && buf_u64(p, 8) == 8315665150698156077 && buf_u64(p, 16) == 8461246846515442479 && buf_u64(p, 22) == 3419202322175325548) ? 1 : 0;

/// Step helper checking if candidate string at db+32 already exists in dep_ptrs.
effect(mmap) fn dc_has_dep_step(acc:int, i:int, db:int) -> int =
  acc != 0 ? 1 :
  let cand = buf_u64(db, 32) in
  let existing = buf_u64(db + 4096, i * 8) in
  dc_streq(db, cand, existing);

/// Append candidate dep path at p (length len) into dep_pool if allowed, non-self, and unique.
effect(mmap) fn dc_try_add_dep(db:int, base:int, target_ptr:int, p:int, len:int) -> int =
  let n_deps = buf_u64(db, 0) in
  let pool_off = buf_u64(db, 8) in
  (n_deps >= 64 || len <= 0 || len >= 256 || pool_off + len + 1 >= 32768) ? 0 :
  dc_is_allowed_dep(p, len) == 0 ? 0 :
  let dst = db + 16384 + pool_off in
  let u0 = w27_o32b_copy_bytes(base, dst, p, len) + w27_o32b_sb(dst, len, 0) in
  dc_streq(db, dst + (u0 & 0), target_ptr) == 1 ? 0 :
  let u1 = buf_set_u64(db, 32, dst) in
  let dup = iterate(dc_has_dep_step, n_deps, 0, db) + (u1 & 0) in
  dup != 0 ? 0 :
  let u2 = w27_o32b_wr64(db + 4096, n_deps * 8, dst) +
           w27_o32b_wr64(db, 0, n_deps + 1) +
           w27_o32b_wr64(db, 8, pool_off + len + 1) in
  1 + (u2 & 0);

/// Parse stdout bytes from gs_dep_resolver.elf line-by-line and add "--dep <path>" entries.
effect(mmap) fn dc_parse_line_step(acc:int, i:int, db:int) -> int =
  let plen = buf_u64(db, 40) in
  let pbuf = db + 65536 in
  let ch = i < plen ? w27_o32b_ub(pbuf, i) : 10 in
  ch != 10 ? acc :
  let ls = acc in
  let ll = i - ls in
  let next_ls = i + 1 in
  (ll >= 7 &&
   w27_o32b_ub(pbuf, ls) == 45 && w27_o32b_ub(pbuf, ls + 1) == 45 &&
   w27_o32b_ub(pbuf, ls + 2) == 100 && w27_o32b_ub(pbuf, ls + 3) == 101 &&
   w27_o32b_ub(pbuf, ls + 4) == 112 && w27_o32b_ub(pbuf, ls + 5) == 32) ? (
    let base = buf_u64(db, 48) in
    let target = buf_u64(db, 56) in
    let _a = dc_try_add_dep(db, base, target, pbuf + ls + 6, ll - 6) in
    next_ls + (_a & 0)
  ) : next_ls;

/// Write default ".gs-cache/cas/gs_o32_backend.elf" c-string into p.
effect(mmap) fn dc_put_def_o32(p:int) -> int =
  (w27_o32b_wr64(p, 0, 7521962881231054638) +
   w27_o32b_wr64(p, 8, 8315667409564544869) +
   w27_o32b_wr64(p, 16, 7161113043499446111) +
   w27_o32b_wr64(p, 24, 7380385139281257835) +
   buf_set_byte(p, 32, 0)) & 0;

/// Write default ".gs-cache/cas/gs_dep_resolver.elf" c-string into p.
effect(mmap) fn dc_put_def_dr(p:int) -> int =
  (w27_o32b_wr64(p, 0, 7521962881231054638) +
   w27_o32b_wr64(p, 8, 8315667409564544869) +
   w27_o32b_wr64(p, 16, 8315178041242641503) +
   w27_o32b_wr64(p, 24, 7810700197607402607) +
   buf_set_byte(p, 32, 102) +
   buf_set_byte(p, 33, 0)) & 0;

/// Write system fallback "<root>/local/libexec/gs/gs_dep_resolver.elf" c-string into p.
effect(mmap) fn dc_put_sys_dr(p:int) -> int =
  (w27_o32b_wr64(p, 0, 7165064483209180463) +
   w27_o32b_wr64(p, 8, 8675448462125263969) +
   w27_o32b_wr64(p, 16, 8315667409661813605) +
   w27_o32b_wr64(p, 24, 8315178041242641503) +
   w27_o32b_wr64(p, 32, 7810700197607402607) +
   buf_set_byte(p, 40, 102) +
   buf_set_byte(p, 41, 0)) & 0;

/// Return 1 if path exists (O_RDONLY|O_NOFOLLOW), else 0.
effect(mmap, fs_ro, close) fn dc_file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 1 + (_c & 0)) : 0;

/// Write literal "emit-lib" c-string into p.
effect(mmap) fn dc_put_emit_lib_str(p:int) -> int =
  (w27_o32b_wr64(p, 0, 7091318030753951077) +
   buf_set_byte(p, 8, 0)) & 0;

/// Write literal "--all-deps" c-string into p.
effect(mmap) fn dc_put_all_deps_str(p:int) -> int =
  (w27_o32b_wr64(p, 0, 7306014439199812909) +
   buf_set_byte(p, 8, 112) +
   buf_set_byte(p, 9, 115) +
   buf_set_byte(p, 10, 0)) & 0;

/// Drain pipe read fd into db+65536 up to 65535 bytes.
effect(mmap, read) fn dc_pipe_read_step(acc:int, _i:int, db:int) -> int =
  let done = buf_u64(db, 104) in
  done != 0 ? acc :
  let rem = 65535 - acc in
  rem <= 0 ? (let u = w27_o32b_wr64(db, 104, 1) in acc + (u & 0)) :
  let rfd = buf_u64(db, 96) in
  let r = sys_read(rfd, db + 65536 + acc, rem) in
  r <= 0 ? (let u = w27_o32b_wr64(db, 104, 1) in acc + (u & 0)) :
  r > rem ? (let u = w27_o32b_wr64(db, 104, 1) in acc + (u & 0)) :
  acc + r;

/// Spawn dep_resolver.elf [--all-deps] <query_path>, capture stdout via pipe2, and append deps into dep_pool.
effect(mmap, read, close, proc, pipe2, dup2, fork, execve, wait4, exit_group) fn dc_resolve_one_mode(base:int, db:int, dr_bin:int, query_path:int, target_path:int, use_all_deps:int) -> int =
  let fds = db + 64 in
  let pr = sys_pipe2(fds, 0) in
  pr != 0 ? (0 - 1) :
  let rfd = dc_rd32(fds, 0) in
  let wfd = dc_rd32(fds, 4) in
  let av = db + 1024 in
  let ev = db + 2048 in
  let ad_str = db + 400 in
  let u0 = use_all_deps == 1 ? (
    dc_put_all_deps_str(ad_str) +
    w27_o32b_wr64(av, 0, dr_bin) + w27_o32b_wr64(av, 8, ad_str) +
    w27_o32b_wr64(av, 16, query_path) + w27_o32b_wr64(av, 24, 0) + w27_o32b_wr64(ev, 0, 0)
  ) : (
    w27_o32b_wr64(av, 0, dr_bin) + w27_o32b_wr64(av, 8, query_path) +
    w27_o32b_wr64(av, 16, 0) + w27_o32b_wr64(ev, 0, 0)
  ) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? (let _c = sys_close(rfd) + sys_close(wfd) in (0 - 2) + (_c & 0)) :
  pid == 0 ? (
    let _d = sys_dup2(wfd, 1) in
    let _c = sys_close(rfd) + sys_close(wfd) in
    let ex = sys_execve(dr_bin, av, ev) + ((_d + _c) & 0) in
    sys_exit(ex != 0 ? 127 : 0)
  ) : (
    let _cw = sys_close(wfd) in
    let u1 = w27_o32b_wr64(db, 96, rfd) + w27_o32b_wr64(db, 104, 0) in
    let n = iterate(dc_pipe_read_step, 16, 0 + ((_cw + u1) & 0), db) in
    let _cr = sys_close(rfd) in
    let ws = db + 80 in
    let _wp = sys_wait4(pid, ws, 0, 0) in
    n <= 0 ? (0 + ((_cr + _wp) & 0)) :
    let u2 = w27_o32b_wr64(db, 40, n) + w27_o32b_wr64(db, 48, base) + w27_o32b_wr64(db, 56, target_path) in
    let _pl = iterate(dc_parse_line_step, n + 1, 0, db) in
    n + ((_cr + _wp + u2 + _pl) & 0)
  );

/// Resolve a single dependency path via the dependency resolver binary (default mode).
effect(mmap, read, close, proc, pipe2, dup2, fork, execve, wait4, exit_group) fn dc_resolve_one(base:int, db:int, dr_bin:int, query_path:int, target_path:int) -> int =
  dc_resolve_one_mode(base, db, dr_bin, query_path, target_path, 0);

/// Step helper performing hop-2 transitive dep resolution for each hop-1 dep.
effect(mmap, read, close, proc, pipe2, dup2, fork, execve, wait4, exit_group) fn dc_hop2_step(acc:int, i:int, db:int) -> int =
  let base = buf_u64(db, 48) in
  let dr_bin = buf_u64(db, 112) in
  let target = buf_u64(db, 56) in
  let use_all = buf_u64(db, 120) in
  let q = buf_u64(db + 4096, i * 8) in
  let r = dc_resolve_one_mode(base, db, dr_bin, q, target, use_all) in
  acc + (r & 0);

/// Step helper copying resolved dep pointers into o32_backend argv slots.
effect(mmap) fn dc_fill_argv_step(acc:int, i:int, db:int) -> int =
  let dep_p = buf_u64(db + 4096, i * 8) in
  let u = buf_set_u64(db + 1024, (3 + i) * 8, dep_p) in
  acc + (u & 0);

/// Print summary line for --emit-lib closure build.
effect(mmap, write) fn dc_print_summary(base:int, db:int, rc:int, ndeps:int, elapsed_us:int, src_ptr:int) -> int =
  let m = db + 131072 in
  let p0 = w27_o32b_wr64(m, 0, 4854654119285052231) +
           w27_o32b_wr64(m, 8, 6869195927872033601) +
           w27_o32b_wr64(m, 16, 8386112018951850316) +
           buf_set_byte(m, 24, 117) +
           buf_set_byte(m, 25, 115) +
           buf_set_byte(m, 26, 61) in
  let p1 = rc == 0 ?
    (let u = w27_o32b_sb(m, 27, 79) + w27_o32b_sb(m, 28, 75) in 29 + (u & 0)) :
    (let u = w27_o32b_sb(m, 27, 69) + w27_o32b_sb(m, 28, 82) + w27_o32b_sb(m, 29, 82) in 30 + (u & 0)) in
  let p2 = w27_o32b_sb(m, p1, 32) + w27_o32b_sb(m, p1 + 1, 100) + w27_o32b_sb(m, p1 + 2, 101) +
           buf_set_byte(m, p1 + 3, 112) + buf_set_byte(m, p1 + 4, 115) + buf_set_byte(m, p1 + 5, 61) in
  let p3 = p1 + 6 + fmt_dec(base, m + p1 + 6, ndeps) in
  let p4 = buf_set_u64(m, p3, 7234315302948594976) + buf_set_u64(m, p3 + 4, 4428011911202042736) in
  let p5 = p3 + 12 + fmt_dec(base, m + p3 + 12, elapsed_us) in
  let p6 = buf_set_u64(m, p5, 4428275828587066400) in
  let sl = w27_o32b_cstr_len(src_ptr) in
  let p7 = p5 + 8 + w27_o32b_copy_bytes(base, m + p5 + 8, src_ptr, sl) in
  let p8 = w27_o32b_sb(m, p7, 10) in
  let total = p7 + 1 in
  let w = sys_write(1, m + ((p0 + p2 + p4 + p6 + p8) & 0), total) in
  w == total ? rc : 1;

/// Spawn o32_backend.elf with prepared argv/envp at db+1024/db+2048 and return exit code.
/// Spawn the O32 backend compiler binary for the prepared dependency bundle.
effect(mmap, proc, fork, execve, wait4, exit_group)
fn dc_spawn_o32(db:int, o32_bin:int) -> int =
  let av = db + 1024 in
  let ev = db + 2048 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 10) :
  pid == 0 ? (
    let ex = sys_execve(o32_bin, av, ev) in
    sys_exit(ex != 0 ? 127 : 0)
  ) : (
    let ws = db + 80 in
    let wp = sys_wait4(pid, ws, 0, 0) in
    let sig = w27_o32b_ub(ws, 0) & 127 in
    let code = w27_o32b_ub(ws, 1) in
    wp <= 0 ? (0 - 11) : sig != 0 ? (128 + sig) : code
  );

/// Step helper mixing one resolved dep's path and file content into dual 64-bit hash at db+192/db+200.
effect(mmap, fs_ro, read, close) fn dc_hash_dep_step(acc:int, i:int, db:int) -> int =
  let base = buf_u64(db, 48) in
  let dep_p = buf_u64(db + 4096, i * 8) in
  let plen = w27_o32b_cstr_len(dep_p) in
  let dep_buf = db + 196608 in
  let dlen = gocbw16_read_file_all(base, dep_p, dep_buf, 524288) in
  let ha0 = buf_u64(db, 192) in
  let hb0 = buf_u64(db, 200) in
  let ha1 = hash_a_fast(dep_p, plen, (ha0 ^ 124) & 9223372036854775807) in
  let hb1 = hash_b_fast(dep_p, plen, (hb0 ^ (plen + i + 1)) & 9223372036854775807) in
  let ha2 = dlen > 0 ? hash_a_fast(dep_buf, dlen, (ha1 ^ dlen) & 9223372036854775807) : ha1 in
  let hb2 = dlen > 0 ? hash_b_fast(dep_buf, dlen, (hb1 ^ (dlen * 131)) & 9223372036854775807) : hb1 in
  let u = w27_o32b_wr64(db, 192, ha2) + w27_o32b_wr64(db, 200, hb2) in
  acc + (u & 0);

/// Compute 128-bit CAS key for default mode, incorporating 2-hop resolved dep files when resolver is available.
/// Compute the content-addressed CAS key incorporating source bytes and resolved deps.
effect(mmap, fs_ro, read, close, proc, pipe2, dup2, fork, execve, wait4, exit_group)
fn dc_compute_cas_key_with_deps(base:int, src_path:int, key_ptr:int, ha0:int, hb0:int) -> int =
  let db = base + 1638400 in
  let dr_def = db + 256 in
  let dr_sys = db + 320 in
  let u0 = dc_put_def_dr(dr_def) + dc_put_sys_dr(dr_sys) +
           w27_o32b_wr64(db, 0, 0) + w27_o32b_wr64(db, 8, 0) +
           w27_o32b_wr64(db, 48, base) + w27_o32b_wr64(db, 56, src_path) in
  let dr_bin = dc_file_exists(dr_def + (u0 & 0)) == 1 ? dr_def : dr_sys in
  let u0b = w27_o32b_wr64(db, 112, dr_bin) + w27_o32b_wr64(db, 120, 1) in
  let h1 = dc_resolve_one_mode(base, db, dr_bin, src_path, src_path, 1) + (u0b & 0) in
  let h1_fb = h1 <= 0 ? (w27_o32b_wr64(db, 120, 0) + dc_resolve_one_mode(base, db, dr_bin, src_path, src_path, 0)) : 0 in
  let hop1_n = buf_u64(db, 0) in
  let _h2 = hop1_n > 0 ? iterate(dc_hop2_step, hop1_n, 0, db) : 0 in
  let n_deps = buf_u64(db, 0) + ((h1 + h1_fb + _h2) & 0) in
  n_deps <= 0 ? (
    let w0 = write_hex16(base, key_ptr, ha0) in
    let w1 = write_hex16(base, key_ptr + 16, hb0) in
    let w2 = w27_o32b_sb(key_ptr, 32, 0) in
    32 + ((w0 + w1 + w2) & 0)
  ) : (
    let uh = w27_o32b_wr64(db, 192, ha0) + w27_o32b_wr64(db, 200, hb0) in
    let _hd = iterate(dc_hash_dep_step, n_deps, 0, db + (uh & 0)) in
    let ha = buf_u64(db, 192) + (_hd & 0) in
    let hb = buf_u64(db, 200) in
    let w0 = write_hex16(base, key_ptr, ha) in
    let w1 = write_hex16(base, key_ptr + 16, hb) in
    let w2 = w27_o32b_sb(key_ptr, 32, 0) in
    32 + ((w0 + w1 + w2) & 0)
  );

/// Run --emit-lib fast-path standalone first; on rc=45 auto-resolve 2-hop std/ dep closure and retry.
/// Execute emit-lib build mode for src_path with CAS cache directory cdir_path.
effect(mmap, fs_ro, read, write, close, proc, pipe2, dup2, fork, execve, wait4, time, clock_gettime, exit_group)
fn dc_run_emit_lib(base:int, argc:int, src_path:int, cdir_path:int) -> int =
  let t0 = w27_o32b_now_us(base + 64) in
  let db = base + 1638400 in
  let o32_def = db + 128 in
  let dr_def = db + 256 in
  let dr_sys = db + 320 in
  let el_str = db + 384 in
  let u0 = dc_put_def_o32(o32_def) + dc_put_def_dr(dr_def) + dc_put_sys_dr(dr_sys) + dc_put_emit_lib_str(el_str) +
           w27_o32b_wr64(db, 0, 0) + w27_o32b_wr64(db, 8, 0) +
           w27_o32b_wr64(db, 48, base) + w27_o32b_wr64(db, 56, src_path) in
  let o32_bin = argc >= 5 ? cli_argv_ptr(4) : (o32_def + (u0 & 0)) in
  let dr_bin = argc >= 6 ? cli_argv_ptr(5) : (dc_file_exists(dr_def + (u0 & 0)) == 1 ? dr_def : dr_sys) in
  let av = db + 1024 in
  let ev = db + 2048 in
  let ua0 = w27_o32b_wr64(av, 0, o32_bin) + w27_o32b_wr64(av, 8, el_str) +
            w27_o32b_wr64(av, 16, cdir_path) + w27_o32b_wr64(av, 24, src_path) +
            w27_o32b_wr64(av, 32, 0) + w27_o32b_wr64(ev, 0, 0) in
  let rc0 = dc_spawn_o32(db + (ua0 & 0), o32_bin) in
  rc0 != 45 ? (
    let t1 = w27_o32b_now_us(base + 80) in
    dc_print_summary(base, db, rc0, 0, t1 - t0, src_path)
  ) : (
    let u1 = buf_set_u64(db, 112, dr_bin) + buf_set_u64(db, 120, 0) in
    let _h1 = dc_resolve_one(base, db, dr_bin, src_path, src_path) + (u1 & 0) in
    let hop1_n = buf_u64(db, 0) in
    let _h2 = hop1_n > 0 ? iterate(dc_hop2_step, hop1_n, 0, db) : 0 in
    let n_deps = buf_u64(db, 0) + ((_h1 + _h2) & 0) in
    let ua = w27_o32b_wr64(av, 0, o32_bin) + w27_o32b_wr64(av, 8, el_str) +
             w27_o32b_wr64(av, 16, cdir_path) in
    let uf = n_deps > 0 ? iterate(dc_fill_argv_step, n_deps, 0, db) : 0 in
    let ut = w27_o32b_wr64(av, (3 + n_deps) * 8, src_path) +
             w27_o32b_wr64(av, (4 + n_deps) * 8, 0) +
             w27_o32b_wr64(ev, 0, 0) in
    let rc1 = dc_spawn_o32(db + ((ua + uf + ut) & 0), o32_bin) in
    let t1 = w27_o32b_now_us(base + 80) in
    dc_print_summary(base, db, rc1, n_deps, t1 - t0, src_path)
  );

/// Create parent directory prefix ending at slash index i.
effect(mmap, mkdirat) fn w27_o32b_mkdir_p_step(acc:int, i:int, path:int) -> int =
  let ch = buf_byte(path, i) in
  (i > 0 && ch == 47) ? (
    let z = buf_set_byte(path, i, 0) in
    let mk = sys_mkdir(path + (z & 0), 493) in
    let r = buf_set_byte(path, i, 47) in
    acc + ((mk + r) & 0)
  ) : acc;

/// Create directory path and any missing parent directories.
effect(mmap, mkdirat) fn w27_o32b_mkdir_p(path:int) -> int =
  let len = w27_o32b_cstr_len(path) in
  let u = iterate(w27_o32b_mkdir_p_step, len, 0, path) in
  sys_mkdir(path + (u & 0), 493);

// Sidecar .d cache for zero-fork warm CAS HITs (keyed by source hash; fail-closed dep re-hash)
/// Build "<cache_dir>/<key32>.d" path in dst.
effect(mmap) fn sc_build_path(base:int, dst:int, cdir:int, cdir_len:int, key_ptr:int) -> int =
  let c0 = w27_o32b_copy_bytes(base, dst, cdir, cdir_len) in
  let c1 = w27_o32b_sb(dst, cdir_len, 47) in
  let c2 = w27_o32b_copy_bytes(base, dst + cdir_len + 1, key_ptr, 32) in
  let c3 = w27_o32b_sb(dst, cdir_len + 33, 46) + w27_o32b_sb(dst, cdir_len + 34, 100) + buf_set_byte(dst, cdir_len + 35, 0) in
  (cdir_len + 35) + ((c0 + c1 + c2 + c3) & 0);

/// Return 1 if 32-byte ASCII keys at a and b match exactly, else 0.
effect(mmap) fn sc_key_eq32(a:int, b:int) -> int =
  (buf_u64(a, 0) == buf_u64(b, 0) && buf_u64(a, 8) == buf_u64(b, 8) &&
   buf_u64(a, 16) == buf_u64(b, 16) && buf_u64(a, 24) == buf_u64(b, 24)) ? 1 : 0;

/// Step helper serializing one resolved dep path from db+4096 into sidecar buffer sc_buf.
effect(mmap) fn sc_write_dep_step(off:int, i:int, db:int) -> int =
  let base = buf_u64(db, 48) in
  let sc_buf = base + 2400000 in
  let dep_p = buf_u64(db + 4096, i * 8) in
  let plen = w27_o32b_cstr_len(dep_p) in
  (off < 0 || plen <= 0 || plen >= 256 || off + 8 + plen + 1 >= 32768) ? (0 - 1) :
  let u0 = w27_o32b_wr64(sc_buf, off, plen) in
  let u1 = w27_o32b_copy_bytes(base, sc_buf + off + 8, dep_p, plen) in
  let u2 = w27_o32b_sb(sc_buf, off + 8 + plen, 0) in
  (off + 8 + plen + 1) + ((u0 + u1 + u2) & 0);

/// Persist sidecar "<cache_dir>/<src_key>.d" with magic, n_deps, full_key, slen, and dep paths.
effect(mmap, fs_rw, write, close) fn sc_save(base:int, cdir:int, cdir_len:int, src_key:int, full_key:int, slen_ndeps:int) -> int =
  let n_deps = slen_ndeps & 127 in
  let slen = slen_ndeps >> 7 in
  let sc_buf = base + 2400000 in
  let sc_path = base + 2432768 in
  let db = base + 1638400 in
  let up = sc_build_path(base, sc_path, cdir, cdir_len, src_key) in
  let u0 = w27_o32b_wr64(sc_buf, 0, 211598439239) + w27_o32b_wr64(sc_buf, 8, n_deps) in
  let u1 = w27_o32b_copy_bytes(base, sc_buf + 16, full_key, 32) in
  let u2 = w27_o32b_wr64(sc_buf, 48, slen) in
  let end_off = n_deps > 0 ? iterate(sc_write_dep_step, n_deps, 64, db + ((up + u0 + u1 + u2) & 0)) : 64 + ((up + u0 + u1 + u2) & 0) in
  end_off < 64 ? 0 :
  let u3 = w27_o32b_wr64(sc_buf, 56, end_off - 64) in
  w27_o32b_write_file_all(sc_path + (u3 & 0), sc_buf, end_off, 420);

/// Step helper re-reading and hashing one dep from sidecar buffer sc_buf (zero fork/exec).
effect(mmap, fs_ro, read, close) fn sc_verify_dep_step(off:int, i:int, db:int) -> int =
  off < 0 ? off :
  let base = buf_u64(db, 48) in
  let sc_buf = base + 2400000 in
  let sc_sz = buf_u64(db, 208) in
  off + 8 >= sc_sz ? (0 - 1) :
  let plen = buf_u64(sc_buf, off) in
  (plen <= 0 || plen >= 256 || off + 8 + plen + 1 > sc_sz) ? (0 - 1) :
  let dep_p = sc_buf + off + 8 in
  let dep_buf = db + 196608 in
  let dlen = gocbw16_read_file_all(base, dep_p, dep_buf, 524288) in
  dlen < 0 ? (0 - 1) :
  let ha0 = buf_u64(db, 192) in
  let hb0 = buf_u64(db, 200) in
  let ha1 = hash_a_fast(dep_p, plen, (ha0 ^ 124) & 9223372036854775807) in
  let hb1 = hash_b_fast(dep_p, plen, (hb0 ^ (plen + i + 1)) & 9223372036854775807) in
  let ha2 = dlen > 0 ? hash_a_fast(dep_buf, dlen, (ha1 ^ dlen) & 9223372036854775807) : ha1 in
  let hb2 = dlen > 0 ? hash_b_fast(dep_buf, dlen, (hb1 ^ (dlen * 131)) & 9223372036854775807) : hb1 in
  let u = w27_o32b_wr64(db, 192, ha2) + w27_o32b_wr64(db, 200, hb2) in
  (off + 8 + plen + 1) + (u & 0);

/// Try zero-fork warm key resolution using sidecar "<cache_dir>/<src_key>.d". Returns 1 on verified hit key in key_ptr, else 0.
effect(mmap, fs_ro, read, close) fn sc_try_fast_key(base:int, cdir:int, cdir_len:int, src_key:int, slen:int, key_ptr:int) -> int =
  let sc_buf = base + 2400000 in
  let sc_path = base + 2432768 in
  let db = base + 1638400 in
  let up = sc_build_path(base, sc_path, cdir, cdir_len, src_key) in
  let sc_sz = gocbw16_read_file_all(base, sc_path + (up & 0), sc_buf, 32768) in
  sc_sz < 64 ? 0 :
  (buf_u64(sc_buf, 0) != 211598439239 || buf_u64(sc_buf, 48) != slen) ? 0 :
  let n_deps = buf_u64(sc_buf, 8) in
  (n_deps < 0 || n_deps > 64) ? 0 :
  let uh = w27_o32b_wr64(db, 48, base) + w27_o32b_wr64(db, 208, sc_sz) in
  let end_off = n_deps > 0 ? iterate(sc_verify_dep_step, n_deps, 64 + (uh & 0), db) : 64 + (uh & 0) in
  end_off < 64 ? 0 :
  let ha = buf_u64(db, 192) in
  let hb = buf_u64(db, 200) in
  let w0 = write_hex16(base, key_ptr, ha) in
  let w1 = write_hex16(base, key_ptr + 16, hb) in
  let w2 = w27_o32b_sb(key_ptr, 32, 0) in
  sc_key_eq32(key_ptr + ((w0 + w1 + w2) & 0), sc_buf + 16);

/// Entry point dispatching CLI flags and executing the module workflow.
effect(mmap, net_tcp, socket, connect, fs_ro, fs_rw, read, write, close, mkdirat, proc, pipe2, dup2, fork, execve, wait4, time, clock_gettime, exit_group) fn main(unused:int) -> int =
  let argc = cli_argc() in
  let base = sys_mmap_rw(3145728) in
  base <= 0 ? sys_exit(1) :
  argc == 1 ? sys_exit(w27_o32b_run_selftest(base)) :
  let a1 = cli_argv_ptr(1) in
  let is_h = (argc == 2 && buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 104 && buf_byte(a1, 2) == 0) ? 1 : 0 in
  let is_help = (argc == 2 && buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 104 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 112 && buf_byte(a1, 6) == 0) ? 1 : 0 in
  let is_st = (argc == 2 && buf_u64(a1, 0) == 7310580710873705773 && buf_u64(a1, 3) == 32777976880196709) ? 1 : 0 in
  (is_h == 1 || is_help == 1) ? (let w = sys_write(1, "Usage: gs_o32_cas_build [--selftest|--help|--emit-lib <src.gs> <cache_dir> [o32_backend.elf] [dep_resolver.elf]|<src.gs> <cache_dir> <out.elf> [--cli|--stdin-filter]]\n", 167) in sys_exit(w == 167 ? 0 : 1)) :
  is_st == 1 ? sys_exit(w27_o32b_run_selftest(base)) :
  (argc >= 4 && dc_is_emit_lib_flag(a1) == 1) ? sys_exit(dc_run_emit_lib(base, argc, cli_argv_ptr(2), cli_argv_ptr(3))) :
  let has_sf_flag = (argc == 5 && is_stdin_filter_flag(cli_argv_ptr(4)) == 1) ? 1 : 0 in
  let has_cli_flag = (argc == 5 && is_cli_mode_flag(cli_argv_ptr(4)) == 1) ? 1 : 0 in
  let has_mode_flag = (has_sf_flag == 1 || has_cli_flag == 1) ? 1 : 0 in
  let has_peer_argv = (argc >= 6 && argc <= 8 && is_peer_flag(cli_argv_ptr(4)) == 1) ? 1 : 0 in
  (argc != 4 && has_mode_flag == 0 && has_peer_argv == 0) ? (let w = sys_write(2, "GS_O32_CAS_BUILD=ERR reason=invalid_args\n", 41) in sys_exit(2 + (w & 0))) :
  let t0 = w27_o32b_now_us(base + 64) in
  let src_path = cli_argv_ptr(1) in
  let cdir_path = cli_argv_ptr(2) in
  let out_path = cli_argv_ptr(3) in
  let src_buf = base + 65536 in
  let slen = gocbw16_read_file_all(base, src_path, src_buf, 524288) in
  slen <= 0 ? sys_exit(2) :
  let key_ptr = base + 512 in
  let src_key_ptr = base + 2433280 in
  let cdir_len = w27_o32b_cstr_len(cdir_path) in
  let salt_a = has_sf_flag == 1 ? 1936617843 : 0 in
  let salt_b = has_sf_flag == 1 ? 1718379884 : 0 in
  let ha0 = hash_a_fast(src_buf, slen, (2166136261 ^ slen) ^ salt_a) in
  let hb0 = hash_b_fast(src_buf, slen, (1315423911 ^ (slen * 2654435761)) ^ salt_b) in
  let sk0 = write_hex16(base, src_key_ptr, ha0) + write_hex16(base, src_key_ptr + 16, hb0) + w27_o32b_sb(src_key_ptr, 32, 0) in
  let _hprep = w27_o32b_wr64(base + 1638400, 192, ha0) + w27_o32b_wr64(base + 1638400, 200, hb0) in
  let fast_ok = sc_try_fast_key(base, cdir_path, cdir_len, src_key_ptr + ((sk0 + _hprep) & 0), slen, key_ptr) in
  let uk = fast_ok == 1 ? 32 : dc_compute_cas_key_with_deps(base, src_path, key_ptr, ha0, hb0) in
  let n_deps_sc = fast_ok == 1 ? 0 : buf_u64(base + 1638400, 0) in
  let cpath = base + 256 in
  let c0 = w27_o32b_copy_bytes(base, cpath, cdir_path, cdir_len) in
  let c1 = w27_o32b_sb(cpath, cdir_len, 47) in
  let c2 = w27_o32b_copy_bytes(base, cpath + cdir_len + 1, key_ptr, 32) in
  let c3 = w27_o32b_sb(cpath, cdir_len + 33, 46) + w27_o32b_sb(cpath, cdir_len + 34, 101) +
           buf_set_byte(cpath, cdir_len + 35, 108) + buf_set_byte(cpath, cdir_len + 36, 102) +
           buf_set_byte(cpath, cdir_len + 37, 0) in
  let elf_buf = base + 589824 in
  let hit_sz = cas_stream_copy_elf(base, cpath + ((uk + c0 + c1 + c2 + c3) & 0), out_path, 493, elf_buf) in
  hit_sz <= (0 - 2) ? sys_exit(3) :
  hit_sz > 0 ? (
    let _sc = fast_ok == 1 ? 0 : sc_save(base, cdir_path, cdir_len, src_key_ptr, key_ptr, (slen << 7) | (n_deps_sc & 127)) in
    let t1 = w27_o32b_now_us(base + 80) in
    sys_exit(print_result(base, 1, t1 - t0, hit_sz, key_ptr) + (_sc & 0))
  ) : (
    let mk = w27_o32b_mkdir_p(cdir_path) in
    let has_peer = (argc >= 6 && is_peer_flag(cli_argv_ptr(4)) == 1) ? 1 : 0 in
    let dport = base + 3360 in
    let dkfile = base + 3392 in
    let udp = put_default_port(dport) + put_default_key_path(dkfile) in
    let peer_port = argc >= 8 ? cli_argv_ptr(6) : (dport + (udp & 0)) in
    let peer_kfile = argc >= 8 ? cli_argv_ptr(7) : (argc == 7 ? cli_argv_ptr(6) : (dkfile + (udp & 0))) in
    let prc = has_peer == 1 ? spawn_peer_fetch(base + (mk & 0), cli_argv_ptr(5), peer_port, key_ptr, cpath, peer_kfile) : (0 - 1) in
    (prc == 24 || prc == 25) ? sys_exit(prc) :
    let rsz = prc == 0 ? cas_stream_copy_elf(base, cpath, out_path, 493, elf_buf) : (0 - 1) in
    (prc == 0 && rsz <= (0 - 2)) ? sys_exit(3) :
    rsz > 0 ? (
      let _sc = sc_save(base, cdir_path, cdir_len, src_key_ptr, key_ptr, (slen << 7) | (n_deps_sc & 127)) in
      let t1 = w27_o32b_now_us(base + 80) in
      sys_exit(print_remote_hit(base, t1 - t0, rsz, key_ptr) + (_sc & 0))
    ) : (
      let rc = spawn_seed_compile(base + (mk & 0), src_path, cpath, has_sf_flag) in
      rc != 0 ? sys_exit(4) :
      let miss_sz = cas_stream_copy_elf(base, cpath, out_path, 493, elf_buf) in
      miss_sz == (0 - 1) ? sys_exit(5) :
      miss_sz <= (0 - 2) ? sys_exit(6) :
      let _sc = sc_save(base, cdir_path, cdir_len, src_key_ptr, key_ptr, (slen << 7) | (n_deps_sc & 127)) in
      let t1 = w27_o32b_now_us(base + 80) in
      sys_exit(print_result(base, 0, t1 - t0, miss_sz, key_ptr) + (_sc & 0))
    )
  );
