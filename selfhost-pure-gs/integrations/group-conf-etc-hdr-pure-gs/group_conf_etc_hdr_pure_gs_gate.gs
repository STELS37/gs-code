// group-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM group.conf(5) (/etc/security/group.conf).
//
// Syntax: services;ttys;users;times;groups (exactly 5 non-empty semicolon-separated fields)
// Supports '#' full-line comments, blank lines, optional spaces/tabs around ';', LF/CRLF.
// Rejects empty fields, missing/extra ';', duplicate rules (double-hashed signature in
// staged pending slots + flat dup_pair_step pass), bare CR, control bytes (except HT/LF/CR),
// DEL, empty/whitespace-only/comment-only, and oversized (>4096) inputs.
//
// MAGIC = 0x47525043 ("GRPC") = 1196576835
// Output ABI (s:ints, nw=8192):
//   s[0] = 1196576835 ("GRPC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1196576835)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 131 + b) % 1000033;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

// ph:
//  0 = line start / leading ws
//  1 = field 0 (services, non-empty)
//  2 = field 1 (ttys)
//  3 = field 2 (users)
//  4 = field 3 (times)
//  5 = field 4 (groups)
//  7 = '#' comment until EOL
//  8 = saw CR (expecting LF)

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph0 = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nr0 = ints_get(s, 204, 0) in
  let cn0 = ints_get(s, 205, 0) in
  let h10 = ints_get(s, 206, 0) in
  let h20 = ints_get(s, 207, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let is_semi = b == 59 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_eol = bor(is_lf, is_cr) in
  let is_nonws = band(bnot(ws), bnot(is_eol)) in
  let active = e0 == 0 ? 1 : 0 in
  let cr_ok = band(ph0 == 8 ? 1 : 0, is_lf) in
  let cr_bad = band(ph0 == 8 ? 1 : 0, bnot(is_lf)) in
  let e_ctl = ctl == 1 ? 1 : (cr_bad == 1 ? 2 : 0) in
  let go = band(active, e_ctl == 0 ? 1 : 0) in
  let p0_ws = band(ph0 == 0 ? 1 : 0, ws) in
  let p0_eol = band(ph0 == 0 ? 1 : 0, is_eol) in
  let p0_hash = band(ph0 == 0 ? 1 : 0, is_hash) in
  let p0_semi = band(ph0 == 0 ? 1 : 0, is_semi) in
  let p0_tok = band(ph0 == 0 ? 1 : 0, band(is_nonws, band(bnot(is_hash), bnot(is_semi)))) in
  let p1_semi = band(ph0 == 1 ? 1 : 0, is_semi) in
  let p1_eol = band(ph0 == 1 ? 1 : 0, is_eol) in
  let p1_nonws = band(ph0 == 1 ? 1 : 0, band(is_nonws, bnot(is_semi))) in
  let p1_ws = band(ph0 == 1 ? 1 : 0, ws) in
  let p2_semi = band(ph0 == 2 ? 1 : 0, is_semi) in
  let p2_semi_ok = band(p2_semi, cn0 > 0 ? 1 : 0) in
  let p2_semi_bad = band(p2_semi, cn0 == 0 ? 1 : 0) in
  let p2_eol = band(ph0 == 2 ? 1 : 0, is_eol) in
  let p2_nonws = band(ph0 == 2 ? 1 : 0, band(is_nonws, bnot(is_semi))) in
  let p2_ws = band(ph0 == 2 ? 1 : 0, ws) in
  let p3_semi = band(ph0 == 3 ? 1 : 0, is_semi) in
  let p3_semi_ok = band(p3_semi, cn0 > 0 ? 1 : 0) in
  let p3_semi_bad = band(p3_semi, cn0 == 0 ? 1 : 0) in
  let p3_eol = band(ph0 == 3 ? 1 : 0, is_eol) in
  let p3_nonws = band(ph0 == 3 ? 1 : 0, band(is_nonws, bnot(is_semi))) in
  let p3_ws = band(ph0 == 3 ? 1 : 0, ws) in
  let p4_semi = band(ph0 == 4 ? 1 : 0, is_semi) in
  let p4_semi_ok = band(p4_semi, cn0 > 0 ? 1 : 0) in
  let p4_semi_bad = band(p4_semi, cn0 == 0 ? 1 : 0) in
  let p4_eol = band(ph0 == 4 ? 1 : 0, is_eol) in
  let p4_nonws = band(ph0 == 4 ? 1 : 0, band(is_nonws, bnot(is_semi))) in
  let p4_ws = band(ph0 == 4 ? 1 : 0, ws) in
  let p5_semi = band(ph0 == 5 ? 1 : 0, is_semi) in
  let p5_eol = band(ph0 == 5 ? 1 : 0, is_eol) in
  let p5_eol_ok = band(p5_eol, cn0 > 0 ? 1 : 0) in
  let p5_eol_bad = band(p5_eol, cn0 == 0 ? 1 : 0) in
  let p5_nonws = band(ph0 == 5 ? 1 : 0, band(is_nonws, bnot(is_semi))) in
  let p5_ws = band(ph0 == 5 ? 1 : 0, ws) in
  let p7_eol = band(ph0 == 7 ? 1 : 0, is_eol) in
  let p7_stay = band(ph0 == 7 ? 1 : 0, bnot(is_eol)) in
  let e_logic =
    p0_semi == 1 ? 3 :
    (p1_eol == 1 ? 8 :
    (p2_semi_bad == 1 ? 4 :
    (p2_eol == 1 ? 8 :
    (p3_semi_bad == 1 ? 5 :
    (p3_eol == 1 ? 8 :
    (p4_semi_bad == 1 ? 6 :
    (p4_eol == 1 ? 8 :
    (p5_semi == 1 ? 9 :
    (p5_eol_bad == 1 ? 7 : 0))))))))) in
  let e_new = e0 > 0 ? e0 : (e_ctl > 0 ? e_ctl : (go == 1 ? e_logic : 0)) in
  let eol_next = is_cr == 1 ? 8 : 0 in
  let ph_calc =
    cr_ok == 1 ? 0 :
    (p0_ws == 1 ? 0 :
    (p0_eol == 1 ? eol_next :
    (p0_hash == 1 ? 7 :
    (p0_tok == 1 ? 1 :
    (p1_semi == 1 ? 2 :
    (p1_nonws == 1 ? 1 :
    (p1_ws == 1 ? 1 :
    (p2_semi_ok == 1 ? 3 :
    (p2_nonws == 1 ? 2 :
    (p2_ws == 1 ? 2 :
    (p3_semi_ok == 1 ? 4 :
    (p3_nonws == 1 ? 3 :
    (p3_ws == 1 ? 3 :
    (p4_semi_ok == 1 ? 5 :
    (p4_nonws == 1 ? 4 :
    (p4_ws == 1 ? 4 :
    (p5_eol_ok == 1 ? eol_next :
    (p5_nonws == 1 ? 5 :
    (p5_ws == 1 ? 5 :
    (p7_eol == 1 ? eol_next :
    (p7_stay == 1 ? 7 : ph0))))))))))))))))))))) in
  let ph_new = go == 1 ? ph_calc : ph0 in
  let any_tok = bor(p0_tok, bor(p1_nonws, bor(p2_nonws, bor(p3_nonws, bor(p4_nonws, p5_nonws))))) in
  let any_semi_ok = bor(p1_semi, bor(p2_semi_ok, bor(p3_semi_ok, p4_semi_ok))) in
  let do_flush = band(go, band(p5_eol_ok, nr0 < 64 ? 1 : 0)) in
  let w_slot1 = do_flush == 1 ? (220 + nr0) : 210 in
  let w_slot2 = do_flush == 1 ? (300 + nr0) : 210 in
  let w_val1 = do_flush == 1 ? h10 : 0 in
  let w_val2 = do_flush == 1 ? h20 : 0 in
  let nr_new = do_flush == 1 ? (nr0 + 1) : nr0 in
  let cn_new =
    go == 0 ? cn0 :
    (any_tok == 1 ? (cn0 + 1) :
    (bor(any_semi_ok, p5_eol_ok) == 1 ? 0 : cn0)) in
  let h1_new =
    go == 0 ? h10 :
    (any_tok == 1 ? hstep(h10, b) :
    (any_semi_ok == 1 ? hstep(h10, 59) :
    (p5_eol_ok == 1 ? 0 : h10))) in
  let h2_new =
    go == 0 ? h20 :
    (any_tok == 1 ? hstep2(h20, b) :
    (any_semi_ok == 1 ? hstep2(h20, 59) :
    (p5_eol_ok == 1 ? 0 : h20))) in
  let s1 = ints_set(s, 202, ph_new) in
  let s2 = ints_set(s1, 203, e_new) in
  let s3 = ints_set(s2, 204, nr_new) in
  let s4 = ints_set(s3, 205, cn_new) in
  let s5 = ints_set(s4, 206, h1_new) in
  let s6 = ints_set(s5, 207, h2_new) in
  let s7 = ints_set(s6, w_slot1, w_val1) in
  ints_set(s7, w_slot2, w_val2);

fn finalize_eof(s: ints, len: int) -> ints =
  let ph0 = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nr0 = ints_get(s, 204, 0) in
  let cn0 = ints_get(s, 205, 0) in
  let h10 = ints_get(s, 206, 0) in
  let h20 = ints_get(s, 207, 0) in
  let active = e0 == 0 ? 1 : 0 in
  let e_eof =
    len == 0 ? 11 :
    (len > 4096 ? 12 :
    (ph0 == 8 ? 2 :
    (ph0 == 1 ? 8 :
    (ph0 == 2 ? 8 :
    (ph0 == 3 ? 8 :
    (ph0 == 4 ? 8 :
    (band(ph0 == 5 ? 1 : 0, cn0 == 0 ? 1 : 0) == 1 ? 7 : 0))))))) in
  let do_flush = band(active, band(e_eof == 0 ? 1 : 0, band(ph0 == 5 ? 1 : 0, band(cn0 > 0 ? 1 : 0, nr0 < 64 ? 1 : 0)))) in
  let w_slot1 = do_flush == 1 ? (220 + nr0) : 210 in
  let w_slot2 = do_flush == 1 ? (300 + nr0) : 210 in
  let w_val1 = do_flush == 1 ? h10 : 0 in
  let w_val2 = do_flush == 1 ? h20 : 0 in
  let nr_final = do_flush == 1 ? (nr0 + 1) : nr0 in
  let e_tmp = e0 > 0 ? e0 : e_eof in
  let e_final = e_tmp > 0 ? e_tmp : (nr_final == 0 ? 11 : 0) in
  let s1 = ints_set(s, 203, e_final) in
  let s2 = ints_set(s1, 204, nr_final) in
  let s3 = ints_set(s2, w_slot1, w_val1) in
  ints_set(s3, w_slot2, w_val2);

fn dup_pair_step(s: ints, k: int, nr: int) -> ints =
  let i = k / 64 in
  let j = k % 64 in
  let valid = band(i < nr ? 1 : 0, band(j < nr ? 1 : 0, i < j ? 1 : 0)) in
  let a1 = ints_get(s, 220 + i, 0) in
  let b1 = ints_get(s, 220 + j, 0) in
  let a2 = ints_get(s, 300 + i, 0) in
  let b2 = ints_get(s, 300 + j, 0) in
  let is_dup = band(valid, band(a1 == b1 ? 1 : 0, a2 == b2 ? 1 : 0)) in
  let e0 = ints_get(s, 203, 0) in
  let e_new = e0 > 0 ? e0 : (is_dup == 1 ? 10 : 0) in
  ints_set(s, 203, e_new);

fn validate(s: ints, len: int) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 204, 0) in
  let s4 = ints_set(s3, 205, 0) in
  let s5 = ints_set(s4, 206, 0) in
  let s6 = ints_set(s5, 207, 0) in
  let run_len = band(len > 0 ? 1 : 0, len <= 4096 ? 1 : 0) == 1 ? len : 0 in
  let s7 = iterate(step_byte, run_len, s6, 0) in
  let s8 = finalize_eof(s7, len) in
  let e1 = ints_get(s8, 203, 0) in
  let nr = ints_get(s8, 204, 0) in
  let dup_n = band(e1 == 0 ? 1 : 0, nr > 1 ? 1 : 0) == 1 ? (nr * 64) : 0 in
  iterate(dup_pair_step, dup_n, s8, nr);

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
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 42) in
  let s9 = ints_set(s8, 1009, 59) in
  let s10 = ints_set(s9, 1010, 65) in
  let s11 = ints_set(s10, 1011, 108) in
  let s12 = ints_set(s11, 1012, 48) in
  let s13 = ints_set(s12, 1013, 48) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 45) in
  let s17 = ints_set(s16, 1017, 50) in
  let s18 = ints_set(s17, 1018, 52) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 48) in
  let s21 = ints_set(s20, 1021, 59) in
  let s22 = ints_set(s21, 1022, 97) in
  let s23 = ints_set(s22, 1023, 117) in
  let s24 = ints_set(s23, 1024, 100) in
  let s25 = ints_set(s24, 1025, 105) in
  let s26 = ints_set(s25, 1026, 111) in
  let s27 = ints_set(s26, 1027, 44) in
  let s28 = ints_set(s27, 1028, 118) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 100) in
  let s31 = ints_set(s30, 1031, 101) in
  let s32 = ints_set(s31, 1032, 111) in
  let s33 = ints_set(s32, 1033, 10) in
  let sv = validate(s33, 34) in
  record_test(sv, 0, 1, 0);

fn test_01(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 120) in
  let s1 = ints_set(s0, 1001, 115) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 59) in
  let s4 = ints_set(s3, 1004, 42) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 33) in
  let s7 = ints_set(s6, 1007, 114) in
  let s8 = ints_set(s7, 1008, 111) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 116) in
  let s11 = ints_set(s10, 1011, 59) in
  let s12 = ints_set(s11, 1012, 65) in
  let s13 = ints_set(s12, 1013, 108) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 45) in
  let s19 = ints_set(s18, 1019, 50) in
  let s20 = ints_set(s19, 1020, 52) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 59) in
  let s24 = ints_set(s23, 1024, 102) in
  let s25 = ints_set(s24, 1025, 108) in
  let s26 = ints_set(s25, 1026, 111) in
  let s27 = ints_set(s26, 1027, 112) in
  let s28 = ints_set(s27, 1028, 112) in
  let s29 = ints_set(s28, 1029, 121) in
  let s30 = ints_set(s29, 1030, 44) in
  let s31 = ints_set(s30, 1031, 99) in
  let s32 = ints_set(s31, 1032, 100) in
  let s33 = ints_set(s32, 1033, 114) in
  let s34 = ints_set(s33, 1034, 111) in
  let s35 = ints_set(s34, 1035, 109) in
  let s36 = ints_set(s35, 1036, 10) in
  let sv = validate(s36, 37) in
  record_test(sv, 1, 1, 0);

fn test_02(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 115) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 100) in
  let s4 = ints_set(s3, 1004, 59) in
  let s5 = ints_set(s4, 1005, 42) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 105) in
  let s10 = ints_set(s9, 1010, 99) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 87) in
  let s14 = ints_set(s13, 1014, 107) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 56) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 49) in
  let s21 = ints_set(s20, 1021, 56) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 100) in
  let s26 = ints_set(s25, 1026, 111) in
  let s27 = ints_set(s26, 1027, 99) in
  let s28 = ints_set(s27, 1028, 107) in
  let s29 = ints_set(s28, 1029, 101) in
  let s30 = ints_set(s29, 1030, 114) in
  let s31 = ints_set(s30, 1031, 10) in
  let sv = validate(s31, 32) in
  record_test(sv, 2, 1, 0);

fn test_03(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 42) in
  let s1 = ints_set(s0, 1001, 59) in
  let s2 = ints_set(s1, 1002, 42) in
  let s3 = ints_set(s2, 1003, 59) in
  let s4 = ints_set(s3, 1004, 42) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 65) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 48) in
  let s9 = ints_set(s8, 1009, 48) in
  let s10 = ints_set(s9, 1010, 48) in
  let s11 = ints_set(s10, 1011, 48) in
  let s12 = ints_set(s11, 1012, 45) in
  let s13 = ints_set(s12, 1013, 50) in
  let s14 = ints_set(s13, 1014, 52) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 59) in
  let s18 = ints_set(s17, 1018, 117) in
  let s19 = ints_set(s18, 1019, 115) in
  let s20 = ints_set(s19, 1020, 101) in
  let s21 = ints_set(s20, 1021, 114) in
  let s22 = ints_set(s21, 1022, 115) in
  let s23 = ints_set(s22, 1023, 10) in
  let sv = validate(s23, 24) in
  record_test(sv, 3, 1, 0);

fn test_04(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 33) in
  let s1 = ints_set(s0, 1001, 108) in
  let s2 = ints_set(s1, 1002, 111) in
  let s3 = ints_set(s2, 1003, 103) in
  let s4 = ints_set(s3, 1004, 105) in
  let s5 = ints_set(s4, 1005, 110) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 116) in
  let s9 = ints_set(s8, 1009, 121) in
  let s10 = ints_set(s9, 1010, 49) in
  let s11 = ints_set(s10, 1011, 59) in
  let s12 = ints_set(s11, 1012, 103) in
  let s13 = ints_set(s12, 1013, 117) in
  let s14 = ints_set(s13, 1014, 101) in
  let s15 = ints_set(s14, 1015, 115) in
  let s16 = ints_set(s15, 1016, 116) in
  let s17 = ints_set(s16, 1017, 59) in
  let s18 = ints_set(s17, 1018, 83) in
  let s19 = ints_set(s18, 1019, 97) in
  let s20 = ints_set(s19, 1020, 83) in
  let s21 = ints_set(s20, 1021, 117) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 48) in
  let s26 = ints_set(s25, 1026, 45) in
  let s27 = ints_set(s26, 1027, 50) in
  let s28 = ints_set(s27, 1028, 52) in
  let s29 = ints_set(s28, 1029, 48) in
  let s30 = ints_set(s29, 1030, 48) in
  let s31 = ints_set(s30, 1031, 59) in
  let s32 = ints_set(s31, 1032, 112) in
  let s33 = ints_set(s32, 1033, 108) in
  let s34 = ints_set(s33, 1034, 117) in
  let s35 = ints_set(s34, 1035, 103) in
  let s36 = ints_set(s35, 1036, 100) in
  let s37 = ints_set(s36, 1037, 101) in
  let s38 = ints_set(s37, 1038, 118) in
  let s39 = ints_set(s38, 1039, 10) in
  let sv = validate(s39, 40) in
  record_test(sv, 4, 1, 0);

fn test_05(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 124) in
  let s6 = ints_set(s5, 1006, 115) in
  let s7 = ints_set(s6, 1007, 115) in
  let s8 = ints_set(s7, 1008, 104) in
  let s9 = ints_set(s8, 1009, 100) in
  let s10 = ints_set(s9, 1010, 59) in
  let s11 = ints_set(s10, 1011, 42) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 112) in
  let s15 = ints_set(s14, 1015, 115) in
  let s16 = ints_set(s15, 1016, 59) in
  let s17 = ints_set(s16, 1017, 65) in
  let s18 = ints_set(s17, 1018, 108) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 54) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 45) in
  let s24 = ints_set(s23, 1024, 50) in
  let s25 = ints_set(s24, 1025, 50) in
  let s26 = ints_set(s25, 1026, 48) in
  let s27 = ints_set(s26, 1027, 48) in
  let s28 = ints_set(s27, 1028, 59) in
  let s29 = ints_set(s28, 1029, 97) in
  let s30 = ints_set(s29, 1030, 100) in
  let s31 = ints_set(s30, 1031, 109) in
  let s32 = ints_set(s31, 1032, 44) in
  let s33 = ints_set(s32, 1033, 115) in
  let s34 = ints_set(s33, 1034, 121) in
  let s35 = ints_set(s34, 1035, 115) in
  let s36 = ints_set(s35, 1036, 116) in
  let s37 = ints_set(s36, 1037, 101) in
  let s38 = ints_set(s37, 1038, 109) in
  let s39 = ints_set(s38, 1039, 100) in
  let s40 = ints_set(s39, 1040, 45) in
  let s41 = ints_set(s40, 1041, 106) in
  let s42 = ints_set(s41, 1042, 111) in
  let s43 = ints_set(s42, 1043, 117) in
  let s44 = ints_set(s43, 1044, 114) in
  let s45 = ints_set(s44, 1045, 110) in
  let s46 = ints_set(s45, 1046, 97) in
  let s47 = ints_set(s46, 1047, 108) in
  let s48 = ints_set(s47, 1048, 10) in
  let sv = validate(s48, 49) in
  record_test(sv, 5, 1, 0);

fn test_06(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 121) in
  let s9 = ints_set(s8, 1009, 49) in
  let s10 = ints_set(s9, 1010, 124) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 116) in
  let s13 = ints_set(s12, 1013, 121) in
  let s14 = ints_set(s13, 1014, 50) in
  let s15 = ints_set(s14, 1015, 59) in
  let s16 = ints_set(s15, 1016, 97) in
  let s17 = ints_set(s16, 1017, 100) in
  let s18 = ints_set(s17, 1018, 109) in
  let s19 = ints_set(s18, 1019, 105) in
  let s20 = ints_set(s19, 1020, 110) in
  let s21 = ints_set(s20, 1021, 59) in
  let s22 = ints_set(s21, 1022, 65) in
  let s23 = ints_set(s22, 1023, 108) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 48) in
  let s26 = ints_set(s25, 1026, 48) in
  let s27 = ints_set(s26, 1027, 48) in
  let s28 = ints_set(s27, 1028, 45) in
  let s29 = ints_set(s28, 1029, 50) in
  let s30 = ints_set(s29, 1030, 52) in
  let s31 = ints_set(s30, 1031, 48) in
  let s32 = ints_set(s31, 1032, 48) in
  let s33 = ints_set(s32, 1033, 59) in
  let s34 = ints_set(s33, 1034, 119) in
  let s35 = ints_set(s34, 1035, 104) in
  let s36 = ints_set(s35, 1036, 101) in
  let s37 = ints_set(s36, 1037, 101) in
  let s38 = ints_set(s37, 1038, 108) in
  let s39 = ints_set(s38, 1039, 10) in
  let sv = validate(s39, 40) in
  record_test(sv, 6, 1, 0);

fn test_07(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 115) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 100) in
  let s4 = ints_set(s3, 1004, 59) in
  let s5 = ints_set(s4, 1005, 42) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 105) in
  let s10 = ints_set(s9, 1010, 99) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 38) in
  let s13 = ints_set(s12, 1013, 33) in
  let s14 = ints_set(s13, 1014, 98) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 98) in
  let s17 = ints_set(s16, 1017, 59) in
  let s18 = ints_set(s17, 1018, 77) in
  let s19 = ints_set(s18, 1019, 111) in
  let s20 = ints_set(s19, 1020, 48) in
  let s21 = ints_set(s20, 1021, 56) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 45) in
  let s25 = ints_set(s24, 1025, 50) in
  let s26 = ints_set(s25, 1026, 48) in
  let s27 = ints_set(s26, 1027, 48) in
  let s28 = ints_set(s27, 1028, 48) in
  let s29 = ints_set(s28, 1029, 59) in
  let s30 = ints_set(s29, 1030, 115) in
  let s31 = ints_set(s30, 1031, 117) in
  let s32 = ints_set(s31, 1032, 100) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 10) in
  let sv = validate(s34, 35) in
  record_test(sv, 7, 1, 0);

fn test_08(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 100) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 118) in
  let s11 = ints_set(s10, 1011, 59) in
  let s12 = ints_set(s11, 1012, 87) in
  let s13 = ints_set(s12, 1013, 107) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 56) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 45) in
  let s19 = ints_set(s18, 1019, 49) in
  let s20 = ints_set(s19, 1020, 56) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 124) in
  let s24 = ints_set(s23, 1024, 83) in
  let s25 = ints_set(s24, 1025, 97) in
  let s26 = ints_set(s25, 1026, 49) in
  let s27 = ints_set(s26, 1027, 48) in
  let s28 = ints_set(s27, 1028, 48) in
  let s29 = ints_set(s28, 1029, 48) in
  let s30 = ints_set(s29, 1030, 45) in
  let s31 = ints_set(s30, 1031, 49) in
  let s32 = ints_set(s31, 1032, 52) in
  let s33 = ints_set(s32, 1033, 48) in
  let s34 = ints_set(s33, 1034, 48) in
  let s35 = ints_set(s34, 1035, 59) in
  let s36 = ints_set(s35, 1036, 107) in
  let s37 = ints_set(s36, 1037, 118) in
  let s38 = ints_set(s37, 1038, 109) in
  let s39 = ints_set(s38, 1039, 44) in
  let s40 = ints_set(s39, 1040, 108) in
  let s41 = ints_set(s40, 1041, 105) in
  let s42 = ints_set(s41, 1042, 98) in
  let s43 = ints_set(s42, 1043, 118) in
  let s44 = ints_set(s43, 1044, 105) in
  let s45 = ints_set(s44, 1045, 114) in
  let s46 = ints_set(s45, 1046, 116) in
  let s47 = ints_set(s46, 1047, 10) in
  let sv = validate(s47, 48) in
  record_test(sv, 8, 1, 0);

fn test_09(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 115) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 100) in
  let s4 = ints_set(s3, 1004, 59) in
  let s5 = ints_set(s4, 1005, 112) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 115) in
  let s8 = ints_set(s7, 1008, 47) in
  let s9 = ints_set(s8, 1009, 42) in
  let s10 = ints_set(s9, 1010, 59) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 105) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 33) in
  let s15 = ints_set(s14, 1015, 83) in
  let s16 = ints_set(s15, 1016, 117) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 48) in
  let s21 = ints_set(s20, 1021, 45) in
  let s22 = ints_set(s21, 1022, 50) in
  let s23 = ints_set(s22, 1023, 52) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 48) in
  let s26 = ints_set(s25, 1026, 59) in
  let s27 = ints_set(s26, 1027, 119) in
  let s28 = ints_set(s27, 1028, 105) in
  let s29 = ints_set(s28, 1029, 114) in
  let s30 = ints_set(s29, 1030, 101) in
  let s31 = ints_set(s30, 1031, 115) in
  let s32 = ints_set(s31, 1032, 104) in
  let s33 = ints_set(s32, 1033, 97) in
  let s34 = ints_set(s33, 1034, 114) in
  let s35 = ints_set(s34, 1035, 107) in
  let s36 = ints_set(s35, 1036, 10) in
  let sv = validate(s36, 37) in
  record_test(sv, 9, 1, 0);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 32) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 42) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 59) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 97) in
  let s13 = ints_set(s12, 1013, 108) in
  let s14 = ints_set(s13, 1014, 105) in
  let s15 = ints_set(s14, 1015, 99) in
  let s16 = ints_set(s15, 1016, 101) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 59) in
  let s19 = ints_set(s18, 1019, 32) in
  let s20 = ints_set(s19, 1020, 87) in
  let s21 = ints_set(s20, 1021, 107) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 57) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 48) in
  let s26 = ints_set(s25, 1026, 45) in
  let s27 = ints_set(s26, 1027, 49) in
  let s28 = ints_set(s27, 1028, 55) in
  let s29 = ints_set(s28, 1029, 48) in
  let s30 = ints_set(s29, 1030, 48) in
  let s31 = ints_set(s30, 1031, 32) in
  let s32 = ints_set(s31, 1032, 59) in
  let s33 = ints_set(s32, 1033, 32) in
  let s34 = ints_set(s33, 1034, 97) in
  let s35 = ints_set(s34, 1035, 117) in
  let s36 = ints_set(s35, 1036, 100) in
  let s37 = ints_set(s36, 1037, 105) in
  let s38 = ints_set(s37, 1038, 111) in
  let s39 = ints_set(s38, 1039, 10) in
  let sv = validate(s39, 40) in
  record_test(sv, 10, 1, 0);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 9) in
  let s3 = ints_set(s2, 1003, 115) in
  let s4 = ints_set(s3, 1004, 115) in
  let s5 = ints_set(s4, 1005, 104) in
  let s6 = ints_set(s5, 1006, 100) in
  let s7 = ints_set(s6, 1007, 9) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 59) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 9) in
  let s12 = ints_set(s11, 1012, 42) in
  let s13 = ints_set(s12, 1013, 9) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 59) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 9) in
  let s18 = ints_set(s17, 1018, 114) in
  let s19 = ints_set(s18, 1019, 111) in
  let s20 = ints_set(s19, 1020, 111) in
  let s21 = ints_set(s20, 1021, 116) in
  let s22 = ints_set(s21, 1022, 9) in
  let s23 = ints_set(s22, 1023, 32) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 9) in
  let s27 = ints_set(s26, 1027, 65) in
  let s28 = ints_set(s27, 1028, 108) in
  let s29 = ints_set(s28, 1029, 48) in
  let s30 = ints_set(s29, 1030, 48) in
  let s31 = ints_set(s30, 1031, 48) in
  let s32 = ints_set(s31, 1032, 48) in
  let s33 = ints_set(s32, 1033, 45) in
  let s34 = ints_set(s33, 1034, 50) in
  let s35 = ints_set(s34, 1035, 52) in
  let s36 = ints_set(s35, 1036, 48) in
  let s37 = ints_set(s36, 1037, 48) in
  let s38 = ints_set(s37, 1038, 9) in
  let s39 = ints_set(s38, 1039, 32) in
  let s40 = ints_set(s39, 1040, 59) in
  let s41 = ints_set(s40, 1041, 32) in
  let s42 = ints_set(s41, 1042, 9) in
  let s43 = ints_set(s42, 1043, 119) in
  let s44 = ints_set(s43, 1044, 104) in
  let s45 = ints_set(s44, 1045, 101) in
  let s46 = ints_set(s45, 1046, 101) in
  let s47 = ints_set(s46, 1047, 108) in
  let s48 = ints_set(s47, 1048, 9) in
  let s49 = ints_set(s48, 1049, 32) in
  let s50 = ints_set(s49, 1050, 32) in
  let s51 = ints_set(s50, 1051, 10) in
  let sv = validate(s51, 52) in
  record_test(sv, 11, 1, 0);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 115) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 100) in
  let s4 = ints_set(s3, 1004, 59) in
  let s5 = ints_set(s4, 1005, 42) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 105) in
  let s10 = ints_set(s9, 1010, 99) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 87) in
  let s14 = ints_set(s13, 1014, 107) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 56) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 49) in
  let s21 = ints_set(s20, 1021, 56) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 97) in
  let s26 = ints_set(s25, 1026, 117) in
  let s27 = ints_set(s26, 1027, 100) in
  let s28 = ints_set(s27, 1028, 105) in
  let s29 = ints_set(s28, 1029, 111) in
  let sv = validate(s29, 30) in
  record_test(sv, 12, 1, 0);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 119) in
  let s26 = ints_set(s25, 1026, 104) in
  let s27 = ints_set(s26, 1027, 101) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 108) in
  let s30 = ints_set(s29, 1030, 13) in
  let s31 = ints_set(s30, 1031, 10) in
  let sv = validate(s31, 32) in
  record_test(sv, 13, 1, 0);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 80) in
  let s3 = ints_set(s2, 1003, 65) in
  let s4 = ints_set(s3, 1004, 77) in
  let s5 = ints_set(s4, 1005, 32) in
  let s6 = ints_set(s5, 1006, 103) in
  let s7 = ints_set(s6, 1007, 114) in
  let s8 = ints_set(s7, 1008, 111) in
  let s9 = ints_set(s8, 1009, 117) in
  let s10 = ints_set(s9, 1010, 112) in
  let s11 = ints_set(s10, 1011, 46) in
  let s12 = ints_set(s11, 1012, 99) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 110) in
  let s15 = ints_set(s14, 1015, 102) in
  let s16 = ints_set(s15, 1016, 13) in
  let s17 = ints_set(s16, 1017, 10) in
  let s18 = ints_set(s17, 1018, 108) in
  let s19 = ints_set(s18, 1019, 111) in
  let s20 = ints_set(s19, 1020, 103) in
  let s21 = ints_set(s20, 1021, 105) in
  let s22 = ints_set(s21, 1022, 110) in
  let s23 = ints_set(s22, 1023, 59) in
  let s24 = ints_set(s23, 1024, 42) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 108) in
  let s28 = ints_set(s27, 1028, 105) in
  let s29 = ints_set(s28, 1029, 99) in
  let s30 = ints_set(s29, 1030, 101) in
  let s31 = ints_set(s30, 1031, 59) in
  let s32 = ints_set(s31, 1032, 87) in
  let s33 = ints_set(s32, 1033, 107) in
  let s34 = ints_set(s33, 1034, 48) in
  let s35 = ints_set(s34, 1035, 57) in
  let s36 = ints_set(s35, 1036, 48) in
  let s37 = ints_set(s36, 1037, 48) in
  let s38 = ints_set(s37, 1038, 45) in
  let s39 = ints_set(s38, 1039, 49) in
  let s40 = ints_set(s39, 1040, 55) in
  let s41 = ints_set(s40, 1041, 48) in
  let s42 = ints_set(s41, 1042, 48) in
  let s43 = ints_set(s42, 1043, 59) in
  let s44 = ints_set(s43, 1044, 97) in
  let s45 = ints_set(s44, 1045, 117) in
  let s46 = ints_set(s45, 1046, 100) in
  let s47 = ints_set(s46, 1047, 105) in
  let s48 = ints_set(s47, 1048, 111) in
  let s49 = ints_set(s48, 1049, 13) in
  let s50 = ints_set(s49, 1050, 10) in
  let s51 = ints_set(s50, 1051, 115) in
  let s52 = ints_set(s51, 1052, 115) in
  let s53 = ints_set(s52, 1053, 104) in
  let s54 = ints_set(s53, 1054, 100) in
  let s55 = ints_set(s54, 1055, 59) in
  let s56 = ints_set(s55, 1056, 42) in
  let s57 = ints_set(s56, 1057, 59) in
  let s58 = ints_set(s57, 1058, 98) in
  let s59 = ints_set(s58, 1059, 111) in
  let s60 = ints_set(s59, 1060, 98) in
  let s61 = ints_set(s60, 1061, 59) in
  let s62 = ints_set(s61, 1062, 87) in
  let s63 = ints_set(s62, 1063, 100) in
  let s64 = ints_set(s63, 1064, 48) in
  let s65 = ints_set(s64, 1065, 56) in
  let s66 = ints_set(s65, 1066, 48) in
  let s67 = ints_set(s66, 1067, 48) in
  let s68 = ints_set(s67, 1068, 45) in
  let s69 = ints_set(s68, 1069, 50) in
  let s70 = ints_set(s69, 1070, 48) in
  let s71 = ints_set(s70, 1071, 48) in
  let s72 = ints_set(s71, 1072, 48) in
  let s73 = ints_set(s72, 1073, 59) in
  let s74 = ints_set(s73, 1074, 118) in
  let s75 = ints_set(s74, 1075, 105) in
  let s76 = ints_set(s75, 1076, 100) in
  let s77 = ints_set(s76, 1077, 101) in
  let s78 = ints_set(s77, 1078, 111) in
  let s79 = ints_set(s78, 1079, 13) in
  let s80 = ints_set(s79, 1080, 10) in
  let sv = validate(s80, 81) in
  record_test(sv, 14, 1, 0);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 10) in
  let s1 = ints_set(s0, 1001, 35) in
  let s2 = ints_set(s1, 1002, 32) in
  let s3 = ints_set(s2, 1003, 104) in
  let s4 = ints_set(s3, 1004, 101) in
  let s5 = ints_set(s4, 1005, 97) in
  let s6 = ints_set(s5, 1006, 100) in
  let s7 = ints_set(s6, 1007, 101) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 10) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 32) in
  let s13 = ints_set(s12, 1013, 35) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 105) in
  let s16 = ints_set(s15, 1016, 110) in
  let s17 = ints_set(s16, 1017, 100) in
  let s18 = ints_set(s17, 1018, 101) in
  let s19 = ints_set(s18, 1019, 110) in
  let s20 = ints_set(s19, 1020, 116) in
  let s21 = ints_set(s20, 1021, 101) in
  let s22 = ints_set(s21, 1022, 100) in
  let s23 = ints_set(s22, 1023, 10) in
  let s24 = ints_set(s23, 1024, 108) in
  let s25 = ints_set(s24, 1025, 111) in
  let s26 = ints_set(s25, 1026, 103) in
  let s27 = ints_set(s26, 1027, 105) in
  let s28 = ints_set(s27, 1028, 110) in
  let s29 = ints_set(s28, 1029, 59) in
  let s30 = ints_set(s29, 1030, 42) in
  let s31 = ints_set(s30, 1031, 59) in
  let s32 = ints_set(s31, 1032, 97) in
  let s33 = ints_set(s32, 1033, 108) in
  let s34 = ints_set(s33, 1034, 105) in
  let s35 = ints_set(s34, 1035, 99) in
  let s36 = ints_set(s35, 1036, 101) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 65) in
  let s39 = ints_set(s38, 1039, 108) in
  let s40 = ints_set(s39, 1040, 48) in
  let s41 = ints_set(s40, 1041, 48) in
  let s42 = ints_set(s41, 1042, 48) in
  let s43 = ints_set(s42, 1043, 48) in
  let s44 = ints_set(s43, 1044, 45) in
  let s45 = ints_set(s44, 1045, 50) in
  let s46 = ints_set(s45, 1046, 52) in
  let s47 = ints_set(s46, 1047, 48) in
  let s48 = ints_set(s47, 1048, 48) in
  let s49 = ints_set(s48, 1049, 59) in
  let s50 = ints_set(s49, 1050, 97) in
  let s51 = ints_set(s50, 1051, 117) in
  let s52 = ints_set(s51, 1052, 100) in
  let s53 = ints_set(s52, 1053, 105) in
  let s54 = ints_set(s53, 1054, 111) in
  let s55 = ints_set(s54, 1055, 10) in
  let s56 = ints_set(s55, 1056, 10) in
  let s57 = ints_set(s56, 1057, 35) in
  let s58 = ints_set(s57, 1058, 32) in
  let s59 = ints_set(s58, 1059, 116) in
  let s60 = ints_set(s59, 1060, 97) in
  let s61 = ints_set(s60, 1061, 105) in
  let s62 = ints_set(s61, 1062, 108) in
  let s63 = ints_set(s62, 1063, 10) in
  let sv = validate(s63, 64) in
  record_test(sv, 15, 1, 0);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 47) in
  let s3 = ints_set(s2, 1003, 101) in
  let s4 = ints_set(s3, 1004, 116) in
  let s5 = ints_set(s4, 1005, 99) in
  let s6 = ints_set(s5, 1006, 47) in
  let s7 = ints_set(s6, 1007, 115) in
  let s8 = ints_set(s7, 1008, 101) in
  let s9 = ints_set(s8, 1009, 99) in
  let s10 = ints_set(s9, 1010, 117) in
  let s11 = ints_set(s10, 1011, 114) in
  let s12 = ints_set(s11, 1012, 105) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 121) in
  let s15 = ints_set(s14, 1015, 47) in
  let s16 = ints_set(s15, 1016, 103) in
  let s17 = ints_set(s16, 1017, 114) in
  let s18 = ints_set(s17, 1018, 111) in
  let s19 = ints_set(s18, 1019, 117) in
  let s20 = ints_set(s19, 1020, 112) in
  let s21 = ints_set(s20, 1021, 46) in
  let s22 = ints_set(s21, 1022, 99) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 110) in
  let s25 = ints_set(s24, 1025, 102) in
  let s26 = ints_set(s25, 1026, 10) in
  let s27 = ints_set(s26, 1027, 108) in
  let s28 = ints_set(s27, 1028, 111) in
  let s29 = ints_set(s28, 1029, 103) in
  let s30 = ints_set(s29, 1030, 105) in
  let s31 = ints_set(s30, 1031, 110) in
  let s32 = ints_set(s31, 1032, 59) in
  let s33 = ints_set(s32, 1033, 116) in
  let s34 = ints_set(s33, 1034, 116) in
  let s35 = ints_set(s34, 1035, 121) in
  let s36 = ints_set(s35, 1036, 49) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 42) in
  let s39 = ints_set(s38, 1039, 59) in
  let s40 = ints_set(s39, 1040, 65) in
  let s41 = ints_set(s40, 1041, 108) in
  let s42 = ints_set(s41, 1042, 48) in
  let s43 = ints_set(s42, 1043, 48) in
  let s44 = ints_set(s43, 1044, 48) in
  let s45 = ints_set(s44, 1045, 48) in
  let s46 = ints_set(s45, 1046, 45) in
  let s47 = ints_set(s46, 1047, 50) in
  let s48 = ints_set(s47, 1048, 52) in
  let s49 = ints_set(s48, 1049, 48) in
  let s50 = ints_set(s49, 1050, 48) in
  let s51 = ints_set(s50, 1051, 59) in
  let s52 = ints_set(s51, 1052, 97) in
  let s53 = ints_set(s52, 1053, 117) in
  let s54 = ints_set(s53, 1054, 100) in
  let s55 = ints_set(s54, 1055, 105) in
  let s56 = ints_set(s55, 1056, 111) in
  let s57 = ints_set(s56, 1057, 44) in
  let s58 = ints_set(s57, 1058, 118) in
  let s59 = ints_set(s58, 1059, 105) in
  let s60 = ints_set(s59, 1060, 100) in
  let s61 = ints_set(s60, 1061, 101) in
  let s62 = ints_set(s61, 1062, 111) in
  let s63 = ints_set(s62, 1063, 10) in
  let s64 = ints_set(s63, 1064, 115) in
  let s65 = ints_set(s64, 1065, 115) in
  let s66 = ints_set(s65, 1066, 104) in
  let s67 = ints_set(s66, 1067, 100) in
  let s68 = ints_set(s67, 1068, 59) in
  let s69 = ints_set(s68, 1069, 42) in
  let s70 = ints_set(s69, 1070, 59) in
  let s71 = ints_set(s70, 1071, 97) in
  let s72 = ints_set(s71, 1072, 108) in
  let s73 = ints_set(s72, 1073, 105) in
  let s74 = ints_set(s73, 1074, 99) in
  let s75 = ints_set(s74, 1075, 101) in
  let s76 = ints_set(s75, 1076, 59) in
  let s77 = ints_set(s76, 1077, 87) in
  let s78 = ints_set(s77, 1078, 107) in
  let s79 = ints_set(s78, 1079, 48) in
  let s80 = ints_set(s79, 1080, 56) in
  let s81 = ints_set(s80, 1081, 48) in
  let s82 = ints_set(s81, 1082, 48) in
  let s83 = ints_set(s82, 1083, 45) in
  let s84 = ints_set(s83, 1084, 49) in
  let s85 = ints_set(s84, 1085, 56) in
  let s86 = ints_set(s85, 1086, 48) in
  let s87 = ints_set(s86, 1087, 48) in
  let s88 = ints_set(s87, 1088, 59) in
  let s89 = ints_set(s88, 1089, 100) in
  let s90 = ints_set(s89, 1090, 111) in
  let s91 = ints_set(s90, 1091, 99) in
  let s92 = ints_set(s91, 1092, 107) in
  let s93 = ints_set(s92, 1093, 101) in
  let s94 = ints_set(s93, 1094, 114) in
  let s95 = ints_set(s94, 1095, 10) in
  let s96 = ints_set(s95, 1096, 115) in
  let s97 = ints_set(s96, 1097, 115) in
  let s98 = ints_set(s97, 1098, 104) in
  let s99 = ints_set(s98, 1099, 100) in
  let s100 = ints_set(s99, 1100, 59) in
  let s101 = ints_set(s100, 1101, 42) in
  let s102 = ints_set(s101, 1102, 59) in
  let s103 = ints_set(s102, 1103, 98) in
  let s104 = ints_set(s103, 1104, 111) in
  let s105 = ints_set(s104, 1105, 98) in
  let s106 = ints_set(s105, 1106, 59) in
  let s107 = ints_set(s106, 1107, 83) in
  let s108 = ints_set(s107, 1108, 97) in
  let s109 = ints_set(s108, 1109, 83) in
  let s110 = ints_set(s109, 1110, 117) in
  let s111 = ints_set(s110, 1111, 48) in
  let s112 = ints_set(s111, 1112, 57) in
  let s113 = ints_set(s112, 1113, 48) in
  let s114 = ints_set(s113, 1114, 48) in
  let s115 = ints_set(s114, 1115, 45) in
  let s116 = ints_set(s115, 1116, 50) in
  let s117 = ints_set(s116, 1117, 49) in
  let s118 = ints_set(s117, 1118, 48) in
  let s119 = ints_set(s118, 1119, 48) in
  let s120 = ints_set(s119, 1120, 59) in
  let s121 = ints_set(s120, 1121, 107) in
  let s122 = ints_set(s121, 1122, 118) in
  let s123 = ints_set(s122, 1123, 109) in
  let s124 = ints_set(s123, 1124, 10) in
  let s125 = ints_set(s124, 1125, 115) in
  let s126 = ints_set(s125, 1126, 117) in
  let s127 = ints_set(s126, 1127, 59) in
  let s128 = ints_set(s127, 1128, 42) in
  let s129 = ints_set(s128, 1129, 59) in
  let s130 = ints_set(s129, 1130, 33) in
  let s131 = ints_set(s130, 1131, 119) in
  let s132 = ints_set(s131, 1132, 104) in
  let s133 = ints_set(s132, 1133, 101) in
  let s134 = ints_set(s133, 1134, 101) in
  let s135 = ints_set(s134, 1135, 108) in
  let s136 = ints_set(s135, 1136, 59) in
  let s137 = ints_set(s136, 1137, 33) in
  let s138 = ints_set(s137, 1138, 65) in
  let s139 = ints_set(s138, 1139, 108) in
  let s140 = ints_set(s139, 1140, 48) in
  let s141 = ints_set(s140, 1141, 48) in
  let s142 = ints_set(s141, 1142, 48) in
  let s143 = ints_set(s142, 1143, 48) in
  let s144 = ints_set(s143, 1144, 45) in
  let s145 = ints_set(s144, 1145, 50) in
  let s146 = ints_set(s145, 1146, 52) in
  let s147 = ints_set(s146, 1147, 48) in
  let s148 = ints_set(s147, 1148, 48) in
  let s149 = ints_set(s148, 1149, 59) in
  let s150 = ints_set(s149, 1150, 110) in
  let s151 = ints_set(s150, 1151, 111) in
  let s152 = ints_set(s151, 1152, 103) in
  let s153 = ints_set(s152, 1153, 114) in
  let s154 = ints_set(s153, 1154, 111) in
  let s155 = ints_set(s154, 1155, 117) in
  let s156 = ints_set(s155, 1156, 112) in
  let s157 = ints_set(s156, 1157, 10) in
  let sv = validate(s157, 158) in
  record_test(sv, 16, 1, 0);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 10) in
  let s32 = ints_set(s31, 1032, 115) in
  let s33 = ints_set(s32, 1033, 115) in
  let s34 = ints_set(s33, 1034, 104) in
  let s35 = ints_set(s34, 1035, 100) in
  let s36 = ints_set(s35, 1036, 59) in
  let s37 = ints_set(s36, 1037, 42) in
  let s38 = ints_set(s37, 1038, 59) in
  let s39 = ints_set(s38, 1039, 97) in
  let s40 = ints_set(s39, 1040, 108) in
  let s41 = ints_set(s40, 1041, 105) in
  let s42 = ints_set(s41, 1042, 99) in
  let s43 = ints_set(s42, 1043, 101) in
  let s44 = ints_set(s43, 1044, 59) in
  let s45 = ints_set(s44, 1045, 65) in
  let s46 = ints_set(s45, 1046, 108) in
  let s47 = ints_set(s46, 1047, 48) in
  let s48 = ints_set(s47, 1048, 48) in
  let s49 = ints_set(s48, 1049, 48) in
  let s50 = ints_set(s49, 1050, 48) in
  let s51 = ints_set(s50, 1051, 45) in
  let s52 = ints_set(s51, 1052, 50) in
  let s53 = ints_set(s52, 1053, 52) in
  let s54 = ints_set(s53, 1054, 48) in
  let s55 = ints_set(s54, 1055, 48) in
  let s56 = ints_set(s55, 1056, 59) in
  let s57 = ints_set(s56, 1057, 97) in
  let s58 = ints_set(s57, 1058, 117) in
  let s59 = ints_set(s58, 1059, 100) in
  let s60 = ints_set(s59, 1060, 105) in
  let s61 = ints_set(s60, 1061, 111) in
  let s62 = ints_set(s61, 1062, 10) in
  let sv = validate(s62, 63) in
  record_test(sv, 17, 1, 0);

fn test_18(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 116) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 121) in
  let s9 = ints_set(s8, 1009, 49) in
  let s10 = ints_set(s9, 1010, 59) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 105) in
  let s14 = ints_set(s13, 1014, 99) in
  let s15 = ints_set(s14, 1015, 101) in
  let s16 = ints_set(s15, 1016, 59) in
  let s17 = ints_set(s16, 1017, 65) in
  let s18 = ints_set(s17, 1018, 108) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 48) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 45) in
  let s24 = ints_set(s23, 1024, 50) in
  let s25 = ints_set(s24, 1025, 52) in
  let s26 = ints_set(s25, 1026, 48) in
  let s27 = ints_set(s26, 1027, 48) in
  let s28 = ints_set(s27, 1028, 59) in
  let s29 = ints_set(s28, 1029, 97) in
  let s30 = ints_set(s29, 1030, 117) in
  let s31 = ints_set(s30, 1031, 100) in
  let s32 = ints_set(s31, 1032, 105) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 10) in
  let s35 = ints_set(s34, 1035, 108) in
  let s36 = ints_set(s35, 1036, 111) in
  let s37 = ints_set(s36, 1037, 103) in
  let s38 = ints_set(s37, 1038, 105) in
  let s39 = ints_set(s38, 1039, 110) in
  let s40 = ints_set(s39, 1040, 59) in
  let s41 = ints_set(s40, 1041, 116) in
  let s42 = ints_set(s41, 1042, 116) in
  let s43 = ints_set(s42, 1043, 121) in
  let s44 = ints_set(s43, 1044, 50) in
  let s45 = ints_set(s44, 1045, 59) in
  let s46 = ints_set(s45, 1046, 97) in
  let s47 = ints_set(s46, 1047, 108) in
  let s48 = ints_set(s47, 1048, 105) in
  let s49 = ints_set(s48, 1049, 99) in
  let s50 = ints_set(s49, 1050, 101) in
  let s51 = ints_set(s50, 1051, 59) in
  let s52 = ints_set(s51, 1052, 65) in
  let s53 = ints_set(s52, 1053, 108) in
  let s54 = ints_set(s53, 1054, 48) in
  let s55 = ints_set(s54, 1055, 48) in
  let s56 = ints_set(s55, 1056, 48) in
  let s57 = ints_set(s56, 1057, 48) in
  let s58 = ints_set(s57, 1058, 45) in
  let s59 = ints_set(s58, 1059, 50) in
  let s60 = ints_set(s59, 1060, 52) in
  let s61 = ints_set(s60, 1061, 48) in
  let s62 = ints_set(s61, 1062, 48) in
  let s63 = ints_set(s62, 1063, 59) in
  let s64 = ints_set(s63, 1064, 97) in
  let s65 = ints_set(s64, 1065, 117) in
  let s66 = ints_set(s65, 1066, 100) in
  let s67 = ints_set(s66, 1067, 105) in
  let s68 = ints_set(s67, 1068, 111) in
  let s69 = ints_set(s68, 1069, 10) in
  let sv = validate(s69, 70) in
  record_test(sv, 18, 1, 0);

fn test_19(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 10) in
  let s32 = ints_set(s31, 1032, 108) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 103) in
  let s35 = ints_set(s34, 1035, 105) in
  let s36 = ints_set(s35, 1036, 110) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 42) in
  let s39 = ints_set(s38, 1039, 59) in
  let s40 = ints_set(s39, 1040, 98) in
  let s41 = ints_set(s40, 1041, 111) in
  let s42 = ints_set(s41, 1042, 98) in
  let s43 = ints_set(s42, 1043, 59) in
  let s44 = ints_set(s43, 1044, 65) in
  let s45 = ints_set(s44, 1045, 108) in
  let s46 = ints_set(s45, 1046, 48) in
  let s47 = ints_set(s46, 1047, 48) in
  let s48 = ints_set(s47, 1048, 48) in
  let s49 = ints_set(s48, 1049, 48) in
  let s50 = ints_set(s49, 1050, 45) in
  let s51 = ints_set(s50, 1051, 50) in
  let s52 = ints_set(s51, 1052, 52) in
  let s53 = ints_set(s52, 1053, 48) in
  let s54 = ints_set(s53, 1054, 48) in
  let s55 = ints_set(s54, 1055, 59) in
  let s56 = ints_set(s55, 1056, 97) in
  let s57 = ints_set(s56, 1057, 117) in
  let s58 = ints_set(s57, 1058, 100) in
  let s59 = ints_set(s58, 1059, 105) in
  let s60 = ints_set(s59, 1060, 111) in
  let s61 = ints_set(s60, 1061, 10) in
  let sv = validate(s61, 62) in
  record_test(sv, 19, 1, 0);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 87) in
  let s15 = ints_set(s14, 1015, 107) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 56) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 49) in
  let s22 = ints_set(s21, 1022, 56) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 10) in
  let s32 = ints_set(s31, 1032, 108) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 103) in
  let s35 = ints_set(s34, 1035, 105) in
  let s36 = ints_set(s35, 1036, 110) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 42) in
  let s39 = ints_set(s38, 1039, 59) in
  let s40 = ints_set(s39, 1040, 97) in
  let s41 = ints_set(s40, 1041, 108) in
  let s42 = ints_set(s41, 1042, 105) in
  let s43 = ints_set(s42, 1043, 99) in
  let s44 = ints_set(s43, 1044, 101) in
  let s45 = ints_set(s44, 1045, 59) in
  let s46 = ints_set(s45, 1046, 83) in
  let s47 = ints_set(s46, 1047, 97) in
  let s48 = ints_set(s47, 1048, 49) in
  let s49 = ints_set(s48, 1049, 48) in
  let s50 = ints_set(s49, 1050, 48) in
  let s51 = ints_set(s50, 1051, 48) in
  let s52 = ints_set(s51, 1052, 45) in
  let s53 = ints_set(s52, 1053, 49) in
  let s54 = ints_set(s53, 1054, 52) in
  let s55 = ints_set(s54, 1055, 48) in
  let s56 = ints_set(s55, 1056, 48) in
  let s57 = ints_set(s56, 1057, 59) in
  let s58 = ints_set(s57, 1058, 97) in
  let s59 = ints_set(s58, 1059, 117) in
  let s60 = ints_set(s59, 1060, 100) in
  let s61 = ints_set(s60, 1061, 105) in
  let s62 = ints_set(s61, 1062, 111) in
  let s63 = ints_set(s62, 1063, 10) in
  let sv = validate(s63, 64) in
  record_test(sv, 20, 1, 0);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 10) in
  let s32 = ints_set(s31, 1032, 108) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 103) in
  let s35 = ints_set(s34, 1035, 105) in
  let s36 = ints_set(s35, 1036, 110) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 42) in
  let s39 = ints_set(s38, 1039, 59) in
  let s40 = ints_set(s39, 1040, 97) in
  let s41 = ints_set(s40, 1041, 108) in
  let s42 = ints_set(s41, 1042, 105) in
  let s43 = ints_set(s42, 1043, 99) in
  let s44 = ints_set(s43, 1044, 101) in
  let s45 = ints_set(s44, 1045, 59) in
  let s46 = ints_set(s45, 1046, 65) in
  let s47 = ints_set(s46, 1047, 108) in
  let s48 = ints_set(s47, 1048, 48) in
  let s49 = ints_set(s48, 1049, 48) in
  let s50 = ints_set(s49, 1050, 48) in
  let s51 = ints_set(s50, 1051, 48) in
  let s52 = ints_set(s51, 1052, 45) in
  let s53 = ints_set(s52, 1053, 50) in
  let s54 = ints_set(s53, 1054, 52) in
  let s55 = ints_set(s54, 1055, 48) in
  let s56 = ints_set(s55, 1056, 48) in
  let s57 = ints_set(s56, 1057, 59) in
  let s58 = ints_set(s57, 1058, 118) in
  let s59 = ints_set(s58, 1059, 105) in
  let s60 = ints_set(s59, 1060, 100) in
  let s61 = ints_set(s60, 1061, 101) in
  let s62 = ints_set(s61, 1062, 111) in
  let s63 = ints_set(s62, 1063, 10) in
  let sv = validate(s63, 64) in
  record_test(sv, 21, 1, 0);

fn test_22(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 9) in
  let s2 = ints_set(s1, 1002, 99) in
  let s3 = ints_set(s2, 1003, 111) in
  let s4 = ints_set(s3, 1004, 109) in
  let s5 = ints_set(s4, 1005, 109) in
  let s6 = ints_set(s5, 1006, 101) in
  let s7 = ints_set(s6, 1007, 110) in
  let s8 = ints_set(s7, 1008, 116) in
  let s9 = ints_set(s8, 1009, 13) in
  let s10 = ints_set(s9, 1010, 10) in
  let s11 = ints_set(s10, 1011, 108) in
  let s12 = ints_set(s11, 1012, 111) in
  let s13 = ints_set(s12, 1013, 103) in
  let s14 = ints_set(s13, 1014, 105) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 59) in
  let s17 = ints_set(s16, 1017, 42) in
  let s18 = ints_set(s17, 1018, 59) in
  let s19 = ints_set(s18, 1019, 114) in
  let s20 = ints_set(s19, 1020, 111) in
  let s21 = ints_set(s20, 1021, 111) in
  let s22 = ints_set(s21, 1022, 116) in
  let s23 = ints_set(s22, 1023, 59) in
  let s24 = ints_set(s23, 1024, 65) in
  let s25 = ints_set(s24, 1025, 108) in
  let s26 = ints_set(s25, 1026, 48) in
  let s27 = ints_set(s26, 1027, 48) in
  let s28 = ints_set(s27, 1028, 48) in
  let s29 = ints_set(s28, 1029, 48) in
  let s30 = ints_set(s29, 1030, 45) in
  let s31 = ints_set(s30, 1031, 50) in
  let s32 = ints_set(s31, 1032, 52) in
  let s33 = ints_set(s32, 1033, 48) in
  let s34 = ints_set(s33, 1034, 48) in
  let s35 = ints_set(s34, 1035, 59) in
  let s36 = ints_set(s35, 1036, 119) in
  let s37 = ints_set(s36, 1037, 104) in
  let s38 = ints_set(s37, 1038, 101) in
  let s39 = ints_set(s38, 1039, 101) in
  let s40 = ints_set(s39, 1040, 108) in
  let s41 = ints_set(s40, 1041, 13) in
  let s42 = ints_set(s41, 1042, 10) in
  let sv = validate(s42, 43) in
  record_test(sv, 22, 1, 0);

fn test_23(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 115) in
  let s1 = ints_set(s0, 1001, 115) in
  let s2 = ints_set(s1, 1002, 104) in
  let s3 = ints_set(s2, 1003, 100) in
  let s4 = ints_set(s3, 1004, 59) in
  let s5 = ints_set(s4, 1005, 42) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 115) in
  let s8 = ints_set(s7, 1008, 118) in
  let s9 = ints_set(s8, 1009, 99) in
  let s10 = ints_set(s9, 1010, 59) in
  let s11 = ints_set(s10, 1011, 65) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 48) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 45) in
  let s18 = ints_set(s17, 1018, 50) in
  let s19 = ints_set(s18, 1019, 52) in
  let s20 = ints_set(s19, 1020, 48) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 59) in
  let s23 = ints_set(s22, 1023, 109) in
  let s24 = ints_set(s23, 1024, 121) in
  let s25 = ints_set(s24, 1025, 95) in
  let s26 = ints_set(s25, 1026, 103) in
  let s27 = ints_set(s26, 1027, 114) in
  let s28 = ints_set(s27, 1028, 112) in
  let s29 = ints_set(s28, 1029, 45) in
  let s30 = ints_set(s29, 1030, 48) in
  let s31 = ints_set(s30, 1031, 49) in
  let s32 = ints_set(s31, 1032, 10) in
  let sv = validate(s32, 33) in
  record_test(sv, 23, 1, 0);

fn test_24(s: ints) -> ints =
  let sv = validate(s, 0) in
  record_test(sv, 24, 0, 11);

fn test_25(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 32) in
  let s3 = ints_set(s2, 1003, 9) in
  let s4 = ints_set(s3, 1004, 10) in
  let s5 = ints_set(s4, 1005, 10) in
  let sv = validate(s5, 6) in
  record_test(sv, 25, 0, 11);

fn test_26(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 99) in
  let s3 = ints_set(s2, 1003, 49) in
  let s4 = ints_set(s3, 1004, 10) in
  let s5 = ints_set(s4, 1005, 35) in
  let s6 = ints_set(s5, 1006, 32) in
  let s7 = ints_set(s6, 1007, 99) in
  let s8 = ints_set(s7, 1008, 50) in
  let s9 = ints_set(s8, 1009, 10) in
  let sv = validate(s9, 10) in
  record_test(sv, 26, 0, 11);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 119) in
  let s26 = ints_set(s25, 1026, 104) in
  let s27 = ints_set(s26, 1027, 101) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 108) in
  let s30 = ints_set(s29, 1030, 0) in
  let s31 = ints_set(s30, 1031, 10) in
  let sv = validate(s31, 32) in
  record_test(sv, 27, 0, 1);

fn test_28(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 27) in
  let s26 = ints_set(s25, 1026, 119) in
  let s27 = ints_set(s26, 1027, 104) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 101) in
  let s30 = ints_set(s29, 1030, 108) in
  let s31 = ints_set(s30, 1031, 10) in
  let sv = validate(s31, 32) in
  record_test(sv, 28, 0, 1);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 98) in
  let s3 = ints_set(s2, 1003, 97) in
  let s4 = ints_set(s3, 1004, 100) in
  let s5 = ints_set(s4, 1005, 7) in
  let s6 = ints_set(s5, 1006, 10) in
  let s7 = ints_set(s6, 1007, 108) in
  let s8 = ints_set(s7, 1008, 111) in
  let s9 = ints_set(s8, 1009, 103) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 110) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 42) in
  let s14 = ints_set(s13, 1014, 59) in
  let s15 = ints_set(s14, 1015, 114) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 111) in
  let s18 = ints_set(s17, 1018, 116) in
  let s19 = ints_set(s18, 1019, 59) in
  let s20 = ints_set(s19, 1020, 65) in
  let s21 = ints_set(s20, 1021, 108) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 48) in
  let s26 = ints_set(s25, 1026, 45) in
  let s27 = ints_set(s26, 1027, 50) in
  let s28 = ints_set(s27, 1028, 52) in
  let s29 = ints_set(s28, 1029, 48) in
  let s30 = ints_set(s29, 1030, 48) in
  let s31 = ints_set(s30, 1031, 59) in
  let s32 = ints_set(s31, 1032, 119) in
  let s33 = ints_set(s32, 1033, 104) in
  let s34 = ints_set(s33, 1034, 101) in
  let s35 = ints_set(s34, 1035, 101) in
  let s36 = ints_set(s35, 1036, 108) in
  let s37 = ints_set(s36, 1037, 10) in
  let sv = validate(s37, 38) in
  record_test(sv, 29, 0, 1);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 119) in
  let s26 = ints_set(s25, 1026, 104) in
  let s27 = ints_set(s26, 1027, 101) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 108) in
  let s30 = ints_set(s29, 1030, 127) in
  let s31 = ints_set(s30, 1031, 10) in
  let sv = validate(s31, 32) in
  record_test(sv, 30, 0, 1);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 119) in
  let s26 = ints_set(s25, 1026, 104) in
  let s27 = ints_set(s26, 1027, 101) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 108) in
  let s30 = ints_set(s29, 1030, 13) in
  let s31 = ints_set(s30, 1031, 115) in
  let s32 = ints_set(s31, 1032, 115) in
  let s33 = ints_set(s32, 1033, 104) in
  let s34 = ints_set(s33, 1034, 100) in
  let s35 = ints_set(s34, 1035, 59) in
  let s36 = ints_set(s35, 1036, 42) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 98) in
  let s39 = ints_set(s38, 1039, 111) in
  let s40 = ints_set(s39, 1040, 98) in
  let s41 = ints_set(s40, 1041, 59) in
  let s42 = ints_set(s41, 1042, 65) in
  let s43 = ints_set(s42, 1043, 108) in
  let s44 = ints_set(s43, 1044, 48) in
  let s45 = ints_set(s44, 1045, 48) in
  let s46 = ints_set(s45, 1046, 48) in
  let s47 = ints_set(s46, 1047, 48) in
  let s48 = ints_set(s47, 1048, 45) in
  let s49 = ints_set(s48, 1049, 50) in
  let s50 = ints_set(s49, 1050, 52) in
  let s51 = ints_set(s50, 1051, 48) in
  let s52 = ints_set(s51, 1052, 48) in
  let s53 = ints_set(s52, 1053, 59) in
  let s54 = ints_set(s53, 1054, 97) in
  let s55 = ints_set(s54, 1055, 117) in
  let s56 = ints_set(s55, 1056, 100) in
  let s57 = ints_set(s56, 1057, 105) in
  let s58 = ints_set(s57, 1058, 111) in
  let s59 = ints_set(s58, 1059, 10) in
  let sv = validate(s59, 60) in
  record_test(sv, 31, 0, 2);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 119) in
  let s26 = ints_set(s25, 1026, 104) in
  let s27 = ints_set(s26, 1027, 101) in
  let s28 = ints_set(s27, 1028, 101) in
  let s29 = ints_set(s28, 1029, 108) in
  let s30 = ints_set(s29, 1030, 13) in
  let sv = validate(s30, 31) in
  record_test(sv, 32, 0, 2);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 59) in
  let s1 = ints_set(s0, 1001, 42) in
  let s2 = ints_set(s1, 1002, 59) in
  let s3 = ints_set(s2, 1003, 97) in
  let s4 = ints_set(s3, 1004, 108) in
  let s5 = ints_set(s4, 1005, 105) in
  let s6 = ints_set(s5, 1006, 99) in
  let s7 = ints_set(s6, 1007, 101) in
  let s8 = ints_set(s7, 1008, 59) in
  let s9 = ints_set(s8, 1009, 65) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 48) in
  let s12 = ints_set(s11, 1012, 48) in
  let s13 = ints_set(s12, 1013, 48) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 45) in
  let s16 = ints_set(s15, 1016, 50) in
  let s17 = ints_set(s16, 1017, 52) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 59) in
  let s21 = ints_set(s20, 1021, 97) in
  let s22 = ints_set(s21, 1022, 117) in
  let s23 = ints_set(s22, 1023, 100) in
  let s24 = ints_set(s23, 1024, 105) in
  let s25 = ints_set(s24, 1025, 111) in
  let s26 = ints_set(s25, 1026, 10) in
  let sv = validate(s26, 27) in
  record_test(sv, 33, 0, 3);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 59) in
  let s3 = ints_set(s2, 1003, 42) in
  let s4 = ints_set(s3, 1004, 59) in
  let s5 = ints_set(s4, 1005, 97) in
  let s6 = ints_set(s5, 1006, 108) in
  let s7 = ints_set(s6, 1007, 105) in
  let s8 = ints_set(s7, 1008, 99) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 59) in
  let s11 = ints_set(s10, 1011, 65) in
  let s12 = ints_set(s11, 1012, 108) in
  let s13 = ints_set(s12, 1013, 48) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 45) in
  let s18 = ints_set(s17, 1018, 50) in
  let s19 = ints_set(s18, 1019, 52) in
  let s20 = ints_set(s19, 1020, 48) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 59) in
  let s23 = ints_set(s22, 1023, 97) in
  let s24 = ints_set(s23, 1024, 117) in
  let s25 = ints_set(s24, 1025, 100) in
  let s26 = ints_set(s25, 1026, 105) in
  let s27 = ints_set(s26, 1027, 111) in
  let s28 = ints_set(s27, 1028, 10) in
  let sv = validate(s28, 29) in
  record_test(sv, 34, 0, 3);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 59) in
  let s7 = ints_set(s6, 1007, 97) in
  let s8 = ints_set(s7, 1008, 108) in
  let s9 = ints_set(s8, 1009, 105) in
  let s10 = ints_set(s9, 1010, 99) in
  let s11 = ints_set(s10, 1011, 101) in
  let s12 = ints_set(s11, 1012, 59) in
  let s13 = ints_set(s12, 1013, 65) in
  let s14 = ints_set(s13, 1014, 108) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 45) in
  let s20 = ints_set(s19, 1020, 50) in
  let s21 = ints_set(s20, 1021, 52) in
  let s22 = ints_set(s21, 1022, 48) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 59) in
  let s25 = ints_set(s24, 1025, 97) in
  let s26 = ints_set(s25, 1026, 117) in
  let s27 = ints_set(s26, 1027, 100) in
  let s28 = ints_set(s27, 1028, 105) in
  let s29 = ints_set(s28, 1029, 111) in
  let s30 = ints_set(s29, 1030, 10) in
  let sv = validate(s30, 31) in
  record_test(sv, 35, 0, 4);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 59) in
  let s9 = ints_set(s8, 1009, 65) in
  let s10 = ints_set(s9, 1010, 108) in
  let s11 = ints_set(s10, 1011, 48) in
  let s12 = ints_set(s11, 1012, 48) in
  let s13 = ints_set(s12, 1013, 48) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 45) in
  let s16 = ints_set(s15, 1016, 50) in
  let s17 = ints_set(s16, 1017, 52) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 59) in
  let s21 = ints_set(s20, 1021, 97) in
  let s22 = ints_set(s21, 1022, 117) in
  let s23 = ints_set(s22, 1023, 100) in
  let s24 = ints_set(s23, 1024, 105) in
  let s25 = ints_set(s24, 1025, 111) in
  let s26 = ints_set(s25, 1026, 10) in
  let sv = validate(s26, 27) in
  record_test(sv, 36, 0, 5);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 59) in
  let s15 = ints_set(s14, 1015, 97) in
  let s16 = ints_set(s15, 1016, 117) in
  let s17 = ints_set(s16, 1017, 100) in
  let s18 = ints_set(s17, 1018, 105) in
  let s19 = ints_set(s18, 1019, 111) in
  let s20 = ints_set(s19, 1020, 10) in
  let sv = validate(s20, 21) in
  record_test(sv, 37, 0, 6);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 10) in
  let sv = validate(s26, 27) in
  record_test(sv, 38, 0, 7);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 32) in
  let sv = validate(s28, 29) in
  record_test(sv, 39, 0, 7);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 10) in
  let sv = validate(s5, 6) in
  record_test(sv, 40, 0, 8);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 10) in
  let sv = validate(s7, 8) in
  record_test(sv, 41, 0, 8);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 10) in
  let sv = validate(s13, 14) in
  record_test(sv, 42, 0, 8);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let sv = validate(s24, 25) in
  record_test(sv, 43, 0, 8);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 59) in
  let s32 = ints_set(s31, 1032, 101) in
  let s33 = ints_set(s32, 1033, 120) in
  let s34 = ints_set(s33, 1034, 116) in
  let s35 = ints_set(s34, 1035, 114) in
  let s36 = ints_set(s35, 1036, 97) in
  let s37 = ints_set(s36, 1037, 10) in
  let sv = validate(s37, 38) in
  record_test(sv, 44, 0, 9);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 59) in
  let s32 = ints_set(s31, 1032, 10) in
  let sv = validate(s32, 33) in
  record_test(sv, 45, 0, 9);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 10) in
  let s32 = ints_set(s31, 1032, 108) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 103) in
  let s35 = ints_set(s34, 1035, 105) in
  let s36 = ints_set(s35, 1036, 110) in
  let s37 = ints_set(s36, 1037, 59) in
  let s38 = ints_set(s37, 1038, 42) in
  let s39 = ints_set(s38, 1039, 59) in
  let s40 = ints_set(s39, 1040, 97) in
  let s41 = ints_set(s40, 1041, 108) in
  let s42 = ints_set(s41, 1042, 105) in
  let s43 = ints_set(s42, 1043, 99) in
  let s44 = ints_set(s43, 1044, 101) in
  let s45 = ints_set(s44, 1045, 59) in
  let s46 = ints_set(s45, 1046, 65) in
  let s47 = ints_set(s46, 1047, 108) in
  let s48 = ints_set(s47, 1048, 48) in
  let s49 = ints_set(s48, 1049, 48) in
  let s50 = ints_set(s49, 1050, 48) in
  let s51 = ints_set(s50, 1051, 48) in
  let s52 = ints_set(s51, 1052, 45) in
  let s53 = ints_set(s52, 1053, 50) in
  let s54 = ints_set(s53, 1054, 52) in
  let s55 = ints_set(s54, 1055, 48) in
  let s56 = ints_set(s55, 1056, 48) in
  let s57 = ints_set(s56, 1057, 59) in
  let s58 = ints_set(s57, 1058, 97) in
  let s59 = ints_set(s58, 1059, 117) in
  let s60 = ints_set(s59, 1060, 100) in
  let s61 = ints_set(s60, 1061, 105) in
  let s62 = ints_set(s61, 1062, 111) in
  let s63 = ints_set(s62, 1063, 10) in
  let sv = validate(s63, 64) in
  record_test(sv, 46, 0, 10);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 108) in
  let s1 = ints_set(s0, 1001, 111) in
  let s2 = ints_set(s1, 1002, 103) in
  let s3 = ints_set(s2, 1003, 105) in
  let s4 = ints_set(s3, 1004, 110) in
  let s5 = ints_set(s4, 1005, 59) in
  let s6 = ints_set(s5, 1006, 42) in
  let s7 = ints_set(s6, 1007, 59) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 105) in
  let s11 = ints_set(s10, 1011, 99) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 59) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 108) in
  let s16 = ints_set(s15, 1016, 48) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 48) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 45) in
  let s21 = ints_set(s20, 1021, 50) in
  let s22 = ints_set(s21, 1022, 52) in
  let s23 = ints_set(s22, 1023, 48) in
  let s24 = ints_set(s23, 1024, 48) in
  let s25 = ints_set(s24, 1025, 59) in
  let s26 = ints_set(s25, 1026, 97) in
  let s27 = ints_set(s26, 1027, 117) in
  let s28 = ints_set(s27, 1028, 100) in
  let s29 = ints_set(s28, 1029, 105) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 10) in
  let s32 = ints_set(s31, 1032, 115) in
  let s33 = ints_set(s32, 1033, 115) in
  let s34 = ints_set(s33, 1034, 104) in
  let s35 = ints_set(s34, 1035, 100) in
  let s36 = ints_set(s35, 1036, 59) in
  let s37 = ints_set(s36, 1037, 42) in
  let s38 = ints_set(s37, 1038, 59) in
  let s39 = ints_set(s38, 1039, 98) in
  let s40 = ints_set(s39, 1040, 111) in
  let s41 = ints_set(s40, 1041, 98) in
  let s42 = ints_set(s41, 1042, 59) in
  let s43 = ints_set(s42, 1043, 87) in
  let s44 = ints_set(s43, 1044, 107) in
  let s45 = ints_set(s44, 1045, 48) in
  let s46 = ints_set(s45, 1046, 56) in
  let s47 = ints_set(s46, 1047, 48) in
  let s48 = ints_set(s47, 1048, 48) in
  let s49 = ints_set(s48, 1049, 45) in
  let s50 = ints_set(s49, 1050, 49) in
  let s51 = ints_set(s50, 1051, 56) in
  let s52 = ints_set(s51, 1052, 48) in
  let s53 = ints_set(s52, 1053, 48) in
  let s54 = ints_set(s53, 1054, 59) in
  let s55 = ints_set(s54, 1055, 118) in
  let s56 = ints_set(s55, 1056, 105) in
  let s57 = ints_set(s56, 1057, 100) in
  let s58 = ints_set(s57, 1058, 101) in
  let s59 = ints_set(s58, 1059, 111) in
  let s60 = ints_set(s59, 1060, 10) in
  let s61 = ints_set(s60, 1061, 108) in
  let s62 = ints_set(s61, 1062, 111) in
  let s63 = ints_set(s62, 1063, 103) in
  let s64 = ints_set(s63, 1064, 105) in
  let s65 = ints_set(s64, 1065, 110) in
  let s66 = ints_set(s65, 1066, 59) in
  let s67 = ints_set(s66, 1067, 42) in
  let s68 = ints_set(s67, 1068, 59) in
  let s69 = ints_set(s68, 1069, 97) in
  let s70 = ints_set(s69, 1070, 108) in
  let s71 = ints_set(s70, 1071, 105) in
  let s72 = ints_set(s71, 1072, 99) in
  let s73 = ints_set(s72, 1073, 101) in
  let s74 = ints_set(s73, 1074, 59) in
  let s75 = ints_set(s74, 1075, 65) in
  let s76 = ints_set(s75, 1076, 108) in
  let s77 = ints_set(s76, 1077, 48) in
  let s78 = ints_set(s77, 1078, 48) in
  let s79 = ints_set(s78, 1079, 48) in
  let s80 = ints_set(s79, 1080, 48) in
  let s81 = ints_set(s80, 1081, 45) in
  let s82 = ints_set(s81, 1082, 50) in
  let s83 = ints_set(s82, 1083, 52) in
  let s84 = ints_set(s83, 1084, 48) in
  let s85 = ints_set(s84, 1085, 48) in
  let s86 = ints_set(s85, 1086, 59) in
  let s87 = ints_set(s86, 1087, 97) in
  let s88 = ints_set(s87, 1088, 117) in
  let s89 = ints_set(s88, 1089, 100) in
  let s90 = ints_set(s89, 1090, 105) in
  let s91 = ints_set(s90, 1091, 111) in
  let s92 = ints_set(s91, 1092, 10) in
  let sv = validate(s92, 93) in
  record_test(sv, 47, 0, 10);

fn main(in_s: ints) -> ints =
  let s1 = ints_set(in_s, 0, 1196576835) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 48) in
  let s5 = ints_set(s4, 5, 1196576835) in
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
