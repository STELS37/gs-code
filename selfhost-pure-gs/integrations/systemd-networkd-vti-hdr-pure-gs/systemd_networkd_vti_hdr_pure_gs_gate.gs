// systemd-networkd-vti-hdr-pure-gs: Pure-GS zero-libc systemd.netdev(5) [NetDev]+[Tunnel] Kind=vti/vti6 INI validator
// Magic: 0x56544936 ("VTI6" = 1448364342)

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wgg(s:ints, i:int, v:int, en:int) -> ints =
  let cur = rg(s, i) in
  ints_set(s, i, (en != 0) ? v : cur);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_alnum(c:int) -> int = ((is_dig(c) != 0) || (is_alpha(c) != 0)) ? 1 : 0;
fn is_hex(c:int) -> int = ((is_dig(c) != 0) || ((c >= 65) && (c <= 70)) || ((c >= 97) && (c <= 102))) ? 1 : 0;
fn is_ip_ch(c:int) -> int = ((is_hex(c) != 0) || (c == 46) || (c == 58)) ? 1 : 0;
fn is_id_ch(c:int) -> int = ((is_alnum(c) != 0) || (c == 95) || (c == 45) || (c == 46)) ? 1 : 0;
fn is_print(c:int) -> int = ((c >= 33) && (c <= 126)) ? 1 : 0;
fn is_key_ch(c:int) -> int = (is_alnum(c) != 0) ? 1 : 0;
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
fn clr_st(s:ints) -> ints = iterate(step_clr_st, 280, s, 280);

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
fn m8(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m4(s, o+4, c4, c5, c6, c7) != 0)) ? 1 : 0;

// State slots:
// 600: err
// 601: lm (0=start, 1=comment, 2=sec, 3=after_sec, 4=key, 5=after_key_ws, 6=val_lead_ws, 7=val, 8=val_trail_ws)
// 602: cur_sec (0=none, 1=NetDev, 2=Tunnel)
// 603: slen, 604: klen, 605: vlen, 609: pend_cr
// 610: cur_key
//   [NetDev]: 1=Name, 2=Kind, 3=MTUBytes, 4=Description
//   [Tunnel]: 5=Local, 6=Remote, 7=Key, 8=InputKey, 9=OutputKey, 10=TTL, 11=DiscoverPathMTU
// 611: seen_netdev, 612: seen_tunnel
// 620+k: seen key flags (621..631)
// 700..731: val buf (max 31)
// 736..751: sec buf (max 15)
// 752..775: key buf (max 23)

fn match_sec(s:ints, n:int) -> int =
  ((n == 6) && (m6(s, 736, 78, 101, 116, 68, 101, 118) != 0)) ? 1 :
  (((n == 6) && (m6(s, 736, 84, 117, 110, 110, 101, 108) != 0)) ? 2 : 0);

fn match_key_netdev(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 752, 78, 97, 109, 101) != 0)) ? 1 :
  (((n == 4) && (m4(s, 752, 75, 105, 110, 100) != 0)) ? 2 :
  (((n == 8) && (m8(s, 752, 77, 84, 85, 66, 121, 116, 101, 115) != 0)) ? 3 :
  (((n == 11) && (m8(s, 752, 68, 101, 115, 99, 114, 105, 112, 116) != 0) && (m3(s, 760, 105, 111, 110) != 0)) ? 4 : 0)));

fn match_key_tunnel(s:ints, n:int) -> int =
  ((n == 5) && (m5(s, 752, 76, 111, 99, 97, 108) != 0)) ? 5 :
  (((n == 6) && (m6(s, 752, 82, 101, 109, 111, 116, 101) != 0)) ? 6 :
  (((n == 3) && (m3(s, 752, 75, 101, 121) != 0)) ? 7 :
  (((n == 8) && (m8(s, 752, 73, 110, 112, 117, 116, 75, 101, 121) != 0)) ? 8 :
  (((n == 9) && (m8(s, 752, 79, 117, 116, 112, 117, 116, 75, 101) != 0) && (rg(s, 760) == 121)) ? 9 :
  (((n == 3) && (m3(s, 752, 84, 84, 76) != 0)) ? 10 :
  (((n == 15) && (m8(s, 752, 68, 105, 115, 99, 111, 118, 101, 114) != 0) && (m6(s, 760, 80, 97, 116, 104, 77, 84) != 0) && (rg(s, 766) == 85)) ? 11 : 0))))));

fn match_key(s:ints, sec:int, n:int) -> int =
  (sec == 1) ? match_key_netdev(s, n) :
  ((sec == 2) ? match_key_tunnel(s, n) : 0);

fn bad_id_ch(s:ints, n:int, idx:int) -> int =
  ((idx < n) && (is_id_ch(rg(s, 700 + idx)) == 0)) ? 1 : 0;

fn bad_ip_ch(s:ints, n:int, idx:int) -> int =
  ((idx < n) && (is_ip_ch(rg(s, 700 + idx)) == 0)) ? 1 : 0;

fn bad_dig_ch(s:ints, n:int, idx:int) -> int =
  ((idx < n) && (is_dig(rg(s, 700 + idx)) == 0)) ? 1 : 0;

fn bad_id_0_15(s:ints, n:int) -> int =
  bad_id_ch(s, n, 0) + bad_id_ch(s, n, 1) + bad_id_ch(s, n, 2) +
  bad_id_ch(s, n, 3) + bad_id_ch(s, n, 4) + bad_id_ch(s, n, 5) +
  bad_id_ch(s, n, 6) + bad_id_ch(s, n, 7) + bad_id_ch(s, n, 8) +
  bad_id_ch(s, n, 9) + bad_id_ch(s, n, 10) + bad_id_ch(s, n, 11) +
  bad_id_ch(s, n, 12) + bad_id_ch(s, n, 13) + bad_id_ch(s, n, 14);

fn bad_ip_0_16(s:ints, n:int) -> int =
  bad_ip_ch(s, n, 0) + bad_ip_ch(s, n, 1) + bad_ip_ch(s, n, 2) +
  bad_ip_ch(s, n, 3) + bad_ip_ch(s, n, 4) + bad_ip_ch(s, n, 5) +
  bad_ip_ch(s, n, 6) + bad_ip_ch(s, n, 7) + bad_ip_ch(s, n, 8) +
  bad_ip_ch(s, n, 9) + bad_ip_ch(s, n, 10) + bad_ip_ch(s, n, 11) +
  bad_ip_ch(s, n, 12) + bad_ip_ch(s, n, 13) + bad_ip_ch(s, n, 14) +
  bad_ip_ch(s, n, 15);

fn bad_ip_16_31(s:ints, n:int) -> int =
  bad_ip_ch(s, n, 16) + bad_ip_ch(s, n, 17) + bad_ip_ch(s, n, 18) +
  bad_ip_ch(s, n, 19) + bad_ip_ch(s, n, 20) + bad_ip_ch(s, n, 21) +
  bad_ip_ch(s, n, 22) + bad_ip_ch(s, n, 23) + bad_ip_ch(s, n, 24) +
  bad_ip_ch(s, n, 25) + bad_ip_ch(s, n, 26) + bad_ip_ch(s, n, 27) +
  bad_ip_ch(s, n, 28) + bad_ip_ch(s, n, 29) + bad_ip_ch(s, n, 30);

fn is_ifname_ok(s:ints, n:int) -> int =
  let bad = bad_id_0_15(s, n) in
  ((n >= 1) && (n <= 15) && (bad == 0)) ? 1 : 0;

fn is_ip_ok(s:ints, n:int) -> int =
  let bad = bad_ip_0_16(s, n) + bad_ip_16_31(s, n) in
  ((n >= 1) && (n <= 31) && (bad == 0)) ? 1 : 0;

fn is_desc_ok(s:ints, n:int) -> int =
  ((n >= 1) && (n <= 31)) ? 1 : 0;

fn is_kind_vti(s:ints, n:int) -> int =
  (((n == 3) && (m3(s, 700, 118, 116, 105) != 0)) ||
  ((n == 4) && (m4(s, 700, 118, 116, 105, 54) != 0))) ? 1 : 0;

fn is_bool_ok(s:ints, n:int) -> int =
  ((n == 1) && ((rg(s, 700) == 48) || (rg(s, 700) == 49))) ? 1 :
  (((n == 2) && (m2(s, 700, 110, 111) != 0)) ? 1 :
  (((n == 3) && (m3(s, 700, 121, 101, 115) != 0)) ? 1 :
  (((n == 4) && (m4(s, 700, 116, 114, 117, 101) != 0)) ? 1 :
  (((n == 5) && (m5(s, 700, 102, 97, 108, 115, 101) != 0)) ? 1 : 0))));

fn dig_val(c:int) -> int = c - 48;

fn is_u16_range(s:ints, n:int, lo:int, hi:int) -> int =
  let d0 = rg(s, 700) in
  let d1 = rg(s, 701) in
  let d2 = rg(s, 702) in
  let d3 = rg(s, 703) in
  let d4 = rg(s, 704) in
  let all_dig =
    ((is_dig(d0) != 0) &&
    ((n < 2) || (is_dig(d1) != 0)) &&
    ((n < 3) || (is_dig(d2) != 0)) &&
    ((n < 4) || (is_dig(d3) != 0)) &&
    ((n < 5) || (is_dig(d4) != 0))) ? 1 : 0
  in
  let v1 = dig_val(d0) in
  let v2 = v1 * 10 + dig_val(d1) in
  let v3 = v2 * 10 + dig_val(d2) in
  let v4 = v3 * 10 + dig_val(d3) in
  let v5 = v4 * 10 + dig_val(d4) in
  let mv = (n == 1) ? v1 : ((n == 2) ? v2 : ((n == 3) ? v3 : ((n == 4) ? v4 : v5))) in
  ((n >= 1) && (n <= 5) && (all_dig != 0) && (mv >= lo) && (mv <= hi)) ? 1 : 0;

fn is_key_num(s:ints, n:int) -> int =
  let bad =
    bad_dig_ch(s, n, 0) + bad_dig_ch(s, n, 1) + bad_dig_ch(s, n, 2) +
    bad_dig_ch(s, n, 3) + bad_dig_ch(s, n, 4) + bad_dig_ch(s, n, 5) +
    bad_dig_ch(s, n, 6) + bad_dig_ch(s, n, 7) + bad_dig_ch(s, n, 8)
  in
  ((n >= 1) && (n <= 9) && (bad == 0)) ? 1 : 0;

fn check_kv(s:ints, k:int, vlen:int) -> int =
  (k == 1) ? is_ifname_ok(s, vlen) :
  ((k == 2) ? is_kind_vti(s, vlen) :
  ((k == 3) ? is_u16_range(s, vlen, 68, 65535) :
  ((k == 4) ? is_desc_ok(s, vlen) :
  (((k == 5) || (k == 6)) ? is_ip_ok(s, vlen) :
  (((k >= 7) && (k <= 9)) ? is_key_num(s, vlen) :
  ((k == 10) ? is_u16_range(s, vlen, 0, 255) :
  ((k == 11) ? is_bool_ok(s, vlen) : 0)))))));

fn reset_line(s:ints) -> ints =
  wg(wg(wg(wg(wg(s, 601, 0), 603, 0), 604, 0), 605, 0), 610, 0);

fn fin_sec(s:ints) -> ints =
  let slen = rg(s, 603) in
  let sid = match_sec(s, slen) in
  let seen = (sid == 1) ? rg(s, 611) : ((sid == 2) ? rg(s, 612) : 1) in
  let ok = ((sid != 0) && (seen == 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, 602, sid, ok) in
  let s3 = wgg(s2, 611, 1, ((ok != 0) && (sid == 1)) ? 1 : 0) in
  let s4 = wgg(s3, 612, 1, ((ok != 0) && (sid == 2)) ? 1 : 0) in
  wgg(s4, 601, 3, ok);

fn fin_key(s:ints) -> ints =
  let sec = rg(s, 602) in
  let klen = rg(s, 604) in
  let kid = match_key(s, sec, klen) in
  let slot = 620 + kid in
  let dup = ((kid != 0) && (rg(s, slot) != 0)) ? 1 : 0 in
  let ok = ((kid != 0) && (dup == 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 2, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, slot, 1, ok) in
  let s3 = wgg(s2, 610, kid, ok) in
  wgg(s3, 601, 6, ok);

fn fin_val(s:ints) -> ints =
  let k = rg(s, 610) in
  let vlen = rg(s, 605) in
  let ok = check_kv(s, k, vlen) in
  wgg(s, 600, 3, (ok == 0) ? 1 : 0);

fn fin_line(s:ints) -> ints =
  let lm = rg(s, 601) in
  let bad = ((lm == 2) || (lm == 4) || (lm == 5)) ? 1 : 0 in
  let s1 = wgg(s, 600, 4, bad) in
  let s2 = ((lm == 6) || (lm == 7) || (lm == 8)) ? fin_val(s1) : s1 in
  reset_line(s2);

fn push_sec_ch(s:ints, c:int) -> ints =
  let slen = rg(s, 603) in
  let ok = ((slen < 15) && (is_alpha(c) != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 5, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, 736 + slen, c, ok) in
  wgg(s2, 603, slen + 1, ok);

fn push_key_ch(s:ints, c:int) -> ints =
  let klen = rg(s, 604) in
  let ok = ((klen < 23) && (is_key_ch(c) != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 6, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, 752 + klen, c, ok) in
  wgg(s2, 604, klen + 1, ok);

fn push_val_ch(s:ints, c:int) -> ints =
  let vlen = rg(s, 605) in
  let ok = ((vlen < 31) && (is_print(c) != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 7, (ok == 0) ? 1 : 0) in
  let s2 = wgg(s1, 700 + vlen, c, ok) in
  wgg(s2, 605, vlen + 1, ok);

fn do_lm0_key(s:ints, c:int) -> ints =
  (rg(s, 602) == 0) ? wg(s, 600, 8) : push_key_ch(wg(s, 601, 4), c);

fn do_lm0(s:ints, c:int) -> ints =
  (is_ws(c) != 0) ? s :
  (((c == 35) || (c == 59)) ? wg(s, 601, 1) :
  ((c == 91) ? wg(s, 601, 2) :
  ((is_key_ch(c) != 0) ? do_lm0_key(s, c) : wg(s, 600, 9))));

fn do_lm2(s:ints, c:int) -> ints =
  (c == 93) ? fin_sec(s) : push_sec_ch(s, c);

fn do_lm3(s:ints, c:int) -> ints =
  (is_ws(c) != 0) ? s : wg(s, 600, 10);

fn do_lm4(s:ints, c:int) -> ints =
  (c == 61) ? fin_key(s) :
  ((is_ws(c) != 0) ? wg(s, 601, 5) : push_key_ch(s, c));

fn do_lm5(s:ints, c:int) -> ints =
  (c == 61) ? fin_key(s) :
  ((is_ws(c) != 0) ? s : wg(s, 600, 11));

fn do_lm6(s:ints, c:int) -> ints =
  (is_ws(c) != 0) ? s : push_val_ch(wg(s, 601, 7), c);

fn do_lm7(s:ints, c:int) -> ints =
  (is_ws(c) != 0) ? wg(s, 601, 8) : push_val_ch(s, c);

fn do_lm8(s:ints, c:int) -> ints =
  (is_ws(c) != 0) ? s : wg(s, 600, 12);

fn step_byte_body(s:ints, c:int) -> ints =
  let lm = rg(s, 601) in
  (lm == 0) ? do_lm0(s, c) :
  ((lm == 1) ? s :
  ((lm == 2) ? do_lm2(s, c) :
  ((lm == 3) ? do_lm3(s, c) :
  ((lm == 4) ? do_lm4(s, c) :
  ((lm == 5) ? do_lm5(s, c) :
  ((lm == 6) ? do_lm6(s, c) :
  ((lm == 7) ? do_lm7(s, c) :
  do_lm8(s, c))))))));

fn step_pcr(s:ints, c:int) -> ints =
  (c == 10) ? fin_line(wg(s, 609, 0)) : wg(s, 600, 13);

fn step_norm(s:ints, c:int) -> ints =
  (is_bad_ctl(c) != 0) ? wg(s, 600, 14) :
  ((c == 13) ? wg(s, 609, 1) :
  ((c == 10) ? fin_line(s) :
  step_byte_body(s, c)));

fn step_vti_in(s:ints, i:int) -> ints =
  let c = rg(s, i) in
  let err = rg(s, 600) in
  let pcr = rg(s, 609) in
  (err != 0) ? s :
  ((pcr != 0) ? step_pcr(s, c) : step_norm(s, c));

fn step_vti(s:ints, i:int, lim:int) -> ints =
  (i >= lim) ? s : step_vti_in(s, i);

fn eval_vti(s:ints, n:int) -> ints =
  let s0 = clr_st(s) in
  let bad_len = ((n <= 0) || (n > 240)) ? 1 : 0 in
  let s1 = wgg(s0, 600, 99, bad_len) in
  let s2 = (bad_len != 0) ? s1 : iterate(step_vti, 240, s1, n) in
  let s3 = (rg(s2, 609) != 0) ? wg(s2, 600, 15) : s2 in
  let s4 = fin_line(s3) in
  let ok = ((rg(s4, 600) == 0) && (rg(s4, 611) != 0) && (rg(s4, 621) != 0) && (rg(s4, 622) != 0) && (bad_len == 0)) ? 1 : 0 in
  wg(s4, 7944, ok);

fn rec(s:ints, want:int, n:int) -> ints =
  let s1 = eval_vti(s, n) in
  let got = rg(s1, 7944) in
  let ok = (got == want) ? 1 : 0 in
  let idx = rg(s1, 7950) + 1 in
  let passed = rg(s1, 7951) + ok in
  let failed = rg(s1, 7952) + (1 - ok) in
  let ff0 = rg(s1, 7953) in
  let ff = ((ok == 0) && (ff0 == 0)) ? idx : ff0 in
  wg(wg(wg(wg(s1, 7950, idx), 7951, passed), 7952, failed), 7953, ff);

fn ld_p01(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb4(c3, 24, 118, 116, 105, 10) in
  c4;

fn ld_p02(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 54, 45, 48, 10, 75, 105, 110) in
  let c4 = pb8(c3, 24, 100, 61, 118, 116, 105, 54, 10, 77) in
  let c5 = pb8(c4, 32, 84, 85, 66, 121, 116, 101, 115, 61) in
  let c6 = pb8(c5, 40, 49, 52, 48, 48, 10, 68, 101, 115) in
  let c7 = pb8(c6, 48, 99, 114, 105, 112, 116, 105, 111, 110) in
  let c8 = pb8(c7, 56, 61, 105, 112, 115, 101, 99, 45, 118) in
  let c9 = pb8(c8, 64, 116, 105, 10, 91, 84, 117, 110, 110) in
  let c10 = pb8(c9, 72, 101, 108, 93, 10, 76, 111, 99, 97) in
  let c11 = pb8(c10, 80, 108, 61, 49, 57, 50, 46, 48, 46) in
  let c12 = pb8(c11, 88, 50, 46, 49, 10, 82, 101, 109, 111) in
  let c13 = pb8(c12, 96, 116, 101, 61, 49, 57, 50, 46, 48) in
  let c14 = pb8(c13, 104, 46, 50, 46, 50, 10, 75, 101, 121) in
  let c15 = pb8(c14, 112, 61, 52, 50, 10, 84, 84, 76, 61) in
  let c16 = pb8(c15, 120, 54, 52, 10, 68, 105, 115, 99, 111) in
  let c17 = pb8(c16, 128, 118, 101, 114, 80, 97, 116, 104, 77) in
  let c18 = pb7(c17, 136, 84, 85, 61, 121, 101, 115, 10) in
  c18;

fn ld_p03(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 73, 110, 112) in
  let c6 = pb8(c5, 40, 117, 116, 75, 101, 121, 61, 49, 48) in
  let c7 = pb8(c6, 48, 48, 10, 79, 117, 116, 112, 117, 116) in
  let c8 = pb8(c7, 56, 75, 101, 121, 61, 50, 48, 48, 10) in
  c8;

fn ld_p04(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 54, 97, 10, 75, 105, 110, 100) in
  let c4 = pb8(c3, 24, 61, 118, 116, 105, 54, 10, 91, 84) in
  let c5 = pb8(c4, 32, 117, 110, 110, 101, 108, 93, 10, 76) in
  let c6 = pb8(c5, 40, 111, 99, 97, 108, 61, 50, 48, 48) in
  let c7 = pb8(c6, 48, 49, 58, 100, 98, 56, 58, 58, 49) in
  let c8 = pb8(c7, 56, 10, 82, 101, 109, 111, 116, 101, 61) in
  let c9 = pb8(c8, 64, 50, 48, 48, 49, 58, 100, 98, 56) in
  let c10 = pb4(c9, 72, 58, 58, 50, 10) in
  c10;

fn ld_p05(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 13, 10, 78, 97, 109, 101, 61, 118) in
  let c3 = pb8(c2, 16, 116, 105, 48, 13, 10, 75, 105, 110) in
  let c4 = pb8(c3, 24, 100, 61, 118, 116, 105, 13, 10, 91) in
  let c5 = pb8(c4, 32, 84, 117, 110, 110, 101, 108, 93, 13) in
  let c6 = pb8(c5, 40, 10, 68, 105, 115, 99, 111, 118, 101) in
  let c7 = pb8(c6, 48, 114, 80, 97, 116, 104, 77, 84, 85) in
  let c8 = pb7(c7, 56, 61, 116, 114, 117, 101, 13, 10) in
  c8;

fn ld_p06(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb3(c3, 24, 118, 116, 105) in
  c4;

fn ld_p07(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 35, 32, 86, 84, 73, 32, 116, 117) in
  let c2 = pb8(c1, 8, 110, 110, 101, 108, 10, 10, 91, 78) in
  let c3 = pb8(c2, 16, 101, 116, 68, 101, 118, 93, 10, 78) in
  let c4 = pb8(c3, 24, 97, 109, 101, 61, 118, 116, 105, 48) in
  let c5 = pb8(c4, 32, 10, 75, 105, 110, 100, 61, 118, 116) in
  let c6 = pb2(c5, 40, 105, 10) in
  c6;

fn ld_p08(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 59, 32, 115, 101, 109, 105, 99, 111) in
  let c2 = pb8(c1, 8, 108, 111, 110, 32, 99, 111, 109, 109) in
  let c3 = pb8(c2, 16, 101, 110, 116, 10, 91, 78, 101, 116) in
  let c4 = pb8(c3, 24, 68, 101, 118, 93, 10, 78, 97, 109) in
  let c5 = pb8(c4, 32, 101, 61, 118, 116, 105, 48, 10, 75) in
  let c6 = pb8(c5, 40, 105, 110, 100, 61, 118, 116, 105, 10) in
  c6;

fn ld_p09(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 32, 61, 32) in
  let c3 = pb8(c2, 16, 118, 116, 105, 48, 32, 32, 10, 75) in
  let c4 = pb8(c3, 24, 105, 110, 100, 9, 61, 9, 118, 116) in
  let c5 = pb8(c4, 32, 105, 9, 10, 77, 84, 85, 66, 121) in
  let c6 = pb8(c5, 40, 116, 101, 115, 32, 61, 32, 49, 50) in
  let c7 = pb4(c6, 48, 56, 48, 32, 10) in
  c7;

fn ld_p10(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 32, 32, 91, 78, 101, 116, 68, 101) in
  let c2 = pb8(c1, 8, 118, 93, 32, 32, 10, 9, 78, 97) in
  let c3 = pb8(c2, 16, 109, 101, 61, 118, 116, 105, 48, 10) in
  let c4 = pb8(c3, 24, 32, 32, 75, 105, 110, 100, 61, 118) in
  let c5 = pb8(c4, 32, 116, 105, 54, 10, 32, 32, 35, 32) in
  let c6 = pb8(c5, 40, 116, 114, 97, 105, 108, 105, 110, 103) in
  let c7 = pb1(c6, 48, 10) in
  c7;

fn ld_p11(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 77, 84, 85, 66) in
  let c5 = pb8(c4, 32, 121, 116, 101, 115, 61, 54, 56, 10) in
  c5;

fn ld_p12(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 77, 84, 85, 66) in
  let c5 = pb8(c4, 32, 121, 116, 101, 115, 61, 54, 53, 53) in
  let c6 = pb3(c5, 40, 51, 53, 10) in
  c6;

fn ld_p13(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 10) in
  let c3 = pb8(c2, 16, 75, 105, 110, 100, 61, 118, 116, 105) in
  let c4 = pb1(c3, 24, 10) in
  c4;

fn ld_p14(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 49, 50, 51, 52, 53, 54) in
  let c4 = pb8(c3, 24, 55, 56, 57, 48, 49, 10, 75, 105) in
  let c5 = pb7(c4, 32, 110, 100, 61, 118, 116, 105, 10) in
  c5;

fn ld_p15(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 45, 105, 112, 115, 101, 99, 95) in
  let c4 = pb8(c3, 24, 48, 46, 49, 10, 75, 105, 110, 100) in
  let c5 = pb5(c4, 32, 61, 118, 116, 105, 10) in
  c5;

fn ld_p16(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 84, 84, 76) in
  let c6 = pb3(c5, 40, 61, 48, 10) in
  c6;

fn ld_p17(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 84, 84, 76) in
  let c6 = pb5(c5, 40, 61, 50, 53, 53, 10) in
  c6;

fn ld_p18(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 68, 105, 115) in
  let c6 = pb8(c5, 40, 99, 111, 118, 101, 114, 80, 97, 116) in
  let c7 = pb7(c6, 48, 104, 77, 84, 85, 61, 48, 10) in
  c7;

fn ld_p19(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 68, 105, 115) in
  let c6 = pb8(c5, 40, 99, 111, 118, 101, 114, 80, 97, 116) in
  let c7 = pb7(c6, 48, 104, 77, 84, 85, 61, 49, 10) in
  c7;

fn ld_p20(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 68, 105, 115) in
  let c6 = pb8(c5, 40, 99, 111, 118, 101, 114, 80, 97, 116) in
  let c7 = pb8(c6, 48, 104, 77, 84, 85, 61, 110, 111, 10) in
  c7;

fn ld_p21(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 68, 105, 115) in
  let c6 = pb8(c5, 40, 99, 111, 118, 101, 114, 80, 97, 116) in
  let c7 = pb8(c6, 48, 104, 77, 84, 85, 61, 102, 97, 108) in
  let c8 = pb3(c7, 56, 115, 101, 10) in
  c8;

fn ld_p22(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 84, 117, 110, 110, 101, 108, 93) in
  let c2 = pb8(c1, 8, 10, 75, 101, 121, 61, 49, 10, 91) in
  let c3 = pb8(c2, 16, 78, 101, 116, 68, 101, 118, 93, 10) in
  let c4 = pb8(c3, 24, 78, 97, 109, 101, 61, 118, 116, 105) in
  let c5 = pb8(c4, 32, 48, 10, 75, 105, 110, 100, 61, 118) in
  let c6 = pb3(c5, 40, 116, 105, 10) in
  c6;

fn ld_p23(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 68, 101, 115, 99, 114, 105, 112) in
  let c3 = pb8(c2, 16, 116, 105, 111, 110, 61, 104, 117, 98) in
  let c4 = pb8(c3, 24, 10, 77, 84, 85, 66, 121, 116, 101) in
  let c5 = pb8(c4, 32, 115, 61, 49, 52, 50, 48, 10, 75) in
  let c6 = pb8(c5, 40, 105, 110, 100, 61, 118, 116, 105, 54) in
  let c7 = pb8(c6, 48, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c8 = pb3(c7, 56, 105, 54, 10) in
  c8;

fn ld_n01(s:ints) -> ints =
  clr_in(s);

fn ld_n02(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 35, 97, 97, 97) in
  let c5 = pb8(c4, 32, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c6 = pb8(c5, 40, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c7 = pb8(c6, 48, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c8 = pb8(c7, 56, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c9 = pb8(c8, 64, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c10 = pb8(c9, 72, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c11 = pb8(c10, 80, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c12 = pb8(c11, 88, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c13 = pb8(c12, 96, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c14 = pb8(c13, 104, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c15 = pb8(c14, 112, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c16 = pb8(c15, 120, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c17 = pb8(c16, 128, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c18 = pb8(c17, 136, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c19 = pb8(c18, 144, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c20 = pb8(c19, 152, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c21 = pb8(c20, 160, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c22 = pb8(c21, 168, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c23 = pb8(c22, 176, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c24 = pb8(c23, 184, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c25 = pb8(c24, 192, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c26 = pb8(c25, 200, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c27 = pb8(c26, 208, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c28 = pb8(c27, 216, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c29 = pb8(c28, 224, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c30 = pb8(c29, 232, 97, 97, 97, 97, 97, 97, 97, 97) in
  let c31 = pb5(c30, 240, 97, 97, 97, 97, 10) in
  c31;

fn ld_n03(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 84, 117, 110, 110, 101, 108, 93) in
  let c2 = pb8(c1, 8, 10, 75, 101, 121, 61, 52, 50, 10) in
  c2;

fn ld_n04(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb3(c2, 16, 105, 48, 10) in
  c3;

fn ld_n05(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 75, 105, 110, 100, 61, 118, 116) in
  let c3 = pb2(c2, 16, 105, 10) in
  c3;

fn ld_n06(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb4(c3, 24, 103, 114, 101, 10) in
  c4;

fn ld_n07(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb4(c3, 24, 86, 84, 73, 10) in
  c4;

fn ld_n08(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb5(c3, 24, 118, 116, 105, 52, 10) in
  c4;

fn ld_n09(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 87, 105, 114, 101, 71, 117, 97) in
  let c2 = pb8(c1, 8, 114, 100, 93, 10, 80, 114, 105, 118) in
  let c3 = pb8(c2, 16, 97, 116, 101, 75, 101, 121, 61, 97) in
  let c4 = pb3(c3, 24, 98, 99, 10) in
  c4;

fn ld_n10(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 10) in
  let c2 = pb8(c1, 8, 78, 97, 109, 101, 61, 118, 116, 105) in
  let c3 = pb8(c2, 16, 48, 10, 75, 105, 110, 100, 61, 118) in
  let c4 = pb3(c3, 24, 116, 105, 10) in
  c4;

fn ld_n11(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 78, 101, 116) in
  let c5 = pb8(c4, 32, 68, 101, 118, 93, 10, 78, 97, 109) in
  let c6 = pb8(c5, 40, 101, 61, 118, 116, 105, 49, 10, 75) in
  let c7 = pb8(c6, 48, 105, 110, 100, 61, 118, 116, 105, 10) in
  c7;

fn ld_n12(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 75, 101, 121) in
  let c6 = pb8(c5, 40, 61, 49, 10, 91, 84, 117, 110, 110) in
  let c7 = pb8(c6, 48, 101, 108, 93, 10, 75, 101, 121, 61) in
  let c8 = pb2(c7, 56, 50, 10) in
  c8;

fn ld_n13(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 32, 101, 120, 116, 114, 97, 10, 78) in
  let c3 = pb8(c2, 16, 97, 109, 101, 61, 118, 116, 105, 48) in
  let c4 = pb8(c3, 24, 10, 75, 105, 110, 100, 61, 118, 116) in
  let c5 = pb2(c4, 32, 105, 10) in
  c5;

fn ld_n14(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 78, 97, 109, 101, 61, 118, 116, 105) in
  let c2 = pb8(c1, 8, 48, 10, 91, 78, 101, 116, 68, 101) in
  let c3 = pb8(c2, 16, 118, 93, 10, 75, 105, 110, 100, 61) in
  let c4 = pb4(c3, 24, 118, 116, 105, 10) in
  c4;

fn ld_n15(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 84, 84, 76) in
  let c6 = pb5(c5, 40, 61, 50, 53, 54, 10) in
  c6;

fn ld_n16(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 68, 105, 115) in
  let c6 = pb8(c5, 40, 99, 111, 118, 101, 114, 80, 97, 116) in
  let c7 = pb8(c6, 48, 104, 77, 84, 85, 61, 109, 97, 121) in
  let c8 = pb3(c7, 56, 98, 101, 10) in
  c8;

fn ld_n17(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 75, 101, 121) in
  let c6 = pb5(c5, 40, 61, 97, 98, 99, 10) in
  c6;

fn ld_n18(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 91, 84, 117, 110) in
  let c5 = pb8(c4, 32, 110, 101, 108, 93, 10, 82, 101, 109) in
  let c6 = pb8(c5, 40, 111, 116, 101, 61, 98, 97, 100, 95) in
  let c7 = pb4(c6, 48, 105, 112, 33, 10) in
  c7;

fn ld_n19(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 49, 50, 51, 52, 53, 54) in
  let c4 = pb8(c3, 24, 55, 56, 57, 48, 49, 50, 10, 75) in
  let c5 = pb8(c4, 32, 105, 110, 100, 61, 118, 116, 105, 10) in
  c5;

fn ld_n20(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 77, 84, 85, 66) in
  let c5 = pb8(c4, 32, 121, 116, 101, 115, 61, 54, 55, 10) in
  c5;

fn ld_n21(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb8(c3, 24, 118, 116, 105, 10, 77, 84, 85, 66) in
  let c5 = pb8(c4, 32, 121, 116, 101, 115, 61, 54, 53, 53) in
  let c6 = pb3(c5, 40, 51, 54, 10) in
  c6;

fn ld_n22(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 13, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 48, 10, 75, 105, 110, 100, 61) in
  let c4 = pb4(c3, 24, 118, 116, 105, 10) in
  c4;

fn ld_n23(s:ints) -> ints =
  let s0 = clr_in(s) in
  let c1 = pb8(s0, 0, 91, 78, 101, 116, 68, 101, 118, 93) in
  let c2 = pb8(c1, 8, 10, 78, 97, 109, 101, 61, 118, 116) in
  let c3 = pb8(c2, 16, 105, 1, 48, 10, 75, 105, 110, 100) in
  let c4 = pb5(c3, 24, 61, 118, 116, 105, 10) in
  c4;

fn run_pos(s:ints) -> ints =
  let r1 = rec(ld_p01(s), 1, 28) in
  let r2 = rec(ld_p02(r1), 1, 143) in
  let r3 = rec(ld_p03(r2), 1, 64) in
  let r4 = rec(ld_p04(r3), 1, 76) in
  let r5 = rec(ld_p05(r4), 1, 63) in
  let r6 = rec(ld_p06(r5), 1, 27) in
  let r7 = rec(ld_p07(r6), 1, 42) in
  let r8 = rec(ld_p08(r7), 1, 48) in
  let r9 = rec(ld_p09(r8), 1, 52) in
  let r10 = rec(ld_p10(r9), 1, 49) in
  let r11 = rec(ld_p11(r10), 1, 40) in
  let r12 = rec(ld_p12(r11), 1, 43) in
  let r13 = rec(ld_p13(r12), 1, 25) in
  let r14 = rec(ld_p14(r13), 1, 39) in
  let r15 = rec(ld_p15(r14), 1, 37) in
  let r16 = rec(ld_p16(r15), 1, 43) in
  let r17 = rec(ld_p17(r16), 1, 45) in
  let r18 = rec(ld_p18(r17), 1, 55) in
  let r19 = rec(ld_p19(r18), 1, 55) in
  let r20 = rec(ld_p20(r19), 1, 56) in
  let r21 = rec(ld_p21(r20), 1, 59) in
  let r22 = rec(ld_p22(r21), 1, 43) in
  let r23 = rec(ld_p23(r22), 1, 59) in
  r23;

fn run_neg(s:ints) -> ints =
  let r1 = rec(ld_n01(s), 0, 0) in
  let r2 = rec(ld_n02(r1), 0, 245) in
  let r3 = rec(ld_n03(r2), 0, 16) in
  let r4 = rec(ld_n04(r3), 0, 19) in
  let r5 = rec(ld_n05(r4), 0, 18) in
  let r6 = rec(ld_n06(r5), 0, 28) in
  let r7 = rec(ld_n07(r6), 0, 28) in
  let r8 = rec(ld_n08(r7), 0, 29) in
  let r9 = rec(ld_n09(r8), 0, 27) in
  let r10 = rec(ld_n10(r9), 0, 27) in
  let r11 = rec(ld_n11(r10), 0, 56) in
  let r12 = rec(ld_n12(r11), 0, 58) in
  let r13 = rec(ld_n13(r12), 0, 34) in
  let r14 = rec(ld_n14(r13), 0, 28) in
  let r15 = rec(ld_n15(r14), 0, 45) in
  let r16 = rec(ld_n16(r15), 0, 59) in
  let r17 = rec(ld_n17(r16), 0, 45) in
  let r18 = rec(ld_n18(r17), 0, 52) in
  let r19 = rec(ld_n19(r18), 0, 40) in
  let r20 = rec(ld_n20(r19), 0, 40) in
  let r21 = rec(ld_n21(r20), 0, 43) in
  let r22 = rec(ld_n22(r21), 0, 28) in
  let r23 = rec(ld_n23(r22), 0, 29) in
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
  wg(wg(wg(wg(wg(wg(wg(wg(s2, 7936, all_ok), 7937, passed), 7938, total), 7939, failed), 7940, ff), 7941, 1), 7942, 1), 7943, 1448364342);
