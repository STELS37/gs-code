// tools/gs-runner/gs_runner.gs — Pure-GS Zero-Libc Direct CI & 2-Run Deterministic ELF Runner (V31, TSV-only, auto CAS prebuild)
// Usage:
//   gs_runner --selftest
//   gs_runner --direct-exec <bin> [arg1 ...]
//   gs_runner --run-tsv <ci/direct-exec.tsv> [default|net-test|all]
//   gs_runner verify-selftests <elf1> [elf2 ...]
// Executes declarative direct-argv TSV rows directly via sys_fork+sys_execve+sys_wait4 (empty envp, zero sh -c).
// Fails closed on malformed rows, empty fields, invalid expected_rc, sh/-c, shell metacharacters, or rc mismatch.

import "gs_runner_ob_common.gs";

import "std/slice.gs"

/// W34 rob sset (st, slot, v) -> int.
fn w34_rob_sset(st:int, slot:int, v:int) -> int = buf_set_u64(st, slot * 8, v);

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

/// W34 rob check whether all prof (p, n) -> int.
fn w34_rob_is_all_prof(p:int, n:int) -> int =
  (n == 3 && ub(p, 0) == 97 && ub(p, 1) == 108 && ub(p, 2) == 108) ? 1 : 0;










/// Put lit prebuild tsv (d) -> int.
effect(fork, execve, wait4, exit_group, mmap)

effect(mkdirat)
/// Writes the NUL-terminated path literal "ci/direct-build.tsv" into buffer d.
effect(fs_rw)

fn put_lit_prebuild_tsv(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 99), 1, 105), 2, 47), 3, 100) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 105), 5, 114), 6, 101), 7, 99) in
  let w2 = wr_b(wr_b(wr_b(wr_b(w1, 8, 116), 9, 45), 10, 98), 11, 117) in
  let w3 = wr_b(wr_b(wr_b(wr_b(w2, 12, 105), 13, 108), 14, 100), 15, 46) in
  wr_b(wr_b(wr_b(wr_b(w3, 16, 116), 17, 115), 18, 118), 19, 0);

/// Put lit default prof (d) -> int.
fn put_lit_default_prof(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 100), 1, 101), 2, 102), 3, 97) in
  wr_b(wr_b(wr_b(wr_b(w0, 4, 117), 5, 108), 6, 116), 7, 0);

/// Put lit pf out2 (d) -> int.
fn put_lit_pf_out2(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 46), 1, 103), 2, 115), 3, 45) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 99), 5, 97), 6, 99), 7, 104) in
  let w2 = wr_b(wr_b(wr_b(wr_b(w1, 8, 101), 9, 47), 10, 99), 11, 97) in
  let w3 = wr_b(wr_b(wr_b(wr_b(w2, 12, 115), 13, 47), 14, 99), 15, 105) in
  let w4 = wr_b(wr_b(wr_b(wr_b(w3, 16, 95), 17, 112), 18, 114), 19, 101) in
  let w5 = wr_b(wr_b(wr_b(wr_b(w4, 20, 102), 21, 108), 22, 105), 23, 103) in
  let w6 = wr_b(wr_b(wr_b(wr_b(w5, 24, 104), 25, 116), 26, 95), 27, 101) in
  let w7 = wr_b(wr_b(wr_b(wr_b(w6, 28, 120), 29, 105), 30, 115), 31, 116) in
  let w8 = wr_b(wr_b(wr_b(wr_b(w7, 32, 115), 33, 95), 34, 103), 35, 97) in
  let w9 = wr_b(wr_b(wr_b(wr_b(w8, 36, 116), 37, 101), 38, 46), 39, 101) in
  wr_b(wr_b(wr_b(w9, 40, 108), 41, 102), 42, 0);

/// Put lit pf s1 ok (d) -> int.
fn put_lit_pf_s1_ok(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 115), 1, 116), 2, 100), 3, 47) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 97), 5, 114), 6, 101), 7, 110) in
  let w2 = wr_b(wr_b(wr_b(wr_b(w1, 8, 97), 9, 46), 10, 103), 11, 115) in
  wr_b(w2, 12, 0);

/// Put lit pf s2 (d) -> int.
fn put_lit_pf_s2(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 116), 1, 111), 2, 111), 3, 108) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 115), 5, 47), 6, 103), 7, 115) in
  let w2 = wr_b(wr_b(wr_b(wr_b(w1, 8, 45), 9, 99), 10, 105), 11, 47) in
  let w3 = wr_b(wr_b(wr_b(wr_b(w2, 12, 99), 13, 105), 14, 95), 15, 112) in
  let w4 = wr_b(wr_b(wr_b(wr_b(w3, 16, 114), 17, 101), 18, 102), 19, 108) in
  let w5 = wr_b(wr_b(wr_b(wr_b(w4, 20, 105), 21, 103), 22, 104), 23, 116) in
  let w6 = wr_b(wr_b(wr_b(wr_b(w5, 24, 95), 25, 101), 26, 120), 27, 105) in
  let w7 = wr_b(wr_b(wr_b(wr_b(w6, 28, 115), 29, 116), 30, 115), 31, 95) in
  let w8 = wr_b(wr_b(wr_b(wr_b(w7, 32, 103), 33, 97), 34, 116), 35, 101) in
  let w9 = wr_b(wr_b(wr_b(w8, 36, 46), 37, 103), 38, 115) in
  wr_b(w9, 39, 0);

/// Run prebuild if present (st) -> int.
effect(openat, read, close, write, fork, execve, wait4, exit_group)
/// Runs the CAS prebuild step for ci/direct-build.tsv when the expected output marker is absent.
effect(fs_ro, fs_rw, proc, mmap)
fn run_prebuild_if_present(st:int) -> int =
  let p_out = put_lit_pf_out2(st + 32832) in
  let f_pf = sys_openat(0 - 100, p_out, 131072, 0) in
  let _pf = f_pf >= 0 ? sys_close(f_pf) : prebuild_cas_cli(st, put_lit_pf_s1_ok(st + 32896), put_lit_pf_s2(st + 32960), p_out) in
  let p_tsv = put_lit_prebuild_tsv(st + 32800) in
  let fd = sys_openat(0 - 100, p_tsv, 131072, 0) in
  fd < 0 ? (0 + (_pf & 0)) :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (0 + (cl & 0) + (_pf & 0)) :
  let p_prof = put_lit_default_prof(st + 33024) in
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 14, n), 31, p_prof), 32, 7), 38, 1) in
  let lp = iterate(tsv_line_step, 4096, 0, s1) in
  (lp & 0) + (cl & 0) + (_pf & 0);

/// [gs-runner] Returns 1 iff path is exact \0-terminated ci/direct-exec.tsv.
fn is_default_exec_tsv(p:int) -> int =
  (ub(p, 0) == 99 && ub(p, 1) == 105 && ub(p, 2) == 47 && ub(p, 3) == 100 &&
   ub(p, 4) == 105 && ub(p, 5) == 114 && ub(p, 6) == 101 && ub(p, 7) == 99 &&
   ub(p, 8) == 116 && ub(p, 9) == 45 && ub(p, 10) == 101 && ub(p, 11) == 120 &&
   ub(p, 12) == 101 && ub(p, 13) == 99 && ub(p, 14) == 46 && ub(p, 15) == 116 &&
   ub(p, 16) == 115 && ub(p, 17) == 118 && ub(p, 18) == 0) ? 1 : 0;

/// Run tsv cli (st, path, prof_ptr) -> int.
effect(openat, read, close, write, mkdirat, fork, execve, wait4, exit_group)
/// Validates the optional profile argument, ensures CAS directories, and executes tasks from a TSV manifest.
effect(fs_ro, fs_rw, proc, mmap)
fn run_tsv_cli(st:int, path:int, prof_ptr:int) -> int =
  let pl = prof_ptr == 0 ? 0 : bslice_cstr_len(prof_ptr, 64) in
  (prof_ptr != 0 && (pl <= 0 || pl >= 64)) ? 2 :
  let _mk = ensure_cas_dirs(st) in
  let _p_pb = put_lit_prebuild_tsv(st + 32800) in
  let _pb = (bslice_cstr_eq(path, _p_pb, 64) == 0 && is_default_exec_tsv(path) != 0) ? run_prebuild_if_present(st) : 0 in
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 2 :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (2 + (cl & 0)) :
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 14, n), 31, prof_ptr), 32, pl), 38, 0) in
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


/// [gs-runner] Bounded C-string length up to max_len via std/slice.gs.
fn cstr_len_bounded(p:int, max_len:int) -> int = max_len <= 0 ? 0 : bslice_cstr_len(p, max_len);

/// [gs-runner] Outer position step for expect_substr substring search via std/slice.gs.
fn expect_substr_step(found:int, pos:int, ctx:int) -> int =
  found != 0 ? 1 :
  (bslice_cmp_n(bslice_get_u64_le(ctx, 0), pos, bslice_get_u64_le(ctx, 16), 0, bslice_get_u64_le(ctx, 24)) == 0 ? 1 : 0);

/// [gs-runner] Fail-closed exact substring search (0 if nlen<=0 or nlen>hlen).
fn expect_substr(st:int, hay:int, hlen:int, ned:int, nlen:int) -> int =
  (nlen <= 0 || hlen <= 0 || nlen > hlen) ? 0 :
  let ctx = st + 1048000 in
  let u0 = bslice_put_u64_le_ret(ctx, 0, hay) in
  let u1 = bslice_put_u64_le_ret(u0, 8, hlen) in
  let u2 = bslice_put_u64_le_ret(u1, 16, ned) in
  let u3 = bslice_put_u64_le_ret(u2, 24, nlen) in
  iterate(expect_substr_step, (hlen - nlen) + 1, 0, u3);

/// [gs-runner] Matches exact NUL-terminated --expect-exec CLI flag.
fn is_expect_exec_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 101 && ub(p, 3) == 120 &&
   ub(p, 4) == 112 && ub(p, 5) == 101 && ub(p, 6) == 99 && ub(p, 7) == 116 &&
   ub(p, 8) == 45 && ub(p, 9) == 101 && ub(p, 10) == 120 && ub(p, 11) == 101 &&
   ub(p, 12) == 99 && ub(p, 13) == 0) ? 1 : 0;

/// [gs-runner] Populates child argv pointers for --expect-exec starting at cli_argv_ptr(3).
fn fill_expect_argv_step(acc:int, idx:int, st:int) -> int =
  let u = bslice_put_u64_le_ret(st, 16384 + idx * 8, cli_argv_ptr(idx + 3)) in
  acc + (u & 0);

effect(read)
/// [gs-runner] Reads child pipe output into 64 KiB buffer until EOF.
fn read_all_64k_step(got:int, idx:int, ctx:int) -> int =
  bslice_get_u32_le(ctx, 40) != 0 ? got :
  got >= 65536 ? got :
  let fd = bslice_get_u32_le(ctx, 44) in
  let buf = bslice_get_u64_le(ctx, 48) in
  let n = sys_read(fd, buf + got, 65536 - got) in
  n <= 0 ? (let u = bslice_put_u32_le_ret(ctx, 40, 1) in got + (u & 0)) : (got + n);

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
/// [gs-runner] Executes child with empty envp (zero /bin/sh) and verifies marker in stdout/stderr.
fn run_expect_exec_cli(st:int, argc:int) -> int =
  argc < 4 ? 201 :
  let marker = cli_argv_ptr(2) in
  let mlen = cstr_len_bounded(marker, 256) in
  (mlen <= 0 || mlen >= 256) ? 201 :
  let bin = cli_argv_ptr(3) in
  let blen = cstr_len_bounded(bin, 256) in
  (blen <= 0 || blen >= 256 || has_shell_meta(bin, blen) != 0 || is_sh_tok_cstr(bin) != 0) ? 201 :
  let n = (argc - 3) > 63 ? 63 : (argc - 3) in
  let r0 = iterate(fill_expect_argv_step, n, 0, st) in
  let z0 = bslice_put_u64_le_ret(st + (r0 & 0), 16384 + n * 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 576, 0) in
  let pout = z1 + 512 in
  let p0 = sys_pipe2(pout, 0) in
  p0 < 0 ? 255 :
  let out_r = bslice_get_u32_le(pout, 0) in
  let out_w = bslice_get_u32_le(pout, 4) in
  let pid = sys_fork() in
  pid < 0 ? (
    let c0 = sys_close(out_r) in
    let c1 = sys_close(out_w + (c0 & 0)) in
    254 + (c1 & 0)
  ) :
  pid == 0 ? (
    let c0 = sys_close(out_r) in
    let d1 = sys_dup2(out_w + (c0 & 0), 1) in
    let d2 = sys_dup2(out_w + (d1 & 0), 2) in
    let c1 = sys_close(out_w + (d2 & 0)) in
    let ex = sys_execve(bin + (c1 & 0), z1 + 16384, z1 + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let c0 = sys_close(out_w) in
  let ctx = z1 + 1048000 + (c0 & 0) in
  let u0 = bslice_put_u32_le_ret(ctx, 40, 0) in
  let u1 = bslice_put_u32_le_ret(u0, 44, out_r) in
  let u2 = bslice_put_u64_le_ret(u1, 48, z1 + 131072) in
  let got = iterate(read_all_64k_step, 1024, 0, u2) in
  let c1 = sys_close(out_r + (got & 0)) in
  let zw = buf_set_u64(z1 + (c1 & 0), 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), z1 + 528, 0, 0) in
  let rc = wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(z1, 528)) in
  rc != 0 ? rc : (expect_substr(z1, z1 + 131072, got, marker, mlen) == 1 ? 0 : 1);

effect(write)
effect(fs_ro, fs_rw, proc, mmap)

/// [gs-runner] Matches exact NUL-terminated --scan-gs CLI flag.
fn is_scan_gs_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 99 &&
   ub(p, 4) == 97 && ub(p, 5) == 110 && ub(p, 6) == 45 && ub(p, 7) == 103 &&
   ub(p, 8) == 115 && ub(p, 9) == 0) ? 1 : 0;

/// [gs-runner] Matches exact NUL-terminated single dash "-" token.
fn is_dash_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 0) ? 1 : 0;

/// [gs-runner] Returns 1 if name of length nlen ends with ".gs".
fn sg_is_gs_ext(p:int, nlen:int) -> int =
  nlen < 4 ? 0 :
  (ub(p, nlen - 3) == 46 && ub(p, nlen - 2) == 103 && ub(p, nlen - 1) == 115) ? 1 : 0;

/// [gs-runner] Returns 1 if entry name is "." or "..".
fn sg_is_dot_or_dotdot(p:int, nlen:int) -> int =
  (nlen == 1 && ub(p, 0) == 46) ? 1 :
  (nlen == 2 && ub(p, 0) == 46 && ub(p, 1) == 46) ? 1 : 0;

/// [gs-runner] Copies n bytes from src to dst via std/slice.gs:bslice_copy_n.
fn sg_copy_bytes(ar:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (bslice_copy_n(dst, 0, src, 0, n) & 0);

effect(fork, execve, wait4, exit_group, mmap)
/// [gs-runner] Returns 1 if run_direct_argv scratch [off, off+584) is disjoint from base_argv [256, 784).
fn sg_scratch_disjoint(off:int) -> int =
  (off >= 784 || off + 584 <= 256) ? 1 : 0;
/// [gs-runner] Flushes accumulated batch of .gs paths via direct execve (zero /bin/sh).
fn sg_flush_batch(ar:int) -> int =
  let bcnt = bslice_get_u32_le(ar, 16) in
  bcnt <= 0 ? 0 :
  let err = bslice_get_u32_le(ar, 24) in
  err != 0 ? err :
  let bin = bslice_get_u64_le(ar, 0) in
  let mode = bslice_get_u64_le(ar, 8) in
  let base_argv = ar + 256 in
  let u0 = bslice_put_u64_le_ret(base_argv, 0, bin) in
  let off = mode != 0 ? 1 : 0 in
  let u1 = mode != 0 ? bslice_put_u64_le_ret(u0, 8, mode) : u0 in
  let total_argc = 1 + off + bcnt in
  let u2 = bslice_put_u64_le_ret(u1, total_argc * 8, 0) in
  let rc = run_direct_argv(ar + 524288, bin, u2) in
  let u3 = bslice_put_u32_le_ret(ar, 16, 0) in
  let u4 = bslice_put_u32_le_ret(u3, 20, 0) in
  let u5 = rc != 0 ? bslice_put_u32_le_ret(u4, 24, rc) : u4 in
  rc + (u5 & 0);

effect(fork, execve, wait4, exit_group, mmap)
/// [gs-runner] Appends one discovered .gs file path to batch buffer and flushes at 64 items.
fn sg_emit_gs_file(ar:int, pdir:int, dlen:int, name:int, nlen:int) -> int =
  let need = dlen + 1 + nlen + 1 in
  need > 256 ? bslice_put_u32_le_ret(ar, 24, 202) :
  let bcnt = bslice_get_u32_le(ar, 16) in
  let boff = bslice_get_u32_le(ar, 20) in
  let fl = (bcnt >= 64 || boff + need > 32768) ? sg_flush_batch(ar) : 0 in
  bslice_get_u32_le(ar, 24) != 0 ? (fl & 0) :
  let bcnt2 = bslice_get_u32_le(ar, 16) in
  let boff2 = bslice_get_u32_le(ar, 20) in
  let mode = bslice_get_u64_le(ar, 8) in
  let arg_idx = 1 + (mode != 0 ? 1 : 0) + bcnt2 in
  let dst = ar + 1024 + boff2 in
  let c0 = sg_copy_bytes(ar, dst, pdir, dlen) in
  let c1 = wr_b(dst, dlen, 47 + (c0 & 0)) in
  let c2 = sg_copy_bytes(ar, dst + dlen + 1, name, nlen) in
  let c3 = wr_b(dst, dlen + 1 + nlen, 0 + (c2 & 0)) in
  let u0 = bslice_put_u64_le_ret(ar + 256, arg_idx * 8, dst + (c1 & 0) + (c3 & 0)) in
  let u1 = bslice_put_u32_le_ret(ar, 16, bcnt2 + 1 + (u0 & 0)) in
  let u2 = bslice_put_u32_le_ret(u1, 20, boff2 + need) in
  let u3 = bslice_put_u32_le_ret(u2, 28, bslice_get_u32_le(u2, 28) + 1) in
  (u3 & 0);

/// [gs-runner] Enqueues one subdirectory path onto BFS queue enforcing max depth 16 and 512 dirs.
fn sg_push_dir(ar:int, pdir:int, dlen:int, name:int, nlen:int, depth:int) -> int =
  let nd = depth + 1 in
  nd > 16 ? bslice_put_u32_le_ret(ar, 24, 202) :
  let qtail = bslice_get_u32_le(ar, 36) in
  qtail >= 512 ? bslice_put_u32_le_ret(ar, 24, 202) :
  let need = dlen + 1 + nlen + 1 in
  need > 256 ? bslice_put_u32_le_ret(ar, 24, 202) :
  let dst = ar + 65536 + qtail * 256 in
  let c0 = sg_copy_bytes(ar, dst, pdir, dlen) in
  let c1 = wr_b(dst, dlen, 47 + (c0 & 0)) in
  let c2 = sg_copy_bytes(ar, dst + dlen + 1, name, nlen) in
  let c3 = wr_b(dst, dlen + 1 + nlen, 0 + (c2 & 0)) in
  let u0 = bslice_put_u32_le_ret(ar, 196608 + qtail * 4, nd + (c1 & 0) + (c3 & 0)) in
  let u1 = bslice_put_u32_le_ret(u0, 36, qtail + 1) in
  (u1 & 0);

effect(fork, execve, wait4, exit_group, mmap)
/// [gs-runner] Parses one linux_dirent64 entry, skipping symlinks and recursing/batching .gs files.
fn sg_dent_step(pos:int, idx:int, ar:int) -> int =
  bslice_get_u32_le(ar, 24) != 0 ? pos :
  let nread = bslice_get_u32_le(ar, 40) in
  pos >= nread ? pos :
  let dbuf = ar + 262144 in
  let reclen = (ub(dbuf + pos, 16) + ub(dbuf + pos, 17) * 256) in
  reclen <= 19 || pos + reclen > nread ? (let u = bslice_put_u32_le_ret(ar, 24, 203) in nread + (u & 0)) :
  let dtype = ub(dbuf + pos, 18) in
  let name = dbuf + pos + 19 in
  let nlen = cstr_len_bounded(name, reclen - 19) in
  (nlen <= 0 || sg_is_dot_or_dotdot(name, nlen) == 1 || dtype == 10) ? (pos + reclen) :
  let pdir = bslice_get_u64_le(ar, 48) in
  let dlen = bslice_get_u32_le(ar, 56) in
  let depth = bslice_get_u32_le(ar, 60) in
  let act = dtype == 4 ? sg_push_dir(ar, pdir, dlen, name, nlen, depth) :
            (dtype == 8 && sg_is_gs_ext(name, nlen) == 1) ? sg_emit_gs_file(ar, pdir, dlen, name, nlen) : 0 in
  (pos + reclen) + (act & 0);

effect(getdents64, fork, execve, wait4, exit_group, mmap)
/// [gs-runner] Reads directory entries via getdents64 loop until EOF or fail-closed error.
fn sg_read_dir_step(done:int, idx:int, ar:int) -> int =
  done != 0 ? done :
  bslice_get_u32_le(ar, 24) != 0 ? 1 :
  let fd = bslice_get_u32_le(ar, 44) in
  let n = sys_getdents64(fd, ar + 262144, 65536) in
  n < 0 ? (let u = bslice_put_u32_le_ret(ar, 24, 203) in 1 + (u & 0)) :
  n == 0 ? 1 :
  let u0 = bslice_put_u32_le_ret(ar, 40, n) in
  let p = iterate(sg_dent_step, 4096, 0, u0) in
  (bslice_get_u32_le(ar, 24) != 0 ? 1 : 0) + (p & 0);

effect(openat, getdents64, close, fork, execve, wait4, exit_group, mmap)
/// [gs-runner] Pops and scans one directory from BFS queue using O_NOFOLLOW|O_DIRECTORY|O_CLOEXEC.
fn sg_walk_dir_step(acc:int, idx:int, ar:int) -> int =
  bslice_get_u32_le(ar, 24) != 0 ? acc :
  let qhead = bslice_get_u32_le(ar, 32) in
  let qtail = bslice_get_u32_le(ar, 36) in
  qhead >= qtail ? acc :
  let pdir = ar + 65536 + qhead * 256 in
  let dlen = cstr_len_bounded(pdir, 256) in
  let depth = bslice_get_u32_le(ar, 196608 + qhead * 4) in
  let u0 = bslice_put_u32_le_ret(ar, 32, qhead + 1) in
  let fd = sys_openat(0 - 100, pdir, 720896, 0) in
  fd < 0 ? (let u = bslice_put_u32_le_ret(u0, 24, 203) in acc + (u & 0)) :
  let u1 = bslice_put_u32_le_ret(u0, 44, fd) in
  let u2 = bslice_put_u64_le_ret(u1, 48, pdir) in
  let u3 = bslice_put_u32_le_ret(u2, 56, dlen) in
  let u4 = bslice_put_u32_le_ret(u3, 60, depth) in
  let r = iterate(sg_read_dir_step, 512, 0, u4) in
  let cl = sys_close(fd + (r & 0)) in
  acc + (cl & 0);

/// [gs-runner] Enqueues one validated CLI root directory into the --scan-gs BFS queue.
fn sg_enqueue_root_step(acc:int, idx:int, ar:int) -> int =
  bslice_get_u32_le(ar, 24) != 0 ? acc :
  let p = cli_argv_ptr(idx + 4) in
  let plen = cstr_len_bounded(p, 256) in
  (plen <= 0 || plen >= 256 || has_shell_meta(p, plen) != 0) ? bslice_put_u32_le_ret(ar, 24, 201) :
  let qtail = bslice_get_u32_le(ar, 36) in
  qtail >= 512 ? bslice_put_u32_le_ret(ar, 24, 202) :
  let dst = ar + 65536 + qtail * 256 in
  let c0 = sg_copy_bytes(ar, dst, p, plen) in
  let c1 = wr_b(dst, plen, 0 + (c0 & 0)) in
  let u0 = bslice_put_u32_le_ret(ar, 196608 + qtail * 4, 0 + (c1 & 0)) in
  let u1 = bslice_put_u32_le_ret(u0, 36, qtail + 1) in
  (u1 & 0);

effect(openat, getdents64, close, fork, execve, wait4, exit_group, mmap)
/// [gs-runner] Runs fail-closed native recursive getdents64 scan + batched execve (zero /bin/sh).
fn run_scan_gs_cli(argc:int) -> int =
  argc < 5 ? 201 :
  let bin = cli_argv_ptr(2) in
  let blen = cstr_len_bounded(bin, 256) in
  (blen <= 0 || blen >= 256 || has_shell_meta(bin, blen) != 0 || is_sh_tok_cstr(bin) != 0) ? 201 :
  let mp = cli_argv_ptr(3) in
  let mlen = cstr_len_bounded(mp, 256) in
  (mlen <= 0 || mlen >= 256 || has_shell_meta(mp, mlen) != 0) ? 201 :
  let mode = is_dash_arg(mp) == 1 ? 0 : mp in
  let ar = sys_mmap_rw(2621440) in
  ar < 0 ? 202 :
  let u0 = bslice_put_u64_le_ret(ar, 0, bin) in
  let u1 = bslice_put_u64_le_ret(u0, 8, mode) in
  let u2 = bslice_put_u32_le_ret(u1, 16, 0) in
  let u3 = bslice_put_u32_le_ret(u2, 20, 0) in
  let u4 = bslice_put_u32_le_ret(u3, 24, 0) in
  let u5 = bslice_put_u32_le_ret(u4, 28, 0) in
  let u6 = bslice_put_u32_le_ret(u5, 32, 0) in
  let u7 = bslice_put_u32_le_ret(u6, 36, 0) in
  let r0 = iterate(sg_enqueue_root_step, argc - 4, 0, u7) in
  let r1 = iterate(sg_walk_dir_step, 512, 0, u7 + (r0 & 0)) in
  let err1 = bslice_get_u32_le(u7 + (r1 & 0), 24) in
  err1 != 0 ? err1 :
  let f = sg_flush_batch(u7) in
  let err2 = bslice_get_u32_le(u7 + (f & 0), 24) in
  err2 != 0 ? err2 :
  (bslice_get_u32_le(u7, 28) <= 0 ? 203 : 0);


/// [gs-runner] Writes NUL-terminated --selftest argument.
fn pb_lit_selftest(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 45), 1, 45), 2, 115), 3, 101), 4, 108), 5, 102), 6, 116), 7, 101), 8, 115), 9, 116), 10, 0);

/// [gs-runner] Writes NUL-terminated bogus argument.
fn pb_lit_bogus(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 98), 1, 111), 2, 103), 3, 117), 4, 115), 5, 0);

/// [gs-runner] Writes NUL-terminated verify-pack argument.
fn pb_lit_vpack(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 118), 1, 101), 2, 114), 3, 105), 4, 102), 5, 121), 6, 45), 7, 112), 8, 97), 9, 99), 10, 107), 11, 0);

/// [gs-runner] Writes NUL-terminated init argument.
fn pb_lit_init(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 105), 1, 110), 2, 105), 3, 116), 4, 0);

/// [gs-runner] Writes NUL-terminated commit-pack argument.
fn pb_lit_cpack(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 99), 1, 111), 2, 109), 3, 109), 4, 105), 5, 116), 6, 45), 7, 112), 8, 97), 9, 99), 10, 107), 11, 0);

/// [gs-runner] Writes NUL-terminated --txlog argument.
fn pb_lit_txlog(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 45), 1, 45), 2, 116), 3, 120), 4, 108), 5, 111), 6, 103), 7, 0);

/// [gs-runner] Writes NUL-terminated sym_bad argument.
fn pb_lit_sym_bad(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 115), 1, 121), 2, 109), 3, 95), 4, 98), 5, 97), 6, 100), 7, 0);

/// [gs-runner] Writes NUL-terminated sym_c1 argument.
fn pb_lit_sym_c1(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 115), 1, 121), 2, 109), 3, 95), 4, 99), 5, 49), 6, 0);

/// [gs-runner] Writes NUL-terminated sym_c2 argument.
fn pb_lit_sym_c2(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 115), 1, 121), 2, 109), 3, 95), 4, 99), 5, 50), 6, 0);

/// [gs-runner] Writes NUL-terminated NONE argument.
fn pb_lit_none(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 78), 1, 79), 2, 78), 3, 69), 4, 0);

/// [gs-runner] Writes /missing relative suffix.
fn pb_lit_suf_miss(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 109), 2, 105), 3, 115), 4, 115), 5, 105), 6, 110), 7, 103), 8, 0);

/// [gs-runner] Writes /s relative suffix.
fn pb_lit_suf_s(d:int) -> int =
  wr_b(wr_b(wr_b(d, 0, 47), 1, 115), 2, 0);

/// [gs-runner] Writes /s1.gs relative suffix.
fn pb_lit_suf_s1(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 115), 2, 49), 3, 46), 4, 103), 5, 115), 6, 0);

/// [gs-runner] Writes /s2.gs relative suffix.
fn pb_lit_suf_s2(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 115), 2, 50), 3, 46), 4, 103), 5, 115), 6, 0);

/// [gs-runner] Writes /s/txlog/txlog.jsonl relative suffix.
fn pb_lit_suf_tx(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 115), 2, 47), 3, 116), 4, 120), 5, 108), 6, 111), 7, 103), 8, 47), 9, 116), 10, 120), 11, 108), 12, 111), 13, 103), 14, 46), 15, 106), 16, 115), 17, 111), 18, 110), 19, 108), 20, 0);

/// [gs-runner] Writes minimal s1.gs fixture.
fn pb_lit_src1(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 102), 1, 110), 2, 32), 3, 115), 4, 49), 5, 40), 6, 41), 7, 32), 8, 45), 9, 62), 10, 32), 11, 105), 12, 110), 13, 116), 14, 32), 15, 61), 16, 32), 17, 49), 18, 49), 19, 59), 20, 10), 21, 0);

/// [gs-runner] Writes minimal s2.gs fixture.
fn pb_lit_src2(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 102), 1, 110), 2, 32), 3, 115), 4, 50), 5, 40), 6, 41), 7, 32), 8, 45), 9, 62), 10, 32), 11, 105), 12, 110), 13, 116), 14, 32), 15, 61), 16, 32), 17, 50), 18, 50), 19, 59), 20, 10), 21, 0);

/// [gs-runner] Writes expected resident selftest marker.
fn pb_lit_m_res(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 83), 1, 69), 2, 76), 3, 70), 4, 84), 5, 69), 6, 83), 7, 84), 8, 32), 9, 79), 10, 75), 11, 32), 12, 103), 13, 115), 14, 97), 15, 116), 16, 108), 17, 115), 18, 49), 19, 61), 20, 49), 21, 32), 22, 115), 23, 104), 24, 97), 25, 107), 26, 101), 27, 50), 28, 53), 29, 54), 30, 61), 31, 49), 32, 32), 33, 99), 34, 108), 35, 111), 36, 99), 37, 107), 38, 61), 39, 49), 40, 32), 41, 104), 42, 105), 43, 115), 44, 116), 45, 55), 46, 61), 47, 49), 48, 32), 49, 100), 50, 98), 51, 108), 52, 98), 53, 117), 54, 102), 55, 61), 56, 49), 57, 32), 58, 97), 59, 114), 60, 101), 61, 110), 62, 97), 63, 61), 64, 49), 65, 0);

/// [gs-runner] Writes expected fail:1 JSON marker.
fn pb_lit_m_fail(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 34), 1, 102), 2, 97), 3, 105), 4, 108), 5, 34), 6, 58), 7, 49), 8, 0);

/// [gs-runner] Writes expected ok:2,fail:0 JSON marker.
fn pb_lit_m_ok2(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 34), 1, 111), 2, 107), 3, 34), 4, 58), 5, 50), 6, 44), 7, 34), 8, 102), 9, 97), 10, 105), 11, 108), 12, 34), 13, 58), 14, 48), 15, 0);

/// [gs-runner] Writes expected verify-pack JSON marker.
fn pb_lit_m_ver(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 34), 1, 112), 2, 97), 3, 99), 4, 107), 5, 95), 6, 114), 7, 101), 8, 99), 9, 115), 10, 34), 11, 58), 12, 50), 13, 44), 14, 34), 15, 116), 16, 120), 17, 95), 18, 108), 19, 105), 20, 110), 21, 101), 22, 115), 23, 34), 24, 58), 25, 50), 26, 44), 27, 34), 28, 98), 29, 121), 30, 116), 31, 101), 32, 115), 33, 34), 34, 58), 35, 52), 36, 56), 37, 54), 38, 44), 39, 34), 40, 112), 41, 97), 42, 114), 43, 105), 44, 116), 45, 121), 46, 34), 47, 58), 48, 49), 49, 0);

/// [gs-runner] Writes expected first gs_land JSON marker.
fn pb_lit_m_l1(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 34), 1, 97), 2, 112), 3, 112), 4, 108), 5, 105), 6, 101), 7, 100), 8, 34), 9, 58), 10, 50), 11, 44), 12, 34), 13, 115), 14, 107), 15, 105), 16, 112), 17, 112), 18, 101), 19, 100), 20, 34), 21, 58), 22, 48), 23, 44), 24, 34), 25, 108), 26, 111), 27, 99), 28, 107), 29, 95), 30, 98), 31, 117), 32, 115), 33, 121), 34, 34), 35, 58), 36, 102), 37, 97), 38, 108), 39, 115), 40, 101), 41, 44), 42, 34), 43, 104), 44, 97), 45, 115), 46, 104), 47, 95), 48, 109), 49, 105), 50, 115), 51, 109), 52, 97), 53, 116), 54, 99), 55, 104), 56, 34), 57, 58), 58, 102), 59, 97), 60, 108), 61, 115), 62, 101), 63, 0);

/// [gs-runner] Writes expected second gs_land JSON marker.
fn pb_lit_m_l2(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 34), 1, 97), 2, 112), 3, 112), 4, 108), 5, 105), 6, 101), 7, 100), 8, 34), 9, 58), 10, 48), 11, 44), 12, 34), 13, 115), 14, 107), 15, 105), 16, 112), 17, 112), 18, 101), 19, 100), 20, 34), 21, 58), 22, 50), 23, 44), 24, 34), 25, 108), 26, 111), 27, 99), 28, 107), 29, 95), 30, 98), 31, 117), 32, 115), 33, 121), 34, 34), 35, 58), 36, 102), 37, 97), 38, 108), 39, 115), 40, 101), 41, 44), 42, 34), 43, 104), 44, 97), 45, 115), 46, 104), 47, 95), 48, 109), 49, 105), 50, 115), 51, 109), 52, 97), 53, 116), 54, 99), 55, 104), 56, 34), 57, 58), 58, 102), 59, 97), 60, 108), 61, 115), 62, 101), 63, 0);

/// [gs-runner] Matches exact NUL-terminated --pack-bridge-e2e CLI flag.
fn is_pack_bridge_e2e_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 97 &&
   ub(p, 4) == 99 && ub(p, 5) == 107 && ub(p, 6) == 45 && ub(p, 7) == 98 &&
   ub(p, 8) == 114 && ub(p, 9) == 105 && ub(p, 10) == 100 && ub(p, 11) == 103 &&
   ub(p, 12) == 101 && ub(p, 13) == 45 && ub(p, 14) == 101 && ub(p, 15) == 50 &&
   ub(p, 16) == 101 && ub(p, 17) == 0) ? 1 : 0;

/// [gs-runner] Joins base directory and relative suffix into dst (max 255 bytes), returning length or -1.
fn pb_join_path(ar:int, dst:int, base:int, blen:int, suf:int, slen:int) -> int =
  (blen <= 0 || slen <= 0 || blen + slen >= 256) ? (0 - 1) :
  let c0 = sg_copy_bytes(ar, dst, base, blen) in
  let c1 = sg_copy_bytes(ar, dst + blen + (c0 & 0), suf, slen) in
  let c2 = wr_b(dst, blen + slen + (c1 & 0), 0) in
  (blen + slen) + (c2 & 0);

effect(openat, write, close)
/// [gs-runner] Writes a small file payload with O_CREAT|O_TRUNC|O_NOFOLLOW|O_CLOEXEC.
fn pb_write_file(path:int, data:int, dlen:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, 420) in
  fd < 0 ? fd :
  let nw = sys_write(fd, data, dlen) in
  let cl = sys_close(fd + (nw & 0)) in
  (nw == dlen ? 0 : (0 - 1)) + (cl & 0);

effect(openat, getdents64, unlinkat, close)
/// [gs-runner] Removes one directory entry during BFS temp cleanup, deferring subdirs to stack.
fn pb_rm_dent_step(pos:int, idx:int, ar:int) -> int =
  let nread = bslice_get_u32_le(ar, 40) in
  pos >= nread ? pos :
  let dbuf = ar + 262144 in
  let reclen = (ub(dbuf + pos, 16) + ub(dbuf + pos, 17) * 256) in
  reclen <= 19 || pos + reclen > nread ? nread :
  let dtype = ub(dbuf + pos, 18) in
  let name = dbuf + pos + 19 in
  let nlen = cstr_len_bounded(name, reclen - 19) in
  (nlen <= 0 || sg_is_dot_or_dotdot(name, nlen) == 1) ? (pos + reclen) :
  let pdir = bslice_get_u64_le(ar, 48) in
  let dlen = bslice_get_u32_le(ar, 56) in
  let child = ar + 2048 in
  let need = dlen + 1 + nlen + 1 in
  need > 256 ? (pos + reclen) :
  let c0 = sg_copy_bytes(ar, child, pdir, dlen) in
  let c1 = wr_b(child, dlen, 47 + (c0 & 0)) in
  let c2 = sg_copy_bytes(ar, child + dlen + 1, name, nlen) in
  let c3 = wr_b(child, dlen + 1 + nlen, 0 + (c2 & 0)) in
  let qtail = bslice_get_u32_le(ar, 36) in
  let act = dtype == 4 ? (
    qtail >= 512 ? 0 :
    let dst = ar + 65536 + qtail * 256 in
    let k0 = sg_copy_bytes(ar, dst, child + (c1 & 0) + (c3 & 0), dlen + 1 + nlen + 1) in
    let u0 = bslice_put_u32_le_ret(ar, 36, qtail + 1 + (k0 & 0)) in
    (u0 & 0)
  ) : sys_unlinkat(0 - 100, child + (c1 & 0) + (c3 & 0), 0) in
  (pos + reclen) + (act & 0);

effect(openat, getdents64, unlinkat, close)
/// [gs-runner] Reads one directory chunk during recursive temp-tree cleanup.
fn pb_rm_read_step(done:int, idx:int, ar:int) -> int =
  done != 0 ? done :
  let fd = bslice_get_u32_le(ar, 44) in
  let n = sys_getdents64(fd, ar + 262144, 65536) in
  n <= 0 ? 1 :
  let u0 = bslice_put_u32_le_ret(ar, 40, n) in
  let p = iterate(pb_rm_dent_step, 4096, 0, u0) in
  (p & 0);

effect(openat, getdents64, unlinkat, close)
/// [gs-runner] Visits one directory in BFS queue to unlink regular files and queue child dirs.
fn pb_rm_walk_step(acc:int, idx:int, ar:int) -> int =
  let qhead = bslice_get_u32_le(ar, 32) in
  let qtail = bslice_get_u32_le(ar, 36) in
  qhead >= qtail ? acc :
  let pdir = ar + 65536 + qhead * 256 in
  let dlen = cstr_len_bounded(pdir, 256) in
  let u0 = bslice_put_u32_le_ret(ar, 32, qhead + 1) in
  let fd = sys_openat(0 - 100, pdir, 720896, 0) in
  fd < 0 ? acc :
  let u1 = bslice_put_u32_le_ret(u0, 44, fd) in
  let u2 = bslice_put_u64_le_ret(u1, 48, pdir) in
  let u3 = bslice_put_u32_le_ret(u2, 56, dlen) in
  let r = iterate(pb_rm_read_step, 64, 0, u3) in
  let cl = sys_close(fd + (r & 0)) in
  acc + (cl & 0);

effect(unlinkat)
/// [gs-runner] Removes queued directories in reverse BFS order (deepest first).
fn pb_rm_rmdir_step(acc:int, idx:int, ar:int) -> int =
  let qtail = bslice_get_u32_le(ar, 36) in
  idx >= qtail ? acc :
  let ridx = qtail - 1 - idx in
  let pdir = ar + 65536 + ridx * 256 in
  let rc = sys_unlinkat(0 - 100, pdir, 512) in
  acc + (rc & 0);

effect(openat, getdents64, unlinkat, close)
/// [gs-runner] Recursively removes a temporary directory tree with bounded BFS queue (zero /bin/sh).
fn pb_rm_tree(ar:int, root:int) -> int =
  let rlen = cstr_len_bounded(root, 256) in
  (rlen <= 1 || rlen >= 256) ? (0 - 1) :
  let u0 = bslice_put_u32_le_ret(ar, 32, 0) in
  let u1 = bslice_put_u32_le_ret(u0, 36, 1) in
  let c0 = sg_copy_bytes(ar, ar + 65536, root, rlen) in
  let c1 = wr_b(ar + 65536, rlen, 0 + (c0 & 0)) in
  let r1 = iterate(pb_rm_walk_step, 512, 0, u1 + (c1 & 0)) in
  let r2 = iterate(pb_rm_rmdir_step, 512, 0, u1 + (r1 & 0)) in
  (r2 & 0);

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
/// [gs-runner] Executes bin with argv and empty envp, checks exit code and optional substring marker.
fn pb_exec_check(st:int, bin:int, argv:int, exp_rc:int, marker:int, mlen:int) -> int =
  let z1 = bslice_put_u64_le_ret(st, 576, 0) in
  let pout = z1 + 512 in
  let p0 = sys_pipe2(pout, 0) in
  p0 < 0 ? 255 :
  let out_r = bslice_get_u32_le(pout, 0) in
  let out_w = bslice_get_u32_le(pout, 4) in
  let pid = sys_fork() in
  pid < 0 ? (
    let c0 = sys_close(out_r) in
    let c1 = sys_close(out_w + (c0 & 0)) in
    254 + (c1 & 0)
  ) :
  pid == 0 ? (
    let c0 = sys_close(out_r) in
    let d1 = sys_dup2(out_w + (c0 & 0), 1) in
    let d2 = sys_dup2(out_w + (d1 & 0), 2) in
    let c1 = sys_close(out_w + (d2 & 0)) in
    let ex = sys_execve(bin + (c1 & 0), argv, z1 + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let c0 = sys_close(out_w) in
  let ctx = z1 + 1048000 + (c0 & 0) in
  let u0 = bslice_put_u32_le_ret(ctx, 40, 0) in
  let u1 = bslice_put_u32_le_ret(u0, 44, out_r) in
  let u2 = bslice_put_u64_le_ret(u1, 48, z1 + 131072) in
  let got = iterate(read_all_64k_step, 1024, 0, u2) in
  let c1 = sys_close(out_r + (got & 0)) in
  let zw = buf_set_u64(z1 + (c1 & 0), 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), z1 + 528, 0, 0) in
  let rc = wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(z1, 528)) in
  rc != exp_rc ? 1 :
  mlen <= 0 ? 0 :
  (expect_substr(z1, z1 + 131072, got, marker, mlen) == 1 ? 0 : 1);

/// [gs-runner] Helper to set one argv pointer slot inside pb_argv buffer.
fn pb_set_arg(av:int, idx:int, ptr:int) -> int =
  buf_set_u64(av, idx * 8, ptr);

effect(openat, read, write, close, mkdirat, getdents64, unlinkat, pipe2, dup2, fork, execve, wait4, mmap, exit_group)
/// [gs-runner] Runs full zero-shell symstore-gsd-pack-bridge E2E suite in temp dir with guaranteed cleanup.
fn run_pack_bridge_e2e_cli(st:int, argc:int) -> int =
  argc != 7 ? 201 :
  let dag = cli_argv_ptr(2) in
  let pack = cli_argv_ptr(3) in
  let land = cli_argv_ptr(4) in
  let res = cli_argv_ptr(5) in
  let tdir = cli_argv_ptr(6) in
  let ld = cstr_len_bounded(dag, 200) in
  let lp = cstr_len_bounded(pack, 200) in
  let ll = cstr_len_bounded(land, 200) in
  let lr = cstr_len_bounded(res, 200) in
  let lt = cstr_len_bounded(tdir, 200) in
  (ld <= 0 || ld >= 200 || lp <= 0 || lp >= 200 || ll <= 0 || ll >= 200 ||
   lr <= 0 || lr >= 200 || lt <= 1 || lt >= 200 ||
   has_shell_meta(dag, ld) != 0 || has_shell_meta(pack, lp) != 0 ||
   has_shell_meta(land, ll) != 0 || has_shell_meta(res, lr) != 0 ||
   has_shell_meta(tdir, lt) != 0) ? 201 :
  let ar = sys_mmap_rw(524288) in
  ar < 0 ? 202 :
  let _rm0 = pb_rm_tree(ar, tdir) in
  let mk = sys_mkdirat(0 - 100, tdir + (_rm0 & 0), 493) in
  mk < 0 ? 203 :
  let lb = ar + 12288 in
  let l_st = pb_lit_selftest(lb) in
  let l_bg = pb_lit_bogus(lb + 64) in
  let l_vp = pb_lit_vpack(lb + 128) in
  let l_in = pb_lit_init(lb + 192) in
  let l_cp = pb_lit_cpack(lb + 256) in
  let l_tx = pb_lit_txlog(lb + 320) in
  let l_sb = pb_lit_sym_bad(lb + 384) in
  let l_c1 = pb_lit_sym_c1(lb + 448) in
  let l_c2 = pb_lit_sym_c2(lb + 512) in
  let l_no = pb_lit_none(lb + 576) in
  let s_ms = pb_lit_suf_miss(lb + 640) in
  let s_s  = pb_lit_suf_s(lb + 704) in
  let s_s1 = pb_lit_suf_s1(lb + 768) in
  let s_s2 = pb_lit_suf_s2(lb + 832) in
  let s_tx = pb_lit_suf_tx(lb + 896) in
  let d_s1 = pb_lit_src1(lb + 960) in
  let d_s2 = pb_lit_src2(lb + 1024) in
  let m_rs = pb_lit_m_res(lb + 1088) in
  let m_fl = pb_lit_m_fail(lb + 1216) in
  let m_o2 = pb_lit_m_ok2(lb + 1280) in
  let m_vr = pb_lit_m_ver(lb + 1344) in
  let m_l1 = pb_lit_m_l1(lb + 1472) in
  let m_l2 = pb_lit_m_l2(lb + 1600) in
  let p_miss = ar + 4096 in
  let p_s = ar + 4352 in
  let p_s1 = ar + 4608 in
  let p_s2 = ar + 4864 in
  let p_tx = ar + 5120 in
  let _j0 = pb_join_path(ar, p_miss, tdir, lt, s_ms, 8) in
  let _j1 = pb_join_path(ar, p_s, tdir, lt, s_s, 2) in
  let _j2 = pb_join_path(ar, p_s1, tdir, lt, s_s1, 6) in
  let _j3 = pb_join_path(ar, p_s2, tdir, lt, s_s2, 6) in
  let _j4 = pb_join_path(ar, p_tx, tdir, lt, s_tx, 20) in
  let _jf = (_j0 + _j1 + _j2 + _j3 + _j4) & 0 in
  let av = ar + 8192 + _jf in
  let e1 = pb_exec_check(st, res, pb_set_arg(pb_set_arg(pb_set_arg(av, 0, res), 1, l_st), 2, 0), 0, m_rs, 65) in
  let e2 = e1 != 0 ? 11 : pb_exec_check(st, pack, pb_set_arg(pb_set_arg(av, 0, pack), 1, 0), 2, 0, 0) in
  let e3 = e2 != 0 ? 12 : pb_exec_check(st, pack, pb_set_arg(pb_set_arg(pb_set_arg(av, 0, pack), 1, l_bg), 2, 0), 2, 0, 0) in
  let e4 = e3 != 0 ? 13 : pb_exec_check(st, pack, pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, pack), 1, l_vp), 2, p_miss), 3, 0), 1, 0, 0) in
  let e5 = e4 != 0 ? 14 : pb_exec_check(st, dag, pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, dag), 1, l_in), 2, p_s), 3, 0), 0, 0, 0) in
  let e6 = e5 != 0 ? 15 : pb_exec_check(st, pack, pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, pack), 1, l_vp), 2, p_s), 3, 0), 1, 0, 0) in
  let w1 = e6 != 0 ? 0 : pb_write_file(p_s1, d_s1, 21) in
  let w2 = e6 != 0 ? 0 : pb_write_file(p_s2, d_s2, 21) in
  let e7 = e6 != 0 ? e6 : ((w1 != 0 || w2 != 0) ? 16 :
    pb_exec_check(st, pack,
      pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av,
        0, pack), 1, l_cp), 2, dag), 3, p_s), 4, l_sb), 5, l_no), 6, p_s1), 7, 0),
      1, m_fl, 8)) in
  let e8 = e7 != 0 ? (e7 > 10 ? e7 : 17) :
    pb_exec_check(st, pack,
      pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av,
        0, pack), 1, l_cp), 2, dag), 3, p_s), 4, l_c1), 5, p_s1), 6, l_no), 7, l_c2), 8, p_s2), 9, l_no), 10, 0),
      0, m_o2, 15) in
  let e9 = e8 != 0 ? (e8 > 10 ? e8 : 18) :
    pb_exec_check(st, pack,
      pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, pack), 1, l_vp), 2, p_s), 3, 0),
      0, m_vr, 49) in
  let e10 = e9 != 0 ? (e9 > 10 ? e9 : 19) :
    pb_exec_check(st, land,
      pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, land), 1, l_tx), 2, p_tx), 3, 0),
      0, m_l1, 63) in
  let e11 = e10 != 0 ? (e10 > 10 ? e10 : 20) :
    pb_exec_check(st, land,
      pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, land), 1, l_tx), 2, p_tx), 3, 0),
      0, m_l2, 63) in
  let _rm1 = pb_rm_tree(ar, tdir) in
  e11 + (_rm1 & 0);

/// Run selftest (st) -> int.
fn gr_run_selftest(st:int) -> int =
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
  let s16 = w24_rob_st_check(s15, w34_rob_is_all_prof(tb3, 3) == 1 ? 1 : 0) in
  let tb4 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b + 80, 0, 100), 1, 101), 2, 102), 3, 97), 4, 117), 5, 108), 6, 116) in
  let s17 = w24_rob_st_check(s16, is_default_prof_tok(tb4, 7) == 1 ? 1 : 0) in
  let eh = wr_b(wr_b(wr_b(wr_b(wr_b(b + 96, 0, 65), 1, 79), 2, 75), 3, 61), 4, 49) in
  let en1 = wr_b(wr_b(b + 112, 0, 79), 1, 75) in
  let s18 = w24_rob_st_check(s17, expect_substr(s17, eh, 5, en1, 2) == 1 ? 1 : 0) in
  let en2 = wr_b(wr_b(b + 120, 0, 78), 1, 79) in
  let s19 = w24_rob_st_check(s18, expect_substr(s18, eh, 5, en2, 2) == 0 ? 1 : 0) in
  let s20 = w24_rob_st_check(s19, expect_substr(s19, eh, 5, en1, 0) == 0 ? 1 : 0) in
  let s21 = w24_rob_st_check(s20, expect_substr(s20, eh, 2, en1, 5) == 0 ? 1 : 0) in
  let gx = wr_b(wr_b(wr_b(wr_b(wr_b(b + 128, 0, 97), 1, 46), 2, 103), 3, 115), 4, 0) in
  let s22 = w24_rob_st_check(s21, sg_is_gs_ext(gx, 4) == 1 ? 1 : 0) in
  let gx2 = wr_b(gx, 3, 99) in
  let s23 = w24_rob_st_check(s22, sg_is_gs_ext(gx2, 4) == 0 ? 1 : 0) in
  let gd = wr_b(wr_b(wr_b(b + 136, 0, 46), 1, 46), 2, 0) in
  let s24 = w24_rob_st_check(s23, sg_is_dot_or_dotdot(gd, 2) == 1 ? 1 : 0) in
  let gd2 = wr_b(wr_b(b + 144, 0, 45), 1, 0) in
  let s25 = w24_rob_st_check(s24, is_dash_arg(gd2) == 1 ? 1 : 0) in
  let pb1 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(s25 + 262144, 0, 45), 1, 45), 2, 112), 3, 97), 4, 99), 5, 107), 6, 45), 7, 98), 8, 114), 9, 105), 10, 100), 11, 103), 12, 101), 13, 45), 14, 101), 15, 50), 16, 101), 17, 0) in
  let s26 = w24_rob_st_check(s25, is_pack_bridge_e2e_arg(pb1) == 1 ? 1 : 0) in
  let pb2 = wr_b(pb1, 16, 120) in
  let s27 = w24_rob_st_check(s26, is_pack_bridge_e2e_arg(pb2) == 0 ? 1 : 0) in
  let jb = wr_b(wr_b(wr_b(wr_b(wr_b(s27 + 262208, 0, 47), 1, 116), 2, 109), 3, 112), 4, 0) in
  let js = wr_b(wr_b(wr_b(s27 + 262224, 0, 47), 1, 115), 2, 0) in
  let jl = pb_join_path(s27 + 262400, s27 + 266400, jb, 4, js, 2) in
  let s28 = w24_rob_st_check(s27, (jl == 6 && ub(s27 + 266400, 4) == 47 && ub(s27 + 266400, 6) == 0) ? 1 : 0) in
  let emp = wr_b(s28 + 262240, 0, 0) in
  let s29 = w24_rob_st_check(s28, pb_rm_tree(s28 + 262400, emp) == (0 - 1) ? 1 : 0) in
  let s30 = w24_rob_st_check(s29, (sg_scratch_disjoint(524288) == 1 && sg_scratch_disjoint(64) == 0) ? 1 : 0) in
  let pass = w24_rob_sget(s30, 7) in
  let fail = w24_rob_sget(s30, 8) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s17, 0, 0), 71, 83, 95, 82) in
  let o1 = w24_rob_ob_put4(o0, 85, 78, 95, 84) in
  let o2 = w24_rob_ob_put4(o1, 69, 83, 84, 32) in
  let o3 = w24_rob_ob_put(w24_rob_ob_put_int(o2, pass), 47) in
  let o4 = w24_rob_ob_put(w24_rob_ob_put_int(o3, pass + fail), 10) in
  let fl = w24_rob_ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);




effect(openat, getdents64, read, write, close, mkdirat, unlinkat, pipe2, dup2, fork, execve, wait4, mmap, exit_group)

/// [gs-runner] Matches exact NUL-terminated --region-result-effect-selftest CLI flag.
fn is_rre_selftest_arg(p:int) -> int =
  p == 0 ? 0 : (
    bslice_get_u64_le(p, 0) == 7957694959391485229 &&
    bslice_get_u64_le(p, 8) == 3275362080708194861 &&
    bslice_get_u64_le(p, 16) == 8299417658565486181 &&
    bslice_get_u64_le(p, 24) == 32777976880196709 ? 1 : 0
  );

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_p_src(d:int) -> int =
  wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 8658292807865232998), 8, 4480272566722652474), 16, 8655985693407734048), 24, 7955057041140099872), 32, 4211473056224341280), 40, 4480272566706269801), 48, 7954799997066570016), 56, 7955925896722019699), 64, 8225946101281158004), 72, 4412728789905535845), 80, 7954883474034552425), 88, 7955925663631372840), 96, 8225952698468365172), 104, 3545512820897488940), 112, 2969902081343829298), 120, 59), 121, 10);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_m_src(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7865664719454365285), 8, 2336917544972083565), 16, 7955954504475570022), 24, 7955925668143835508), 32, 2317982133521293428), 40, 7020303052670909233), 48, 8389758855582084713), 56, 7955925668143835507), 64, 8247625210579153780), 72, 6877969073483838309), 80, 8463219665738294636), 88, 8389758867577861228), 96, 2986493957513174899), 104, 6877969073483824416), 112, 3467820581891892595), 120, 3545795468534554668), 128, 48), 129, 53), 130, 54), 131, 55), 132, 41), 133, 59), 134, 10);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_env(d:int) -> int =
  wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 5647287778205979463), 8, 4415014463401582415), 16, 49), 17, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_dc(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(d, 0, 8026308938844876077), 8, 109), 9, 112), 10, 105), 11, 108), 12, 101), 13, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_reg(d:int) -> int =
  wr_b(wr_b(bslice_put_u64_le_ret(d, 0, 7957694959391485229), 8, 115), 9, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_one(d:int) -> int =
  wr_b(wr_b(d, 0, 49), 1, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_sc(d:int) -> int =
  wr_b(wr_b(bslice_put_u64_le_ret(d, 0, 8241987958600838445), 8, 115), 9, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_zero(d:int) -> int =
  wr_b(wr_b(d, 0, 48), 1, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_geo(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 45), 1, 45), 2, 103), 3, 101), 4, 111), 5, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_gval(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 3184093522096697393), 8, 3184093521962347568), 16, 48), 17, 44), 18, 48), 19, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_rr(d:int) -> int =
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7957694959391485229), 8, 32770349001437741);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_sp(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 112), 2, 46), 3, 103), 4, 115), 5, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_sm(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 109), 2, 46), 3, 103), 4, 115), 5, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_ep(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 112), 2, 46), 3, 101), 4, 108), 5, 102), 6, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_em(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(d, 0, 47), 1, 109), 2, 46), 3, 101), 4, 108), 5, 102), 6, 0);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_in(d:int) -> int =
  buf_set_u64(d, 0, 31078117844871471);

/// [gs-runner] Writes literal for --region-result-effect-selftest.
fn rre_lit_out(d:int) -> int =
  wr_b(bslice_put_u64_le_ret(d, 0, 7955998168388562735), 8, 0);


/// [gs-runner] Writes len zero bytes into dst in 8-byte chunks.
fn rre_zero_u64_step(dst:int, i:int, _u:int) -> int =
  buf_set_u64(dst, i * 8, 0);

/// [gs-runner] Compares two byte buffers of length len; returns 1 if identical.
fn rre_eq_step(ok:int, i:int, cfg:int) -> int =
  ok == 0 ? 0 : (ub(bslice_get_u64_le(cfg, 0), i) == ub(bslice_get_u64_le(cfg, 8), i) ? 1 : 0);

effect(openat, read, close)
/// [gs-runner] Reads entire file up to cap bytes into buf; returns byte count or -1.
fn rre_read_all(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, cap) in
    let c = sys_close(fd + (n & 0)) in
    n + (c & 0)
  );

effect(pipe2, fork, dup2, close, execve, wait4, exit_group)
/// [gs-runner] Runs child with argv and envp, optional stdin/stdout file redirects; returns exit code.
fn rre_run_io(st:int, bin:int, argv:int, envp:int, in_path:int, out_path:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 254 : (
    pid == 0 ? (
      let ri = in_path != 0 ? (
        let ifd = sys_openat(0 - 100, in_path, 131072, 0) in
        ifd < 0 ? sys_exit(125) : (
          let di = sys_dup2(ifd, 0) in
          sys_close(ifd + (di & 0))
        )
      ) : 0 in
      let ro = out_path != 0 ? (
        let ofd = sys_openat(0 - 100, out_path, 655937, 420) in
        ofd < 0 ? sys_exit(124) : (
          let do1 = sys_dup2(ofd, 1) in
          sys_close(ofd + (do1 & 0))
        )
      ) : 0 in
      let ex = sys_execve(bin + ((ri + ro) & 0), argv, envp) in
      sys_exit(127 + (ex & 0))
    ) : (
      let zw = buf_set_u64(st, 528, 0) in
      let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
      wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528))
    )
  );

effect(openat, read, write, close, mkdirat, getdents64, unlinkat, pipe2, dup2, fork, execve, wait4, mmap, exit_group)
/// [gs-runner] Runs zero-shell region-result-effect-regression test with guaranteed cleanup.
fn run_rre_selftest_cli(st:int, argc:int) -> int =
  argc != 4 ? 201 :
  let seed = cli_argv_ptr(2) in
  let tdir = cli_argv_ptr(3) in
  let ls = cstr_len_bounded(seed, 200) in
  let lt = cstr_len_bounded(tdir, 200) in
  (ls <= 0 || ls >= 200 || lt <= 1 || lt >= 200 ||
   has_shell_meta(seed, ls) != 0 || has_shell_meta(tdir, lt) != 0) ? 201 :
  let ar = sys_mmap_rw(1048576) in
  ar < 0 ? 202 :
  let _rm0 = pb_rm_tree(ar, tdir) in
  let mk = sys_mkdirat(0 - 100, tdir + (_rm0 & 0), 493) in
  mk < 0 ? 203 :
  let lb = ar + 12288 in
  let b_ps = rre_lit_p_src(lb) in
  let b_ms = rre_lit_m_src(lb + 256) in
  let b_env = rre_lit_env(lb + 512) in
  let b_dc = rre_lit_dc(lb + 576) in
  let b_reg = rre_lit_reg(lb + 608) in
  let b_one = rre_lit_one(lb + 640) in
  let b_sc = rre_lit_sc(lb + 672) in
  let b_zero = rre_lit_zero(lb + 704) in
  let b_geo = rre_lit_geo(lb + 736) in
  let b_gval = rre_lit_gval(lb + 768) in
  let b_rr = rre_lit_rr(lb + 800) in
  let p_gs = lb + 1024 in let _j1 = pb_join_path(ar, p_gs, tdir, lt, rre_lit_sp(lb + 832), 5) in
  let m_gs = lb + 1280 in let _j2 = pb_join_path(ar, m_gs, tdir, lt, rre_lit_sm(lb + 848), 5) in
  let p_el = lb + 1536 in let _j3 = pb_join_path(ar, p_el, tdir, lt, rre_lit_ep(lb + 864), 6) in
  let m_el = lb + 1792 in let _j4 = pb_join_path(ar, m_el, tdir, lt, rre_lit_em(lb + 880), 6) in
  let p_in = lb + 2048 in let _j5 = pb_join_path(ar, p_in, tdir, lt, rre_lit_in(lb + 896), 7) in
  let p_ou = lb + 2304 in let _j6 = pb_join_path(ar, p_ou, tdir, lt, rre_lit_out(lb + 912), 8) in
  let w1 = pb_write_file(p_gs, b_ps, 122) in
  let w2 = pb_write_file(m_gs, b_ms, 135) in
  let env_c = lb + 2560 in
  let _ec = pb_set_arg(pb_set_arg(env_c, 0, b_env), 1, 0) in
  let env_z = lb + 2624 in
  let _ez = pb_set_arg(env_z, 0, 0) in
  let av = lb + 2688 in
  let _a1 = pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(pb_set_arg(av, 0, seed), 1, b_dc), 2, p_gs), 3, p_el), 4, b_reg), 5, b_one), 6, b_sc), 7, b_zero), 8, b_geo), 9, b_gval), 10, b_rr) in
  let _a1z = pb_set_arg(av, 11, 0) in
  let rc1 = (w1 == 0 && w2 == 0) ? rre_run_io(st, seed, av + ((_ec + _a1 + _a1z) & 0), env_c, 0, 0) : 210 in
  let _a2 = pb_set_arg(pb_set_arg(av, 2, m_gs), 3, m_el) in
  let rc2 = rc1 == 0 ? rre_run_io(st, seed, av + (_a2 & 0), env_c, 0, 0) : 211 in
  let ep_buf = ar + 262144 in
  let em_buf = ar + 524288 in
  let lp = rc2 == 0 ? rre_read_all(p_el, ep_buf, 262144) : (0 - 1) in
  let lm = rc2 == 0 ? rre_read_all(m_el, em_buf, 262144) : (0 - 1) in
  let cfg = lb + 2816 in
  let _cf = bslice_put_u64_le_ret(bslice_put_u64_le_ret(cfg, 0, ep_buf), 8, em_buf) in
  let eq = (lp > 0 && lp < 262144 && lp == lm) ? iterate(rre_eq_step, lp, 1, cfg + (_cf & 0)) : 0 in
  let in_buf = ar + 786432 in
  let _iz = iterate(rre_zero_u64_step, 5122, in_buf, 0) in
  let _ih = bslice_put_u64_le_ret(bslice_put_u64_le_ret(in_buf + (_iz & 0), 0, 10240), 8, 10240) in
  let w3 = eq == 1 ? pb_write_file(p_in, in_buf + (_ih & 0), 40976) : (0 - 1) in
  let av_m = lb + 2880 in
  let _am = pb_set_arg(pb_set_arg(av_m, 0, m_el), 1, 0) in
  let rc3 = w3 == 0 ? rre_run_io(st, m_el, av_m + ((_ez + _am) & 0), env_z, p_in, p_ou) : 212 in
  let out_buf = ar + 851968 in
  let lo = rc3 == 0 ? rre_read_all(p_ou, out_buf, 65536) : (0 - 1) in
  let ok = (lo == 40960 && bslice_get_u32_le(out_buf, 0) == 1412510567) ? 1 : 0 in
  let _rm1 = pb_rm_tree(ar, tdir) in
  let _deps = (_j1 + _j2 + _j3 + _j4 + _j5 + _j6 + _rm1) & 0 in
  ok == 1 ? (
    0 + (sys_write(1, "REGION_RESULT_EFFECT_REGRESSION=PASS\n", 37) & 0) + _deps
  ) : (
    1 + (sys_write(2, "REGION_RESULT_EFFECT_REGRESSION=FAIL\n", 37) & 0) + _deps
  );


/// [gs-runner] Matches exact NUL-terminated --atlas-index-bounds-guard CLI flag.
fn is_aib_guard_arg(p:int) -> int =
  p == 0 ? 0 : (bslice_get_u64_le(p, 0) == 3275068472465370413 && bslice_get_u64_le(p, 8) == 8026027481048051305 && bslice_get_u64_le(p, 16) == 7022632638861307509 && ub(p, 24) == 114 && ub(p, 25) == 100 && ub(p, 26) == 0 ? 1 : 0);

/// [gs-runner] Matches exact NUL-terminated --atlas-index-bounds-selftest CLI flag.
fn is_aib_selftest_arg(p:int) -> int =
  p == 0 ? 0 : (bslice_get_u64_le(p, 0) == 3275068472465370413 && bslice_get_u64_le(p, 8) == 8026027481048051305 && bslice_get_u64_le(p, 16) == 7810775767790677621 && ub(p, 24) == 102 && ub(p, 25) == 116 && ub(p, 26) == 101 && ub(p, 27) == 115 && ub(p, 28) == 116 && ub(p, 29) == 0 ? 1 : 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_sym_path(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 8028075858443859557), 8, 3275068472465370990), 16, 3347138173714921843), 24, 116), 25, 115), 26, 118), 27, 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_cal_path1(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 8028075858443859557), 8, 3275068472465370990), 16, 3347144728002716003), 24, 116), 25, 115), 26, 118), 27, 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_cal_path2(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7091318039309809199), 8, 7814978109571295023), 16, 7308335460847022945), 24, 114), 25, 115), 26, 46), 27, 116), 28, 115), 29, 118), 30, 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_sym_hdr(d:int) -> int =
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7598805550979883043), 8, 8386668381596118639), 16, 7955443209573658473), 24, 7378313895833072737), 32, 7165055523939902822);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_cal_hdr(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7306365183224651811), 8, 6877671097297363721), 16, 7812726531568136044), 24, 101), 25, 114), 26, 95), 27, 102), 28, 110);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_t_ok5(d:int) -> int =
  wr_b(bslice_put_u64_le_ret(d, 0, 8535293460610772783), 8, 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_t_ok3(d:int) -> int =
  wr_b(bslice_put_u64_le_ret(d, 0, 8535293460577218351), 8, 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_t_emp(d:int) -> int =
  wr_b(bslice_put_u64_le_ret(d, 0, 8535293461600757039), 8, 0);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_t_bh(d:int) -> int =
  buf_set_u64(d, 0, 33340990083850799);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_t_nf(d:int) -> int =
  buf_set_u64(d, 0, 33340990083722799);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_t_bl(d:int) -> int =
  buf_set_u64(d, 0, 33340990084112943);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_d_ok5(d:int) -> int =
  wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7598805550979883043), 8, 8386668381596118639), 16, 7955443209573658473), 24, 7378313895833072737), 32, 7165055523939902822), 40, 7208401570533826826), 48, 9), 49, 101), 50, 10);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_d_ok3(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7306365183224651811), 8, 6877671097297363721), 16, 7812726531568136044), 24, 682306812826841701), 32, 121), 33, 9), 34, 122), 35, 10);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_d_bh(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 677631693883383843), 8, 676676164976249441), 16, 101), 17, 9), 18, 102), 19, 10);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_d_nf(d:int) -> int =
  wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7598805550979883043), 8, 8386668381596118639), 16, 7955443209573658473), 24, 7378313895833072737), 32, 7165055523939902822), 40, 7208401570533826826), 48, 10);

/// [gs-runner] Writes literal for --atlas-index-bounds-guard.
fn aib_lit_d_bl(d:int) -> int =
  wr_b(wr_b(wr_b(wr_b(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(d, 0, 7598805550979883043), 8, 8386668381596118639), 16, 7955443209573658473), 24, 7378313895833072737), 32, 7165055523939902822), 40, 676394685704505866), 48, 100), 49, 9), 50, 101), 51, 10);


/// [gs-runner] SWAR 8-byte step scanning buf_u64 for newline (0x0A) and tab (0x09).
// ctx layout (u64): 0=buf 8=nread 16=hdr 24=hdr_len 32=exp_tabs 40=max_bytes
//                   48=total_bytes 56=in_hdr 64=line_len 72=tabs 80=err 88=eof 96=pos
/// Aib swar hit (w) -> int.
fn aib_swar_hit(w:int) -> int =
  let xn = w ^ 723401728380766730 in
  let xt = w ^ 651061555542690057 in
  let m8 = 0 - 9187201950435737472 in
  ((xn - 72340172838076673) & (xn ^ (0 - 1)) & m8) | ((xt - 72340172838076673) & (xt ^ (0 - 1)) & m8);

/// [gs-runner] Packs body-byte state (ll:24, tabs:24, err:8) into a single u64 to avoid ctx reloads.
fn aib_pack_b(st:int, b:int, exp_tabs:int) -> int =
  let err = (st >> 48) & 255 in
  err != 0 ? st :
  let ll = st & 16777215 in
  let tabs = (st >> 24) & 16777215 in
  b == 10 ? (
    (ll == 0 || tabs != exp_tabs) ? (st | (4 << 48)) : 0
  ) : (
    b == 9 ? ((ll + 1) | ((tabs + 1) << 24)) : ((ll + 1) | (tabs << 24))
  );

/// Aib byte header tail (ctx) -> int.
fn aib_byte_hdr_tail(ctx:int) -> int =
  let pos = bslice_get_u64_le(ctx, 96) in
  let nread = bslice_get_u64_le(ctx, 8) in
  pos >= nread || bslice_get_u64_le(ctx, 80) != 0 ? ctx :
  let buf = bslice_get_u64_le(ctx, 0) in
  let tot = bslice_get_u64_le(ctx, 48) in
  let mx = bslice_get_u64_le(ctx, 40) in
  let in_h = bslice_get_u64_le(ctx, 56) in
  let ll = bslice_get_u64_le(ctx, 64) in
  let c = ub(buf, pos) in
  let tot1 = tot + 1 in
  let _p = bslice_put_u64_le_ret(bslice_put_u64_le_ret(ctx, 96, pos + 1), 48, tot1) in
  tot1 >= mx ? bslice_put_u64_le_ret(_p, 80, 2) :
  c == 10 ? (
    in_h == 1 ? (
      ll != bslice_get_u64_le(ctx, 24) ? bslice_put_u64_le_ret(_p, 80, 3) :
      bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(_p, 56, 0), 64, 0), 72, 0)
    ) : (
      (ll == 0 || bslice_get_u64_le(ctx, 72) != bslice_get_u64_le(ctx, 32)) ?
      buf_set_u64(_p, 80, 4) :
      bslice_put_u64_le_ret(bslice_put_u64_le_ret(_p, 64, 0), 72, 0)
    )
  ) : (
    in_h == 1 ? (
      (ll >= bslice_get_u64_le(ctx, 24) || c != ub(bslice_get_u64_le(ctx, 16), ll)) ?
      buf_set_u64(_p, 80, 5) :
      buf_set_u64(_p, 64, ll + 1)
    ) : (
      let _l = bslice_put_u64_le_ret(_p, 64, ll + 1) in
      c == 9 ? bslice_put_u64_le_ret(_l, 72, bslice_get_u64_le(ctx, 72) + 1) : _l
    )
  );

/// [gs-runner] Processes exactly 8 body bytes in registers when a SWAR word has a hit, or skips 8 clean bytes.
fn aib_word8(ctx:int) -> int =
  let pos = bslice_get_u64_le(ctx, 96) in
  let nread = bslice_get_u64_le(ctx, 8) in
  pos >= nread || bslice_get_u64_le(ctx, 80) != 0 ? ctx :
  let in_h = bslice_get_u64_le(ctx, 56) in
  let tot = bslice_get_u64_le(ctx, 48) in
  let mx = bslice_get_u64_le(ctx, 40) in
  (in_h == 0 && pos + 8 <= nread && tot + 8 < mx) ? (
    let buf = bslice_get_u64_le(ctx, 0) in
    let w = bslice_get_u64_le(buf, pos) in
    let ll = bslice_get_u64_le(ctx, 64) in
    aib_swar_hit(w) == 0 ? (
      bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(ctx, 96, pos + 8), 48, tot + 8), 64, ll + 8)
    ) : (
      let exp_t = bslice_get_u64_le(ctx, 32) in
      let tabs = bslice_get_u64_le(ctx, 72) in
      let s0 = ll | (tabs << 24) in
      let s1 = aib_pack_b(s0, w & 255, exp_t) in
      let s2 = aib_pack_b(s1, (w >> 8) & 255, exp_t) in
      let s3 = aib_pack_b(s2, (w >> 16) & 255, exp_t) in
      let s4 = aib_pack_b(s3, (w >> 24) & 255, exp_t) in
      let s5 = aib_pack_b(s4, (w >> 32) & 255, exp_t) in
      let s6 = aib_pack_b(s5, (w >> 40) & 255, exp_t) in
      let s7 = aib_pack_b(s6, (w >> 48) & 255, exp_t) in
      let s8 = aib_pack_b(s7, (w >> 56) & 255, exp_t) in
      let err = (s8 >> 48) & 255 in
      let _a = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(ctx, 96, pos + 8), 48, tot + 8), 64, s8 & 16777215) in
      let _b = bslice_put_u64_le_ret(_a, 72, (s8 >> 24) & 16777215) in
      err != 0 ? bslice_put_u64_le_ret(_b, 80, err) : _b
    )
  ) : (
    aib_byte_hdr_tail(aib_byte_hdr_tail(aib_byte_hdr_tail(aib_byte_hdr_tail(aib_byte_hdr_tail(aib_byte_hdr_tail(aib_byte_hdr_tail(aib_byte_hdr_tail(ctx))))))))
  );

/// [gs-runner] Unrolled 8B-guaranteed register-packed SWAR step (zero recursion, DAG-safe).
fn aib_swar_step(ctx:int, _i:int, _u:int) -> int =
  aib_word8(ctx);

effect(read)
/// [gs-runner] Streams one 64 KiB chunk of a TSV file through 8B-guaranteed register-packed SWAR aib_swar_step.
fn aib_chunk_step(ctx:int, _k:int, fd:int) -> int =
  bslice_get_u64_le(ctx, 80) != 0 || bslice_get_u64_le(ctx, 88) != 0 ? ctx :
  let n = sys_read(fd, bslice_get_u64_le(ctx, 0), 65536) in
  n < 0 ? bslice_put_u64_le_ret(ctx, 80, 6) :
  n == 0 ? bslice_put_u64_le_ret(ctx, 88, 1) :
  let _r = bslice_put_u64_le_ret(bslice_put_u64_le_ret(ctx, 8, n), 96, 0) in
  iterate(aib_swar_step, (n + 7) / 8, _r, 0);

effect(openat, read, close)
/// [gs-runner] Validates TSV file bounds, header, and exact column count per line; returns 0=OK, 1=absent, >=2=err.
fn aib_check_tsv(ar:int, path:int, hdr:int, hdr_len:int, exp_tabs:int, max_bytes:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 1 : (
    let ctx = ar + 4096 in
    let _c0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(ctx, 0, ar + 65536), 8, 0), 16, hdr), 24, hdr_len), 32, exp_tabs), 40, max_bytes), 48, 0), 56, 1), 64, 0), 72, 0), 80, 0) in
    let _c1 = buf_set_u64(_c0, 88, 0) in
    let _lp = iterate(aib_chunk_step, 512, _c1, fd) in
    let _cl = sys_close(fd + (_lp & 0)) in
    let err = bslice_get_u64_le(ctx, 80) in
    let tot = bslice_get_u64_le(ctx, 48) in
    let in_h = bslice_get_u64_le(ctx, 56) in
    let ll = bslice_get_u64_le(ctx, 64) in
    let tabs = bslice_get_u64_le(ctx, 72) in
    let eof_bad = (bslice_get_u64_le(ctx, 88) == 0) || (tot <= 0) || (in_h == 1) || (ll > 0 && tabs != exp_tabs) ? 7 : 0 in
    let r = err != 0 ? err : eof_bad in
    r == 0 ? (0 + (_cl & 0)) : (r + 10 + (_cl & 0))
  );

effect(openat, read, write, close, mmap)
/// [gs-runner] Runs gs-atlas-index-bounds-guard on atlas-symbols.tsv and optional atlas-callers.tsv.
fn run_aib_guard_cli(ar_unused:int) -> int =
  let ar = sys_mmap_rw(262144) in
  ar < 0 ? 202 : (
    let lb = ar + 12288 in
    let sp = aib_lit_sym_path(lb) in
    let sh = aib_lit_sym_hdr(lb + 64) in
    let rs = aib_check_tsv(ar, sp, sh, 40, 4, 8126000) in
    rs != 0 ? (
      1 + (sys_write(2, "ATLAS_INDEX_BOUNDS_GUARD=FAIL symbols\n", 38) & 0)
    ) : (
      let c1 = aib_lit_cal_path1(lb + 128) in
      let c2 = aib_lit_cal_path2(lb + 192) in
      let ch = aib_lit_cal_hdr(lb + 256) in
      let r1 = aib_check_tsv(ar, c1, ch, 29, 2, 16777000) in
      r1 == 0 ? (
        0 + (sys_write(1, "ATLAS_INDEX_BOUNDS_GUARD=PASS\n", 30) & 0)
      ) : (
        r1 != 1 ? (
          1 + (sys_write(2, "ATLAS_INDEX_BOUNDS_GUARD=FAIL callers\n", 38) & 0)
        ) : (
          let r2 = aib_check_tsv(ar, c2, ch, 29, 2, 16777000) in
          r2 == 0 ? (
            0 + (sys_write(1, "ATLAS_INDEX_BOUNDS_GUARD=PASS\n", 30) & 0)
          ) : (
            r2 == 1 ? (
              0 + (sys_write(1, "CALLERS_TSV=absent_skip\nATLAS_INDEX_BOUNDS_GUARD=PASS\n", 54) & 0)
            ) : (
              1 + (sys_write(2, "ATLAS_INDEX_BOUNDS_GUARD=FAIL callers_varlib\n", 45) & 0)
            )
          )
        )
      )
    )
  );

effect(openat, read, write, close, mkdirat, getdents64, unlinkat, mmap)
/// [gs-runner] Runs positive and negative self-tests for --atlas-index-bounds-guard.
fn run_aib_selftest_cli(argc:int) -> int =
  argc != 3 ? 201 :
  let tdir = cli_argv_ptr(2) in
  let lt = cstr_len_bounded(tdir, 200) in
  (lt <= 1 || lt >= 200 || has_shell_meta(tdir, lt) != 0) ? 201 :
  let ar = sys_mmap_rw(524288) in
  ar < 0 ? 202 :
  let _rm0 = pb_rm_tree(ar, tdir) in
  let mk = sys_mkdirat(0 - 100, tdir + (_rm0 & 0), 493) in
  mk < 0 ? 203 :
  let lb = ar + 12288 in
  let sh = aib_lit_sym_hdr(lb) in
  let ch = aib_lit_cal_hdr(lb + 64) in
  let p_ok5 = lb + 1024 in let _j1 = pb_join_path(ar, p_ok5, tdir, lt, aib_lit_t_ok5(lb + 128), 8) in
  let p_ok3 = lb + 1280 in let _j2 = pb_join_path(ar, p_ok3, tdir, lt, aib_lit_t_ok3(lb + 160), 8) in
  let p_emp = lb + 1536 in let _j3 = pb_join_path(ar, p_emp, tdir, lt, aib_lit_t_emp(lb + 192), 8) in
  let p_bh  = lb + 1792 in let _j4 = pb_join_path(ar, p_bh,  tdir, lt, aib_lit_t_bh(lb + 224), 7) in
  let p_nf  = lb + 2048 in let _j5 = pb_join_path(ar, p_nf,  tdir, lt, aib_lit_t_nf(lb + 256), 7) in
  let p_bl  = lb + 2304 in let _j6 = pb_join_path(ar, p_bl,  tdir, lt, aib_lit_t_bl(lb + 288), 7) in
  let d_ok5 = aib_lit_d_ok5(lb + 384) in
  let d_ok3 = aib_lit_d_ok3(lb + 448) in
  let d_bh  = aib_lit_d_bh(lb + 512) in
  let d_nf  = aib_lit_d_nf(lb + 576) in
  let d_bl  = aib_lit_d_bl(lb + 640) in
  let _w1 = pb_write_file(p_ok5, d_ok5, 51) in
  let _w2 = pb_write_file(p_ok3, d_ok3, 36) in
  let _w3 = pb_write_file(p_emp, d_ok5, 0) in
  let _w4 = pb_write_file(p_bh,  d_bh,  20) in
  let _w5 = pb_write_file(p_nf,  d_nf,  49) in
  let _w6 = pb_write_file(p_bl,  d_bl,  52) in
  let _ws = (_j1 + _j2 + _j3 + _j4 + _j5 + _j6 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0 in
  let t1 = aib_check_tsv(ar, p_ok5 + _ws, sh, 40, 4, 8126000) == 0 ? 1 : 0 in
  let t2 = aib_check_tsv(ar, p_ok3, ch, 29, 2, 16777000) == 0 ? 1 : 0 in
  let t3 = aib_check_tsv(ar, p_emp, sh, 40, 4, 8126000) >= 2 ? 1 : 0 in
  let t4 = aib_check_tsv(ar, p_bh,  sh, 40, 4, 8126000) >= 2 ? 1 : 0 in
  let t5 = aib_check_tsv(ar, p_nf,  sh, 40, 4, 8126000) >= 2 ? 1 : 0 in
  let t6 = aib_check_tsv(ar, p_bl,  sh, 40, 4, 8126000) >= 2 ? 1 : 0 in
  let t7 = aib_check_tsv(ar, p_ok5, sh, 40, 4, 16) >= 2 ? 1 : 0 in
  let _rm1 = pb_rm_tree(ar, tdir) in
  (t1 + t2 + t3 + t4 + t5 + t6 + t7) == 7 ? (
    0 + (sys_write(1, "ATLAS_INDEX_BOUNDS_SELFTEST=PASS 7/7\n", 37) & 0) + (_rm1 & 0)
  ) : (
    1 + (sys_write(2, "ATLAS_INDEX_BOUNDS_SELFTEST=FAIL\n", 33) & 0) + (_rm1 & 0)
  );

/// Main (argc_dummy) -> int.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st0 = sys_mmap_rw(1048576) in
  st0 < 0 ? sys_exit(201) :
  let st = w34_rob_sset(st0, 44, 0) in
  is_seed_flag(cli_argv_ptr(1)) == 1 ? (
    argc < 4 ? sys_exit(201) :
    let seed_p = cli_argv_ptr(2) in
    (ub(seed_p, 0) == 0 || has_shell_meta(seed_p, 256) != 0 || is_sh_tok_cstr(seed_p) != 0) ? sys_exit(201) :
    let st1 = w34_rob_sset(st, 44, seed_p) in
    is_run_tsv_arg(cli_argv_ptr(3)) == 1 ? (
      argc == 5 ? sys_exit(run_tsv_cli(st1, cli_argv_ptr(4), 0)) :
      argc == 6 ? sys_exit(run_tsv_cli(st1, cli_argv_ptr(4), cli_argv_ptr(5))) :
      sys_exit(201)
    ) :
    sys_exit(201)
  ) :
  w24_rob_is_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = gr_run_selftest(st) in
    sys_exit(rc)
  ) :
  is_direct_exec_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_direct_exec_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_expect_exec_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_expect_exec_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_scan_gs_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_scan_gs_cli(argc) in
    sys_exit(rc)
  ) :
  is_aib_guard_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_aib_guard_cli(st) in
    sys_exit(rc)
  ) :
  is_aib_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_aib_selftest_cli(argc) in
    sys_exit(rc)
  ) :
  is_rre_selftest_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_rre_selftest_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_pack_bridge_e2e_arg(cli_argv_ptr(1)) == 1 ? (
    let rc = run_pack_bridge_e2e_cli(st, argc) in
    sys_exit(rc)
  ) :
  is_run_tsv_arg(cli_argv_ptr(1)) == 1 ? (
    argc == 3 ? sys_exit(run_tsv_cli(st, cli_argv_ptr(2), 0)) :
    argc == 4 ? sys_exit(run_tsv_cli(st, cli_argv_ptr(2), cli_argv_ptr(3))) :
    sys_exit(201)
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
