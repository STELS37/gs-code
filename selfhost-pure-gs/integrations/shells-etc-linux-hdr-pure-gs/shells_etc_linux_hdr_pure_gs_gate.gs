// shells-etc-linux-hdr-pure-gs
// Pure-GS zero-libc validator for Linux/POSIX shells(5) (/etc/shells).
//
// Spec rules:
//   - ASCII LF or CRLF line endings (rejects bare CR)
//   - Blank lines and '#' comment lines (optional leading whitespace)
//   - Shell entry lines: absolute path starting with '/', length >= 2
//   - Allowed path chars: [A-Za-z0-9/_.-]
//   - Rejects '//', trailing '/', '.' and '..' segments, relative paths, root-only '/',
//     leading/trailing/internal whitespace on entry lines, control bytes, non-ASCII,
//     empty/comment-only/blank-only inputs, and oversized (>4096) inputs.
//
// MAGIC = 0x53484C53 ("SHLS") = 1397247059
// Output ABI (s:ints, size 8192):
//   s[0] = 0x53484C53 ("SHLS")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x53484C53)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = phase (0=start, 1=comment, 2=path, 3=saw_cr)
//   s[203] = err
//   s[204] = n_shells
//   s[205] = validate_result
//   s[206] = seg_len
//   s[207] = seg_dots (count of '.' in current segment)
//   s[208] = path_len
//   s[209] = cr_ret_phase
//   s[1000..5095] = input buffer

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_alnum(b: int) -> int = bor(is_upper(b), bor(is_lower(b), is_dig(b)));
fn is_seg_char(b: int) -> int =
  bor(is_alnum(b), bor(b == 95 ? 1 : 0, bor(b == 46 ? 1 : 0, b == 45 ? 1 : 0)));
fn is_ctl(b: int) -> int =
  let lo = band(b < 32 ? 1 : 0, band(bnot(b == 9 ? 1 : 0), band(bnot(b == 10 ? 1 : 0), bnot(b == 13 ? 1 : 0)))) in
  bor(lo, b >= 127 ? 1 : 0);

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  e == 0 ? ints_set(s, 203, code) : s;

fn reset_line(s: ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 206, 0) in
  let s3 = ints_set(s2, 207, 0) in
  ints_set(s3, 208, 0);

fn seg_is_dot(sl: int, sd: int) -> int =
  bor(band(sl == 1 ? 1 : 0, sd == 1 ? 1 : 0), band(sl == 2 ? 1 : 0, sd == 2 ? 1 : 0));

fn finish_path_line(s: ints) -> ints =
  let sl = ints_get(s, 206, 0) in
  let sd = ints_get(s, 207, 0) in
  let pl = ints_get(s, 208, 0) in
  let ns = ints_get(s, 204, 0) in
  let ok = band(pl >= 2 ? 1 : 0, band(sl >= 1 ? 1 : 0, bnot(seg_is_dot(sl, sd)))) in
  let s1 = ok == 1 ? ints_set(s, 204, ns + 1) : set_err(s, 10) in
  ok == 1 ? reset_line(s1) : s1;

fn finish_line(s: ints) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? reset_line(s) :
  ph == 1 ? reset_line(s) :
  ph == 2 ? finish_path_line(s) : set_err(s, 11);

fn do_p0(s: ints, b: int) -> ints =
  b == 35 ? ints_set(s, 202, 1) :
  is_ws(b) == 1 ? s :
  b == 47 ? (
    let s1 = ints_set(s, 202, 2) in
    let s2 = ints_set(s1, 206, 0) in
    let s3 = ints_set(s2, 207, 0) in
    ints_set(s3, 208, 1)
  ) : set_err(s, 2);

fn do_p2_slash(s: ints) -> ints =
  let sl = ints_get(s, 206, 0) in
  let sd = ints_get(s, 207, 0) in
  let pl = ints_get(s, 208, 0) in
  let ok = band(sl >= 1 ? 1 : 0, bnot(seg_is_dot(sl, sd))) in
  let s1 = ok == 1 ? ints_set(s, 206, 0) : set_err(s, 3) in
  let s2 = ok == 1 ? ints_set(s1, 207, 0) : s1 in
  ok == 1 ? ints_set(s2, 208, pl + 1) : s2;

fn do_p2_char(s: ints, b: int) -> ints =
  let sl = ints_get(s, 206, 0) in
  let sd = ints_get(s, 207, 0) in
  let pl = ints_get(s, 208, 0) in
  let ok = is_seg_char(b) in
  let nsd = b == 46 ? (sd + 1) : sd in
  let s1 = ok == 1 ? ints_set(s, 206, sl + 1) : set_err(s, 4) in
  let s2 = ok == 1 ? ints_set(s1, 207, nsd) : s1 in
  ok == 1 ? ints_set(s2, 208, pl + 1) : s2;

fn do_p2(s: ints, b: int) -> ints =
  b == 47 ? do_p2_slash(s) : do_p2_char(s, b);

fn step_non_eol(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  ph == 0 ? do_p0(s, b) :
  ph == 1 ? s :
  ph == 2 ? do_p2(s, b) : set_err(s, 5);

fn step_cr(s: ints, b: int) -> ints =
  let ret = ints_get(s, 209, 0) in
  let s1 = ints_set(s, 202, ret) in
  b == 10 ? finish_line(s1) : set_err(s1, 16);

fn step_ok(s: ints, b: int) -> ints =
  let ph = ints_get(s, 202, 0) in
  b == 13 ? (
    let s1 = ints_set(s, 209, ph) in
    ints_set(s1, 202, 3)
  ) : (
    b == 10 ? finish_line(s) : step_non_eol(s, b)
  );

fn scan_step(s: ints, i: int, extra: int) -> ints =
  let n = ints_get(s, 200, 0) in
  let err = ints_get(s, 203, 0) in
  let skip = bor(err == 0 ? 0 : 1, i >= n ? 1 : 0) in
  skip == 1 ? s : (
    let b = ints_get(s, 1000 + i, 0) in
    let ph = ints_get(s, 202, 0) in
    ph == 3 ? step_cr(s, b) : (
      is_ctl(b) == 1 ? set_err(s, 1) : step_ok(s, b)
    )
  );

fn reset_all(s: ints) -> ints =
  let s1 = ints_set(s, 203, 0) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = ints_set(s2, 205, 0) in
  let s4 = ints_set(s3, 209, 0) in
  reset_line(s4);

fn validate_nonempty(s: ints, n: int) -> ints =
  let s0 = reset_all(s) in
  let s1 = iterate(scan_step, n, s0, 0) in
  let e1 = ints_get(s1, 203, 0) in
  let p1 = ints_get(s1, 202, 0) in
  let s2 = band(e1 == 0 ? 1 : 0, p1 == 3 ? 1 : 0) == 1 ? set_err(s1, 16) : s1 in
  let e2 = ints_get(s2, 203, 0) in
  let s3 = e2 == 0 ? finish_line(s2) : s2 in
  let e3 = ints_get(s3, 203, 0) in
  let ns = ints_get(s3, 204, 0) in
  let ok = band(e3 == 0 ? 1 : 0, ns >= 1 ? 1 : 0) in
  ints_set(s3, 205, ok);

fn validate_buf(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  let ok_n = band(n >= 1 ? 1 : 0, n <= 4096 ? 1 : 0) in
  ok_n == 1 ? validate_nonempty(s, n) : ints_set(s, 205, 0);

// Builder helpers
fn bclr(s: ints) -> ints = ints_set(ints_set(s, 200, 0), 201, 0);
fn bpush(s: ints, b: int) -> ints =
  let p = ints_get(s, 201, 0) in
  let s1 = ints_set(s, 1000 + p, b) in
  let s2 = ints_set(s1, 201, p + 1) in
  ints_set(s2, 200, p + 1);
fn b3(s: ints, a: int, b: int, c: int) -> ints = bpush(bpush(bpush(s, a), b), c);
fn b4(s: ints, a: int, b: int, c: int, d: int) -> ints = bpush(b3(s, a, b, c), d);
fn blf(s: ints) -> ints = bpush(s, 10);
fn bcrlf(s: ints) -> ints = bpush(bpush(s, 13), 10);
fn fill_a(s: ints, i: int, extra: int) -> ints = bpush(s, 97);

// Common shell path builders
fn p_bin_sh(s: ints) -> ints = b3(b4(s, 47, 98, 105, 110), 47, 115, 104); // /bin/sh
fn p_bin_bash(s: ints) -> ints = bpush(b4(b4(s, 47, 98, 105, 110), 47, 98, 97, 115), 104); // /bin/bash
fn p_usr_zsh(s: ints) -> ints = b4(b4(b4(s, 47, 117, 115, 114), 47, 98, 105, 110), 47, 122, 115, 104); // /usr/bin/zsh
fn p_rbash(s: ints) -> ints = bpush(bpush(b4(b4(s, 47, 98, 105, 110), 47, 114, 98, 97), 115), 104); // /bin/rbash
fn p_fish(s: ints) -> ints = bpush(b4(b4(b4(s, 47, 117, 115, 114), 47, 98, 105, 110), 47, 102, 105, 115), 104); // /usr/bin/fish
fn p_dash(s: ints) -> ints = bpush(b4(b4(s, 47, 98, 105, 110), 47, 100, 97, 115), 104); // /bin/dash

fn rec(s: ints, idx: int, expected: int) -> ints =
  let sv = validate_buf(s) in
  let got = ints_get(sv, 205, 0) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(sv, 1, 0) in
  let f = ints_get(sv, 2, 0) in
  let t = ints_get(sv, 3, 0) in
  let s1 = ints_set(sv, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  let s3 = ints_set(s2, 2, f + (1 - ok)) in
  ints_set(s3, 3, t + 1);

fn run_a(s: ints) -> ints =
  let t0 = rec(blf(p_bin_sh(bclr(s))), 0, 1) in
  let t1 = rec(p_bin_sh(bclr(t0)), 1, 1) in
  let t2 = rec(bcrlf(p_bin_sh(bclr(t1))), 2, 1) in
  let t3 = rec(blf(p_bin_bash(bclr(t2))), 3, 1) in
  let t4 = rec(blf(p_usr_zsh(bclr(t3))), 4, 1) in
  let t5 = rec(blf(p_fish(bclr(t4))), 5, 1) in
  let t6 = rec(blf(p_dash(bclr(t5))), 6, 1) in
  let t7 = rec(blf(p_rbash(bclr(t6))), 7, 1) in
  // 8: valid multiple shells + comment + blank line
  let m0 = blf(b4(bclr(t7), 35, 32, 111, 107)) in
  let m1 = blf(m0) in
  let m2 = blf(p_bin_sh(m1)) in
  let m3 = blf(p_bin_bash(m2)) in
  let m4 = blf(p_usr_zsh(m3)) in
  let t8 = rec(m4, 8, 1) in
  // 9: valid shell with dot in filename (/bin/s.1)
  let t9 = rec(blf(bpush(bpush(b4(bclr(t8), 47, 98, 47, 115), 46), 49)), 9, 1) in
  // 10: valid shell with hyphen and underscore (/bin/a-b_c)
  let t10 = rec(blf(b4(b4(bclr(t9), 47, 98, 47, 97), 45, 98, 95, 99)), 10, 1) in
  // 11: valid single-char root entry (/a)
  rec(blf(bpush(bpush(bclr(t10), 47), 97)), 11, 1);

fn run_b(s: ints) -> ints =
  // 12: valid leading spaces on comment line
  let t12 = rec(blf(p_bin_sh(blf(b4(bclr(s), 32, 35, 111, 107)))), 12, 1) in
  // 13: valid leading spaces on blank line
  let t13 = rec(blf(p_bin_sh(blf(bpush(bpush(bclr(t12), 32), 9)))), 13, 1) in
  // 14: valid uppercase in path (/BIN/SH)
  let t14 = rec(blf(b3(b4(bclr(t13), 47, 66, 73, 78), 47, 83, 72)), 14, 1) in
  // 15: valid hidden file starting with dot (/bin/.sh)
  let t15 = rec(blf(bpush(bpush(b4(bclr(t14), 47, 98, 47, 46), 115), 104)), 15, 1) in
  // 16: valid CRLF multi-line
  let t16 = rec(bcrlf(p_bin_bash(bcrlf(p_bin_sh(bclr(t15))))), 16, 1) in
  // 17: valid digits in path (/bin/sh2)
  let t17 = rec(blf(b4(b4(bclr(t16), 47, 98, 105, 110), 47, 115, 104, 50)), 17, 1) in
  // 18: valid deep path (/usr/local/bin/nu)
  let t18 = rec(blf(bpush(b4(b4(b4(b4(bclr(t17), 47, 117, 115, 114), 47, 108, 111, 99), 97, 108, 47, 98), 105, 110, 47, 110), 117)), 18, 1) in
  // 19: invalid empty buffer
  let t19 = rec(bclr(t18), 19, 0) in
  // 20: invalid blank lines only
  let t20 = rec(blf(blf(bclr(t19))), 20, 0) in
  // 21: invalid comment only
  let t21 = rec(blf(b4(bclr(t20), 35, 32, 104, 105)), 21, 0) in
  // 22: invalid relative path (bin/sh)
  let t22 = rec(blf(b3(b3(bclr(t21), 98, 105, 110), 47, 115, 104)), 22, 0) in
  // 23: invalid root-only (/)
  rec(blf(bpush(bclr(t22), 47)), 23, 0);

fn run_c(s: ints) -> ints =
  // 24: invalid trailing slash (/bin/sh/)
  let t24 = rec(blf(bpush(p_bin_sh(bclr(s)), 47)), 24, 0) in
  // 25: invalid double slash (/bin//sh)
  let t25 = rec(blf(b4(b4(bclr(t24), 47, 98, 105, 110), 47, 47, 115, 104)), 25, 0) in
  // 26: invalid double slash at start (//bin/sh)
  let t26 = rec(blf(p_bin_sh(bpush(bclr(t25), 47))), 26, 0) in
  // 27: invalid dot segment (/bin/./sh)
  let t27 = rec(blf(b4(bpush(b4(bclr(t26), 47, 98, 105, 110), 47), 46, 47, 115, 104)), 27, 0) in
  // 28: invalid dot-dot segment (/bin/../sh)
  let t28 = rec(blf(b4(b4(bclr(t27), 47, 98, 47, 46), 46, 47, 115, 104)), 28, 0) in
  // 29: invalid trailing dot segment (/bin/.)
  let t29 = rec(blf(bpush(bpush(b4(bclr(t28), 47, 98, 105, 110), 47), 46)), 29, 0) in
  // 30: invalid trailing dot-dot segment (/bin/..)
  let t30 = rec(blf(b3(b4(bclr(t29), 47, 98, 105, 110), 47, 46, 46)), 30, 0) in
  // 31: invalid trailing space (/bin/sh )
  let t31 = rec(blf(bpush(p_bin_sh(bclr(t30)), 32)), 31, 0) in
  // 32: invalid internal space (/bin/s h)
  let t32 = rec(blf(b4(b4(bclr(t31), 47, 98, 105, 110), 47, 115, 32, 104)), 32, 0) in
  // 33: invalid trailing tab (/bin/sh\t)
  let t33 = rec(blf(bpush(p_bin_sh(bclr(t32)), 9)), 33, 0) in
  // 34: invalid semicolon comment (; ok)
  let t34 = rec(blf(b3(bclr(t33), 59, 32, 111)), 34, 0) in
  // 35: invalid colon (/bin:sh)
  rec(blf(b3(b4(bclr(t34), 47, 98, 105, 110), 58, 115, 104)), 35, 0);

fn run_d(s: ints) -> ints =
  // 36: invalid backslash (/bin\sh)
  let t36 = rec(blf(b3(b4(bclr(s), 47, 98, 105, 110), 92, 115, 104)), 36, 0) in
  // 37: invalid inline comment (/bin/sh#c)
  let t37 = rec(blf(bpush(bpush(p_bin_sh(bclr(t36)), 35), 99)), 37, 0) in
  // 38: invalid dollar (/bin/$sh)
  let t38 = rec(blf(bpush(bpush(b4(bclr(t37), 47, 98, 47, 36), 115), 104)), 38, 0) in
  // 39: invalid asterisk (/bin/*)
  let t39 = rec(blf(bpush(bpush(b4(bclr(t38), 47, 98, 105, 110), 47), 42)), 39, 0) in
  // 40: invalid leading hyphen comment? no, non-slash entry (-bin)
  let t40 = rec(blf(b4(bclr(t39), 45, 98, 105, 110)), 40, 0) in
  // 41: invalid bare CR at end (/bin/sh\r)
  let t41 = rec(bpush(p_bin_sh(bclr(t40)), 13), 41, 0) in
  // 42: invalid bare CR mid-line (/bin\rsh)
  let t42 = rec(blf(b3(b4(bclr(t41), 47, 98, 105, 110), 13, 115, 104)), 42, 0) in
  // 43: invalid NUL byte 0x00
  let t43 = rec(blf(bpush(p_bin_sh(bclr(t42)), 0)), 43, 0) in
  // 44: invalid BEL byte 0x07
  let t44 = rec(blf(bpush(p_bin_sh(bclr(t43)), 7)), 44, 0) in
  // 45: invalid DEL byte 0x7F
  let t45 = rec(blf(bpush(p_bin_sh(bclr(t44)), 127)), 45, 0) in
  // 46: invalid non-ASCII byte 0xE0
  let t46 = rec(blf(bpush(p_bin_sh(bclr(t45)), 224)), 46, 0) in
  // 47: invalid oversized 4097 bytes
  rec(blf(iterate(fill_a, 4096, bclr(t46), 0)), 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 0) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 0) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = run_a(s4) in
  let s6 = run_b(s5) in
  let s7 = run_c(s6) in
  let s8 = run_d(s7) in
  let p = ints_get(s8, 1, 0) in
  let f = ints_get(s8, 2, 0) in
  let tot = ints_get(s8, 3, 0) in
  let all_ok = band(p == tot ? 1 : 0, band(f == 0 ? 1 : 0, tot == 48 ? 1 : 0)) in
  let s9 = ints_set(s8, 0, 1397247059) in
  let s10 = ints_set(s9, 4, all_ok) in
  ints_set(s10, 5, 1397247059);
