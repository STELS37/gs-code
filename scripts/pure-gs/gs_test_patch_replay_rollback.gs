import "std/slice.gs"

// Zero-libc pure-GS patch/replay/rollback verification runner.
// Uses live repo Pillar 5 deterministic replay + release seal binaries under env -i PATH="".
// Usage: gs_test_patch_replay_rollback.elf <p5_replay.elf> <gs_release_seal.elf>
// Requires --dep std/slice.gs

/// Perform rd u32 (effect: mem).
effect(mem) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Perform wr u32 (effect: mem).
effect(mem) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Perform rd u64 (effect: mem).
effect(mem) fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

/// Perform wr u64 (effect: mem).
effect(mem) fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

/// Loop step helper accumulating find sub state.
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

/// Find sub from the input buffer or path.
effect(mem) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = wr_u64(st, 0, hay) + wr_u64(st, 8, hlen) + wr_u64(st, 16, ndl) + wr_u64(st, 24, nlen) + wr_u64(st, 32, 0) in
  iterate(find_sub_step, hlen - nlen + 2 + u * 0, 0 - 1, st);

/// Loop step helper accumulating read all state.
effect(fs_rw, fs_ro, mem) fn read_all_step(acc:int, i:int, st:int) -> int =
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

/// Read all fd from the input buffer or path.
effect(fs_rw, fs_ro, mem) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = wr_u64(st, 0, 0) + wr_u64(st, 8, fd) + wr_u64(st, 16, dst) + wr_u64(st, 24, cap) in
  iterate(read_all_step, 128 + u * 0, 0, st);

/// Perform rd pipe str (effect: fs_rw, mem).
effect(fs_rw, mem) fn rd_pipe_str(pr:int, pw:int, dst:int, off:int, n:int) -> int =
  let c0 = sys_close(pw) in
  let r = sys_read(pr + c0 * 0, dst + off, n) in
  let z = buf_set_byte(dst, off + n + r * 0, 0) in
  let c1 = sys_close(pr + z * 0) in
  n + c1 * 0;

/// Run ctx and return status code.
effect(proc, fs_ro, fs_rw, mem) fn run_ctx(ctx:int) -> int =
  let st = rd_u64(ctx, 0) in
  let pfd = rd_u64(ctx, 8) in
  let wstat = rd_u64(ctx, 16) in
  let argv = rd_u64(ctx, 24) in
  let envp = rd_u64(ctx, 32) in
  let out_b = rd_u64(ctx, 40) in
  let out_cap = rd_u64(ctx, 48) in
  let argv0 = rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = rd_u32(pfd + r0 * 0, 0) in
  let pw = rd_u32(pfd + r0 * 0, 4) in
  let pid = sys_fork() + (pr + pw) * 0 in
  pid < 0 ? (let c0 = sys_close(pr) in let c1 = sys_close(pw + c0 * 0) in 0 - 2 + c1 * 0) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + c0 * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let ex = sys_execve(argv0 + c1 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c0 = sys_close(pw) in
    let n = read_all_fd(pr + c0 * 0, out_b, out_cap - 1, st) in
    let z = buf_set_byte(out_b, n, 0) in
    let c1 = sys_close(pr + z * 0) in
    let uw = wr_u64(ctx, 56, n + c1 * 0) in
    let w = sys_wait4(pid + uw * 0, wstat, 0, 0) in
    let status = rd_u32(wstat + w * 0, 0) in
    (status & 127) == 0 ? ((status >> 8) & 255) : (0 - 100 - (status & 127))
  );

/// Predicate checking whether tok holds.
effect(mem) fn has_tok(ctx:int, ndl:int, nlen:int) -> int =
  let out_b = rd_u64(ctx, 40) in
  let out_len = rd_u64(ctx, 56) in
  let st = rd_u64(ctx, 0) in
  find_sub(out_b, out_len, ndl, nlen, st + 64);

/// Run p5 and return status code.
effect(fs_rw, proc, fs_ro, mem) fn run_p5(ctx:int, p5:int, a:int, b:int) -> int =
  let argv = rd_u64(ctx, 24) in
  let u = wr_u64(argv, 0, p5) + wr_u64(argv, 8, a) + wr_u64(argv, 16, b) + wr_u64(argv, 24, 0) in
  run_ctx(ctx + u * 0);

/// Run seal and return status code.
effect(fs_rw, proc, fs_ro, mem) fn run_seal(ctx:int, seal:int, flag:int, target:int) -> int =
  let argv = rd_u64(ctx, 24) in
  let u = wr_u64(argv, 0, seal) + wr_u64(argv, 8, flag) + wr_u64(argv, 16, target) + wr_u64(argv, 24, 0) in
  run_ctx(ctx + u * 0);

/// Thin pipe2 syscall wrapper for open str pipe (pfd).
effect(fs_rw, proc, mem) fn open_str_pipe(pfd:int) -> int =
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) : r0;

/// Entry point dispatching CLI flags and executing the module workflow.
effect(openat, read, write, close, mmap, proc, exit_group, fs_ro, fs_rw, mem) fn main(argc_dummy:int) -> int =
  cli_argc() < 3 ? (
    let m = "USAGE: gs_test_patch_replay_rollback.elf <p5_replay.elf> <gs_release_seal.elf>\n" in
    let w = sys_write(2, m, 79) in
    sys_exit(2 + w * 0)
  ) :
  let mem = sys_mmap_rw(131072) in
  let pool = mem + 0 in
  let ctx = mem + 4096 in
  let st = mem + 8192 in
  let pfd = mem + 12288 in
  let wstat = mem + 12320 in
  let argv = mem + 12352 in
  let envp = mem + 12480 in
  let out_b = mem + 16384 in
  let sha1 = mem + 32768 in
  let sha2 = mem + 33024 in
  let p5 = cli_argv_ptr(1) in
  let seal = cli_argv_ptr(2) in
  let ue = wr_u64(envp, 0, 0) in
  let uc = wr_u64(ctx, 0, st) + wr_u64(ctx, 8, pfd) + wr_u64(ctx, 16, wstat) + wr_u64(ctx, 24, argv) + wr_u64(ctx, 32, envp) + wr_u64(ctx, 40, out_b) + wr_u64(ctx, 48, 16384) + wr_u64(ctx, 56, 0) in

  let p0 = open_str_pipe(pfd + (ue + uc) * 0) in
  let s_gold = "pillar5/deterministic-replay/fixtures/golden_trace.tsv" in
  let w0p = sys_write(rd_u32(pfd + p0 * 0, 4), s_gold, 54) in
  let l0 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w0p * 0, pool, 0, 54) in

  let p1 = open_str_pipe(pfd + l0 * 0) in
  let s_mut = "pillar5/deterministic-replay/fixtures/mutated_trace.tsv" in
  let w1p = sys_write(rd_u32(pfd + p1 * 0, 4), s_mut, 55) in
  let l1 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w1p * 0, pool, 128, 55) in

  let p2 = open_str_pipe(pfd + l1 * 0) in
  let s_trn = "pillar5/deterministic-replay/fixtures/truncated_trace.tsv" in
  let w2p = sys_write(rd_u32(pfd + p2 * 0, 4), s_trn, 57) in
  let l2 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w2p * 0, pool, 256, 57) in

  let p3 = open_str_pipe(pfd + l2 * 0) in
  let s_mis = "pillar5/deterministic-replay/fixtures/does_not_exist.tsv" in
  let w3p = sys_write(rd_u32(pfd + p3 * 0, 4), s_mis, 56) in
  let l3 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w3p * 0, pool, 384, 56) in

  let p4 = open_str_pipe(pfd + l3 * 0) in
  let s_flg = "--sha256" in
  let w4p = sys_write(rd_u32(pfd + p4 * 0, 4), s_flg, 8) in
  let l4 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w4p * 0, pool, 512, 8) in

  let p5x = open_str_pipe(pfd + l4 * 0) in
  let t_pass = "P5_REPLAY=PASS" in
  let w5p = sys_write(rd_u32(pfd + p5x * 0, 4), t_pass, 14) in
  let l5 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w5p * 0, pool, 640, 14) in

  let p6 = open_str_pipe(pfd + l5 * 0) in
  let t_comm = "ACTION=COMMIT" in
  let w6p = sys_write(rd_u32(pfd + p6 * 0, 4), t_comm, 13) in
  let l6 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w6p * 0, pool, 768, 13) in

  let p7 = open_str_pipe(pfd + l6 * 0) in
  let t_fail = "P5_REPLAY=FAIL" in
  let w7p = sys_write(rd_u32(pfd + p7 * 0, 4), t_fail, 14) in
  let l7 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w7p * 0, pool, 896, 14) in

  let p8 = open_str_pipe(pfd + l7 * 0) in
  let t_roll = "ACTION=ROLLBACK" in
  let w8p = sys_write(rd_u32(pfd + p8 * 0, 4), t_roll, 15) in
  let l8 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w8p * 0, pool, 1024, 15) in

  let p9 = open_str_pipe(pfd + l8 * 0) in
  let t_d107 = "FIRST_DIVERGENCE_OFFSET=107" in
  let w9p = sys_write(rd_u32(pfd + p9 * 0, 4), t_d107, 27) in
  let l9 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w9p * 0, pool, 1152, 27) in

  let p10 = open_str_pipe(pfd + l9 * 0) in
  let t_d093 = "FIRST_DIVERGENCE_OFFSET=93" in
  let w10p = sys_write(rd_u32(pfd + p10 * 0, 4), t_d093, 26) in
  let l10 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w10p * 0, pool, 1280, 26) in

  let p11 = open_str_pipe(pfd + l10 * 0) in
  let t_err = "P5_REPLAY=ERROR" in
  let w11p = sys_write(rd_u32(pfd + p11 * 0, 4), t_err, 15) in
  let l11 = rd_pipe_str(rd_u32(pfd, 0), rd_u32(pfd, 4) + w11p * 0, pool, 1408, 15) in

  let r1 = run_p5(ctx + l11 * 0, p5, pool + 0, pool + 0) in
  let h1a = has_tok(ctx, pool + 640, 14) in
  let h1b = has_tok(ctx, pool + 768, 13) in
  r1 != 0 || h1a < 0 || h1b < 0 ? (
    let m = "FAIL: case1 golden replay\n" in
    let w = sys_write(2, m, 26) in
    sys_exit(1 + w * 0)
  ) :

  let r2 = run_p5(ctx + (h1a + h1b) * 0, p5, pool + 0, pool + 128) in
  let h2a = has_tok(ctx, pool + 896, 14) in
  let h2b = has_tok(ctx, pool + 1024, 15) in
  let h2c = has_tok(ctx, pool + 1152, 27) in
  r2 != 13 || h2a < 0 || h2b < 0 || h2c < 0 ? (
    let m = "FAIL: case2 mutated rollback\n" in
    let w = sys_write(2, m, 29) in
    sys_exit(2 + w * 0)
  ) :

  let r3 = run_p5(ctx + (h2a + h2b + h2c) * 0, p5, pool + 0, pool + 256) in
  let h3a = has_tok(ctx, pool + 896, 14) in
  let h3b = has_tok(ctx, pool + 1024, 15) in
  let h3c = has_tok(ctx, pool + 1280, 26) in
  r3 != 13 || h3a < 0 || h3b < 0 || h3c < 0 ? (
    let m = "FAIL: case3 truncated rollback\n" in
    let w = sys_write(2, m, 31) in
    sys_exit(3 + w * 0)
  ) :

  let r4 = run_p5(ctx + (h3a + h3b + h3c) * 0, p5, pool + 0, pool + 384) in
  let h4a = has_tok(ctx, pool + 1408, 15) in
  let h4b = has_tok(ctx, pool + 1024, 15) in
  r4 != 2 || h4a < 0 || h4b < 0 ? (
    let m = "FAIL: case4 missing file rollback\n" in
    let w = sys_write(2, m, 34) in
    sys_exit(4 + w * 0)
  ) :

  let r5 = run_seal(ctx + (h4a + h4b) * 0, seal, pool + 512, pool + 0) in
  let n5 = rd_u64(ctx, 56) in
  let cp5 = r5 == 0 && n5 >= 64 ? bslice_copy_n(sha1, 0, out_b, 0, 64) : 0 in
  r5 != 0 || n5 < 64 ? (
    let m = "FAIL: case5 seal sha256 run1\n" in
    let w = sys_write(2, m, 29) in
    sys_exit(5 + w * 0)
  ) :

  let r6 = run_seal(ctx + cp5 * 0, seal, pool + 512, pool + 0) in
  let n6 = rd_u64(ctx, 56) in
  let cp6 = r6 == 0 && n6 >= 64 ? bslice_copy_n(sha2, 0, out_b, 0, 64) : 0 in
  let eq6 = r6 == 0 && n6 >= 64 ? bslice_eq_n(sha1, 0, sha2, 0, 64, st + 64 + cp6 * 0) : 0 in
  r6 != 0 || n6 < 64 || eq6 != 1 ? (
    let m = "FAIL: case6 seal sha256 determinism\n" in
    let w = sys_write(2, m, 36) in
    sys_exit(6 + w * 0)
  ) :

  let hdr = "GS_PATCH_REPLAY_ROLLBACK_TEST=PASS cases=6/6 sha256=" in
  let w0 = sys_write(1, hdr, 52) in
  let w1 = sys_write(1, sha1 + w0 * 0, 64) in
  let nl = "\n" in
  let w2 = sys_write(1 + w1 * 0, nl, 1) in
  sys_exit(0 + w2 * 0);
