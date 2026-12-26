// tools/gs-fuzz/gs_fuzz.gs — Pure-GS Zero-Libc Deterministic Mutation Fuzzer (EF_PROC)
// Usage:
//   gs_fuzz --selftest
//   gs_fuzz run <target_elf> <fmt_arg> <iters>
// Feeds deterministically mutated inputs (xorshift64* + 6 mutators) to <target_elf> <fmt_arg> -
// via sys_pipe2 + sys_fork + sys_dup2 + sys_execve + sys_wait4 (empty envp).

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
// 0: rng_state, 1: out_pos, 2: total_runs, 3: ok_runs, 4: err_runs, 5: crashes
// 6: cur_len, 7: st_pass, 8: st_fail, 9: rev_cnt, 10: target_ptr, 11: fmt_ptr
// 12: burst_ch, 13: burst_base

fn rng_next(st:int) -> int =
  let x0 = sget(st, 0) in
  let x1 = x0 ^ (x0 >> 12) in
  let x2 = x1 ^ ((x1 << 25) & 4611686018427387903) in
  let x3 = x2 ^ (x2 >> 27) in
  let s0 = sset(st, 0, x3 == 0 ? 88172645463325252 : x3) in
  ((x3 * 2685821657736338717) & 4611686018427387903) + (s0 & 0);

fn magic_byte(idx:int) -> int =
  let m = idx & 15 in
  m == 0 ? 0 : m == 1 ? 9 : m == 2 ? 10 : m == 3 ? 13 :
  m == 4 ? 34 : m == 5 ? 39 : m == 6 ? 58 : m == 7 ? 61 :
  m == 8 ? 91 : m == 9 ? 92 : m == 10 ? 93 : m == 11 ? 123 :
  m == 12 ? 124 : m == 13 ? 125 : m == 14 ? 127 : 255;

fn put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = wr_b(buf, off, a) in
  let p1 = wr_b(p0, off + 1, b) in
  let p2 = wr_b(p1, off + 2, c) in
  let p3 = wr_b(p2, off + 3, d) in off + 4 + (p3 & 0);

fn load_seed(st:int, idx:int) -> int =
  let b = st + 4096 in
  let k = idx % 5 in
  k == 0 ? (
    let o0 = put4(b, 0, 123, 34, 97, 34) in
    let o1 = put4(b, o0, 58, 91, 49, 44) in
    let o2 = put4(b, o1, 116, 114, 117, 101) in
    let o3 = put4(b, o2, 93, 44, 34, 98) in
    let o4 = put4(b, o3, 34, 58, 34, 111) in
    let o5 = put4(b, o4, 107, 34, 125, 10) in
    sset(st, 6, o5)
  ) :
  k == 1 ? (
    let o0 = put4(b, 0, 97, 58, 32, 49) in
    let o1 = put4(b, o0, 10, 98, 58, 10) in
    let o2 = put4(b, o1, 32, 32, 99, 58) in
    let o3 = put4(b, o2, 32, 111, 107, 10) in
    sset(st, 6, o3)
  ) :
  k == 2 ? (
    let o0 = put4(b, 0, 91, 115, 93, 10) in
    let o1 = put4(b, o0, 107, 32, 61, 32) in
    let o2 = put4(b, o1, 34, 118, 34, 10) in
    sset(st, 6, o2)
  ) :
  k == 3 ? (
    let o0 = put4(b, 0, 91, 115, 101, 99) in
    let o1 = put4(b, o0, 93, 10, 104, 61) in
    let o2 = put4(b, o1, 49, 46, 50, 10) in
    sset(st, 6, o2)
  ) :
  (
    let o0 = put4(b, 0, 70, 79, 79, 61) in
    let o1 = put4(b, o0, 34, 98, 97, 114) in
    let o2 = put4(b, o1, 34, 10, 66, 61) in
    let o3 = put4(b, o2, 49, 10, 35, 10) in
    sset(st, 6, o3)
  );

fn burst_step(acc:int, i:int, st:int) -> int =
  let base = sget(st, 13) in
  let ch = sget(st, 12) in
  let u = wr_b(st + 4096, base + i, ch) in acc + (u & 0);

fn dup_step(acc:int, i:int, st:int) -> int =
  let base = sget(st, 13) in
  let u = wr_b(st + 4096, base + i, ub(st + 4096, i)) in acc + (u & 0);

fn mutate_once(st:int) -> int =
  let b = st + 4096 in
  let n = sget(st, 6) in
  n <= 0 ? st :
  let r = rng_next(st) in
  let strat = r % 6 in
  let pos = (r >> 8) % n in
  strat == 0 ? (
    let bit = 1 << ((r >> 16) & 7) in
    let u = wr_b(b, pos, (ub(b, pos) ^ bit) & 255) in st + (u & 0)
  ) :
  strat == 1 ? (
    let u = wr_b(b, pos, (r >> 16) & 255) in st + (u & 0)
  ) :
  strat == 2 ? (
    let u = wr_b(b, pos, magic_byte(r >> 16)) in st + (u & 0)
  ) :
  strat == 3 ? (
    let n2 = pos > 0 ? pos : 1 in
    sset(st, 6, n2)
  ) :
  strat == 4 ? (
    let burst = ((r >> 16) & 15) + 1 in
    let ch = magic_byte(r >> 20) in
    let end_n = (n + burst) < 2048 ? (n + burst) : n in
    let cnt = end_n - n in
    let s0 = sset(sset(st, 12, ch), 13, n) in
    let lp = iterate(burst_step, cnt, 0, s0) in
    sset(s0 + (lp & 0), 6, end_n)
  ) :
  (
    let end_n = (n * 2) < 2048 ? (n * 2) : n in
    let cnt = end_n - n in
    let s0 = sset(st, 13, n) in
    let lp = iterate(dup_step, cnt, 0, s0) in
    sset(s0 + (lp & 0), 6, end_n)
  );

fn mutate_step(acc:int, i:int, st:int) -> int =
  let u = mutate_once(st) in acc + (u & 0);

fn gen_mutant(st:int, iter:int) -> int =
  let s0 = load_seed(st, iter) in
  let steps = (rng_next(s0) & 3) + 1 in
  let lp = iterate(mutate_step, steps, 0, s0) in
  sget(s0 + (lp & 0), 6);

fn w_termsig(ws:int) -> int = ws & 127;
fn w_signaled(ws:int) -> int =
  let s = w_termsig(ws) in
  (s > 0 && s < 127) ? 1 : 0;
fn w_exitcode(ws:int) -> int = (ws & 65280) / 256;

effect(pipe2, fork, dup2, close, write, read, execve, wait4, exit_group)
fn exec_mutant(st:int, target:int, fmt_arg:int, n:int) -> int =
  let pin = st + 512 in
  let pout = st + 528 in
  let r0 = sys_pipe2(pin, 0) in
  let r1 = sys_pipe2(pout + (r0 & 0), 0) in
  (r0 < 0 || r1 < 0) ? (0 - 1) :
  let in_r = rd32(pin, 0) in
  let in_w = rd32(pin, 4) in
  let out_r = rd32(pout, 0) in
  let out_w = rd32(pout, 4) in
  let u0 = wr_b(wr_b(st + 640, 0, 45), 1, 0) in
  let u1 = wr64(st + (u0 & 0), 560, target) in
  let u2 = wr64(u1, 568, fmt_arg) in
  let u3 = wr64(u2, 576, st + 640) in
  let u4 = wr64(u3, 584, 0) in
  let u5 = wr64(u4, 624, 0) in
  let pid = sys_fork() + (u5 & 0) in
  pid < 0 ? (
    let c0 = sys_close(in_r) in
    let c1 = sys_close(in_w + (c0 & 0)) in
    let c2 = sys_close(out_r + (c1 & 0)) in
    let c3 = sys_close(out_w + (c2 & 0)) in
    (0 - 2) + (c3 & 0)
  ) :
  pid == 0 ? (
    let c0 = sys_close(in_w) in
    let c1 = sys_close(out_r + (c0 & 0)) in
    let d0 = sys_dup2(in_r + (c1 & 0), 0) in
    let d1 = sys_dup2(out_w + (d0 & 0), 1) in
    let d2 = sys_dup2(out_w + (d1 & 0), 2) in
    let c2 = sys_close(in_r + (d2 & 0)) in
    let c3 = sys_close(out_w + (c2 & 0)) in
    let ex = sys_execve(target + (c3 & 0), st + 560, st + 624) in
    sys_exit(127 + (ex & 0))
  ) :
  let c0 = sys_close(in_r) in
  let c1 = sys_close(out_w + (c0 & 0)) in
  let wr = n > 0 ? sys_write(in_w + (c1 & 0), st + 4096, n) : (0 + (c1 & 0)) in
  let c2 = sys_close(in_w + (wr & 0)) in
  let dr = sys_read(out_r + (c2 & 0), st + 8192, 4096) in
  let c3 = sys_close(out_r + (dr & 0)) in
  let zw = wr64(st + (c3 & 0), 544, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 544, 0, 0) in
  wp < 0 ? (0 - 3) : rd32(st, 544);

effect(pipe2, fork, dup2, close, write, read, execve, wait4, exit_group)
fn fuzz_iter_step(acc:int, i:int, st:int) -> int =
  let target = sget(st, 10) in
  let fmt_arg = sget(st, 11) in
  let n = gen_mutant(st, i) in
  let ws = exec_mutant(st, target, fmt_arg, n) in
  let s0 = sset(st, 2, sget(st, 2) + 1) in
  (ws < 0 || w_signaled(ws) == 1 || w_exitcode(ws) == 127) ? (
    let s1 = sset(s0, 5, sget(s0, 5) + 1) in acc + (s1 & 0)
  ) :
  w_exitcode(ws) == 0 ? (
    let s1 = sset(s0, 3, sget(s0, 3) + 1) in acc + (s1 & 0)
  ) : (
    let s1 = sset(s0, 4, sget(s0, 4) + 1) in acc + (s1 & 0)
  );

// Output helpers
fn ob_put(st:int, c:int) -> int =
  let p = sget(st, 1) in
  let u = wr_b(st + 1024, p, c) in
  sset(st + (u & 0), 1, p + 1);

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
  let n = sget(st, 1) in
  let w = sys_write(1, st + 1024, n) in
  sset(st + (w & 0), 1, 0);

fn parse_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - acc - 1);

fn parse_uint(p:int) -> int =
  let r = iterate(parse_uint_step, 10, 0, p) in
  r < 0 ? (0 - r - 1) : r;

fn st_check(st:int, cond:int) -> int =
  cond == 1 ? sset(st, 7, sget(st, 7) + 1) : sset(st, 8, sget(st, 8) + 1);

effect(write)
effect(fs_ro, fs_rw, proc)
fn run_selftest(st:int) -> int =
  let s0 = sset(sset(st, 7, 0), 8, 0) in
  let r1 = rng_next(sset(s0, 0, 123456789)) in
  let r2 = rng_next(s0) in
  let r1b = rng_next(sset(s0, 0, 123456789)) in
  let s1 = st_check(s0, (r1 == r1b && r1 != r2) ? 1 : 0) in
  let s2 = st_check(s1, (r1 > 0 && r2 > 0) ? 1 : 0) in
  let s3 = st_check(s2, gen_mutant(s2, 0) > 0 ? 1 : 0) in
  let s4 = st_check(s3, gen_mutant(s3, 1) > 0 ? 1 : 0) in
  let s5 = st_check(s4, gen_mutant(s4, 2) > 0 ? 1 : 0) in
  let s6 = st_check(s5, gen_mutant(s5, 3) > 0 ? 1 : 0) in
  let s7 = st_check(s6, gen_mutant(s6, 4) > 0 ? 1 : 0) in
  let s8 = st_check(s7, (w_signaled(0) == 0 && w_exitcode(0) == 0) ? 1 : 0) in
  let s9 = st_check(s8, (w_signaled(105 * 256) == 0 && w_exitcode(105 * 256) == 105) ? 1 : 0) in
  let s10 = st_check(s9, (w_signaled(11) == 1 && w_termsig(11) == 11) ? 1 : 0) in
  let s11 = st_check(s10, (w_signaled(31) == 1 && w_termsig(31) == 31) ? 1 : 0) in
  let s12 = st_check(s11, (magic_byte(0) == 0 && magic_byte(15) == 255) ? 1 : 0) in
  let pass = sget(s12, 7) in
  let fail = sget(s12, 8) in
  let o0 = ob_put4(sset(s12, 1, 0), 71, 83, 95, 70) in
  let o1 = ob_put4(o0, 85, 90, 90, 95) in
  let o2 = ob_put(ob_put4(o1, 84, 69, 83, 84), 32) in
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
  argc < 5 ? sys_exit(201) :
  let target = cli_argv_ptr(2) in
  let fmt_arg = cli_argv_ptr(3) in
  let iters_raw = parse_uint(cli_argv_ptr(4)) in
  let iters = iters_raw > 0 ? (iters_raw > 5000 ? 5000 : iters_raw) : 50 in
  let s0 = sset(sset(sset(sset(sset(sset(st, 0, 987654321012345), 2, 0), 3, 0), 4, 0), 5, 0), 10, target) in
  let s1 = sset(s0, 11, fmt_arg) in
  let lp = iterate(fuzz_iter_step, iters, 0, s1) in
  let crashes = sget(s1 + (lp & 0), 5) in
  let o0 = ob_put4(sset(s1, 1, 0), 71, 83, 95, 70) in
  let o1 = ob_put4(o0, 85, 90, 90, 95) in
  let o2 = crashes == 0 ? ob_put4(o1, 80, 65, 83, 83) : ob_put4(o1, 70, 65, 73, 76) in
  let o3 = ob_put_int(ob_put4(o2, 32, 105, 116, 61), sget(s1, 2)) in
  let o4 = ob_put_int(ob_put4(o3, 32, 111, 107, 61), sget(s1, 3)) in
  let o5 = ob_put_int(ob_put4(o4, 32, 101, 114, 61), sget(s1, 4)) in
  let o6 = ob_put(ob_put_int(ob_put4(o5, 32, 99, 114, 61), crashes), 10) in
  let fl = ob_flush(o6) in
  sys_exit((crashes == 0 ? 0 : 1) + (fl & 0));
