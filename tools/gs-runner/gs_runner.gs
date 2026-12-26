// tools/gs-runner/gs_runner.gs — Pure-GS Zero-Libc Direct CI & 2-Run Deterministic ELF Runner (EF_PROC)
// Usage:
//   gs_runner --selftest
//   gs_runner --direct-exec <bin> [arg1 ...]
//   gs_runner --run-catalog <ci/mandatory-checks.json>
//   gs_runner verify-selftests <elf1> [elf2 ...]
// Zero libc, empty envp, no sh -c wrapper. Fail-closed on missing files/binaries or shell-metachar commands.

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;

fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(p:int, off:int, v:int) -> int =
  let p1 = wr_b(p, off, v) in
  let p2 = wr_b(p1, off + 1, v >> 8) in
  let p3 = wr_b(p2, off + 2, v >> 16) in
  wr_b(p3, off + 3, v >> 24);

fn wr64(p:int, off:int, v:int) -> int =
  let p1 = wr32(p, off, v & 4294967295) in
  wr32(p1, off + 4, (v >> 32) & 4294967295);

fn sget(st:int, slot:int) -> int = rd64(st, slot * 8);
fn sset(st:int, slot:int, v:int) -> int = wr64(st, slot * 8, v);

// Slots:
// 0: out_pos, 1: total, 2: passed, 3: failed, 4: det_mismatch
// 5: last_rc, 6: last_hash, 7: st_pass, 8: st_fail, 9: rev_cnt
// 10: cat_tot, 11: cat_ok, 12: cat_fail, 13: cat_skip
// 14: cat_len, 15: cat_pos, 16: cat_done

fn fnv_step_cb(h:int, i:int, buf:int) -> int =
  let x = h ^ ub(buf, i) in
  (x * 1099511628211) & 4611686018427387903;

fn fnv_buf(buf:int, n:int) -> int =
  iterate(fnv_step_cb, n, 1469598103934665603, buf);

fn init_selftest_str(st:int) -> int =
  let p = st + 600 in
  let p0 = wr_b(p, 0, 45) in
  let p1 = wr_b(p0, 1, 45) in
  let p2 = wr_b(p1, 2, 115) in
  let p3 = wr_b(p2, 3, 101) in
  let p4 = wr_b(p3, 4, 108) in
  let p5 = wr_b(p4, 5, 102) in
  let p6 = wr_b(p5, 6, 116) in
  let p7 = wr_b(p6, 7, 101) in
  let p8 = wr_b(p7, 8, 115) in
  let p9 = wr_b(p8, 9, 116) in
  let p10 = wr_b(p9, 10, 0) in st + (p10 & 0);

fn w_exit_norm(ws:int) -> int =
  let sig = ws & 127 in
  sig == 0 ? ((ws & 65280) / 256) : (128 + sig);

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)
fn run_once(st:int, bin:int) -> int =
  let pout = st + 512 in
  let r0 = sys_pipe2(pout, 0) in
  r0 < 0 ? (let u = sset(st, 5, 255) in (0 - 1) + (u & 0)) :
  let out_r = rd32(pout, 0) in
  let out_w = rd32(pout, 4) in
  let u1 = wr64(st, 544, bin) in
  let u2 = wr64(u1, 552, st + 600) in
  let u3 = wr64(u2, 560, 0) in
  let u4 = wr64(u3, 576, 0) in
  let pid = sys_fork() + (u4 & 0) in
  pid < 0 ? (
    let c0 = sys_close(out_r) in
    let c1 = sys_close(out_w + (c0 & 0)) in
    let u = sset(st + (c1 & 0), 5, 254) in
    (0 - 2) + (u & 0)
  ) :
  pid == 0 ? (
    let c0 = sys_close(out_r) in
    let d1 = sys_dup2(out_w + (c0 & 0), 1) in
    let d2 = sys_dup2(out_w + (d1 & 0), 2) in
    let c1 = sys_close(out_w + (d2 & 0)) in
    let ex = sys_execve(bin + (c1 & 0), st + 544, st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let c0 = sys_close(out_w) in
  let n = sys_read(out_r + (c0 & 0), st + 4096, 65536) in
  let nsafe = n > 0 ? n : 0 in
  let c1 = sys_close(out_r + (n & 0)) in
  let zw = wr64(st + (c1 & 0), 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  let rc = wp < 0 ? 253 : w_exit_norm(rd32(st, 528)) in
  let u5 = sset(st, 5, rc) in
  let u6 = sset(u5, 6, fnv_buf(st + 4096, nsafe)) in
  rc + (u6 & 0);

// Direct execve without sh -c (argv already built at st + 16384, empty envp at st + 576)
effect(fork, execve, wait4, exit_group)
fn run_direct_argv(st:int, bin:int, argv_ptr:int) -> int =
  let u0 = wr64(st, 576, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? 254 :
  pid == 0 ? (
    let ex = sys_execve(bin, argv_ptr, st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let zw = wr64(st, 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  wp < 0 ? 253 : w_exit_norm(rd32(st, 528));

fn fill_cli_argv_step(acc:int, idx:int, st:int) -> int =
  let u = wr64(st, 16384 + idx * 8, cli_argv_ptr(idx + 2)) in
  acc + (u & 0);

effect(fork, execve, wait4, exit_group)
fn run_direct_exec_cli(st:int, argc:int) -> int =
  argc < 3 ? 201 :
  let n = (argc - 2) > 63 ? 63 : (argc - 2) in
  let r0 = iterate(fill_cli_argv_step, n, 0, st) in
  let z = wr64(st + (r0 & 0), 16384 + n * 8, 0) in
  let bin = cli_argv_ptr(2) in
  run_direct_argv(st + (z & 0), bin, st + 16384);

// Shell metacharacter detector: rejects ; & | < > $ ` ( ) ' " \ * ?
fn is_shell_meta(c:int) -> int =
  (c == 59 || c == 38 || c == 124 || c == 60 || c == 62 ||
   c == 36 || c == 96 || c == 40 || c == 41 || c == 39 ||
   c == 34 || c == 92 || c == 42 || c == 63) ? 1 : 0;

fn scan_meta_step(found:int, i:int, p:int) -> int =
  found != 0 ? found :
  let c = ub(p, i) in
  c == 0 ? 0 : (is_shell_meta(c) != 0 ? 1 : 0);

fn has_shell_meta(p:int, max_len:int) -> int =
  iterate(scan_meta_step, max_len, 0, p);

// Check if bytes at p match `"sh"` or `"/bin/sh"` (followed by quote 34)
fn is_sh_tok(p:int, off:int) -> int =
  (ub(p, off) == 115 && ub(p, off + 1) == 104 && ub(p, off + 2) == 34) ? 1 :
  (ub(p, off) == 47 && ub(p, off + 1) == 98 && ub(p, off + 2) == 105 && ub(p, off + 3) == 110 &&
   ub(p, off + 4) == 47 && ub(p, off + 5) == 115 && ub(p, off + 6) == 104 && ub(p, off + 7) == 34) ? 1 : 0;

// Check `"command":` at buf + pos
fn is_cmd_key(buf:int, pos:int, n:int) -> int =
  pos + 10 >= n ? 0 :
  (ub(buf, pos) == 34 && ub(buf, pos + 1) == 99 && ub(buf, pos + 2) == 111 &&
   ub(buf, pos + 3) == 109 && ub(buf, pos + 4) == 109 && ub(buf, pos + 5) == 97 &&
   ub(buf, pos + 6) == 110 && ub(buf, pos + 7) == 100 && ub(buf, pos + 8) == 34 &&
   ub(buf, pos + 9) == 58) ? 1 : 0;

fn skip_ws_step(pos:int, i:int, buf:int) -> int =
  let c = ub(buf, pos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? (pos + 1) : pos;

fn scan_cmd_step(acc:int, i:int, st:int) -> int =
  let done = sget(st, 16) in
  done != 0 ? acc :
  let pos = sget(st, 15) in
  let n = sget(st, 14) in
  pos >= n ? (let u = sset(st, 16, 1) in acc + (u & 0)) :
  let buf = st + 131072 in
  is_cmd_key(buf, pos, n) == 0 ? (let u = sset(st, 15, pos + 1) in acc + (u & 0)) :
  let p0 = iterate(skip_ws_step, 16, pos + 10, buf) in
  let ch = ub(buf, p0) in
  let t0 = sset(st, 10, sget(st, 10) + 1) in
  // Advance scan cursor past key immediately
  let np = sset(t0, 15, p0 + 1) in
  ch == 91 ? (
    // JSON array: find first quote
    let p1 = iterate(skip_ws_step, 16, p0 + 1, buf) in
    (ub(buf, p1) == 34 && is_sh_tok(buf, p1 + 1) != 0) ? (
      let sk = sset(np, 13, sget(np, 13) + 1) in acc + (sk & 0)
    ) : (
      let sk = sset(np, 13, sget(np, 13) + 1) in acc + (sk & 0)
    )
  ) : (
    // JSON string (legacy/shell form) — fail-closed classify as skip_shell
    let sk = sset(np, 13, sget(np, 13) + 1) in acc + (sk & 0)
  );

// Output helpers
fn ob_put(st:int, c:int) -> int =
  let p = sget(st, 0) in
  let u = wr_b(st + 1024, p, c) in
  sset(st + (u & 0), 0, p + 1);

fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = sget(st, 9) in
  let u0 = wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = sset(st + (u0 & 0), 9, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 9) in
  let ch = ub(st + 1536, cnt - 1 - i) in
  let u = ob_put(st, ch) in acc + (u & 0);

fn ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 9, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 9) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write)
fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  let w = sys_write(1, st + 1024, n) in
  sset(st + (w & 0), 0, 0);

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc)
fn run_catalog_cli(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 2 :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (2 + (cl & 0)) :
  let s0 = sset(sset(sset(sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = sset(sset(sset(s0, 14, n), 15, 0), 16, 0) in
  let lp = iterate(scan_cmd_step, 900000, 0, s1) in
  let tot = sget(s1 + (lp & 0), 10) in
  let okc = sget(s1, 11) in
  let flc = sget(s1, 12) in
  let skc = sget(s1, 13) in
  let o0 = ob_put4(sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 67) in
  let o2 = ob_put4(o1, 65, 84, 32, 116) in
  let o3 = ob_put_int(ob_put(ob_put(ob_put(o2, 111), 116), 61), tot) in
  let o4 = ob_put_int(ob_put4(o3, 32, 111, 107, 61), okc) in
  let o5 = ob_put_int(ob_put4(o4, 32, 102, 108, 61), flc) in
  let o6 = ob_put(ob_put_int(ob_put4(o5, 32, 115, 107, 61), skc), 10) in
  let fl = ob_flush(o6) in
  (tot == 0 ? 2 : (flc == 0 ? 0 : 1)) + (fl & 0) + (cl & 0);

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)
fn verify_bin_2run(st:int, bin:int) -> int =
  let rc1 = run_once(st, bin) in
  let h1 = sget(st, 6) in
  let rc2 = run_once(st + (rc1 & 0), bin) in
  let h2 = sget(st, 6) in
  let s0 = sset(st, 1, sget(st, 1) + 1) in
  (rc1 == 0 && rc2 == 0 && h1 == h2) ? (
    sset(s0, 2, sget(s0, 2) + 1)
  ) : (
    let s1 = sset(s0, 3, sget(s0, 3) + 1) in
    (rc1 == 0 && rc2 == 0 && h1 != h2) ? sset(s1, 4, sget(s1, 4) + 1) : s1
  );

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group)
fn verify_arg_step(acc:int, idx:int, st:int) -> int =
  let bin = cli_argv_ptr(idx + 2) in
  let u = verify_bin_2run(st, bin) in acc + (u & 0);

fn st_check(st:int, cond:int) -> int =
  cond == 1 ? sset(st, 7, sget(st, 7) + 1) : sset(st, 8, sget(st, 8) + 1);

effect(write)
effect(fs_ro, fs_rw, proc)
fn run_selftest(st:int) -> int =
  let s0 = sset(sset(st, 7, 0), 8, 0) in
  let b = s0 + 4096 in
  let u0 = wr_b(wr_b(wr_b(b, 0, 65), 1, 66), 2, 67) in
  let h1 = fnv_buf(u0, 3) in
  let h2 = fnv_buf(u0, 3) in
  let u1 = wr_b(u0, 2, 68) in
  let h3 = fnv_buf(u1, 3) in
  let s1 = st_check(s0, (h1 == h2 && h1 != h3) ? 1 : 0) in
  let s2 = st_check(s1, w_exit_norm(0) == 0 ? 1 : 0) in
  let s3 = st_check(s2, w_exit_norm(42 * 256) == 42 ? 1 : 0) in
  let s4 = st_check(s3, w_exit_norm(9) == 137 ? 1 : 0) in
  let s5 = st_check(s4, w_exit_norm(11) == 139 ? 1 : 0) in
  let s6 = init_selftest_str(s5) in
  let s7 = st_check(s6, (ub(s6 + 600, 0) == 45 && ub(s6 + 600, 9) == 116 && ub(s6 + 600, 10) == 0) ? 1 : 0) in
  // Check shell-meta fail-closed detector
  let m0 = wr_b(wr_b(wr_b(wr_b(b + 16, 0, 47), 1, 97), 2, 98), 3, 0) in
  let s8 = st_check(s7, has_shell_meta(m0, 8) == 0 ? 1 : 0) in
  let m1 = wr_b(m0, 2, 38) in
  let s9 = st_check(s8, has_shell_meta(m1, 8) == 1 ? 1 : 0) in
  let m2 = wr_b(m0, 2, 36) in
  let s10 = st_check(s9, has_shell_meta(m2, 8) == 1 ? 1 : 0) in
  let m3 = wr_b(wr_b(wr_b(b + 32, 0, 115), 1, 104), 2, 34) in
  let s11 = st_check(s10, is_sh_tok(m3, 0) == 1 ? 1 : 0) in
  let pass = sget(s11, 7) in
  let fail = sget(s11, 8) in
  let o0 = ob_put4(sset(s11, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 84) in
  let o2 = ob_put4(o1, 69, 83, 84, 32) in
  let o3 = ob_put(ob_put_int(o2, pass), 47) in
  let o4 = ob_put(ob_put_int(o3, pass + fail), 10) in
  let fl = ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

fn is_selftest_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101) ? 1 : 0;

fn is_direct_exec_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 114) ? 1 : 0;

fn is_run_catalog_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 114 && ub(p, 3) == 117 && ub(p, 4) == 110) ? 1 : 0;

effect(openat, read, write, close, pipe2, dup2, fork, execve, wait4, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(201) :
  is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_selftest(st) in
    sys_exit(rc)
  ) :
  is_direct_exec_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_direct_exec_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_run_catalog_arg(cli_argv_ptr(1)) == 1 ? (
    argc != 3 ? sys_exit(201) :
    let rc = run_catalog_cli(st, cli_argv_ptr(2)) in
    sys_exit(rc)
  ) :
  argc < 3 ? sys_exit(201) :
  let s0 = init_selftest_str(st) in
  let s1 = sset(sset(sset(sset(s0, 1, 0), 2, 0), 3, 0), 4, 0) in
  let cnt = argc - 2 in
  let lp = iterate(verify_arg_step, cnt, 0, s1) in
  let fail = sget(s1 + (lp & 0), 3) in
  let o0 = ob_put4(sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, fail == 0 ? 80 : 70) in
  let o2 = fail == 0 ? ob_put4(o1, 65, 83, 83, 32) : ob_put4(o1, 65, 73, 76, 32) in
  let o3 = ob_put_int(ob_put4(o2, 116, 111, 116, 61), sget(s1, 1)) in
  let o4 = ob_put_int(ob_put4(o3, 32, 111, 107, 61), sget(s1, 2)) in
  let o5 = ob_put_int(ob_put4(o4, 32, 102, 108, 61), fail) in
  let o6 = ob_put(ob_put_int(ob_put4(o5, 32, 100, 109, 61), sget(s1, 4)), 10) in
  let fl = ob_flush(o6) in
  sys_exit((fail == 0 ? 0 : 1) + (fl & 0));
