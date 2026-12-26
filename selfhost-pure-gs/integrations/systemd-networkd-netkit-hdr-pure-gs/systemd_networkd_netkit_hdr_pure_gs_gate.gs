fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_eol(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int = (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_name_ch(c:int) -> int = (is_alnum(c) == 1 || c == 95 || c == 46 || c == 45) ? 1 : 0;
fn is_mac_ch(c:int) -> int = (is_hex(c) == 1 || c == 58) ? 1 : 0;
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn is_ctl(c:int) -> int = ((c >= 0 && c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;
fn has_bit(mask:int, b:int) -> int = ((mask / b) % 2) == 1 ? 1 : 0;

fn bit_of(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 2 :
  k == 2 ? 4 :
  k == 3 ? 8 :
  k == 4 ? 16 :
  k == 5 ? 32 :
  k == 6 ? 64 :
  k == 7 ? 128 :
  k == 8 ? 256 : 0;

fn fail(s:ints, code:int) -> ints =
  let s1 = wr(s, 8000, 8) in
  wr(s1, 8001, code);

fn sec_id(len:int, h:int) -> int =
  (len == 6 && h == 182390104) ? 1 :
  (len == 4 && h == 2483586) ? 2 :
  (len == 6 && h == 182427705) ? 3 : 0;

fn key_id(sec:int, len:int, h:int) -> int =
  sec == 1 ? (
    (len == 4 && h == 2420395) ? 0 :
    (len == 4 && h == 2338740) ? 1 :
    (len == 8 && h == 254586237) ? 2 :
    (len == 11 && h == 480193500) ? 3 : -1
  ) :
  sec == 2 ? (
    (len == 4 && h == 2420395) ? 8 :
    (len == 10 && h == 238430149) ? 4 : -1
  ) :
  sec == 3 ? (
    (len == 4 && h == 2403779) ? 5 :
    (len == 6 && h == 248680786) ? 6 :
    (len == 10 && h == 253939028) ? 7 : -1
  ) : -1;

fn is_mode_val(len:int, h:int) -> int =
  (len == 2 && (h == 3398 || h == 3399)) ? 1 : 0;

fn is_pol_val(len:int, h:int) -> int =
  (len == 7 && h == 396595909) ? 1 :
  (len == 9 && h == 259157311) ? 1 : 0;

fn is_val_ch_ok(k:int, c:int) -> int =
  k == 0 ? is_name_ch(c) :
  k == 1 ? is_alpha(c) :
  k == 2 ? is_digit(c) :
  k == 3 ? is_print(c) :
  k == 4 ? is_mac_ch(c) :
  k == 5 ? is_alnum(c) :
  k == 6 ? is_alpha(c) :
  k == 7 ? is_alpha(c) :
  k == 8 ? is_name_ch(c) : 0;

fn check_val_ok(k:int, len:int, h:int, num:int, bad:int) -> int =
  (len <= 0 || bad > 0) ? 0 :
  k == 0 ? (len <= 15 ? 1 : 0) :
  k == 1 ? ((len == 6 && h == 24818713) ? 1 : 0) :
  k == 2 ? ((num >= 68 && num <= 65535) ? 1 : 0) :
  k == 3 ? 1 :
  k == 4 ? (len == 17 ? 1 : 0) :
  k == 5 ? is_mode_val(len, h) :
  k == 6 ? is_pol_val(len, h) :
  k == 7 ? is_pol_val(len, h) :
  k == 8 ? (len <= 15 ? 1 : 0) : 0;

fn reset_tok(s:ints) -> ints =
  let s1 = wr(s, 8006, 0) in
  let s2 = wr(s1, 8007, 0) in
  let s3 = wr(s2, 8008, 0) in
  let s4 = wr(s3, 8009, 0) in
  wr(s4, 8012, 0);

fn commit_val(s:ints) -> ints =
  let k = rd(s, 8005) in
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let num = rd(s, 8008) in
  let bad = rd(s, 8009) in
  let ok = check_val_ok(k, len, h, num, bad) in
  ok == 0 ? fail(s, 20 + k) :
  let s1 = k == 0 ? wr(s, 8010, 1) : s in
  let s2 = k == 1 ? wr(s1, 8011, 1) : s1 in
  let s3 = wr(s2, 8000, 0) in
  let s4 = wr(s3, 8005, -1) in
  reset_tok(s4);

fn finish_sec(s:ints) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let sid = sec_id(len, h) in
  sid == 0 ? fail(s, 4) :
  let seen = rd(s, 8003) in
  let sb = sid == 1 ? 2 : (sid == 2 ? 4 : 8) in
  has_bit(seen, sb) == 1 ? fail(s, 5) :
  let s1 = wr(s, 8002, sid) in
  let s2 = wr(s1, 8003, seen + sb) in
  let s3 = wr(s2, 8000, 3) in
  reset_tok(s3);

fn finish_key(s:ints) -> ints =
  let sec = rd(s, 8002) in
  sec == 0 ? fail(s, 6) :
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let kid = key_id(sec, len, h) in
  kid < 0 ? fail(s, 7) :
  let kmask = rd(s, 8004) in
  let kb = bit_of(kid) in
  has_bit(kmask, kb) == 1 ? fail(s, 8) :
  let s1 = wr(s, 8004, kmask + kb) in
  let s2 = wr(s1, 8005, kid) in
  let s3 = wr(s2, 8000, 6) in
  reset_tok(s3);

fn tok_add(s:ints, c:int, bad_inc:int) -> ints =
  let len = rd(s, 8006) in
  let h = rd(s, 8007) in
  let num = rd(s, 8008) in
  let bad = rd(s, 8009) in
  let nnum = is_digit(c) == 1 ? (num > 1000000 ? 1000001 : num * 10 + (c - 48)) : num in
  let s1 = wr(s, 8006, len + 1) in
  let s2 = wr(s1, 8007, h_step(h, c)) in
  let s3 = wr(s2, 8008, nnum) in
  wr(s3, 8009, bad + bad_inc);

fn step_bol(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? s :
  is_sp(c) == 1 ? s :
  (c == 35 || c == 59) ? wr(s, 8000, 1) :
  c == 91 ? (
    let s1 = wr(s, 8000, 2) in
    reset_tok(s1)
  ) :
  is_alpha(c) == 1 ? (
    let s1 = wr(s, 8000, 4) in
    let s2 = reset_tok(s1) in
    tok_add(s2, c, 0)
  ) : fail(s, 2);

fn step_cmt(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? wr(s, 8000, 0) : s;

fn step_sec(s:ints, c:int) -> ints =
  c == 93 ? finish_sec(s) :
  is_alnum(c) == 1 ? tok_add(s, c, 0) : fail(s, 3);

fn step_sec_after(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? wr(s, 8000, 0) :
  is_sp(c) == 1 ? s : fail(s, 9);

fn step_key(s:ints, c:int) -> ints =
  c == 61 ? finish_key(s) :
  is_sp(c) == 1 ? wr(s, 8000, 5) :
  is_alnum(c) == 1 ? tok_add(s, c, 0) : fail(s, 10);

fn step_key_after(s:ints, c:int) -> ints =
  c == 61 ? finish_key(s) :
  is_sp(c) == 1 ? s : fail(s, 11);

fn step_val(s:ints, c:int) -> ints =
  let started = rd(s, 8012) in
  let k = rd(s, 8005) in
  is_eol(c) == 1 ? commit_val(s) :
  (started == 0 && is_sp(c) == 1) ? s :
  (started == 1 && is_sp(c) == 1 && k != 3) ? wr(s, 8000, 7) :
  let bad_inc = is_val_ch_ok(k, c) == 1 ? 0 : 1 in
  let s1 = wr(s, 8012, 1) in
  tok_add(s1, c, bad_inc);

fn step_val_after(s:ints, c:int) -> ints =
  is_eol(c) == 1 ? commit_val(s) :
  is_sp(c) == 1 ? s : fail(s, 12);

fn parse_byte(s:ints, i:int, n:int) -> ints =
  i >= n ? s :
  let m = rd(s, 8000) in
  m == 8 ? s :
  let c = rd(s, i) in
  is_ctl(c) == 1 ? fail(s, 1) :
  m == 0 ? step_bol(s, c) :
  m == 1 ? step_cmt(s, c) :
  m == 2 ? step_sec(s, c) :
  m == 3 ? step_sec_after(s, c) :
  m == 4 ? step_key(s, c) :
  m == 5 ? step_key_after(s, c) :
  m == 6 ? step_val(s, c) :
  m == 7 ? step_val_after(s, c) : s;

fn eof_m6(s:ints) -> ints = commit_val(s);
fn eof_m2(s:ints) -> ints = fail(s, 13);
fn eof_m4(s:ints) -> ints = fail(s, 14);
fn eof_m5(s:ints) -> ints = fail(s, 15);

fn parse_eof(s:ints) -> ints =
  let m = rd(s, 8000) in
  m == 8 ? s :
  m == 2 ? eof_m2(s) :
  m == 4 ? eof_m4(s) :
  m == 5 ? eof_m5(s) :
  m == 6 ? eof_m6(s) :
  m == 7 ? eof_m6(s) : s;

fn check_req(s:ints) -> ints =
  let err = rd(s, 8001) in
  err != 0 ? s :
  let seen = rd(s, 8003) in
  has_bit(seen, 2) == 0 ? fail(s, 40) :
  rd(s, 8010) == 0 ? fail(s, 42) :
  rd(s, 8011) == 0 ? fail(s, 43) : s;

fn run_parse(s:ints) -> ints =
  let n = rd(s, 8013) in
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8005, -1) in
  let s7 = wr(s6, 8010, 0) in
  let s8 = wr(s7, 8011, 0) in
  let s9 = reset_tok(s8) in
  let s10 = iterate(parse_byte, n, s9, n) in
  let s11 = parse_eof(s10) in
  check_req(s11);

fn bp(s:ints, c:int) -> ints =
  let p = rd(s, 8013) in
  let s1 = wr(s, p, c) in
  wr(s1, 8013, p + 1);

fn bp_reset(s:ints) -> ints = wr(s, 8013, 0);
fn bp_nl(s:ints) -> ints = bp(s, 10);
fn bp_crlf(s:ints) -> ints = let s1 = bp(s, 13) in bp(s1, 10);
fn bp_eq(s:ints) -> ints = bp(s, 61);
fn bp_d(s:ints, d:int) -> ints = bp(s, 48 + d);

fn bp_sec_nd(s:ints) -> ints =
  let s1 = bp(s, 91) in let s2 = bp(s1, 78) in let s3 = bp(s2, 101) in let s4 = bp(s3, 116) in
  let s5 = bp(s4, 68) in let s6 = bp(s5, 101) in let s7 = bp(s6, 118) in let s8 = bp(s7, 93) in bp_nl(s8);

fn bp_sec_peer(s:ints) -> ints =
  let s1 = bp(s, 91) in let s2 = bp(s1, 80) in let s3 = bp(s2, 101) in let s4 = bp(s3, 101) in
  let s5 = bp(s4, 114) in let s6 = bp(s5, 93) in bp_nl(s6);

fn bp_sec_nk(s:ints) -> ints =
  let s1 = bp(s, 91) in let s2 = bp(s1, 78) in let s3 = bp(s2, 101) in let s4 = bp(s3, 116) in
  let s5 = bp(s4, 107) in let s6 = bp(s5, 105) in let s7 = bp(s6, 116) in let s8 = bp(s7, 93) in bp_nl(s8);

fn bp_sec_bad(s:ints) -> ints =
  let s1 = bp(s, 91) in let s2 = bp(s1, 70) in let s3 = bp(s2, 111) in let s4 = bp(s3, 111) in
  let s5 = bp(s4, 93) in bp_nl(s5);

fn bp_k_name(s:ints) -> ints =
  let s1 = bp(s, 78) in let s2 = bp(s1, 97) in let s3 = bp(s2, 109) in let s4 = bp(s3, 101) in bp_eq(s4);
fn bp_k_kind(s:ints) -> ints =
  let s1 = bp(s, 75) in let s2 = bp(s1, 105) in let s3 = bp(s2, 110) in let s4 = bp(s3, 100) in bp_eq(s4);
fn bp_k_mtu(s:ints) -> ints =
  let s1 = bp(s, 77) in let s2 = bp(s1, 84) in let s3 = bp(s2, 85) in let s4 = bp(s3, 66) in
  let s5 = bp(s4, 121) in let s6 = bp(s5, 116) in let s7 = bp(s6, 101) in let s8 = bp(s7, 115) in bp_eq(s8);
fn bp_k_desc(s:ints) -> ints =
  let s1 = bp(s, 68) in let s2 = bp(s1, 101) in let s3 = bp(s2, 115) in let s4 = bp(s3, 99) in
  let s5 = bp(s4, 114) in let s6 = bp(s5, 105) in let s7 = bp(s6, 112) in let s8 = bp(s7, 116) in
  let s9 = bp(s8, 105) in let s10 = bp(s9, 111) in let s11 = bp(s10, 110) in bp_eq(s11);
fn bp_k_mac(s:ints) -> ints =
  let s1 = bp(s, 77) in let s2 = bp(s1, 65) in let s3 = bp(s2, 67) in let s4 = bp(s3, 65) in
  let s5 = bp(s4, 100) in let s6 = bp(s5, 100) in let s7 = bp(s6, 114) in let s8 = bp(s7, 101) in
  let s9 = bp(s8, 115) in let s10 = bp(s9, 115) in bp_eq(s10);
fn bp_k_mode(s:ints) -> ints =
  let s1 = bp(s, 77) in let s2 = bp(s1, 111) in let s3 = bp(s2, 100) in let s4 = bp(s3, 101) in bp_eq(s4);
fn bp_k_pol(s:ints) -> ints =
  let s1 = bp(s, 80) in let s2 = bp(s1, 111) in let s3 = bp(s2, 108) in let s4 = bp(s3, 105) in
  let s5 = bp(s4, 99) in let s6 = bp(s5, 121) in bp_eq(s6);
fn bp_k_ppol(s:ints) -> ints =
  let s1 = bp(s, 80) in let s2 = bp(s1, 101) in let s3 = bp(s2, 101) in let s4 = bp(s3, 114) in
  let s5 = bp(s4, 80) in let s6 = bp(s5, 111) in let s7 = bp(s6, 108) in let s8 = bp(s7, 105) in
  let s9 = bp(s8, 99) in let s10 = bp(s9, 121) in bp_eq(s10);

fn bp_v_n0(s:ints) -> ints =
  let s1 = bp(s, 110) in let s2 = bp(s1, 107) in let s3 = bp(s2, 48) in bp_nl(s3);
fn bp_v_n1(s:ints) -> ints =
  let s1 = bp(s, 110) in let s2 = bp(s1, 107) in let s3 = bp(s2, 49) in bp_nl(s3);
fn bp_v_netkit(s:ints) -> ints =
  let s1 = bp(s, 110) in let s2 = bp(s1, 101) in let s3 = bp(s2, 116) in let s4 = bp(s3, 107) in
  let s5 = bp(s4, 105) in let s6 = bp(s5, 116) in bp_nl(s6);
fn bp_v_l2(s:ints) -> ints =
  let s1 = bp(s, 108) in let s2 = bp(s1, 50) in bp_nl(s2);
fn bp_v_l3(s:ints) -> ints =
  let s1 = bp(s, 108) in let s2 = bp(s1, 51) in bp_nl(s2);
fn bp_v_fwd(s:ints) -> ints =
  let s1 = bp(s, 102) in let s2 = bp(s1, 111) in let s3 = bp(s2, 114) in let s4 = bp(s3, 119) in
  let s5 = bp(s4, 97) in let s6 = bp(s5, 114) in let s7 = bp(s6, 100) in bp_nl(s7);
fn bp_v_bh(s:ints) -> ints =
  let s1 = bp(s, 98) in let s2 = bp(s1, 108) in let s3 = bp(s2, 97) in let s4 = bp(s3, 99) in
  let s5 = bp(s4, 107) in let s6 = bp(s5, 104) in let s7 = bp(s6, 111) in let s8 = bp(s7, 108) in
  let s9 = bp(s8, 101) in bp_nl(s9);
fn bp_v_mac(s:ints) -> ints =
  let s1 = bp(s, 48) in let s2 = bp(s1, 50) in let s3 = bp(s2, 58) in let s4 = bp(s3, 49) in
  let s5 = bp(s4, 49) in let s6 = bp(s5, 58) in let s7 = bp(s6, 50) in let s8 = bp(s7, 50) in
  let s9 = bp(s8, 58) in let s10 = bp(s9, 51) in let s11 = bp(s10, 51) in let s12 = bp(s11, 58) in
  let s13 = bp(s12, 52) in let s14 = bp(s13, 52) in let s15 = bp(s14, 58) in let s16 = bp(s15, 53) in
  let s17 = bp(s16, 53) in bp_nl(s17);
fn bp_v_mac_bad(s:ints) -> ints =
  let s1 = bp(s, 48) in let s2 = bp(s1, 50) in let s3 = bp(s2, 58) in let s4 = bp(s3, 49) in
  let s5 = bp(s4, 49) in bp_nl(s5);

fn bp_base_nd(s:ints) -> ints =
  let s1 = bp_reset(s) in
  let s2 = bp_sec_nd(s1) in
  let s3 = bp_k_name(s2) in
  let s4 = bp_v_n0(s3) in
  let s5 = bp_k_kind(s4) in
  bp_v_netkit(s5);

fn t0(s:ints) -> ints = bp_base_nd(s);
fn t1(s:ints) -> ints = bp_nl(bp_d(bp_d(bp_d(bp_d(bp_k_mtu(bp_base_nd(s)), 1), 5), 0), 0));
fn t2(s:ints) -> ints = bp_nl(bp_d(bp_d(bp_k_mtu(bp_base_nd(s)), 6), 8));
fn t3(s:ints) -> ints = bp_nl(bp_d(bp_d(bp_d(bp_d(bp_d(bp_k_mtu(bp_base_nd(s)), 6), 5), 5), 3), 5));
fn t4(s:ints) -> ints = bp_nl(bp(bp(bp(bp(bp_k_desc(bp_base_nd(s)), 98), 112), 102), 32));
fn t5(s:ints) -> ints = bp_sec_peer(bp_base_nd(s));
fn t6(s:ints) -> ints = bp_v_n1(bp_k_name(bp_sec_peer(bp_base_nd(s))));
fn t7(s:ints) -> ints = bp_v_mac(bp_k_mac(bp_sec_peer(bp_base_nd(s))));
fn t8(s:ints) -> ints = bp_v_mac(bp_k_mac(bp_v_n1(bp_k_name(bp_sec_peer(bp_base_nd(s))))));
fn t9(s:ints) -> ints = bp_sec_nk(bp_base_nd(s));
fn t10(s:ints) -> ints = bp_v_l2(bp_k_mode(bp_sec_nk(bp_base_nd(s))));
fn t11(s:ints) -> ints = bp_v_l3(bp_k_mode(bp_sec_nk(bp_base_nd(s))));
fn t12(s:ints) -> ints = bp_v_fwd(bp_k_pol(bp_sec_nk(bp_base_nd(s))));
fn t13(s:ints) -> ints = bp_v_bh(bp_k_pol(bp_sec_nk(bp_base_nd(s))));
fn t14(s:ints) -> ints = bp_v_fwd(bp_k_ppol(bp_sec_nk(bp_base_nd(s))));
fn t15(s:ints) -> ints = bp_v_bh(bp_k_ppol(bp_sec_nk(bp_base_nd(s))));
fn t16(s:ints) -> ints = bp_v_bh(bp_k_ppol(bp_v_fwd(bp_k_pol(bp_v_l3(bp_k_mode(bp_sec_nk(bp_base_nd(s))))))));
fn t17(s:ints) -> ints = bp_v_l2(bp_k_mode(bp_sec_nk(bp_v_n1(bp_k_name(bp_sec_peer(bp_base_nd(s)))))));
fn t18(s:ints) -> ints = bp_crlf(bp(bp(bp_k_mode(bp_sec_nk(bp_base_nd(s))), 108), 51));
fn t19(s:ints) -> ints = bp_nl(bp(bp(bp_base_nd(s), 35), 99));
fn t20(s:ints) -> ints = bp_nl(bp(bp(bp_base_nd(s), 59), 99));
fn t21(s:ints) -> ints = bp(bp(bp_k_mode(bp_sec_nk(bp_base_nd(s))), 108), 50);
fn t22(s:ints) -> ints = bp_v_fwd(bp_k_pol(bp_sec_nk(bp_v_mac(bp_k_mac(bp_sec_peer(bp_base_nd(s)))))));
fn t23(s:ints) -> ints = bp_v_l3(bp_k_mode(bp_sec_nk(bp_nl(bp_d(bp_d(bp_d(bp_d(bp_k_mtu(bp_base_nd(s)), 9), 0), 0), 0)))));
fn t24(s:ints) -> ints = bp_v_bh(bp_k_pol(bp_v_l2(bp_k_mode(bp_sec_nk(bp_base_nd(s))))));
fn t25(s:ints) -> ints = bp_v_fwd(bp_k_ppol(bp_v_l3(bp_k_mode(bp_sec_nk(bp_base_nd(s))))));
fn t26(s:ints) -> ints = bp_v_n1(bp_k_name(bp_sec_peer(bp_v_fwd(bp_k_pol(bp_sec_nk(bp_base_nd(s)))))));

fn t27(s:ints) -> ints = bp_nl(bp_d(bp_d(bp_k_mtu(bp_base_nd(s)), 6), 7));
fn t28(s:ints) -> ints = bp_nl(bp_d(bp_d(bp_d(bp_d(bp_d(bp_k_mtu(bp_base_nd(s)), 6), 5), 5), 3), 6));
fn t29(s:ints) -> ints = bp_v_mac_bad(bp_k_mac(bp_sec_peer(bp_base_nd(s))));
fn t30(s:ints) -> ints = bp_nl(bp(bp(bp_k_mode(bp_sec_nk(bp_base_nd(s))), 108), 52));
fn t31(s:ints) -> ints = bp_nl(bp(bp(bp(bp_k_pol(bp_sec_nk(bp_base_nd(s))), 98), 97), 100));
fn t32(s:ints) -> ints = bp_nl(bp(bp(bp(bp_k_ppol(bp_sec_nk(bp_base_nd(s))), 98), 97), 100));
fn t33(s:ints) -> ints = bp_nl(bp(bp(bp(bp_k_kind(bp_v_n0(bp_k_name(bp_sec_nd(bp_reset(s))))), 116), 117), 110));
fn t34(s:ints) -> ints = bp_sec_nd(bp_base_nd(s));
fn t35(s:ints) -> ints = bp_sec_peer(bp_sec_peer(bp_base_nd(s)));
fn t36(s:ints) -> ints = bp_sec_nk(bp_sec_nk(bp_base_nd(s)));
fn t37(s:ints) -> ints = bp_v_n0(bp_k_name(bp_base_nd(s)));
fn t38(s:ints) -> ints = bp_v_n1(bp_k_name(bp_v_n1(bp_k_name(bp_sec_peer(bp_base_nd(s))))));
fn t39(s:ints) -> ints = bp_sec_bad(bp_base_nd(s));
fn t40(s:ints) -> ints = bp_v_n0(bp_k_name(bp_sec_nd(bp_reset(s))));
fn t41(s:ints) -> ints = bp_v_netkit(bp_k_kind(bp_sec_nd(bp_reset(s))));
fn t42(s:ints) -> ints = bp(bp_base_nd(s), 7);
fn t43(s:ints) -> ints = bp_reset(s);

fn load_test(s:ints, t:int) -> ints =
  t == 0 ? t0(s) :
  t == 1 ? t1(s) :
  t == 2 ? t2(s) :
  t == 3 ? t3(s) :
  t == 4 ? t4(s) :
  t == 5 ? t5(s) :
  t == 6 ? t6(s) :
  t == 7 ? t7(s) :
  t == 8 ? t8(s) :
  t == 9 ? t9(s) :
  t == 10 ? t10(s) :
  t == 11 ? t11(s) :
  t == 12 ? t12(s) :
  t == 13 ? t13(s) :
  t == 14 ? t14(s) :
  t == 15 ? t15(s) :
  t == 16 ? t16(s) :
  t == 17 ? t17(s) :
  t == 18 ? t18(s) :
  t == 19 ? t19(s) :
  t == 20 ? t20(s) :
  t == 21 ? t21(s) :
  t == 22 ? t22(s) :
  t == 23 ? t23(s) :
  t == 24 ? t24(s) :
  t == 25 ? t25(s) :
  t == 26 ? t26(s) :
  t == 27 ? t27(s) :
  t == 28 ? t28(s) :
  t == 29 ? t29(s) :
  t == 30 ? t30(s) :
  t == 31 ? t31(s) :
  t == 32 ? t32(s) :
  t == 33 ? t33(s) :
  t == 34 ? t34(s) :
  t == 35 ? t35(s) :
  t == 36 ? t36(s) :
  t == 37 ? t37(s) :
  t == 38 ? t38(s) :
  t == 39 ? t39(s) :
  t == 40 ? t40(s) :
  t == 41 ? t41(s) :
  t == 42 ? t42(s) :
  t43(s);

fn expect_ok(t:int) -> int = t <= 26 ? 1 : 0;

fn run_one_test(s:ints, t:int, _lim:int) -> ints =
  let s1 = load_test(s, t) in
  let s2 = run_parse(s1) in
  let err = rd(s2, 8001) in
  let got_ok = err == 0 ? 1 : 0 in
  let want_ok = expect_ok(t) in
  let pass = got_ok == want_ok ? 1 : 0 in
  let s3 = wr(s2, 7944 + t, pass) in
  let passed = rd(s3, 8021) in
  pass == 1 ? wr(s3, 8021, passed + 1) : wr(s3, 8022, t);

fn main(s:ints) -> ints =
  let s1 = wr(s, 8021, 0) in
  let s2 = wr(s1, 8022, -1) in
  let s3 = iterate(run_one_test, 44, s2, 44) in
  let passed = rd(s3, 8021) in
  let last_fail = rd(s3, 8022) in
  let overall = passed == 44 ? 1 : 0 in
  let s4 = wr(s3, 7936, overall) in
  let s5 = wr(s4, 7937, passed) in
  let s6 = wr(s5, 7938, 44) in
  let s7 = wr(s6, 7939, last_fail) in
  let s8 = wr(s7, 7940, 1) in
  let s9 = wr(s8, 7941, 1) in
  let s10 = wr(s9, 7942, 1) in
  wr(s10, 7943, 1313559601);
