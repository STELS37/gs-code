// systemd-portabled-conf-hdr-pure-gs: Pure-GS zero-libc systemd-portabled.conf INI validator
// Magic: 0x53505254 ("SPRT" = 1397772884)

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wgg(s:ints, i:int, v:int, en:int) -> ints =
  let cur = rg(s, i) in
  ints_set(s, i, (en != 0) ? v : cur);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_alnum(c:int) -> int = ((is_dig(c) != 0) || (is_alpha(c) != 0)) ? 1 : 0;
fn is_key_ch(c:int) -> int = ((is_alnum(c) != 0) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_bad_ctl(c:int) -> int = (((c < 32) && (c != 9) && (c != 10) && (c != 13)) || (c == 127) || (c > 127)) ? 1 : 0;

fn pb1(s:ints, o:int, a:int) -> ints = wg(s, o, a);
fn pb2(s:ints, o:int, a:int, b:int) -> ints = wg(wg(s, o, a), o+1, b);
fn pb3(s:ints, o:int, a:int, b:int, c:int) -> ints = wg(pb2(s, o, a, b), o+2, c);
fn pb4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = pb2(pb2(s, o, a, b), o+2, c, d);
fn pb5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints = wg(pb4(s, o, a, b, c, d), o+4, e);
fn pb6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = pb2(pb4(s, o, a, b, c, d), o+4, e, f);
fn pb7(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> ints = pb3(pb4(s, o, a, b, c, d), o+4, e, f, g);
fn pb8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = pb4(pb4(s, o, a, b, c, d), o+4, e, f, g, h);

fn step_clr(s:ints, i:int, lim:int) -> ints = wg(s, i, 0);
fn clr_in(s:ints) -> ints = iterate(step_clr, 240, s, 240);
fn step_clr_st(s:ints, i:int, lim:int) -> ints = wg(s, 512 + i, 0);
fn clr_st(s:ints) -> ints = iterate(step_clr_st, 256, s, 256);

fn m2(s:ints, o:int, c0:int, c1:int) -> int =
  ((rg(s, o) == c0) && (rg(s, o+1) == c1)) ? 1 : 0;
fn m3(s:ints, o:int, c0:int, c1:int, c2:int) -> int =
  ((m2(s, o, c0, c1) != 0) && (rg(s, o+2) == c2)) ? 1 : 0;
fn m4(s:ints, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  ((m2(s, o, c0, c1) != 0) && (m2(s, o+2, c2, c3) != 0)) ? 1 : 0;
fn m5(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (rg(s, o+4) == c4)) ? 1 : 0;
fn m6(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m2(s, o+4, c4, c5) != 0)) ? 1 : 0;
fn m7(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m3(s, o+4, c4, c5, c6) != 0)) ? 1 : 0;
fn m8(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m4(s, o+4, c4, c5, c6, c7) != 0)) ? 1 : 0;

// Section: [Portable] (8 bytes) -> 1
fn match_sec(s:ints, n:int) -> int =
  ((n == 8) && (m8(s, 720, 80, 111, 114, 116, 97, 98, 108, 101) != 0)) ? 1 : 0;

// Keys: 0=Image, 1=Profile, 2=Enable, 3=Runtime, 4=CopyOnly, 5=Now, 6=Extension, 7=ReadOnly
fn match_key(s:ints, n:int) -> int =
  ((n == 3) && (m3(s, 740, 78, 111, 119) != 0)) ? 5 :
  (((n == 5) && (m5(s, 740, 73, 109, 97, 103, 101) != 0)) ? 0 :
  (((n == 6) && (m6(s, 740, 69, 110, 97, 98, 108, 101) != 0)) ? 2 :
  (((n == 7) && (m7(s, 740, 80, 114, 111, 102, 105, 108, 101) != 0)) ? 1 :
  (((n == 7) && (m7(s, 740, 82, 117, 110, 116, 105, 109, 101) != 0)) ? 3 :
  (((n == 8) && (m8(s, 740, 67, 111, 112, 121, 79, 110, 108, 121) != 0)) ? 4 :
  (((n == 8) && (m8(s, 740, 82, 101, 97, 100, 79, 110, 108, 121) != 0)) ? 7 :
  (((n == 9) && (m8(s, 740, 69, 120, 116, 101, 110, 115, 105, 111) != 0) && (rg(s, 748) == 110)) ? 6 : -1)))))));

// vtype: 1=non-empty token (no internal ws), 2=Profile enum, 3=bool
fn key_vtype(kid:int) -> int =
  ((kid == 0) || (kid == 6)) ? 1 :
  ((kid == 1) ? 2 : 3);

fn is_bool_ok(s:ints, n:int) -> int =
  ((n == 1) && ((rg(s, 700) == 48) || (rg(s, 700) == 49))) ? 1 :
  (((n == 2) && (m2(s, 700, 110, 111) != 0)) ? 1 :
  (((n == 3) && (m3(s, 700, 121, 101, 115) != 0)) ? 1 :
  (((n == 4) && (m4(s, 700, 116, 114, 117, 101) != 0)) ? 1 :
  (((n == 5) && (m5(s, 700, 102, 97, 108, 115, 101) != 0)) ? 1 : 0))));

// Profile: default|nonetwork|strict|trusted
fn is_profile_ok(s:ints, n:int) -> int =
  ((n == 6) && (m6(s, 700, 115, 116, 114, 105, 99, 116) != 0)) ? 1 :
  (((n == 7) && ((m7(s, 700, 100, 101, 102, 97, 117, 108, 116) != 0) || (m7(s, 700, 116, 114, 117, 115, 116, 101, 100) != 0))) ? 1 :
  (((n == 9) && (m8(s, 700, 110, 111, 110, 101, 116, 119, 111, 114) != 0) && (rg(s, 708) == 107)) ? 1 : 0));

fn reset_line(s:ints) -> ints =
  let a = wg(s, 603, 0) in
  let b = wg(a, 604, 0) in
  let c = wg(b, 605, 0) in
  let d = wg(c, 606, 0) in
  let e = wg(d, 607, 0) in
  let f = wg(e, 608, 0) in
  let g = wg(f, 609, 0) in
  wg(g, 614, 0);

fn val_ok_now(s:ints) -> int =
  let kt = rg(s, 606) in
  let vlen = rg(s, 607) in
  let vintws = rg(s, 609) in
  let vbad = rg(s, 614) in
  (kt == 1) ? (((vlen >= 1) && (vintws == 0)) ? 1 : 0) :
  ((kt == 2) ? (((vbad == 0) && (vintws == 0) && (is_profile_ok(s, vlen) != 0)) ? 1 : 0) :
  ((kt == 3) ? (((vbad == 0) && (vintws == 0) && (is_bool_ok(s, vlen) != 0)) ? 1 : 0) : 0));

fn finalize_line(s:ints) -> ints =
  let lm = rg(s, 603) in
  let bad_lm = ((lm == 2) || (lm == 4) || (lm == 8)) ? 1 : 0 in
  let bad_val = (((lm == 5) || (lm == 6)) && (val_ok_now(s) == 0)) ? 1 : 0 in
  let s1 = wgg(s, 601, 1, ((bad_lm != 0) || (bad_val != 0)) ? 1 : 0) in
  reset_line(s1);

fn close_sec(s:ints) -> ints =
  let n = rg(s, 604) in
  let sid = match_sec(s, n) in
  let dup = ((sid == 1) && (rg(s, 513) != 0)) ? 1 : 0 in
  let ok = ((sid == 1) && (dup == 0)) ? 1 : 0 in
  let s1 = wgg(s, 601, 1, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, 513, 1, ok) in
  let s3 = wgg(s2, 600, 1, ok) in
  wg(s3, 603, 3);

fn commit_eq(s:ints) -> ints =
  let kn = rg(s, 605) in
  let kid = (kn > 0) ? match_key(s, kn) : -1 in
  let kslot = 520 + ((kid >= 0) ? kid : 0) in
  let kdup = ((kid >= 0) && (rg(s, kslot) != 0)) ? 1 : 0 in
  let bad_k = ((kid < 0) || (kdup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 601, 1, bad_k) in
  let s2 = wgg(s1, kslot, 1, (bad_k == 0) ? 1 : 0) in
  let s3 = wg(s2, 606, (kid >= 0) ? key_vtype(kid) : 0) in
  wg(s3, 603, 5);

fn push_buf_ch(s:ints, c:int, vlen:int) -> ints =
  (vlen < 12) ? wg(s, 700 + vlen, c) : wg(s, 614, 1);

fn push_val_ch(s:ints, c:int) -> ints =
  let kt = rg(s, 606) in
  let vlen = rg(s, 607) in
  let wp = rg(s, 608) in
  let s1 = wgg(s, 609, 1, wp) in
  let s2 = wg(s1, 608, 0) in
  let s3 = wg(s2, 607, vlen + 1) in
  ((kt == 2) || (kt == 3)) ? push_buf_ch(s3, c, vlen) : s3;

fn do_lm0(s:ints, c:int, ws:int) -> ints =
  (ws != 0) ? s :
  (((c == 35) || (c == 59)) ? wg(s, 603, 1) :
  ((c == 91) ? wg(s, 603, 2) :
  (((rg(s, 600) == 0) || (is_key_ch(c) == 0)) ? wg(s, 601, 1) :
    wg(wg(wg(s, 740, c), 605, 1), 603, 4))));

fn do_lm2(s:ints, c:int) -> ints =
  (c == 93) ? close_sec(s) :
  let sn = rg(s, 604) in
  (((is_alpha(c) == 0) || (sn >= 15)) ? wg(s, 601, 1) :
    wg(wg(s, 720 + sn, c), 604, sn + 1));

fn do_lm4(s:ints, c:int, ws:int) -> ints =
  (c == 61) ? commit_eq(s) :
  ((ws != 0) ? wg(s, 603, 8) :
  let kn = rg(s, 605) in
  (((is_key_ch(c) == 0) || (kn >= 23)) ? wg(s, 601, 1) :
    wg(wg(s, 740 + kn, c), 605, kn + 1)));

fn do_lm8(s:ints, c:int, ws:int) -> ints =
  (c == 61) ? commit_eq(s) :
  ((ws != 0) ? s : wg(s, 601, 1));

fn do_lm5(s:ints, c:int, ws:int) -> ints =
  (ws != 0) ? s : push_val_ch(wg(s, 603, 6), c);

fn do_lm6(s:ints, c:int, ws:int) -> ints =
  (ws != 0) ? wg(s, 608, 1) : push_val_ch(s, c);

fn step_byte_body(s:ints, c:int) -> ints =
  let lm = rg(s, 603) in
  let ws = is_ws(c) in
  (lm == 0) ? do_lm0(s, c, ws) :
  ((lm == 1) ? s :
  ((lm == 2) ? do_lm2(s, c) :
  ((lm == 3) ? ((ws != 0) ? s : wg(s, 601, 1)) :
  ((lm == 4) ? do_lm4(s, c, ws) :
  ((lm == 8) ? do_lm8(s, c, ws) :
  ((lm == 5) ? do_lm5(s, c, ws) :
  do_lm6(s, c, ws)))))));

fn step_port(s:ints, i:int, lim:int) -> ints =
  (i >= lim) ? s :
  let c = rg(s, i) in
  let bad_c = is_bad_ctl(c) in
  let pcr = rg(s, 602) in
  let s1 = wgg(s, 601, 1, ((bad_c != 0) || ((pcr != 0) && (c != 10))) ? 1 : 0) in
  (c == 13) ? wg(s1, 602, 1) :
  ((c == 10) ? finalize_line(wg(s1, 602, 0)) :
  step_byte_body(wg(s1, 602, 0), c));

fn eval_port(s:ints, len:int) -> ints =
  let s0 = clr_st(s) in
  let bad_len = ((len <= 0) || (len > 240)) ? 1 : 0 in
  let s1 = wgg(s0, 601, 1, bad_len) in
  let s2 = (bad_len != 0) ? s1 : iterate(step_port, 240, s1, len) in
  let s3 = (rg(s2, 602) != 0) ? wg(s2, 601, 1) : finalize_line(s2) in
  let ok = ((rg(s3, 601) == 0) && (rg(s3, 513) != 0) && (bad_len == 0)) ? 1 : 0 in
  wg(s3, 7944, ok);

fn rec(s:ints, want:int, len:int) -> ints =
  let s1 = eval_port(s, len) in
  let got = rg(s1, 7944) in
  let idx = rg(s1, 7950) + 1 in
  let ok = (got == want) ? 1 : 0 in
  let np = rg(s1, 7951) + ok in
  let nf = rg(s1, 7952) + (1 - ok) in
  let ff = ((ok == 0) && (rg(s1, 7953) == 0)) ? idx : rg(s1, 7953) in
  wg(wg(wg(wg(s1, 7950, idx), 7951, np), 7952, nf), 7953, ff);

fn ld_p01(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 73, 109, 97, 103, 101) in
  let s3 = pb8(s2, 16, 61, 97, 112, 112, 46, 114, 97, 119) in
  let s4 = pb1(s3, 24, 10) in
  s4;

fn ld_p02(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 73, 109, 97, 103, 101) in
  let s3 = pb8(s2, 16, 61, 47, 118, 97, 114, 47, 108, 105) in
  let s4 = pb8(s3, 24, 98, 47, 112, 111, 114, 116, 97, 98) in
  let s5 = pb8(s4, 32, 108, 101, 115, 47, 97, 112, 112, 46) in
  let s6 = pb8(s5, 40, 114, 97, 119, 10, 80, 114, 111, 102) in
  let s7 = pb8(s6, 48, 105, 108, 101, 61, 100, 101, 102, 97) in
  let s8 = pb8(s7, 56, 117, 108, 116, 10, 69, 110, 97, 98) in
  let s9 = pb8(s8, 64, 108, 101, 61, 116, 114, 117, 101, 10) in
  let s10 = pb8(s9, 72, 82, 117, 110, 116, 105, 109, 101, 61) in
  let s11 = pb8(s10, 80, 110, 111, 10, 67, 111, 112, 121, 79) in
  let s12 = pb8(s11, 88, 110, 108, 121, 61, 102, 97, 108, 115) in
  let s13 = pb8(s12, 96, 101, 10, 78, 111, 119, 61, 121, 101) in
  let s14 = pb8(s13, 104, 115, 10, 69, 120, 116, 101, 110, 115) in
  let s15 = pb8(s14, 112, 105, 111, 110, 61, 101, 120, 116, 114) in
  let s16 = pb8(s15, 120, 97, 46, 114, 97, 119, 10, 82, 101) in
  let s17 = pb8(s16, 128, 97, 100, 79, 110, 108, 121, 61, 49) in
  let s18 = pb1(s17, 136, 10) in
  s18;

fn ld_p03(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 110, 111, 110, 101, 116) in
  let s4 = pb5(s3, 24, 119, 111, 114, 107, 10) in
  s4;

fn ld_p04(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 115, 116, 114, 105, 99) in
  let s4 = pb2(s3, 24, 116, 10) in
  s4;

fn ld_p05(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 116, 114, 117, 115, 116) in
  let s4 = pb3(s3, 24, 101, 100, 10) in
  s4;

fn ld_p06(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 100, 101, 102, 97, 117) in
  let s4 = pb3(s3, 24, 108, 116, 10) in
  s4;

fn ld_p07(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb7(s2, 16, 101, 61, 116, 114, 117, 101, 10) in
  s3;

fn ld_p08(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb8(s2, 16, 101, 61, 102, 97, 108, 115, 101, 10) in
  s3;

fn ld_p09(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb6(s2, 16, 101, 61, 121, 101, 115, 10) in
  s3;

fn ld_p10(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb5(s2, 16, 101, 61, 110, 111, 10) in
  s3;

fn ld_p11(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb4(s2, 16, 101, 61, 49, 10) in
  s3;

fn ld_p12(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb4(s2, 16, 101, 61, 48, 10) in
  s3;

fn ld_p13(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 82, 117, 110, 116, 105) in
  let s3 = pb8(s2, 16, 109, 101, 61, 116, 114, 117, 101, 10) in
  s3;

fn ld_p14(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 67, 111, 112, 121, 79) in
  let s3 = pb8(s2, 16, 110, 108, 121, 61, 121, 101, 115, 10) in
  s3;

fn ld_p15(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 78, 111, 119, 61, 48) in
  let s3 = pb1(s2, 16, 10) in
  s3;

fn ld_p16(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 82, 101, 97, 100, 79) in
  let s3 = pb8(s2, 16, 110, 108, 121, 61, 102, 97, 108, 115) in
  let s4 = pb2(s3, 24, 101, 10) in
  s4;

fn ld_p17(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 120, 116, 101, 110) in
  let s3 = pb8(s2, 16, 115, 105, 111, 110, 61, 47, 111, 112) in
  let s4 = pb8(s3, 24, 116, 47, 101, 120, 116, 47, 102, 111) in
  let s5 = pb6(s4, 32, 111, 46, 114, 97, 119, 10) in
  s5;

fn ld_p18(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 73, 109, 97, 103, 101) in
  let s3 = pb8(s2, 16, 61, 109, 121, 45, 97, 112, 112, 95) in
  let s4 = pb8(s3, 24, 49, 46, 48, 46, 114, 97, 119, 10) in
  s4;

fn ld_p19(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 35, 32, 99, 111, 109, 109, 101, 110) in
  let s2 = pb8(s1, 8, 116, 10, 59, 32, 115, 101, 109, 105) in
  let s3 = pb8(s2, 16, 99, 111, 108, 111, 110, 10, 10, 91) in
  let s4 = pb8(s3, 24, 80, 111, 114, 116, 97, 98, 108, 101) in
  let s5 = pb8(s4, 32, 93, 10, 80, 114, 111, 102, 105, 108) in
  let s6 = pb8(s5, 40, 101, 61, 115, 116, 114, 105, 99, 116) in
  let s7 = pb1(s6, 48, 10) in
  s7;

fn ld_p20(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 13, 10, 73, 109, 97, 103) in
  let s3 = pb8(s2, 16, 101, 61, 97, 112, 112, 46, 114, 97) in
  let s4 = pb8(s3, 24, 119, 13, 10, 69, 110, 97, 98, 108) in
  let s5 = pb7(s4, 32, 101, 61, 121, 101, 115, 13, 10) in
  s5;

fn ld_p21(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 32, 32, 91, 80, 111, 114, 116, 97) in
  let s2 = pb8(s1, 8, 98, 108, 101, 93, 32, 32, 10, 32) in
  let s3 = pb8(s2, 16, 32, 80, 114, 111, 102, 105, 108, 101) in
  let s4 = pb8(s3, 24, 32, 61, 32, 116, 114, 117, 115, 116) in
  let s5 = pb8(s4, 32, 101, 100, 32, 32, 10, 32, 32, 82) in
  let s6 = pb8(s5, 40, 101, 97, 100, 79, 110, 108, 121, 32) in
  let s7 = pb5(s6, 48, 61, 32, 48, 32, 10) in
  s7;

fn ld_p22(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb6(s2, 16, 101, 61, 116, 114, 117, 101) in
  s3;

fn ld_p23(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb3(s1, 8, 101, 93, 10) in
  s2;

fn ld_n01(s:ints) -> ints =
  let s0 = clr_in(s) in
  s0;

fn ld_n02(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 73, 109, 97, 103, 101) in
  let s3 = pb8(s2, 16, 61, 97, 97, 97, 97, 97, 97, 97) in
  let s4 = pb8(s3, 24, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s5 = pb8(s4, 32, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s6 = pb8(s5, 40, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s7 = pb8(s6, 48, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s8 = pb8(s7, 56, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s9 = pb8(s8, 64, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s10 = pb8(s9, 72, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s11 = pb8(s10, 80, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s12 = pb8(s11, 88, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s13 = pb8(s12, 96, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s14 = pb8(s13, 104, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s15 = pb8(s14, 112, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s16 = pb8(s15, 120, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s17 = pb8(s16, 128, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s18 = pb8(s17, 136, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s19 = pb8(s18, 144, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s20 = pb8(s19, 152, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s21 = pb8(s20, 160, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s22 = pb8(s21, 168, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s23 = pb8(s22, 176, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s24 = pb8(s23, 184, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s25 = pb8(s24, 192, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s26 = pb8(s25, 200, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s27 = pb8(s26, 208, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s28 = pb8(s27, 216, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s29 = pb8(s28, 224, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s30 = pb8(s29, 232, 97, 97, 97, 97, 97, 97, 97, 97) in
  let s31 = pb8(s30, 240, 97, 97, 97, 97, 97, 97, 97, 10) in
  s31;

fn ld_n03(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 77, 97, 110, 97, 103, 101, 114) in
  let s2 = pb8(s1, 8, 93, 10, 69, 110, 97, 98, 108, 101) in
  let s3 = pb6(s2, 16, 61, 116, 114, 117, 101, 10) in
  s3;

fn ld_n04(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 10, 69, 110, 97, 98, 108, 101) in
  let s3 = pb6(s2, 16, 61, 116, 114, 117, 101, 10) in
  s3;

fn ld_n05(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb8(s2, 16, 101, 61, 116, 114, 117, 101, 10, 91) in
  let s4 = pb8(s3, 24, 80, 111, 114, 116, 97, 98, 108, 101) in
  let s5 = pb8(s4, 32, 93, 10, 78, 111, 119, 61, 110, 111) in
  let s6 = pb1(s5, 40, 10) in
  s6;

fn ld_n06(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 69, 110, 97, 98, 108, 101, 61, 116) in
  let s2 = pb8(s1, 8, 114, 117, 101, 10, 91, 80, 111, 114) in
  let s3 = pb7(s2, 16, 116, 97, 98, 108, 101, 93, 10) in
  s3;

fn ld_n07(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 85, 110, 107, 110, 111) in
  let s3 = pb8(s2, 16, 119, 110, 75, 101, 121, 61, 49, 10) in
  s3;

fn ld_n08(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb8(s2, 16, 101, 61, 116, 114, 117, 101, 10, 69) in
  let s4 = pb8(s3, 24, 110, 97, 98, 108, 101, 61, 102, 97) in
  let s5 = pb4(s4, 32, 108, 115, 101, 10) in
  s5;

fn ld_n09(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 115, 116, 114, 105, 99) in
  let s4 = pb8(s3, 24, 116, 10, 80, 114, 111, 102, 105, 108) in
  let s5 = pb8(s4, 32, 101, 61, 116, 114, 117, 115, 116, 101) in
  let s6 = pb2(s5, 40, 100, 10) in
  s6;

fn ld_n10(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb7(s2, 16, 101, 32, 116, 114, 117, 101, 10) in
  s3;

fn ld_n11(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 111, 112, 101, 110, 10) in
  s3;

fn ld_n12(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 80, 114, 111, 102, 105) in
  let s3 = pb8(s2, 16, 108, 101, 61, 68, 69, 70, 65, 85) in
  let s4 = pb3(s3, 24, 76, 84, 10) in
  s4;

fn ld_n13(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb8(s2, 16, 101, 61, 109, 97, 121, 98, 101, 10) in
  s3;

fn ld_n14(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 82, 117, 110, 116, 105) in
  let s3 = pb5(s2, 16, 109, 101, 61, 50, 10) in
  s3;

fn ld_n15(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 67, 111, 112, 121, 79) in
  let s3 = pb8(s2, 16, 110, 108, 121, 61, 84, 82, 85, 69) in
  let s4 = pb1(s3, 24, 10) in
  s4;

fn ld_n16(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 78, 111, 119, 61, 10) in
  s2;

fn ld_n17(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 82, 101, 97, 100, 79) in
  let s3 = pb8(s2, 16, 110, 108, 121, 61, 121, 101, 115, 32) in
  let s4 = pb3(s3, 24, 110, 111, 10) in
  s4;

fn ld_n18(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 73, 109, 97, 103, 101) in
  let s3 = pb2(s2, 16, 61, 10) in
  s3;

fn ld_n19(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 73, 109, 97, 103, 101) in
  let s3 = pb8(s2, 16, 61, 97, 32, 98, 46, 114, 97, 119) in
  let s4 = pb1(s3, 24, 10) in
  s4;

fn ld_n20(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 120, 116, 101, 110) in
  let s3 = pb6(s2, 16, 115, 105, 111, 110, 61, 10) in
  s3;

fn ld_n21(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 120, 116, 101, 110) in
  let s3 = pb8(s2, 16, 115, 105, 111, 110, 61, 101, 120, 116) in
  let s4 = pb8(s3, 24, 32, 111, 110, 101, 46, 114, 97, 119) in
  let s5 = pb1(s4, 32, 10) in
  s5;

fn ld_n22(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 13, 69, 110, 97, 98, 108) in
  let s3 = pb7(s2, 16, 101, 61, 116, 114, 117, 101, 10) in
  s3;

fn ld_n23(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 80, 111, 114, 116, 97, 98, 108) in
  let s2 = pb8(s1, 8, 101, 93, 10, 69, 110, 97, 98, 108) in
  let s3 = pb8(s2, 16, 101, 61, 116, 114, 117, 101, 7, 10) in
  s3;

fn run_pos(s:ints) -> ints =
  let r1 = rec(ld_p01(s), 1, 25) in
  let r2 = rec(ld_p02(r1), 1, 137) in
  let r3 = rec(ld_p03(r2), 1, 29) in
  let r4 = rec(ld_p04(r3), 1, 26) in
  let r5 = rec(ld_p05(r4), 1, 27) in
  let r6 = rec(ld_p06(r5), 1, 27) in
  let r7 = rec(ld_p07(r6), 1, 23) in
  let r8 = rec(ld_p08(r7), 1, 24) in
  let r9 = rec(ld_p09(r8), 1, 22) in
  let r10 = rec(ld_p10(r9), 1, 21) in
  let r11 = rec(ld_p11(r10), 1, 20) in
  let r12 = rec(ld_p12(r11), 1, 20) in
  let r13 = rec(ld_p13(r12), 1, 24) in
  let r14 = rec(ld_p14(r13), 1, 24) in
  let r15 = rec(ld_p15(r14), 1, 17) in
  let r16 = rec(ld_p16(r15), 1, 26) in
  let r17 = rec(ld_p17(r16), 1, 38) in
  let r18 = rec(ld_p18(r17), 1, 32) in
  let r19 = rec(ld_p19(r18), 1, 49) in
  let r20 = rec(ld_p20(r19), 1, 39) in
  let r21 = rec(ld_p21(r20), 1, 53) in
  let r22 = rec(ld_p22(r21), 1, 22) in
  let r23 = rec(ld_p23(r22), 1, 11) in
  r23;

fn run_neg(s:ints) -> ints =
  let r1 = rec(ld_n01(s), 0, 0) in
  let r2 = rec(ld_n02(r1), 0, 248) in
  let r3 = rec(ld_n03(r2), 0, 22) in
  let r4 = rec(ld_n04(r3), 0, 22) in
  let r5 = rec(ld_n05(r4), 0, 41) in
  let r6 = rec(ld_n06(r5), 0, 23) in
  let r7 = rec(ld_n07(r6), 0, 24) in
  let r8 = rec(ld_n08(r7), 0, 36) in
  let r9 = rec(ld_n09(r8), 0, 42) in
  let r10 = rec(ld_n10(r9), 0, 23) in
  let r11 = rec(ld_n11(r10), 0, 24) in
  let r12 = rec(ld_n12(r11), 0, 27) in
  let r13 = rec(ld_n13(r12), 0, 24) in
  let r14 = rec(ld_n14(r13), 0, 21) in
  let r15 = rec(ld_n15(r14), 0, 25) in
  let r16 = rec(ld_n16(r15), 0, 16) in
  let r17 = rec(ld_n17(r16), 0, 27) in
  let r18 = rec(ld_n18(r17), 0, 18) in
  let r19 = rec(ld_n19(r18), 0, 25) in
  let r20 = rec(ld_n20(r19), 0, 22) in
  let r21 = rec(ld_n21(r20), 0, 33) in
  let r22 = rec(ld_n22(r21), 0, 23) in
  let r23 = rec(ld_n23(r22), 0, 24) in
  r23;

fn main(s:ints) -> ints =
  let s0 = wg(wg(wg(wg(s, 7950, 0), 7951, 0), 7952, 0), 7953, 0) in
  let s1 = run_pos(s0) in
  let s2 = run_neg(s1) in
  let passed = rg(s2, 7951) in
  let failed = rg(s2, 7952) in
  let ff = rg(s2, 7953) in
  let total = 46 in
  let all_ok = ((failed == 0) && (passed == total)) ? 1 : 0 in
  wg(wg(wg(wg(wg(wg(wg(wg(s2, 7936, all_ok), 7937, passed), 7938, total), 7939, failed), 7940, ff), 7941, 1), 7942, 1), 7943, 1397772884);
