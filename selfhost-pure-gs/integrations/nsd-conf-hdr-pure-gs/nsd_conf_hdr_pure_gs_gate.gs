// nsd_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 NLnet Labs NSD nsd.conf(5) validator.
// Flat iterate, strict linear s:ints, zero libc, zero heap.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45) ? 1 : 0;

fn eq2(s: ints, b: int, c0: int, c1: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1 && rd(s, b+2) == c2 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq7(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && rd(s, b+6) == c6) ? 1 : 0;
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq7(s, b, c0, c1, c2, c3, c4, c5, c6) == 1 && rd(s, b+7) == c7) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && rd(s, b+8) == c8) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq9(s, b, c0, c1, c2, c3, c4, c5, c6, c7, c8) == 1 && rd(s, b+9) == c9) ? 1 : 0;

// Allowlisted sections: server, remote-control, zone, pattern, key, verify
fn match_sec(s: ints, kl: int) -> int =
  (kl == 6 && eq6(s, 100, 115, 101, 114, 118, 101, 114) == 1) ? 1 :
  (kl == 14 && eq10(s, 100, 114, 101, 109, 111, 116, 101, 45, 99, 111, 110) == 1 && eq4(s, 110, 116, 114, 111, 108) == 1) ? 2 :
  (kl == 4 && eq4(s, 100, 122, 111, 110, 101) == 1) ? 3 :
  (kl == 7 && eq7(s, 100, 112, 97, 116, 116, 101, 114, 110) == 1) ? 4 :
  (kl == 3 && eq3(s, 100, 107, 101, 121) == 1) ? 5 :
  (kl == 6 && eq6(s, 100, 118, 101, 114, 105, 102, 121) == 1) ? 6 : 0;

fn sec_singleton_bit(sid: int) -> int =
  (sid == 1) ? 1 : (sid == 2) ? 2 : (sid == 6) ? 4 : 0;

// Allowlisted keys (19)
fn match_key(s: ints, kl: int) -> int =
  // 1: server-count (12)
  (kl == 12 && eq10(s, 100, 115, 101, 114, 118, 101, 114, 45, 99, 111, 117) == 1 && eq2(s, 110, 110, 116) == 1) ? 1 :
  // 2: ip-address (10)
  (kl == 10 && eq10(s, 100, 105, 112, 45, 97, 100, 100, 114, 101, 115, 115) == 1) ? 2 :
  // 3: port (4)
  (kl == 4 && eq4(s, 100, 112, 111, 114, 116) == 1) ? 3 :
  // 4: do-ip4 (6)
  (kl == 6 && eq6(s, 100, 100, 111, 45, 105, 112, 52) == 1) ? 4 :
  // 5: do-ip6 (6)
  (kl == 6 && eq6(s, 100, 100, 111, 45, 105, 112, 54) == 1) ? 5 :
  // 6: hide-version (12)
  (kl == 12 && eq10(s, 100, 104, 105, 100, 101, 45, 118, 101, 114, 115, 105) == 1 && eq2(s, 110, 111, 110) == 1) ? 6 :
  // 7: identity (8)
  (kl == 8 && eq8(s, 100, 105, 100, 101, 110, 116, 105, 116, 121) == 1) ? 7 :
  // 8: username (8)
  (kl == 8 && eq8(s, 100, 117, 115, 101, 114, 110, 97, 109, 101) == 1) ? 8 :
  // 9: chroot (6)
  (kl == 6 && eq6(s, 100, 99, 104, 114, 111, 111, 116) == 1) ? 9 :
  // 10: pidfile (7)
  (kl == 7 && eq7(s, 100, 112, 105, 100, 102, 105, 108, 101) == 1) ? 10 :
  // 11: logfile (7)
  (kl == 7 && eq7(s, 100, 108, 111, 103, 102, 105, 108, 101) == 1) ? 11 :
  // 12: database (8)
  (kl == 8 && eq8(s, 100, 100, 97, 116, 97, 98, 97, 115, 101) == 1) ? 12 :
  // 13: zonesdir (8)
  (kl == 8 && eq8(s, 100, 122, 111, 110, 101, 115, 100, 105, 114) == 1) ? 13 :
  // 14: name (4)
  (kl == 4 && eq4(s, 100, 110, 97, 109, 101) == 1) ? 14 :
  // 15: zonefile (8)
  (kl == 8 && eq8(s, 100, 122, 111, 110, 101, 102, 105, 108, 101) == 1) ? 15 :
  // 16: provide-xfr (11)
  (kl == 11 && eq10(s, 100, 112, 114, 111, 118, 105, 100, 101, 45, 120, 102) == 1 && rd(s, 110) == 114) ? 16 :
  // 17: allow-notify (12)
  (kl == 12 && eq10(s, 100, 97, 108, 108, 111, 119, 45, 110, 111, 116, 105) == 1 && eq2(s, 110, 102, 121) == 1) ? 17 :
  // 18: algorithm (9)
  (kl == 9 && eq9(s, 100, 97, 108, 103, 111, 114, 105, 116, 104, 109) == 1) ? 18 :
  // 19: secret (6)
  (kl == 6 && eq6(s, 100, 115, 101, 99, 114, 101, 116) == 1) ? 19 : 0;

// Scalar duplicate bit (0 = repeatable: ip-address, provide-xfr, allow-notify)
fn key_dup_bit(kid: int) -> int =
  (kid == 1) ? 1 : (kid == 3) ? 2 : (kid == 4) ? 4 : (kid == 5) ? 8 :
  (kid == 6) ? 16 : (kid == 7) ? 32 : (kid == 8) ? 64 : (kid == 9) ? 128 :
  (kid == 10) ? 256 : (kid == 11) ? 512 : (kid == 12) ? 1024 : (kid == 13) ? 2048 :
  (kid == 14) ? 4096 : (kid == 15) ? 8192 : (kid == 18) ? 16384 : (kid == 19) ? 32768 : 0;

fn is_yes_no(s: ints, vl: int) -> int =
  ((vl == 3 && eq3(s, 200, 121, 101, 115) == 1) ||
   (vl == 2 && eq2(s, 200, 110, 111) == 1)) ? 1 : 0;

fn is_algo(s: ints, vl: int) -> int =
  ((vl == 11 && eq10(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 50, 53) == 1 && rd(s, 210) == 54) ||
   (vl == 11 && eq10(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 51, 56) == 1 && rd(s, 210) == 52) ||
   (vl == 11 && eq10(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 53, 49) == 1 && rd(s, 210) == 50) ||
   (vl == 8 && eq8(s, 200, 104, 109, 97, 99, 45, 109, 100, 53) == 1) ||
   (vl == 9 && eq9(s, 200, 104, 109, 97, 99, 45, 115, 104, 97, 49) == 1)) ? 1 : 0;

fn val_ok(s: ints, kid: int, vl: int, nv: int, nok: int) -> int =
  (vl <= 0) ? 0 :
  (kid == 1) ? ((nok == 1 && nv >= 1 && nv <= 256) ? 1 : 0) :
  (kid == 3) ? ((nok == 1 && nv >= 1 && nv <= 65535) ? 1 : 0) :
  (kid == 4 || kid == 5 || kid == 6) ? is_yes_no(s, vl) :
  (kid == 18) ? is_algo(s, vl) : 1;

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 0, 0) in
  let s2 = wr(s1, 1, 0) in
  let s3 = wr(s2, 2, 0) in
  let s4 = wr(s3, 3, 0) in
  let s5 = wr(s4, 10, 0) in
  let s6 = wr(s5, 11, 0) in
  let s7 = wr(s6, 12, 1) in
  wr(s7, 14, 0);

fn fin_kv(s: ints) -> ints =
  let cur_sec = rd(s, 5) in
  let kl = rd(s, 2) in
  let vl = rd(s, 14) in
  let nv = rd(s, 11) in
  let nok = rd(s, 12) in
  let kid = match_key(s, kl) in
  let bit = key_dup_bit(kid) in
  let kseen = rd(s, 7) in
  let bad = (cur_sec == 0 || kid == 0 || (bit != 0 && (kseen & bit) != 0) || val_ok(s, kid, vl, nv, nok) == 0) ? 1 : 0 in
  let err0 = rd(s, 4) in
  let s1 = wr(s, 4, (bad == 1) ? 1 : err0) in
  let s2 = wr(s1, 7, (bad == 0 && bit != 0) ? (kseen | bit) : kseen) in
  reset_line(s2);

fn fin_sec_keep(s: ints) -> ints =
  let kl = rd(s, 2) in
  let sid = match_sec(s, kl) in
  let sbit = sec_singleton_bit(sid) in
  let sseen = rd(s, 6) in
  let bad = (sid == 0 || (sbit != 0 && (sseen & sbit) != 0)) ? 1 : 0 in
  let err0 = rd(s, 4) in
  let s1 = wr(s, 4, (bad == 1) ? 1 : err0) in
  let s2 = wr(s1, 5, (bad == 0) ? sid : rd(s1, 5)) in
  let s3 = wr(s2, 6, (bad == 0 && sbit != 0) ? (sseen | sbit) : sseen) in
  let s4 = wr(s3, 7, 0) in
  wr(s4, 0, 5);

fn fin_eof(s: ints) -> ints =
  let st = rd(s, 0) in
  let saw_cr = rd(s, 8) in
  let s1 = (saw_cr == 1) ? wr(s, 4, 1) : s in
  (st == 0 || st == 4 || st == 5) ? s1 :
  (st == 1 || st == 2) ? wr(s1, 4, 1) :
  fin_kv(s1);

fn on_lf(s: ints) -> ints =
  let st = rd(s, 0) in
  let s1 = wr(s, 8, 0) in
  (st == 0 || st == 4 || st == 5) ? reset_line(s1) :
  (st == 1 || st == 2) ? wr(s1, 4, 1) :
  fin_kv(s1);

fn step_st0(s: ints, b: int) -> ints =
  let ind = rd(s, 1) in
  (b == 35) ? wr(s, 0, 4) :
  (is_ws(b) == 1) ? wr(s, 1, ind + 1) :
  (is_key_ch(b) == 1) ?
    let s1 = wr(s, 100, b) in
    let s2 = wr(s1, 2, 1) in
    wr(s2, 0, 1) :
  wr(s, 4, 1);

fn step_st1(s: ints, b: int) -> ints =
  let kl = rd(s, 2) in
  let ind = rd(s, 1) in
  (b == 58) ?
    ((ind == 0) ? fin_sec_keep(s) : wr(s, 0, 2)) :
  (is_key_ch(b) == 1 && kl < 32) ?
    let s1 = wr(s, 100 + kl, b) in
    wr(s1, 2, kl + 1) :
  wr(s, 4, 1);

fn step_st2(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 4, 1) :
  (is_ws(b) == 1) ? s :
  (b == 34) ?
    let s1 = wr(s, 10, 1) in
    let s2 = wr(s1, 12, 0) in
    wr(s2, 0, 3) :
  let d = is_digit(b) in
  let s1 = wr(s, 200, b) in
  let s2 = wr(s1, 3, 1) in
  let s3 = wr(s2, 14, 1) in
  let s4 = wr(s3, 12, d) in
  let s5 = wr(s4, 11, (d == 1) ? (b - 48) : 0) in
  wr(s5, 0, 3);

fn step_st3(s: ints, b: int) -> ints =
  let vl = rd(s, 3) in
  let q = rd(s, 10) in
  let nv = rd(s, 11) in
  let nok = rd(s, 12) in
  (q == 0 && b == 35) ?
    let s1 = fin_kv(s) in
    wr(s1, 0, 4) :
  (b == 34 && q == 1) ? wr(s, 10, 0) :
  (vl >= 120) ? wr(s, 4, 1) :
  let s1 = wr(s, 200 + vl, b) in
  let s2 = wr(s1, 3, vl + 1) in
  let s3 = (is_ws(b) == 0) ? wr(s2, 14, vl + 1) : s2 in
  let d = is_digit(b) in
  let nok2 = (d == 1 && nok == 1 && nv < 20000000) ? 1 : 0 in
  let nv2 = (nok2 == 1) ? (nv * 10 + (b - 48)) : nv in
  let s4 = wr(s3, 12, (is_ws(b) == 1 && q == 0) ? nok : nok2) in
  wr(s4, 11, (is_ws(b) == 1 && q == 0) ? nv : nv2);

fn step_st5(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 0, 4) :
  (is_ws(b) == 1) ? s :
  wr(s, 4, 1);

fn step_byte(s: ints, i: int, p: int) -> ints =
  let b = rd(s, 500 + i) in
  let err0 = rd(s, 4) in
  let saw_cr = rd(s, 8) in
  (err0 != 0) ? s :
  (is_bad_ctrl(b) == 1) ? wr(s, 4, 1) :
  (saw_cr == 1 && b != 10) ? wr(s, 4, 1) :
  (b == 13) ? wr(s, 8, 1) :
  (b == 10) ? on_lf(s) :
  let st = rd(s, 0) in
  (st == 0) ? step_st0(s, b) :
  (st == 1) ? step_st1(s, b) :
  (st == 2) ? step_st2(s, b) :
  (st == 3) ? step_st3(s, b) :
  (st == 4) ? s :
  step_st5(s, b);

fn init_parse(s: ints) -> ints =
  let s1 = wr(s, 4, 0) in
  let s2 = wr(s1, 5, 0) in
  let s3 = wr(s2, 6, 0) in
  let s4 = wr(s3, 7, 0) in
  let s5 = wr(s4, 8, 0) in
  reset_line(s5);

fn eval_buf(s: ints, n: int, idx: int, expect_ok: int) -> ints =
  let s0 = init_parse(s) in
  let s1 = iterate(step_byte, n, s0, 0) in
  let s2 = fin_eof(s1) in
  let ok = (rd(s2, 4) == 0) ? 1 : 0 in
  wr(s2, 400 + idx, (ok == expect_ok) ? 1 : 0);

fn wb(s: ints, o: int, c0: int) -> ints = wr(s, 500 + o, c0);
fn wb2(s: ints, o: int, a: int, b: int) -> ints = wr(wr(s, 500 + o, a), 501 + o, b);
fn wb4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints =
  wb2(wb2(s, o, a, b), o + 2, c, d);
fn wb8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
  wb4(wb4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Sections
fn p_server(s: ints, o: int) -> ints = wb8(s, o, 115, 101, 114, 118, 101, 114, 58, 10); // 8
fn p_rctl(s: ints, o: int) -> ints = // "remote-control:\n" (16)
  wb8(wb8(s, o, 114, 101, 109, 111, 116, 101, 45, 99), o + 8, 111, 110, 116, 114, 111, 108, 58, 10);
fn p_zone(s: ints, o: int) -> ints = wb2(wb4(s, o, 122, 111, 110, 101), o + 4, 58, 10); // 6
fn p_pat(s: ints, o: int) -> ints = wb(wb8(s, o, 112, 97, 116, 116, 101, 114, 110, 58), o + 8, 10); // 9
fn p_key(s: ints, o: int) -> ints = wb(wb4(s, o, 107, 101, 121, 58), o + 4, 10); // 5
fn p_verify(s: ints, o: int) -> ints = wb8(s, o, 118, 101, 114, 105, 102, 121, 58, 10); // 8

// Keys
fn p_sc2(s: ints, o: int) -> ints = // "  server-count: 2\n" (18)
  wb2(wb8(wb8(s, o, 32, 32, 115, 101, 114, 118, 101, 114), o + 8, 45, 99, 111, 117, 110, 116, 58, 32), o + 16, 50, 10);
fn p_sc0(s: ints, o: int) -> ints = // "  server-count: 0\n" (18)
  wb2(wb8(wb8(s, o, 32, 32, 115, 101, 114, 118, 101, 114), o + 8, 45, 99, 111, 117, 110, 116, 58, 32), o + 16, 48, 10);
fn p_sc999(s: ints, o: int) -> ints = // "  server-count: 999\n" (20)
  wb4(wb8(wb8(s, o, 32, 32, 115, 101, 114, 118, 101, 114), o + 8, 45, 99, 111, 117, 110, 116, 58, 32), o + 16, 57, 57, 57, 10);
fn p_ip(s: ints, o: int) -> ints = // "  ip-address: ::1\n" (18)
  wb2(wb8(wb8(s, o, 32, 32, 105, 112, 45, 97, 100, 100), o + 8, 114, 101, 115, 115, 58, 32, 58, 58), o + 16, 49, 10);
fn p_port53(s: ints, o: int) -> ints = // "  port: 53\n" (11)
  wb2(wb(wb8(s, o, 32, 32, 112, 111, 114, 116, 58, 32), o + 8, 53), o + 9, 51, 10);
fn p_port0(s: ints, o: int) -> ints = // "  port: 0\n" (10)
  wb2(wb8(s, o, 32, 32, 112, 111, 114, 116, 58, 32), o + 8, 48, 10);
fn p_port65536(s: ints, o: int) -> ints = // "  port: 65536\n" (14)
  wb2(wb4(wb8(s, o, 32, 32, 112, 111, 114, 116, 58, 32), o + 8, 54, 53, 53, 51), o + 12, 54, 10);
fn p_ip4_y(s: ints, o: int) -> ints = // "  do-ip4: yes\n" (14)
  wb2(wb4(wb8(s, o, 32, 32, 100, 111, 45, 105, 112, 52), o + 8, 58, 32, 121, 101), o + 12, 115, 10);
fn p_ip4_bad(s: ints, o: int) -> ints = // "  do-ip4: on\n" (13)
  wb(wb4(wb8(s, o, 32, 32, 100, 111, 45, 105, 112, 52), o + 8, 58, 32, 111, 110), o + 12, 10);
fn p_ip6_n(s: ints, o: int) -> ints = // "  do-ip6: no\n" (13)
  wb(wb4(wb8(s, o, 32, 32, 100, 111, 45, 105, 112, 54), o + 8, 58, 32, 110, 111), o + 12, 10);
fn p_hv_y(s: ints, o: int) -> ints = // "  hide-version: yes\n" (20)
  wb4(wb8(wb8(s, o, 32, 32, 104, 105, 100, 101, 45, 118), o + 8, 101, 114, 115, 105, 111, 110, 58, 32), o + 16, 121, 101, 115, 10);
fn p_hv_bad(s: ints, o: int) -> ints = // "  hide-version: 1\n" (18)
  wb2(wb8(wb8(s, o, 32, 32, 104, 105, 100, 101, 45, 118), o + 8, 101, 114, 115, 105, 111, 110, 58, 32), o + 16, 49, 10);
fn p_ident(s: ints, o: int) -> ints = // "  identity: ns1\n" (16)
  wb8(wb8(s, o, 32, 32, 105, 100, 101, 110, 116, 105), o + 8, 116, 121, 58, 32, 110, 115, 49, 10);
fn p_user(s: ints, o: int) -> ints = // "  username: nsd\n" (16)
  wb8(wb8(s, o, 32, 32, 117, 115, 101, 114, 110, 97), o + 8, 109, 101, 58, 32, 110, 115, 100, 10);
fn p_chr(s: ints, o: int) -> ints = // "  chroot: /var\n" (15)
  wb2(wb(wb4(wb8(s, o, 32, 32, 99, 104, 114, 111, 111, 116), o + 8, 58, 32, 47, 118), o + 12, 97), o + 13, 114, 10);
fn p_pid(s: ints, o: int) -> ints = // "  pidfile: /a\n" (14)
  wb2(wb4(wb8(s, o, 32, 32, 112, 105, 100, 102, 105, 108), o + 8, 101, 58, 32, 47), o + 12, 97, 10);
fn p_logf(s: ints, o: int) -> ints = // "  logfile: /l\n" (14)
  wb2(wb4(wb8(s, o, 32, 32, 108, 111, 103, 102, 105, 108), o + 8, 101, 58, 32, 47), o + 12, 108, 10);
fn p_db(s: ints, o: int) -> ints = // "  database: n.db\n" (17)
  wb(wb8(wb8(s, o, 32, 32, 100, 97, 116, 97, 98, 97), o + 8, 115, 101, 58, 32, 110, 46, 100, 98), o + 16, 10);
fn p_zdir(s: ints, o: int) -> ints = // "  zonesdir: /z\n" (15)
  wb2(wb(wb4(wb8(s, o, 32, 32, 122, 111, 110, 101, 115, 100), o + 8, 105, 114, 58, 32), o + 12, 47), o + 13, 122, 10);
fn p_name(s: ints, o: int) -> ints = // "  name: ex.org\n" (15)
  wb2(wb(wb4(wb8(s, o, 32, 32, 110, 97, 109, 101, 58, 32), o + 8, 101, 120, 46, 111), o + 12, 114), o + 13, 103, 10);
fn p_zfile(s: ints, o: int) -> ints = // "  zonefile: a.z\n" (16)
  wb8(wb8(s, o, 32, 32, 122, 111, 110, 101, 102, 105), o + 8, 108, 101, 58, 32, 97, 46, 122, 10);
fn p_xfr(s: ints, o: int) -> ints = // "  provide-xfr: x\n" (17)
  wb(wb8(wb8(s, o, 32, 32, 112, 114, 111, 118, 105, 100), o + 8, 101, 45, 120, 102, 114, 58, 32, 120), o + 16, 10);
fn p_anot(s: ints, o: int) -> ints = // "  allow-notify: y\n" (18)
  wb2(wb8(wb8(s, o, 32, 32, 97, 108, 108, 111, 119, 45), o + 8, 110, 111, 116, 105, 102, 121, 58, 32), o + 16, 121, 10);
fn p_alg_ok(s: ints, o: int) -> ints = // "  algorithm: hmac-sha256\n" (25)
  wb(wb8(wb8(wb8(s, o, 32, 32, 97, 108, 103, 111, 114, 105), o + 8, 116, 104, 109, 58, 32, 104, 109, 97), o + 16, 99, 45, 115, 104, 97, 50, 53, 54), o + 24, 10);
fn p_alg_bad(s: ints, o: int) -> ints = // "  algorithm: rsa\n" (17)
  wb(wb8(wb8(s, o, 32, 32, 97, 108, 103, 111, 114, 105), o + 8, 116, 104, 109, 58, 32, 114, 115, 97), o + 16, 10);
fn p_sec_v(s: ints, o: int) -> ints = // "  secret: abc\n" (14)
  wb2(wb4(wb8(s, o, 32, 32, 115, 101, 99, 114, 101, 116), o + 8, 58, 32, 97, 98), o + 12, 99, 10);
fn p_bogus(s: ints, o: int) -> ints = // "  bogus: 1\n" (11)
  wb2(wb(wb8(s, o, 32, 32, 98, 111, 103, 117, 115, 58), o + 8, 32), o + 9, 49, 10);
fn p_cmt(s: ints, o: int) -> ints = // "# cmt\n" (6)
  wb2(wb4(s, o, 35, 32, 99, 109), o + 4, 116, 10);

fn run_tests(s: ints) -> ints =
  // 0..19 valid
  let s = eval_buf(s, 0, 0, 1) in
  let s = eval_buf(p_cmt(s, 0), 6, 1, 1) in
  let s = eval_buf(p_server(s, 0), 8, 2, 1) in
  let s = eval_buf(p_sc2(p_server(s, 0), 8), 26, 3, 1) in
  let s = eval_buf(p_ip(p_ip(p_server(s, 0), 8), 26), 44, 4, 1) in
  let s = eval_buf(p_port53(p_server(s, 0), 8), 19, 5, 1) in
  let s = eval_buf(p_ip6_n(p_ip4_y(p_server(s, 0), 8), 22), 35, 6, 1) in
  let s = eval_buf(p_hv_y(p_ident(p_server(s, 0), 8), 24), 44, 7, 1) in
  let s = eval_buf(p_chr(p_user(p_server(s, 0), 8), 24), 39, 8, 1) in
  let s = eval_buf(p_logf(p_pid(p_server(s, 0), 8), 22), 36, 9, 1) in
  let s = eval_buf(p_zdir(p_db(p_server(s, 0), 8), 25), 40, 10, 1) in
  let s = eval_buf(p_zfile(p_name(p_zone(s, 0), 6), 21), 37, 11, 1) in
  let s = eval_buf(p_zone(p_zone(s, 0), 6), 12, 12, 1) in
  let s = eval_buf(p_anot(p_xfr(p_xfr(p_zone(s, 0), 6), 23), 40), 58, 13, 1) in
  let s = eval_buf(p_sec_v(p_alg_ok(p_key(s, 0), 5), 30), 44, 14, 1) in
  let s = eval_buf(p_key(p_key(s, 0), 5), 10, 15, 1) in
  let s = eval_buf(p_verify(p_pat(p_rctl(s, 0), 16), 25), 33, 16, 1) in
  // 17: CRLF "server:\r\n"
  let s = eval_buf(wb(wb8(s, 0, 115, 101, 114, 118, 101, 114, 58, 13), 8, 10), 9, 17, 1) in
  // 18: quoted identity "  identity: \"a\"\n"
  let s = eval_buf(wb8(wb8(p_server(s, 0), 8, 32, 32, 105, 100, 101, 110, 116, 105), 16, 116, 121, 58, 32, 34, 97, 34, 10), 24, 18, 1) in
  // 19: trailing comment after port
  let s = eval_buf(wb4(p_port53(p_server(s, 0), 8), 18, 32, 35, 120, 10), 22, 19, 1) in
  // 20..43 invalid
  let s = eval_buf(p_server(p_server(s, 0), 8), 16, 20, 0) in
  let s = eval_buf(p_rctl(p_rctl(s, 0), 16), 32, 21, 0) in
  let s = eval_buf(p_verify(p_verify(s, 0), 8), 16, 22, 0) in
  let s = eval_buf(p_port53(p_port53(p_server(s, 0), 8), 19), 30, 23, 0) in
  let s = eval_buf(p_user(p_user(p_server(s, 0), 8), 24), 40, 24, 0) in
  let s = eval_buf(p_sc0(p_server(s, 0), 8), 26, 25, 0) in
  let s = eval_buf(p_sc999(p_server(s, 0), 8), 28, 26, 0) in
  let s = eval_buf(p_port0(p_server(s, 0), 8), 18, 27, 0) in
  let s = eval_buf(p_port65536(p_server(s, 0), 8), 22, 28, 0) in
  let s = eval_buf(p_ip4_bad(p_server(s, 0), 8), 21, 29, 0) in
  let s = eval_buf(p_hv_bad(p_server(s, 0), 8), 26, 30, 0) in
  let s = eval_buf(p_alg_bad(p_key(s, 0), 5), 22, 31, 0) in
  let s = eval_buf(p_bogus(p_server(s, 0), 8), 19, 32, 0) in
  // 33: unknown section "foo:\n"
  let s = eval_buf(wb(wb4(s, 0, 102, 111, 111, 58), 4, 10), 5, 33, 0) in
  // 34: directive before section
  let s = eval_buf(p_port53(s, 0), 11, 34, 0) in
  // 35: empty value "  user: \n" -> "  username: \n" (13)
  let s = eval_buf(wb(wb4(wb8(p_server(s, 0), 8, 32, 32, 117, 115, 101, 114, 110, 97), 16, 109, 101, 58, 32), 20, 10), 21, 35, 0) in
  // 36: key without colon "  port\n"
  let s = eval_buf(wb(wb2(wb4(p_server(s, 0), 8, 32, 32, 112, 111), 12, 114, 116), 14, 10), 15, 36, 0) in
  // 37: control byte NUL
  let s = eval_buf(wb(p_server(s, 0), 8, 0), 9, 37, 0) in
  // 38: control byte DEL (127)
  let s = eval_buf(wb(p_server(s, 0), 8, 127), 9, 38, 0) in
  // 39: bare CR not followed by LF
  let s = eval_buf(wb2(wb8(s, 0, 115, 101, 114, 118, 101, 114, 58, 13), 8, 32, 10), 10, 39, 0) in
  // 40: trailing junk after section header
  let s = eval_buf(wb2(wb8(s, 0, 115, 101, 114, 118, 101, 114, 58, 120), 8, 10, 10), 9, 40, 0) in
  // 41: duplicate algorithm in key section
  let s = eval_buf(p_alg_ok(p_alg_ok(p_key(s, 0), 5), 30), 55, 41, 0) in
  // 42: comment right after colon "  port:#x\n"
  let s = eval_buf(wb2(wb8(p_server(s, 0), 8, 32, 32, 112, 111, 114, 116, 58, 35), 16, 120, 10), 18, 42, 0) in
  // 43: duplicate name in zone section
  eval_buf(p_name(p_name(p_zone(s, 0), 6), 21), 36, 43, 0);

fn sum_ok(s: ints, i: int, p: int) -> ints =
  let cur = rd(s, 1) in
  let v = rd(s, 400 + i) in
  wr(s, 1, cur + v);

fn main(s: ints) -> ints =
  let s1 = run_tests(s) in
  let s2 = wr(s1, 1, 0) in
  let s3 = iterate(sum_ok, 44, s2, 0) in
  let pass = rd(s3, 1) in
  let fail = 44 - pass in
  let s4 = wr(s3, 0, 1314079811) in // 0x4e534443 "NSDC"
  let s5 = wr(s4, 1, pass) in
  let s6 = wr(s5, 2, fail) in
  let s7 = wr(s6, 3, 44) in
  let s8 = wr(s7, 4, (fail == 0) ? 1 : 0) in
  wr(s8, 5, pass);
