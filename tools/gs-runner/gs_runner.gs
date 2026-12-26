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

fn sset(st:int, slot:int, v:int) -> int = bslice_put_u64_le_ret(st, slot * 8, v);

// Slots:
// 0: out_pos, 1: total, 2: passed, 3: failed, 4: det_mismatch
// 5: last_rc, 6: last_hash, 7: st_pass, 8: st_fail, 9: rev_cnt
// 10: cat_tot, 11: cat_ok, 12: cat_fail, 13: cat_skip
// 14: cat_len, 15: cat_pos, 16: cat_done
// 17: arr_argc, 18: arr_spos, 19: arr_bad, 20: arr_done, 21: arr_cursor

fn fnv_step_cb(h:int, i:int, buf:int) -> int =
  let x = h ^ ub(buf, i) in
  (x * 1099511628211) & 4611686018427387903;

// V22: 8-byte word hashing (8x fewer iterate steps, full byte coverage, deterministic)
fn fnv_w8_step(h:int, i:int, buf:int) -> int =
  let w = buf_u64(buf, i * 8) in
  let x = h ^ w in
  (x * 1099511628211) & 4611686018427387903;

fn fnv_buf(buf:int, n:int) -> int =
  let wcnt = n / 8 in
  let h0 = iterate(fnv_w8_step, wcnt, 1469598103934665603, buf) in
  let rem = n - wcnt * 8 in
  rem == 0 ? h0 : iterate(fnv_step_cb, rem, h0, buf + wcnt * 8);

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

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
fn run_once(st:int, bin:int) -> int =
  let pout = st + 512 in
  let r0 = sys_pipe2(pout, 0) in
  r0 < 0 ? (let u = sset(st, 5, 255) in (0 - 1) + (u & 0)) :
  let out_r = bslice_get_u32_le(pout, 0) in
  let out_w = bslice_get_u32_le(pout, 4) in
  let u1 = bslice_put_u64_le_ret(st, 544, bin) in
  let u2 = bslice_put_u64_le_ret(u1, 552, st + 600) in
  let u3 = bslice_put_u64_le_ret(u2, 560, 0) in
  let u4 = bslice_put_u64_le_ret(u3, 576, 0) in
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
  let zw = bslice_put_u64_le_ret(st + (c1 & 0), 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  let rc = wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528)) in
  let u5 = sset(st, 5, rc) in
  let u6 = sset(u5, 6, fnv_buf(st + 4096, nsafe)) in
  rc + (u6 & 0);

// Direct execve without sh -c (argv at argv_ptr, empty envp at st + 576)
effect(fork, execve, wait4, exit_group, mmap)
fn run_direct_argv(st:int, bin:int, argv_ptr:int) -> int =
  let u0 = bslice_put_u64_le_ret(st, 576, 0) in
  let pid = sys_fork() + (u0 & 0) in
  pid < 0 ? 254 :
  pid == 0 ? (
    let ex = sys_execve(bin, argv_ptr, st + 576) in
    sys_exit(127 + (ex & 0))
  ) :
  let zw = bslice_put_u64_le_ret(st, 528, 0) in
  let wp = sys_wait4(pid + (zw & 0), st + 528, 0, 0) in
  wp < 0 ? 253 : w_exit_norm(bslice_get_u32_le(st, 528));

fn fill_cli_argv_step(acc:int, idx:int, st:int) -> int =
  let u = bslice_put_u64_le_ret(st, 16384 + idx * 8, cli_argv_ptr(idx + 2)) in
  acc + (u & 0);

effect(fork, execve, wait4, exit_group, mmap)
fn run_direct_exec_cli(st:int, argc:int) -> int =
  argc < 3 ? 201 :
  let n = (argc - 2) > 63 ? 63 : (argc - 2) in
  let r0 = iterate(fill_cli_argv_step, n, 0, st) in
  let z = bslice_put_u64_le_ret(st + (r0 & 0), 16384 + n * 8, 0) in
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

// Output helpers




effect(write, mmap)

// V16: Fail-closed parsed-index cache (header 40B: magic "GSIDX002", n, cat_fnv, key_fnv, count; then count*8B offsets)
// V28: Native --run-tsv <ci/direct-exec.tsv> [default|net-test|all]
// Strict 4+ column TSV contract: #id<TAB>profile<TAB>expected_rc<TAB>argv0[<TAB>argv1...]
// Fails closed on malformed rows, empty fields, invalid expected_rc, sh/-c, shell meta, or rc mismatch.
fn is_sh_tok_cstr(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 104 && ub(p, 2) == 0) ? 1 :
  (ub(p, 0) == 47 && ub(p, 1) == 98 && ub(p, 2) == 105 && ub(p, 3) == 110 &&
   ub(p, 4) == 47 && ub(p, 5) == 115 && ub(p, 6) == 104 && ub(p, 7) == 0) ? 1 :
  (ub(p, 0) == 47 && ub(p, 1) == 117 && ub(p, 2) == 115 && ub(p, 3) == 114 &&
   ub(p, 4) == 47 && ub(p, 5) == 98 && ub(p, 6) == 105 && ub(p, 7) == 110 &&
   ub(p, 8) == 47 && ub(p, 9) == 115 && ub(p, 10) == 104 && ub(p, 11) == 0) ? 1 : 0;

fn is_all_prof(p:int, n:int) -> int =
  (n == 3 && ub(p, 0) == 97 && ub(p, 1) == 108 && ub(p, 2) == 108) ? 1 : 0;

fn is_default_prof_tok(p:int, n:int) -> int =
  (n == 7 && ub(p, 0) == 100 && ub(p, 1) == 101 && ub(p, 2) == 102 &&
   ub(p, 3) == 97 && ub(p, 4) == 117 && ub(p, 5) == 108 && ub(p, 6) == 116) ? 1 : 0;

fn tsv_eq_step(ok:int, i:int, st:int) -> int =
  ok == 0 ? 0 :
  (ub(sget(st, 31), i) == ub(sget(st, 40), i) ? 1 : 0);

fn tsv_profile_matches(st:int, p:int, plen:int) -> int =
  let fp = sget(st, 31) in
  let fl = sget(st, 32) in
  fp == 0 ? is_default_prof_tok(p, plen) :
  is_all_prof(fp, fl) == 1 ? 1 :
  plen != fl ? 0 :
  let s0 = sset(st, 40, p) in
  iterate(tsv_eq_step, fl, 1, s0);

fn tsv_u8_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let c = ub(sget(st, 40), i) in
  (c < 48 || c > 57) ? (0 - 1) :
  let nv = acc * 10 + (c - 48) in
  nv > 255 ? (0 - 1) : nv;

fn tsv_parse_u8(st:int, p:int, plen:int) -> int =
  (plen <= 0 || plen > 3) ? (0 - 1) :
  let s0 = sset(st, 40, p) in
  iterate(tsv_u8_step, plen, 0, s0);

fn tsv_copy_arg_step(acc:int, i:int, st:int) -> int =
  let u = wr_b(sget(st, 41), i, ub(sget(st, 40), i)) in
  acc + (u & 0);

fn tsv_find_nl_step(pos:int, i:int, st:int) -> int =
  let n = sget(st, 14) in
  pos >= n ? pos :
  ub(st + 131072, pos) == 10 ? pos : pos + 1;

fn tsv_find_tab_step(pos:int, i:int, st:int) -> int =
  let end = sget(st, 36) in
  pos >= end ? pos :
  ub(st + 131072, pos) == 9 ? pos : pos + 1;

fn tsv_field_step(fpos:int, fidx:int, st:int) -> int =
  let end = sget(st, 36) in
  (fpos > end || sget(st, 19) != 0) ? fpos :
  let buf = st + 131072 in
  let fend = iterate(tsv_find_tab_step, 1024, fpos, st) in
  let flen = fend - fpos in
  (fend < end && ub(buf, fend) != 9) ? (
    let sb = sset(st, 19, 1) in end + 1 + (sb & 0)
  ) :
  flen <= 0 ? (
    let sb = sset(st, 19, 1) in end + 1 + (sb & 0)
  ) :
  let sf = sset(st, 37, fidx + 1) in
  let next_p = fend < end ? fend + 1 : end + 1 in
  fidx == 0 ? (next_p + (sf & 0)) :
  fidx == 1 ? (
    let pm = tsv_profile_matches(sf, buf + fpos, flen) in
    let sp = sset(sf, 33, pm) in
    next_p + (sp & 0)
  ) :
  fidx == 2 ? (
    let rc = tsv_parse_u8(sf, buf + fpos, flen) in
    rc < 0 ? (let sb = sset(sf, 19, 1) in end + 1 + (sb & 0)) :
    (let sr = sset(sf, 34, rc) in next_p + (sr & 0))
  ) :
  let argc = sget(sf, 17) in
  let spos = sget(sf, 18) in
  (argc >= 32 || spos + flen + 1 >= 32768) ? (
    let sb = sset(sf, 19, 1) in end + 1 + (sb & 0)
  ) :
  let dst = sf + 32768 + spos in
  let s0 = sset(sset(sf, 40, buf + fpos), 41, dst) in
  let cp = iterate(tsv_copy_arg_step, flen, 0, s0) in
  let z0 = wr_b(dst + (cp & 0), flen, 0) in
  (has_shell_meta(dst + (z0 & 0), flen + 1) != 0 || (argc == 0 && is_sh_tok_cstr(dst) != 0)) ? (
    let sb = sset(sf, 19, 1) in end + 1 + (sb & 0)
  ) :
  let ap = bslice_put_u64_le_ret(sf, 16384 + argc * 8, dst) in
  let s1 = sset(sset(sf + (ap & 0), 17, argc + 1), 18, spos + flen + 1) in
  next_p + (s1 & 0);

effect(fork, execve, wait4, exit_group, mmap)
fn tsv_line_step(pos:int, lidx:int, st:int) -> int =
  let n = sget(st, 14) in
  pos >= n ? pos :
  let buf = st + 131072 in
  let nl = iterate(tsv_find_nl_step, 4096, pos, st) in
  let next_pos = nl < n ? nl + 1 : n in
  (nl < n && ub(buf, nl) != 10) ? (
    let s0 = sset(sset(st, 10, sget(st, 10) + 1), 12, sget(st, 12) + 1) in
    next_pos + (s0 & 0)
  ) :
  let eff_end = (nl > pos && ub(buf, nl - 1) == 13) ? (nl - 1) : nl in
  (eff_end <= pos || ub(buf, pos) == 35) ? next_pos :
  let s0 = sset(sset(sset(sset(st, 17, 0), 18, 0), 19, 0), 33, 0) in
  let s1 = sset(sset(sset(s0, 34, 0), 36, eff_end), 37, 0) in
  let fp = iterate(tsv_field_step, 36, pos, s1) in
  let bad = sget(s1 + (fp & 0), 19) in
  let nf = sget(s1, 37) in
  let argc = sget(s1, 17) in
  (bad != 0 || nf < 4 || argc == 0) ? (
    let s2 = sset(sset(s1, 10, sget(s1, 10) + 1), 12, sget(s1, 12) + 1) in
    next_pos + (s2 & 0)
  ) :
  sget(s1, 33) == 0 ? (
    let s2 = sset(s1, 13, sget(s1, 13) + 1) in
    next_pos + (s2 & 0)
  ) :
  let s2 = sset(s1, 10, sget(s1, 10) + 1) in
  let z = bslice_put_u64_le_ret(s2, 16384 + argc * 8, 0) in
  let bin = bslice_get_u64_le(s2 + (z & 0), 16384) in
  let want_rc = sget(s2, 34) in
  let rc = run_direct_argv(s2, bin, s2 + 16384) in
  let s3 = rc == want_rc ? sset(s2, 11, sget(s2, 11) + 1) : sset(s2, 12, sget(s2, 12) + 1) in
  next_pos + (s3 & 0);

effect(mkdirat)
effect(fs_rw)
fn ensure_cas_dirs(st:int) -> int =
  let d = st + 32768 in
  let w0 = wr_b(wr_b(wr_b(wr_b(d, 0, 46), 1, 103), 2, 115), 3, 45) in
  let w1 = wr_b(wr_b(wr_b(wr_b(w0, 4, 99), 5, 97), 6, 99), 7, 104) in
  let w2 = wr_b(wr_b(w1, 8, 101), 9, 0) in
  let r1 = sys_mkdirat(0 - 100, w2, 493) in
  let w3 = wr_b(wr_b(wr_b(wr_b(w2, 9, 47), 10, 99), 11, 97), 12, 115) in
  let w4 = wr_b(w3, 13, 0) in
  let r2 = sys_mkdirat(0 - 100, w4, 493) in
  (r1 & 0) + (r2 & 0);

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
  let f_pf = sys_openat(0 - 100, p_out, 0, 0) in
  let _pf = f_pf >= 0 ? sys_close(f_pf) : prebuild_cas_cli(st, put_lit_pf_s1_ok(st + 32896), put_lit_pf_s2(st + 32960), p_out) in
  let p_tsv = put_lit_prebuild_tsv(st + 32800) in
  let fd = sys_openat(0 - 100, p_tsv, 0, 0) in
  fd < 0 ? (0 + (_pf & 0)) :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (0 + (cl & 0) + (_pf & 0)) :
  let p_prof = put_lit_default_prof(st + 33024) in
  let s0 = sset(sset(sset(sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = sset(sset(sset(s0, 14, n), 31, p_prof), 32, 7) in
  let lp = iterate(tsv_line_step, 4096, 0, s1) in
  (lp & 0) + (cl & 0) + (_pf & 0);

effect(openat, read, close, write, mkdirat, fork, execve, wait4, exit_group)
effect(fs_ro, fs_rw, proc, mmap)
fn run_tsv_cli(st:int, path:int, prof_ptr:int) -> int =
  let pl = prof_ptr == 0 ? 0 : bslice_cstr_len(prof_ptr, 64) in
  (prof_ptr != 0 && (pl <= 0 || pl >= 64)) ? 2 :
  let _mk = ensure_cas_dirs(st) in
  let _pb = run_prebuild_if_present(st) in
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 2 :
  let buf = st + 131072 in
  let n = sys_read(fd, buf, 900000) in
  let cl = sys_close(fd) in
  (n <= 0 || n >= 900000) ? (2 + (cl & 0)) :
  let s0 = sset(sset(sset(sset(st, 10, 0), 11, 0), 12, 0), 13, 0) in
  let s1 = sset(sset(sset(s0, 14, n), 31, prof_ptr), 32, pl) in
  let lp = iterate(tsv_line_step, 4096, 0, s1) in
  let tot = sget(s1 + (lp & 0), 10) in
  let okc = sget(s1, 11) in
  let flc = sget(s1, 12) in
  let skc = sget(s1, 13) in
  let o0 = ob_put4(sset(s1, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 84) in
  let o2 = ob_put4(o1, 83, 86, 32, 116) in
  let o3 = ob_put_int(ob_put(ob_put(ob_put(o2, 111), 116), 61), tot) in
  let o4 = ob_put_int(ob_put4(o3, 32, 111, 107, 61), okc) in
  let o5 = ob_put_int(ob_put4(o4, 32, 102, 108, 61), flc) in
  let o6 = ob_put(ob_put_int(ob_put4(o5, 32, 115, 107, 61), skc), 10) in
  let fl = ob_flush(o6) in
  (tot == 0 ? 2 : (flc == 0 ? 0 : 1)) + (fl & 0) + (cl & 0);

// V3: Pure-GS CAS prebuild & verify helpers (zero sh -c, FD_DELTA=0)
fn is_elf_magic(p:int) -> int =
  (ub(p, 0) == 127 && ub(p, 1) == 69 && ub(p, 2) == 76 && ub(p, 3) == 70) ? 1 : 0;

fn copy_cstr_step(pos:int, i:int, st:int) -> int =
  let done = sget(st, 22) in
  done != 0 ? pos :
  let srcp = sget(st, 23) in
  let c = ub(srcp, i) in
  c == 0 ? (let u = sset(st, 22, 1) in pos + (u & 0)) :
  pos >= 480 ? (let u = sset(st, 22, 1) in pos + (u & 0)) :
  let w = wr_b(st + 2048, pos, c) in
  (pos + 1) + (w & 0);

fn build_tmp_src_path(st:int, out_elf:int) -> int =
  let s0 = sset(sset(st, 22, 0), 23, out_elf) in
  let endp = iterate(copy_cstr_step, 480, 0, s0) in
  let p = st + 2048 in
  let p0 = wr_b(p, endp, 46) in
  let p1 = wr_b(p0, endp + 1, 115) in
  let p2 = wr_b(p1, endp + 2, 114) in
  let p3 = wr_b(p2, endp + 3, 99) in
  let p4 = wr_b(p3, endp + 4, 46) in
  let p5 = wr_b(p4, endp + 5, 103) in
  let p6 = wr_b(p5, endp + 6, 115) in
  let p7 = wr_b(p6, endp + 7, 0) in
  st + 2048 + (p7 & 0);

fn init_gs_seed_strs(st:int) -> int =
  let p = st + 2560 in
  // "/usr/local/bin/gs-seed" (22 bytes + NUL)
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 0, 47), 1, 117), 2, 115), 3, 114), 4, 47), 5, 108) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 6, 111), 7, 99), 8, 97), 9, 108), 10, 47), 11, 98) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(p, 12, 105), 13, 110), 14, 47), 15, 103), 16, 115), 17, 45) in
  let p = wr_b(wr_b(wr_b(wr_b(wr_b(p, 18, 115), 19, 101), 20, 101), 21, 100), 22, 0) in
  // "--det-compile" at +40
  let q = st + 2600 in
  let q = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(q, 0, 45), 1, 45), 2, 100), 3, 101), 4, 116), 5, 45) in
  let q = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(q, 6, 99), 7, 111), 8, 109), 9, 112), 10, 105), 11, 108) in
  let q = wr_b(wr_b(q, 12, 101), 13, 0) in
  // "--cli" at +64
  let r0 = st + 2624 in
  let r0 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(r0, 0, 45), 1, 45), 2, 99), 3, 108), 4, 105), 5, 0) in
  // "--regions" at +80
  let r1 = st + 2640 in
  let r1 = wr_b(wr_b(wr_b(wr_b(wr_b(r1, 0, 45), 1, 45), 2, 114), 3, 101), 4, 103) in
  let r1 = wr_b(wr_b(wr_b(wr_b(wr_b(r1, 5, 105), 6, 111), 7, 110), 8, 115), 9, 0) in
  // "0" at +96
  let r2 = wr_b(wr_b(st + 2656, 0, 48), 1, 0) in
  // "--scalars" at +112
  let r3 = st + 2672 in
  let r3 = wr_b(wr_b(wr_b(wr_b(wr_b(r3, 0, 45), 1, 45), 2, 115), 3, 99), 4, 97) in
  let r3 = wr_b(wr_b(wr_b(wr_b(wr_b(r3, 5, 108), 6, 97), 7, 114), 8, 115), 9, 0) in
  // "0" at +128
  let r4 = wr_b(wr_b(st + 2688, 0, 48), 1, 0) in
  st + (p & 0) + (q & 0) + (r0 & 0) + (r1 & 0) + (r2 & 0) + (r3 & 0) + (r4 & 0);

effect(openat, read, close)
effect(fs_ro, fs_rw, proc, mmap)
fn verify_cas_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, st + 2800, 64) in
  let cl = sys_close(fd) in
  ((n >= 4 && is_elf_magic(st + 2800) == 1) ? 1 : 0) + (cl & 0);

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc, mmap)
fn emit_cas_status(st:int, ok:int, val:int) -> int =
  let o0 = ob_put4(sset(st, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 67) in
  let o2 = ob_put4(o1, 65, 83, 32, ok == 1 ? 111 : 102) in
  let o3 = ok == 1 ? ob_put(ob_put(o2, 107), 32) : ob_put4(o2, 97, 105, 108, 32) in
  let o4 = ob_put_int(ob_put4(o3, 118, 97, 108, 61), val) in
  let o5 = ob_put(o4, 10) in
  ob_flush(o5);

effect(openat, read, close, write)
effect(fs_ro, fs_rw, proc, mmap)
fn verify_cas_cli(st:int, path:int) -> int =
  let ok = verify_cas_file(st, path) in
  let fl = emit_cas_status(st, ok, ok) in
  (ok == 1 ? 0 : 1) + (fl & 0);

effect(openat, read, write, close, fork, execve, wait4, exit_group)
effect(fs_ro, fs_rw, proc, mmap)
fn prebuild_cas_cli(st:int, s1:int, s2:int, out_elf:int) -> int =
  let f1 = sys_openat(0 - 100, s1, 0, 0) in
  f1 < 0 ? (let fl = emit_cas_status(st, 0, 11) in 2 + (fl & 0)) :
  let buf = st + 131072 in
  let n1 = sys_read(f1, buf, 400000) in
  let c1 = sys_close(f1) in
  (n1 <= 0 || n1 >= 400000) ? (let fl = emit_cas_status(st, 0, 12) in 2 + (c1 & 0) + (fl & 0)) :
  let f2 = sys_openat(0 - 100, s2, 0, 0) in
  f2 < 0 ? (let fl = emit_cas_status(st, 0, 13) in 2 + (fl & 0)) :
  let n2 = sys_read(f2, buf + n1, 400000) in
  let c2 = sys_close(f2) in
  (n2 <= 0 || n2 >= 400000) ? (let fl = emit_cas_status(st, 0, 14) in 2 + (c2 & 0) + (fl & 0)) :
  let tot = n1 + n2 in
  let tmp_src = build_tmp_src_path(st, out_elf) in
  let fw = sys_openat(0 - 100, tmp_src, 577, 420) in
  fw < 0 ? (let fl = emit_cas_status(st, 0, 15) in 2 + (fl & 0)) :
  let nw = sys_write(fw, buf, tot) in
  let cw = sys_close(fw) in
  nw != tot ? (let fl = emit_cas_status(st, 0, 16) in 2 + (cw & 0) + (fl & 0)) :
  let st1 = init_gs_seed_strs(st) in
  let a0 = bslice_put_u64_le_ret(st1, 16384, st1 + 2560) in
  let a1 = bslice_put_u64_le_ret(a0, 16392, st1 + 2600) in
  let a2 = bslice_put_u64_le_ret(a1, 16400, tmp_src) in
  let a3 = bslice_put_u64_le_ret(a2, 16408, out_elf) in
  let a4 = bslice_put_u64_le_ret(a3, 16416, st1 + 2624) in
  let a5 = bslice_put_u64_le_ret(a4, 16424, st1 + 2640) in
  let a6 = bslice_put_u64_le_ret(a5, 16432, st1 + 2656) in
  let a7 = bslice_put_u64_le_ret(a6, 16440, st1 + 2672) in
  let a8 = bslice_put_u64_le_ret(a7, 16448, st1 + 2688) in
  let a9 = bslice_put_u64_le_ret(a8, 16456, 0) in
  let rc = run_direct_argv(a9, st1 + 2560, a9 + 16384) in
  rc != 0 ? (let fl = emit_cas_status(st1, 0, rc) in 1 + (fl & 0)) :
  let ok = verify_cas_file(st1, out_elf) in
  let fl = emit_cas_status(st1, ok, tot) in
  (ok == 1 ? 0 : 1) + (fl & 0);

fn is_prebuild_cas_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 114 && ub(p, 4) == 101) ? 1 : 0;

fn is_verify_cas_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 118 && ub(p, 3) == 101 && ub(p, 4) == 114) ? 1 : 0;

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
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

effect(pipe2, fork, dup2, close, read, execve, wait4, exit_group, mmap)
fn verify_arg_step(acc:int, idx:int, st:int) -> int =
  let bin = cli_argv_ptr(idx + 2) in
  let u = verify_bin_2run(st, bin) in acc + (u & 0);


effect(write)
effect(fs_ro, fs_rw, proc, mmap)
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
  let m0 = wr_b(wr_b(wr_b(wr_b(b + 16, 0, 47), 1, 97), 2, 98), 3, 0) in
  let s8 = st_check(s7, has_shell_meta(m0, 8) == 0 ? 1 : 0) in
  let m1 = wr_b(m0, 2, 38) in
  let s9 = st_check(s8, has_shell_meta(m1, 8) == 1 ? 1 : 0) in
  let m2 = wr_b(m0, 2, 36) in
  let s10 = st_check(s9, has_shell_meta(m2, 8) == 1 ? 1 : 0) in
  let m3 = wr_b(wr_b(wr_b(b + 32, 0, 115), 1, 104), 2, 0) in
  let s11 = st_check(s10, is_sh_tok_cstr(m3) == 1 ? 1 : 0) in
  let e0 = wr_b(wr_b(wr_b(wr_b(b + 48, 0, 127), 1, 69), 2, 76), 3, 70) in
  let s12 = st_check(s11, is_elf_magic(e0) == 1 ? 1 : 0) in
  let e1 = wr_b(e0, 0, 65) in
  let s13 = st_check(s12, is_elf_magic(e1) == 0 ? 1 : 0) in
  let tb = s13 + 131072 in
  let tb = wr_b(wr_b(wr_b(tb, 0, 50), 1, 53), 2, 53) in
  let s14 = st_check(s13, tsv_parse_u8(s13, tb, 3) == 255 ? 1 : 0) in
  let tb2 = wr_b(tb, 2, 54) in
  let s15 = st_check(s14, tsv_parse_u8(s14, tb2, 3) == (0 - 1) ? 1 : 0) in
  let tb3 = wr_b(wr_b(wr_b(b + 64, 0, 97), 1, 108), 2, 108) in
  let s16 = st_check(s15, is_all_prof(tb3, 3) == 1 ? 1 : 0) in
  let tb4 = wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(wr_b(b + 80, 0, 100), 1, 101), 2, 102), 3, 97), 4, 117), 5, 108), 6, 116) in
  let s17 = st_check(s16, is_default_prof_tok(tb4, 7) == 1 ? 1 : 0) in
  let pass = sget(s17, 7) in
  let fail = sget(s17, 8) in
  let o0 = ob_put4(sset(s17, 0, 0), 71, 83, 95, 82) in
  let o1 = ob_put4(o0, 85, 78, 95, 84) in
  let o2 = ob_put4(o1, 69, 83, 84, 32) in
  let o3 = ob_put(ob_put_int(o2, pass), 47) in
  let o4 = ob_put(ob_put_int(o3, pass + fail), 10) in
  let fl = ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);


fn is_direct_exec_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 114) ? 1 : 0;

fn is_run_tsv_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 114 && ub(p, 3) == 117 &&
   ub(p, 4) == 110 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 115 &&
   ub(p, 8) == 118 && ub(p, 9) == 0) ? 1 : 0;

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
