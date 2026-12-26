// pam_krb5_conf_etc_hdr_pure_gs_gate.gs
// Pure-GS zero-libc validator for Linux PAM pam_krb5 configuration
//
// Allowlisted keys (12):
//   Flag keys (no '= value'): debug, forwardable, proxiable, renewable, validate, try_first_pass, use_first_pass, ignore_root
//   Absolute path key (/[A-Za-z0-9._/-]*): keytab
//   Identifier keys ([A-Za-z0-9._-]+): realm, ticket_lifetime, minimum_uid
// MAGIC = 0x504B5242 ("PKRB" = 1347113538)

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_ident_char(b: int) -> int =
  let al = bor(is_digit(b), bor(is_upper(b), is_lower(b))) in
  let extra = bor(b == 46 ? 1 : 0, bor(b == 95 ? 1 : 0, b == 45 ? 1 : 0)) in
  bor(al, extra);
fn is_path_char(b: int) -> int = bor(is_ident_char(b), b == 47 ? 1 : 0);

fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lo = band(b < 32 ? 1 : 0, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn key_bit(h1: int, h2: int) -> int =
  band(h1 == 152720 ? 1 : 0, h2 == 780243 ? 1 : 0) == 1 ? 1 :
  band(h1 == 821906 ? 1 : 0, h2 == 411001 ? 1 : 0) == 1 ? 2 :
  band(h1 == 80741 ? 1 : 0, h2 == 624744 ? 1 : 0) == 1 ? 4 :
  band(h1 == 511665 ? 1 : 0, h2 == 136755 ? 1 : 0) == 1 ? 8 :
  band(h1 == 941950 ? 1 : 0, h2 == 489289 ? 1 : 0) == 1 ? 16 :
  band(h1 == 594581 ? 1 : 0, h2 == 595985 ? 1 : 0) == 1 ? 32 :
  band(h1 == 117676 ? 1 : 0, h2 == 230753 ? 1 : 0) == 1 ? 64 :
  band(h1 == 425445 ? 1 : 0, h2 == 505878 ? 1 : 0) == 1 ? 128 :
  band(h1 == 448093 ? 1 : 0, h2 == 115119 ? 1 : 0) == 1 ? 256 :
  band(h1 == 159215 ? 1 : 0, h2 == 684020 ? 1 : 0) == 1 ? 512 :
  band(h1 == 297720 ? 1 : 0, h2 == 461519 ? 1 : 0) == 1 ? 1024 :
  band(h1 == 588793 ? 1 : 0, h2 == 462728 ? 1 : 0) == 1 ? 2048 :
  0;

fn key_kind(h1: int, h2: int) -> int =
  band(h1 == 152720 ? 1 : 0, h2 == 780243 ? 1 : 0) == 1 ? 0 :
  band(h1 == 821906 ? 1 : 0, h2 == 411001 ? 1 : 0) == 1 ? 2 :
  band(h1 == 80741 ? 1 : 0, h2 == 624744 ? 1 : 0) == 1 ? 3 :
  band(h1 == 511665 ? 1 : 0, h2 == 136755 ? 1 : 0) == 1 ? 3 :
  band(h1 == 941950 ? 1 : 0, h2 == 489289 ? 1 : 0) == 1 ? 0 :
  band(h1 == 594581 ? 1 : 0, h2 == 595985 ? 1 : 0) == 1 ? 0 :
  band(h1 == 117676 ? 1 : 0, h2 == 230753 ? 1 : 0) == 1 ? 0 :
  band(h1 == 425445 ? 1 : 0, h2 == 505878 ? 1 : 0) == 1 ? 3 :
  band(h1 == 448093 ? 1 : 0, h2 == 115119 ? 1 : 0) == 1 ? 0 :
  band(h1 == 159215 ? 1 : 0, h2 == 684020 ? 1 : 0) == 1 ? 0 :
  band(h1 == 297720 ? 1 : 0, h2 == 461519 ? 1 : 0) == 1 ? 0 :
  band(h1 == 588793 ? 1 : 0, h2 == 462728 ? 1 : 0) == 1 ? 0 :
  0;

fn has_bit(mask: int, bit: int) -> int = bit > 0 ? ((mask / bit) % 2) : 0;

// ph: 0=line_start, 1=in_key, 2=ws_after_key, 3=saw_eq, 4=in_val, 5=ws_after_val, 6=comment, 7=saw_cr
// s[10]=err, s[11]=ph, s[12]=prev_ph, s[13]=seen, s[14]=pbit, s[15]=pknd, s[16]=kh1, s[17]=kh2, s[18]=rc, s[20]=result

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let err0 = ints_get(s, 10, 0) in
  let ph0 = ints_get(s, 11, 0) in
  let prev_ph = ints_get(s, 12, 0) in
  let seen0 = ints_get(s, 13, 0) in
  let pbit0 = ints_get(s, 14, 0) in
  let pknd0 = ints_get(s, 15, 0) in
  let kh1_0 = ints_get(s, 16, 17) in
  let kh2_0 = ints_get(s, 17, 37) in
  let rc0 = ints_get(s, 18, 0) in
  let b = ints_get(s, 400 + idx, 0) in
  let is_lf = b == 10 ? 1 : 0 in
  let is_cr = b == 13 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_hash = b == 35 ? 1 : 0 in
  let is_eq = b == 61 ? 1 : 0 in
  let ok = err0 == 0 ? 1 : 0 in

  let p7 = ph0 == 7 ? 1 : 0 in
  let e_bare_cr = band(ok, band(p7, bnot(is_lf))) in
  let p7_lf = band(ok, band(p7, is_lf)) in
  let e_ctl = band(ok, band(bnot(p7), is_ctl(b))) in
  let act = band(ok, band(bnot(p7), bnot(e_ctl))) in
  let eol = bor(is_lf, is_cr) in

  let kb = key_bit(kh1_0, kh2_0) in
  let kk = key_kind(kh1_0, kh2_0) in
  let is_dup_k = has_bit(seen0, kb) in

  let p0 = band(act, ph0 == 0 ? 1 : 0) in
  let p0_k = band(p0, is_ident_char(b)) in
  let p0_bad = band(p0, band(bnot(ws), band(bnot(is_hash), band(bnot(eol), bnot(is_ident_char(b)))))) in

  let p1 = band(act, ph0 == 1 ? 1 : 0) in
  let p1_more = band(p1, is_ident_char(b)) in
  let p1_end = band(p1, bnot(is_ident_char(b))) in
  let p1_unk = band(p1_end, kb == 0 ? 1 : 0) in
  let p1_dup = band(p1_end, band(kb > 0 ? 1 : 0, is_dup_k)) in
  let p1_ok_end = band(p1_end, band(kb > 0 ? 1 : 0, bnot(is_dup_k))) in
  let p1_eq = band(p1_ok_end, is_eq) in
  let p1_eq_flag = band(p1_eq, kk == 0 ? 1 : 0) in
  let p1_eq_val = band(p1_eq, kk > 0 ? 1 : 0) in
  let p1_eol = band(p1_ok_end, eol) in
  let p1_eol_need = band(p1_eol, kk > 0 ? 1 : 0) in
  let p1_eol_flag = band(p1_eol, kk == 0 ? 1 : 0) in
  let p1_hash = band(p1_ok_end, is_hash) in
  let p1_hash_need = band(p1_hash, kk > 0 ? 1 : 0) in
  let p1_hash_flag = band(p1_hash, kk == 0 ? 1 : 0) in
  let p1_ws = band(p1_ok_end, ws) in
  let p1_bad = band(p1_ok_end, band(bnot(is_eq), band(bnot(eol), band(bnot(is_hash), bnot(ws))))) in

  let p2 = band(act, ph0 == 2 ? 1 : 0) in
  let p2_ws = band(p2, ws) in
  let p2_eq = band(p2, is_eq) in
  let p2_eq_flag = band(p2_eq, pknd0 == 0 ? 1 : 0) in
  let p2_eq_val = band(p2_eq, pknd0 > 0 ? 1 : 0) in
  let p2_eol = band(p2, eol) in
  let p2_eol_need = band(p2_eol, pknd0 > 0 ? 1 : 0) in
  let p2_eol_flag = band(p2_eol, pknd0 == 0 ? 1 : 0) in
  let p2_hash = band(p2, is_hash) in
  let p2_hash_need = band(p2_hash, pknd0 > 0 ? 1 : 0) in
  let p2_hash_flag = band(p2_hash, pknd0 == 0 ? 1 : 0) in
  let p2_bad = band(p2, band(bnot(ws), band(bnot(is_eq), band(bnot(eol), bnot(is_hash))))) in

  let p3 = band(act, ph0 == 3 ? 1 : 0) in
  let p3_ws = band(p3, ws) in
  let p3_eol = band(p3, eol) in
  let p3_hash = band(p3, is_hash) in
  let p3_val_ok_path = band(p3, band(pknd0 == 2 ? 1 : 0, b == 47 ? 1 : 0)) in
  let p3_val_ok_id = band(p3, band(pknd0 == 3 ? 1 : 0, is_ident_char(b))) in
  let p3_val_ok = bor(p3_val_ok_path, p3_val_ok_id) in
  let p3_bad = band(p3, band(bnot(ws), band(bnot(eol), band(bnot(is_hash), bnot(p3_val_ok))))) in

  let p4 = band(act, ph0 == 4 ? 1 : 0) in
  let v_ok_path = band(pknd0 == 2 ? 1 : 0, is_path_char(b)) in
  let v_ok_id = band(pknd0 == 3 ? 1 : 0, is_ident_char(b)) in
  let v_ok = bor(v_ok_path, v_ok_id) in
  let p4_more = band(p4, v_ok) in
  let p4_ws = band(p4, ws) in
  let p4_hash = band(p4, is_hash) in
  let p4_eol = band(p4, eol) in
  let p4_bad = band(p4, band(bnot(v_ok), band(bnot(ws), band(bnot(is_hash), bnot(eol))))) in

  let p5 = band(act, ph0 == 5 ? 1 : 0) in
  let p5_ws = band(p5, ws) in
  let p5_hash = band(p5, is_hash) in
  let p5_eol = band(p5, eol) in
  let p5_bad = band(p5, band(bnot(ws), band(bnot(is_hash), bnot(eol)))) in

  let p6 = band(act, ph0 == 6 ? 1 : 0) in
  let p6_eol = band(p6, eol) in

  let e4_a = bor(p0_bad, bor(p1_eq_flag, bor(p1_eol_need, bor(p1_hash_need, p1_bad)))) in
  let e4_b = bor(p2_eq_flag, bor(p2_eol_need, bor(p2_hash_need, bor(p2_bad, bor(p5_bad, p3_hash))))) in
  let e4 = bor(e4_a, e4_b) in
  let new_err =
    err0 > 0 ? err0 :
    bor(e_bare_cr, e_ctl) == 1 ? 1 :
    p1_dup == 1 ? 2 :
    p1_unk == 1 ? 3 :
    e4 == 1 ? 4 :
    bor(p3_bad, p4_bad) == 1 ? 5 :
    p3_eol == 1 ? 6 :
    0 in

  let flush_p1 = p1_eol_flag == 1 ? kb : 0 in
  let flush_p2 = p2_eol_flag == 1 ? pbit0 : 0 in
  let flush_p45 = bor(p4_eol, p5_eol) == 1 ? pbit0 : 0 in
  let flush_p6 = p6_eol == 1 ? pbit0 : 0 in
  let flush_bit =
    flush_p1 > 0 ? flush_p1 :
    flush_p2 > 0 ? flush_p2 :
    flush_p45 > 0 ? flush_p45 :
    flush_p6 > 0 ? flush_p6 :
    0 in
  let new_seen =
    new_err > 0 ? seen0 :
    flush_bit > 0 ? (seen0 + flush_bit) :
    seen0 in

  let stage_p1 = bor(p1_ws, bor(p1_eq_val, p1_hash_flag)) in
  let new_pbit =
    p7_lf == 1 ? 0 :
    stage_p1 == 1 ? kb :
    eol == 1 ? 0 :
    pbit0 in
  let new_pknd =
    p7_lf == 1 ? 0 :
    stage_p1 == 1 ? kk :
    eol == 1 ? 0 :
    pknd0 in

  let new_kh1 =
    p0_k == 1 ? hstep(17, b) :
    p1_more == 1 ? hstep(kh1_0, b) :
    eol == 1 ? 17 :
    kh1_0 in
  let new_kh2 =
    p0_k == 1 ? hstep2(37, b) :
    p1_more == 1 ? hstep2(kh2_0, b) :
    eol == 1 ? 37 :
    kh2_0 in

  let p0_hash = band(p0, is_hash) in
  let next_ph_non_eol =
    p0_k == 1 ? 1 :
    p1_more == 1 ? 1 :
    p1_ws == 1 ? 2 :
    p1_eq_val == 1 ? 3 :
    p1_hash_flag == 1 ? 6 :
    p2_ws == 1 ? 2 :
    p2_eq_val == 1 ? 3 :
    p2_hash_flag == 1 ? 6 :
    p3_ws == 1 ? 3 :
    p3_val_ok == 1 ? 4 :
    p4_more == 1 ? 4 :
    p4_ws == 1 ? 5 :
    p4_hash == 1 ? 6 :
    p5_ws == 1 ? 5 :
    p5_hash == 1 ? 6 :
    p6 == 1 ? 6 :
    p0_hash == 1 ? 6 :
    0 in
  let new_ph =
    new_err > 0 ? ph0 :
    p7_lf == 1 ? 0 :
    is_cr == 1 ? 7 :
    is_lf == 1 ? 0 :
    next_ph_non_eol in

  let new_prev_ph =
    is_cr == 1 ? ph0 :
    p7_lf == 1 ? 0 :
    prev_ph in

  let s1 = ints_set(s, 10, new_err) in
  let s2 = ints_set(s1, 11, new_ph) in
  let s3 = ints_set(s2, 12, new_prev_ph) in
  let s4 = ints_set(s3, 13, new_seen) in
  let s5 = ints_set(s4, 14, new_pbit) in
  let s6 = ints_set(s5, 15, new_pknd) in
  let s7 = ints_set(s6, 16, new_kh1) in
  let s8 = ints_set(s7, 17, new_kh2) in
  ints_set(s8, 18, rc0 + 1);

fn run_buf(s: ints, n: int) -> ints =
  let s1 = ints_set(s, 10, 0) in
  let s2 = ints_set(s1, 11, 0) in
  let s3 = ints_set(s2, 12, 0) in
  let s4 = ints_set(s3, 13, 0) in
  let s5 = ints_set(s4, 14, 0) in
  let s6 = ints_set(s5, 15, 0) in
  let s7 = ints_set(s6, 16, 17) in
  let s8 = ints_set(s7, 17, 37) in
  let s9 = ints_set(s8, 18, 0) in
  let ov = n > 4096 ? 1 : 0 in
  let s10 = ints_set(s9, 10, ov == 1 ? 7 : 0) in
  let cnt = ov == 1 ? 0 : n in
  let sf = iterate(step_byte, cnt, s10, 0) in
  let err0 = ints_get(sf, 10, 0) in
  let ph0 = ints_get(sf, 11, 0) in
  let seen0 = ints_get(sf, 13, 0) in
  let kh1_0 = ints_get(sf, 16, 17) in
  let kh2_0 = ints_get(sf, 17, 37) in
  let kb = key_bit(kh1_0, kh2_0) in
  let kk = key_kind(kh1_0, kh2_0) in
  let e_eof_cr = ph0 == 7 ? 1 : 0 in
  let e_eof_eq = ph0 == 3 ? 6 : 0 in
  let p1_unk = band(ph0 == 1 ? 1 : 0, kb == 0 ? 1 : 0) in
  let p1_dup = band(ph0 == 1 ? 1 : 0, band(kb > 0 ? 1 : 0, has_bit(seen0, kb))) in
  let p1_need = band(ph0 == 1 ? 1 : 0, band(kb > 0 ? 1 : 0, band(bnot(has_bit(seen0, kb)), kk > 0 ? 1 : 0))) in
  let p2_need = band(ph0 == 2 ? 1 : 0, ints_get(sf, 15, 0) > 0 ? 1 : 0) in
  let res =
    err0 > 0 ? err0 :
    e_eof_cr == 1 ? 1 :
    e_eof_eq == 6 ? 6 :
    p1_dup == 1 ? 2 :
    p1_unk == 1 ? 3 :
    bor(p1_need, p2_need) == 1 ? 4 :
    0 in
  ints_set(sf, 20, res);

fn record_result(s: ints, idx: int, exp: int) -> ints =
  let got = ints_get(s, 20, 0) in
  let ok = got == exp ? 1 : 0 in
  let s1 = ints_set(s, 100 + idx, ok) in
  let p = ints_get(s1, 1, 0) in
  let f = ints_get(s1, 2, 0) in
  let s2 = ints_set(s1, 1, p + ok) in
  ints_set(s2, 2, f + (1 - ok));

// test_0: empty (expect 0)
fn test_0(s: ints) -> ints =
  let r = run_buf(s, 0) in
  record_result(r, 0, 0);
// test_1: blank_lf (expect 0)
fn test_1(s: ints) -> ints =
  let b0 = ints_set(s, 400, 10) in
  let r = run_buf(b0, 1) in
  record_result(r, 1, 0);
// test_2: blank_crlf (expect 0)
fn test_2(s: ints) -> ints =
  let b0 = ints_set(s, 400, 13) in
  let b1 = ints_set(b0, 401, 10) in
  let r = run_buf(b1, 2) in
  record_result(r, 2, 0);
// test_3: comment_only (expect 0)
fn test_3(s: ints) -> ints =
  let b0 = ints_set(s, 400, 35) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 112) in
  let b3 = ints_set(b2, 403, 97) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 95) in
  let b6 = ints_set(b5, 406, 107) in
  let b7 = ints_set(b6, 407, 114) in
  let b8 = ints_set(b7, 408, 98) in
  let b9 = ints_set(b8, 409, 53) in
  let b10 = ints_set(b9, 410, 32) in
  let b11 = ints_set(b10, 411, 99) in
  let b12 = ints_set(b11, 412, 111) in
  let b13 = ints_set(b12, 413, 110) in
  let b14 = ints_set(b13, 414, 102) in
  let b15 = ints_set(b14, 415, 105) in
  let b16 = ints_set(b15, 416, 103) in
  let b17 = ints_set(b16, 417, 10) in
  let r = run_buf(b17, 18) in
  record_result(r, 3, 0);
// test_4: flag_debug (expect 0)
fn test_4(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 10) in
  let r = run_buf(b5, 6) in
  record_result(r, 4, 0);
// test_5: flag_forwardable (expect 0)
fn test_5(s: ints) -> ints =
  let b0 = ints_set(s, 400, 102) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 114) in
  let b3 = ints_set(b2, 403, 119) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 114) in
  let b6 = ints_set(b5, 406, 100) in
  let b7 = ints_set(b6, 407, 97) in
  let b8 = ints_set(b7, 408, 98) in
  let b9 = ints_set(b8, 409, 108) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 5, 0);
// test_6: flag_proxiable (expect 0)
fn test_6(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 114) in
  let b2 = ints_set(b1, 402, 111) in
  let b3 = ints_set(b2, 403, 120) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 98) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 6, 0);
// test_7: flag_renewable (expect 0)
fn test_7(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 119) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 98) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 7, 0);
// test_8: flag_validate (expect 0)
fn test_8(s: ints) -> ints =
  let b0 = ints_set(s, 400, 118) in
  let b1 = ints_set(b0, 401, 97) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 105) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 10) in
  let r = run_buf(b8, 9) in
  record_result(r, 8, 0);
// test_9: flag_try_first_pass (expect 0)
fn test_9(s: ints) -> ints =
  let b0 = ints_set(s, 400, 116) in
  let b1 = ints_set(b0, 401, 114) in
  let b2 = ints_set(b1, 402, 121) in
  let b3 = ints_set(b2, 403, 95) in
  let b4 = ints_set(b3, 404, 102) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 115) in
  let b8 = ints_set(b7, 408, 116) in
  let b9 = ints_set(b8, 409, 95) in
  let b10 = ints_set(b9, 410, 112) in
  let b11 = ints_set(b10, 411, 97) in
  let b12 = ints_set(b11, 412, 115) in
  let b13 = ints_set(b12, 413, 115) in
  let b14 = ints_set(b13, 414, 10) in
  let r = run_buf(b14, 15) in
  record_result(r, 9, 0);
// test_10: flag_use_first_pass (expect 0)
fn test_10(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 101) in
  let b3 = ints_set(b2, 403, 95) in
  let b4 = ints_set(b3, 404, 102) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 115) in
  let b8 = ints_set(b7, 408, 116) in
  let b9 = ints_set(b8, 409, 95) in
  let b10 = ints_set(b9, 410, 112) in
  let b11 = ints_set(b10, 411, 97) in
  let b12 = ints_set(b11, 412, 115) in
  let b13 = ints_set(b12, 413, 115) in
  let b14 = ints_set(b13, 414, 10) in
  let r = run_buf(b14, 15) in
  record_result(r, 10, 0);
// test_11: flag_ignore_root (expect 0)
fn test_11(s: ints) -> ints =
  let b0 = ints_set(s, 400, 105) in
  let b1 = ints_set(b0, 401, 103) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 101) in
  let b6 = ints_set(b5, 406, 95) in
  let b7 = ints_set(b6, 407, 114) in
  let b8 = ints_set(b7, 408, 111) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 11, 0);
// test_12: kv_keytab (expect 0)
fn test_12(s: ints) -> ints =
  let b0 = ints_set(s, 400, 107) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 121) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 98) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 47) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 99) in
  let b11 = ints_set(b10, 411, 47) in
  let b12 = ints_set(b11, 412, 107) in
  let b13 = ints_set(b12, 413, 114) in
  let b14 = ints_set(b13, 414, 98) in
  let b15 = ints_set(b14, 415, 53) in
  let b16 = ints_set(b15, 416, 46) in
  let b17 = ints_set(b16, 417, 107) in
  let b18 = ints_set(b17, 418, 101) in
  let b19 = ints_set(b18, 419, 121) in
  let b20 = ints_set(b19, 420, 116) in
  let b21 = ints_set(b20, 421, 97) in
  let b22 = ints_set(b21, 422, 98) in
  let b23 = ints_set(b22, 423, 10) in
  let r = run_buf(b23, 24) in
  record_result(r, 12, 0);
// test_13: kv_realm (expect 0)
fn test_13(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 69) in
  let b7 = ints_set(b6, 407, 88) in
  let b8 = ints_set(b7, 408, 65) in
  let b9 = ints_set(b8, 409, 77) in
  let b10 = ints_set(b9, 410, 80) in
  let b11 = ints_set(b10, 411, 76) in
  let b12 = ints_set(b11, 412, 69) in
  let b13 = ints_set(b12, 413, 46) in
  let b14 = ints_set(b13, 414, 79) in
  let b15 = ints_set(b14, 415, 82) in
  let b16 = ints_set(b15, 416, 71) in
  let b17 = ints_set(b16, 417, 10) in
  let r = run_buf(b17, 18) in
  record_result(r, 13, 0);
// test_14: kv_ticket_lifetime (expect 0)
fn test_14(s: ints) -> ints =
  let b0 = ints_set(s, 400, 116) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 107) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 95) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 105) in
  let b9 = ints_set(b8, 409, 102) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 116) in
  let b12 = ints_set(b11, 412, 105) in
  let b13 = ints_set(b12, 413, 109) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 51) in
  let b17 = ints_set(b16, 417, 54) in
  let b18 = ints_set(b17, 418, 48) in
  let b19 = ints_set(b18, 419, 48) in
  let b20 = ints_set(b19, 420, 48) in
  let b21 = ints_set(b20, 421, 10) in
  let r = run_buf(b21, 22) in
  record_result(r, 14, 0);
// test_15: kv_minimum_uid (expect 0)
fn test_15(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 105) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 117) in
  let b6 = ints_set(b5, 406, 109) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 105) in
  let b10 = ints_set(b9, 410, 100) in
  let b11 = ints_set(b10, 411, 61) in
  let b12 = ints_set(b11, 412, 49) in
  let b13 = ints_set(b12, 413, 48) in
  let b14 = ints_set(b13, 414, 48) in
  let b15 = ints_set(b14, 415, 48) in
  let b16 = ints_set(b15, 416, 10) in
  let r = run_buf(b16, 17) in
  record_result(r, 15, 0);
// test_16: flag_no_eof_nl (expect 0)
fn test_16(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let r = run_buf(b4, 5) in
  record_result(r, 16, 0);
// test_17: kv_no_eof_nl (expect 0)
fn test_17(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 67) in
  let b7 = ints_set(b6, 407, 79) in
  let b8 = ints_set(b7, 408, 82) in
  let b9 = ints_set(b8, 409, 80) in
  let b10 = ints_set(b9, 410, 46) in
  let b11 = ints_set(b10, 411, 76) in
  let b12 = ints_set(b11, 412, 79) in
  let b13 = ints_set(b12, 413, 67) in
  let b14 = ints_set(b13, 414, 65) in
  let b15 = ints_set(b14, 415, 76) in
  let r = run_buf(b15, 16) in
  record_result(r, 17, 0);
// test_18: leading_ws_flag (expect 0)
fn test_18(s: ints) -> ints =
  let b0 = ints_set(s, 400, 32) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 9) in
  let b3 = ints_set(b2, 403, 100) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 98) in
  let b6 = ints_set(b5, 406, 117) in
  let b7 = ints_set(b6, 407, 103) in
  let b8 = ints_set(b7, 408, 10) in
  let r = run_buf(b8, 9) in
  record_result(r, 18, 0);
// test_19: trailing_ws_flag (expect 0)
fn test_19(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 32) in
  let b6 = ints_set(b5, 406, 32) in
  let b7 = ints_set(b6, 407, 9) in
  let b8 = ints_set(b7, 408, 10) in
  let r = run_buf(b8, 9) in
  record_result(r, 19, 0);
// test_20: inline_comment_flag (expect 0)
fn test_20(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 32) in
  let b6 = ints_set(b5, 406, 35) in
  let b7 = ints_set(b6, 407, 32) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 110) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 98) in
  let b12 = ints_set(b11, 412, 108) in
  let b13 = ints_set(b12, 413, 101) in
  let b14 = ints_set(b13, 414, 32) in
  let b15 = ints_set(b14, 415, 108) in
  let b16 = ints_set(b15, 416, 111) in
  let b17 = ints_set(b16, 417, 103) in
  let b18 = ints_set(b17, 418, 115) in
  let b19 = ints_set(b18, 419, 10) in
  let r = run_buf(b19, 20) in
  record_result(r, 20, 0);
// test_21: inline_comment_kv (expect 0)
fn test_21(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 105) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 117) in
  let b6 = ints_set(b5, 406, 109) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 105) in
  let b10 = ints_set(b9, 410, 100) in
  let b11 = ints_set(b10, 411, 61) in
  let b12 = ints_set(b11, 412, 53) in
  let b13 = ints_set(b12, 413, 48) in
  let b14 = ints_set(b13, 414, 48) in
  let b15 = ints_set(b14, 415, 32) in
  let b16 = ints_set(b15, 416, 35) in
  let b17 = ints_set(b16, 417, 32) in
  let b18 = ints_set(b17, 418, 102) in
  let b19 = ints_set(b18, 419, 108) in
  let b20 = ints_set(b19, 420, 111) in
  let b21 = ints_set(b20, 421, 111) in
  let b22 = ints_set(b21, 422, 114) in
  let b23 = ints_set(b22, 423, 10) in
  let r = run_buf(b23, 24) in
  record_result(r, 21, 0);
// test_22: crlf_multi (expect 0)
fn test_22(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 13) in
  let b6 = ints_set(b5, 406, 10) in
  let b7 = ints_set(b6, 407, 114) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 97) in
  let b10 = ints_set(b9, 410, 108) in
  let b11 = ints_set(b10, 411, 109) in
  let b12 = ints_set(b11, 412, 61) in
  let b13 = ints_set(b12, 413, 69) in
  let b14 = ints_set(b13, 414, 88) in
  let b15 = ints_set(b14, 415, 65) in
  let b16 = ints_set(b15, 416, 77) in
  let b17 = ints_set(b16, 417, 80) in
  let b18 = ints_set(b17, 418, 76) in
  let b19 = ints_set(b18, 419, 69) in
  let b20 = ints_set(b19, 420, 46) in
  let b21 = ints_set(b20, 421, 79) in
  let b22 = ints_set(b21, 422, 82) in
  let b23 = ints_set(b22, 423, 71) in
  let b24 = ints_set(b23, 424, 13) in
  let b25 = ints_set(b24, 425, 10) in
  let b26 = ints_set(b25, 426, 107) in
  let b27 = ints_set(b26, 427, 101) in
  let b28 = ints_set(b27, 428, 121) in
  let b29 = ints_set(b28, 429, 116) in
  let b30 = ints_set(b29, 430, 97) in
  let b31 = ints_set(b30, 431, 98) in
  let b32 = ints_set(b31, 432, 61) in
  let b33 = ints_set(b32, 433, 47) in
  let b34 = ints_set(b33, 434, 101) in
  let b35 = ints_set(b34, 435, 116) in
  let b36 = ints_set(b35, 436, 99) in
  let b37 = ints_set(b36, 437, 47) in
  let b38 = ints_set(b37, 438, 107) in
  let b39 = ints_set(b38, 439, 114) in
  let b40 = ints_set(b39, 440, 98) in
  let b41 = ints_set(b40, 441, 53) in
  let b42 = ints_set(b41, 442, 46) in
  let b43 = ints_set(b42, 443, 107) in
  let b44 = ints_set(b43, 444, 101) in
  let b45 = ints_set(b44, 445, 121) in
  let b46 = ints_set(b45, 446, 116) in
  let b47 = ints_set(b46, 447, 97) in
  let b48 = ints_set(b47, 448, 98) in
  let b49 = ints_set(b48, 449, 13) in
  let b50 = ints_set(b49, 450, 10) in
  let r = run_buf(b50, 51) in
  record_result(r, 22, 0);
// test_23: all_12_keys (expect 0)
fn test_23(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 10) in
  let b6 = ints_set(b5, 406, 107) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 121) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 98) in
  let b12 = ints_set(b11, 412, 61) in
  let b13 = ints_set(b12, 413, 47) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 99) in
  let b17 = ints_set(b16, 417, 47) in
  let b18 = ints_set(b17, 418, 107) in
  let b19 = ints_set(b18, 419, 114) in
  let b20 = ints_set(b19, 420, 98) in
  let b21 = ints_set(b20, 421, 53) in
  let b22 = ints_set(b21, 422, 46) in
  let b23 = ints_set(b22, 423, 107) in
  let b24 = ints_set(b23, 424, 101) in
  let b25 = ints_set(b24, 425, 121) in
  let b26 = ints_set(b25, 426, 116) in
  let b27 = ints_set(b26, 427, 97) in
  let b28 = ints_set(b27, 428, 98) in
  let b29 = ints_set(b28, 429, 10) in
  let b30 = ints_set(b29, 430, 114) in
  let b31 = ints_set(b30, 431, 101) in
  let b32 = ints_set(b31, 432, 97) in
  let b33 = ints_set(b32, 433, 108) in
  let b34 = ints_set(b33, 434, 109) in
  let b35 = ints_set(b34, 435, 61) in
  let b36 = ints_set(b35, 436, 69) in
  let b37 = ints_set(b36, 437, 88) in
  let b38 = ints_set(b37, 438, 65) in
  let b39 = ints_set(b38, 439, 77) in
  let b40 = ints_set(b39, 440, 80) in
  let b41 = ints_set(b40, 441, 76) in
  let b42 = ints_set(b41, 442, 69) in
  let b43 = ints_set(b42, 443, 46) in
  let b44 = ints_set(b43, 444, 79) in
  let b45 = ints_set(b44, 445, 82) in
  let b46 = ints_set(b45, 446, 71) in
  let b47 = ints_set(b46, 447, 10) in
  let b48 = ints_set(b47, 448, 116) in
  let b49 = ints_set(b48, 449, 105) in
  let b50 = ints_set(b49, 450, 99) in
  let b51 = ints_set(b50, 451, 107) in
  let b52 = ints_set(b51, 452, 101) in
  let b53 = ints_set(b52, 453, 116) in
  let b54 = ints_set(b53, 454, 95) in
  let b55 = ints_set(b54, 455, 108) in
  let b56 = ints_set(b55, 456, 105) in
  let b57 = ints_set(b56, 457, 102) in
  let b58 = ints_set(b57, 458, 101) in
  let b59 = ints_set(b58, 459, 116) in
  let b60 = ints_set(b59, 460, 105) in
  let b61 = ints_set(b60, 461, 109) in
  let b62 = ints_set(b61, 462, 101) in
  let b63 = ints_set(b62, 463, 61) in
  let b64 = ints_set(b63, 464, 51) in
  let b65 = ints_set(b64, 465, 54) in
  let b66 = ints_set(b65, 466, 48) in
  let b67 = ints_set(b66, 467, 48) in
  let b68 = ints_set(b67, 468, 48) in
  let b69 = ints_set(b68, 469, 10) in
  let b70 = ints_set(b69, 470, 102) in
  let b71 = ints_set(b70, 471, 111) in
  let b72 = ints_set(b71, 472, 114) in
  let b73 = ints_set(b72, 473, 119) in
  let b74 = ints_set(b73, 474, 97) in
  let b75 = ints_set(b74, 475, 114) in
  let b76 = ints_set(b75, 476, 100) in
  let b77 = ints_set(b76, 477, 97) in
  let b78 = ints_set(b77, 478, 98) in
  let b79 = ints_set(b78, 479, 108) in
  let b80 = ints_set(b79, 480, 101) in
  let b81 = ints_set(b80, 481, 10) in
  let b82 = ints_set(b81, 482, 112) in
  let b83 = ints_set(b82, 483, 114) in
  let b84 = ints_set(b83, 484, 111) in
  let b85 = ints_set(b84, 485, 120) in
  let b86 = ints_set(b85, 486, 105) in
  let b87 = ints_set(b86, 487, 97) in
  let b88 = ints_set(b87, 488, 98) in
  let b89 = ints_set(b88, 489, 108) in
  let b90 = ints_set(b89, 490, 101) in
  let b91 = ints_set(b90, 491, 10) in
  let b92 = ints_set(b91, 492, 114) in
  let b93 = ints_set(b92, 493, 101) in
  let b94 = ints_set(b93, 494, 110) in
  let b95 = ints_set(b94, 495, 101) in
  let b96 = ints_set(b95, 496, 119) in
  let b97 = ints_set(b96, 497, 97) in
  let b98 = ints_set(b97, 498, 98) in
  let b99 = ints_set(b98, 499, 108) in
  let b100 = ints_set(b99, 500, 101) in
  let b101 = ints_set(b100, 501, 10) in
  let b102 = ints_set(b101, 502, 109) in
  let b103 = ints_set(b102, 503, 105) in
  let b104 = ints_set(b103, 504, 110) in
  let b105 = ints_set(b104, 505, 105) in
  let b106 = ints_set(b105, 506, 109) in
  let b107 = ints_set(b106, 507, 117) in
  let b108 = ints_set(b107, 508, 109) in
  let b109 = ints_set(b108, 509, 95) in
  let b110 = ints_set(b109, 510, 117) in
  let b111 = ints_set(b110, 511, 105) in
  let b112 = ints_set(b111, 512, 100) in
  let b113 = ints_set(b112, 513, 61) in
  let b114 = ints_set(b113, 514, 49) in
  let b115 = ints_set(b114, 515, 48) in
  let b116 = ints_set(b115, 516, 48) in
  let b117 = ints_set(b116, 517, 48) in
  let b118 = ints_set(b117, 518, 10) in
  let b119 = ints_set(b118, 519, 118) in
  let b120 = ints_set(b119, 520, 97) in
  let b121 = ints_set(b120, 521, 108) in
  let b122 = ints_set(b121, 522, 105) in
  let b123 = ints_set(b122, 523, 100) in
  let b124 = ints_set(b123, 524, 97) in
  let b125 = ints_set(b124, 525, 116) in
  let b126 = ints_set(b125, 526, 101) in
  let b127 = ints_set(b126, 527, 10) in
  let b128 = ints_set(b127, 528, 116) in
  let b129 = ints_set(b128, 529, 114) in
  let b130 = ints_set(b129, 530, 121) in
  let b131 = ints_set(b130, 531, 95) in
  let b132 = ints_set(b131, 532, 102) in
  let b133 = ints_set(b132, 533, 105) in
  let b134 = ints_set(b133, 534, 114) in
  let b135 = ints_set(b134, 535, 115) in
  let b136 = ints_set(b135, 536, 116) in
  let b137 = ints_set(b136, 537, 95) in
  let b138 = ints_set(b137, 538, 112) in
  let b139 = ints_set(b138, 539, 97) in
  let b140 = ints_set(b139, 540, 115) in
  let b141 = ints_set(b140, 541, 115) in
  let b142 = ints_set(b141, 542, 10) in
  let b143 = ints_set(b142, 543, 117) in
  let b144 = ints_set(b143, 544, 115) in
  let b145 = ints_set(b144, 545, 101) in
  let b146 = ints_set(b145, 546, 95) in
  let b147 = ints_set(b146, 547, 102) in
  let b148 = ints_set(b147, 548, 105) in
  let b149 = ints_set(b148, 549, 114) in
  let b150 = ints_set(b149, 550, 115) in
  let b151 = ints_set(b150, 551, 116) in
  let b152 = ints_set(b151, 552, 95) in
  let b153 = ints_set(b152, 553, 112) in
  let b154 = ints_set(b153, 554, 97) in
  let b155 = ints_set(b154, 555, 115) in
  let b156 = ints_set(b155, 556, 115) in
  let b157 = ints_set(b156, 557, 10) in
  let b158 = ints_set(b157, 558, 105) in
  let b159 = ints_set(b158, 559, 103) in
  let b160 = ints_set(b159, 560, 110) in
  let b161 = ints_set(b160, 561, 111) in
  let b162 = ints_set(b161, 562, 114) in
  let b163 = ints_set(b162, 563, 101) in
  let b164 = ints_set(b163, 564, 95) in
  let b165 = ints_set(b164, 565, 114) in
  let b166 = ints_set(b165, 566, 111) in
  let b167 = ints_set(b166, 567, 111) in
  let b168 = ints_set(b167, 568, 116) in
  let b169 = ints_set(b168, 569, 10) in
  let r = run_buf(b169, 170) in
  record_result(r, 23, 0);
// test_24: ws_around_eq (expect 0)
fn test_24(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 32) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 32) in
  let b8 = ints_set(b7, 408, 69) in
  let b9 = ints_set(b8, 409, 88) in
  let b10 = ints_set(b9, 410, 65) in
  let b11 = ints_set(b10, 411, 77) in
  let b12 = ints_set(b11, 412, 80) in
  let b13 = ints_set(b12, 413, 76) in
  let b14 = ints_set(b13, 414, 69) in
  let b15 = ints_set(b14, 415, 46) in
  let b16 = ints_set(b15, 416, 79) in
  let b17 = ints_set(b16, 417, 82) in
  let b18 = ints_set(b17, 418, 71) in
  let b19 = ints_set(b18, 419, 10) in
  let r = run_buf(b19, 20) in
  record_result(r, 24, 0);
// test_25: bare_cr_mid (expect 1)
fn test_25(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 13) in
  let b6 = ints_set(b5, 406, 102) in
  let b7 = ints_set(b6, 407, 111) in
  let b8 = ints_set(b7, 408, 114) in
  let b9 = ints_set(b8, 409, 119) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 100) in
  let b13 = ints_set(b12, 413, 97) in
  let b14 = ints_set(b13, 414, 98) in
  let b15 = ints_set(b14, 415, 108) in
  let b16 = ints_set(b15, 416, 101) in
  let b17 = ints_set(b16, 417, 10) in
  let r = run_buf(b17, 18) in
  record_result(r, 25, 1);
// test_26: bare_cr_eof (expect 1)
fn test_26(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 13) in
  let r = run_buf(b5, 6) in
  record_result(r, 26, 1);
// test_27: ctl_nul (expect 1)
fn test_27(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 0) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 27, 1);
// test_28: ctl_bel (expect 1)
fn test_28(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 7) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 28, 1);
// test_29: ctl_del (expect 1)
fn test_29(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 127) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 29, 1);
// test_30: dup_flag (expect 2)
fn test_30(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 10) in
  let b6 = ints_set(b5, 406, 100) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 98) in
  let b9 = ints_set(b8, 409, 117) in
  let b10 = ints_set(b9, 410, 103) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 30, 2);
// test_31: dup_kv (expect 2)
fn test_31(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 65) in
  let b7 = ints_set(b6, 407, 46) in
  let b8 = ints_set(b7, 408, 79) in
  let b9 = ints_set(b8, 409, 82) in
  let b10 = ints_set(b9, 410, 71) in
  let b11 = ints_set(b10, 411, 10) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 101) in
  let b14 = ints_set(b13, 414, 97) in
  let b15 = ints_set(b14, 415, 108) in
  let b16 = ints_set(b15, 416, 109) in
  let b17 = ints_set(b16, 417, 61) in
  let b18 = ints_set(b17, 418, 66) in
  let b19 = ints_set(b18, 419, 46) in
  let b20 = ints_set(b19, 420, 79) in
  let b21 = ints_set(b20, 421, 82) in
  let b22 = ints_set(b21, 422, 71) in
  let b23 = ints_set(b22, 423, 10) in
  let r = run_buf(b23, 24) in
  record_result(r, 31, 2);
// test_32: dup_flag_eof (expect 2)
fn test_32(s: ints) -> ints =
  let b0 = ints_set(s, 400, 118) in
  let b1 = ints_set(b0, 401, 97) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 105) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 10) in
  let b9 = ints_set(b8, 409, 118) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 108) in
  let b12 = ints_set(b11, 412, 105) in
  let b13 = ints_set(b12, 413, 100) in
  let b14 = ints_set(b13, 414, 97) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 101) in
  let r = run_buf(b16, 17) in
  record_result(r, 32, 2);
// test_33: dup_with_comment (expect 2)
fn test_33(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 119) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 98) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 32) in
  let b10 = ints_set(b9, 410, 35) in
  let b11 = ints_set(b10, 411, 32) in
  let b12 = ints_set(b11, 412, 111) in
  let b13 = ints_set(b12, 413, 110) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 10) in
  let b16 = ints_set(b15, 416, 114) in
  let b17 = ints_set(b16, 417, 101) in
  let b18 = ints_set(b17, 418, 110) in
  let b19 = ints_set(b18, 419, 101) in
  let b20 = ints_set(b19, 420, 119) in
  let b21 = ints_set(b20, 421, 97) in
  let b22 = ints_set(b21, 422, 98) in
  let b23 = ints_set(b22, 423, 108) in
  let b24 = ints_set(b23, 424, 101) in
  let b25 = ints_set(b24, 425, 10) in
  let r = run_buf(b25, 26) in
  record_result(r, 33, 2);
// test_34: unk_key (expect 3)
fn test_34(s: ints) -> ints =
  let b0 = ints_set(s, 400, 98) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 103) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 115) in
  let b5 = ints_set(b4, 405, 95) in
  let b6 = ints_set(b5, 406, 107) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 121) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 34, 3);
// test_35: unk_key_kv (expect 3)
fn test_35(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 107) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 119) in
  let b6 = ints_set(b5, 406, 110) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 49) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 35, 3);
// test_36: unk_key_eof (expect 3)
fn test_36(s: ints) -> ints =
  let b0 = ints_set(s, 400, 110) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 112) in
  let b3 = ints_set(b2, 403, 101) in
  let r = run_buf(b3, 4) in
  record_result(r, 36, 3);
// test_37: flag_with_eq (expect 4)
fn test_37(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 98) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 103) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 49) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 37, 4);
// test_38: flag_with_eq_ws (expect 4)
fn test_38(s: ints) -> ints =
  let b0 = ints_set(s, 400, 118) in
  let b1 = ints_set(b0, 401, 97) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 105) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 32) in
  let b9 = ints_set(b8, 409, 61) in
  let b10 = ints_set(b9, 410, 32) in
  let b11 = ints_set(b10, 411, 116) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 117) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 10) in
  let r = run_buf(b15, 16) in
  record_result(r, 38, 4);
// test_39: kv_missing_eq (expect 4)
fn test_39(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 10) in
  let r = run_buf(b5, 6) in
  record_result(r, 39, 4);
// test_40: kv_missing_eq_eof (expect 4)
fn test_40(s: ints) -> ints =
  let b0 = ints_set(s, 400, 107) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 121) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 98) in
  let r = run_buf(b5, 6) in
  record_result(r, 40, 4);
// test_41: leading_eq (expect 4)
fn test_41(s: ints) -> ints =
  let b0 = ints_set(s, 400, 61) in
  let b1 = ints_set(b0, 401, 102) in
  let b2 = ints_set(b1, 402, 111) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 10) in
  let r = run_buf(b4, 5) in
  record_result(r, 41, 4);
// test_42: bad_path_rel (expect 5)
fn test_42(s: ints) -> ints =
  let b0 = ints_set(s, 400, 107) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 121) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 98) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 116) in
  let b9 = ints_set(b8, 409, 99) in
  let b10 = ints_set(b9, 410, 47) in
  let b11 = ints_set(b10, 411, 107) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 98) in
  let b14 = ints_set(b13, 414, 53) in
  let b15 = ints_set(b14, 415, 46) in
  let b16 = ints_set(b15, 416, 107) in
  let b17 = ints_set(b16, 417, 101) in
  let b18 = ints_set(b17, 418, 121) in
  let b19 = ints_set(b18, 419, 116) in
  let b20 = ints_set(b19, 420, 97) in
  let b21 = ints_set(b20, 421, 98) in
  let b22 = ints_set(b21, 422, 10) in
  let r = run_buf(b22, 23) in
  record_result(r, 42, 5);
// test_43: bad_val_char_bang (expect 5)
fn test_43(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 66) in
  let b7 = ints_set(b6, 407, 65) in
  let b8 = ints_set(b7, 408, 68) in
  let b9 = ints_set(b8, 409, 33) in
  let b10 = ints_set(b9, 410, 79) in
  let b11 = ints_set(b10, 411, 82) in
  let b12 = ints_set(b11, 412, 71) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 43, 5);
// test_44: bad_val_char_dollar (expect 5)
fn test_44(s: ints) -> ints =
  let b0 = ints_set(s, 400, 116) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 107) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 95) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 105) in
  let b9 = ints_set(b8, 409, 102) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 116) in
  let b12 = ints_set(b11, 412, 105) in
  let b13 = ints_set(b12, 413, 109) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 51) in
  let b17 = ints_set(b16, 417, 54) in
  let b18 = ints_set(b17, 418, 36) in
  let b19 = ints_set(b18, 419, 48) in
  let b20 = ints_set(b19, 420, 10) in
  let r = run_buf(b20, 21) in
  record_result(r, 44, 5);
// test_45: missing_val_lf (expect 6)
fn test_45(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 45, 6);
// test_46: missing_val_eof (expect 6)
fn test_46(s: ints) -> ints =
  let b0 = ints_set(s, 400, 107) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 121) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 98) in
  let b6 = ints_set(b5, 406, 61) in
  let r = run_buf(b6, 7) in
  record_result(r, 46, 6);
// test_47: missing_val_ws_lf (expect 6)
fn test_47(s: ints) -> ints =
  let b0 = ints_set(s, 400, 116) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 107) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 95) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 105) in
  let b9 = ints_set(b8, 409, 102) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 116) in
  let b12 = ints_set(b11, 412, 105) in
  let b13 = ints_set(b12, 413, 109) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 32) in
  let b17 = ints_set(b16, 417, 32) in
  let b18 = ints_set(b17, 418, 32) in
  let b19 = ints_set(b18, 419, 10) in
  let r = run_buf(b19, 20) in
  record_result(r, 47, 6);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1347113538) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1347113538) in
  let t0 = test_0(s5) in
  let t1 = test_1(t0) in
  let t2 = test_2(t1) in
  let t3 = test_3(t2) in
  let t4 = test_4(t3) in
  let t5 = test_5(t4) in
  let t6 = test_6(t5) in
  let t7 = test_7(t6) in
  let t8 = test_8(t7) in
  let t9 = test_9(t8) in
  let t10 = test_10(t9) in
  let t11 = test_11(t10) in
  let t12 = test_12(t11) in
  let t13 = test_13(t12) in
  let t14 = test_14(t13) in
  let t15 = test_15(t14) in
  let t16 = test_16(t15) in
  let t17 = test_17(t16) in
  let t18 = test_18(t17) in
  let t19 = test_19(t18) in
  let t20 = test_20(t19) in
  let t21 = test_21(t20) in
  let t22 = test_22(t21) in
  let t23 = test_23(t22) in
  let t24 = test_24(t23) in
  let t25 = test_25(t24) in
  let t26 = test_26(t25) in
  let t27 = test_27(t26) in
  let t28 = test_28(t27) in
  let t29 = test_29(t28) in
  let t30 = test_30(t29) in
  let t31 = test_31(t30) in
  let t32 = test_32(t31) in
  let t33 = test_33(t32) in
  let t34 = test_34(t33) in
  let t35 = test_35(t34) in
  let t36 = test_36(t35) in
  let t37 = test_37(t36) in
  let t38 = test_38(t37) in
  let t39 = test_39(t38) in
  let t40 = test_40(t39) in
  let t41 = test_41(t40) in
  let t42 = test_42(t41) in
  let t43 = test_43(t42) in
  let t44 = test_44(t43) in
  let t45 = test_45(t44) in
  let t46 = test_46(t45) in
  let t47 = test_47(t46) in
  let pass_n = ints_get(t47, 1, 0) in
  let fail_n = ints_get(t47, 2, 0) in
  let all_ok = band(pass_n == 48 ? 1 : 0, fail_n == 0 ? 1 : 0) in
  ints_set(t47, 4, all_ok);
