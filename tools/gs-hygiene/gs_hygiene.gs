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

/// Step helper for bounded C-string length scan.
fn ghyg_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ub(p, i) == 0 ? i : acc);

/// Return bounded length of NUL-terminated string.
fn ghyg_cstr_len(p:int) -> int =
  let r = iterate(ghyg_cstr_len_step, 4096, 0 - 1, p) in
  r < 0 ? 0 : r;

/// Advance past leading "./" path prefix.
fn ghyg_skip_dotslash(p:int) -> int =
  (ub(p, 0) == 46 && ub(p, 1) == 47) ? (p + 2) : p;

/// Return 1 if NUL-terminated path ends with ".gs".
fn ghyg_ends_gs(p:int) -> int =
  let n = ghyg_cstr_len(p) in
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
  let n = ghyg_cstr_len(p) in
  (n >= 22 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==115 && ub(p,10)==121 && ub(p,11)==109 && ub(p,12)==98 && ub(p,13)==111 && ub(p,14)==108 && ub(p,15)==45 && ub(p,16)==115 && ub(p,17)==116 && ub(p,18)==111 && ub(p,19)==114 && ub(p,20)==101 && ub(p,21)==47) ? 1 :
  (n >= 23 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==115 && ub(p,7)==108 && ub(p,8)==116 && ub(p,9)==101 && ub(p,10)==115 && ub(p,11)==104 && ub(p,12)==107 && ub(p,13)==97 && ub(p,14)==45 && ub(p,15)==103 && ub(p,16)==97 && ub(p,17)==116 && ub(p,18)==101 && ub(p,19)==119 && ub(p,20)==97 && ub(p,21)==121 && ub(p,22)==47) ? 1 :
  (n == 44 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==99 && ub(p,10)==105 && ub(p,11)==47 && ub(p,12)==103 && ub(p,13)==115 && ub(p,14)==95 && ub(p,15)==99 && ub(p,16)==97 && ub(p,17)==110 && ub(p,18)==111 && ub(p,19)==110 && ub(p,20)==95 && ub(p,21)==112 && ub(p,22)==97 && ub(p,23)==116 && ub(p,24)==104 && ub(p,25)==95 && ub(p,26)==97 && ub(p,27)==110 && ub(p,28)==100 && ub(p,29)==95 && ub(p,30)==105 && ub(p,31)==109 && ub(p,32)==112 && ub(p,33)==111 && ub(p,34)==114 && ub(p,35)==116 && ub(p,36)==95 && ub(p,37)==103 && ub(p,38)==97 && ub(p,39)==116 && ub(p,40)==101 && ub(p,41)==46 && ub(p,42)==103 && ub(p,43)==115) ? 1 :
  (n == 37 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==103 && ub(p,10)==115 && ub(p,11)==111 && ub(p,12)==45 && ub(p,13)==108 && ub(p,14)==105 && ub(p,15)==110 && ub(p,16)==107 && ub(p,17)==101 && ub(p,18)==114 && ub(p,19)==47 && ub(p,20)==103 && ub(p,21)==115 && ub(p,22)==95 && ub(p,23)==111 && ub(p,24)==51 && ub(p,25)==50 && ub(p,26)==95 && ub(p,27)==98 && ub(p,28)==97 && ub(p,29)==99 && ub(p,30)==107 && ub(p,31)==101 && ub(p,32)==110 && ub(p,33)==100 && ub(p,34)==46 && ub(p,35)==103 && ub(p,36)==115) ? 1 :
  (n == 50 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==115 && ub(p,10)==119 && ub(p,11)==97 && ub(p,12)==114 && ub(p,13)==109 && ub(p,14)==45 && ub(p,15)==100 && ub(p,16)==97 && ub(p,17)==101 && ub(p,18)==109 && ub(p,19)==111 && ub(p,20)==110 && ub(p,21)==47 && ub(p,22)==103 && ub(p,23)==115 && ub(p,24)==100 && ub(p,25)==95 && ub(p,26)==98 && ub(p,27)==114 && ub(p,28)==105 && ub(p,29)==100 && ub(p,30)==103 && ub(p,31)==101 && ub(p,32)==95 && ub(p,33)==108 && ub(p,34)==101 && ub(p,35)==97 && ub(p,36)==115 && ub(p,37)==101 && ub(p,38)==95 && ub(p,39)==104 && ub(p,40)==97 && ub(p,41)==108 && ub(p,42)==102 && ub(p,43)==111 && ub(p,44)==112 && ub(p,45)==101 && ub(p,46)==110 && ub(p,47)==46 && ub(p,48)==103 && ub(p,49)==115) ? 1 :
  (n == 39 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==102 && ub(p,10)==108 && ub(p,11)==101 && ub(p,12)==101 && ub(p,13)==116 && ub(p,14)==45 && ub(p,15)==109 && ub(p,16)==111 && ub(p,17)==110 && ub(p,18)==105 && ub(p,19)==116 && ub(p,20)==111 && ub(p,21)==114 && ub(p,22)==47 && ub(p,23)==103 && ub(p,24)==115 && ub(p,25)==95 && ub(p,26)==117 && ub(p,27)==110 && ub(p,28)==105 && ub(p,29)==116 && ub(p,30)==95 && ub(p,31)==100 && ub(p,32)==114 && ub(p,33)==105 && ub(p,34)==102 && ub(p,35)==116 && ub(p,36)==46 && ub(p,37)==103 && ub(p,38)==115) ? 1 :
  (n == 52 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==102 && ub(p,10)==108 && ub(p,11)==101 && ub(p,12)==101 && ub(p,13)==116 && ub(p,14)==45 && ub(p,15)==109 && ub(p,16)==111 && ub(p,17)==110 && ub(p,18)==105 && ub(p,19)==116 && ub(p,20)==111 && ub(p,21)==114 && ub(p,22)==47 && ub(p,23)==103 && ub(p,24)==115 && ub(p,25)==95 && ub(p,26)==116 && ub(p,27)==117 && ub(p,28)==110 && ub(p,29)==110 && ub(p,30)==101 && ub(p,31)==108 && ub(p,32)==95 && ub(p,33)==114 && ub(p,34)==101 && ub(p,35)==115 && ub(p,36)==105 && ub(p,37)==108 && ub(p,38)==105 && ub(p,39)==101 && ub(p,40)==110 && ub(p,41)==99 && ub(p,42)==101 && ub(p,43)==95 && ub(p,44)==97 && ub(p,45)==117 && ub(p,46)==100 && ub(p,47)==105 && ub(p,48)==116 && ub(p,49)==46 && ub(p,50)==103 && ub(p,51)==115) ? 1 :
  (n == 45 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==102 && ub(p,10)==108 && ub(p,11)==101 && ub(p,12)==101 && ub(p,13)==116 && ub(p,14)==45 && ub(p,15)==109 && ub(p,16)==111 && ub(p,17)==110 && ub(p,18)==105 && ub(p,19)==116 && ub(p,20)==111 && ub(p,21)==114 && ub(p,22)==47 && ub(p,23)==103 && ub(p,24)==115 && ub(p,25)==95 && ub(p,26)==101 && ub(p,27)==110 && ub(p,28)==116 && ub(p,29)==114 && ub(p,30)==121 && ub(p,31)==112 && ub(p,32)==111 && ub(p,33)==105 && ub(p,34)==110 && ub(p,35)==116 && ub(p,36)==95 && ub(p,37)==103 && ub(p,38)==117 && ub(p,39)==97 && ub(p,40)==114 && ub(p,41)==100 && ub(p,42)==46 && ub(p,43)==103 && ub(p,44)==115) ? 1 :
  (n == 46 && ub(p,0)==116 && ub(p,1)==111 && ub(p,2)==111 && ub(p,3)==108 && ub(p,4)==115 && ub(p,5)==47 && ub(p,6)==103 && ub(p,7)==115 && ub(p,8)==45 && ub(p,9)==102 && ub(p,10)==108 && ub(p,11)==101 && ub(p,12)==101 && ub(p,13)==116 && ub(p,14)==45 && ub(p,15)==109 && ub(p,16)==111 && ub(p,17)==110 && ub(p,18)==105 && ub(p,19)==116 && ub(p,20)==111 && ub(p,21)==114 && ub(p,22)==47 && ub(p,23)==103 && ub(p,24)==115 && ub(p,25)==95 && ub(p,26)==102 && ub(p,27)==108 && ub(p,28)==101 && ub(p,29)==101 && ub(p,30)==116 && ub(p,31)==95 && ub(p,32)==109 && ub(p,33)==97 && ub(p,34)==110 && ub(p,35)==105 && ub(p,36)==102 && ub(p,37)==101 && ub(p,38)==115 && ub(p,39)==116 && ub(p,40)==95 && ub(p,41)==103 && ub(p,42)==99 && ub(p,43)==46 && ub(p,44)==103 && ub(p,45)==115) ? 1 :
  0;

/// Return 1 if path is under tools/slteshka-gateway/.
fn ghyg_is_slteshka_gw(raw_p:int) -> int =
  let p = ghyg_skip_dotslash(raw_p) in
  let n = ghyg_cstr_len(p) in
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

effect(openat, read, close, mmap) fn ghyg_scan_args_step(acc:int, idx:int, st:int) -> int =
  let ai = idx + 2 in
  ai >= cli_argc() ? acc :
  let p = cli_argv_ptr(ai) in
  let mode = w24_rob_sget(st, 32) in
  (mode == 2 && ghyg_oa_is_excluded(p) == 1) ? acc :
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? (let u = w34_rob_sset(st, 24, 1) in acc + (u & 0)) :
  let s0 = w34_rob_sset(w34_rob_sset(st, 2, fd), 3, 0) in
  let n = iterate(ghyg_read_fd_step, 1024, 0, s0) in
  let cl = sys_close(fd) in
  let h = mode == 1 ? ghyg_pqc_scan_buf(s0 + (cl & 0), n, ghyg_ends_gs(p)) :
          mode == 2 ? ghyg_oa_scan_buf(s0 + (cl & 0), n) :
          ghyg_nt_scan_buf(s0 + (cl & 0), n, ghyg_is_slteshka_gw(p)) in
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
  let pass = w24_rob_sget(s17, 18) in
  let fail = w24_rob_sget(s17, 19) in
  let o0 = w24_rob_ob_put4(w34_rob_sset(s17, 0, 0), 71, 83, 95, 72) in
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
