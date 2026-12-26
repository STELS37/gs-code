// pam_cracklib_conf_etc_hdr_pure_gs_gate.gs
// Pure-GS zero-libc validator for Linux PAM pam_cracklib configuration
//
// Allowlisted keys (12):
//   Flag key (no '= value'): enforce_for_root
//   Absolute path key (/[A-Za-z0-9._/-]*): dictpath
//   Identifier keys ([A-Za-z0-9._-]+): retry, minlen, dcredit, ucredit, lcredit, ocredit, minclass, maxrepeat, maxclassrepeat, difok
// MAGIC = 0x5043524B ("PCRK" = 1346589259)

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
  band(h1 == 99198 ? 1 : 0, h2 == 951601 ? 1 : 0) == 1 ? 1 :
  band(h1 == 438856 ? 1 : 0, h2 == 940037 ? 1 : 0) == 1 ? 2 :
  band(h1 == 805477 ? 1 : 0, h2 == 712525 ? 1 : 0) == 1 ? 4 :
  band(h1 == 322790 ? 1 : 0, h2 == 13565 ? 1 : 0) == 1 ? 8 :
  band(h1 == 813625 ? 1 : 0, h2 == 677730 ? 1 : 0) == 1 ? 16 :
  band(h1 == 316679 ? 1 : 0, h2 == 789686 ? 1 : 0) == 1 ? 32 :
  band(h1 == 627412 ? 1 : 0, h2 == 559024 ? 1 : 0) == 1 ? 64 :
  band(h1 == 611630 ? 1 : 0, h2 == 789148 ? 1 : 0) == 1 ? 128 :
  band(h1 == 172196 ? 1 : 0, h2 == 507037 ? 1 : 0) == 1 ? 256 :
  band(h1 == 275546 ? 1 : 0, h2 == 840172 ? 1 : 0) == 1 ? 512 :
  band(h1 == 742529 ? 1 : 0, h2 == 505133 ? 1 : 0) == 1 ? 1024 :
  band(h1 == 271419 ? 1 : 0, h2 == 734441 ? 1 : 0) == 1 ? 2048 :
  0;

fn key_kind(h1: int, h2: int) -> int =
  band(h1 == 99198 ? 1 : 0, h2 == 951601 ? 1 : 0) == 1 ? 3 :
  band(h1 == 438856 ? 1 : 0, h2 == 940037 ? 1 : 0) == 1 ? 3 :
  band(h1 == 805477 ? 1 : 0, h2 == 712525 ? 1 : 0) == 1 ? 3 :
  band(h1 == 322790 ? 1 : 0, h2 == 13565 ? 1 : 0) == 1 ? 3 :
  band(h1 == 813625 ? 1 : 0, h2 == 677730 ? 1 : 0) == 1 ? 3 :
  band(h1 == 316679 ? 1 : 0, h2 == 789686 ? 1 : 0) == 1 ? 3 :
  band(h1 == 627412 ? 1 : 0, h2 == 559024 ? 1 : 0) == 1 ? 3 :
  band(h1 == 611630 ? 1 : 0, h2 == 789148 ? 1 : 0) == 1 ? 3 :
  band(h1 == 172196 ? 1 : 0, h2 == 507037 ? 1 : 0) == 1 ? 3 :
  band(h1 == 275546 ? 1 : 0, h2 == 840172 ? 1 : 0) == 1 ? 3 :
  band(h1 == 742529 ? 1 : 0, h2 == 505133 ? 1 : 0) == 1 ? 2 :
  band(h1 == 271419 ? 1 : 0, h2 == 734441 ? 1 : 0) == 1 ? 0 :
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
// test_3: comment_lf (expect 0)
fn test_3(s: ints) -> ints =
  let b0 = ints_set(s, 400, 35) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 10) in
  let r = run_buf(b4, 5) in
  record_result(r, 3, 0);
// test_4: comment_crlf (expect 0)
fn test_4(s: ints) -> ints =
  let b0 = ints_set(s, 400, 35) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 13) in
  let b5 = ints_set(b4, 405, 10) in
  let r = run_buf(b5, 6) in
  record_result(r, 4, 0);
// test_5: ws_comment (expect 0)
fn test_5(s: ints) -> ints =
  let b0 = ints_set(s, 400, 32) in
  let b1 = ints_set(b0, 401, 9) in
  let b2 = ints_set(b1, 402, 35) in
  let b3 = ints_set(b2, 403, 32) in
  let b4 = ints_set(b3, 404, 99) in
  let b5 = ints_set(b4, 405, 10) in
  let r = run_buf(b5, 6) in
  record_result(r, 5, 0);
// test_6: kv_retry (expect 0)
fn test_6(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 51) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 6, 0);
// test_7: kv_minlen (expect 0)
fn test_7(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 49) in
  let b8 = ints_set(b7, 408, 50) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 7, 0);
// test_8: kv_dcredit (expect 0)
fn test_8(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 99) in
  let b2 = ints_set(b1, 402, 114) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 45) in
  let b9 = ints_set(b8, 409, 49) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 8, 0);
// test_9: kv_ucredit (expect 0)
fn test_9(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 99) in
  let b2 = ints_set(b1, 402, 114) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 45) in
  let b9 = ints_set(b8, 409, 49) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 9, 0);
// test_10: kv_lcredit (expect 0)
fn test_10(s: ints) -> ints =
  let b0 = ints_set(s, 400, 108) in
  let b1 = ints_set(b0, 401, 99) in
  let b2 = ints_set(b1, 402, 114) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 45) in
  let b9 = ints_set(b8, 409, 49) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 10, 0);
// test_11: kv_ocredit (expect 0)
fn test_11(s: ints) -> ints =
  let b0 = ints_set(s, 400, 111) in
  let b1 = ints_set(b0, 401, 99) in
  let b2 = ints_set(b1, 402, 114) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 45) in
  let b9 = ints_set(b8, 409, 49) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 11, 0);
// test_12: kv_minclass (expect 0)
fn test_12(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 99) in
  let b4 = ints_set(b3, 404, 108) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 115) in
  let b7 = ints_set(b6, 407, 115) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 51) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 12, 0);
// test_13: kv_maxrepeat (expect 0)
fn test_13(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 97) in
  let b2 = ints_set(b1, 402, 120) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 112) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 97) in
  let b8 = ints_set(b7, 408, 116) in
  let b9 = ints_set(b8, 409, 61) in
  let b10 = ints_set(b9, 410, 50) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 13, 0);
// test_14: kv_maxclassrepeat (expect 0)
fn test_14(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 97) in
  let b2 = ints_set(b1, 402, 120) in
  let b3 = ints_set(b2, 403, 99) in
  let b4 = ints_set(b3, 404, 108) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 115) in
  let b7 = ints_set(b6, 407, 115) in
  let b8 = ints_set(b7, 408, 114) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 112) in
  let b11 = ints_set(b10, 411, 101) in
  let b12 = ints_set(b11, 412, 97) in
  let b13 = ints_set(b12, 413, 116) in
  let b14 = ints_set(b13, 414, 61) in
  let b15 = ints_set(b14, 415, 51) in
  let b16 = ints_set(b15, 416, 10) in
  let r = run_buf(b16, 17) in
  record_result(r, 14, 0);
// test_15: kv_difok (expect 0)
fn test_15(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 107) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 52) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 15, 0);
// test_16: kv_dictpath (expect 0)
fn test_16(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 112) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 104) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 47) in
  let b10 = ints_set(b9, 410, 100) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 16, 0);
// test_17: flag_enforce (expect 0)
fn test_17(s: ints) -> ints =
  let b0 = ints_set(s, 400, 101) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 102) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 95) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 10) in
  let r = run_buf(b16, 17) in
  record_result(r, 17, 0);
// test_18: multi_kv (expect 0)
fn test_18(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 50) in
  let b7 = ints_set(b6, 407, 10) in
  let b8 = ints_set(b7, 408, 109) in
  let b9 = ints_set(b8, 409, 105) in
  let b10 = ints_set(b9, 410, 110) in
  let b11 = ints_set(b10, 411, 108) in
  let b12 = ints_set(b11, 412, 101) in
  let b13 = ints_set(b12, 413, 110) in
  let b14 = ints_set(b13, 414, 61) in
  let b15 = ints_set(b14, 415, 49) in
  let b16 = ints_set(b15, 416, 52) in
  let b17 = ints_set(b16, 417, 10) in
  let b18 = ints_set(b17, 418, 100) in
  let b19 = ints_set(b18, 419, 105) in
  let b20 = ints_set(b19, 420, 102) in
  let b21 = ints_set(b20, 421, 111) in
  let b22 = ints_set(b21, 422, 107) in
  let b23 = ints_set(b22, 423, 61) in
  let b24 = ints_set(b23, 424, 51) in
  let b25 = ints_set(b24, 425, 10) in
  let r = run_buf(b25, 26) in
  record_result(r, 18, 0);
// test_19: kv_ws_eq (expect 0)
fn test_19(s: ints) -> ints =
  let b0 = ints_set(s, 400, 32) in
  let b1 = ints_set(b0, 401, 109) in
  let b2 = ints_set(b1, 402, 105) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 108) in
  let b5 = ints_set(b4, 405, 101) in
  let b6 = ints_set(b5, 406, 110) in
  let b7 = ints_set(b6, 407, 32) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 32) in
  let b10 = ints_set(b9, 410, 49) in
  let b11 = ints_set(b10, 411, 48) in
  let b12 = ints_set(b11, 412, 32) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 19, 0);
// test_20: kv_inline_c (expect 0)
fn test_20(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 51) in
  let b7 = ints_set(b6, 407, 32) in
  let b8 = ints_set(b7, 408, 35) in
  let b9 = ints_set(b8, 409, 32) in
  let b10 = ints_set(b9, 410, 99) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 20, 0);
// test_21: flag_inline_c (expect 0)
fn test_21(s: ints) -> ints =
  let b0 = ints_set(s, 400, 101) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 102) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 95) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 32) in
  let b17 = ints_set(b16, 417, 35) in
  let b18 = ints_set(b17, 418, 32) in
  let b19 = ints_set(b18, 419, 99) in
  let b20 = ints_set(b19, 420, 10) in
  let r = run_buf(b20, 21) in
  record_result(r, 21, 0);
// test_22: flag_no_lf (expect 0)
fn test_22(s: ints) -> ints =
  let b0 = ints_set(s, 400, 101) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 102) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 95) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 116) in
  let r = run_buf(b15, 16) in
  record_result(r, 22, 0);
// test_23: kv_no_lf (expect 0)
fn test_23(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 56) in
  let r = run_buf(b7, 8) in
  record_result(r, 23, 0);
// test_24: mixed_eol (expect 0)
fn test_24(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 51) in
  let b7 = ints_set(b6, 407, 13) in
  let b8 = ints_set(b7, 408, 10) in
  let b9 = ints_set(b8, 409, 109) in
  let b10 = ints_set(b9, 410, 105) in
  let b11 = ints_set(b10, 411, 110) in
  let b12 = ints_set(b11, 412, 108) in
  let b13 = ints_set(b12, 413, 101) in
  let b14 = ints_set(b13, 414, 110) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 56) in
  let b17 = ints_set(b16, 417, 10) in
  let b18 = ints_set(b17, 418, 100) in
  let b19 = ints_set(b18, 419, 105) in
  let b20 = ints_set(b19, 420, 102) in
  let b21 = ints_set(b20, 421, 111) in
  let b22 = ints_set(b21, 422, 107) in
  let b23 = ints_set(b22, 423, 61) in
  let b24 = ints_set(b23, 424, 50) in
  let b25 = ints_set(b24, 425, 13) in
  let b26 = ints_set(b25, 426, 10) in
  let r = run_buf(b26, 27) in
  record_result(r, 24, 0);
// test_25: dup_retry (expect 2)
fn test_25(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 49) in
  let b7 = ints_set(b6, 407, 10) in
  let b8 = ints_set(b7, 408, 114) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 121) in
  let b13 = ints_set(b12, 413, 61) in
  let b14 = ints_set(b13, 414, 50) in
  let b15 = ints_set(b14, 415, 10) in
  let r = run_buf(b15, 16) in
  record_result(r, 25, 2);
// test_26: dup_minlen (expect 2)
fn test_26(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 56) in
  let b8 = ints_set(b7, 408, 10) in
  let b9 = ints_set(b8, 409, 109) in
  let b10 = ints_set(b9, 410, 105) in
  let b11 = ints_set(b10, 411, 110) in
  let b12 = ints_set(b11, 412, 108) in
  let b13 = ints_set(b12, 413, 101) in
  let b14 = ints_set(b13, 414, 110) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 49) in
  let b17 = ints_set(b16, 417, 50) in
  let b18 = ints_set(b17, 418, 10) in
  let r = run_buf(b18, 19) in
  record_result(r, 26, 2);
// test_27: dup_dcredit (expect 2)
fn test_27(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 99) in
  let b2 = ints_set(b1, 402, 114) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 48) in
  let b9 = ints_set(b8, 409, 10) in
  let b10 = ints_set(b9, 410, 100) in
  let b11 = ints_set(b10, 411, 99) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 101) in
  let b14 = ints_set(b13, 414, 100) in
  let b15 = ints_set(b14, 415, 105) in
  let b16 = ints_set(b15, 416, 116) in
  let b17 = ints_set(b16, 417, 61) in
  let b18 = ints_set(b17, 418, 45) in
  let b19 = ints_set(b18, 419, 49) in
  let b20 = ints_set(b19, 420, 10) in
  let r = run_buf(b20, 21) in
  record_result(r, 27, 2);
// test_28: dup_dictpath (expect 2)
fn test_28(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 112) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 104) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 47) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 10) in
  let b12 = ints_set(b11, 412, 100) in
  let b13 = ints_set(b12, 413, 105) in
  let b14 = ints_set(b13, 414, 99) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 112) in
  let b17 = ints_set(b16, 417, 97) in
  let b18 = ints_set(b17, 418, 116) in
  let b19 = ints_set(b18, 419, 104) in
  let b20 = ints_set(b19, 420, 61) in
  let b21 = ints_set(b20, 421, 47) in
  let b22 = ints_set(b21, 422, 98) in
  let b23 = ints_set(b22, 423, 10) in
  let r = run_buf(b23, 24) in
  record_result(r, 28, 2);
// test_29: dup_flag (expect 2)
fn test_29(s: ints) -> ints =
  let b0 = ints_set(s, 400, 101) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 102) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 95) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 10) in
  let b17 = ints_set(b16, 417, 101) in
  let b18 = ints_set(b17, 418, 110) in
  let b19 = ints_set(b18, 419, 102) in
  let b20 = ints_set(b19, 420, 111) in
  let b21 = ints_set(b20, 421, 114) in
  let b22 = ints_set(b21, 422, 99) in
  let b23 = ints_set(b22, 423, 101) in
  let b24 = ints_set(b23, 424, 95) in
  let b25 = ints_set(b24, 425, 102) in
  let b26 = ints_set(b25, 426, 111) in
  let b27 = ints_set(b26, 427, 114) in
  let b28 = ints_set(b27, 428, 95) in
  let b29 = ints_set(b28, 429, 114) in
  let b30 = ints_set(b29, 430, 111) in
  let b31 = ints_set(b30, 431, 111) in
  let b32 = ints_set(b31, 432, 116) in
  let b33 = ints_set(b32, 433, 10) in
  let r = run_buf(b33, 34) in
  record_result(r, 29, 2);
// test_30: dup_crlf (expect 2)
fn test_30(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 107) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 50) in
  let b7 = ints_set(b6, 407, 13) in
  let b8 = ints_set(b7, 408, 10) in
  let b9 = ints_set(b8, 409, 100) in
  let b10 = ints_set(b9, 410, 105) in
  let b11 = ints_set(b10, 411, 102) in
  let b12 = ints_set(b11, 412, 111) in
  let b13 = ints_set(b12, 413, 107) in
  let b14 = ints_set(b13, 414, 61) in
  let b15 = ints_set(b14, 415, 51) in
  let b16 = ints_set(b15, 416, 13) in
  let b17 = ints_set(b16, 417, 10) in
  let r = run_buf(b17, 18) in
  record_result(r, 30, 2);
// test_31: dup_after_c (expect 2)
fn test_31(s: ints) -> ints =
  let b0 = ints_set(s, 400, 35) in
  let b1 = ints_set(b0, 401, 99) in
  let b2 = ints_set(b1, 402, 10) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 121) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 49) in
  let b10 = ints_set(b9, 410, 10) in
  let b11 = ints_set(b10, 411, 35) in
  let b12 = ints_set(b11, 412, 100) in
  let b13 = ints_set(b12, 413, 10) in
  let b14 = ints_set(b13, 414, 114) in
  let b15 = ints_set(b14, 415, 101) in
  let b16 = ints_set(b15, 416, 116) in
  let b17 = ints_set(b16, 417, 114) in
  let b18 = ints_set(b17, 418, 121) in
  let b19 = ints_set(b18, 419, 61) in
  let b20 = ints_set(b19, 420, 50) in
  let b21 = ints_set(b20, 421, 10) in
  let r = run_buf(b21, 22) in
  record_result(r, 31, 2);
// test_32: unk_flag (expect 3)
fn test_32(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 107) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 119) in
  let b6 = ints_set(b5, 406, 110) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 32, 3);
// test_33: unk_kv (expect 3)
fn test_33(s: ints) -> ints =
  let b0 = ints_set(s, 400, 102) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 111) in
  let b3 = ints_set(b2, 403, 61) in
  let b4 = ints_set(b3, 404, 98) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 33, 3);
// test_34: unk_pfx (expect 3)
fn test_34(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 115) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 56) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 34, 3);
// test_35: flag_eq (expect 4)
fn test_35(s: ints) -> ints =
  let b0 = ints_set(s, 400, 101) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 102) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 95) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 61) in
  let b17 = ints_set(b16, 417, 49) in
  let b18 = ints_set(b17, 418, 10) in
  let r = run_buf(b18, 19) in
  record_result(r, 35, 4);
// test_36: flag_eq_empty (expect 4)
fn test_36(s: ints) -> ints =
  let b0 = ints_set(s, 400, 101) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 102) in
  let b9 = ints_set(b8, 409, 111) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 95) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 116) in
  let b16 = ints_set(b15, 416, 61) in
  let b17 = ints_set(b16, 417, 10) in
  let r = run_buf(b17, 18) in
  record_result(r, 36, 4);
// test_37: kv_no_eq (expect 4)
fn test_37(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 37, 4);
// test_38: kv_no_val_lf (expect 6)
fn test_38(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 38, 6);
// test_39: kv_no_val_eof (expect 6)
fn test_39(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 112) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 104) in
  let b8 = ints_set(b7, 408, 61) in
  let r = run_buf(b8, 9) in
  record_result(r, 39, 6);
// test_40: leading_eq (expect 4)
fn test_40(s: ints) -> ints =
  let b0 = ints_set(s, 400, 61) in
  let b1 = ints_set(b0, 401, 118) in
  let b2 = ints_set(b1, 402, 10) in
  let r = run_buf(b2, 3) in
  record_result(r, 40, 4);
// test_41: path_rel (expect 5)
fn test_41(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 112) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 104) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 117) in
  let b10 = ints_set(b9, 410, 115) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 47) in
  let b13 = ints_set(b12, 413, 115) in
  let b14 = ints_set(b13, 414, 104) in
  let b15 = ints_set(b14, 415, 97) in
  let b16 = ints_set(b15, 416, 114) in
  let b17 = ints_set(b16, 417, 101) in
  let b18 = ints_set(b17, 418, 10) in
  let r = run_buf(b18, 19) in
  record_result(r, 41, 5);
// test_42: path_bad (expect 5)
fn test_42(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 112) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 104) in
  let b8 = ints_set(b7, 408, 61) in
  let b9 = ints_set(b8, 409, 47) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 36) in
  let b12 = ints_set(b11, 412, 98) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 42, 5);
// test_43: val_bad (expect 5)
fn test_43(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 51) in
  let b7 = ints_set(b6, 407, 64) in
  let b8 = ints_set(b7, 408, 120) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 43, 5);
// test_44: bare_cr_mid (expect 1)
fn test_44(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 49) in
  let b7 = ints_set(b6, 407, 13) in
  let b8 = ints_set(b7, 408, 109) in
  let b9 = ints_set(b8, 409, 105) in
  let b10 = ints_set(b9, 410, 110) in
  let b11 = ints_set(b10, 411, 108) in
  let b12 = ints_set(b11, 412, 101) in
  let b13 = ints_set(b12, 413, 110) in
  let b14 = ints_set(b13, 414, 61) in
  let b15 = ints_set(b14, 415, 56) in
  let b16 = ints_set(b15, 416, 10) in
  let r = run_buf(b16, 17) in
  record_result(r, 44, 1);
// test_45: bare_cr_eof (expect 1)
fn test_45(s: ints) -> ints =
  let b0 = ints_set(s, 400, 100) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 102) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 107) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 50) in
  let b7 = ints_set(b6, 407, 13) in
  let r = run_buf(b7, 8) in
  record_result(r, 45, 1);
// test_46: nul_byte (expect 1)
fn test_46(s: ints) -> ints =
  let b0 = ints_set(s, 400, 114) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 121) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 49) in
  let b7 = ints_set(b6, 407, 0) in
  let b8 = ints_set(b7, 408, 10) in
  let r = run_buf(b8, 9) in
  record_result(r, 46, 1);
// test_47: del_byte (expect 1)
fn test_47(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 108) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 56) in
  let b8 = ints_set(b7, 408, 127) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1346589259) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1346589259) in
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
