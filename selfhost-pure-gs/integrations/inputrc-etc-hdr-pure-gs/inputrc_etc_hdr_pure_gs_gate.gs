// inputrc-etc-hdr-pure-gs
// Pure-GS zero-libc validator for GNU Readline /etc/inputrc config.
//
// Allowlisted `set <var> <value>` directives (each unique via staged pending slot):
//   editing-mode(1), completion-ignore-case(2), show-all-if-ambiguous(3),
//   bell-style(4), enable-bracketed-paste(5), mark-symlinked-directories(6),
//   colored-stats(7), menu-complete-display-prefix(8), horizontal-scroll-mode(9),
//   meta-flag(10), input-meta(11), output-meta(12)
// Supports '#' full-line comments, blank lines, leading/trailing ws, LF/CRLF.
// Rejects unknown directives/vars, duplicate vars, invalid values, extra tokens,
// missing var/value, bare CR, control bytes, empty/comment-only, oversized (>4096).
//
// MAGIC = 0x494E5052 ("INPR") = 1229869138
// Output ABI (s:ints, nw=8192):
//   s[0] = 1229869138 ("INPR")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1229869138)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn to_lower(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0) == 1 ? (b + 32) : b;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn lookup_var(h: int) -> int =
  (h == 405002 ? 1 : (h == 298481 ? 2 : (h == 209574 ? 3 : (h == 484423 ? 4 : (h == 242340 ? 5 : (h == 407431 ? 6 : (h == 20600 ? 7 : (h == 542402 ? 8 : (h == 650298 ? 9 : (h == 716805 ? 10 : (h == 112994 ? 11 : (h == 558311 ? 12 : 0))))))))))));

fn is_val_ok(kid: int, h: int) -> int =
  let is_edit = kid == 1 ? 1 : 0 in
  let is_bell = kid == 4 ? 1 : 0 in
  let ok_edit = bor(h == 618953 ? 1 : 0, h == 3763 ? 1 : 0) in
  let ok_bell = bor(h == 387183 ? 1 : 0, bor(h == 602290 ? 1 : 0, h == 776910 ? 1 : 0)) in
  let ok_bool = bor(h == 3551 ? 1 : 0, h == 109935 ? 1 : 0) in
  is_edit == 1 ? ok_edit : (is_bell == 1 ? ok_bell : ok_bool);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph0 = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nd0 = ints_get(s, 204, 0) in
  let pk0 = ints_get(s, 206, 0) in
  let h0 = ints_get(s, 207, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_eol = bor(is_lf, is_cr) in
  let is_nonws = band(bnot(ws), bnot(is_eol)) in
  let active = e0 == 0 ? 1 : 0 in
  let cr_ok = band(ph0 == 8 ? 1 : 0, is_lf) in
  let cr_bad = band(ph0 == 8 ? 1 : 0, bnot(is_lf)) in
  let e_after_ctl = ctl == 1 ? 1 : (cr_bad == 1 ? 2 : 0) in
  let go = band(active, e_after_ctl == 0 ? 1 : 0) in
  let t0_ws = band(ph0 == 0 ? 1 : 0, ws) in
  let t0_eol = band(ph0 == 0 ? 1 : 0, is_eol) in
  let t0_hash = band(ph0 == 0 ? 1 : 0, is_hash) in
  let t0_tok = band(ph0 == 0 ? 1 : 0, band(is_nonws, bnot(is_hash))) in
  let t1_tok = band(ph0 == 1 ? 1 : 0, is_nonws) in
  let t1_ws = band(ph0 == 1 ? 1 : 0, ws) in
  let t1_eol = band(ph0 == 1 ? 1 : 0, is_eol) in
  let dir_ok = h0 == 113762 ? 1 : 0 in
  let t1_ws_ok = band(t1_ws, dir_ok) in
  let t1_ws_bad = band(t1_ws, bnot(dir_ok)) in
  let t2_ws = band(ph0 == 2 ? 1 : 0, ws) in
  let t2_eol = band(ph0 == 2 ? 1 : 0, is_eol) in
  let t2_tok = band(ph0 == 2 ? 1 : 0, is_nonws) in
  let t3_tok = band(ph0 == 3 ? 1 : 0, is_nonws) in
  let t3_ws = band(ph0 == 3 ? 1 : 0, ws) in
  let t3_eol = band(ph0 == 3 ? 1 : 0, is_eol) in
  let vkid = lookup_var(h0) in
  let t3_ws_ok = band(t3_ws, vkid > 0 ? 1 : 0) in
  let t3_ws_bad = band(t3_ws, vkid == 0 ? 1 : 0) in
  let t4_ws = band(ph0 == 4 ? 1 : 0, ws) in
  let t4_eol = band(ph0 == 4 ? 1 : 0, is_eol) in
  let t4_tok = band(ph0 == 4 ? 1 : 0, is_nonws) in
  let t5_tok = band(ph0 == 5 ? 1 : 0, is_nonws) in
  let t5_ws = band(ph0 == 5 ? 1 : 0, ws) in
  let t5_eol = band(ph0 == 5 ? 1 : 0, is_eol) in
  let vok = is_val_ok(pk0, h0) in
  let t5_ws_bad = band(t5_ws, bnot(vok)) in
  let t5_eol_bad = band(t5_eol, bnot(vok)) in
  let t5_eol_ok = band(t5_eol, vok) in
  let t6_ws = band(ph0 == 6 ? 1 : 0, ws) in
  let t6_eol = band(ph0 == 6 ? 1 : 0, is_eol) in
  let t6_bad = band(ph0 == 6 ? 1 : 0, is_nonws) in
  let t7_eol = band(ph0 == 7 ? 1 : 0, is_eol) in
  let t7_stay = band(ph0 == 7 ? 1 : 0, bnot(is_eol)) in
  let do_flush = band(go, bor(t5_eol_ok, t6_eol)) in
  let seen_slot = pk0 > 0 ? (220 + pk0) : 210 in
  let raw_already = ints_get(s, seen_slot, 0) in
  let already = do_flush == 1 ? raw_already : 0 in
  let dup_err = band(do_flush, already) in
  let flush_ok = band(do_flush, bnot(already)) in
  let e_logic =
    t1_eol == 1 ? 3 :
    (t1_ws_bad == 1 ? 3 :
    (t2_eol == 1 ? 4 :
    (t3_eol == 1 ? 7 :
    (t3_ws_bad == 1 ? 5 :
    (t4_eol == 1 ? 7 :
    (t5_ws_bad == 1 ? 8 :
    (t5_eol_bad == 1 ? 8 :
    (t6_bad == 1 ? 9 :
    (dup_err == 1 ? 6 : 0))))))))) in
  let e_new = e0 > 0 ? e0 : (e_after_ctl > 0 ? e_after_ctl : (go == 1 ? e_logic : 0)) in
  let eol_next = is_cr == 1 ? 8 : 0 in
  let ph_calc =
    cr_ok == 1 ? 0 :
    (t0_ws == 1 ? 0 :
    (t0_eol == 1 ? eol_next :
    (t0_hash == 1 ? 7 :
    (t0_tok == 1 ? 1 :
    (t1_tok == 1 ? 1 :
    (t1_ws_ok == 1 ? 2 :
    (t2_ws == 1 ? 2 :
    (t2_tok == 1 ? 3 :
    (t3_tok == 1 ? 3 :
    (t3_ws_ok == 1 ? 4 :
    (t4_ws == 1 ? 4 :
    (t4_tok == 1 ? 5 :
    (t5_tok == 1 ? 5 :
    (t5_ws == 1 ? 6 :
    (t5_eol_ok == 1 ? eol_next :
    (t6_ws == 1 ? 6 :
    (t6_eol == 1 ? eol_next :
    (t7_eol == 1 ? eol_next :
    (t7_stay == 1 ? 7 : ph0))))))))))))))))))) in
  let ph_new = go == 1 ? ph_calc : ph0 in
  let h_new =
    go == 0 ? h0 :
    (t0_tok == 1 ? hstep(0, b) :
    (t1_tok == 1 ? hstep(h0, b) :
    (t2_tok == 1 ? hstep(0, b) :
    (t3_tok == 1 ? hstep(h0, b) :
    (t4_tok == 1 ? hstep(0, to_lower(b)) :
    (t5_tok == 1 ? hstep(h0, to_lower(b)) :
    (bor(t1_ws, bor(t3_ws, bor(t5_ws, is_eol))) == 1 ? 0 : h0))))))) in
  let pk_new =
    go == 0 ? pk0 :
    (t3_ws_ok == 1 ? vkid :
    (do_flush == 1 ? 0 : pk0)) in
  let nd_new = flush_ok == 1 ? (nd0 + 1) : nd0 in
  let w_slot = flush_ok == 1 ? seen_slot : 210 in
  let w_val = flush_ok == 1 ? 1 : 0 in
  let s1 = ints_set(s, 202, ph_new) in
  let s2 = ints_set(s1, 203, e_new) in
  let s3 = ints_set(s2, 204, nd_new) in
  let s4 = ints_set(s3, 206, pk_new) in
  let s5 = ints_set(s4, 207, h_new) in
  ints_set(s5, w_slot, w_val);

fn clear_seen(s: ints, i: int, unused: int) -> ints =
  ints_set(s, 220 + i, 0);

fn finalize_eof(s: ints, len: int) -> ints =
  let ph0 = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nd0 = ints_get(s, 204, 0) in
  let pk0 = ints_get(s, 206, 0) in
  let h0 = ints_get(s, 207, 0) in
  let active = e0 == 0 ? 1 : 0 in
  let vok = ph0 == 5 ? is_val_ok(pk0, h0) : 1 in
  let e_eof =
    len == 0 ? 10 :
    (len > 4096 ? 11 :
    (ph0 == 8 ? 2 :
    (ph0 == 1 ? 3 :
    (ph0 == 2 ? 4 :
    (ph0 == 3 ? 7 :
    (ph0 == 4 ? 7 :
    (band(ph0 == 5 ? 1 : 0, bnot(vok)) == 1 ? 8 : 0))))))) in
  let do_flush = band(active, band(e_eof == 0 ? 1 : 0, bor(ph0 == 5 ? 1 : 0, ph0 == 6 ? 1 : 0))) in
  let seen_slot = pk0 > 0 ? (220 + pk0) : 210 in
  let raw_already = ints_get(s, seen_slot, 0) in
  let already = do_flush == 1 ? raw_already : 0 in
  let dup_err = band(do_flush, already) in
  let flush_ok = band(do_flush, bnot(already)) in
  let nd_final = flush_ok == 1 ? (nd0 + 1) : nd0 in
  let e_tmp = e0 > 0 ? e0 : (e_eof > 0 ? e_eof : (dup_err == 1 ? 6 : 0)) in
  let e_final = e_tmp > 0 ? e_tmp : (nd_final == 0 ? 10 : 0) in
  let w_slot = flush_ok == 1 ? seen_slot : 210 in
  let w_val = flush_ok == 1 ? 1 : 0 in
  let s1 = ints_set(s, 203, e_final) in
  let s2 = ints_set(s1, 204, nd_final) in
  ints_set(s2, w_slot, w_val);

fn validate(s: ints, len: int) -> ints =
  let s0 = iterate(clear_seen, 16, s, 0) in
  let s1 = ints_set(s0, 202, 0) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 204, 0) in
  let s4 = ints_set(s3, 206, 0) in
  let s5 = ints_set(s4, 207, 0) in
  let run_len = band(len > 0 ? 1 : 0, len <= 4096 ? 1 : 0) == 1 ? len : 0 in
  let s6 = iterate(step_byte, run_len, s5, 0) in
  finalize_eof(s6, len);

fn record_test(s: ints, idx: int, exp_ok: int, exp_err: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let got_ok = e == 0 ? 1 : 0 in
  let ok = band(got_ok == exp_ok ? 1 : 0, e == exp_err ? 1 : 0) in
  let pass0 = ints_get(s, 1, 0) in
  let fail0 = ints_get(s, 2, 0) in
  let pass1 = ok == 1 ? (pass0 + 1) : pass0 in
  let fail1 = ok == 0 ? (fail0 + 1) : fail0 in
  let s1 = ints_set(s, 1, pass1) in
  let s2 = ints_set(s1, 2, fail1) in
  ints_set(s2, 100 + idx, ok);


fn test_00(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 100) in
  let s6 = ints_set(s5, 1006, 105) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 105) in
  let s9 = ints_set(s8, 1009, 110) in
  let s10 = ints_set(s9, 1010, 103) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 109) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 100) in
  let s15 = ints_set(s14, 1015, 101) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 101) in
  let s18 = ints_set(s17, 1018, 109) in
  let s19 = ints_set(s18, 1019, 97) in
  let s20 = ints_set(s19, 1020, 99) in
  let s21 = ints_set(s20, 1021, 115) in
  let s22 = ints_set(s21, 1022, 10) in
  let sv = validate(s22, 23) in
  record_test(sv, 0, 1, 0);

fn test_01(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 100) in
  let s6 = ints_set(s5, 1006, 105) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 105) in
  let s9 = ints_set(s8, 1009, 110) in
  let s10 = ints_set(s9, 1010, 103) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 109) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 100) in
  let s15 = ints_set(s14, 1015, 101) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 118) in
  let s18 = ints_set(s17, 1018, 105) in
  let s19 = ints_set(s18, 1019, 10) in
  let sv = validate(s19, 20) in
  record_test(sv, 1, 1, 0);

fn test_02(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 100) in
  let s6 = ints_set(s5, 1006, 105) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 105) in
  let s9 = ints_set(s8, 1009, 110) in
  let s10 = ints_set(s9, 1010, 103) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 109) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 100) in
  let s15 = ints_set(s14, 1015, 101) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 69) in
  let s18 = ints_set(s17, 1018, 109) in
  let s19 = ints_set(s18, 1019, 97) in
  let s20 = ints_set(s19, 1020, 99) in
  let s21 = ints_set(s20, 1021, 115) in
  let s22 = ints_set(s21, 1022, 10) in
  let sv = validate(s22, 23) in
  record_test(sv, 2, 1, 0);

fn test_03(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 99) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 109) in
  let s7 = ints_set(s6, 1007, 112) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 105) in
  let s12 = ints_set(s11, 1012, 111) in
  let s13 = ints_set(s12, 1013, 110) in
  let s14 = ints_set(s13, 1014, 45) in
  let s15 = ints_set(s14, 1015, 105) in
  let s16 = ints_set(s15, 1016, 103) in
  let s17 = ints_set(s16, 1017, 110) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 114) in
  let s20 = ints_set(s19, 1020, 101) in
  let s21 = ints_set(s20, 1021, 45) in
  let s22 = ints_set(s21, 1022, 99) in
  let s23 = ints_set(s22, 1023, 97) in
  let s24 = ints_set(s23, 1024, 115) in
  let s25 = ints_set(s24, 1025, 101) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 111) in
  let s28 = ints_set(s27, 1028, 110) in
  let s29 = ints_set(s28, 1029, 10) in
  let sv = validate(s29, 30) in
  record_test(sv, 3, 1, 0);

fn test_04(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 99) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 109) in
  let s7 = ints_set(s6, 1007, 112) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 105) in
  let s12 = ints_set(s11, 1012, 111) in
  let s13 = ints_set(s12, 1013, 110) in
  let s14 = ints_set(s13, 1014, 45) in
  let s15 = ints_set(s14, 1015, 105) in
  let s16 = ints_set(s15, 1016, 103) in
  let s17 = ints_set(s16, 1017, 110) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 114) in
  let s20 = ints_set(s19, 1020, 101) in
  let s21 = ints_set(s20, 1021, 45) in
  let s22 = ints_set(s21, 1022, 99) in
  let s23 = ints_set(s22, 1023, 97) in
  let s24 = ints_set(s23, 1024, 115) in
  let s25 = ints_set(s24, 1025, 101) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 79) in
  let s28 = ints_set(s27, 1028, 70) in
  let s29 = ints_set(s28, 1029, 70) in
  let s30 = ints_set(s29, 1030, 10) in
  let sv = validate(s30, 31) in
  record_test(sv, 4, 1, 0);

fn test_05(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 115) in
  let s5 = ints_set(s4, 1005, 104) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 119) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 97) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 108) in
  let s12 = ints_set(s11, 1012, 45) in
  let s13 = ints_set(s12, 1013, 105) in
  let s14 = ints_set(s13, 1014, 102) in
  let s15 = ints_set(s14, 1015, 45) in
  let s16 = ints_set(s15, 1016, 97) in
  let s17 = ints_set(s16, 1017, 109) in
  let s18 = ints_set(s17, 1018, 98) in
  let s19 = ints_set(s18, 1019, 105) in
  let s20 = ints_set(s19, 1020, 103) in
  let s21 = ints_set(s20, 1021, 117) in
  let s22 = ints_set(s21, 1022, 111) in
  let s23 = ints_set(s22, 1023, 117) in
  let s24 = ints_set(s23, 1024, 115) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 111) in
  let s27 = ints_set(s26, 1027, 110) in
  let s28 = ints_set(s27, 1028, 10) in
  let sv = validate(s28, 29) in
  record_test(sv, 5, 1, 0);

fn test_06(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 98) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 115) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 121) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 110) in
  let s18 = ints_set(s17, 1018, 101) in
  let s19 = ints_set(s18, 1019, 10) in
  let sv = validate(s19, 20) in
  record_test(sv, 6, 1, 0);

fn test_07(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 98) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 115) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 121) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 118) in
  let s16 = ints_set(s15, 1016, 105) in
  let s17 = ints_set(s16, 1017, 115) in
  let s18 = ints_set(s17, 1018, 105) in
  let s19 = ints_set(s18, 1019, 98) in
  let s20 = ints_set(s19, 1020, 108) in
  let s21 = ints_set(s20, 1021, 101) in
  let s22 = ints_set(s21, 1022, 10) in
  let sv = validate(s22, 23) in
  record_test(sv, 7, 1, 0);

fn test_08(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 98) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 115) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 121) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 65) in
  let s16 = ints_set(s15, 1016, 117) in
  let s17 = ints_set(s16, 1017, 100) in
  let s18 = ints_set(s17, 1018, 105) in
  let s19 = ints_set(s18, 1019, 98) in
  let s20 = ints_set(s19, 1020, 108) in
  let s21 = ints_set(s20, 1021, 101) in
  let s22 = ints_set(s21, 1022, 10) in
  let sv = validate(s22, 23) in
  record_test(sv, 8, 1, 0);

fn test_09(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 110) in
  let s6 = ints_set(s5, 1006, 97) in
  let s7 = ints_set(s6, 1007, 98) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 45) in
  let s11 = ints_set(s10, 1011, 98) in
  let s12 = ints_set(s11, 1012, 114) in
  let s13 = ints_set(s12, 1013, 97) in
  let s14 = ints_set(s13, 1014, 99) in
  let s15 = ints_set(s14, 1015, 107) in
  let s16 = ints_set(s15, 1016, 101) in
  let s17 = ints_set(s16, 1017, 116) in
  let s18 = ints_set(s17, 1018, 101) in
  let s19 = ints_set(s18, 1019, 100) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 112) in
  let s22 = ints_set(s21, 1022, 97) in
  let s23 = ints_set(s22, 1023, 115) in
  let s24 = ints_set(s23, 1024, 116) in
  let s25 = ints_set(s24, 1025, 101) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 111) in
  let s28 = ints_set(s27, 1028, 110) in
  let s29 = ints_set(s28, 1029, 10) in
  let sv = validate(s29, 30) in
  record_test(sv, 9, 1, 0);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 97) in
  let s6 = ints_set(s5, 1006, 114) in
  let s7 = ints_set(s6, 1007, 107) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 115) in
  let s10 = ints_set(s9, 1010, 121) in
  let s11 = ints_set(s10, 1011, 109) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 105) in
  let s14 = ints_set(s13, 1014, 110) in
  let s15 = ints_set(s14, 1015, 107) in
  let s16 = ints_set(s15, 1016, 101) in
  let s17 = ints_set(s16, 1017, 100) in
  let s18 = ints_set(s17, 1018, 45) in
  let s19 = ints_set(s18, 1019, 100) in
  let s20 = ints_set(s19, 1020, 105) in
  let s21 = ints_set(s20, 1021, 114) in
  let s22 = ints_set(s21, 1022, 101) in
  let s23 = ints_set(s22, 1023, 99) in
  let s24 = ints_set(s23, 1024, 116) in
  let s25 = ints_set(s24, 1025, 111) in
  let s26 = ints_set(s25, 1026, 114) in
  let s27 = ints_set(s26, 1027, 105) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 115) in
  let s30 = ints_set(s29, 1030, 32) in
  let s31 = ints_set(s30, 1031, 111) in
  let s32 = ints_set(s31, 1032, 110) in
  let s33 = ints_set(s32, 1033, 10) in
  let sv = validate(s33, 34) in
  record_test(sv, 10, 1, 0);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 99) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 111) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 100) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 115) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 97) in
  let s15 = ints_set(s14, 1015, 116) in
  let s16 = ints_set(s15, 1016, 115) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 102) in
  let s20 = ints_set(s19, 1020, 102) in
  let s21 = ints_set(s20, 1021, 10) in
  let sv = validate(s21, 22) in
  record_test(sv, 11, 1, 0);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 110) in
  let s7 = ints_set(s6, 1007, 117) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 99) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 109) in
  let s12 = ints_set(s11, 1012, 112) in
  let s13 = ints_set(s12, 1013, 108) in
  let s14 = ints_set(s13, 1014, 101) in
  let s15 = ints_set(s14, 1015, 116) in
  let s16 = ints_set(s15, 1016, 101) in
  let s17 = ints_set(s16, 1017, 45) in
  let s18 = ints_set(s17, 1018, 100) in
  let s19 = ints_set(s18, 1019, 105) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 112) in
  let s22 = ints_set(s21, 1022, 108) in
  let s23 = ints_set(s22, 1023, 97) in
  let s24 = ints_set(s23, 1024, 121) in
  let s25 = ints_set(s24, 1025, 45) in
  let s26 = ints_set(s25, 1026, 112) in
  let s27 = ints_set(s26, 1027, 114) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 102) in
  let s30 = ints_set(s29, 1030, 105) in
  let s31 = ints_set(s30, 1031, 120) in
  let s32 = ints_set(s31, 1032, 32) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 110) in
  let s35 = ints_set(s34, 1035, 10) in
  let sv = validate(s35, 36) in
  record_test(sv, 12, 1, 0);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 104) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 114) in
  let s7 = ints_set(s6, 1007, 105) in
  let s8 = ints_set(s7, 1008, 122) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 110) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 97) in
  let s13 = ints_set(s12, 1013, 108) in
  let s14 = ints_set(s13, 1014, 45) in
  let s15 = ints_set(s14, 1015, 115) in
  let s16 = ints_set(s15, 1016, 99) in
  let s17 = ints_set(s16, 1017, 114) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 108) in
  let s20 = ints_set(s19, 1020, 108) in
  let s21 = ints_set(s20, 1021, 45) in
  let s22 = ints_set(s21, 1022, 109) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 100) in
  let s25 = ints_set(s24, 1025, 101) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 111) in
  let s28 = ints_set(s27, 1028, 102) in
  let s29 = ints_set(s28, 1029, 102) in
  let s30 = ints_set(s29, 1030, 10) in
  let sv = validate(s30, 31) in
  record_test(sv, 13, 1, 0);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 10) in
  let sv = validate(s16, 17) in
  record_test(sv, 14, 1, 0);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 105) in
  let s5 = ints_set(s4, 1005, 110) in
  let s6 = ints_set(s5, 1006, 112) in
  let s7 = ints_set(s6, 1007, 117) in
  let s8 = ints_set(s7, 1008, 116) in
  let s9 = ints_set(s8, 1009, 45) in
  let s10 = ints_set(s9, 1010, 109) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 116) in
  let s13 = ints_set(s12, 1013, 97) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 110) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 15, 1, 0);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 111) in
  let s5 = ints_set(s4, 1005, 117) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 112) in
  let s8 = ints_set(s7, 1008, 117) in
  let s9 = ints_set(s8, 1009, 116) in
  let s10 = ints_set(s9, 1010, 45) in
  let s11 = ints_set(s10, 1011, 109) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 97) in
  let s15 = ints_set(s14, 1015, 32) in
  let s16 = ints_set(s15, 1016, 79) in
  let s17 = ints_set(s16, 1017, 110) in
  let s18 = ints_set(s17, 1018, 10) in
  let sv = validate(s18, 19) in
  record_test(sv, 16, 1, 0);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 99) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 111) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 100) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 115) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 97) in
  let s15 = ints_set(s14, 1015, 116) in
  let s16 = ints_set(s15, 1016, 115) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 110) in
  let sv = validate(s19, 20) in
  record_test(sv, 17, 1, 0);

fn test_18(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 105) in
  let s5 = ints_set(s4, 1005, 110) in
  let s6 = ints_set(s5, 1006, 112) in
  let s7 = ints_set(s6, 1007, 117) in
  let s8 = ints_set(s7, 1008, 116) in
  let s9 = ints_set(s8, 1009, 45) in
  let s10 = ints_set(s9, 1010, 109) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 116) in
  let s13 = ints_set(s12, 1013, 97) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 110) in
  let s17 = ints_set(s16, 1017, 13) in
  let s18 = ints_set(s17, 1018, 10) in
  let sv = validate(s18, 19) in
  record_test(sv, 18, 1, 0);

fn test_19(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 101) in
  let s4 = ints_set(s3, 1004, 97) in
  let s5 = ints_set(s4, 1005, 100) in
  let s6 = ints_set(s5, 1006, 101) in
  let s7 = ints_set(s6, 1007, 114) in
  let s8 = ints_set(s7, 1008, 13) in
  let s9 = ints_set(s8, 1009, 10) in
  let s10 = ints_set(s9, 1010, 115) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 116) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 101) in
  let s15 = ints_set(s14, 1015, 100) in
  let s16 = ints_set(s15, 1016, 105) in
  let s17 = ints_set(s16, 1017, 116) in
  let s18 = ints_set(s17, 1018, 105) in
  let s19 = ints_set(s18, 1019, 110) in
  let s20 = ints_set(s19, 1020, 103) in
  let s21 = ints_set(s20, 1021, 45) in
  let s22 = ints_set(s21, 1022, 109) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 100) in
  let s25 = ints_set(s24, 1025, 101) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 118) in
  let s28 = ints_set(s27, 1028, 105) in
  let s29 = ints_set(s28, 1029, 13) in
  let s30 = ints_set(s29, 1030, 10) in
  let s31 = ints_set(s30, 1031, 115) in
  let s32 = ints_set(s31, 1032, 101) in
  let s33 = ints_set(s32, 1033, 116) in
  let s34 = ints_set(s33, 1034, 32) in
  let s35 = ints_set(s34, 1035, 98) in
  let s36 = ints_set(s35, 1036, 101) in
  let s37 = ints_set(s36, 1037, 108) in
  let s38 = ints_set(s37, 1038, 108) in
  let s39 = ints_set(s38, 1039, 45) in
  let s40 = ints_set(s39, 1040, 115) in
  let s41 = ints_set(s40, 1041, 116) in
  let s42 = ints_set(s41, 1042, 121) in
  let s43 = ints_set(s42, 1043, 108) in
  let s44 = ints_set(s43, 1044, 101) in
  let s45 = ints_set(s44, 1045, 32) in
  let s46 = ints_set(s45, 1046, 110) in
  let s47 = ints_set(s46, 1047, 111) in
  let s48 = ints_set(s47, 1048, 110) in
  let s49 = ints_set(s48, 1049, 101) in
  let s50 = ints_set(s49, 1050, 13) in
  let s51 = ints_set(s50, 1051, 10) in
  let sv = validate(s51, 52) in
  record_test(sv, 19, 1, 0);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 9) in
  let s3 = ints_set(s2, 1003, 115) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 116) in
  let s6 = ints_set(s5, 1006, 9) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 99) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 111) in
  let s12 = ints_set(s11, 1012, 114) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 100) in
  let s15 = ints_set(s14, 1015, 45) in
  let s16 = ints_set(s15, 1016, 115) in
  let s17 = ints_set(s16, 1017, 116) in
  let s18 = ints_set(s17, 1018, 97) in
  let s19 = ints_set(s18, 1019, 116) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 32) in
  let s22 = ints_set(s21, 1022, 9) in
  let s23 = ints_set(s22, 1023, 32) in
  let s24 = ints_set(s23, 1024, 111) in
  let s25 = ints_set(s24, 1025, 110) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 9) in
  let s29 = ints_set(s28, 1029, 10) in
  let sv = validate(s29, 30) in
  record_test(sv, 20, 1, 0);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 10) in
  let s1 = ints_set(s0, 1001, 35) in
  let s2 = ints_set(s1, 1002, 32) in
  let s3 = ints_set(s2, 1003, 99) in
  let s4 = ints_set(s3, 1004, 111) in
  let s5 = ints_set(s4, 1005, 109) in
  let s6 = ints_set(s5, 1006, 109) in
  let s7 = ints_set(s6, 1007, 101) in
  let s8 = ints_set(s7, 1008, 110) in
  let s9 = ints_set(s8, 1009, 116) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 49) in
  let s12 = ints_set(s11, 1012, 10) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 32) in
  let s16 = ints_set(s15, 1016, 35) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 105) in
  let s19 = ints_set(s18, 1019, 110) in
  let s20 = ints_set(s19, 1020, 100) in
  let s21 = ints_set(s20, 1021, 101) in
  let s22 = ints_set(s21, 1022, 110) in
  let s23 = ints_set(s22, 1023, 116) in
  let s24 = ints_set(s23, 1024, 101) in
  let s25 = ints_set(s24, 1025, 100) in
  let s26 = ints_set(s25, 1026, 10) in
  let s27 = ints_set(s26, 1027, 115) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 116) in
  let s30 = ints_set(s29, 1030, 32) in
  let s31 = ints_set(s30, 1031, 109) in
  let s32 = ints_set(s31, 1032, 101) in
  let s33 = ints_set(s32, 1033, 116) in
  let s34 = ints_set(s33, 1034, 97) in
  let s35 = ints_set(s34, 1035, 45) in
  let s36 = ints_set(s35, 1036, 102) in
  let s37 = ints_set(s36, 1037, 108) in
  let s38 = ints_set(s37, 1038, 97) in
  let s39 = ints_set(s38, 1039, 103) in
  let s40 = ints_set(s39, 1040, 32) in
  let s41 = ints_set(s40, 1041, 111) in
  let s42 = ints_set(s41, 1042, 102) in
  let s43 = ints_set(s42, 1043, 102) in
  let s44 = ints_set(s43, 1044, 10) in
  let s45 = ints_set(s44, 1045, 10) in
  let s46 = ints_set(s45, 1046, 35) in
  let s47 = ints_set(s46, 1047, 32) in
  let s48 = ints_set(s47, 1048, 116) in
  let s49 = ints_set(s48, 1049, 97) in
  let s50 = ints_set(s49, 1050, 105) in
  let s51 = ints_set(s50, 1051, 108) in
  let s52 = ints_set(s51, 1052, 10) in
  let sv = validate(s52, 53) in
  record_test(sv, 21, 1, 0);

fn test_22(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 102) in
  let s3 = ints_set(s2, 1003, 117) in
  let s4 = ints_set(s3, 1004, 108) in
  let s5 = ints_set(s4, 1005, 108) in
  let s6 = ints_set(s5, 1006, 32) in
  let s7 = ints_set(s6, 1007, 47) in
  let s8 = ints_set(s7, 1008, 101) in
  let s9 = ints_set(s8, 1009, 116) in
  let s10 = ints_set(s9, 1010, 99) in
  let s11 = ints_set(s10, 1011, 47) in
  let s12 = ints_set(s11, 1012, 105) in
  let s13 = ints_set(s12, 1013, 110) in
  let s14 = ints_set(s13, 1014, 112) in
  let s15 = ints_set(s14, 1015, 117) in
  let s16 = ints_set(s15, 1016, 116) in
  let s17 = ints_set(s16, 1017, 114) in
  let s18 = ints_set(s17, 1018, 99) in
  let s19 = ints_set(s18, 1019, 10) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 101) in
  let s22 = ints_set(s21, 1022, 116) in
  let s23 = ints_set(s22, 1023, 32) in
  let s24 = ints_set(s23, 1024, 101) in
  let s25 = ints_set(s24, 1025, 100) in
  let s26 = ints_set(s25, 1026, 105) in
  let s27 = ints_set(s26, 1027, 116) in
  let s28 = ints_set(s27, 1028, 105) in
  let s29 = ints_set(s28, 1029, 110) in
  let s30 = ints_set(s29, 1030, 103) in
  let s31 = ints_set(s30, 1031, 45) in
  let s32 = ints_set(s31, 1032, 109) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 100) in
  let s35 = ints_set(s34, 1035, 101) in
  let s36 = ints_set(s35, 1036, 32) in
  let s37 = ints_set(s36, 1037, 101) in
  let s38 = ints_set(s37, 1038, 109) in
  let s39 = ints_set(s38, 1039, 97) in
  let s40 = ints_set(s39, 1040, 99) in
  let s41 = ints_set(s40, 1041, 115) in
  let s42 = ints_set(s41, 1042, 10) in
  let s43 = ints_set(s42, 1043, 115) in
  let s44 = ints_set(s43, 1044, 101) in
  let s45 = ints_set(s44, 1045, 116) in
  let s46 = ints_set(s45, 1046, 32) in
  let s47 = ints_set(s46, 1047, 99) in
  let s48 = ints_set(s47, 1048, 111) in
  let s49 = ints_set(s48, 1049, 109) in
  let s50 = ints_set(s49, 1050, 112) in
  let s51 = ints_set(s50, 1051, 108) in
  let s52 = ints_set(s51, 1052, 101) in
  let s53 = ints_set(s52, 1053, 116) in
  let s54 = ints_set(s53, 1054, 105) in
  let s55 = ints_set(s54, 1055, 111) in
  let s56 = ints_set(s55, 1056, 110) in
  let s57 = ints_set(s56, 1057, 45) in
  let s58 = ints_set(s57, 1058, 105) in
  let s59 = ints_set(s58, 1059, 103) in
  let s60 = ints_set(s59, 1060, 110) in
  let s61 = ints_set(s60, 1061, 111) in
  let s62 = ints_set(s61, 1062, 114) in
  let s63 = ints_set(s62, 1063, 101) in
  let s64 = ints_set(s63, 1064, 45) in
  let s65 = ints_set(s64, 1065, 99) in
  let s66 = ints_set(s65, 1066, 97) in
  let s67 = ints_set(s66, 1067, 115) in
  let s68 = ints_set(s67, 1068, 101) in
  let s69 = ints_set(s68, 1069, 32) in
  let s70 = ints_set(s69, 1070, 111) in
  let s71 = ints_set(s70, 1071, 110) in
  let s72 = ints_set(s71, 1072, 10) in
  let s73 = ints_set(s72, 1073, 115) in
  let s74 = ints_set(s73, 1074, 101) in
  let s75 = ints_set(s74, 1075, 116) in
  let s76 = ints_set(s75, 1076, 32) in
  let s77 = ints_set(s76, 1077, 115) in
  let s78 = ints_set(s77, 1078, 104) in
  let s79 = ints_set(s78, 1079, 111) in
  let s80 = ints_set(s79, 1080, 119) in
  let s81 = ints_set(s80, 1081, 45) in
  let s82 = ints_set(s81, 1082, 97) in
  let s83 = ints_set(s82, 1083, 108) in
  let s84 = ints_set(s83, 1084, 108) in
  let s85 = ints_set(s84, 1085, 45) in
  let s86 = ints_set(s85, 1086, 105) in
  let s87 = ints_set(s86, 1087, 102) in
  let s88 = ints_set(s87, 1088, 45) in
  let s89 = ints_set(s88, 1089, 97) in
  let s90 = ints_set(s89, 1090, 109) in
  let s91 = ints_set(s90, 1091, 98) in
  let s92 = ints_set(s91, 1092, 105) in
  let s93 = ints_set(s92, 1093, 103) in
  let s94 = ints_set(s93, 1094, 117) in
  let s95 = ints_set(s94, 1095, 111) in
  let s96 = ints_set(s95, 1096, 117) in
  let s97 = ints_set(s96, 1097, 115) in
  let s98 = ints_set(s97, 1098, 32) in
  let s99 = ints_set(s98, 1099, 111) in
  let s100 = ints_set(s99, 1100, 110) in
  let s101 = ints_set(s100, 1101, 10) in
  let s102 = ints_set(s101, 1102, 115) in
  let s103 = ints_set(s102, 1103, 101) in
  let s104 = ints_set(s103, 1104, 116) in
  let s105 = ints_set(s104, 1105, 32) in
  let s106 = ints_set(s105, 1106, 98) in
  let s107 = ints_set(s106, 1107, 101) in
  let s108 = ints_set(s107, 1108, 108) in
  let s109 = ints_set(s108, 1109, 108) in
  let s110 = ints_set(s109, 1110, 45) in
  let s111 = ints_set(s110, 1111, 115) in
  let s112 = ints_set(s111, 1112, 116) in
  let s113 = ints_set(s112, 1113, 121) in
  let s114 = ints_set(s113, 1114, 108) in
  let s115 = ints_set(s114, 1115, 101) in
  let s116 = ints_set(s115, 1116, 32) in
  let s117 = ints_set(s116, 1117, 110) in
  let s118 = ints_set(s117, 1118, 111) in
  let s119 = ints_set(s118, 1119, 110) in
  let s120 = ints_set(s119, 1120, 101) in
  let s121 = ints_set(s120, 1121, 10) in
  let s122 = ints_set(s121, 1122, 115) in
  let s123 = ints_set(s122, 1123, 101) in
  let s124 = ints_set(s123, 1124, 116) in
  let s125 = ints_set(s124, 1125, 32) in
  let s126 = ints_set(s125, 1126, 101) in
  let s127 = ints_set(s126, 1127, 110) in
  let s128 = ints_set(s127, 1128, 97) in
  let s129 = ints_set(s128, 1129, 98) in
  let s130 = ints_set(s129, 1130, 108) in
  let s131 = ints_set(s130, 1131, 101) in
  let s132 = ints_set(s131, 1132, 45) in
  let s133 = ints_set(s132, 1133, 98) in
  let s134 = ints_set(s133, 1134, 114) in
  let s135 = ints_set(s134, 1135, 97) in
  let s136 = ints_set(s135, 1136, 99) in
  let s137 = ints_set(s136, 1137, 107) in
  let s138 = ints_set(s137, 1138, 101) in
  let s139 = ints_set(s138, 1139, 116) in
  let s140 = ints_set(s139, 1140, 101) in
  let s141 = ints_set(s140, 1141, 100) in
  let s142 = ints_set(s141, 1142, 45) in
  let s143 = ints_set(s142, 1143, 112) in
  let s144 = ints_set(s143, 1144, 97) in
  let s145 = ints_set(s144, 1145, 115) in
  let s146 = ints_set(s145, 1146, 116) in
  let s147 = ints_set(s146, 1147, 101) in
  let s148 = ints_set(s147, 1148, 32) in
  let s149 = ints_set(s148, 1149, 111) in
  let s150 = ints_set(s149, 1150, 110) in
  let s151 = ints_set(s150, 1151, 10) in
  let s152 = ints_set(s151, 1152, 115) in
  let s153 = ints_set(s152, 1153, 101) in
  let s154 = ints_set(s153, 1154, 116) in
  let s155 = ints_set(s154, 1155, 32) in
  let s156 = ints_set(s155, 1156, 109) in
  let s157 = ints_set(s156, 1157, 97) in
  let s158 = ints_set(s157, 1158, 114) in
  let s159 = ints_set(s158, 1159, 107) in
  let s160 = ints_set(s159, 1160, 45) in
  let s161 = ints_set(s160, 1161, 115) in
  let s162 = ints_set(s161, 1162, 121) in
  let s163 = ints_set(s162, 1163, 109) in
  let s164 = ints_set(s163, 1164, 108) in
  let s165 = ints_set(s164, 1165, 105) in
  let s166 = ints_set(s165, 1166, 110) in
  let s167 = ints_set(s166, 1167, 107) in
  let s168 = ints_set(s167, 1168, 101) in
  let s169 = ints_set(s168, 1169, 100) in
  let s170 = ints_set(s169, 1170, 45) in
  let s171 = ints_set(s170, 1171, 100) in
  let s172 = ints_set(s171, 1172, 105) in
  let s173 = ints_set(s172, 1173, 114) in
  let s174 = ints_set(s173, 1174, 101) in
  let s175 = ints_set(s174, 1175, 99) in
  let s176 = ints_set(s175, 1176, 116) in
  let s177 = ints_set(s176, 1177, 111) in
  let s178 = ints_set(s177, 1178, 114) in
  let s179 = ints_set(s178, 1179, 105) in
  let s180 = ints_set(s179, 1180, 101) in
  let s181 = ints_set(s180, 1181, 115) in
  let s182 = ints_set(s181, 1182, 32) in
  let s183 = ints_set(s182, 1183, 111) in
  let s184 = ints_set(s183, 1184, 110) in
  let s185 = ints_set(s184, 1185, 10) in
  let s186 = ints_set(s185, 1186, 115) in
  let s187 = ints_set(s186, 1187, 101) in
  let s188 = ints_set(s187, 1188, 116) in
  let s189 = ints_set(s188, 1189, 32) in
  let s190 = ints_set(s189, 1190, 99) in
  let s191 = ints_set(s190, 1191, 111) in
  let s192 = ints_set(s191, 1192, 108) in
  let s193 = ints_set(s192, 1193, 111) in
  let s194 = ints_set(s193, 1194, 114) in
  let s195 = ints_set(s194, 1195, 101) in
  let s196 = ints_set(s195, 1196, 100) in
  let s197 = ints_set(s196, 1197, 45) in
  let s198 = ints_set(s197, 1198, 115) in
  let s199 = ints_set(s198, 1199, 116) in
  let s200 = ints_set(s199, 1200, 97) in
  let s201 = ints_set(s200, 1201, 116) in
  let s202 = ints_set(s201, 1202, 115) in
  let s203 = ints_set(s202, 1203, 32) in
  let s204 = ints_set(s203, 1204, 111) in
  let s205 = ints_set(s204, 1205, 110) in
  let s206 = ints_set(s205, 1206, 10) in
  let s207 = ints_set(s206, 1207, 115) in
  let s208 = ints_set(s207, 1208, 101) in
  let s209 = ints_set(s208, 1209, 116) in
  let s210 = ints_set(s209, 1210, 32) in
  let s211 = ints_set(s210, 1211, 109) in
  let s212 = ints_set(s211, 1212, 101) in
  let s213 = ints_set(s212, 1213, 110) in
  let s214 = ints_set(s213, 1214, 117) in
  let s215 = ints_set(s214, 1215, 45) in
  let s216 = ints_set(s215, 1216, 99) in
  let s217 = ints_set(s216, 1217, 111) in
  let s218 = ints_set(s217, 1218, 109) in
  let s219 = ints_set(s218, 1219, 112) in
  let s220 = ints_set(s219, 1220, 108) in
  let s221 = ints_set(s220, 1221, 101) in
  let s222 = ints_set(s221, 1222, 116) in
  let s223 = ints_set(s222, 1223, 101) in
  let s224 = ints_set(s223, 1224, 45) in
  let s225 = ints_set(s224, 1225, 100) in
  let s226 = ints_set(s225, 1226, 105) in
  let s227 = ints_set(s226, 1227, 115) in
  let s228 = ints_set(s227, 1228, 112) in
  let s229 = ints_set(s228, 1229, 108) in
  let s230 = ints_set(s229, 1230, 97) in
  let s231 = ints_set(s230, 1231, 121) in
  let s232 = ints_set(s231, 1232, 45) in
  let s233 = ints_set(s232, 1233, 112) in
  let s234 = ints_set(s233, 1234, 114) in
  let s235 = ints_set(s234, 1235, 101) in
  let s236 = ints_set(s235, 1236, 102) in
  let s237 = ints_set(s236, 1237, 105) in
  let s238 = ints_set(s237, 1238, 120) in
  let s239 = ints_set(s238, 1239, 32) in
  let s240 = ints_set(s239, 1240, 111) in
  let s241 = ints_set(s240, 1241, 110) in
  let s242 = ints_set(s241, 1242, 10) in
  let s243 = ints_set(s242, 1243, 115) in
  let s244 = ints_set(s243, 1244, 101) in
  let s245 = ints_set(s244, 1245, 116) in
  let s246 = ints_set(s245, 1246, 32) in
  let s247 = ints_set(s246, 1247, 104) in
  let s248 = ints_set(s247, 1248, 111) in
  let s249 = ints_set(s248, 1249, 114) in
  let s250 = ints_set(s249, 1250, 105) in
  let s251 = ints_set(s250, 1251, 122) in
  let s252 = ints_set(s251, 1252, 111) in
  let s253 = ints_set(s252, 1253, 110) in
  let s254 = ints_set(s253, 1254, 116) in
  let s255 = ints_set(s254, 1255, 97) in
  let s256 = ints_set(s255, 1256, 108) in
  let s257 = ints_set(s256, 1257, 45) in
  let s258 = ints_set(s257, 1258, 115) in
  let s259 = ints_set(s258, 1259, 99) in
  let s260 = ints_set(s259, 1260, 114) in
  let s261 = ints_set(s260, 1261, 111) in
  let s262 = ints_set(s261, 1262, 108) in
  let s263 = ints_set(s262, 1263, 108) in
  let s264 = ints_set(s263, 1264, 45) in
  let s265 = ints_set(s264, 1265, 109) in
  let s266 = ints_set(s265, 1266, 111) in
  let s267 = ints_set(s266, 1267, 100) in
  let s268 = ints_set(s267, 1268, 101) in
  let s269 = ints_set(s268, 1269, 32) in
  let s270 = ints_set(s269, 1270, 111) in
  let s271 = ints_set(s270, 1271, 102) in
  let s272 = ints_set(s271, 1272, 102) in
  let s273 = ints_set(s272, 1273, 10) in
  let s274 = ints_set(s273, 1274, 115) in
  let s275 = ints_set(s274, 1275, 101) in
  let s276 = ints_set(s275, 1276, 116) in
  let s277 = ints_set(s276, 1277, 32) in
  let s278 = ints_set(s277, 1278, 109) in
  let s279 = ints_set(s278, 1279, 101) in
  let s280 = ints_set(s279, 1280, 116) in
  let s281 = ints_set(s280, 1281, 97) in
  let s282 = ints_set(s281, 1282, 45) in
  let s283 = ints_set(s282, 1283, 102) in
  let s284 = ints_set(s283, 1284, 108) in
  let s285 = ints_set(s284, 1285, 97) in
  let s286 = ints_set(s285, 1286, 103) in
  let s287 = ints_set(s286, 1287, 32) in
  let s288 = ints_set(s287, 1288, 111) in
  let s289 = ints_set(s288, 1289, 110) in
  let s290 = ints_set(s289, 1290, 10) in
  let s291 = ints_set(s290, 1291, 115) in
  let s292 = ints_set(s291, 1292, 101) in
  let s293 = ints_set(s292, 1293, 116) in
  let s294 = ints_set(s293, 1294, 32) in
  let s295 = ints_set(s294, 1295, 105) in
  let s296 = ints_set(s295, 1296, 110) in
  let s297 = ints_set(s296, 1297, 112) in
  let s298 = ints_set(s297, 1298, 117) in
  let s299 = ints_set(s298, 1299, 116) in
  let s300 = ints_set(s299, 1300, 45) in
  let s301 = ints_set(s300, 1301, 109) in
  let s302 = ints_set(s301, 1302, 101) in
  let s303 = ints_set(s302, 1303, 116) in
  let s304 = ints_set(s303, 1304, 97) in
  let s305 = ints_set(s304, 1305, 32) in
  let s306 = ints_set(s305, 1306, 111) in
  let s307 = ints_set(s306, 1307, 110) in
  let s308 = ints_set(s307, 1308, 10) in
  let s309 = ints_set(s308, 1309, 115) in
  let s310 = ints_set(s309, 1310, 101) in
  let s311 = ints_set(s310, 1311, 116) in
  let s312 = ints_set(s311, 1312, 32) in
  let s313 = ints_set(s312, 1313, 111) in
  let s314 = ints_set(s313, 1314, 117) in
  let s315 = ints_set(s314, 1315, 116) in
  let s316 = ints_set(s315, 1316, 112) in
  let s317 = ints_set(s316, 1317, 117) in
  let s318 = ints_set(s317, 1318, 116) in
  let s319 = ints_set(s318, 1319, 45) in
  let s320 = ints_set(s319, 1320, 109) in
  let s321 = ints_set(s320, 1321, 101) in
  let s322 = ints_set(s321, 1322, 116) in
  let s323 = ints_set(s322, 1323, 97) in
  let s324 = ints_set(s323, 1324, 32) in
  let s325 = ints_set(s324, 1325, 111) in
  let s326 = ints_set(s325, 1326, 110) in
  let s327 = ints_set(s326, 1327, 10) in
  let sv = validate(s327, 328) in
  record_test(sv, 22, 1, 0);

fn test_23(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 9) in
  let s2 = ints_set(s1, 1002, 102) in
  let s3 = ints_set(s2, 1003, 111) in
  let s4 = ints_set(s3, 1004, 111) in
  let s5 = ints_set(s4, 1005, 32) in
  let s6 = ints_set(s5, 1006, 98) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 13) in
  let s10 = ints_set(s9, 1010, 10) in
  let s11 = ints_set(s10, 1011, 115) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 98) in
  let s16 = ints_set(s15, 1016, 101) in
  let s17 = ints_set(s16, 1017, 108) in
  let s18 = ints_set(s17, 1018, 108) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 116) in
  let s22 = ints_set(s21, 1022, 121) in
  let s23 = ints_set(s22, 1023, 108) in
  let s24 = ints_set(s23, 1024, 101) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 118) in
  let s27 = ints_set(s26, 1027, 105) in
  let s28 = ints_set(s27, 1028, 115) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 98) in
  let s31 = ints_set(s30, 1031, 108) in
  let s32 = ints_set(s31, 1032, 101) in
  let s33 = ints_set(s32, 1033, 13) in
  let s34 = ints_set(s33, 1034, 10) in
  let sv = validate(s34, 35) in
  record_test(sv, 23, 1, 0);

fn test_24(s: ints) -> ints =
  let sv = validate(s, 0) in
  record_test(sv, 24, 0, 10);

fn test_25(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 32) in
  let s3 = ints_set(s2, 1003, 9) in
  let s4 = ints_set(s3, 1004, 10) in
  let s5 = ints_set(s4, 1005, 10) in
  let sv = validate(s5, 6) in
  record_test(sv, 25, 0, 10);

fn test_26(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 106) in
  let s3 = ints_set(s2, 1003, 117) in
  let s4 = ints_set(s3, 1004, 115) in
  let s5 = ints_set(s4, 1005, 116) in
  let s6 = ints_set(s5, 1006, 32) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 99) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 109) in
  let s12 = ints_set(s11, 1012, 109) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 110) in
  let s15 = ints_set(s14, 1015, 116) in
  let s16 = ints_set(s15, 1016, 10) in
  let s17 = ints_set(s16, 1017, 35) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 97) in
  let s20 = ints_set(s19, 1020, 110) in
  let s21 = ints_set(s20, 1021, 111) in
  let s22 = ints_set(s21, 1022, 116) in
  let s23 = ints_set(s22, 1023, 104) in
  let s24 = ints_set(s23, 1024, 101) in
  let s25 = ints_set(s24, 1025, 114) in
  let s26 = ints_set(s25, 1026, 10) in
  let sv = validate(s26, 27) in
  record_test(sv, 26, 0, 10);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 0) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 27, 0, 1);

fn test_28(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 27) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 110) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 28, 0, 1);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 98) in
  let s3 = ints_set(s2, 1003, 97) in
  let s4 = ints_set(s3, 1004, 100) in
  let s5 = ints_set(s4, 1005, 7) in
  let s6 = ints_set(s5, 1006, 10) in
  let s7 = ints_set(s6, 1007, 115) in
  let s8 = ints_set(s7, 1008, 101) in
  let s9 = ints_set(s8, 1009, 116) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 109) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 97) in
  let s15 = ints_set(s14, 1015, 45) in
  let s16 = ints_set(s15, 1016, 102) in
  let s17 = ints_set(s16, 1017, 108) in
  let s18 = ints_set(s17, 1018, 97) in
  let s19 = ints_set(s18, 1019, 103) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 111) in
  let s22 = ints_set(s21, 1022, 110) in
  let s23 = ints_set(s22, 1023, 10) in
  let sv = validate(s23, 24) in
  record_test(sv, 29, 0, 1);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 127) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 30, 0, 1);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 13) in
  let s17 = ints_set(s16, 1017, 115) in
  let s18 = ints_set(s17, 1018, 101) in
  let s19 = ints_set(s18, 1019, 116) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 105) in
  let s22 = ints_set(s21, 1022, 110) in
  let s23 = ints_set(s22, 1023, 112) in
  let s24 = ints_set(s23, 1024, 117) in
  let s25 = ints_set(s24, 1025, 116) in
  let s26 = ints_set(s25, 1026, 45) in
  let s27 = ints_set(s26, 1027, 109) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 116) in
  let s30 = ints_set(s29, 1030, 97) in
  let s31 = ints_set(s30, 1031, 32) in
  let s32 = ints_set(s31, 1032, 111) in
  let s33 = ints_set(s32, 1033, 110) in
  let s34 = ints_set(s33, 1034, 10) in
  let sv = validate(s34, 35) in
  record_test(sv, 31, 0, 2);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 13) in
  let sv = validate(s16, 17) in
  record_test(sv, 32, 0, 2);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 98) in
  let s1 = ints_set(s0, 1001, 105) in
  let s2 = ints_set(s1, 1002, 110) in
  let s3 = ints_set(s2, 1003, 100) in
  let s4 = ints_set(s3, 1004, 32) in
  let s5 = ints_set(s4, 1005, 109) in
  let s6 = ints_set(s5, 1006, 101) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 45) in
  let s10 = ints_set(s9, 1010, 102) in
  let s11 = ints_set(s10, 1011, 108) in
  let s12 = ints_set(s11, 1012, 97) in
  let s13 = ints_set(s12, 1013, 103) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 110) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 33, 0, 3);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let sv = validate(s2, 3) in
  record_test(sv, 34, 0, 3);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 10) in
  let sv = validate(s3, 4) in
  record_test(sv, 35, 0, 3);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 32) in
  let s5 = ints_set(s4, 1005, 32) in
  let sv = validate(s5, 6) in
  record_test(sv, 36, 0, 4);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 110) in
  let s7 = ints_set(s6, 1007, 101) in
  let s8 = ints_set(s7, 1008, 120) in
  let s9 = ints_set(s8, 1009, 105) in
  let s10 = ints_set(s9, 1010, 115) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 110) in
  let s14 = ints_set(s13, 1014, 116) in
  let s15 = ints_set(s14, 1015, 45) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 112) in
  let s18 = ints_set(s17, 1018, 116) in
  let s19 = ints_set(s18, 1019, 105) in
  let s20 = ints_set(s19, 1020, 111) in
  let s21 = ints_set(s20, 1021, 110) in
  let s22 = ints_set(s21, 1022, 32) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 110) in
  let s25 = ints_set(s24, 1025, 10) in
  let sv = validate(s25, 26) in
  record_test(sv, 37, 0, 5);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 77) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 70) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 10) in
  let sv = validate(s16, 17) in
  record_test(sv, 38, 0, 5);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 10) in
  let sv = validate(s13, 14) in
  record_test(sv, 39, 0, 7);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 32) in
  let s16 = ints_set(s15, 1016, 10) in
  let sv = validate(s16, 17) in
  record_test(sv, 40, 0, 7);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let sv = validate(s12, 13) in
  record_test(sv, 41, 0, 7);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 99) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 111) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 100) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 115) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 97) in
  let s15 = ints_set(s14, 1015, 116) in
  let s16 = ints_set(s15, 1016, 115) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 110) in
  let s20 = ints_set(s19, 1020, 10) in
  let s21 = ints_set(s20, 1021, 115) in
  let s22 = ints_set(s21, 1022, 101) in
  let s23 = ints_set(s22, 1023, 116) in
  let s24 = ints_set(s23, 1024, 32) in
  let s25 = ints_set(s24, 1025, 99) in
  let s26 = ints_set(s25, 1026, 111) in
  let s27 = ints_set(s26, 1027, 108) in
  let s28 = ints_set(s27, 1028, 111) in
  let s29 = ints_set(s28, 1029, 114) in
  let s30 = ints_set(s29, 1030, 101) in
  let s31 = ints_set(s30, 1031, 100) in
  let s32 = ints_set(s31, 1032, 45) in
  let s33 = ints_set(s32, 1033, 115) in
  let s34 = ints_set(s33, 1034, 116) in
  let s35 = ints_set(s34, 1035, 97) in
  let s36 = ints_set(s35, 1036, 116) in
  let s37 = ints_set(s36, 1037, 115) in
  let s38 = ints_set(s37, 1038, 32) in
  let s39 = ints_set(s38, 1039, 111) in
  let s40 = ints_set(s39, 1040, 110) in
  let s41 = ints_set(s40, 1041, 10) in
  let sv = validate(s41, 42) in
  record_test(sv, 42, 0, 6);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 100) in
  let s6 = ints_set(s5, 1006, 105) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 105) in
  let s9 = ints_set(s8, 1009, 110) in
  let s10 = ints_set(s9, 1010, 103) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 109) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 100) in
  let s15 = ints_set(s14, 1015, 101) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 101) in
  let s18 = ints_set(s17, 1018, 109) in
  let s19 = ints_set(s18, 1019, 97) in
  let s20 = ints_set(s19, 1020, 99) in
  let s21 = ints_set(s20, 1021, 115) in
  let s22 = ints_set(s21, 1022, 10) in
  let s23 = ints_set(s22, 1023, 115) in
  let s24 = ints_set(s23, 1024, 101) in
  let s25 = ints_set(s24, 1025, 116) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 101) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 116) in
  let s31 = ints_set(s30, 1031, 105) in
  let s32 = ints_set(s31, 1032, 110) in
  let s33 = ints_set(s32, 1033, 103) in
  let s34 = ints_set(s33, 1034, 45) in
  let s35 = ints_set(s34, 1035, 109) in
  let s36 = ints_set(s35, 1036, 111) in
  let s37 = ints_set(s36, 1037, 100) in
  let s38 = ints_set(s37, 1038, 101) in
  let s39 = ints_set(s38, 1039, 32) in
  let s40 = ints_set(s39, 1040, 118) in
  let s41 = ints_set(s40, 1041, 105) in
  let s42 = ints_set(s41, 1042, 10) in
  let sv = validate(s42, 43) in
  record_test(sv, 43, 0, 6);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 98) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 115) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 121) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 110) in
  let s18 = ints_set(s17, 1018, 101) in
  let s19 = ints_set(s18, 1019, 10) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 101) in
  let s22 = ints_set(s21, 1022, 116) in
  let s23 = ints_set(s22, 1023, 32) in
  let s24 = ints_set(s23, 1024, 98) in
  let s25 = ints_set(s24, 1025, 101) in
  let s26 = ints_set(s25, 1026, 108) in
  let s27 = ints_set(s26, 1027, 108) in
  let s28 = ints_set(s27, 1028, 45) in
  let s29 = ints_set(s28, 1029, 115) in
  let s30 = ints_set(s29, 1030, 116) in
  let s31 = ints_set(s30, 1031, 121) in
  let s32 = ints_set(s31, 1032, 108) in
  let s33 = ints_set(s32, 1033, 101) in
  let s34 = ints_set(s33, 1034, 32) in
  let s35 = ints_set(s34, 1035, 118) in
  let s36 = ints_set(s35, 1036, 105) in
  let s37 = ints_set(s36, 1037, 115) in
  let s38 = ints_set(s37, 1038, 105) in
  let s39 = ints_set(s38, 1039, 98) in
  let s40 = ints_set(s39, 1040, 108) in
  let s41 = ints_set(s40, 1041, 101) in
  let sv = validate(s41, 42) in
  record_test(sv, 44, 0, 6);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 99) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 111) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 100) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 115) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 97) in
  let s15 = ints_set(s14, 1015, 116) in
  let s16 = ints_set(s15, 1016, 115) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 121) in
  let s19 = ints_set(s18, 1019, 101) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 10) in
  let sv = validate(s21, 22) in
  record_test(sv, 45, 0, 8);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 98) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 115) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 121) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 117) in
  let s18 = ints_set(s17, 1018, 100) in
  let s19 = ints_set(s18, 1019, 10) in
  let sv = validate(s19, 20) in
  record_test(sv, 46, 0, 8);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 101) in
  let s2 = ints_set(s1, 1002, 116) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 101) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 45) in
  let s9 = ints_set(s8, 1009, 102) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 101) in
  let s18 = ints_set(s17, 1018, 120) in
  let s19 = ints_set(s18, 1019, 116) in
  let s20 = ints_set(s19, 1020, 114) in
  let s21 = ints_set(s20, 1021, 97) in
  let s22 = ints_set(s21, 1022, 10) in
  let sv = validate(s22, 23) in
  record_test(sv, 47, 0, 9);

fn main(in_s: ints) -> ints =
  let s1 = ints_set(in_s, 0, 1229869138) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 48) in
  let s5 = ints_set(s4, 5, 1229869138) in
  let t0 = test_00(s5) in
  let t1 = test_01(t0) in
  let t2 = test_02(t1) in
  let t3 = test_03(t2) in
  let t4 = test_04(t3) in
  let t5 = test_05(t4) in
  let t6 = test_06(t5) in
  let t7 = test_07(t6) in
  let t8 = test_08(t7) in
  let t9 = test_09(t8) in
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
