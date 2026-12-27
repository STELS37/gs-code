// V32: Isolated net-test / ipc-test companion runner (strictly rejects default/all/missing profile).
// tools/gs-runner/gs_runner.gs remains 100% non-network.
// tools/gs-runner/gs_runner.gs — Pure-GS Zero-Libc Direct CI & 2-Run Deterministic ELF Runner (V30, TSV-only, auto CAS dir)
// Usage:
//   gs_runner --selftest
//   gs_runner --direct-exec <bin> [arg1 ...]
//   gs_runner --run-tsv <ci/direct-exec.tsv> [default|net-test|all]
//   gs_runner verify-selftests <elf1> [elf2 ...]
// Executes declarative direct-argv TSV rows directly via sys_fork+sys_execve+sys_wait4 (empty envp, zero sh -c).
// Fails closed on malformed rows, empty fields, invalid expected_rc, sh/-c, shell metacharacters, or rc mismatch.

import "gs_runner_ob_common.gs";

import "std/slice.gs"

/// Store 64-bit value v at state slot index slot as little-endian u64.
fn w34_rob_sset(st:int, slot:int, v:int) -> int = (buf_set_u64(st, slot * 8, v) != 999999999 ? st : st);

// Slots:
// 0: out_pos, 1: total, 2: passed, 3: failed, 4: det_mismatch
// 5: last_rc, 6: last_hash, 7: st_pass, 8: st_fail, 9: rev_cnt
// 10: cat_tot, 11: cat_ok, 12: cat_fail, 13: cat_skip
// 14: cat_len, 15: cat_pos, 16: cat_done
// 17: arr_argc, 18: arr_spos, 19: arr_bad, 20: arr_done, 21: arr_cursor


// V22: 8-byte word hashing (8x fewer iterate steps, full byte coverage, deterministic)




effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)

// Direct execve without sh -c (argv at argv_ptr, empty envp at st + 576)
effect(fork, execve, wait4, exit_group, mmap)


effect(fork, execve, wait4, exit_group, mmap)

// Shell metacharacter detector: rejects ; & | < > $ ` ( ) ' " \ * ?



// Output helpers




effect(write, mmap)

// V16: Fail-closed parsed-index cache (header 40B: magic "GSIDX002", n, cat_fnv, key_fnv, count; then count*8B offsets)
// V28: Native --run-tsv <ci/direct-exec.tsv> [default|net-test|all]
// Strict 4+ column TSV contract: #id<TAB>profile<TAB>expected_rc<TAB>argv0[<TAB>argv1...]
// Fails closed on malformed rows, empty fields, invalid expected_rc, sh/-c, shell meta, or rc mismatch.

/// Return 0 because the net/IPC runner never matches the all-profiles selector.
fn w34_rob_is_all_prof(p:int, n:int) -> int = 0;

/// Check whether profile name p[0..n) selects a network or IPC profile.
fn is_net_or_ipc_prof(p:int, n:int) -> int =
  (n == 8 && ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 116 &&
   ub(p, 3) == 45 && ub(p, 4) == 116 && ub(p, 5) == 101 && ub(p, 6) == 115 && ub(p, 7) == 116) ? 1 :
  (n == 8 && ub(p, 0) == 105 && ub(p, 1) == 112 && ub(p, 2) == 99 &&
   ub(p, 3) == 45 && ub(p, 4) == 116 && ub(p, 5) == 101 && ub(p, 6) == 115 && ub(p, 7) == 116) ? 1 : 0;










effect(fork, execve, wait4, exit_group, mmap)

effect(mkdirat)
effect(fs_rw)

effect(openat, read, close, write, mkdirat, fork, execve, wait4, exit_group)
effect(fs_ro, fs_rw, proc, mmap)
/// Run network/IPC runner checks defined in TSV path under profile prof_ptr.
fn grn_run_tsv_cli(st:int, path:int, prof_ptr:int) -> int =
  let pl = prof_ptr == 0 ? 0 : bslice_cstr_len(prof_ptr, 64) in
  (prof_ptr == 0 || is_net_or_ipc_prof(prof_ptr, pl) != 1) ? 2 :
  let _mk = ensure_cas_dirs(st) in
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 2 :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (2 + (cl & 0)) :
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 14, n), 31, prof_ptr), 32, pl) in
  let lp = iterate(tsv_line_step, 4096, 0, s1) in
  let tot = w24_rob_sget(s1 + (lp & 0), 10) in
  let okc = w24_rob_sget(s1, 11) in
  let flc = w24_rob_sget(s1, 12) in
  let skc = w24_rob_sget(s1, 13) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = w24_rob_ob_put4(o0, 85, 78, 95, 84) in
  let o2 = w24_rob_ob_put4(o1, 83, 86, 32, 116) in
  let o3 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o2, 111), 116), 61), tot) in
  let o4 = w24_rob_ob_put_int(w24_rob_ob_put4(o3, 32, 111, 107, 61), okc) in
  let o5 = w24_rob_ob_put_int(w24_rob_ob_put4(o4, 32, 102, 108, 61), flc) in
  let o6 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o5, 32, 115, 107, 61), skc), 10) in
  let fl = w24_rob_ob_flush(o6) in
  (tot == 0 ? 2 : (flc == 0 ? 0 : 1)) + (fl & 0) + (cl & 0);

// V3: Pure-GS CAS prebuild & verify helpers (zero sh -c, FD_DELTA=0)




effect(openat, read, close)
effect(fs_ro, fs_rw, proc, mmap)

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc, mmap)

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc, mmap)

effect(openat, read, write, close, fork, execve, wait4, exit_group)
effect(fs_ro, fs_rw, proc, mmap)



effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)


effect(write)
effect(fs_ro, fs_rw, proc, mmap)
/// Execute the built-in self-test for the network/IPC runner module.
fn w34_rnet_run_selftest(st:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(st, 7, 0), 8, 0) in
  let b = s0 + 4096 in
  let u0 = wr_b(wr_b(wr_b(b, 0, 65), 1, 66), 2, 67) in
  let h1 = fnv_buf(u0, 3) in
  let h2 = fnv_buf(u0, 3) in
  let u1 = wr_b(u0, 2, 68) in
  let h3 = fnv_buf(u1, 3) in
  let s1 = w24_rob_st_check(s0, (h1 == h2 && h1 != h3) ? 1 : 0) in
  let s2 = w24_rob_st_check(s1, w_exit_norm(0) == 0 ? 1 : 0) in
  let s3 = w24_rob_st_check(s2, w_exit_norm(42 * 256) == 42 ? 1 : 0) in
  let s4 = w24_rob_st_check(s3, w_exit_norm(9) == 137 ? 1 : 0) in
  let s5 = w24_rob_st_check(s4, w_exit_norm(11) == 139 ? 1 : 0) in
  let s6 = init_selftest_str(s5) in
  let s7 = w24_rob_st_check(s6, (ub(s6 + 600, 0) == 45 && ub(s6 + 600, 9) == 116 && ub(s6 + 600, 10) == 0) ? 1 : 0) in
  let m0 = wr_b(wr_b(wr_b(wr_b(b + 16, 0, 47), 1, 97), 2, 98), 3, 0) in
  let s8 = w24_rob_st_check(s7, has_shell_meta(m0, 8) == 0 ? 1 : 0) in
  let m1 = wr_b(m0, 2, 38) in
  let s9 = w24_rob_st_check(s8, has_shell_meta(m1, 8) == 1 ? 1 : 0) in
  let m2 = wr_b(m0, 2, 36) in
  let s10 = w24_rob_st_check(s9, has_shell_meta(m2, 8) == 1 ? 1 : 0) in
  let m3 = wr_b(wr_b(wr_b(b + 32, 0, 115), 1, 104), 2, 0) in
  let s11 = w24_rob_st_check(s10, is_sh_tok_cstr(m3) == 1 ? 1 : 0) in
  let e0 = wr_b(wr_b(wr_b(wr_b(b + 48, 0, 127), 1, 69), 2, 76), 3, 70) in
  let s12 = w24_rob_st_check(s11, is_elf_magic(e0) == 1 ? 1 : 0) in
  let e1 = wr_b(e0, 0, 65) in
  let s13 = w24_rob_st_check(s12, is_elf_magic(e1) == 0 ? 1 : 0) in
  let tb = s13 + 131072 in
  let tb = wr_b(wr_b(wr_b(tb, 0, 50), 1, 53), 2, 53) in
  let s14 = w24_rob_st_check(s13, tsv_parse_u8(s13, tb, 3) == 255 ? 1 : 0) in
  let tb2 = wr_b(tb, 2, 54) in
  let s15 = w24_rob_st_check(s14, tsv_parse_u8(s14, tb2, 3) == (0 - 1) ? 1 : 0) in
  let tb3 = wr_b(wr_b(wr_b(b + 64, 0, 97), 1, 108), 2, 108) in
  let s16 = w24_rob_st_check(s15, w34_rob_is_all_prof(tb3, 3) == 0 ? 1 : 0) in
  let tb4 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b + 80, 0, 100), 1, 101), 2, 102), 3, 97), 4, 117), 5, 108), 6, 116) in
  let s17 = w24_rob_st_check(s16, is_default_prof_tok(tb4, 7) == 1 ? 1 : 0) in
  let pass = w24_rob_sget(s17, 7) in
  let fail = w24_rob_sget(s17, 8) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s17, 0, 0), 71, 83, 95, 82) in
  let o1 = w24_rob_ob_put4(o0, 85, 78, 95, 84) in
  let o2 = w24_rob_ob_put4(o1, 69, 83, 84, 32) in
  let o3 = w24_rob_ob_put(w24_rob_ob_put_int(o2, pass), 47) in
  let o4 = w24_rob_ob_put(w24_rob_ob_put_int(o3, pass + fail), 10) in
  let fl = w24_rob_ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);




effect(openat, read, write, close, pipe2, dup2, fork, execve, wait4, mmap, exit_group, mkdirat, time, socket, bind, connect, fsync, net_tcp, net_udp)
/// Entry point for the gs-runner network/IPC verification CLI.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st0 = sys_mmap_rw(1048576) in
  st0 < 0 ? sys_exit(201) :
  let st = w34_rob_sset(st0, 44, 0) in
  is_seed_flag(cli_argv_ptr(1)) == 1 ? (
    argc != 6 ? sys_exit(2) :
    let seed_p = cli_argv_ptr(2) in
    (ub(seed_p, 0) == 0 || has_shell_meta(seed_p, 256) != 0 || is_sh_tok_cstr(seed_p) != 0) ? sys_exit(2) :
    let st1 = w34_rob_sset(st, 44, seed_p) in
    is_run_tsv_arg(cli_argv_ptr(3)) == 1 ? sys_exit(grn_run_tsv_cli(st1, cli_argv_ptr(4), cli_argv_ptr(5))) :
    sys_exit(2)
  ) :
  w24_rob_is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = w34_rnet_run_selftest(st) in
    sys_exit(rc)
  ) :
  is_direct_exec_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_direct_exec_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_run_tsv_arg(cli_argv_ptr(1)) == 1 ? (
    argc == 4 ? sys_exit(grn_run_tsv_cli(st, cli_argv_ptr(2), cli_argv_ptr(3))) :
    sys_exit(2)
  ) :
  is_prebuild_cas_arg(cli_argv_ptr(1)) == 1 ? (
    argc != 5 ? sys_exit(201) :
    let rc = prebuild_cas_cli(st, cli_argv_ptr(2), cli_argv_ptr(3), cli_argv_ptr(4)) in
    sys_exit(rc)
  ) :
  is_verify_cas_arg(cli_argv_ptr(1)) == 1 ? (
    argc != 3 ? sys_exit(201) :
    let rc = verify_cas_cli(st, cli_argv_ptr(2)) in
    sys_exit(rc)
  ) :
  argc < 3 ? sys_exit(201) :
  let s0 = init_selftest_str(st) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 1, 0), 2, 0), 3, 0), 4, 0) in
  let cnt = argc - 2 in
  let lp = iterate(verify_arg_step, cnt, 0, s1) in
  let fail = w24_rob_sget(s1 + (lp & 0), 3) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = w24_rob_ob_put4(o0, 85, 78, 95, fail == 0 ? 80 : 70) in
  let o2 = fail == 0 ? w24_rob_ob_put4(o1, 65, 83, 83, 32) : w24_rob_ob_put4(o1, 65, 73, 76, 32) in
  let o3 = w24_rob_ob_put_int(w24_rob_ob_put4(o2, 116, 111, 116, 61), w24_rob_sget(s1, 1)) in
  let o4 = w24_rob_ob_put_int(w24_rob_ob_put4(o3, 32, 111, 107, 61), w24_rob_sget(s1, 2)) in
  let o5 = w24_rob_ob_put_int(w24_rob_ob_put4(o4, 32, 102, 108, 61), fail) in
  let o6 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o5, 32, 100, 109, 61), w24_rob_sget(s1, 4)), 10) in
  let fl = w24_rob_ob_flush(o6) in
  sys_exit((fail == 0 ? 0 : 1) + (fl & 0));
