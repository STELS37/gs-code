// systemd-networkd-link-hdr-pure-gs: Pure-GS zero-libc systemd.link(5) [Match]+[Link] INI validator
// Magic: 0x4C494E4B ("LINK" = 1279872587)

fn rg(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wg(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wgg(s:ints, i:int, v:int, en:int) -> ints =
  let cur = rg(s, i) in
  ints_set(s, i, (en != 0) ? v : cur);

fn is_ws(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((is_dig(c) != 0) || ((c >= 65) && (c <= 70)) || ((c >= 97) && (c <= 102))) ? 1 : 0;
fn is_alpha(c:int) -> int =
  (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_alnum(c:int) -> int = ((is_dig(c) != 0) || (is_alpha(c) != 0)) ? 1 : 0;
fn is_id_ch(c:int) -> int =
  ((is_alnum(c) != 0) || (c == 95) || (c == 45) || (c == 46)) ? 1 : 0;
fn is_glob_ch(c:int) -> int = ((is_id_ch(c) != 0) || (c == 42)) ? 1 : 0;
fn is_path_ch(c:int) -> int =
  ((is_id_ch(c) != 0) || (c == 47) || (c == 58)) ? 1 : 0;
fn is_policy_ch(c:int) -> int =
  ((is_alnum(c) != 0) || (c == 95) || (c == 45) || (c == 32)) ? 1 : 0;
fn is_desc_ch(c:int) -> int = ((c >= 32) && (c <= 126)) ? 1 : 0;
fn is_bad_ctl(c:int) -> int =
  (((c < 32) && (c != 9) && (c != 10) && (c != 13)) || (c == 127) || (c > 127)) ? 1 : 0;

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
// 602: cur_sec (0=none, 1=Match, 2=Link)
// 603: slen, 604: klen, 605: vlen, 606: pend_cr, 607: vtrim
// 610: cur_key
//   [Match]: 1=MACAddress, 2=PermanentMACAddress, 3=Path, 4=Driver, 5=OriginalName, 6=Type
//   [Link]:  7=Name, 8=NamePolicy, 9=MTUBytes, 10=MACAddressPolicy, 11=Description, 12=WakeOnLan, 13=Unmanaged
// 611: seen_match, 612: seen_link
// 621..633: seen_key flags
// 700..731: val buf (max 31)
// 736..751: sec buf (max 15)
// 752..775: key buf (max 23)
// 780: scratch check result, 781: mtu acc, 785: validate_buf result

fn match_sec(s:ints, n:int) -> int =
  ((n == 5) && (m5(s, 736, 77, 97, 116, 99, 104) != 0)) ? 1 :
  (((n == 4) && (m4(s, 736, 76, 105, 110, 107) != 0)) ? 2 : 0);

fn match_key_match(s:ints, n:int) -> int =
  ((n == 10) && (m8(s, 752, 77, 65, 67, 65, 100, 100, 114, 101) != 0) && (m2(s, 760, 115, 115) != 0)) ? 1 :
  (((n == 19) && (m8(s, 752, 80, 101, 114, 109, 97, 110, 101, 110) != 0) && (m8(s, 760, 116, 77, 65, 67, 65, 100, 100, 114) != 0) && (m3(s, 768, 101, 115, 115) != 0)) ? 2 :
  (((n == 4) && (m4(s, 752, 80, 97, 116, 104) != 0)) ? 3 :
  (((n == 6) && (m6(s, 752, 68, 114, 105, 118, 101, 114) != 0)) ? 4 :
  (((n == 12) && (m8(s, 752, 79, 114, 105, 103, 105, 110, 97, 108) != 0) && (m4(s, 760, 78, 97, 109, 101) != 0)) ? 5 :
  (((n == 4) && (m4(s, 752, 84, 121, 112, 101) != 0)) ? 6 : 0)))));

fn match_key_link(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 752, 78, 97, 109, 101) != 0)) ? 7 :
  (((n == 10) && (m8(s, 752, 78, 97, 109, 101, 80, 111, 108, 105) != 0) && (m2(s, 760, 99, 121) != 0)) ? 8 :
  (((n == 8) && (m8(s, 752, 77, 84, 85, 66, 121, 116, 101, 115) != 0)) ? 9 :
  (((n == 16) && (m8(s, 752, 77, 65, 67, 65, 100, 100, 114, 101) != 0) && (m8(s, 760, 115, 115, 80, 111, 108, 105, 99, 121) != 0)) ? 10 :
  (((n == 11) && (m8(s, 752, 68, 101, 115, 99, 114, 105, 112, 116) != 0) && (m3(s, 760, 105, 111, 110) != 0)) ? 11 :
  (((n == 9) && (m8(s, 752, 87, 97, 107, 101, 79, 110, 76, 97) != 0) && (rg(s, 760) == 110)) ? 12 :
  (((n == 9) && (m8(s, 752, 85, 110, 109, 97, 110, 97, 103, 101) != 0) && (rg(s, 760) == 100)) ? 13 : 0))))));

fn match_key(s:ints, sec:int, n:int) -> int =
  (sec == 1) ? match_key_match(s, n) :
  ((sec == 2) ? match_key_link(s, n) : 0);

fn is_bool_val(s:ints, n:int) -> int =
  let c0 = rg(s, 700) in
  let b1 = ((n == 1) && ((c0 == 48) || (c0 == 49))) ? 1 : 0 in
  let b2 = ((n == 2) && (m2(s, 700, 110, 111) != 0)) ? 1 : 0 in
  let b3 = ((n == 3) && (m3(s, 700, 121, 101, 115) != 0)) ? 1 : 0 in
  let b4 = ((n == 4) && (m4(s, 700, 116, 114, 117, 101) != 0)) ? 1 : 0 in
  let b5 = ((n == 5) && (m5(s, 700, 102, 97, 108, 115, 101) != 0)) ? 1 : 0 in
  ((b1 != 0) || (b2 != 0) || (b3 != 0) || (b4 != 0) || (b5 != 0)) ? 1 : 0;

fn is_type_val(s:ints, n:int) -> int =
  let t1 = ((n == 5) && (m5(s, 700, 101, 116, 104, 101, 114) != 0)) ? 1 : 0 in
  let t2 = ((n == 4) && (m4(s, 700, 119, 108, 97, 110) != 0)) ? 1 : 0 in
  let t3 = ((n == 4) && (m4(s, 700, 119, 119, 97, 110) != 0)) ? 1 : 0 in
  let t4 = ((n == 8) && (m8(s, 700, 108, 111, 111, 112, 98, 97, 99, 107) != 0)) ? 1 : 0 in
  let t5 = ((n == 4) && (m4(s, 700, 118, 108, 97, 110) != 0)) ? 1 : 0 in
  let t6 = ((n == 6) && (m6(s, 700, 98, 114, 105, 100, 103, 101) != 0)) ? 1 : 0 in
  let t7 = ((n == 4) && (m4(s, 700, 98, 111, 110, 100) != 0)) ? 1 : 0 in
  let t8 = ((n == 4) && (m4(s, 700, 118, 101, 116, 104) != 0)) ? 1 : 0 in
  let t9 = ((n == 3) && (m3(s, 700, 116, 117, 110) != 0)) ? 1 : 0 in
  let t10 = ((n == 3) && (m3(s, 700, 116, 97, 112) != 0)) ? 1 : 0 in
  ((t1 != 0) || (t2 != 0) || (t3 != 0) || (t4 != 0) || (t5 != 0) || (t6 != 0) || (t7 != 0) || (t8 != 0) || (t9 != 0) || (t10 != 0)) ? 1 : 0;

fn is_mac_pol_val(s:ints, n:int) -> int =
  let p1 = ((n == 10) && (m8(s, 700, 112, 101, 114, 115, 105, 115, 116, 101) != 0) && (m2(s, 708, 110, 116) != 0)) ? 1 : 0 in
  let p2 = ((n == 6) && (m6(s, 700, 114, 97, 110, 100, 111, 109) != 0)) ? 1 : 0 in
  let p3 = ((n == 4) && (m4(s, 700, 110, 111, 110, 101) != 0)) ? 1 : 0 in
  ((p1 != 0) || (p2 != 0) || (p3 != 0)) ? 1 : 0;

fn is_wol_val(s:ints, n:int) -> int =
  let w1 = ((n == 3) && (m3(s, 700, 112, 104, 121) != 0)) ? 1 : 0 in
  let w2 = ((n == 3) && (m3(s, 700, 97, 114, 112) != 0)) ? 1 : 0 in
  let w3 = ((n == 3) && (m3(s, 700, 111, 102, 102) != 0)) ? 1 : 0 in
  let w4 = ((n == 5) && (m5(s, 700, 109, 97, 103, 105, 99) != 0)) ? 1 : 0 in
  let w5 = ((n == 7) && (m4(s, 700, 117, 110, 105, 99) != 0) && (m3(s, 704, 97, 115, 116) != 0)) ? 1 : 0 in
  let w6 = ((n == 8) && (m8(s, 700, 115, 101, 99, 117, 114, 101, 111, 110) != 0)) ? 1 : 0 in
  let w7 = ((n == 9) && (m8(s, 700, 109, 117, 108, 116, 105, 99, 97, 115) != 0) && (rg(s, 708) == 116)) ? 1 : 0 in
  let w8 = ((n == 9) && (m8(s, 700, 98, 114, 111, 97, 100, 99, 97, 115) != 0) && (rg(s, 708) == 116)) ? 1 : 0 in
  ((w1 != 0) || (w2 != 0) || (w3 != 0) || (w4 != 0) || (w5 != 0) || (w6 != 0) || (w7 != 0) || (w8 != 0)) ? 1 : 0;

fn step_chk_mac(s:ints, i:int, lim:int) -> ints =
  let c = rg(s, 700 + i) in
  let is_sep = ((i == 2) || (i == 5) || (i == 8) || (i == 11) || (i == 14)) ? 1 : 0 in
  let ok = ((i >= lim) || ((is_sep != 0) && (c == 58)) || ((is_sep == 0) && (is_hex(c) != 0))) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_mac(s:ints, n:int, en:int) -> ints =
  let len_ok = (n == 17) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_mac, 17, s1, ((en != 0) && (len_ok != 0)) ? 17 : 0);

fn step_chk_path(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_path_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_path(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 31)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_path, 31, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_id31(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_id_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_driver(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 31)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_id31, 31, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_glob(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_glob_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_origname(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 15)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_glob, 15, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_id15(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_id_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_name(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 15)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_id15, 15, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_pol(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_policy_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_namepol(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 31)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_pol, 31, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_desc(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_desc_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_desc(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 31)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_desc, 31, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_dig(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_dig(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn step_acc_mtu(s:ints, i:int, lim:int) -> ints =
  let en = (i < lim) ? 1 : 0 in
  let d = rg(s, 700 + i) - 48 in
  let cur = rg(s, 781) in
  wgg(s, 781, cur * 10 + d, en);

fn chk_mtu(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 2) && (n <= 5)) ? 1 : 0 in
  let b0 = rg(s, 700) in
  let lead_ok = ((len_ok != 0) && (b0 != 48)) ? 1 : 0 in
  let s0 = wgg(s, 780, lead_ok, en) in
  let s1 = wgg(s0, 781, 0, en) in
  let s2 = iterate(step_chk_dig, 5, s1, ((en != 0) && (lead_ok != 0)) ? n : 0) in
  let d_ok = rg(s2, 780) in
  let s3 = iterate(step_acc_mtu, 5, s2, ((en != 0) && (d_ok != 0)) ? n : 0) in
  let v = rg(s3, 781) in
  let rng_ok = ((d_ok != 0) && (v >= 68) && (v <= 65535)) ? 1 : 0 in
  wgg(s3, 780, rng_ok, en);

fn commit_kv(s:ints, en:int) -> ints =
  let k = rg(s, 610) in
  let n = rg(s, 607) in
  let s0 = wgg(s, 780, 0, en) in
  let s1 = chk_mac(s0, n, ((en != 0) && ((k == 1) || (k == 2))) ? 1 : 0) in
  let s2 = chk_path(s1, n, ((en != 0) && (k == 3)) ? 1 : 0) in
  let s3 = chk_driver(s2, n, ((en != 0) && (k == 4)) ? 1 : 0) in
  let s4 = chk_origname(s3, n, ((en != 0) && (k == 5)) ? 1 : 0) in
  let s5 = wgg(s4, 780, is_type_val(s4, n), ((en != 0) && (k == 6)) ? 1 : 0) in
  let s6 = chk_name(s5, n, ((en != 0) && (k == 7)) ? 1 : 0) in
  let s7 = chk_namepol(s6, n, ((en != 0) && (k == 8)) ? 1 : 0) in
  let s8 = chk_mtu(s7, n, ((en != 0) && (k == 9)) ? 1 : 0) in
  let s9 = wgg(s8, 780, is_mac_pol_val(s8, n), ((en != 0) && (k == 10)) ? 1 : 0) in
  let s10 = chk_desc(s9, n, ((en != 0) && (k == 11)) ? 1 : 0) in
  let s11 = wgg(s10, 780, is_wol_val(s10, n), ((en != 0) && (k == 12)) ? 1 : 0) in
  let s12 = wgg(s11, 780, is_bool_val(s11, n), ((en != 0) && (k == 13)) ? 1 : 0) in
  let ok = rg(s12, 780) in
  wgg(s12, 600, 1, ((en != 0) && (ok == 0)) ? 1 : 0);

fn reset_line(s:ints, en:int) -> ints =
  let s1 = wgg(s, 601, 0, en) in
  let s2 = wgg(s1, 603, 0, en) in
  let s3 = wgg(s2, 604, 0, en) in
  let s4 = wgg(s3, 605, 0, en) in
  let s5 = wgg(s4, 607, 0, en) in
  wgg(s5, 610, 0, en);

fn commit_eol(s:ints, en:int) -> ints =
  let lm = rg(s, 601) in
  let bad_lm = ((lm == 2) || (lm == 4) || (lm == 5)) ? 1 : 0 in
  let is_kv = ((lm == 6) || (lm == 7) || (lm == 8)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad_lm != 0)) ? 1 : 0) in
  let s2 = commit_kv(s1, ((en != 0) && (is_kv != 0)) ? 1 : 0) in
  reset_line(s2, en);

fn on_sec_close(s:ints, en:int) -> ints =
  let sl = rg(s, 603) in
  let sec = match_sec(s, sl) in
  let seen = rg(s, 610 + sec) in
  let dup = ((sec >= 1) && (sec <= 2) && (seen != 0)) ? 1 : 0 in
  let bad = ((sec == 0) || (dup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 602, sec, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s3 = wgg(s2, 610 + sec, 1, ((en != 0) && (bad == 0) && (sec >= 1) && (sec <= 2)) ? 1 : 0) in
  wgg(s3, 601, 3, ((en != 0) && (bad == 0)) ? 1 : 0);

fn on_eq(s:ints, en:int) -> ints =
  let sec = rg(s, 602) in
  let kl = rg(s, 604) in
  let k = match_key(s, sec, kl) in
  let sk = rg(s, 620 + k) in
  let dup = ((k >= 1) && (k <= 13) && (sk != 0)) ? 1 : 0 in
  let bad = ((k == 0) || (dup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 610, k, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s3 = wgg(s2, 620 + k, 1, ((en != 0) && (bad == 0) && (k >= 1) && (k <= 13)) ? 1 : 0) in
  let s4 = wgg(s3, 605, 0, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s5 = wgg(s4, 607, 0, ((en != 0) && (bad == 0)) ? 1 : 0) in
  wgg(s5, 601, 6, ((en != 0) && (bad == 0)) ? 1 : 0);

fn on_byte_start(s:ints, c:int, en:int) -> ints =
  let ws = is_ws(c) in
  let com = ((c == 35) || (c == 59)) ? 1 : 0 in
  let lb = (c == 91) ? 1 : 0 in
  let al = is_alnum(c) in
  let ok = ((ws != 0) || (com != 0) || (lb != 0) || (al != 0)) ? 1 : 0 in
  let has_sec = (rg(s, 602) != 0) ? 1 : 0 in
  let bad = ((ok == 0) || ((al != 0) && (has_sec == 0))) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 601, 1, ((en != 0) && (com != 0)) ? 1 : 0) in
  let s3 = wgg(s2, 601, 2, ((en != 0) && (lb != 0)) ? 1 : 0) in
  let s4 = wgg(s3, 603, 0, ((en != 0) && (lb != 0)) ? 1 : 0) in
  let s5 = wgg(s4, 601, 4, ((en != 0) && (al != 0) && (has_sec != 0)) ? 1 : 0) in
  let s6 = wgg(s5, 752, c, ((en != 0) && (al != 0) && (has_sec != 0)) ? 1 : 0) in
  wgg(s6, 604, 1, ((en != 0) && (al != 0) && (has_sec != 0)) ? 1 : 0);

fn on_byte_sec(s:ints, c:int, en:int) -> ints =
  let rb = (c == 93) ? 1 : 0 in
  let al = is_alnum(c) in
  let sl = rg(s, 603) in
  let room = (sl < 15) ? 1 : 0 in
  let bad = ((rb == 0) && ((al == 0) || (room == 0))) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 736 + sl, c, ((en != 0) && (al != 0) && (room != 0)) ? 1 : 0) in
  let s3 = wgg(s2, 603, sl + 1, ((en != 0) && (al != 0) && (room != 0)) ? 1 : 0) in
  on_sec_close(s3, ((en != 0) && (rb != 0)) ? 1 : 0);

fn on_byte_after_sec(s:ints, c:int, en:int) -> ints =
  let ws = is_ws(c) in
  wgg(s, 600, 1, ((en != 0) && (ws == 0)) ? 1 : 0);

fn on_byte_key(s:ints, c:int, en:int) -> ints =
  let eq = (c == 61) ? 1 : 0 in
  let ws = is_ws(c) in
  let al = is_alnum(c) in
  let kl = rg(s, 604) in
  let room = (kl < 23) ? 1 : 0 in
  let bad = ((eq == 0) && (ws == 0) && ((al == 0) || (room == 0))) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 752 + kl, c, ((en != 0) && (al != 0) && (room != 0)) ? 1 : 0) in
  let s3 = wgg(s2, 604, kl + 1, ((en != 0) && (al != 0) && (room != 0)) ? 1 : 0) in
  let s4 = wgg(s3, 601, 5, ((en != 0) && (ws != 0)) ? 1 : 0) in
  on_eq(s4, ((en != 0) && (eq != 0)) ? 1 : 0);

fn on_byte_after_key(s:ints, c:int, en:int) -> ints =
  let eq = (c == 61) ? 1 : 0 in
  let ws = is_ws(c) in
  let s1 = wgg(s, 600, 1, ((en != 0) && (eq == 0) && (ws == 0)) ? 1 : 0) in
  on_eq(s1, ((en != 0) && (eq != 0)) ? 1 : 0);

fn on_byte_val_lead(s:ints, c:int, en:int) -> ints =
  let ws = is_ws(c) in
  let bad = ((ws == 0) && (is_desc_ch(c) == 0)) ? 1 : 0 in
  let take = ((en != 0) && (ws == 0) && (bad == 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 700, c, take) in
  let s3 = wgg(s2, 605, 1, take) in
  let s4 = wgg(s3, 607, 1, take) in
  wgg(s4, 601, 7, take);

fn on_byte_val(s:ints, c:int, en:int) -> ints =
  let ws = is_ws(c) in
  let ok_ch = ((ws != 0) || (is_desc_ch(c) != 0)) ? 1 : 0 in
  let vl = rg(s, 605) in
  let room = (vl < 31) ? 1 : 0 in
  let over_nonws = ((ws == 0) && (room == 0)) ? 1 : 0 in
  let bad = ((ok_ch == 0) || (over_nonws != 0)) ? 1 : 0 in
  let store = ((en != 0) && (bad == 0) && (room != 0)) ? 1 : 0 in
  let go_trail = ((en != 0) && (bad == 0) && (room == 0) && (ws != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 700 + vl, c, store) in
  let s3 = wgg(s2, 605, vl + 1, store) in
  let s4 = wgg(s3, 607, vl + 1, ((store != 0) && (ws == 0)) ? 1 : 0) in
  wgg(s4, 601, 8, go_trail);

fn on_byte_val_trail(s:ints, c:int, en:int) -> ints =
  let ws = is_ws(c) in
  wgg(s, 600, 1, ((en != 0) && (ws == 0)) ? 1 : 0);

fn on_byte(s:ints, c:int, en:int) -> ints =
  let lm = rg(s, 601) in
  let s1 = on_byte_start(s, c, ((en != 0) && (lm == 0)) ? 1 : 0) in
  let s2 = on_byte_sec(s1, c, ((en != 0) && (lm == 2)) ? 1 : 0) in
  let s3 = on_byte_after_sec(s2, c, ((en != 0) && (lm == 3)) ? 1 : 0) in
  let s4 = on_byte_key(s3, c, ((en != 0) && (lm == 4)) ? 1 : 0) in
  let s5 = on_byte_after_key(s4, c, ((en != 0) && (lm == 5)) ? 1 : 0) in
  let s6 = on_byte_val_lead(s5, c, ((en != 0) && (lm == 6)) ? 1 : 0) in
  let s7 = on_byte_val(s6, c, ((en != 0) && (lm == 7)) ? 1 : 0) in
  on_byte_val_trail(s7, c, ((en != 0) && (lm == 8)) ? 1 : 0);

fn step_parse(s:ints, i:int, lim:int) -> ints =
  let e0 = rg(s, 600) in
  let active = ((i < lim) && (e0 == 0)) ? 1 : 0 in
  let c = rg(s, i) in
  let ctl = is_bad_ctl(c) in
  let pend = rg(s, 606) in
  let bare_cr = ((pend != 0) && (c != 10)) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let is_lf = (c == 10) ? 1 : 0 in
  let bad = ((ctl != 0) || (bare_cr != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((active != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 606, 1, ((active != 0) && (bad == 0) && (is_cr != 0)) ? 1 : 0) in
  let s3 = wgg(s2, 606, 0, ((active != 0) && (bad == 0) && (is_lf != 0)) ? 1 : 0) in
  let s4 = commit_eol(s3, ((active != 0) && (bad == 0) && (is_lf != 0)) ? 1 : 0) in
  on_byte(s4, c, ((active != 0) && (bad == 0) && (is_cr == 0) && (is_lf == 0)) ? 1 : 0);

fn validate_buf(s:ints, n:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 240)) ? 1 : 0 in
  let s1 = clr_st(s) in
  let s2 = iterate(step_parse, 240, s1, (len_ok != 0) ? n : 0) in
  let pend_err = rg(s2, 606) in
  let s3 = wgg(s2, 600, 1, ((len_ok != 0) && (pend_err != 0)) ? 1 : 0) in
  let e3 = rg(s3, 600) in
  let s4 = commit_eol(s3, ((len_ok != 0) && (e3 == 0)) ? 1 : 0) in
  let e4 = rg(s4, 600) in
  let sm = rg(s4, 611) in
  wg(s4, 785, ((len_ok != 0) && (e4 == 0) && (sm != 0)) ? 1 : 0);

fn rec(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = validate_buf(s, n) in
  let got = rg(s1, 785) in
  wg(s1, 800 + tid, (got == exp) ? 1 : 0);

// Writers
fn w_sec_m(s:ints, o:int) -> ints =
  pb8(s, o, 91, 77, 97, 116, 99, 104, 93, 10); // "[Match]\n" = 8
fn w_sec_l(s:ints, o:int) -> ints =
  pb7(s, o, 91, 76, 105, 110, 107, 93, 10); // "[Link]\n" = 7
fn w_mac_ok(s:ints, o:int) -> ints =
  let s1 = pb8(s, o, 77, 65, 67, 65, 100, 100, 114, 101) in
  let s2 = pb8(s1, o+8, 115, 115, 61, 48, 50, 58, 49, 49) in
  let s3 = pb8(s2, o+16, 58, 50, 50, 58, 51, 51, 58, 52) in
  pb5(s3, o+24, 52, 58, 53, 53, 10); // "MACAddress=02:11:22:33:44:55\n" = 29
fn w_pmac_ok(s:ints, o:int) -> ints =
  let s1 = pb8(s, o, 80, 101, 114, 109, 97, 110, 101, 110) in
  let s2 = pb8(s1, o+8, 116, 77, 65, 67, 65, 100, 100, 114) in
  let s3 = pb8(s2, o+16, 101, 115, 115, 61, 65, 66, 58, 67) in
  let s4 = pb8(s3, o+24, 68, 58, 69, 70, 58, 48, 49, 58) in
  pb6(s4, o+32, 50, 51, 58, 52, 53, 10); // "PermanentMACAddress=AB:CD:EF:01:23:45\n" = 38
fn w_name_eth0(s:ints, o:int) -> ints =
  pb2(pb8(s, o, 78, 97, 109, 101, 61, 101, 116, 104), o+8, 48, 10); // "Name=eth0\n" = 10
fn w_mtu_1500(s:ints, o:int) -> ints =
  pb6(pb8(s, o, 77, 84, 85, 66, 121, 116, 101, 115), o+8, 61, 49, 53, 48, 48, 10); // "MTUBytes=1500\n" = 14
fn w_type_eth(s:ints, o:int) -> ints =
  pb3(pb8(s, o, 84, 121, 112, 101, 61, 101, 116, 104), o+8, 101, 114, 10); // "Type=ether\n" = 11
fn w_wol_magic(s:ints, o:int) -> ints =
  pb8(pb8(s, o, 87, 97, 107, 101, 79, 110, 76, 97), o+8, 110, 61, 109, 97, 103, 105, 99, 10); // "WakeOnLan=magic\n" = 16
fn w_base(s:ints) -> ints =
  w_type_eth(w_sec_m(clr_in(s), 0), 8); // "[Match]\nType=ether\n" = 19

fn run_tests_a(s:ints) -> ints =
  // 0: [Match] Type=ether
  let s0 = rec(w_base(s), 0, 19, 1) in
  // 1: [Match] MACAddress
  let s1 = rec(w_mac_ok(w_sec_m(clr_in(s0), 0), 8), 1, 37, 1) in
  // 2: [Match] PermanentMACAddress
  let s2 = rec(w_pmac_ok(w_sec_m(clr_in(s1), 0), 8), 2, 46, 1) in
  // 3: [Match] Path=pci-0000:00:1f.6
  let t3 = pb8(pb8(pb7(w_sec_m(clr_in(s2), 0), 8, 80, 97, 116, 104, 61, 112, 99), 15, 105, 45, 48, 48, 48, 48, 58, 48), 23, 48, 58, 49, 102, 46, 54, 10, 0) in
  let s3 = rec(t3, 3, 30, 1) in
  // 4: [Match] Driver=e1000e
  let t4 = pb6(pb8(w_sec_m(clr_in(s3), 0), 8, 68, 114, 105, 118, 101, 114, 61, 101), 16, 49, 48, 48, 48, 101, 10) in
  let s4 = rec(t4, 4, 22, 1) in
  // 5: [Match] OriginalName=enp*
  let t5 = pb2(pb8(pb8(w_sec_m(clr_in(s4), 0), 8, 79, 114, 105, 103, 105, 110, 97, 108), 16, 78, 97, 109, 101, 61, 101, 110, 112), 24, 42, 10) in
  let s5 = rec(t5, 5, 26, 1) in
  // 6: [Match]+[Link] Name=eth0
  let s6 = rec(w_name_eth0(w_sec_l(w_base(s5), 19), 26), 6, 36, 1) in
  // 7: [Match]+[Link] MTUBytes=1500
  let s7 = rec(w_mtu_1500(w_sec_l(w_base(s6), 19), 26), 7, 40, 1) in
  // 8: [Match]+[Link] MTUBytes=68 (min)
  let s8 = rec(pb4(pb8(w_sec_l(w_base(s7), 19), 26, 77, 84, 85, 66, 121, 116, 101, 115), 34, 61, 54, 56, 10), 8, 38, 1) in
  // 9: [Match]+[Link] MTUBytes=65535 (max)
  let s9 = rec(pb7(pb8(w_sec_l(w_base(s8), 19), 26, 77, 84, 85, 66, 121, 116, 101, 115), 34, 61, 54, 53, 53, 51, 53, 10), 9, 41, 1) in
  // 10: [Match]+[Link] MACAddressPolicy=random
  let t10 = pb8(pb8(pb8(w_sec_l(w_base(s9), 19), 26, 77, 65, 67, 65, 100, 100, 114, 101), 34, 115, 115, 80, 111, 108, 105, 99, 121), 42, 61, 114, 97, 110, 100, 111, 109, 10) in
  let s10 = rec(t10, 10, 50, 1) in
  // 11: [Match]+[Link] MACAddressPolicy=persistent
  let t11 = pb4(pb8(pb8(pb8(w_sec_l(w_base(s10), 19), 26, 77, 65, 67, 65, 100, 100, 114, 101), 34, 115, 115, 80, 111, 108, 105, 99, 121), 42, 61, 112, 101, 114, 115, 105, 115, 116), 50, 101, 110, 116, 10) in
  rec(t11, 11, 54, 1);

fn run_tests_b(s:ints) -> ints =
  // 12: [Match]+[Link] WakeOnLan=magic
  let s12 = rec(w_wol_magic(w_sec_l(w_base(s), 19), 26), 12, 42, 1) in
  // 13: [Match]+[Link] WakeOnLan=off
  let t13 = pb6(pb8(w_sec_l(w_base(s12), 19), 26, 87, 97, 107, 101, 79, 110, 76, 97), 34, 110, 61, 111, 102, 102, 10) in
  let s13 = rec(t13, 13, 40, 1) in
  // 14: [Match]+[Link] Unmanaged=yes
  let t14 = pb6(pb8(w_sec_l(w_base(s13), 19), 26, 85, 110, 109, 97, 110, 97, 103, 101), 34, 100, 61, 121, 101, 115, 10) in
  let s14 = rec(t14, 14, 40, 1) in
  // 15: [Match]+[Link] NamePolicy=kernel slot
  let t15 = pb7(pb8(pb8(w_sec_l(w_base(s14), 19), 26, 78, 97, 109, 101, 80, 111, 108, 105), 34, 99, 121, 61, 107, 101, 114, 110, 101), 42, 108, 32, 115, 108, 111, 116, 10) in
  let s15 = rec(t15, 15, 49, 1) in
  // 16: [Match]+[Link] Description=primary nic
  let t16 = pb8(pb8(pb8(w_sec_l(w_base(s15), 19), 26, 68, 101, 115, 99, 114, 105, 112, 116), 34, 105, 111, 110, 61, 112, 114, 105, 109), 42, 97, 114, 121, 32, 110, 105, 99, 10) in
  let s16 = rec(t16, 16, 50, 1) in
  // 17: Type=wlan
  let t17 = pb2(pb8(w_sec_m(clr_in(s16), 0), 8, 84, 121, 112, 101, 61, 119, 108, 97), 16, 110, 10) in
  let s17 = rec(t17, 17, 18, 1) in
  // 18: Type=bridge
  let t18 = pb4(pb8(w_sec_m(clr_in(s17), 0), 8, 84, 121, 112, 101, 61, 98, 114, 105), 16, 100, 103, 101, 10) in
  let s18 = rec(t18, 18, 20, 1) in
  // 19: # comment before section
  let s19 = rec(w_type_eth(w_sec_m(pb6(clr_in(s18), 0, 35, 32, 108, 110, 107, 10), 6), 14), 19, 25, 1) in
  // 20: ; comment after
  let s20 = rec(pb5(w_base(s19), 19, 59, 32, 111, 107, 10), 20, 24, 1) in
  // 21: CRLF
  let t21a = pb2(w_sec_m(clr_in(s20), 0), 7, 13, 10) in
  let t21b = pb2(w_type_eth(t21a, 9), 19, 13, 10) in
  let s21 = rec(t21b, 21, 21, 1) in
  // 22: trailing whitespace after value
  let s22 = rec(pb3(w_base(s21), 18, 32, 9, 10), 22, 21, 1) in
  // 23: no trailing LF
  rec(w_base(s22), 23, 18, 1);

fn run_tests_c(s:ints) -> ints =
  // 24: empty input
  let s24 = rec(clr_in(s), 24, 0, 0) in
  // 25: oversized (>240)
  let s25 = rec(w_base(s24), 25, 241, 0) in
  // 26: missing [Match] (only [Link])
  let s26 = rec(w_name_eth0(w_sec_l(clr_in(s25), 0), 7), 26, 17, 0) in
  // 27: key before section
  let s27 = rec(w_type_eth(clr_in(s26), 0), 27, 11, 0) in
  // 28: unknown section [NetDev]
  let s28 = rec(pb1(pb8(clr_in(s27), 0, 91, 78, 101, 116, 68, 101, 118, 93), 8, 10), 28, 9, 0) in
  // 29: duplicate [Match]
  let s29 = rec(w_sec_m(w_base(s28), 19), 29, 27, 0) in
  // 30: duplicate [Link]
  let s30 = rec(w_sec_l(w_sec_l(w_base(s29), 19), 26), 30, 33, 0) in
  // 31: unclosed section "[Match\n"
  let s31 = rec(pb7(clr_in(s30), 0, 91, 77, 97, 116, 99, 104, 10), 31, 7, 0) in
  // 32: trailing junk after ]
  let s32 = rec(pb2(w_sec_m(clr_in(s31), 0), 7, 120, 10), 32, 9, 0) in
  // 33: unknown key Foo=bar
  let s33 = rec(pb8(w_base(s32), 19, 70, 111, 111, 61, 98, 97, 114, 10), 33, 27, 0) in
  // 34: cross-section key MTUBytes in [Match]
  let s34 = rec(w_mtu_1500(w_base(s33), 19), 34, 33, 0) in
  // 35: duplicate Type
  rec(w_type_eth(w_base(s34), 19), 35, 30, 0);

fn run_tests_d(s:ints) -> ints =
  // 36: missing =
  let s36 = rec(pb5(w_base(s), 19, 84, 121, 112, 101, 10), 36, 24, 0) in
  // 37: bad Type=bogus
  let s37 = rec(pb3(pb8(w_sec_m(clr_in(s36), 0), 8, 84, 121, 112, 101, 61, 98, 111, 103), 16, 117, 115, 10), 37, 19, 0) in
  // 38: bad MACAddress sep '-'
  let s38 = rec(pb1(w_mac_ok(w_sec_m(clr_in(s37), 0), 8), 21, 45), 38, 37, 0) in
  // 39: bad PermanentMACAddress hex 'g'
  let s39 = rec(pb1(w_pmac_ok(w_sec_m(clr_in(s38), 0), 8), 28, 103), 39, 46, 0) in
  // 40: bad MTUBytes=67
  let s40 = rec(pb4(pb8(w_sec_l(w_base(s39), 19), 26, 77, 84, 85, 66, 121, 116, 101, 115), 34, 61, 54, 55, 10), 40, 38, 0) in
  // 41: bad MTUBytes=65536
  let s41 = rec(pb7(pb8(w_sec_l(w_base(s40), 19), 26, 77, 84, 85, 66, 121, 116, 101, 115), 34, 61, 54, 53, 53, 51, 54, 10), 41, 41, 0) in
  // 42: bad MACAddressPolicy=fixed
  let t42 = pb7(pb8(pb8(w_sec_l(w_base(s41), 19), 26, 77, 65, 67, 65, 100, 100, 114, 101), 34, 115, 115, 80, 111, 108, 105, 99, 121), 42, 61, 102, 105, 120, 101, 100, 10) in
  let s42 = rec(t42, 42, 49, 0) in
  // 43: bad WakeOnLan=yes
  let t43 = pb6(pb8(w_sec_l(w_base(s42), 19), 26, 87, 97, 107, 101, 79, 110, 76, 97), 34, 110, 61, 121, 101, 115, 10) in
  let s43 = rec(t43, 43, 40, 0) in
  // 44: bad Unmanaged=maybe
  let t44 = pb8(pb8(w_sec_l(w_base(s43), 19), 26, 85, 110, 109, 97, 110, 97, 103, 101), 34, 100, 61, 109, 97, 121, 98, 101, 10) in
  let s44 = rec(t44, 44, 42, 0) in
  // 45: bare CR
  let s45 = rec(pb1(w_base(s44), 18, 13), 45, 19, 0) in
  // 46: control byte 0x01
  let s46 = rec(pb1(w_base(s45), 19, 1), 46, 20, 0) in
  // 47: DEL 0x7F
  rec(pb1(w_base(s46), 19, 127), 47, 20, 0);

fn step_sum(s:ints, i:int, lim:int) -> ints =
  let p = rg(s, 800 + i) in
  let ok = rg(s, 790) in
  wg(s, 790, ok + p);

fn main(s:ints) -> ints =
  let s1 = run_tests_d(run_tests_c(run_tests_b(run_tests_a(s)))) in
  let s2 = wg(s1, 790, 0) in
  let s3 = iterate(step_sum, 48, s2, 48) in
  let pass_cnt = rg(s3, 790) in
  let fail_cnt = 48 - pass_cnt in
  let all_ok = (fail_cnt == 0) ? 1 : 0 in
  let s4 = wg(s3, 7936, all_ok) in
  let s5 = wg(s4, 7937, pass_cnt) in
  let s6 = wg(s5, 7938, 48) in
  let s7 = wg(s6, 7939, fail_cnt) in
  let s8 = wg(s7, 7940, 0) in
  let s9 = wg(s8, 7941, 1) in
  let s10 = wg(s9, 7942, 1) in
  wg(s10, 7943, 1279872587);
