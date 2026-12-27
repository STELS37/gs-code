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
/// Write cond byte at st slot 18/19 check helper and return cond.
fn ghyg_st_check(st:int, cond:int) -> int =
  cond == 1 ? w34_rob_sset(st, 18, w24_rob_sget(st, 18) + 1) : w34_rob_sset(st, 19, w24_rob_sget(st, 19) + 1);

/// Convert ASCII uppercase byte to lowercase.
fn ghyg_to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

/// Return 1 if byte is ASCII word char [A-Za-z0-9_].
fn ghyg_is_word(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Advance past leading "./" path prefix.
fn ghyg_skip_dotslash(p:int) -> int =
  (ub(p, 0) == 46 && ub(p, 1) == 47) ? (p + 2) : p;

/// Return 1 if NUL-terminated path ends with ".gs".
fn ghyg_ends_gs(p:int) -> int =
  let n = bslice_cstr_len(p, 4096) in
  end3(p, n, 46, 103, 115);

/// Return 1 if byte is ASCII horizontal whitespace.
fn ghyg_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Return 1 if byte before position is word boundary.
fn ghyg_wb_before(buf:int, i:int) -> int =
  i <= 0 ? 1 : (ghyg_is_word(ub(buf, i - 1)) == 0 ? 1 : 0);

/// Return 1 if byte after token end is word boundary.
fn ghyg_wb_after(buf:int, pos:int, n:int) -> int =
  pos >= n ? 1 : (ghyg_is_word(ub(buf, pos)) == 0 ? 1 : 0);

/// Case-insensitive 3-byte word match helper.
fn ghyg_m3_ci(buf:int, i:int, n:int, a:int, b:int, c:int) -> int =
  (i + 3 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 3, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c) ? 1 : 0;

/// Case-insensitive 4-byte word match helper.
fn ghyg_m4_ci(buf:int, i:int, n:int, a:int, b:int, c:int, d:int) -> int =
  (i + 4 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 4, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c && ghyg_to_lower(ub(buf, i + 3)) == d) ? 1 : 0;

/// Case-insensitive 5-byte word match helper.
fn ghyg_m5_ci(buf:int, i:int, n:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (i + 5 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 5, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c && ghyg_to_lower(ub(buf, i + 3)) == d &&
   ghyg_to_lower(ub(buf, i + 4)) == e) ? 1 : 0;

/// Case-insensitive 6-byte word match helper.
fn ghyg_m6_ci(buf:int, i:int, n:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (i + 6 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 6, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c && ghyg_to_lower(ub(buf, i + 3)) == d &&
   ghyg_to_lower(ub(buf, i + 4)) == e && ghyg_to_lower(ub(buf, i + 5)) == f) ? 1 : 0;

/// Case-insensitive 7-byte word match helper.
fn ghyg_m7_ci(buf:int, i:int, n:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (i + 7 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 7, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c && ghyg_to_lower(ub(buf, i + 3)) == d &&
   ghyg_to_lower(ub(buf, i + 4)) == e && ghyg_to_lower(ub(buf, i + 5)) == f &&
   ghyg_to_lower(ub(buf, i + 6)) == g) ? 1 : 0;

/// Case-insensitive 9-byte word match helper.
fn ghyg_m9_ci(buf:int, i:int, n:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int) -> int =
  (i + 9 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 9, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c && ghyg_to_lower(ub(buf, i + 3)) == d &&
   ghyg_to_lower(ub(buf, i + 4)) == e && ghyg_to_lower(ub(buf, i + 5)) == f &&
   ghyg_to_lower(ub(buf, i + 6)) == g && ghyg_to_lower(ub(buf, i + 7)) == h &&
   ghyg_to_lower(ub(buf, i + 8)) == k) ? 1 : 0;

/// Case-insensitive 10-byte word match helper.
fn ghyg_m10_ci(buf:int, i:int, n:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, k:int, m:int) -> int =
  (i + 10 <= n && ghyg_wb_before(buf, i) == 1 && ghyg_wb_after(buf, i + 10, n) == 1 &&
   ghyg_to_lower(ub(buf, i)) == a && ghyg_to_lower(ub(buf, i + 1)) == b &&
   ghyg_to_lower(ub(buf, i + 2)) == c && ghyg_to_lower(ub(buf, i + 3)) == d &&
   ghyg_to_lower(ub(buf, i + 4)) == e && ghyg_to_lower(ub(buf, i + 5)) == f &&
   ghyg_to_lower(ub(buf, i + 6)) == g && ghyg_to_lower(ub(buf, i + 7)) == h &&
   ghyg_to_lower(ub(buf, i + 8)) == k && ghyg_to_lower(ub(buf, i + 9)) == m) ? 1 : 0;

/// Detect forbidden classic asymmetric crypto token at offset.
fn ghyg_pqc_tok_at(buf:int, i:int, n:int) -> int =
  ghyg_m3_ci(buf, i, n, 114, 115, 97) == 1 ? 1 :
  ghyg_m4_ci(buf, i, n, 101, 99, 100, 104) == 1 ? 1 :
  ghyg_m5_ci(buf, i, n, 101, 99, 100, 115, 97) == 1 ? 1 :
  ghyg_m5_ci(buf, i, n, 101, 100, 100, 115, 97) == 1 ? 1 :
  ghyg_m6_ci(buf, i, n, 120, 50, 53, 53, 49, 57) == 1 ? 1 :
  ghyg_m7_ci(buf, i, n, 101, 100, 50, 53, 53, 49, 57) == 1 ? 1 :
  ghyg_m9_ci(buf, i, n, 115, 101, 99, 112, 50, 53, 54, 107, 49) == 1 ? 1 :
  ghyg_m9_ci(buf, i, n, 115, 101, 99, 112, 50, 53, 54, 114, 49) == 1 ? 1 :
  ghyg_m10_ci(buf, i, n, 99, 117, 114, 118, 101, 50, 53, 53, 49, 57) == 1 ? 1 :
  ghyg_m10_ci(buf, i, n, 112, 114, 105, 109, 101, 50, 53, 54, 118, 49) == 1 ? 1 : 0;

/// Iterate step scanning buffer for non-PQC crypto tokens.
fn ghyg_pqc_step(acc:int, i:int, st:int) -> int =
  let buf = st + 4096 in
  let n = w24_rob_sget(st, 23) in
  let c = ub(buf, i) in
  c == 10 ? (let u = w34_rob_sset(st, 21, 0) in acc + (u & 0)) :
  let lstate = w24_rob_sget(st, 21) in
  lstate == 2 ? acc :
  (lstate == 0 && w24_rob_sget(st, 22) == 1) ? (
    ghyg_is_ws(c) == 1 ? acc :
    (c == 47 && i + 1 < n && ub(buf, i + 1) == 47) ? (let u = w34_rob_sset(st, 21, 2) in acc + (u & 0)) :
    (let u = w34_rob_sset(st, 21, 1) in
     (ghyg_pqc_tok_at(buf, i, n) == 1 ? (acc + 1) : acc) + (u & 0))
  ) :
  (let u = w34_rob_sset(st, 21, 1) in
   (ghyg_pqc_tok_at(buf, i, n) == 1 ? (acc + 1) : acc) + (u & 0));

/// Scan file buffer for non-PQC classic asymmetric tokens.
fn ghyg_pqc_scan_buf(st:int, n:int, is_gs:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 21, 0), 22, is_gs), 23, n) in
  iterate(ghyg_pqc_step, n, 0, s0);

/// Match literal "sys_openat(" prefix at offset.
fn ghyg_eq_sys_openat(buf:int, i:int, n:int) -> int =
  (i + 11 <= n &&
   ub(buf, i) == 115 && ub(buf, i + 1) == 121 && ub(buf, i + 2) == 115 && ub(buf, i + 3) == 95 &&
   ub(buf, i + 4) == 111 && ub(buf, i + 5) == 112 && ub(buf, i + 6) == 101 && ub(buf, i + 7) == 110 &&
   ub(buf, i + 8) == 97 && ub(buf, i + 9) == 116 && ub(buf, i + 10) == 40) ? 1 : 0;

/// Return 1 if sys_openat path targets /proc/, /dev/, or /sys/.
fn ghyg_has_safe_dev(buf:int, i:int, n:int) -> int =
  (i + 6 <= n && ub(buf, i) == 47 && ub(buf, i + 1) == 112 && ub(buf, i + 2) == 114 &&
   ub(buf, i + 3) == 111 && ub(buf, i + 4) == 99 && ub(buf, i + 5) == 47) ? 1 :
  (i + 5 <= n && ub(buf, i) == 47 && ub(buf, i + 1) == 100 && ub(buf, i + 2) == 101 &&
   ub(buf, i + 3) == 118 && ub(buf, i + 4) == 47) ? 1 :
  (i + 5 <= n && ub(buf, i) == 47 && ub(buf, i + 1) == 115 && ub(buf, i + 2) == 121 &&
   ub(buf, i + 3) == 115 && ub(buf, i + 4) == 47) ? 1 : 0;

/// Parse sys_openat call arguments up to closing paren.
fn ghyg_oa_arg_step(acc:int, idx:int, st:int) -> int =
  w24_rob_sget(st, 31) != 0 ? acc :
  let buf = st + 4096 in
  let n = w24_rob_sget(st, 23) in
  let pos = acc in
  pos >= n ? (let u = w34_rob_sset(st, 31, 1) in pos + (u & 0)) :
  let ch = ub(buf, pos) in
  let d = w24_rob_sget(st, 25) in
  let aidx = w24_rob_sget(st, 26) in
  ch == 40 ? (let u = w34_rob_sset(st, 25, d + 1) in (pos + 1) + (u & 0)) :
  ch == 41 ? (
    d == 1 ? (let u = w34_rob_sset(w34_rob_sset(st, 25, 0), 31, 1) in (pos + 1) + (u & 0)) :
    (let u = w34_rob_sset(st, 25, d - 1) in (pos + 1) + (u & 0))
  ) :
  (ch == 44 && d == 1) ? (let u = w34_rob_sset(st, 26, aidx + 1) in (pos + 1) + (u & 0)) :
  aidx == 1 ? (
    let sf = ghyg_has_safe_dev(buf, pos, n) in
    let u = sf == 1 ? w34_rob_sset(st, 27, 1) : st in
    (pos + 1) + (u & 0)
  ) :
  aidx == 2 ? (
    ch == 32 ? (pos + 1) :
    (ch >= 48 && ch <= 57) ? (
      let v = w24_rob_sget(st, 28) in
      let u = w34_rob_sset(w34_rob_sset(st, 28, v * 10 + (ch - 48)), 30, 1) in
      (pos + 1) + (u & 0)
    ) :
    (let u = w34_rob_sset(st, 29, 0) in (pos + 1) + (u & 0))
  ) :
  (pos + 1);

/// Iterate step checking sys_openat calls for O_NOFOLLOW.
fn ghyg_oa_step(acc:int, i:int, st:int) -> int =
  let buf = st + 4096 in
  let n = w24_rob_sget(st, 23) in
  ghyg_eq_sys_openat(buf, i, n) == 0 ? acc :
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 25, 1), 26, 0), 27, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(w34_rob_sset(s0, 28, 0), 29, 1), 30, 0) in
  let s2 = w34_rob_sset(s1, 31, 0) in
  let e = iterate(ghyg_oa_arg_step, 512, i + 11, s2) in
  let aidx = w24_rob_sget(s2 + (e & 0), 26) in
  let valid = w24_rob_sget(s2, 29) in
  let seen = w24_rob_sget(s2, 30) in
  let fl = w24_rob_sget(s2, 28) in
  let safe_p = w24_rob_sget(s2, 27) in
  (aidx >= 2 && valid == 1 && seen == 1 && (fl & 131072) == 0 && (fl & 65536) == 0 && safe_p == 0) ? (acc + 1) : acc;

/// Scan .gs buffer for sys_openat missing O_NOFOLLOW/O_CLOEXEC.
fn ghyg_oa_scan_buf(st:int, n:int) -> int =
  let s0 = w34_rob_sset(st, 23, n) in
  iterate(ghyg_oa_step, n, 0, s0);

/// Return 1 if path is in openat-nofollow allowlist.
fn ghyg_oa_is_excluded(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  let n = bslice_cstr_len(p, 4096) in
  (n >= 22 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==115 && ub(p,10)==121 && ub(p,11)==109 && ub(p,12)==98 && ub(p,13)==111 && ub(p,14)==108 && ub(p,15)==45 && ub(p,16)==115 && ub(p,17)==116 && ub(p,18)==111 && ub(p,19)==114 && ub(p,20)==101 && ub(p,21)==47) ? 1 :
  (n >= 23 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==115 && ub(p,7)==108 && ub(p,8)==116 && ub(p,9)==101 && ub(p,10)==115 && ub(p,11)==104 && ub(p,12)==107 && ub(p,13)==97 && ub(p,14)==45 && ub(p,15)==103 && ub(p,16)==97 && ub(p,17)==116 && ub(p,18)==101 && ub(p,19)==119 && ub(p,20)==97 && ub(p,21)==121 && ub(p,22)==47) ? 1 :
  0;

/// Return 1 if path is under tools/slteshka-gateway/.
fn ghyg_is_slteshka_gw(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  let n = bslice_cstr_len(p, 4096) in
  (n >= 23 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 &&
   ub(p,6)==115 && ub(p,7)==108 && ub(p,8)==116 && ub(p,9)==101 && ub(p,10)==115 && ub(p,11)==104 &&
   ub(p,12)==107 && ub(p,13)==97 && ub(p,14)==45 && ub(p,15)==103 && ub(p,16)==97 && ub(p,17)==116 &&
   ub(p,18)==101 && ub(p,19)==119 && ub(p,20)==97 && ub(p,21)==121 && ub(p,22)==47) ? 1 : 0;

/// Match literal "sys_accept(" or "sys_accept4(" at offset.
fn ghyg_eq_accept(buf:int, i:int, n:int) -> int =
  (i + 11 <= n &&
   ub(buf,i)==115 && ub(buf,i+1)==121 && ub(buf,i+2)==115 && ub(buf,i+3)==95 &&
   ub(buf,i+4)==97 && ub(buf,i+5)==99 && ub(buf,i+6)==99 && ub(buf,i+7)==101 &&
   ub(buf,i+8)==112 && ub(buf,i+9)==116 && ub(buf,i+10)==40) ? 1 :
  (i + 12 <= n &&
   ub(buf,i)==115 && ub(buf,i+1)==121 && ub(buf,i+2)==115 && ub(buf,i+3)==95 &&
   ub(buf,i+4)==97 && ub(buf,i+5)==99 && ub(buf,i+6)==99 && ub(buf,i+7)==101 &&
   ub(buf,i+8)==112 && ub(buf,i+9)==116 && ub(buf,i+10)==52 && ub(buf,i+11)==40) ? 1 : 0;

/// Match literal "SO_RCVTIMEO" at offset.
fn ghyg_eq_so_rcv(buf:int, i:int, n:int) -> int =
  (i + 11 <= n &&
   ub(buf,i)==83 && ub(buf,i+1)==79 && ub(buf,i+2)==95 && ub(buf,i+3)==82 &&
   ub(buf,i+4)==67 && ub(buf,i+5)==86 && ub(buf,i+6)==84 && ub(buf,i+7)==73 &&
   ub(buf,i+8)==77 && ub(buf,i+9)==69 && ub(buf,i+10)==79) ? 1 : 0;

/// Match literal "SO_SNDTIMEO" at offset.
fn ghyg_eq_so_snd(buf:int, i:int, n:int) -> int =
  (i + 11 <= n &&
   ub(buf,i)==83 && ub(buf,i+1)==79 && ub(buf,i+2)==95 && ub(buf,i+3)==83 &&
   ub(buf,i+4)==78 && ub(buf,i+5)==68 && ub(buf,i+6)==84 && ub(buf,i+7)==73 &&
   ub(buf,i+8)==77 && ub(buf,i+9)==69 && ub(buf,i+10)==79) ? 1 : 0;

/// Match literal "ignore_sigpipe" at offset.
fn ghyg_eq_ign_sp(buf:int, i:int, n:int) -> int =
  (i + 14 <= n &&
   ub(buf,i)==105 && ub(buf,i+1)==103 && ub(buf,i+2)==110 && ub(buf,i+3)==111 &&
   ub(buf,i+4)==114 && ub(buf,i+5)==101 && ub(buf,i+6)==95 && ub(buf,i+7)==115 &&
   ub(buf,i+8)==105 && ub(buf,i+9)==103 && ub(buf,i+10)==112 && ub(buf,i+11)==105 &&
   ub(buf,i+12)==112 && ub(buf,i+13)==101) ? 1 : 0;

/// Skip ASCII whitespace bytes from cursor.
fn ghyg_skip_ws_step(acc:int, idx:int, st:int) -> int =
  let n = w24_rob_sget(st, 23) in
  acc >= n ? acc :
  let c = ub(st + 4096, acc) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : acc;

/// Match literal "sys_rt_sigaction(13" with optional ws.
fn ghyg_eq_sigact13(buf:int, i:int, n:int, st:int) -> int =
  (i + 17 <= n &&
   ub(buf,i)==115 && ub(buf,i+1)==121 && ub(buf,i+2)==115 && ub(buf,i+3)==95 &&
   ub(buf,i+4)==114 && ub(buf,i+5)==116 && ub(buf,i+6)==95 && ub(buf,i+7)==115 &&
   ub(buf,i+8)==105 && ub(buf,i+9)==103 && ub(buf,i+10)==97 && ub(buf,i+11)==99 &&
   ub(buf,i+12)==116 && ub(buf,i+13)==105 && ub(buf,i+14)==111 && ub(buf,i+15)==110 &&
   ub(buf,i+16)==40) ? (
     let p0 = iterate(ghyg_skip_ws_step, 16, i + 17, st) in
     (p0 + 2 <= n && ub(buf, p0) == 49 && ub(buf, p0 + 1) == 51 && ghyg_wb_after(buf, p0 + 2, n) == 1) ? 1 : 0
   ) : 0;

/// Match literal "setsockopt(" at offset.
fn ghyg_eq_setsockopt(buf:int, i:int, n:int) -> int =
  (i + 11 <= n &&
   ub(buf,i)==115 && ub(buf,i+1)==101 && ub(buf,i+2)==116 && ub(buf,i+3)==115 &&
   ub(buf,i+4)==111 && ub(buf,i+5)==99 && ub(buf,i+6)==107 && ub(buf,i+7)==111 &&
   ub(buf,i+8)==112 && ub(buf,i+9)==116 && ub(buf,i+10)==40) ? 1 : 0;

/// Inspect setsockopt arguments for SO_RCVTIMEO/SO_SNDTIMEO.
fn ghyg_sso_step(acc:int, idx:int, st:int) -> int =
  w24_rob_sget(st, 31) != 0 ? acc :
  let buf = st + 4096 in
  let n = w24_rob_sget(st, 23) in
  let pos = acc in
  pos >= n ? (let u = w34_rob_sset(st, 31, 1) in pos + (u & 0)) :
  let c = ub(buf, pos) in
  c == 41 ? (let u = w34_rob_sset(st, 31, 1) in pos + (u & 0)) :
  c == 44 ? (
    let p1 = iterate(ghyg_skip_ws_step, 16, pos + 1, st) in
    (p1 + 1 < n && ub(buf, p1) == 49) ? (
      let p2 = iterate(ghyg_skip_ws_step, 16, p1 + 1, st) in
      (p2 < n && ub(buf, p2) == 44) ? (
        let p3 = iterate(ghyg_skip_ws_step, 16, p2 + 1, st) in
        (p3 + 2 <= n && ub(buf, p3) == 50 && ghyg_wb_after(buf, p3 + 2, n) == 1) ? (
          let u0 = ub(buf, p3 + 1) == 48 ? w34_rob_sset(st, 34, 1) : st in
          let u1 = ub(buf, p3 + 1) == 49 ? w34_rob_sset(u0, 35, 1) : u0 in
          (pos + 1) + (u1 & 0)
        ) : (pos + 1)
      ) : (pos + 1)
    ) : (pos + 1)
  ) : (pos + 1);

/// Iterate step scanning network server timeout/SIGPIPE flags.
fn ghyg_nt_step(acc:int, i:int, st:int) -> int =
  let buf = st + 4096 in
  let n = w24_rob_sget(st, 23) in
  let u0 = ghyg_eq_accept(buf, i, n) == 1 ? w34_rob_sset(st, 33, 1) : st in
  let u1 = ghyg_eq_so_rcv(buf, i, n) == 1 ? w34_rob_sset(u0, 34, 1) : u0 in
  let u2 = ghyg_eq_so_snd(buf, i, n) == 1 ? w34_rob_sset(u1, 35, 1) : u1 in
  let u3 = ghyg_eq_ign_sp(buf, i, n) == 1 ? w34_rob_sset(u2, 36, 1) : u2 in
  let u4 = ghyg_eq_sigact13(buf, i, n, u3) == 1 ? w34_rob_sset(u3, 36, 1) : u3 in
  let u5 = ghyg_eq_setsockopt(buf, i, n) == 1 ? (
    let s0 = w34_rob_sset(u4, 31, 0) in
    let e = iterate(ghyg_sso_step, 192, i + 11, s0) in
    s0 + (e & 0)
  ) : u4 in
  acc + (u5 & 0);

/// Scan .gs buffer for accept without RCV/SND timeouts and SIGPIPE.
fn ghyg_nt_scan_buf(st:int, n:int, is_gw:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 23, n), 33, 0), 34, 0) in
  let s1 = w34_rob_sset(w34_rob_sset(s0, 35, 0), 36, is_gw) in
  let lp = iterate(ghyg_nt_step, n, 0, s1) in
  let s2 = s1 + (lp & 0) in
  w24_rob_sget(s2, 33) == 0 ? 0 :
  (w24_rob_sget(s2, 34) == 1 && w24_rob_sget(s2, 35) == 1 && w24_rob_sget(s2, 36) == 1) ? 0 : 1;

effect(read, mmap) fn ghyg_read_fd_step(acc:int, i:int, st:int) -> int =
  w24_rob_sget(st, 3) != 0 ? acc :
  acc >= 4190208 ? (let u = w34_rob_sset(w34_rob_sset(st, 3, 1), 24, 1) in acc + (u & 0)) :
  let rem = 4190208 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(w24_rob_sget(st, 2), st + 4096 + acc, chunk) in
  n < 0 ? (let u = w34_rob_sset(w34_rob_sset(st, 3, 1), 24, 1) in acc + (u & 0)) :
  n == 0 ? (let u = w34_rob_sset(st, 3, 1) in acc + (u & 0)) : acc + n;


/// Exact match for tools/gs-atlas/gs_atlas.gs allowlist (regular-file fd).
fn ghyg_is_gs_atlas(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 97 && ub(p, 10) == 116 && ub(p, 11) == 108 && ub(p, 12) == 97 && ub(p, 13) == 115 && ub(p, 14) == 47 && ub(p, 15) == 103 && ub(p, 16) == 115 && ub(p, 17) == 95 && ub(p, 18) == 97 && ub(p, 19) == 116 && ub(p, 20) == 108 && ub(p, 21) == 97 && ub(p, 22) == 115 && ub(p, 23) == 46 && ub(p, 24) == 103 && ub(p, 25) == 115 && ub(p, 26) == 0) ? 1 : 0;

/// Exact match for tools/slteshka-gateway/slteshka_gateway_http.gs.
fn ghyg_sw_is_gw_http(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 115 && ub(p, 7) == 108 && ub(p, 8) == 116 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 104 && ub(p, 12) == 107 && ub(p, 13) == 97 && ub(p, 14) == 45 && ub(p, 15) == 103 && ub(p, 16) == 97 && ub(p, 17) == 116 && ub(p, 18) == 101 && ub(p, 19) == 119 && ub(p, 20) == 97 && ub(p, 21) == 121 && ub(p, 22) == 47 && ub(p, 23) == 115 && ub(p, 24) == 108 && ub(p, 25) == 116 && ub(p, 26) == 101 && ub(p, 27) == 115 && ub(p, 28) == 104 && ub(p, 29) == 107 && ub(p, 30) == 97 && ub(p, 31) == 95 && ub(p, 32) == 103 && ub(p, 33) == 97 && ub(p, 34) == 116 && ub(p, 35) == 101 && ub(p, 36) == 119 && ub(p, 37) == 97 && ub(p, 38) == 121 && ub(p, 39) == 95 && ub(p, 40) == 104 && ub(p, 41) == 116 && ub(p, 42) == 116 && ub(p, 43) == 112 && ub(p, 44) == 46 && ub(p, 45) == 103 && ub(p, 46) == 115 && ub(p, 47) == 0) ? 1 : 0;

/// Exact match for tools/gs-fleet-monitor/serverguard_witness.gs.
fn ghyg_sw_is_witness(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 102 && ub(p, 10) == 108 && ub(p, 11) == 101 && ub(p, 12) == 101 && ub(p, 13) == 116 && ub(p, 14) == 45 && ub(p, 15) == 109 && ub(p, 16) == 111 && ub(p, 17) == 110 && ub(p, 18) == 105 && ub(p, 19) == 116 && ub(p, 20) == 111 && ub(p, 21) == 114 && ub(p, 22) == 47 && ub(p, 23) == 115 && ub(p, 24) == 101 && ub(p, 25) == 114 && ub(p, 26) == 118 && ub(p, 27) == 101 && ub(p, 28) == 114 && ub(p, 29) == 103 && ub(p, 30) == 117 && ub(p, 31) == 97 && ub(p, 32) == 114 && ub(p, 33) == 100 && ub(p, 34) == 95 && ub(p, 35) == 119 && ub(p, 36) == 105 && ub(p, 37) == 116 && ub(p, 38) == 110 && ub(p, 39) == 101 && ub(p, 40) == 115 && ub(p, 41) == 115 && ub(p, 42) == 46 && ub(p, 43) == 103 && ub(p, 44) == 115 && ub(p, 45) == 0) ? 1 : 0;

/// Exact match for tools/gs-swarm-daemon/gsd_sock_status.gs.
fn ghyg_sw_is_sock_status(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 119 && ub(p, 11) == 97 && ub(p, 12) == 114 && ub(p, 13) == 109 && ub(p, 14) == 45 && ub(p, 15) == 100 && ub(p, 16) == 97 && ub(p, 17) == 101 && ub(p, 18) == 109 && ub(p, 19) == 111 && ub(p, 20) == 110 && ub(p, 21) == 47 && ub(p, 22) == 103 && ub(p, 23) == 115 && ub(p, 24) == 100 && ub(p, 25) == 95 && ub(p, 26) == 115 && ub(p, 27) == 111 && ub(p, 28) == 99 && ub(p, 29) == 107 && ub(p, 30) == 95 && ub(p, 31) == 115 && ub(p, 32) == 116 && ub(p, 33) == 97 && ub(p, 34) == 116 && ub(p, 35) == 117 && ub(p, 36) == 115 && ub(p, 37) == 46 && ub(p, 38) == 103 && ub(p, 39) == 115 && ub(p, 40) == 0) ? 1 : 0;

/// Exact match for tools/mcp-webagents-hot/mcp_webagents_hot.gs.
fn ghyg_sw_is_mcp_hot(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 109 && ub(p, 7) == 99 && ub(p, 8) == 112 && ub(p, 9) == 45 && ub(p, 10) == 119 && ub(p, 11) == 101 && ub(p, 12) == 98 && ub(p, 13) == 97 && ub(p, 14) == 103 && ub(p, 15) == 101 && ub(p, 16) == 110 && ub(p, 17) == 116 && ub(p, 18) == 115 && ub(p, 19) == 45 && ub(p, 20) == 104 && ub(p, 21) == 111 && ub(p, 22) == 116 && ub(p, 23) == 47 && ub(p, 24) == 109 && ub(p, 25) == 99 && ub(p, 26) == 112 && ub(p, 27) == 95 && ub(p, 28) == 119 && ub(p, 29) == 101 && ub(p, 30) == 98 && ub(p, 31) == 97 && ub(p, 32) == 103 && ub(p, 33) == 101 && ub(p, 34) == 110 && ub(p, 35) == 116 && ub(p, 36) == 115 && ub(p, 37) == 95 && ub(p, 38) == 104 && ub(p, 39) == 111 && ub(p, 40) == 116 && ub(p, 41) == 46 && ub(p, 42) == 103 && ub(p, 43) == 115 && ub(p, 44) == 0) ? 1 : 0;

/// Exact match for the 5 slteshka daemon .gs files requiring zero literal sys_write(cfd, "...).
fn ghyg_sw_is_slteshka_daemon(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  ((ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 115 && ub(p, 7) == 108 && ub(p, 8) == 116 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 104 && ub(p, 12) == 107 && ub(p, 13) == 97 && ub(p, 14) == 45 && ub(p, 15) == 111 && ub(p, 16) == 110 && ub(p, 17) == 101 && ub(p, 18) == 99 && ub(p, 19) == 47 && ub(p, 20) == 115 && ub(p, 21) == 108 && ub(p, 22) == 116 && ub(p, 23) == 101 && ub(p, 24) == 115 && ub(p, 25) == 104 && ub(p, 26) == 107 && ub(p, 27) == 97 && ub(p, 28) == 95 && ub(p, 29) == 111 && ub(p, 30) == 110 && ub(p, 31) == 101 && ub(p, 32) == 99 && ub(p, 33) == 95 && ub(p, 34) == 100 && ub(p, 35) == 97 && ub(p, 36) == 101 && ub(p, 37) == 109 && ub(p, 38) == 111 && ub(p, 39) == 110 && ub(p, 40) == 46 && ub(p, 41) == 103 && ub(p, 42) == 115 && ub(p, 43) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 115 && ub(p, 7) == 108 && ub(p, 8) == 116 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 104 && ub(p, 12) == 107 && ub(p, 13) == 97 && ub(p, 14) == 45 && ub(p, 15) == 110 && ub(p, 16) == 111 && ub(p, 17) == 116 && ub(p, 18) == 105 && ub(p, 19) == 102 && ub(p, 20) == 105 && ub(p, 21) == 99 && ub(p, 22) == 97 && ub(p, 23) == 116 && ub(p, 24) == 105 && ub(p, 25) == 111 && ub(p, 26) == 110 && ub(p, 27) == 47 && ub(p, 28) == 115 && ub(p, 29) == 108 && ub(p, 30) == 116 && ub(p, 31) == 101 && ub(p, 32) == 115 && ub(p, 33) == 104 && ub(p, 34) == 107 && ub(p, 35) == 97 && ub(p, 36) == 95 && ub(p, 37) == 110 && ub(p, 38) == 111 && ub(p, 39) == 116 && ub(p, 40) == 105 && ub(p, 41) == 102 && ub(p, 42) == 105 && ub(p, 43) == 99 && ub(p, 44) == 97 && ub(p, 45) == 116 && ub(p, 46) == 105 && ub(p, 47) == 111 && ub(p, 48) == 110 && ub(p, 49) == 95 && ub(p, 50) == 100 && ub(p, 51) == 97 && ub(p, 52) == 101 && ub(p, 53) == 109 && ub(p, 54) == 111 && ub(p, 55) == 110 && ub(p, 56) == 46 && ub(p, 57) == 103 && ub(p, 58) == 115 && ub(p, 59) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 115 && ub(p, 7) == 108 && ub(p, 8) == 116 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 104 && ub(p, 12) == 107 && ub(p, 13) == 97 && ub(p, 14) == 45 && ub(p, 15) == 99 && ub(p, 16) == 108 && ub(p, 17) == 105 && ub(p, 18) == 101 && ub(p, 19) == 110 && ub(p, 20) == 116 && ub(p, 21) == 45 && ub(p, 22) == 114 && ub(p, 23) == 101 && ub(p, 24) == 113 && ub(p, 25) == 117 && ub(p, 26) == 101 && ub(p, 27) == 115 && ub(p, 28) == 116 && ub(p, 29) == 47 && ub(p, 30) == 115 && ub(p, 31) == 108 && ub(p, 32) == 116 && ub(p, 33) == 101 && ub(p, 34) == 115 && ub(p, 35) == 104 && ub(p, 36) == 107 && ub(p, 37) == 97 && ub(p, 38) == 95 && ub(p, 39) == 99 && ub(p, 40) == 108 && ub(p, 41) == 105 && ub(p, 42) == 101 && ub(p, 43) == 110 && ub(p, 44) == 116 && ub(p, 45) == 95 && ub(p, 46) == 114 && ub(p, 47) == 101 && ub(p, 48) == 113 && ub(p, 49) == 117 && ub(p, 50) == 101 && ub(p, 51) == 115 && ub(p, 52) == 116 && ub(p, 53) == 95 && ub(p, 54) == 100 && ub(p, 55) == 97 && ub(p, 56) == 101 && ub(p, 57) == 109 && ub(p, 58) == 111 && ub(p, 59) == 110 && ub(p, 60) == 46 && ub(p, 61) == 103 && ub(p, 62) == 115 && ub(p, 63) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 115 && ub(p, 7) == 108 && ub(p, 8) == 116 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 104 && ub(p, 12) == 107 && ub(p, 13) == 97 && ub(p, 14) == 45 && ub(p, 15) == 109 && ub(p, 16) == 97 && ub(p, 17) == 105 && ub(p, 18) == 108 && ub(p, 19) == 47 && ub(p, 20) == 115 && ub(p, 21) == 108 && ub(p, 22) == 116 && ub(p, 23) == 101 && ub(p, 24) == 115 && ub(p, 25) == 104 && ub(p, 26) == 107 && ub(p, 27) == 97 && ub(p, 28) == 95 && ub(p, 29) == 109 && ub(p, 30) == 97 && ub(p, 31) == 105 && ub(p, 32) == 108 && ub(p, 33) == 95 && ub(p, 34) == 100 && ub(p, 35) == 97 && ub(p, 36) == 101 && ub(p, 37) == 109 && ub(p, 38) == 111 && ub(p, 39) == 110 && ub(p, 40) == 46 && ub(p, 41) == 103 && ub(p, 42) == 115 && ub(p, 43) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 115 && ub(p, 7) == 108 && ub(p, 8) == 116 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 104 && ub(p, 12) == 107 && ub(p, 13) == 97 && ub(p, 14) == 45 && ub(p, 15) == 116 && ub(p, 16) == 114 && ub(p, 17) == 97 && ub(p, 18) == 110 && ub(p, 19) == 115 && ub(p, 20) == 112 && ub(p, 21) == 111 && ub(p, 22) == 114 && ub(p, 23) == 116 && ub(p, 24) == 45 && ub(p, 25) == 97 && ub(p, 26) == 99 && ub(p, 27) == 99 && ub(p, 28) == 111 && ub(p, 29) == 117 && ub(p, 30) == 110 && ub(p, 31) == 116 && ub(p, 32) == 105 && ub(p, 33) == 110 && ub(p, 34) == 103 && ub(p, 35) == 47 && ub(p, 36) == 115 && ub(p, 37) == 108 && ub(p, 38) == 116 && ub(p, 39) == 101 && ub(p, 40) == 115 && ub(p, 41) == 104 && ub(p, 42) == 107 && ub(p, 43) == 97 && ub(p, 44) == 95 && ub(p, 45) == 116 && ub(p, 46) == 97 && ub(p, 47) == 95 && ub(p, 48) == 100 && ub(p, 49) == 97 && ub(p, 50) == 101 && ub(p, 51) == 109 && ub(p, 52) == 111 && ub(p, 53) == 110 && ub(p, 54) == 46 && ub(p, 55) == 103 && ub(p, 56) == 115 && ub(p, 57) == 0)) ? 1 : 0;

/// Exact match for the 16 named files that must define/call write_all_step(.
fn ghyg_sw_is_req_write_all(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  (ghyg_sw_is_gw_http(p) == 1 || ghyg_sw_is_witness(p) == 1 ||
   ghyg_sw_is_sock_status(p) == 1 || ghyg_sw_is_mcp_hot(p) == 1 ||
   ghyg_sw_is_slteshka_daemon(p) == 1 ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 109 && ub(p, 10) == 99 && ub(p, 11) == 112 && ub(p, 12) == 45 && ub(p, 13) == 114 && ub(p, 14) == 117 && ub(p, 15) == 110 && ub(p, 16) == 116 && ub(p, 17) == 105 && ub(p, 18) == 109 && ub(p, 19) == 101 && ub(p, 20) == 47 && ub(p, 21) == 109 && ub(p, 22) == 99 && ub(p, 23) == 112 && ub(p, 24) == 95 && ub(p, 25) == 97 && ub(p, 26) == 102 && ub(p, 27) == 117 && ub(p, 28) == 110 && ub(p, 29) == 105 && ub(p, 30) == 120 && ub(p, 31) == 95 && ub(p, 32) == 115 && ub(p, 33) == 101 && ub(p, 34) == 114 && ub(p, 35) == 118 && ub(p, 36) == 101 && ub(p, 37) == 114 && ub(p, 38) == 46 && ub(p, 39) == 103 && ub(p, 40) == 115 && ub(p, 41) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 114 && ub(p, 10) == 117 && ub(p, 11) == 110 && ub(p, 12) == 110 && ub(p, 13) == 101 && ub(p, 14) == 114 && ub(p, 15) == 47 && ub(p, 16) == 103 && ub(p, 17) == 115 && ub(p, 18) == 95 && ub(p, 19) == 109 && ub(p, 20) == 99 && ub(p, 21) == 112 && ub(p, 22) == 95 && ub(p, 23) == 119 && ub(p, 24) == 114 && ub(p, 25) == 97 && ub(p, 26) == 112 && ub(p, 27) == 95 && ub(p, 28) == 103 && ub(p, 29) == 97 && ub(p, 30) == 116 && ub(p, 31) == 101 && ub(p, 32) == 46 && ub(p, 33) == 103 && ub(p, 34) == 115 && ub(p, 35) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 119 && ub(p, 11) == 97 && ub(p, 12) == 114 && ub(p, 13) == 109 && ub(p, 14) == 45 && ub(p, 15) == 100 && ub(p, 16) == 97 && ub(p, 17) == 101 && ub(p, 18) == 109 && ub(p, 19) == 111 && ub(p, 20) == 110 && ub(p, 21) == 47 && ub(p, 22) == 103 && ub(p, 23) == 115 && ub(p, 24) == 100 && ub(p, 25) == 95 && ub(p, 26) == 109 && ub(p, 27) == 97 && ub(p, 28) == 105 && ub(p, 29) == 110 && ub(p, 30) == 46 && ub(p, 31) == 103 && ub(p, 32) == 115 && ub(p, 33) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 119 && ub(p, 11) == 97 && ub(p, 12) == 114 && ub(p, 13) == 109 && ub(p, 14) == 45 && ub(p, 15) == 100 && ub(p, 16) == 97 && ub(p, 17) == 101 && ub(p, 18) == 109 && ub(p, 19) == 111 && ub(p, 20) == 110 && ub(p, 21) == 47 && ub(p, 22) == 103 && ub(p, 23) == 115 && ub(p, 24) == 100 && ub(p, 25) == 95 && ub(p, 26) == 98 && ub(p, 27) == 114 && ub(p, 28) == 105 && ub(p, 29) == 100 && ub(p, 30) == 103 && ub(p, 31) == 101 && ub(p, 32) == 95 && ub(p, 33) == 108 && ub(p, 34) == 101 && ub(p, 35) == 97 && ub(p, 36) == 115 && ub(p, 37) == 101 && ub(p, 38) == 95 && ub(p, 39) == 104 && ub(p, 40) == 97 && ub(p, 41) == 108 && ub(p, 42) == 102 && ub(p, 43) == 111 && ub(p, 44) == 112 && ub(p, 45) == 101 && ub(p, 46) == 110 && ub(p, 47) == 46 && ub(p, 48) == 103 && ub(p, 49) == 115 && ub(p, 50) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 119 && ub(p, 11) == 97 && ub(p, 12) == 114 && ub(p, 13) == 109 && ub(p, 14) == 45 && ub(p, 15) == 100 && ub(p, 16) == 97 && ub(p, 17) == 101 && ub(p, 18) == 109 && ub(p, 19) == 111 && ub(p, 20) == 110 && ub(p, 21) == 47 && ub(p, 22) == 103 && ub(p, 23) == 115 && ub(p, 24) == 100 && ub(p, 25) == 95 && ub(p, 26) == 97 && ub(p, 27) == 102 && ub(p, 28) == 117 && ub(p, 29) == 110 && ub(p, 30) == 105 && ub(p, 31) == 120 && ub(p, 32) == 95 && ub(p, 33) == 101 && ub(p, 34) == 112 && ub(p, 35) == 111 && ub(p, 36) == 108 && ub(p, 37) == 108 && ub(p, 38) == 95 && ub(p, 39) == 116 && ub(p, 40) == 114 && ub(p, 41) == 97 && ub(p, 42) == 110 && ub(p, 43) == 115 && ub(p, 44) == 112 && ub(p, 45) == 111 && ub(p, 46) == 114 && ub(p, 47) == 116 && ub(p, 48) == 46 && ub(p, 49) == 103 && ub(p, 50) == 115 && ub(p, 51) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 119 && ub(p, 11) == 97 && ub(p, 12) == 114 && ub(p, 13) == 109 && ub(p, 14) == 45 && ub(p, 15) == 100 && ub(p, 16) == 97 && ub(p, 17) == 101 && ub(p, 18) == 109 && ub(p, 19) == 111 && ub(p, 20) == 110 && ub(p, 21) == 47 && ub(p, 22) == 103 && ub(p, 23) == 115 && ub(p, 24) == 100 && ub(p, 25) == 95 && ub(p, 26) == 108 && ub(p, 27) == 111 && ub(p, 28) == 111 && ub(p, 29) == 112 && ub(p, 30) == 95 && ub(p, 31) == 115 && ub(p, 32) == 101 && ub(p, 33) == 114 && ub(p, 34) == 118 && ub(p, 35) == 101 && ub(p, 36) == 114 && ub(p, 37) == 46 && ub(p, 38) == 103 && ub(p, 39) == 115 && ub(p, 40) == 0) ||
   (ub(p, 0) == 116 && ub(p, 1) == 111 && ub(p, 2) == 111 && ub(p, 3) == 108 && ub(p, 4) == 115 && ub(p, 5) == 47 && ub(p, 6) == 103 && ub(p, 7) == 115 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 119 && ub(p, 11) == 97 && ub(p, 12) == 114 && ub(p, 13) == 109 && ub(p, 14) == 45 && ub(p, 15) == 100 && ub(p, 16) == 97 && ub(p, 17) == 101 && ub(p, 18) == 109 && ub(p, 19) == 111 && ub(p, 20) == 110 && ub(p, 21) == 47 && ub(p, 22) == 103 && ub(p, 23) == 115 && ub(p, 24) == 100 && ub(p, 25) == 95 && ub(p, 26) == 114 && ub(p, 27) == 101 && ub(p, 28) == 115 && ub(p, 29) == 105 && ub(p, 30) == 100 && ub(p, 31) == 101 && ub(p, 32) == 110 && ub(p, 33) == 116 && ub(p, 34) == 46 && ub(p, 35) == 103 && ub(p, 36) == 115 && ub(p, 37) == 0)) ? 1 : 0;

/// Match literal "sys_write(" prefix at buffer offset.
fn ghyg_sw_eq_sys_write(b:int, i:int, n:int) -> int =
  i + 10 > n ? 0 : (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40) ? 1 : 0;

/// Match literal "write_all_step(" at buffer offset.
fn ghyg_sw_eq_write_all_step(b:int, i:int, n:int) -> int =
  i + 15 > n ? 0 : (ub(b, i + 0) == 119 && ub(b, i + 1) == 114 && ub(b, i + 2) == 105 && ub(b, i + 3) == 116 && ub(b, i + 4) == 101 && ub(b, i + 5) == 95 && ub(b, i + 6) == 97 && ub(b, i + 7) == 108 && ub(b, i + 8) == 108 && ub(b, i + 9) == 95 && ub(b, i + 10) == 115 && ub(b, i + 11) == 116 && ub(b, i + 12) == 101 && ub(b, i + 13) == 112 && ub(b, i + 14) == 40) ? 1 : 0;

/// Return 1 if offset starts a raw socket fd arg right after "sys_write(".
fn ghyg_sw_is_sock_fd(b:int, j:int, n:int) -> int =
  ((j + 4 <= n && (ub(b, j + 0) == 99 && ub(b, j + 1) == 102 && ub(b, j + 2) == 100 && ub(b, j + 3) == 44)) ||
   (j + 4 <= n && (ub(b, j + 0) == 117 && ub(b, j + 1) == 102 && ub(b, j + 2) == 100 && ub(b, j + 3) == 44)) ||
   (j + 5 <= n && (ub(b, j + 0) == 115 && ub(b, j + 1) == 111 && ub(b, j + 2) == 99 && ub(b, j + 3) == 107 && ub(b, j + 4) == 44)) ||
   (j + 4 <= n && (ub(b, j + 0) == 115 && ub(b, j + 1) == 102 && ub(b, j + 2) == 100 && ub(b, j + 3) == 44)) ||
   (j + 5 <= n && (ub(b, j + 0) == 99 && ub(b, j + 1) == 111 && ub(b, j + 2) == 110 && ub(b, j + 3) == 110 && ub(b, j + 4) == 44)) ||
   (j + 5 <= n && (ub(b, j + 0) == 99 && ub(b, j + 1) == 108 && ub(b, j + 2) == 102 && ub(b, j + 3) == 100 && ub(b, j + 4) == 44)) ||
   (j + 5 <= n && (ub(b, j + 0) == 105 && ub(b, j + 1) == 110 && ub(b, j + 2) == 95 && ub(b, j + 3) == 119 && ub(b, j + 4) == 44))) ? 1 : 0;

/// Return 1 if line starting at i has "fn mh_write_all(" followed by "sys_write(" before newline.
fn ghyg_sw_mh_bad_step(acc:int, k:int, st:int) -> int =
  acc != 0 ? acc :
  let i = w24_rob_sget(st, 15) + k in
  let n = w24_rob_sget(st, 16) in
  i >= n ? 2 :
  let b = st + 4096 in
  let c = ub(b, i) in
  c == 10 ? 2 :
  ghyg_sw_eq_sys_write(b, i, n) == 1 ? 1 : 0;

/// Check single-line forbidden patterns for syswrite-socket-write-all-gate.
fn ghyg_sw_bad_at(st:int, b:int, i:int, n:int, kind:int) -> int =
  (kind == 1 && i + 18 <= n && (
    (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 99 && ub(b, i + 11) == 102 && ub(b, i + 12) == 100 && ub(b, i + 13) == 44 && ub(b, i + 14) == 32 && ub(b, i + 15) == 98 && ub(b, i + 16) == 117 && ub(b, i + 17) == 102) ||
    (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 99 && ub(b, i + 11) == 102 && ub(b, i + 12) == 100 && ub(b, i + 13) == 44 && ub(b, i + 14) == 32 && ub(b, i + 15) == 114 && ub(b, i + 16) == 101 && ub(b, i + 17) == 113) ||
    (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 117 && ub(b, i + 11) == 102 && ub(b, i + 12) == 100 && ub(b, i + 13) == 44 && ub(b, i + 14) == 32 && ub(b, i + 15) == 98 && ub(b, i + 16) == 117 && ub(b, i + 17) == 102) ||
    (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 117 && ub(b, i + 11) == 102 && ub(b, i + 12) == 100 && ub(b, i + 13) == 44 && ub(b, i + 14) == 32 && ub(b, i + 15) == 114 && ub(b, i + 16) == 101 && ub(b, i + 17) == 113))) ? 1 :
  (kind == 2 && i + 24 <= n && (
    (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 102 && ub(b, i + 11) == 100 && ub(b, i + 12) == 44 && ub(b, i + 13) == 32 && ub(b, i + 14) == 98 && ub(b, i + 15) == 32 && ub(b, i + 16) == 43 && ub(b, i + 17) == 32 && ub(b, i + 18) == 50 && ub(b, i + 19) == 54 && ub(b, i + 20) == 49 && ub(b, i + 21) == 49 && ub(b, i + 22) == 50) ||
    (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 105 && ub(b, i + 11) == 110 && ub(b, i + 12) == 95 && ub(b, i + 13) == 119 && ub(b, i + 14) == 44 && ub(b, i + 15) == 32 && ub(b, i + 16) == 98 && ub(b, i + 17) == 32 && ub(b, i + 18) == 43 && ub(b, i + 19) == 32 && ub(b, i + 20) == 50 && ub(b, i + 21) == 54 && ub(b, i + 22) == 49 && ub(b, i + 23) == 49 && ub(b, i + 24) == 50))) ? 1 :
  (kind == 3 && i + 19 <= n && (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 102 && ub(b, i + 11) == 100 && ub(b, i + 12) == 44 && ub(b, i + 13) == 32 && ub(b, i + 14) == 114 && ub(b, i + 15) == 101 && ub(b, i + 16) == 113 && ub(b, i + 17) == 95 && ub(b, i + 18) == 102)) ? 1 :
  (kind == 4 && i + 16 <= n && (ub(b, i + 0) == 102 && ub(b, i + 1) == 110 && ub(b, i + 2) == 32 && ub(b, i + 3) == 109 && ub(b, i + 4) == 104 && ub(b, i + 5) == 95 && ub(b, i + 6) == 119 && ub(b, i + 7) == 114 && ub(b, i + 8) == 105 && ub(b, i + 9) == 116 && ub(b, i + 10) == 101 && ub(b, i + 11) == 95 && ub(b, i + 12) == 97 && ub(b, i + 13) == 108 && ub(b, i + 14) == 108 && ub(b, i + 15) == 40) &&
    (let s0 = w34_rob_sset(st, 15, i) in iterate(ghyg_sw_mh_bad_step, 256, 0, s0) == 1)) ? 1 :
  (kind == 5 && i + 16 <= n && (ub(b, i + 0) == 115 && ub(b, i + 1) == 121 && ub(b, i + 2) == 115 && ub(b, i + 3) == 95 && ub(b, i + 4) == 119 && ub(b, i + 5) == 114 && ub(b, i + 6) == 105 && ub(b, i + 7) == 116 && ub(b, i + 8) == 101 && ub(b, i + 9) == 40 && ub(b, i + 10) == 99 && ub(b, i + 11) == 102 && ub(b, i + 12) == 100 && ub(b, i + 13) == 44 && ub(b, i + 14) == 32 && ub(b, i + 15) == 92 && ub(b, i + 16) == 34)) ? 1 : 0;

/// Iterate step scanning buffer for raw socket sys_write and write_all_step(.
fn ghyg_sw_step(acc:int, i:int, st:int) -> int =
  let n = w24_rob_sget(st, 16) in
  i >= n ? acc :
  let b = st + 4096 in
  let kind = w24_rob_sget(st, 17) in
  let has_wa = (acc & 1) | (ghyg_sw_eq_write_all_step(b, i, n) == 1 ? 1 : 0) in
  let is_sw = ghyg_sw_eq_sys_write(b, i, n) in
  let has_sock = (acc & 2) | ((is_sw == 1 && ghyg_sw_is_sock_fd(b, i + 10, n) == 1) ? 2 : 0) in
  let has_bad = (acc & 4) | (ghyg_sw_bad_at(st, b, i, n, kind) == 1 ? 4 : 0) in
  has_wa | has_sock | has_bad;

/// Scan .gs buffer for socket write_all_step compliance; returns 1 on violation.
fn ghyg_sw_scan_buf(st:int, n:int, kind:int, req_wa:int) -> int =
  n <= 0 ? 0 :
  let s0 = w34_rob_sset(w34_rob_sset(st, 16, n), 17, kind) in
  let m = iterate(ghyg_sw_step, n, 0, s0) in
  let has_wa = (m & 1) != 0 ? 1 : 0 in
  let has_sock = (m & 2) != 0 ? 1 : 0 in
  let has_bad = (m & 4) != 0 ? 1 : 0 in
  (has_bad == 1 || (req_wa == 1 && has_wa == 0) || (has_sock == 1 && has_wa == 0)) ? 1 : 0;

/// Compute syswrite-socket-write-all-gate file kind (0=generic, 1..5=strict rules).
fn ghyg_sw_file_kind(p:int) -> int =
  ghyg_sw_is_gw_http(p) == 1 ? 1 :
  ghyg_sw_is_witness(p) == 1 ? 2 :
  ghyg_sw_is_sock_status(p) == 1 ? 3 :
  ghyg_sw_is_mcp_hot(p) == 1 ? 4 :
  ghyg_sw_is_slteshka_daemon(p) == 1 ? 5 : 0;


/// Match literal openat( at offset i.
fn ghyg_sl_eq_openat(b:int, i:int, n:int) -> int =
  (i + 7 <= n && ub(b, i + 0) == 111 && ub(b, i + 1) == 112 && ub(b, i + 2) == 101 && ub(b, i + 3) == 110 && ub(b, i + 4) == 97 && ub(b, i + 5) == 116 && ub(b, i + 6) == 40) ? 1 : 0;
/// Match literal gh_write_all at offset i.
fn ghyg_sl_eq_gh_wa(b:int, i:int, n:int) -> int =
  (i + 12 <= n && ub(b, i + 0) == 103 && ub(b, i + 1) == 104 && ub(b, i + 2) == 95 && ub(b, i + 3) == 119 && ub(b, i + 4) == 114 && ub(b, i + 5) == 105 && ub(b, i + 6) == 116 && ub(b, i + 7) == 101 && ub(b, i + 8) == 95 && ub(b, i + 9) == 97 && ub(b, i + 10) == 108 && ub(b, i + 11) == 108) ? 1 : 0;
/// Match literal 0 - 4 (EINTR) at offset i.
fn ghyg_sl_eq_eintr(b:int, i:int, n:int) -> int =
  (i + 5 <= n && ub(b, i + 0) == 48 && ub(b, i + 1) == 32 && ub(b, i + 2) == 45 && ub(b, i + 3) == 32 && ub(b, i + 4) == 52) ? 1 : 0;
/// Match literal 0 - 11 (EAGAIN) at offset i.
fn ghyg_sl_eq_eagain(b:int, i:int, n:int) -> int =
  (i + 6 <= n && ub(b, i + 0) == 48 && ub(b, i + 1) == 32 && ub(b, i + 2) == 45 && ub(b, i + 3) == 32 && ub(b, i + 4) == 49 && ub(b, i + 5) == 49) ? 1 : 0;
/// Match literal GW_HTTP_DRAIN_OK at offset i.
fn ghyg_sl_eq_drain(b:int, i:int, n:int) -> int =
  (i + 16 <= n && ub(b, i + 0) == 71 && ub(b, i + 1) == 87 && ub(b, i + 2) == 95 && ub(b, i + 3) == 72 && ub(b, i + 4) == 84 && ub(b, i + 5) == 84 && ub(b, i + 6) == 80 && ub(b, i + 7) == 95 && ub(b, i + 8) == 68 && ub(b, i + 9) == 82 && ub(b, i + 10) == 65 && ub(b, i + 11) == 73 && ub(b, i + 12) == 78 && ub(b, i + 13) == 95 && ub(b, i + 14) == 79 && ub(b, i + 15) == 75) ? 1 : 0;
/// Match literal gh_ignore_sigpipe at offset i.
fn ghyg_sl_eq_gh_sig(b:int, i:int, n:int) -> int =
  (i + 17 <= n && ub(b, i + 0) == 103 && ub(b, i + 1) == 104 && ub(b, i + 2) == 95 && ub(b, i + 3) == 105 && ub(b, i + 4) == 103 && ub(b, i + 5) == 110 && ub(b, i + 6) == 111 && ub(b, i + 7) == 114 && ub(b, i + 8) == 101 && ub(b, i + 9) == 95 && ub(b, i + 10) == 115 && ub(b, i + 11) == 105 && ub(b, i + 12) == 103 && ub(b, i + 13) == 112 && ub(b, i + 14) == 105 && ub(b, i + 15) == 112 && ub(b, i + 16) == 101) ? 1 : 0;
/// Match literal mp_write_all at offset i.
fn ghyg_sl_eq_mp_wa(b:int, i:int, n:int) -> int =
  (i + 12 <= n && ub(b, i + 0) == 109 && ub(b, i + 1) == 112 && ub(b, i + 2) == 95 && ub(b, i + 3) == 119 && ub(b, i + 4) == 114 && ub(b, i + 5) == 105 && ub(b, i + 6) == 116 && ub(b, i + 7) == 101 && ub(b, i + 8) == 95 && ub(b, i + 9) == 97 && ub(b, i + 10) == 108 && ub(b, i + 11) == 108) ? 1 : 0;
/// Match literal mp_ignore_sigpipe at offset i.
fn ghyg_sl_eq_mp_sig(b:int, i:int, n:int) -> int =
  (i + 17 <= n && ub(b, i + 0) == 109 && ub(b, i + 1) == 112 && ub(b, i + 2) == 95 && ub(b, i + 3) == 105 && ub(b, i + 4) == 103 && ub(b, i + 5) == 110 && ub(b, i + 6) == 111 && ub(b, i + 7) == 114 && ub(b, i + 8) == 101 && ub(b, i + 9) == 95 && ub(b, i + 10) == 115 && ub(b, i + 11) == 105 && ub(b, i + 12) == 103 && ub(b, i + 13) == 112 && ub(b, i + 14) == 105 && ub(b, i + 15) == 112 && ub(b, i + 16) == 101) ? 1 : 0;

/// Accumulate slteshka gateway policy token bitmask at offset i.
fn ghyg_sl_gw_step(acc:int, i:int, st:int) -> int =
  let b = st + 4096 in let n = w24_rob_sget(st, 28) in
  let m0 = ghyg_sl_eq_gh_wa(b, i, n) == 1 ? (acc | 1) : acc in
  let m1 = ghyg_sl_eq_eintr(b, i, n) == 1 ? (m0 | 2) : m0 in
  let m2 = ghyg_sl_eq_eagain(b, i, n) == 1 ? (m1 | 4) : m1 in
  let m3 = ghyg_sl_eq_drain(b, i, n) == 1 ? (m2 | 8) : m2 in
  let m4 = ghyg_sl_eq_gh_sig(b, i, n) == 1 ? (m3 | 16) : m3 in
  ghyg_sl_eq_openat(b, i, n) == 1 ? (m4 | 32) : m4;

/// Accumulate slteshka mesh probe policy token bitmask at offset i.
fn ghyg_sl_mp_step(acc:int, i:int, st:int) -> int =
  let b = st + 4096 in let n = w24_rob_sget(st, 28) in
  let m0 = ghyg_sl_eq_mp_wa(b, i, n) == 1 ? (acc | 1) : acc in
  let m1 = ghyg_sl_eq_mp_sig(b, i, n) == 1 ? (m0 | 2) : m0 in
  ghyg_sl_eq_openat(b, i, n) == 1 ? (m1 | 4) : m1;

/// Scan buffered slteshka gateway source; return 0 on pass or 1 on policy violation.
fn ghyg_sl_gw_scan_buf(st:int, n:int) -> int =
  let mask = iterate(ghyg_sl_gw_step, n, 0, w34_rob_sset(st, 28, n)) in
  ((mask & 31) == 31 && (mask & 32) == 0) ? 0 : 1;

/// Scan buffered slteshka mesh probe source; return 0 on pass or 1 on policy violation.
fn ghyg_sl_mp_scan_buf(st:int, n:int) -> int =
  let mask = iterate(ghyg_sl_mp_step, n, 0, w34_rob_sset(st, 28, n)) in
  ((mask & 3) == 3 && ghyg_oa_scan_buf(st, n) == 0) ? 0 : 1;

/// Exact NUL-terminated match for scan-slteshka-gw subcommand.
fn is_scan_slteshka_gw(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 45 && ub(p, 5) == 115 && ub(p, 6) == 108 && ub(p, 7) == 116 && ub(p, 8) == 101 && ub(p, 9) == 115 && ub(p, 10) == 104 && ub(p, 11) == 107 && ub(p, 12) == 97 && ub(p, 13) == 45 && ub(p, 14) == 103 && ub(p, 15) == 119 && ub(p, 16) == 0) ? 1 : 0;
/// Exact NUL-terminated match for scan-slteshka-mp subcommand.
fn is_scan_slteshka_mp(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 45 && ub(p, 5) == 115 && ub(p, 6) == 108 && ub(p, 7) == 116 && ub(p, 8) == 101 && ub(p, 9) == 115 && ub(p, 10) == 104 && ub(p, 11) == 107 && ub(p, 12) == 97 && ub(p, 13) == 45 && ub(p, 14) == 109 && ub(p, 15) == 112 && ub(p, 16) == 0) ? 1 : 0;

/// Compare one byte of needle against haystack buffer at current base offset.
fn ghyg_exp_eq_step(acc:int, j:int, st:int) -> int =
  acc == 0 ? 0 :
  let b = st + 4096 in
  let tp = w24_rob_sget(st, 26) in
  let off = w24_rob_sget(st, 29) in
  ub(b, off + j) == ub(tp, j) ? 1 : 0;

/// Scan haystack buffer byte offset i for exact needle match.
fn ghyg_exp_scan_step(acc:int, i:int, st:int) -> int =
  acc == 1 ? 1 :
  let n = w24_rob_sget(st, 28) in
  let tl = w24_rob_sget(st, 27) in
  i + tl > n ? 0 :
  let s1 = w34_rob_sset(st, 29, i) in
  iterate(ghyg_exp_eq_step, tl, 1, s1);

/// Return 1 if needle [tp..tp+tl) occurs in buffered haystack [st+4096..st+4096+n).
fn ghyg_expect_buf(st:int, n:int, tp:int, tl:int) -> int =
  (tl <= 0 || tl > n) ? 0 :
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 26, tp), 27, tl), 28, n) in
  iterate(ghyg_exp_scan_step, n - tl + 1, 0, s0);

/// Exact NUL-terminated match for expect-stdin subcommand.
fn is_expect_stdin(p:int) -> int =
  (ub(p, 0) == 101 && ub(p, 1) == 120 && ub(p, 2) == 112 && ub(p, 3) == 101 && ub(p, 4) == 99 && ub(p, 5) == 116 && ub(p, 6) == 45 && ub(p, 7) == 115 && ub(p, 8) == 116 && ub(p, 9) == 100 && ub(p, 10) == 105 && ub(p, 11) == 110 && ub(p, 12) == 0) ? 1 : 0;


/// Return 1 if line [ls..le) starts with exact 7-byte prefix "100644 ".
fn ghyg_fm_is_100644(b:int, ls:int, le:int) -> int =
  (le - ls >= 8 &&
   ub(b, ls + 0) == 49 && ub(b, ls + 1) == 48 && ub(b, ls + 2) == 48 &&
   ub(b, ls + 3) == 54 && ub(b, ls + 4) == 52 && ub(b, ls + 5) == 52 &&
   ub(b, ls + 6) == 32) ? 1 : 0;

/// Find first tab byte offset in line [ls..le), or -1 if absent.
fn ghyg_fm_tab_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let ls = w24_rob_sget(st, 26) in
  ub(st + 4096, ls + i) == 9 ? ls + i : (0 - 1);

/// Scan buffered git ls-files -s output, writing mode-100644 paths into output buffer.
effect(write) fn ghyg_fm_line_step(acc:int, i:int, st:int) -> int =
  let n = w24_rob_sget(st, 28) in
  let b = st + 4096 in
  let is_end = (i == n || ub(b, i) == 10) ? 1 : 0 in
  is_end == 0 ? acc :
  let ls = w24_rob_sget(st, 15) in
  let u0 = w34_rob_sset(st, 15, i + 1) in
  (i <= ls || ghyg_fm_is_100644(b, ls, i) == 0) ? (acc + (u0 & 0)) :
  let u1 = w34_rob_sset(u0, 26, ls) in
  let tab = iterate(ghyg_fm_tab_step, i - ls, 0 - 1, u1) in
  (tab < 0 || tab + 1 >= i) ? (acc + (u1 & 0)) :
  let plen = i - (tab + 1) in
  let wr = w24_rob_sget(u1, 29) == 1 ? sys_write(1, b + tab + 1, plen) : 0 in
  let nl = w24_rob_sget(u1, 29) == 1 ? sys_write(1, "\n", 1) : 0 in
  (acc + 1) + ((wr + nl) & 0);

/// Filter buffered git ls-files -s lines; emit paths when emit==1 and return match count.
effect(write) fn ghyg_filter_mode100644_buf(st:int, n:int, emit:int) -> int =
  n <= 0 ? 0 :
  let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 15, 0), 28, n), 29, emit) in
  iterate(ghyg_fm_line_step, n + 1, 0, s0);

/// Exact NUL-terminated match for filter-mode100644 subcommand.
fn is_filter_mode100644(p:int) -> int =
  (ub(p, 0) == 102 && ub(p, 1) == 105 && ub(p, 2) == 108 && ub(p, 3) == 116 && ub(p, 4) == 101 && ub(p, 5) == 114 && ub(p, 6) == 45 && ub(p, 7) == 109 && ub(p, 8) == 111 && ub(p, 9) == 100 && ub(p, 10) == 101 && ub(p, 11) == 49 && ub(p, 12) == 48 && ub(p, 13) == 48 && ub(p, 14) == 54 && ub(p, 15) == 52 && ub(p, 16) == 52 && ub(p, 17) == 0) ? 1 : 0;

/// Exact NUL-terminated match for scan-syswrite-all subcommand.
fn is_scan_syswrite_all(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 45 && ub(p, 5) == 115 && ub(p, 6) == 121 && ub(p, 7) == 115 && ub(p, 8) == 119 && ub(p, 9) == 114 && ub(p, 10) == 105 && ub(p, 11) == 116 && ub(p, 12) == 101 && ub(p, 13) == 45 && ub(p, 14) == 97 && ub(p, 15) == 108 && ub(p, 16) == 108 && ub(p, 17) == 0) ? 1 : 0;

effect(openat, read, close, mmap) fn ghyg_scan_args_step(acc:int, idx:int, st:int) -> int =
  let ai = idx + 2 in
  ai >= cli_argc() ? acc :
  let p = cli_argv_ptr(ai) in
  let mode = w24_rob_sget(st, 32) in
  (mode == 2 && ghyg_oa_is_excluded(p) == 1) ? acc :
  (mode == 4 && ghyg_is_gs_atlas(p) == 1) ? acc :
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? (let u = w34_rob_sset(st, 24, 1) in acc + (u & 0)) :
  let s0 = w34_rob_sset(w34_rob_sset(st, 2, fd), 3, 0) in
  let n = iterate(ghyg_read_fd_step, 1024, 0, s0) in
  let cl = sys_close(fd) in
  let h = mode == 1 ? ghyg_pqc_scan_buf(s0 + (cl & 0), n, ghyg_ends_gs(p)) :
          mode == 2 ? ghyg_oa_scan_buf(s0 + (cl & 0), n) :
          mode == 3 ? ghyg_nt_scan_buf(s0 + (cl & 0), n, ghyg_is_slteshka_gw(p)) :
          mode == 4 ? ghyg_sw_scan_buf(s0 + (cl & 0), n, ghyg_sw_file_kind(p), ghyg_sw_is_req_write_all(p)) :
          mode == 5 ? ghyg_sl_gw_scan_buf(s0 + (cl & 0), n) :
          ghyg_sl_mp_scan_buf(s0 + (cl & 0), n) in
  h > 0 ? (let u = w34_rob_sset(st, 20, w24_rob_sget(st, 20) + h) in (acc + h) + (u & 0)) : acc;

effect(fs_ro, fs_rw, mmap) fn run_selftest(st:int) -> int =
  let s0 = w34_rob_sset(w34_rob_sset(st, 18, 0), 19, 0) in
  let b = s0 + 4096 in
  let o = ghyg_buf_put4(b, 0, 98, 111, 111, 116) in
  let o = ghyg_buf_put4(b, o, 115, 116, 114, 97) in
  let o = ghyg_buf_put4(b, o, 112, 47, 97, 46) in
  let o = ghyg_buf_put4(b, o, 101, 108, 102, 10) in
  let o = ghyg_buf_put4(b, o, 120, 46, 101, 108) in
  let o = ghyg_buf_put4(b, o, 102, 10, 97, 46) in
  let o = ghyg_buf_put4(b, o, 103, 115, 10, 98) in
  let o = ghyg_buf_put4(b, o, 46, 112, 121, 10) in
  let o = ghyg_buf_put4(b, o, 99, 46, 99, 10) in
  let o = ghyg_buf_put4(b, o, 100, 46, 109, 106) in
  let o = ghyg_buf_put4(b, o, 115, 10, 101, 46) in
  let o = ghyg_buf_put4(b, o, 115, 104, 10, 102) in
  let o = ghyg_buf_put4(b, o, 46, 109, 100, 10) in
  let o = ghyg_buf_put4(b, o, 103, 46, 98, 97) in
  let o = ghyg_buf_put4(b, o, 107, 10, 104, 46) in
  let o = ghyg_buf_put4(b, o, 109, 99, 112, 98) in
  let o = ghyg_buf_put4(b, o, 97, 99, 107, 117) in
  let o = ghyg_buf_put4(b, o, 112, 46, 49, 10) in
  let s1 = audit_tree_buf(s0, o) in
  let s2 = ghyg_st_check(s1, w24_rob_sget(s1, 4) == 10 ? 1 : 0) in
  let s3 = ghyg_st_check(s2, w24_rob_sget(s2, 6) == 1 ? 1 : 0) in
  let s4 = ghyg_st_check(s3, w24_rob_sget(s3, 7) == 2 ? 1 : 0) in
  let s5 = ghyg_st_check(s4, w24_rob_sget(s4, 8) == 1 ? 1 : 0) in
  let s6 = ghyg_st_check(s5, w24_rob_sget(s5, 9) == 1 ? 1 : 0) in
  let s7 = ghyg_st_check(s6, w24_rob_sget(s6, 10) == 1 ? 1 : 0) in
  let s8 = ghyg_st_check(s7, w24_rob_sget(s7, 11) == 1 ? 1 : 0) in
  let s9 = ghyg_st_check(s8, w24_rob_sget(s8, 12) == 1 ? 1 : 0) in
  let s10 = ghyg_st_check(s9, w24_rob_sget(s9, 13) == 1 ? 1 : 0) in
  let s11 = ghyg_st_check(s10, w24_rob_sget(s10, 14) == 2 ? 1 : 0) in
  let p1 = ghyg_buf_put4(b, 0, 88, 50, 53, 53) in
  let p2 = ghyg_buf_put4(b, p1, 49, 57, 10, 32) in
  let s12 = ghyg_st_check(s11, ghyg_pqc_scan_buf(s11, p2, 1) == 1 ? 1 : 0) in
  let q1 = ghyg_buf_put4(b, 0, 47, 47, 32, 88) in
  let q2 = ghyg_buf_put4(b, q1, 50, 53, 53, 49) in
  let q3 = ghyg_buf_put4(b, q2, 57, 10, 77, 76) in
  let q4 = ghyg_buf_put4(b, q3, 45, 68, 83, 65) in
  let s13 = ghyg_st_check(s12, ghyg_pqc_scan_buf(s12, q4, 1) == 0 ? 1 : 0) in
  let r1 = ghyg_buf_put4(b, 0, 115, 121, 115, 95) in
  let r2 = ghyg_buf_put4(b, r1, 111, 112, 101, 110) in
  let r3 = ghyg_buf_put4(b, r2, 97, 116, 40, 48) in
  let r4 = ghyg_buf_put4(b, r3, 44, 112, 44, 48) in
  let r5 = ghyg_buf_put4(b, r4, 41, 10, 32, 32) in
  let s14 = ghyg_st_check(s13, ghyg_oa_scan_buf(s13, r5) == 1 ? 1 : 0) in
  let t1 = ghyg_buf_put4(b, 0, 115, 121, 115, 95) in
  let t2 = ghyg_buf_put4(b, t1, 111, 112, 101, 110) in
  let t3 = ghyg_buf_put4(b, t2, 97, 116, 40, 48) in
  let t4 = ghyg_buf_put4(b, t3, 44, 47, 112, 114) in
  let t5 = ghyg_buf_put4(b, t4, 111, 99, 47, 120) in
  let t6 = ghyg_buf_put4(b, t5, 44, 48, 41, 10) in
  let s15 = ghyg_st_check(s14, ghyg_oa_scan_buf(s14, t6) == 0 ? 1 : 0) in
  let u1 = ghyg_buf_put4(b, 0, 115, 121, 115, 95) in
  let u2 = ghyg_buf_put4(b, u1, 97, 99, 99, 101) in
  let u3 = ghyg_buf_put4(b, u2, 112, 116, 40, 41) in
  let s16 = ghyg_st_check(s15, ghyg_nt_scan_buf(s15, u3, 0) == 1 ? 1 : 0) in
  let v1 = ghyg_buf_put4(b, u3, 32, 83, 79, 95) in
  let v2 = ghyg_buf_put4(b, v1, 82, 67, 86, 84) in
  let v3 = ghyg_buf_put4(b, v2, 73, 77, 69, 79) in
  let v4 = ghyg_buf_put4(b, v3, 32, 83, 79, 95) in
  let v5 = ghyg_buf_put4(b, v4, 83, 78, 68, 84) in
  let v6 = ghyg_buf_put4(b, v5, 73, 77, 69, 79) in
  let v7 = ghyg_buf_put4(b, v6, 32, 105, 103, 110) in
  let v8 = ghyg_buf_put4(b, v7, 111, 114, 101, 95) in
  let v9 = ghyg_buf_put4(b, v8, 115, 105, 103, 112) in
  let v10 = ghyg_buf_put4(b, v9, 105, 112, 101, 10) in
  let s17 = ghyg_st_check(s16, ghyg_nt_scan_buf(s16, v10, 0) == 0 ? 1 : 0) in
  let sw1 = ghyg_buf_put4(b, 0, 115, 121, 115, 95) in
  let sw2 = ghyg_buf_put4(b, sw1, 119, 114, 105, 116) in
  let sw3 = ghyg_buf_put4(b, sw2, 101, 40, 99, 102) in
  let sw4 = ghyg_buf_put4(b, sw3, 100, 44, 32, 120) in
  let s18 = ghyg_st_check(s17, ghyg_sw_scan_buf(s17, sw4, 0, 0) == 1 ? 1 : 0) in
  let sw5 = ghyg_buf_put4(b, sw4, 32, 119, 114, 105) in
  let sw6 = ghyg_buf_put4(b, sw5, 116, 101, 95, 97) in
  let sw7 = ghyg_buf_put4(b, sw6, 108, 108, 95, 115) in
  let sw8 = ghyg_buf_put4(b, sw7, 116, 101, 112, 40) in
  let s19 = ghyg_st_check(s18, ghyg_sw_scan_buf(s18, sw8, 0, 1) == 0 ? 1 : 0) in
  let gwo_0 = ghyg_buf_put4(b, 0, 103, 104, 95, 119) in
  let gwo_1 = ghyg_buf_put4(b, gwo_0, 114, 105, 116, 101) in
  let gwo_2 = ghyg_buf_put4(b, gwo_1, 95, 97, 108, 108) in
  let gwo_3 = ghyg_buf_put4(b, gwo_2, 32, 48, 32, 45) in
  let gwo_4 = ghyg_buf_put4(b, gwo_3, 32, 52, 32, 48) in
  let gwo_5 = ghyg_buf_put4(b, gwo_4, 32, 45, 32, 49) in
  let gwo_6 = ghyg_buf_put4(b, gwo_5, 49, 32, 71, 87) in
  let gwo_7 = ghyg_buf_put4(b, gwo_6, 95, 72, 84, 84) in
  let gwo_8 = ghyg_buf_put4(b, gwo_7, 80, 95, 68, 82) in
  let gwo_9 = ghyg_buf_put4(b, gwo_8, 65, 73, 78, 95) in
  let gwo_10 = ghyg_buf_put4(b, gwo_9, 79, 75, 32, 103) in
  let gwo_11 = ghyg_buf_put4(b, gwo_10, 104, 95, 105, 103) in
  let gwo_12 = ghyg_buf_put4(b, gwo_11, 110, 111, 114, 101) in
  let gwo_13 = ghyg_buf_put4(b, gwo_12, 95, 115, 105, 103) in
  let gwo_14 = ghyg_buf_put4(b, gwo_13, 112, 105, 112, 101) in
  let gwo_15 = ghyg_buf_put4(b, gwo_14, 32, 32, 32, 32) in
  let s20 = ghyg_st_check(s19, ghyg_sl_gw_scan_buf(s19, gwo_15) == 0 ? 1 : 0) in
  let gwb_0 = ghyg_buf_put4(b, gwo_15, 111, 112, 101, 110) in
  let gwb_1 = ghyg_buf_put4(b, gwb_0, 97, 116, 40, 32) in
  let s21 = ghyg_st_check(s20, ghyg_sl_gw_scan_buf(s20, gwb_1) == 1 ? 1 : 0) in
  let mpo_0 = ghyg_buf_put4(b, 0, 109, 112, 95, 119) in
  let mpo_1 = ghyg_buf_put4(b, mpo_0, 114, 105, 116, 101) in
  let mpo_2 = ghyg_buf_put4(b, mpo_1, 95, 97, 108, 108) in
  let mpo_3 = ghyg_buf_put4(b, mpo_2, 32, 109, 112, 95) in
  let mpo_4 = ghyg_buf_put4(b, mpo_3, 105, 103, 110, 111) in
  let mpo_5 = ghyg_buf_put4(b, mpo_4, 114, 101, 95, 115) in
  let mpo_6 = ghyg_buf_put4(b, mpo_5, 105, 103, 112, 105) in
  let mpo_7 = ghyg_buf_put4(b, mpo_6, 112, 101, 32, 32) in
  let s22 = ghyg_st_check(s21, ghyg_sl_mp_scan_buf(s21, mpo_7) == 0 ? 1 : 0) in
  let mpb_0 = ghyg_buf_put4(b, 0, 109, 112, 95, 119) in
  let mpb_1 = ghyg_buf_put4(b, mpb_0, 114, 105, 116, 101) in
  let mpb_2 = ghyg_buf_put4(b, mpb_1, 95, 97, 108, 108) in
  let mpb_3 = ghyg_buf_put4(b, mpb_2, 32, 32, 32, 32) in
  let s23 = ghyg_st_check(s22, ghyg_sl_mp_scan_buf(s22, mpb_3) == 1 ? 1 : 0) in
  let ex_h = ghyg_buf_put4(b, 0, 65, 66, 67, 68) in
  let ex_h2 = ghyg_buf_put4(b, ex_h, 69, 70, 71, 72) in
  let ex_n1 = ghyg_buf_put4(b, 16, 67, 68, 69, 0) in
  let ex_n2 = ghyg_buf_put4(b, 24, 90, 90, 90, 0) in
  let s24 = ghyg_st_check(s23, ghyg_expect_buf(s23, ex_h2 + (ex_n1 & 0), b + 16, 3) == 1 ? 1 : 0) in
  let s25 = ghyg_st_check(s24, ghyg_expect_buf(s24, ex_h2 + (ex_n2 & 0), b + 24, 3) == 0 ? 1 : 0) in
  let fm1_0 = ghyg_buf_put4(b, 0, 49, 48, 48, 54) in
  let fm1_1 = ghyg_buf_put4(b, fm1_0, 52, 52, 32, 97) in
  let fm1_2 = ghyg_buf_put4(b, fm1_1, 9, 102, 111, 111) in
  let fm1_3 = ghyg_buf_put4(b, fm1_2, 46, 103, 115, 10) in
  let fm1_4 = ghyg_buf_put4(b, fm1_3, 49, 50, 48, 48) in
  let fm1_5 = ghyg_buf_put4(b, fm1_4, 48, 48, 32, 98) in
  let fm1_6 = ghyg_buf_put4(b, fm1_5, 9, 98, 97, 114) in
  let fm1_7 = ghyg_buf_put4(b, fm1_6, 46, 103, 115, 10) in
  let s26 = ghyg_st_check(s25, ghyg_filter_mode100644_buf(s25, fm1_7, 0) == 1 ? 1 : 0) in
  let fm2_0 = ghyg_buf_put4(b, 0, 49, 50, 48, 48) in
  let fm2_1 = ghyg_buf_put4(b, fm2_0, 48, 48, 32, 98) in
  let fm2_2 = ghyg_buf_put4(b, fm2_1, 9, 98, 97, 114) in
  let fm2_3 = ghyg_buf_put4(b, fm2_2, 46, 103, 115, 10) in
  let s27 = ghyg_st_check(s26, ghyg_filter_mode100644_buf(s26, fm2_3, 0) == 0 ? 1 : 0) in
  let pass = w24_rob_sget(s27, 18) in
  let fail = w24_rob_sget(s27, 19) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s27, 0, 0), 71, 83, 95, 72) in
  let o1 = w24_rob_ob_put4(o0, 89, 71, 95, 84) in
  let o2 = w24_rob_ob_put4(o1, 69, 83, 84, 32) in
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

/// Exact NUL-terminated match for --selftest CLI flag.
fn w24_rob_is_selftest_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;

/// Exact NUL-terminated match for audit-tmp subcommand.
fn is_audit_tmp(p:int) -> int =
  (ub(p, 0) == 97 && ub(p, 1) == 117 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 109 && ub(p, 8) == 112 && ub(p, 9) == 0) ? 1 : 0;

/// Exact NUL-terminated match for audit-tree subcommand.
fn is_audit_tree(p:int) -> int =
  (ub(p, 0) == 97 && ub(p, 1) == 117 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 45 && ub(p, 6) == 116 && ub(p, 7) == 114 && ub(p, 8) == 101 && ub(p, 9) == 101 && ub(p, 10) == 0) ? 1 : 0;

/// Exact NUL-terminated match for scan-pqc-only subcommand.
fn is_scan_pqc_only(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 45 &&
   ub(p, 5) == 112 && ub(p, 6) == 113 && ub(p, 7) == 99 && ub(p, 8) == 45 &&
   ub(p, 9) == 111 && ub(p, 10) == 110 && ub(p, 11) == 108 && ub(p, 12) == 121 && ub(p, 13) == 0) ? 1 : 0;

/// Exact NUL-terminated match for scan-openat-nofollow subcommand.
fn is_scan_openat_nf(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 45 &&
   ub(p, 5) == 111 && ub(p, 6) == 112 && ub(p, 7) == 101 && ub(p, 8) == 110 && ub(p, 9) == 97 && ub(p, 10) == 116 && ub(p, 11) == 45 &&
   ub(p, 12) == 110 && ub(p, 13) == 111 && ub(p, 14) == 102 && ub(p, 15) == 111 && ub(p, 16) == 108 && ub(p, 17) == 108 && ub(p, 18) == 111 && ub(p, 19) == 119 && ub(p, 20) == 0) ? 1 : 0;

/// Exact NUL-terminated match for scan-net-timeout subcommand.
fn is_scan_net_timeout(p:int) -> int =
  (ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 45 &&
   ub(p, 5) == 110 && ub(p, 6) == 101 && ub(p, 7) == 116 && ub(p, 8) == 45 &&
   ub(p, 9) == 116 && ub(p, 10) == 105 && ub(p, 11) == 109 && ub(p, 12) == 101 && ub(p, 13) == 111 && ub(p, 14) == 117 && ub(p, 15) == 116 && ub(p, 16) == 0) ? 1 : 0;

fn w34_rob_is_all_prof(p:int, n:int) -> int = 0;


// ============================================================================
// --state-orphan-gc: pure-GS zero-libc replacement for state-orphan-gc-gs.sh
// Scans <dir> for .*.tmp / .*.tmp.* regular root-owned files with age >= min_age
// Fixes live script bug where literal "age=s" was emitted instead of age=<n>s.
// Scratch region inside 4 MiB st buffer (offset 3145728 = 3 MiB):
//   +0     (16 B):   timespec for clock_gettime(CLOCK_REALTIME)
//   +16    (256 B):  struct stat for lstat
//   +272   (512 B):  dir_buf (NUL-terminated, max 511 B)
//   +784   (1024 B): full_path (<dir>/<name> NUL-terminated)
//   +1808  (4096 B): getdents64 buffer
//   +5904  (128 B):  u64 slots:
//     0:dir_len 8:min_age 16:dry_run 24:now 32:cand 40:skip 48:removed
//     56:fd 64:pos 72:nread 80:parse_err 88:expect_arg 96:done
// ============================================================================

/// Exact NUL-terminated match for --state-orphan-gc flag.
fn is_state_orphan_gc(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 116 &&
   ub(p, 4) == 97 && ub(p, 5) == 116 && ub(p, 6) == 101 && ub(p, 7) == 45 &&
   ub(p, 8) == 111 && ub(p, 9) == 114 && ub(p, 10) == 112 && ub(p, 11) == 104 &&
   ub(p, 12) == 97 && ub(p, 13) == 110 && ub(p, 14) == 45 && ub(p, 15) == 103 &&
   ub(p, 16) == 99 && ub(p, 17) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --dry-run flag.
fn sogc_is_dry_run(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 114 &&
   ub(p, 4) == 121 && ub(p, 5) == 45 && ub(p, 6) == 114 && ub(p, 7) == 117 &&
   ub(p, 8) == 110 && ub(p, 9) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --apply flag.
fn sogc_is_apply(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 97 && ub(p, 3) == 112 &&
   ub(p, 4) == 112 && ub(p, 5) == 108 && ub(p, 6) == 121 && ub(p, 7) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --dir flag.
fn sogc_is_dir(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 &&
   ub(p, 4) == 114 && ub(p, 5) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --min-age flag.
fn sogc_is_min_age(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 105 &&
   ub(p, 4) == 110 && ub(p, 5) == 45 && ub(p, 6) == 97 && ub(p, 7) == 103 &&
   ub(p, 8) == 101 && ub(p, 9) == 0) ? 1 : 0;

/// Copy one byte from source pointer encoded in state slot into destination buffer.
effect(mmap) fn sogc_cp_step(acc:int, i:int, sc:int) -> int =
  let dst = buf_u64(sc, 0) in
  let src = buf_u64(sc, 8) in
  let _w = buf_set_byte(dst, i, ub(src, i)) in
  acc + (_w & 0);

/// Copy len bytes from src into dst and append a NUL terminator.
effect(mmap) fn sogc_copy_cstr(dst:int, src:int, len:int, sc:int) -> int =
  let _c = buf_set_u64(sc, 0, dst) + buf_set_u64(sc, 8, src) in
  let _l = len > 0 ? iterate(sogc_cp_step, len, 0, sc) : 0 in
  let _z = buf_set_byte(dst, len, 0) in
  len + ((_c + _l + _z) & 0);

/// Strict decimal unsigned integer step returning -1 on any non-digit byte.
effect(mmap) fn sogc_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let c = ub(p, i) in
    (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - 1)
  );

/// Parse a NUL-terminated non-negative integer strictly (1..18 ASCII digits), or -1.
effect(mmap) fn sogc_parse_uint_strict(p:int) -> int =
  let l = bslice_cstr_len(p, 32) in
  (l <= 0 || l > 18) ? (0 - 1) : iterate(sogc_uint_step, l, 0, p);

/// Check whether basename[0..nlen-1] matches .*.tmp or .*.tmp.* at index i.
effect(mmap) fn sogc_tmp_scan_step(found:int, i:int, cfg:int) -> int =
  found != 0 ? 1 : (
    let p = buf_u64(cfg, 0) in
    let nlen = buf_u64(cfg, 8) in
    let pos = i + 1 in
    (pos + 4 <= nlen &&
     ub(p, pos) == 46 && ub(p, pos + 1) == 116 && ub(p, pos + 2) == 109 && ub(p, pos + 3) == 112 &&
     (pos + 4 == nlen || ub(p, pos + 4) == 46)) ? 1 : 0
  );

/// Returns 1 if basename matches .*.tmp or .*.tmp.* pattern, else 0.
effect(mmap) fn sogc_is_orphan_name(p:int, nlen:int, cfg:int) -> int =
  (nlen < 5 || ub(p, 0) != 46) ? 0 : (
    let _c = buf_set_u64(cfg, 0, p) + buf_set_u64(cfg, 8, nlen) in
    iterate(sogc_tmp_scan_step, nlen - 4, 0, cfg) + (_c & 0)
  );

/// Write default "/var/lib/server-storage-gc" directory path into dst and return length 26.
effect(mmap) fn sogc_put_default_dir(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 0) in
  26 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Parse one CLI argument at index (i + 2) for --state-orphan-gc mode.
effect(mmap) fn sogc_parse_arg_step(acc:int, i:int, base:int) -> int =
  let slots = base + 5904 in
  buf_u64(slots, 80) != 0 ? acc : (
    let p = cli_argv_ptr(i + 2) in
    let exp = buf_u64(slots, 88) in
    exp == 1 ? (
      let dl = bslice_cstr_len(p, 512) in
      (dl <= 0 || dl >= 512) ? (acc + (buf_set_u64(slots, 80, 1) & 0)) : (
        let _cp = sogc_copy_cstr(base + 272, p, dl, base + 6032) in
        acc + ((buf_set_u64(slots, 0, dl) + buf_set_u64(slots, 88, 0) + _cp) & 0)
      )
    ) :
    exp == 2 ? (
      let v = sogc_parse_uint_strict(p) in
      v < 0 ? (acc + (buf_set_u64(slots, 80, 1) & 0)) :
      (acc + ((buf_set_u64(slots, 8, v) + buf_set_u64(slots, 88, 0)) & 0))
    ) :
    sogc_is_dry_run(p) == 1 ? (acc + (buf_set_u64(slots, 16, 1) & 0)) :
    sogc_is_apply(p) == 1 ? (acc + (buf_set_u64(slots, 16, 0) & 0)) :
    sogc_is_dir(p) == 1 ? (acc + (buf_set_u64(slots, 88, 1) & 0)) :
    sogc_is_min_age(p) == 1 ? (acc + (buf_set_u64(slots, 88, 2) & 0)) :
    (acc + (buf_set_u64(slots, 80, 1) & 0))
  );

/// Emit one directory entry candidate line and optional unlink when dry_run == 0.
effect(mmap, write, lstat, unlinkat) fn sogc_handle_entry(base:int, st:int, np:int, nl:int) -> int =
  let slots = base + 5904 in
  let dirp = base + 272 in
  let dl = buf_u64(slots, 0) in
  let fp = base + 784 in
  let sc = base + 6032 in
  (dl + 1 + nl >= 1024) ? 0 : (
    let _c0 = sogc_copy_cstr(fp, dirp, dl, sc) in
    let _sl = buf_set_byte(fp, dl, 47) in
    let _c1 = sogc_copy_cstr(fp + dl + 1, np, nl, sc) in
    let sb = base + 16 in
    let lr = sys_lstat(fp + ((_c0 + _sl + _c1) & 0), sb) in
    lr != 0 ? 0 : (
      let mode = buf_u64(sb, 24) & 61440 in
      let is_sym = mode == 40960 ? 1 : 0 in
      let is_reg = mode == 32768 ? 1 : 0 in
      let uid = buf_u64(sb, 28) & 4294967295 in
      let mt = buf_u64(sb, 88) in
      let now = buf_u64(slots, 24) in
      let age = now > mt ? (now - mt) : 0 in
      let min_age = buf_u64(slots, 8) in
      let dec = (is_sym == 0 && is_reg == 1 && uid == 0 && age >= min_age) ? 1 : 0 in
      dec == 1 ? (
        let _cc = buf_set_u64(slots, 32, buf_u64(slots, 32) + 1) in
        let dry = buf_u64(slots, 16) in
        let fd = buf_u64(slots, 56) in
        let ur = dry == 0 ? sys_unlinkat(fd, np, 0) : 1 in
        let _rm = ur == 0 ? buf_set_u64(slots, 48, buf_u64(slots, 48) + 1) : 0 in
        let _w0 = sys_write(1, "ORPHAN_CANDIDATE name=", 22) in
        let _w1 = sys_write(1, np, nl) in
        let _w2 = sys_write(1, " age=", 5) in
        let o0 = w24_rob_ob_put(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), age), 115) in
        let o1 = w24_rob_ob_put(o0, 10) in
        let _fl = w24_rob_ob_flush(o1) in
        (_cc + _rm + _w0 + _w1 + _w2 + _fl) & 0
      ) : (
        let _sk = buf_set_u64(slots, 40, buf_u64(slots, 40) + 1) in
        _sk & 0
      )
    )
  );

/// Process one linux_dirent64 record inside the current getdents64 batch.
effect(mmap, write, lstat, unlinkat) fn sogc_walk_batch_step(acc:int, i:int, st:int) -> int =
  let base = st + 3145728 in
  let slots = base + 5904 in
  let pos = buf_u64(slots, 64) in
  let nr = buf_u64(slots, 72) in
  pos >= nr ? acc : (
    let db = base + 1808 in
    let reclen = ub(db, pos + 16) | (ub(db, pos + 17) << 8) in
    reclen <= 0 ? (acc + (buf_set_u64(slots, 64, nr) & 0)) : (
      let np = db + pos + 19 in
      let nl = bslice_cstr_len(np, 256) in
      let _h = (nl >= 5 && nl < 256 && sogc_is_orphan_name(np, nl, base + 6032) == 1)
        ? sogc_handle_entry(base, st, np, nl) : 0 in
      let _np = buf_set_u64(slots, 64, pos + reclen) in
      acc + ((_h + _np) & 0)
    )
  );

/// Read and process one getdents64 batch from the open directory fd.
effect(getdents64, mmap, write, lstat, unlinkat) fn sogc_read_dir_step(acc:int, i:int, st:int) -> int =
  let base = st + 3145728 in
  let slots = base + 5904 in
  buf_u64(slots, 96) != 0 ? acc : (
    let fd = buf_u64(slots, 56) in
    let nr = sys_getdents64(fd, base + 1808, 4096) in
    nr <= 0 ? (acc + (buf_set_u64(slots, 96, 1) & 0)) : (
      let _z = buf_set_u64(slots, 64, 0) + buf_set_u64(slots, 72, nr) in
      let _w = iterate(sogc_walk_batch_step, 512, 0, st) in
      acc + ((_z + _w) & 0)
    )
  );

/// Entry point for --state-orphan-gc mode returning process exit code (0 or 64).
effect(openat, close, getdents64, lstat, clock_gettime, unlinkat, write, mmap) fn sogc_run(st:int, argc:int) -> int =
  let base = st + 3145728 in
  let slots = base + 5904 in
  let d0 = sogc_put_default_dir(base + 272) in
  let _i0 = buf_set_u64(slots, 0, d0) + buf_set_u64(slots, 8, 21600) + buf_set_u64(slots, 16, 1) in
  let _i1 = buf_set_u64(slots, 32, 0) + buf_set_u64(slots, 40, 0) + buf_set_u64(slots, 48, 0) in
  let _i2 = buf_set_u64(slots, 80, 0) + buf_set_u64(slots, 88, 0) + buf_set_u64(slots, 96, 0) in
  let _pa = argc > 2 ? iterate(sogc_parse_arg_step, argc - 2, 0, base) : 0 in
  let perr = buf_u64(slots, 80) + buf_u64(slots, 88) + ((_i0 + _i1 + _i2 + _pa) & 0) in
  perr != 0 ? (
    let _e = sys_write(2, "FAIL[state-orphan-gc]: invalid or incomplete arguments | WHY: strict parser rejected CLI flags | FIX: use --state-orphan-gc [--dry-run|--apply] [--dir <path>] [--min-age <sec>]\n", 177) in
    64 + (_e & 0)
  ) : (
    let dirp = base + 272 in
    let dl = buf_u64(slots, 0) in
    let sb = base + 16 in
    let lr = sys_lstat(dirp, sb) in
    lr != 0 ? (
      let _w0 = sys_write(1, "STATE_ORPHAN_GS_AUDIT=OK root_missing=", 38) in
      let _w1 = sys_write(1, dirp, dl) in
      let _w2 = sys_write(1, "\n", 1) in
      (_w0 + _w1 + _w2) & 0
    ) : (
      let fd = sys_openat(0 - 100, dirp, 720896, 0) in
      fd < 0 ? (
        let _e = sys_write(2, "FAIL[state-orphan-gc]: cannot open target directory | WHY: openat(O_DIRECTORY|O_NOFOLLOW) failed | FIX: verify --dir is a real readable directory\n", 146) in
        64 + (_e & 0)
      ) : (
        let ts = base in
        let _ct = sys_clock_gettime(0, ts) in
        let now = buf_u64(ts, 0) + (_ct & 0) in
        let _s = buf_set_u64(slots, 24, now) + buf_set_u64(slots, 56, fd) in
        let _rd = iterate(sogc_read_dir_step, 512, 0, st) in
        let _cl = sys_close(fd + ((_s + _rd) & 0)) in
        let dry = buf_u64(slots, 16) in
        let _w0 = sys_write(1, "STATE_ORPHAN_GS_AUDIT=OK root=", 30) in
        let _w1 = sys_write(1, dirp, dl) in
        let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 32, 99, 97, 110) in
        let o1 = w24_rob_ob_put4(o0, 100, 105, 100, 97) in
        let o2 = w24_rob_ob_put4(o1, 116, 101, 115, 61) in
        let o3 = w24_rob_ob_put_int(o2, buf_u64(slots, 32)) in
        let o4 = w24_rob_ob_put4(o3, 32, 115, 107, 105) in
        let o5 = w24_rob_ob_put4(o4, 112, 112, 101, 100) in
        let o6 = w24_rob_ob_put_int(w24_rob_ob_put(o5, 61), buf_u64(slots, 40)) in
        let o7 = dry == 0 ? w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put4(w24_rob_ob_put4(o6, 32, 114, 101, 109), 111, 118, 101, 100), 61), buf_u64(slots, 48)) : o6 in
        let o8 = w24_rob_ob_put(o7, 10) in
        let _fl = w24_rob_ob_flush(o8) in
        (_cl + _w0 + _w1 + _fl) & 0
      )
    )
  );



// ============================================================================
// --project-namespace-audit: pure-GS zero-libc port of project-namespace-gs.sh --audit
// Read-only top-level namespace audit of <root> (default /srv/projects) against
// hardcoded allowlist (AGENTS.md, AGENT_BACKLOG.md) + YAML allowed_top_level_files.
// Scratch layout inside base = st + 3145728:
//   +0     (16 B):    timespec
//   +16    (256 B):   struct stat
//   +272   (512 B):   dir_buf
//   +784   (1024 B):  full_path
//   +1808  (4096 B):  getdents64 buffer
//   +5904  (192 B):   u64 slots
//   +6096  (64 B):    copy scratch
//   +6160  (512 B):   policy_path
//   +6672  (65536 B): policy_buf
// ============================================================================

/// Exact NUL-terminated match for --project-namespace-audit flag.
fn is_project_namespace_audit(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 114 &&
   ub(p, 4) == 111 && ub(p, 5) == 106 && ub(p, 6) == 101 && ub(p, 7) == 99 &&
   ub(p, 8) == 116 && ub(p, 9) == 45 && ub(p, 10) == 110 && ub(p, 11) == 97 &&
   ub(p, 12) == 109 && ub(p, 13) == 101 && ub(p, 14) == 115 && ub(p, 15) == 112 &&
   ub(p, 16) == 97 && ub(p, 17) == 99 && ub(p, 18) == 101 && ub(p, 19) == 45 &&
   ub(p, 20) == 97 && ub(p, 21) == 117 && ub(p, 22) == 100 && ub(p, 23) == 105 &&
   ub(p, 24) == 116 && ub(p, 25) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --check-root flag.
fn pna_is_check_root(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 99 && ub(p, 3) == 104 &&
   ub(p, 4) == 101 && ub(p, 5) == 99 && ub(p, 6) == 107 && ub(p, 7) == 45 &&
   ub(p, 8) == 114 && ub(p, 9) == 111 && ub(p, 10) == 111 && ub(p, 11) == 116 &&
   ub(p, 12) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --policy flag.
fn pna_is_policy(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 111 &&
   ub(p, 4) == 108 && ub(p, 5) == 105 && ub(p, 6) == 99 && ub(p, 7) == 121 &&
   ub(p, 8) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --grace flag.
fn pna_is_grace(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 103 && ub(p, 3) == 114 &&
   ub(p, 4) == 97 && ub(p, 5) == 99 && ub(p, 6) == 101 && ub(p, 7) == 0) ? 1 : 0;

/// Write default "/srv/projects" root path into dst and return length 13.
effect(mmap) fn pna_put_default_dir(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 112) + buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 111) in
  let _2 = buf_set_byte(dst, 8, 106) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 116) in
  let _3 = buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 0) in
  13 + ((_0 + _1 + _2 + _3) & 0);

/// Write default "/opt/server-storage-gc/policy.yaml" path into dst and return length 34.
effect(mmap) fn pna_put_default_policy(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 112) + buf_set_byte(dst, 3, 116) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 115) + buf_set_byte(dst, 6, 101) + buf_set_byte(dst, 7, 114) in
  let _2 = buf_set_byte(dst, 8, 118) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 114) + buf_set_byte(dst, 11, 45) in
  let _3 = buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 116) + buf_set_byte(dst, 14, 111) + buf_set_byte(dst, 15, 114) in
  let _4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 103) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 45) in
  let _5 = buf_set_byte(dst, 20, 103) + buf_set_byte(dst, 21, 99) + buf_set_byte(dst, 22, 47) + buf_set_byte(dst, 23, 112) in
  let _6 = buf_set_byte(dst, 24, 111) + buf_set_byte(dst, 25, 108) + buf_set_byte(dst, 26, 105) + buf_set_byte(dst, 27, 99) in
  let _7 = buf_set_byte(dst, 28, 121) + buf_set_byte(dst, 29, 46) + buf_set_byte(dst, 30, 121) + buf_set_byte(dst, 31, 97) in
  let _8 = buf_set_byte(dst, 32, 109) + buf_set_byte(dst, 33, 108) + buf_set_byte(dst, 34, 0) in
  34 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

/// Hardcoded fail-safe allowlist for AGENTS.md and AGENT_BACKLOG.md.
fn pna_is_hardcoded_allowed(p:int, nlen:int) -> int =
  (nlen == 9 &&
   ub(p, 0) == 65 && ub(p, 1) == 71 && ub(p, 2) == 69 && ub(p, 3) == 78 &&
   ub(p, 4) == 84 && ub(p, 5) == 83 && ub(p, 6) == 46 && ub(p, 7) == 109 &&
   ub(p, 8) == 100) ? 1 :
  (nlen == 16 &&
   ub(p, 0) == 65 && ub(p, 1) == 71 && ub(p, 2) == 69 && ub(p, 3) == 78 &&
   ub(p, 4) == 84 && ub(p, 5) == 95 && ub(p, 6) == 66 && ub(p, 7) == 65 &&
   ub(p, 8) == 67 && ub(p, 9) == 75 && ub(p, 10) == 76 && ub(p, 11) == 79 &&
   ub(p, 12) == 71 && ub(p, 13) == 46 && ub(p, 14) == 109 && ub(p, 15) == 100) ? 1 : 0;

/// Returns 1 if buf[pos..] starts with "  allowed_top_level_files:".
fn pna_line_is_allowed_sec(buf:int, pos:int, blen:int) -> int =
  (pos + 26 <= blen &&
   ub(buf, pos) == 32 && ub(buf, pos + 1) == 32 && ub(buf, pos + 2) == 97 &&
   ub(buf, pos + 3) == 108 && ub(buf, pos + 4) == 108 && ub(buf, pos + 5) == 111 &&
   ub(buf, pos + 6) == 119 && ub(buf, pos + 7) == 101 && ub(buf, pos + 8) == 100 &&
   ub(buf, pos + 9) == 95 && ub(buf, pos + 10) == 116 && ub(buf, pos + 11) == 111 &&
   ub(buf, pos + 12) == 112 && ub(buf, pos + 13) == 95 && ub(buf, pos + 14) == 108 &&
   ub(buf, pos + 15) == 101 && ub(buf, pos + 16) == 118 && ub(buf, pos + 17) == 101 &&
   ub(buf, pos + 18) == 108 && ub(buf, pos + 19) == 95 && ub(buf, pos + 20) == 102 &&
   ub(buf, pos + 21) == 105 && ub(buf, pos + 22) == 108 && ub(buf, pos + 23) == 101 &&
   ub(buf, pos + 24) == 115 && ub(buf, pos + 25) == 58) ? 1 : 0;

/// Returns 1 if byte is ASCII lowercase letter or underscore.
fn pna_is_key_char(c:int) -> int =
  ((c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// Returns 1 if byte is whitespace or YAML quote stripped by project-namespace-gs.sh.
fn pna_is_strip_char(c:int) -> int =
  (c == 32 || c == 34 || c == 39 || c == 13) ? 1 : 0;

/// Advance index to end of line (LF or blen).
effect(mmap) fn pna_find_eol_step(pos:int, i:int, cfg:int) -> int =
  let blen = buf_u64(cfg, 112) in
  (pos >= blen || ub(buf_u64(cfg, 152), pos) == 10) ? pos : (pos + 1);

/// Compare one YAML list item line buf[start..eol) (stripping space/quote/CR) against name.
effect(mmap) fn pna_item_cmp_step(state:int, i:int, cfg:int) -> int =
  let pos = state & 65535 in
  let matched = (state >> 16) & 255 in
  let bad = state >> 24 in
  bad != 0 ? state : (
    let buf = buf_u64(cfg, 152) in
    let eol = buf_u64(cfg, 160) in
    let p = pos + i in
    p >= eol ? state : (
      let c = ub(buf, p) in
      pna_is_strip_char(c) == 1 ? state : (
        let nlen = buf_u64(cfg, 144) in
        let np = buf_u64(cfg, 136) in
        (matched >= nlen || ub(np, matched) != c) ? ((1 << 24) | (matched << 16) | pos) :
        (((matched + 1) << 16) | pos)
      )
    )
  );

/// Check whether buf[start..eol) matches name after stripping space/quotes/CR.
effect(mmap) fn pna_match_item(buf:int, start:int, eol:int, slots:int) -> int =
  let len = eol - start in
  (len <= 0 || len > 512) ? 0 : (
    let _c = buf_set_u64(slots, 152, buf) + buf_set_u64(slots, 160, eol) in
    let st = iterate(pna_item_cmp_step, len, start & 65535, slots) in
    let bad = st >> 24 in
    let matched = (st >> 16) & 255 in
    let nlen = buf_u64(slots, 144) in
    (bad == 0 && matched == nlen) ? 1 : (0 + (_c & 0))
  );

/// One line step scanning policy_buf for target basename inside allowed_top_level_files.
effect(mmap) fn pna_policy_line_step(pos:int, i:int, base:int) -> int =
  let slots = base + 5904 in
  let blen = buf_u64(slots, 112) in
  (pos >= blen || buf_u64(slots, 128) != 0) ? pos : (
    let pbuf = base + 6672 in
    let _s = buf_set_u64(slots, 152, pbuf) in
    let eol = iterate(pna_find_eol_step, 512, pos, slots) in
    let next_pos = eol < blen ? (eol + 1) : blen in
    let in_sec = buf_u64(slots, 120) in
    pna_line_is_allowed_sec(pbuf, pos, blen) == 1 ? (
      next_pos + ((buf_set_u64(slots, 120, 1) + _s) & 0)
    ) :
    in_sec == 0 ? (next_pos + (_s & 0)) : (
      (pos + 4 <= eol &&
       ub(pbuf, pos) == 32 && ub(pbuf, pos + 1) == 32 &&
       ub(pbuf, pos + 2) == 45 && ub(pbuf, pos + 3) == 32) ? (
        let m = pna_match_item(pbuf, pos + 4, eol, slots) in
        let _f = m == 1 ? buf_set_u64(slots, 128, 1) : 0 in
        next_pos + ((_f + _s) & 0)
      ) :
      (pos + 3 <= eol &&
       ub(pbuf, pos) == 32 && ub(pbuf, pos + 1) == 32 &&
       pna_is_key_char(ub(pbuf, pos + 2)) == 1) ? (
        next_pos + ((buf_set_u64(slots, 120, 0) + _s) & 0)
      ) : (next_pos + (_s & 0))
    )
  );

/// Returns 1 if basename is allowed either hardcoded or via policy_buf.
effect(mmap) fn pna_is_allowed(base:int, namep:int, nlen:int) -> int =
  pna_is_hardcoded_allowed(namep, nlen) == 1 ? 1 : (
    let slots = base + 5904 in
    let blen = buf_u64(slots, 112) in
    blen <= 0 ? 0 : (
      let _i = buf_set_u64(slots, 120, 0) + buf_set_u64(slots, 128, 0) + buf_set_u64(slots, 136, namep) + buf_set_u64(slots, 144, nlen) in
      let _sc = iterate(pna_policy_line_step, 1024, 0, base) in
      buf_u64(slots, 128) + ((_i + _sc) & 0)
    )
  );

/// Parse one CLI argument at index (i + 2) for --project-namespace-audit mode.
effect(mmap) fn pna_parse_arg_step(acc:int, i:int, base:int) -> int =
  let slots = base + 5904 in
  buf_u64(slots, 80) != 0 ? acc : (
    let p = cli_argv_ptr(i + 2) in
    let exp = buf_u64(slots, 88) in
    exp == 1 ? (
      let dl = bslice_cstr_len(p, 512) in
      (dl <= 0 || dl >= 512) ? (acc + (buf_set_u64(slots, 80, 1) & 0)) : (
        let _cp = sogc_copy_cstr(base + 272, p, dl, base + 6096) in
        acc + ((buf_set_u64(slots, 0, dl) + buf_set_u64(slots, 88, 0) + _cp) & 0)
      )
    ) :
    exp == 2 ? (
      let pl = bslice_cstr_len(p, 512) in
      (pl <= 0 || pl >= 512) ? (acc + (buf_set_u64(slots, 80, 1) & 0)) : (
        let _cp = sogc_copy_cstr(base + 6160, p, pl, base + 6096) in
        acc + ((buf_set_u64(slots, 104, pl) + buf_set_u64(slots, 88, 0) + _cp) & 0)
      )
    ) :
    exp == 3 ? (
      let v = sogc_parse_uint_strict(p) in
      v < 0 ? (acc + (buf_set_u64(slots, 80, 1) & 0)) :
      (acc + ((buf_set_u64(slots, 8, v) + buf_set_u64(slots, 88, 0)) & 0))
    ) :
    sogc_is_dry_run(p) == 1 ? (acc + (buf_set_u64(slots, 16, 1) & 0)) :
    (pna_is_check_root(p) == 1 || sogc_is_dir(p) == 1) ? (acc + (buf_set_u64(slots, 88, 1) & 0)) :
    pna_is_policy(p) == 1 ? (acc + (buf_set_u64(slots, 88, 2) & 0)) :
    pna_is_grace(p) == 1 ? (acc + (buf_set_u64(slots, 88, 3) & 0)) :
    (acc + (buf_set_u64(slots, 80, 1) & 0))
  );

/// Process one directory entry inside getdents64 buffer for --project-namespace-audit.
effect(mmap) fn pna_entry_step(acc:int, i:int, st:int) -> int =
  let base = st + 3145728 in
  let slots = base + 5904 in
  let pos = buf_u64(slots, 64) in
  let nread = buf_u64(slots, 72) in
  pos >= nread ? acc : (
    let dent = base + 1808 + pos in
    let reclen = ub(dent, 16) + ub(dent, 17) * 256 in
    reclen <= 0 ? (acc + (buf_set_u64(slots, 64, nread) & 0)) : (
      let _np = buf_set_u64(slots, 64, pos + reclen) in
      let namep = dent + 19 in
      let nlen = bslice_cstr_len(namep, 256) in
      (nlen <= 0 || ub(namep, 0) == 46) ? (acc + (_np & 0)) : (
        let dirp = base + 272 in
        let dl = buf_u64(slots, 0) in
        let fp = base + 784 in
        (dl + 1 + nlen >= 1024) ? (acc + (_np & 0)) : (
          let _c0 = sogc_copy_cstr(fp, dirp, dl, base + 6096) in
          let _sl = buf_set_byte(fp, dl, 47) in
          let _c1 = sogc_copy_cstr(fp + dl + 1, namep, nlen, base + 6096) in
          let sb = base + 16 in
          let lr = sys_lstat(fp, sb) in
          lr != 0 ? (acc + ((_np + _c0 + _sl + _c1) & 0)) : (
            let mode = ub(sb, 24) + ub(sb, 25) * 256 + ub(sb, 26) * 65536 + ub(sb, 27) * 16777216 in
            let ftype = mode & 61440 in
            (ftype == 40960 || ftype == 16384) ? (
              let _k = buf_set_u64(slots, 32, buf_u64(slots, 32) + 1) in
              acc + ((_np + _c0 + _sl + _c1 + _k) & 0)
            ) :
            ftype != 32768 ? (acc + ((_np + _c0 + _sl + _c1) & 0)) : (
              let allowed = pna_is_allowed(base, namep, nlen) in
              let mtime = buf_u64(sb, 88) in
              let now = buf_u64(slots, 24) in
              let raw_age = now - mtime in
              let age = raw_age < 0 ? 0 : raw_age in
              let grace = buf_u64(slots, 8) in
              (allowed == 1 || age < grace) ? (
                let _k = buf_set_u64(slots, 32, buf_u64(slots, 32) + 1) in
                acc + ((_np + _c0 + _sl + _c1 + _k) & 0)
              ) : (
                let _q = buf_set_u64(slots, 40, buf_u64(slots, 40) + 1) in
                let _w0 = sys_write(1, "QUARANTINE_CANDIDATE file=", 26) in
                let _w1 = sys_write(1, namep, nlen) in
                let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 32, 97, 103, 101) in
                let o1 = w24_rob_ob_put(o0, 61) in
                let o2 = w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put_int(o1, age), 115), 10) in
                let _fl = w24_rob_ob_flush(o2) in
                acc + ((_np + _c0 + _sl + _c1 + _q + _w0 + _w1 + _fl) & 0)
              )
            )
          )
        )
      )
    )
  );

/// Read one getdents64 chunk and process entries for --project-namespace-audit.
effect(mmap) fn pna_read_dir_step(acc:int, i:int, st:int) -> int =
  let base = st + 3145728 in
  let slots = base + 5904 in
  buf_u64(slots, 72) == (0 - 1) ? acc : (
    let fd = buf_u64(slots, 56) in
    let nread = sys_getdents64(fd, base + 1808, 4096) in
    nread <= 0 ? (acc + (buf_set_u64(slots, 72, 0 - 1) & 0)) : (
      let _s = buf_set_u64(slots, 64, 0) + buf_set_u64(slots, 72, nread) in
      let _e = iterate(pna_entry_step, 512, 0, st) in
      acc + ((_s + _e) & 0)
    )
  );

/// Run --project-namespace-audit mode and return exit code (0 OK, 64 bad flags / open error).
effect(mmap) fn pna_run(st:int, argc:int) -> int =
  let base = st + 3145728 in
  let slots = base + 5904 in
  let d0 = pna_put_default_dir(base + 272) in
  let p0 = pna_put_default_policy(base + 6160) in
  let _i0 = buf_set_u64(slots, 0, d0) + buf_set_u64(slots, 8, 600) + buf_set_u64(slots, 16, 1) in
  let _i1 = buf_set_u64(slots, 32, 0) + buf_set_u64(slots, 40, 0) + buf_set_u64(slots, 72, 0) in
  let _i2 = buf_set_u64(slots, 80, 0) + buf_set_u64(slots, 88, 0) + buf_set_u64(slots, 104, p0) + buf_set_u64(slots, 112, 0) in
  let _pa = argc > 2 ? iterate(pna_parse_arg_step, argc - 2, 0, base) : 0 in
  let perr = buf_u64(slots, 80) + buf_u64(slots, 88) + ((_i0 + _i1 + _i2 + _pa) & 0) in
  perr != 0 ? (
    let _e = sys_write(2, "FAIL[project-namespace-audit]: invalid or incomplete arguments | WHY: strict parser rejected CLI flags | FIX: use --project-namespace-audit [--dry-run] [--check-root <dir>] [--policy <path>] [--grace <sec>]\n", 207) in
    64 + (_e & 0)
  ) : (
    let dirp = base + 272 in
    let dl = buf_u64(slots, 0) in
    let polp = base + 6160 in
    let pfd = sys_openat(0 - 100, polp, 131072, 0) in
    let plen = pfd < 0 ? 0 : (
      let nr = sys_read(pfd, base + 6672, 65535) in
      let _cl = sys_close(pfd) in
      (nr > 0 ? nr : 0) + (_cl & 0)
    ) in
    let _pb = buf_set_u64(slots, 112, plen) in
    let fd = sys_openat(0 - 100, dirp, 720896, 0) in
    fd < 0 ? (
      let _e = sys_write(2, "FAIL[project-namespace-audit]: cannot open target root directory | WHY: openat(O_DIRECTORY|O_NOFOLLOW) failed | FIX: verify --check-root is a real readable directory\n", 166) in
      64 + ((_e + _pb) & 0)
    ) : (
      let ts = base in
      let _ct = sys_clock_gettime(0, ts) in
      let now = buf_u64(ts, 0) + (_ct & 0) in
      let _s = buf_set_u64(slots, 24, now) + buf_set_u64(slots, 56, fd) in
      let _rd = iterate(pna_read_dir_step, 512, 0, st) in
      let _cl = sys_close(fd + ((_s + _rd + _pb) & 0)) in
      let _w0 = sys_write(1, "PROJECT_NAMESPACE_GS_AUDIT=OK root=", 35) in
      let _w1 = sys_write(1, dirp, dl) in
      let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 32, 107, 101, 101) in
      let o1 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o0, 112), 61), buf_u64(slots, 32)) in
      let o2 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o1, 32, 113, 117, 97), 114, 97, 110, 116), 105, 110, 101, 95) in
      let o3 = w24_rob_ob_put4(w24_rob_ob_put4(o2, 99, 97, 110, 100), 105, 100, 97, 116) in
      let o4 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o3, 101), 115), 61), buf_u64(slots, 40)) in
      let o5 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o4, 32, 119, 116, 95), 109, 111, 118, 101), 61, 48, 32, 114) in
      let o6 = w24_rob_ob_put4(w24_rob_ob_put4(o5, 101, 118, 105, 101), 119, 61, 48, 10) in
      let _fl = w24_rob_ob_flush(o6) in
      (_cl + _w0 + _w1 + _fl) & 0
    )
  );


/// Exact NUL-terminated match for --convergence-audit flag.
fn is_convergence_audit(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 99 && ub(p, 3) == 111 &&
   ub(p, 4) == 110 && ub(p, 5) == 118 && ub(p, 6) == 101 && ub(p, 7) == 114 &&
   ub(p, 8) == 103 && ub(p, 9) == 101 && ub(p, 10) == 110 && ub(p, 11) == 99 &&
   ub(p, 12) == 101 && ub(p, 13) == 45 && ub(p, 14) == 97 && ub(p, 15) == 117 &&
   ub(p, 16) == 100 && ub(p, 17) == 105 && ub(p, 18) == 116 && ub(p, 19) == 0) ? 1 : 0;

/// True iff byte is JSON whitespace (space, tab, LF, CR).
fn cva_is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Internal step for cva_skip_ws using scratch block sc.
effect(mmap) fn cva_skip_ws_step_sc(pos:int, i:int, sc:int) -> int =
  let blen = buf_u64(sc, 0) in
  let buf = buf_u64(sc, 8) in
  pos >= blen ? pos : (cva_is_ws(ub(buf, pos)) == 1 ? (pos + 1) : pos);

/// Return first non-whitespace index >= pos in buf[0..blen), using slot sc.
effect(mmap) fn cva_skip_ws(buf:int, pos:int, blen:int, sc:int) -> int =
  let _e = buf_set_u64(sc, 0, blen) in
  let _b = buf_set_u64(sc, 8, buf) in
  let rem = blen > pos ? (blen - pos) : 0 in
  let cap = rem > 4096 ? 4096 : rem in
  let _s = buf_set_u64(sc, 16, pos) in
  let r = iterate(cva_skip_ws_step_sc, cap, pos, sc) in
  r + ((_e + _b + _s) & 0);

/// Compare key[0..klen) against buf[pos..pos+klen).
effect(mmap) fn cva_eq_key_step(acc:int, j:int, sc:int) -> int =
  acc == 0 ? 0 : (
    let buf = buf_u64(sc, 8) in
    let pos = buf_u64(sc, 24) in
    let kp = buf_u64(sc, 32) in
    ub(buf, pos + j) == ub(kp, j) ? 1 : 0
  );

/// Scan buf[start..end) for JSON key "key": and return index right after ':', or -1.
effect(mmap) fn cva_find_key_step(acc:int, i:int, sc:int) -> int =
  acc >= 0 ? acc : (
    let buf = buf_u64(sc, 8) in
    let end = buf_u64(sc, 0) in
    let start = buf_u64(sc, 16) in
    let klen = buf_u64(sc, 40) in
    let p = start + i in
    (p + klen + 2 >= end) ? (0 - 1) : (
      (ub(buf, p) != 34 || ub(buf, p + klen + 1) != 34) ? (0 - 1) : (
        let _p = buf_set_u64(sc, 24, p + 1) in
        let eq = iterate(cva_eq_key_step, klen, 1, sc) in
        eq == 0 ? ((0 - 1) + (_p & 0)) : (
          let after_q = p + klen + 2 in
          let cpos = cva_skip_ws(buf, after_q, end, sc + 48) in
          (cpos < end && ub(buf, cpos) == 58) ? (cpos + 1 + (_p & 0)) : ((0 - 1) + (_p & 0))
        )
      )
    )
  );

/// Find byte offset immediately after ':' (whitespace skipped) for JSON key, or -1.
effect(mmap) fn cva_find_val_pos(buf:int, start:int, end:int, kp:int, klen:int, sc:int) -> int =
  let _0 = buf_set_u64(sc, 0, end) + buf_set_u64(sc, 8, buf) + buf_set_u64(sc, 16, start) in
  let _1 = buf_set_u64(sc, 32, kp) + buf_set_u64(sc, 40, klen) in
  let span = end > start ? (end - start) : 0 in
  let colon_after = iterate(cva_find_key_step, span, 0 - 1, sc) in
  colon_after < 0 ? ((0 - 1) + ((_0 + _1) & 0)) : (
    cva_skip_ws(buf, colon_after, end, sc + 48) + ((_0 + _1) & 0)
  );

/// Parse one decimal digit into accumulator (sc[0]=buf, sc[8]=end, sc[16]=pos, sc[24]=digits, sc[32]=neg).
effect(mmap) fn cva_pint_step(acc:int, i:int, sc:int) -> int =
  let buf = buf_u64(sc, 0) in
  let end = buf_u64(sc, 8) in
  let p = buf_u64(sc, 16) in
  p >= end ? acc : (
    let c = ub(buf, p) in
    (c < 48 || c > 57) ? acc : (
      let _p = buf_set_u64(sc, 16, p + 1) + buf_set_u64(sc, 24, buf_u64(sc, 24) + 1) in
      acc * 10 + (c - 48) + (_p & 0)
    )
  );

/// Parse signed integer at buf[pos..end); returns value and writes found (0/1) to sc[40].
effect(mmap) fn cva_parse_int_at(buf:int, pos:int, end:int, sc:int) -> int =
  (pos < 0 || pos >= end) ? (let _f = buf_set_u64(sc, 40, 0) in 0 + (_f & 0)) : (
    let neg = ub(buf, pos) == 45 ? 1 : 0 in
    let p0 = pos + neg in
    let _0 = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, end) + buf_set_u64(sc, 16, p0) + buf_set_u64(sc, 24, 0) in
    let v = iterate(cva_pint_step, 20, 0, sc) in
    let digits = buf_u64(sc, 24) in
    digits == 0 ? (let _f = buf_set_u64(sc, 40, 0) in 0 + ((_0 + _f) & 0)) : (
      let _f = buf_set_u64(sc, 40, 1) in
      (neg == 1 ? (0 - v) : v) + ((_0 + _f) & 0)
    )
  );

/// Read integer field from JSON range [start, end), returning dflt if missing/non-int.
effect(mmap) fn cva_json_int_or(buf:int, start:int, end:int, kp:int, klen:int, dflt:int, sc:int) -> int =
  let vp = cva_find_val_pos(buf, start, end, kp, klen, sc) in
  vp < 0 ? dflt : (
    let v = cva_parse_int_at(buf, vp, end, sc + 128) in
    buf_u64(sc + 128, 40) == 1 ? v : dflt
  );

/// Check whether JSON field "kp" in [start, end) has literal value true.
effect(mmap) fn cva_json_bool_true(buf:int, start:int, end:int, kp:int, klen:int, sc:int) -> int =
  let vp = cva_find_val_pos(buf, start, end, kp, klen, sc) in
  (vp < 0 || vp + 4 > end) ? 0 : (
    (ub(buf, vp) == 116 && ub(buf, vp + 1) == 114 && ub(buf, vp + 2) == 117 && ub(buf, vp + 3) == 101) ? 1 : 0
  );

/// Check whether JSON field "kp" in [start, end) has a non-empty quoted string value.
effect(mmap) fn cva_json_nonempty_str(buf:int, start:int, end:int, kp:int, klen:int, sc:int) -> int =
  let vp = cva_find_val_pos(buf, start, end, kp, klen, sc) in
  (vp < 0 || vp + 2 > end) ? 0 : (
    (ub(buf, vp) == 34 && ub(buf, vp + 1) != 34) ? 1 : 0
  );

/// Step to find matching '}' for an object starting at sc[0]=buf, sc[8]=end, sc[16]=pos.
effect(mmap) fn cva_obj_end_step(depth:int, i:int, sc:int) -> int =
  depth <= 0 ? 0 : (
    let buf = buf_u64(sc, 0) in
    let end = buf_u64(sc, 8) in
    let p = buf_u64(sc, 16) in
    p >= end ? 0 : (
      let c = ub(buf, p) in
      let _p = buf_set_u64(sc, 16, p + 1) in
      let _e = c == 125 && depth == 1 ? buf_set_u64(sc, 24, p + 1) : 0 in
      let nd = c == 123 ? (depth + 1) : (c == 125 ? (depth - 1) : depth) in
      nd + ((_p + _e) & 0)
    )
  );

/// Return start..end of nested JSON object under key "kp" (written to sc[32], sc[40]); returns 1 if found.
effect(mmap) fn cva_find_obj_range(buf:int, start:int, end:int, kp:int, klen:int, sc:int) -> int =
  let vp = cva_find_val_pos(buf, start, end, kp, klen, sc + 64) in
  (vp < 0 || vp >= end || ub(buf, vp) != 123) ? 0 : (
    let _0 = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, end) + buf_set_u64(sc, 16, vp + 1) + buf_set_u64(sc, 24, 0) in
    let span = end > (vp + 1) ? (end - vp - 1) : 0 in
    let _r = iterate(cva_obj_end_step, span, 1, sc) in
    let oe = buf_u64(sc, 24) in
    oe <= vp ? (0 + ((_0 + _r) & 0)) : (
      let _s = buf_set_u64(sc, 32, vp) + buf_set_u64(sc, 40, oe) in
      1 + ((_0 + _r + _s) & 0)
    )
  );

/// Count top-level keys in a JSON object; non-dict JSON (e.g. []) yields 0 matching Python load().
effect(mmap) fn cva_docker_key_step(acc:int, i:int, sc:int) -> int =
  let buf = buf_u64(sc, 0) in
  let end = buf_u64(sc, 8) in
  let p = buf_u64(sc, 16) in
  let depth = buf_u64(sc, 24) in
  p >= end ? acc : (
    let c = ub(buf, p) in
    let _p = buf_set_u64(sc, 16, p + 1) in
    let in_str = buf_u64(sc, 32) in
    let esc = buf_u64(sc, 40) in
    in_str == 1 ? (
      esc == 1 ? (let _e = buf_set_u64(sc, 40, 0) in acc + ((_p + _e) & 0)) :
      c == 92 ? (let _e = buf_set_u64(sc, 40, 1) in acc + ((_p + _e) & 0)) :
      c == 34 ? (let _s = buf_set_u64(sc, 32, 0) in acc + ((_p + _s) & 0)) :
      acc + (_p & 0)
    ) : (
      c == 34 ? (let _s = buf_set_u64(sc, 32, 1) in acc + ((_p + _s) & 0)) :
      c == 123 ? (let _d = buf_set_u64(sc, 24, depth + 1) in acc + ((_p + _d) & 0)) :
      c == 125 ? (let _d = buf_set_u64(sc, 24, depth > 0 ? (depth - 1) : 0) in acc + ((_p + _d) & 0)) :
      (c == 58 && depth == 1) ? (acc + 1 + (_p & 0)) :
      acc + (_p & 0)
    )
  );

/// Return docker_pending count from docker-gc-pending.json bytes.
effect(mmap) fn cva_docker_pending_cnt(buf:int, blen:int, sc:int) -> int =
  let p0 = cva_skip_ws(buf, 0, blen, sc + 64) in
  (p0 >= blen || ub(buf, p0) != 123) ? 0 : (
    let _0 = buf_set_u64(sc, 0, buf) + buf_set_u64(sc, 8, blen) + buf_set_u64(sc, 16, p0) in
    let _1 = buf_set_u64(sc, 24, 0) + buf_set_u64(sc, 32, 0) + buf_set_u64(sc, 40, 0) in
    let span = blen > p0 ? (blen - p0) : 0 in
    iterate(cva_docker_key_step, span, 0, sc) + ((_0 + _1) & 0)
  );

/// One read() chunk into dst[total..max_len) for cva_read_file.
effect(openat, read, close, mmap) fn cva_read_step(total:int, i:int, sc:int) -> int =
  let fd = buf_u64(sc, 0) in
  let dst = buf_u64(sc, 8) in
  let max_len = buf_u64(sc, 16) in
  let done = buf_u64(sc, 24) in
  (done == 1 || total >= max_len) ? total : (
    let n = sys_read(fd, dst + total, max_len - total) in
    n <= 0 ? (let _d = buf_set_u64(sc, 24, 1) in total + (_d & 0)) : (total + n)
  );

/// Read <dir>/<fname> into dst[0..max_len); returns byte count or -1 if open failed.
effect(openat, read, close, mmap) fn cva_read_rel(base:int, fname_ptr:int, flen:int, dst:int, max_len:int) -> int =
  let slots = base + 1600 in
  let dirp = base in
  let dl = buf_u64(slots, 0) in
  let fp = base + 512 in
  let sc = base + 1536 in
  (dl + 1 + flen >= 1024) ? (0 - 1) : (
    let _c0 = sogc_copy_cstr(fp, dirp, dl, sc) in
    let _sl = buf_set_byte(fp, dl, 47) in
    let _c1 = sogc_copy_cstr(fp + dl + 1, fname_ptr, flen, sc) in
    let fd = sys_openat(0 - 100, fp, 0, 0) in
    fd < 0 ? ((0 - 1) + ((_c0 + _sl + _c1) & 0)) : (
      let rsc = base + 1856 in
      let _0 = buf_set_u64(rsc, 0, fd) + buf_set_u64(rsc, 8, dst) + buf_set_u64(rsc, 16, max_len) + buf_set_u64(rsc, 24, 0) in
      let n = iterate(cva_read_step, 32, 0, rsc) in
      let _cl = sys_close(fd + ((_0 + _c0 + _sl + _c1) & 0)) in
      n + (_cl & 0)
    )
  );

/// Parse one CLI argument for --convergence-audit (--dry-run, --dir <path>, --selftest).
effect(mmap) fn cva_parse_arg_step(acc:int, i:int, st:int) -> int =
  let base = st + 3145728 in
  let slots = base + 1600 in
  let err = buf_u64(slots, 24) in
  err != 0 ? acc : (
    let skip = buf_u64(slots, 112) in
    skip == 1 ? (acc + (buf_set_u64(slots, 112, 0) & 0)) : (
      let idx = i + 2 in
      let argc = buf_u64(slots, 120) in
      let ap = cli_argv_ptr(idx) in
      sogc_is_dry_run(ap) == 1 ? (acc + (buf_set_u64(slots, 8, 1) & 0)) :
      sogc_is_apply(ap) == 1 ? (acc + (buf_set_u64(slots, 8, 0) & 0)) :
      w24_rob_is_selftest_arg(ap) == 1 ? (acc + (buf_set_u64(slots, 16, 1) & 0)) :
      sogc_is_dir(ap) == 1 ? (
        idx + 1 >= argc ? (acc + (buf_set_u64(slots, 24, 64) & 0)) : (
          let vp = cli_argv_ptr(idx + 1) in
          let vl = bslice_cstr_len(vp, 512) in
          (vl <= 0 || vl >= 512) ? (acc + (buf_set_u64(slots, 24, 64) & 0)) : (
            let _c = sogc_copy_cstr(base, vp, vl, base + 1536) in
            let _s = buf_set_u64(slots, 0, vl) + buf_set_u64(slots, 112, 1) in
            acc + ((_c + _s) & 0)
          )
        )
      ) : (acc + (buf_set_u64(slots, 24, 64) & 0))
    )
  );

/// Write literal "rem" into dst and return length 3.
effect(mmap) fn cva_s_rem(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 114) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 109) in
  let _cn = buf_set_byte(dst, 3, 0) in
  3 + ((_c0 + _cn) & 0);

/// Write literal "miss" into dst and return length 4.
effect(mmap) fn cva_s_miss(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 115) in
  let _cn = buf_set_byte(dst, 4, 0) in
  4 + ((_c0 + _cn) & 0);

/// Write literal "ok" into dst and return length 2.
effect(mmap) fn cva_s_ok(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 111) + buf_set_byte(dst, 1, 107) in
  let _cn = buf_set_byte(dst, 2, 0) in
  2 + ((_c0 + _cn) & 0);

/// Write literal "fp" into dst and return length 2.
effect(mmap) fn cva_s_fp(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 102) + buf_set_byte(dst, 1, 112) in
  let _cn = buf_set_byte(dst, 2, 0) in
  2 + ((_c0 + _cn) & 0);

/// Write literal "github-salvage-offload.json" into dst and return length 27.
effect(mmap) fn cva_s_github_salvage_offload_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 103) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 116) + buf_set_byte(dst, 3, 104) in
  let _c1 = buf_set_byte(dst, 4, 117) + buf_set_byte(dst, 5, 98) + buf_set_byte(dst, 6, 45) + buf_set_byte(dst, 7, 115) in
  let _c2 = buf_set_byte(dst, 8, 97) + buf_set_byte(dst, 9, 108) + buf_set_byte(dst, 10, 118) + buf_set_byte(dst, 11, 97) in
  let _c3 = buf_set_byte(dst, 12, 103) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 45) + buf_set_byte(dst, 15, 111) in
  let _c4 = buf_set_byte(dst, 16, 102) + buf_set_byte(dst, 17, 102) + buf_set_byte(dst, 18, 108) + buf_set_byte(dst, 19, 111) in
  let _c5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 100) + buf_set_byte(dst, 22, 46) + buf_set_byte(dst, 23, 106) in
  let _c6 = buf_set_byte(dst, 24, 115) + buf_set_byte(dst, 25, 111) + buf_set_byte(dst, 26, 110) in
  let _cn = buf_set_byte(dst, 27, 0) in
  27 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _cn) & 0);

/// Write literal "remaining_dirs" into dst and return length 14.
effect(mmap) fn cva_s_remaining_dirs(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 114) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 109) + buf_set_byte(dst, 3, 97) in
  let _c1 = buf_set_byte(dst, 4, 105) + buf_set_byte(dst, 5, 110) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 110) in
  let _c2 = buf_set_byte(dst, 8, 103) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 100) + buf_set_byte(dst, 11, 105) in
  let _c3 = buf_set_byte(dst, 12, 114) + buf_set_byte(dst, 13, 115) in
  let _cn = buf_set_byte(dst, 14, 0) in
  14 + ((_c0 + _c1 + _c2 + _c3 + _cn) & 0);

/// Write literal "trading-public-data-gc.json" into dst and return length 27.
effect(mmap) fn cva_s_trading_public_data_gc_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 116) + buf_set_byte(dst, 1, 114) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 100) in
  let _c1 = buf_set_byte(dst, 4, 105) + buf_set_byte(dst, 5, 110) + buf_set_byte(dst, 6, 103) + buf_set_byte(dst, 7, 45) in
  let _c2 = buf_set_byte(dst, 8, 112) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 98) + buf_set_byte(dst, 11, 108) in
  let _c3 = buf_set_byte(dst, 12, 105) + buf_set_byte(dst, 13, 99) + buf_set_byte(dst, 14, 45) + buf_set_byte(dst, 15, 100) in
  let _c4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 97) + buf_set_byte(dst, 19, 45) in
  let _c5 = buf_set_byte(dst, 20, 103) + buf_set_byte(dst, 21, 99) + buf_set_byte(dst, 22, 46) + buf_set_byte(dst, 23, 106) in
  let _c6 = buf_set_byte(dst, 24, 115) + buf_set_byte(dst, 25, 111) + buf_set_byte(dst, 26, 110) in
  let _cn = buf_set_byte(dst, 27, 0) in
  27 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _cn) & 0);

/// Write literal "candidate_count" into dst and return length 15.
effect(mmap) fn cva_s_candidate_count(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 99) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 110) + buf_set_byte(dst, 3, 100) in
  let _c1 = buf_set_byte(dst, 4, 105) + buf_set_byte(dst, 5, 100) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 116) in
  let _c2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 111) in
  let _c3 = buf_set_byte(dst, 12, 117) + buf_set_byte(dst, 13, 110) + buf_set_byte(dst, 14, 116) in
  let _cn = buf_set_byte(dst, 15, 0) in
  15 + ((_c0 + _c1 + _c2 + _c3 + _cn) & 0);

/// Write literal "backlog_count" into dst and return length 13.
effect(mmap) fn cva_s_backlog_count(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 98) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 99) + buf_set_byte(dst, 3, 107) in
  let _c1 = buf_set_byte(dst, 4, 108) + buf_set_byte(dst, 5, 111) + buf_set_byte(dst, 6, 103) + buf_set_byte(dst, 7, 95) in
  let _c2 = buf_set_byte(dst, 8, 99) + buf_set_byte(dst, 9, 111) + buf_set_byte(dst, 10, 117) + buf_set_byte(dst, 11, 110) in
  let _c3 = buf_set_byte(dst, 12, 116) in
  let _cn = buf_set_byte(dst, 13, 0) in
  13 + ((_c0 + _c1 + _c2 + _c3 + _cn) & 0);

/// Write literal "myvpn-cache-direct.json" into dst and return length 23.
effect(mmap) fn cva_s_myvpn_cache_direct_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) in
  let _c1 = buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 45) + buf_set_byte(dst, 6, 99) + buf_set_byte(dst, 7, 97) in
  let _c2 = buf_set_byte(dst, 8, 99) + buf_set_byte(dst, 9, 104) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 45) in
  let _c3 = buf_set_byte(dst, 12, 100) + buf_set_byte(dst, 13, 105) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 101) in
  let _c4 = buf_set_byte(dst, 16, 99) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 46) + buf_set_byte(dst, 19, 106) in
  let _c5 = buf_set_byte(dst, 20, 115) + buf_set_byte(dst, 21, 111) + buf_set_byte(dst, 22, 110) in
  let _cn = buf_set_byte(dst, 23, 0) in
  23 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _cn) & 0);

/// Write literal "direct_count" into dst and return length 12.
effect(mmap) fn cva_s_direct_count(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 100) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 101) in
  let _c1 = buf_set_byte(dst, 4, 99) + buf_set_byte(dst, 5, 116) + buf_set_byte(dst, 6, 95) + buf_set_byte(dst, 7, 99) in
  let _c2 = buf_set_byte(dst, 8, 111) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 110) + buf_set_byte(dst, 11, 116) in
  let _cn = buf_set_byte(dst, 12, 0) in
  12 + ((_c0 + _c1 + _c2 + _cn) & 0);

/// Write literal "deleted" into dst and return length 7.
effect(mmap) fn cva_s_deleted(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 100) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 108) + buf_set_byte(dst, 3, 101) in
  let _c1 = buf_set_byte(dst, 4, 116) + buf_set_byte(dst, 5, 101) + buf_set_byte(dst, 6, 100) in
  let _cn = buf_set_byte(dst, 7, 0) in
  7 + ((_c0 + _c1 + _cn) & 0);

/// Write literal "myvpn-cache-recovery.json" into dst and return length 25.
effect(mmap) fn cva_s_myvpn_cache_recovery_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) in
  let _c1 = buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 45) + buf_set_byte(dst, 6, 99) + buf_set_byte(dst, 7, 97) in
  let _c2 = buf_set_byte(dst, 8, 99) + buf_set_byte(dst, 9, 104) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 45) in
  let _c3 = buf_set_byte(dst, 12, 114) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 99) + buf_set_byte(dst, 15, 111) in
  let _c4 = buf_set_byte(dst, 16, 118) + buf_set_byte(dst, 17, 101) + buf_set_byte(dst, 18, 114) + buf_set_byte(dst, 19, 121) in
  let _c5 = buf_set_byte(dst, 20, 46) + buf_set_byte(dst, 21, 106) + buf_set_byte(dst, 22, 115) + buf_set_byte(dst, 23, 111) in
  let _c6 = buf_set_byte(dst, 24, 110) in
  let _cn = buf_set_byte(dst, 25, 0) in
  25 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _cn) & 0);

/// Write literal "recovery_count" into dst and return length 14.
effect(mmap) fn cva_s_recovery_count(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 114) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 99) + buf_set_byte(dst, 3, 111) in
  let _c1 = buf_set_byte(dst, 4, 118) + buf_set_byte(dst, 5, 101) + buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 121) in
  let _c2 = buf_set_byte(dst, 8, 95) + buf_set_byte(dst, 9, 99) + buf_set_byte(dst, 10, 111) + buf_set_byte(dst, 11, 117) in
  let _c3 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 116) in
  let _cn = buf_set_byte(dst, 14, 0) in
  14 + ((_c0 + _c1 + _c2 + _c3 + _cn) & 0);

/// Write literal "myvpn-source-vault-offload.json" into dst and return length 31.
effect(mmap) fn cva_s_myvpn_source_vault_offload_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) in
  let _c1 = buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 45) + buf_set_byte(dst, 6, 115) + buf_set_byte(dst, 7, 111) in
  let _c2 = buf_set_byte(dst, 8, 117) + buf_set_byte(dst, 9, 114) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 101) in
  let _c3 = buf_set_byte(dst, 12, 45) + buf_set_byte(dst, 13, 118) + buf_set_byte(dst, 14, 97) + buf_set_byte(dst, 15, 117) in
  let _c4 = buf_set_byte(dst, 16, 108) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 45) + buf_set_byte(dst, 19, 111) in
  let _c5 = buf_set_byte(dst, 20, 102) + buf_set_byte(dst, 21, 102) + buf_set_byte(dst, 22, 108) + buf_set_byte(dst, 23, 111) in
  let _c6 = buf_set_byte(dst, 24, 97) + buf_set_byte(dst, 25, 100) + buf_set_byte(dst, 26, 46) + buf_set_byte(dst, 27, 106) in
  let _c7 = buf_set_byte(dst, 28, 115) + buf_set_byte(dst, 29, 111) + buf_set_byte(dst, 30, 110) in
  let _cn = buf_set_byte(dst, 31, 0) in
  31 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _cn) & 0);

/// Write literal "remaining_candidates" into dst and return length 20.
effect(mmap) fn cva_s_remaining_candidates(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 114) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 109) + buf_set_byte(dst, 3, 97) in
  let _c1 = buf_set_byte(dst, 4, 105) + buf_set_byte(dst, 5, 110) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 110) in
  let _c2 = buf_set_byte(dst, 8, 103) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 97) in
  let _c3 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 100) + buf_set_byte(dst, 14, 105) + buf_set_byte(dst, 15, 100) in
  let _c4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 115) in
  let _cn = buf_set_byte(dst, 20, 0) in
  20 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _cn) & 0);

/// Write literal "myvpn-dataset-vault-offload.json" into dst and return length 32.
effect(mmap) fn cva_s_myvpn_dataset_vault_offload_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) in
  let _c1 = buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 45) + buf_set_byte(dst, 6, 100) + buf_set_byte(dst, 7, 97) in
  let _c2 = buf_set_byte(dst, 8, 116) + buf_set_byte(dst, 9, 97) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 101) in
  let _c3 = buf_set_byte(dst, 12, 116) + buf_set_byte(dst, 13, 45) + buf_set_byte(dst, 14, 118) + buf_set_byte(dst, 15, 97) in
  let _c4 = buf_set_byte(dst, 16, 117) + buf_set_byte(dst, 17, 108) + buf_set_byte(dst, 18, 116) + buf_set_byte(dst, 19, 45) in
  let _c5 = buf_set_byte(dst, 20, 111) + buf_set_byte(dst, 21, 102) + buf_set_byte(dst, 22, 102) + buf_set_byte(dst, 23, 108) in
  let _c6 = buf_set_byte(dst, 24, 111) + buf_set_byte(dst, 25, 97) + buf_set_byte(dst, 26, 100) + buf_set_byte(dst, 27, 46) in
  let _c7 = buf_set_byte(dst, 28, 106) + buf_set_byte(dst, 29, 115) + buf_set_byte(dst, 30, 111) + buf_set_byte(dst, 31, 110) in
  let _cn = buf_set_byte(dst, 32, 0) in
  32 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _cn) & 0);

/// Write literal "docker-gc-pending.json" into dst and return length 22.
effect(mmap) fn cva_s_docker_gc_pending_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 100) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 99) + buf_set_byte(dst, 3, 107) in
  let _c1 = buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 114) + buf_set_byte(dst, 6, 45) + buf_set_byte(dst, 7, 103) in
  let _c2 = buf_set_byte(dst, 8, 99) + buf_set_byte(dst, 9, 45) + buf_set_byte(dst, 10, 112) + buf_set_byte(dst, 11, 101) in
  let _c3 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 100) + buf_set_byte(dst, 14, 105) + buf_set_byte(dst, 15, 110) in
  let _c4 = buf_set_byte(dst, 16, 103) + buf_set_byte(dst, 17, 46) + buf_set_byte(dst, 18, 106) + buf_set_byte(dst, 19, 115) in
  let _c5 = buf_set_byte(dst, 20, 111) + buf_set_byte(dst, 21, 110) in
  let _cn = buf_set_byte(dst, 22, 0) in
  22 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _cn) & 0);

/// Write literal "exhaustive-convergence-track.json" into dst and return length 33.
effect(mmap) fn cva_s_exhaustive_convergence_track_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 101) + buf_set_byte(dst, 1, 120) + buf_set_byte(dst, 2, 104) + buf_set_byte(dst, 3, 97) in
  let _c1 = buf_set_byte(dst, 4, 117) + buf_set_byte(dst, 5, 115) + buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 105) in
  let _c2 = buf_set_byte(dst, 8, 118) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 45) + buf_set_byte(dst, 11, 99) in
  let _c3 = buf_set_byte(dst, 12, 111) + buf_set_byte(dst, 13, 110) + buf_set_byte(dst, 14, 118) + buf_set_byte(dst, 15, 101) in
  let _c4 = buf_set_byte(dst, 16, 114) + buf_set_byte(dst, 17, 103) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 110) in
  let _c5 = buf_set_byte(dst, 20, 99) + buf_set_byte(dst, 21, 101) + buf_set_byte(dst, 22, 45) + buf_set_byte(dst, 23, 116) in
  let _c6 = buf_set_byte(dst, 24, 114) + buf_set_byte(dst, 25, 97) + buf_set_byte(dst, 26, 99) + buf_set_byte(dst, 27, 107) in
  let _c7 = buf_set_byte(dst, 28, 46) + buf_set_byte(dst, 29, 106) + buf_set_byte(dst, 30, 115) + buf_set_byte(dst, 31, 111) in
  let _c8 = buf_set_byte(dst, 32, 110) in
  let _cn = buf_set_byte(dst, 33, 0) in
  33 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _c8 + _cn) & 0);

/// Write literal "workspace_stale" into dst and return length 15.
effect(mmap) fn cva_s_workspace_stale(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) in
  let _c1 = buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _c2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 116) in
  let _c3 = buf_set_byte(dst, 12, 97) + buf_set_byte(dst, 13, 108) + buf_set_byte(dst, 14, 101) in
  let _cn = buf_set_byte(dst, 15, 0) in
  15 + ((_c0 + _c1 + _c2 + _c3 + _cn) & 0);

/// Write literal "zero_streak" into dst and return length 11.
effect(mmap) fn cva_s_zero_streak(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 122) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 111) in
  let _c1 = buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 115) + buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 114) in
  let _c2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 97) + buf_set_byte(dst, 10, 107) in
  let _cn = buf_set_byte(dst, 11, 0) in
  11 + ((_c0 + _c1 + _c2 + _cn) & 0);

/// Write literal "workspace_generated" into dst and return length 19.
effect(mmap) fn cva_s_workspace_generated(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) in
  let _c1 = buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _c2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 103) + buf_set_byte(dst, 11, 101) in
  let _c3 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 97) in
  let _c4 = buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 101) + buf_set_byte(dst, 18, 100) in
  let _cn = buf_set_byte(dst, 19, 0) in
  19 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _cn) & 0);

/// Write literal "workspace-stale-gc.json" into dst and return length 23.
effect(mmap) fn cva_s_workspace_stale_gc_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) in
  let _c1 = buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _c2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 45) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 116) in
  let _c3 = buf_set_byte(dst, 12, 97) + buf_set_byte(dst, 13, 108) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 45) in
  let _c4 = buf_set_byte(dst, 16, 103) + buf_set_byte(dst, 17, 99) + buf_set_byte(dst, 18, 46) + buf_set_byte(dst, 19, 106) in
  let _c5 = buf_set_byte(dst, 20, 115) + buf_set_byte(dst, 21, 111) + buf_set_byte(dst, 22, 110) in
  let _cn = buf_set_byte(dst, 23, 0) in
  23 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _cn) & 0);

/// Write literal "deleted_bytes" into dst and return length 13.
effect(mmap) fn cva_s_deleted_bytes(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 100) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 108) + buf_set_byte(dst, 3, 101) in
  let _c1 = buf_set_byte(dst, 4, 116) + buf_set_byte(dst, 5, 101) + buf_set_byte(dst, 6, 100) + buf_set_byte(dst, 7, 95) in
  let _c2 = buf_set_byte(dst, 8, 98) + buf_set_byte(dst, 9, 121) + buf_set_byte(dst, 10, 116) + buf_set_byte(dst, 11, 101) in
  let _c3 = buf_set_byte(dst, 12, 115) in
  let _cn = buf_set_byte(dst, 13, 0) in
  13 + ((_c0 + _c1 + _c2 + _c3 + _cn) & 0);

/// Write literal "freed_bytes" into dst and return length 11.
effect(mmap) fn cva_s_freed_bytes(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 102) + buf_set_byte(dst, 1, 114) + buf_set_byte(dst, 2, 101) + buf_set_byte(dst, 3, 101) in
  let _c1 = buf_set_byte(dst, 4, 100) + buf_set_byte(dst, 5, 95) + buf_set_byte(dst, 6, 98) + buf_set_byte(dst, 7, 121) in
  let _c2 = buf_set_byte(dst, 8, 116) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 115) in
  let _cn = buf_set_byte(dst, 11, 0) in
  11 + ((_c0 + _c1 + _c2 + _cn) & 0);

/// Write literal "inventory_complete" into dst and return length 18.
effect(mmap) fn cva_s_inventory_complete(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 105) + buf_set_byte(dst, 1, 110) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 101) in
  let _c1 = buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 116) + buf_set_byte(dst, 6, 111) + buf_set_byte(dst, 7, 114) in
  let _c2 = buf_set_byte(dst, 8, 121) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 111) in
  let _c3 = buf_set_byte(dst, 12, 109) + buf_set_byte(dst, 13, 112) + buf_set_byte(dst, 14, 108) + buf_set_byte(dst, 15, 101) in
  let _c4 = buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 101) in
  let _cn = buf_set_byte(dst, 18, 0) in
  18 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _cn) & 0);

/// Write literal "inventory_fingerprint" into dst and return length 21.
effect(mmap) fn cva_s_inventory_fingerprint(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 105) + buf_set_byte(dst, 1, 110) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 101) in
  let _c1 = buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 116) + buf_set_byte(dst, 6, 111) + buf_set_byte(dst, 7, 114) in
  let _c2 = buf_set_byte(dst, 8, 121) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 102) + buf_set_byte(dst, 11, 105) in
  let _c3 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 103) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 114) in
  let _c4 = buf_set_byte(dst, 16, 112) + buf_set_byte(dst, 17, 114) + buf_set_byte(dst, 18, 105) + buf_set_byte(dst, 19, 110) in
  let _c5 = buf_set_byte(dst, 20, 116) in
  let _cn = buf_set_byte(dst, 21, 0) in
  21 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _cn) & 0);

/// Write literal "workspace-generated-gc.json" into dst and return length 27.
effect(mmap) fn cva_s_workspace_generated_gc_json(dst:int) -> int =
  let _c0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) in
  let _c1 = buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _c2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 45) + buf_set_byte(dst, 10, 103) + buf_set_byte(dst, 11, 101) in
  let _c3 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 97) in
  let _c4 = buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 101) + buf_set_byte(dst, 18, 100) + buf_set_byte(dst, 19, 45) in
  let _c5 = buf_set_byte(dst, 20, 103) + buf_set_byte(dst, 21, 99) + buf_set_byte(dst, 22, 46) + buf_set_byte(dst, 23, 106) in
  let _c6 = buf_set_byte(dst, 24, 115) + buf_set_byte(dst, 25, 111) + buf_set_byte(dst, 26, 110) in
  let _cn = buf_set_byte(dst, 27, 0) in
  27 + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _cn) & 0);

/// Run built-in synthetic selftest for --convergence-audit (6/6 assertions).
effect(write, mmap) fn cva_run_selftest(base:int) -> int =
  let sc = base + 133120 + 60000 in
  let buf = base + 2048 in
  let _0 = buf_set_byte(buf, 0, 123) + buf_set_byte(buf, 1, 34) + buf_set_byte(buf, 2, 114) + buf_set_byte(buf, 3, 101) in
  let _1 = buf_set_byte(buf, 4, 109) + buf_set_byte(buf, 5, 34) + buf_set_byte(buf, 6, 58) + buf_set_byte(buf, 7, 32) in
  let _2 = buf_set_byte(buf, 8, 52) + buf_set_byte(buf, 9, 50) + buf_set_byte(buf, 10, 44) + buf_set_byte(buf, 11, 34) in
  let _3 = buf_set_byte(buf, 12, 111) + buf_set_byte(buf, 13, 107) + buf_set_byte(buf, 14, 34) + buf_set_byte(buf, 15, 58) in
  let _4 = buf_set_byte(buf, 16, 116) + buf_set_byte(buf, 17, 114) + buf_set_byte(buf, 18, 117) + buf_set_byte(buf, 19, 101) in
  let _5 = buf_set_byte(buf, 20, 44) + buf_set_byte(buf, 21, 34) + buf_set_byte(buf, 22, 102) + buf_set_byte(buf, 23, 112) in
  let _6 = buf_set_byte(buf, 24, 34) + buf_set_byte(buf, 25, 58) + buf_set_byte(buf, 26, 34) + buf_set_byte(buf, 27, 97) in
  let _7 = buf_set_byte(buf, 28, 34) + buf_set_byte(buf, 29, 125) in
  let t1 = cva_json_int_or(buf, 0, 30, buf + 192, cva_s_rem(buf + 192), 0 - 1, sc) == 42 ? 1 : 0 in
  let t2 = cva_json_int_or(buf, 0, 30, buf + 192, cva_s_miss(buf + 192), 0 - 1, sc) == (0 - 1) ? 1 : 0 in
  let t3 = cva_json_bool_true(buf, 0, 30, buf + 192, cva_s_ok(buf + 192), sc) == 1 ? 1 : 0 in
  let t4 = cva_json_nonempty_str(buf, 0, 30, buf + 192, cva_s_fp(buf + 192), sc) == 1 ? 1 : 0 in
  let b2 = buf + 64 in
  let _a = buf_set_byte(b2, 0, 91) + buf_set_byte(b2, 1, 93) in
  let t5 = cva_docker_pending_cnt(b2, 2, sc) == 0 ? 1 : 0 in
  let b3 = buf + 128 in
  let _b = buf_set_byte(b3, 0, 123) + buf_set_byte(b3, 1, 34) + buf_set_byte(b3, 2, 120) + buf_set_byte(b3, 3, 34) + buf_set_byte(b3, 4, 58) + buf_set_byte(b3, 5, 49) + buf_set_byte(b3, 6, 125) in
  let t6 = cva_docker_pending_cnt(b3, 7, sc) == 1 ? 1 : 0 in
  let pass = t1 + t2 + t3 + t4 + t5 + t6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _a + _b) & 0) in
  pass == 6 ? (let w = sys_write(1, "CONVERGENCE_AUDIT_SELFTEST=PASS 6/6\n", 36) in 0 + (w & 0)) :
              (let w = sys_write(2, "CONVERGENCE_AUDIT_SELFTEST=FAIL\n", 32) in 1 + (w & 0));

/// Evaluate one hard backlog entry and bump hard_nonzero / hard_unknown slots.
effect(mmap) fn cva_record_backlog(slots:int, val:int) -> int =
  val < 0 ? buf_set_u64(slots, 40, buf_u64(slots, 40) + 1) :
  val > 0 ? buf_set_u64(slots, 32, buf_u64(slots, 32) + 1) : 0;


/// Write literal "exhaustive-convergence.json" into dst and return length 27.
effect(mmap) fn cva_s_out_json(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 101) + buf_set_byte(dst, 1, 120) + buf_set_byte(dst, 2, 104) + buf_set_byte(dst, 3, 97) in
  let _1 = buf_set_byte(dst, 4, 117) + buf_set_byte(dst, 5, 115) + buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 105) in
  let _2 = buf_set_byte(dst, 8, 118) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 45) + buf_set_byte(dst, 11, 99) in
  let _3 = buf_set_byte(dst, 12, 111) + buf_set_byte(dst, 13, 110) + buf_set_byte(dst, 14, 118) + buf_set_byte(dst, 15, 101) in
  let _4 = buf_set_byte(dst, 16, 114) + buf_set_byte(dst, 17, 103) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 110) in
  let _5 = buf_set_byte(dst, 20, 99) + buf_set_byte(dst, 21, 101) + buf_set_byte(dst, 22, 46) + buf_set_byte(dst, 23, 106) in
  let _6 = buf_set_byte(dst, 24, 115) + buf_set_byte(dst, 25, 111) + buf_set_byte(dst, 26, 110) + buf_set_byte(dst, 27, 0) in
  27 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

/// Append one ASCII byte to dst at offset pos (stored in sc[0]) and return new pos.
effect(mmap) fn cva_jb(dst:int, pos:int, b:int) -> int =
  let _w = buf_set_byte(dst, pos, b) in
  pos + 1 + (_w & 0);

/// Append decimal digits of non-negative/signed integer v into dst at pos; returns new pos.
effect(mmap) fn cva_jint_step(rem:int, i:int, sc:int) -> int =
  rem <= 0 ? 0 : (
    let dst = buf_u64(sc, 0) in
    let pos = buf_u64(sc, 8) in
    let d = rem % 10 in
    let _w = buf_set_byte(dst, pos, 48 + d) in
    let _p = buf_set_u64(sc, 8, pos + 1) in
    (rem / 10) + ((_w + _p) & 0)
  );

/// Write signed integer v into dst at pos using scratch sc; returns new pos.
effect(mmap) fn cva_jint(dst:int, pos:int, v:int, sc:int) -> int =
  v == 0 ? cva_jb(dst, pos, 48) : (
    let p0 = v < 0 ? cva_jb(dst, pos, 45) : pos in
    let uv = v < 0 ? (0 - v) : v in
    let rbuf = sc + 32 in
    let _0 = buf_set_u64(sc, 0, rbuf) + buf_set_u64(sc, 8, 0) in
    let _r = iterate(cva_jint_step, 20, uv, sc) in
    let n = buf_u64(sc, 8) in
    let _1 = buf_set_u64(sc + 64, 0, dst) + buf_set_u64(sc + 64, 8, p0) + buf_set_u64(sc + 64, 16, rbuf) + buf_set_u64(sc + 64, 24, n) in
    let _c = iterate(cva_jrev_step, n, 0, sc + 64) in
    p0 + n + ((_0 + _r + _1 + _c) & 0)
  );

/// Reverse-copy digits from rbuf into dst for cva_jint.
effect(mmap) fn cva_jrev_step(acc:int, i:int, sc:int) -> int =
  let dst = buf_u64(sc, 0) in
  let p0 = buf_u64(sc, 8) in
  let rbuf = buf_u64(sc, 16) in
  let n = buf_u64(sc, 24) in
  let _w = buf_set_byte(dst, p0 + i, ub(rbuf, n - 1 - i)) in
  acc + (_w & 0);

/// Copy ASCII string from src[0..slen) to dst at pos; returns new pos.
effect(mmap) fn cva_jcopy(dst:int, pos:int, src:int, slen:int, sc:int) -> int =
  let _c = sogc_copy_cstr(dst + pos, src, slen, sc) in
  pos + slen + (_c & 0);

/// Append JSON boolean literal ("true" or "false") at dst+pos; returns new pos.
effect(mmap) fn cva_jbool(dst:int, pos:int, flag:int) -> int =
  flag == 1 ? cva_jb(dst, cva_jb(dst, cva_jb(dst, cva_jb(dst, pos, 116), 114), 117), 101) :
              cva_jb(dst, cva_jb(dst, cva_jb(dst, cva_jb(dst, cva_jb(dst, pos, 102), 97), 108), 115), 101);

/// Write one chunk of data[total..len) to fd in sc.
effect(write, mmap) fn cva_write_step(total:int, i:int, sc:int) -> int =
  let fd = buf_u64(sc, 0) in
  let src = buf_u64(sc, 8) in
  let total_len = buf_u64(sc, 16) in
  let done = buf_u64(sc, 24) in
  (done == 1 || total >= total_len) ? total : (
    let n = sys_write(fd, src + total, total_len - total) in
    n <= 0 ? (let _d = buf_set_u64(sc, 24, 1) in total + (_d & 0)) : (total + n)
  );

/// Atomically write data[0..dlen) to <dir>/<fname> (O_NOFOLLOW, mode 0644, temp + rename).
effect(openat, write, close, rename, unlinkat, mmap) fn cva_write_atomic(base:int, fname_ptr:int, flen:int, data_ptr:int, dlen:int) -> int =
  let slots = base + 1600 in
  let dirp = base in
  let dl = buf_u64(slots, 0) in
  let fp = base + 512 in
  let tp = base + 200000 in
  let sc = base + 1536 in
  (dl + 6 + flen >= 1024) ? (0 - 1) : (
    let _c0 = sogc_copy_cstr(fp, dirp, dl, sc) in
    let _s0 = buf_set_byte(fp, dl, 47) in
    let _c1 = sogc_copy_cstr(fp + dl + 1, fname_ptr, flen, sc) in
    let _t0 = sogc_copy_cstr(tp, dirp, dl, sc) in
    let _t1 = buf_set_byte(tp, dl, 47) + buf_set_byte(tp, dl + 1, 46) in
    let _t2 = sogc_copy_cstr(tp + dl + 2, fname_ptr, flen, sc) in
    let _t3 = buf_set_byte(tp, dl + 2 + flen, 46) + buf_set_byte(tp, dl + 3 + flen, 116) + buf_set_byte(tp, dl + 4 + flen, 109) + buf_set_byte(tp, dl + 5 + flen, 112) + buf_set_byte(tp, dl + 6 + flen, 0) in
    let fd = sys_openat(0 - 100, tp, 131649, 420) in
    fd < 0 ? ((0 - 1) + ((_c0 + _s0 + _c1 + _t0 + _t1 + _t2 + _t3) & 0)) : (
      let wsc = base + 201024 in
      let _w0 = buf_set_u64(wsc, 0, fd) + buf_set_u64(wsc, 8, data_ptr) + buf_set_u64(wsc, 16, dlen) + buf_set_u64(wsc, 24, 0) in
      let wn = iterate(cva_write_step, 16, 0, wsc) in
      let _cl = sys_close(fd + ((_w0 + _c0 + _s0 + _c1 + _t0 + _t1 + _t2 + _t3) & 0)) in
      wn != dlen ? (
        let _ul = sys_unlinkat(0 - 100, tp, 0) in
        (0 - 1) + ((_cl + _ul) & 0)
      ) : (
        let rr = sys_rename(tp, fp) in
        rr != 0 ? (
          let _ul = sys_unlinkat(0 - 100, tp, 0) in
          (0 - 1) + ((_cl + _ul) & 0)
        ) : (0 + (_cl & 0))
      )
    )
  );


/// Append literal string s of length n written by helper into obuf at pos.
effect(mmap) fn cva_jqkey(obuf:int, pos:int, kp:int, klen:int, sc:int) -> int =
  let p1 = cva_jb(obuf, pos, 34) in
  let p2 = cva_jcopy(obuf, p1, kp, klen, sc) in
  let p3 = cva_jb(obuf, p2, 34) in
  cva_jb(obuf, p3, 58);

/// Write ASCII literal 'inventory_fingerprint' into dst buffer.
effect(mmap) fn cva_s_k_inv_fp(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 105) + buf_set_byte(dst, 1, 110) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 101) + buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 116) in
  let _s6 = buf_set_byte(dst, 6, 111) + buf_set_byte(dst, 7, 114) + buf_set_byte(dst, 8, 121) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 102) + buf_set_byte(dst, 11, 105) in
  let _s12 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 103) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 114) + buf_set_byte(dst, 16, 112) + buf_set_byte(dst, 17, 114) in
  let _s18 = buf_set_byte(dst, 18, 105) + buf_set_byte(dst, 19, 110) + buf_set_byte(dst, 20, 116) in
  21 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Write ASCII literal 'last_marker' into dst buffer.
effect(mmap) fn cva_s_k_last_marker(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 108) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 109) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 114) + buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 114) in
  11 + ((_s0 + _s6) & 0);

/// Write ASCII literal 'last_value' into dst buffer.
effect(mmap) fn cva_s_k_last_value(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 108) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 118) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 108) + buf_set_byte(dst, 8, 117) + buf_set_byte(dst, 9, 101) in
  10 + ((_s0 + _s6) & 0);

/// Write ASCII literal 'definition' into dst buffer.
effect(mmap) fn cva_s_k_definition(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 100) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 102) + buf_set_byte(dst, 3, 105) + buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 105) in
  let _s6 = buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 105) + buf_set_byte(dst, 8, 111) + buf_set_byte(dst, 9, 110) in
  10 + ((_s0 + _s6) & 0);

/// Write ASCII literal 'all hard backlogs zero and rotating cleanup sweeps zero for 3 fresh runs' into dst buffer.
effect(mmap) fn cva_s_v_definition(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 97) + buf_set_byte(dst, 1, 108) + buf_set_byte(dst, 2, 108) + buf_set_byte(dst, 3, 32) + buf_set_byte(dst, 4, 104) + buf_set_byte(dst, 5, 97) in
  let _s6 = buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 100) + buf_set_byte(dst, 8, 32) + buf_set_byte(dst, 9, 98) + buf_set_byte(dst, 10, 97) + buf_set_byte(dst, 11, 99) in
  let _s12 = buf_set_byte(dst, 12, 107) + buf_set_byte(dst, 13, 108) + buf_set_byte(dst, 14, 111) + buf_set_byte(dst, 15, 103) + buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 32) in
  let _s18 = buf_set_byte(dst, 18, 122) + buf_set_byte(dst, 19, 101) + buf_set_byte(dst, 20, 114) + buf_set_byte(dst, 21, 111) + buf_set_byte(dst, 22, 32) + buf_set_byte(dst, 23, 97) in
  let _s24 = buf_set_byte(dst, 24, 110) + buf_set_byte(dst, 25, 100) + buf_set_byte(dst, 26, 32) + buf_set_byte(dst, 27, 114) + buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 116) in
  let _s30 = buf_set_byte(dst, 30, 97) + buf_set_byte(dst, 31, 116) + buf_set_byte(dst, 32, 105) + buf_set_byte(dst, 33, 110) + buf_set_byte(dst, 34, 103) + buf_set_byte(dst, 35, 32) in
  let _s36 = buf_set_byte(dst, 36, 99) + buf_set_byte(dst, 37, 108) + buf_set_byte(dst, 38, 101) + buf_set_byte(dst, 39, 97) + buf_set_byte(dst, 40, 110) + buf_set_byte(dst, 41, 117) in
  let _s42 = buf_set_byte(dst, 42, 112) + buf_set_byte(dst, 43, 32) + buf_set_byte(dst, 44, 115) + buf_set_byte(dst, 45, 119) + buf_set_byte(dst, 46, 101) + buf_set_byte(dst, 47, 101) in
  let _s48 = buf_set_byte(dst, 48, 112) + buf_set_byte(dst, 49, 115) + buf_set_byte(dst, 50, 32) + buf_set_byte(dst, 51, 122) + buf_set_byte(dst, 52, 101) + buf_set_byte(dst, 53, 114) in
  let _s54 = buf_set_byte(dst, 54, 111) + buf_set_byte(dst, 55, 32) + buf_set_byte(dst, 56, 102) + buf_set_byte(dst, 57, 111) + buf_set_byte(dst, 58, 114) + buf_set_byte(dst, 59, 32) in
  let _s60 = buf_set_byte(dst, 60, 51) + buf_set_byte(dst, 61, 32) + buf_set_byte(dst, 62, 102) + buf_set_byte(dst, 63, 114) + buf_set_byte(dst, 64, 101) + buf_set_byte(dst, 65, 115) in
  let _s66 = buf_set_byte(dst, 66, 104) + buf_set_byte(dst, 67, 32) + buf_set_byte(dst, 68, 114) + buf_set_byte(dst, 69, 117) + buf_set_byte(dst, 70, 110) + buf_set_byte(dst, 71, 115) in
  72 + ((_s0 + _s6 + _s12 + _s18 + _s24 + _s30 + _s36 + _s42 + _s48 + _s54 + _s60 + _s66) & 0);

/// Write ASCII literal 'generated_epoch' into dst buffer.
effect(mmap) fn cva_s_k_gen_epoch(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 103) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 110) + buf_set_byte(dst, 3, 101) + buf_set_byte(dst, 4, 114) + buf_set_byte(dst, 5, 97) in
  let _s6 = buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 101) + buf_set_byte(dst, 8, 100) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 112) in
  let _s12 = buf_set_byte(dst, 12, 111) + buf_set_byte(dst, 13, 99) + buf_set_byte(dst, 14, 104) in
  15 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'hard_backlogs' into dst buffer.
effect(mmap) fn cva_s_k_hard_backlogs(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 104) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 100) + buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 98) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) + buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 108) + buf_set_byte(dst, 10, 111) + buf_set_byte(dst, 11, 103) in
  let _s12 = buf_set_byte(dst, 12, 115) in
  13 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'known' into dst buffer.
effect(mmap) fn cva_s_k_known(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 107) + buf_set_byte(dst, 1, 110) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 119) + buf_set_byte(dst, 4, 110) in
  5 + ((_s0) & 0);

/// Write ASCII literal 'marker' into dst buffer.
effect(mmap) fn cva_s_k_marker(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) + buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 114) in
  6 + ((_s0) & 0);

/// Write ASCII literal 'name' into dst buffer.
effect(mmap) fn cva_s_k_name(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 110) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 109) + buf_set_byte(dst, 3, 101) in
  4 + ((_s0) & 0);

/// Write ASCII literal 'path' into dst buffer.
effect(mmap) fn cva_s_k_path(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 112) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 116) + buf_set_byte(dst, 3, 104) in
  4 + ((_s0) & 0);

/// Write ASCII literal 'value' into dst buffer.
effect(mmap) fn cva_s_k_value(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 118) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 108) + buf_set_byte(dst, 3, 117) + buf_set_byte(dst, 4, 101) in
  5 + ((_s0) & 0);

/// Write ASCII literal 'zero' into dst buffer.
effect(mmap) fn cva_s_k_zero(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 122) + buf_set_byte(dst, 1, 101) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 111) in
  4 + ((_s0) & 0);

/// Write ASCII literal 'candidates_seen' into dst buffer.
effect(mmap) fn cva_s_k_cands_seen(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 99) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 110) + buf_set_byte(dst, 3, 100) + buf_set_byte(dst, 4, 105) + buf_set_byte(dst, 5, 100) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 116) + buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 95) + buf_set_byte(dst, 11, 115) in
  let _s12 = buf_set_byte(dst, 12, 101) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 110) in
  15 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'cache_age_seconds' into dst buffer.
effect(mmap) fn cva_s_k_cache_age_s(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 99) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 99) + buf_set_byte(dst, 3, 104) + buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 95) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 103) + buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 101) in
  let _s12 = buf_set_byte(dst, 12, 99) + buf_set_byte(dst, 13, 111) + buf_set_byte(dst, 14, 110) + buf_set_byte(dst, 15, 100) + buf_set_byte(dst, 16, 115) in
  17 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'cache_hit' into dst buffer.
effect(mmap) fn cva_s_k_cache_hit(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 99) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 99) + buf_set_byte(dst, 3, 104) + buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 95) in
  let _s6 = buf_set_byte(dst, 6, 104) + buf_set_byte(dst, 7, 105) + buf_set_byte(dst, 8, 116) in
  9 + ((_s0 + _s6) & 0);

/// Write ASCII literal 'historical_nested_proof_count' into dst buffer.
effect(mmap) fn cva_s_k_hist_nested(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 104) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 111) + buf_set_byte(dst, 5, 114) in
  let _s6 = buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 99) + buf_set_byte(dst, 8, 97) + buf_set_byte(dst, 9, 108) + buf_set_byte(dst, 10, 95) + buf_set_byte(dst, 11, 110) in
  let _s12 = buf_set_byte(dst, 12, 101) + buf_set_byte(dst, 13, 115) + buf_set_byte(dst, 14, 116) + buf_set_byte(dst, 15, 101) + buf_set_byte(dst, 16, 100) + buf_set_byte(dst, 17, 95) in
  let _s18 = buf_set_byte(dst, 18, 112) + buf_set_byte(dst, 19, 114) + buf_set_byte(dst, 20, 111) + buf_set_byte(dst, 21, 111) + buf_set_byte(dst, 22, 102) + buf_set_byte(dst, 23, 95) in
  let _s24 = buf_set_byte(dst, 24, 99) + buf_set_byte(dst, 25, 111) + buf_set_byte(dst, 26, 117) + buf_set_byte(dst, 27, 110) + buf_set_byte(dst, 28, 116) in
  29 + ((_s0 + _s6 + _s12 + _s18 + _s24) & 0);

/// Write ASCII literal 'protected_summary' into dst buffer.
effect(mmap) fn cva_s_k_prot_summary(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 112) + buf_set_byte(dst, 1, 114) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 99) in
  let _s6 = buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 101) + buf_set_byte(dst, 8, 100) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 117) in
  let _s12 = buf_set_byte(dst, 12, 109) + buf_set_byte(dst, 13, 109) + buf_set_byte(dst, 14, 97) + buf_set_byte(dst, 15, 114) + buf_set_byte(dst, 16, 121) in
  17 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'workspace_generated_protected' into dst buffer.
effect(mmap) fn cva_s_k_wg_prot(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) + buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) + buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 103) + buf_set_byte(dst, 11, 101) in
  let _s12 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 97) + buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 101) in
  let _s18 = buf_set_byte(dst, 18, 100) + buf_set_byte(dst, 19, 95) + buf_set_byte(dst, 20, 112) + buf_set_byte(dst, 21, 114) + buf_set_byte(dst, 22, 111) + buf_set_byte(dst, 23, 116) in
  let _s24 = buf_set_byte(dst, 24, 101) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 116) + buf_set_byte(dst, 27, 101) + buf_set_byte(dst, 28, 100) in
  29 + ((_s0 + _s6 + _s12 + _s18 + _s24) & 0);

/// Write ASCII literal 'workspace_stale_deleted' into dst buffer.
effect(mmap) fn cva_s_k_ws_del(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) + buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) + buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 116) in
  let _s12 = buf_set_byte(dst, 12, 97) + buf_set_byte(dst, 13, 108) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 95) + buf_set_byte(dst, 16, 100) + buf_set_byte(dst, 17, 101) in
  let _s18 = buf_set_byte(dst, 18, 108) + buf_set_byte(dst, 19, 101) + buf_set_byte(dst, 20, 116) + buf_set_byte(dst, 21, 101) + buf_set_byte(dst, 22, 100) in
  23 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Write ASCII literal 'workspace_stale_evaluated' into dst buffer.
effect(mmap) fn cva_s_k_ws_eval(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 119) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 107) + buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 112) in
  let _s6 = buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) + buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 116) in
  let _s12 = buf_set_byte(dst, 12, 97) + buf_set_byte(dst, 13, 108) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 95) + buf_set_byte(dst, 16, 101) + buf_set_byte(dst, 17, 118) in
  let _s18 = buf_set_byte(dst, 18, 97) + buf_set_byte(dst, 19, 108) + buf_set_byte(dst, 20, 117) + buf_set_byte(dst, 21, 97) + buf_set_byte(dst, 22, 116) + buf_set_byte(dst, 23, 101) in
  let _s24 = buf_set_byte(dst, 24, 100) in
  25 + ((_s0 + _s6 + _s12 + _s18 + _s24) & 0);

/// Write ASCII literal 'root_available_bytes' into dst buffer.
effect(mmap) fn cva_s_k_root_avail(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 114) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 97) in
  let _s6 = buf_set_byte(dst, 6, 118) + buf_set_byte(dst, 7, 97) + buf_set_byte(dst, 8, 105) + buf_set_byte(dst, 9, 108) + buf_set_byte(dst, 10, 97) + buf_set_byte(dst, 11, 98) in
  let _s12 = buf_set_byte(dst, 12, 108) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 95) + buf_set_byte(dst, 15, 98) + buf_set_byte(dst, 16, 121) + buf_set_byte(dst, 17, 116) in
  let _s18 = buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 115) in
  20 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Write ASCII literal 'root_used_percent' into dst buffer.
effect(mmap) fn cva_s_k_root_used_pct(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 114) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 116) + buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 117) in
  let _s6 = buf_set_byte(dst, 6, 115) + buf_set_byte(dst, 7, 101) + buf_set_byte(dst, 8, 100) + buf_set_byte(dst, 9, 95) + buf_set_byte(dst, 10, 112) + buf_set_byte(dst, 11, 101) in
  let _s12 = buf_set_byte(dst, 12, 114) + buf_set_byte(dst, 13, 99) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 110) + buf_set_byte(dst, 16, 116) in
  17 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'safe_converged' into dst buffer.
effect(mmap) fn cva_s_k_safe_conv(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 115) + buf_set_byte(dst, 1, 97) + buf_set_byte(dst, 2, 102) + buf_set_byte(dst, 3, 101) + buf_set_byte(dst, 4, 95) + buf_set_byte(dst, 5, 99) in
  let _s6 = buf_set_byte(dst, 6, 111) + buf_set_byte(dst, 7, 110) + buf_set_byte(dst, 8, 118) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 114) + buf_set_byte(dst, 11, 103) in
  let _s12 = buf_set_byte(dst, 12, 101) + buf_set_byte(dst, 13, 100) in
  14 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'schema' into dst buffer.
effect(mmap) fn cva_s_k_schema(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 115) + buf_set_byte(dst, 1, 99) + buf_set_byte(dst, 2, 104) + buf_set_byte(dst, 3, 101) + buf_set_byte(dst, 4, 109) + buf_set_byte(dst, 5, 97) in
  6 + ((_s0) & 0);

/// Write ASCII literal 'sweeps' into dst buffer.
effect(mmap) fn cva_s_k_sweeps(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 115) + buf_set_byte(dst, 1, 119) + buf_set_byte(dst, 2, 101) + buf_set_byte(dst, 3, 101) + buf_set_byte(dst, 4, 112) + buf_set_byte(dst, 5, 115) in
  6 + ((_s0) & 0);

/// Write ASCII literal 'converged' into dst buffer.
effect(mmap) fn cva_s_k_converged(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 99) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 110) + buf_set_byte(dst, 3, 118) + buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 114) in
  let _s6 = buf_set_byte(dst, 6, 103) + buf_set_byte(dst, 7, 101) + buf_set_byte(dst, 8, 100) in
  9 + ((_s0 + _s6) & 0);

/// Write ASCII literal 'github_local_salvage' into dst buffer.
effect(mmap) fn cva_s_n_gh_salvage(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 103) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 116) + buf_set_byte(dst, 3, 104) + buf_set_byte(dst, 4, 117) + buf_set_byte(dst, 5, 98) in
  let _s6 = buf_set_byte(dst, 6, 95) + buf_set_byte(dst, 7, 108) + buf_set_byte(dst, 8, 111) + buf_set_byte(dst, 9, 99) + buf_set_byte(dst, 10, 97) + buf_set_byte(dst, 11, 108) in
  let _s12 = buf_set_byte(dst, 12, 95) + buf_set_byte(dst, 13, 115) + buf_set_byte(dst, 14, 97) + buf_set_byte(dst, 15, 108) + buf_set_byte(dst, 16, 118) + buf_set_byte(dst, 17, 97) in
  let _s18 = buf_set_byte(dst, 18, 103) + buf_set_byte(dst, 19, 101) in
  20 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Write ASCII literal 'trading_public_data' into dst buffer.
effect(mmap) fn cva_s_n_trading(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 116) + buf_set_byte(dst, 1, 114) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 100) + buf_set_byte(dst, 4, 105) + buf_set_byte(dst, 5, 110) in
  let _s6 = buf_set_byte(dst, 6, 103) + buf_set_byte(dst, 7, 95) + buf_set_byte(dst, 8, 112) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 98) + buf_set_byte(dst, 11, 108) in
  let _s12 = buf_set_byte(dst, 12, 105) + buf_set_byte(dst, 13, 99) + buf_set_byte(dst, 14, 95) + buf_set_byte(dst, 15, 100) + buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 116) in
  let _s18 = buf_set_byte(dst, 18, 97) in
  19 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Write ASCII literal 'myvpn_direct' into dst buffer.
effect(mmap) fn cva_s_n_myvpn_direct(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) + buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 95) in
  let _s6 = buf_set_byte(dst, 6, 100) + buf_set_byte(dst, 7, 105) + buf_set_byte(dst, 8, 114) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 116) in
  12 + ((_s0 + _s6) & 0);

/// Write ASCII literal 'myvpn_recovery' into dst buffer.
effect(mmap) fn cva_s_n_myvpn_rec(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) + buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 95) in
  let _s6 = buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 101) + buf_set_byte(dst, 8, 99) + buf_set_byte(dst, 9, 111) + buf_set_byte(dst, 10, 118) + buf_set_byte(dst, 11, 101) in
  let _s12 = buf_set_byte(dst, 12, 114) + buf_set_byte(dst, 13, 121) in
  14 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'myvpn_source_vault' into dst buffer.
effect(mmap) fn cva_s_n_myvpn_src(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) + buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 95) in
  let _s6 = buf_set_byte(dst, 6, 115) + buf_set_byte(dst, 7, 111) + buf_set_byte(dst, 8, 117) + buf_set_byte(dst, 9, 114) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 101) in
  let _s12 = buf_set_byte(dst, 12, 95) + buf_set_byte(dst, 13, 118) + buf_set_byte(dst, 14, 97) + buf_set_byte(dst, 15, 117) + buf_set_byte(dst, 16, 108) + buf_set_byte(dst, 17, 116) in
  18 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'myvpn_dataset_vault' into dst buffer.
effect(mmap) fn cva_s_n_myvpn_ds(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 109) + buf_set_byte(dst, 1, 121) + buf_set_byte(dst, 2, 118) + buf_set_byte(dst, 3, 112) + buf_set_byte(dst, 4, 110) + buf_set_byte(dst, 5, 95) in
  let _s6 = buf_set_byte(dst, 6, 100) + buf_set_byte(dst, 7, 97) + buf_set_byte(dst, 8, 116) + buf_set_byte(dst, 9, 97) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 101) in
  let _s12 = buf_set_byte(dst, 12, 116) + buf_set_byte(dst, 13, 95) + buf_set_byte(dst, 14, 118) + buf_set_byte(dst, 15, 97) + buf_set_byte(dst, 16, 117) + buf_set_byte(dst, 17, 108) in
  let _s18 = buf_set_byte(dst, 18, 116) in
  19 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Write ASCII literal 'github_workspace_existing_proofs' into dst buffer.
effect(mmap) fn cva_s_n_gh_proofs(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 103) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 116) + buf_set_byte(dst, 3, 104) + buf_set_byte(dst, 4, 117) + buf_set_byte(dst, 5, 98) in
  let _s6 = buf_set_byte(dst, 6, 95) + buf_set_byte(dst, 7, 119) + buf_set_byte(dst, 8, 111) + buf_set_byte(dst, 9, 114) + buf_set_byte(dst, 10, 107) + buf_set_byte(dst, 11, 115) in
  let _s12 = buf_set_byte(dst, 12, 112) + buf_set_byte(dst, 13, 97) + buf_set_byte(dst, 14, 99) + buf_set_byte(dst, 15, 101) + buf_set_byte(dst, 16, 95) + buf_set_byte(dst, 17, 101) in
  let _s18 = buf_set_byte(dst, 18, 120) + buf_set_byte(dst, 19, 105) + buf_set_byte(dst, 20, 115) + buf_set_byte(dst, 21, 116) + buf_set_byte(dst, 22, 105) + buf_set_byte(dst, 23, 110) in
  let _s24 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 95) + buf_set_byte(dst, 26, 112) + buf_set_byte(dst, 27, 114) + buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 111) in
  let _s30 = buf_set_byte(dst, 30, 102) + buf_set_byte(dst, 31, 115) in
  32 + ((_s0 + _s6 + _s12 + _s18 + _s24 + _s30) & 0);

/// Write ASCII literal 'docker_pending' into dst buffer.
effect(mmap) fn cva_s_n_docker(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 100) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 99) + buf_set_byte(dst, 3, 107) + buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 114) in
  let _s6 = buf_set_byte(dst, 6, 95) + buf_set_byte(dst, 7, 112) + buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 110) + buf_set_byte(dst, 10, 100) + buf_set_byte(dst, 11, 105) in
  let _s12 = buf_set_byte(dst, 12, 110) + buf_set_byte(dst, 13, 103) in
  14 + ((_s0 + _s6 + _s12) & 0);

/// Write ASCII literal 'github-workspace-archive' into dst buffer.
effect(mmap) fn cva_s_f_gh_archive(dst:int) -> int =
  let _s0 = buf_set_byte(dst, 0, 103) + buf_set_byte(dst, 1, 105) + buf_set_byte(dst, 2, 116) + buf_set_byte(dst, 3, 104) + buf_set_byte(dst, 4, 117) + buf_set_byte(dst, 5, 98) in
  let _s6 = buf_set_byte(dst, 6, 45) + buf_set_byte(dst, 7, 119) + buf_set_byte(dst, 8, 111) + buf_set_byte(dst, 9, 114) + buf_set_byte(dst, 10, 107) + buf_set_byte(dst, 11, 115) in
  let _s12 = buf_set_byte(dst, 12, 112) + buf_set_byte(dst, 13, 97) + buf_set_byte(dst, 14, 99) + buf_set_byte(dst, 15, 101) + buf_set_byte(dst, 16, 45) + buf_set_byte(dst, 17, 97) in
  let _s18 = buf_set_byte(dst, 18, 114) + buf_set_byte(dst, 19, 99) + buf_set_byte(dst, 20, 104) + buf_set_byte(dst, 21, 105) + buf_set_byte(dst, 22, 118) + buf_set_byte(dst, 23, 101) in
  24 + ((_s0 + _s6 + _s12 + _s18) & 0);

/// Append quoted JSON string value into obuf at pos; returns new pos.
effect(mmap) fn cva_jqstr(obuf:int, pos:int, vp:int, vlen:int, sc:int) -> int =
  let p1 = cva_jb(obuf, pos, 34) in
  let p2 = cva_jcopy(obuf, p1, vp, vlen, sc) in
  cva_jb(obuf, p2, 34);

/// Append "<dir>/<file>" as a quoted JSON string into obuf at pos.
effect(mmap) fn cva_jqpath(obuf:int, pos:int, dirp:int, dl:int, fp:int, fl:int, sc:int) -> int =
  let p1 = cva_jb(obuf, pos, 34) in
  let p2 = cva_jcopy(obuf, p1, dirp, dl, sc) in
  let p3 = cva_jb(obuf, p2, 47) in
  let p4 = cva_jcopy(obuf, p3, fp, fl, sc) in
  cva_jb(obuf, p4, 34);

/// Append "0.0" JSON float literal into obuf at pos.
effect(mmap) fn cva_jzero_float(obuf:int, pos:int) -> int =
  cva_jb(obuf, cva_jb(obuf, cva_jb(obuf, pos, 48), 46), 48);

/// Write one sweep tracking object matching exhaustive-convergence-track.json schema.
effect(mmap) fn cva_fmt_sweep_body(obuf:int, pos:int, val:int, streak:int, sc:int) -> int =
  let kb = sc + 256 in
  let p0 = cva_jb(obuf, pos, 123) in
  let p1 = cva_jqstr(obuf, cva_jqkey(obuf, p0, kb, cva_s_k_inv_fp(kb), sc), kb, 0, sc) in
  let p2 = cva_jqstr(obuf, cva_jqkey(obuf, cva_jb(obuf, p1, 44), kb, cva_s_k_last_marker(kb), sc), kb, 0, sc) in
  let p3 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p2, 44), kb, cva_s_k_last_value(kb), sc), val, sc) in
  let p4 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p3, 44), kb, cva_s_zero_streak(kb), sc), streak, sc) in
  cva_jb(obuf, p4, 125);

/// Format exhaustive-convergence-track.json into obuf and return length.
effect(mmap) fn cva_fmt_track(obuf:int, sv:int, st_streak:int, gv:int, gn_streak:int, sc:int) -> int =
  let p0 = cva_jb(obuf, 0, 123) in
  let gkl = cva_s_workspace_generated(sc + 256) in
  let p1 = cva_fmt_sweep_body(obuf, cva_jqkey(obuf, p0, sc + 256, gkl, sc), gv, gn_streak, sc) in
  let p2 = cva_jb(obuf, p1, 44) in
  let skl = cva_s_workspace_stale(sc + 256) in
  let p3 = cva_fmt_sweep_body(obuf, cva_jqkey(obuf, p2, sc + 256, skl, sc), sv, st_streak, sc) in
  let p4 = cva_jb(obuf, p3, 125) in
  cva_jb(obuf, p4, 10);

/// Write one hard_backlogs object base fields; if extra_kind==1 adds myvpn_direct fields, if 2 adds github_workspace_existing_proofs fields.
effect(mmap) fn cva_fmt_backlog_obj(obuf:int, pos:int, dirp:int, dl:int, name_len:int, np:int, file_len:int, fp:int, val:int, extra_kind:int, c3:int, d3:int, sc:int) -> int =
  let kb = sc + 256 in
  let known = val >= 0 ? 1 : 0 in
  let out_v = val >= 0 ? val : 0 in
  let is_z = (val == 0) ? 1 : 0 in
  let p0 = cva_jb(obuf, pos, 123) in
  let p1 = extra_kind == 1 ? (
    let e0 = cva_jint(obuf, cva_jqkey(obuf, p0, kb, cva_s_k_cands_seen(kb), sc), c3 >= 0 ? c3 : 0, sc) in
    let e1 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, e0, 44), kb, cva_s_deleted(kb), sc), d3, sc) in
    cva_jb(obuf, e1, 44)
  ) : extra_kind == 2 ? (
    let e0 = cva_jint(obuf, cva_jqkey(obuf, p0, kb, cva_s_k_cache_age_s(kb), sc), 0, sc) in
    let e1 = cva_jbool(obuf, cva_jqkey(obuf, cva_jb(obuf, e0, 44), kb, cva_s_k_cache_hit(kb), sc), 0) in
    let e2 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, e1, 44), kb, cva_s_k_hist_nested(kb), sc), 0, sc) in
    cva_jb(obuf, e2, 44)
  ) : p0 in
  let p2 = cva_jbool(obuf, cva_jqkey(obuf, p1, kb, cva_s_k_known(kb), sc), known) in
  let p3 = cva_jqstr(obuf, cva_jqkey(obuf, cva_jb(obuf, p2, 44), kb, cva_s_k_marker(kb), sc), kb, 0, sc) in
  let p4 = cva_jqstr(obuf, cva_jqkey(obuf, cva_jb(obuf, p3, 44), kb, cva_s_k_name(kb), sc), np, name_len, sc) in
  let p5 = cva_jqpath(obuf, cva_jqkey(obuf, cva_jb(obuf, p4, 44), kb, cva_s_k_path(kb), sc), dirp, dl, fp, file_len, sc) in
  let p6 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p5, 44), kb, cva_s_k_value(kb), sc), out_v, sc) in
  let p7 = cva_jbool(obuf, cva_jqkey(obuf, cva_jb(obuf, p6, 44), kb, cva_s_k_zero(kb), sc), is_z) in
  cva_jb(obuf, p7, 125);

/// Write one sweeps array object matching exhaustive-convergence.json schema.
effect(mmap) fn cva_fmt_sweep_obj(obuf:int, pos:int, dirp:int, dl:int, name_len:int, np:int, file_len:int, fp:int, val:int, streak:int, cmp:int, conv:int, sc:int) -> int =
  let kb = sc + 256 in
  let known = val >= 0 ? 1 : 0 in
  let out_v = val >= 0 ? val : 0 in
  let p0 = cva_jb(obuf, pos, 123) in
  let p1 = cva_jbool(obuf, cva_jqkey(obuf, p0, kb, cva_s_k_converged(kb), sc), conv) in
  let p2 = cva_jbool(obuf, cva_jqkey(obuf, cva_jb(obuf, p1, 44), kb, cva_s_inventory_complete(kb), sc), cmp) in
  let p3 = cva_jbool(obuf, cva_jqkey(obuf, cva_jb(obuf, p2, 44), kb, cva_s_k_known(kb), sc), known) in
  let p4 = cva_jqstr(obuf, cva_jqkey(obuf, cva_jb(obuf, p3, 44), kb, cva_s_k_marker(kb), sc), kb, 0, sc) in
  let p5 = cva_jqstr(obuf, cva_jqkey(obuf, cva_jb(obuf, p4, 44), kb, cva_s_k_name(kb), sc), np, name_len, sc) in
  let p6 = cva_jqpath(obuf, cva_jqkey(obuf, cva_jb(obuf, p5, 44), kb, cva_s_k_path(kb), sc), dirp, dl, fp, file_len, sc) in
  let p7 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p6, 44), kb, cva_s_k_value(kb), sc), out_v, sc) in
  let p8 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p7, 44), kb, cva_s_zero_streak(kb), sc), streak, sc) in
  cva_jb(obuf, p8, 125);

/// Format exhaustive-convergence.json 1-to-1 with exhaustive-convergence.py schema; returns length.
/// Reads per-backlog metrics from meta buffer (u64 slots):
///   0:v1 8:v2 16:v3 24:c3 32:d3 40:v4 48:v5 56:v6 64:v7 72:scmp 80:sconv 88:gcmp 96:gconv
effect(mmap) fn cva_fmt_out(obuf:int, dirp:int, dl:int, now_ep:int, safe:int, sv:int, st_s:int, gv:int, gn_s:int, meta:int, sc:int) -> int =
  let kb = sc + 256 in
  let np = sc + 512 in
  let fp = sc + 768 in
  let p0 = cva_jb(obuf, 0, 123) in
  let p1 = cva_jqstr(obuf, cva_jqkey(obuf, p0, kb, cva_s_k_definition(kb), sc), np, cva_s_v_definition(np), sc) in
  let p2 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p1, 44), kb, cva_s_k_gen_epoch(kb), sc), now_ep, sc) in
  let p3 = cva_jb(obuf, cva_jqkey(obuf, cva_jb(obuf, p2, 44), kb, cva_s_k_hard_backlogs(kb), sc), 91) in
  let b1 = cva_fmt_backlog_obj(obuf, p3, dirp, dl, cva_s_n_gh_salvage(np), np, cva_s_github_salvage_offload_json(fp), fp, buf_u64(meta, 0), 0, 0, 0, sc) in
  let b2 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b1, 44), dirp, dl, cva_s_n_trading(np), np, cva_s_trading_public_data_gc_json(fp), fp, buf_u64(meta, 8), 0, 0, 0, sc) in
  let b3 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b2, 44), dirp, dl, cva_s_n_myvpn_direct(np), np, cva_s_myvpn_cache_direct_json(fp), fp, buf_u64(meta, 16), 1, buf_u64(meta, 24), buf_u64(meta, 32), sc) in
  let b4 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b3, 44), dirp, dl, cva_s_n_myvpn_rec(np), np, cva_s_myvpn_cache_recovery_json(fp), fp, buf_u64(meta, 40), 0, 0, 0, sc) in
  let b5 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b4, 44), dirp, dl, cva_s_n_myvpn_src(np), np, cva_s_myvpn_source_vault_offload_json(fp), fp, buf_u64(meta, 48), 0, 0, 0, sc) in
  let b6 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b5, 44), dirp, dl, cva_s_n_myvpn_ds(np), np, cva_s_myvpn_dataset_vault_offload_json(fp), fp, buf_u64(meta, 56), 0, 0, 0, sc) in
  let b7 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b6, 44), dirp, dl, cva_s_n_gh_proofs(np), np, cva_s_f_gh_archive(fp), fp, 0, 2, 0, 0, sc) in
  let b8 = cva_fmt_backlog_obj(obuf, cva_jb(obuf, b7, 44), dirp, dl, cva_s_n_docker(np), np, cva_s_docker_gc_pending_json(fp), fp, buf_u64(meta, 64), 0, 0, 0, sc) in
  let p4 = cva_jb(obuf, b8, 93) in
  let p5 = cva_jb(obuf, cva_jqkey(obuf, cva_jb(obuf, p4, 44), kb, cva_s_k_prot_summary(kb), sc), 123) in
  let ps1 = cva_jint(obuf, cva_jqkey(obuf, p5, kb, cva_s_k_wg_prot(kb), sc), 0, sc) in
  let ps2 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, ps1, 44), kb, cva_s_k_ws_del(kb), sc), 0, sc) in
  let ps3 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, ps2, 44), kb, cva_s_k_ws_eval(kb), sc), 0, sc) in
  let p6 = cva_jb(obuf, ps3, 125) in
  let p7 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p6, 44), kb, cva_s_k_root_avail(kb), sc), 0, sc) in
  let p8 = cva_jzero_float(obuf, cva_jqkey(obuf, cva_jb(obuf, p7, 44), kb, cva_s_k_root_used_pct(kb), sc)) in
  let p9 = cva_jbool(obuf, cva_jqkey(obuf, cva_jb(obuf, p8, 44), kb, cva_s_k_safe_conv(kb), sc), safe) in
  let p10 = cva_jint(obuf, cva_jqkey(obuf, cva_jb(obuf, p9, 44), kb, cva_s_k_schema(kb), sc), 1, sc) in
  let p11 = cva_jb(obuf, cva_jqkey(obuf, cva_jb(obuf, p10, 44), kb, cva_s_k_sweeps(kb), sc), 91) in
  let sw1 = cva_fmt_sweep_obj(obuf, p11, dirp, dl, cva_s_workspace_stale(np), np, cva_s_workspace_stale_gc_json(fp), fp, sv, st_s, buf_u64(meta, 72), buf_u64(meta, 80), sc) in
  let sw2 = cva_fmt_sweep_obj(obuf, cva_jb(obuf, sw1, 44), dirp, dl, cva_s_workspace_generated(np), np, cva_s_workspace_generated_gc_json(fp), fp, gv, gn_s, buf_u64(meta, 88), buf_u64(meta, 96), sc) in
  let p12 = cva_jb(obuf, cva_jb(obuf, sw2, 93), 125) in
  cva_jb(obuf, p12, 10);

/// Run --convergence-audit mode (--dry-run default, --apply atomic write); returns 0 OK, 64 bad flags, 65 write error.
effect(openat, read, close, write, mmap, clock_gettime, rename, unlinkat) fn cva_run(st:int, argc:int) -> int =
  let base = st + 3145728 in
  let slots = base + 1600 in
  let d0 = pna_put_default_dir(base) in
  let _i0 = buf_set_u64(slots, 0, d0) + buf_set_u64(slots, 8, 1) + buf_set_u64(slots, 16, 0) in
  let _i1 = buf_set_u64(slots, 24, 0) + buf_set_u64(slots, 32, 0) + buf_set_u64(slots, 40, 0) + buf_set_u64(slots, 48, 0) in
  let _i2 = buf_set_u64(slots, 112, 0) + buf_set_u64(slots, 120, argc) in
  let _pa = argc > 2 ? iterate(cva_parse_arg_step, argc - 2, 0, st) : 0 in
  buf_u64(slots, 24) != 0 ? (
    let w = sys_write(2, "CONVERGENCE_AUDIT=ERR code=64 msg=bad_args\n", 43) in
    64 + ((_i0 + _i1 + _i2 + _pa + w) & 0)
  ) :
  buf_u64(slots, 16) == 1 ? (cva_run_selftest(base) + ((_i0 + _i1 + _i2 + _pa) & 0)) : (
    let dl = buf_u64(slots, 0) in
    let dfd = sys_openat(0 - 100, base, 589824, 0) in
    dfd < 0 ? (
      let w = sys_write(2, "CONVERGENCE_AUDIT=ERR code=64 msg=open_dir\n", 43) in
      64 + ((_i0 + _i1 + _i2 + _pa + w) & 0)
    ) : (
      let _cd = sys_close(dfd) in
      let fb = base + 2048 in
      let tb = base + 133120 in
      let sc = base + 195000 in
      let osc = base + 196000 in
      let kb = base + 194000 in
      let n1 = cva_read_rel(base, kb, cva_s_github_salvage_offload_json(kb), fb, 131072) in
      let v1 = n1 > 0 ? cva_json_int_or(fb, 0, n1, kb, cva_s_remaining_dirs(kb), 0 - 1, sc) : (0 - 1) in
      let _r1 = cva_record_backlog(slots, v1) in
      let n2 = cva_read_rel(base, kb, cva_s_trading_public_data_gc_json(kb), fb, 131072) in
      let v2a = n2 > 0 ? cva_json_int_or(fb, 0, n2, kb, cva_s_candidate_count(kb), 0 - 1, sc) : (0 - 1) in
      let v2 = (v2a >= 0 || n2 <= 0) ? v2a : cva_json_int_or(fb, 0, n2, kb, cva_s_backlog_count(kb), 0 - 1, sc) in
      let _r2 = cva_record_backlog(slots, v2) in
      let n3 = cva_read_rel(base, kb, cva_s_myvpn_cache_direct_json(kb), fb, 131072) in
      let c3a = n3 > 0 ? cva_json_int_or(fb, 0, n3, kb, cva_s_candidate_count(kb), 0 - 1, sc) : (0 - 1) in
      let c3 = (c3a >= 0 || n3 <= 0) ? c3a : cva_json_int_or(fb, 0, n3, kb, cva_s_direct_count(kb), 0 - 1, sc) in
      let d3 = n3 > 0 ? cva_json_int_or(fb, 0, n3, kb, cva_s_deleted(kb), 0, sc) : 0 in
      let v3 = c3 >= 0 ? (c3 > d3 ? (c3 - d3) : 0) : (0 - 1) in
      let _r3 = cva_record_backlog(slots, v3) in
      let n4 = cva_read_rel(base, kb, cva_s_myvpn_cache_recovery_json(kb), fb, 131072) in
      let v4a = n4 > 0 ? cva_json_int_or(fb, 0, n4, kb, cva_s_candidate_count(kb), 0 - 1, sc) : (0 - 1) in
      let v4 = (v4a >= 0 || n4 <= 0) ? v4a : cva_json_int_or(fb, 0, n4, kb, cva_s_recovery_count(kb), 0 - 1, sc) in
      let _r4 = cva_record_backlog(slots, v4) in
      let n5 = cva_read_rel(base, kb, cva_s_myvpn_source_vault_offload_json(kb), fb, 131072) in
      let v5 = n5 > 0 ? cva_json_int_or(fb, 0, n5, kb, cva_s_remaining_candidates(kb), 0 - 1, sc) : (0 - 1) in
      let _r5 = cva_record_backlog(slots, v5) in
      let n6 = cva_read_rel(base, kb, cva_s_myvpn_dataset_vault_offload_json(kb), fb, 131072) in
      let v6 = n6 > 0 ? cva_json_int_or(fb, 0, n6, kb, cva_s_remaining_candidates(kb), 0 - 1, sc) : (0 - 1) in
      let _r6 = cva_record_backlog(slots, v6) in
      let n7 = cva_read_rel(base, kb, cva_s_docker_gc_pending_json(kb), fb, 131072) in
      let v7 = n7 > 0 ? cva_docker_pending_cnt(fb, n7, sc) : 0 in
      let _r7 = cva_record_backlog(slots, v7) in
      let nt = cva_read_rel(base, kb, cva_s_exhaustive_convergence_track_json(kb), tb, 65536) in
      let has_st = nt > 0 ? cva_find_obj_range(tb, 0, nt, kb, cva_s_workspace_stale(kb), osc) : 0 in
      let st_streak = has_st == 1 ? cva_json_int_or(tb, buf_u64(osc, 32), buf_u64(osc, 40), kb, cva_s_zero_streak(kb), 0, sc) : 0 in
      let has_gn = nt > 0 ? cva_find_obj_range(tb, 0, nt, kb, cva_s_workspace_generated(kb), osc) : 0 in
      let gn_streak = has_gn == 1 ? cva_json_int_or(tb, buf_u64(osc, 32), buf_u64(osc, 40), kb, cva_s_zero_streak(kb), 0, sc) : 0 in
      let ns = cva_read_rel(base, kb, cva_s_workspace_stale_gc_json(kb), fb, 131072) in
      let sva = ns > 0 ? cva_json_int_or(fb, 0, ns, kb, cva_s_deleted_bytes(kb), 0 - 1, sc) : (0 - 1) in
      let sv = (sva >= 0 || ns <= 0) ? sva : cva_json_int_or(fb, 0, ns, kb, cva_s_freed_bytes(kb), 0 - 1, sc) in
      let scmp = (ns > 0 && cva_json_bool_true(fb, 0, ns, kb, cva_s_inventory_complete(kb), sc) == 1 && cva_json_nonempty_str(fb, 0, ns, kb, cva_s_inventory_fingerprint(kb), sc) == 1) ? 1 : 0 in
      let sconv = (scmp == 1 && sv == 0 && st_streak >= 3) ? 1 : 0 in
      let ng = cva_read_rel(base, kb, cva_s_workspace_generated_gc_json(kb), fb, 131072) in
      let gva = ng > 0 ? cva_json_int_or(fb, 0, ng, kb, cva_s_deleted_bytes(kb), 0 - 1, sc) : (0 - 1) in
      let gv = (gva >= 0 || ng <= 0) ? gva : cva_json_int_or(fb, 0, ng, kb, cva_s_freed_bytes(kb), 0 - 1, sc) in
      let gcmp = (ng > 0 && cva_json_bool_true(fb, 0, ng, kb, cva_s_inventory_complete(kb), sc) == 1 && cva_json_nonempty_str(fb, 0, ng, kb, cva_s_inventory_fingerprint(kb), sc) == 1) ? 1 : 0 in
      let gconv = (gcmp == 1 && gv == 0 && gn_streak >= 3) ? 1 : 0 in
      let sp = (sconv == 0 ? 1 : 0) + (gconv == 0 ? 1 : 0) in
      let hnz = buf_u64(slots, 32) in
      let huk = buf_u64(slots, 40) in
      let safe = (hnz == 0 && huk == 0 && sp == 0) ? 1 : 0 in
      let _w0 = sys_write(1, "CONVERGENCE_AUDIT safe_converged=", 33) in
      let o0 = w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), safe) in
      let o1 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o0, 32, 104, 97, 114), 100, 95, 110, 111), 110, 122, 101, 114) in
      let o2 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o1, 111), 61), hnz) in
      let o3 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o2, 32, 104, 97, 114), 100, 95, 117, 110), 107, 110, 111, 119) in
      let o4 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o3, 110), 61), huk) in
      let o5 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o4, 32, 115, 119, 101), 101, 112, 115, 95), 112, 101, 110, 100) in
      let o6 = w24_rob_ob_put_int(w24_rob_ob_put4(o5, 105, 110, 103, 61), sp) in
      let o7 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o6, 32, 115, 116, 97), 108, 101, 95, 115), 116, 114, 101, 97) in
      let o8 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o7, 107), 61), st_streak) in
      let o9 = w24_rob_ob_put4(w24_rob_ob_put4(w24_rob_ob_put4(o8, 32, 103, 101, 110), 95, 115, 116, 114), 101, 97, 107, 61) in
      let o10 = w24_rob_ob_put_int(o9, gn_streak) in
      let o11 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put4(w24_rob_ob_put4(o10, 32, 115, 116, 97), 108, 101, 95, 118), 97), 108), 61), sv), 32) in
      let _fl0 = w24_rob_ob_flush(o11) in
      let _w1 = sys_write(1, "stale_cmp=", 10) in
      let p0 = w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), scmp) in
      let p1 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put4(w24_rob_ob_put4(p0, 32, 103, 101, 110), 95, 99, 109, 112), 61), gcmp) in
      let p2 = w24_rob_ob_put_int(w24_rob_ob_put4(w24_rob_ob_put4(p1, 32, 100, 111, 99), 107, 101, 114, 61), v7) in
      let p3 = w24_rob_ob_put(p2, 10) in
      let _fl1 = w24_rob_ob_flush(p3) in
      let dry_run = buf_u64(slots, 8) in
      dry_run == 1 ? ((_cd + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _w0 + _fl0 + _w1 + _fl1 + dl) & 0) : (
        let ts = base + 202000 in
        let _ct = sys_clock_gettime(0, ts) in
        let now_ep = buf_u64(ts, 0) + (_ct & 0) in
        let obuf = base + 203000 in
        let fsc = base + 210000 in
        let eff_st_streak = (scmp == 1 && sv == 0) ? st_streak : 0 in
        let eff_gn_streak = (gcmp == 1 && gv == 0) ? gn_streak : 0 in
        let tlen = cva_fmt_track(obuf, sv, eff_st_streak, gv, eff_gn_streak, fsc) in
        let wr_tr = cva_write_atomic(base, kb, cva_s_exhaustive_convergence_track_json(kb), obuf, tlen) in
        wr_tr != 0 ? (
          let ew = sys_write(2, "CONVERGENCE_AUDIT=ERR code=65 msg=write_track\n", 46) in
          65 + ((_cd + _fl1 + ew) & 0)
        ) : (
          let meta = base + 202064 in
          let _m0 = buf_set_u64(meta, 0, v1) + buf_set_u64(meta, 8, v2) + buf_set_u64(meta, 16, v3) + buf_set_u64(meta, 24, c3) + buf_set_u64(meta, 32, d3) in
          let _m1 = buf_set_u64(meta, 40, v4) + buf_set_u64(meta, 48, v5) + buf_set_u64(meta, 56, v6) + buf_set_u64(meta, 64, v7) in
          let _m2 = buf_set_u64(meta, 72, scmp) + buf_set_u64(meta, 80, sconv) + buf_set_u64(meta, 88, gcmp) + buf_set_u64(meta, 96, gconv) in
          let olen = cva_fmt_out(obuf, base, dl + ((_m0 + _m1 + _m2) & 0), now_ep, safe, sv, eff_st_streak, gv, eff_gn_streak, meta, fsc) in
          let wr_out = cva_write_atomic(base, kb, cva_s_out_json(kb), obuf, olen) in
          wr_out != 0 ? (
            let ew = sys_write(2, "CONVERGENCE_AUDIT=ERR code=65 msg=write_out\n", 44) in
            65 + ((_cd + _fl1 + ew) & 0)
          ) : ((_cd + _r1 + _r2 + _r3 + _r4 + _r5 + _r6 + _r7 + _w0 + _fl0 + _w1 + _fl1 + dl) & 0)
        )
      )
    )
  );


// =====================================================================
// --generations-gc-audit (pure-GS zero-libc read-only audit)
// Read-only audit of fleet-storage-gc.py --generations-only
// =====================================================================

/// Exact NUL-terminated match for --generations-gc-audit flag.
fn gga_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 103 && ub(p, 3) == 101 && ub(p, 4) == 110 && ub(p, 5) == 101 &&
   ub(p, 6) == 114 && ub(p, 7) == 97 && ub(p, 8) == 116 && ub(p, 9) == 105 &&
   ub(p, 10) == 111 && ub(p, 11) == 110 && ub(p, 12) == 115 && ub(p, 13) == 45 &&
   ub(p, 14) == 103 && ub(p, 15) == 99 && ub(p, 16) == 45 &&
   ub(p, 17) == 97 && ub(p, 18) == 117 && ub(p, 19) == 100 &&
   ub(p, 20) == 105 && ub(p, 21) == 116 && ub(p, 22) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --keep-generations flag.
fn gga_is_keep_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 107 && ub(p, 3) == 101 && ub(p, 4) == 101 && ub(p, 5) == 112 &&
   ub(p, 6) == 45 && ub(p, 7) == 103 && ub(p, 8) == 101 && ub(p, 9) == 110 &&
   ub(p, 10) == 101 && ub(p, 11) == 114 && ub(p, 12) == 97 && ub(p, 13) == 116 &&
   ub(p, 14) == 105 && ub(p, 15) == 111 && ub(p, 16) == 110 && ub(p, 17) == 115 &&
   ub(p, 18) == 0) ? 1 : 0;

/// True iff byte is lowercase ASCII hex digit [0-9a-f].
fn gga_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap) fn gga_sha40_step(ok:int, i:int, p:int) -> int =
  ok == 0 ? 0 : gga_is_hex_lower(ub(p, i));

/// True iff name has length 40 and all bytes are [0-9a-f].
effect(mmap) fn gga_is_sha40(p:int, nlen:int) -> int =
  nlen != 40 ? 0 : iterate(gga_sha40_step, 40, 1, p);

/// Write default generations dir "/var/tmp/mcp-webagents/control-plane/generations\0".
effect(mmap) fn gga_put_default_dir(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 116) + buf_set_byte(dst, 6, 109) + buf_set_byte(dst, 7, 112) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 109) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 112) in
  let _3 = buf_set_byte(dst, 12, 45) + buf_set_byte(dst, 13, 119) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 98) in
  let _4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 103) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 110) in
  let _5 = buf_set_byte(dst, 20, 116) + buf_set_byte(dst, 21, 115) + buf_set_byte(dst, 22, 47) + buf_set_byte(dst, 23, 99) in
  let _6 = buf_set_byte(dst, 24, 111) + buf_set_byte(dst, 25, 110) + buf_set_byte(dst, 26, 116) + buf_set_byte(dst, 27, 114) in
  let _7 = buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 108) + buf_set_byte(dst, 30, 45) + buf_set_byte(dst, 31, 112) in
  let _8 = buf_set_byte(dst, 32, 108) + buf_set_byte(dst, 33, 97) + buf_set_byte(dst, 34, 110) + buf_set_byte(dst, 35, 101) in
  let _9 = buf_set_byte(dst, 36, 47) + buf_set_byte(dst, 37, 103) + buf_set_byte(dst, 38, 101) + buf_set_byte(dst, 39, 110) in
  let _a = buf_set_byte(dst, 40, 101) + buf_set_byte(dst, 41, 114) + buf_set_byte(dst, 42, 97) + buf_set_byte(dst, 43, 116) in
  let _b = buf_set_byte(dst, 44, 105) + buf_set_byte(dst, 45, 111) + buf_set_byte(dst, 46, 110) + buf_set_byte(dst, 47, 115) in
  let _z = buf_set_byte(dst, 48, 0) in
  48 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _z) & 0);

// Dedicated region at base = st + 3407872:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: keep, 40: dlen, 48: total, 56: fd, 64: dry_run, 72: nread
//   dir   = base + 1024  (1024 B)
//   child = base + 2048  (2048 B)
//   lbuf  = base + 4096  (256 B)
//   sc    = base + 4352  (256 B)
//   dbuf  = base + 8192  (32768 B)
effect(mmap) fn gga_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 64, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  gga_is_keep_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let v = sogc_parse_uint_strict(cli_argv_ptr(idx + 1)) in
    v <= 0 ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _w = buf_set_u64(base, 32, v) + buf_set_u64(base, 8, 1) in
    acc + (_w & 0)
  ) :
  sogc_is_dir(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 4352) in
    let _w = buf_set_u64(base, 40, dlen) + buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(mmap, lstat) fn gga_check_entry(base:int, np:int, nl:int, dtype:int) -> int =
  gga_is_sha40(np, nl) == 0 ? 0 :
  dtype == 4 ? (
    let _w = buf_set_u64(base, 48, buf_u64(base, 48) + 1) in 1 + (_w & 0)
  ) :
  dtype != 0 ? 0 :
  let dlen = buf_u64(base, 40) in
  let cbuf = base + 2048 in
  let _c0 = sogc_copy_cstr(cbuf, base + 1024, dlen, base + 4352) in
  let _sl = buf_set_byte(cbuf, dlen, 47) in
  let _c1 = sogc_copy_cstr(cbuf + dlen + 1, np, nl, base + 4352) in
  let lbuf = base + 4096 in
  let lr = sys_lstat(cbuf, lbuf) in
  lr < 0 ? (0 + ((_c0 + _sl + _c1) & 0)) :
  let mode = ub(lbuf, 24) + (ub(lbuf, 25) * 256) in
  (mode & 61440) == 16384 ? (
    let _w = buf_set_u64(base, 48, buf_u64(base, 48) + 1) in 1 + ((_c0 + _sl + _c1 + _w) & 0)
  ) : (0 + ((_c0 + _sl + _c1) & 0));

effect(mmap, lstat) fn gga_dirent_step(off:int, i:int, base:int) -> int =
  let nread = buf_u64(base, 72) in
  off >= nread ? nread :
  let dbuf = base + 8192 in
  let reclen = ub(dbuf, off + 16) + (ub(dbuf, off + 17) * 256) in
  reclen <= 0 ? nread :
  let dtype = ub(dbuf, off + 18) in
  let np = dbuf + off + 19 in
  let nl = bslice_cstr_len(np, 256) in
  let _e = gga_check_entry(base, np, nl, dtype) in
  off + reclen + (_e & 0);

effect(getdents64, mmap, lstat) fn gga_read_dir_step(done:int, i:int, base:int) -> int =
  done != 0 ? done :
  let fd = buf_u64(base, 56) in
  let dbuf = base + 8192 in
  let nread = sys_getdents64(fd, dbuf, 32768) in
  nread <= 0 ? 1 :
  let _w = buf_set_u64(base, 72, nread) in
  let _l = iterate(gga_dirent_step, 1024, 0, base) in
  0 + ((_w + _l) & 0);

effect(mmap) fn gga_fill_step(buf:int, i:int, c:int) -> int =
  let _w = buf_set_byte(buf, i, c) in buf + (_w & 0);

effect(write, mmap) fn gga_selftest(base:int) -> int =
  let b1 = base + 4352 in
  let _f = iterate(gga_fill_step, 40, b1, 97) in
  let _z = buf_set_byte(b1, 40, 0) in
  let t1 = gga_is_sha40(b1, 40) in
  let _g = buf_set_byte(b1, 39, 103) in
  let t2 = gga_is_sha40(b1, 40) == 0 ? 1 : 0 in
  let t3 = gga_is_sha40(b1, 39) == 0 ? 1 : 0 in
  let _k0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 107) + buf_set_byte(b1, 3, 101) in
  let _k1 = buf_set_byte(b1, 4, 101) + buf_set_byte(b1, 5, 112) + buf_set_byte(b1, 6, 45) + buf_set_byte(b1, 7, 103) in
  let _k2 = buf_set_byte(b1, 8, 101) + buf_set_byte(b1, 9, 110) + buf_set_byte(b1, 10, 101) + buf_set_byte(b1, 11, 114) in
  let _k3 = buf_set_byte(b1, 12, 97) + buf_set_byte(b1, 13, 116) + buf_set_byte(b1, 14, 105) + buf_set_byte(b1, 15, 111) in
  let _k4 = buf_set_byte(b1, 16, 110) + buf_set_byte(b1, 17, 115) + buf_set_byte(b1, 18, 0) in
  let t4 = gga_is_keep_arg(b1) in
  let _s = (_f + _z + _g + _k0 + _k1 + _k2 + _k3 + _k4) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "GENERATIONS_GC_AUDIT_SELFTEST=PASS 4/4\n", 39) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "GENERATIONS_GC_AUDIT_SELFTEST=FAIL\n", 35) in
    1 + (_s + (w & 0))
  );

effect(openat, close, getdents64, lstat, write, mmap) fn gga_run(st:int, argc:int) -> int =
  let base = st + 3407872 in
  let dlen0 = gga_put_default_dir(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 3) + buf_set_u64(base, 40, dlen0) + buf_set_u64(base, 48, 0) + buf_set_u64(base, 64, 0) in
  let _pa = argc > 2 ? iterate(gga_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (gga_selftest(base) + _is) :
  let fd = sys_openat(0 - 100, base + 1024, 589824, 0) in
  fd < 0 ? (64 + _is) :
  let _wf = buf_set_u64(base, 56, fd) in
  let _rd = iterate(gga_read_dir_step, 512, 0, base) in
  let cl = sys_close(fd) in
  let total = buf_u64(base, 48) + ((_wf + _rd + cl) & 0) in
  let keep = buf_u64(base, 32) in
  let kept = total < keep ? total : keep in
  let cand = total - kept in
  let w0 = sys_write(1, "GENERATIONS_GC_AUDIT dir=", 25) in
  let dlen = buf_u64(base, 40) in
  let w1 = sys_write(1, base + 1024, dlen) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 32, 116, 111, 116) in
  let o1 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o0, 97), 108), 61), total) in
  let o2 = w24_rob_ob_put4(o1, 32, 107, 101, 112) in
  let o3 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o2, 116), 61), kept) in
  let o4 = w24_rob_ob_put4(o3, 32, 99, 97, 110) in
  let o5 = w24_rob_ob_put4(o4, 100, 105, 100, 97) in
  let o6 = w24_rob_ob_put_int(w24_rob_ob_put4(o5, 116, 101, 115, 61), cand) in
  let o7 = w24_rob_ob_put4(o6, 32, 107, 101, 101) in
  let o8 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o7, 112), 61), keep), 10) in
  let fl = w24_rob_ob_flush(o8) in
  0 + (_is + ((w0 + w1 + fl) & 0));


// ============================================================================
// Pure-GS zero-libc --disk-census-preflight (read-only policy/target/state)
// Dedicated 1 MiB mmap layout (base):
//   [0..65535]        policy.yaml buffer (max 65535 B)
//   [65536..589823]   disk-census.json buffer (max 524288 B)
//   [589824..606207]  slots & small scratch (16 KiB)
//   [606208..614399]  fixed_roots table (32 * 256 B)
//   [614400..622591]  shallow_roots table (32 * 256 B)
//   [622592..630783]  priority_roots table (32 * 256 B)
//   [630784..638975]  exclude_prefixes table (32 * 256 B)
//   [638976..704511]  getdents64 buffer (64 KiB)
//   [704512..708607]  path build buffer (4 KiB)
//   [708608..712703]  output/literal buffer (4 KiB)
//   [712704..974847]  seen paths table (1024 * 256 B)
// ============================================================================

/// Exact NUL-terminated match for --disk-census-preflight flag.
fn is_disk_census_preflight(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 &&
   ub(p, 4) == 115 && ub(p, 5) == 107 && ub(p, 6) == 45 && ub(p, 7) == 99 &&
   ub(p, 8) == 101 && ub(p, 9) == 110 && ub(p, 10) == 115 && ub(p, 11) == 117 &&
   ub(p, 12) == 115 && ub(p, 13) == 45 && ub(p, 14) == 112 && ub(p, 15) == 114 &&
   ub(p, 16) == 101 && ub(p, 17) == 102 && ub(p, 18) == 108 && ub(p, 19) == 105 &&
   ub(p, 20) == 103 && ub(p, 21) == 104 && ub(p, 22) == 116 && ub(p, 23) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --policy flag.
fn dcp_is_policy(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 111 &&
   ub(p, 4) == 108 && ub(p, 5) == 105 && ub(p, 6) == 99 && ub(p, 7) == 121 &&
   ub(p, 8) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --state flag.
fn dcp_is_state(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 116 &&
   ub(p, 4) == 97 && ub(p, 5) == 116 && ub(p, 6) == 101 && ub(p, 7) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --dry-run flag.
fn dcp_is_dry_run(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 114 &&
   ub(p, 4) == 121 && ub(p, 5) == 45 && ub(p, 6) == 114 && ub(p, 7) == 117 &&
   ub(p, 8) == 110 && ub(p, 9) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --json flag.
fn dcp_is_json(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 106 && ub(p, 3) == 115 &&
   ub(p, 4) == 111 && ub(p, 5) == 110 && ub(p, 6) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --selftest flag.
fn dcp_is_selftest(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 &&
   ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 &&
   ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;

/// Read a 64-bit slot from the DCP slots table.
effect(mmap) fn dcp_sget(base:int, off:int) -> int = buf_u64(base + 589824, off);

/// Write a 64-bit slot into the DCP slots table.
effect(mmap) fn dcp_sset(base:int, off:int, v:int) -> int = buf_set_u64(base + 589824, off, v);

/// Step helper to copy a bounded byte slice into dst.
effect(mmap) fn dcp_copy_step(acc:int, i:int, st:int) -> int =
  let dst = buf_u64(st, 0) in
  let src = buf_u64(st, 8) in
  acc + (buf_set_byte(dst, i, ub(src, i)) & 0);

/// Copy n bytes from src into dst using a scratch pair at scr.
effect(mmap) fn dcp_copy(dst:int, src:int, n:int, scr:int) -> int =
  n <= 0 ? 0 :
  let _a = buf_set_u64(scr, 0, dst) in
  let _b = buf_set_u64(scr, 8, src) in
  let _c = iterate(dcp_copy_step, n, 0, scr) in
  n + ((_a + _b + _c) & 0);

/// Step helper for bounded byte equality comparison.
effect(mmap) fn dcp_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(buf_u64(st, 0), i) == ub(buf_u64(st, 8), i) ? 1 : 0;

/// Return 1 when buffers a and b match for n bytes.
effect(mmap) fn dcp_eq(a:int, b:int, n:int, scr:int) -> int =
  let _a = buf_set_u64(scr, 0, a) in
  let _b = buf_set_u64(scr, 8, b) in
  iterate(dcp_eq_step, n, 1, scr) + ((_a + _b) & 0);

/// Return 1 if byte is ASCII space or tab.
fn dcp_is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;

/// Return 1 if byte is ASCII digit 0..9.
fn dcp_is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Step helper to trim leading spaces/tabs in a slice.
effect(mmap) fn dcp_ltrim_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let p = buf_u64(st, 0) in
  dcp_is_sp(ub(p, i)) == 1 ? (0 - 1) : i;

/// Return index of first non-space byte in [p, p+n), or n if all spaces.
effect(mmap) fn dcp_ltrim(p:int, n:int, scr:int) -> int =
  let _a = buf_set_u64(scr, 0, p) in
  let r = iterate(dcp_ltrim_step, n, 0 - 1, scr) in
  (r < 0 ? n : r) + (_a & 0);

/// Step helper to trim trailing whitespace and trailing slash from a path slice.
effect(mmap) fn dcp_rtrim_step(acc:int, i:int, st:int) -> int =
  let p = buf_u64(st, 0) in
  let idx = acc - 1 in
  idx < 0 ? 0 :
  let c = ub(p, idx) in
  (c == 32 || c == 9 || c == 13 || c == 47) ? idx : acc;

/// Trim trailing whitespace and trailing slash from a path slice.
effect(mmap) fn dcp_rtrim_slash(p:int, n:int, scr:int) -> int =
  let _a = buf_set_u64(scr, 0, p) in
  let e = iterate(dcp_rtrim_step, n, n, scr) in
  (e == 0 && n > 0 && ub(p, 0) == 47) ? 1 : (e + (_a & 0));

/// Step helper to parse an unsigned integer from digits starting at p.
effect(mmap) fn dcp_uint_step(acc:int, i:int, st:int) -> int =
  let done = buf_u64(st, 16) in
  done != 0 ? acc :
  let p = buf_u64(st, 0) in
  let c = ub(p, i) in
  dcp_is_dig(c) == 1 ? (acc * 10 + (c - 48)) :
  let _d = buf_set_u64(st, 16, 1) in
  (i == 0 ? (0 - 1) : acc) + (_d & 0);

/// Parse a non-negative integer from slice [p, p+n), returning -1 on invalid input.
effect(mmap) fn dcp_parse_uint(p:int, n:int, scr:int) -> int =
  n <= 0 ? (0 - 1) :
  let c0 = ub(p, 0) in
  dcp_is_dig(c0) == 0 ? (0 - 1) :
  let _a = buf_set_u64(scr, 0, p) in
  let _z = buf_set_u64(scr, 16, 0) in
  let r = iterate(dcp_uint_step, n, 0, scr) in
  r + ((_a + _z) & 0);

/// Return 1 when path [p, p+plen) equals prefix [q, q+qlen) or starts with prefix + '/'.
effect(mmap) fn dcp_has_prefix(p:int, plen:int, q:int, qlen:int, scr:int) -> int =
  qlen <= 0 ? 0 :
  plen < qlen ? 0 :
  dcp_eq(p, q, qlen, scr) == 0 ? 0 :
  plen == qlen ? 1 :
  ub(p, qlen) == 47 ? 1 : 0;

/// Step helper to test a path against all entries in exclude_prefixes table.
effect(mmap) fn dcp_excl_step(acc:int, i:int, base:int) -> int =
  acc == 1 ? 1 :
  let cnt = dcp_sget(base, 112) in
  i >= cnt ? 0 :
  let p = dcp_sget(base, 328) in
  let plen = dcp_sget(base, 336) in
  let q = base + 630784 + i * 256 in
  let scr = base + 589824 + 512 in
  let qlen = bslice_cstr_len(q, 255) in
  dcp_has_prefix(p, plen, q, qlen, scr);

/// Return 1 if path [p, p+plen) matches any configured exclude prefix.
effect(mmap) fn dcp_is_excluded(base:int, p:int, plen:int) -> int =
  let _a = dcp_sset(base, 328, p) in
  let _b = dcp_sset(base, 336, plen) in
  iterate(dcp_excl_step, 32, 0, base) + ((_a + _b) & 0);

/// Step helper to check whether a path is already in the seen table.
effect(mmap) fn dcp_seen_step(acc:int, i:int, base:int) -> int =
  acc == 1 ? 1 :
  let cnt = dcp_sget(base, 152) in
  i >= cnt ? 0 :
  let p = dcp_sget(base, 328) in
  let plen = dcp_sget(base, 336) in
  let q = base + 712704 + i * 256 in
  let scr = base + 589824 + 512 in
  let qlen = bslice_cstr_len(q, 255) in
  qlen == plen ? dcp_eq(p, q, plen, scr) : 0;

/// Record a unique target path in seen table; return 1 if newly added, 0 if duplicate or full.
effect(mmap) fn dcp_add_seen(base:int, p:int, plen:int) -> int =
  (plen <= 0 || plen >= 255) ? 0 :
  let _a = dcp_sset(base, 328, p) in
  let _b = dcp_sset(base, 336, plen) in
  let dup = iterate(dcp_seen_step, 1024, 0, base) in
  dup == 1 ? 0 :
  let cnt = dcp_sget(base, 152) in
  cnt >= 1024 ? 0 :
  let dst = base + 712704 + cnt * 256 in
  let scr = base + 589824 + 512 in
  let _c = dcp_copy(dst, p, plen, scr) in
  let _d = buf_set_byte(dst, plen, 0) in
  let _e = dcp_sset(base, 152, cnt + 1) in
  1 + ((_a + _b + _c + _d + _e) & 0);

/// Store a trimmed path item into one of the policy list tables (fixed/shallow/prio/excl).
effect(mmap) fn dcp_store_item(base:int, sec_id:int, p:int, plen:int) -> int =
  (plen <= 0 || plen >= 255) ? 0 :
  let scr = base + 589824 + 512 in
  let elen = dcp_rtrim_slash(p, plen, scr) in
  elen <= 0 ? 0 :
  let tbl_off = sec_id == 1 ? 606208 : (sec_id == 2 ? 614400 : (sec_id == 3 ? 622592 : 630784)) in
  let cnt_off = sec_id == 1 ? 88 : (sec_id == 2 ? 96 : (sec_id == 3 ? 104 : 112)) in
  let cnt = dcp_sget(base, cnt_off) in
  cnt >= 32 ? 0 :
  let dst = base + tbl_off + cnt * 256 in
  let _c = dcp_copy(dst, p, elen, scr) in
  let _z = buf_set_byte(dst, elen, 0) in
  let _u = dcp_sset(base, cnt_off, cnt + 1) in
  1 + ((_c + _z + _u) & 0);

/// Match literal "disk_census:" at line start.
fn dcp_eq_dc_hdr(p:int, n:int) -> int =
  (n >= 12 && ub(p, 0) == 100 && ub(p, 1) == 105 && ub(p, 2) == 115 && ub(p, 3) == 107 &&
   ub(p, 4) == 95 && ub(p, 5) == 99 && ub(p, 6) == 101 && ub(p, 7) == 110 &&
   ub(p, 8) == 115 && ub(p, 9) == 117 && ub(p, 10) == 115 && ub(p, 11) == 58) ? 1 : 0;

/// Match literal "enabled:" at trimmed line start.
fn dcp_eq_enabled(p:int, n:int) -> int =
  (n >= 8 && ub(p, 0) == 101 && ub(p, 1) == 110 && ub(p, 2) == 97 && ub(p, 3) == 98 &&
   ub(p, 4) == 108 && ub(p, 5) == 101 && ub(p, 6) == 100 && ub(p, 7) == 58) ? 1 : 0;

/// Match literal "refresh_hours:" at trimmed line start.
fn dcp_eq_refresh(p:int, n:int) -> int =
  (n >= 14 && ub(p, 0) == 114 && ub(p, 1) == 101 && ub(p, 2) == 102 && ub(p, 3) == 114 &&
   ub(p, 4) == 101 && ub(p, 5) == 115 && ub(p, 6) == 104 && ub(p, 7) == 95 &&
   ub(p, 8) == 104 && ub(p, 9) == 111 && ub(p, 10) == 117 && ub(p, 11) == 114 &&
   ub(p, 12) == 115 && ub(p, 13) == 58) ? 1 : 0;

/// Match literal "fixed_roots:" at trimmed line start.
fn dcp_eq_fixed(p:int, n:int) -> int =
  (n >= 12 && ub(p, 0) == 102 && ub(p, 1) == 105 && ub(p, 2) == 120 && ub(p, 3) == 101 &&
   ub(p, 4) == 100 && ub(p, 5) == 95 && ub(p, 6) == 114 && ub(p, 7) == 111 &&
   ub(p, 8) == 111 && ub(p, 9) == 116 && ub(p, 10) == 115 && ub(p, 11) == 58) ? 1 : 0;

/// Match literal "shallow_roots:" at trimmed line start.
fn dcp_eq_shallow(p:int, n:int) -> int =
  (n >= 14 && ub(p, 0) == 115 && ub(p, 1) == 104 && ub(p, 2) == 97 && ub(p, 3) == 108 &&
   ub(p, 4) == 108 && ub(p, 5) == 111 && ub(p, 6) == 119 && ub(p, 7) == 95 &&
   ub(p, 8) == 114 && ub(p, 9) == 111 && ub(p, 10) == 111 && ub(p, 11) == 116 &&
   ub(p, 12) == 115 && ub(p, 13) == 58) ? 1 : 0;

/// Match literal "priority_roots:" at trimmed line start.
fn dcp_eq_prio(p:int, n:int) -> int =
  (n >= 15 && ub(p, 0) == 112 && ub(p, 1) == 114 && ub(p, 2) == 105 && ub(p, 3) == 111 &&
   ub(p, 4) == 114 && ub(p, 5) == 105 && ub(p, 6) == 116 && ub(p, 7) == 121 &&
   ub(p, 8) == 95 && ub(p, 9) == 114 && ub(p, 10) == 111 && ub(p, 11) == 111 &&
   ub(p, 12) == 116 && ub(p, 13) == 115 && ub(p, 14) == 58) ? 1 : 0;

/// Match literal "exclude_prefixes:" at trimmed line start.
fn dcp_eq_excl(p:int, n:int) -> int =
  (n >= 17 && ub(p, 0) == 101 && ub(p, 1) == 120 && ub(p, 2) == 99 && ub(p, 3) == 108 &&
   ub(p, 4) == 117 && ub(p, 5) == 100 && ub(p, 6) == 101 && ub(p, 7) == 95 &&
   ub(p, 8) == 112 && ub(p, 9) == 114 && ub(p, 10) == 101 && ub(p, 11) == 102 &&
   ub(p, 12) == 105 && ub(p, 13) == 120 && ub(p, 14) == 101 && ub(p, 15) == 115 &&
   ub(p, 16) == 58) ? 1 : 0;

/// Match literal "false" at slice start.
fn dcp_eq_false(p:int, n:int) -> int =
  (n >= 5 && ub(p, 0) == 102 && ub(p, 1) == 97 && ub(p, 2) == 108 && ub(p, 3) == 115 &&
   ub(p, 4) == 101) ? 1 : 0;

/// Match literal "true" at slice start.
fn dcp_eq_true(p:int, n:int) -> int =
  (n >= 4 && ub(p, 0) == 116 && ub(p, 1) == 114 && ub(p, 2) == 117 && ub(p, 3) == 101) ? 1 : 0;

/// Parse one line of policy.yaml inside or entering the disk_census section.
effect(mmap) fn dcp_policy_line(base:int, lp:int, raw_len:int) -> int =
  let len = (raw_len > 0 && ub(lp, raw_len - 1) == 13) ? (raw_len - 1) : raw_len in
  len <= 0 ? 0 :
  let c0 = ub(lp, 0) in
  c0 == 35 ? 0 :
  let in_dc = dcp_sget(base, 200) in
  let scr = base + 589824 + 512 in
  in_dc == 0 ? (
    dcp_eq_dc_hdr(lp, len) == 1 ? (dcp_sset(base, 200, 1) + dcp_sset(base, 80, 0)) : 0
  ) :
  (in_dc == 2) ? 0 :
  (dcp_is_sp(c0) == 0 && c0 != 45) ? (dcp_sset(base, 200, 2) + dcp_sset(base, 80, 0)) :
  let ind = dcp_ltrim(lp, len, scr) in
  ind >= len ? 0 :
  let tp = lp + ind in
  let tlen = len - ind in
  ub(tp, 0) == 35 ? 0 :
  (ub(tp, 0) == 45 && tlen >= 2 && ub(tp, 1) == 32) ? (
    let sec = dcp_sget(base, 80) in
    sec == 0 ? 0 :
    let voff = dcp_ltrim(tp + 2, tlen - 2, scr) in
    dcp_store_item(base, sec, tp + 2 + voff, tlen - 2 - voff)
  ) :
  dcp_eq_enabled(tp, tlen) == 1 ? (
    let voff = dcp_ltrim(tp + 8, tlen - 8, scr) in
    let vp = tp + 8 + voff in
    let vl = tlen - 8 - voff in
    let _s = dcp_sset(base, 80, 0) in
    dcp_eq_false(vp, vl) == 1 ? dcp_sset(base, 64, 0) :
    (dcp_eq_true(vp, vl) == 1 ? dcp_sset(base, 64, 1) : 0)
  ) :
  dcp_eq_refresh(tp, tlen) == 1 ? (
    let voff = dcp_ltrim(tp + 14, tlen - 14, scr) in
    let rv = dcp_parse_uint(tp + 14 + voff, tlen - 14 - voff, scr) in
    let _s = dcp_sset(base, 80, 0) in
    rv > 0 ? dcp_sset(base, 72, rv) : 0
  ) :
  dcp_eq_fixed(tp, tlen) == 1 ? dcp_sset(base, 80, 1) :
  dcp_eq_shallow(tp, tlen) == 1 ? dcp_sset(base, 80, 2) :
  dcp_eq_prio(tp, tlen) == 1 ? dcp_sset(base, 80, 3) :
  dcp_eq_excl(tp, tlen) == 1 ? dcp_sset(base, 80, 4) :
  dcp_sset(base, 80, 0);

/// Scan policy buffer line by line for disk_census settings.
effect(mmap) fn dcp_policy_scan_step(acc:int, i:int, base:int) -> int =
  let c = ub(base, i) in
  c == 10 ? (
    let ls = acc in
    let _u = dcp_policy_line(base, base + ls, i - ls) in
    (i + 1) + (_u & 0)
  ) : acc;

/// Parse policy.yaml bytes stored at base[0..plen).
effect(mmap) fn dcp_parse_policy(base:int, plen:int) -> int =
  let _r0 = dcp_sset(base, 64, 1) + dcp_sset(base, 72, 24) + dcp_sset(base, 80, 0) in
  let _r1 = dcp_sset(base, 88, 0) + dcp_sset(base, 96, 0) + dcp_sset(base, 104, 0) + dcp_sset(base, 112, 0) in
  let _r2 = dcp_sset(base, 200, 0) in
  let last = iterate(dcp_policy_scan_step, plen, 0, base) in
  last < plen ? dcp_policy_line(base, base + last, plen - last) : ((_r0 + _r1 + _r2) & 0);

/// Step helper to locate top-level JSON key '"schema":' and parse its int value.
effect(mmap) fn dcp_find_schema_step(acc:int, i:int, base:int) -> int =
  acc >= 0 ? acc :
  let blen = dcp_sget(base, 168) in
  let buf = base + dcp_sget(base, 344) in
  i + 9 > blen ? (0 - 1) :
  (ub(buf, i) == 34 && ub(buf, i + 1) == 115 && ub(buf, i + 2) == 99 &&
   ub(buf, i + 3) == 104 && ub(buf, i + 4) == 101 && ub(buf, i + 5) == 109 &&
   ub(buf, i + 6) == 97 && ub(buf, i + 7) == 34 && ub(buf, i + 8) == 58) ? (
    let scr = base + 589824 + 512 in
    let sp = dcp_ltrim(buf + i + 9, blen - (i + 9), scr) in
    let v = dcp_parse_uint(buf + i + 9 + sp, blen - (i + 9 + sp), scr) in
    v >= 0 ? v : 0
  ) : (0 - 1);

/// Step helper to locate top-level JSON key '"target_count":' and parse its int value.
effect(mmap) fn dcp_find_tcnt_step(acc:int, i:int, base:int) -> int =
  acc >= 0 ? acc :
  let blen = dcp_sget(base, 168) in
  let buf = base + dcp_sget(base, 344) in
  i + 15 > blen ? (0 - 1) :
  (ub(buf, i) == 34 && ub(buf, i + 1) == 116 && ub(buf, i + 2) == 97 &&
   ub(buf, i + 3) == 114 && ub(buf, i + 4) == 103 && ub(buf, i + 5) == 101 &&
   ub(buf, i + 6) == 116 && ub(buf, i + 7) == 95 && ub(buf, i + 8) == 99 &&
   ub(buf, i + 9) == 111 && ub(buf, i + 10) == 117 && ub(buf, i + 11) == 110 &&
   ub(buf, i + 12) == 116 && ub(buf, i + 13) == 34 && ub(buf, i + 14) == 58) ? (
    let scr = base + 589824 + 512 in
    let sp = dcp_ltrim(buf + i + 15, blen - (i + 15), scr) in
    let v = dcp_parse_uint(buf + i + 15 + sp, blen - (i + 15 + sp), scr) in
    v >= 0 ? v : 0
  ) : (0 - 1);

/// Step helper to find '"records":' in disk-census.json.
effect(mmap) fn dcp_find_records_step(acc:int, i:int, base:int) -> int =
  acc >= 0 ? acc :
  let blen = dcp_sget(base, 168) in
  let buf = base + dcp_sget(base, 344) in
  i + 11 > blen ? (0 - 1) :
  (ub(buf, i) == 34 && ub(buf, i + 1) == 114 && ub(buf, i + 2) == 101 &&
   ub(buf, i + 3) == 99 && ub(buf, i + 4) == 111 && ub(buf, i + 5) == 114 &&
   ub(buf, i + 6) == 100 && ub(buf, i + 7) == 115 && ub(buf, i + 8) == 34 &&
   ub(buf, i + 9) == 58) ? (i + 10) : (0 - 1);

/// Step helper counting direct child objects inside the "records" JSON object (depth 1 -> 2).
effect(mmap) fn dcp_count_records_step(acc:int, i:int, base:int) -> int =
  let rs = dcp_sget(base, 312) in
  rs == 2 ? acc :
  let pos = dcp_sget(base, 304) + i in
  let blen = dcp_sget(base, 168) in
  pos >= blen ? (let _d = dcp_sset(base, 312, 2) in acc + (_d & 0)) :
  let buf = base + dcp_sget(base, 344) in
  let c = ub(buf, pos) in
  let d = dcp_sget(base, 296) in
  c == 123 ? (
    let _u = dcp_sset(base, 296, d + 1) in
    let _s = rs == 0 ? dcp_sset(base, 312, 1) : 0 in
    let add = (d == 1) ? 1 : 0 in
    (acc + add) + ((_u + _s) & 0)
  ) :
  c == 125 ? (
    let nd = d - 1 in
    let _u = dcp_sset(base, 296, nd) in
    let _s = (rs == 1 && nd <= 0) ? dcp_sset(base, 312, 2) : 0 in
    acc + ((_u + _s) & 0)
  ) : acc;

/// Parse schema, target_count, and exact records count from state JSON at base+off.
effect(mmap) fn dcp_parse_state_meta(base:int, off:int, blen:int) -> int =
  let _r0 = dcp_sset(base, 344, off) + dcp_sset(base, 168, blen) in
  let sc = iterate(dcp_find_schema_step, blen, 0 - 1, base) in
  let tc = iterate(dcp_find_tcnt_step, blen, 0 - 1, base) in
  let rpos = iterate(dcp_find_records_step, blen, 0 - 1, base) in
  let rcnt = rpos < 0 ? 0 : (
    let _z = dcp_sset(base, 296, 0) + dcp_sset(base, 304, rpos) + dcp_sset(base, 312, 0) in
    iterate(dcp_count_records_step, blen - rpos, 0, base) + (_z & 0)
  ) in
  let _u0 = dcp_sset(base, 176, sc < 0 ? 0 : sc) in
  let _u1 = dcp_sset(base, 184, tc < 0 ? 0 : tc) in
  let _u2 = dcp_sset(base, 192, rcnt) in
  ((_r0 + _u0 + _u1 + _u2) & 0);

/// Probe a path as a real non-symlink directory using O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC.
effect(openat, close) fn dcp_is_real_dir(p:int) -> int =
  let fd = sys_openat(0 - 100, p, 720896, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Step helper to check fixed_roots entries against filesystem and exclude_prefixes.
effect(openat, close, mmap) fn dcp_scan_fixed_step(acc:int, i:int, base:int) -> int =
  let cnt = dcp_sget(base, 88) in
  i >= cnt ? acc :
  let p = base + 606208 + i * 256 in
  let plen = bslice_cstr_len(p, 255) in
  dcp_is_real_dir(p) == 0 ? acc :
  dcp_is_excluded(base, p, plen) == 1 ? (
    let _e = dcp_sset(base, 136, dcp_sget(base, 136) + 1) in
    acc + (_e & 0)
  ) :
  let added = dcp_add_seen(base, p, plen) in
  added == 1 ? (
    let _u = dcp_sset(base, 120, dcp_sget(base, 120) + 1) in
    (acc + 1) + (_u & 0)
  ) : acc;

/// Step helper to check priority_roots entries against filesystem.
effect(openat, close, mmap) fn dcp_scan_prio_step(acc:int, i:int, base:int) -> int =
  let cnt = dcp_sget(base, 104) in
  i >= cnt ? acc :
  let p = base + 622592 + i * 256 in
  dcp_is_real_dir(p) == 1 ? (
    let _u = dcp_sset(base, 144, dcp_sget(base, 144) + 1) in
    (acc + 1) + (_u & 0)
  ) : acc;

/// Step helper walking one getdents64 chunk of a shallow_root directory.
effect(openat, close, mmap) fn dcp_shallow_dirent_step(acc:int, i:int, base:int) -> int =
  let pos = dcp_sget(base, 232) in
  let dlen = dcp_sget(base, 240) in
  pos >= dlen ? acc :
  let db = base + 638976 in
  let reclen = ub(db, pos + 16) | (ub(db, pos + 17) << 8) in
  reclen <= 0 ? (let _s = dcp_sset(base, 232, dlen) in acc + (_s & 0)) :
  let _adv = dcp_sset(base, 232, pos + reclen) in
  let np = db + pos + 19 in
  let nlen = bslice_cstr_len(np, 255) in
  let is_dot = (nlen == 1 && ub(np, 0) == 46) ? 1 : ((nlen == 2 && ub(np, 0) == 46 && ub(np, 1) == 46) ? 1 : 0) in
  (nlen <= 0 || is_dot == 1) ? (acc + (_adv & 0)) :
  let rp = dcp_sget(base, 248) in
  let rlen = dcp_sget(base, 256) in
  (rlen + 1 + nlen >= 255) ? (acc + (_adv & 0)) :
  let pb = base + 704512 in
  let scr = base + 589824 + 512 in
  let _c0 = dcp_copy(pb, rp, rlen, scr) in
  let _c1 = buf_set_byte(pb, rlen, 47) in
  let _c2 = dcp_copy(pb + rlen + 1, np, nlen, scr) in
  let _c3 = buf_set_byte(pb, rlen + 1 + nlen, 0) in
  let plen = rlen + 1 + nlen in
  dcp_is_real_dir(pb) == 0 ? (acc + ((_adv + _c0 + _c1 + _c2 + _c3) & 0)) :
  dcp_is_excluded(base, pb, plen) == 1 ? (
    let _e = dcp_sset(base, 136, dcp_sget(base, 136) + 1) in
    acc + ((_adv + _c0 + _c1 + _c2 + _c3 + _e) & 0)
  ) :
  let added = dcp_add_seen(base, pb, plen) in
  added == 1 ? (
    let _u = dcp_sset(base, 128, dcp_sget(base, 128) + 1) in
    (acc + 1) + ((_adv + _c0 + _c1 + _c2 + _c3 + _u) & 0)
  ) : (acc + ((_adv + _c0 + _c1 + _c2 + _c3) & 0));

/// Step helper looping getdents64 chunks for a single shallow_root directory fd.
effect(getdents64, openat, close, mmap) fn dcp_shallow_gd_loop(acc:int, i:int, base:int) -> int =
  dcp_sget(base, 224) != 0 ? acc :
  let fd = dcp_sget(base, 216) in
  let n = sys_getdents64(fd, base + 638976, 65536) in
  n <= 0 ? (let _d = dcp_sset(base, 224, 1) in acc + (_d & 0)) :
  let _p = dcp_sset(base, 232, 0) + dcp_sset(base, 240, n) in
  let lp = iterate(dcp_shallow_dirent_step, 4096, 0, base) in
  acc + ((_p + lp) & 0);

/// Step helper iterating all shallow_roots entries from policy.yaml.
effect(openat, getdents64, close, mmap) fn dcp_scan_shallow_step(acc:int, i:int, base:int) -> int =
  let cnt = dcp_sget(base, 96) in
  i >= cnt ? acc :
  let rp = base + 614400 + i * 256 in
  let rlen = bslice_cstr_len(rp, 255) in
  let fd = sys_openat(0 - 100, rp, 720896, 0) in
  fd < 0 ? acc :
  let _s = dcp_sset(base, 216, fd) + dcp_sset(base, 224, 0) + dcp_sset(base, 248, rp) + dcp_sset(base, 256, rlen) in
  let lp = iterate(dcp_shallow_gd_loop, 256, 0, base) in
  let _cl = sys_close(fd) in
  acc + ((_s + lp + _cl) & 0);

/// Parse one CLI argument for --disk-census-preflight (--policy, --state, --dry-run, --json, --selftest).
effect(mmap) fn dcp_parse_arg_step(acc:int, i:int, base:int) -> int =
  dcp_sget(base, 40) != 0 ? acc :
  let arg = cli_argv_ptr(i + 2) in
  let exp = dcp_sget(base, 48) in
  exp == 1 ? (
    dcp_sset(base, 0, arg) + dcp_sset(base, 48, 0)
  ) :
  exp == 2 ? (
    dcp_sset(base, 8, arg) + dcp_sset(base, 48, 0)
  ) :
  dcp_is_policy(arg) == 1 ? (
    dcp_sget(base, 0) != 0 ? dcp_sset(base, 40, 64) : dcp_sset(base, 48, 1)
  ) :
  dcp_is_state(arg) == 1 ? (
    dcp_sget(base, 8) != 0 ? dcp_sset(base, 40, 64) : dcp_sset(base, 48, 2)
  ) :
  dcp_is_dry_run(arg) == 1 ? dcp_sset(base, 24, 1) :
  dcp_is_json(arg) == 1 ? dcp_sset(base, 16, 1) :
  dcp_is_selftest(arg) == 1 ? dcp_sset(base, 32, 1) :
  dcp_sset(base, 40, 64);

/// Read a regular non-symlink file into buf up to max_bytes using O_RDONLY|O_NOFOLLOW.
effect(openat, read, close) fn dcp_read_file_nofollow(path:int, buf:int, max_bytes:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, buf, max_bytes) in
  let _cl = sys_close(fd) in
  n + (_cl & 0);

/// Populate dst with literal bytes for dcp_lit_default_policy.
effect(mmap) fn dcp_lit_default_policy(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 112) + buf_set_byte(dst, 3, 116) in
  let _b1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 115) + buf_set_byte(dst, 6, 101) + buf_set_byte(dst, 7, 114) in
  let _b2 = buf_set_byte(dst, 8, 118) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 114) + buf_set_byte(dst, 11, 45) in
  let _b3 = buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 116) + buf_set_byte(dst, 14, 111) + buf_set_byte(dst, 15, 114) in
  let _b4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 103) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 45) in
  let _b5 = buf_set_byte(dst, 20, 103) + buf_set_byte(dst, 21, 99) + buf_set_byte(dst, 22, 47) + buf_set_byte(dst, 23, 112) in
  let _b6 = buf_set_byte(dst, 24, 111) + buf_set_byte(dst, 25, 108) + buf_set_byte(dst, 26, 105) + buf_set_byte(dst, 27, 99) in
  let _b7 = buf_set_byte(dst, 28, 121) + buf_set_byte(dst, 29, 46) + buf_set_byte(dst, 30, 121) + buf_set_byte(dst, 31, 97) in
  let _b8 = buf_set_byte(dst, 32, 109) + buf_set_byte(dst, 33, 108) + buf_set_byte(dst, 34, 0) in
  34 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8) & 0);

/// Populate dst with literal bytes for dcp_lit_default_state.
effect(mmap) fn dcp_lit_default_state(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _b1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _b2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _b3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _b4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _b5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _b6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 100) in
  let _b7 = buf_set_byte(dst, 28, 105) + buf_set_byte(dst, 29, 115) + buf_set_byte(dst, 30, 107) + buf_set_byte(dst, 31, 45) in
  let _b8 = buf_set_byte(dst, 32, 99) + buf_set_byte(dst, 33, 101) + buf_set_byte(dst, 34, 110) + buf_set_byte(dst, 35, 115) in
  let _b9 = buf_set_byte(dst, 36, 117) + buf_set_byte(dst, 37, 115) + buf_set_byte(dst, 38, 46) + buf_set_byte(dst, 39, 106) in
  let _b10 = buf_set_byte(dst, 40, 115) + buf_set_byte(dst, 41, 111) + buf_set_byte(dst, 42, 110) + buf_set_byte(dst, 43, 0) in
  43 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_main.
effect(mmap) fn dcp_lit_st_flag_main(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 100) + buf_set_byte(dst, 3, 105) in
  let _b1 = buf_set_byte(dst, 4, 115) + buf_set_byte(dst, 5, 107) + buf_set_byte(dst, 6, 45) + buf_set_byte(dst, 7, 99) in
  let _b2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 110) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 117) in
  let _b3 = buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 45) + buf_set_byte(dst, 14, 112) + buf_set_byte(dst, 15, 114) in
  let _b4 = buf_set_byte(dst, 16, 101) + buf_set_byte(dst, 17, 102) + buf_set_byte(dst, 18, 108) + buf_set_byte(dst, 19, 105) in
  let _b5 = buf_set_byte(dst, 20, 103) + buf_set_byte(dst, 21, 104) + buf_set_byte(dst, 22, 116) + buf_set_byte(dst, 23, 0) in
  23 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_pol.
effect(mmap) fn dcp_lit_st_flag_pol(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 112) + buf_set_byte(dst, 3, 111) in
  let _b1 = buf_set_byte(dst, 4, 108) + buf_set_byte(dst, 5, 105) + buf_set_byte(dst, 6, 99) + buf_set_byte(dst, 7, 121) in
  let _b2 = buf_set_byte(dst, 8, 0) in
  8 + ((_b0 + _b1 + _b2) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_pol2.
effect(mmap) fn dcp_lit_st_flag_pol2(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 112) + buf_set_byte(dst, 3, 111) in
  let _b1 = buf_set_byte(dst, 4, 108) + buf_set_byte(dst, 5, 105) + buf_set_byte(dst, 6, 99) + buf_set_byte(dst, 7, 121) in
  let _b2 = buf_set_byte(dst, 8, 50) + buf_set_byte(dst, 9, 0) in
  9 + ((_b0 + _b1 + _b2) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_st.
effect(mmap) fn dcp_lit_st_flag_st(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 116) in
  let _b1 = buf_set_byte(dst, 4, 97) + buf_set_byte(dst, 5, 116) + buf_set_byte(dst, 6, 101) + buf_set_byte(dst, 7, 0) in
  7 + ((_b0 + _b1) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_dry.
effect(mmap) fn dcp_lit_st_flag_dry(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 100) + buf_set_byte(dst, 3, 114) in
  let _b1 = buf_set_byte(dst, 4, 121) + buf_set_byte(dst, 5, 45) + buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 117) in
  let _b2 = buf_set_byte(dst, 8, 110) + buf_set_byte(dst, 9, 0) in
  9 + ((_b0 + _b1 + _b2) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_js.
effect(mmap) fn dcp_lit_st_flag_js(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 106) + buf_set_byte(dst, 3, 115) in
  let _b1 = buf_set_byte(dst, 4, 111) + buf_set_byte(dst, 5, 110) + buf_set_byte(dst, 6, 0) in
  6 + ((_b0 + _b1) & 0);

/// Populate dst with literal bytes for dcp_lit_st_flag_selftest.
effect(mmap) fn dcp_lit_st_flag_selftest(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 101) in
  let _b1 = buf_set_byte(dst, 4, 108) + buf_set_byte(dst, 5, 102) + buf_set_byte(dst, 6, 116) + buf_set_byte(dst, 7, 101) in
  let _b2 = buf_set_byte(dst, 8, 115) + buf_set_byte(dst, 9, 116) + buf_set_byte(dst, 10, 0) in
  10 + ((_b0 + _b1 + _b2) & 0);

/// Populate dst with literal bytes for dcp_lit_st_pref.
effect(mmap) fn dcp_lit_st_pref(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _b1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 98) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _b2 = buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 112) in
  11 + ((_b0 + _b1 + _b2) & 0);

/// Populate dst with literal bytes for dcp_lit_st_pref_in.
effect(mmap) fn dcp_lit_st_pref_in(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _b1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 98) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _b2 = buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 112) + buf_set_byte(dst, 11, 47) in
  let _b3 = buf_set_byte(dst, 12, 120) in
  13 + ((_b0 + _b1 + _b2 + _b3) & 0);

/// Populate dst with literal bytes for dcp_lit_st_pref_out.
effect(mmap) fn dcp_lit_st_pref_out(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _b1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 98) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 99) in
  let _b2 = buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 112) + buf_set_byte(dst, 11, 115) in
  let _b3 = buf_set_byte(dst, 12, 50) in
  13 + ((_b0 + _b1 + _b2 + _b3) & 0);

/// Populate dst with literal bytes for dcp_lit_st_yaml.
effect(mmap) fn dcp_lit_st_yaml(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 111) + buf_set_byte(dst, 1, 116) + buf_set_byte(dst, 2, 104) + buf_set_byte(dst, 3, 101) in
  let _b1 = buf_set_byte(dst, 4, 114) + buf_set_byte(dst, 5, 58) + buf_set_byte(dst, 6, 10) + buf_set_byte(dst, 7, 32) in
  let _b2 = buf_set_byte(dst, 8, 32) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 110) + buf_set_byte(dst, 11, 97) in
  let _b3 = buf_set_byte(dst, 12, 98) + buf_set_byte(dst, 13, 108) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 100) in
  let _b4 = buf_set_byte(dst, 16, 58) + buf_set_byte(dst, 17, 32) + buf_set_byte(dst, 18, 102) + buf_set_byte(dst, 19, 97) in
  let _b5 = buf_set_byte(dst, 20, 108) + buf_set_byte(dst, 21, 115) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 10) in
  let _b6 = buf_set_byte(dst, 24, 100) + buf_set_byte(dst, 25, 105) + buf_set_byte(dst, 26, 115) + buf_set_byte(dst, 27, 107) in
  let _b7 = buf_set_byte(dst, 28, 95) + buf_set_byte(dst, 29, 99) + buf_set_byte(dst, 30, 101) + buf_set_byte(dst, 31, 110) in
  let _b8 = buf_set_byte(dst, 32, 115) + buf_set_byte(dst, 33, 117) + buf_set_byte(dst, 34, 115) + buf_set_byte(dst, 35, 58) in
  let _b9 = buf_set_byte(dst, 36, 10) + buf_set_byte(dst, 37, 32) + buf_set_byte(dst, 38, 32) + buf_set_byte(dst, 39, 101) in
  let _b10 = buf_set_byte(dst, 40, 110) + buf_set_byte(dst, 41, 97) + buf_set_byte(dst, 42, 98) + buf_set_byte(dst, 43, 108) in
  let _b11 = buf_set_byte(dst, 44, 101) + buf_set_byte(dst, 45, 100) + buf_set_byte(dst, 46, 58) + buf_set_byte(dst, 47, 32) in
  let _b12 = buf_set_byte(dst, 48, 116) + buf_set_byte(dst, 49, 114) + buf_set_byte(dst, 50, 117) + buf_set_byte(dst, 51, 101) in
  let _b13 = buf_set_byte(dst, 52, 10) + buf_set_byte(dst, 53, 32) + buf_set_byte(dst, 54, 32) + buf_set_byte(dst, 55, 114) in
  let _b14 = buf_set_byte(dst, 56, 101) + buf_set_byte(dst, 57, 102) + buf_set_byte(dst, 58, 114) + buf_set_byte(dst, 59, 101) in
  let _b15 = buf_set_byte(dst, 60, 115) + buf_set_byte(dst, 61, 104) + buf_set_byte(dst, 62, 95) + buf_set_byte(dst, 63, 104) in
  let _b16 = buf_set_byte(dst, 64, 111) + buf_set_byte(dst, 65, 117) + buf_set_byte(dst, 66, 114) + buf_set_byte(dst, 67, 115) in
  let _b17 = buf_set_byte(dst, 68, 58) + buf_set_byte(dst, 69, 32) + buf_set_byte(dst, 70, 54) + buf_set_byte(dst, 71, 10) in
  let _b18 = buf_set_byte(dst, 72, 32) + buf_set_byte(dst, 73, 32) + buf_set_byte(dst, 74, 102) + buf_set_byte(dst, 75, 105) in
  let _b19 = buf_set_byte(dst, 76, 120) + buf_set_byte(dst, 77, 101) + buf_set_byte(dst, 78, 100) + buf_set_byte(dst, 79, 95) in
  let _b20 = buf_set_byte(dst, 80, 114) + buf_set_byte(dst, 81, 111) + buf_set_byte(dst, 82, 111) + buf_set_byte(dst, 83, 116) in
  let _b21 = buf_set_byte(dst, 84, 115) + buf_set_byte(dst, 85, 58) + buf_set_byte(dst, 86, 10) + buf_set_byte(dst, 87, 32) in
  let _b22 = buf_set_byte(dst, 88, 32) + buf_set_byte(dst, 89, 45) + buf_set_byte(dst, 90, 32) + buf_set_byte(dst, 91, 47) in
  let _b23 = buf_set_byte(dst, 92, 118) + buf_set_byte(dst, 93, 97) + buf_set_byte(dst, 94, 114) + buf_set_byte(dst, 95, 47) in
  let _b24 = buf_set_byte(dst, 96, 108) + buf_set_byte(dst, 97, 111) + buf_set_byte(dst, 98, 103) + buf_set_byte(dst, 99, 10) in
  let _b25 = buf_set_byte(dst, 100, 32) + buf_set_byte(dst, 101, 32) + buf_set_byte(dst, 102, 115) + buf_set_byte(dst, 103, 104) in
  let _b26 = buf_set_byte(dst, 104, 97) + buf_set_byte(dst, 105, 108) + buf_set_byte(dst, 106, 108) + buf_set_byte(dst, 107, 111) in
  let _b27 = buf_set_byte(dst, 108, 119) + buf_set_byte(dst, 109, 95) + buf_set_byte(dst, 110, 114) + buf_set_byte(dst, 111, 111) in
  let _b28 = buf_set_byte(dst, 112, 111) + buf_set_byte(dst, 113, 116) + buf_set_byte(dst, 114, 115) + buf_set_byte(dst, 115, 58) in
  let _b29 = buf_set_byte(dst, 116, 10) + buf_set_byte(dst, 117, 32) + buf_set_byte(dst, 118, 32) + buf_set_byte(dst, 119, 45) in
  let _b30 = buf_set_byte(dst, 120, 32) + buf_set_byte(dst, 121, 47) + buf_set_byte(dst, 122, 115) + buf_set_byte(dst, 123, 114) in
  let _b31 = buf_set_byte(dst, 124, 118) + buf_set_byte(dst, 125, 47) + buf_set_byte(dst, 126, 112) + buf_set_byte(dst, 127, 114) in
  let _b32 = buf_set_byte(dst, 128, 111) + buf_set_byte(dst, 129, 106) + buf_set_byte(dst, 130, 101) + buf_set_byte(dst, 131, 99) in
  let _b33 = buf_set_byte(dst, 132, 116) + buf_set_byte(dst, 133, 115) + buf_set_byte(dst, 134, 10) + buf_set_byte(dst, 135, 32) in
  let _b34 = buf_set_byte(dst, 136, 32) + buf_set_byte(dst, 137, 112) + buf_set_byte(dst, 138, 114) + buf_set_byte(dst, 139, 105) in
  let _b35 = buf_set_byte(dst, 140, 111) + buf_set_byte(dst, 141, 114) + buf_set_byte(dst, 142, 105) + buf_set_byte(dst, 143, 116) in
  let _b36 = buf_set_byte(dst, 144, 121) + buf_set_byte(dst, 145, 95) + buf_set_byte(dst, 146, 114) + buf_set_byte(dst, 147, 111) in
  let _b37 = buf_set_byte(dst, 148, 111) + buf_set_byte(dst, 149, 116) + buf_set_byte(dst, 150, 115) + buf_set_byte(dst, 151, 58) in
  let _b38 = buf_set_byte(dst, 152, 10) + buf_set_byte(dst, 153, 32) + buf_set_byte(dst, 154, 32) + buf_set_byte(dst, 155, 45) in
  let _b39 = buf_set_byte(dst, 156, 32) + buf_set_byte(dst, 157, 47) + buf_set_byte(dst, 158, 115) + buf_set_byte(dst, 159, 114) in
  let _b40 = buf_set_byte(dst, 160, 118) + buf_set_byte(dst, 161, 47) + buf_set_byte(dst, 162, 112) + buf_set_byte(dst, 163, 114) in
  let _b41 = buf_set_byte(dst, 164, 111) + buf_set_byte(dst, 165, 106) + buf_set_byte(dst, 166, 101) + buf_set_byte(dst, 167, 99) in
  let _b42 = buf_set_byte(dst, 168, 116) + buf_set_byte(dst, 169, 115) + buf_set_byte(dst, 170, 10) + buf_set_byte(dst, 171, 32) in
  let _b43 = buf_set_byte(dst, 172, 32) + buf_set_byte(dst, 173, 101) + buf_set_byte(dst, 174, 120) + buf_set_byte(dst, 175, 99) in
  let _b44 = buf_set_byte(dst, 176, 108) + buf_set_byte(dst, 177, 117) + buf_set_byte(dst, 178, 100) + buf_set_byte(dst, 179, 101) in
  let _b45 = buf_set_byte(dst, 180, 95) + buf_set_byte(dst, 181, 112) + buf_set_byte(dst, 182, 114) + buf_set_byte(dst, 183, 101) in
  let _b46 = buf_set_byte(dst, 184, 102) + buf_set_byte(dst, 185, 105) + buf_set_byte(dst, 186, 120) + buf_set_byte(dst, 187, 101) in
  let _b47 = buf_set_byte(dst, 188, 115) + buf_set_byte(dst, 189, 58) + buf_set_byte(dst, 190, 10) + buf_set_byte(dst, 191, 32) in
  let _b48 = buf_set_byte(dst, 192, 32) + buf_set_byte(dst, 193, 45) + buf_set_byte(dst, 194, 32) + buf_set_byte(dst, 195, 47) in
  let _b49 = buf_set_byte(dst, 196, 115) + buf_set_byte(dst, 197, 114) + buf_set_byte(dst, 198, 118) + buf_set_byte(dst, 199, 47) in
  let _b50 = buf_set_byte(dst, 200, 98) + buf_set_byte(dst, 201, 97) + buf_set_byte(dst, 202, 99) + buf_set_byte(dst, 203, 107) in
  let _b51 = buf_set_byte(dst, 204, 117) + buf_set_byte(dst, 205, 112) + buf_set_byte(dst, 206, 10) + buf_set_byte(dst, 207, 110) in
  let _b52 = buf_set_byte(dst, 208, 101) + buf_set_byte(dst, 209, 120) + buf_set_byte(dst, 210, 116) + buf_set_byte(dst, 211, 95) in
  let _b53 = buf_set_byte(dst, 212, 115) + buf_set_byte(dst, 213, 101) + buf_set_byte(dst, 214, 99) + buf_set_byte(dst, 215, 58) in
  let _b54 = buf_set_byte(dst, 216, 10) + buf_set_byte(dst, 217, 32) + buf_set_byte(dst, 218, 32) + buf_set_byte(dst, 219, 101) in
  let _b55 = buf_set_byte(dst, 220, 110) + buf_set_byte(dst, 221, 97) + buf_set_byte(dst, 222, 98) + buf_set_byte(dst, 223, 108) in
  let _b56 = buf_set_byte(dst, 224, 101) + buf_set_byte(dst, 225, 100) + buf_set_byte(dst, 226, 58) + buf_set_byte(dst, 227, 32) in
  let _b57 = buf_set_byte(dst, 228, 102) + buf_set_byte(dst, 229, 97) + buf_set_byte(dst, 230, 108) + buf_set_byte(dst, 231, 115) in
  let _b58 = buf_set_byte(dst, 232, 101) + buf_set_byte(dst, 233, 10) in
  234 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _b38 + _b39 + _b40 + _b41 + _b42 + _b43 + _b44 + _b45 + _b46 + _b47 + _b48 + _b49 + _b50 + _b51 + _b52 + _b53 + _b54 + _b55 + _b56 + _b57 + _b58) & 0);

/// Populate dst with literal bytes for dcp_lit_st_json.
effect(mmap) fn dcp_lit_st_json(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 123) + buf_set_byte(dst, 1, 34) + buf_set_byte(dst, 2, 115) + buf_set_byte(dst, 3, 99) in
  let _b1 = buf_set_byte(dst, 4, 104) + buf_set_byte(dst, 5, 101) + buf_set_byte(dst, 6, 109) + buf_set_byte(dst, 7, 97) in
  let _b2 = buf_set_byte(dst, 8, 34) + buf_set_byte(dst, 9, 58) + buf_set_byte(dst, 10, 32) + buf_set_byte(dst, 11, 49) in
  let _b3 = buf_set_byte(dst, 12, 44) + buf_set_byte(dst, 13, 32) + buf_set_byte(dst, 14, 34) + buf_set_byte(dst, 15, 116) in
  let _b4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 114) + buf_set_byte(dst, 18, 103) + buf_set_byte(dst, 19, 101) in
  let _b5 = buf_set_byte(dst, 20, 116) + buf_set_byte(dst, 21, 95) + buf_set_byte(dst, 22, 99) + buf_set_byte(dst, 23, 111) in
  let _b6 = buf_set_byte(dst, 24, 117) + buf_set_byte(dst, 25, 110) + buf_set_byte(dst, 26, 116) + buf_set_byte(dst, 27, 34) in
  let _b7 = buf_set_byte(dst, 28, 58) + buf_set_byte(dst, 29, 32) + buf_set_byte(dst, 30, 51) + buf_set_byte(dst, 31, 44) in
  let _b8 = buf_set_byte(dst, 32, 32) + buf_set_byte(dst, 33, 34) + buf_set_byte(dst, 34, 114) + buf_set_byte(dst, 35, 101) in
  let _b9 = buf_set_byte(dst, 36, 99) + buf_set_byte(dst, 37, 111) + buf_set_byte(dst, 38, 114) + buf_set_byte(dst, 39, 100) in
  let _b10 = buf_set_byte(dst, 40, 115) + buf_set_byte(dst, 41, 34) + buf_set_byte(dst, 42, 58) + buf_set_byte(dst, 43, 32) in
  let _b11 = buf_set_byte(dst, 44, 123) + buf_set_byte(dst, 45, 34) + buf_set_byte(dst, 46, 47) + buf_set_byte(dst, 47, 97) in
  let _b12 = buf_set_byte(dst, 48, 34) + buf_set_byte(dst, 49, 58) + buf_set_byte(dst, 50, 32) + buf_set_byte(dst, 51, 123) in
  let _b13 = buf_set_byte(dst, 52, 34) + buf_set_byte(dst, 53, 109) + buf_set_byte(dst, 54, 101) + buf_set_byte(dst, 55, 97) in
  let _b14 = buf_set_byte(dst, 56, 115) + buf_set_byte(dst, 57, 117) + buf_set_byte(dst, 58, 114) + buf_set_byte(dst, 59, 101) in
  let _b15 = buf_set_byte(dst, 60, 100) + buf_set_byte(dst, 61, 95) + buf_set_byte(dst, 62, 101) + buf_set_byte(dst, 63, 112) in
  let _b16 = buf_set_byte(dst, 64, 111) + buf_set_byte(dst, 65, 99) + buf_set_byte(dst, 66, 104) + buf_set_byte(dst, 67, 34) in
  let _b17 = buf_set_byte(dst, 68, 58) + buf_set_byte(dst, 69, 32) + buf_set_byte(dst, 70, 49) + buf_set_byte(dst, 71, 125) in
  let _b18 = buf_set_byte(dst, 72, 44) + buf_set_byte(dst, 73, 32) + buf_set_byte(dst, 74, 34) + buf_set_byte(dst, 75, 47) in
  let _b19 = buf_set_byte(dst, 76, 98) + buf_set_byte(dst, 77, 34) + buf_set_byte(dst, 78, 58) + buf_set_byte(dst, 79, 32) in
  let _b20 = buf_set_byte(dst, 80, 123) + buf_set_byte(dst, 81, 34) + buf_set_byte(dst, 82, 109) + buf_set_byte(dst, 83, 101) in
  let _b21 = buf_set_byte(dst, 84, 97) + buf_set_byte(dst, 85, 115) + buf_set_byte(dst, 86, 117) + buf_set_byte(dst, 87, 114) in
  let _b22 = buf_set_byte(dst, 88, 101) + buf_set_byte(dst, 89, 100) + buf_set_byte(dst, 90, 95) + buf_set_byte(dst, 91, 101) in
  let _b23 = buf_set_byte(dst, 92, 112) + buf_set_byte(dst, 93, 111) + buf_set_byte(dst, 94, 99) + buf_set_byte(dst, 95, 104) in
  let _b24 = buf_set_byte(dst, 96, 34) + buf_set_byte(dst, 97, 58) + buf_set_byte(dst, 98, 32) + buf_set_byte(dst, 99, 50) in
  let _b25 = buf_set_byte(dst, 100, 125) + buf_set_byte(dst, 101, 44) + buf_set_byte(dst, 102, 32) + buf_set_byte(dst, 103, 34) in
  let _b26 = buf_set_byte(dst, 104, 47) + buf_set_byte(dst, 105, 99) + buf_set_byte(dst, 106, 34) + buf_set_byte(dst, 107, 58) in
  let _b27 = buf_set_byte(dst, 108, 32) + buf_set_byte(dst, 109, 123) + buf_set_byte(dst, 110, 34) + buf_set_byte(dst, 111, 109) in
  let _b28 = buf_set_byte(dst, 112, 101) + buf_set_byte(dst, 113, 97) + buf_set_byte(dst, 114, 115) + buf_set_byte(dst, 115, 117) in
  let _b29 = buf_set_byte(dst, 116, 114) + buf_set_byte(dst, 117, 101) + buf_set_byte(dst, 118, 100) + buf_set_byte(dst, 119, 95) in
  let _b30 = buf_set_byte(dst, 120, 101) + buf_set_byte(dst, 121, 112) + buf_set_byte(dst, 122, 111) + buf_set_byte(dst, 123, 99) in
  let _b31 = buf_set_byte(dst, 124, 104) + buf_set_byte(dst, 125, 34) + buf_set_byte(dst, 126, 58) + buf_set_byte(dst, 127, 32) in
  let _b32 = buf_set_byte(dst, 128, 51) + buf_set_byte(dst, 129, 125) + buf_set_byte(dst, 130, 125) + buf_set_byte(dst, 131, 125) in
  132 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9 + _b10 + _b11 + _b12 + _b13 + _b14 + _b15 + _b16 + _b17 + _b18 + _b19 + _b20 + _b21 + _b22 + _b23 + _b24 + _b25 + _b26 + _b27 + _b28 + _b29 + _b30 + _b31 + _b32) & 0);

/// Populate dst with literal bytes for dcp_lit_st_u42.
effect(mmap) fn dcp_lit_st_u42(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 52) + buf_set_byte(dst, 1, 50) in
  2 + ((_b0) & 0);

/// Populate dst with literal bytes for dcp_lit_st_uabc.
effect(mmap) fn dcp_lit_st_uabc(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 97) + buf_set_byte(dst, 1, 98) + buf_set_byte(dst, 2, 99) in
  3 + ((_b0) & 0);

/// Populate dst with literal bytes for dcp_lit_st_missing.
effect(mmap) fn dcp_lit_st_missing(dst:int) -> int =
  let _b0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 110) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 110) in
  let _b1 = buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 120) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 115) in
  let _b2 = buf_set_byte(dst, 8, 116) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 110) + buf_set_byte(dst, 11, 116) in
  let _b3 = buf_set_byte(dst, 12, 47) + buf_set_byte(dst, 13, 103) + buf_set_byte(dst, 14, 115) + buf_set_byte(dst, 15, 45) in
  let _b4 = buf_set_byte(dst, 16, 100) + buf_set_byte(dst, 17, 99) + buf_set_byte(dst, 18, 112) + buf_set_byte(dst, 19, 45) in
  let _b5 = buf_set_byte(dst, 20, 112) + buf_set_byte(dst, 21, 111) + buf_set_byte(dst, 22, 108) + buf_set_byte(dst, 23, 105) in
  let _b6 = buf_set_byte(dst, 24, 99) + buf_set_byte(dst, 25, 121) + buf_set_byte(dst, 26, 45) + buf_set_byte(dst, 27, 116) in
  let _b7 = buf_set_byte(dst, 28, 101) + buf_set_byte(dst, 29, 115) + buf_set_byte(dst, 30, 116) + buf_set_byte(dst, 31, 46) in
  let _b8 = buf_set_byte(dst, 32, 121) + buf_set_byte(dst, 33, 97) + buf_set_byte(dst, 34, 109) + buf_set_byte(dst, 35, 108) in
  let _b9 = buf_set_byte(dst, 36, 0) in
  36 + ((_b0 + _b1 + _b2 + _b3 + _b4 + _b5 + _b6 + _b7 + _b8 + _b9) & 0);

/// Run 6 deterministic synthetic self-test assertions for --disk-census-preflight.
effect(openat, read, close, write, mmap) fn dcp_run_selftest(base:int) -> int =
  let scr = base + 589824 + 512 in
  let lb = base + 704512 in
  let lb2 = base + 704512 + 256 in
  let _f0 = dcp_lit_st_flag_main(lb) in
  let _f1 = dcp_lit_st_flag_pol(lb + 32) in
  let _f2 = dcp_lit_st_flag_pol2(lb + 48) in
  let _f3 = dcp_lit_st_flag_st(lb + 64) in
  let _f4 = dcp_lit_st_flag_dry(lb + 80) in
  let _f5 = dcp_lit_st_flag_js(lb + 96) in
  let _f6 = dcp_lit_st_flag_selftest(lb + 112) in
  let t1 = (is_disk_census_preflight(lb) == 1 &&
            dcp_is_policy(lb + 32) == 1 && dcp_is_policy(lb + 48) == 0 &&
            dcp_is_state(lb + 64) == 1 && dcp_is_dry_run(lb + 80) == 1 &&
            dcp_is_json(lb + 96) == 1 && dcp_is_selftest(lb + 112) == 1) ? 1 : 0 in
  let ql = dcp_lit_st_pref(lb + 128) in
  let pin = dcp_lit_st_pref_in(lb + 160) in
  let pout = dcp_lit_st_pref_out(lb + 192) in
  let t2 = (dcp_has_prefix(lb + 128, ql, lb + 128, ql, scr) == 1 &&
            dcp_has_prefix(lb + 160, pin, lb + 128, ql, scr) == 1 &&
            dcp_has_prefix(lb + 192, pout, lb + 128, ql, scr) == 0) ? 1 : 0 in
  let yl = dcp_lit_st_yaml(base) in
  let _py = dcp_parse_policy(base, yl) in
  let t3 = (dcp_sget(base, 64) == 1 && dcp_sget(base, 72) == 6 &&
            dcp_sget(base, 88) == 1 && dcp_sget(base, 96) == 1 &&
            dcp_sget(base, 104) == 1 && dcp_sget(base, 112) == 1) ? 1 : 0 in
  let jl = dcp_lit_st_json(base + 65536) in
  let _pj = dcp_parse_state_meta(base, 65536, jl) in
  let t4 = (dcp_sget(base, 176) == 1 && dcp_sget(base, 184) == 3 && dcp_sget(base, 192) == 3) ? 1 : 0 in
  let u1 = dcp_lit_st_u42(lb2) in
  let u2 = dcp_lit_st_uabc(lb2 + 16) in
  let t5 = (dcp_parse_uint(lb2, u1, scr) == 42 &&
            dcp_parse_uint(lb2 + 16, u2, scr) < 0 &&
            dcp_parse_uint(lb2, 0, scr) < 0) ? 1 : 0 in
  let _mp = dcp_lit_st_missing(lb2 + 32) in
  let r6 = dcp_read_file_nofollow(lb2 + 32, lb2 + 128, 64) in
  let t6 = r6 < 0 ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 in
  let _w = ok == 6 ? sys_write(1, "DISK_CENSUS_PREFLIGHT_SELFTEST=PASS 6/6\n", 40) :
           sys_write(2, "DISK_CENSUS_PREFLIGHT_SELFTEST=FAIL\n", 36) in
  (ok == 6 ? 0 : 1) + ((_f0 + _f1 + _f2 + _f3 + _f4 + _f5 + _f6 + _py + _pj + _mp + _w) & 0);

/// Execute read-only --disk-census-preflight mode; returns 0 OK, 64 bad CLI, 65 policy I/O error.
effect(openat, read, getdents64, close, write, mmap) fn dcp_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(1048576) in
  base < 0 ? 65 :
  let _p = iterate(dcp_parse_arg_step, argc - 2, 0, base) in
  let cli_err = (dcp_sget(base, 40) != 0 || dcp_sget(base, 48) != 0) ? 64 : 0 in
  cli_err != 0 ? (
    let _ew = sys_write(2, "FAIL[disk-census-preflight]: invalid CLI flags | rc=64\n", 55) in
    64 + ((_p + _ew) & 0)
  ) :
  dcp_sget(base, 32) == 1 ? dcp_run_selftest(base) :
  let _dp = dcp_lit_default_policy(base + 708608) in
  let _ds = dcp_lit_default_state(base + 708608 + 128) in
  let pol_p = dcp_sget(base, 0) != 0 ? dcp_sget(base, 0) : (base + 708608) in
  let st_p = dcp_sget(base, 8) != 0 ? dcp_sget(base, 8) : (base + 708608 + 128) in
  let plen = dcp_read_file_nofollow(pol_p, base, 65535) in
  plen <= 0 ? (
    let _ew = sys_write(2, "FAIL[disk-census-preflight]: cannot read policy.yaml (O_NOFOLLOW) | rc=65\n", 74) in
    65 + ((_dp + _ds + _ew) & 0)
  ) :
  let _pp = dcp_parse_policy(base, plen) in
  let enabled = dcp_sget(base, 64) in
  let _sf = enabled == 1 ? iterate(dcp_scan_fixed_step, 32, 0, base) : 0 in
  let _ss = enabled == 1 ? iterate(dcp_scan_shallow_step, 32, 0, base) : 0 in
  let _sp = enabled == 1 ? iterate(dcp_scan_prio_step, 32, 0, base) : 0 in
  let slen = dcp_read_file_nofollow(st_p, base + 65536, 524288) in
  let _sm = slen > 0 ? (
    let _pr = dcp_sset(base, 160, 1) in
    dcp_parse_state_meta(base, 65536, slen) + (_pr & 0)
  ) : 0 in
  let targets = dcp_sget(base, 152) in
  let fixed_ok = dcp_sget(base, 120) in
  let shallow_ok = dcp_sget(base, 128) in
  let excl_cnt = dcp_sget(base, 136) in
  let prio_ok = dcp_sget(base, 144) in
  let prio_tot = dcp_sget(base, 104) in
  let ref_h = dcp_sget(base, 72) in
  let st_pres = dcp_sget(base, 160) in
  let st_sc = dcp_sget(base, 176) in
  let st_tc = dcp_sget(base, 184) in
  let st_rc = dcp_sget(base, 192) in
  let js = dcp_sget(base, 16) in
  let _hdr = js == 1 ? (
    enabled == 1 ? sys_write(1, "{\"ok\":true,\"decision\":\"ok\",\"targets\":", 37) :
                   sys_write(1, "{\"ok\":true,\"decision\":\"disabled\",\"targets\":", 43)
  ) : (
    enabled == 1 ? sys_write(1, "DISK_CENSUS_PREFLIGHT decision=ok targets=", 42) :
                   sys_write(1, "DISK_CENSUS_PREFLIGHT decision=disabled targets=", 48)
  ) in
  let o0 = w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), targets) in
  let _fl0 = w24_rob_ob_flush(o0) in
  let _w1 = js == 1 ? sys_write(1, ",\"fixed_ok\":", 12) : sys_write(1, " fixed_ok=", 10) in
  let _fl1 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), fixed_ok)) in
  let _w2 = js == 1 ? sys_write(1, ",\"shallow_ok\":", 14) : sys_write(1, " shallow_ok=", 12) in
  let _fl2 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), shallow_ok)) in
  let _w3 = js == 1 ? sys_write(1, ",\"excluded\":", 12) : sys_write(1, " excluded=", 10) in
  let _fl3 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), excl_cnt)) in
  let _w4 = js == 1 ? sys_write(1, ",\"priority_ok\":", 15) : sys_write(1, " priority_ok=", 13) in
  let _fl4 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), prio_ok)) in
  let _w5 = js == 1 ? sys_write(1, ",\"priority_total\":", 18) : sys_write(1, " priority_total=", 16) in
  let _fl5 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), prio_tot)) in
  let _w6 = js == 1 ? sys_write(1, ",\"refresh_hours\":", 17) : sys_write(1, " refresh_h=", 11) in
  let _fl6 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), ref_h)) in
  let _w7 = js == 1 ? sys_write(1, ",\"state_present\":", 17) : sys_write(1, " state_present=", 15) in
  let _fl7 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), st_pres)) in
  let _w8 = js == 1 ? sys_write(1, ",\"state_schema\":", 16) : sys_write(1, " state_schema=", 14) in
  let _fl8 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), st_sc)) in
  let _w9 = js == 1 ? sys_write(1, ",\"state_target_count\":", 22) : sys_write(1, " state_targets=", 15) in
  let _fl9 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), st_tc)) in
  let _w10 = js == 1 ? sys_write(1, ",\"state_records\":", 17) : sys_write(1, " state_records=", 15) in
  let _fl10 = w24_rob_ob_flush(w24_rob_ob_put_int(w34_rob_sset(st, 0, 0), st_rc)) in
  let _w11 = js == 1 ? sys_write(1, "}\n", 2) : sys_write(1, "\n", 1) in
  ((_dp + _ds + _pp + _sf + _ss + _sp + _sm + _hdr + _fl0 + _w1 + _fl1 + _w2 + _fl2 + _w3 + _fl3 +
    _w4 + _fl4 + _w5 + _fl5 + _w6 + _fl6 + _w7 + _fl7 + _w8 + _fl8 + _w9 + _fl9 +
    _w10 + _fl10 + _w11) & 0);


// =====================================================================
// --gc-build-audit (pure-GS zero-libc read-only audit)
// Read-only audit of gc-build-gc.py (server-storage-gc-build.service)
// =====================================================================

/// Exact NUL-terminated match for --gc-build-audit flag.
fn gba_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 103 && ub(p, 3) == 99 && ub(p, 4) == 45 &&
   ub(p, 5) == 98 && ub(p, 6) == 117 && ub(p, 7) == 105 && ub(p, 8) == 108 && ub(p, 9) == 100 && ub(p, 10) == 45 &&
   ub(p, 11) == 97 && ub(p, 12) == 117 && ub(p, 13) == 100 && ub(p, 14) == 105 && ub(p, 15) == 116 &&
   ub(p, 16) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --max-age-seconds flag.
fn gba_is_max_age_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 109 && ub(p, 3) == 97 && ub(p, 4) == 120 && ub(p, 5) == 45 &&
   ub(p, 6) == 97 && ub(p, 7) == 103 && ub(p, 8) == 101 && ub(p, 9) == 45 &&
   ub(p, 10) == 115 && ub(p, 11) == 101 && ub(p, 12) == 99 && ub(p, 13) == 111 &&
   ub(p, 14) == 110 && ub(p, 15) == 100 && ub(p, 16) == 115 && ub(p, 17) == 0) ? 1 : 0;

/// True iff name is "." or "..".
fn gba_is_dot(p:int, nl:int) -> int =
  (nl == 1 && ub(p, 0) == 46) ? 1 :
  (nl == 2 && ub(p, 0) == 46 && ub(p, 1) == 46) ? 1 : 0;

/// True iff name starts with "cargo-target-".
fn gba_is_cargo_target(p:int, nl:int) -> int =
  (nl >= 13 &&
   ub(p, 0) == 99 && ub(p, 1) == 97 && ub(p, 2) == 114 && ub(p, 3) == 103 && ub(p, 4) == 111 && ub(p, 5) == 45 &&
   ub(p, 6) == 116 && ub(p, 7) == 97 && ub(p, 8) == 114 && ub(p, 9) == 103 && ub(p, 10) == 101 && ub(p, 11) == 116 && ub(p, 12) == 45) ? 1 : 0;

/// Write default build dir "/srv/gc-build\0" (13 bytes).
effect(mmap) fn gba_put_default_dir(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 103) + buf_set_byte(dst, 6, 99) + buf_set_byte(dst, 7, 45) in
  let _2 = buf_set_byte(dst, 8, 98) + buf_set_byte(dst, 9, 117) + buf_set_byte(dst, 10, 105) + buf_set_byte(dst, 11, 108) in
  let _3 = buf_set_byte(dst, 12, 100) + buf_set_byte(dst, 13, 0) in
  13 + ((_0 + _1 + _2 + _3) & 0);

// Dedicated region at base = st + 3670016 (clear of cva/pna/sogc at 3145728 and gga at 3407872):
//   0: argc, 8: skip, 16: err, 24: selftest, 32: max_age_s, 40: dlen,
//   48: total, 56: fd, 64: dry_run, 72: nread, 80: aged, 88: cargo_targets, 96: now_sec
//   dir   = base + 1024  (1024 B)
//   child = base + 2048  (2048 B)
//   lbuf  = base + 4096  (256 B)
//   sc    = base + 4352  (256 B)
//   ts    = base + 4608  (64 B)
//   dbuf  = base + 8192  (32768 B)
effect(mmap) fn gba_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 64, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  gba_is_max_age_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let v = sogc_parse_uint_strict(cli_argv_ptr(idx + 1)) in
    v <= 0 ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _w = buf_set_u64(base, 32, v) + buf_set_u64(base, 8, 1) in
    acc + (_w & 0)
  ) :
  sogc_is_dir(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 4352) in
    let _w = buf_set_u64(base, 40, dlen) + buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(mmap, lstat) fn gba_check_entry(base:int, np:int, nl:int) -> int =
  (nl <= 0 || gba_is_dot(np, nl) == 1) ? 0 :
  let _t = buf_set_u64(base, 48, buf_u64(base, 48) + 1) in
  let _ct = gba_is_cargo_target(np, nl) == 1 ? buf_set_u64(base, 88, buf_u64(base, 88) + 1) : 0 in
  let dlen = buf_u64(base, 40) in
  let cbuf = base + 2048 in
  let _c0 = sogc_copy_cstr(cbuf, base + 1024, dlen, base + 4352) in
  let _sl = buf_set_byte(cbuf, dlen, 47) in
  let _c1 = sogc_copy_cstr(cbuf + dlen + 1, np, nl, base + 4352) in
  let lbuf = base + 4096 in
  let lr = sys_lstat(cbuf, lbuf) in
  let _s = (_t + _ct + _c0 + _sl + _c1) & 0 in
  lr < 0 ? (0 + _s) :
  let mtime = buf_u64(lbuf, 88) in
  let now_s = buf_u64(base, 96) in
  let max_age = buf_u64(base, 32) in
  (now_s >= mtime && (now_s - mtime) >= max_age) ? (
    let _a = buf_set_u64(base, 80, buf_u64(base, 80) + 1) in
    1 + (_s + (_a & 0))
  ) : (0 + _s);

effect(mmap, lstat) fn gba_dirent_step(off:int, i:int, base:int) -> int =
  let nread = buf_u64(base, 72) in
  off >= nread ? nread :
  let dbuf = base + 8192 in
  let reclen = ub(dbuf, off + 16) + (ub(dbuf, off + 17) * 256) in
  reclen <= 0 ? nread :
  let np = dbuf + off + 19 in
  let nl = bslice_cstr_len(np, 256) in
  let _e = gba_check_entry(base, np, nl) in
  off + reclen + (_e & 0);

effect(getdents64, mmap, lstat) fn gba_read_dir_step(done:int, i:int, base:int) -> int =
  done != 0 ? done :
  let fd = buf_u64(base, 56) in
  let dbuf = base + 8192 in
  let nread = sys_getdents64(fd, dbuf, 32768) in
  nread <= 0 ? 1 :
  let _w = buf_set_u64(base, 72, nread) in
  let _l = iterate(gba_dirent_step, 1024, 0, base) in
  0 + ((_w + _l) & 0);

effect(write, mmap) fn gba_selftest(base:int) -> int =
  let b1 = base + 4352 in
  let _0 = buf_set_byte(b1, 0, 99) + buf_set_byte(b1, 1, 97) + buf_set_byte(b1, 2, 114) + buf_set_byte(b1, 3, 103) in
  let _1 = buf_set_byte(b1, 4, 111) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 116) + buf_set_byte(b1, 7, 97) in
  let _2 = buf_set_byte(b1, 8, 114) + buf_set_byte(b1, 9, 103) + buf_set_byte(b1, 10, 101) + buf_set_byte(b1, 11, 116) in
  let _3 = buf_set_byte(b1, 12, 45) + buf_set_byte(b1, 13, 120) + buf_set_byte(b1, 14, 0) in
  let t1 = gba_is_cargo_target(b1, 14) in
  let t2 = gba_is_cargo_target(b1, 12) == 0 ? 1 : 0 in
  let _d = buf_set_byte(b1, 0, 46) + buf_set_byte(b1, 1, 46) + buf_set_byte(b1, 2, 0) in
  let t3 = gba_is_dot(b1, 2) in
  let _m = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 97) +
           buf_set_byte(b1, 4, 120) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 97) + buf_set_byte(b1, 7, 103) +
           buf_set_byte(b1, 8, 101) + buf_set_byte(b1, 9, 45) + buf_set_byte(b1, 10, 115) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 99) + buf_set_byte(b1, 13, 111) + buf_set_byte(b1, 14, 110) + buf_set_byte(b1, 15, 100) +
           buf_set_byte(b1, 16, 115) + buf_set_byte(b1, 17, 0) in
  let t4 = gba_is_max_age_arg(b1) in
  let _s = (_0 + _1 + _2 + _3 + _d + _m) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "GC_BUILD_AUDIT_SELFTEST=PASS 4/4\n", 33) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "GC_BUILD_AUDIT_SELFTEST=FAIL\n", 29) in
    1 + (_s + (w & 0))
  );

effect(openat, close, getdents64, lstat, clock_gettime, write, mmap) fn gba_run(st:int, argc:int) -> int =
  let base = st + 3670016 in
  let dlen0 = gba_put_default_dir(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 7200) + buf_set_u64(base, 40, dlen0) + buf_set_u64(base, 48, 0) + buf_set_u64(base, 64, 0) in
  let _i2 = buf_set_u64(base, 80, 0) + buf_set_u64(base, 88, 0) + buf_set_u64(base, 96, 0) in
  let _pa = argc > 2 ? iterate(gba_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_i0 + _i1 + _i2 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (gba_selftest(base) + _is) :
  let _cg = sys_clock_gettime(0, base + 4608) in
  let now_s = buf_u64(base + 4608, 0) in
  let _ns = buf_set_u64(base, 96, now_s) in
  let fd = sys_openat(0 - 100, base + 1024, 589824, 0) in
  fd < 0 ? (64 + _is + ((_cg + _ns) & 0)) :
  let _wf = buf_set_u64(base, 56, fd) in
  let _rd = iterate(gba_read_dir_step, 512, 0, base) in
  let cl = sys_close(fd) in
  let _rs = _is + ((_cg + _ns + _wf + _rd + cl) & 0) in
  let total = buf_u64(base, 48) in
  let aged = buf_u64(base, 80) in
  let ct = buf_u64(base, 88) in
  let mage = buf_u64(base, 32) in
  let w0 = sys_write(1, "GC_BUILD_AUDIT dir=", 19) in
  let dlen = buf_u64(base, 40) in
  let w1 = sys_write(1, base + 1024, dlen) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 32, 116, 111, 116) in
  let o1 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o0, 97), 108), 61), total) in
  let o2 = w24_rob_ob_put4(o1, 32, 97, 103, 101) in
  let o3 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o2, 100), 61), aged) in
  let o4 = w24_rob_ob_put4(o3, 32, 99, 97, 114) in
  let o5 = w24_rob_ob_put4(o4, 103, 111, 95, 116) in
  let o6 = w24_rob_ob_put4(o5, 97, 114, 103, 101) in
  let o7 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o6, 116), 115), 61), ct) in
  let o8 = w24_rob_ob_put4(o7, 32, 109, 97, 120) in
  let o9 = w24_rob_ob_put4(o8, 95, 97, 103, 101) in
  let o10 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o9, 95), 115), 61), mage), 10) in
  let fl = w24_rob_ob_flush(o10) in
  0 + (_rs + ((w0 + w1 + fl) & 0));


// =====================================================================
// --workspace-protect-audit (pure-GS zero-libc read-only audit)
// Read-only preflight audit of workspace-protect.py ledger & capsules
// =====================================================================

/// Exact NUL-terminated match for --workspace-protect-audit flag.
fn wpa_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 119 && ub(p, 3) == 111 && ub(p, 4) == 114 && ub(p, 5) == 107 &&
   ub(p, 6) == 115 && ub(p, 7) == 112 && ub(p, 8) == 97 && ub(p, 9) == 99 && ub(p, 10) == 101 && ub(p, 11) == 45 &&
   ub(p, 12) == 112 && ub(p, 13) == 114 && ub(p, 14) == 111 && ub(p, 15) == 116 && ub(p, 16) == 101 && ub(p, 17) == 99 && ub(p, 18) == 116 && ub(p, 19) == 45 &&
   ub(p, 20) == 97 && ub(p, 21) == 117 && ub(p, 22) == 100 && ub(p, 23) == 105 && ub(p, 24) == 116 &&
   ub(p, 25) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --ledger flag.
fn wpa_is_ledger_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 108 && ub(p, 3) == 101 && ub(p, 4) == 100 && ub(p, 5) == 103 &&
   ub(p, 6) == 101 && ub(p, 7) == 114 && ub(p, 8) == 0) ? 1 : 0;

/// Exact NUL-terminated match for --capsules-dir flag.
fn wpa_is_caps_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 &&
   ub(p, 2) == 99 && ub(p, 3) == 97 && ub(p, 4) == 112 && ub(p, 5) == 115 &&
   ub(p, 6) == 117 && ub(p, 7) == 108 && ub(p, 8) == 101 && ub(p, 9) == 115 && ub(p, 10) == 45 &&
   ub(p, 11) == 100 && ub(p, 12) == 105 && ub(p, 13) == 114 && ub(p, 14) == 0) ? 1 : 0;

/// Write default ledger "/var/lib/server-storage-gc/workspace-protection.json\0" (53 bytes).
effect(mmap) fn wpa_put_default_ledger(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 119) in
  let _7 = buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 114) + buf_set_byte(dst, 30, 107) + buf_set_byte(dst, 31, 115) in
  let _8 = buf_set_byte(dst, 32, 112) + buf_set_byte(dst, 33, 97) + buf_set_byte(dst, 34, 99) + buf_set_byte(dst, 35, 101) in
  let _9 = buf_set_byte(dst, 36, 45) + buf_set_byte(dst, 37, 112) + buf_set_byte(dst, 38, 114) + buf_set_byte(dst, 39, 111) in
  let _a = buf_set_byte(dst, 40, 116) + buf_set_byte(dst, 41, 101) + buf_set_byte(dst, 42, 99) + buf_set_byte(dst, 43, 116) in
  let _b = buf_set_byte(dst, 44, 105) + buf_set_byte(dst, 45, 111) + buf_set_byte(dst, 46, 110) + buf_set_byte(dst, 47, 46) in
  let _c = buf_set_byte(dst, 48, 106) + buf_set_byte(dst, 49, 115) + buf_set_byte(dst, 50, 111) + buf_set_byte(dst, 51, 110) in
  let _z = buf_set_byte(dst, 52, 0) in
  52 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _z) & 0);

/// Write default capsules dir "/var/lib/server-storage-gc/recovery/capsules\0" (44 bytes).
effect(mmap) fn wpa_put_default_caps(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 114) in
  let _7 = buf_set_byte(dst, 28, 101) + buf_set_byte(dst, 29, 99) + buf_set_byte(dst, 30, 111) + buf_set_byte(dst, 31, 118) in
  let _8 = buf_set_byte(dst, 32, 101) + buf_set_byte(dst, 33, 114) + buf_set_byte(dst, 34, 121) + buf_set_byte(dst, 35, 47) in
  let _9 = buf_set_byte(dst, 36, 99) + buf_set_byte(dst, 37, 97) + buf_set_byte(dst, 38, 112) + buf_set_byte(dst, 39, 115) in
  let _a = buf_set_byte(dst, 40, 117) + buf_set_byte(dst, 41, 108) + buf_set_byte(dst, 42, 101) + buf_set_byte(dst, 43, 115) in
  let _z = buf_set_byte(dst, 44, 0) in
  44 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _z) & 0);

// Dedicated region at base = st + 3932160 (262,144 B before end of 4 MiB mmap):
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run, 40: caps_cnt, 48: fd, 56: nread
//   ledger_path = base + 1024  (1024 B)
//   caps_path   = base + 2048  (1024 B)
//   sc          = base + 3072  (256 B)
//   dbuf        = base + 4096  (32768 B)
//   lbuf        = base + 40960 (65536 B)
effect(mmap) fn wpa_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  wpa_is_ledger_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 3072) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  wpa_is_caps_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 3072) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(mmap) fn wpa_skip_ws_fwd(pos:int, i:int, buf:int) -> int =
  let c = ub(buf, pos) in
  cva_is_ws(c) == 1 ? (pos + 1) : pos;

effect(mmap) fn wpa_skip_ws_rev(pos:int, i:int, buf:int) -> int =
  pos <= 0 ? 0 : (cva_is_ws(ub(buf, pos)) == 1 ? (pos - 1) : pos);

/// Check trimmed buffer starts with '{' and ends with '}'.
effect(mmap) fn wpa_is_json_obj(buf:int, n:int) -> int =
  n < 2 ? 0 :
  let a = iterate(wpa_skip_ws_fwd, n, 0, buf) in
  let b = iterate(wpa_skip_ws_rev, n, n - 1, buf) in
  (a <= b && ub(buf, a) == 123 && ub(buf, b) == 125) ? 1 : 0;

effect(mmap) fn wpa_dirent_step(off:int, i:int, base:int) -> int =
  let nread = buf_u64(base, 56) in
  off >= nread ? nread :
  let dbuf = base + 4096 in
  let reclen = ub(dbuf, off + 16) + (ub(dbuf, off + 17) * 256) in
  reclen <= 0 ? nread :
  let np = dbuf + off + 19 in
  let nl = bslice_cstr_len(np, 256) in
  let _u = (nl > 0 && gba_is_dot(np, nl) == 0) ? buf_set_u64(base, 40, buf_u64(base, 40) + 1) : 0 in
  off + reclen + (_u & 0);

effect(getdents64, mmap) fn wpa_read_dir_step(done:int, i:int, base:int) -> int =
  done != 0 ? done :
  let fd = buf_u64(base, 48) in
  let dbuf = base + 4096 in
  let nread = sys_getdents64(fd, dbuf, 32768) in
  nread <= 0 ? 1 :
  let _w = buf_set_u64(base, 56, nread) in
  let _l = iterate(wpa_dirent_step, 1024, 0, base) in
  0 + ((_w + _l) & 0);

effect(write, mmap) fn wpa_selftest(base:int) -> int =
  let b1 = base + 3072 in
  let _0 = buf_set_byte(b1, 0, 32) + buf_set_byte(b1, 1, 123) + buf_set_byte(b1, 2, 125) + buf_set_byte(b1, 3, 10) in
  let t1 = wpa_is_json_obj(b1, 4) in
  let _1 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) in
  let t2 = wpa_is_json_obj(b1, 2) == 0 ? 1 : 0 in
  let _2 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 108) + buf_set_byte(b1, 3, 101) +
           buf_set_byte(b1, 4, 100) + buf_set_byte(b1, 5, 103) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 114) +
           buf_set_byte(b1, 8, 0) in
  let t3 = wpa_is_ledger_arg(b1) in
  let _3 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 99) + buf_set_byte(b1, 3, 97) +
           buf_set_byte(b1, 4, 112) + buf_set_byte(b1, 5, 115) + buf_set_byte(b1, 6, 117) + buf_set_byte(b1, 7, 108) +
           buf_set_byte(b1, 8, 101) + buf_set_byte(b1, 9, 115) + buf_set_byte(b1, 10, 45) + buf_set_byte(b1, 11, 100) +
           buf_set_byte(b1, 12, 105) + buf_set_byte(b1, 13, 114) + buf_set_byte(b1, 14, 0) in
  let t4 = wpa_is_caps_arg(b1) in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "WORKSPACE_PROTECT_AUDIT_SELFTEST=PASS 4/4\n", 42) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "WORKSPACE_PROTECT_AUDIT_SELFTEST=FAIL\n", 38) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, getdents64, write, mmap) fn wpa_run(st:int, argc:int) -> int =
  let base = st + 3932160 in
  let _dl = wpa_put_default_ledger(base + 1024) in
  let _dc = wpa_put_default_caps(base + 2048) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) + buf_set_u64(base, 40, 0) + buf_set_u64(base, 48, 0) + buf_set_u64(base, 56, 0) in
  let _pa = argc > 2 ? iterate(wpa_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_dl + _dc + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (wpa_selftest(base) + _is) :
  let lfd = sys_openat(0 - 100, base + 1024, 131072, 0) in
  lfd < 0 ? (64 + _is) :
  let lbytes = sys_read(lfd, base + 40960, 65536) in
  let _lcl = sys_close(lfd) in
  lbytes < 0 ? (64 + _is + (_lcl & 0)) :
  let lok = wpa_is_json_obj(base + 40960, lbytes) in
  let cfd = sys_openat(0 - 100, base + 2048, 589824, 0) in
  cfd < 0 ? (64 + _is + ((_lcl + lok) & 0)) :
  let _wf = buf_set_u64(base, 48, cfd) in
  let _rd = iterate(wpa_read_dir_step, 512, 0, base) in
  let _ccl = sys_close(cfd) in
  let caps = buf_u64(base, 40) + ((_wf + _rd + _ccl) & 0) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 87, 79, 82, 75) in
  let o1 = w24_rob_ob_put4(o0, 83, 80, 65, 67) in
  let o2 = w24_rob_ob_put4(o1, 69, 95, 80, 82) in
  let o3 = w24_rob_ob_put4(o2, 79, 84, 69, 67) in
  let o4 = w24_rob_ob_put4(o3, 84, 95, 65, 85) in
  let o5 = w24_rob_ob_put4(o4, 68, 73, 84, 32) in
  let o6 = w24_rob_ob_put4(o5, 108, 101, 100, 103) in
  let o7 = w24_rob_ob_put4(o6, 101, 114, 95, 111) in
  let o8 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o7, 107), 61), lok) in
  let o9 = w24_rob_ob_put4(o8, 32, 108, 101, 100) in
  let oa = w24_rob_ob_put4(o9, 103, 101, 114, 95) in
  let ob = w24_rob_ob_put4(oa, 98, 121, 116, 101) in
  let oc = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(ob, 115), 61), lbytes) in
  let od = w24_rob_ob_put4(oc, 32, 99, 97, 112) in
  let oe = w24_rob_ob_put4(od, 115, 117, 108, 101) in
  let of = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(oe, 115), 61), caps), 10) in
  let fl = w24_rob_ob_flush(of) in
  0 + (_is + ((_lcl + fl) & 0));


// ============================================================
// --mcp-release-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-mcp-release.service (mcp-release-gc.py).
// Counts ^[0-9a-f]{40}$ release dirs (no symlinks) and reports
// keep/candidate counts under --keep <N> (default 7).
// ============================================================

/// Match exact "\0"-terminated "--mcp-release-audit".
fn mra_is_mode_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 99 &&
  ub(p, 4) == 112 && ub(p, 5) == 45 && ub(p, 6) == 114 && ub(p, 7) == 101 &&
  ub(p, 8) == 108 && ub(p, 9) == 101 && ub(p, 10) == 97 && ub(p, 11) == 115 &&
  ub(p, 12) == 101 && ub(p, 13) == 45 && ub(p, 14) == 97 && ub(p, 15) == 117 &&
  ub(p, 16) == 100 && ub(p, 17) == 105 && ub(p, 18) == 116 && ub(p, 19) == 0 ? 1 : 0;

/// Match exact "\0"-terminated "--keep".
fn mra_is_keep_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 107 && ub(p, 3) == 101 &&
  ub(p, 4) == 101 && ub(p, 5) == 112 && ub(p, 6) == 0 ? 1 : 0;

/// Write default "/opt/mcp-webagents/releases\0" (27 bytes).
effect(mmap) fn mra_put_default_dir(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 112) + buf_set_byte(dst, 3, 116) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 109) + buf_set_byte(dst, 6, 99) + buf_set_byte(dst, 7, 112) in
  let _2 = buf_set_byte(dst, 8, 45) + buf_set_byte(dst, 9, 119) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 98) in
  let _3 = buf_set_byte(dst, 12, 97) + buf_set_byte(dst, 13, 103) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 110) in
  let _4 = buf_set_byte(dst, 16, 116) + buf_set_byte(dst, 17, 115) + buf_set_byte(dst, 18, 47) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 101) + buf_set_byte(dst, 21, 108) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 97) in
  let _6 = buf_set_byte(dst, 24, 115) + buf_set_byte(dst, 25, 101) + buf_set_byte(dst, 26, 115) + buf_set_byte(dst, 27, 0) in
  27 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

// Dedicated region at base = st + 4063232 (131,072 B before end of 4 MiB mmap):
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run, 40: keep,
//   48: total, 56: fd, 64: nread, 72: dlen
//   dir_path   = base + 1024  (1024 B)
//   child_path = base + 2048  (2048 B)
//   lbuf       = base + 4096  (256 B)
//   sc         = base + 4352  (256 B)
//   dbuf       = base + 8192  (32768 B)
effect(mmap) fn mra_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  sogc_is_dir(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 4352) in
    let _wl = buf_set_u64(base, 72, dlen) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _wl + _w) & 0)
  ) :
  mra_is_keep_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let kp = cli_argv_ptr(idx + 1) in
    let kv = sogc_parse_uint_strict(kp) in
    kv < 1 ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _wk = buf_set_u64(base, 40, kv) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_wk + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(lstat, mmap) fn mra_check_dir_unknown(base:int, np:int, nl:int) -> int =
  let dlen = buf_u64(base, 72) in
  let _cd = sogc_copy_cstr(base + 2048, base + 1024, dlen, base + 4352) in
  let need_slash = (dlen > 0 && ub(base + 2048, dlen - 1) != 47) ? 1 : 0 in
  let _ws = need_slash == 1 ? buf_set_byte(base + 2048, dlen, 47) : 0 in
  let pos = dlen + need_slash in
  let _cn = sogc_copy_cstr(base + 2048 + pos, np, nl, base + 4352) in
  let _ls = sys_lstat(base + 2048, base + 4096) in
  let mode = ub(base + 4096, 24) + (ub(base + 4096, 25) * 256) in
  (_ls == 0 && (mode & 61440) == 16384) ? (1 + ((_cd + _ws + _cn) & 0)) : (0 + ((_cd + _ws + _cn) & 0));

effect(lstat, mmap) fn mra_dirent_step(off:int, i:int, base:int) -> int =
  let nread = buf_u64(base, 64) in
  off >= nread ? nread :
  let dbuf = base + 8192 in
  let reclen = ub(dbuf, off + 16) + (ub(dbuf, off + 17) * 256) in
  reclen <= 0 ? nread :
  let dtype = ub(dbuf, off + 18) in
  let np = dbuf + off + 19 in
  let nl = bslice_cstr_len(np, 256) in
  let is_rel = (nl == 40 && gga_is_sha40(np, nl) == 1) ? 1 : 0 in
  let is_dir = is_rel == 0 ? 0 : (dtype == 4 ? 1 : (dtype == 0 ? mra_check_dir_unknown(base, np, nl) : 0)) in
  let _u = is_dir == 1 ? buf_set_u64(base, 48, buf_u64(base, 48) + 1) : 0 in
  off + reclen + (_u & 0);

effect(getdents64, lstat, mmap) fn mra_read_dir_step(done:int, i:int, base:int) -> int =
  done != 0 ? done :
  let fd = buf_u64(base, 56) in
  let dbuf = base + 8192 in
  let nread = sys_getdents64(fd, dbuf, 32768) in
  nread <= 0 ? 1 :
  let _w = buf_set_u64(base, 64, nread) in
  let _l = iterate(mra_dirent_step, 1024, 0, base) in
  0 + ((_w + _l) & 0);

effect(mmap) fn mra_fill_hex_step(acc:int, i:int, b:int) -> int =
  let v = i % 16 in
  let ch = v < 10 ? (48 + v) : (87 + v) in
  let _w = buf_set_byte(b, i, ch) in
  acc + (_w & 0);

effect(write, mmap) fn mra_selftest(base:int) -> int =
  let b1 = base + 4352 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 99) +
           buf_set_byte(b1, 4, 112) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 114) + buf_set_byte(b1, 7, 101) +
           buf_set_byte(b1, 8, 108) + buf_set_byte(b1, 9, 101) + buf_set_byte(b1, 10, 97) + buf_set_byte(b1, 11, 115) +
           buf_set_byte(b1, 12, 101) + buf_set_byte(b1, 13, 45) + buf_set_byte(b1, 14, 97) + buf_set_byte(b1, 15, 117) +
           buf_set_byte(b1, 16, 100) + buf_set_byte(b1, 17, 105) + buf_set_byte(b1, 18, 116) + buf_set_byte(b1, 19, 0) in
  let t1 = mra_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 107) + buf_set_byte(b1, 3, 101) +
           buf_set_byte(b1, 4, 101) + buf_set_byte(b1, 5, 112) + buf_set_byte(b1, 6, 0) in
  let t2 = mra_is_keep_arg(b1) in
  let _2 = iterate(mra_fill_hex_step, 40, 0, b1) + buf_set_byte(b1, 40, 0) in
  let t3 = gga_is_sha40(b1, 40) in
  let _3 = buf_set_byte(b1, 0, 65) in
  let t4 = gga_is_sha40(b1, 40) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "MCP_RELEASE_AUDIT_SELFTEST=PASS 4/4\n", 36) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "MCP_RELEASE_AUDIT_SELFTEST=FAIL\n", 32) in
    1 + (_s + (w & 0))
  );

effect(openat, getdents64, lstat, close, write, mmap) fn mra_run(st:int, argc:int) -> int =
  let base = st + 4063232 in
  let dlen0 = mra_put_default_dir(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) + buf_set_u64(base, 40, 7) + buf_set_u64(base, 48, 0) + buf_set_u64(base, 56, 0) in
  let _i2 = buf_set_u64(base, 64, 0) + buf_set_u64(base, 72, dlen0) in
  let _pa = argc > 2 ? iterate(mra_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_i0 + _i1 + _i2 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (mra_selftest(base) + _is) :
  let fd = sys_openat(0 - 100, base + 1024, 589824, 0) in
  fd < 0 ? (64 + _is) :
  let _wf = buf_set_u64(base, 56, fd) in
  let _rd = iterate(mra_read_dir_step, 512, 0, base) in
  let _cl = sys_close(fd) in
  let total = buf_u64(base, 48) + ((_wf + _rd + _cl) & 0) in
  let keep = buf_u64(base, 40) in
  let kept = total < keep ? total : keep in
  let cands = total - kept in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 77, 67, 80, 95) in
  let o1 = w24_rob_ob_put4(o0, 82, 69, 76, 69) in
  let o2 = w24_rob_ob_put4(o1, 65, 83, 69, 95) in
  let o3 = w24_rob_ob_put4(o2, 65, 85, 68, 73) in
  let o4 = w24_rob_ob_put4(o3, 84, 32, 116, 111) in
  let o5 = w24_rob_ob_put_int(w24_rob_ob_put4(o4, 116, 97, 108, 61), total) in
  let o6 = w24_rob_ob_put4(o5, 32, 107, 101, 112) in
  let o7 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o6, 116), 61), kept) in
  let o8 = w24_rob_ob_put4(o7, 32, 99, 97, 110) in
  let o9 = w24_rob_ob_put4(o8, 100, 105, 100, 97) in
  let oa = w24_rob_ob_put_int(w24_rob_ob_put4(o9, 116, 101, 115, 61), cands) in
  let ob = w24_rob_ob_put4(oa, 32, 107, 101, 101) in
  let oc = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(ob, 112), 61), keep), 10) in
  let fl = w24_rob_ob_flush(oc) in
  0 + (_is + (fl & 0));


// ============================================================================
// Workspace Branch GC Read-Only Preflight (--workspace-branch-preflight)
// Uses its own private 32 KiB mmap region (zero overlap with st regions).
// ============================================================================

/// Compares one byte of two NUL-terminated C strings for wbp_cstr_eq.
effect(mmap) fn wbp_cstr_eq_step(acc:int, i:int, base:int) -> int =
  acc != 0 ? acc :
  i >= 128 ? 2 :
  let a = buf_u64(base, 128) in
  let b = buf_u64(base, 136) in
  let ba = buf_byte(a, i) in
  let bb = buf_byte(b, i) in
  ba != bb ? 2 :
  ba == 0 ? 1 : 0;

/// Returns 1 if two NUL-terminated C strings are equal within 128 bytes.
effect(mmap) fn wbp_cstr_eq(base:int, a:int, b:int) -> int =
  let _s = buf_set_u64(base, 128, a) + buf_set_u64(base, 136, b) in
  let r = iterate(wbp_cstr_eq_step, 129, 0, base) in
  (r == 1 ? 1 : 0) + (_s & 0);

/// Scans one byte for the terminating NUL in wbp_cstr_len.
effect(mmap) fn wbp_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc > 0 ? acc :
  buf_byte(p, i) == 0 ? (i + 1) : 0;

/// Computes the length of a NUL-terminated C string bounded by 512 bytes.
effect(mmap) fn wbp_cstr_len(p:int) -> int =
  let r = iterate(wbp_cstr_len_step, 512, 0, p) in
  r > 0 ? (r - 1) : 512;

/// Copies one byte with NUL termination for wbp_copy_cstr.
effect(mmap) fn wbp_copy_step(acc:int, i:int, base:int) -> int =
  acc != 0 ? acc :
  let dst = buf_u64(base, 144) in
  let src = buf_u64(base, 152) in
  let mx = buf_u64(base, 160) in
  i >= mx ? (let _z = buf_set_byte(dst, mx, 0) in (0 - 1) + (_z & 0)) :
  let ch = buf_byte(src, i) in
  let _w = buf_set_byte(dst, i, ch) in
  ch == 0 ? ((i + 1) + (_w & 0)) : 0;

/// Copies a NUL-terminated C string up to max_len bytes or returns -1 on overflow.
effect(mmap) fn wbp_copy_cstr(base:int, dst:int, src:int, max_len:int) -> int =
  let _s = buf_set_u64(base, 144, dst) + buf_set_u64(base, 152, src) + buf_set_u64(base, 160, max_len) in
  let r = iterate(wbp_copy_step, max_len + 1, 0, base) in
  (r > 0 ? (r - 1) : (0 - 1)) + (_s & 0);

/// Parses one decimal digit for wbp_parse_uint with stop sentinel.
effect(mmap) fn wbp_uint_step(acc:int, i:int, base:int) -> int =
  acc == (0 - 1) || acc == (0 - 2) ? acc :
  let p = buf_u64(base, 128) in
  let ch = buf_byte(p, i) in
  ch == 0 ? (i == 0 ? (0 - 1) : (0 - 2)) :
  (ch < 48 || ch > 57) ? (0 - 1) :
  let nv = acc * 10 + (ch - 48) in
  nv > 1000000 ? (0 - 1) :
  let _w = buf_set_u64(base, 168, nv) in
  nv + (_w & 0);

/// Parses a non-negative bounded decimal integer from a NUL-terminated string.
effect(mmap) fn wbp_parse_uint(base:int, p:int) -> int =
  let _s = buf_set_u64(base, 128, p) + buf_set_u64(base, 168, 0) in
  let r = iterate(wbp_uint_step, 16, 0, base) in
  (r == (0 - 2) ? buf_u64(base, 168) : (0 - 1)) + (_s & 0);

/// Compares one byte at offset j for substring matching in wbp_contains_step.
effect(mmap) fn wbp_match_at_step(acc:int, j:int, base:int) -> int =
  acc != 0 ? acc :
  let a = buf_u64(base, 128) in
  let b = buf_u64(base, 136) in
  buf_byte(a, j) != buf_byte(b, j) ? 1 : 0;

/// Tests whether needle matches haystack starting at offset i.
effect(mmap) fn wbp_contains_step(found:int, i:int, base:int) -> int =
  found != 0 ? 1 :
  let hlen = buf_u64(base, 176) in
  let nlen = buf_u64(base, 184) in
  i + nlen > hlen ? 0 :
  let hay = buf_u64(base, 144) in
  let ndl = buf_u64(base, 152) in
  let _s = buf_set_u64(base, 128, hay + i) + buf_set_u64(base, 136, ndl) in
  let mm = iterate(wbp_match_at_step, nlen, 0, base) in
  (mm == 0 ? 1 : 0) + (_s & 0);

/// Returns 1 if byte slice hay[0..hlen) contains byte slice ndl[0..nlen).
effect(mmap) fn wbp_buf_contains(base:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 || hlen < nlen ? 0 :
  let _s = buf_set_u64(base, 144, hay) + buf_set_u64(base, 152, ndl) +
           buf_set_u64(base, 176, hlen) + buf_set_u64(base, 184, nlen) in
  iterate(wbp_contains_step, hlen, 0, base) + (_s & 0);

/// Writes "--dry-run" literal into dst buffer.
effect(mmap) fn wbp_lit_dry_run(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 100) + buf_set_byte(dst, 3, 114) in
  let _b = buf_set_byte(dst, 4, 121) + buf_set_byte(dst, 5, 45) + buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 117) in
  let _c = buf_set_byte(dst, 8, 110) + buf_set_byte(dst, 9, 0) in
  9 + ((_a + _b + _c) & 0);

/// Writes "--dir" literal into dst buffer.
effect(mmap) fn wbp_lit_dir_flag(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 100) + buf_set_byte(dst, 3, 105) in
  let _b = buf_set_byte(dst, 4, 114) + buf_set_byte(dst, 5, 0) in
  5 + ((_a + _b) & 0);

/// Writes "--max" literal into dst buffer.
effect(mmap) fn wbp_lit_max_flag(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 109) + buf_set_byte(dst, 3, 97) in
  let _b = buf_set_byte(dst, 4, 120) + buf_set_byte(dst, 5, 0) in
  5 + ((_a + _b) & 0);

/// Writes default workspace-salvage directory path into dst buffer.
effect(mmap) fn wbp_lit_default_dir(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _b = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _c = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _d = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _e = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _f = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _g = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 119) in
  let _h = buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 114) + buf_set_byte(dst, 30, 107) + buf_set_byte(dst, 31, 115) in
  let _i = buf_set_byte(dst, 32, 112) + buf_set_byte(dst, 33, 97) + buf_set_byte(dst, 34, 99) + buf_set_byte(dst, 35, 101) in
  let _j = buf_set_byte(dst, 36, 45) + buf_set_byte(dst, 37, 115) + buf_set_byte(dst, 38, 97) + buf_set_byte(dst, 39, 108) in
  let _k = buf_set_byte(dst, 40, 118) + buf_set_byte(dst, 41, 97) + buf_set_byte(dst, 42, 103) + buf_set_byte(dst, 43, 101) in
  let _z = buf_set_byte(dst, 44, 0) in
  44 + ((_a + _b + _c + _d + _e + _f + _g + _h + _i + _j + _k + _z) & 0);

/// Writes "/metadata.json" suffix literal into dst buffer.
effect(mmap) fn wbp_lit_meta_suffix(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 109) + buf_set_byte(dst, 2, 101) + buf_set_byte(dst, 3, 116) in
  let _b = buf_set_byte(dst, 4, 97) + buf_set_byte(dst, 5, 100) + buf_set_byte(dst, 6, 97) + buf_set_byte(dst, 7, 116) in
  let _c = buf_set_byte(dst, 8, 97) + buf_set_byte(dst, 9, 46) + buf_set_byte(dst, 10, 106) + buf_set_byte(dst, 11, 115) in
  let _d = buf_set_byte(dst, 12, 111) + buf_set_byte(dst, 13, 110) + buf_set_byte(dst, 14, 0) in
  14 + ((_a + _b + _c + _d) & 0);

/// Writes "--workspace-branch-preflight" mode flag literal into dst buffer.
effect(mmap) fn wbp_lit_mode(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 45) + buf_set_byte(dst, 1, 45) + buf_set_byte(dst, 2, 119) + buf_set_byte(dst, 3, 111) in
  let _b = buf_set_byte(dst, 4, 114) + buf_set_byte(dst, 5, 107) + buf_set_byte(dst, 6, 115) + buf_set_byte(dst, 7, 112) in
  let _c = buf_set_byte(dst, 8, 97) + buf_set_byte(dst, 9, 99) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 45) in
  let _d = buf_set_byte(dst, 12, 98) + buf_set_byte(dst, 13, 114) + buf_set_byte(dst, 14, 97) + buf_set_byte(dst, 15, 110) in
  let _e = buf_set_byte(dst, 16, 99) + buf_set_byte(dst, 17, 104) + buf_set_byte(dst, 18, 45) + buf_set_byte(dst, 19, 112) in
  let _f = buf_set_byte(dst, 20, 114) + buf_set_byte(dst, 21, 101) + buf_set_byte(dst, 22, 102) + buf_set_byte(dst, 23, 108) in
  let _g = buf_set_byte(dst, 24, 105) + buf_set_byte(dst, 25, 103) + buf_set_byte(dst, 26, 104) + buf_set_byte(dst, 27, 116) in
  let _z = buf_set_byte(dst, 28, 0) in
  28 + ((_a + _b + _c + _d + _e + _f + _g + _z) & 0);

/// Writes nonexistent path literal for selftest O_NOFOLLOW check.
effect(mmap) fn wbp_lit_missing_path(dst:int) -> int =
  let _a = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 110) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 110) in
  let _b = buf_set_byte(dst, 4, 101) + buf_set_byte(dst, 5, 120) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 115) in
  let _c = buf_set_byte(dst, 8, 116) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 110) + buf_set_byte(dst, 11, 116) in
  let _d = buf_set_byte(dst, 12, 45) + buf_set_byte(dst, 13, 119) + buf_set_byte(dst, 14, 98) + buf_set_byte(dst, 15, 112) in
  let _e = buf_set_byte(dst, 16, 45) + buf_set_byte(dst, 17, 115) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 108) in
  let _f = buf_set_byte(dst, 20, 102) + buf_set_byte(dst, 21, 116) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 115) in
  let _g = buf_set_byte(dst, 24, 116) + buf_set_byte(dst, 25, 0) in
  25 + ((_a + _b + _c + _d + _e + _f + _g) & 0);

/// Checks exact NUL-terminated match against "--workspace-branch-preflight".
fn wbp_is_mode_arg(p:int) -> int =
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 &&
  buf_byte(p, 2) == 119 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 107 &&
  buf_byte(p, 6) == 115 && buf_byte(p, 7) == 112 && buf_byte(p, 8) == 97 && buf_byte(p, 9) == 99 &&
  buf_byte(p, 10) == 101 && buf_byte(p, 11) == 45 &&
  buf_byte(p, 12) == 98 && buf_byte(p, 13) == 114 && buf_byte(p, 14) == 97 && buf_byte(p, 15) == 110 &&
  buf_byte(p, 16) == 99 && buf_byte(p, 17) == 104 && buf_byte(p, 18) == 45 &&
  buf_byte(p, 19) == 112 && buf_byte(p, 20) == 114 && buf_byte(p, 21) == 101 && buf_byte(p, 22) == 102 &&
  buf_byte(p, 23) == 108 && buf_byte(p, 24) == 105 && buf_byte(p, 25) == 103 && buf_byte(p, 26) == 104 &&
  buf_byte(p, 27) == 116 && buf_byte(p, 28) == 0 ? 1 : 0;

/// Returns 1 if directory entry name is "." or "..".
effect(mmap) fn wbp_is_dot_or_dotdot(p:int) -> int =
  (buf_byte(p, 0) == 46 && buf_byte(p, 1) == 0) ? 1 :
  (buf_byte(p, 0) == 46 && buf_byte(p, 1) == 46 && buf_byte(p, 2) == 0) ? 1 : 0;

/// Returns 1 if a short branch name matches protected exact names or prefixes.
effect(mmap) fn wbp_is_protected_short(s:int, slen:int) -> int =
  (slen == 4 && buf_byte(s, 0) == 109 && buf_byte(s, 1) == 97 && buf_byte(s, 2) == 105 && buf_byte(s, 3) == 110) ? 1 :
  (slen == 6 && buf_byte(s, 0) == 109 && buf_byte(s, 1) == 97 && buf_byte(s, 2) == 115 && buf_byte(s, 3) == 116 && buf_byte(s, 4) == 101 && buf_byte(s, 5) == 114) ? 1 :
  (slen == 7 && buf_byte(s, 0) == 100 && buf_byte(s, 1) == 101 && buf_byte(s, 2) == 118 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 108 && buf_byte(s, 5) == 111 && buf_byte(s, 6) == 112) ? 1 :
  (slen == 3 && buf_byte(s, 0) == 100 && buf_byte(s, 1) == 101 && buf_byte(s, 2) == 118) ? 1 :
  (slen == 5 && buf_byte(s, 0) == 116 && buf_byte(s, 1) == 114 && buf_byte(s, 2) == 117 && buf_byte(s, 3) == 110 && buf_byte(s, 4) == 107) ? 1 :
  (slen == 4 && buf_byte(s, 0) == 112 && buf_byte(s, 1) == 114 && buf_byte(s, 2) == 111 && buf_byte(s, 3) == 100) ? 1 :
  (slen == 6 && buf_byte(s, 0) == 115 && buf_byte(s, 1) == 116 && buf_byte(s, 2) == 97 && buf_byte(s, 3) == 98 && buf_byte(s, 4) == 108 && buf_byte(s, 5) == 101) ? 1 :
  (slen == 7 && buf_byte(s, 0) == 115 && buf_byte(s, 1) == 116 && buf_byte(s, 2) == 97 && buf_byte(s, 3) == 103 && buf_byte(s, 4) == 105 && buf_byte(s, 5) == 110 && buf_byte(s, 6) == 103) ? 1 :
  (slen >= 8 && buf_byte(s, 0) == 114 && buf_byte(s, 1) == 101 && buf_byte(s, 2) == 108 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 97 && buf_byte(s, 5) == 115 && buf_byte(s, 6) == 101 && buf_byte(s, 7) == 47) ? 1 :
  (slen >= 7 && buf_byte(s, 0) == 104 && buf_byte(s, 1) == 111 && buf_byte(s, 2) == 116 && buf_byte(s, 3) == 102 && buf_byte(s, 4) == 105 && buf_byte(s, 5) == 120 && buf_byte(s, 6) == 47) ? 1 :
  (slen >= 8 && buf_byte(s, 0) == 115 && buf_byte(s, 1) == 117 && buf_byte(s, 2) == 112 && buf_byte(s, 3) == 112 && buf_byte(s, 4) == 111 && buf_byte(s, 5) == 114 && buf_byte(s, 6) == 116 && buf_byte(s, 7) == 47) ? 1 :
  (slen >= 4 && buf_byte(s, 0) == 108 && buf_byte(s, 1) == 116 && buf_byte(s, 2) == 115 && buf_byte(s, 3) == 47) ? 1 : 0;

/// Checks metadata JSON buffer contains branch_ref, head, and git_common_dir keys.
effect(mmap) fn wbp_meta_has_required(base:int, buf:int, blen:int, scr:int) -> int =
  let _r1 = buf_set_byte(scr, 0, 34) + buf_set_byte(scr, 1, 98) + buf_set_byte(scr, 2, 114) + buf_set_byte(scr, 3, 97) +
            buf_set_byte(scr, 4, 110) + buf_set_byte(scr, 5, 99) + buf_set_byte(scr, 6, 104) + buf_set_byte(scr, 7, 95) +
            buf_set_byte(scr, 8, 114) + buf_set_byte(scr, 9, 101) + buf_set_byte(scr, 10, 102) + buf_set_byte(scr, 11, 34) in
  let h1 = wbp_buf_contains(base, buf, blen, scr, 12) in
  let _r2 = buf_set_byte(scr, 0, 34) + buf_set_byte(scr, 1, 104) + buf_set_byte(scr, 2, 101) + buf_set_byte(scr, 3, 97) +
            buf_set_byte(scr, 4, 100) + buf_set_byte(scr, 5, 34) in
  let h2 = wbp_buf_contains(base, buf, blen, scr, 6) in
  let _r3 = buf_set_byte(scr, 0, 34) + buf_set_byte(scr, 1, 103) + buf_set_byte(scr, 2, 105) + buf_set_byte(scr, 3, 116) +
            buf_set_byte(scr, 4, 95) + buf_set_byte(scr, 5, 99) + buf_set_byte(scr, 6, 111) + buf_set_byte(scr, 7, 109) +
            buf_set_byte(scr, 8, 109) + buf_set_byte(scr, 9, 111) + buf_set_byte(scr, 10, 110) + buf_set_byte(scr, 11, 95) +
            buf_set_byte(scr, 12, 100) + buf_set_byte(scr, 13, 105) + buf_set_byte(scr, 14, 114) + buf_set_byte(scr, 15, 34) in
  let h3 = wbp_buf_contains(base, buf, blen, scr, 16) in
  ((h1 == 1 && h2 == 1 && h3 == 1) ? 1 : 0) + ((_r1 + _r2 + _r3) & 0);

/// Joins salvage directory, entry name, and "/metadata.json" with bounds checks.
effect(mmap) fn wbp_join_meta(base:int, dst:int, dir_p:int, dlen:int, ent_p:int, scr:int) -> int =
  let elen = wbp_cstr_len(ent_p) in
  let slen = wbp_lit_meta_suffix(scr) in
  (dlen <= 0 || elen <= 0 || dlen + 1 + elen + slen >= 1020) ? (0 - 1) :
  let _d = wbp_copy_cstr(base, dst, dir_p, 511) in
  let _s = buf_set_byte(dst, dlen, 47) in
  let _e = wbp_copy_cstr(base, dst + dlen + 1, ent_p, 511 - dlen) in
  let _m = wbp_copy_cstr(base, dst + dlen + 1 + elen, scr, slen + 1) in
  (dlen + 1 + elen + slen) + ((_d + _s + _e + _m) & 0);

/// Parses one CLI argument for --workspace-branch-preflight fail-closed.
effect(mmap) fn wbp_parse_arg_step(acc:int, i:int, base:int) -> int =
  let argc = buf_u64(base, 0) in
  let idx = i + 2 in
  idx >= argc ? acc :
  buf_u64(base, 8) == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let p = cli_argv_ptr(idx) in
  let fl = base + 16384 in
  let _l1 = wbp_lit_dry_run(fl) in
  wbp_cstr_eq(base, p, fl) == 1 ? (let _w = buf_set_u64(base, 104, 1) in acc + ((_l1 + _w) & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + ((_l1 + _w) & 0)) :
  let _l2 = wbp_lit_dir_flag(fl) in
  wbp_cstr_eq(base, p, fl) == 1 ? (
    (buf_u64(base, 88) == 1 || idx + 1 >= argc) ? (let _e = buf_set_u64(base, 16, 64) in acc + ((_l2 + _e) & 0)) :
    let val = cli_argv_ptr(idx + 1) in
    let nlen = wbp_copy_cstr(base, base + 1024, val, 511) in
    nlen <= 0 ? (let _e = buf_set_u64(base, 16, 64) in acc + ((_l2 + _e) & 0)) :
    let _w = buf_set_u64(base, 40, nlen) + buf_set_u64(base, 88, 1) + buf_set_u64(base, 8, 1) in
    acc + ((_l2 + _w) & 0)
  ) :
  let _l3 = wbp_lit_max_flag(fl) in
  wbp_cstr_eq(base, p, fl) == 1 ? (
    (buf_u64(base, 96) == 1 || idx + 1 >= argc) ? (let _e = buf_set_u64(base, 16, 64) in acc + ((_l3 + _e) & 0)) :
    let mv = wbp_parse_uint(base, cli_argv_ptr(idx + 1)) in
    (mv < 1 || mv > 256) ? (let _e = buf_set_u64(base, 16, 64) in acc + ((_l3 + _e) & 0)) :
    let _w = buf_set_u64(base, 32, mv) + buf_set_u64(base, 96, 1) + buf_set_u64(base, 8, 1) in
    acc + ((_l3 + _w) & 0)
  ) :
  let _e = buf_set_u64(base, 16, 64) in
  acc + ((_l1 + _l2 + _l3 + _e) & 0);

/// Opens and validates one salvage entry metadata.json with O_NOFOLLOW.
effect(openat, read, close, mmap) fn wbp_eval_meta(base:int, ent_p:int) -> int =
  let dlen = buf_u64(base, 40) in
  let mp = base + 2048 in
  let scr = base + 16384 in
  let mlen = wbp_join_meta(base, mp, base + 1024, dlen, ent_p, scr) in
  mlen < 0 ? 0 :
  let mfd = sys_openat(0 - 100, mp, 655360, 0) in
  mfd < 0 ? 0 :
  let ev = buf_u64(base, 64) in
  let mx = buf_u64(base, 32) in
  let nr = sys_read(mfd, base + 12288, 4095) in
  let cl = sys_close(mfd) in
  nr < 0 ? (let _w = buf_set_u64(base, 72, buf_u64(base, 72) + 1) in (_w + cl) & 0) :
  let _z = buf_set_byte(base + 12288, nr, 0) in
  let ok = wbp_meta_has_required(base, base + 12288, nr, scr) in
  let _w1 = ev < mx ? buf_set_u64(base, 64, ev + 1) : 0 in
  let _w2 = ok == 1 ? buf_set_u64(base, 80, buf_u64(base, 80) + 1) : buf_set_u64(base, 72, buf_u64(base, 72) + 1) in
  (_z + cl + _w1 + _w2) & 0;

/// Processes one getdents64 record, skipping non-directories and dot entries.
effect(openat, read, close, mmap) fn wbp_dirent_step(off:int, i:int, base:int) -> int =
  let n = buf_u64(base, 112) in
  off >= n ? n :
  let rec = base + 4096 + off in
  let reclen = buf_byte(rec, 16) + buf_byte(rec, 17) * 256 in
  reclen <= 0 ? n :
  let dtype = buf_byte(rec, 18) in
  let name = rec + 19 in
  let _s = (dtype == 4 && wbp_is_dot_or_dotdot(name) == 0) ? (
    let _c = buf_set_u64(base, 56, buf_u64(base, 56) + 1) in
    let _e = wbp_eval_meta(base, name) in
    (_c + _e) & 0
  ) : 0 in
  (off + reclen) + (_s & 0);

/// Reads one chunk of salvage directory entries via getdents64.
effect(openat, read, getdents64, close, mmap) fn wbp_read_dir_step(done:int, i:int, base:int) -> int =
  done != 0 ? 1 :
  let fd = buf_u64(base, 48) in
  let n = sys_getdents64(fd, base + 4096, 8192) in
  n <= 0 ? 1 :
  let _wn = buf_set_u64(base, 112, n) in
  let _l = iterate(wbp_dirent_step, 512, 0, base) in
  0 + ((_wn + _l) & 0);

/// Runs 6 built-in unit checks for --workspace-branch-preflight.
effect(openat, write, mmap) fn wbp_selftest(base:int) -> int =
  let scr = base + 16384 in
  let _m = wbp_lit_mode(scr) in
  let t1a = wbp_is_mode_arg(scr) in
  let _m2 = buf_set_byte(scr, 28, 120) + buf_set_byte(scr, 29, 0) in
  let t1b = wbp_is_mode_arg(scr) == 0 ? 1 : 0 in
  let t1 = (t1a == 1 && t1b == 1) ? 1 : 0 in
  let _f1 = wbp_lit_dry_run(scr) in
  let _f2 = wbp_lit_dry_run(scr + 32) in
  let _f3 = wbp_lit_dir_flag(scr + 64) in
  let t2 = (wbp_cstr_eq(base, scr, scr + 32) == 1 && wbp_cstr_eq(base, scr, scr + 64) == 0) ? 1 : 0 in
  let _p1 = buf_set_byte(scr, 0, 109) + buf_set_byte(scr, 1, 97) + buf_set_byte(scr, 2, 105) + buf_set_byte(scr, 3, 110) in
  let _p2 = buf_set_byte(scr, 8, 97) + buf_set_byte(scr, 9, 103) + buf_set_byte(scr, 10, 101) + buf_set_byte(scr, 11, 110) + buf_set_byte(scr, 12, 116) + buf_set_byte(scr, 13, 47) + buf_set_byte(scr, 14, 120) in
  let _p3 = buf_set_byte(scr, 16, 114) + buf_set_byte(scr, 17, 101) + buf_set_byte(scr, 18, 108) + buf_set_byte(scr, 19, 101) + buf_set_byte(scr, 20, 97) + buf_set_byte(scr, 21, 115) + buf_set_byte(scr, 22, 101) + buf_set_byte(scr, 23, 47) + buf_set_byte(scr, 24, 118) in
  let t3 = (wbp_is_protected_short(scr, 4) == 1 && wbp_is_protected_short(scr + 8, 7) == 0 && wbp_is_protected_short(scr + 16, 9) == 1) ? 1 : 0 in
  let _u1 = buf_set_byte(scr, 0, 50) + buf_set_byte(scr, 1, 53) + buf_set_byte(scr, 2, 54) + buf_set_byte(scr, 3, 0) in
  let _u2 = buf_set_byte(scr, 8, 50) + buf_set_byte(scr, 9, 120) + buf_set_byte(scr, 10, 0) in
  let t4 = (wbp_parse_uint(base, scr) == 256 && wbp_parse_uint(base, scr + 8) < 0) ? 1 : 0 in
  let _j1 = buf_set_byte(scr, 0, 47) + buf_set_byte(scr, 1, 97) + buf_set_byte(scr, 2, 0) in
  let _j2 = buf_set_byte(scr, 8, 98) + buf_set_byte(scr, 9, 0) in
  let jlen = wbp_join_meta(base, scr + 128, scr, 2, scr + 8, scr + 64) in
  let t5 = jlen == 18 ? 1 : 0 in
  let _mp = wbp_lit_missing_path(scr) in
  let r6 = sys_openat(0 - 100, scr, 720896, 0) in
  let t6 = r6 < 0 ? 1 : 0 in
  let _s = (_m + _m2 + _f1 + _f2 + _f3 + _p1 + _p2 + _p3 + _u1 + _u2 + _j1 + _j2 + _mp) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1 && t5 == 1 && t6 == 1) ? (
    let w = sys_write(1, "WORKSPACE_BRANCH_PREFLIGHT_SELFTEST=PASS 6/6\n", 45) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "WORKSPACE_BRANCH_PREFLIGHT_SELFTEST=FAIL\n", 41) in
    1 + (_s + (w & 0))
  );

/// Entry point for read-only zero-libc --workspace-branch-preflight mode.
effect(openat, read, getdents64, close, write, mmap) fn wbp_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(32768) in
  base < 0 ? 75 :
  let dlen0 = wbp_lit_default_dir(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 256) + buf_set_u64(base, 40, dlen0) + buf_set_u64(base, 48, 0) + buf_set_u64(base, 56, 0) in
  let _i2 = buf_set_u64(base, 64, 0) + buf_set_u64(base, 72, 0) + buf_set_u64(base, 80, 0) + buf_set_u64(base, 88, 0) in
  let _i3 = buf_set_u64(base, 96, 0) + buf_set_u64(base, 104, 1) in
  let _pa = argc > 2 ? iterate(wbp_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_i0 + _i1 + _i2 + _i3 + _pa) & 0 in
  (buf_u64(base, 16) != 0 || buf_u64(base, 8) != 0) ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (wbp_selftest(base) + _is) :
  let fd = sys_openat(0 - 100, base + 1024, 720896, 0) in
  fd < 0 ? (64 + _is) :
  let _wf = buf_set_u64(base, 48, fd) in
  let _rd = iterate(wbp_read_dir_step, 64, 0, base) in
  let cl = sys_close(fd) in
  let sdirs = buf_u64(base, 56) in
  let evals = buf_u64(base, 64) in
  let inv = buf_u64(base, 72) in
  let cands = buf_u64(base, 80) in
  let mx = buf_u64(base, 32) in
  let dlen = buf_u64(base, 40) in
  let w0 = sys_write(1, "WORKSPACE_BRANCH_PREFLIGHT decision=ok salvage_present=1 dir=", 61) in
  let w1 = sys_write(1, base + 1024, dlen) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 32, 115, 97, 108) in
  let o1 = w24_rob_ob_put4(o0, 118, 97, 103, 101) in
  let o2 = w24_rob_ob_put4(o1, 95, 100, 105, 114) in
  let o3 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o2, 115), 61), sdirs) in
  let o4 = w24_rob_ob_put4(o3, 32, 101, 118, 97) in
  let o5 = w24_rob_ob_put4(o4, 108, 117, 97, 116) in
  let o6 = w24_rob_ob_put4(o5, 101, 100, 95, 115) in
  let o7 = w24_rob_ob_put4(o6, 97, 108, 118, 97) in
  let o8 = w24_rob_ob_put_int(w24_rob_ob_put4(o7, 103, 101, 115, 61), evals) in
  let o9 = w24_rob_ob_put4(o8, 32, 99, 97, 110) in
  let o10 = w24_rob_ob_put4(o9, 100, 105, 100, 97) in
  let o11 = w24_rob_ob_put4(o10, 116, 101, 115, 61) in
  let o12 = w24_rob_ob_put_int(o11, cands) in
  let o13 = w24_rob_ob_put4(o12, 32, 109, 97, 120) in
  let o14 = w24_rob_ob_put_int(w24_rob_ob_put(o13, 61), mx) in
  let o15 = w24_rob_ob_put4(o14, 32, 105, 110, 118) in
  let o16 = w24_rob_ob_put4(o15, 97, 108, 105, 100) in
  let o17 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o16, 95), 109), 61), inv), 10) in
  let fl = w24_rob_ob_flush(o17) in
  0 + (_is + ((_wf + _rd + cl + w0 + w1 + fl) & 0));


// ============================================================
// --myvpn-staging-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-myvpn-pending-staging.service
// (myvpn-pending-staging-gc.py). Uses its own 64 KiB mmap page.
// Counts regular files in staging-dir and dirs in batches-dir.
// ============================================================

/// Match exact "\0"-terminated "--myvpn-staging-audit".
fn msa_is_mode_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 121 &&
  ub(p, 4) == 118 && ub(p, 5) == 112 && ub(p, 6) == 110 && ub(p, 7) == 45 &&
  ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 97 && ub(p, 11) == 103 &&
  ub(p, 12) == 105 && ub(p, 13) == 110 && ub(p, 14) == 103 && ub(p, 15) == 45 &&
  ub(p, 16) == 97 && ub(p, 17) == 117 && ub(p, 18) == 100 && ub(p, 19) == 105 &&
  ub(p, 20) == 116 && ub(p, 21) == 0 ? 1 : 0;

/// Match exact "\0"-terminated "--staging-dir".
fn msa_is_staging_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 116 &&
  ub(p, 4) == 97 && ub(p, 5) == 103 && ub(p, 6) == 105 && ub(p, 7) == 110 &&
  ub(p, 8) == 103 && ub(p, 9) == 45 && ub(p, 10) == 100 && ub(p, 11) == 105 &&
  ub(p, 12) == 114 && ub(p, 13) == 0 ? 1 : 0;

/// Match exact "\0"-terminated "--batches-dir".
fn msa_is_batches_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 98 && ub(p, 3) == 97 &&
  ub(p, 4) == 116 && ub(p, 5) == 99 && ub(p, 6) == 104 && ub(p, 7) == 101 &&
  ub(p, 8) == 115 && ub(p, 9) == 45 && ub(p, 10) == 100 && ub(p, 11) == 105 &&
  ub(p, 12) == 114 && ub(p, 13) == 0 ? 1 : 0;

/// Write default "/var/lib/server-storage-gc/recovery/staging\0" (43 bytes).
effect(mmap) fn msa_put_default_staging(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 114) in
  let _7 = buf_set_byte(dst, 28, 101) + buf_set_byte(dst, 29, 99) + buf_set_byte(dst, 30, 111) + buf_set_byte(dst, 31, 118) in
  let _8 = buf_set_byte(dst, 32, 101) + buf_set_byte(dst, 33, 114) + buf_set_byte(dst, 34, 121) + buf_set_byte(dst, 35, 47) in
  let _9 = buf_set_byte(dst, 36, 115) + buf_set_byte(dst, 37, 116) + buf_set_byte(dst, 38, 97) + buf_set_byte(dst, 39, 103) in
  let _a = buf_set_byte(dst, 40, 105) + buf_set_byte(dst, 41, 110) + buf_set_byte(dst, 42, 103) + buf_set_byte(dst, 43, 0) in
  43 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0);

/// Write default "/root/.server-storage-gc-recovery-batches\0" (41 bytes).
effect(mmap) fn msa_put_default_batches(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 114) + buf_set_byte(dst, 2, 111) + buf_set_byte(dst, 3, 111) in
  let _1 = buf_set_byte(dst, 4, 116) + buf_set_byte(dst, 5, 47) + buf_set_byte(dst, 6, 46) + buf_set_byte(dst, 7, 115) in
  let _2 = buf_set_byte(dst, 8, 101) + buf_set_byte(dst, 9, 114) + buf_set_byte(dst, 10, 118) + buf_set_byte(dst, 11, 101) in
  let _3 = buf_set_byte(dst, 12, 114) + buf_set_byte(dst, 13, 45) + buf_set_byte(dst, 14, 115) + buf_set_byte(dst, 15, 116) in
  let _4 = buf_set_byte(dst, 16, 111) + buf_set_byte(dst, 17, 114) + buf_set_byte(dst, 18, 97) + buf_set_byte(dst, 19, 103) in
  let _5 = buf_set_byte(dst, 20, 101) + buf_set_byte(dst, 21, 45) + buf_set_byte(dst, 22, 103) + buf_set_byte(dst, 23, 99) in
  let _6 = buf_set_byte(dst, 24, 45) + buf_set_byte(dst, 25, 114) + buf_set_byte(dst, 26, 101) + buf_set_byte(dst, 27, 99) in
  let _7 = buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 118) + buf_set_byte(dst, 30, 101) + buf_set_byte(dst, 31, 114) in
  let _8 = buf_set_byte(dst, 32, 121) + buf_set_byte(dst, 33, 45) + buf_set_byte(dst, 34, 98) + buf_set_byte(dst, 35, 97) in
  let _9 = buf_set_byte(dst, 36, 116) + buf_set_byte(dst, 37, 99) + buf_set_byte(dst, 38, 104) + buf_set_byte(dst, 39, 101) in
  let _a = buf_set_byte(dst, 40, 115) + buf_set_byte(dst, 41, 0) in
  41 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0);

// Own 64 KiB mmap layout (never overlaps st regions):
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run,
//   40: count, 48: fd, 56: nread, 64: want_ifmt, 72: cur_dir_off, 80: cur_dir_len,
//   88: st_len, 96: ba_len
//   staging_path = base + 1024  (1024 B)
//   batches_path = base + 2048  (1024 B)
//   child_path   = base + 3072  (2048 B)
//   lbuf         = base + 5120  (256 B)
//   sc           = base + 5376  (256 B)
//   dbuf         = base + 8192  (32768 B)
effect(mmap) fn msa_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  msa_is_staging_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 5376) in
    let _wl = buf_set_u64(base, 88, dlen) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _wl + _w) & 0)
  ) :
  msa_is_batches_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 5376) in
    let _wl = buf_set_u64(base, 96, dlen) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _wl + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(lstat, mmap) fn msa_check_unknown(base:int, np:int, nl:int, want_ifmt:int) -> int =
  let dptr = base + buf_u64(base, 72) in
  let dlen = buf_u64(base, 80) in
  let _cd = sogc_copy_cstr(base + 3072, dptr, dlen, base + 5376) in
  let need_slash = (dlen > 0 && ub(base + 3072, dlen - 1) != 47) ? 1 : 0 in
  let _ws = need_slash == 1 ? buf_set_byte(base + 3072, dlen, 47) : 0 in
  let pos = dlen + need_slash in
  let _cn = sogc_copy_cstr(base + 3072 + pos, np, nl, base + 5376) in
  let _ls = sys_lstat(base + 3072, base + 5120) in
  let mode = ub(base + 5120, 24) + (ub(base + 5120, 25) * 256) in
  (_ls == 0 && (mode & 61440) == want_ifmt) ? (1 + ((_cd + _ws + _cn) & 0)) : (0 + ((_cd + _ws + _cn) & 0));

effect(lstat, mmap) fn msa_dirent_step(off:int, i:int, base:int) -> int =
  let nread = buf_u64(base, 56) in
  off >= nread ? nread :
  let dbuf = base + 8192 in
  let reclen = ub(dbuf, off + 16) + (ub(dbuf, off + 17) * 256) in
  reclen <= 0 ? nread :
  let dtype = ub(dbuf, off + 18) in
  let np = dbuf + off + 19 in
  let nl = bslice_cstr_len(np, 256) in
  let want_ifmt = buf_u64(base, 64) in
  let want_dt = want_ifmt == 32768 ? 8 : 4 in
  let ok = (nl > 0 && gba_is_dot(np, nl) == 0) ?
           (dtype == want_dt ? 1 : (dtype == 0 ? msa_check_unknown(base, np, nl, want_ifmt) : 0)) : 0 in
  let _u = ok == 1 ? buf_set_u64(base, 40, buf_u64(base, 40) + 1) : 0 in
  off + reclen + (_u & 0);

effect(getdents64, lstat, mmap) fn msa_read_dir_step(done:int, i:int, base:int) -> int =
  done != 0 ? done :
  let fd = buf_u64(base, 48) in
  let dbuf = base + 8192 in
  let nread = sys_getdents64(fd, dbuf, 32768) in
  nread <= 0 ? 1 :
  let _w = buf_set_u64(base, 56, nread) in
  let _l = iterate(msa_dirent_step, 1024, 0, base) in
  0 + ((_w + _l) & 0);

effect(openat, getdents64, lstat, close, mmap) fn msa_count_dir(base:int, dir_off:int, dir_len:int, want_ifmt:int) -> int =
  let fd = sys_openat(0 - 100, base + dir_off, 589824, 0) in
  fd < 0 ? (0 - 1) :
  let _w0 = buf_set_u64(base, 40, 0) + buf_set_u64(base, 48, fd) + buf_set_u64(base, 56, 0) in
  let _w1 = buf_set_u64(base, 64, want_ifmt) + buf_set_u64(base, 72, dir_off) + buf_set_u64(base, 80, dir_len) in
  let _rd = iterate(msa_read_dir_step, 512, 0, base) in
  let _cl = sys_close(fd) in
  buf_u64(base, 40) + ((_w0 + _w1 + _rd + _cl) & 0);

effect(write, mmap) fn msa_selftest(base:int) -> int =
  let b1 = base + 5376 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 121) +
           buf_set_byte(b1, 4, 118) + buf_set_byte(b1, 5, 112) + buf_set_byte(b1, 6, 110) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 115) + buf_set_byte(b1, 9, 116) + buf_set_byte(b1, 10, 97) + buf_set_byte(b1, 11, 103) +
           buf_set_byte(b1, 12, 105) + buf_set_byte(b1, 13, 110) + buf_set_byte(b1, 14, 103) + buf_set_byte(b1, 15, 45) +
           buf_set_byte(b1, 16, 97) + buf_set_byte(b1, 17, 117) + buf_set_byte(b1, 18, 100) + buf_set_byte(b1, 19, 105) +
           buf_set_byte(b1, 20, 116) + buf_set_byte(b1, 21, 0) in
  let t1 = msa_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 103) + buf_set_byte(b1, 6, 105) + buf_set_byte(b1, 7, 110) +
           buf_set_byte(b1, 8, 103) + buf_set_byte(b1, 9, 45) + buf_set_byte(b1, 10, 100) + buf_set_byte(b1, 11, 105) +
           buf_set_byte(b1, 12, 114) + buf_set_byte(b1, 13, 0) in
  let t2 = msa_is_staging_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 98) + buf_set_byte(b1, 3, 97) +
           buf_set_byte(b1, 4, 116) + buf_set_byte(b1, 5, 99) + buf_set_byte(b1, 6, 104) + buf_set_byte(b1, 7, 101) +
           buf_set_byte(b1, 8, 115) + buf_set_byte(b1, 9, 45) + buf_set_byte(b1, 10, 100) + buf_set_byte(b1, 11, 105) +
           buf_set_byte(b1, 12, 114) + buf_set_byte(b1, 13, 0) in
  let t3 = msa_is_batches_arg(b1) in
  let _3 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 98) + buf_set_byte(b1, 3, 0) in
  let t4 = msa_is_batches_arg(b1) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "MYVPN_STAGING_AUDIT_SELFTEST=PASS 4/4\n", 38) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "MYVPN_STAGING_AUDIT_SELFTEST=FAIL\n", 34) in
    1 + (_s + (w & 0))
  );

effect(openat, getdents64, lstat, close, write, mmap) fn msa_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(65536) in
  base < 0 ? 64 :
  let sl0 = msa_put_default_staging(base + 1024) in
  let bl0 = msa_put_default_batches(base + 2048) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) + buf_set_u64(base, 88, sl0) + buf_set_u64(base, 96, bl0) in
  let _pa = argc > 2 ? iterate(msa_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (msa_selftest(base) + _is) :
  let s_cnt = msa_count_dir(base, 1024, buf_u64(base, 88), 32768) in
  s_cnt < 0 ? (64 + _is) :
  let b_cnt = msa_count_dir(base, 2048, buf_u64(base, 96), 16384) in
  b_cnt < 0 ? (64 + _is) :
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 77, 89, 86, 80) in
  let o1 = w24_rob_ob_put4(o0, 78, 95, 83, 84) in
  let o2 = w24_rob_ob_put4(o1, 65, 71, 73, 78) in
  let o3 = w24_rob_ob_put4(o2, 71, 95, 65, 85) in
  let o4 = w24_rob_ob_put4(o3, 68, 73, 84, 32) in
  let o5 = w24_rob_ob_put4(o4, 115, 116, 97, 103) in
  let o6 = w24_rob_ob_put4(o5, 105, 110, 103, 95) in
  let o7 = w24_rob_ob_put4(o6, 102, 105, 108, 101) in
  let o8 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o7, 115), 61), s_cnt) in
  let o9 = w24_rob_ob_put4(o8, 32, 98, 97, 116) in
  let oa = w24_rob_ob_put4(o9, 99, 104, 101, 115) in
  let ob = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(oa, 61), b_cnt), 10) in
  let fl = w24_rob_ob_flush(ob) in
  0 + (_is + (fl & 0));


// ============================================================
// --recovery-orphan-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-recovery-orphan.service (recovery-orphan-gc.py).
// Uses its own 64 KiB mmap page (never overlaps st regions).
// Counts capsule dirs and validates recovery-orphan-gc.json (O_NOFOLLOW).
// ============================================================

/// Match exact "\0"-terminated "--recovery-orphan-audit".
fn roa_is_mode_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 114 && ub(p, 3) == 101 &&
  ub(p, 4) == 99 && ub(p, 5) == 111 && ub(p, 6) == 118 && ub(p, 7) == 101 &&
  ub(p, 8) == 114 && ub(p, 9) == 121 && ub(p, 10) == 45 && ub(p, 11) == 111 &&
  ub(p, 12) == 114 && ub(p, 13) == 112 && ub(p, 14) == 104 && ub(p, 15) == 97 &&
  ub(p, 16) == 110 && ub(p, 17) == 45 && ub(p, 18) == 97 && ub(p, 19) == 117 &&
  ub(p, 20) == 100 && ub(p, 21) == 105 && ub(p, 22) == 116 && ub(p, 23) == 0 ? 1 : 0;

/// Match exact "\0"-terminated "--state-file".
fn roa_is_state_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 116 &&
  ub(p, 4) == 97 && ub(p, 5) == 116 && ub(p, 6) == 101 && ub(p, 7) == 45 &&
  ub(p, 8) == 102 && ub(p, 9) == 105 && ub(p, 10) == 108 && ub(p, 11) == 101 &&
  ub(p, 12) == 0 ? 1 : 0;

/// Write default "/var/lib/server-storage-gc/recovery-orphan-gc.json\0" (50 bytes).
effect(mmap) fn roa_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 114) in
  let _7 = buf_set_byte(dst, 28, 101) + buf_set_byte(dst, 29, 99) + buf_set_byte(dst, 30, 111) + buf_set_byte(dst, 31, 118) in
  let _8 = buf_set_byte(dst, 32, 101) + buf_set_byte(dst, 33, 114) + buf_set_byte(dst, 34, 121) + buf_set_byte(dst, 35, 45) in
  let _9 = buf_set_byte(dst, 36, 111) + buf_set_byte(dst, 37, 114) + buf_set_byte(dst, 38, 112) + buf_set_byte(dst, 39, 104) in
  let _a = buf_set_byte(dst, 40, 97) + buf_set_byte(dst, 41, 110) + buf_set_byte(dst, 42, 45) + buf_set_byte(dst, 43, 103) in
  let _b = buf_set_byte(dst, 44, 99) + buf_set_byte(dst, 45, 46) + buf_set_byte(dst, 46, 106) + buf_set_byte(dst, 47, 115) in
  let _c = buf_set_byte(dst, 48, 111) + buf_set_byte(dst, 49, 110) + buf_set_byte(dst, 50, 0) in
  50 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c) & 0);

// Own 64 KiB mmap layout (never overlaps st regions):
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run,
//   40: count, 48: fd, 56: nread, 64: want_ifmt, 72: cur_dir_off, 80: cur_dir_len,
//   88: caps_len, 96: state_len
//   caps_path  = base + 1024  (1024 B)
//   state_path = base + 2048  (1024 B)
//   child_path = base + 3072  (2048 B)
//   lbuf       = base + 5120  (256 B)
//   sc         = base + 5376  (256 B)
//   dbuf       = base + 8192  (32768 B)
//   sbuf       = base + 40960 (16384 B)
effect(mmap) fn roa_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  wpa_is_caps_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 5376) in
    let _wl = buf_set_u64(base, 88, dlen) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _wl + _w) & 0)
  ) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 5376) in
    let _wl = buf_set_u64(base, 96, dlen) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _wl + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(write, mmap) fn roa_selftest(base:int) -> int =
  let b1 = base + 5376 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 114) + buf_set_byte(b1, 3, 101) +
           buf_set_byte(b1, 4, 99) + buf_set_byte(b1, 5, 111) + buf_set_byte(b1, 6, 118) + buf_set_byte(b1, 7, 101) +
           buf_set_byte(b1, 8, 114) + buf_set_byte(b1, 9, 121) + buf_set_byte(b1, 10, 45) + buf_set_byte(b1, 11, 111) +
           buf_set_byte(b1, 12, 114) + buf_set_byte(b1, 13, 112) + buf_set_byte(b1, 14, 104) + buf_set_byte(b1, 15, 97) +
           buf_set_byte(b1, 16, 110) + buf_set_byte(b1, 17, 45) + buf_set_byte(b1, 18, 97) + buf_set_byte(b1, 19, 117) +
           buf_set_byte(b1, 20, 100) + buf_set_byte(b1, 21, 105) + buf_set_byte(b1, 22, 116) + buf_set_byte(b1, 23, 0) in
  let t1 = roa_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t2 = roa_is_state_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) in
  let _3 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 120) + buf_set_byte(b1, 3, 0) in
  let t4 = roa_is_state_arg(b1) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "RECOVERY_ORPHAN_AUDIT_SELFTEST=PASS 4/4\n", 40) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "RECOVERY_ORPHAN_AUDIT_SELFTEST=FAIL\n", 36) in
    1 + (_s + (w & 0))
  );

effect(openat, read, getdents64, lstat, close, write, mmap) fn roa_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(65536) in
  base < 0 ? 64 :
  let cl0 = wpa_put_default_caps(base + 1024) in
  let sl0 = roa_put_default_state(base + 2048) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) + buf_set_u64(base, 88, cl0) + buf_set_u64(base, 96, sl0) in
  let _pa = argc > 2 ? iterate(roa_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (roa_selftest(base) + _is) :
  let c_cnt = msa_count_dir(base, 1024, buf_u64(base, 88), 16384) in
  c_cnt < 0 ? (64 + _is) :
  let sfd = sys_openat(0 - 100, base + 2048, 131072, 0) in
  sfd < 0 ? (64 + _is) :
  let sbytes = sys_read(sfd, base + 40960, 16384) in
  let _scl = sys_close(sfd) in
  sbytes < 0 ? (64 + _is + (_scl & 0)) :
  let sok = wpa_is_json_obj(base + 40960, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 82, 69, 67, 79) in
  let o1 = w24_rob_ob_put4(o0, 86, 69, 82, 89) in
  let o2 = w24_rob_ob_put4(o1, 95, 79, 82, 80) in
  let o3 = w24_rob_ob_put4(o2, 72, 65, 78, 95) in
  let o4 = w24_rob_ob_put4(o3, 65, 85, 68, 73) in
  let o5 = w24_rob_ob_put4(o4, 84, 32, 99, 97) in
  let o6 = w24_rob_ob_put4(o5, 112, 115, 117, 108) in
  let o7 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o6, 101), 115), 61), c_cnt) in
  let o8 = w24_rob_ob_put4(o7, 32, 115, 116, 97) in
  let o9 = w24_rob_ob_put4(o8, 116, 101, 95, 111) in
  let oa = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o9, 107), 61), sok) in
  let ob = w24_rob_ob_put4(oa, 32, 115, 116, 97) in
  let oc = w24_rob_ob_put4(ob, 116, 101, 95, 98) in
  let od = w24_rob_ob_put4(oc, 121, 116, 101, 115) in
  let oe = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(od, 61), sbytes), 10) in
  let fl = w24_rob_ob_flush(oe) in
  0 + (_is + ((_scl + fl) & 0));


// ============================================================
// --io-cache-tuner-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-io-cache-tuner.service (io-cache-tuner.py,
// 2,880x/day). Uses its own 64 KiB mmap page.
// Reads /proc/sys/vm/vfs_cache_pressure and validates
// /var/lib/server-storage-gc/io-cache-tuner.json (O_NOFOLLOW).
// ============================================================

/// Match exact "\0"-terminated "--io-cache-tuner-audit".
fn ict_is_mode_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 105 && ub(p, 3) == 111 &&
  ub(p, 4) == 45 && ub(p, 5) == 99 && ub(p, 6) == 97 && ub(p, 7) == 99 &&
  ub(p, 8) == 104 && ub(p, 9) == 101 && ub(p, 10) == 45 && ub(p, 11) == 116 &&
  ub(p, 12) == 117 && ub(p, 13) == 110 && ub(p, 14) == 101 && ub(p, 15) == 114 &&
  ub(p, 16) == 45 && ub(p, 17) == 97 && ub(p, 18) == 117 && ub(p, 19) == 100 &&
  ub(p, 20) == 105 && ub(p, 21) == 116 && ub(p, 22) == 0 ? 1 : 0;

/// Match exact "\0"-terminated "--vfs-file".
fn ict_is_vfs_arg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 118 && ub(p, 3) == 102 &&
  ub(p, 4) == 115 && ub(p, 5) == 45 && ub(p, 6) == 102 && ub(p, 7) == 105 &&
  ub(p, 8) == 108 && ub(p, 9) == 101 && ub(p, 10) == 0 ? 1 : 0;

/// Write default "/proc/sys/vm/vfs_cache_pressure\0" (31 bytes).
effect(mmap) fn ict_put_default_vfs(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 112) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 111) in
  let _1 = buf_set_byte(dst, 4, 99) + buf_set_byte(dst, 5, 47) + buf_set_byte(dst, 6, 115) + buf_set_byte(dst, 7, 121) in
  let _2 = buf_set_byte(dst, 8, 115) + buf_set_byte(dst, 9, 47) + buf_set_byte(dst, 10, 118) + buf_set_byte(dst, 11, 109) in
  let _3 = buf_set_byte(dst, 12, 47) + buf_set_byte(dst, 13, 118) + buf_set_byte(dst, 14, 102) + buf_set_byte(dst, 15, 115) in
  let _4 = buf_set_byte(dst, 16, 95) + buf_set_byte(dst, 17, 99) + buf_set_byte(dst, 18, 97) + buf_set_byte(dst, 19, 99) in
  let _5 = buf_set_byte(dst, 20, 104) + buf_set_byte(dst, 21, 101) + buf_set_byte(dst, 22, 95) + buf_set_byte(dst, 23, 112) in
  let _6 = buf_set_byte(dst, 24, 114) + buf_set_byte(dst, 25, 101) + buf_set_byte(dst, 26, 115) + buf_set_byte(dst, 27, 115) in
  let _7 = buf_set_byte(dst, 28, 117) + buf_set_byte(dst, 29, 114) + buf_set_byte(dst, 30, 101) + buf_set_byte(dst, 31, 0) in
  31 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// Write default "/var/lib/server-storage-gc/io-cache-tuner.json\0" (46 bytes).
effect(mmap) fn ict_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 105) in
  let _7 = buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 45) + buf_set_byte(dst, 30, 99) + buf_set_byte(dst, 31, 97) in
  let _8 = buf_set_byte(dst, 32, 99) + buf_set_byte(dst, 33, 104) + buf_set_byte(dst, 34, 101) + buf_set_byte(dst, 35, 45) in
  let _9 = buf_set_byte(dst, 36, 116) + buf_set_byte(dst, 37, 117) + buf_set_byte(dst, 38, 110) + buf_set_byte(dst, 39, 101) in
  let _a = buf_set_byte(dst, 40, 114) + buf_set_byte(dst, 41, 46) + buf_set_byte(dst, 42, 106) + buf_set_byte(dst, 43, 115) in
  let _b = buf_set_byte(dst, 44, 111) + buf_set_byte(dst, 45, 110) + buf_set_byte(dst, 46, 0) in
  46 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0);

// Own 64 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   vfs_path   = base + 1024  (1024 B)
//   state_path = base + 2048  (1024 B)
//   sc         = base + 3072  (256 B)
//   vbuf       = base + 4096  (256 B)
//   sbuf       = base + 8192  (16384 B)
effect(mmap) fn ict_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  ict_is_vfs_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 3072) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 3072) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

/// Parse trimmed ASCII decimal int from buf[0..n-1]; returns -1 on error.
effect(mmap) fn ict_parse_trimmed_uint(buf:int, n:int) -> int =
  n <= 0 ? (0 - 1) :
  let a = iterate(wpa_skip_ws_fwd, n, 0, buf) in
  let b = iterate(wpa_skip_ws_rev, n, n - 1, buf) in
  a > b ? (0 - 1) :
  let _z = buf_set_byte(buf, b + 1, 0) in
  sogc_parse_uint_strict(buf + a) + (_z & 0);

effect(write, mmap) fn ict_selftest(base:int) -> int =
  let b1 = base + 3072 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 105) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 45) + buf_set_byte(b1, 5, 99) + buf_set_byte(b1, 6, 97) + buf_set_byte(b1, 7, 99) +
           buf_set_byte(b1, 8, 104) + buf_set_byte(b1, 9, 101) + buf_set_byte(b1, 10, 45) + buf_set_byte(b1, 11, 116) +
           buf_set_byte(b1, 12, 117) + buf_set_byte(b1, 13, 110) + buf_set_byte(b1, 14, 101) + buf_set_byte(b1, 15, 114) +
           buf_set_byte(b1, 16, 45) + buf_set_byte(b1, 17, 97) + buf_set_byte(b1, 18, 117) + buf_set_byte(b1, 19, 100) +
           buf_set_byte(b1, 20, 105) + buf_set_byte(b1, 21, 116) + buf_set_byte(b1, 22, 0) in
  let t1 = ict_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 118) + buf_set_byte(b1, 3, 102) +
           buf_set_byte(b1, 4, 115) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 102) + buf_set_byte(b1, 7, 105) +
           buf_set_byte(b1, 8, 108) + buf_set_byte(b1, 9, 101) + buf_set_byte(b1, 10, 0) in
  let t2 = ict_is_vfs_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 49) + buf_set_byte(b1, 1, 48) + buf_set_byte(b1, 2, 48) + buf_set_byte(b1, 3, 10) in
  let t3 = ict_parse_trimmed_uint(b1, 4) == 100 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 97) + buf_set_byte(b1, 1, 98) + buf_set_byte(b1, 2, 10) in
  let t4 = ict_parse_trimmed_uint(b1, 3) < 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "IO_CACHE_TUNER_AUDIT_SELFTEST=PASS 4/4\n", 39) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "IO_CACHE_TUNER_AUDIT_SELFTEST=FAIL\n", 35) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn ict_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(65536) in
  base < 0 ? 64 :
  let _dv = ict_put_default_vfs(base + 1024) in
  let _ds = ict_put_default_state(base + 2048) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(ict_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_dv + _ds + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (ict_selftest(base) + _is) :
  let vfd = sys_openat(0 - 100, base + 1024, 131072, 0) in
  vfd < 0 ? (64 + _is) :
  let vbytes = sys_read(vfd, base + 4096, 200) in
  let _vcl = sys_close(vfd) in
  let vval = vbytes > 0 ? ict_parse_trimmed_uint(base + 4096, vbytes) : (0 - 1) in
  (vval < 10 || vval > 1000) ? (64 + _is + (_vcl & 0)) :
  let sfd = sys_openat(0 - 100, base + 2048, 131072, 0) in
  sfd < 0 ? (64 + _is + (_vcl & 0)) :
  let sbytes = sys_read(sfd, base + 8192, 16384) in
  let _scl = sys_close(sfd) in
  sbytes < 0 ? (64 + _is + ((_vcl + _scl) & 0)) :
  let sok = wpa_is_json_obj(base + 8192, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 73, 79, 95, 67) in
  let o1 = w24_rob_ob_put4(o0, 65, 67, 72, 69) in
  let o2 = w24_rob_ob_put4(o1, 95, 84, 85, 78) in
  let o3 = w24_rob_ob_put4(o2, 69, 82, 95, 65) in
  let o4 = w24_rob_ob_put4(o3, 85, 68, 73, 84) in
  let o5 = w24_rob_ob_put4(o4, 32, 118, 102, 115) in
  let o6 = w24_rob_ob_put_int(w24_rob_ob_put(o5, 61), vval) in
  let o7 = w24_rob_ob_put4(o6, 32, 115, 116, 97) in
  let o8 = w24_rob_ob_put4(o7, 116, 101, 95, 111) in
  let o9 = w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(o8, 107), 61), sok) in
  let oa = w24_rob_ob_put4(o9, 32, 115, 116, 97) in
  let ob = w24_rob_ob_put4(oa, 116, 101, 95, 98) in
  let oc = w24_rob_ob_put4(ob, 121, 116, 101, 115) in
  let od = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(oc, 61), sbytes), 10) in
  let fl = w24_rob_ob_flush(od) in
  0 + (_is + ((_vcl + _scl + fl) & 0));


// ============================================================================
// --github-workspace-converge-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-github-workspace-converge.service
// (github-workspace-converge.py, ~1-2 min). Validates state, track, and
// proof-cache JSON objects via O_NOFOLLOW.
// ============================================================================

fn gwc_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 103 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 104 && ub(p, 6) == 117 && ub(p, 7) == 98 && ub(p, 8) == 45 && ub(p, 9) == 119 && ub(p, 10) == 111 && ub(p, 11) == 114 && ub(p, 12) == 107 && ub(p, 13) == 115 && ub(p, 14) == 112 && ub(p, 15) == 97 && ub(p, 16) == 99 && ub(p, 17) == 101 && ub(p, 18) == 45 && ub(p, 19) == 99 && ub(p, 20) == 111 && ub(p, 21) == 110 && ub(p, 22) == 118 && ub(p, 23) == 101 && ub(p, 24) == 114 && ub(p, 25) == 103 && ub(p, 26) == 101 && ub(p, 27) == 45 && ub(p, 28) == 97 && ub(p, 29) == 117 && ub(p, 30) == 100 && ub(p, 31) == 105 && ub(p, 32) == 116 && ub(p, 33) == 0) ? 1 : 0;

fn gwc_is_track_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 116 && ub(p, 3) == 114 && ub(p, 4) == 97 && ub(p, 5) == 99 && ub(p, 6) == 107 && ub(p, 7) == 45 && ub(p, 8) == 102 && ub(p, 9) == 105 && ub(p, 10) == 108 && ub(p, 11) == 101 && ub(p, 12) == 0) ? 1 : 0;

fn gwc_is_cache_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 99 && ub(p, 3) == 97 && ub(p, 4) == 99 && ub(p, 5) == 104 && ub(p, 6) == 101 && ub(p, 7) == 45 && ub(p, 8) == 102 && ub(p, 9) == 105 && ub(p, 10) == 108 && ub(p, 11) == 101 && ub(p, 12) == 0) ? 1 : 0;

effect(mmap) fn gwc_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 103) in
  let _7 = buf_set_byte(dst, 28, 105) + buf_set_byte(dst, 29, 116) + buf_set_byte(dst, 30, 104) + buf_set_byte(dst, 31, 117) in
  let _8 = buf_set_byte(dst, 32, 98) + buf_set_byte(dst, 33, 45) + buf_set_byte(dst, 34, 119) + buf_set_byte(dst, 35, 111) in
  let _9 = buf_set_byte(dst, 36, 114) + buf_set_byte(dst, 37, 107) + buf_set_byte(dst, 38, 115) + buf_set_byte(dst, 39, 112) in
  let _a = buf_set_byte(dst, 40, 97) + buf_set_byte(dst, 41, 99) + buf_set_byte(dst, 42, 101) + buf_set_byte(dst, 43, 45) in
  let _b = buf_set_byte(dst, 44, 99) + buf_set_byte(dst, 45, 111) + buf_set_byte(dst, 46, 110) + buf_set_byte(dst, 47, 118) in
  let _c = buf_set_byte(dst, 48, 101) + buf_set_byte(dst, 49, 114) + buf_set_byte(dst, 50, 103) + buf_set_byte(dst, 51, 101) in
  let _d = buf_set_byte(dst, 52, 46) + buf_set_byte(dst, 53, 106) + buf_set_byte(dst, 54, 115) + buf_set_byte(dst, 55, 111) in
  let _e = buf_set_byte(dst, 56, 110) + buf_set_byte(dst, 57, 0) in
  57 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e) & 0);

effect(mmap) fn gwc_put_default_track(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 103) in
  let _7 = buf_set_byte(dst, 28, 105) + buf_set_byte(dst, 29, 116) + buf_set_byte(dst, 30, 104) + buf_set_byte(dst, 31, 117) in
  let _8 = buf_set_byte(dst, 32, 98) + buf_set_byte(dst, 33, 45) + buf_set_byte(dst, 34, 119) + buf_set_byte(dst, 35, 111) in
  let _9 = buf_set_byte(dst, 36, 114) + buf_set_byte(dst, 37, 107) + buf_set_byte(dst, 38, 115) + buf_set_byte(dst, 39, 112) in
  let _a = buf_set_byte(dst, 40, 97) + buf_set_byte(dst, 41, 99) + buf_set_byte(dst, 42, 101) + buf_set_byte(dst, 43, 45) in
  let _b = buf_set_byte(dst, 44, 99) + buf_set_byte(dst, 45, 111) + buf_set_byte(dst, 46, 110) + buf_set_byte(dst, 47, 118) in
  let _c = buf_set_byte(dst, 48, 101) + buf_set_byte(dst, 49, 114) + buf_set_byte(dst, 50, 103) + buf_set_byte(dst, 51, 101) in
  let _d = buf_set_byte(dst, 52, 45) + buf_set_byte(dst, 53, 116) + buf_set_byte(dst, 54, 114) + buf_set_byte(dst, 55, 97) in
  let _e = buf_set_byte(dst, 56, 99) + buf_set_byte(dst, 57, 107) + buf_set_byte(dst, 58, 46) + buf_set_byte(dst, 59, 106) in
  let _f = buf_set_byte(dst, 60, 115) + buf_set_byte(dst, 61, 111) + buf_set_byte(dst, 62, 110) + buf_set_byte(dst, 63, 0) in
  63 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f) & 0);

effect(mmap) fn gwc_put_default_cache(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 103) in
  let _7 = buf_set_byte(dst, 28, 105) + buf_set_byte(dst, 29, 116) + buf_set_byte(dst, 30, 104) + buf_set_byte(dst, 31, 117) in
  let _8 = buf_set_byte(dst, 32, 98) + buf_set_byte(dst, 33, 45) + buf_set_byte(dst, 34, 119) + buf_set_byte(dst, 35, 111) in
  let _9 = buf_set_byte(dst, 36, 114) + buf_set_byte(dst, 37, 107) + buf_set_byte(dst, 38, 115) + buf_set_byte(dst, 39, 112) in
  let _a = buf_set_byte(dst, 40, 97) + buf_set_byte(dst, 41, 99) + buf_set_byte(dst, 42, 101) + buf_set_byte(dst, 43, 45) in
  let _b = buf_set_byte(dst, 44, 99) + buf_set_byte(dst, 45, 111) + buf_set_byte(dst, 46, 110) + buf_set_byte(dst, 47, 118) in
  let _c = buf_set_byte(dst, 48, 101) + buf_set_byte(dst, 49, 114) + buf_set_byte(dst, 50, 103) + buf_set_byte(dst, 51, 101) in
  let _d = buf_set_byte(dst, 52, 45) + buf_set_byte(dst, 53, 112) + buf_set_byte(dst, 54, 114) + buf_set_byte(dst, 55, 111) in
  let _e = buf_set_byte(dst, 56, 111) + buf_set_byte(dst, 57, 102) + buf_set_byte(dst, 58, 45) + buf_set_byte(dst, 59, 99) in
  let _f = buf_set_byte(dst, 60, 97) + buf_set_byte(dst, 61, 99) + buf_set_byte(dst, 62, 104) + buf_set_byte(dst, 63, 101) in
  let _10 = buf_set_byte(dst, 64, 46) + buf_set_byte(dst, 65, 106) + buf_set_byte(dst, 66, 115) + buf_set_byte(dst, 67, 111) in
  let _11 = buf_set_byte(dst, 68, 110) + buf_set_byte(dst, 69, 0) in
  69 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f + _10 + _11) & 0);

// Own 64 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   state_path = base + 1024 (1024 B)
//   track_path = base + 2048 (1024 B)
//   cache_path = base + 3072 (1024 B)
//   sc         = base + 4096 (256 B)
//   fbuf       = base + 8192 (16384 B)
effect(mmap) fn gwc_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  gwc_is_track_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  gwc_is_cache_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 3072, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(openat, read, close, mmap) fn gwc_read_file(path:int, dst:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, 16384) in
  let _cl = sys_close(fd) in
  n + (_cl & 0);

effect(write, mmap) fn gwc_selftest(base:int) -> int =
  let b1 = base + 4096 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 116) + buf_set_byte(b1, 3, 114) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 99) + buf_set_byte(b1, 6, 107) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t1 = gwc_is_track_arg(b1) in
  let _1 = buf_set_byte(b1, 2, 99) + buf_set_byte(b1, 3, 97) + buf_set_byte(b1, 4, 99) + buf_set_byte(b1, 5, 104) +
           buf_set_byte(b1, 6, 101) in
  let t2 = gwc_is_cache_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) + buf_set_byte(b1, 2, 10) in
  let t4 = wpa_is_json_obj(b1, 3) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "GITHUB_WS_CONVERGE_AUDIT_SELFTEST=PASS 4/4\n", 43) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "GITHUB_WS_CONVERGE_AUDIT_SELFTEST=FAIL\n", 39) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn gwc_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(65536) in
  base < 0 ? 64 :
  let _d0 = gwc_put_default_state(base + 1024) in
  let _d1 = gwc_put_default_track(base + 2048) in
  let _d2 = gwc_put_default_cache(base + 3072) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(gwc_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _d1 + _d2 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (gwc_selftest(base) + _is) :
  let sbytes = gwc_read_file(base + 1024, base + 8192) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 8192, sbytes) in
  let tbytes = gwc_read_file(base + 2048, base + 8192) in
  tbytes < 0 ? (64 + _is) :
  let tok = wpa_is_json_obj(base + 8192, tbytes) in
  let cbytes = gwc_read_file(base + 3072, base + 8192) in
  cbytes < 0 ? (64 + _is) :
  let cok = wpa_is_json_obj(base + 8192, cbytes) in
  let ok = (sok == 1 && tok == 1 && cok == 1) ? 1 : 0 in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 71, 73, 84, 72) in
  let o1 = w24_rob_ob_put4(o0, 85, 66, 95, 87) in
  let o2 = w24_rob_ob_put4(o1, 83, 95, 67, 79) in
  let o3 = w24_rob_ob_put4(o2, 78, 86, 69, 82) in
  let o4 = w24_rob_ob_put4(o3, 71, 69, 95, 65) in
  let o5 = w24_rob_ob_put4(o4, 85, 68, 73, 84) in
  let o6 = w24_rob_ob_put4(o5, 32, 115, 116, 97) in
  let o7 = w24_rob_ob_put4(o6, 116, 101, 95, 111) in
  let o8 = w24_rob_ob_put(o7, 107) in
  let o9 = w24_rob_ob_put(o8, 61) in
  let oa = w24_rob_ob_put_int(o9, sok) in
  let o0 = w24_rob_ob_put4(oa, 32, 115, 116, 97) in
  let o1 = w24_rob_ob_put4(o0, 116, 101, 95, 98) in
  let o2 = w24_rob_ob_put4(o1, 121, 116, 101, 115) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let ob = w24_rob_ob_put_int(o3, sbytes) in
  let o0 = w24_rob_ob_put4(ob, 32, 116, 114, 97) in
  let o1 = w24_rob_ob_put4(o0, 99, 107, 95, 111) in
  let o2 = w24_rob_ob_put(o1, 107) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let oc = w24_rob_ob_put_int(o3, tok) in
  let o0 = w24_rob_ob_put4(oc, 32, 116, 114, 97) in
  let o1 = w24_rob_ob_put4(o0, 99, 107, 95, 98) in
  let o2 = w24_rob_ob_put4(o1, 121, 116, 101, 115) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let od = w24_rob_ob_put_int(o3, tbytes) in
  let o0 = w24_rob_ob_put4(od, 32, 99, 97, 99) in
  let o1 = w24_rob_ob_put4(o0, 104, 101, 95, 111) in
  let o2 = w24_rob_ob_put(o1, 107) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let oe = w24_rob_ob_put_int(o3, cok) in
  let o0 = w24_rob_ob_put4(oe, 32, 99, 97, 99) in
  let o1 = w24_rob_ob_put4(o0, 104, 101, 95, 98) in
  let o2 = w24_rob_ob_put4(o1, 121, 116, 101, 115) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let of = w24_rob_ob_put(w24_rob_ob_put_int(o3, cbytes), 10) in
  let fl = w24_rob_ob_flush(of) in
  (ok == 1 ? 0 : 1) + ((_is + fl) & 0);



// ============================================================================
// --github-salvage-offload-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-github-salvage-offload.service (github-salvage-offload.py,
// 1min). Validates state JSON and counts receipt files via O_NOFOLLOW.
// ============================================================================

fn gso_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 103 && ub(p, 3) == 105 && ub(p, 4) == 116 && ub(p, 5) == 104 && ub(p, 6) == 117 && ub(p, 7) == 98 && ub(p, 8) == 45 && ub(p, 9) == 115 && ub(p, 10) == 97 && ub(p, 11) == 108 && ub(p, 12) == 118 && ub(p, 13) == 97 && ub(p, 14) == 103 && ub(p, 15) == 101 && ub(p, 16) == 45 && ub(p, 17) == 111 && ub(p, 18) == 102 && ub(p, 19) == 102 && ub(p, 20) == 108 && ub(p, 21) == 111 && ub(p, 22) == 97 && ub(p, 23) == 100 && ub(p, 24) == 45 && ub(p, 25) == 97 && ub(p, 26) == 117 && ub(p, 27) == 100 && ub(p, 28) == 105 && ub(p, 29) == 116 && ub(p, 30) == 0) ? 1 : 0;

fn gso_is_dir_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 105 && ub(p, 4) == 114 && ub(p, 5) == 0) ? 1 : 0;

effect(mmap) fn gso_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 103) in
  let _7 = buf_set_byte(dst, 28, 105) + buf_set_byte(dst, 29, 116) + buf_set_byte(dst, 30, 104) + buf_set_byte(dst, 31, 117) in
  let _8 = buf_set_byte(dst, 32, 98) + buf_set_byte(dst, 33, 45) + buf_set_byte(dst, 34, 115) + buf_set_byte(dst, 35, 97) in
  let _9 = buf_set_byte(dst, 36, 108) + buf_set_byte(dst, 37, 118) + buf_set_byte(dst, 38, 97) + buf_set_byte(dst, 39, 103) in
  let _a = buf_set_byte(dst, 40, 101) + buf_set_byte(dst, 41, 45) + buf_set_byte(dst, 42, 111) + buf_set_byte(dst, 43, 102) in
  let _b = buf_set_byte(dst, 44, 102) + buf_set_byte(dst, 45, 108) + buf_set_byte(dst, 46, 111) + buf_set_byte(dst, 47, 97) in
  let _c = buf_set_byte(dst, 48, 100) + buf_set_byte(dst, 49, 46) + buf_set_byte(dst, 50, 106) + buf_set_byte(dst, 51, 115) in
  let _d = buf_set_byte(dst, 52, 111) + buf_set_byte(dst, 53, 110) + buf_set_byte(dst, 54, 0) in
  54 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) & 0);

effect(mmap) fn gso_put_default_dir(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 103) in
  let _7 = buf_set_byte(dst, 28, 105) + buf_set_byte(dst, 29, 116) + buf_set_byte(dst, 30, 104) + buf_set_byte(dst, 31, 117) in
  let _8 = buf_set_byte(dst, 32, 98) + buf_set_byte(dst, 33, 45) + buf_set_byte(dst, 34, 115) + buf_set_byte(dst, 35, 97) in
  let _9 = buf_set_byte(dst, 36, 108) + buf_set_byte(dst, 37, 118) + buf_set_byte(dst, 38, 97) + buf_set_byte(dst, 39, 103) in
  let _a = buf_set_byte(dst, 40, 101) + buf_set_byte(dst, 41, 45) + buf_set_byte(dst, 42, 111) + buf_set_byte(dst, 43, 102) in
  let _b = buf_set_byte(dst, 44, 102) + buf_set_byte(dst, 45, 108) + buf_set_byte(dst, 46, 111) + buf_set_byte(dst, 47, 97) in
  let _c = buf_set_byte(dst, 48, 100) + buf_set_byte(dst, 49, 0) in
  49 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c) & 0);

// Own 64 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   40: count, 48: pos, 56: nread, 64: fd
//   state_path = base + 1024  (1024 B)
//   dir_path   = base + 2048  (1024 B)
//   sc         = base + 4096  (256 B)
//   fbuf       = base + 8192  (16384 B)
//   dbuf       = base + 24576 (32768 B)
effect(mmap) fn gso_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  gso_is_dir_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(mmap) fn gso_is_dot(name_p:int) -> int =
  let b0 = ub(name_p, 0) in
  let b1 = ub(name_p, 1) in
  let b2 = ub(name_p, 2) in
  (b0 == 46 && b1 == 0) ? 1 :
  (b0 == 46 && b1 == 46 && b2 == 0) ? 1 : 0;

effect(mmap) fn gso_walk_buf_step(acc:int, _i:int, base:int) -> int =
  let pos = buf_u64(base, 48) in
  let nread = buf_u64(base, 56) in
  pos >= nread ? acc :
  let rec = base + 24576 + pos in
  let rlen = ub(rec, 16) + ub(rec, 17) * 256 in
  rlen <= 19 ? (let _w = buf_set_u64(base, 48, nread) in acc + (_w & 0)) :
  let inc = gso_is_dot(rec + 19) == 1 ? 0 : 1 in
  let _w1 = buf_set_u64(base, 40, buf_u64(base, 40) + inc) in
  let _w2 = buf_set_u64(base, 48, pos + rlen) in
  acc + ((_w1 + _w2) & 0);

effect(getdents64, mmap) fn gso_count_batch_step(acc:int, _i:int, base:int) -> int =
  let fd = buf_u64(base, 64) in
  let n = sys_getdents64(fd, base + 24576, 32768) in
  n <= 0 ? (let _w = buf_set_u64(base, 56, 0) in acc + (_w & 0)) :
  let _w0 = buf_set_u64(base, 48, 0) + buf_set_u64(base, 56, n) in
  let _w1 = iterate(gso_walk_buf_step, 4096, 0, base) in
  acc + ((_w0 + _w1) & 0);

effect(openat, getdents64, close, mmap) fn gso_count_dir(base:int, path:int) -> int =
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW = 0 | 65536 | 131072 = 196608
  let fd = sys_openat(0 - 100, path, 196608, 0) in
  fd < 0 ? (0 - 1) :
  let _w0 = buf_set_u64(base, 40, 0) + buf_set_u64(base, 64, fd) in
  let _wb = iterate(gso_count_batch_step, 64, 0, base) in
  let _cl = sys_close(fd) in
  buf_u64(base, 40) + ((_w0 + _wb + _cl) & 0);

effect(write, mmap) fn gso_selftest(base:int) -> int =
  let b1 = base + 4096 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 100) +
           buf_set_byte(b1, 3, 105) + buf_set_byte(b1, 4, 114) + buf_set_byte(b1, 5, 0) in
  let t1 = gso_is_dir_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 46) + buf_set_byte(b1, 1, 0) in
  let t2 = gso_is_dot(b1) == 1 ? 1 : 0 in
  let _2 = buf_set_byte(b1, 0, 46) + buf_set_byte(b1, 1, 46) + buf_set_byte(b1, 2, 0) in
  let t3 = gso_is_dot(b1) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 97) + buf_set_byte(b1, 1, 0) in
  let t4 = gso_is_dot(b1) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "GITHUB_SALVAGE_OFFLOAD_AUDIT_SELFTEST=PASS 4/4\n", 47) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "GITHUB_SALVAGE_OFFLOAD_AUDIT_SELFTEST=FAIL\n", 43) in
    1 + (_s + (w & 0))
  );

effect(openat, read, getdents64, close, write, mmap) fn gso_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(65536) in
  base < 0 ? 64 :
  let _d0 = gso_put_default_state(base + 1024) in
  let _d1 = gso_put_default_dir(base + 2048) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(gso_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _d1 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (gso_selftest(base) + _is) :
  let sbytes = gwc_read_file(base + 1024, base + 8192) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 8192, sbytes) in
  let cnt = gso_count_dir(base, base + 2048) in
  cnt < 0 ? (64 + _is) :
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 71, 73, 84, 72) in
  let o1 = w24_rob_ob_put4(o0, 85, 66, 95, 83) in
  let o2 = w24_rob_ob_put4(o1, 65, 76, 86, 65) in
  let o3 = w24_rob_ob_put4(o2, 71, 69, 95, 79) in
  let o4 = w24_rob_ob_put4(o3, 70, 70, 76, 79) in
  let o5 = w24_rob_ob_put4(o4, 65, 68, 95, 65) in
  let o6 = w24_rob_ob_put4(o5, 85, 68, 73, 84) in
  let o7 = w24_rob_ob_put4(o6, 32, 115, 116, 97) in
  let o8 = w24_rob_ob_put4(o7, 116, 101, 95, 111) in
  let o9 = w24_rob_ob_put(o8, 107) in
  let o10 = w24_rob_ob_put(o9, 61) in
  let oa = w24_rob_ob_put_int(o10, sok) in
  let o0 = w24_rob_ob_put4(oa, 32, 115, 116, 97) in
  let o1 = w24_rob_ob_put4(o0, 116, 101, 95, 98) in
  let o2 = w24_rob_ob_put4(o1, 121, 116, 101, 115) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let ob = w24_rob_ob_put_int(o3, sbytes) in
  let o0 = w24_rob_ob_put4(ob, 32, 114, 101, 99) in
  let o1 = w24_rob_ob_put4(o0, 101, 105, 112, 116) in
  let o2 = w24_rob_ob_put(o1, 115) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let oc = w24_rob_ob_put(w24_rob_ob_put_int(o3, cnt), 10) in
  let fl = w24_rob_ob_flush(oc) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);



// ============================================================================
// --host-cache-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-host-cache.service (host-cache-gc.py, hourly).
// Validates policy.yaml, lock file, and /srv/worktrees via O_NOFOLLOW.
// ============================================================================

fn hca_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 104 && ub(p, 3) == 111 && ub(p, 4) == 115 && ub(p, 5) == 116 && ub(p, 6) == 45 && ub(p, 7) == 99 && ub(p, 8) == 97 && ub(p, 9) == 99 && ub(p, 10) == 104 && ub(p, 11) == 101 && ub(p, 12) == 45 && ub(p, 13) == 97 && ub(p, 14) == 117 && ub(p, 15) == 100 && ub(p, 16) == 105 && ub(p, 17) == 116 && ub(p, 18) == 0) ? 1 : 0;

fn hca_is_policy_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 112 && ub(p, 3) == 111 && ub(p, 4) == 108 && ub(p, 5) == 105 && ub(p, 6) == 99 && ub(p, 7) == 121 && ub(p, 8) == 45 && ub(p, 9) == 102 && ub(p, 10) == 105 && ub(p, 11) == 108 && ub(p, 12) == 101 && ub(p, 13) == 0) ? 1 : 0;

fn hca_is_lock_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 108 && ub(p, 3) == 111 && ub(p, 4) == 99 && ub(p, 5) == 107 && ub(p, 6) == 45 && ub(p, 7) == 102 && ub(p, 8) == 105 && ub(p, 9) == 108 && ub(p, 10) == 101 && ub(p, 11) == 0) ? 1 : 0;

fn hca_is_wt_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 119 && ub(p, 3) == 111 && ub(p, 4) == 114 && ub(p, 5) == 107 && ub(p, 6) == 116 && ub(p, 7) == 114 && ub(p, 8) == 101 && ub(p, 9) == 101 && ub(p, 10) == 115 && ub(p, 11) == 45 && ub(p, 12) == 100 && ub(p, 13) == 105 && ub(p, 14) == 114 && ub(p, 15) == 0) ? 1 : 0;

effect(mmap) fn hca_put_default_policy(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 111) + buf_set_byte(dst, 2, 112) + buf_set_byte(dst, 3, 116) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 115) + buf_set_byte(dst, 6, 101) + buf_set_byte(dst, 7, 114) in
  let _2 = buf_set_byte(dst, 8, 118) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 114) + buf_set_byte(dst, 11, 45) in
  let _3 = buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 116) + buf_set_byte(dst, 14, 111) + buf_set_byte(dst, 15, 114) in
  let _4 = buf_set_byte(dst, 16, 97) + buf_set_byte(dst, 17, 103) + buf_set_byte(dst, 18, 101) + buf_set_byte(dst, 19, 45) in
  let _5 = buf_set_byte(dst, 20, 103) + buf_set_byte(dst, 21, 99) + buf_set_byte(dst, 22, 47) + buf_set_byte(dst, 23, 112) in
  let _6 = buf_set_byte(dst, 24, 111) + buf_set_byte(dst, 25, 108) + buf_set_byte(dst, 26, 105) + buf_set_byte(dst, 27, 99) in
  let _7 = buf_set_byte(dst, 28, 121) + buf_set_byte(dst, 29, 46) + buf_set_byte(dst, 30, 121) + buf_set_byte(dst, 31, 97) in
  let _8 = buf_set_byte(dst, 32, 109) + buf_set_byte(dst, 33, 108) + buf_set_byte(dst, 34, 0) in
  34 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8) & 0);

effect(mmap) fn hca_put_default_lock(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 111) + buf_set_byte(dst, 7, 99) in
  let _2 = buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 47) + buf_set_byte(dst, 10, 115) + buf_set_byte(dst, 11, 101) in
  let _3 = buf_set_byte(dst, 12, 114) + buf_set_byte(dst, 13, 118) + buf_set_byte(dst, 14, 101) + buf_set_byte(dst, 15, 114) in
  let _4 = buf_set_byte(dst, 16, 45) + buf_set_byte(dst, 17, 115) + buf_set_byte(dst, 18, 116) + buf_set_byte(dst, 19, 111) in
  let _5 = buf_set_byte(dst, 20, 114) + buf_set_byte(dst, 21, 97) + buf_set_byte(dst, 22, 103) + buf_set_byte(dst, 23, 101) in
  let _6 = buf_set_byte(dst, 24, 45) + buf_set_byte(dst, 25, 103) + buf_set_byte(dst, 26, 99) + buf_set_byte(dst, 27, 45) in
  let _7 = buf_set_byte(dst, 28, 104) + buf_set_byte(dst, 29, 111) + buf_set_byte(dst, 30, 115) + buf_set_byte(dst, 31, 116) in
  let _8 = buf_set_byte(dst, 32, 45) + buf_set_byte(dst, 33, 99) + buf_set_byte(dst, 34, 97) + buf_set_byte(dst, 35, 99) in
  let _9 = buf_set_byte(dst, 36, 104) + buf_set_byte(dst, 37, 101) + buf_set_byte(dst, 38, 46) + buf_set_byte(dst, 39, 108) in
  let _a = buf_set_byte(dst, 40, 111) + buf_set_byte(dst, 41, 99) + buf_set_byte(dst, 42, 107) + buf_set_byte(dst, 43, 0) in
  43 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a) & 0);

effect(mmap) fn hca_put_default_wt(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 119) + buf_set_byte(dst, 6, 111) + buf_set_byte(dst, 7, 114) in
  let _2 = buf_set_byte(dst, 8, 107) + buf_set_byte(dst, 9, 116) + buf_set_byte(dst, 10, 114) + buf_set_byte(dst, 11, 101) in
  let _3 = buf_set_byte(dst, 12, 101) + buf_set_byte(dst, 13, 115) + buf_set_byte(dst, 14, 0) in
  14 + ((_0 + _1 + _2 + _3) & 0);

// Own 96 KiB mmap layout (shares offsets 40..64 and dbuf 24576 with gso_count_dir):
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   40: count, 48: pos, 56: nread, 64: fd
//   policy_path = base + 1024  (1024 B)
//   lock_path   = base + 2048  (1024 B)
//   wt_path     = base + 3072  (1024 B)
//   sc          = base + 4096  (256 B)
//   dbuf        = base + 24576 (32768 B)
//   fbuf        = base + 57344 (32768 B)
effect(mmap) fn hca_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  hca_is_policy_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  hca_is_lock_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 2048, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  hca_is_wt_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 3072, dp, dlen, base + 4096) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(openat, read, close, mmap) fn hca_read_policy(path:int, dst:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, 32768) in
  let _cl = sys_close(fd) in
  n + (_cl & 0);

effect(openat, close, mmap) fn hca_check_lock(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let _cl = sys_close(fd) in
  1 + (_cl & 0);

effect(write, mmap) fn hca_selftest(base:int) -> int =
  let b1 = base + 4096 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 112) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 108) + buf_set_byte(b1, 5, 105) + buf_set_byte(b1, 6, 99) + buf_set_byte(b1, 7, 121) +
           buf_set_byte(b1, 8, 45) + buf_set_byte(b1, 9, 102) + buf_set_byte(b1, 10, 105) + buf_set_byte(b1, 11, 108) +
           buf_set_byte(b1, 12, 101) + buf_set_byte(b1, 13, 0) in
  let t1 = hca_is_policy_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 108) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 99) + buf_set_byte(b1, 5, 107) + buf_set_byte(b1, 6, 45) + buf_set_byte(b1, 7, 102) +
           buf_set_byte(b1, 8, 105) + buf_set_byte(b1, 9, 108) + buf_set_byte(b1, 10, 101) + buf_set_byte(b1, 11, 0) in
  let t2 = hca_is_lock_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 119) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 114) + buf_set_byte(b1, 5, 107) + buf_set_byte(b1, 6, 116) + buf_set_byte(b1, 7, 114) +
           buf_set_byte(b1, 8, 101) + buf_set_byte(b1, 9, 101) + buf_set_byte(b1, 10, 115) + buf_set_byte(b1, 11, 45) +
           buf_set_byte(b1, 12, 100) + buf_set_byte(b1, 13, 105) + buf_set_byte(b1, 14, 114) + buf_set_byte(b1, 15, 0) in
  let t3 = hca_is_wt_arg(b1) in
  let _3 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 104) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 115) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 45) + buf_set_byte(b1, 7, 99) +
           buf_set_byte(b1, 8, 97) + buf_set_byte(b1, 9, 99) + buf_set_byte(b1, 10, 104) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 45) + buf_set_byte(b1, 13, 97) + buf_set_byte(b1, 14, 117) + buf_set_byte(b1, 15, 100) +
           buf_set_byte(b1, 16, 105) + buf_set_byte(b1, 17, 116) + buf_set_byte(b1, 18, 0) in
  let t4 = hca_is_mode_arg(b1) in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "HOST_CACHE_AUDIT_SELFTEST=PASS 4/4\n", 35) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "HOST_CACHE_AUDIT_SELFTEST=FAIL\n", 31) in
    1 + (_s + (w & 0))
  );

effect(openat, read, getdents64, close, write, mmap) fn hca_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(98304) in
  base < 0 ? 64 :
  let _d0 = hca_put_default_policy(base + 1024) in
  let _d1 = hca_put_default_lock(base + 2048) in
  let _d2 = hca_put_default_wt(base + 3072) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(hca_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _d1 + _d2 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (hca_selftest(base) + _is) :
  let pbytes = hca_read_policy(base + 1024, base + 57344) in
  pbytes < 0 ? (64 + _is) :
  let pok = pbytes > 0 ? 1 : 0 in
  let lok = hca_check_lock(base + 2048) in
  let wcnt = gso_count_dir(base, base + 3072) in
  wcnt < 0 ? (64 + _is) :
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 72, 79, 83, 84) in
  let o1 = w24_rob_ob_put4(o0, 95, 67, 65, 67) in
  let o2 = w24_rob_ob_put4(o1, 72, 69, 95, 65) in
  let o3 = w24_rob_ob_put4(o2, 85, 68, 73, 84) in
  let o4 = w24_rob_ob_put4(o3, 32, 112, 111, 108) in
  let o5 = w24_rob_ob_put4(o4, 105, 99, 121, 95) in
  let o6 = w24_rob_ob_put(o5, 111) in
  let o7 = w24_rob_ob_put(o6, 107) in
  let o8 = w24_rob_ob_put(o7, 61) in
  let oa = w24_rob_ob_put_int(o8, pok) in
  let o0 = w24_rob_ob_put4(oa, 32, 112, 111, 108) in
  let o1 = w24_rob_ob_put4(o0, 105, 99, 121, 95) in
  let o2 = w24_rob_ob_put4(o1, 98, 121, 116, 101) in
  let o3 = w24_rob_ob_put(o2, 115) in
  let o4 = w24_rob_ob_put(o3, 61) in
  let ob = w24_rob_ob_put_int(o4, pbytes) in
  let o0 = w24_rob_ob_put4(ob, 32, 108, 111, 99) in
  let o1 = w24_rob_ob_put4(o0, 107, 95, 111, 107) in
  let o2 = w24_rob_ob_put(o1, 61) in
  let oc = w24_rob_ob_put_int(o2, lok) in
  let o0 = w24_rob_ob_put4(oc, 32, 119, 111, 114) in
  let o1 = w24_rob_ob_put4(o0, 107, 116, 114, 101) in
  let o2 = w24_rob_ob_put(o1, 101) in
  let o3 = w24_rob_ob_put(o2, 115) in
  let o4 = w24_rob_ob_put(o3, 61) in
  let od = w24_rob_ob_put(w24_rob_ob_put_int(o4, wcnt), 10) in
  let fl = w24_rob_ob_flush(od) in
  ((pok == 1 && lok == 1) ? 0 : 1) + ((_is + fl) & 0);



// ============================================================================
// --tmp-residency-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-tmp-residency.service (tmp-residency-audit.py, ~30min).
// Validates /var/lib/server-storage-gc/tmp-residency.json via O_NOFOLLOW.
// ============================================================================

fn tra_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 116 && ub(p, 3) == 109 && ub(p, 4) == 112 && ub(p, 5) == 45 && ub(p, 6) == 114 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 105 && ub(p, 10) == 100 && ub(p, 11) == 101 && ub(p, 12) == 110 && ub(p, 13) == 99 && ub(p, 14) == 121 && ub(p, 15) == 45 && ub(p, 16) == 97 && ub(p, 17) == 117 && ub(p, 18) == 100 && ub(p, 19) == 105 && ub(p, 20) == 116 && ub(p, 21) == 0) ? 1 : 0;

effect(mmap) fn tra_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 116) in
  let _7 = buf_set_byte(dst, 28, 109) + buf_set_byte(dst, 29, 112) + buf_set_byte(dst, 30, 45) + buf_set_byte(dst, 31, 114) in
  let _8 = buf_set_byte(dst, 32, 101) + buf_set_byte(dst, 33, 115) + buf_set_byte(dst, 34, 105) + buf_set_byte(dst, 35, 100) in
  let _9 = buf_set_byte(dst, 36, 101) + buf_set_byte(dst, 37, 110) + buf_set_byte(dst, 38, 99) + buf_set_byte(dst, 39, 121) in
  let _a = buf_set_byte(dst, 40, 46) + buf_set_byte(dst, 41, 106) + buf_set_byte(dst, 42, 115) + buf_set_byte(dst, 43, 111) in
  let _b = buf_set_byte(dst, 44, 110) + buf_set_byte(dst, 45, 0) in
  45 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b) & 0);

// Own 128 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   state_path = base + 1024  (1024 B)
//   sc         = base + 2048  (256 B)
//   fbuf       = base + 4096  (65536 B)
effect(mmap) fn tra_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 2048) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(openat, read, close, mmap) fn tra_read_64k(path:int, dst:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, 65536) in
  let _cl = sys_close(fd) in
  n + (_cl & 0);

effect(write, mmap) fn tra_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 116) + buf_set_byte(b1, 3, 109) +
           buf_set_byte(b1, 4, 112) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 114) + buf_set_byte(b1, 7, 101) +
           buf_set_byte(b1, 8, 115) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 100) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 110) + buf_set_byte(b1, 13, 99) + buf_set_byte(b1, 14, 121) + buf_set_byte(b1, 15, 45) +
           buf_set_byte(b1, 16, 97) + buf_set_byte(b1, 17, 117) + buf_set_byte(b1, 18, 100) + buf_set_byte(b1, 19, 105) +
           buf_set_byte(b1, 20, 116) + buf_set_byte(b1, 21, 0) in
  let t1 = tra_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t2 = roa_is_state_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) + buf_set_byte(b1, 2, 10) in
  let t4 = wpa_is_json_obj(b1, 3) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "TMP_RESIDENCY_AUDIT_SELFTEST=PASS 4/4\n", 38) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "TMP_RESIDENCY_AUDIT_SELFTEST=FAIL\n", 34) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn tra_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = tra_put_default_state(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(tra_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (tra_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 4096, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 84, 77, 80, 95) in
  let o1 = w24_rob_ob_put4(o0, 82, 69, 83, 73) in
  let o2 = w24_rob_ob_put4(o1, 68, 69, 78, 67) in
  let o3 = w24_rob_ob_put4(o2, 89, 95, 65, 85) in
  let o4 = w24_rob_ob_put4(o3, 68, 73, 84, 32) in
  let o5 = w24_rob_ob_put4(o4, 115, 116, 97, 116) in
  let o6 = w24_rob_ob_put4(o5, 101, 95, 111, 107) in
  let o7 = w24_rob_ob_put(o6, 61) in
  let oa = w24_rob_ob_put_int(o7, sok) in
  let o0 = w24_rob_ob_put4(oa, 32, 115, 116, 97) in
  let o1 = w24_rob_ob_put4(o0, 116, 101, 95, 98) in
  let o2 = w24_rob_ob_put4(o1, 121, 116, 101, 115) in
  let o3 = w24_rob_ob_put(o2, 61) in
  let ob = w24_rob_ob_put(w24_rob_ob_put_int(o3, sbytes), 10) in
  let fl = w24_rob_ob_flush(ob) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);


// ============================================================================
// --mail-deliverability-audit: read-only pure-GS zero-libc audit for
// mail-deliverability-monitor.service (mail-deliverability-monitor.py, 232 LOC).
// Validates /var/lib/server-storage-gc/mail-deliverability-monitor.json via
// O_NOFOLLOW + JSON object check.
// ============================================================================

fn mdm_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 97 && ub(p, 4) == 105 && ub(p, 5) == 108 && ub(p, 6) == 45 && ub(p, 7) == 100 && ub(p, 8) == 101 && ub(p, 9) == 108 && ub(p, 10) == 105 && ub(p, 11) == 118 && ub(p, 12) == 101 && ub(p, 13) == 114 && ub(p, 14) == 97 && ub(p, 15) == 98 && ub(p, 16) == 105 && ub(p, 17) == 108 && ub(p, 18) == 105 && ub(p, 19) == 116 && ub(p, 20) == 121 && ub(p, 21) == 45 && ub(p, 22) == 97 && ub(p, 23) == 117 && ub(p, 24) == 100 && ub(p, 25) == 105 && ub(p, 26) == 116 && ub(p, 27) == 0) ? 1 : 0;

effect(mmap) fn mdm_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 109) in
  let _7 = buf_set_byte(dst, 28, 97) + buf_set_byte(dst, 29, 105) + buf_set_byte(dst, 30, 108) + buf_set_byte(dst, 31, 45) in
  let _8 = buf_set_byte(dst, 32, 100) + buf_set_byte(dst, 33, 101) + buf_set_byte(dst, 34, 108) + buf_set_byte(dst, 35, 105) in
  let _9 = buf_set_byte(dst, 36, 118) + buf_set_byte(dst, 37, 101) + buf_set_byte(dst, 38, 114) + buf_set_byte(dst, 39, 97) in
  let _a = buf_set_byte(dst, 40, 98) + buf_set_byte(dst, 41, 105) + buf_set_byte(dst, 42, 108) + buf_set_byte(dst, 43, 105) in
  let _b = buf_set_byte(dst, 44, 116) + buf_set_byte(dst, 45, 121) + buf_set_byte(dst, 46, 45) + buf_set_byte(dst, 47, 109) in
  let _c = buf_set_byte(dst, 48, 111) + buf_set_byte(dst, 49, 110) + buf_set_byte(dst, 50, 105) + buf_set_byte(dst, 51, 116) in
  let _d = buf_set_byte(dst, 52, 111) + buf_set_byte(dst, 53, 114) + buf_set_byte(dst, 54, 46) + buf_set_byte(dst, 55, 106) in
  let _e = buf_set_byte(dst, 56, 115) + buf_set_byte(dst, 57, 111) + buf_set_byte(dst, 58, 110) + buf_set_byte(dst, 59, 0) in
  59 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e) & 0);

// Own 128 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   state_path = base + 1024  (1024 B)
//   sc         = base + 2048  (256 B)
//   fbuf       = base + 4096  (65536 B)
effect(mmap) fn mdm_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 2048) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(write, mmap) fn mdm_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 97) +
           buf_set_byte(b1, 4, 105) + buf_set_byte(b1, 5, 108) + buf_set_byte(b1, 6, 45) + buf_set_byte(b1, 7, 100) +
           buf_set_byte(b1, 8, 101) + buf_set_byte(b1, 9, 108) + buf_set_byte(b1, 10, 105) + buf_set_byte(b1, 11, 118) +
           buf_set_byte(b1, 12, 101) + buf_set_byte(b1, 13, 114) + buf_set_byte(b1, 14, 97) + buf_set_byte(b1, 15, 98) +
           buf_set_byte(b1, 16, 105) + buf_set_byte(b1, 17, 108) + buf_set_byte(b1, 18, 105) + buf_set_byte(b1, 19, 116) +
           buf_set_byte(b1, 20, 121) + buf_set_byte(b1, 21, 45) + buf_set_byte(b1, 22, 97) + buf_set_byte(b1, 23, 117) +
           buf_set_byte(b1, 24, 100) + buf_set_byte(b1, 25, 105) + buf_set_byte(b1, 26, 116) + buf_set_byte(b1, 27, 0) in
  let t1 = mdm_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t2 = roa_is_state_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) + buf_set_byte(b1, 2, 10) in
  let t4 = wpa_is_json_obj(b1, 3) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "MAIL_DELIV_AUDIT_SELFTEST=PASS 4/4\n", 35) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "MAIL_DELIV_AUDIT_SELFTEST=FAIL\n", 31) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn mdm_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = mdm_put_default_state(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(mdm_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (mdm_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 4096, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 77, 65, 73, 76) in
  let o1 = w24_rob_ob_put4(o0, 95, 68, 69, 76) in
  let o2 = w24_rob_ob_put4(o1, 73, 86, 95, 65) in
  let o3 = w24_rob_ob_put4(o2, 85, 68, 73, 84) in
  let o4 = w24_rob_ob_put4(o3, 32, 115, 116, 97) in
  let o5 = w24_rob_ob_put4(o4, 116, 101, 95, 111) in
  let o6 = w24_rob_ob_put4(o5, 107, 61, 48 + sok, 32) in
  let o7 = w24_rob_ob_put4(o6, 115, 116, 97, 116) in
  let o8 = w24_rob_ob_put4(o7, 101, 95, 98, 121) in
  let o9 = w24_rob_ob_put4(o8, 116, 101, 115, 61) in
  let oa = w24_rob_ob_put(w24_rob_ob_put_int(o9, sbytes), 10) in
  let fl = w24_rob_ob_flush(oa) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);

// ============================================================================
// --myvpn-github-source-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-myvpn-github-source.service.
// Validates /var/lib/server-storage-gc/myvpn-github-source-gc.json via
// O_NOFOLLOW + JSON object check.
// ============================================================================

fn mgs_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 121 && ub(p, 4) == 118 && ub(p, 5) == 112 && ub(p, 6) == 110 && ub(p, 7) == 45 && ub(p, 8) == 103 && ub(p, 9) == 105 && ub(p, 10) == 116 && ub(p, 11) == 104 && ub(p, 12) == 117 && ub(p, 13) == 98 && ub(p, 14) == 45 && ub(p, 15) == 115 && ub(p, 16) == 111 && ub(p, 17) == 117 && ub(p, 18) == 114 && ub(p, 19) == 99 && ub(p, 20) == 101 && ub(p, 21) == 45 && ub(p, 22) == 97 && ub(p, 23) == 117 && ub(p, 24) == 100 && ub(p, 25) == 105 && ub(p, 26) == 116 && ub(p, 27) == 0) ? 1 : 0;

effect(mmap) fn mgs_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 109) in
  let _7 = buf_set_byte(dst, 28, 121) + buf_set_byte(dst, 29, 118) + buf_set_byte(dst, 30, 112) + buf_set_byte(dst, 31, 110) in
  let _8 = buf_set_byte(dst, 32, 45) + buf_set_byte(dst, 33, 103) + buf_set_byte(dst, 34, 105) + buf_set_byte(dst, 35, 116) in
  let _9 = buf_set_byte(dst, 36, 104) + buf_set_byte(dst, 37, 117) + buf_set_byte(dst, 38, 98) + buf_set_byte(dst, 39, 45) in
  let _a = buf_set_byte(dst, 40, 115) + buf_set_byte(dst, 41, 111) + buf_set_byte(dst, 42, 117) + buf_set_byte(dst, 43, 114) in
  let _b = buf_set_byte(dst, 44, 99) + buf_set_byte(dst, 45, 101) + buf_set_byte(dst, 46, 45) + buf_set_byte(dst, 47, 103) in
  let _c = buf_set_byte(dst, 48, 99) + buf_set_byte(dst, 49, 46) + buf_set_byte(dst, 50, 106) + buf_set_byte(dst, 51, 115) in
  let _d = buf_set_byte(dst, 52, 111) + buf_set_byte(dst, 53, 110) + buf_set_byte(dst, 54, 0) in
  54 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) & 0);

// Own 128 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   state_path = base + 1024  (1024 B)
//   sc         = base + 2048  (256 B)
//   fbuf       = base + 4096  (65536 B)
effect(mmap) fn mgs_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 2048) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(write, mmap) fn mgs_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 121) +
           buf_set_byte(b1, 4, 118) + buf_set_byte(b1, 5, 112) + buf_set_byte(b1, 6, 110) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 103) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 116) + buf_set_byte(b1, 11, 104) +
           buf_set_byte(b1, 12, 117) + buf_set_byte(b1, 13, 98) + buf_set_byte(b1, 14, 45) + buf_set_byte(b1, 15, 115) +
           buf_set_byte(b1, 16, 111) + buf_set_byte(b1, 17, 117) + buf_set_byte(b1, 18, 114) + buf_set_byte(b1, 19, 99) +
           buf_set_byte(b1, 20, 101) + buf_set_byte(b1, 21, 45) + buf_set_byte(b1, 22, 97) + buf_set_byte(b1, 23, 117) +
           buf_set_byte(b1, 24, 100) + buf_set_byte(b1, 25, 105) + buf_set_byte(b1, 26, 116) + buf_set_byte(b1, 27, 0) in
  let t1 = mgs_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t2 = roa_is_state_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) + buf_set_byte(b1, 2, 10) in
  let t4 = wpa_is_json_obj(b1, 3) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "MYVPN_GH_SRC_AUDIT_SELFTEST=PASS 4/4\n", 37) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "MYVPN_GH_SRC_AUDIT_SELFTEST=FAIL\n", 33) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn mgs_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = mgs_put_default_state(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(mgs_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (mgs_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 4096, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 77, 89, 86, 80) in
  let o1 = w24_rob_ob_put4(o0, 78, 95, 71, 72) in
  let o2 = w24_rob_ob_put4(o1, 95, 83, 82, 67) in
  let o3 = w24_rob_ob_put4(o2, 95, 65, 85, 68) in
  let o4 = w24_rob_ob_put4(o3, 73, 84, 32, 115) in
  let o5 = w24_rob_ob_put4(o4, 116, 97, 116, 101) in
  let o6 = w24_rob_ob_put4(o5, 95, 111, 107, 61) in
  let o7 = w24_rob_ob_put(o6, 48 + sok) in
  let o8 = w24_rob_ob_put4(o7, 32, 115, 116, 97) in
  let o9 = w24_rob_ob_put4(o8, 116, 101, 95, 98) in
  let oa = w24_rob_ob_put4(o9, 121, 116, 101, 115) in
  let ob = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(oa, 61), sbytes), 10) in
  let fl = w24_rob_ob_flush(ob) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);

// ============================================================================
// --workspace-direct-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-workspace-direct.service.
// Validates /var/lib/server-storage-gc/workspace-direct-cursor.json via
// O_NOFOLLOW + JSON object check.
// ============================================================================

fn wdc_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 119 && ub(p, 3) == 111 && ub(p, 4) == 114 && ub(p, 5) == 107 && ub(p, 6) == 115 && ub(p, 7) == 112 && ub(p, 8) == 97 && ub(p, 9) == 99 && ub(p, 10) == 101 && ub(p, 11) == 45 && ub(p, 12) == 100 && ub(p, 13) == 105 && ub(p, 14) == 114 && ub(p, 15) == 101 && ub(p, 16) == 99 && ub(p, 17) == 116 && ub(p, 18) == 45 && ub(p, 19) == 97 && ub(p, 20) == 117 && ub(p, 21) == 100 && ub(p, 22) == 105 && ub(p, 23) == 116 && ub(p, 24) == 0) ? 1 : 0;

effect(mmap) fn wdc_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 119) in
  let _7 = buf_set_byte(dst, 28, 111) + buf_set_byte(dst, 29, 114) + buf_set_byte(dst, 30, 107) + buf_set_byte(dst, 31, 115) in
  let _8 = buf_set_byte(dst, 32, 112) + buf_set_byte(dst, 33, 97) + buf_set_byte(dst, 34, 99) + buf_set_byte(dst, 35, 101) in
  let _9 = buf_set_byte(dst, 36, 45) + buf_set_byte(dst, 37, 100) + buf_set_byte(dst, 38, 105) + buf_set_byte(dst, 39, 114) in
  let _a = buf_set_byte(dst, 40, 101) + buf_set_byte(dst, 41, 99) + buf_set_byte(dst, 42, 116) + buf_set_byte(dst, 43, 45) in
  let _b = buf_set_byte(dst, 44, 99) + buf_set_byte(dst, 45, 117) + buf_set_byte(dst, 46, 114) + buf_set_byte(dst, 47, 115) in
  let _c = buf_set_byte(dst, 48, 111) + buf_set_byte(dst, 49, 114) + buf_set_byte(dst, 50, 46) + buf_set_byte(dst, 51, 106) in
  let _d = buf_set_byte(dst, 52, 115) + buf_set_byte(dst, 53, 111) + buf_set_byte(dst, 54, 110) + buf_set_byte(dst, 55, 0) in
  55 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d) & 0);

// Own 128 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   state_path = base + 1024  (1024 B)
//   sc         = base + 2048  (256 B)
//   fbuf       = base + 4096  (65536 B)
effect(mmap) fn wdc_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 2048) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(write, mmap) fn wdc_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 119) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 114) + buf_set_byte(b1, 5, 107) + buf_set_byte(b1, 6, 115) + buf_set_byte(b1, 7, 112) +
           buf_set_byte(b1, 8, 97) + buf_set_byte(b1, 9, 99) + buf_set_byte(b1, 10, 101) + buf_set_byte(b1, 11, 45) +
           buf_set_byte(b1, 12, 100) + buf_set_byte(b1, 13, 105) + buf_set_byte(b1, 14, 114) + buf_set_byte(b1, 15, 101) +
           buf_set_byte(b1, 16, 99) + buf_set_byte(b1, 17, 116) + buf_set_byte(b1, 18, 45) + buf_set_byte(b1, 19, 97) +
           buf_set_byte(b1, 20, 117) + buf_set_byte(b1, 21, 100) + buf_set_byte(b1, 22, 105) + buf_set_byte(b1, 23, 116) +
           buf_set_byte(b1, 24, 0) in
  let t1 = wdc_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t2 = roa_is_state_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) + buf_set_byte(b1, 2, 10) in
  let t4 = wpa_is_json_obj(b1, 3) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "WS_DIRECT_AUDIT_SELFTEST=PASS 4/4\n", 34) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "WS_DIRECT_AUDIT_SELFTEST=FAIL\n", 30) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn wdc_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = wdc_put_default_state(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(wdc_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (wdc_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 4096, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 87, 83, 95, 68) in
  let o1 = w24_rob_ob_put4(o0, 73, 82, 69, 67) in
  let o2 = w24_rob_ob_put4(o1, 84, 95, 65, 85) in
  let o3 = w24_rob_ob_put4(o2, 68, 73, 84, 32) in
  let o4 = w24_rob_ob_put4(o3, 115, 116, 97, 116) in
  let o5 = w24_rob_ob_put4(o4, 101, 95, 111, 107) in
  let o6 = w24_rob_ob_put(o5, 61) in
  let o7 = w24_rob_ob_put(o6, 48 + sok) in
  let o8 = w24_rob_ob_put4(o7, 32, 115, 116, 97) in
  let o9 = w24_rob_ob_put4(o8, 116, 101, 95, 98) in
  let oa = w24_rob_ob_put4(o9, 121, 116, 101, 115) in
  let ob = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(oa, 61), sbytes), 10) in
  let fl = w24_rob_ob_flush(ob) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);

// ============================================================================
// --mailbox-restic-prune-audit: read-only pure-GS zero-libc audit for
// server-storage-gc-mailbox-restic-prune.service.
// Validates /var/lib/server-storage-gc/mailbox-restic-prune-required.json via
// O_NOFOLLOW + JSON object check.
// ============================================================================

fn mrp_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 97 && ub(p, 4) == 105 && ub(p, 5) == 108 && ub(p, 6) == 98 && ub(p, 7) == 111 && ub(p, 8) == 120 && ub(p, 9) == 45 && ub(p, 10) == 114 && ub(p, 11) == 101 && ub(p, 12) == 115 && ub(p, 13) == 116 && ub(p, 14) == 105 && ub(p, 15) == 99 && ub(p, 16) == 45 && ub(p, 17) == 112 && ub(p, 18) == 114 && ub(p, 19) == 117 && ub(p, 20) == 110 && ub(p, 21) == 101 && ub(p, 22) == 45 && ub(p, 23) == 97 && ub(p, 24) == 117 && ub(p, 25) == 100 && ub(p, 26) == 105 && ub(p, 27) == 116 && ub(p, 28) == 0) ? 1 : 0;

effect(mmap) fn mrp_put_default_state(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 118) + buf_set_byte(dst, 2, 97) + buf_set_byte(dst, 3, 114) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 108) + buf_set_byte(dst, 6, 105) + buf_set_byte(dst, 7, 98) in
  let _2 = buf_set_byte(dst, 8, 47) + buf_set_byte(dst, 9, 115) + buf_set_byte(dst, 10, 101) + buf_set_byte(dst, 11, 114) in
  let _3 = buf_set_byte(dst, 12, 118) + buf_set_byte(dst, 13, 101) + buf_set_byte(dst, 14, 114) + buf_set_byte(dst, 15, 45) in
  let _4 = buf_set_byte(dst, 16, 115) + buf_set_byte(dst, 17, 116) + buf_set_byte(dst, 18, 111) + buf_set_byte(dst, 19, 114) in
  let _5 = buf_set_byte(dst, 20, 97) + buf_set_byte(dst, 21, 103) + buf_set_byte(dst, 22, 101) + buf_set_byte(dst, 23, 45) in
  let _6 = buf_set_byte(dst, 24, 103) + buf_set_byte(dst, 25, 99) + buf_set_byte(dst, 26, 47) + buf_set_byte(dst, 27, 109) in
  let _7 = buf_set_byte(dst, 28, 97) + buf_set_byte(dst, 29, 105) + buf_set_byte(dst, 30, 108) + buf_set_byte(dst, 31, 98) in
  let _8 = buf_set_byte(dst, 32, 111) + buf_set_byte(dst, 33, 120) + buf_set_byte(dst, 34, 45) + buf_set_byte(dst, 35, 114) in
  let _9 = buf_set_byte(dst, 36, 101) + buf_set_byte(dst, 37, 115) + buf_set_byte(dst, 38, 116) + buf_set_byte(dst, 39, 105) in
  let _a = buf_set_byte(dst, 40, 99) + buf_set_byte(dst, 41, 45) + buf_set_byte(dst, 42, 112) + buf_set_byte(dst, 43, 114) in
  let _b = buf_set_byte(dst, 44, 117) + buf_set_byte(dst, 45, 110) + buf_set_byte(dst, 46, 101) + buf_set_byte(dst, 47, 45) in
  let _c = buf_set_byte(dst, 48, 114) + buf_set_byte(dst, 49, 101) + buf_set_byte(dst, 50, 113) + buf_set_byte(dst, 51, 117) in
  let _d = buf_set_byte(dst, 52, 105) + buf_set_byte(dst, 53, 114) + buf_set_byte(dst, 54, 101) + buf_set_byte(dst, 55, 100) in
  let _e = buf_set_byte(dst, 56, 46) + buf_set_byte(dst, 57, 106) + buf_set_byte(dst, 58, 115) + buf_set_byte(dst, 59, 111) in
  let _f = buf_set_byte(dst, 60, 110) + buf_set_byte(dst, 61, 0) in
  61 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e + _f) & 0);

// Own 128 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   state_path = base + 1024  (1024 B)
//   sc         = base + 2048  (256 B)
//   fbuf       = base + 4096  (65536 B)
effect(mmap) fn mrp_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  roa_is_state_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 2048) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(write, mmap) fn mrp_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 97) +
           buf_set_byte(b1, 4, 105) + buf_set_byte(b1, 5, 108) + buf_set_byte(b1, 6, 98) + buf_set_byte(b1, 7, 111) +
           buf_set_byte(b1, 8, 120) + buf_set_byte(b1, 9, 45) + buf_set_byte(b1, 10, 114) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 115) + buf_set_byte(b1, 13, 116) + buf_set_byte(b1, 14, 105) + buf_set_byte(b1, 15, 99) +
           buf_set_byte(b1, 16, 45) + buf_set_byte(b1, 17, 112) + buf_set_byte(b1, 18, 114) + buf_set_byte(b1, 19, 117) +
           buf_set_byte(b1, 20, 110) + buf_set_byte(b1, 21, 101) + buf_set_byte(b1, 22, 45) + buf_set_byte(b1, 23, 97) +
           buf_set_byte(b1, 24, 117) + buf_set_byte(b1, 25, 100) + buf_set_byte(b1, 26, 105) + buf_set_byte(b1, 27, 116) +
           buf_set_byte(b1, 28, 0) in
  let t1 = mrp_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 116) +
           buf_set_byte(b1, 4, 97) + buf_set_byte(b1, 5, 116) + buf_set_byte(b1, 6, 101) + buf_set_byte(b1, 7, 45) +
           buf_set_byte(b1, 8, 102) + buf_set_byte(b1, 9, 105) + buf_set_byte(b1, 10, 108) + buf_set_byte(b1, 11, 101) +
           buf_set_byte(b1, 12, 0) in
  let t2 = roa_is_state_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 123) + buf_set_byte(b1, 1, 125) + buf_set_byte(b1, 2, 10) in
  let t3 = wpa_is_json_obj(b1, 3) == 1 ? 1 : 0 in
  let _3 = buf_set_byte(b1, 0, 91) + buf_set_byte(b1, 1, 93) + buf_set_byte(b1, 2, 10) in
  let t4 = wpa_is_json_obj(b1, 3) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "MBX_PRUNE_AUDIT_SELFTEST=PASS 4/4\n", 34) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "MBX_PRUNE_AUDIT_SELFTEST=FAIL\n", 30) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn mrp_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = mrp_put_default_state(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(mrp_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (mrp_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = wpa_is_json_obj(base + 4096, sbytes) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 77, 66, 88, 95) in
  let o1 = w24_rob_ob_put4(o0, 80, 82, 85, 78) in
  let o2 = w24_rob_ob_put4(o1, 69, 95, 65, 85) in
  let o3 = w24_rob_ob_put4(o2, 68, 73, 84, 32) in
  let o4 = w24_rob_ob_put4(o3, 115, 116, 97, 116) in
  let o5 = w24_rob_ob_put4(o4, 101, 95, 111, 107) in
  let o6 = w24_rob_ob_put(o5, 61) in
  let o7 = w24_rob_ob_put(o6, 48 + sok) in
  let o8 = w24_rob_ob_put4(o7, 32, 115, 116, 97) in
  let o9 = w24_rob_ob_put4(o8, 116, 101, 95, 98) in
  let oa = w24_rob_ob_put4(o9, 121, 116, 101, 115) in
  let ob = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(oa, 61), sbytes), 10) in
  let fl = w24_rob_ob_flush(ob) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);

// ============================================================================
// --lmkd-watchdog-audit: read-only pure-GS zero-libc preflight for
// globalsystem-android-hub-lmkd-watchdog.service (lmkd_watchdog.py).
// Validates script readability and non-empty content via O_NOFOLLOW.
// ============================================================================

fn lwa_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 108 && ub(p, 3) == 109 && ub(p, 4) == 107 && ub(p, 5) == 100 && ub(p, 6) == 45 && ub(p, 7) == 119 && ub(p, 8) == 97 && ub(p, 9) == 116 && ub(p, 10) == 99 && ub(p, 11) == 104 && ub(p, 12) == 100 && ub(p, 13) == 111 && ub(p, 14) == 103 && ub(p, 15) == 45 && ub(p, 16) == 97 && ub(p, 17) == 117 && ub(p, 18) == 100 && ub(p, 19) == 105 && ub(p, 20) == 116 && ub(p, 21) == 0) ? 1 : 0;

fn lwa_is_script_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 99 && ub(p, 4) == 114 && ub(p, 5) == 105 && ub(p, 6) == 112 && ub(p, 7) == 116 && ub(p, 8) == 0) ? 1 : 0;

effect(mmap) fn lwa_put_default_script(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 115) + buf_set_byte(dst, 2, 114) + buf_set_byte(dst, 3, 118) in
  let _1 = buf_set_byte(dst, 4, 47) + buf_set_byte(dst, 5, 112) + buf_set_byte(dst, 6, 114) + buf_set_byte(dst, 7, 111) in
  let _2 = buf_set_byte(dst, 8, 106) + buf_set_byte(dst, 9, 101) + buf_set_byte(dst, 10, 99) + buf_set_byte(dst, 11, 116) in
  let _3 = buf_set_byte(dst, 12, 115) + buf_set_byte(dst, 13, 47) + buf_set_byte(dst, 14, 103) + buf_set_byte(dst, 15, 108) in
  let _4 = buf_set_byte(dst, 16, 111) + buf_set_byte(dst, 17, 98) + buf_set_byte(dst, 18, 97) + buf_set_byte(dst, 19, 108) in
  let _5 = buf_set_byte(dst, 20, 115) + buf_set_byte(dst, 21, 121) + buf_set_byte(dst, 22, 115) + buf_set_byte(dst, 23, 116) in
  let _6 = buf_set_byte(dst, 24, 101) + buf_set_byte(dst, 25, 109) + buf_set_byte(dst, 26, 45) + buf_set_byte(dst, 27, 97) in
  let _7 = buf_set_byte(dst, 28, 110) + buf_set_byte(dst, 29, 100) + buf_set_byte(dst, 30, 114) + buf_set_byte(dst, 31, 111) in
  let _8 = buf_set_byte(dst, 32, 105) + buf_set_byte(dst, 33, 100) + buf_set_byte(dst, 34, 45) + buf_set_byte(dst, 35, 104) in
  let _9 = buf_set_byte(dst, 36, 117) + buf_set_byte(dst, 37, 98) + buf_set_byte(dst, 38, 47) + buf_set_byte(dst, 39, 98) in
  let _a = buf_set_byte(dst, 40, 105) + buf_set_byte(dst, 41, 110) + buf_set_byte(dst, 42, 47) + buf_set_byte(dst, 43, 108) in
  let _b = buf_set_byte(dst, 44, 109) + buf_set_byte(dst, 45, 107) + buf_set_byte(dst, 46, 100) + buf_set_byte(dst, 47, 95) in
  let _c = buf_set_byte(dst, 48, 119) + buf_set_byte(dst, 49, 97) + buf_set_byte(dst, 50, 116) + buf_set_byte(dst, 51, 99) in
  let _d = buf_set_byte(dst, 52, 104) + buf_set_byte(dst, 53, 100) + buf_set_byte(dst, 54, 111) + buf_set_byte(dst, 55, 103) in
  let _e = buf_set_byte(dst, 56, 46) + buf_set_byte(dst, 57, 112) + buf_set_byte(dst, 58, 121) + buf_set_byte(dst, 59, 0) in
  59 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _a + _b + _c + _d + _e) & 0);

// Own 128 KiB mmap layout:
//   0: argc, 8: skip, 16: err, 24: selftest, 32: dry_run
//   script_path = base + 1024  (1024 B)
//   sc          = base + 2048  (256 B)
//   fbuf        = base + 4096  (65536 B)
effect(mmap) fn lwa_parse_arg_step(acc:int, i:int, base:int) -> int =
  let skip = buf_u64(base, 8) in
  skip == 1 ? (let _w = buf_set_u64(base, 8, 0) in acc + (_w & 0)) :
  let err = buf_u64(base, 16) in
  err != 0 ? acc :
  let idx = i + 2 in
  let argc = buf_u64(base, 0) in
  let p = cli_argv_ptr(idx) in
  sogc_is_dry_run(p) == 1 ? (let _w = buf_set_u64(base, 32, 1) in acc + (_w & 0)) :
  w24_rob_is_selftest_arg(p) == 1 ? (let _w = buf_set_u64(base, 24, 1) in acc + (_w & 0)) :
  lwa_is_script_arg(p) == 1 ? (
    idx + 1 >= argc ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let dp = cli_argv_ptr(idx + 1) in
    let dlen = bslice_cstr_len(dp, 1024) in
    (dlen <= 0 || dlen >= 1024) ? (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0)) :
    let _c = sogc_copy_cstr(base + 1024, dp, dlen, base + 2048) in
    let _w = buf_set_u64(base, 8, 1) in
    acc + ((_c + _w) & 0)
  ) :
  (let _w = buf_set_u64(base, 16, 1) in acc + (_w & 0));

effect(write, mmap) fn lwa_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 108) + buf_set_byte(b1, 3, 109) +
           buf_set_byte(b1, 4, 107) + buf_set_byte(b1, 5, 100) + buf_set_byte(b1, 6, 45) + buf_set_byte(b1, 7, 119) +
           buf_set_byte(b1, 8, 97) + buf_set_byte(b1, 9, 116) + buf_set_byte(b1, 10, 99) + buf_set_byte(b1, 11, 104) +
           buf_set_byte(b1, 12, 100) + buf_set_byte(b1, 13, 111) + buf_set_byte(b1, 14, 103) + buf_set_byte(b1, 15, 45) +
           buf_set_byte(b1, 16, 97) + buf_set_byte(b1, 17, 117) + buf_set_byte(b1, 18, 100) + buf_set_byte(b1, 19, 105) +
           buf_set_byte(b1, 20, 116) + buf_set_byte(b1, 21, 0) in
  let t1 = lwa_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 99) +
           buf_set_byte(b1, 4, 114) + buf_set_byte(b1, 5, 105) + buf_set_byte(b1, 6, 112) + buf_set_byte(b1, 7, 116) +
           buf_set_byte(b1, 8, 0) in
  let t2 = lwa_is_script_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 100) + buf_set_byte(b1, 3, 114) +
           buf_set_byte(b1, 4, 121) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 114) + buf_set_byte(b1, 7, 117) +
           buf_set_byte(b1, 8, 110) + buf_set_byte(b1, 9, 0) in
  let t3 = sogc_is_dry_run(b1) in
  let _3 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 98) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 103) + buf_set_byte(b1, 5, 117) + buf_set_byte(b1, 6, 115) + buf_set_byte(b1, 7, 0) in
  let t4 = lwa_is_mode_arg(b1) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "LMKD_WD_AUDIT_SELFTEST=PASS 4/4\n", 32) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "LMKD_WD_AUDIT_SELFTEST=FAIL\n", 28) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn lwa_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = lwa_put_default_script(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(lwa_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (lwa_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = sbytes > 0 ? 1 : 0 in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 76, 77, 75, 68) in
  let o1 = w24_rob_ob_put4(o0, 95, 87, 68, 95) in
  let o2 = w24_rob_ob_put4(o1, 65, 85, 68, 73) in
  let o3 = w24_rob_ob_put4(o2, 84, 32, 115, 99) in
  let o4 = w24_rob_ob_put4(o3, 114, 105, 112, 116) in
  let o5 = w24_rob_ob_put4(o4, 95, 111, 107, 61) in
  let o6 = w24_rob_ob_put(o5, 48 + sok) in
  let o7 = w24_rob_ob_put4(o6, 32, 98, 121, 116) in
  let o8 = w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o7, 101), 115), 61) in
  let o9 = w24_rob_ob_put(w24_rob_ob_put_int(o8, sbytes), 10) in
  let fl = w24_rob_ob_flush(o9) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);


// --mx2-csr-sync-audit: read-only pure-GS zero-libc preflight for
// globalsystem-mail-de3-mx2-csr-sync.service (de2-mx2-csr-renew.py).
// Flags: --mx2-csr-sync-audit [--dry-run] [--selftest] [--script <path>]
// Exit: 0=ok, 1=missing/empty, 64=bad CLI/unreadable.
fn mxr_is_mode_arg(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 109 && ub(p, 3) == 120 && ub(p, 4) == 50 && ub(p, 5) == 45 && ub(p, 6) == 99 && ub(p, 7) == 115 && ub(p, 8) == 114 && ub(p, 9) == 45 && ub(p, 10) == 115 && ub(p, 11) == 121 && ub(p, 12) == 110 && ub(p, 13) == 99 && ub(p, 14) == 45 && ub(p, 15) == 97 && ub(p, 16) == 117 && ub(p, 17) == 100 && ub(p, 18) == 105 && ub(p, 19) == 116 && ub(p, 20) == 0) ? 1 : 0;

effect(mmap) fn mxr_put_default_script(dst:int) -> int =
  let _u0 = buf_set_u64(dst, 0, 8028905689209401135) in
  let _u1 = buf_set_u64(dst, 8, 7310595060593877346) in
  let _u2 = buf_set_u64(dst, 16, 8083236106061819245) in
  let _u3 = buf_set_u64(dst, 24, 3417513515029913964) in
  let _u4 = buf_set_u64(dst, 32, 3418921936924866669) in
  let _u5 = buf_set_u64(dst, 40, 3419479399071905123) in
  let _u6 = buf_set_u64(dst, 48, 3256797890847335780) in
  let _u7 = buf_set_u64(dst, 56, 7308890786332046179) in
  let _u8 = buf_set_u64(dst, 64, 2037395063) in
  68 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8) & 0);

effect(write, mmap) fn mxr_selftest(base:int) -> int =
  let b1 = base + 2048 in
  let _0 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 109) + buf_set_byte(b1, 3, 120) +
           buf_set_byte(b1, 4, 50) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 99) + buf_set_byte(b1, 7, 115) +
           buf_set_byte(b1, 8, 114) + buf_set_byte(b1, 9, 45) + buf_set_byte(b1, 10, 115) + buf_set_byte(b1, 11, 121) +
           buf_set_byte(b1, 12, 110) + buf_set_byte(b1, 13, 99) + buf_set_byte(b1, 14, 45) + buf_set_byte(b1, 15, 97) +
           buf_set_byte(b1, 16, 117) + buf_set_byte(b1, 17, 100) + buf_set_byte(b1, 18, 105) + buf_set_byte(b1, 19, 116) +
           buf_set_byte(b1, 20, 0) in
  let t1 = mxr_is_mode_arg(b1) in
  let _1 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 115) + buf_set_byte(b1, 3, 99) +
           buf_set_byte(b1, 4, 114) + buf_set_byte(b1, 5, 105) + buf_set_byte(b1, 6, 112) + buf_set_byte(b1, 7, 116) +
           buf_set_byte(b1, 8, 0) in
  let t2 = lwa_is_script_arg(b1) in
  let _2 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 100) + buf_set_byte(b1, 3, 114) +
           buf_set_byte(b1, 4, 121) + buf_set_byte(b1, 5, 45) + buf_set_byte(b1, 6, 114) + buf_set_byte(b1, 7, 117) +
           buf_set_byte(b1, 8, 110) + buf_set_byte(b1, 9, 0) in
  let t3 = sogc_is_dry_run(b1) in
  let _3 = buf_set_byte(b1, 0, 45) + buf_set_byte(b1, 1, 45) + buf_set_byte(b1, 2, 98) + buf_set_byte(b1, 3, 111) +
           buf_set_byte(b1, 4, 103) + buf_set_byte(b1, 5, 117) + buf_set_byte(b1, 6, 115) + buf_set_byte(b1, 7, 0) in
  let t4 = mxr_is_mode_arg(b1) == 0 ? 1 : 0 in
  let _s = (_0 + _1 + _2 + _3) & 0 in
  (t1 == 1 && t2 == 1 && t3 == 1 && t4 == 1) ? (
    let w = sys_write(1, "MX2_CSR_AUDIT_SELFTEST=PASS 4/4\n", 32) in
    0 + (_s + (w & 0))
  ) : (
    let w = sys_write(2, "MX2_CSR_AUDIT_SELFTEST=FAIL\n", 28) in
    1 + (_s + (w & 0))
  );

effect(openat, read, close, write, mmap) fn mxr_run(st:int, argc:int) -> int =
  let base = sys_mmap_rw(131072) in
  base < 0 ? 64 :
  let _d0 = mxr_put_default_script(base + 1024) in
  let _i0 = buf_set_u64(base, 0, argc) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, 0) + buf_set_u64(base, 24, 0) in
  let _i1 = buf_set_u64(base, 32, 0) in
  let _pa = argc > 2 ? iterate(lwa_parse_arg_step, argc - 2, 0, base) : 0 in
  let _is = (_d0 + _i0 + _i1 + _pa) & 0 in
  buf_u64(base, 16) != 0 ? (64 + _is) :
  buf_u64(base, 24) == 1 ? (mxr_selftest(base) + _is) :
  let sbytes = tra_read_64k(base + 1024, base + 4096) in
  sbytes < 0 ? (64 + _is) :
  let sok = sbytes > 0 ? 1 : 0 in
  let o0 = w24_rob_ob_put4(w34_rob_sset(st, 0, 0), 77, 88, 50, 95) in
  let o1 = w24_rob_ob_put4(o0, 67, 83, 82, 95) in
  let o2 = w24_rob_ob_put4(o1, 65, 85, 68, 73) in
  let o3 = w24_rob_ob_put4(o2, 84, 32, 115, 99) in
  let o4 = w24_rob_ob_put4(o3, 114, 105, 112, 116) in
  let o5 = w24_rob_ob_put4(o4, 95, 111, 107, 61) in
  let o6 = w24_rob_ob_put(o5, 48 + sok) in
  let o7 = w24_rob_ob_put4(o6, 32, 98, 121, 116) in
  let o8 = w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o7, 101), 115), 61) in
  let o9 = w24_rob_ob_put(w24_rob_ob_put_int(o8, sbytes), 10) in
  let fl = w24_rob_ob_flush(o9) in
  (sok == 1 ? 0 : 1) + ((_is + fl) & 0);

effect(openat, read, getdents64, close, write, mmap, exit_group, lstat, clock_gettime, unlinkat, rename) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(4194304) in
  st < 0 ? sys_exit(201) :
  let a1 = cli_argv_ptr(1) in
  w24_rob_is_selftest_arg(a1) == 1 ? (
    let rc = run_selftest(st) in
    sys_exit(rc)
  ) :
  is_state_orphan_gc(a1) == 1 ? (
    let rc = sogc_run(st, argc) in
    sys_exit(rc)
  ) :
  is_project_namespace_audit(a1) == 1 ? (
    let rc = pna_run(st, argc) in
    sys_exit(rc)
  ) :
  is_convergence_audit(a1) == 1 ? (
    let rc = cva_run(st, argc) in
    sys_exit(rc)
  ) :
  is_disk_census_preflight(a1) == 1 ? (
    let rc = dcp_run(st, argc) in
    sys_exit(rc)
  ) :
  gga_is_mode_arg(a1) == 1 ? (
    let rc = gga_run(st, argc) in
    sys_exit(rc)
  ) :
  gba_is_mode_arg(a1) == 1 ? (
    let rc = gba_run(st, argc) in
    sys_exit(rc)
  ) :
  wpa_is_mode_arg(a1) == 1 ? (
    let rc = wpa_run(st, argc) in
    sys_exit(rc)
  ) :
  mra_is_mode_arg(a1) == 1 ? (
    let rc = mra_run(st, argc) in
    sys_exit(rc)
  ) :
  wbp_is_mode_arg(a1) == 1 ? (
    let rc = wbp_run(st, argc) in
    sys_exit(rc)
  ) :
  msa_is_mode_arg(a1) == 1 ? (
    let rc = msa_run(st, argc) in
    sys_exit(rc)
  ) :
  roa_is_mode_arg(a1) == 1 ? (
    let rc = roa_run(st, argc) in
    sys_exit(rc)
  ) :
  tra_is_mode_arg(a1) == 1 ? (
    let rc = tra_run(st, argc) in
    sys_exit(rc)
  ) :
  mdm_is_mode_arg(a1) == 1 ? (
    let rc = mdm_run(st, argc) in
    sys_exit(rc)
  ) :
  mgs_is_mode_arg(a1) == 1 ? (
    let rc = mgs_run(st, argc) in
    sys_exit(rc)
  ) :
  wdc_is_mode_arg(a1) == 1 ? (
    let rc = wdc_run(st, argc) in
    sys_exit(rc)
  ) :
  mrp_is_mode_arg(a1) == 1 ? (
    let rc = mrp_run(st, argc) in
    sys_exit(rc)
  ) :
  lwa_is_mode_arg(a1) == 1 ? (
    let rc = lwa_run(st, argc) in
    sys_exit(rc)
  ) :
  mxr_is_mode_arg(a1) == 1 ? (
    let rc = mxr_run(st, argc) in
    sys_exit(rc)
  ) :
  hca_is_mode_arg(a1) == 1 ? (
    let rc = hca_run(st, argc) in
    sys_exit(rc)
  ) :
  gso_is_mode_arg(a1) == 1 ? (
    let rc = gso_run(st, argc) in
    sys_exit(rc)
  ) :
  gwc_is_mode_arg(a1) == 1 ? (
    let rc = gwc_run(st, argc) in
    sys_exit(rc)
  ) :
  ict_is_mode_arg(a1) == 1 ? (
    let rc = ict_run(st, argc) in
    sys_exit(rc)
  ) :
  is_scan_pqc_only(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 20, 0), 24, 0), 32, 1) in
    let h = iterate(ghyg_scan_args_step, argc - 2, 0, s0) in
    let err = w24_rob_sget(s0 + (h & 0), 24) in
    let hits = w24_rob_sget(s0, 20) in
    let o0 = w24_rob_ob_put4(w34_rob_sset(s0, 0, 0), 80, 81, 67, 95) in
    let o1 = (err == 0 && hits == 0) ? w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o0, 79), 75), 10) :
             w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o0, 70, 65, 73, 76), hits), 32), err), 10) in
    let fl = w24_rob_ob_flush(o1) in
    sys_exit((err != 0 ? 2 : hits > 0 ? 1 : 0) + (fl & 0))
  ) :
  is_scan_openat_nf(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 20, 0), 24, 0), 32, 2) in
    let h = iterate(ghyg_scan_args_step, argc - 2, 0, s0) in
    let err = w24_rob_sget(s0 + (h & 0), 24) in
    let hits = w24_rob_sget(s0, 20) in
    let o0 = w24_rob_ob_put4(w34_rob_sset(s0, 0, 0), 79, 65, 95, 78) in
    let o1 = w24_rob_ob_put4(o0, 70, 95, (err == 0 && hits == 0) ? 79 : 70, (err == 0 && hits == 0) ? 75 : 65) in
    let o2 = (err == 0 && hits == 0) ? w24_rob_ob_put(o1, 10) :
             w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put(w24_rob_ob_put(o1, 73), 76), 32), hits), 32), err), 10) in
    let fl = w24_rob_ob_flush(o2) in
    sys_exit((err != 0 ? 2 : hits > 0 ? 1 : 0) + (fl & 0))
  ) :
  is_scan_net_timeout(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 20, 0), 24, 0), 32, 3) in
    let h = iterate(ghyg_scan_args_step, argc - 2, 0, s0) in
    let err = w24_rob_sget(s0 + (h & 0), 24) in
    let hits = w24_rob_sget(s0, 20) in
    let o0 = w24_rob_ob_put4(w34_rob_sset(s0, 0, 0), 78, 84, 95, (err == 0 && hits == 0) ? 79 : 70) in
    let o1 = (err == 0 && hits == 0) ? w24_rob_ob_put(w24_rob_ob_put(o0, 75), 10) :
             w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o0, 65, 73, 76, 32), hits), 32), err), 10) in
    let fl = w24_rob_ob_flush(o1) in
    sys_exit((err != 0 ? 2 : hits > 0 ? 1 : 0) + (fl & 0))
  ) :
  is_scan_syswrite_all(a1) == 1 ? (
    argc < 3 ? (
      let w = sys_write(2, "FAIL[scan-syswrite-all]: missing file path args | WHY: no .gs files supplied | FIX: pass .gs paths after scan-syswrite-all\n", 123) in
      sys_exit(201 + (w & 0))
    ) :
    let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 20, 0), 24, 0), 32, 4) in
    let h = iterate(ghyg_scan_args_step, argc - 2, 0, s0) in
    let err = w24_rob_sget(s0 + (h & 0), 24) in
    let hits = w24_rob_sget(s0, 20) in
    (err == 0 && hits == 0) ? (
      let w = sys_write(1, "SW_OK\n", 6) in
      sys_exit(0 + (w & 0))
    ) : (
      let o0 = w24_rob_ob_put4(w34_rob_sset(s0, 0, 0), 83, 87, 95, 70) in
      let o1 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o0, 65, 73, 76, 32), hits), 32), err), 10) in
      let fl = w24_rob_ob_flush(o1) in
      let w = sys_write(2, "FAIL[scan-syswrite-all]: raw socket sys_write or missing write_all_step() | WHY: short writes/EINTR/EAGAIN corrupt sockets | FIX: use buffered iterate write_all_step()\n", 168) in
      sys_exit((err != 0 ? 2 : 1) + ((fl + w) & 0))
    )
  ) :
  is_scan_slteshka_gw(a1) == 1 ? (
    argc < 3 ? (let w = sys_write(2, "FAIL[scan-slteshka-gw]: missing file path arg | WHY: no gateway .gs path supplied | FIX: pass path after scan-slteshka-gw\n", 122) in sys_exit(201 + (w & 0))) :
    let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 20, 0), 24, 0), 32, 5) in
    let h = iterate(ghyg_scan_args_step, argc - 2, 0, s0) in
    let err = w24_rob_sget(s0 + (h & 0), 24) in
    let hits = w24_rob_sget(s0, 20) in
    (err == 0 && hits == 0) ? (let w = sys_write(1, "SL_GW_OK\n", 9) in sys_exit(0 + (w & 0))) :
    (let w = sys_write(2, "FAIL[scan-slteshka-gw]: policy token missing or openat( found | WHY: gateway requires write_all/EINTR/EAGAIN/drain/SIGPIPE without openat | FIX: restore guards in slteshka_gateway_http.gs\n", 188) in sys_exit((err != 0 ? 2 : 1) + (w & 0)))
  ) :
  is_scan_slteshka_mp(a1) == 1 ? (
    argc < 3 ? (let w = sys_write(2, "FAIL[scan-slteshka-mp]: missing file path arg | WHY: no mesh probe .gs path supplied | FIX: pass path after scan-slteshka-mp\n", 125) in sys_exit(201 + (w & 0))) :
    let s0 = w34_rob_sset(w34_rob_sset(w34_rob_sset(st, 20, 0), 24, 0), 32, 6) in
    let h = iterate(ghyg_scan_args_step, argc - 2, 0, s0) in
    let err = w24_rob_sget(s0 + (h & 0), 24) in
    let hits = w24_rob_sget(s0, 20) in
    (err == 0 && hits == 0) ? (let w = sys_write(1, "SL_MP_OK\n", 9) in sys_exit(0 + (w & 0))) :
    (let w = sys_write(2, "FAIL[scan-slteshka-mp]: policy token missing or openat( found | WHY: mesh probe requires mp_write_all/mp_ignore_sigpipe without openat | FIX: restore guards in slteshka_mesh_probe.gs\n", 183) in sys_exit((err != 0 ? 2 : 1) + (w & 0)))
  ) :
  is_expect_stdin(a1) == 1 ? (
    argc < 3 ? (let w = sys_write(2, "FAIL[expect-stdin]: missing or empty token arg | WHY: needle token is required (1..255 B) | FIX: pass token after expect-stdin\n", 127) in sys_exit(201 + (w & 0))) :
    let tp = cli_argv_ptr(2) in
    let tl = bslice_cstr_len(tp, 256) in
    (tl <= 0 || tl >= 256) ? (let w = sys_write(2, "FAIL[expect-stdin]: missing or empty token arg | WHY: needle token is required (1..255 B) | FIX: pass token after expect-stdin\n", 127) in sys_exit(201 + (w & 0))) :
    let s0 = w34_rob_sset(reset_counts(st), 3, 0) in
    let n = iterate(read_stdin_step, 1024, 0, s0) in
    let ok = ghyg_expect_buf(s0, n, tp, tl) in
    ok == 1 ? (let w = sys_write(1, "EXPECT_OK\n", 10) in sys_exit(0 + (w & 0))) :
    (let w = sys_write(2, "FAIL[expect-stdin]: expected token not found in stdin | WHY: selftest output did not match contract | FIX: inspect tool --selftest output\n", 138) in sys_exit(1 + (w & 0)))
  ) :
  is_filter_mode100644(a1) == 1 ? (
    let s0 = w34_rob_sset(reset_counts(st), 3, 0) in
    let n = iterate(read_stdin_step, 1024, 0, s0) in
    let cnt = ghyg_filter_mode100644_buf(s0, n, 1) in
    cnt > 0 ? sys_exit(0) :
    (let w = sys_write(2, "FAIL[filter-mode100644]: no 100644 entries in stdin | WHY: expected git ls-files -s output with regular files | FIX: pipe git ls-files -s '*.gs' into filter-mode100644\n", 168) in sys_exit(1 + (w & 0)))
  ) :
  is_audit_tmp(a1) == 1 ? (
    argc < 4 ? sys_exit(201) :
    let dirp = cli_argv_ptr(2) in
    let max_gs = w24_rob_parse_uint(cli_argv_ptr(3)) in
    let fd = sys_openat(0 - 100, dirp, 589824, 0) in
    fd < 0 ? sys_exit(201) :
    let s0 = w34_rob_sset(w34_rob_sset(reset_counts(st), 2, fd), 3, 0) in
    let lp = iterate(getdents_loop_step, 512, 0, s0) in
    let cl = sys_close(fd + (lp & 0)) in
    let gs_cnt = w24_rob_sget(s0 + (cl & 0), 5) in
    let ok = gs_cnt <= max_gs ? 1 : 0 in
    let o0 = w24_rob_ob_put4(w34_rob_sset(s0, 0, 0), 71, 83, 95, 72) in
    let o1 = w24_rob_ob_put4(o0, 89, 71, 95, ok == 1 ? 79 : 70) in
    let o2 = ok == 1 ? w24_rob_ob_put(o1, 75) : w24_rob_ob_put4(o1, 65, 73, 76, 32) in
    let o3 = w24_rob_ob_put_int(w24_rob_ob_put4(o2, 32, 116, 111, 61), w24_rob_sget(s0, 4)) in
    let o4 = w24_rob_ob_put_int(w24_rob_ob_put4(o3, 32, 103, 115, 61), gs_cnt) in
    let o5 = w24_rob_ob_put(w24_rob_ob_put_int(w24_rob_ob_put4(o4, 32, 109, 120, 61), max_gs), 10) in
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
