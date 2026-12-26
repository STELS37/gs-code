// systemd-networkd-dropin-hdr-pure-gs: Pure-GS zero-libc systemd-networkd drop-in (*.d/*.conf) INI validator
// Magic: 0x4452504E ("DRPN" = 1146245198)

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
fn is_match_name_ch(c:int) -> int =
  ((is_alnum(c) != 0) || (c == 95) || (c == 45) || (c == 46) || (c == 42)) ? 1 : 0;
fn is_ip_ch(c:int) -> int =
  ((is_hex(c) != 0) || (c == 46) || (c == 58)) ? 1 : 0;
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
fn m7(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m3(s, o+4, c4, c5, c6) != 0)) ? 1 : 0;
fn m8(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  ((m4(s, o, c0, c1, c2, c3) != 0) && (m4(s, o+4, c4, c5, c6, c7) != 0)) ? 1 : 0;

// State slots:
// 600: err
// 601: lm (0=start, 1=comment, 2=sec, 3=after_sec, 4=key, 5=after_key_ws, 6=val_lead_ws, 7=val, 8=val_trail_ws)
// 602: cur_sec (0=none, 1=Match, 2=Network, 3=Link)
// 603: slen, 604: klen, 605: vlen, 606: pend_cr, 607: vtrim
// 610: cur_key
//   [Match]:   1=Name, 2=MACAddress
//   [Network]: 3=DHCP, 4=DNS, 5=IPv6AcceptRA, 6=Gateway
//   [Link]:    7=MTUBytes, 8=Unmanaged
// 611..613: seen_sec (Match, Network, Link)
// 621..628: seen_key flags
// 700..731: val buf (max 31)
// 736..751: sec buf (max 15)
// 752..775: key buf (max 23)
// 780: scratch check result, 781: mtu acc, 785: validate_buf result

fn match_sec(s:ints, n:int) -> int =
  ((n == 5) && (m5(s, 736, 77, 97, 116, 99, 104) != 0)) ? 1 :
  (((n == 7) && (m7(s, 736, 78, 101, 116, 119, 111, 114, 107) != 0)) ? 2 :
  (((n == 4) && (m4(s, 736, 76, 105, 110, 107) != 0)) ? 3 : 0));

fn match_key_match(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 752, 78, 97, 109, 101) != 0)) ? 1 :
  (((n == 10) && (m8(s, 752, 77, 65, 67, 65, 100, 100, 114, 101) != 0) && (m2(s, 760, 115, 115) != 0)) ? 2 : 0);

fn match_key_network(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 752, 68, 72, 67, 80) != 0)) ? 3 :
  (((n == 3) && (m3(s, 752, 68, 78, 83) != 0)) ? 4 :
  (((n == 12) && (m8(s, 752, 73, 80, 118, 54, 65, 99, 99, 101) != 0) && (m4(s, 760, 112, 116, 82, 65) != 0)) ? 5 :
  (((n == 7) && (m7(s, 752, 71, 97, 116, 101, 119, 97, 121) != 0)) ? 6 : 0)));

fn match_key_link(s:ints, n:int) -> int =
  ((n == 8) && (m8(s, 752, 77, 84, 85, 66, 121, 116, 101, 115) != 0)) ? 7 :
  (((n == 9) && (m8(s, 752, 85, 110, 109, 97, 110, 97, 103, 101) != 0) && (rg(s, 760) == 100)) ? 8 : 0);

fn match_key(s:ints, sec:int, n:int) -> int =
  (sec == 1) ? match_key_match(s, n) :
  ((sec == 2) ? match_key_network(s, n) :
  ((sec == 3) ? match_key_link(s, n) : 0));

fn is_bool_val(s:ints, n:int) -> int =
  let c0 = rg(s, 700) in
  let b1 = ((n == 1) && ((c0 == 48) || (c0 == 49))) ? 1 : 0 in
  let b2 = ((n == 2) && (m2(s, 700, 110, 111) != 0)) ? 1 : 0 in
  let b3 = ((n == 3) && (m3(s, 700, 121, 101, 115) != 0)) ? 1 : 0 in
  let b4 = ((n == 4) && (m4(s, 700, 116, 114, 117, 101) != 0)) ? 1 : 0 in
  let b5 = ((n == 5) && (m5(s, 700, 102, 97, 108, 115, 101) != 0)) ? 1 : 0 in
  ((b1 != 0) || (b2 != 0) || (b3 != 0) || (b4 != 0) || (b5 != 0)) ? 1 : 0;

fn is_dhcp_val(s:ints, n:int) -> int =
  let d1 = ((n == 3) && (m3(s, 700, 121, 101, 115) != 0)) ? 1 : 0 in
  let d2 = ((n == 2) && (m2(s, 700, 110, 111) != 0)) ? 1 : 0 in
  let d3 = ((n == 4) && (m4(s, 700, 105, 112, 118, 52) != 0)) ? 1 : 0 in
  let d4 = ((n == 4) && (m4(s, 700, 105, 112, 118, 54) != 0)) ? 1 : 0 in
  ((d1 != 0) || (d2 != 0) || (d3 != 0) || (d4 != 0)) ? 1 : 0;

fn step_chk_name(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_match_name_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_name(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 15)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_name, 15, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_mac(s:ints, i:int, lim:int) -> ints =
  let c = rg(s, 700 + i) in
  let is_sep = ((i == 2) || (i == 5) || (i == 8) || (i == 11) || (i == 14)) ? 1 : 0 in
  let ok = ((i >= lim) || ((is_sep != 0) && (c == 58)) || ((is_sep == 0) && (is_hex(c) != 0))) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_mac(s:ints, n:int, en:int) -> ints =
  let len_ok = (n == 17) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_mac, 17, s1, ((en != 0) && (len_ok != 0)) ? 17 : 0);

fn chk_dhcp(s:ints, n:int, en:int) -> ints =
  wgg(s, 780, is_dhcp_val(s, n), en);

fn chk_bool(s:ints, n:int, en:int) -> ints =
  wgg(s, 780, is_bool_val(s, n), en);

fn step_chk_ip(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_ip_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_ip(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 31)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_ip, 31, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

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
  let s1 = chk_name(s0, n, ((en != 0) && (k == 1)) ? 1 : 0) in
  let s2 = chk_mac(s1, n, ((en != 0) && (k == 2)) ? 1 : 0) in
  let s3 = chk_dhcp(s2, n, ((en != 0) && (k == 3)) ? 1 : 0) in
  let s4 = chk_ip(s3, n, ((en != 0) && ((k == 4) || (k == 6))) ? 1 : 0) in
  let s5 = chk_bool(s4, n, ((en != 0) && ((k == 5) || (k == 8))) ? 1 : 0) in
  let s6 = chk_mtu(s5, n, ((en != 0) && (k == 7)) ? 1 : 0) in
  let ok = rg(s6, 780) in
  wgg(s6, 600, 1, ((en != 0) && (ok == 0)) ? 1 : 0);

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
  let dup = ((sec >= 1) && (sec <= 3) && (seen != 0)) ? 1 : 0 in
  let bad = ((sec == 0) || (dup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 602, sec, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s3 = wgg(s2, 610 + sec, 1, ((en != 0) && (bad == 0) && (sec >= 1) && (sec <= 3)) ? 1 : 0) in
  wgg(s3, 601, 3, ((en != 0) && (bad == 0)) ? 1 : 0);

fn on_eq(s:ints, en:int) -> ints =
  let sec = rg(s, 602) in
  let kl = rg(s, 604) in
  let k = match_key(s, sec, kl) in
  let sk = rg(s, 620 + k) in
  let dup = ((k >= 1) && (k <= 8) && (sk != 0)) ? 1 : 0 in
  let bad = ((k == 0) || (dup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 610, k, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s3 = wgg(s2, 620 + k, 1, ((en != 0) && (bad == 0) && (k >= 1) && (k <= 8)) ? 1 : 0) in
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
  let any_sec = ((rg(s4, 611) != 0) || (rg(s4, 612) != 0) || (rg(s4, 613) != 0)) ? 1 : 0 in
  wg(s4, 785, ((len_ok != 0) && (e4 == 0) && (any_sec != 0)) ? 1 : 0);

fn rec(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = validate_buf(s, n) in
  let got = rg(s1, 785) in
  wg(s1, 800 + tid, (got == exp) ? 1 : 0);

// Writers
fn w_sec_match(s:ints, o:int) -> ints =
  pb8(s, o, 91, 77, 97, 116, 99, 104, 93, 10); // "[Match]\n" = 8
fn w_sec_net(s:ints, o:int) -> ints =
  pb2(pb8(s, o, 91, 78, 101, 116, 119, 111, 114, 107), o+8, 93, 10); // "[Network]\n" = 10
fn w_sec_link(s:ints, o:int) -> ints =
  pb7(s, o, 91, 76, 105, 110, 107, 93, 10); // "[Link]\n" = 7
fn w_name_eth0(s:ints, o:int) -> ints =
  pb2(pb8(s, o, 78, 97, 109, 101, 61, 101, 116, 104), o+8, 48, 10); // "Name=eth0\n" = 10
fn w_dhcp_yes(s:ints, o:int) -> ints =
  pb1(pb8(s, o, 68, 72, 67, 80, 61, 121, 101, 115), o+8, 10); // "DHCP=yes\n" = 9
fn w_dns_v4(s:ints, o:int) -> ints =
  pb4(pb8(s, o, 68, 78, 83, 61, 49, 46, 49, 46), o+8, 49, 46, 49, 10); // "DNS=1.1.1.1\n" = 12
fn w_mtu_1500(s:ints, o:int) -> ints =
  pb6(pb8(s, o, 77, 84, 85, 66, 121, 116, 101, 115), o+8, 61, 49, 53, 48, 48, 10); // "MTUBytes=1500\n" = 14
fn w_unman_no(s:ints, o:int) -> ints =
  pb5(pb8(s, o, 85, 110, 109, 97, 110, 97, 103, 101), o+8, 100, 61, 110, 111, 10); // "Unmanaged=no\n" = 13
fn w_ra_true(s:ints, o:int) -> ints =
  let s1 = pb8(s, o, 73, 80, 118, 54, 65, 99, 99, 101) in
  let s2 = pb8(s1, o+8, 112, 116, 82, 65, 61, 116, 114, 117) in
  pb2(s2, o+16, 101, 10); // "IPv6AcceptRA=true\n" = 18
fn w_gw(s:ints, o:int) -> ints =
  let s1 = pb8(s, o, 71, 97, 116, 101, 119, 97, 121, 61) in
  pb8(s1, o+8, 49, 48, 46, 48, 46, 48, 46, 49); // "Gateway=10.0.0.1" = 16
fn w_mac_ok(s:ints, o:int) -> ints =
  let s1 = pb8(s, o, 77, 65, 67, 65, 100, 100, 114, 101) in
  let s2 = pb8(s1, o+8, 115, 115, 61, 48, 50, 58, 49, 49) in
  let s3 = pb8(s2, o+16, 58, 50, 50, 58, 51, 51, 58, 52) in
  pb5(s3, o+24, 52, 58, 53, 53, 10); // "MACAddress=02:11:22:33:44:55\n" = 29

fn run_tests_a(s:ints) -> ints =
  // 0: [Network]\nDHCP=yes\n (19)
  let s0 = rec(w_dhcp_yes(w_sec_net(clr_in(s), 0), 10), 0, 19, 1) in
  // 1: [Match]\nName=eth0\n (18)
  let s1 = rec(w_name_eth0(w_sec_match(clr_in(s0), 0), 8), 1, 18, 1) in
  // 2: [Link]\nMTUBytes=1500\n (21)
  let s2 = rec(w_mtu_1500(w_sec_link(clr_in(s1), 0), 7), 2, 21, 1) in
  // 3: [Match]+[Network]+[Link] (58)
  let t3 = w_mtu_1500(w_sec_link(w_dhcp_yes(w_sec_net(w_name_eth0(w_sec_match(clr_in(s2), 0), 8), 18), 28), 37), 44) in
  let s3 = rec(t3, 3, 58, 1) in
  // 4: DHCP=no (18)
  let s4 = rec(pb8(w_sec_net(clr_in(s3), 0), 10, 68, 72, 67, 80, 61, 110, 111, 10), 4, 18, 1) in
  // 5: DHCP=ipv4 (20)
  let s5 = rec(pb2(pb8(w_sec_net(clr_in(s4), 0), 10, 68, 72, 67, 80, 61, 105, 112, 118), 18, 52, 10), 5, 20, 1) in
  // 6: DHCP=ipv6 (20)
  let s6 = rec(pb2(pb8(w_sec_net(clr_in(s5), 0), 10, 68, 72, 67, 80, 61, 105, 112, 118), 18, 54, 10), 6, 20, 1) in
  // 7: DNS=1.1.1.1 (22)
  let s7 = rec(w_dns_v4(w_sec_net(clr_in(s6), 0), 10), 7, 22, 1) in
  // 8: DNS=::1 (18)
  let s8 = rec(pb8(w_sec_net(clr_in(s7), 0), 10, 68, 78, 83, 61, 58, 58, 49, 10), 8, 18, 1) in
  // 9: IPv6AcceptRA=true (28)
  let s9 = rec(w_ra_true(w_sec_net(clr_in(s8), 0), 10), 9, 28, 1) in
  // 10: IPv6AcceptRA=0 (25)
  let s10 = rec(pb7(pb8(w_sec_net(clr_in(s9), 0), 10, 73, 80, 118, 54, 65, 99, 99, 101), 18, 112, 116, 82, 65, 61, 48, 10), 10, 25, 1) in
  // 11: Gateway=10.0.0.1 (no trailing LF) (26)
  rec(w_gw(w_sec_net(clr_in(s10), 0), 10), 11, 26, 1);

fn run_tests_b(s:ints) -> ints =
  // 12: Unmanaged=no (20)
  let s12 = rec(w_unman_no(w_sec_link(clr_in(s), 0), 7), 12, 20, 1) in
  // 13: Unmanaged=1 (19)
  let s13 = rec(pb4(pb8(w_sec_link(clr_in(s12), 0), 7, 85, 110, 109, 97, 110, 97, 103, 101), 15, 100, 61, 49, 10), 13, 19, 1) in
  // 14: Match Name=enp* (18)
  let s14 = rec(pb2(pb8(w_sec_match(clr_in(s13), 0), 8, 78, 97, 109, 101, 61, 101, 110, 112), 16, 42, 10), 14, 18, 1) in
  // 15: Match MACAddress (37)
  let s15 = rec(w_mac_ok(w_sec_match(clr_in(s14), 0), 8), 15, 37, 1) in
  // 16: MTUBytes=68 (min) (19)
  let s16 = rec(pb4(pb8(w_sec_link(clr_in(s15), 0), 7, 77, 84, 85, 66, 121, 116, 101, 115), 15, 61, 54, 56, 10), 16, 19, 1) in
  // 17: MTUBytes=65535 (max) (22)
  let s17 = rec(pb7(pb8(w_sec_link(clr_in(s16), 0), 7, 77, 84, 85, 66, 121, 116, 101, 115), 15, 61, 54, 53, 53, 51, 53, 10), 17, 22, 1) in
  // 18: # comment before section (25)
  let s18 = rec(w_dhcp_yes(w_sec_net(pb6(clr_in(s17), 0, 35, 32, 100, 114, 112, 10), 6), 16), 18, 25, 1) in
  // 19: ; comment after (24)
  let s19 = rec(pb5(w_dhcp_yes(w_sec_net(clr_in(s18), 0), 10), 19, 59, 32, 111, 107, 10), 19, 24, 1) in
  // 20: CRLF (21)
  let t20a = pb2(w_sec_net(clr_in(s19), 0), 9, 13, 10) in
  let t20b = pb2(w_dhcp_yes(t20a, 11), 19, 13, 10) in
  let s20 = rec(t20b, 20, 21, 1) in
  // 21: whitespace around = (21)
  let s21 = rec(pb3(pb8(w_sec_net(clr_in(s20), 0), 10, 68, 72, 67, 80, 32, 61, 32, 121), 18, 101, 115, 10), 21, 21, 1) in
  // 22: trailing spaces after value (21)
  let s22 = rec(pb3(w_dhcp_yes(w_sec_net(clr_in(s21), 0), 10), 18, 32, 9, 10), 22, 21, 1) in
  // 23: empty section [Link]\n (7)
  rec(w_sec_link(clr_in(s22), 0), 23, 7, 1);

fn run_tests_c(s:ints) -> ints =
  // 24: empty input
  let s24 = rec(clr_in(s), 24, 0, 0) in
  // 25: oversized (>240)
  let s25 = rec(w_dhcp_yes(w_sec_net(clr_in(s24), 0), 10), 25, 241, 0) in
  // 26: key before section
  let s26 = rec(w_dhcp_yes(clr_in(s25), 0), 26, 9, 0) in
  // 27: unknown section [Bogus]
  let s27 = rec(pb8(clr_in(s26), 0, 91, 66, 111, 103, 117, 115, 93, 10), 27, 8, 0) in
  // 28: duplicate [Network]
  let s28 = rec(w_sec_net(w_sec_net(clr_in(s27), 0), 10), 28, 20, 0) in
  // 29: duplicate [Link]
  let s29 = rec(w_sec_link(w_sec_link(clr_in(s28), 0), 7), 29, 14, 0) in
  // 30: unclosed section "[Link\n"
  let s30 = rec(pb6(clr_in(s29), 0, 91, 76, 105, 110, 107, 10), 30, 6, 0) in
  // 31: trailing junk after ] "[Link]x\n"
  let s31 = rec(pb2(w_sec_link(clr_in(s30), 0), 6, 120, 10), 31, 8, 0) in
  // 32: unknown key Foo=bar in [Network]
  let s32 = rec(pb8(w_sec_net(clr_in(s31), 0), 10, 70, 111, 111, 61, 98, 97, 114, 10), 32, 18, 0) in
  // 33: cross-section key DHCP=yes in [Link]
  let s33 = rec(w_dhcp_yes(w_sec_link(clr_in(s32), 0), 7), 33, 16, 0) in
  // 34: duplicate DHCP in [Network]
  let s34 = rec(w_dhcp_yes(w_dhcp_yes(w_sec_net(clr_in(s33), 0), 10), 19), 34, 28, 0) in
  // 35: missing =
  rec(pb5(w_sec_net(clr_in(s34), 0), 10, 68, 72, 67, 80, 10), 35, 15, 0);

fn run_tests_d(s:ints) -> ints =
  // 36: bad DHCP=maybe
  let s36 = rec(pb3(pb8(w_sec_net(clr_in(s), 0), 10, 68, 72, 67, 80, 61, 109, 97, 121), 18, 98, 101, 10), 36, 21, 0) in
  // 37: bad Unmanaged=maybe
  let s37 = rec(pb8(pb8(w_sec_link(clr_in(s36), 0), 7, 85, 110, 109, 97, 110, 97, 103, 101), 15, 100, 61, 109, 97, 121, 98, 101, 10), 37, 23, 0) in
  // 38: bad MTUBytes=67
  let s38 = rec(pb4(pb8(w_sec_link(clr_in(s37), 0), 7, 77, 84, 85, 66, 121, 116, 101, 115), 15, 61, 54, 55, 10), 38, 19, 0) in
  // 39: bad MTUBytes=65536
  let s39 = rec(pb7(pb8(w_sec_link(clr_in(s38), 0), 7, 77, 84, 85, 66, 121, 116, 101, 115), 15, 61, 54, 53, 53, 51, 54, 10), 39, 22, 0) in
  // 40: MTUBytes leading zero
  let s40 = rec(pb7(pb8(w_sec_link(clr_in(s39), 0), 7, 77, 84, 85, 66, 121, 116, 101, 115), 15, 61, 48, 49, 53, 48, 48, 10), 40, 22, 0) in
  // 41: bad MACAddress sep '-'
  let s41 = rec(pb1(w_mac_ok(w_sec_match(clr_in(s40), 0), 8), 21, 45), 41, 37, 0) in
  // 42: bad DNS char 'z'
  let s42 = rec(pb6(w_sec_net(clr_in(s41), 0), 10, 68, 78, 83, 61, 122, 10), 42, 16, 0) in
  // 43: Name too long (16)
  let s43 = rec(pb6(pb8(pb8(w_sec_match(clr_in(s42), 0), 8, 78, 97, 109, 101, 61, 97, 98, 99), 16, 100, 101, 102, 103, 104, 105, 106, 107), 24, 108, 109, 110, 111, 112, 10), 43, 30, 0) in
  // 44: comment only (no section)
  let s44 = rec(pb5(clr_in(s43), 0, 35, 32, 104, 105, 10), 44, 5, 0) in
  // 45: bare CR
  let s45 = rec(pb1(w_dhcp_yes(w_sec_net(clr_in(s44), 0), 10), 18, 13), 45, 19, 0) in
  // 46: control byte 0x01
  let s46 = rec(pb1(w_dhcp_yes(w_sec_net(clr_in(s45), 0), 10), 19, 1), 46, 20, 0) in
  // 47: DEL 0x7F
  rec(pb1(w_dhcp_yes(w_sec_net(clr_in(s46), 0), 10), 19, 127), 47, 20, 0);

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
  wg(s10, 7943, 1146245198);
