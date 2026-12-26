import "tools/gs-runner/gs_runner_ob_common.gs";

import "std/slice.gs"

// tools/gs-hygiene/gs_hygiene.gs — Pure-GS Zero-Libc Canonical Hygiene & Budget Enforcer
// Migrated rd32/rd64/wr32/wr64 onto std/slice.gs (--dep std/slice.gs).
// Usage:
//   gs_hygiene --selftest
//   gs_hygiene audit-tmp <dir> <max_gs_entries>
//   gs_hygiene audit-tree <max_elf> <max_py> <max_c> <max_mjs>   (reads newline-delimited repo paths from stdin)
// Enforces zero-clutter canon: elf_outside_bootstrap==0, junk==0, budgets for elf/py/c/mjs, and /tmp/gs-* ceiling.

fn w34_rob_sset(st:int, slot:int, v:int) -> int = (st + (bslice_put_u64_le(st, slot * 8, v) & 0));

// Slots:
// 0: out_pos, 1: rev_cnt, 2: fd, 3: done, 4: total_entries, 5: gs_tmp_cnt
// 6: c_gs, 7: c_elf, 8: c_elf_out, 9: c_c, 10: c_py, 11: c_mjs, 12: c_sh, 13: c_md, 14: c_junk
// 15: line_start, 16: d_pos, 17: d_len, 18: st_pass, 19: st_fail

fn reset_counts(st:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 4, 0), 5, 0), 6, 0), 7, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 8, 0), 9, 0), 10, 0), 11, 0) in
  w34_rob_sset(w34_rob_sset(w34_rob_sset(w34_rob_sset(s1, 12, 0), 13, 0), 14, 0), 15, 0);

// Suffix & prefix matchers on buffer [p + off .. p + off + len)
fn has_prefix_bootstrap(p:int, off:int, len:int) -> int =
  (len >= 10 &&
   ub(p, off + 0) == 98  && ub(p, off + 1) == 111 && ub(p, off + 2) == 111 &&
   ub(p, off + 3) == 116 && ub(p, off + 4) == 115 && ub(p, off + 5) == 116 &&
   ub(p, off + 6) == 114 && ub(p, off + 7) == 97  && ub(p, off + 8) == 112 &&
   ub(p, off + 9) == 47) ? 1 : 0;

fn end2(p:int, e:int, a:int, b:int) -> int = (e >= 2 && ub(p, e - 2) == a && ub(p, e - 1) == b) ? 1 : 0;

fn end3(p:int, e:int, a:int, b:int, c:int) -> int = (e >= 3 && ub(p, e - 3) == a && ub(p, e - 2) == b && ub(p, e - 1) == c) ? 1 : 0;

fn end4(p:int, e:int, a:int, b:int, c:int, d:int) -> int = (e >= 4 && ub(p, e - 4) == a && ub(p, e - 3) == b && ub(p, e - 2) == c && ub(p, e - 1) == d) ? 1 : 0;

// Detect ".bak" or ".mcpbackup" or ".orig" anywhere in path
fn is_junk_at(p:int, i:int, end_p:int) -> int =
  let rem = end_p - i in
  (rem >= 4 && ub(p, i) == 46 && ub(p, i + 1) == 98 && ub(p, i + 2) == 97 && ub(p, i + 3) == 107) ? 1 : // .bak
  (rem >= 5 && ub(p, i) == 46 && ub(p, i + 1) == 111 && ub(p, i + 2) == 114 && ub(p, i + 3) == 105 && ub(p, i + 4) == 103) ? 1 : // .orig
  (rem >= 10 && ub(p, i) == 46 && ub(p, i + 1) == 109 && ub(p, i + 2) == 99 && ub(p, i + 3) == 112 &&
   ub(p, i + 4) == 98 && ub(p, i + 5) == 97 && ub(p, i + 6) == 99 && ub(p, i + 7) == 107 &&
   ub(p, i + 8) == 117 && ub(p, i + 9) == 112) ? 1 : 0; // .mcpbackup

fn junk_scan_step(acc:int, i:int, st:int) -> int =
  acc == 1 ? 1 :
  let base = w24_rob_sget(st, 15) in
  let end_p = w24_rob_sget(st, 16) in
  is_junk_at(st + 4096, base + i, end_p);

fn classify_path(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let buf = st + 4096 in
  let e = off + len in
  let s0 = w34_rob_sset(w34_rob_sset(st, 15, off), 16, e) in
  let j = iterate(junk_scan_step, len, 0, s0) in
  let s1 = j == 1 ? w34_rob_sset(s0, 14, w24_rob_sget(s0, 14) + 1) : s0 in
  let s2 = end3(buf, e, 46, 103, 115) == 1 ? w34_rob_sset(s1, 6, w24_rob_sget(s1, 6) + 1) : s1 in // .gs
  let s3 = end4(buf, e, 46, 101, 108, 102) == 1 ? (
    let t = w34_rob_sset(s2, 7, w24_rob_sget(s2, 7) + 1) in
    has_prefix_bootstrap(buf, off, len) == 1 ? t : w34_rob_sset(t, 8, w24_rob_sget(t, 8) + 1)
  ) : s2 in // .elf
  let s4 = end2(buf, e, 46, 99) == 1 ? w34_rob_sset(s3, 9, w24_rob_sget(s3, 9) + 1) : s3 in // .c
  let s5 = end3(buf, e, 46, 112, 121) == 1 ? w34_rob_sset(s4, 10, w24_rob_sget(s4, 10) + 1) : s4 in // .py
  let s6 = end4(buf, e, 46, 109, 106, 115) == 1 ? w34_rob_sset(s5, 11, w24_rob_sget(s5, 11) + 1) : s5 in // .mjs
  let s7 = end3(buf, e, 46, 115, 104) == 1 ? w34_rob_sset(s6, 12, w24_rob_sget(s6, 12) + 1) : s6 in // .sh
  let s8 = end3(buf, e, 46, 109, 100) == 1 ? w34_rob_sset(s7, 13, w24_rob_sget(s7, 13) + 1) : s7 in // .md
  w34_rob_sset(s8, 4, w24_rob_sget(s8, 4) + 1);

fn w22_gs_hygiene_215938_line_scan_step(acc:int, i:int, st:int) -> int =
  let c = ub(st + 4096, i) in
  c == 10 ? (
    let lstart = acc in
    let llen = i - lstart in
    let u = classify_path(st, lstart, llen) in
    (i + 1) + (u & 0)
  ) : acc;

fn audit_tree_buf(st:int, n:int) -> int =
  let s0 = reset_counts(st) in
  let last_start = iterate(w22_gs_hygiene_215938_line_scan_step, n, 0, s0) in
  last_start < n ? classify_path(s0, last_start, n - last_start) : s0;

// Native Linux x86-64 getdents64 directory scanner (counts "gs-" prefixed entries)
// struct linux_dirent64: d_ino(8), d_off(8), d_reclen(2 @ +16), d_type(1 @ +18), d_name(@ +19)
fn w22_gs_hygiene_215938_dirent_step(acc:int, i:int, st:int) -> int =
  let pos = w24_rob_sget(st, 16) in
  let dlen = w24_rob_sget(st, 17) in
  pos >= dlen ? acc :
  let b = st + 4096 in
  let reclen = ub(b, pos + 16) | (ub(b, pos + 17) << 8) in
  reclen <= 0 ? (let u = w34_rob_sset(st, 16, dlen) in acc + (u & 0)) :
  let c0 = ub(b, pos + 19) in
  let c1 = ub(b, pos + 20) in
  let c2 = ub(b, pos + 21) in
  let is_gs = (c0 == 103 && c1 == 115 && c2 == 45) ? 1 : 0 in // "gs-"
  let s0 = w34_rob_sset(st, 4, w24_rob_sget(st, 4) + 1) in
  let s1 = is_gs == 1 ? w34_rob_sset(s0, 5, w24_rob_sget(s0, 5) + 1) : s0 in
  let s2 = w34_rob_sset(s1, 16, pos + reclen) in
  acc + (s2 & 0);

effect(getdents64, mmap) fn getdents_loop_step(acc:int, i:int, st:int) -> int =
  w24_rob_sget(st, 3) != 0 ? acc :
  let fd = w24_rob_sget(st, 2) in
  let n = sys_getdents64(fd, st + 4096, 65536) in
  n <= 0 ? (let u = w34_rob_sset(st, 3, 1) in acc + (u & 0)) :
  let s0 = w34_rob_sset(w34_rob_sset(st, 16, 0), 17, n) in
  let lp = iterate(w22_gs_hygiene_215938_dirent_step, 4096, 0, s0) in
  acc + (lp & 0);

// Output helpers

fn w24_rob_rev_digit_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let cnt = w24_rob_sget(st, 1) in
  let u0 = wr_b(st + 1536, cnt, 48 + (acc % 10)) in
  let u1 = w34_rob_sset(st + (u0 & 0), 1, cnt + 1) in
  let next = acc / 10 in
  next == 0 ? ((0 - 1) + (u1 & 0)) : (next + (u1 & 0));

fn w24_rob_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = w24_rob_sget(st, 1) in
  let ch = ub(st + 1536, cnt - 1 - i) in
  let u = w24_rob_ob_put(st, ch) in acc + (u & 0);

fn w24_rob_ob_put_int(st:int, v:int) -> int =
  let s0 = v < 0 ? w24_rob_ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = w34_rob_sset(s0, 1, 0) in
  let r0 = iterate(w24_rob_rev_digit_step, 22, av, s1) in
  let cnt = w24_rob_sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(w24_rob_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(write, mmap)

// Selftest
fn ghyg_buf_put4(buf:int, off:int, a:int, b:int, c:int, d:int) -> int =
  let p0 = wr_b(buf, off, a) in
  let p1 = wr_b(p0, off + 1, b) in
  let p2 = wr_b(p1, off + 2, c) in
  let p3 = wr_b(p2, off + 3, d) in off + 4 + (p3 & 0);

fn w24_rob_st_check(st:int, cond:int) -> int = cond == 1 ? w34_rob_sset(st, 18, w24_rob_sget(st, 18) + 1) : w34_rob_sset(st, 19, w24_rob_sget(st, 19) + 1);

effect(write)
effect(fs_ro, fs_rw, mmap) fn run_selftest(st:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(st, 18, 0), 19, 0) in
  let b = s0 + 4096 in
  // Build sample tree list:
  // "bootstrap/a.elf\nx.elf\na.gs\nb.py\nc.c\nd.mjs\ne.sh\nf.md\ng.bak\nh.mcpbackup.1\n"
  let o = ghyg_buf_put4(b, 0, 98, 111, 111, 116) in     // boot
  let o = ghyg_buf_put4(b, o, 115, 116, 114, 97) in     // stra
  let o = ghyg_buf_put4(b, o, 112, 47, 97, 46) in       // p/a.
  let o = ghyg_buf_put4(b, o, 101, 108, 102, 10) in     // elf\n
  let o = ghyg_buf_put4(b, o, 120, 46, 101, 108) in     // x.el
  let o = ghyg_buf_put4(b, o, 102, 10, 97, 46) in       // f\na.
  let o = ghyg_buf_put4(b, o, 103, 115, 10, 98) in      // gs\nb
  let o = ghyg_buf_put4(b, o, 46, 112, 121, 10) in      // .py\n
  let o = ghyg_buf_put4(b, o, 99, 46, 99, 10) in        // c.c\n
  let o = ghyg_buf_put4(b, o, 100, 46, 109, 106) in     // d.mj
  let o = ghyg_buf_put4(b, o, 115, 10, 101, 46) in      // s\ne.
  let o = ghyg_buf_put4(b, o, 115, 104, 10, 102) in     // sh\nf
  let o = ghyg_buf_put4(b, o, 46, 109, 100, 10) in      // .md\n
  let o = ghyg_buf_put4(b, o, 103, 46, 98, 97) in       // g.ba
  let o = ghyg_buf_put4(b, o, 107, 10, 104, 46) in      // k\nh.
  let o = ghyg_buf_put4(b, o, 109, 99, 112, 98) in      // mcpb
  let o = ghyg_buf_put4(b, o, 97, 99, 107, 117) in      // acku
  let o = ghyg_buf_put4(b, o, 112, 46, 49, 10) in       // p.1\n
  let s1 = audit_tree_buf(s0, o) in
  let s2 = w24_rob_st_check(s1, w24_rob_sget(s1, 4) == 10 ? 1 : 0) in
  let s3 = w24_rob_st_check(s2, w24_rob_sget(s2, 6) == 1 ? 1 : 0) in
  let s4 = w24_rob_st_check(s3, w24_rob_sget(s3, 7) == 2 ? 1 : 0) in
  let s5 = w24_rob_st_check(s4, w24_rob_sget(s4, 8) == 1 ? 1 : 0) in
  let s6 = w24_rob_st_check(s5, w24_rob_sget(s5, 9) == 1 ? 1 : 0) in
  let s7 = w24_rob_st_check(s6, w24_rob_sget(s6, 10) == 1 ? 1 : 0) in
  let s8 = w24_rob_st_check(s7, w24_rob_sget(s7, 11) == 1 ? 1 : 0) in
  let s9 = w24_rob_st_check(s8, w24_rob_sget(s8, 12) == 1 ? 1 : 0) in
  let s10 = w24_rob_st_check(s9, w24_rob_sget(s9, 13) == 1 ? 1 : 0) in
  let s11 = w24_rob_st_check(s10, w24_rob_sget(s10, 14) == 2 ? 1 : 0) in
  let pass = w24_rob_sget(s11, 18) in
  let fail = w24_rob_sget(s11, 19) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s11, 0, 0), 71, 83, 95, 72) in // GS_H
  let o1 = w24_rob_ob_put4(o0, 89, 71, 95, 84) in              // YG_T
  let o2 = w24_rob_ob_put4(o1, 69, 83, 84, 32) in              // "EST "
  let o3 = w24_rob_ob_put(w24_rob_ob_put_int(o2, pass), 47) in
  let o4 = w24_rob_ob_put(w24_rob_ob_put_int(o3, pass + fail), 10) in
  let fl = w24_rob_ob_flush(o4) in
  (fail == 0 ? 0 : 1) + (fl & 0);

effect(read, mmap) fn read_stdin_step(acc:int, i:int, st:int) -> int =
  w24_rob_sget(st, 3) != 0 ? acc :
  acc >= 4190208 ? (let u = w34_rob_sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 4190208 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(0, st + 4096 + acc, chunk) in
  n <= 0 ? (let u = w34_rob_sset(st, 3, 1) in acc + (u & 0)) : acc + n;

fn w24_rob_is_selftest_arg(p:int) -> int = 
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;

// Exact null-terminated CLI subcommand matches.
fn is_audit_tmp(p:int) -> int = 
  (ub(p, 0) == 97 && ub(p, 1) == 117 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 109 && ub(p, 8) == 112 && ub(p, 9) == 0) ? 1 : 0;

fn is_audit_tree(p:int) -> int = 
  (ub(p, 0) == 97 && ub(p, 1) == 117 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 114 && ub(p, 8) == 101 && ub(p, 9) == 101 && ub(p, 10) == 0) ? 1 : 0;

fn w34_rob_is_all_prof(p:int, n:int) -> int = 0;

effect(openat, read, getdents64, close, write, mmap, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(4194304) in
  st < 0 ? sys_exit(201) :
  let a1 = cli_argv_ptr(1) in
  w24_rob_is_selftest_arg(a1) == 1 ? (
    let rc = run_selftest(st) in
    sys_exit(rc)
  ) :
  is_audit_tmp(a1) == 1 ? (
    argc < 4 ? sys_exit(201) :
    let dirp = cli_argv_ptr(2) in
    let max_gs = w24_rob_parse_uint(cli_argv_ptr(3)) in
    // O_RDONLY | O_DIRECTORY | O_CLOEXEC = 65536 | 524288 = 589824
    let fd = sys_openat(0 - 100, dirp, 589824, 0) in
    fd < 0 ? sys_exit(201) :
    let s0 = w34_rob_sset(w34_rob_sset(reset_counts(st), 2, fd), 3, 0) in
    let lp = iterate(getdents_loop_step, 512, 0, s0) in
    let cl = sys_close(fd + (lp & 0)) in
    let gs_cnt = w24_rob_sget(s0 + (cl & 0), 5) in
    let ok = gs_cnt <= max_gs ? 1 : 0 in
    let o0 = w24_rob_ob_put4(w34_rob_sset(s0, 0, 0), 71, 83, 95, 72) in // GS_H
    let o1 = w24_rob_ob_put4(o0, 89, 71, 95, ok == 1 ? 79 : 70) in // YG_O / YG_F
    let o2 = ok == 1 ? w24_rob_ob_put(o1, 75) : w24_rob_ob_put4(o1, 65, 73, 76, 32) in
    let o3 = w24_rob_ob_put_int(w24_rob_ob_put4(o2, 32, 116, 111, 61), w24_rob_sget(s0, 4)) in // " to="
    let o4 = w24_rob_ob_put_int(w24_rob_ob_put4(o3, 32, 103, 115, 61), gs_cnt) in      // " gs="
    let o5 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o4, 32, 109, 120, 61), max_gs), 10) in // " mx="
    let fl = w24_rob_ob_flush(o5) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) :
  is_audit_tree(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let mx_elf = w24_rob_parse_uint(cli_argv_ptr(2)) in
    let mx_py = w24_rob_parse_uint(cli_argv_ptr(3)) in
    let mx_c = w24_rob_parse_uint(cli_argv_ptr(4)) in
    let mx_mjs = w24_rob_parse_uint(cli_argv_ptr(5)) in
    let mx_sh = argc >= 7 ? w24_rob_parse_uint(cli_argv_ptr(6)) : 999999 in
    let mx_md = argc >= 8 ? w24_rob_parse_uint(cli_argv_ptr(7)) : 999999 in
    let s0 = w34_rob_sset(reset_counts(st), 3, 0) in
    let n = iterate(read_stdin_step, 1024, 0, s0) in
    let s1 = audit_tree_buf(s0, n) in
    let ok = (w24_rob_sget(s1, 8) == 0 && w24_rob_sget(s1, 14) == 0 &&
              w24_rob_sget(s1, 7) <= mx_elf && w24_rob_sget(s1, 10) <= mx_py &&
              w24_rob_sget(s1, 9) <= mx_c && w24_rob_sget(s1, 11) <= mx_mjs &&
              w24_rob_sget(s1, 12) <= mx_sh && w24_rob_sget(s1, 13) <= mx_md) ? 1 : 0 in
    let o0 = w24_rob_ob_put4(w34_rob_sset(s1, 0, 0), 71, 83, 95, 72) in
    let o1 = w24_rob_ob_put4(o0, 89, 71, 95, ok == 1 ? 79 : 70) in
    let o2 = ok == 1 ? w24_rob_ob_put(o1, 75) : w24_rob_ob_put4(o1, 65, 73, 76, 32) in
    let o3 = w24_rob_ob_put_int(w24_rob_ob_put4(o2, 32, 103, 115, 61), w24_rob_sget(s1, 6)) in
    let o4 = w24_rob_ob_put_int(w24_rob_ob_put4(o3, 32, 101, 102, 61), w24_rob_sget(s1, 7)) in
    let o5 = w24_rob_ob_put_int(w24_rob_ob_put4(o4, 32, 101, 111, 61), w24_rob_sget(s1, 8)) in
    let o6 = w24_rob_ob_put_int(w24_rob_ob_put4(o5, 32, 99, 99, 61), w24_rob_sget(s1, 9)) in
    let o7 = w24_rob_ob_put_int(w24_rob_ob_put4(o6, 32, 112, 121, 61), w24_rob_sget(s1, 10)) in
    let o8 = w24_rob_ob_put_int(w24_rob_ob_put4(o7, 32, 109, 106, 61), w24_rob_sget(s1, 11)) in
    let o9 = w24_rob_ob_put_int(w24_rob_ob_put4(o8, 32, 115, 104, 61), w24_rob_sget(s1, 12)) in
    let o10 = w24_rob_ob_put_int(w24_rob_ob_put4(o9, 32, 109, 100, 61), w24_rob_sget(s1, 13)) in
    let o11 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o10, 32, 106, 107, 61), w24_rob_sget(s1, 14)), 10) in
    let fl = w24_rob_ob_flush(o11) in
    sys_exit((ok == 1 ? 0 : 1) + (fl & 0))
  ) : sys_exit(201);
