// systemd_tmpfiles_hdr_pure_gs_gate.gs
// systemd tmpfiles.d/*.conf validator in pure GS zero-libc ELF64.
//
// Slot map:
//   0: magic 0x544d5046 ("TMPF") = 1414352966
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count
//   4: ALL_OK (1 iff FAIL==0 && PASS==TOTAL && TOTAL>=44)
//   100: ok (1=valid, 0=error)
//   101: err (0=OK, 1=empty, 2=ctrl, 3=oversized, 4=bad_type, 5=missing_path,
//             6=bad_path, 7=bad_mode, 8=dup_path, 9=bad_user_group, 10=bad_age,
//             11=extra_field)
//   102: entry_count
//   103: line_mode (0=start, 1=comment, 2=entry, 3=saw_cr)
//   104: in_tok
//   105: tok_len
//   106: tok_idx (0=type, 1=path, 2=mode, 3=user, 4=group, 5=age, 6=arg)
//   116..135: streaming token validation state
//   150: seen_path_count (max 16)
//   160..207: seen path table (3 slots per entry: h1, h2, len)
//   300..343: per-vector pass flag (1=PASS, 0=FAIL)
//   400..443: per-vector actual err_code
//   500..755: input byte buffer (max 256 bytes)

fn gi(s: ints, idx: int) -> int = ints_get(s, idx, 0);
fn si(s: ints, idx: int, v: int) -> ints = ints_set(s, idx, v);
fn gb(s: ints, off: int) -> int = ints_get(s, 500 + off, 0);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_oct(c: int) -> int = (c >= 48 && c <= 55) ? 1 : 0;
fn is_alpha(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90)) ? 1 : 0;
fn is_alnum(c: int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_path_ch(c: int) -> int = (is_alnum(c) == 1 || c == 47 || c == 46 || c == 45 || c == 95) ? 1 : 0;
fn is_ug_ch(c: int) -> int = (is_alnum(c) == 1 || c == 45 || c == 95) ? 1 : 0;
fn is_age_unit(c: int) -> int =
    (c == 115 || c == 109 || c == 104 || c == 100 || c == 119 || c == 121) ? 1 : 0;
fn is_ctrl_bad(c: int) -> int =
    (c == 9 || c == 10 || c == 13) ? 0 : ((c < 32 || c >= 127) ? 1 : 0);

// Allowed tmpfiles types: f F d D L c b p r R z Z t T x X
fn is_valid_type_ch(c: int) -> int =
    (c == 102 || c == 70 || c == 100 || c == 68 ||
     c == 76 || c == 99 || c == 98 || c == 112 ||
     c == 114 || c == 82 || c == 122 || c == 90 ||
     c == 116 || c == 84 || c == 120 || c == 88) ? 1 : 0;

fn fail_s(s: ints, code: int) -> ints =
    let s1 = si(s, 100, 0) in
    let prev = gi(s1, 101) in
    (prev == 0) ? si(s1, 101, code) : s1;

fn reset_tok(s: ints) -> ints =
    let s1 = si(s, 104, 0) in
    let s2 = si(s1, 105, 0) in
    let s3 = si(s2, 116, 0) in // first_ch
    let s4 = si(s3, 117, 1) in // all_oct
    let s5 = si(s4, 118, 1) in // path_ok
    let s6 = si(s5, 119, 1) in // ug_ok
    let s7 = si(s6, 120, 0) in // seg_len
    let s8 = si(s7, 121, 0) in // seg_dots
    let s9 = si(s8, 122, 0) in // dotdot
    let s10 = si(s9, 123, 0) in // h1
    let s11 = si(s10, 124, 0) in // h2
    let s12 = si(s11, 125, 1) in // age_ok
    let s13 = si(s12, 126, 0) in // age_saw_dig
    si(s13, 127, 0); // age_saw_unit

fn push_tok_path(s: ints, c: int) -> ints =
    let pok = (is_path_ch(c) == 0) ? 0 : gi(s, 118) in
    let sl = gi(s, 120) in
    let sd = gi(s, 121) in
    let dd = (c == 47 && sl == 2 && sd == 2) ? 1 : gi(s, 122) in
    let nsl = (c == 47) ? 0 : (sl + 1) in
    let nsd = (c == 47) ? 0 : ((c == 46) ? (sd + 1) : sd) in
    let h1 = (gi(s, 123) * 131 + c) % 1000003 in
    let h2 = (gi(s, 124) * 137 + c) % 999983 in
    let s1 = si(s, 118, pok) in
    let s2 = si(s1, 122, dd) in
    let s3 = si(s2, 120, nsl) in
    let s4 = si(s3, 121, nsd) in
    let s5 = si(s4, 123, h1) in
    si(s5, 124, h2);

fn push_tok_age(s: ints, c: int) -> ints =
    let aok = gi(s, 125) in
    let sdig = gi(s, 126) in
    let sunit = gi(s, 127) in
    let isd = is_digit(c) in
    let isu = is_age_unit(c) in
    let ok_d = (isd == 1 && sunit == 0) ? 1 : 0 in
    let ok_u = (isu == 1 && sdig == 1 && sunit == 0) ? 1 : 0 in
    let naok = (ok_d == 1 || ok_u == 1) ? aok : 0 in
    let nsdig = (isd == 1) ? 1 : sdig in
    let nsunit = (isu == 1) ? 1 : sunit in
    let s1 = si(s, 125, naok) in
    let s2 = si(s1, 126, nsdig) in
    si(s2, 127, nsunit);

fn push_tok_char(s: ints, c: int) -> ints =
    let in_t = gi(s, 104) in
    let len = gi(s, 105) in
    let first = (in_t == 0) ? c : gi(s, 116) in
    let aoct = (is_oct(c) == 0) ? 0 : gi(s, 117) in
    let ugok = (is_ug_ch(c) == 0) ? 0 : gi(s, 119) in
    let s1 = si(s, 116, first) in
    let s2 = si(s1, 104, 1) in
    let s3 = si(s2, 105, len + 1) in
    let s4 = si(s3, 117, aoct) in
    let s5 = si(s4, 119, ugok) in
    let s6 = push_tok_path(s5, c) in
    push_tok_age(s6, c);

fn is_dash(s: ints, n: int) -> int = (n == 1 && gi(s, 116) == 45) ? 1 : 0;

// Check duplicate path against seen table (up to 16 entries at 160 + idx*3)
fn dup_match_at(s: ints, idx: int, cnt: int, h1: int, h2: int, n: int) -> int =
    (idx >= cnt) ? 0 :
    ((gi(s, 160 + idx * 3) == h1 &&
      gi(s, 161 + idx * 3) == h2 &&
      gi(s, 162 + idx * 3) == n) ? 1 : 0);

fn has_dup_path(s: ints, h1: int, h2: int, n: int) -> int =
    let cnt = gi(s, 150) in
    let m0 = dup_match_at(s, 0, cnt, h1, h2, n) in
    let m1 = dup_match_at(s, 1, cnt, h1, h2, n) in
    let m2 = dup_match_at(s, 2, cnt, h1, h2, n) in
    let m3 = dup_match_at(s, 3, cnt, h1, h2, n) in
    let m4 = dup_match_at(s, 4, cnt, h1, h2, n) in
    let m5 = dup_match_at(s, 5, cnt, h1, h2, n) in
    let m6 = dup_match_at(s, 6, cnt, h1, h2, n) in
    let m7 = dup_match_at(s, 7, cnt, h1, h2, n) in
    let m8 = dup_match_at(s, 8, cnt, h1, h2, n) in
    let m9 = dup_match_at(s, 9, cnt, h1, h2, n) in
    let m10 = dup_match_at(s, 10, cnt, h1, h2, n) in
    let m11 = dup_match_at(s, 11, cnt, h1, h2, n) in
    let m12 = dup_match_at(s, 12, cnt, h1, h2, n) in
    let m13 = dup_match_at(s, 13, cnt, h1, h2, n) in
    let m14 = dup_match_at(s, 14, cnt, h1, h2, n) in
    let m15 = dup_match_at(s, 15, cnt, h1, h2, n) in
    ((m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m8 + m9 + m10 + m11 + m12 + m13 + m14 + m15) > 0) ? 1 : 0;

fn record_path(s: ints, h1: int, h2: int, n: int) -> ints =
    let cnt = gi(s, 150) in
    (cnt >= 16) ? s :
    let s1 = si(s, 160 + cnt * 3, h1) in
    let s2 = si(s1, 161 + cnt * 3, h2) in
    let s3 = si(s2, 162 + cnt * 3, n) in
    si(s3, 150, cnt + 1);

fn finish_type(s: ints, n: int) -> ints =
    let ok = (n == 1 && is_valid_type_ch(gi(s, 116)) == 1) ? 1 : 0 in
    let ec = gi(s, 102) in
    (ok == 0) ? fail_s(s, 4) : si(s, 102, ec + 1);

fn finish_path(s: ints, n: int) -> ints =
    let bad = (n < 1 || gi(s, 118) == 0 || gi(s, 116) != 47 || gi(s, 122) == 1 ||
               (gi(s, 120) == 2 && gi(s, 121) == 2)) ? 1 : 0 in
    let h1 = gi(s, 123) in
    let h2 = gi(s, 124) in
    let dup = (bad == 0) ? has_dup_path(s, h1, h2, n) : 0 in
    (bad == 1) ? fail_s(s, 6) :
    ((dup == 1) ? fail_s(s, 8) : record_path(s, h1, h2, n));

fn finish_mode(s: ints, n: int) -> ints =
    let ok = (is_dash(s, n) == 1 || (gi(s, 117) == 1 && (n == 3 || n == 4))) ? 1 : 0 in
    (ok == 1) ? s : fail_s(s, 7);

fn finish_ug(s: ints, n: int) -> ints =
    let ok = (is_dash(s, n) == 1 || (n >= 1 && gi(s, 119) == 1)) ? 1 : 0 in
    (ok == 1) ? s : fail_s(s, 9);

fn finish_age(s: ints, n: int) -> ints =
    let ok = (is_dash(s, n) == 1 || (gi(s, 125) == 1 && gi(s, 126) == 1)) ? 1 : 0 in
    (ok == 1) ? s : fail_s(s, 10);

fn finish_tok_active(s: ints) -> ints =
    let n = gi(s, 105) in
    let tidx = gi(s, 106) in
    let s1 = (tidx == 0) ? finish_type(s, n) :
             ((tidx == 1) ? finish_path(s, n) :
              ((tidx == 2) ? finish_mode(s, n) :
               ((tidx == 3 || tidx == 4) ? finish_ug(s, n) :
                ((tidx == 5) ? finish_age(s, n) :
                 ((tidx == 6) ? s : fail_s(s, 11)))))) in
    let s2 = si(s1, 106, tidx + 1) in
    reset_tok(s2);

fn finish_tok(s: ints) -> ints =
    (gi(s, 104) == 0) ? s : finish_tok_active(s);

fn finish_line(s: ints) -> ints =
    let s1 = finish_tok(s) in
    let lm = gi(s1, 103) in
    let tidx = gi(s1, 106) in
    let s2 = (lm == 2 && tidx < 2) ? fail_s(s1, 5) : s1 in
    let s3 = si(s2, 103, 0) in
    let s4 = si(s3, 106, 0) in
    reset_tok(s4);

fn step_cr(s: ints) -> ints =
    let s1 = finish_line(s) in
    si(s1, 103, 3);

fn step_comment(s: ints) -> ints =
    let s1 = finish_tok(s) in
    si(s1, 103, 1);

fn step_content(s: ints, lm: int, c: int) -> ints =
    let s1 = (lm == 0) ? si(s, 103, 2) : s in
    push_tok_char(s1, c);

fn step_byte(s: ints, i: int, p: int) -> ints =
    let ok = gi(s, 100) in
    let c = gb(s, i) in
    let lm = gi(s, 103) in
    (ok == 0) ? s :
    ((is_ctrl_bad(c) == 1) ? fail_s(s, 2) :
     ((c == 13) ? step_cr(s) :
      ((c == 10) ? ((lm == 3) ? si(s, 103, 0) : finish_line(s)) :
       ((lm == 3) ? fail_s(s, 2) :
        ((lm == 1) ? s :
         ((c == 35) ? step_comment(s) :
          ((is_ws(c) == 1) ? finish_tok(s) :
           step_content(s, lm, c))))))));

fn init_parser(s: ints) -> ints =
    let s1 = si(s, 100, 1) in
    let s2 = si(s1, 101, 0) in
    let s3 = si(s2, 102, 0) in
    let s4 = si(s3, 103, 0) in
    let s5 = si(s4, 106, 0) in
    let s6 = si(s5, 150, 0) in
    reset_tok(s6);

fn parse_buf(s: ints, n: int) -> ints =
    let s0 = init_parser(s) in
    (n > 256) ? fail_s(s0, 3) :
    let s1 = iterate(step_byte, n, s0, 0) in
    let ok1 = gi(s1, 100) in
    let lm1 = gi(s1, 103) in
    let s2 = (ok1 == 1 && lm1 == 3) ? fail_s(s1, 2) :
             ((ok1 == 1) ? finish_line(s1) : s1) in
    let ok2 = gi(s2, 100) in
    let ec = gi(s2, 102) in
    (ok2 == 1 && ec < 1) ? fail_s(s2, 1) : s2;

fn rec_vec(s: ints, idx: int, n: int, want_ok: int) -> ints =
    let s1 = parse_buf(s, n) in
    let got_ok = gi(s1, 100) in
    let err = gi(s1, 101) in
    let pass_vec = (got_ok == want_ok) ? 1 : 0 in
    let s2 = si(s1, 300 + idx, pass_vec) in
    let s3 = si(s2, 400 + idx, err) in
    let pass = gi(s3, 1) in
    let fail = gi(s3, 2) in
    let tot = gi(s3, 3) in
    let s4 = (pass_vec == 1) ? si(s3, 1, pass + 1) : si(s3, 2, fail + 1) in
    si(s4, 3, tot + 1);

// Byte writers into s[500+off..]
fn w1(s: ints, off: int, a: int) -> ints = ints_set(s, 500 + off, a);
fn w2(s: ints, off: int, a: int, b: int) -> ints = w1(w1(s, off, a), off + 1, b);
fn w4(s: ints, off: int, a: int, b: int, c: int, d: int) -> ints =
    w2(w2(s, off, a, b), off + 2, c, d);
fn w6(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int) -> ints =
    w2(w4(s, off, a, b, c, d), off + 4, e, f);
fn w8(s: ints, off: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
    w4(w4(s, off, a, b, c, d), off + 4, e, f, g, h);

// Helpers: "<t> /tmp/a\n" = 11 bytes
fn wline_t(s: ints, o: int, t: int, ch: int) -> ints =
    w4(w6(s, o, t, 32, 47, 116, 109, 112), o + 6, 47, ch, 10, 0);

// " /run/app" (9)
fn wrun(s: ints, o: int) -> ints =
    w1(w8(s, o, 32, 47, 114, 117, 110, 47, 97, 112), o + 8, 112);

// " 0755 root root" (15)
fn wmeta(s: ints, o: int) -> ints =
    w1(w6(w8(s, o, 32, 48, 55, 53, 53, 32, 114, 111), o + 8, 111, 116, 32, 114, 111, 111), o + 14, 116);

// Valid vectors (0..10): cover types f,F,d,D,L,c,b,p,r,R,z
fn run_tests_a(s: ints) -> ints =
    // 0: "d /run/app 0755 root root 10d\n" (30)
    let t0 = w6(wmeta(wrun(w1(s, 0, 100), 1), 10), 25, 32, 49, 48, 100, 10, 0) in
    let s0 = rec_vec(t0, 0, 30, 1) in
    // 1: "f /run/app 0644 root root - ok\n" (31)
    let t1 = w6(w8(wrun(w1(s0, 0, 102), 1), 10, 32, 48, 54, 52, 52, 32, 114, 111), 18, 111, 116, 32, 114, 111, 111) in
    let t1b = w8(t1, 24, 116, 32, 45, 32, 111, 107, 10, 0) in
    let s1 = rec_vec(t1b, 1, 31, 1) in
    // 2: "F /tmp/a\n" (9)
    let s2 = rec_vec(wline_t(s1, 0, 70, 97), 2, 9, 1) in
    // 3: "D /tmp/b\n" (9)
    let s3 = rec_vec(wline_t(s2, 0, 68, 98), 3, 9, 1) in
    // 4: "L /tmp/l - - - - /dev/null\n" (27)
    let t4 = w8(w8(w8(w2(s3, 0, 76, 32), 2, 47, 116, 109, 112, 47, 108, 32, 45), 10, 32, 45, 32, 45, 32, 45, 32, 47), 18, 100, 101, 118, 47, 110, 117, 108, 108) in
    let s4 = rec_vec(w1(t4, 26, 10), 4, 27, 1) in
    // 5: "c /tmp/c 660\n" (13)
    let s5 = rec_vec(w6(w8(s4, 0, 99, 32, 47, 116, 109, 112, 47, 99), 8, 32, 54, 54, 48, 10, 0), 5, 13, 1) in
    // 6: "b /tmp/d\n" (9)
    let s6 = rec_vec(wline_t(s5, 0, 98, 100), 6, 9, 1) in
    // 7: "p /tmp/e\n" (9)
    let s7 = rec_vec(wline_t(s6, 0, 112, 101), 7, 9, 1) in
    // 8: "r /tmp/f\n" (9)
    let s8 = rec_vec(wline_t(s7, 0, 114, 102), 8, 9, 1) in
    // 9: "R /tmp/g\n" (9)
    let s9 = rec_vec(wline_t(s8, 0, 82, 103), 9, 9, 1) in
    // 10: "z /tmp/h\n" (9)
    rec_vec(wline_t(s9, 0, 122, 104), 10, 9, 1);

// Valid vectors (11..21): cover types Z,t,T,x,X, optional '-', CRLF, comments, multi-entry
fn run_tests_b(s: ints) -> ints =
    // 11: "Z /tmp/a\n" (9)
    let s11 = rec_vec(wline_t(s, 0, 90, 97), 11, 9, 1) in
    // 12: "t /tmp/a\n" (9)
    let s12 = rec_vec(wline_t(s11, 0, 116, 97), 12, 9, 1) in
    // 13: "T /tmp/a\n" (9)
    let s13 = rec_vec(wline_t(s12, 0, 84, 97), 13, 9, 1) in
    // 14: "x /tmp/a\n" (9)
    let s14 = rec_vec(wline_t(s13, 0, 120, 97), 14, 9, 1) in
    // 15: "X /tmp/a\n" (9)
    let s15 = rec_vec(wline_t(s14, 0, 88, 97), 15, 9, 1) in
    // 16: "d /tmp/a - - - 5m\n" (18)
    let s16 = rec_vec(w2(w8(w8(s15, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 45, 32, 45, 32, 45, 32, 53), 16, 109, 10), 16, 18, 1) in
    // 17: "d /tmp/a 1777 root_1 grp-2 1w\n" (30)
    let t17 = w6(w8(w8(w8(s16, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 49, 55, 55, 55, 32, 114, 111), 16, 111, 116, 95, 49, 32, 103, 114, 112), 24, 45, 50, 32, 49, 119, 10) in
    let s17 = rec_vec(t17, 17, 30, 1) in
    // 18: CRLF + blank + comment: "# c\r\n\r\nd /tmp/a\r\n" (17)
    let t18 = w1(w8(w8(s17, 0, 35, 32, 99, 13, 10, 13, 10, 100), 8, 32, 47, 116, 109, 112, 47, 97, 13), 16, 10) in
    let s18 = rec_vec(t18, 18, 17, 1) in
    // 19: inline comment: "d /tmp/a # ok\n" (14)
    let s19 = rec_vec(w6(w8(s18, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 35, 32, 111, 107, 10), 19, 14, 1) in
    // 20: tabs & no trailing LF: " \td\t/tmp/a" (10)
    let s20 = rec_vec(w2(w8(s19, 0, 32, 9, 100, 9, 47, 116, 109, 112), 8, 47, 97), 20, 10, 1) in
    // 21: multi-entry distinct paths: "d /tmp/a\nf /tmp/b\n" (18)
    let s21 = w2(w8(w8(s20, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 10, 102, 32, 47, 116, 109, 112, 47), 16, 98, 10) in
    rec_vec(s21, 21, 18, 1);

// Invalid vectors (22..32)
fn run_tests_c(s: ints) -> ints =
    // 22: empty (0)
    let s22 = rec_vec(s, 22, 0, 0) in
    // 23: comments only: "# a\n# b\n\n" (9)
    let s23 = rec_vec(w1(w8(s22, 0, 35, 32, 97, 10, 35, 32, 98, 10), 8, 10), 23, 9, 0) in
    // 24: oversized (n=257)
    let s24 = rec_vec(s23, 24, 257, 0) in
    // 25: invalid type char 'g': "g /tmp/a\n" (9)
    let s25 = rec_vec(wline_t(s24, 0, 103, 97), 25, 9, 0) in
    // 26: multi-char type "ff /tmp/a\n" (10)
    let s26 = rec_vec(w2(w8(s25, 0, 102, 102, 32, 47, 116, 109, 112, 47), 8, 97, 10), 26, 10, 0) in
    // 27: missing path: "d\n" (2)
    let s27 = rec_vec(w2(s26, 0, 100, 10), 27, 2, 0) in
    // 28: relative path: "d tmp/a\n" (8)
    let s28 = rec_vec(w8(s27, 0, 100, 32, 116, 109, 112, 47, 97, 10), 28, 8, 0) in
    // 29: traversal path: "d /var/../a\n" (12)
    let s29 = rec_vec(w4(w8(s28, 0, 100, 32, 47, 118, 97, 114, 47, 46), 8, 46, 47, 97, 10), 29, 12, 0) in
    // 30: traversal end: "d /tmp/..\n" (10)
    let s30 = rec_vec(w2(w8(s29, 0, 100, 32, 47, 116, 109, 112, 47, 46), 8, 46, 10), 30, 10, 0) in
    // 31: bad octal digit 8: "d /tmp/a 0800\n" (14)
    let s31 = rec_vec(w6(w8(s30, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 48, 56, 48, 48, 10), 31, 14, 0) in
    // 32: bad octal digit 9: "d /tmp/a 0779\n" (14)
    rec_vec(w6(w8(s31, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 48, 55, 55, 57, 10), 32, 14, 0);

// Invalid vectors (33..43)
fn run_tests_d(s: ints) -> ints =
    // 33: mode too short: "d /tmp/a 77\n" (12)
    let s33 = rec_vec(w4(w8(s, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 55, 55, 10), 33, 12, 0) in
    // 34: mode too long: "d /tmp/a 00755\n" (15)
    let s34 = rec_vec(w1(w6(w8(s33, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 48, 48, 55, 53, 53), 14, 10), 34, 15, 0) in
    // 35: non-numeric mode: "d /tmp/a rwx\n" (13)
    let s35 = rec_vec(w1(w4(w8(s34, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 114, 119, 120), 12, 10), 35, 13, 0) in
    // 36: duplicate path: "d /tmp/a\nf /tmp/a\n" (18)
    let s36 = w2(w8(w8(s35, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 10, 102, 32, 47, 116, 109, 112, 47), 16, 97, 10) in
    let s36r = rec_vec(s36, 36, 18, 0) in
    // 37: bad user: "d /tmp/a 0755 @bad\n" (19)
    let s37 = rec_vec(w1(w2(w8(w8(s36r, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 48, 55, 53, 53, 32, 64, 98), 16, 97, 100), 18, 10), 37, 19, 0) in
    // 38: bad group: "d /tmp/a 0755 root !g\n" (22)
    let s38 = rec_vec(w6(w8(w8(s37, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 48, 55, 53, 53, 32, 114, 111), 16, 111, 116, 32, 33, 103, 10), 38, 22, 0) in
    // 39: bad age unit: "d /tmp/a - - - 5z\n" (18)
    let s39 = rec_vec(w2(w8(w8(s38, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 45, 32, 45, 32, 45, 32, 53), 16, 122, 10), 39, 18, 0) in
    // 40: bad age text: "d /tmp/a - - - ab\n" (18)
    let s40 = rec_vec(w2(w8(w8(s39, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 32, 45, 32, 45, 32, 45, 32, 97), 16, 98, 10), 40, 18, 0) in
    // 41: extra field (8 tokens): "d /a - - - - x y\n" (17)
    let s41 = rec_vec(w1(w8(w8(s40, 0, 100, 32, 47, 97, 32, 45, 32, 45), 8, 32, 45, 32, 45, 32, 120, 32, 121), 16, 10), 41, 17, 0) in
    // 42: control byte NUL: "d /tmp/a\0\n" (10)
    let s42 = rec_vec(w2(w8(s41, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 0, 10), 42, 10, 0) in
    // 43: bare CR without LF: "d /tmp/a\r" (9)
    rec_vec(w1(w8(s42, 0, 100, 32, 47, 116, 109, 112, 47, 97), 8, 13), 43, 9, 0);

fn main(s: ints) -> ints =
    let s0 = ints_set(s, 0, 1414352966) in // 0x544d5046 ("TMPF")
    let s1 = ints_set(s0, 1, 0) in
    let s2 = ints_set(s1, 2, 0) in
    let s3 = ints_set(s2, 3, 0) in
    let s4 = ints_set(s3, 4, 0) in
    let s5 = run_tests_a(s4) in
    let s6 = run_tests_b(s5) in
    let s7 = run_tests_c(s6) in
    let s8 = run_tests_d(s7) in
    let pass = ints_get(s8, 1, 0) in
    let fail = ints_get(s8, 2, 0) in
    let tot = ints_get(s8, 3, 0) in
    let ok = (fail == 0 && pass == tot && tot >= 44) ? 1 : 0 in
    ints_set(s8, 4, ok);
