// systemd-timer-ini-hdr-pure-gs: Pure-GS zero-libc systemd *.timer INI header validator
// Magic: 0x53544D52 ("STMR" = 1398033746)

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wgg(s:ints, i:int, v:int, en:int) -> ints = ints_set(s, i, (en != 0) ? v : rg(s, i));
fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_alnum(c:int) -> int = ((is_dig(c) != 0) || (is_alpha(c) != 0)) ? 1 : 0;
fn is_key_ch(c:int) -> int = ((is_alnum(c) != 0) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_unit_ch(c:int) -> int = ((is_alnum(c) != 0) || (c == 58) || (c == 95) || (c == 64) || (c == 46) || (c == 45)) ? 1 : 0;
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
fn m7(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m3(s, o+4, c4, c5, c6) != 0)) ? 1 : 0;
fn m8(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m4(s, o+4, c4, c5, c6, c7) != 0)) ? 1 : 0;

fn match_sec(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 720, 85, 110, 105, 116) != 0)) ? 1 :
  (((n == 5) && (m5(s, 720, 84, 105, 109, 101, 114) != 0)) ? 2 :
  (((n == 7) && (m7(s, 720, 73, 110, 115, 116, 97, 108, 108) != 0)) ? 3 : 0));

fn match_tkey_a(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 740, 85, 110, 105, 116) != 0)) ? 11 :
  (((n == 9) && (m8(s, 740, 79, 110, 66, 111, 111, 116, 83, 101) != 0) && (rg(s, 748) == 99)) ? 0 :
  (((n == 10) && (m8(s, 740, 79, 110, 67, 97, 108, 101, 110, 100) != 0) && (m2(s, 748, 97, 114) != 0)) ? 7 :
  (((n == 10) && (m8(s, 740, 80, 101, 114, 115, 105, 115, 116, 101) != 0) && (m2(s, 748, 110, 116) != 0)) ? 8 :
  (((n == 10) && (m8(s, 740, 87, 97, 107, 101, 83, 121, 115, 116) != 0) && (m2(s, 748, 101, 109) != 0)) ? 9 :
  -1))));

fn match_tkey_b(s:ints, n:int) -> int =
  ((n == 11) && (m8(s, 740, 79, 110, 65, 99, 116, 105, 118, 101) != 0) && (m3(s, 748, 83, 101, 99) != 0)) ? 1 :
  (((n == 11) && (m8(s, 740, 65, 99, 99, 117, 114, 97, 99, 121) != 0) && (m3(s, 748, 83, 101, 99) != 0)) ? 5 :
  (((n == 12) && (m8(s, 740, 79, 110, 83, 116, 97, 114, 116, 117) != 0) && (m4(s, 748, 112, 83, 101, 99) != 0)) ? 2 :
  (((n == 15) && (m8(s, 740, 79, 110, 85, 110, 105, 116, 65, 99) != 0) && (m7(s, 748, 116, 105, 118, 101, 83, 101, 99) != 0)) ? 3 :
  -1)));

fn match_tkey_c(s:ints, n:int) -> int =
  ((n == 17) && (m8(s, 740, 79, 110, 85, 110, 105, 116, 73, 110) != 0) && (m8(s, 748, 97, 99, 116, 105, 118, 101, 83, 101) != 0) && (rg(s, 756) == 99)) ? 4 :
  (((n == 17) && (m8(s, 740, 82, 101, 109, 97, 105, 110, 65, 102) != 0) && (m8(s, 748, 116, 101, 114, 69, 108, 97, 112, 115) != 0) && (rg(s, 756) == 101)) ? 10 :
  (((n == 18) && (m8(s, 740, 82, 97, 110, 100, 111, 109, 105, 122) != 0) && (m8(s, 748, 101, 100, 68, 101, 108, 97, 121, 83) != 0) && (m2(s, 756, 101, 99) != 0)) ? 6 :
  -1));

fn match_tkey(s:ints, n:int) -> int =
  let a = match_tkey_a(s, n) in
  (a >= 0) ? a :
  let b = match_tkey_b(s, n) in
  (b >= 0) ? b : match_tkey_c(s, n);

fn tkey_type(kid:int) -> int =
  ((kid >= 0) && (kid <= 6)) ? 1 :
  ((kid == 7) ? 2 :
  (((kid >= 8) && (kid <= 10)) ? 3 :
  ((kid == 11) ? 4 : 0)));

fn is_bool_ok(s:ints, n:int) -> int =
  ((n == 1) && ((rg(s, 700) == 48) || (rg(s, 700) == 49))) ? 1 :
  (((n == 2) && (m2(s, 700, 110, 111) != 0)) ? 1 :
  (((n == 3) && (m3(s, 700, 121, 101, 115) != 0)) ? 1 :
  (((n == 4) && (m4(s, 700, 116, 114, 117, 101) != 0)) ? 1 :
  (((n == 5) && (m5(s, 700, 102, 97, 108, 115, 101) != 0)) ? 1 : 0))));

fn is_dur_suf_ok(s:ints, n:int) -> int =
  (n == 0) ? 1 :
  (((n == 1) && ((rg(s, 700) == 115) || (rg(s, 700) == 109) || (rg(s, 700) == 104) || (rg(s, 700) == 100) || (rg(s, 700) == 119))) ? 1 :
  (((n == 2) && ((m2(s, 700, 109, 115) != 0) || (m2(s, 700, 117, 115) != 0) || (m2(s, 700, 110, 115) != 0) || (m2(s, 700, 104, 114) != 0))) ? 1 :
  (((n == 3) && ((m3(s, 700, 115, 101, 99) != 0) || (m3(s, 700, 109, 105, 110) != 0) || (m3(s, 700, 100, 97, 121) != 0))) ? 1 :
  (((n == 4) && (m4(s, 700, 119, 101, 101, 107) != 0)) ? 1 : 0))));

fn ring_at(s:ints, vlen:int, back:int) -> int =
  rg(s, 700 + ((vlen - back) % 8));

fn is_unit_ok(s:ints, vlen:int) -> int =
  ((vlen > 8) && (ring_at(s, vlen, 8) == 46) && (ring_at(s, vlen, 7) == 115) && (ring_at(s, vlen, 6) == 101) && (ring_at(s, vlen, 5) == 114) && (ring_at(s, vlen, 4) == 118) && (ring_at(s, vlen, 3) == 105) && (ring_at(s, vlen, 2) == 99) && (ring_at(s, vlen, 1) == 101)) ? 1 :
  (((vlen > 7) && (ring_at(s, vlen, 7) == 46) && (ring_at(s, vlen, 6) == 116) && (ring_at(s, vlen, 5) == 97) && (ring_at(s, vlen, 4) == 114) && (ring_at(s, vlen, 3) == 103) && (ring_at(s, vlen, 2) == 101) && (ring_at(s, vlen, 1) == 116)) ? 1 :
  (((vlen > 7) && (ring_at(s, vlen, 7) == 46) && (ring_at(s, vlen, 6) == 115) && (ring_at(s, vlen, 5) == 111) && (ring_at(s, vlen, 4) == 99) && (ring_at(s, vlen, 3) == 107) && (ring_at(s, vlen, 2) == 101) && (ring_at(s, vlen, 1) == 116)) ? 1 :
  (((vlen > 6) && (ring_at(s, vlen, 6) == 46) && (ring_at(s, vlen, 5) == 116) && (ring_at(s, vlen, 4) == 105) && (ring_at(s, vlen, 3) == 109) && (ring_at(s, vlen, 2) == 101) && (ring_at(s, vlen, 1) == 114)) ? 1 :
  (((vlen > 6) && (ring_at(s, vlen, 6) == 46) && (ring_at(s, vlen, 5) == 109) && (ring_at(s, vlen, 4) == 111) && (ring_at(s, vlen, 3) == 117) && (ring_at(s, vlen, 2) == 110) && (ring_at(s, vlen, 1) == 116)) ? 1 :
  (((vlen > 5) && (ring_at(s, vlen, 5) == 46) && (ring_at(s, vlen, 4) == 112) && (ring_at(s, vlen, 3) == 97) && (ring_at(s, vlen, 2) == 116) && (ring_at(s, vlen, 1) == 104)) ? 1 : 0)))));

fn reset_line(s:ints) -> ints =
  let a = wg(s, 603, 0) in
  let b = wg(a, 604, 0) in
  let c = wg(b, 605, 0) in
  let d = wg(c, 606, 0) in
  let e = wg(d, 607, 0) in
  let f = wg(e, 608, 0) in
  let g = wg(f, 609, 0) in
  let h = wg(g, 610, 0) in
  let j = wg(h, 611, 0) in
  let k = wg(j, 612, 0) in
  let m = wg(k, 613, 0) in
  wg(m, 614, 0);

fn val_ok_now(s:ints) -> int =
  let kt = rg(s, 606) in
  let vlen = rg(s, 607) in
  let vintws = rg(s, 609) in
  let vbad = rg(s, 614) in
  let dcnt = rg(s, 610) in
  let dsuflen = rg(s, 612) in
  (kt == 0) ? 1 :
  ((kt == 2) ? ((vlen >= 1) ? 1 : 0) :
  ((kt == 3) ? (((vbad == 0) && (vintws == 0) && (is_bool_ok(s, vlen) != 0)) ? 1 : 0) :
  ((kt == 1) ? (((vbad == 0) && (vintws == 0) && (dcnt >= 1) && (is_dur_suf_ok(s, dsuflen) != 0)) ? 1 : 0) :
  ((kt == 4) ? (((vbad == 0) && (vintws == 0) && (is_unit_ok(s, vlen) != 0)) ? 1 : 0) : 0))));

fn finalize_line(s:ints) -> ints =
  let lm = rg(s, 603) in
  let bad_lm = ((lm == 2) || (lm == 4) || (lm == 8)) ? 1 : 0 in
  let bad_val = (((lm == 5) || (lm == 6)) && (val_ok_now(s) == 0)) ? 1 : 0 in
  let s1 = wgg(s, 601, 1, ((bad_lm != 0) || (bad_val != 0)) ? 1 : 0) in
  reset_line(s1);

fn close_sec(s:ints) -> ints =
  let n = rg(s, 604) in
  let sid = match_sec(s, n) in
  let seen_slot = (sid == 1) ? 512 : ((sid == 2) ? 513 : 514) in
  let dup = ((sid > 0) && (rg(s, seen_slot) != 0)) ? 1 : 0 in
  let ok = ((sid > 0) && (dup == 0)) ? 1 : 0 in
  let s1 = wgg(s, 601, 1, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, seen_slot, 1, ok) in
  let s3 = wgg(s2, 600, sid, ok) in
  wg(s3, 603, 3);

fn commit_eq(s:ints) -> ints =
  let cs = rg(s, 600) in
  let kn = rg(s, 605) in
  let is_t = (cs == 2) ? 1 : 0 in
  let kid = (is_t != 0) ? match_tkey(s, kn) : 0 in
  let kdup = ((is_t != 0) && (kid >= 0) && (rg(s, 520 + kid) != 0)) ? 1 : 0 in
  let bad_k = ((kn == 0) || ((is_t != 0) && ((kid < 0) || (kdup != 0)))) ? 1 : 0 in
  let s1 = wgg(s, 601, 1, bad_k) in
  let s2 = wgg(s1, 520 + ((kid >= 0) ? kid : 0), 1, ((is_t != 0) && (bad_k == 0)) ? 1 : 0) in
  let s3 = wg(s2, 606, (is_t != 0) ? tkey_type(kid) : 0) in
  wg(s3, 603, 5);

fn push_bool_ch(s:ints, c:int, vlen:int) -> ints =
  (vlen < 8) ? wg(s, 700 + vlen, c) : wg(s, 614, 1);

fn push_dur_ch(s:ints, c:int) -> ints =
  let dph = rg(s, 611) in
  let dcnt = rg(s, 610) in
  let dsl = rg(s, 612) in
  let dig = is_dig(c) in
  let alp = is_alpha(c) in
  (((dig != 0) && (dph == 0)) ? wg(s, 610, dcnt + 1) :
  ((alp != 0) ? wg(wg(wgg(s, 700 + ((dsl < 6) ? dsl : 0), c, (dsl < 6) ? 1 : 0), 611, 1), 612, dsl + 1) :
  wg(s, 614, 1)));

fn push_unit_ch(s:ints, c:int, vlen:int) -> ints =
  let u_badch = (is_unit_ch(c) == 0) ? 1 : 0 in
  let u_dd = ((c == 46) && (rg(s, 613) != 0)) ? 1 : 0 in
  let s1 = wgg(s, 614, 1, ((u_badch != 0) || (u_dd != 0)) ? 1 : 0) in
  let s2 = wg(s1, 613, (c == 46) ? 1 : 0) in
  wg(s2, 700 + (vlen % 8), c);

fn push_val_ch(s:ints, c:int) -> ints =
  let kt = rg(s, 606) in
  let vlen = rg(s, 607) in
  let wp = rg(s, 608) in
  let s1 = wgg(s, 609, 1, wp) in
  let s2 = wg(s1, 608, 0) in
  let s3 = wg(s2, 607, vlen + 1) in
  (kt == 3) ? push_bool_ch(s3, c, vlen) :
  ((kt == 1) ? push_dur_ch(s3, c) :
  ((kt == 4) ? push_unit_ch(s3, c, vlen) : s3));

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

fn step_timer(s:ints, i:int, lim:int) -> ints =
  (i >= lim) ? s :
  let c = rg(s, i) in
  let bad_c = is_bad_ctl(c) in
  let pcr = rg(s, 602) in
  let s1 = wgg(s, 601, 1, ((bad_c != 0) || ((pcr != 0) && (c != 10))) ? 1 : 0) in
  (c == 13) ? wg(s1, 602, 1) :
  ((c == 10) ? finalize_line(wg(s1, 602, 0)) :
  step_byte_body(wg(s1, 602, 0), c));

fn eval_timer(s:ints, len:int) -> ints =
  let s0 = clr_st(s) in
  let bad_len = ((len <= 0) || (len > 240)) ? 1 : 0 in
  let s1 = wgg(s0, 601, 1, bad_len) in
  let s2 = (bad_len != 0) ? s1 : iterate(step_timer, 240, s1, len) in
  let s3 = (rg(s2, 602) != 0) ? wg(s2, 601, 1) : finalize_line(s2) in
  let ok = ((rg(s3, 601) == 0) && (rg(s3, 513) != 0) && (bad_len == 0)) ? 1 : 0 in
  wg(s3, 7944, ok);

fn rec(s:ints, want:int, len:int) -> ints =
  let s1 = eval_timer(s, len) in
  let got = rg(s1, 7944) in
  let idx = rg(s1, 7950) + 1 in
  let ok = (got == want) ? 1 : 0 in
  let np = rg(s1, 7951) + ok in
  let nf = rg(s1, 7952) + (1 - ok) in
  let ff = ((ok == 0) && (rg(s1, 7953) == 0)) ? idx : rg(s1, 7953) in
  wg(wg(wg(wg(s1, 7950, idx), 7951, np), 7952, nf), 7953, ff);

fn ld_p01(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 49, 53, 109, 105, 110, 10) in
  s3;

fn ld_p02(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 85, 110, 105, 116, 93, 10, 68) in
  let s2 = pb8(s1, 8, 101, 115, 99, 114, 105, 112, 116, 105) in
  let s3 = pb8(s2, 16, 111, 110, 61, 68, 97, 105, 108, 121) in
  let s4 = pb8(s3, 24, 32, 98, 97, 99, 107, 117, 112, 10) in
  let s5 = pb8(s4, 32, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s6 = pb8(s5, 40, 79, 110, 67, 97, 108, 101, 110, 100) in
  let s7 = pb8(s6, 48, 97, 114, 61, 100, 97, 105, 108, 121) in
  let s8 = pb8(s7, 56, 10, 80, 101, 114, 115, 105, 115, 116) in
  let s9 = pb8(s8, 64, 101, 110, 116, 61, 116, 114, 117, 101) in
  let s10 = pb8(s9, 72, 10, 82, 97, 110, 100, 111, 109, 105) in
  let s11 = pb8(s10, 80, 122, 101, 100, 68, 101, 108, 97, 121) in
  let s12 = pb8(s11, 88, 83, 101, 99, 61, 49, 104, 10, 91) in
  let s13 = pb8(s12, 96, 73, 110, 115, 116, 97, 108, 108, 93) in
  let s14 = pb8(s13, 104, 10, 87, 97, 110, 116, 101, 100, 66) in
  let s15 = pb8(s14, 112, 121, 61, 116, 105, 109, 101, 114, 115) in
  let s16 = pb8(s15, 120, 46, 116, 97, 114, 103, 101, 116, 10) in
  s16;

fn ld_p03(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 65, 99, 116, 105, 118, 101) in
  let s3 = pb8(s2, 16, 83, 101, 99, 61, 51, 48, 115, 10) in
  s3;

fn ld_p04(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 83, 116, 97, 114, 116, 117) in
  let s3 = pb8(s2, 16, 112, 83, 101, 99, 61, 53, 109, 10) in
  s3;

fn ld_p05(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 85, 110, 105, 116, 65, 99) in
  let s3 = pb8(s2, 16, 116, 105, 118, 101, 83, 101, 99, 61) in
  let s4 = pb3(s3, 24, 49, 100, 10) in
  s4;

fn ld_p06(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 85, 110, 105, 116, 73, 110) in
  let s3 = pb8(s2, 16, 97, 99, 116, 105, 118, 101, 83, 101) in
  let s4 = pb5(s3, 24, 99, 61, 50, 119, 10) in
  s4;

fn ld_p07(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 65, 99, 99, 117, 114, 97, 99, 121) in
  let s3 = pb8(s2, 16, 83, 101, 99, 61, 53, 48, 48, 109) in
  let s4 = pb2(s3, 24, 115, 10) in
  s4;

fn ld_p08(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 82, 97, 110, 100, 111, 109, 105, 122) in
  let s3 = pb8(s2, 16, 101, 100, 68, 101, 108, 97, 121, 83) in
  let s4 = pb8(s3, 24, 101, 99, 61, 50, 53, 48, 117, 115) in
  let s5 = pb1(s4, 32, 10) in
  s5;

fn ld_p09(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 49, 48, 48, 110, 115, 10) in
  s3;

fn ld_p10(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb5(s2, 16, 99, 61, 49, 48, 10) in
  s3;

fn ld_p11(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 50, 115, 101, 99, 10, 79) in
  let s4 = pb8(s3, 24, 110, 65, 99, 116, 105, 118, 101, 83) in
  let s5 = pb8(s4, 32, 101, 99, 61, 51, 109, 105, 110, 10) in
  let s6 = pb8(s5, 40, 65, 99, 99, 117, 114, 97, 99, 121) in
  let s7 = pb8(s6, 48, 83, 101, 99, 61, 49, 104, 114, 10) in
  let s8 = pb8(s7, 56, 79, 110, 85, 110, 105, 116, 65, 99) in
  let s9 = pb8(s8, 64, 116, 105, 118, 101, 83, 101, 99, 61) in
  let s10 = pb8(s9, 72, 49, 100, 97, 121, 10, 79, 110, 85) in
  let s11 = pb8(s10, 80, 110, 105, 116, 73, 110, 97, 99, 116) in
  let s12 = pb8(s11, 88, 105, 118, 101, 83, 101, 99, 61, 49) in
  let s13 = pb5(s12, 96, 119, 101, 101, 107, 10) in
  s13;

fn ld_p12(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 80, 101, 114, 115, 105, 115, 116, 101) in
  let s3 = pb8(s2, 16, 110, 116, 61, 102, 97, 108, 115, 101) in
  let s4 = pb1(s3, 24, 10) in
  s4;

fn ld_p13(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 87, 97, 107, 101, 83, 121, 115, 116) in
  let s3 = pb7(s2, 16, 101, 109, 61, 121, 101, 115, 10) in
  s3;

fn ld_p14(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 82, 101, 109, 97, 105, 110, 65, 102) in
  let s3 = pb8(s2, 16, 116, 101, 114, 69, 108, 97, 112, 115) in
  let s4 = pb5(s3, 24, 101, 61, 110, 111, 10) in
  s4;

fn ld_p15(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 80, 101, 114, 115, 105, 115, 116, 101) in
  let s3 = pb8(s2, 16, 110, 116, 61, 49, 10, 87, 97, 107) in
  let s4 = pb8(s3, 24, 101, 83, 121, 115, 116, 101, 109, 61) in
  let s5 = pb8(s4, 32, 48, 10, 82, 101, 109, 97, 105, 110) in
  let s6 = pb8(s5, 40, 65, 102, 116, 101, 114, 69, 108, 97) in
  let s7 = pb6(s6, 48, 112, 115, 101, 61, 49, 10) in
  s7;

fn ld_p16(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 98, 97, 99) in
  let s3 = pb8(s2, 16, 107, 117, 112, 46, 115, 101, 114, 118) in
  let s4 = pb4(s3, 24, 105, 99, 101, 10) in
  s4;

fn ld_p17(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 100, 97, 105) in
  let s3 = pb8(s2, 16, 108, 121, 45, 115, 121, 110, 99, 46) in
  let s4 = pb7(s3, 24, 116, 97, 114, 103, 101, 116, 10) in
  s4;

fn ld_p18(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 99, 108, 101) in
  let s3 = pb8(s2, 16, 97, 110, 117, 112, 46, 116, 105, 109) in
  let s4 = pb3(s3, 24, 101, 114, 10) in
  s4;

fn ld_p19(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 97, 112, 112) in
  let s3 = pb8(s2, 16, 64, 49, 46, 115, 111, 99, 107, 101) in
  let s4 = pb2(s3, 24, 116, 10) in
  s4;

fn ld_p20(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 119, 97, 116) in
  let s3 = pb8(s2, 16, 99, 104, 58, 102, 111, 111, 46, 112) in
  let s4 = pb4(s3, 24, 97, 116, 104, 10) in
  s4;

fn ld_p21(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 109, 110, 116) in
  let s3 = pb8(s2, 16, 45, 100, 97, 116, 97, 46, 109, 111) in
  let s4 = pb4(s3, 24, 117, 110, 116, 10) in
  s4;

fn ld_p22(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 35, 32, 108, 101, 97, 100, 32, 99) in
  let s2 = pb8(s1, 8, 111, 109, 109, 101, 110, 116, 13, 10) in
  let s3 = pb8(s2, 16, 59, 32, 115, 101, 109, 105, 32, 99) in
  let s4 = pb8(s3, 24, 111, 109, 109, 101, 110, 116, 13, 10) in
  let s5 = pb8(s4, 32, 13, 10, 32, 32, 91, 84, 105, 109) in
  let s6 = pb8(s5, 40, 101, 114, 93, 32, 32, 13, 10, 32) in
  let s7 = pb8(s6, 48, 32, 79, 110, 66, 111, 111, 116, 83) in
  let s8 = pb8(s7, 56, 101, 99, 32, 61, 32, 49, 53, 115) in
  let s9 = pb8(s8, 64, 32, 32, 13, 10, 32, 32, 80, 101) in
  let s10 = pb8(s9, 72, 114, 115, 105, 115, 116, 101, 110, 116) in
  let s11 = pb8(s10, 80, 32, 61, 32, 121, 101, 115, 32, 13) in
  let s12 = pb1(s11, 88, 10) in
  s12;

fn ld_p23(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb4(s2, 16, 99, 61, 53, 115) in
  s3;

fn ld_n01(s:ints) -> ints =
  let s0 = clr_in(s) in
  s0;

fn ld_n02(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 67, 97, 108, 101, 110, 100) in
  let s3 = pb8(s2, 16, 97, 114, 61, 97, 97, 97, 97, 97) in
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
  let s31 = pb5(s30, 240, 97, 97, 97, 97, 10) in
  s31;

fn ld_n03(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 85, 110, 105, 116, 93, 10, 68) in
  let s2 = pb8(s1, 8, 101, 115, 99, 114, 105, 112, 116, 105) in
  let s3 = pb8(s2, 16, 111, 110, 61, 111, 110, 108, 121, 32) in
  let s4 = pb5(s3, 24, 117, 110, 105, 116, 10) in
  s4;

fn ld_n04(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 83, 101, 114, 118, 105, 99, 101) in
  let s2 = pb8(s1, 8, 93, 10, 69, 120, 101, 99, 83, 116) in
  let s3 = pb8(s2, 16, 97, 114, 116, 61, 47, 98, 105, 110) in
  let s4 = pb8(s3, 24, 47, 116, 114, 117, 101, 10, 91, 84) in
  let s5 = pb8(s4, 32, 105, 109, 101, 114, 93, 10, 79, 110) in
  let s6 = pb8(s5, 40, 66, 111, 111, 116, 83, 101, 99, 61) in
  let s7 = pb3(s6, 48, 49, 115, 10) in
  s7;

fn ld_n05(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 10, 79) in
  let s2 = pb8(s1, 8, 110, 66, 111, 111, 116, 83, 101, 99) in
  let s3 = pb4(s2, 16, 61, 49, 115, 10) in
  s3;

fn ld_n06(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 49, 115, 10, 91, 84, 105) in
  let s4 = pb8(s3, 24, 109, 101, 114, 93, 10, 79, 110, 65) in
  let s5 = pb8(s4, 32, 99, 116, 105, 118, 101, 83, 101, 99) in
  let s6 = pb4(s5, 40, 61, 50, 115, 10) in
  s6;

fn ld_n07(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 85, 110, 105, 116, 93, 10, 65) in
  let s2 = pb8(s1, 8, 61, 49, 10, 91, 85, 110, 105, 116) in
  let s3 = pb8(s2, 16, 93, 10, 66, 61, 50, 10, 91, 84) in
  let s4 = pb8(s3, 24, 105, 109, 101, 114, 93, 10, 79, 110) in
  let s5 = pb8(s4, 32, 66, 111, 111, 116, 83, 101, 99, 61) in
  let s6 = pb3(s5, 40, 49, 115, 10) in
  s6;

fn ld_n08(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s2 = pb8(s1, 8, 99, 61, 49, 115, 10, 91, 84, 105) in
  let s3 = pb8(s2, 16, 109, 101, 114, 93, 10, 79, 110, 65) in
  let s4 = pb8(s3, 24, 99, 116, 105, 118, 101, 83, 101, 99) in
  let s5 = pb4(s4, 32, 61, 50, 115, 10) in
  s5;

fn ld_n09(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 70, 111, 111, 66, 97, 114, 61, 49) in
  let s3 = pb2(s2, 16, 115, 10) in
  s3;

fn ld_n10(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 49, 115, 10, 79, 110, 66) in
  let s4 = pb8(s3, 24, 111, 111, 116, 83, 101, 99, 61, 50) in
  let s5 = pb2(s4, 32, 115, 10) in
  s5;

fn ld_n11(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 32, 49, 53, 109, 105, 110, 10) in
  s3;

fn ld_n12(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 80, 101, 114, 115, 105, 115, 116, 101) in
  let s3 = pb8(s2, 16, 110, 116, 61, 109, 97, 121, 98, 101) in
  let s4 = pb1(s3, 24, 10) in
  s4;

fn ld_n13(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 87, 97, 107, 101, 83, 121, 115, 116) in
  let s3 = pb8(s2, 16, 101, 109, 61, 84, 82, 85, 69, 10) in
  s3;

fn ld_n14(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 82, 101, 109, 97, 105, 110, 65, 102) in
  let s3 = pb8(s2, 16, 116, 101, 114, 69, 108, 97, 112, 115) in
  let s4 = pb4(s3, 24, 101, 61, 50, 10) in
  s4;

fn ld_n15(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb6(s2, 16, 99, 61, 109, 105, 110, 10) in
  s3;

fn ld_n16(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 49, 53, 109, 111, 110, 116) in
  let s4 = pb3(s3, 24, 104, 115, 10) in
  s4;

fn ld_n17(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb8(s2, 16, 99, 61, 49, 53, 32, 109, 105, 110) in
  let s4 = pb1(s3, 24, 10) in
  s4;

fn ld_n18(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb7(s2, 16, 99, 61, 49, 109, 50, 115, 10) in
  s3;

fn ld_n19(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 79, 110, 67, 97, 108, 101, 110, 100) in
  let s3 = pb4(s2, 16, 97, 114, 61, 10) in
  s3;

fn ld_n20(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 102, 111, 111) in
  let s3 = pb7(s2, 16, 46, 115, 108, 105, 99, 101, 10) in
  s3;

fn ld_n21(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 102, 111, 111) in
  let s3 = pb8(s2, 16, 46, 46, 115, 101, 114, 118, 105, 99) in
  let s4 = pb2(s3, 24, 101, 10) in
  s4;

fn ld_n22(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 10) in
  let s2 = pb8(s1, 8, 85, 110, 105, 116, 61, 46, 115, 101) in
  let s3 = pb6(s2, 16, 114, 118, 105, 99, 101, 10) in
  s3;

fn ld_n23(s:ints) -> ints =
  let s0 = clr_in(s) in
  let s1 = pb8(s0, 0, 91, 84, 105, 109, 101, 114, 93, 13) in
  let s2 = pb8(s1, 8, 79, 110, 66, 111, 111, 116, 83, 101) in
  let s3 = pb5(s2, 16, 99, 61, 49, 115, 10) in
  s3;

fn run_pos(s:ints) -> ints =
  let r1 = rec(ld_p01(s), 1, 24) in
  let r2 = rec(ld_p02(r1), 1, 128) in
  let r3 = rec(ld_p03(r2), 1, 24) in
  let r4 = rec(ld_p04(r3), 1, 24) in
  let r5 = rec(ld_p05(r4), 1, 27) in
  let r6 = rec(ld_p06(r5), 1, 29) in
  let r7 = rec(ld_p07(r6), 1, 26) in
  let r8 = rec(ld_p08(r7), 1, 33) in
  let r9 = rec(ld_p09(r8), 1, 24) in
  let r10 = rec(ld_p10(r9), 1, 21) in
  let r11 = rec(ld_p11(r10), 1, 101) in
  let r12 = rec(ld_p12(r11), 1, 25) in
  let r13 = rec(ld_p13(r12), 1, 23) in
  let r14 = rec(ld_p14(r13), 1, 29) in
  let r15 = rec(ld_p15(r14), 1, 54) in
  let r16 = rec(ld_p16(r15), 1, 28) in
  let r17 = rec(ld_p17(r16), 1, 31) in
  let r18 = rec(ld_p18(r17), 1, 27) in
  let r19 = rec(ld_p19(r18), 1, 26) in
  let r20 = rec(ld_p20(r19), 1, 28) in
  let r21 = rec(ld_p21(r20), 1, 28) in
  let r22 = rec(ld_p22(r21), 1, 89) in
  let r23 = rec(ld_p23(r22), 1, 20) in
  r23;

fn run_neg(s:ints) -> ints =
  let r1 = rec(ld_n01(s), 0, 0) in
  let r2 = rec(ld_n02(r1), 0, 245) in
  let r3 = rec(ld_n03(r2), 0, 29) in
  let r4 = rec(ld_n04(r3), 0, 51) in
  let r5 = rec(ld_n05(r4), 0, 20) in
  let r6 = rec(ld_n06(r5), 0, 44) in
  let r7 = rec(ld_n07(r6), 0, 43) in
  let r8 = rec(ld_n08(r7), 0, 36) in
  let r9 = rec(ld_n09(r8), 0, 18) in
  let r10 = rec(ld_n10(r9), 0, 34) in
  let r11 = rec(ld_n11(r10), 0, 24) in
  let r12 = rec(ld_n12(r11), 0, 25) in
  let r13 = rec(ld_n13(r12), 0, 24) in
  let r14 = rec(ld_n14(r13), 0, 28) in
  let r15 = rec(ld_n15(r14), 0, 22) in
  let r16 = rec(ld_n16(r15), 0, 27) in
  let r17 = rec(ld_n17(r16), 0, 25) in
  let r18 = rec(ld_n18(r17), 0, 23) in
  let r19 = rec(ld_n19(r18), 0, 20) in
  let r20 = rec(ld_n20(r19), 0, 23) in
  let r21 = rec(ld_n21(r20), 0, 26) in
  let r22 = rec(ld_n22(r21), 0, 22) in
  let r23 = rec(ld_n23(r22), 0, 21) in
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
  wg(wg(wg(wg(wg(wg(wg(wg(s2, 7936, all_ok), 7937, passed), 7938, total), 7939, failed), 7940, ff), 7941, 1), 7942, 1), 7943, 1398033746);
