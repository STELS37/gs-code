// maradns_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 MaraDNS mararc configuration validator.
// Flat iterate, strict linear s:ints, zero libc, zero heap.

fn rd(s: ints, i: int) -> int = ints_get(s, i, 0);
fn wr(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_ws(c: int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c: int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_bad_ctrl(c: int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_ch(c: int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn eq2(s: ints, b: int, c0: int, c1: int) -> int =
  (rd(s, b) == c0 && rd(s, b+1) == c1) ? 1 : 0;
fn eq3(s: ints, b: int, c0: int, c1: int, c2: int) -> int =
  (eq2(s, b, c0, c1) == 1 && rd(s, b+2) == c2) ? 1 : 0;
fn eq4(s: ints, b: int, c0: int, c1: int, c2: int, c3: int) -> int =
  (eq3(s, b, c0, c1, c2) == 1 && rd(s, b+3) == c3) ? 1 : 0;
fn eq5(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int) -> int =
  (eq4(s, b, c0, c1, c2, c3) == 1 && rd(s, b+4) == c4) ? 1 : 0;
fn eq6(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int) -> int =
  (eq5(s, b, c0, c1, c2, c3, c4) == 1 && rd(s, b+5) == c5) ? 1 : 0;
fn eq8(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int) -> int =
  (eq6(s, b, c0, c1, c2, c3, c4, c5) == 1 && eq2(s, b+6, c6, c7) == 1) ? 1 : 0;
fn eq9(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int) -> int =
  (eq8(s, b, c0, c1, c2, c3, c4, c5, c6, c7) == 1 && rd(s, b+8) == c8) ? 1 : 0;
fn eq10(s: ints, b: int, c0: int, c1: int, c2: int, c3: int, c4: int, c5: int, c6: int, c7: int, c8: int, c9: int) -> int =
  (eq9(s, b, c0, c1, c2, c3, c4, c5, c6, c7, c8) == 1 && rd(s, b+9) == c9) ? 1 : 0;

// 12 allowlisted mararc keys at s[200..], length kl
fn match_key(s: ints, kl: int) -> int =
  // 1: ipv4_bind_addresses (19)
  (kl == 19 && eq10(s, 200, 105, 112, 118, 52, 95, 98, 105, 110, 100, 95) == 1 &&
               eq9(s, 210, 97, 100, 100, 114, 101, 115, 115, 101, 115) == 1) ? 1 :
  // 2: chroot_dir (10)
  (kl == 10 && eq10(s, 200, 99, 104, 114, 111, 111, 116, 95, 100, 105, 114) == 1) ? 2 :
  // 3: maradns_uid (11)
  (kl == 11 && eq8(s, 200, 109, 97, 114, 97, 100, 110, 115, 95) == 1 && eq3(s, 208, 117, 105, 100) == 1) ? 3 :
  // 4: maradns_gid (11)
  (kl == 11 && eq8(s, 200, 109, 97, 114, 97, 100, 110, 115, 95) == 1 && eq3(s, 208, 103, 105, 100) == 1) ? 4 :
  // 5: csv2 (4)
  (kl == 4 && eq4(s, 200, 99, 115, 118, 50) == 1) ? 5 :
  // 6: recursive_acl (13)
  (kl == 13 && eq10(s, 200, 114, 101, 99, 117, 114, 115, 105, 118, 101, 95) == 1 && eq3(s, 210, 97, 99, 108) == 1) ? 6 :
  // 7: upstream_servers (16)
  (kl == 16 && eq9(s, 200, 117, 112, 115, 116, 114, 101, 97, 109, 95) == 1 && eq6(s, 209, 115, 101, 114, 118, 101, 114) == 1 && rd(s, 215) == 115) ? 7 :
  // 8: max_ar_chain (12)
  (kl == 12 && eq4(s, 200, 109, 97, 120, 95) == 1 && eq8(s, 204, 97, 114, 95, 99, 104, 97, 105, 110) == 1) ? 8 :
  // 9: max_total (9)
  (kl == 9 && eq9(s, 200, 109, 97, 120, 95, 116, 111, 116, 97, 108) == 1) ? 9 :
  // 10: verbose_level (13)
  (kl == 13 && eq8(s, 200, 118, 101, 114, 98, 111, 115, 101, 95) == 1 && eq5(s, 208, 108, 101, 118, 101, 108) == 1) ? 10 :
  // 11: hide_disclaimer (15)
  (kl == 15 && eq5(s, 200, 104, 105, 100, 101, 95) == 1 && eq10(s, 205, 100, 105, 115, 99, 108, 97, 105, 109, 101, 114) == 1) ? 11 :
  // 12: random_seed_file (16)
  (kl == 16 && eq6(s, 200, 114, 97, 110, 100, 111, 109) == 1 && eq10(s, 206, 95, 115, 101, 101, 100, 95, 102, 105, 108, 101) == 1) ? 12 :
  0;

// Parse unsigned int up to 5 digits at s[300..], return -1 if invalid
fn parse_uint(s: ints, vl: int) -> int =
  let d0 = rd(s, 300) in
  let d1 = rd(s, 301) in
  let d2 = rd(s, 302) in
  let d3 = rd(s, 303) in
  let d4 = rd(s, 304) in
  (vl == 1 && is_digit(d0) == 1) ? (d0 - 48) :
  (vl == 2 && is_digit(d0) == 1 && is_digit(d1) == 1 && d0 > 48) ?
    ((d0 - 48) * 10 + (d1 - 48)) :
  (vl == 3 && is_digit(d0) == 1 && is_digit(d1) == 1 && is_digit(d2) == 1 && d0 > 48) ?
    ((d0 - 48) * 100 + (d1 - 48) * 10 + (d2 - 48)) :
  (vl == 4 && is_digit(d0) == 1 && is_digit(d1) == 1 && is_digit(d2) == 1 && is_digit(d3) == 1 && d0 > 48) ?
    ((d0 - 48) * 1000 + (d1 - 48) * 100 + (d2 - 48) * 10 + (d3 - 48)) :
  (vl == 5 && is_digit(d0) == 1 && is_digit(d1) == 1 && is_digit(d2) == 1 && is_digit(d3) == 1 && is_digit(d4) == 1 && d0 > 48) ?
    ((d0 - 48) * 10000 + (d1 - 48) * 1000 + (d2 - 48) * 100 + (d3 - 48) * 10 + (d4 - 48)) :
  -1;

// YES|NO or "YES"|"NO"
fn is_hide_disc(s: ints, vl: int) -> int =
  (vl == 3 && eq3(s, 300, 89, 69, 83) == 1) ? 1 :
  (vl == 2 && eq2(s, 300, 78, 79) == 1) ? 1 :
  (vl == 5 && eq5(s, 300, 34, 89, 69, 83, 34) == 1) ? 1 :
  (vl == 4 && eq4(s, 300, 34, 78, 79, 34) == 1) ? 1 :
  0;

fn valid_val(s: ints, kid: int, vl: int) -> int =
  let n = parse_uint(s, vl) in
  (vl <= 0) ? 0 :
  (kid == 3 || kid == 4) ? ((n >= 1 && n <= 65535) ? 1 : 0) :
  (kid == 8) ? ((n >= 1 && n <= 100) ? 1 : 0) :
  (kid == 9) ? ((n >= 1 && n <= 1000) ? 1 : 0) :
  (kid == 10) ? ((n >= 0 && n <= 5) ? 1 : 0) :
  (kid == 11) ? is_hide_disc(s, vl) :
  1;

fn key_bit(kid: int) -> int =
  (kid == 1) ? 1 :
  (kid == 2) ? 2 :
  (kid == 3) ? 4 :
  (kid == 4) ? 8 :
  (kid == 5) ? 16 :
  (kid == 6) ? 32 :
  (kid == 7) ? 64 :
  (kid == 8) ? 128 :
  (kid == 9) ? 256 :
  (kid == 10) ? 512 :
  (kid == 11) ? 1024 :
  (kid == 12) ? 2048 :
  0;

fn fail(s: ints, code: int) -> ints = wr(s, 100, code);

fn reset_line(s: ints) -> ints =
  let s1 = wr(s, 101, 0) in
  let s2 = wr(s1, 103, 0) in
  let s3 = wr(s2, 104, 0) in
  let s4 = wr(s3, 107, 0) in
  wr(s4, 108, 0);

fn fin_directive(s: ints) -> ints =
  let kl = rd(s, 103) in
  let vl = rd(s, 107) in
  let kid = match_key(s, kl) in
  let mask = rd(s, 105) in
  let bit = key_bit(kid) in
  let dcnt = rd(s, 106) in
  (kid == 0) ? fail(s, 2) :
  (bit > 0 && ((mask / bit) - ((mask / (bit * 2)) * 2)) == 1) ? fail(s, 3) :
  (valid_val(s, kid, vl) == 0) ? fail(s, 4) :
  (let s1 = wr(s, 105, mask + bit) in
   let s2 = wr(s1, 106, dcnt + 1) in
   reset_line(s2));

fn fin_line(s: ints) -> ints =
  let st = rd(s, 101) in
  (st == 0 || st == 1) ? reset_line(s) :
  (st == 5) ? fin_directive(s) :
  fail(s, 5);

// 100:err 101:st(0=lead,1=cmt,2=key,3=post_key_ws,4=pre_val_ws,5=val)
// 103:key_len 104:val_len 105:dup_mask 106:dir_cnt 107:val_trim_len 108:saw_cr
fn step_char(s: ints, c: int) -> ints =
  let err = rd(s, 100) in
  let st = rd(s, 101) in
  let kl = rd(s, 103) in
  let vl = rd(s, 104) in
  let cr = rd(s, 108) in
  (err != 0) ? s :
  (is_bad_ctrl(c) == 1) ? fail(s, 1) :
  (cr == 1) ? ((c == 10) ? fin_line(s) : fail(s, 6)) :
  (c == 13) ? wr(s, 108, 1) :
  (c == 10) ? fin_line(s) :
  (st == 1) ? s :
  (st == 0) ? (
    (is_ws(c) == 1) ? s :
    (c == 35) ? wr(s, 101, 1) :
    (is_key_ch(c) == 1) ? (
      let s1 = wr(s, 200, c) in
      let s2 = wr(s1, 103, 1) in
      wr(s2, 101, 2)
    ) : fail(s, 7)
  ) :
  (st == 2) ? (
    (c == 61) ? wr(s, 101, 4) :
    (is_ws(c) == 1) ? wr(s, 101, 3) :
    (is_key_ch(c) == 1 && kl < 63) ? (
      let s1 = wr(s, 200 + kl, c) in
      wr(s1, 103, kl + 1)
    ) : fail(s, 8)
  ) :
  (st == 3) ? (
    (is_ws(c) == 1) ? s :
    (c == 61) ? wr(s, 101, 4) :
    fail(s, 9)
  ) :
  (st == 4) ? (
    (is_ws(c) == 1) ? s :
    (let s1 = wr(s, 300, c) in
     let s2 = wr(s1, 104, 1) in
     let s3 = wr(s2, 107, 1) in
     wr(s3, 101, 5))
  ) :
  (st == 5) ? (
    (vl >= 127) ? fail(s, 10) :
    (let s1 = wr(s, 300 + vl, c) in
     let s2 = wr(s1, 104, vl + 1) in
     (is_ws(c) == 1) ? s2 : wr(s2, 107, vl + 1))
  ) : fail(s, 11);

fn step_byte(s: ints, i: int, u: int) -> ints =
  let c = rd(s, 1000 + i) in
  step_char(s, c);

fn init_val(s: ints) -> ints =
  let s1 = wr(s, 100, 0) in
  let s2 = wr(s1, 101, 0) in
  let s3 = wr(s2, 103, 0) in
  let s4 = wr(s3, 104, 0) in
  let s5 = wr(s4, 105, 0) in
  let s6 = wr(s5, 106, 0) in
  let s7 = wr(s6, 107, 0) in
  wr(s7, 108, 0);

fn run_tc(s: ints, tid: int, len: int, exp_ok: int) -> ints =
  let s0 = init_val(s) in
  let s1 = iterate(step_byte, len, s0, 0) in
  let err0 = rd(s1, 100) in
  let cr0 = rd(s1, 108) in
  let s2 = (err0 == 0 && cr0 == 1) ? fail(s1, 6) : ((err0 == 0) ? fin_line(s1) : s1) in
  let ok = (rd(s2, 100) == 0) ? 1 : 0 in
  let pass = (ok == exp_ok) ? 1 : 0 in
  wr(s2, 16 + tid, pass);

// Byte writers into s[1000+o..]
fn w1(s: ints, o: int, a: int) -> ints = wr(s, 1000 + o, a);
fn w2(s: ints, o: int, a: int, b: int) -> ints = w1(w1(s, o, a), o+1, b);
fn w4(s: ints, o: int, a: int, b: int, c: int, d: int) -> ints = w2(w2(s, o, a, b), o+2, c, d);
fn w8(s: ints, o: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int, h: int) -> ints =
  w4(w4(s, o, a, b, c, d), o+4, e, f, g, h);

fn peq(s: ints, o: int) -> ints = w2(w1(s, o, 32), o+1, 61, 32); // " = " (3)

// Key writers
fn pk_csv2(s: ints, o: int) -> ints = w4(s, o, 99, 115, 118, 50); // 4
fn pk_mtot(s: ints, o: int) -> ints = w1(w8(s, o, 109, 97, 120, 95, 116, 111, 116, 97), o+8, 108); // 9
fn pk_chroot(s: ints, o: int) -> ints = w2(w8(s, o, 99, 104, 114, 111, 111, 116, 95, 100), o+8, 105, 114); // 10
fn pk_uid(s: ints, o: int) -> ints = w1(w2(w8(s, o, 109, 97, 114, 97, 100, 110, 115, 95), o+8, 117, 105), o+10, 100); // 11
fn pk_gid(s: ints, o: int) -> ints = w1(w2(w8(s, o, 109, 97, 114, 97, 100, 110, 115, 95), o+8, 103, 105), o+10, 100); // 11
fn pk_marc(s: ints, o: int) -> ints = w4(w8(s, o, 109, 97, 120, 95, 97, 114, 95, 99), o+8, 104, 97, 105, 110); // 12
fn pk_racl(s: ints, o: int) -> ints = w1(w4(w8(s, o, 114, 101, 99, 117, 114, 115, 105, 118), o+8, 101, 95, 97, 99), o+12, 108); // 13
fn pk_vlev(s: ints, o: int) -> ints = w1(w4(w8(s, o, 118, 101, 114, 98, 111, 115, 101, 95), o+8, 108, 101, 118, 101), o+12, 108); // 13
fn pk_hd(s: ints, o: int) -> ints = w1(w2(w4(w8(s, o, 104, 105, 100, 101, 95, 100, 105, 115), o+8, 99, 108, 97, 105), o+12, 109, 101), o+14, 114); // 15
fn pk_up(s: ints, o: int) -> ints = w8(w8(s, o, 117, 112, 115, 116, 114, 101, 97, 109), o+8, 95, 115, 101, 114, 118, 101, 114, 115); // 16
fn pk_rsf(s: ints, o: int) -> ints = w8(w8(s, o, 114, 97, 110, 100, 111, 109, 95, 115), o+8, 101, 101, 100, 95, 102, 105, 108, 101); // 16
fn pk_ip4(s: ints, o: int) -> ints = w1(w2(w8(w8(s, o, 105, 112, 118, 52, 95, 98, 105, 110), o+8, 100, 95, 97, 100, 100, 114, 101, 115), o+16, 115, 101), o+18, 115); // 19

// Batch 1: T0..T14 (valid basics & keys)
fn run_b1(s: ints) -> ints =
  // T0: empty config
  let s0 = run_tc(s, 0, 0, 1) in
  // T1: blank lines LF
  let s1 = run_tc(w4(s0, 0, 32, 9, 10, 10), 1, 4, 1) in
  // T2: # comment
  let s2 = run_tc(w4(s1, 0, 35, 32, 111, 107), 2, 4, 1) in
  // T3: # comment CRLF
  let s3 = run_tc(w2(w4(s2, 0, 35, 97, 98, 32), 4, 13, 10), 3, 6, 1) in
  // T4: ipv4_bind_addresses = "127.0.0.1"
  let s4 = run_tc(w1(w4(peq(pk_ip4(s3, 0), 19), 22, 34, 49, 50, 55), 26, 34), 4, 27, 1) in
  // T5: chroot_dir = "/etc"
  let s5 = run_tc(w2(w4(peq(pk_chroot(s4, 0), 10), 13, 34, 47, 101, 116), 17, 99, 34), 5, 19, 1) in
  // T6: maradns_uid = 99
  let s6 = run_tc(w2(peq(pk_uid(s5, 0), 11), 14, 57, 57), 6, 16, 1) in
  // T7: maradns_uid = 65535
  let s7 = run_tc(w1(w4(peq(pk_uid(s6, 0), 11), 14, 54, 53, 53, 51), 18, 53), 7, 19, 1) in
  // T8: maradns_gid = 1
  let s8 = run_tc(w1(peq(pk_gid(s7, 0), 11), 14, 49), 8, 15, 1) in
  // T9: csv2 = {}
  let s9 = run_tc(w2(peq(pk_csv2(s8, 0), 4), 7, 123, 125), 9, 9, 1) in
  // T10: recursive_acl = "127.0.0.1"
  let s10 = run_tc(w1(peq(pk_racl(s9, 0), 13), 16, 120), 10, 17, 1) in
  // T11: upstream_servers = {}
  let s11 = run_tc(w2(peq(pk_up(s10, 0), 16), 19, 123, 125), 11, 21, 1) in
  // T12: max_ar_chain = 1
  let s12 = run_tc(w1(peq(pk_marc(s11, 0), 12), 15, 49), 12, 16, 1) in
  // T13: max_ar_chain = 100
  let s13 = run_tc(w1(w2(peq(pk_marc(s12, 0), 12), 15, 49, 48), 17, 48), 13, 18, 1) in
  // T14: max_total = 1000
  run_tc(w4(peq(pk_mtot(s13, 0), 9), 12, 49, 48, 48, 48), 14, 16, 1);

// Batch 2: T15..T28 (valid verbose_level, hide_disclaimer, random_seed_file, ws/CRLF)
fn run_b2(s: ints) -> ints =
  // T15: verbose_level = 0
  let s0 = run_tc(w1(peq(pk_vlev(s, 0), 13), 16, 48), 15, 17, 1) in
  // T16: verbose_level = 3
  let s1 = run_tc(w1(peq(pk_vlev(s0, 0), 13), 16, 51), 16, 17, 1) in
  // T17: verbose_level = 5
  let s2 = run_tc(w1(peq(pk_vlev(s1, 0), 13), 16, 53), 17, 17, 1) in
  // T18: hide_disclaimer = YES
  let s3 = run_tc(w1(w2(peq(pk_hd(s2, 0), 15), 18, 89, 69), 20, 83), 18, 21, 1) in
  // T19: hide_disclaimer = NO
  let s4 = run_tc(w2(peq(pk_hd(s3, 0), 15), 18, 78, 79), 19, 20, 1) in
  // T20: hide_disclaimer = "YES"
  let s5 = run_tc(w1(w4(peq(pk_hd(s4, 0), 15), 18, 34, 89, 69, 83), 22, 34), 20, 23, 1) in
  // T21: hide_disclaimer = "NO"
  let s6 = run_tc(w4(peq(pk_hd(s5, 0), 15), 18, 34, 78, 79, 34), 21, 22, 1) in
  // T22: random_seed_file = "/dev/urandom"
  let s7 = run_tc(w4(peq(pk_rsf(s6, 0), 16), 19, 47, 100, 101, 118), 22, 23, 1) in
  // T23: no spaces around = ("csv2=a")
  let s8 = run_tc(w2(pk_csv2(s7, 0), 4, 61, 97), 23, 6, 1) in
  // T24: trailing spaces trimmed + CRLF
  let s9 = run_tc(w4(w2(peq(pk_csv2(s8, 0), 4), 7, 123, 125), 9, 32, 32, 13, 10), 24, 13, 1) in
  // T25: multi-line csv2 + verbose_level
  let sa = w1(w1(peq(pk_csv2(s9, 0), 4), 7, 120), 8, 10) in
  let s10 = run_tc(w1(peq(pk_vlev(sa, 9), 22), 25, 50), 25, 26, 1) in
  // T26: max_total = 1
  let s11 = run_tc(w1(peq(pk_mtot(s10, 0), 9), 12, 49), 26, 13, 1) in
  // T27: maradns_gid = 65535
  let s12 = run_tc(w1(w4(peq(pk_gid(s11, 0), 11), 14, 54, 53, 53, 51), 18, 53), 27, 19, 1) in
  // T28: leading whitespace before comment
  run_tc(w4(s12, 0, 32, 9, 35, 120), 28, 4, 1);

// Batch 3: T29..T43 (rejections)
fn run_b3(s: ints) -> ints =
  // T29: unknown key "foo = bar"
  let s0 = run_tc(w8(s, 0, 102, 111, 111, 32, 61, 32, 98, 97), 29, 8, 0) in
  // T30: duplicate csv2
  let sa = w2(w1(peq(pk_csv2(s0, 0), 4), 7, 120), 8, 10, 99) in
  let s1 = run_tc(w2(peq(pk_csv2(sa, 9), 13), 16, 121, 10), 30, 18, 0) in
  // T31: duplicate maradns_uid
  let sb = w2(w1(peq(pk_uid(s1, 0), 11), 14, 57), 15, 10, 109) in
  let s2 = run_tc(w1(peq(pk_uid(sb, 16), 27), 30, 57), 31, 31, 0) in
  // T32: duplicate max_total
  let sc = w2(peq(pk_mtot(s2, 0), 9), 12, 49, 10) in
  let s3 = run_tc(w1(peq(pk_mtot(sc, 14), 23), 26, 50), 32, 27, 0) in
  // T33: maradns_uid = 0 -> FAIL
  let s4 = run_tc(w1(peq(pk_uid(s3, 0), 11), 14, 48), 33, 15, 0) in
  // T34: maradns_uid = 65536 -> FAIL
  let s5 = run_tc(w1(w4(peq(pk_uid(s4, 0), 11), 14, 54, 53, 53, 51), 18, 54), 34, 19, 0) in
  // T35: maradns_gid = 0 -> FAIL
  let s6 = run_tc(w1(peq(pk_gid(s5, 0), 11), 14, 48), 35, 15, 0) in
  // T36: max_ar_chain = 101 -> FAIL
  let s7 = run_tc(w1(w2(peq(pk_marc(s6, 0), 12), 15, 49, 48), 17, 49), 36, 18, 0) in
  // T37: max_total = 1001 -> FAIL
  let s8 = run_tc(w4(peq(pk_mtot(s7, 0), 9), 12, 49, 48, 48, 49), 37, 16, 0) in
  // T38: verbose_level = 6 -> FAIL
  let s9 = run_tc(w1(peq(pk_vlev(s8, 0), 13), 16, 54), 38, 17, 0) in
  // T39: hide_disclaimer = MAYBE -> FAIL
  let s10 = run_tc(w4(peq(pk_hd(s9, 0), 15), 18, 77, 65, 89, 66), 39, 22, 0) in
  // T40: bare CR -> FAIL
  let s11 = run_tc(w4(s10, 0, 35, 97, 13, 98), 40, 4, 0) in
  // T41: control byte NUL -> FAIL
  let s12 = run_tc(w4(s11, 0, 35, 97, 0, 98), 41, 4, 0) in
  // T42: empty value "csv2 = " -> FAIL
  let s13 = run_tc(peq(pk_csv2(s12, 0), 4), 42, 7, 0) in
  // T43: missing '=' "csv2" -> FAIL
  run_tc(pk_csv2(s13, 0), 43, 4, 0);

fn sum_pass(s: ints, i: int, u: int) -> ints =
  let p = rd(s, 16 + i) in
  let v5 = rd(s, 5) in
  wr(s, 5, v5 + p);

fn main(a: ints) -> ints =
  let s1 = run_b1(a) in
  let s2 = run_b2(s1) in
  let s3 = run_b3(s2) in
  let s4 = wr(s3, 5, 0) in
  let s5 = iterate(sum_pass, 44, s4, 0) in
  let pass_cnt = rd(s5, 5) in
  let fail_cnt = 44 - pass_cnt in
  let all_ok = (pass_cnt == 44 && fail_cnt == 0) ? 1 : 0 in
  // MAGIC = 0x4d415241 = 1296126529 ("MARA")
  let s6 = wr(s5, 0, 1296126529) in
  let s7 = wr(s6, 1, pass_cnt) in
  let s8 = wr(s7, 2, fail_cnt) in
  let s9 = wr(s8, 3, 44) in
  wr(s9, 4, all_ok);
