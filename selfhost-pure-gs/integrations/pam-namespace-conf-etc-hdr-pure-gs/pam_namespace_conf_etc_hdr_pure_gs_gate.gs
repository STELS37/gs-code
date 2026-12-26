// pam_namespace_conf_etc_hdr_pure_gs_gate.gs
// Pure-GS zero-libc validator for Linux PAM /etc/security/namespace.conf configuration
//
// Allowlisted keys (12):
//   Flag keys (no '= value'): shared, create, noinit
//   Absolute path keys (/[A-Za-z0-9._/-]*): polydir, instance_prefix, iscript
//   Identifier keys ([A-Za-z0-9._-]+): method, user, group
//   List/context keys ([A-Za-z0-9._:,+-]+): list_of_users, level, context
// MAGIC = 0x504E5343 ("PNSC" = 1347310403)
//
// Output ABI (s:ints, nw=8192):
//   s[0] = 1347310403 ("PNSC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==48 and FAIL==0)
//   s[5] = TEST_MAGIC (1347310403)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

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
fn is_listctx_char(b: int) -> int =
  let extra = bor(b == 58 ? 1 : 0, bor(b == 44 ? 1 : 0, b == 43 ? 1 : 0)) in
  bor(is_ident_char(b), extra);

fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lo = band(b < 32 ? 1 : 0, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn key_bit(h1: int, h2: int) -> int =
  band(h1 == 421186 ? 1 : 0, h2 == 778292 ? 1 : 0) == 1 ? 1 :
  band(h1 == 574905 ? 1 : 0, h2 == 459629 ? 1 : 0) == 1 ? 2 :
  band(h1 == 919986 ? 1 : 0, h2 == 399967 ? 1 : 0) == 1 ? 4 :
  band(h1 == 246222 ? 1 : 0, h2 == 287628 ? 1 : 0) == 1 ? 8 :
  band(h1 == 299107 ? 1 : 0, h2 == 142271 ? 1 : 0) == 1 ? 16 :
  band(h1 == 323059 ? 1 : 0, h2 == 698162 ? 1 : 0) == 1 ? 32 :
  band(h1 == 559596 ? 1 : 0, h2 == 42959 ? 1 : 0) == 1 ? 64 :
  band(h1 == 607456 ? 1 : 0, h2 == 719279 ? 1 : 0) == 1 ? 128 :
  band(h1 == 908204 ? 1 : 0, h2 == 627977 ? 1 : 0) == 1 ? 256 :
  band(h1 == 181635 ? 1 : 0, h2 == 767198 ? 1 : 0) == 1 ? 512 :
  band(h1 == 462128 ? 1 : 0, h2 == 892589 ? 1 : 0) == 1 ? 1024 :
  band(h1 == 915142 ? 1 : 0, h2 == 988801 ? 1 : 0) == 1 ? 2048 :
  0;

fn key_kind(h1: int, h2: int) -> int =
  band(h1 == 421186 ? 1 : 0, h2 == 778292 ? 1 : 0) == 1 ? 2 :
  band(h1 == 574905 ? 1 : 0, h2 == 459629 ? 1 : 0) == 1 ? 2 :
  band(h1 == 919986 ? 1 : 0, h2 == 399967 ? 1 : 0) == 1 ? 3 :
  band(h1 == 246222 ? 1 : 0, h2 == 287628 ? 1 : 0) == 1 ? 4 :
  band(h1 == 299107 ? 1 : 0, h2 == 142271 ? 1 : 0) == 1 ? 3 :
  band(h1 == 323059 ? 1 : 0, h2 == 698162 ? 1 : 0) == 1 ? 3 :
  band(h1 == 559596 ? 1 : 0, h2 == 42959 ? 1 : 0) == 1 ? 4 :
  band(h1 == 607456 ? 1 : 0, h2 == 719279 ? 1 : 0) == 1 ? 4 :
  band(h1 == 908204 ? 1 : 0, h2 == 627977 ? 1 : 0) == 1 ? 0 :
  band(h1 == 181635 ? 1 : 0, h2 == 767198 ? 1 : 0) == 1 ? 0 :
  band(h1 == 462128 ? 1 : 0, h2 == 892589 ? 1 : 0) == 1 ? 0 :
  band(h1 == 915142 ? 1 : 0, h2 == 988801 ? 1 : 0) == 1 ? 2 :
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
  let p7_err = band(ok, band(ph0 == 7 ? 1 : 0, bnot(is_lf))) in
  let p7_ok = band(ok, band(ph0 == 7 ? 1 : 0, is_lf)) in
  let e_ctl = band(ok, is_ctl(b)) in
  let eol = band(ok, is_lf) in
  let cr = band(ok, band(bnot(p7_err), is_cr)) in
  let reg = band(ok, band(bnot(e_ctl), band(bnot(p7_err), band(bnot(eol), bnot(cr))))) in
  let eph = p7_ok == 1 ? prev_ph : ph0 in
  let e_in_key = band(eol, eph == 1 ? 1 : 0) in
  let rbit = e_in_key == 1 ? key_bit(kh1_0, kh2_0) : pbit0 in
  let rknd = e_in_key == 1 ? key_kind(kh1_0, kh2_0) : pknd0 in
  let is_flag_e = rknd == 0 ? 1 : 0 in
  let e_unk_e = band(e_in_key, rbit == 0 ? 1 : 0) in
  let e_dup_e = band(band(e_in_key, rbit > 0 ? 1 : 0), has_bit(seen0, rbit)) in
  let e_miss_e = band(eol, bor(band(bor(eph == 1 ? 1 : 0, eph == 2 ? 1 : 0), bnot(is_flag_e)), eph == 3 ? 1 : 0)) in
  let e_ok_rule = band(eol, bor(band(bor(eph == 1 ? 1 : 0, eph == 2 ? 1 : 0), is_flag_e), bor(eph == 4 ? 1 : 0, eph == 5 ? 1 : 0))) in
  let d0 = band(reg, ph0 == 0 ? 1 : 0) in
  let d0_h = band(d0, is_hash) in
  let d0_k = band(d0, band(bnot(ws), bnot(is_hash))) in
  let d1 = band(reg, ph0 == 1 ? 1 : 0) in
  let d1_end = band(d1, bor(ws, is_eq)) in
  let d1_eq = band(d1, is_eq) in
  let d1_k = band(d1, band(bnot(ws), bnot(is_eq))) in
  let kbit_1 = key_bit(kh1_0, kh2_0) in
  let kknd_1 = key_kind(kh1_0, kh2_0) in
  let e_unk_1 = band(d1_end, kbit_1 == 0 ? 1 : 0) in
  let e_dup_1 = band(band(d1_end, kbit_1 > 0 ? 1 : 0), has_bit(seen0, kbit_1)) in
  let e_flag_eq_1 = band(d1_eq, kknd_1 == 0 ? 1 : 0) in
  let d2 = band(reg, ph0 == 2 ? 1 : 0) in
  let d2_eq = band(d2, is_eq) in
  let d2_bad = band(d2, band(bnot(ws), bnot(is_eq))) in
  let e_flag_eq_2 = band(d2_eq, pknd0 == 0 ? 1 : 0) in
  let d3 = band(reg, ph0 == 3 ? 1 : 0) in
  let d3_v = band(d3, bnot(ws)) in
  let d4 = band(reg, ph0 == 4 ? 1 : 0) in
  let d4_w = band(d4, ws) in
  let d4_v = band(d4, bnot(ws)) in
  let d5 = band(reg, ph0 == 5 ? 1 : 0) in
  let d5_bad = band(d5, bnot(ws)) in
  let bad_path_start = band(d3_v, band(pknd0 == 2 ? 1 : 0, bnot(b == 47 ? 1 : 0))) in
  let bad_path_ch = band(d4_v, band(pknd0 == 2 ? 1 : 0, bnot(is_path_char(b)))) in
  let bad_ident_v = band(bor(d3_v, d4_v), band(pknd0 == 3 ? 1 : 0, bnot(is_ident_char(b)))) in
  let bad_listctx_v = band(bor(d3_v, d4_v), band(pknd0 == 4 ? 1 : 0, bnot(is_listctx_char(b)))) in
  let e_bad_v = bor(bor(bad_ident_v, bad_listctx_v), bor(bad_path_start, bad_path_ch)) in
  let next_err = err0 > 0 ? err0 :
    (e_ctl == 1 ? 1 :
    (p7_err == 1 ? 2 :
    (bor(e_unk_1, e_unk_e) == 1 ? 8 :
    (bor(e_dup_1, e_dup_e) == 1 ? 6 :
    (bor(bor(e_flag_eq_1, e_flag_eq_2), bor(bor(d2_bad, d5_bad), e_miss_e)) == 1 ? 3 :
    (e_bad_v == 1 ? 4 : 0)))))) in
  let next_ph = eol == 1 ? 0 :
    (cr == 1 ? 7 :
    (d0_h == 1 ? 6 :
    (d0_k == 1 ? 1 :
    (d1_eq == 1 ? 3 :
    (d1_end == 1 ? 2 :
    (d2_eq == 1 ? 3 :
    (d3_v == 1 ? 4 :
    (d4_w == 1 ? 5 : ph0)))))))) in
  let next_prev = cr == 1 ? ph0 : prev_ph in
  let next_seen = band(e_ok_rule, rbit > 0 ? 1 : 0) == 1 ? (seen0 + rbit) : seen0 in
  let next_pbit = eol == 1 ? 0 : (d1_end == 1 ? kbit_1 : pbit0) in
  let next_pknd = eol == 1 ? 0 : (d1_end == 1 ? kknd_1 : pknd0) in
  let next_kh1 = eol == 1 ? 17 : (d0_k == 1 ? hstep(17, b) : (d1_k == 1 ? hstep(kh1_0, b) : kh1_0)) in
  let next_kh2 = eol == 1 ? 37 : (d0_k == 1 ? hstep2(37, b) : (d1_k == 1 ? hstep2(kh2_0, b) : kh2_0)) in
  let next_rc = e_ok_rule == 1 ? (rc0 + 1) : rc0 in
  let s0 = ints_set(s, 10, next_err) in
  let s1 = ints_set(s0, 11, next_ph) in
  let s2 = ints_set(s1, 12, next_prev) in
  let s3 = ints_set(s2, 13, next_seen) in
  let s4 = ints_set(s3, 14, next_pbit) in
  let s5 = ints_set(s4, 15, next_pknd) in
  let s6 = ints_set(s5, 16, next_kh1) in
  let s7 = ints_set(s6, 17, next_kh2) in
  ints_set(s7, 18, next_rc);

fn run_buf(s: ints, n: int) -> ints =
  let ov = n > 4096 ? 1 : 0 in
  let s0 = ints_set(s, 10, ov == 1 ? 7 : 0) in
  let s1 = ints_set(s0, 11, 0) in
  let s2 = ints_set(s1, 12, 0) in
  let s3 = ints_set(s2, 13, 0) in
  let s4 = ints_set(s3, 14, 0) in
  let s5 = ints_set(s4, 15, 0) in
  let s6 = ints_set(s5, 16, 17) in
  let s7 = ints_set(s6, 17, 37) in
  let s8 = ints_set(s7, 18, 0) in
  let c = ov == 1 ? 0 : n in
  let s9 = iterate(step_byte, c, s8, 0) in
  let s10 = ints_set(s9, 400 + c, 10) in
  let s11 = step_byte(s10, c, 0) in
  let err_f = ints_get(s11, 10, 0) in
  let rc_f = ints_get(s11, 18, 0) in
  let res = err_f > 0 ? err_f : (rc_f == 0 ? 5 : 0) in
  ints_set(s11, 20, res);

fn record_result(s: ints, idx: int, exp: int) -> ints =
  let got = ints_get(s, 20, 0) in
  let ok = got == exp ? 1 : 0 in
  let s0 = ints_set(s, 100 + idx, ok) in
  let p = ints_get(s0, 1, 0) in
  let f = ints_get(s0, 2, 0) in
  let s1 = ints_set(s0, 1, ok == 1 ? (p + 1) : p) in
  ints_set(s1, 2, ok == 1 ? f : (f + 1));

// test_0: polydir_tmp (expect 0)
fn test_0(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 109) in
  let b11 = ints_set(b10, 411, 112) in
  let b12 = ints_set(b11, 412, 10) in
  let r = run_buf(b12, 13) in
  record_result(r, 0, 0);

// test_1: polydir_no_nl (expect 0)
fn test_1(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 118) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 47) in
  let b13 = ints_set(b12, 413, 116) in
  let b14 = ints_set(b13, 414, 109) in
  let b15 = ints_set(b14, 415, 112) in
  let r = run_buf(b15, 16) in
  record_result(r, 1, 0);

// test_2: instance_prefix_abs (expect 0)
fn test_2(s: ints) -> ints =
  let b0 = ints_set(s, 400, 105) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 115) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 99) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 95) in
  let b9 = ints_set(b8, 409, 112) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 101) in
  let b12 = ints_set(b11, 412, 102) in
  let b13 = ints_set(b12, 413, 105) in
  let b14 = ints_set(b13, 414, 120) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 47) in
  let b17 = ints_set(b16, 417, 116) in
  let b18 = ints_set(b17, 418, 109) in
  let b19 = ints_set(b18, 419, 112) in
  let b20 = ints_set(b19, 420, 47) in
  let b21 = ints_set(b20, 421, 116) in
  let b22 = ints_set(b21, 422, 109) in
  let b23 = ints_set(b22, 423, 112) in
  let b24 = ints_set(b23, 424, 45) in
  let b25 = ints_set(b24, 425, 105) in
  let b26 = ints_set(b25, 426, 110) in
  let b27 = ints_set(b26, 427, 115) in
  let b28 = ints_set(b27, 428, 116) in
  let b29 = ints_set(b28, 429, 47) in
  let b30 = ints_set(b29, 430, 10) in
  let r = run_buf(b30, 31) in
  record_result(r, 2, 0);

// test_3: iscript_abs (expect 0)
fn test_3(s: ints) -> ints =
  let b0 = ints_set(s, 400, 105) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 112) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 99) in
  let b12 = ints_set(b11, 412, 47) in
  let b13 = ints_set(b12, 413, 115) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 99) in
  let b16 = ints_set(b15, 416, 117) in
  let b17 = ints_set(b16, 417, 114) in
  let b18 = ints_set(b17, 418, 105) in
  let b19 = ints_set(b18, 419, 116) in
  let b20 = ints_set(b19, 420, 121) in
  let b21 = ints_set(b20, 421, 47) in
  let b22 = ints_set(b21, 422, 110) in
  let b23 = ints_set(b22, 423, 97) in
  let b24 = ints_set(b23, 424, 109) in
  let b25 = ints_set(b24, 425, 101) in
  let b26 = ints_set(b25, 426, 115) in
  let b27 = ints_set(b26, 427, 112) in
  let b28 = ints_set(b27, 428, 97) in
  let b29 = ints_set(b28, 429, 99) in
  let b30 = ints_set(b29, 430, 101) in
  let b31 = ints_set(b30, 431, 46) in
  let b32 = ints_set(b31, 432, 105) in
  let b33 = ints_set(b32, 433, 110) in
  let b34 = ints_set(b33, 434, 105) in
  let b35 = ints_set(b34, 435, 116) in
  let b36 = ints_set(b35, 436, 10) in
  let r = run_buf(b36, 37) in
  record_result(r, 3, 0);

// test_4: method_user (expect 0)
fn test_4(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 104) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 117) in
  let b8 = ints_set(b7, 408, 115) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 4, 0);

// test_5: method_context (expect 0)
fn test_5(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 104) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 99) in
  let b8 = ints_set(b7, 408, 111) in
  let b9 = ints_set(b8, 409, 110) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 101) in
  let b12 = ints_set(b11, 412, 120) in
  let b13 = ints_set(b12, 413, 116) in
  let b14 = ints_set(b13, 414, 10) in
  let r = run_buf(b14, 15) in
  record_result(r, 5, 0);

// test_6: list_of_users_csv (expect 0)
fn test_6(s: ints) -> ints =
  let b0 = ints_set(s, 400, 108) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 115) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 95) in
  let b5 = ints_set(b4, 405, 111) in
  let b6 = ints_set(b5, 406, 102) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 115) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 115) in
  let b13 = ints_set(b12, 413, 61) in
  let b14 = ints_set(b13, 414, 114) in
  let b15 = ints_set(b14, 415, 111) in
  let b16 = ints_set(b15, 416, 111) in
  let b17 = ints_set(b16, 417, 116) in
  let b18 = ints_set(b17, 418, 44) in
  let b19 = ints_set(b18, 419, 97) in
  let b20 = ints_set(b19, 420, 100) in
  let b21 = ints_set(b20, 421, 109) in
  let b22 = ints_set(b21, 422, 10) in
  let r = run_buf(b22, 23) in
  record_result(r, 6, 0);

// test_7: user_alice (expect 0)
fn test_7(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 101) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 61) in
  let b5 = ints_set(b4, 405, 97) in
  let b6 = ints_set(b5, 406, 108) in
  let b7 = ints_set(b6, 407, 105) in
  let b8 = ints_set(b7, 408, 99) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 7, 0);

// test_8: group_wheel (expect 0)
fn test_8(s: ints) -> ints =
  let b0 = ints_set(s, 400, 103) in
  let b1 = ints_set(b0, 401, 114) in
  let b2 = ints_set(b1, 402, 111) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 112) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 119) in
  let b7 = ints_set(b6, 407, 104) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 108) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 8, 0);

// test_9: level_selinux (expect 0)
fn test_9(s: ints) -> ints =
  let b0 = ints_set(s, 400, 108) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 118) in
  let b3 = ints_set(b2, 403, 101) in
  let b4 = ints_set(b3, 404, 108) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 115) in
  let b7 = ints_set(b6, 407, 48) in
  let b8 = ints_set(b7, 408, 58) in
  let b9 = ints_set(b8, 409, 99) in
  let b10 = ints_set(b9, 410, 48) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 9, 0);

// test_10: context_selinux (expect 0)
fn test_10(s: ints) -> ints =
  let b0 = ints_set(s, 400, 99) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 120) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 115) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 95) in
  let b13 = ints_set(b12, 413, 117) in
  let b14 = ints_set(b13, 414, 58) in
  let b15 = ints_set(b14, 415, 117) in
  let b16 = ints_set(b15, 416, 115) in
  let b17 = ints_set(b16, 417, 101) in
  let b18 = ints_set(b17, 418, 114) in
  let b19 = ints_set(b18, 419, 95) in
  let b20 = ints_set(b19, 420, 114) in
  let b21 = ints_set(b20, 421, 58) in
  let b22 = ints_set(b21, 422, 117) in
  let b23 = ints_set(b22, 423, 115) in
  let b24 = ints_set(b23, 424, 101) in
  let b25 = ints_set(b24, 425, 114) in
  let b26 = ints_set(b25, 426, 95) in
  let b27 = ints_set(b26, 427, 116) in
  let b28 = ints_set(b27, 428, 58) in
  let b29 = ints_set(b28, 429, 115) in
  let b30 = ints_set(b29, 430, 48) in
  let b31 = ints_set(b30, 431, 10) in
  let r = run_buf(b31, 32) in
  record_result(r, 10, 0);

// test_11: shared_flag (expect 0)
fn test_11(s: ints) -> ints =
  let b0 = ints_set(s, 400, 115) in
  let b1 = ints_set(b0, 401, 104) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 11, 0);

// test_12: create_flag (expect 0)
fn test_12(s: ints) -> ints =
  let b0 = ints_set(s, 400, 99) in
  let b1 = ints_set(b0, 401, 114) in
  let b2 = ints_set(b1, 402, 101) in
  let b3 = ints_set(b2, 403, 97) in
  let b4 = ints_set(b3, 404, 116) in
  let b5 = ints_set(b4, 405, 101) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 12, 0);

// test_13: noinit_flag (expect 0)
fn test_13(s: ints) -> ints =
  let b0 = ints_set(s, 400, 110) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 105) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 13, 0);

// test_14: polydir_root (expect 0)
fn test_14(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 14, 0);

// test_15: method_level (expect 0)
fn test_15(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 104) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 118) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 108) in
  let b12 = ints_set(b11, 412, 10) in
  let r = run_buf(b12, 13) in
  record_result(r, 15, 0);

// test_16: list_single (expect 0)
fn test_16(s: ints) -> ints =
  let b0 = ints_set(s, 400, 108) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 115) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 95) in
  let b5 = ints_set(b4, 405, 111) in
  let b6 = ints_set(b5, 406, 102) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 115) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 115) in
  let b13 = ints_set(b12, 413, 61) in
  let b14 = ints_set(b13, 414, 114) in
  let b15 = ints_set(b14, 415, 111) in
  let b16 = ints_set(b15, 416, 111) in
  let b17 = ints_set(b16, 417, 116) in
  let b18 = ints_set(b17, 418, 10) in
  let r = run_buf(b18, 19) in
  record_result(r, 16, 0);

// test_17: ws_around_eq (expect 0)
fn test_17(s: ints) -> ints =
  let b0 = ints_set(s, 400, 32) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 112) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 108) in
  let b5 = ints_set(b4, 405, 121) in
  let b6 = ints_set(b5, 406, 100) in
  let b7 = ints_set(b6, 407, 105) in
  let b8 = ints_set(b7, 408, 114) in
  let b9 = ints_set(b8, 409, 32) in
  let b10 = ints_set(b9, 410, 61) in
  let b11 = ints_set(b10, 411, 32) in
  let b12 = ints_set(b11, 412, 47) in
  let b13 = ints_set(b12, 413, 116) in
  let b14 = ints_set(b13, 414, 109) in
  let b15 = ints_set(b14, 415, 112) in
  let b16 = ints_set(b15, 416, 32) in
  let b17 = ints_set(b16, 417, 9) in
  let b18 = ints_set(b17, 418, 10) in
  let r = run_buf(b18, 19) in
  record_result(r, 17, 0);

// test_18: crlf_multi (expect 0)
fn test_18(s: ints) -> ints =
  let b0 = ints_set(s, 400, 35) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 97) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 101) in
  let b6 = ints_set(b5, 406, 115) in
  let b7 = ints_set(b6, 407, 112) in
  let b8 = ints_set(b7, 408, 97) in
  let b9 = ints_set(b8, 409, 99) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 46) in
  let b12 = ints_set(b11, 412, 99) in
  let b13 = ints_set(b12, 413, 111) in
  let b14 = ints_set(b13, 414, 110) in
  let b15 = ints_set(b14, 415, 102) in
  let b16 = ints_set(b15, 416, 13) in
  let b17 = ints_set(b16, 417, 10) in
  let b18 = ints_set(b17, 418, 112) in
  let b19 = ints_set(b18, 419, 111) in
  let b20 = ints_set(b19, 420, 108) in
  let b21 = ints_set(b20, 421, 121) in
  let b22 = ints_set(b21, 422, 100) in
  let b23 = ints_set(b22, 423, 105) in
  let b24 = ints_set(b23, 424, 114) in
  let b25 = ints_set(b24, 425, 61) in
  let b26 = ints_set(b25, 426, 47) in
  let b27 = ints_set(b26, 427, 116) in
  let b28 = ints_set(b27, 428, 109) in
  let b29 = ints_set(b28, 429, 112) in
  let b30 = ints_set(b29, 430, 13) in
  let b31 = ints_set(b30, 431, 10) in
  let b32 = ints_set(b31, 432, 109) in
  let b33 = ints_set(b32, 433, 101) in
  let b34 = ints_set(b33, 434, 116) in
  let b35 = ints_set(b34, 435, 104) in
  let b36 = ints_set(b35, 436, 111) in
  let b37 = ints_set(b36, 437, 100) in
  let b38 = ints_set(b37, 438, 61) in
  let b39 = ints_set(b38, 439, 117) in
  let b40 = ints_set(b39, 440, 115) in
  let b41 = ints_set(b40, 441, 101) in
  let b42 = ints_set(b41, 442, 114) in
  let b43 = ints_set(b42, 443, 13) in
  let b44 = ints_set(b43, 444, 10) in
  let b45 = ints_set(b44, 445, 115) in
  let b46 = ints_set(b45, 446, 104) in
  let b47 = ints_set(b46, 447, 97) in
  let b48 = ints_set(b47, 448, 114) in
  let b49 = ints_set(b48, 449, 101) in
  let b50 = ints_set(b49, 450, 100) in
  let b51 = ints_set(b50, 451, 13) in
  let b52 = ints_set(b51, 452, 10) in
  let r = run_buf(b52, 53) in
  record_result(r, 18, 0);

// test_19: comments_and_blanks (expect 0)
fn test_19(s: ints) -> ints =
  let b0 = ints_set(s, 400, 10) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 32) in
  let b3 = ints_set(b2, 403, 35) in
  let b4 = ints_set(b3, 404, 32) in
  let b5 = ints_set(b4, 405, 99) in
  let b6 = ints_set(b5, 406, 49) in
  let b7 = ints_set(b6, 407, 10) in
  let b8 = ints_set(b7, 408, 10) in
  let b9 = ints_set(b8, 409, 9) in
  let b10 = ints_set(b9, 410, 35) in
  let b11 = ints_set(b10, 411, 32) in
  let b12 = ints_set(b11, 412, 99) in
  let b13 = ints_set(b12, 413, 50) in
  let b14 = ints_set(b13, 414, 10) in
  let b15 = ints_set(b14, 415, 110) in
  let b16 = ints_set(b15, 416, 111) in
  let b17 = ints_set(b16, 417, 105) in
  let b18 = ints_set(b17, 418, 110) in
  let b19 = ints_set(b18, 419, 105) in
  let b20 = ints_set(b19, 420, 116) in
  let b21 = ints_set(b20, 421, 10) in
  let b22 = ints_set(b21, 422, 10) in
  let r = run_buf(b22, 23) in
  record_result(r, 19, 0);

// test_20: all_12_keys (expect 0)
fn test_20(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 109) in
  let b11 = ints_set(b10, 411, 112) in
  let b12 = ints_set(b11, 412, 10) in
  let b13 = ints_set(b12, 413, 105) in
  let b14 = ints_set(b13, 414, 110) in
  let b15 = ints_set(b14, 415, 115) in
  let b16 = ints_set(b15, 416, 116) in
  let b17 = ints_set(b16, 417, 97) in
  let b18 = ints_set(b17, 418, 110) in
  let b19 = ints_set(b18, 419, 99) in
  let b20 = ints_set(b19, 420, 101) in
  let b21 = ints_set(b20, 421, 95) in
  let b22 = ints_set(b21, 422, 112) in
  let b23 = ints_set(b22, 423, 114) in
  let b24 = ints_set(b23, 424, 101) in
  let b25 = ints_set(b24, 425, 102) in
  let b26 = ints_set(b25, 426, 105) in
  let b27 = ints_set(b26, 427, 120) in
  let b28 = ints_set(b27, 428, 61) in
  let b29 = ints_set(b28, 429, 47) in
  let b30 = ints_set(b29, 430, 118) in
  let b31 = ints_set(b30, 431, 97) in
  let b32 = ints_set(b31, 432, 114) in
  let b33 = ints_set(b32, 433, 47) in
  let b34 = ints_set(b33, 434, 105) in
  let b35 = ints_set(b34, 435, 110) in
  let b36 = ints_set(b35, 436, 115) in
  let b37 = ints_set(b36, 437, 116) in
  let b38 = ints_set(b37, 438, 47) in
  let b39 = ints_set(b38, 439, 10) in
  let b40 = ints_set(b39, 440, 109) in
  let b41 = ints_set(b40, 441, 101) in
  let b42 = ints_set(b41, 442, 116) in
  let b43 = ints_set(b42, 443, 104) in
  let b44 = ints_set(b43, 444, 111) in
  let b45 = ints_set(b44, 445, 100) in
  let b46 = ints_set(b45, 446, 61) in
  let b47 = ints_set(b46, 447, 117) in
  let b48 = ints_set(b47, 448, 115) in
  let b49 = ints_set(b48, 449, 101) in
  let b50 = ints_set(b49, 450, 114) in
  let b51 = ints_set(b50, 451, 10) in
  let b52 = ints_set(b51, 452, 108) in
  let b53 = ints_set(b52, 453, 105) in
  let b54 = ints_set(b53, 454, 115) in
  let b55 = ints_set(b54, 455, 116) in
  let b56 = ints_set(b55, 456, 95) in
  let b57 = ints_set(b56, 457, 111) in
  let b58 = ints_set(b57, 458, 102) in
  let b59 = ints_set(b58, 459, 95) in
  let b60 = ints_set(b59, 460, 117) in
  let b61 = ints_set(b60, 461, 115) in
  let b62 = ints_set(b61, 462, 101) in
  let b63 = ints_set(b62, 463, 114) in
  let b64 = ints_set(b63, 464, 115) in
  let b65 = ints_set(b64, 465, 61) in
  let b66 = ints_set(b65, 466, 114) in
  let b67 = ints_set(b66, 467, 111) in
  let b68 = ints_set(b67, 468, 111) in
  let b69 = ints_set(b68, 469, 116) in
  let b70 = ints_set(b69, 470, 44) in
  let b71 = ints_set(b70, 471, 97) in
  let b72 = ints_set(b71, 472, 100) in
  let b73 = ints_set(b72, 473, 109) in
  let b74 = ints_set(b73, 474, 10) in
  let b75 = ints_set(b74, 475, 117) in
  let b76 = ints_set(b75, 476, 115) in
  let b77 = ints_set(b76, 477, 101) in
  let b78 = ints_set(b77, 478, 114) in
  let b79 = ints_set(b78, 479, 61) in
  let b80 = ints_set(b79, 480, 98) in
  let b81 = ints_set(b80, 481, 111) in
  let b82 = ints_set(b81, 482, 98) in
  let b83 = ints_set(b82, 483, 10) in
  let b84 = ints_set(b83, 484, 103) in
  let b85 = ints_set(b84, 485, 114) in
  let b86 = ints_set(b85, 486, 111) in
  let b87 = ints_set(b86, 487, 117) in
  let b88 = ints_set(b87, 488, 112) in
  let b89 = ints_set(b88, 489, 61) in
  let b90 = ints_set(b89, 490, 111) in
  let b91 = ints_set(b90, 491, 112) in
  let b92 = ints_set(b91, 492, 115) in
  let b93 = ints_set(b92, 493, 10) in
  let b94 = ints_set(b93, 494, 108) in
  let b95 = ints_set(b94, 495, 101) in
  let b96 = ints_set(b95, 496, 118) in
  let b97 = ints_set(b96, 497, 101) in
  let b98 = ints_set(b97, 498, 108) in
  let b99 = ints_set(b98, 499, 61) in
  let b100 = ints_set(b99, 500, 115) in
  let b101 = ints_set(b100, 501, 48) in
  let b102 = ints_set(b101, 502, 58) in
  let b103 = ints_set(b102, 503, 99) in
  let b104 = ints_set(b103, 504, 49) in
  let b105 = ints_set(b104, 505, 10) in
  let b106 = ints_set(b105, 506, 99) in
  let b107 = ints_set(b106, 507, 111) in
  let b108 = ints_set(b107, 508, 110) in
  let b109 = ints_set(b108, 509, 116) in
  let b110 = ints_set(b109, 510, 101) in
  let b111 = ints_set(b110, 511, 120) in
  let b112 = ints_set(b111, 512, 116) in
  let b113 = ints_set(b112, 513, 61) in
  let b114 = ints_set(b113, 514, 115) in
  let b115 = ints_set(b114, 515, 121) in
  let b116 = ints_set(b115, 516, 115) in
  let b117 = ints_set(b116, 517, 95) in
  let b118 = ints_set(b117, 518, 117) in
  let b119 = ints_set(b118, 519, 58) in
  let b120 = ints_set(b119, 520, 115) in
  let b121 = ints_set(b120, 521, 121) in
  let b122 = ints_set(b121, 522, 115) in
  let b123 = ints_set(b122, 523, 95) in
  let b124 = ints_set(b123, 524, 114) in
  let b125 = ints_set(b124, 525, 58) in
  let b126 = ints_set(b125, 526, 115) in
  let b127 = ints_set(b126, 527, 121) in
  let b128 = ints_set(b127, 528, 115) in
  let b129 = ints_set(b128, 529, 95) in
  let b130 = ints_set(b129, 530, 116) in
  let b131 = ints_set(b130, 531, 58) in
  let b132 = ints_set(b131, 532, 115) in
  let b133 = ints_set(b132, 533, 48) in
  let b134 = ints_set(b133, 534, 10) in
  let b135 = ints_set(b134, 535, 115) in
  let b136 = ints_set(b135, 536, 104) in
  let b137 = ints_set(b136, 537, 97) in
  let b138 = ints_set(b137, 538, 114) in
  let b139 = ints_set(b138, 539, 101) in
  let b140 = ints_set(b139, 540, 100) in
  let b141 = ints_set(b140, 541, 10) in
  let b142 = ints_set(b141, 542, 99) in
  let b143 = ints_set(b142, 543, 114) in
  let b144 = ints_set(b143, 544, 101) in
  let b145 = ints_set(b144, 545, 97) in
  let b146 = ints_set(b145, 546, 116) in
  let b147 = ints_set(b146, 547, 101) in
  let b148 = ints_set(b147, 548, 10) in
  let b149 = ints_set(b148, 549, 110) in
  let b150 = ints_set(b149, 550, 111) in
  let b151 = ints_set(b150, 551, 105) in
  let b152 = ints_set(b151, 552, 110) in
  let b153 = ints_set(b152, 553, 105) in
  let b154 = ints_set(b153, 554, 116) in
  let b155 = ints_set(b154, 555, 10) in
  let b156 = ints_set(b155, 556, 105) in
  let b157 = ints_set(b156, 557, 115) in
  let b158 = ints_set(b157, 558, 99) in
  let b159 = ints_set(b158, 559, 114) in
  let b160 = ints_set(b159, 560, 105) in
  let b161 = ints_set(b160, 561, 112) in
  let b162 = ints_set(b161, 562, 116) in
  let b163 = ints_set(b162, 563, 61) in
  let b164 = ints_set(b163, 564, 47) in
  let b165 = ints_set(b164, 565, 101) in
  let b166 = ints_set(b165, 566, 116) in
  let b167 = ints_set(b166, 567, 99) in
  let b168 = ints_set(b167, 568, 47) in
  let b169 = ints_set(b168, 569, 110) in
  let b170 = ints_set(b169, 570, 115) in
  let b171 = ints_set(b170, 571, 46) in
  let b172 = ints_set(b171, 572, 105) in
  let b173 = ints_set(b172, 573, 110) in
  let b174 = ints_set(b173, 574, 105) in
  let b175 = ints_set(b174, 575, 116) in
  let b176 = ints_set(b175, 576, 10) in
  let r = run_buf(b176, 177) in
  record_result(r, 20, 0);

// test_21: flag_trailing_ws_eof (expect 0)
fn test_21(s: ints) -> ints =
  let b0 = ints_set(s, 400, 115) in
  let b1 = ints_set(b0, 401, 104) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 32) in
  let b7 = ints_set(b6, 407, 32) in
  let b8 = ints_set(b7, 408, 32) in
  let b9 = ints_set(b8, 409, 9) in
  let r = run_buf(b9, 10) in
  record_result(r, 21, 0);

// test_22: lead_ws_flag (expect 0)
fn test_22(s: ints) -> ints =
  let b0 = ints_set(s, 400, 32) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 9) in
  let b3 = ints_set(b2, 403, 99) in
  let b4 = ints_set(b3, 404, 114) in
  let b5 = ints_set(b4, 405, 101) in
  let b6 = ints_set(b5, 406, 97) in
  let b7 = ints_set(b6, 407, 116) in
  let b8 = ints_set(b7, 408, 101) in
  let b9 = ints_set(b8, 409, 10) in
  let r = run_buf(b9, 10) in
  record_result(r, 22, 0);

// test_23: iscript_dash_dot_us (expect 0)
fn test_23(s: ints) -> ints =
  let b0 = ints_set(s, 400, 105) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 112) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 99) in
  let b12 = ints_set(b11, 412, 47) in
  let b13 = ints_set(b12, 413, 115) in
  let b14 = ints_set(b13, 414, 101) in
  let b15 = ints_set(b14, 415, 99) in
  let b16 = ints_set(b15, 416, 117) in
  let b17 = ints_set(b16, 417, 114) in
  let b18 = ints_set(b17, 418, 105) in
  let b19 = ints_set(b18, 419, 116) in
  let b20 = ints_set(b19, 420, 121) in
  let b21 = ints_set(b20, 421, 47) in
  let b22 = ints_set(b21, 422, 110) in
  let b23 = ints_set(b22, 423, 115) in
  let b24 = ints_set(b23, 424, 95) in
  let b25 = ints_set(b24, 425, 105) in
  let b26 = ints_set(b25, 426, 110) in
  let b27 = ints_set(b26, 427, 105) in
  let b28 = ints_set(b27, 428, 116) in
  let b29 = ints_set(b28, 429, 45) in
  let b30 = ints_set(b29, 430, 49) in
  let b31 = ints_set(b30, 431, 46) in
  let b32 = ints_set(b31, 432, 48) in
  let b33 = ints_set(b32, 433, 46) in
  let b34 = ints_set(b33, 434, 105) in
  let b35 = ints_set(b34, 435, 110) in
  let b36 = ints_set(b35, 436, 105) in
  let b37 = ints_set(b36, 437, 116) in
  let b38 = ints_set(b37, 438, 10) in
  let r = run_buf(b38, 39) in
  record_result(r, 23, 0);

// test_24: empty (expect 5)
fn test_24(s: ints) -> ints =
  let r = run_buf(s, 0) in
  record_result(r, 24, 5);

// test_25: comments_only (expect 5)
fn test_25(s: ints) -> ints =
  let b0 = ints_set(s, 400, 35) in
  let b1 = ints_set(b0, 401, 32) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 111) in
  let b4 = ints_set(b3, 404, 109) in
  let b5 = ints_set(b4, 405, 109) in
  let b6 = ints_set(b5, 406, 101) in
  let b7 = ints_set(b6, 407, 110) in
  let b8 = ints_set(b7, 408, 116) in
  let b9 = ints_set(b8, 409, 10) in
  let b10 = ints_set(b9, 410, 32) in
  let b11 = ints_set(b10, 411, 32) in
  let b12 = ints_set(b11, 412, 32) in
  let b13 = ints_set(b12, 413, 9) in
  let b14 = ints_set(b13, 414, 13) in
  let b15 = ints_set(b14, 415, 10) in
  let b16 = ints_set(b15, 416, 35) in
  let b17 = ints_set(b16, 417, 32) in
  let b18 = ints_set(b17, 418, 97) in
  let b19 = ints_set(b18, 419, 110) in
  let b20 = ints_set(b19, 420, 111) in
  let b21 = ints_set(b20, 421, 116) in
  let b22 = ints_set(b21, 422, 104) in
  let b23 = ints_set(b22, 423, 101) in
  let b24 = ints_set(b23, 424, 114) in
  let b25 = ints_set(b24, 425, 10) in
  let r = run_buf(b25, 26) in
  record_result(r, 25, 5);

// test_26: dup_polydir (expect 6)
fn test_26(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 109) in
  let b11 = ints_set(b10, 411, 112) in
  let b12 = ints_set(b11, 412, 10) in
  let b13 = ints_set(b12, 413, 112) in
  let b14 = ints_set(b13, 414, 111) in
  let b15 = ints_set(b14, 415, 108) in
  let b16 = ints_set(b15, 416, 121) in
  let b17 = ints_set(b16, 417, 100) in
  let b18 = ints_set(b17, 418, 105) in
  let b19 = ints_set(b18, 419, 114) in
  let b20 = ints_set(b19, 420, 61) in
  let b21 = ints_set(b20, 421, 47) in
  let b22 = ints_set(b21, 422, 118) in
  let b23 = ints_set(b22, 423, 97) in
  let b24 = ints_set(b23, 424, 114) in
  let b25 = ints_set(b24, 425, 47) in
  let b26 = ints_set(b25, 426, 116) in
  let b27 = ints_set(b26, 427, 109) in
  let b28 = ints_set(b27, 428, 112) in
  let b29 = ints_set(b28, 429, 10) in
  let r = run_buf(b29, 30) in
  record_result(r, 26, 6);

// test_27: dup_flag (expect 6)
fn test_27(s: ints) -> ints =
  let b0 = ints_set(s, 400, 115) in
  let b1 = ints_set(b0, 401, 104) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 10) in
  let b7 = ints_set(b6, 407, 115) in
  let b8 = ints_set(b7, 408, 104) in
  let b9 = ints_set(b8, 409, 97) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 101) in
  let b12 = ints_set(b11, 412, 100) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 27, 6);

// test_28: dup_flag_eof (expect 6)
fn test_28(s: ints) -> ints =
  let b0 = ints_set(s, 400, 110) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 105) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 10) in
  let b7 = ints_set(b6, 407, 110) in
  let b8 = ints_set(b7, 408, 111) in
  let b9 = ints_set(b8, 409, 105) in
  let b10 = ints_set(b9, 410, 110) in
  let b11 = ints_set(b10, 411, 105) in
  let b12 = ints_set(b11, 412, 116) in
  let r = run_buf(b12, 13) in
  record_result(r, 28, 6);

// test_29: dup_method (expect 6)
fn test_29(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 104) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 117) in
  let b8 = ints_set(b7, 408, 115) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 10) in
  let b12 = ints_set(b11, 412, 109) in
  let b13 = ints_set(b12, 413, 101) in
  let b14 = ints_set(b13, 414, 116) in
  let b15 = ints_set(b14, 415, 104) in
  let b16 = ints_set(b15, 416, 111) in
  let b17 = ints_set(b16, 417, 100) in
  let b18 = ints_set(b17, 418, 61) in
  let b19 = ints_set(b18, 419, 108) in
  let b20 = ints_set(b19, 420, 101) in
  let b21 = ints_set(b20, 421, 118) in
  let b22 = ints_set(b21, 422, 101) in
  let b23 = ints_set(b22, 423, 108) in
  let b24 = ints_set(b23, 424, 10) in
  let r = run_buf(b24, 25) in
  record_result(r, 29, 6);

// test_30: unk_key_val (expect 8)
fn test_30(s: ints) -> ints =
  let b0 = ints_set(s, 400, 98) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 103) in
  let b3 = ints_set(b2, 403, 117) in
  let b4 = ints_set(b3, 404, 115) in
  let b5 = ints_set(b4, 405, 61) in
  let b6 = ints_set(b5, 406, 49) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 30, 8);

// test_31: unk_flag (expect 8)
fn test_31(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 107) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 119) in
  let b6 = ints_set(b5, 406, 110) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 111) in
  let b9 = ints_set(b8, 409, 112) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 31, 8);

// test_32: flag_with_eq (expect 3)
fn test_32(s: ints) -> ints =
  let b0 = ints_set(s, 400, 115) in
  let b1 = ints_set(b0, 401, 104) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 49) in
  let b8 = ints_set(b7, 408, 10) in
  let r = run_buf(b8, 9) in
  record_result(r, 32, 3);

// test_33: flag_with_ws_eq (expect 3)
fn test_33(s: ints) -> ints =
  let b0 = ints_set(s, 400, 99) in
  let b1 = ints_set(b0, 401, 114) in
  let b2 = ints_set(b1, 402, 101) in
  let b3 = ints_set(b2, 403, 97) in
  let b4 = ints_set(b3, 404, 116) in
  let b5 = ints_set(b4, 405, 101) in
  let b6 = ints_set(b5, 406, 32) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 32) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 117) in
  let b12 = ints_set(b11, 412, 101) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 33, 3);

// test_34: flag_trailing_tok (expect 3)
fn test_34(s: ints) -> ints =
  let b0 = ints_set(s, 400, 110) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 105) in
  let b3 = ints_set(b2, 403, 110) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 116) in
  let b6 = ints_set(b5, 406, 32) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 120) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 97) in
  let b12 = ints_set(b11, 412, 10) in
  let r = run_buf(b12, 13) in
  record_result(r, 34, 3);

// test_35: missing_val_eq_nl (expect 3)
fn test_35(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 10) in
  let r = run_buf(b8, 9) in
  record_result(r, 35, 3);

// test_36: missing_eq_method (expect 3)
fn test_36(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 104) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 10) in
  let r = run_buf(b6, 7) in
  record_result(r, 36, 3);

// test_37: trailing_tok_after_val (expect 3)
fn test_37(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 101) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 61) in
  let b5 = ints_set(b4, 405, 98) in
  let b6 = ints_set(b5, 406, 111) in
  let b7 = ints_set(b6, 407, 98) in
  let b8 = ints_set(b7, 408, 32) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 120) in
  let b11 = ints_set(b10, 411, 116) in
  let b12 = ints_set(b11, 412, 114) in
  let b13 = ints_set(b12, 413, 97) in
  let b14 = ints_set(b13, 414, 10) in
  let r = run_buf(b14, 15) in
  record_result(r, 37, 3);

// test_38: polydir_relative (expect 4)
fn test_38(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 116) in
  let b9 = ints_set(b8, 409, 109) in
  let b10 = ints_set(b9, 410, 112) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 38, 4);

// test_39: instance_prefix_rel (expect 4)
fn test_39(s: ints) -> ints =
  let b0 = ints_set(s, 400, 105) in
  let b1 = ints_set(b0, 401, 110) in
  let b2 = ints_set(b1, 402, 115) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 97) in
  let b5 = ints_set(b4, 405, 110) in
  let b6 = ints_set(b5, 406, 99) in
  let b7 = ints_set(b6, 407, 101) in
  let b8 = ints_set(b7, 408, 95) in
  let b9 = ints_set(b8, 409, 112) in
  let b10 = ints_set(b9, 410, 114) in
  let b11 = ints_set(b10, 411, 101) in
  let b12 = ints_set(b11, 412, 102) in
  let b13 = ints_set(b12, 413, 105) in
  let b14 = ints_set(b13, 414, 120) in
  let b15 = ints_set(b14, 415, 61) in
  let b16 = ints_set(b15, 416, 118) in
  let b17 = ints_set(b16, 417, 97) in
  let b18 = ints_set(b17, 418, 114) in
  let b19 = ints_set(b18, 419, 47) in
  let b20 = ints_set(b19, 420, 105) in
  let b21 = ints_set(b20, 421, 110) in
  let b22 = ints_set(b21, 422, 115) in
  let b23 = ints_set(b22, 423, 116) in
  let b24 = ints_set(b23, 424, 10) in
  let r = run_buf(b24, 25) in
  record_result(r, 39, 4);

// test_40: iscript_bad_char (expect 4)
fn test_40(s: ints) -> ints =
  let b0 = ints_set(s, 400, 105) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 99) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 105) in
  let b5 = ints_set(b4, 405, 112) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 116) in
  let b11 = ints_set(b10, 411, 99) in
  let b12 = ints_set(b11, 412, 47) in
  let b13 = ints_set(b12, 413, 110) in
  let b14 = ints_set(b13, 414, 115) in
  let b15 = ints_set(b14, 415, 36) in
  let b16 = ints_set(b15, 416, 105) in
  let b17 = ints_set(b16, 417, 110) in
  let b18 = ints_set(b17, 418, 105) in
  let b19 = ints_set(b18, 419, 116) in
  let b20 = ints_set(b19, 420, 10) in
  let r = run_buf(b20, 21) in
  record_result(r, 40, 4);

// test_41: method_slash_bad (expect 4)
fn test_41(s: ints) -> ints =
  let b0 = ints_set(s, 400, 109) in
  let b1 = ints_set(b0, 401, 101) in
  let b2 = ints_set(b1, 402, 116) in
  let b3 = ints_set(b2, 403, 104) in
  let b4 = ints_set(b3, 404, 111) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 61) in
  let b7 = ints_set(b6, 407, 97) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 98) in
  let b10 = ints_set(b9, 410, 10) in
  let r = run_buf(b10, 11) in
  record_result(r, 41, 4);

// test_42: user_at_bad (expect 4)
fn test_42(s: ints) -> ints =
  let b0 = ints_set(s, 400, 117) in
  let b1 = ints_set(b0, 401, 115) in
  let b2 = ints_set(b1, 402, 101) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 61) in
  let b5 = ints_set(b4, 405, 64) in
  let b6 = ints_set(b5, 406, 97) in
  let b7 = ints_set(b6, 407, 108) in
  let b8 = ints_set(b7, 408, 105) in
  let b9 = ints_set(b8, 409, 99) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 10) in
  let r = run_buf(b11, 12) in
  record_result(r, 42, 4);

// test_43: list_bad_char (expect 4)
fn test_43(s: ints) -> ints =
  let b0 = ints_set(s, 400, 108) in
  let b1 = ints_set(b0, 401, 105) in
  let b2 = ints_set(b1, 402, 115) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 95) in
  let b5 = ints_set(b4, 405, 111) in
  let b6 = ints_set(b5, 406, 102) in
  let b7 = ints_set(b6, 407, 95) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 115) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 115) in
  let b13 = ints_set(b12, 413, 61) in
  let b14 = ints_set(b13, 414, 114) in
  let b15 = ints_set(b14, 415, 111) in
  let b16 = ints_set(b15, 416, 111) in
  let b17 = ints_set(b16, 417, 116) in
  let b18 = ints_set(b17, 418, 59) in
  let b19 = ints_set(b18, 419, 97) in
  let b20 = ints_set(b19, 420, 100) in
  let b21 = ints_set(b20, 421, 109) in
  let b22 = ints_set(b21, 422, 10) in
  let r = run_buf(b22, 23) in
  record_result(r, 43, 4);

// test_44: context_bad_char (expect 4)
fn test_44(s: ints) -> ints =
  let b0 = ints_set(s, 400, 99) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 110) in
  let b3 = ints_set(b2, 403, 116) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 120) in
  let b6 = ints_set(b5, 406, 116) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 117) in
  let b9 = ints_set(b8, 409, 115) in
  let b10 = ints_set(b9, 410, 101) in
  let b11 = ints_set(b10, 411, 114) in
  let b12 = ints_set(b11, 412, 95) in
  let b13 = ints_set(b12, 413, 117) in
  let b14 = ints_set(b13, 414, 47) in
  let b15 = ints_set(b14, 415, 98) in
  let b16 = ints_set(b15, 416, 97) in
  let b17 = ints_set(b16, 417, 100) in
  let b18 = ints_set(b17, 418, 10) in
  let r = run_buf(b18, 19) in
  record_result(r, 44, 4);

// test_45: bare_cr_mid (expect 2)
fn test_45(s: ints) -> ints =
  let b0 = ints_set(s, 400, 115) in
  let b1 = ints_set(b0, 401, 104) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 13) in
  let b7 = ints_set(b6, 407, 99) in
  let b8 = ints_set(b7, 408, 114) in
  let b9 = ints_set(b8, 409, 101) in
  let b10 = ints_set(b9, 410, 97) in
  let b11 = ints_set(b10, 411, 116) in
  let b12 = ints_set(b11, 412, 101) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 45, 2);

// test_46: nul_byte (expect 1)
fn test_46(s: ints) -> ints =
  let b0 = ints_set(s, 400, 115) in
  let b1 = ints_set(b0, 401, 104) in
  let b2 = ints_set(b1, 402, 97) in
  let b3 = ints_set(b2, 403, 114) in
  let b4 = ints_set(b3, 404, 101) in
  let b5 = ints_set(b4, 405, 100) in
  let b6 = ints_set(b5, 406, 0) in
  let b7 = ints_set(b6, 407, 10) in
  let r = run_buf(b7, 8) in
  record_result(r, 46, 1);

// test_47: del_byte (expect 1)
fn test_47(s: ints) -> ints =
  let b0 = ints_set(s, 400, 112) in
  let b1 = ints_set(b0, 401, 111) in
  let b2 = ints_set(b1, 402, 108) in
  let b3 = ints_set(b2, 403, 121) in
  let b4 = ints_set(b3, 404, 100) in
  let b5 = ints_set(b4, 405, 105) in
  let b6 = ints_set(b5, 406, 114) in
  let b7 = ints_set(b6, 407, 61) in
  let b8 = ints_set(b7, 408, 47) in
  let b9 = ints_set(b8, 409, 116) in
  let b10 = ints_set(b9, 410, 127) in
  let b11 = ints_set(b10, 411, 109) in
  let b12 = ints_set(b11, 412, 112) in
  let b13 = ints_set(b12, 413, 10) in
  let r = run_buf(b13, 14) in
  record_result(r, 47, 1);

fn main(in_s: ints) -> ints =
  let s0 = ints_set(in_s, 0, 1347310403) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1347310403) in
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
