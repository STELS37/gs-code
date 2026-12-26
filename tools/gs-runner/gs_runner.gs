// tools/gs-runner/gs_runner.gs — Pure-GS Zero-Libc 2-Run Deterministic ELF Test Runner (EF_PROC)
// Usage:
//   gs_runner --selftest
//   gs_runner verify-selftests <elf1> [elf2 ...]
// Runs each ELF twice with "--selftest" under empty envp via sys_pipe2+sys_fork+sys_dup2+sys_execve+sys_wait4,
// computes 64-bit FNV-1a stdout hash on both runs, verifies exit==0 and hash1==hash2 (2-run determinism).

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
  let pass = sget(s7, 7) in
  let fail = sget(s7, 8) in
  let o0 = ob_put4(sset(s7, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 84) in
  let o2 = ob_put4(o1, 69, 83, 84, 32) in
  let o3 = ob_put(ob_put_int(o2, pass), 47) in
  let o4 = ob_put(ob_put_int(o3, pass + fail), 10) in
  let fl = ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

fn is_selftest_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101) ? 1 : 0;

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
