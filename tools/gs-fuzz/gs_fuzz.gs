import "tools/gs-runner/gs_runner_ob_common.gs";

import "std/slice.gs"

// tools/gs-fuzz/gs_fuzz.gs — Pure-GS Zero-Libc Deterministic Mutation Fuzzer (EF_PROC)
// Migrated rd32/rd64/wr32/wr64 onto std/slice.gs (--dep std/slice.gs).
// Usage:
//   gs_fuzz --selftest
//   gs_fuzz run <target_elf> <fmt_arg> <iters>
// Feeds deterministically mutated inputs (xorshift64* + 6 mutators) to <target_elf> <fmt_arg> -
// via sys_pipe2 + sys_fork + sys_dup2 + sys_execve + sys_wait4 (empty envp).

/// Writes a single byte into a buffer at the given offset.
fn w34_rob_sset(st:int, slot:int, v:int) -> int = (st + (bslice_put_u64_le(st, slot * 8, v) & 0));

// Slots:
// 0: rng_state, 1: out_pos, 2: total_runs, 3: ok_runs, 4: err_runs, 5: crashes
// 6: cur_len, 7: st_pass, 8: st_fail, 9: rev_cnt, 10: target_ptr, 11: fmt_ptr
// 12: burst_ch, 13: burst_base

/// Advances the deterministic pseudo-random generator state.
fn rng_next(st:int) -> int =
  let x0 = w24_rob_sget(st, 0) in
  let x1 = x0 ^ (x0 >> 12) in
  let x2 = x1 ^ ((x1 << 25) & 4611686018427387903) in
  let x3 = x2 ^ (x2 >> 27) in
  let s0 = w34_rob_sset(st, 0, x3 == 0 ? 88172645463325252 : x3) in
  ((x3 * 2685821657736338717) & 4611686018427387903) + (s0 & 0);

/// Returns a boundary or magic byte value for mutation fuzzing.
fn magic_byte(idx:int) -> int =
  let m = idx & 15 in
  m == 0 ? 0 : m == 1 ? 9 : m == 2 ? 10 : m == 3 ? 13 :
  m == 4 ? 34 : m == 5 ? 39 : m == 6 ? 58 : m == 7 ? 61 :
  m == 8 ? 91 : m == 9 ? 92 : m == 10 ? 93 : m == 11 ? 123 :
  m == 12 ? 124 : m == 13 ? 125 : m == 14 ? 127 : 255;

/// Writes a 32-bit integer in little-endian order.
fn put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = wr_b(buf, off, a) in
  let p1 = wr_b(p0, off + 1, b) in
  let p2 = wr_b(p1, off + 2, c) in
  let p3 = wr_b(p2, off + 3, d) in off + 4 + (p3 & 0);

/// Loads the initial fuzzing seed input into the working buffer.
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
    w34_rob_sset(st, 6, o5)
  ) :
  k == 1 ? (
    let o0 = put4(b, 0, 97, 58, 32, 49) in
    let o1 = put4(b, o0, 10, 98, 58, 10) in
    let o2 = put4(b, o1, 32, 32, 99, 58) in
    let o3 = put4(b, o2, 32, 111, 107, 10) in
    w34_rob_sset(st, 6, o3)
  ) :
  k == 2 ? (
    let o0 = put4(b, 0, 91, 115, 93, 10) in
    let o1 = put4(b, o0, 107, 32, 61, 32) in
    let o2 = put4(b, o1, 34, 118, 34, 10) in
    w34_rob_sset(st, 6, o2)
  ) :
  k == 3 ? (
    let o0 = put4(b, 0, 91, 115, 101, 99) in
    let o1 = put4(b, o0, 93, 10, 104, 61) in
    let o2 = put4(b, o1, 49, 46, 50, 10) in
    w34_rob_sset(st, 6, o2)
  ) :
  (
    let o0 = put4(b, 0, 70, 79, 79, 61) in
    let o1 = put4(b, o0, 34, 98, 97, 114) in
    let o2 = put4(b, o1, 34, 10, 66, 61) in
    let o3 = put4(b, o2, 49, 10, 35, 10) in
    w34_rob_sset(st, 6, o3)
  );

/// Applies one burst byte-mutation step to a seed copy.
fn burst_step(acc:int, i:int, st:int) -> int =
  let base = w24_rob_sget(st, 13) in
  let ch = w24_rob_sget(st, 12) in
  let u = wr_b(st + 4096, base + i, ch) in acc + (u & 0);

/// Duplicates a byte slice during structural mutation.
fn dup_step(acc:int, i:int, st:int) -> int =
  let base = w24_rob_sget(st, 13) in
  let u = wr_b(st + 4096, base + i, ub(st + 4096, i)) in acc + (u & 0);

/// Applies a single randomized mutation operator to the input buffer.
fn mutate_once(st:int) -> int =
  let b = st + 4096 in
  let n = w24_rob_sget(st, 6) in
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
    w34_rob_sset(st, 6, n2)
  ) :
  strat == 4 ? (
    let burst = ((r >> 16) & 15) + 1 in
    let ch = magic_byte(r >> 20) in
    let end_n = (n + burst) < 2048 ? (n + burst) : n in
    let cnt = end_n - n in
    let s0 = w34_rob_sset(w34_rob_sset(st, 12, ch), 13, n) in
    let lp = iterate(burst_step, cnt, 0, s0) in
    w34_rob_sset(s0 + (lp & 0), 6, end_n)
  ) :
  (
    let end_n = (n * 2) < 2048 ? (n * 2) : n in
    let cnt = end_n - n in
    let s0 = w34_rob_sset(st, 13, n) in
    let lp = iterate(dup_step, cnt, 0, s0) in
    w34_rob_sset(s0 + (lp & 0), 6, end_n)
  );

/// Applies a sequence of mutation steps recursively.
fn mutate_step(acc:int, i:int, st:int) -> int =
  let u = mutate_once(st) in acc + (u & 0);

/// Generates a mutated fuzz input candidate from the current seed.
fn gen_mutant(st:int, iter:int) -> int =
  let s0 = load_seed(st, iter) in
  let steps = (rng_next(s0) & 3) + 1 in
  let lp = iterate(mutate_step, steps, 0, s0) in
  w24_rob_sget(s0 + (lp & 0), 6);

/// Extracts the terminating signal number from a wait4 status word.
fn w_termsig(ws:int) -> int = ws & 127;
/// Reports whether a child process exited due to a signal.
fn w_signaled(ws:int) -> int =
  let s = w_termsig(ws) in
  (s > 0 && s < 127) ? 1 : 0;
/// Extracts the exit code from a wait4 status word.
fn w_exitcode(ws:int) -> int = (ws & 65280) / 256;

/// Spawns a target binary on a mutated input and records outcome.
effect(pipe2, fork, dup2, close, write, read, execve, wait4, exit_group, mmap) fn exec_mutant(st:int, target:int, fmt_arg:int, n:int) -> int =
  let pin = st + 512 in
  let pout = st + 528 in
  let r0 = sys_pipe2(pin, 0) in
  let r1 = sys_pipe2(pout + (r0 & 0), 0) in
  (r0 < 0 || r1 < 0) ? (0 - 1) :
  let in_r = bslice_get_u32_le(pin, 0) in
  let in_w = bslice_get_u32_le(pin, 4) in
  let out_r = bslice_get_u32_le(pout, 0) in
  let out_w = bslice_get_u32_le(pout, 4) in
  let u0 = wr_b(wr_b(st + 640, 0, 45), 1, 0) in
  let u1 = (st + (u0 & 0) + (bslice_put_u64_le(st + (u0 & 0), 560, target) & 0)) in
  let u2 = (u1 + (bslice_put_u64_le(u1, 568, fmt_arg) & 0)) in
  let u3 = (u2 + (bslice_put_u64_le(u2, 576, st + 640) & 0)) in
  let u4 = (u3 + (bslice_put_u64_le(u3, 584, 0) & 0)) in
  let u5 = (u4 + (bslice_put_u64_le(u4, 624, 0) & 0)) in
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
  let zw = (st + (c3 & 0) + (bslice_put_u64_le(st + (c3 & 0), 544, 0) & 0)) in
  let wp = sys_wait4(pid + (zw & 0), st + 544, 0, 0) in
  wp < 0 ? (0 - 3) : bslice_get_u32_le(st, 544);

/// Executes one generate-and-execute fuzzing iteration.
effect(pipe2, fork, dup2, close, write, read, execve, wait4, exit_group, mmap) fn fuzz_iter_step(acc:int, i:int, st:int) -> int =
  let target = w24_rob_sget(st, 10) in
  let fmt_arg = w24_rob_sget(st, 11) in
  let n = gen_mutant(st, i) in
  let ws = exec_mutant(st, target, fmt_arg, n) in
  let s0 = w34_rob_sset(st, 2, w24_rob_sget(st, 2) + 1) in
  (ws < 0 || w_signaled(ws) == 1 || w_exitcode(ws) == 127) ? (
    let s1 = w34_rob_sset(s0, 5, w24_rob_sget(s0, 5) + 1) in acc + (s1 & 0)
  ) :
  w_exitcode(ws) == 0 ? (
    let s1 = w34_rob_sset(s0, 3, w24_rob_sget(s0, 3) + 1) in acc + (s1 & 0)
  ) : (
    let s1 = w34_rob_sset(s0, 4, w24_rob_sget(s0, 4) + 1) in acc + (s1 & 0)
  );

// Output helpers
/// Appends one byte to the buffered output accumulator.
fn ob1_put(st:int, c:int) -> int =
  let p = w24_rob_sget(st, 1) in
  let u = wr_b(st + 1024, p, c) in
  w34_rob_sset(st + (u & 0), 1, p + 1);




/// Flushes the buffered output accumulator to stdout.
effect(write, mmap) fn ob1_flush(st:int) -> int =
  let n = w24_rob_sget(st, 1) in
  let w = sys_write(1, st + 1024, n) in
  w34_rob_sset(st + (w & 0), 1, 0);
/// Appends a 4-byte sequence to the output accumulator.
fn ob1_put4(st:int, a:int, b:int, c:int, d:int) -> int = ob1_put(ob1_put(ob1_put(ob1_put(st, a), b), c), d);
/// Copies reversed decimal digits into the output accumulator.
fn ob1_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = w24_rob_sget(st, 9) in
  let ch = ub(st + 1536, cnt - 1 - i) in
  let u = ob1_put(st, ch) in acc + (u & 0);
/// Formats an unsigned integer as decimal ASCII into the accumulator.
fn ob1_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? ob1_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = w34_rob_sset(s0, 9, 0) in
  let r0 = iterate(w24_rob_rev_digit_step, 22, av, s1) in
  let cnt = w24_rob_sget(s1 + (r0 & 0), 9) in
  let r1 = iterate(ob1_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);


effect(write)
/// Runs the deterministic fuzzer mutation and execution self-test.
effect(fs_ro, fs_rw, proc, mmap) fn run_selftest(st:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(st, 7, 0), 8, 0) in
  let r1 = rng_next(w34_rob_sset(s0, 0, 123456789)) in
  let r2 = rng_next(s0) in
  let r1b = rng_next(w34_rob_sset(s0, 0, 123456789)) in
  let s1 = w24_rob_st_check(s0, (r1 == r1b && r1 != r2) ? 1 : 0) in
  let s2 = w24_rob_st_check(s1, (r1 > 0 && r2 > 0) ? 1 : 0) in
  let s3 = w24_rob_st_check(s2, gen_mutant(s2, 0) > 0 ? 1 : 0) in
  let s4 = w24_rob_st_check(s3, gen_mutant(s3, 1) > 0 ? 1 : 0) in
  let s5 = w24_rob_st_check(s4, gen_mutant(s4, 2) > 0 ? 1 : 0) in
  let s6 = w24_rob_st_check(s5, gen_mutant(s5, 3) > 0 ? 1 : 0) in
  let s7 = w24_rob_st_check(s6, gen_mutant(s6, 4) > 0 ? 1 : 0) in
  let s8 = w24_rob_st_check(s7, (w_signaled(0) == 0 && w_exitcode(0) == 0) ? 1 : 0) in
  let s9 = w24_rob_st_check(s8, (w_signaled(105 * 256) == 0 && w_exitcode(105 * 256) == 105) ? 1 : 0) in
  let s10 = w24_rob_st_check(s9, (w_signaled(11) == 1 && w_termsig(11) == 11) ? 1 : 0) in
  let s11 = w24_rob_st_check(s10, (w_signaled(31) == 1 && w_termsig(31) == 31) ? 1 : 0) in
  let s12 = w24_rob_st_check(s11, (magic_byte(0) == 0 && magic_byte(15) == 255) ? 1 : 0) in
  let pass = w24_rob_sget(s12, 7) in
  let fail = w24_rob_sget(s12, 8) in
  let o0 = ob1_put4(w34_rob_sset(s12, 1, 0), 71, 83, 95, 70) in
  let o1 = ob1_put4(o0, 85, 90, 90, 95) in
  let o2 = ob1_put(ob1_put4(o1, 84, 69, 83, 84), 32) in
  let o3 = ob1_put(ob1_put_int(o2, pass), 47) in
  let o4 = ob1_put(ob1_put_int(o3, pass + fail), 10) in
  let fl = ob1_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);


/// Checks whether CLI arguments select all fuzzing profiles.
fn w34_rob_is_all_prof(p:int, n:int) -> int = 0;

/// Entry point for the pure-GS zero-libc fuzzing harness.
effect(openat, read, write, close, pipe2, dup2, fork, execve, wait4, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(1048576) in
  st < 0 ? sys_exit(201) :
  w24_rob_is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_selftest(st) in
    sys_exit(rc)
  ) :
  argc < 5 ? sys_exit(201) :
  let target = cli_argv_ptr(2) in
  let fmt_arg = cli_argv_ptr(3) in
  let iters_raw = w24_rob_parse_uint(cli_argv_ptr(4)) in
  let iters = iters_raw > 0 ? (iters_raw > 5000 ? 5000 : iters_raw) : 50 in
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 0, 987654321012345), 2, 0), 3, 0), 4, 0), 5, 0), 10, target) in
  let s1 = w34_rob_sset(s0, 11, fmt_arg) in
  let lp = iterate(fuzz_iter_step, iters, 0, s1) in
  let crashes = w24_rob_sget(s1 + (lp & 0), 5) in
  let o0 = ob1_put4(w34_rob_sset(s1, 1, 0), 71, 83, 95, 70) in
  let o1 = ob1_put4(o0, 85, 90, 90, 95) in
  let o2 = crashes == 0 ? ob1_put4(o1, 80, 65, 83, 83) : ob1_put4(o1, 70, 65, 73, 76) in
  let o3 = ob1_put_int(ob1_put4(o2, 32, 105, 116, 61), w24_rob_sget(s1, 2)) in
  let o4 = ob1_put_int(ob1_put4(o3, 32, 111, 107, 61), w24_rob_sget(s1, 3)) in
  let o5 = ob1_put_int(ob1_put4(o4, 32, 101, 114, 61), w24_rob_sget(s1, 4)) in
  let o6 = ob1_put(ob1_put_int(ob1_put4(o5, 32, 99, 114, 61), crashes), 10) in
  let fl = ob1_flush(o6) in
  sys_exit((crashes == 0 ? 0 : 1) + (fl & 0));
