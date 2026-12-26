// systemd-networkd-nlmon-hdr-pure-gs: Pure-GS zero-libc systemd.netdev(5) [NetDev] Kind=nlmon INI validator
// Magic: 0x4E4C4D4E ("NLMN" = 1313623374)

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
// 602: cur_sec (0=none, 1=NetDev)
// 603: slen, 604: klen, 605: vlen, 606: pend_cr, 607: vtrim
// 610: cur_key (1=Name, 2=Kind, 3=MTUBytes, 4=Description, 5=MACAddress)
// 611: seen_netdev
// 621..625: seen key flags
// 700..731: val buf (max 31)
// 736..751: sec buf (max 15)
// 752..775: key buf (max 23)
// 780: scratch check result (1=ok, 0=bad), 781: mtu acc, 785: validate_buf result

fn match_sec(s:ints, n:int) -> int =
  ((n == 6) && (m6(s, 736, 78, 101, 116, 68, 101, 118) != 0)) ? 1 : 0;

fn match_key(s:ints, n:int) -> int =
  ((n == 4) && (m4(s, 752, 78, 97, 109, 101) != 0)) ? 1 :
  (((n == 4) && (m4(s, 752, 75, 105, 110, 100) != 0)) ? 2 :
  (((n == 8) && (m8(s, 752, 77, 84, 85, 66, 121, 116, 101, 115) != 0)) ? 3 :
  (((n == 11) && (m8(s, 752, 68, 101, 115, 99, 114, 105, 112, 116) != 0) && (m3(s, 760, 105, 111, 110) != 0)) ? 4 :
  (((n == 10) && (m8(s, 752, 77, 65, 67, 65, 100, 100, 114, 101) != 0) && (m2(s, 760, 115, 115) != 0)) ? 5 : 0))));

fn step_chk_id(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_id_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_name(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 15)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_id, 15, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn chk_kind_nlmon(s:ints, n:int, en:int) -> ints =
  let ok = ((n == 5) && (m5(s, 700, 110, 108, 109, 111, 110) != 0)) ? 1 : 0 in
  wgg(s, 780, ok, en);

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

fn step_chk_desc(s:ints, i:int, lim:int) -> ints =
  let ok = ((i >= lim) || (is_desc_ch(rg(s, 700 + i)) != 0)) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_desc(s:ints, n:int, en:int) -> ints =
  let len_ok = ((n >= 1) && (n <= 31)) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_desc, 31, s1, ((en != 0) && (len_ok != 0)) ? n : 0);

fn step_chk_mac(s:ints, i:int, lim:int) -> ints =
  let c = rg(s, 700 + i) in
  let is_sep = ((i == 2) || (i == 5) || (i == 8) || (i == 11) || (i == 14)) ? 1 : 0 in
  let ok = ((i >= lim) || ((is_sep != 0) && (c == 58)) || ((is_sep == 0) && (is_hex(c) != 0))) ? 1 : 0 in
  wgg(s, 780, 0, (ok == 0) ? 1 : 0);

fn chk_mac(s:ints, n:int, en:int) -> ints =
  let len_ok = (n == 17) ? 1 : 0 in
  let s1 = wgg(s, 780, len_ok, en) in
  iterate(step_chk_mac, 17, s1, ((en != 0) && (len_ok != 0)) ? 17 : 0);

fn commit_kv(s:ints, en:int) -> ints =
  let k = rg(s, 610) in
  let n = rg(s, 607) in
  let s0 = wgg(s, 780, 0, en) in
  let s1 = chk_name(s0, n, ((en != 0) && (k == 1)) ? 1 : 0) in
  let s2 = chk_kind_nlmon(s1, n, ((en != 0) && (k == 2)) ? 1 : 0) in
  let s3 = chk_mtu(s2, n, ((en != 0) && (k == 3)) ? 1 : 0) in
  let s4 = chk_desc(s3, n, ((en != 0) && (k == 4)) ? 1 : 0) in
  let s5 = chk_mac(s4, n, ((en != 0) && (k == 5)) ? 1 : 0) in
  let ok = rg(s5, 780) in
  wgg(s5, 600, 1, ((en != 0) && (ok == 0)) ? 1 : 0);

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
  let s11 = rg(s, 611) in
  let dup = ((sec == 1) && (s11 != 0)) ? 1 : 0 in
  let bad = ((sec == 0) || (dup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 602, sec, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s3 = wgg(s2, 611, 1, ((en != 0) && (bad == 0) && (sec == 1)) ? 1 : 0) in
  wgg(s3, 601, 3, ((en != 0) && (bad == 0)) ? 1 : 0);

fn on_eq(s:ints, en:int) -> ints =
  let sec = rg(s, 602) in
  let kl = rg(s, 604) in
  let k = (sec == 1) ? match_key(s, kl) : 0 in
  let sk = rg(s, 620 + k) in
  let dup = ((k >= 1) && (k <= 5) && (sk != 0)) ? 1 : 0 in
  let bad = ((k == 0) || (dup != 0)) ? 1 : 0 in
  let s1 = wgg(s, 600, 1, ((en != 0) && (bad != 0)) ? 1 : 0) in
  let s2 = wgg(s1, 610, k, ((en != 0) && (bad == 0)) ? 1 : 0) in
  let s3 = wgg(s2, 620 + k, 1, ((en != 0) && (bad == 0) && (k >= 1) && (k <= 5)) ? 1 : 0) in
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
  let nd = rg(s4, 611) in
  let kn = rg(s4, 621) in
  let kk = rg(s4, 622) in
  wg(s4, 785, ((len_ok != 0) && (e4 == 0) && (nd != 0) && (kn != 0) && (kk != 0)) ? 1 : 0);

fn rec(s:ints, tid:int, n:int, exp:int) -> ints =
  let s1 = validate_buf(s, n) in
  let got = rg(s1, 785) in
  wg(s1, 800 + tid, (got == exp) ? 1 : 0);

// Snippet writers
fn w_sec_nd(s:ints, o:int) -> ints =
  pb1(pb8(s, o, 91, 78, 101, 116, 68, 101, 118, 93), o+8, 10); // "[NetDev]\n" = 9
fn w_name_nlmon0(s:ints, o:int) -> ints =
  pb4(pb8(s, o, 78, 97, 109, 101, 61, 110, 108, 109), o+8, 111, 110, 48, 10); // "Name=nlmon0\n" = 12
fn w_kind_nlmon(s:ints, o:int) -> ints =
  pb3(pb8(s, o, 75, 105, 110, 100, 61, 110, 108, 109), o+8, 111, 110, 10); // "Kind=nlmon\n" = 11
fn w_base(s:ints) -> ints =
  w_kind_nlmon(w_name_nlmon0(w_sec_nd(clr_in(s), 0), 9), 21); // len 32
fn w_mtu_1500(s:ints, o:int) -> ints =
  pb6(pb8(s, o, 77, 84, 85, 66, 121, 116, 101, 115), o+8, 61, 49, 53, 48, 48, 10); // "MTUBytes=1500\n" = 14
fn w_mac_ok(s:ints, o:int) -> ints =
  let s1 = pb8(s, o, 77, 65, 67, 65, 100, 100, 114, 101) in
  let s2 = pb8(s1, o+8, 115, 115, 61, 48, 50, 58, 49, 49) in
  let s3 = pb8(s2, o+16, 58, 50, 50, 58, 51, 51, 58, 52) in
  pb5(s3, o+24, 52, 58, 53, 53, 10); // "MACAddress=02:11:22:33:44:55\n" = 29

fn run_tests_a(s:ints) -> ints =
  let s0 = rec(w_base(s), 0, 32, 1) in
  let s1 = rec(w_mtu_1500(w_base(s0), 32), 1, 46, 1) in
  let s2 = rec(pb4(pb8(w_base(s1), 32, 77, 84, 85, 66, 121, 116, 101, 115), 40, 61, 54, 56, 10), 2, 44, 1) in
  let s3 = rec(pb7(pb8(w_base(s2), 32, 77, 84, 85, 66, 121, 116, 101, 115), 40, 61, 54, 53, 53, 51, 53, 10), 3, 47, 1) in
  let s4 = rec(pb8(pb8(pb8(w_base(s3), 32, 68, 101, 115, 99, 114, 105, 112, 116), 40, 105, 111, 110, 61, 110, 101, 116, 108), 48, 105, 110, 107, 32, 109, 111, 110, 10), 4, 56, 1) in
  let s5 = rec(w_mac_ok(w_base(s4), 32), 5, 61, 1) in
  let s6 = rec(pb8(pb8(pb8(pb5(w_base(s5), 32, 77, 65, 67, 65, 100), 37, 100, 114, 101, 115, 115, 61, 65, 66), 45, 58, 67, 68, 58, 69, 70, 58, 48), 53, 49, 58, 50, 51, 58, 97, 98, 10), 6, 61, 1) in
  let s7 = rec(w_kind_nlmon(w_name_nlmon0(w_sec_nd(pb6(clr_in(s6), 0, 35, 32, 110, 108, 109, 10), 6), 15), 27), 7, 38, 1) in
  let s8 = rec(pb5(w_base(s7), 32, 59, 32, 111, 107, 10), 8, 37, 1) in
  let t9a = pb2(w_sec_nd(clr_in(s8), 0), 8, 13, 10) in
  let t9b = pb2(w_name_nlmon0(t9a, 10), 21, 13, 10) in
  let t9c = pb2(w_kind_nlmon(t9b, 23), 33, 13, 10) in
  let s9 = rec(t9c, 9, 35, 1) in
  let s10 = rec(w_base(s9), 10, 31, 1) in
  let t11 = w_kind_nlmon(pb1(w_name_nlmon0(w_sec_nd(clr_in(s10), 0), 9), 21, 10), 22) in
  rec(t11, 11, 33, 1);

fn run_tests_b(s:ints) -> ints =
  let t12 = pb7(pb8(w_name_nlmon0(w_sec_nd(clr_in(s), 0), 9), 21, 75, 105, 110, 100, 32, 61, 32, 110), 29, 108, 109, 111, 110, 10, 10, 10) in
  let s12 = rec(t12, 12, 34, 1) in
  let t13 = w_kind_nlmon(w_name_nlmon0(pb2(w_sec_nd(clr_in(s12), 0), 8, 9, 10), 10), 22) in
  let s13 = rec(t13, 13, 33, 1) in
  let t14 = w_kind_nlmon(w_name_nlmon0(pb2(w_sec_nd(clr_in(s13), 0), 9, 32, 32), 11), 23) in
  let s14 = rec(t14, 14, 34, 1) in
  let t15 = pb2(w_base(s14), 31, 32, 10) in
  let s15 = rec(t15, 15, 33, 1) in
  let t16 = w_name_nlmon0(w_kind_nlmon(w_sec_nd(clr_in(s15), 0), 9), 20) in
  let s16 = rec(t16, 16, 32, 1) in
  let t17 = w_kind_nlmon(pb7(w_sec_nd(clr_in(s16), 0), 9, 78, 97, 109, 101, 61, 97, 10), 16) in
  let s17 = rec(t17, 17, 27, 1) in
  let t18 = w_kind_nlmon(pb5(pb8(pb8(w_sec_nd(clr_in(s17), 0), 9, 78, 97, 109, 101, 61, 97, 98, 99), 17, 100, 101, 102, 103, 104, 105, 106, 107), 25, 108, 109, 110, 111, 10), 30) in
  let s18 = rec(t18, 18, 41, 1) in
  let t19 = w_kind_nlmon(pb4(pb8(w_sec_nd(clr_in(s18), 0), 9, 78, 97, 109, 101, 61, 110, 45, 48), 17, 95, 49, 46, 10), 21) in
  let s19 = rec(t19, 19, 32, 1) in
  let t20 = w_mac_ok(w_mtu_1500(w_base(s19), 32), 46) in
  let s20 = rec(t20, 20, 75, 1) in
  let t21 = pb6(pb8(w_base(s20), 32, 68, 101, 115, 99, 114, 105, 112, 116), 40, 105, 111, 110, 61, 120, 10) in
  let s21 = rec(t21, 21, 46, 1) in
  let t22 = pb4(w_base(s21), 32, 32, 9, 32, 10) in
  let s22 = rec(t22, 22, 36, 1) in
  let t23 = pb7(pb8(w_base(s22), 32, 77, 84, 85, 66, 121, 116, 101, 115), 40, 61, 57, 48, 48, 48, 9, 10) in
  rec(t23, 23, 47, 1);

fn run_tests_c(s:ints) -> ints =
  let s24 = rec(clr_in(s), 24, 0, 0) in
  let s25 = rec(w_base(s24), 25, 241, 0) in
  let s26 = rec(w_kind_nlmon(w_name_nlmon0(clr_in(s25), 0), 12), 26, 23, 0) in
  let s27 = rec(w_kind_nlmon(w_sec_nd(clr_in(s26), 0), 9), 27, 20, 0) in
  let s28 = rec(w_name_nlmon0(w_sec_nd(clr_in(s27), 0), 9), 28, 21, 0) in
  let t29 = pb8(w_name_nlmon0(w_sec_nd(clr_in(s28), 0), 9), 21, 75, 105, 110, 100, 61, 118, 114, 102) in
  let s29 = rec(pb1(t29, 29, 10), 29, 30, 0) in
  let t30 = pb6(w_base(s29), 32, 91, 86, 82, 70, 93, 10) in
  let s30 = rec(t30, 30, 38, 0) in
  let t31 = w_sec_nd(w_base(s30), 32) in
  let s31 = rec(t31, 31, 41, 0) in
  let t32 = pb8(clr_in(s31), 0, 91, 78, 101, 116, 68, 101, 118, 10) in
  let s32 = rec(t32, 32, 8, 0) in
  let t33 = w_kind_nlmon(w_name_nlmon0(pb2(w_sec_nd(clr_in(s32), 0), 8, 120, 10), 10), 22) in
  let s33 = rec(t33, 33, 33, 0) in
  let t34 = pb8(w_base(s33), 32, 70, 111, 111, 61, 98, 97, 114, 10) in
  let s34 = rec(t34, 34, 40, 0) in
  let t35 = w_name_nlmon0(w_base(s34), 32) in
  rec(t35, 35, 44, 0);

fn run_tests_d(s:ints) -> ints =
  let s36 = rec(w_kind_nlmon(w_base(s), 32), 36, 43, 0) in
  let t37 = pb5(w_base(s36), 32, 78, 97, 109, 101, 10) in
  let s37 = rec(t37, 37, 37, 0) in
  let t38 = w_kind_nlmon(pb6(pb8(pb8(w_sec_nd(clr_in(s37), 0), 9, 78, 97, 109, 101, 61, 97, 98, 99), 17, 100, 101, 102, 103, 104, 105, 106, 107), 25, 108, 109, 110, 111, 112, 10), 31) in
  let s38 = rec(t38, 38, 42, 0) in
  let t39 = w_kind_nlmon(pb8(w_sec_nd(clr_in(s38), 0), 9, 78, 97, 109, 101, 61, 97, 64, 10), 17) in
  let s39 = rec(t39, 39, 28, 0) in
  let t40 = pb4(pb8(w_base(s39), 32, 77, 84, 85, 66, 121, 116, 101, 115), 40, 61, 54, 55, 10) in
  let s40 = rec(t40, 40, 44, 0) in
  let t41 = pb7(pb8(w_base(s40), 32, 77, 84, 85, 66, 121, 116, 101, 115), 40, 61, 54, 53, 53, 51, 54, 10) in
  let s41 = rec(t41, 41, 47, 0) in
  let t42 = pb7(pb8(w_base(s41), 32, 77, 84, 85, 66, 121, 116, 101, 115), 40, 61, 48, 49, 53, 48, 48, 10) in
  let s42 = rec(t42, 42, 47, 0) in
  let t43 = pb1(w_mac_ok(w_base(s42), 32), 45, 45) in
  let s43 = rec(t43, 43, 61, 0) in
  let t44 = pb1(w_mac_ok(w_base(s43), 32), 43, 103) in
  let s44 = rec(t44, 44, 61, 0) in
  let t45 = pb1(w_base(s44), 31, 13) in
  let s45 = rec(t45, 45, 32, 0) in
  let t46 = pb1(w_base(s45), 32, 1) in
  let s46 = rec(t46, 46, 33, 0) in
  let t47 = pb1(w_base(s46), 32, 127) in
  rec(t47, 47, 33, 0);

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
  wg(s10, 7943, 1313623374);
