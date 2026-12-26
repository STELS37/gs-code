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

fn w34_rob_sset(st:int, slot:int, v:int) -> int = bslice_put_u64_le_ret(st, slot * 8, v);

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

fn w34_rob_is_all_prof(p:int, n:int) -> int =
  (n == 3 && ub(p, 0) == 97 && ub(p, 1) == 108 && ub(p, 2) == 108) ? 1 : 0;










effect(fork, execve, wait4, exit_group, mmap)

effect(mkdirat)
effect(fs_rw)

fn put_lit_prebuild_tsv(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 99), 1, 105), 2, 47), 3, 100) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 105), 5, 114), 6, 101), 7, 99) in
  let w2 = wr_b(wr_b(wr_b(wr_b(w1, 8, 116), 9, 45), 10, 98), 11, 117) in
  let w3 = wr_b(wr_b(wr_b(wr_b(w2, 12, 105), 13, 108), 14, 100), 15, 46) in
  wr_b(wr_b(wr_b(wr_b(w3, 16, 116), 17, 115), 18, 118), 19, 0);

fn put_lit_default_prof(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 100), 1, 101), 2, 102), 3, 97) in
  wr_b(wr_b(wr_b(wr_b(w0, 4, 117), 5, 108), 6, 116), 7, 0);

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

fn put_lit_pf_s1_ok(d:int) -> int =
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 115), 1, 116), 2, 100), 3, 47) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 97), 5, 114), 6, 101), 7, 110) in
  let w2 = wr_b(wr_b(wr_b(wr_b(w1, 8, 97), 9, 46), 10, 103), 11, 115) in
  wr_b(w2, 12, 0);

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

effect(openat, read, close, write, fork, execve, wait4, exit_group)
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

effect(openat, read, close, write, mkdirat, fork, execve, wait4, exit_group)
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


/// [gs-runner] Step callback for bounded C-string length scan.
fn cstr_len_step(acc:int, idx:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, idx) == 0 ? idx : (0 - 1));

/// [gs-runner] Bounded C-string length up to max_len without reading past NUL.
fn cstr_len_bounded(p:int, max_len:int) -> int =
  let r = iterate(cstr_len_step, max_len, 0 - 1, p) in
  r < 0 ? max_len : r;

/// [gs-runner] Inner byte-compare step for expect_substr at ctx+32 offset.
fn expect_match_inner(ok:int, j:int, ctx:int) -> int =
  ok == 0 ? 0 :
  let hay = bslice_get_u64_le(ctx, 0) in
  let ned = bslice_get_u64_le(ctx, 16) in
  let pos = bslice_get_u64_le(ctx, 32) in
  ub(hay, pos + j) == ub(ned, j) ? 1 : 0;

/// [gs-runner] Outer position step for expect_substr substring search.
fn expect_substr_step(found:int, pos:int, ctx:int) -> int =
  found != 0 ? 1 :
  let u0 = bslice_put_u64_le_ret(ctx, 32, pos) in
  let nlen = bslice_get_u64_le(u0, 24) in
  iterate(expect_match_inner, nlen, 1, u0);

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
  let zw = bslice_put_u64_le_ret(z1 + (c1 & 0), 528, 0) in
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

/// [gs-runner] Copies n bytes from src to dst inside bounded arena buffers.
fn sg_copy_bytes_step(acc:int, idx:int, ctx:int) -> int =
  let dst = bslice_get_u64_le(ctx, 0) in
  let src = bslice_get_u64_le(ctx, 8) in
  let u = wr_b(dst, idx, ub(src, idx)) in
  acc + (u & 0);

/// [gs-runner] Copies n bytes from src to dst using arena scratch ctx at ar+128.
fn sg_copy_bytes(ar:int, dst:int, src:int, n:int) -> int =
  let u0 = bslice_put_u64_le_ret(ar + 128, 0, dst) in
  let u1 = bslice_put_u64_le_ret(u0, 8, src) in
  iterate(sg_copy_bytes_step, n, 0, u1);

effect(fork, execve, wait4, exit_group, mmap)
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
  let rc = run_direct_argv(ar + 64, bin, u2) in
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

fn run_selftest(st:int) -> int =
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
  let pass = w24_rob_sget(s25, 7) in
  let fail = w24_rob_sget(s25, 8) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s17, 0, 0), 71, 83, 95, 82) in
  let o1 = w24_rob_ob_put4(o0, 85, 78, 95, 84) in
  let o2 = w24_rob_ob_put4(o1, 69, 83, 84, 32) in
  let o3 = w24_rob_ob_put(w24_rob_ob_put_int(o2, pass), 47) in
  let o4 = w24_rob_ob_put(w24_rob_ob_put_int(o3, pass + fail), 10) in
  let fl = w24_rob_ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);




effect(openat, getdents64, read, write, close, pipe2, dup2, fork, execve, wait4, mmap, exit_group)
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
    let rc = run_selftest(st) in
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
