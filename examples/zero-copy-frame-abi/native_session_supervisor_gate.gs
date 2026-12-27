// Standalone pure-GS zero-libc contract gate for session_pool_supervisor.elf
// (GS-NATIVE-SUPERVISOR-V4-ZERO-SPIN-MAIN-AND-PURE-GS-GATE).
//
// CLI:
//   native_session_supervisor_gate.elf <sup_elf> <worker_elf> <sha256_hex64> <slots_str>
//
// Verifies 8 fail-closed & round-trip behaviors via fork/execve(env={})/pipe2/wait4:
//   1. Bad CLI args (no args)        -> rc == 11
//   2. Bad SHA-256 (64x '0')         -> rc == 10
//   3. Clean EOF (empty stdin)       -> rc == 0
//   4. Truncated frame (4 bytes)     -> rc == 2
//   5. Bad slot_count (slots - 1)    -> rc == 3
//   6. Bad flags (flags = 1)         -> rc == 3
//   7. Persistent round-trip (1 fr)  -> rc == 0, 8B resp
//   8. Kill-switch round-trip (1 fr) -> rc == 0, 8B resp
//
// Pure GS, zero libc, zero Python, zero shell, zero new .c.

/// Allocates an anonymous read-write memory mapping of n bytes.
effect(mmap) fn gx_mmap(n:int) -> int = sys_mmap_rw(n);
/// Reads up to n bytes from file descriptor fd into buffer b.
effect(read) fn gx_read(fd:int, b:int, n:int) -> int = sys_read(fd, b, n);
/// Writes up to n bytes from buffer b to file descriptor fd.
effect(write) fn gx_write(fd:int, b:int, n:int) -> int = sys_write(fd, b, n);
/// Closes file descriptor fd.
effect(close) fn gx_close(fd:int) -> int = sys_close(fd);
/// Creates a pipe pair in fds with flags fl.
effect(pipe2) fn gx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
/// Duplicates file descriptor o onto target descriptor n.
effect(dup2) fn gx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Forks the current process via sys_fork.
effect(fork) fn gx_fork() -> int = sys_fork();
/// Replaces the current process image via sys_execve.
effect(execve) fn gx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Waits for child process pid and records exit status.
effect(wait4) fn gx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
/// Terminates the process with exit code c.
effect(exit_group) fn gx_exit(c:int) -> int = sys_exit(c);

effect(mmap)
/// Writes byte v into buffer p at offset o.
fn gx_wr_b(p:int, o:int, v:int) -> int =
  let rc = buf_set_byte(p, o, v & 255) in (rc >= 0) ? p : p;

/// Writes a 32-bit little-endian integer v into buffer p at offset o.
effect(mmap) fn gx_wr_i32(p:int, o:int, v:int) -> int =
  let p1 = gx_wr_b(p, o + 0, v) in
  let p2 = gx_wr_b(p1, o + 1, v >> 8) in
  let p3 = gx_wr_b(p2, o + 2, v >> 16) in
  gx_wr_b(p3, o + 3, v >> 24);

/// Reads a 32-bit little-endian integer from buffer p at offset o.
effect(mmap) fn gx_rd_i32(p:int, o:int) -> int =
  let b0 = buf_byte(p, o + 0) & 255 in
  let b1 = buf_byte(p, o + 1) & 255 in
  let b2 = buf_byte(p, o + 2) & 255 in
  let b3 = buf_byte(p, o + 3) & 255 in
  let u = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) in
  u >= 2147483648 ? (u - 4294967296) : u;

/// Writes a 64-bit little-endian integer v into buffer p at offset o.
effect(mmap) fn gx_wr64(p:int, o:int, v:int) -> int =
  let p1 = gx_wr_i32(p, o, v & 4294967295) in
  gx_wr_i32(p1, o + 4, (v >> 32) & 4294967295);

/// Reads a 64-bit little-endian integer from buffer p at offset o.
effect(mmap) fn gx_rd64(p:int, o:int) -> int =
  let lo = gx_rd_i32(p, o) & 4294967295 in
  let hi = gx_rd_i32(p, o + 4) & 4294967295 in
  lo | (hi << 32);

/// Clears byte i of buffer p to zero during zero-fill iteration.
effect(mmap) fn gx_fill_zero_step(p:int, i:int, v:int) -> int =
  gx_wr_b(p, i, v);

/// Consumes one ASCII digit byte while parsing an unsigned integer.
effect(mmap) fn gx_parse_uint_step(st:int, i:int) -> int =
  gx_rd64(st, 16) != 0 ? st :
  let ch = buf_byte(gx_rd64(st, 0), i) & 255 in
  ch == 0 ? gx_wr64(st, 16, i == 0 ? 2 : 1) :
  (ch < 48 || ch > 57) ? gx_wr64(st, 16, 2) :
  gx_wr64(st, 8, gx_rd64(st, 8) * 10 + (ch - 48));

/// Parses an unsigned decimal integer from buffer p using context ctx.
effect(mmap) fn gx_parse_uint(ctx:int, p:int) -> int =
  let s0 = gx_wr64(ctx, 0, p) in
  let s1 = gx_wr64(s0, 8, 0) in
  let s2 = gx_wr64(s1, 16, 0) in
  let sf = iterate(gx_parse_uint_step, 16, s2) in
  gx_rd64(sf, 16) == 1 ? gx_rd64(sf, 8) : (0 - 1);

// Spawn sup_elf with argv @ av, envp={}, write in_len bytes from in_buf,
// drain up to 64 bytes from stdout into m+2048, store bytes_read @ m+192,
// return child exit code (or -1 on error / signal).
effect(mmap, read, write, close, pipe2, dup2, fork, execve, wait4, exit_group)
/// Forks and executes one supervisor gate test case with piped input.
fn gx_run_case(m:int, sup_p:int, av:int, in_buf:int, in_len:int) -> int =
  let ep0 = gx_wr64(m + 256, 0, 0) in
  let pi = m + 384 in
  let po = m + 392 in
  let r1 = gx_pipe2(pi, 0) in
  let r2 = gx_pipe2(po, 0) in
  (r1 != 0 || r2 != 0) ? (0 - 1) :
  let pid = gx_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ?
    (let in_rd = gx_rd_i32(pi, 0) in
     let in_wr = gx_rd_i32(pi, 4) in
     let out_rd = gx_rd_i32(po, 0) in
     let out_wr = gx_rd_i32(po, 4) in
     let d0 = gx_dup2(in_rd, 0) in
     let d1 = gx_dup2(out_wr, 1) in
     let c0 = gx_close(in_rd) in
     let c1 = gx_close(in_wr) in
     let c2 = gx_close(out_rd) in
     let c3 = gx_close(out_wr) in
     let ex = gx_execve(sup_p, av, ep0) in
     let zz = gx_exit(127) in
     zz + ((d0 + d1 + c0 + c1 + c2 + c3 + ex) & 0)) :
    (let in_rd = gx_rd_i32(pi, 0) in
     let in_wr = gx_rd_i32(pi, 4) in
     let out_rd = gx_rd_i32(po, 0) in
     let out_wr = gx_rd_i32(po, 4) in
     let c0 = gx_close(in_rd) in
     let c1 = gx_close(out_wr) in
     let w0 = in_len > 0 ? gx_write(in_wr, in_buf, in_len) : 0 in
     let c2 = gx_close(in_wr) in
     let nr = gx_read(out_rd, m + 2048, 64) in
     let c3 = gx_close(out_rd) in
     let _m0 = gx_wr64(m, 192, nr) in
     let ws = m + 480 in
     let wpid = gx_wait4(pid, ws, 0, 0) in
     let st = gx_rd_i32(ws, 0) in
     let rc = (st & 127) == 0 ? ((st >> 8) & 255) : (0 - 1) in
     rc + ((wpid + c0 + c1 + w0 + c2 + c3 + _m0) & 0));

/// Writes the PASS status message into buffer b and outputs it.
effect(mmap, write) fn gx_emit_pass(b:int) -> int =
  let p0 = gx_wr_b(b, 0, 78) in
  let p1 = gx_wr_b(p0, 1, 65) in
  let p2 = gx_wr_b(p1, 2, 84) in
  let p3 = gx_wr_b(p2, 3, 73) in
  let p4 = gx_wr_b(p3, 4, 86) in
  let p5 = gx_wr_b(p4, 5, 69) in
  let p6 = gx_wr_b(p5, 6, 95) in
  let p7 = gx_wr_b(p6, 7, 83) in
  let p8 = gx_wr_b(p7, 8, 85) in
  let p9 = gx_wr_b(p8, 9, 80) in
  let p10 = gx_wr_b(p9, 10, 95) in
  let p11 = gx_wr_b(p10, 11, 71) in
  let p12 = gx_wr_b(p11, 12, 65) in
  let p13 = gx_wr_b(p12, 13, 84) in
  let p14 = gx_wr_b(p13, 14, 69) in
  let p15 = gx_wr_b(p14, 15, 61) in
  let p16 = gx_wr_b(p15, 16, 80) in
  let p17 = gx_wr_b(p16, 17, 65) in
  let p18 = gx_wr_b(p17, 18, 83) in
  let p19 = gx_wr_b(p18, 19, 83) in
  let p20 = gx_wr_b(p19, 20, 32) in
  let p21 = gx_wr_b(p20, 21, 99) in
  let p22 = gx_wr_b(p21, 22, 104) in
  let p23 = gx_wr_b(p22, 23, 101) in
  let p24 = gx_wr_b(p23, 24, 99) in
  let p25 = gx_wr_b(p24, 25, 107) in
  let p26 = gx_wr_b(p25, 26, 115) in
  let p27 = gx_wr_b(p26, 27, 61) in
  let p28 = gx_wr_b(p27, 28, 56) in
  let p29 = gx_wr_b(p28, 29, 47) in
  let p30 = gx_wr_b(p29, 30, 56) in
  let p31 = gx_wr_b(p30, 31, 10) in
  gx_write(1, p31, 32);

/// Writes the FAIL status message into buffer b and outputs it.
effect(mmap, write) fn gx_emit_fail(b:int) -> int =
  let p0 = gx_wr_b(b, 0, 78) in
  let p1 = gx_wr_b(p0, 1, 65) in
  let p2 = gx_wr_b(p1, 2, 84) in
  let p3 = gx_wr_b(p2, 3, 73) in
  let p4 = gx_wr_b(p3, 4, 86) in
  let p5 = gx_wr_b(p4, 5, 69) in
  let p6 = gx_wr_b(p5, 6, 95) in
  let p7 = gx_wr_b(p6, 7, 83) in
  let p8 = gx_wr_b(p7, 8, 85) in
  let p9 = gx_wr_b(p8, 9, 80) in
  let p10 = gx_wr_b(p9, 10, 95) in
  let p11 = gx_wr_b(p10, 11, 71) in
  let p12 = gx_wr_b(p11, 12, 65) in
  let p13 = gx_wr_b(p12, 13, 84) in
  let p14 = gx_wr_b(p13, 14, 69) in
  let p15 = gx_wr_b(p14, 15, 61) in
  let p16 = gx_wr_b(p15, 16, 70) in
  let p17 = gx_wr_b(p16, 17, 65) in
  let p18 = gx_wr_b(p17, 18, 73) in
  let p19 = gx_wr_b(p18, 19, 76) in
  let p20 = gx_wr_b(p19, 20, 10) in
  gx_write(1, p20, 21);

effect(mmap, read, write, close, pipe2, dup2, fork, execve, wait4, exit_group, clock_gettime)
/// CLI entry point running all zero-copy session supervisor gate cases.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 5 ? gx_exit(11) :
  let m = gx_mmap(65536) in
  let sup_p = cli_argv_ptr(1) in
  let wrk_p = cli_argv_ptr(2) in
  let sha_p = cli_argv_ptr(3) in
  let slt_p = cli_argv_ptr(4) in
  let slots = gx_parse_uint(m + 64, slt_p) in
  (slots < 1 || slots > 4096) ? gx_exit(11) :
  let flen = 8 + slots * 4 in
  // Build constant strings in arena
  let s_bad_sha = iterate(gx_fill_zero_step, 64, m + 1024, 48) in
  let _sbs = gx_wr_b(s_bad_sha, 64, 0) in
  let s_tmo = gx_wr_b(gx_wr_b(gx_wr_b(gx_wr_b(gx_wr_b(m + 1152, 0, 50), 1, 48), 2, 48), 3, 48), 4, 0) in
  let s_mr2 = gx_wr_b(gx_wr_b(m + 1168, 0, 50), 1, 0) in
  let s_mr0 = gx_wr_b(gx_wr_b(m + 1184, 0, 48), 1, 0) in
  let s_ks0 = gx_wr_b(gx_wr_b(m + 1200, 0, 48), 1, 0) in
  let s_ks1 = gx_wr_b(gx_wr_b(m + 1216, 0, 49), 1, 0) in
  // Frame buffers: m+4096 valid, m+16384 bad_slots, m+28672 bad_flags
  let fb_ok = gx_wr_i32(gx_wr_i32(m + 4096, 0, slots), 4, 0) in
  let fb_sc = gx_wr_i32(gx_wr_i32(m + 16384, 0, slots - 1), 4, 0) in
  let fb_fl = gx_wr_i32(gx_wr_i32(m + 28672, 0, slots), 4, 1) in
  // Case 1: bad CLI args -> rc == 11
  let av1 = gx_wr64(gx_wr64(m + 512, 0, sup_p), 8, 0) in
  let rc1 = gx_run_case(m, sup_p, av1, fb_ok, 0) in
  // Helper argv template @ m+640
  let av_b0 = gx_wr64(m + 640, 0, sup_p) in
  let av_b1 = gx_wr64(av_b0, 8, wrk_p) in
  let av_b2 = gx_wr64(av_b1, 16, _sbs) in
  let av_b3 = gx_wr64(av_b2, 24, slt_p) in
  let av_b4 = gx_wr64(av_b3, 32, s_tmo) in
  let av_b5 = gx_wr64(av_b4, 40, s_mr2) in
  let av_b6 = gx_wr64(av_b5, 48, s_ks0) in
  let av_b7 = gx_wr64(av_b6, 56, 0) in
  // Case 2: bad SHA-256 -> rc == 10
  let rc2 = gx_run_case(m, sup_p, av_b7, fb_ok, 0) in
  // Set valid SHA-256 for cases 3..7
  let av_ok = gx_wr64(av_b7, 16, sha_p) in
  // Case 3: clean EOF -> rc == 0
  let rc3 = gx_run_case(m, sup_p, av_ok, fb_ok, 0) in
  // Case 4: truncated frame (4 bytes) -> rc == 2
  let rc4 = gx_run_case(m, sup_p, av_ok, fb_ok, 4) in
  // Case 5: bad slot_count -> rc == 3
  let rc5 = gx_run_case(m, sup_p, av_ok, fb_sc, flen) in
  // Case 6: bad flags -> rc == 3
  let rc6 = gx_run_case(m, sup_p, av_ok, fb_fl, flen) in
  // Case 7: persistent round-trip (1 frame) -> rc == 0 and 8B resp
  let rc7 = gx_run_case(m, sup_p, av_ok, fb_ok, flen) in
  let nr7 = gx_rd64(m, 192) in
  // Case 8: kill-switch round-trip (1 frame) -> rc == 0 and 8B resp
  let av_ks = gx_wr64(gx_wr64(av_ok, 40, s_mr0), 48, s_ks1) in
  let rc8 = gx_run_case(m, sup_p, av_ks, fb_ok, flen) in
  let nr8 = gx_rd64(m, 192) in
  let fail_mask = (rc1 == 11 ? 0 : 1) | (rc2 == 10 ? 0 : 2) |
                  (rc3 == 0 ? 0 : 4) | (rc4 == 2 ? 0 : 8) |
                  (rc5 == 3 ? 0 : 16) | (rc6 == 3 ? 0 : 32) |
                  ((rc7 == 0 && nr7 == 8) ? 0 : 64) |
                  ((rc8 == 0 && nr8 == 8) ? 0 : 128) in
  let _e = (fail_mask == 0) ? gx_emit_pass(m + 2560) : gx_emit_fail(m + 2560) in
  gx_exit(fail_mask) + ((argc_dummy + _e) & 0);
