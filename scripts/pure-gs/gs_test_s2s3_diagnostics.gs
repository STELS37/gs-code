import "std/slice.gs"

// Zero-libc pure-GS S2/S3 semantic & multi-dep diagnostics verifier (11/11 cases).
// Verifies captured gs-seed --det-compile outputs and file:line attribution
// under strict seccomp-BPF & env -i PATH="".
// Usage: gs_test_s2s3_diagnostics.elf <results_dir>
// Requires --dep std/slice.gs

/// Read little-endian 32-bit unsigned value from buffer at offset.
effect(mem) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Write little-endian 32-bit unsigned value into buffer at offset.
effect(mem) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Read little-endian 64-bit unsigned value from buffer at offset.
effect(mem) fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

/// Write little-endian 64-bit unsigned value into buffer at offset.
effect(mem) fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);



/// Iteration step testing haystack offset for needle substring match.
effect(mem) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64(st, 0) in
  let hlen = rd_u64(st, 8) in
  let ndl = rd_u64(st, 16) in
  let nlen = rd_u64(st, 24) in
  let pos = rd_u64(st, 32) in
  pos + nlen > hlen ? (0 - 1) :
  let eq = bslice_eq_n(hay, pos, ndl, 0, nlen, st + 64) in
  eq == 1 ? pos :
  let u = wr_u64(st, 32, pos + 1) in
  acc + u * 0;

/// Search haystack byte slice for needle and return offset or -1.
effect(mem) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = wr_u64(st, 0, hay) + wr_u64(st, 8, hlen) + wr_u64(st, 16, ndl) + wr_u64(st, 24, nlen) + wr_u64(st, 32, 0) in
  iterate(find_sub_step, hlen - nlen + 2 + u * 0, 0 - 1, st);

/// Iteration step reading bytes from file descriptor into buffer.
effect(fs_ro, mem) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64(st, 8) in
  let dst = rd_u64(st, 16) in
  let cap = rd_u64(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 4096 ? 4096 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n == (0 - 4) ? acc :
  n <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  acc + n;

/// Read up to cap bytes from fd into destination buffer.
effect(fs_ro, mem) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = wr_u64(st, 0, 0) + wr_u64(st, 8, fd) + wr_u64(st, 16, dst) + wr_u64(st, 24, cap) in
  iterate(read_all_step, 128 + u * 0, 0, st);

/// Open file path and read up to cap bytes into buffer.
effect(fs_ro, mem) fn read_file_to(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = read_all_fd(fd, dst, cap, st) in
  let cl = sys_close(fd + n * 0) in
  n + cl * 0;

/// Write literal probe string into pipe write end for child test.
effect(fs_rw, mem) fn rd_pipe_str(pr:int, pw:int, dst:int, off:int, n:int) -> int =
  let c0 = sys_close(pw) in
  let r = sys_read(pr + c0 * 0, dst + off, n) in
  let z = buf_set_byte(dst, off + n + r * 0, 0) in
  let c1 = sys_close(pr + z * 0) in
  n + c1 * 0;

/// Create an anonymous pipe pair storing fds in pfd buffer.
effect(fs_rw, proc, mem) fn open_str_pipe(pfd:int) -> int =
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) : r0;

/// Iteration step parsing ASCII decimal digits of exit code.
effect(mem) fn parse_rc_step(acc:int, i:int, st:int) -> int =
  let b = rd_u64(st, 0) in
  let lim = rd_u64(st, 8) in
  let c = i < lim ? buf_byte(b, i) : 0 in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;

/// Parse integer return code from captured output bytes.
effect(mem) fn parse_rc(b:int, n:int, st:int) -> int =
  n <= 0 ? (0 - 1) :
  let u = wr_u64(st, 0, b) + wr_u64(st, 8, n) in
  iterate(parse_rc_step, n > 16 ? 16 : n, 0 + u * 0, st);

/// Return token start offset.
fn tok_off(tid:int) -> int =
  tid * 32;

/// Return token byte length.
fn tok_len(tid:int) -> int =
  tid == 0 ? 18 :
  tid == 1 ? 5 :
  tid == 2 ? 12 :
  tid == 3 ? 7 :
  tid == 4 ? 16 :
  tid == 5 ? 16 :
  tid == 6 ? 13 :
  tid == 7 ? 18 :
  tid == 8 ? 10 :
  tid == 9 ? 12 :
  tid == 10 ? 4 :
  tid == 11 ? 15 :
  tid == 12 ? 12 :
  tid == 13 ? 17 : 0;

/// Run one S2/S3 diagnostic fixture and validate exit code and tokens.
effect(fs_ro, mem, fs_rw) fn check_one(idx:int, expect_nz:int, t1:int, t2:int, ctx:int) -> int =
  let pool = rd_u64(ctx, 0) in
  let path_b = rd_u64(ctx, 8) in
  let st = rd_u64(ctx, 16) in
  let rc_b = rd_u64(ctx, 24) in
  let out_b = rd_u64(ctx, 32) in
  let dir_p = rd_u64(ctx, 40) in
  let dir_l = rd_u64(ctx, 48) in
  let c1 = bslice_copy_n(path_b, 0, dir_p, 0, dir_l) in
  let z1 = buf_set_u64(path_b, dir_l + c1 * 0, 27991564588442415 + ((48 + (idx / 10)) << 16) + ((48 + (idx % 10)) << 24)) in
  let rcn = read_file_to(path_b + z1 * 0, rc_b, 64, st) in
  rcn <= 0 ? 0 :
  let rc = parse_rc(rc_b, rcn, st) in
  let rc_ok = expect_nz == 1 ? (rc != 0 ? 1 : 0) : (rc == 0 ? 1 : 0) in
  let z2 = buf_set_u64(path_b, dir_l + 5, 7632239) in
  let outn = read_file_to(path_b + z2 * 0, out_b, 32768, st) in
  outn <= 0 ? 0 :
  let p1 = find_sub(out_b, outn, pool + tok_off(t1), tok_len(t1), st + 64) in
  let p2 = find_sub(out_b, outn, pool + tok_off(t2), tok_len(t2), st + 64) in
  (rc_ok == 1 && p1 >= 0 && p2 >= 0) ? 1 : 0;

/// Iteration step dispatching each S2/S3 diagnostic test case.
effect(fs_ro, mem, fs_rw) fn check_loop_step(acc:int, i:int, ctx:int) -> int =
  let idx = i + 1 in
  let expect_nz = idx <= 8 ? 1 : idx == 11 ? 1 : 0 in
  let t1 =
    idx == 1 ? 0 : idx == 2 ? 0 : idx == 3 ? 3 : idx == 4 ? 3 :
    idx == 5 ? 6 : idx == 6 ? 7 : idx == 7 ? 9 : idx == 8 ? 0 : idx == 11 ? 12 : 11 in
  let t2 =
    idx == 1 ? 1 : idx == 2 ? 2 : idx == 3 ? 4 : idx == 4 ? 5 :
    idx == 5 ? 6 : idx == 6 ? 8 : idx == 7 ? 9 : idx == 8 ? 10 : idx == 11 ? 13 : 11 in
  let ok = check_one(idx, expect_nz, t1, t2, ctx) in
  let bits = rd_u64(ctx, 56) in
  let wb = buf_set_byte(bits, i, 48 + ok) in
  acc + ok + wb * 0;

/// Entry point executing S2/S3 diagnostic regression suite.
effect(openat, read, write, close, mmap, proc, exit_group, fs_ro, fs_rw, mem) fn main(argc_dummy:int) -> int =
  cli_argc() < 2 ? (
    let m = "USAGE: gs_test_s2s3_diagnostics.elf <results_dir>\n" in
    let w = sys_write(2, m, 50) in
    sys_exit(2 + w * 0)
  ) :
  let mem = sys_mmap_rw(131072) in
  let pool = mem + 0 in
  let path_b = mem + 4096 in
  let ctx = mem + 8192 in
  let st = mem + 8320 in
  let pfd = mem + 12288 in
  let bits = mem + 12320 in
  let rc_b = mem + 12416 in
  let out_b = mem + 16384 in
  let dir_p = cli_argv_ptr(1) in
  let dir_l = bslice_cstr_len(dir_p, 65536) in
  let uc = wr_u64(ctx, 0, pool) + wr_u64(ctx, 8, path_b) + wr_u64(ctx, 16, st) + wr_u64(ctx, 24, rc_b) + wr_u64(ctx, 32, out_b) + wr_u64(ctx, 40, dir_p) + wr_u64(ctx, 48, dir_l) + wr_u64(ctx, 56, bits) in
  let p0 = open_str_pipe(pfd + uc * 0) in
  let s0 = "E_UNDEFINED_SYMBOL" in
  let w0 = sys_write(rd_u32(pfd + p0 * 0, 4), s0, 18) in
  let l0 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w0 * 0, pool, 0, 18) in
  let p1 = open_str_pipe(pfd + l0 * 0) in
  let s1 = ":1:25" in
  let w1 = sys_write(rd_u32(pfd + p1 * 0, 4), s1, 5) in
  let l1 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w1 * 0, pool, 32, 5) in
  let p2 = open_str_pipe(pfd + l1 * 0) in
  let s2 = "hbad.gs:1:25" in
  let w2 = sys_write(rd_u32(pfd + p2 * 0, 4), s2, 12) in
  let l2 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w2 * 0, pool, 64, 12) in
  let p3 = open_str_pipe(pfd + l2 * 0) in
  let s3 = "E_ARITY" in
  let w3 = sys_write(rd_u32(pfd + p3 * 0, 4), s3, 7) in
  let l3 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w3 * 0, pool, 96, 7) in
  let p4 = open_str_pipe(pfd + l3 * 0) in
  let s4 = "got=1:expected=2" in
  let w4 = sys_write(rd_u32(pfd + p4 * 0, 4), s4, 16) in
  let l4 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w4 * 0, pool, 128, 16) in
  let p5 = open_str_pipe(pfd + l4 * 0) in
  let s5 = "got=2:expected=1" in
  let w5 = sys_write(rd_u32(pfd + p5 * 0, 4), s5, 16) in
  let l5 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w5 * 0, pool, 160, 16) in
  let p6 = open_str_pipe(pfd + l5 * 0) in
  let s6 = "E_MISSING_DEP" in
  let w6 = sys_write(rd_u32(pfd + p6 * 0, 4), s6, 13) in
  let l6 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w6 * 0, pool, 192, 13) in
  let p7 = open_str_pipe(pfd + l6 * 0) in
  let s7 = "E_EFFECT_VIOLATION" in
  let w7 = sys_write(rd_u32(pfd + p7 * 0, 4), s7, 18) in
  let l7 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w7 * 0, pool, 224, 18) in
  let p8 = open_str_pipe(pfd + l7 * 0) in
  let s8 = "hfx.gs:1:1" in
  let w8 = sys_write(rd_u32(pfd + p8 * 0, 4), s8, 10) in
  let l8 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w8 * 0, pool, 256, 10) in
  let p9 = open_str_pipe(pfd + l8 * 0) in
  let s9 = "E_S2_RESOLVE" in
  let w9 = sys_write(rd_u32(pfd + p9 * 0, 4), s9, 12) in
  let l9 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w9 * 0, pool, 288, 12) in
  let p10 = open_str_pipe(pfd + l9 * 0) in
  let s10 = ":6:3" in
  let w10 = sys_write(rd_u32(pfd + p10 * 0, 4), s10, 4) in
  let l10 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w10 * 0, pool, 320, 4) in
  let p11 = open_str_pipe(pfd + l10 * 0) in
  let s11 = "\"status\":\"PASS\"" in
  let w11 = sys_write(rd_u32(pfd + p11 * 0, 4), s11, 15) in
  let l11 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w11 * 0, pool, 352, 15) in
  let p12 = open_str_pipe(pfd + l11 * 0) in
  let s12 = "E_DUP_SYMBOL" in
  let w12 = sys_write(rd_u32(pfd + p12 * 0, 4), s12, 12) in
  let l12 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w12 * 0, pool, 384, 12) in
  let p13 = open_str_pipe(pfd + l12 * 0) in
  let s13 = "duplicate_fn:hdup" in
  let w13 = sys_write(rd_u32(pfd + p13 * 0, 4), s13, 17) in
  let l13 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w13 * 0, pool, 416, 17) in
  let passed = iterate(check_loop_step, 11, 0 + l13 * 0, ctx) in
  let z_b = buf_set_byte(bits, 11, 10) in
  passed == 11 ? (
    let om = "GS_S2S3_DIAGNOSTICS_TEST=PASS cases=11/11\n" in
    let o = sys_write(1, om, 42) in
    sys_exit(0 + (o + z_b) * 0)
  ) : (
    let e1m = "GS_S2S3_DIAGNOSTICS_TEST=FAIL bits=" in
    let e1 = sys_write(2, e1m, 35) in
    let e2 = sys_write(2, bits, 12 + (e1 + z_b) * 0) in
    sys_exit(1 + e2 * 0)
  );
