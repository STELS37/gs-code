// pdns_recursor_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 PowerDNS Recursor recursor.conf validator.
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

// 16 allowlisted keys on s[100..], length kl
fn match_key(s: ints, kl: int) -> int =
  // 1: local-address (13)
  (kl == 13 && eq10(s, 100, 108, 111, 99, 97, 108, 45, 97, 100, 100, 114) == 1 && eq3(s, 110, 101, 115, 115) == 1) ? 1 :
  // 2: local-port (10)
  (kl == 10 && eq10(s, 100, 108, 111, 99, 97, 108, 45, 112, 111, 114, 116) == 1) ? 2 :
  // 3: allow-from (10)
  (kl == 10 && eq10(s, 100, 97, 108, 108, 111, 119, 45, 102, 114, 111, 109) == 1) ? 3 :
  // 4: forward-zones (13)
  (kl == 13 && eq10(s, 100, 102, 111, 114, 119, 97, 114, 100, 45, 122, 111) == 1 && eq3(s, 110, 110, 101, 115) == 1) ? 4 :
  // 5: forward-zones-file (18)
  (kl == 18 && eq10(s, 100, 102, 111, 114, 119, 97, 114, 100, 45, 122, 111) == 1 && eq8(s, 110, 110, 101, 115, 45, 102, 105, 108, 101) == 1) ? 5 :
  // 6: threads (7)
  (kl == 7 && eq7(s, 100, 116, 104, 114, 101, 97, 100, 115) == 1) ? 6 :
  // 7: max-cache-entries (17)
  (kl == 17 && eq10(s, 100, 109, 97, 120, 45, 99, 97, 99, 104, 101, 45) == 1 && eq7(s, 110, 101, 110, 116, 114, 105, 101, 115) == 1) ? 7 :
  // 8: max-cache-ttl (13)
  (kl == 13 && eq10(s, 100, 109, 97, 120, 45, 99, 97, 99, 104, 101, 45) == 1 && eq3(s, 110, 116, 116, 108) == 1) ? 8 :
  // 9: max-negative-ttl (16)
  (kl == 16 && eq10(s, 100, 109, 97, 120, 45, 110, 101, 103, 97, 116, 105) == 1 && eq6(s, 110, 118, 101, 45, 116, 116, 108) == 1) ? 9 :
  // 10: dnssec (6)
  (kl == 6 && eq6(s, 100, 100, 110, 115, 115, 101, 99) == 1) ? 10 :
  // 11: webserver (9)
  (kl == 9 && eq9(s, 100, 119, 101, 98, 115, 101, 114, 118, 101, 114) == 1) ? 11 :
  // 12: webserver-port (14)
  (kl == 14 && eq10(s, 100, 119, 101, 98, 115, 101, 114, 118, 101, 114, 45) == 1 && eq4(s, 110, 112, 111, 114, 116) == 1) ? 12 :
  // 13: api-key (7)
  (kl == 7 && eq7(s, 100, 97, 112, 105, 45, 107, 101, 121) == 1) ? 13 :
  // 14: setuid (6)
  (kl == 6 && eq6(s, 100, 115, 101, 116, 117, 105, 100) == 1) ? 14 :
  // 15: setgid (6)
  (kl == 6 && eq6(s, 100, 115, 101, 116, 103, 105, 100) == 1) ? 15 :
  // 16: loglevel (8)
  (kl == 8 && eq8(s, 100, 108, 111, 103, 108, 101, 118, 101, 108) == 1) ? 16 : 0;

fn key_bit(kid: int) -> int =
  (kid == 1) ? 1 : (kid == 2) ? 2 : (kid == 3) ? 4 : (kid == 4) ? 8 :
  (kid == 5) ? 16 : (kid == 6) ? 32 : (kid == 7) ? 64 : (kid == 8) ? 128 :
  (kid == 9) ? 256 : (kid == 10) ? 512 : (kid == 11) ? 1024 : (kid == 12) ? 2048 :
  (kid == 13) ? 4096 : (kid == 14) ? 8192 : (kid == 15) ? 16384 : (kid == 16) ? 32768 : 0;

fn is_yes_no(s: ints, vl: int) -> int =
  ((vl == 3 && eq3(s, 200, 121, 101, 115) == 1) ||
   (vl == 2 && eq2(s, 200, 110, 111) == 1)) ? 1 : 0;

fn is_dnssec(s: ints, vl: int) -> int =
  ((vl == 3 && eq3(s, 200, 111, 102, 102) == 1) ||
   (vl == 7 && eq7(s, 200, 112, 114, 111, 99, 101, 115, 115) == 1) ||
   (vl == 8 && eq8(s, 200, 108, 111, 103, 45, 102, 97, 105, 108) == 1) ||
   (vl == 8 && eq8(s, 200, 118, 97, 108, 105, 100, 97, 116, 101) == 1) ||
   (vl == 19 && eq10(s, 200, 112, 114, 111, 99, 101, 115, 115, 45, 110, 111) == 1 && eq9(s, 210, 45, 118, 97, 108, 105, 100, 97, 116, 101) == 1)) ? 1 : 0;

fn val_ok(s: ints, kid: int, vl: int, nv: int, nok: int) -> int =
  (vl <= 0) ? 0 :
  (kid == 2 || kid == 12) ? ((nok == 1 && nv >= 1 && nv <= 65535) ? 1 : 0) :
  (kid == 6) ? ((nok == 1 && nv >= 1 && nv <= 256) ? 1 : 0) :
  (kid == 7) ? ((nok == 1 && nv >= 1 && nv <= 10000000) ? 1 : 0) :
  (kid == 8) ? ((nok == 1 && nv >= 0 && nv <= 604800) ? 1 : 0) :
  (kid == 9) ? ((nok == 1 && nv >= 0 && nv <= 86400) ? 1 : 0) :
  (kid == 10) ? is_dnssec(s, vl) :
  (kid == 11) ? is_yes_no(s, vl) :
  (kid == 16) ? ((nok == 1 && nv >= 0 && nv <= 9) ? 1 : 0) : 1;

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 0, 0) in
  let s2 = wr(s1, 2, 0) in
  let s3 = wr(s2, 3, 0) in
  let s4 = wr(s3, 11, 0) in
  let s5 = wr(s4, 12, 1) in
  wr(s5, 14, 0);

fn fin_kv(s: ints) -> ints =
  let kl = rd(s, 2) in
  let vl = rd(s, 14) in
  let nv = rd(s, 11) in
  let nok = rd(s, 12) in
  let kid = match_key(s, kl) in
  let bit = key_bit(kid) in
  let kseen = rd(s, 7) in
  let bad = (kid == 0 || (kseen & bit) != 0 || val_ok(s, kid, vl, nv, nok) == 0) ? 1 : 0 in
  let err0 = rd(s, 4) in
  let s1 = wr(s, 4, (bad == 1) ? 1 : err0) in
  let s2 = wr(s1, 7, (bad == 0) ? (kseen | bit) : kseen) in
  reset_line(s2);

fn fin_eof(s: ints) -> ints =
  let st = rd(s, 0) in
  let saw_cr = rd(s, 8) in
  let s1 = (saw_cr == 1) ? wr(s, 4, 1) : s in
  (st == 0 || st == 4) ? s1 :
  (st == 1 || st == 2 || st == 5) ? wr(s1, 4, 1) :
  fin_kv(s1);

fn on_lf(s: ints) -> ints =
  let st = rd(s, 0) in
  let s1 = wr(s, 8, 0) in
  (st == 0 || st == 4) ? reset_line(s1) :
  (st == 1 || st == 2 || st == 5) ? wr(s1, 4, 1) :
  fin_kv(s1);

fn step_st0(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 0, 4) :
  (is_ws(b) == 1) ? s :
  (is_key_ch(b) == 1) ?
    let s1 = wr(s, 100, b) in
    let s2 = wr(s1, 2, 1) in
    wr(s2, 0, 1) :
  wr(s, 4, 1);

fn step_st1(s: ints, b: int) -> ints =
  let kl = rd(s, 2) in
  (b == 61) ? wr(s, 0, 2) :
  (is_ws(b) == 1) ? wr(s, 0, 5) :
  (is_key_ch(b) == 1 && kl < 32) ?
    let s1 = wr(s, 100 + kl, b) in
    wr(s1, 2, kl + 1) :
  wr(s, 4, 1);

fn step_st5(s: ints, b: int) -> ints =
  (b == 61) ? wr(s, 0, 2) :
  (is_ws(b) == 1) ? s :
  wr(s, 4, 1);

fn step_st2(s: ints, b: int) -> ints =
  (b == 35) ? wr(s, 4, 1) :
  (is_ws(b) == 1) ? s :
  let d = is_digit(b) in
  let s1 = wr(s, 200, b) in
  let s2 = wr(s1, 3, 1) in
  let s3 = wr(s2, 14, 1) in
  let s4 = wr(s3, 12, d) in
  let s5 = wr(s4, 11, (d == 1) ? (b - 48) : 0) in
  wr(s5, 0, 3);

fn step_st3(s: ints, b: int) -> ints =
  let vl = rd(s, 3) in
  let nv = rd(s, 11) in
  let nok = rd(s, 12) in
  (b == 35) ?
    let s1 = fin_kv(s) in
    wr(s1, 0, 4) :
  (vl >= 120) ? wr(s, 4, 1) :
  let s1 = wr(s, 200 + vl, b) in
  let s2 = wr(s1, 3, vl + 1) in
  let s3 = (is_ws(b) == 0) ? wr(s2, 14, vl + 1) : s2 in
  let d = is_digit(b) in
  let nok2 = (d == 1 && nok == 1 && nv < 20000000) ? 1 : 0 in
  let nv2 = (nok2 == 1) ? (nv * 10 + (b - 48)) : nv in
  let s4 = wr(s3, 12, (is_ws(b) == 1) ? nok : nok2) in
  wr(s4, 11, (is_ws(b) == 1) ? nv : nv2);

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
  let s2 = wr(s1, 7, 0) in
  let s3 = wr(s2, 8, 0) in
  reset_line(s3);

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

// Helpers
fn p_laddr(s: ints, o: int) -> ints = // "local-address=::1\n" (18)
  wb2(wb8(wb8(s, o, 108, 111, 99, 97, 108, 45, 97, 100), o + 8, 100, 114, 101, 115, 115, 61, 58, 58), o + 16, 49, 10);
fn p_lport53(s: ints, o: int) -> ints = // "local-port=53\n" (14)
  wb2(wb4(wb8(s, o, 108, 111, 99, 97, 108, 45, 112, 111), o + 8, 114, 116, 61, 53), o + 12, 51, 10);
fn p_lport0(s: ints, o: int) -> ints = // "local-port=0\n" (13)
  wb(wb4(wb8(s, o, 108, 111, 99, 97, 108, 45, 112, 111), o + 8, 114, 116, 61, 48), o + 12, 10);
fn p_lport65536(s: ints, o: int) -> ints = // "local-port=65536\n" (17)
  wb(wb8(wb8(s, o, 108, 111, 99, 97, 108, 45, 112, 111), o + 8, 114, 116, 61, 54, 53, 53, 51, 54), o + 16, 10);
fn p_af(s: ints, o: int) -> ints = // "allow-from=10.0.0.0/8\n" (22)
  wb2(wb4(wb8(wb8(s, o, 97, 108, 108, 111, 119, 45, 102, 114), o + 8, 111, 109, 61, 49, 48, 46, 48, 46), o + 16, 48, 46, 48, 47), o + 20, 56, 10);
fn p_fz(s: ints, o: int) -> ints = // "forward-zones=a=1.1.1.1\n" (24)
  wb8(wb8(wb8(s, o, 102, 111, 114, 119, 97, 114, 100, 45), o + 8, 122, 111, 110, 101, 115, 61, 97, 61), o + 16, 49, 46, 49, 46, 49, 46, 49, 10);
fn p_fzf(s: ints, o: int) -> ints = // "forward-zones-file=/f\n" (22)
  wb2(wb4(wb8(wb8(s, o, 102, 111, 114, 119, 97, 114, 100, 45), o + 8, 122, 111, 110, 101, 115, 45, 102, 105), o + 16, 108, 101, 61, 47), o + 20, 102, 10);
fn p_thr4(s: ints, o: int) -> ints = // "threads=4\n" (10)
  wb2(wb8(s, o, 116, 104, 114, 101, 97, 100, 115, 61), o + 8, 52, 10);
fn p_thr0(s: ints, o: int) -> ints = // "threads=0\n" (10)
  wb2(wb8(s, o, 116, 104, 114, 101, 97, 100, 115, 61), o + 8, 48, 10);
fn p_thr999(s: ints, o: int) -> ints = // "threads=999\n" (12)
  wb4(wb8(s, o, 116, 104, 114, 101, 97, 100, 115, 61), o + 8, 57, 57, 57, 10);
fn p_mce_ok(s: ints, o: int) -> ints = // "max-cache-entries=100\n" (22)
  wb2(wb4(wb8(wb8(s, o, 109, 97, 120, 45, 99, 97, 99, 104), o + 8, 101, 45, 101, 110, 116, 114, 105, 101), o + 16, 115, 61, 49, 48), o + 20, 48, 10);
fn p_mce_0(s: ints, o: int) -> ints = // "max-cache-entries=0\n" (20)
  wb4(wb8(wb8(s, o, 109, 97, 120, 45, 99, 97, 99, 104), o + 8, 101, 45, 101, 110, 116, 114, 105, 101), o + 16, 115, 61, 48, 10);
fn p_mct_ok(s: ints, o: int) -> ints = // "max-cache-ttl=3600\n" (19)
  wb2(wb(wb8(wb8(s, o, 109, 97, 120, 45, 99, 97, 99, 104), o + 8, 101, 45, 116, 116, 108, 61, 51, 54), o + 16, 48), o + 17, 48, 10);
fn p_mct_hi(s: ints, o: int) -> ints = // "max-cache-ttl=604801\n" (21)
  wb(wb4(wb8(wb8(s, o, 109, 97, 120, 45, 99, 97, 99, 104), o + 8, 101, 45, 116, 116, 108, 61, 54, 48), o + 16, 52, 56, 48, 49), o + 20, 10);
fn p_mnt_ok(s: ints, o: int) -> ints = // "max-negative-ttl=300\n" (21)
  wb(wb4(wb8(wb8(s, o, 109, 97, 120, 45, 110, 101, 103, 97), o + 8, 116, 105, 118, 101, 45, 116, 116, 108), o + 16, 61, 51, 48, 48), o + 20, 10);
fn p_mnt_hi(s: ints, o: int) -> ints = // "max-negative-ttl=86401\n" (23)
  wb2(wb(wb4(wb8(wb8(s, o, 109, 97, 120, 45, 110, 101, 103, 97), o + 8, 116, 105, 118, 101, 45, 116, 116, 108), o + 16, 61, 56, 54, 52), o + 20, 48), o + 21, 49, 10);
fn p_ds_val(s: ints, o: int) -> ints = // "dnssec=validate\n" (16)
  wb8(wb8(s, o, 100, 110, 115, 115, 101, 99, 61, 118), o + 8, 97, 108, 105, 100, 97, 116, 101, 10);
fn p_ds_off(s: ints, o: int) -> ints = // "dnssec=off\n" (11)
  wb2(wb(wb8(s, o, 100, 110, 115, 115, 101, 99, 61, 111), o + 8, 102), o + 9, 102, 10);
fn p_ds_bad(s: ints, o: int) -> ints = // "dnssec=yes\n" (11)
  wb2(wb(wb8(s, o, 100, 110, 115, 115, 101, 99, 61, 121), o + 8, 101), o + 9, 115, 10);
fn p_ws_y(s: ints, o: int) -> ints = // "webserver=yes\n" (14)
  wb2(wb4(wb8(s, o, 119, 101, 98, 115, 101, 114, 118, 101), o + 8, 114, 61, 121, 101), o + 12, 115, 10);
fn p_ws_bad(s: ints, o: int) -> ints = // "webserver=on\n" (13)
  wb(wb4(wb8(s, o, 119, 101, 98, 115, 101, 114, 118, 101), o + 8, 114, 61, 111, 110), o + 12, 10);
fn p_wsp_ok(s: ints, o: int) -> ints = // "webserver-port=8082\n" (20)
  wb4(wb8(wb8(s, o, 119, 101, 98, 115, 101, 114, 118, 101), o + 8, 114, 45, 112, 111, 114, 116, 61, 56), o + 16, 48, 56, 50, 10);
fn p_wsp_0(s: ints, o: int) -> ints = // "webserver-port=0\n" (17)
  wb(wb8(wb8(s, o, 119, 101, 98, 115, 101, 114, 118, 101), o + 8, 114, 45, 112, 111, 114, 116, 61, 48), o + 16, 10);
fn p_wsp_hi(s: ints, o: int) -> ints = // "webserver-port=70000\n" (21)
  wb(wb4(wb8(wb8(s, o, 119, 101, 98, 115, 101, 114, 118, 101), o + 8, 114, 45, 112, 111, 114, 116, 61, 55), o + 16, 48, 48, 48, 48), o + 20, 10);
fn p_apikey(s: ints, o: int) -> ints = // "api-key=k1\n" (11)
  wb2(wb(wb8(s, o, 97, 112, 105, 45, 107, 101, 121, 61), o + 8, 107), o + 9, 49, 10);
fn p_uid(s: ints, o: int) -> ints = // "setuid=pdns\n" (12)
  wb4(wb8(s, o, 115, 101, 116, 117, 105, 100, 61, 112), o + 8, 100, 110, 115, 10);
fn p_gid(s: ints, o: int) -> ints = // "setgid=pdns\n" (12)
  wb4(wb8(s, o, 115, 101, 116, 103, 105, 100, 61, 112), o + 8, 100, 110, 115, 10);
fn p_ll4(s: ints, o: int) -> ints = // "loglevel=4\n" (11)
  wb2(wb(wb8(s, o, 108, 111, 103, 108, 101, 118, 101, 108), o + 8, 61), o + 9, 52, 10);
fn p_ll10(s: ints, o: int) -> ints = // "loglevel=10\n" (12)
  wb4(wb8(s, o, 108, 111, 103, 108, 101, 118, 101, 108), o + 8, 61, 49, 48, 10);
fn p_ll_bad(s: ints, o: int) -> ints = // "loglevel=hi\n" (12)
  wb4(wb8(s, o, 108, 111, 103, 108, 101, 118, 101, 108), o + 8, 61, 104, 105, 10);
fn p_unk(s: ints, o: int) -> ints = // "unknown=1\n" (10)
  wb2(wb8(s, o, 117, 110, 107, 110, 111, 119, 110, 61), o + 8, 49, 10);
fn p_cmt(s: ints, o: int) -> ints = // "# cmt\n" (6)
  wb2(wb4(s, o, 35, 32, 99, 109), o + 4, 116, 10);

fn run_tests(s: ints) -> ints =
  // 0..19 valid
  let s = eval_buf(s, 0, 0, 1) in
  let s = eval_buf(p_cmt(s, 0), 6, 1, 1) in
  let s = eval_buf(p_laddr(s, 0), 18, 2, 1) in
  let s = eval_buf(p_lport53(s, 0), 14, 3, 1) in
  let s = eval_buf(p_af(s, 0), 22, 4, 1) in
  let s = eval_buf(p_fz(s, 0), 24, 5, 1) in
  let s = eval_buf(p_fzf(s, 0), 22, 6, 1) in
  let s = eval_buf(p_thr4(s, 0), 10, 7, 1) in
  let s = eval_buf(p_mce_ok(s, 0), 22, 8, 1) in
  let s = eval_buf(p_mct_ok(s, 0), 19, 9, 1) in
  let s = eval_buf(p_mnt_ok(s, 0), 21, 10, 1) in
  let s = eval_buf(p_ds_val(s, 0), 16, 11, 1) in
  let s = eval_buf(p_ds_off(s, 0), 11, 12, 1) in
  let s = eval_buf(p_wsp_ok(p_ws_y(s, 0), 14), 34, 13, 1) in
  let s = eval_buf(p_apikey(s, 0), 11, 14, 1) in
  let s = eval_buf(p_gid(p_uid(s, 0), 12), 24, 15, 1) in
  let s = eval_buf(p_ll4(s, 0), 11, 16, 1) in
  // 17: CRLF "dnssec=off\r\n" (12)
  let s = eval_buf(wb4(wb8(s, 0, 100, 110, 115, 115, 101, 99, 61, 111), 8, 102, 102, 13, 10), 12, 17, 1) in
  // 18: spaces around '=' "threads = 4\n" (12)
  let s = eval_buf(wb4(wb8(s, 0, 116, 104, 114, 101, 97, 100, 115, 32), 8, 61, 32, 52, 10), 12, 18, 1) in
  // 19: trailing comment "threads=4 # ok\n" (15)
  let s = eval_buf(wb2(wb(wb4(wb8(s, 0, 116, 104, 114, 101, 97, 100, 115, 61), 8, 52, 32, 35, 32), 12, 111), 13, 107, 10), 15, 19, 1) in
  // 20..43 invalid
  let s = eval_buf(p_lport0(s, 0), 13, 20, 0) in
  let s = eval_buf(p_lport65536(s, 0), 17, 21, 0) in
  let s = eval_buf(p_thr0(s, 0), 10, 22, 0) in
  let s = eval_buf(p_thr999(s, 0), 12, 23, 0) in
  let s = eval_buf(p_mce_0(s, 0), 20, 24, 0) in
  let s = eval_buf(p_mct_hi(s, 0), 21, 25, 0) in
  let s = eval_buf(p_mnt_hi(s, 0), 23, 26, 0) in
  let s = eval_buf(p_ds_bad(s, 0), 11, 27, 0) in
  let s = eval_buf(p_ws_bad(s, 0), 13, 28, 0) in
  let s = eval_buf(p_wsp_0(s, 0), 17, 29, 0) in
  let s = eval_buf(p_wsp_hi(s, 0), 21, 30, 0) in
  let s = eval_buf(p_ll10(s, 0), 12, 31, 0) in
  let s = eval_buf(p_ll_bad(s, 0), 12, 32, 0) in
  let s = eval_buf(p_unk(s, 0), 10, 33, 0) in
  // 34: duplicate threads
  let s = eval_buf(p_thr4(p_thr4(s, 0), 10), 20, 34, 0) in
  // 35: duplicate local-port
  let s = eval_buf(p_lport53(p_lport53(s, 0), 14), 28, 35, 0) in
  // 36: duplicate dnssec
  let s = eval_buf(p_ds_off(p_ds_val(s, 0), 16), 27, 36, 0) in
  // 37: duplicate api-key
  let s = eval_buf(p_apikey(p_apikey(s, 0), 11), 22, 37, 0) in
  // 38: empty value "threads=\n" (9)
  let s = eval_buf(wb(wb8(s, 0, 116, 104, 114, 101, 97, 100, 115, 61), 8, 10), 9, 38, 0) in
  // 39: missing '=' "threads\n" (8)
  let s = eval_buf(wb8(s, 0, 116, 104, 114, 101, 97, 100, 115, 10), 8, 39, 0) in
  // 40: control byte NUL
  let s = eval_buf(wb(p_thr4(s, 0), 10, 0), 11, 40, 0) in
  // 41: control byte DEL (127)
  let s = eval_buf(wb(p_thr4(s, 0), 10, 127), 11, 41, 0) in
  // 42: bare CR not followed by LF
  let s = eval_buf(wb4(wb8(s, 0, 100, 110, 115, 115, 101, 99, 61, 111), 8, 102, 102, 13, 32), 12, 42, 0) in
  // 43: comment right after '=' "dnssec=#x\n" (10)
  eval_buf(wb2(wb8(s, 0, 100, 110, 115, 115, 101, 99, 61, 35), 8, 120, 10), 10, 43, 0);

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
  let s4 = wr(s3, 0, 1346654787) in // 0x50445243 "PDRC"
  let s5 = wr(s4, 1, pass) in
  let s6 = wr(s5, 2, fail) in
  let s7 = wr(s6, 3, 44) in
  let s8 = wr(s7, 4, (fail == 0) ? 1 : 0) in
  wr(s8, 5, pass);
