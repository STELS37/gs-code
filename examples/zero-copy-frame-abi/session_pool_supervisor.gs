import "std/session_loop.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Native pure-GS zero-libc supervisor / persistent session pool dispatcher
// for std/session_loop.gs Frame-ABI v1 workers (GS-NATIVE-ZERO-LIBC-SESSION-POOL-SUPERVISOR).
//
// CLI:
//   gs_session_pool_supervisor.elf <worker_elf> <sha256_hex64> <slots> <timeout_ms> <max_restarts> <kill_switch>
//
// Exit codes (fail-closed):
//   0  = clean EOF, all frames served byte-exact
//   2  = truncated frame on stdin
//   3  = bad Frame-ABI v1 outer header (slot_count != slots or flags != 0)
//   4  = stdout write error
//   5  = worker timeout watchdog triggered (SIGKILL + wait4)
//   6  = worker crash/restart limit exceeded
//   10 = worker binary missing / unreadable / SHA-256 mismatch (zero execve)
//   11 = invalid CLI arguments
//
// Reuses std/session_loop.gs (sloop_hdr_ok, sloop_read_exact, sloop_write_exact,
// sloop_wr64, sloop_rd64, sloop_wr_i32, sloop_rd_u32, sloop_wr_b) and
// gs_driver_core_cli.gs streaming SHA-256 (s256_init, s256_update, s256_final_hex).
// Pure GS, zero libc, zero recursion, zero Python on hot-path, zero new .c.

// ---- Arena layout (1 MiB mmap at m) ----
// m + 0      : state struct (256 B)
// m + 256    : sloop scratch ctx (128 B)
// m + 384    : pipe fds (in_pipe @ +384, out_pipe @ +392)
// m + 416    : argv (16 B) + envp (8 B @ +432 = [0] -> strict env={})
// m + 448    : ts_now (16 B) + pollfd (8 B @ +464)
// m + 480    : wait_status (8 B)
// m + 512    : struct stat (256 B, st_size @ +48)
// m + 1024   : s256 ctx (512 B, hex64 @ +240)
// m + 4096   : request frame buffer (65536 B)
// m + 69632  : 8-byte response buffer (64 B)
// m + 131072 : worker binary read buffer (786432 B)

/// Return arena pointer to session_loop scratch context (offset +256).
fn sup_o_ctx(m:int) -> int = m + 256;
/// Return arena pointer to worker stdin pipe fd pair (offset +384).
fn sup_o_inpipe(m:int) -> int = m + 384;
/// Return arena pointer to worker stdout pipe fd pair (offset +392).
fn sup_o_outpipe(m:int) -> int = m + 392;
/// Return arena pointer to execve argv vector (offset +416).
fn sup_o_argv(m:int) -> int = m + 416;
/// Return arena pointer to empty execve envp vector (offset +432).
fn sup_o_envp(m:int) -> int = m + 432;
/// Return arena pointer to clock_gettime timespec buffer (offset +448).
fn sup_o_ts_now(m:int) -> int = m + 448;
/// Return arena pointer to pollfd descriptor struct (offset +464).
fn sup_o_pollfd(m:int) -> int = m + 464;
/// Return arena pointer to wait4 status word (offset +480).
fn sup_o_wstat(m:int) -> int = m + 480;
/// Return arena pointer to fstat metadata buffer (offset +512).
fn sup_o_stat(m:int) -> int = m + 512;
/// Return arena pointer to streaming SHA-256 context (offset +1024).
fn sup_o_s256(m:int) -> int = m + 1024;
/// Return arena pointer to 64 KiB request frame buffer (offset +4096).
fn sup_o_frame(m:int) -> int = m + 4096;
/// Return arena pointer to 8-byte response buffer (offset +69632).
fn sup_o_resp(m:int) -> int = m + 69632;
/// Return arena pointer to worker binary read buffer (offset +131072).
fn sup_o_fbuf(m:int) -> int = m + 131072;
/// Return capacity in bytes of the worker binary read buffer (786432 B).
fn sup_fbuf_cap() -> int = 786432;

// Syscall wrappers
/// Allocate writable anonymous memory mapping of size bytes via mmap syscall.
effect(mmap) fn sfx_mmap(n:int) -> int = sys_mmap_rw(n);
/// Open path relative to dirfd via openat syscall.
effect(openat) fn sfx_openat(dir:int, p:int, fl:int, mode:int) -> int = sys_openat(dir, p, fl, mode);
/// Query file metadata for open descriptor via fstat syscall.
effect(fstat) fn sfx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Read up to n bytes from descriptor into buffer via read syscall.
effect(read) fn sfx_read(fd:int, b:int, n:int) -> int = sys_read(fd, b, n);
/// Write up to n bytes from buffer to descriptor via write syscall.
effect(write) fn sfx_write(fd:int, b:int, n:int) -> int = sys_write(fd, b, n);
/// Close file descriptor via close syscall.
effect(close) fn sfx_close(fd:int) -> int = sys_close(fd);
/// Create unidirectional pipe pair with flags via pipe2 syscall.
effect(pipe2) fn sfx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
/// Duplicate descriptor onto target fd via dup2 syscall.
effect(dup2) fn sfx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Fork child worker process via fork syscall.
effect(fork) fn sfx_fork() -> int = sys_fork();
/// Replace process image with verified worker ELF via execve syscall.
effect(execve) fn sfx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Reap or poll child worker exit status via wait4 syscall.
effect(wait4) fn sfx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
/// Send signal to worker process via kill syscall.
effect(kill) fn sfx_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
/// Read clock timestamp into timespec buffer via clock_gettime syscall.
effect(clock_gettime) fn sfx_clock(clk:int, ts:int) -> int = sys_clock_gettime(clk, ts);
/// Wait for descriptor readiness with millisecond timeout via poll syscall.
effect(poll) fn sfx_poll(fds:int, nfds:int, tmo_ms:int) -> int = sys_poll(fds, nfds, tmo_ms);
/// Terminate supervisor process with exit code via exit_group syscall.
effect(exit_group) fn sfx_exit(c:int) -> int = sys_exit(c);

// ---- Decimal & hex CLI parsing ----
effect(mmap)
/// Advance decimal unsigned integer parser state by one byte.
fn sup_parse_uint_step(st:int, i:int) -> int =
  let done = sloop_rd64(st, 16) in
  done != 0 ? st :
  let p = sloop_rd64(st, 0) in
  let b = buf_byte(p, i) & 255 in
  b == 0 ? sloop_wr64(st, 16, 1) :
  (b < 48 || b > 57) ? sloop_wr64(sloop_wr64(st, 24, 1), 16, 1) :
  let acc = sloop_rd64(st, 8) in
  (acc > 999999999) ? sloop_wr64(sloop_wr64(st, 24, 1), 16, 1) :
  sloop_wr64(st, 8, acc * 10 + (b - 48));

effect(mmap)
/// Parse NUL-terminated unsigned decimal CLI argument or return -1.
fn sup_parse_uint(scratch:int, p:int) -> int =
  let b0 = buf_byte(p, 0) & 255 in
  b0 == 0 ? (0 - 1) :
  let s0 = sloop_wr64(scratch, 0, p) in
  let s1 = sloop_wr64(s0, 8, 0) in
  let s2 = sloop_wr64(s1, 16, 0) in
  let s3 = sloop_wr64(s2, 24, 0) in
  let sf = iterate(sup_parse_uint_step, 16, s3) in
  (sloop_rd64(sf, 24) != 0 || sloop_rd64(sf, 16) == 0) ? (0 - 1) : sloop_rd64(sf, 8);

effect(mmap)
/// Accumulate lowercase hex validation result for one SHA-256 digest byte.
fn sup_hex64_valid_step(acc:int, i:int, p:int) -> int =
  let b = buf_byte(p, i) & 255 in
  let ok = ((b >= 48 && b <= 57) || (b >= 97 && b <= 102)) ? 1 : 0 in
  acc + (ok == 1 ? 0 : 1);

effect(mmap)
/// Return 1 if string is a valid 64-character lowercase hexadecimal digest.
fn sup_hex64_valid(p:int) -> int =
  let bad = iterate(sup_hex64_valid_step, 64, 0, p) in
  (bad == 0 && (buf_byte(p, 64) & 255) == 0) ? 1 : 0;

effect(mmap)
/// Accumulate constant-time XOR difference for one digest byte.
fn sup_eq64_step(diff:int, i:int, a:int, b:int) -> int =
  diff | ((buf_byte(a, i) & 255) ^ (buf_byte(b, i) & 255));

// Constant-time 64-byte equality check
effect(mmap)
/// Compare two 64-byte SHA-256 hex strings in constant time.
fn sup_eq64(a:int, b:int) -> int =
  iterate(sup_eq64_step, 64, 0, a, b) == 0 ? 1 : 0;

// ---- Monotonic clock helper (returns ns) ----
effect(mmap, clock_gettime)
/// Return current monotonic clock timestamp in nanoseconds.
fn sup_now_ns(m:int) -> int =
  let ts = sup_o_ts_now(m) in
  let _r = sfx_clock(1, ts) in
  (sloop_rd64(ts, 0) * 1000000000) + sloop_rd64(ts, 8) + (_r & 0);

// ---- Fail-closed binary SHA-256 verification ----
effect(read)
/// Read one chunk of the worker binary into the arena buffer.
fn sup_fbuf_read_step(st:int, _i:int, fd:int, buf:int, sz:int) -> int =
  st < 0 ? st :
  st >= sz ? st :
  let rem = sz - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sfx_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);


// Fast 64-byte block SHA-256 feeder (v7): directly reuses shared s256_compress_ptr.
effect(mmap)
/// Update streaming SHA-256 context with one 64-byte worker block.
fn sup_s256_blk_step(buf:int, blk_i:int, c:int) -> int =
  let _cm = s256_compress_ptr(c, buf + (blk_i << 6)) in
  buf + (_cm & 0);
effect(mmap, openat, fstat, read, close)
/// Open, stat, read, and verify worker ELF SHA-256 digest before execve.
fn sup_verify_sha256(m:int) -> int =
  let path = sloop_rd64(m, 80) in
  let exp_hex = sloop_rd64(m, 88) in
  let fd = sfx_openat(0 - 100, path, 655360, 0) in // O_RDONLY | O_NOFOLLOW | O_CLOEXEC
  fd < 0 ? 0 :
  let st = sup_o_stat(m) in
  let sr = sfx_fstat(fd, st) in
  sr < 0 ? (0 + (sfx_close(fd) & 0)) :
  let sz = sloop_rd64(st, 48) in
  (sz <= 0 || sz > sup_fbuf_cap()) ? (0 + (sfx_close(fd) & 0)) :
  let fbuf = sup_o_fbuf(m) in
  let first = sfx_read(fd, fbuf, sz) in
  let got = first == sz ? sz : (first < 0 ? first : iterate(sup_fbuf_read_step, 16, first, fd, fbuf, sz)) in
  let _cl = sfx_close(fd) in
  got != sz ? (0 + (_cl & 0)) :
  let c = sup_o_s256(m) in
  let _i = s256_init(c) in
  let nblk = sz >> 6 in
  let _b = nblk > 0 ? iterate(sup_s256_blk_step, nblk, fbuf, c + (_i & 0)) : fbuf in
  let _wt = wr_u64_le(c + (_b & 0), 96, nblk << 9) in
  let _wb = wr_u64_le(c + (_wt & 0), 104, 0) in
  let tail = sz & 63 in
  let _u = tail > 0 ? s256_update(c + (_wb & 0), fbuf + (nblk << 6), tail) : 0 in
  let _f = s256_final_hex(c + ((_wb + _u) & 0)) in
  sup_eq64(c + 240, exp_hex) + ((_cl + _i + _b + _wt + _wb + _u + _f) & 0);

// ---- Worker lifecycle ----
effect(mmap, close, kill, wait4)
/// Close worker pipes, optionally send SIGKILL, and reap child via wait4.
fn sup_stop_worker(m:int, do_kill:int) -> int =
  sloop_rd64(m, 24) == 0 ? m :
  let pid = sloop_rd64(m, 0) in
  let _c1 = sfx_close(sloop_rd64(m, 8)) in
  let _c2 = sfx_close(sloop_rd64(m, 16)) in
  let _k = (do_kill == 1 && pid > 0) ? sfx_kill(pid, 9) : 0 in
  let _w = (pid > 0) ? sfx_wait4(pid, sup_o_wstat(m), 0, 0) : 0 in
  sloop_wr64(sloop_wr64(m, 24, 0), 0, 0) + ((_c1 + _c2 + _k + _w) & 0);

effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group)
/// Create stdin/stdout pipes, fork child, and execve verified worker ELF.
fn sup_spawn_worker(m:int) -> int =
  let cached = sloop_rd64(m, 144) in
  let ok = cached == 1 ? 1 : sup_verify_sha256(m) in
  let m0 = cached == 1 ? sloop_wr64(m, 144, 0) : m in
  ok != 1 ? sloop_wr64(m0, 96, 10) :
  let in_p = sup_o_inpipe(m) in
  let out_p = sup_o_outpipe(m) in
  let r1 = sfx_pipe2(in_p, 524288) in           // O_CLOEXEC
  r1 < 0 ? sloop_wr64(m, 96, 6) :
  let r2 = sfx_pipe2(out_p, 526336) in          // O_CLOEXEC | O_NONBLOCK
  r2 < 0 ? (let _x = sfx_close(sloop_rd_u32(in_p, 0)) + sfx_close(sloop_rd_u32(in_p, 4)) in sloop_wr64(m, 96, 6) + (_x & 0)) :
  let in_rd = sloop_rd_u32(in_p, 0) in
  let in_wr = sloop_rd_u32(in_p, 4) in
  let out_rd = sloop_rd_u32(out_p, 0) in
  let out_wr = sloop_rd_u32(out_p, 4) in
  let path = sloop_rd64(m, 80) in
  let av = sloop_wr64(sloop_wr64(sup_o_argv(m), 0, path), 8, 0) in
  let ep = sloop_wr64(sup_o_envp(m), 0, 0) in   // strict env={}
  let pid = sfx_fork() in
  pid < 0 ? sloop_wr64(m, 96, 6) :
  (pid == 0 ?
    (let _d0 = sfx_dup2(in_rd, 0) in
     let _d1 = sfx_dup2(out_wr, 1) in
     let _c0 = sfx_close(in_rd) in
     let _c1 = sfx_close(in_wr) in
     let _c2 = sfx_close(out_rd) in
     let _c3 = sfx_close(out_wr) in
     let _ex = sfx_execve(path, av, ep) in
     let _zz = sfx_exit(127) in
     _zz + ((_d0 + _d1 + _c0 + _c1 + _c2 + _c3 + _ex) & 0)) :
    (let _cr = sfx_close(in_rd) in
     let _cw = sfx_close(out_wr) in
     let m1 = sloop_wr64(m, 0, pid) in
     let m2 = sloop_wr64(m1, 8, in_wr) in
     let m3 = sloop_wr64(m2, 16, out_rd) in
     sloop_wr64(m3, 24, 1) + ((_cr + _cw) & 0)));

// ---- Event-driven read of 8-byte response with sys_poll + CLOCK_MONOTONIC deadline ----
// read_err codes: 0 = ok (got == 8), 1 = worker EOF/crash, 2 = timeout
effect(mmap, read, clock_gettime, poll)
/// Read worker response bytes under poll-based deadline watchdog.
fn sup_wd_read_step(m:int, _i:int) -> int =
  let got = sloop_rd64(m, 104) in
  let err = sloop_rd64(m, 112) in
  (got >= 8 || err != 0) ? m :
  let fd = sloop_rd64(m, 16) in
  let n = sfx_read(fd, sup_o_resp(m) + got, 8 - got) in
  n > 0 ? sloop_wr64(m, 104, got + n) :
  n == 0 ? sloop_wr64(m, 112, 1) :
  n == (0 - 11) ? // EAGAIN: block in kernel via sys_poll until POLLIN or deadline
    (let rem_ns = sloop_rd64(m, 120) - sup_now_ns(m) in
     rem_ns <= 0 ? sloop_wr64(m, 112, 2) :
     let raw_ms = (rem_ns + 999999) / 1000000 in
     let rem_ms = raw_ms < 1 ? 1 : (raw_ms > 60000 ? 60000 : raw_ms) in
     let pfd0 = sloop_wr_i32(sup_o_pollfd(m), 0, fd) in
     let pfd1 = sloop_wr_b(pfd0, 4, 1) in // POLLIN
     let pfd2 = sloop_wr_b(pfd1, 5, 0) in
     let pfd3 = sloop_wr_b(pfd2, 6, 0) in
     let pfd4 = sloop_wr_b(pfd3, 7, 0) in
     let pr = sfx_poll(pfd4, 1, rem_ms) in
     pr == 0 ? sloop_wr64(m, 112, 2) :
     pr < 0 ? (pr == (0 - 4) ? m : sloop_wr64(m, 112, 1)) :
     m + (pr & 0)) :
  sloop_wr64(m, 112, 1);

// Send one frame to active worker and read 8-byte response with watchdog.
// Returns: 0 = ok, 1 = worker died (retryable), 2 = timeout (fatal rc=5)
effect(mmap, read, write, clock_gettime, poll)
/// Send one request frame to worker and read its 8-byte response under watchdog.
fn sup_exchange_once(m:int) -> int =
  let fd_w = sloop_rd64(m, 8) in
  let wrc = sloop_write_exact(sup_o_ctx(m), fd_w, sup_o_frame(m), sloop_rd64(m, 40)) in
  wrc != 0 ? 1 :
  let dl = sup_now_ns(m) + sloop_rd64(m, 48) in
  let m1 = sloop_wr64(m, 104, 0) in
  let m2 = sloop_wr64(m1, 112, 0) in
  let m3 = sloop_wr64(m2, 120, dl) in
  // Zero-spin fast-path: direct read (or single poll+read) handles atomic 8-byte PIPE_BUF reply
  // without spinning 65,536 no-op iterate callbacks per frame.
  let m4 = sup_wd_read_step(m3, 0) in
  let m5 = (sloop_rd64(m4, 104) >= 8 || sloop_rd64(m4, 112) != 0) ? m4 : sup_wd_read_step(m4, 1) in
  let mf = (sloop_rd64(m5, 104) >= 8 || sloop_rd64(m5, 112) != 0) ? m5 : iterate(sup_wd_read_step, 16, m5) in
  let err = sloop_rd64(mf, 112) in
  let got = sloop_rd64(mf, 104) in
  err == 2 ? 2 : (got == 8 ? 0 : 1);

// Ensure worker alive (reap dead child via WNOHANG if needed)
effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4)
/// Spawn worker process if not currently running.
fn sup_ensure_worker(m:int) -> int =
  sloop_rd64(m, 24) == 0 ? sup_spawn_worker(m) :
  let wr = sfx_wait4(sloop_rd64(m, 0), sup_o_wstat(m), 1, 0) in // WNOHANG=1
  wr == 0 ? m :
  let m1 = sup_stop_worker(m, 0) in
  let r = sloop_rd64(m1, 64) in
  r >= sloop_rd64(m1, 56) ? sloop_wr64(m1, 96, 6) :
  sup_spawn_worker(sloop_wr64(m1, 64, r + 1));

// Dispatch with automatic restart on worker crash (persistent mode)
effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4, clock_gettime, poll)
/// Dispatch request frame with restart retry budget on worker failure.
fn sup_dispatch_retry_step(m:int, _i:int) -> int =
  (sloop_rd64(m, 96) != 0 || sloop_rd64(m, 136) == 1) ? m :
  let m1 = sup_ensure_worker(m) in
  sloop_rd64(m1, 96) != 0 ? m1 :
  let rc = sup_exchange_once(m1) in
  rc == 0 ? sloop_wr64(m1, 136, 1) :
  rc == 2 ? sloop_wr64(sup_stop_worker(m1, 1), 96, 5) :
  // Worker died mid-call: kill/reap, increment restarts, retry up to max_restarts
  let m2 = sup_stop_worker(m1, 1) in
  let r = sloop_rd64(m2, 64) in
  r >= sloop_rd64(m2, 56) ? sloop_wr64(m2, 96, 6) :
  sloop_wr64(m2, 64, r + 1);

// One frame iteration of the supervisor loop
effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4, clock_gettime, poll)
/// Process one stdin Frame-ABI v1 request, dispatch to worker, and write reply.
fn sup_loop_step(m:int, _i:int) -> int =
  sloop_rd64(m, 96) != 0 ? m :
  let rr = sloop_read_exact(sup_o_ctx(m), 0, sup_o_frame(m), sloop_rd64(m, 40)) in
  rr == 0 ? sloop_wr64(m, 96, 1) :
  rr < 0 ? sloop_wr64(m, 96, 2) :
  sloop_hdr_ok(sup_o_frame(m), sloop_rd64(m, 32), 0) != 1 ? sloop_wr64(m, 96, 3) :
  let ks = sloop_rd64(m, 72) in
  let m_done = ks == 1 ?
    (let ms = sup_spawn_worker(m) in
     sloop_rd64(ms, 96) != 0 ? ms :
     let rc = sup_exchange_once(ms) in
     let mc = sup_stop_worker(ms, rc == 0 ? 0 : 1) in
     rc == 0 ? sloop_wr64(mc, 136, 1) :
     rc == 2 ? sloop_wr64(mc, 96, 5) : sloop_wr64(mc, 96, 6)) :
    (let m0 = sloop_wr64(m, 136, 0) in
     let mr = sup_dispatch_retry_step(m0, 0) in
     (sloop_rd64(mr, 96) != 0 || sloop_rd64(mr, 136) == 1) ? mr :
     iterate(sup_dispatch_retry_step, 33, mr)) in
  sloop_rd64(m_done, 96) != 0 ? m_done :
  let wrc = sloop_write_exact(sup_o_ctx(m_done), 1, sup_o_resp(m_done), 8) in
  wrc != 0 ? sloop_wr64(m_done, 96, 4) :
  sloop_wr64(m_done, 128, sloop_rd64(m_done, 128) + 1);

// Hierarchical bounded loop (16^4 = 65,536 max frames, ~50 wasted checks on EOF instead of 65,436)
effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4, clock_gettime, poll)
/// Run up to 16 sequential supervisor frame dispatch steps.
fn sup_run_16(m:int, _i:int) -> int =
  sloop_rd64(m, 96) != 0 ? m : iterate(sup_loop_step, 16, m);

effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4, clock_gettime, poll)
/// Run up to 256 sequential supervisor frame dispatch steps.
fn sup_run_256(m:int, _i:int) -> int =
  sloop_rd64(m, 96) != 0 ? m : iterate(sup_run_16, 16, m);

effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4, clock_gettime, poll)
/// Run up to 4096 sequential supervisor frame dispatch steps.
fn sup_run_4096(m:int, _i:int) -> int =
  sloop_rd64(m, 96) != 0 ? m : iterate(sup_run_256, 16, m);

effect(mmap, openat, fstat, read, write, close, pipe2, dup2, fork, execve, exit_group, kill, wait4, clock_gettime, poll)
/// Parse CLI arguments, verify worker digest, and run Frame-ABI v1 supervisor loop.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 7 ? sfx_exit(11) :
  let m = sfx_mmap(1048576) in
  let wp = cli_argv_ptr(1) in
  let hp = cli_argv_ptr(2) in
  let slots = sup_parse_uint(sup_o_ctx(m), cli_argv_ptr(3)) in
  let tmo_ms = sup_parse_uint(sup_o_ctx(m), cli_argv_ptr(4)) in
  let max_r = sup_parse_uint(sup_o_ctx(m), cli_argv_ptr(5)) in
  let ks = sup_parse_uint(sup_o_ctx(m), cli_argv_ptr(6)) in
  (sup_hex64_valid(hp) != 1 || slots < 1 || slots > 4096 || tmo_ms < 1 || tmo_ms > 60000 || max_r < 0 || max_r > 32 || (ks != 0 && ks != 1)) ? sfx_exit(11) :
  let m1 = sloop_wr64(m, 24, 0) in
  let m2 = sloop_wr64(m1, 32, slots) in
  let m3 = sloop_wr64(m2, 40, 8 + slots * 4) in
  let m4 = sloop_wr64(m3, 48, tmo_ms * 1000000) in
  let m5 = sloop_wr64(m4, 56, max_r) in
  let m6 = sloop_wr64(m5, 64, 0) in
  let m7 = sloop_wr64(m6, 72, ks) in
  let m8 = sloop_wr64(m7, 80, wp) in
  let m9 = sloop_wr64(m8, 88, hp) in
  let m10 = sloop_wr64(m9, 96, 0) in
  let m11 = sloop_wr64(m10, 128, 0) in
  // Verify SHA-256 upfront (fail-closed rc=10 even on empty stdin)
  let sha_ok = sup_verify_sha256(m11) in
  sha_ok != 1 ? sfx_exit(10) :
  // Cache verified status for the initial spawn only; every restart re-hashes
  let m12 = sloop_wr64(m11, 144, 1) in
  let mf = iterate(sup_run_4096, 16, m12) in
  let _cl = sup_stop_worker(mf, 0) in
  let stop = sloop_rd64(mf, 96) in
  sfx_exit(stop == 1 ? 0 : stop) + ((argc_dummy + _cl) & 0);
