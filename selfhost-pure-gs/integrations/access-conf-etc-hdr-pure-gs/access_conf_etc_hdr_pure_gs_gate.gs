// access-conf-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux PAM access.conf(5) (/etc/security/access.conf).
//
// Syntax: <permission> : <users> : <origins>
//   permission: '+' (allow) or '-' (deny)
//   users:      non-empty user/group/netgroup list (no ':')
//   origins:    non-empty origin list (may contain ':' for IPv6 addresses e.g. ::1)
// Supports '#' full-line comments, blank lines, leading/trailing spaces/tabs, LF/CRLF.
// Rejects bad permission, missing colons, empty users/origins, duplicate rules
// (via staged pending rule hash slots flushed into seen table + flat dup check),
// bare CR, control bytes (except HT/LF/CR), DEL, empty/comment-only, oversized (>4096).
//
// MAGIC = 0x41434346 ("ACCF") = 1094927174
// Output ABI (s:ints, nw=8192):
//   s[0] = 1094927174 ("ACCF")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1094927174)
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
//  1 = after perm ('+'/'-'), expecting optional ws then ':'
//  2 = after first ':', reading users (no ':')
//  3 = after second ':', reading origins (may include ':')
//  7 = '#' comment until EOL
//  8 = saw CR (expecting LF)
// State slots:
//  202=ph, 203=err, 204=nrules, 205=perm(1='+',2='-'),
//  206=users_nonws, 207=origins_nonws, 208=uh, 209=oh, 210=dummy
//  211=uh2, 212=oh2
//  220+i = rule signature 1 for rule i (0..63)
//  300+i = rule signature 2 for rule i (0..63)

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph0 = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nr0 = ints_get(s, 204, 0) in
  let pm0 = ints_get(s, 205, 0) in
  let un0 = ints_get(s, 206, 0) in
  let on0 = ints_get(s, 207, 0) in
  let uh0 = ints_get(s, 208, 0) in
  let oh0 = ints_get(s, 209, 0) in
  let uh20 = ints_get(s, 211, 0) in
  let oh20 = ints_get(s, 212, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let is_col = b == 58 ? 1 : 0 in
  let is_plus = b == 43 ? 1 : 0 in
  let is_minus = b == 45 ? 1 : 0 in
  let is_perm = bor(is_plus, is_minus) in
  let ws = is_ws(b) in
  let is_eol = bor(is_lf, is_cr) in
  let is_nonws = band(bnot(ws), bnot(is_eol)) in
  let active = e0 == 0 ? 1 : 0 in
  let cr_ok = band(ph0 == 8 ? 1 : 0, is_lf) in
  let cr_bad = band(ph0 == 8 ? 1 : 0, bnot(is_lf)) in
  let e_ctl = ctl == 1 ? 1 : (cr_bad == 1 ? 2 : 0) in
  let go = band(active, e_ctl == 0 ? 1 : 0) in
  // ph0 == 0: start
  let p0_ws = band(ph0 == 0 ? 1 : 0, ws) in
  let p0_eol = band(ph0 == 0 ? 1 : 0, is_eol) in
  let p0_hash = band(ph0 == 0 ? 1 : 0, is_hash) in
  let p0_perm = band(ph0 == 0 ? 1 : 0, is_perm) in
  let p0_bad = band(ph0 == 0 ? 1 : 0, band(is_nonws, band(bnot(is_hash), bnot(is_perm)))) in
  // ph0 == 1: after perm, expect ws or ':'
  let p1_ws = band(ph0 == 1 ? 1 : 0, ws) in
  let p1_col = band(ph0 == 1 ? 1 : 0, is_col) in
  let p1_bad = band(ph0 == 1 ? 1 : 0, band(bnot(ws), bnot(is_col))) in
  // ph0 == 2: users field (non-empty before ':')
  let p2_col = band(ph0 == 2 ? 1 : 0, is_col) in
  let p2_col_ok = band(p2_col, un0 > 0 ? 1 : 0) in
  let p2_col_bad = band(p2_col, un0 == 0 ? 1 : 0) in
  let p2_eol = band(ph0 == 2 ? 1 : 0, is_eol) in
  let p2_nonws = band(ph0 == 2 ? 1 : 0, band(is_nonws, bnot(is_col))) in
  let p2_ws = band(ph0 == 2 ? 1 : 0, ws) in
  // ph0 == 3: origins field (non-empty before EOL, ':' allowed)
  let p3_eol = band(ph0 == 3 ? 1 : 0, is_eol) in
  let p3_eol_ok = band(p3_eol, on0 > 0 ? 1 : 0) in
  let p3_eol_bad = band(p3_eol, on0 == 0 ? 1 : 0) in
  let p3_nonws = band(ph0 == 3 ? 1 : 0, is_nonws) in
  let p3_ws = band(ph0 == 3 ? 1 : 0, ws) in
  // ph0 == 7: comment
  let p7_eol = band(ph0 == 7 ? 1 : 0, is_eol) in
  let p7_stay = band(ph0 == 7 ? 1 : 0, bnot(is_eol)) in
  // Error code
  let e_logic =
    p0_bad == 1 ? 3 :
    (p1_bad == 1 ? 4 :
    (p2_col_bad == 1 ? 5 :
    (p2_eol == 1 ? 6 :
    (p3_eol_bad == 1 ? 7 : 0)))) in
  let e_new = e0 > 0 ? e0 : (e_ctl > 0 ? e_ctl : (go == 1 ? e_logic : 0)) in
  // Next phase
  let eol_next = is_cr == 1 ? 8 : 0 in
  let ph_calc =
    cr_ok == 1 ? 0 :
    (p0_ws == 1 ? 0 :
    (p0_eol == 1 ? eol_next :
    (p0_hash == 1 ? 7 :
    (p0_perm == 1 ? 1 :
    (p1_ws == 1 ? 1 :
    (p1_col == 1 ? 2 :
    (p2_col_ok == 1 ? 3 :
    (p2_nonws == 1 ? 2 :
    (p2_ws == 1 ? 2 :
    (p3_eol_ok == 1 ? eol_next :
    (p3_nonws == 1 ? 3 :
    (p3_ws == 1 ? 3 :
    (p7_eol == 1 ? eol_next :
    (p7_stay == 1 ? 7 : ph0)))))))))))))) in
  let ph_new = go == 1 ? ph_calc : ph0 in
  // Flush rule on p3_eol_ok
  let do_flush = band(go, band(p3_eol_ok, nr0 < 64 ? 1 : 0)) in
  let sig1 = (pm0 * 100003 + uh0 * 31 + oh0) % 1000003 in
  let sig2 = (pm0 * 131071 + uh20 * 131 + oh20) % 1000033 in
  let w_slot1 = do_flush == 1 ? (220 + nr0) : 210 in
  let w_slot2 = do_flush == 1 ? (300 + nr0) : 210 in
  let w_val1 = do_flush == 1 ? sig1 : 0 in
  let w_val2 = do_flush == 1 ? sig2 : 0 in
  let nr_new = do_flush == 1 ? (nr0 + 1) : nr0 in
  // Update pending fields
  let pm_new =
    go == 0 ? pm0 :
    (p0_perm == 1 ? (is_plus == 1 ? 1 : 2) :
    (p3_eol_ok == 1 ? 0 : pm0)) in
  let un_new =
    go == 0 ? un0 :
    (p2_nonws == 1 ? (un0 + 1) :
    (p3_eol_ok == 1 ? 0 : un0)) in
  let on_new =
    go == 0 ? on0 :
    (p3_nonws == 1 ? (on0 + 1) :
    (p3_eol_ok == 1 ? 0 : on0)) in
  let uh_new =
    go == 0 ? uh0 :
    (p2_nonws == 1 ? hstep(uh0, b) :
    (band(p2_ws, un0 > 0 ? 1 : 0) == 1 ? hstep(uh0, 32) :
    (p3_eol_ok == 1 ? 0 : uh0))) in
  let uh2_new =
    go == 0 ? uh20 :
    (p2_nonws == 1 ? hstep2(uh20, b) :
    (band(p2_ws, un0 > 0 ? 1 : 0) == 1 ? hstep2(uh20, 32) :
    (p3_eol_ok == 1 ? 0 : uh20))) in
  let oh_new =
    go == 0 ? oh0 :
    (p3_nonws == 1 ? hstep(oh0, b) :
    (band(p3_ws, on0 > 0 ? 1 : 0) == 1 ? hstep(oh0, 32) :
    (p3_eol_ok == 1 ? 0 : oh0))) in
  let oh2_new =
    go == 0 ? oh20 :
    (p3_nonws == 1 ? hstep2(oh20, b) :
    (band(p3_ws, on0 > 0 ? 1 : 0) == 1 ? hstep2(oh20, 32) :
    (p3_eol_ok == 1 ? 0 : oh20))) in
  let s1 = ints_set(s, 202, ph_new) in
  let s2 = ints_set(s1, 203, e_new) in
  let s3 = ints_set(s2, 204, nr_new) in
  let s4 = ints_set(s3, 205, pm_new) in
  let s5 = ints_set(s4, 206, un_new) in
  let s6 = ints_set(s5, 207, on_new) in
  let s7 = ints_set(s6, 208, uh_new) in
  let s8 = ints_set(s7, 209, oh_new) in
  let s9 = ints_set(s8, 211, uh2_new) in
  let s10 = ints_set(s9, 212, oh2_new) in
  let s11 = ints_set(s10, w_slot1, w_val1) in
  ints_set(s11, w_slot2, w_val2);

fn finalize_eof(s: ints, len: int) -> ints =
  let ph0 = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nr0 = ints_get(s, 204, 0) in
  let pm0 = ints_get(s, 205, 0) in
  let on0 = ints_get(s, 207, 0) in
  let uh0 = ints_get(s, 208, 0) in
  let oh0 = ints_get(s, 209, 0) in
  let uh20 = ints_get(s, 211, 0) in
  let oh20 = ints_get(s, 212, 0) in
  let active = e0 == 0 ? 1 : 0 in
  let e_eof =
    len == 0 ? 10 :
    (len > 4096 ? 11 :
    (ph0 == 8 ? 2 :
    (ph0 == 1 ? 4 :
    (ph0 == 2 ? 6 :
    (band(ph0 == 3 ? 1 : 0, on0 == 0 ? 1 : 0) == 1 ? 7 : 0))))) in
  let do_flush = band(active, band(e_eof == 0 ? 1 : 0, band(ph0 == 3 ? 1 : 0, band(on0 > 0 ? 1 : 0, nr0 < 64 ? 1 : 0)))) in
  let sig1 = (pm0 * 100003 + uh0 * 31 + oh0) % 1000003 in
  let sig2 = (pm0 * 131071 + uh20 * 131 + oh20) % 1000033 in
  let w_slot1 = do_flush == 1 ? (220 + nr0) : 210 in
  let w_slot2 = do_flush == 1 ? (300 + nr0) : 210 in
  let w_val1 = do_flush == 1 ? sig1 : 0 in
  let w_val2 = do_flush == 1 ? sig2 : 0 in
  let nr_final = do_flush == 1 ? (nr0 + 1) : nr0 in
  let e_tmp = e0 > 0 ? e0 : e_eof in
  let e_final = e_tmp > 0 ? e_tmp : (nr_final == 0 ? 10 : 0) in
  let s1 = ints_set(s, 203, e_final) in
  let s2 = ints_set(s1, 204, nr_final) in
  let s3 = ints_set(s2, w_slot1, w_val1) in
  ints_set(s3, w_slot2, w_val2);

// Flat O(nr^2) duplicate check over pairs (i, j) packed into k = i * 64 + j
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
  let e_new = e0 > 0 ? e0 : (is_dup == 1 ? 9 : 0) in
  ints_set(s, 203, e_new);

fn validate(s: ints, len: int) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 203, 0) in
  let s3 = ints_set(s2, 204, 0) in
  let s4 = ints_set(s3, 205, 0) in
  let s5 = ints_set(s4, 206, 0) in
  let s6 = ints_set(s5, 207, 0) in
  let s7 = ints_set(s6, 208, 0) in
  let s8 = ints_set(s7, 209, 0) in
  let s9 = ints_set(s8, 211, 0) in
  let s10 = ints_set(s9, 212, 0) in
  let run_len = band(len > 0 ? 1 : 0, len <= 4096 ? 1 : 0) == 1 ? len : 0 in
  let s11 = iterate(step_byte, run_len, s10, 0) in
  let s12 = finalize_eof(s11, len) in
  let e1 = ints_get(s12, 203, 0) in
  let nr = ints_get(s12, 204, 0) in
  let dup_n = band(e1 == 0 ? 1 : 0, nr > 1 ? 1 : 0) == 1 ? (nr * 64) : 0 in
  iterate(dup_pair_step, dup_n, s12, nr);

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
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 10) in
  let sv = validate(s16, 17) in
  record_test(sv, 0, 1, 0);

fn test_01(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 45) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 65) in
  let s5 = ints_set(s4, 1005, 76) in
  let s6 = ints_set(s5, 1006, 76) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 58) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 65) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 76) in
  let s13 = ints_set(s12, 1013, 10) in
  let sv = validate(s13, 14) in
  record_test(sv, 1, 1, 0);

fn test_02(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 40) in
  let s5 = ints_set(s4, 1005, 119) in
  let s6 = ints_set(s5, 1006, 104) in
  let s7 = ints_set(s6, 1007, 101) in
  let s8 = ints_set(s7, 1008, 101) in
  let s9 = ints_set(s8, 1009, 108) in
  let s10 = ints_set(s9, 1010, 41) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 58) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 76) in
  let s15 = ints_set(s14, 1015, 79) in
  let s16 = ints_set(s15, 1016, 67) in
  let s17 = ints_set(s16, 1017, 65) in
  let s18 = ints_set(s17, 1018, 76) in
  let s19 = ints_set(s18, 1019, 10) in
  let sv = validate(s19, 20) in
  record_test(sv, 2, 1, 0);

fn test_03(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 64) in
  let s5 = ints_set(s4, 1005, 97) in
  let s6 = ints_set(s5, 1006, 100) in
  let s7 = ints_set(s6, 1007, 109) in
  let s8 = ints_set(s7, 1008, 105) in
  let s9 = ints_set(s8, 1009, 110) in
  let s10 = ints_set(s9, 1010, 115) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 58) in
  let s13 = ints_set(s12, 1013, 32) in
  let s14 = ints_set(s13, 1014, 49) in
  let s15 = ints_set(s14, 1015, 48) in
  let s16 = ints_set(s15, 1016, 46) in
  let s17 = ints_set(s16, 1017, 48) in
  let s18 = ints_set(s17, 1018, 46) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 46) in
  let s21 = ints_set(s20, 1021, 48) in
  let s22 = ints_set(s21, 1022, 47) in
  let s23 = ints_set(s22, 1023, 56) in
  let s24 = ints_set(s23, 1024, 10) in
  let sv = validate(s24, 25) in
  record_test(sv, 3, 1, 0);

fn test_04(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 97) in
  let s10 = ints_set(s9, 1010, 100) in
  let s11 = ints_set(s10, 1011, 109) in
  let s12 = ints_set(s11, 1012, 105) in
  let s13 = ints_set(s12, 1013, 110) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 112) in
  let s17 = ints_set(s16, 1017, 115) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 58) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 49) in
  let s22 = ints_set(s21, 1022, 57) in
  let s23 = ints_set(s22, 1023, 50) in
  let s24 = ints_set(s23, 1024, 46) in
  let s25 = ints_set(s24, 1025, 49) in
  let s26 = ints_set(s25, 1026, 54) in
  let s27 = ints_set(s26, 1027, 56) in
  let s28 = ints_set(s27, 1028, 46) in
  let s29 = ints_set(s28, 1029, 49) in
  let s30 = ints_set(s29, 1030, 46) in
  let s31 = ints_set(s30, 1031, 48) in
  let s32 = ints_set(s31, 1032, 47) in
  let s33 = ints_set(s32, 1033, 50) in
  let s34 = ints_set(s33, 1034, 52) in
  let s35 = ints_set(s34, 1035, 10) in
  let sv = validate(s35, 36) in
  record_test(sv, 4, 1, 0);

fn test_05(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 45) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 65) in
  let s5 = ints_set(s4, 1005, 76) in
  let s6 = ints_set(s5, 1006, 76) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 69) in
  let s9 = ints_set(s8, 1009, 88) in
  let s10 = ints_set(s9, 1010, 67) in
  let s11 = ints_set(s10, 1011, 69) in
  let s12 = ints_set(s11, 1012, 80) in
  let s13 = ints_set(s12, 1013, 84) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 114) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 111) in
  let s18 = ints_set(s17, 1018, 116) in
  let s19 = ints_set(s18, 1019, 32) in
  let s20 = ints_set(s19, 1020, 58) in
  let s21 = ints_set(s20, 1021, 32) in
  let s22 = ints_set(s21, 1022, 65) in
  let s23 = ints_set(s22, 1023, 76) in
  let s24 = ints_set(s23, 1024, 76) in
  let s25 = ints_set(s24, 1025, 10) in
  let sv = validate(s25, 26) in
  record_test(sv, 5, 1, 0);

fn test_06(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 45) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 65) in
  let s12 = ints_set(s11, 1012, 76) in
  let s13 = ints_set(s12, 1013, 76) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 69) in
  let s16 = ints_set(s15, 1016, 88) in
  let s17 = ints_set(s16, 1017, 67) in
  let s18 = ints_set(s17, 1018, 69) in
  let s19 = ints_set(s18, 1019, 80) in
  let s20 = ints_set(s19, 1020, 84) in
  let s21 = ints_set(s20, 1021, 32) in
  let s22 = ints_set(s21, 1022, 76) in
  let s23 = ints_set(s22, 1023, 79) in
  let s24 = ints_set(s23, 1024, 67) in
  let s25 = ints_set(s24, 1025, 65) in
  let s26 = ints_set(s25, 1026, 76) in
  let s27 = ints_set(s26, 1027, 10) in
  let sv = validate(s27, 28) in
  record_test(sv, 6, 1, 0);

fn test_07(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 58) in
  let s12 = ints_set(s11, 1012, 58) in
  let s13 = ints_set(s12, 1013, 49) in
  let s14 = ints_set(s13, 1014, 10) in
  let sv = validate(s14, 15) in
  record_test(sv, 7, 1, 0);

fn test_08(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 64) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 112) in
  let s7 = ints_set(s6, 1007, 115) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 102) in
  let s12 = ints_set(s11, 1012, 101) in
  let s13 = ints_set(s12, 1013, 56) in
  let s14 = ints_set(s13, 1014, 48) in
  let s15 = ints_set(s14, 1015, 58) in
  let s16 = ints_set(s15, 1016, 58) in
  let s17 = ints_set(s16, 1017, 47) in
  let s18 = ints_set(s17, 1018, 49) in
  let s19 = ints_set(s18, 1019, 48) in
  let s20 = ints_set(s19, 1020, 10) in
  let sv = validate(s20, 21) in
  record_test(sv, 8, 1, 0);

fn test_09(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 116) in
  let s13 = ints_set(s12, 1013, 121) in
  let s14 = ints_set(s13, 1014, 49) in
  let s15 = ints_set(s14, 1015, 32) in
  let s16 = ints_set(s15, 1016, 116) in
  let s17 = ints_set(s16, 1017, 116) in
  let s18 = ints_set(s17, 1018, 121) in
  let s19 = ints_set(s18, 1019, 50) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 112) in
  let s22 = ints_set(s21, 1022, 116) in
  let s23 = ints_set(s22, 1023, 115) in
  let s24 = ints_set(s23, 1024, 47) in
  let s25 = ints_set(s24, 1025, 48) in
  let s26 = ints_set(s25, 1026, 10) in
  let sv = validate(s26, 27) in
  record_test(sv, 9, 1, 0);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 97) in
  let s5 = ints_set(s4, 1005, 108) in
  let s6 = ints_set(s5, 1006, 105) in
  let s7 = ints_set(s6, 1007, 99) in
  let s8 = ints_set(s7, 1008, 101) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 58) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 46) in
  let s13 = ints_set(s12, 1013, 101) in
  let s14 = ints_set(s13, 1014, 120) in
  let s15 = ints_set(s14, 1015, 97) in
  let s16 = ints_set(s15, 1016, 109) in
  let s17 = ints_set(s16, 1017, 112) in
  let s18 = ints_set(s17, 1018, 108) in
  let s19 = ints_set(s18, 1019, 101) in
  let s20 = ints_set(s19, 1020, 46) in
  let s21 = ints_set(s20, 1021, 99) in
  let s22 = ints_set(s21, 1022, 111) in
  let s23 = ints_set(s22, 1023, 109) in
  let s24 = ints_set(s23, 1024, 10) in
  let sv = validate(s24, 25) in
  record_test(sv, 10, 1, 0);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 98) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 98) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 58) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 98) in
  let s11 = ints_set(s10, 1011, 97) in
  let s12 = ints_set(s11, 1012, 115) in
  let s13 = ints_set(s12, 1013, 116) in
  let s14 = ints_set(s13, 1014, 105) in
  let s15 = ints_set(s14, 1015, 111) in
  let s16 = ints_set(s15, 1016, 110) in
  let s17 = ints_set(s16, 1017, 46) in
  let s18 = ints_set(s17, 1018, 101) in
  let s19 = ints_set(s18, 1019, 120) in
  let s20 = ints_set(s19, 1020, 97) in
  let s21 = ints_set(s20, 1021, 109) in
  let s22 = ints_set(s21, 1022, 112) in
  let s23 = ints_set(s22, 1023, 108) in
  let s24 = ints_set(s23, 1024, 101) in
  let s25 = ints_set(s24, 1025, 46) in
  let s26 = ints_set(s25, 1026, 111) in
  let s27 = ints_set(s26, 1027, 114) in
  let s28 = ints_set(s27, 1028, 103) in
  let s29 = ints_set(s28, 1029, 10) in
  let sv = validate(s29, 30) in
  record_test(sv, 11, 1, 0);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 115) in
  let s5 = ints_set(s4, 1005, 118) in
  let s6 = ints_set(s5, 1006, 99) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 58) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 99) in
  let s11 = ints_set(s10, 1011, 114) in
  let s12 = ints_set(s11, 1012, 111) in
  let s13 = ints_set(s12, 1013, 110) in
  let s14 = ints_set(s13, 1014, 10) in
  let sv = validate(s14, 15) in
  record_test(sv, 12, 1, 0);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 58) in
  let s2 = ints_set(s1, 1002, 114) in
  let s3 = ints_set(s2, 1003, 111) in
  let s4 = ints_set(s3, 1004, 111) in
  let s5 = ints_set(s4, 1005, 116) in
  let s6 = ints_set(s5, 1006, 58) in
  let s7 = ints_set(s6, 1007, 76) in
  let s8 = ints_set(s7, 1008, 79) in
  let s9 = ints_set(s8, 1009, 67) in
  let s10 = ints_set(s9, 1010, 65) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 10) in
  let sv = validate(s12, 13) in
  record_test(sv, 13, 1, 0);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 9) in
  let s3 = ints_set(s2, 1003, 43) in
  let s4 = ints_set(s3, 1004, 32) in
  let s5 = ints_set(s4, 1005, 9) in
  let s6 = ints_set(s5, 1006, 58) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 9) in
  let s9 = ints_set(s8, 1009, 114) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 111) in
  let s12 = ints_set(s11, 1012, 116) in
  let s13 = ints_set(s12, 1013, 9) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 58) in
  let s16 = ints_set(s15, 1016, 32) in
  let s17 = ints_set(s16, 1017, 9) in
  let s18 = ints_set(s17, 1018, 76) in
  let s19 = ints_set(s18, 1019, 79) in
  let s20 = ints_set(s19, 1020, 67) in
  let s21 = ints_set(s20, 1021, 65) in
  let s22 = ints_set(s21, 1022, 76) in
  let s23 = ints_set(s22, 1023, 9) in
  let s24 = ints_set(s23, 1024, 32) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 10) in
  let sv = validate(s26, 27) in
  record_test(sv, 14, 1, 0);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let sv = validate(s15, 16) in
  record_test(sv, 15, 1, 0);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 45) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 65) in
  let s5 = ints_set(s4, 1005, 76) in
  let s6 = ints_set(s5, 1006, 76) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 58) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 65) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 76) in
  let s13 = ints_set(s12, 1013, 13) in
  let s14 = ints_set(s13, 1014, 10) in
  let sv = validate(s14, 15) in
  record_test(sv, 16, 1, 0);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 80) in
  let s3 = ints_set(s2, 1003, 65) in
  let s4 = ints_set(s3, 1004, 77) in
  let s5 = ints_set(s4, 1005, 32) in
  let s6 = ints_set(s5, 1006, 97) in
  let s7 = ints_set(s6, 1007, 99) in
  let s8 = ints_set(s7, 1008, 99) in
  let s9 = ints_set(s8, 1009, 101) in
  let s10 = ints_set(s9, 1010, 115) in
  let s11 = ints_set(s10, 1011, 115) in
  let s12 = ints_set(s11, 1012, 46) in
  let s13 = ints_set(s12, 1013, 99) in
  let s14 = ints_set(s13, 1014, 111) in
  let s15 = ints_set(s14, 1015, 110) in
  let s16 = ints_set(s15, 1016, 102) in
  let s17 = ints_set(s16, 1017, 13) in
  let s18 = ints_set(s17, 1018, 10) in
  let s19 = ints_set(s18, 1019, 43) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 58) in
  let s22 = ints_set(s21, 1022, 32) in
  let s23 = ints_set(s22, 1023, 114) in
  let s24 = ints_set(s23, 1024, 111) in
  let s25 = ints_set(s24, 1025, 111) in
  let s26 = ints_set(s25, 1026, 116) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 58) in
  let s29 = ints_set(s28, 1029, 32) in
  let s30 = ints_set(s29, 1030, 76) in
  let s31 = ints_set(s30, 1031, 79) in
  let s32 = ints_set(s31, 1032, 67) in
  let s33 = ints_set(s32, 1033, 65) in
  let s34 = ints_set(s33, 1034, 76) in
  let s35 = ints_set(s34, 1035, 13) in
  let s36 = ints_set(s35, 1036, 10) in
  let s37 = ints_set(s36, 1037, 45) in
  let s38 = ints_set(s37, 1038, 32) in
  let s39 = ints_set(s38, 1039, 58) in
  let s40 = ints_set(s39, 1040, 32) in
  let s41 = ints_set(s40, 1041, 65) in
  let s42 = ints_set(s41, 1042, 76) in
  let s43 = ints_set(s42, 1043, 76) in
  let s44 = ints_set(s43, 1044, 32) in
  let s45 = ints_set(s44, 1045, 58) in
  let s46 = ints_set(s45, 1046, 32) in
  let s47 = ints_set(s46, 1047, 65) in
  let s48 = ints_set(s47, 1048, 76) in
  let s49 = ints_set(s48, 1049, 76) in
  let s50 = ints_set(s49, 1050, 13) in
  let s51 = ints_set(s50, 1051, 10) in
  let sv = validate(s51, 52) in
  record_test(sv, 17, 1, 0);

fn test_18(s: ints) -> ints =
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
  let s24 = ints_set(s23, 1024, 43) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 58) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 114) in
  let s29 = ints_set(s28, 1029, 111) in
  let s30 = ints_set(s29, 1030, 111) in
  let s31 = ints_set(s30, 1031, 116) in
  let s32 = ints_set(s31, 1032, 32) in
  let s33 = ints_set(s32, 1033, 58) in
  let s34 = ints_set(s33, 1034, 32) in
  let s35 = ints_set(s34, 1035, 76) in
  let s36 = ints_set(s35, 1036, 79) in
  let s37 = ints_set(s36, 1037, 67) in
  let s38 = ints_set(s37, 1038, 65) in
  let s39 = ints_set(s38, 1039, 76) in
  let s40 = ints_set(s39, 1040, 10) in
  let s41 = ints_set(s40, 1041, 10) in
  let s42 = ints_set(s41, 1042, 35) in
  let s43 = ints_set(s42, 1043, 32) in
  let s44 = ints_set(s43, 1044, 116) in
  let s45 = ints_set(s44, 1045, 97) in
  let s46 = ints_set(s45, 1046, 105) in
  let s47 = ints_set(s46, 1047, 108) in
  let s48 = ints_set(s47, 1048, 10) in
  let sv = validate(s48, 49) in
  record_test(sv, 18, 1, 0);

fn test_19(s: ints) -> ints =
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
  let s16 = ints_set(s15, 1016, 97) in
  let s17 = ints_set(s16, 1017, 99) in
  let s18 = ints_set(s17, 1018, 99) in
  let s19 = ints_set(s18, 1019, 101) in
  let s20 = ints_set(s19, 1020, 115) in
  let s21 = ints_set(s20, 1021, 115) in
  let s22 = ints_set(s21, 1022, 46) in
  let s23 = ints_set(s22, 1023, 99) in
  let s24 = ints_set(s23, 1024, 111) in
  let s25 = ints_set(s24, 1025, 110) in
  let s26 = ints_set(s25, 1026, 102) in
  let s27 = ints_set(s26, 1027, 10) in
  let s28 = ints_set(s27, 1028, 43) in
  let s29 = ints_set(s28, 1029, 32) in
  let s30 = ints_set(s29, 1030, 58) in
  let s31 = ints_set(s30, 1031, 32) in
  let s32 = ints_set(s31, 1032, 114) in
  let s33 = ints_set(s32, 1033, 111) in
  let s34 = ints_set(s33, 1034, 111) in
  let s35 = ints_set(s34, 1035, 116) in
  let s36 = ints_set(s35, 1036, 32) in
  let s37 = ints_set(s36, 1037, 58) in
  let s38 = ints_set(s37, 1038, 32) in
  let s39 = ints_set(s38, 1039, 76) in
  let s40 = ints_set(s39, 1040, 79) in
  let s41 = ints_set(s40, 1041, 67) in
  let s42 = ints_set(s41, 1042, 65) in
  let s43 = ints_set(s42, 1043, 76) in
  let s44 = ints_set(s43, 1044, 10) in
  let s45 = ints_set(s44, 1045, 43) in
  let s46 = ints_set(s45, 1046, 32) in
  let s47 = ints_set(s46, 1047, 58) in
  let s48 = ints_set(s47, 1048, 32) in
  let s49 = ints_set(s48, 1049, 114) in
  let s50 = ints_set(s49, 1050, 111) in
  let s51 = ints_set(s50, 1051, 111) in
  let s52 = ints_set(s51, 1052, 116) in
  let s53 = ints_set(s52, 1053, 32) in
  let s54 = ints_set(s53, 1054, 58) in
  let s55 = ints_set(s54, 1055, 32) in
  let s56 = ints_set(s55, 1056, 58) in
  let s57 = ints_set(s56, 1057, 58) in
  let s58 = ints_set(s57, 1058, 49) in
  let s59 = ints_set(s58, 1059, 10) in
  let s60 = ints_set(s59, 1060, 43) in
  let s61 = ints_set(s60, 1061, 32) in
  let s62 = ints_set(s61, 1062, 58) in
  let s63 = ints_set(s62, 1063, 32) in
  let s64 = ints_set(s63, 1064, 40) in
  let s65 = ints_set(s64, 1065, 119) in
  let s66 = ints_set(s65, 1066, 104) in
  let s67 = ints_set(s66, 1067, 101) in
  let s68 = ints_set(s67, 1068, 101) in
  let s69 = ints_set(s68, 1069, 108) in
  let s70 = ints_set(s69, 1070, 41) in
  let s71 = ints_set(s70, 1071, 32) in
  let s72 = ints_set(s71, 1072, 58) in
  let s73 = ints_set(s72, 1073, 32) in
  let s74 = ints_set(s73, 1074, 49) in
  let s75 = ints_set(s74, 1075, 48) in
  let s76 = ints_set(s75, 1076, 46) in
  let s77 = ints_set(s76, 1077, 48) in
  let s78 = ints_set(s77, 1078, 46) in
  let s79 = ints_set(s78, 1079, 48) in
  let s80 = ints_set(s79, 1080, 46) in
  let s81 = ints_set(s80, 1081, 48) in
  let s82 = ints_set(s81, 1082, 47) in
  let s83 = ints_set(s82, 1083, 56) in
  let s84 = ints_set(s83, 1084, 10) in
  let s85 = ints_set(s84, 1085, 43) in
  let s86 = ints_set(s85, 1086, 32) in
  let s87 = ints_set(s86, 1087, 58) in
  let s88 = ints_set(s87, 1088, 32) in
  let s89 = ints_set(s88, 1089, 64) in
  let s90 = ints_set(s89, 1090, 100) in
  let s91 = ints_set(s90, 1091, 101) in
  let s92 = ints_set(s91, 1092, 112) in
  let s93 = ints_set(s92, 1093, 108) in
  let s94 = ints_set(s93, 1094, 111) in
  let s95 = ints_set(s94, 1095, 121) in
  let s96 = ints_set(s95, 1096, 32) in
  let s97 = ints_set(s96, 1097, 58) in
  let s98 = ints_set(s97, 1098, 32) in
  let s99 = ints_set(s98, 1099, 49) in
  let s100 = ints_set(s99, 1100, 57) in
  let s101 = ints_set(s100, 1101, 50) in
  let s102 = ints_set(s101, 1102, 46) in
  let s103 = ints_set(s102, 1103, 49) in
  let s104 = ints_set(s103, 1104, 54) in
  let s105 = ints_set(s104, 1105, 56) in
  let s106 = ints_set(s105, 1106, 46) in
  let s107 = ints_set(s106, 1107, 48) in
  let s108 = ints_set(s107, 1108, 46) in
  let s109 = ints_set(s108, 1109, 48) in
  let s110 = ints_set(s109, 1110, 47) in
  let s111 = ints_set(s110, 1111, 49) in
  let s112 = ints_set(s111, 1112, 54) in
  let s113 = ints_set(s112, 1113, 10) in
  let s114 = ints_set(s113, 1114, 45) in
  let s115 = ints_set(s114, 1115, 32) in
  let s116 = ints_set(s115, 1116, 58) in
  let s117 = ints_set(s116, 1117, 32) in
  let s118 = ints_set(s117, 1118, 65) in
  let s119 = ints_set(s118, 1119, 76) in
  let s120 = ints_set(s119, 1120, 76) in
  let s121 = ints_set(s120, 1121, 32) in
  let s122 = ints_set(s121, 1122, 69) in
  let s123 = ints_set(s122, 1123, 88) in
  let s124 = ints_set(s123, 1124, 67) in
  let s125 = ints_set(s124, 1125, 69) in
  let s126 = ints_set(s125, 1126, 80) in
  let s127 = ints_set(s126, 1127, 84) in
  let s128 = ints_set(s127, 1128, 32) in
  let s129 = ints_set(s128, 1129, 114) in
  let s130 = ints_set(s129, 1130, 111) in
  let s131 = ints_set(s130, 1131, 111) in
  let s132 = ints_set(s131, 1132, 116) in
  let s133 = ints_set(s132, 1133, 32) in
  let s134 = ints_set(s133, 1134, 58) in
  let s135 = ints_set(s134, 1135, 32) in
  let s136 = ints_set(s135, 1136, 65) in
  let s137 = ints_set(s136, 1137, 76) in
  let s138 = ints_set(s137, 1138, 76) in
  let s139 = ints_set(s138, 1139, 10) in
  let sv = validate(s139, 140) in
  record_test(sv, 19, 1, 0);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 115) in
  let s5 = ints_set(s4, 1005, 118) in
  let s6 = ints_set(s5, 1006, 99) in
  let s7 = ints_set(s6, 1007, 95) in
  let s8 = ints_set(s7, 1008, 97) in
  let s9 = ints_set(s8, 1009, 112) in
  let s10 = ints_set(s9, 1010, 112) in
  let s11 = ints_set(s10, 1011, 45) in
  let s12 = ints_set(s11, 1012, 48) in
  let s13 = ints_set(s12, 1013, 49) in
  let s14 = ints_set(s13, 1014, 46) in
  let s15 = ints_set(s14, 1015, 112) in
  let s16 = ints_set(s15, 1016, 114) in
  let s17 = ints_set(s16, 1017, 111) in
  let s18 = ints_set(s17, 1018, 100) in
  let s19 = ints_set(s18, 1019, 32) in
  let s20 = ints_set(s19, 1020, 58) in
  let s21 = ints_set(s20, 1021, 32) in
  let s22 = ints_set(s21, 1022, 49) in
  let s23 = ints_set(s22, 1023, 50) in
  let s24 = ints_set(s23, 1024, 55) in
  let s25 = ints_set(s24, 1025, 46) in
  let s26 = ints_set(s25, 1026, 48) in
  let s27 = ints_set(s26, 1027, 46) in
  let s28 = ints_set(s27, 1028, 48) in
  let s29 = ints_set(s28, 1029, 46) in
  let s30 = ints_set(s29, 1030, 49) in
  let s31 = ints_set(s30, 1031, 10) in
  let sv = validate(s31, 32) in
  record_test(sv, 20, 1, 0);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 10) in
  let s17 = ints_set(s16, 1017, 45) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 58) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 114) in
  let s22 = ints_set(s21, 1022, 111) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 116) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 58) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 76) in
  let s29 = ints_set(s28, 1029, 79) in
  let s30 = ints_set(s29, 1030, 67) in
  let s31 = ints_set(s30, 1031, 65) in
  let s32 = ints_set(s31, 1032, 76) in
  let s33 = ints_set(s32, 1033, 10) in
  let sv = validate(s33, 34) in
  record_test(sv, 21, 1, 0);

fn test_22(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 10) in
  let s17 = ints_set(s16, 1017, 43) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 58) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 114) in
  let s22 = ints_set(s21, 1022, 111) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 116) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 58) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 49) in
  let s29 = ints_set(s28, 1029, 50) in
  let s30 = ints_set(s29, 1030, 55) in
  let s31 = ints_set(s30, 1031, 46) in
  let s32 = ints_set(s31, 1032, 48) in
  let s33 = ints_set(s32, 1033, 46) in
  let s34 = ints_set(s33, 1034, 48) in
  let s35 = ints_set(s34, 1035, 46) in
  let s36 = ints_set(s35, 1036, 49) in
  let s37 = ints_set(s36, 1037, 10) in
  let sv = validate(s37, 38) in
  record_test(sv, 22, 1, 0);

fn test_23(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 97) in
  let s5 = ints_set(s4, 1005, 108) in
  let s6 = ints_set(s5, 1006, 105) in
  let s7 = ints_set(s6, 1007, 99) in
  let s8 = ints_set(s7, 1008, 101) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 58) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 76) in
  let s13 = ints_set(s12, 1013, 79) in
  let s14 = ints_set(s13, 1014, 67) in
  let s15 = ints_set(s14, 1015, 65) in
  let s16 = ints_set(s15, 1016, 76) in
  let s17 = ints_set(s16, 1017, 10) in
  let s18 = ints_set(s17, 1018, 43) in
  let s19 = ints_set(s18, 1019, 32) in
  let s20 = ints_set(s19, 1020, 58) in
  let s21 = ints_set(s20, 1021, 32) in
  let s22 = ints_set(s21, 1022, 98) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 98) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 58) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 76) in
  let s29 = ints_set(s28, 1029, 79) in
  let s30 = ints_set(s29, 1030, 67) in
  let s31 = ints_set(s30, 1031, 65) in
  let s32 = ints_set(s31, 1032, 76) in
  let s33 = ints_set(s32, 1033, 10) in
  let sv = validate(s33, 34) in
  record_test(sv, 23, 1, 0);

fn test_24(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 117) in
  let s5 = ints_set(s4, 1005, 115) in
  let s6 = ints_set(s5, 1006, 101) in
  let s7 = ints_set(s6, 1007, 114) in
  let s8 = ints_set(s7, 1008, 43) in
  let s9 = ints_set(s8, 1009, 116) in
  let s10 = ints_set(s9, 1010, 97) in
  let s11 = ints_set(s10, 1011, 103) in
  let s12 = ints_set(s11, 1012, 32) in
  let s13 = ints_set(s12, 1013, 58) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 79) in
  let s17 = ints_set(s16, 1017, 67) in
  let s18 = ints_set(s17, 1018, 65) in
  let s19 = ints_set(s18, 1019, 76) in
  let s20 = ints_set(s19, 1020, 10) in
  let sv = validate(s20, 21) in
  record_test(sv, 24, 1, 0);

fn test_25(s: ints) -> ints =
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
  let s11 = ints_set(s10, 1011, 43) in
  let s12 = ints_set(s11, 1012, 32) in
  let s13 = ints_set(s12, 1013, 58) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 114) in
  let s16 = ints_set(s15, 1016, 111) in
  let s17 = ints_set(s16, 1017, 111) in
  let s18 = ints_set(s17, 1018, 116) in
  let s19 = ints_set(s18, 1019, 32) in
  let s20 = ints_set(s19, 1020, 58) in
  let s21 = ints_set(s20, 1021, 32) in
  let s22 = ints_set(s21, 1022, 76) in
  let s23 = ints_set(s22, 1023, 79) in
  let s24 = ints_set(s23, 1024, 67) in
  let s25 = ints_set(s24, 1025, 65) in
  let s26 = ints_set(s25, 1026, 76) in
  let s27 = ints_set(s26, 1027, 13) in
  let s28 = ints_set(s27, 1028, 10) in
  let sv = validate(s28, 29) in
  record_test(sv, 25, 1, 0);

fn test_26(s: ints) -> ints =
  let sv = validate(s, 0) in
  record_test(sv, 26, 0, 10);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 32) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 32) in
  let s3 = ints_set(s2, 1003, 9) in
  let s4 = ints_set(s3, 1004, 10) in
  let s5 = ints_set(s4, 1005, 10) in
  let sv = validate(s5, 6) in
  record_test(sv, 27, 0, 10);

fn test_28(s: ints) -> ints =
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
  record_test(sv, 28, 0, 10);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 0) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 29, 0, 1);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 27) in
  let s12 = ints_set(s11, 1012, 76) in
  let s13 = ints_set(s12, 1013, 79) in
  let s14 = ints_set(s13, 1014, 67) in
  let s15 = ints_set(s14, 1015, 65) in
  let s16 = ints_set(s15, 1016, 76) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 30, 0, 1);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 35) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 98) in
  let s3 = ints_set(s2, 1003, 97) in
  let s4 = ints_set(s3, 1004, 100) in
  let s5 = ints_set(s4, 1005, 7) in
  let s6 = ints_set(s5, 1006, 10) in
  let s7 = ints_set(s6, 1007, 43) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 114) in
  let s12 = ints_set(s11, 1012, 111) in
  let s13 = ints_set(s12, 1013, 111) in
  let s14 = ints_set(s13, 1014, 116) in
  let s15 = ints_set(s14, 1015, 32) in
  let s16 = ints_set(s15, 1016, 58) in
  let s17 = ints_set(s16, 1017, 32) in
  let s18 = ints_set(s17, 1018, 76) in
  let s19 = ints_set(s18, 1019, 79) in
  let s20 = ints_set(s19, 1020, 67) in
  let s21 = ints_set(s20, 1021, 65) in
  let s22 = ints_set(s21, 1022, 76) in
  let s23 = ints_set(s22, 1023, 10) in
  let sv = validate(s23, 24) in
  record_test(sv, 31, 0, 1);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 127) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 32, 0, 1);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 13) in
  let s17 = ints_set(s16, 1017, 45) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 58) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 65) in
  let s22 = ints_set(s21, 1022, 76) in
  let s23 = ints_set(s22, 1023, 76) in
  let s24 = ints_set(s23, 1024, 32) in
  let s25 = ints_set(s24, 1025, 58) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 65) in
  let s28 = ints_set(s27, 1028, 76) in
  let s29 = ints_set(s28, 1029, 76) in
  let s30 = ints_set(s29, 1030, 10) in
  let sv = validate(s30, 31) in
  record_test(sv, 33, 0, 2);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 13) in
  let sv = validate(s16, 17) in
  record_test(sv, 34, 0, 2);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 120) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 10) in
  let sv = validate(s16, 17) in
  record_test(sv, 35, 0, 3);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 43) in
  let s2 = ints_set(s1, 1002, 32) in
  let s3 = ints_set(s2, 1003, 58) in
  let s4 = ints_set(s3, 1004, 32) in
  let s5 = ints_set(s4, 1005, 114) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 111) in
  let s8 = ints_set(s7, 1008, 116) in
  let s9 = ints_set(s8, 1009, 32) in
  let s10 = ints_set(s9, 1010, 58) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 76) in
  let s13 = ints_set(s12, 1013, 79) in
  let s14 = ints_set(s13, 1014, 67) in
  let s15 = ints_set(s14, 1015, 65) in
  let s16 = ints_set(s15, 1016, 76) in
  let s17 = ints_set(s16, 1017, 10) in
  let sv = validate(s17, 18) in
  record_test(sv, 36, 0, 4);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 97) in
  let s1 = ints_set(s0, 1001, 108) in
  let s2 = ints_set(s1, 1002, 108) in
  let s3 = ints_set(s2, 1003, 111) in
  let s4 = ints_set(s3, 1004, 119) in
  let s5 = ints_set(s4, 1005, 32) in
  let s6 = ints_set(s5, 1006, 58) in
  let s7 = ints_set(s6, 1007, 32) in
  let s8 = ints_set(s7, 1008, 114) in
  let s9 = ints_set(s8, 1009, 111) in
  let s10 = ints_set(s9, 1010, 111) in
  let s11 = ints_set(s10, 1011, 116) in
  let s12 = ints_set(s11, 1012, 32) in
  let s13 = ints_set(s12, 1013, 58) in
  let s14 = ints_set(s13, 1014, 32) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 79) in
  let s17 = ints_set(s16, 1017, 67) in
  let s18 = ints_set(s17, 1018, 65) in
  let s19 = ints_set(s18, 1019, 76) in
  let s20 = ints_set(s19, 1020, 10) in
  let sv = validate(s20, 21) in
  record_test(sv, 37, 0, 3);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let sv = validate(s0, 1) in
  record_test(sv, 38, 0, 4);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 114) in
  let s3 = ints_set(s2, 1003, 111) in
  let s4 = ints_set(s3, 1004, 111) in
  let s5 = ints_set(s4, 1005, 116) in
  let s6 = ints_set(s5, 1006, 32) in
  let s7 = ints_set(s6, 1007, 76) in
  let s8 = ints_set(s7, 1008, 79) in
  let s9 = ints_set(s8, 1009, 67) in
  let s10 = ints_set(s9, 1010, 65) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 10) in
  let sv = validate(s12, 13) in
  record_test(sv, 39, 0, 4);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 58) in
  let s5 = ints_set(s4, 1005, 32) in
  let s6 = ints_set(s5, 1006, 76) in
  let s7 = ints_set(s6, 1007, 79) in
  let s8 = ints_set(s7, 1008, 67) in
  let s9 = ints_set(s8, 1009, 65) in
  let s10 = ints_set(s9, 1010, 76) in
  let s11 = ints_set(s10, 1011, 10) in
  let sv = validate(s11, 12) in
  record_test(sv, 40, 0, 5);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 58) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 76) in
  let s4 = ints_set(s3, 1004, 79) in
  let s5 = ints_set(s4, 1005, 67) in
  let s6 = ints_set(s5, 1006, 65) in
  let s7 = ints_set(s6, 1007, 76) in
  let s8 = ints_set(s7, 1008, 10) in
  let sv = validate(s8, 9) in
  record_test(sv, 41, 0, 5);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 10) in
  let sv = validate(s8, 9) in
  record_test(sv, 42, 0, 6);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let sv = validate(s7, 8) in
  record_test(sv, 43, 0, 6);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 10) in
  let sv = validate(s10, 11) in
  record_test(sv, 44, 0, 7);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 32) in
  let s12 = ints_set(s11, 1012, 32) in
  let sv = validate(s12, 13) in
  record_test(sv, 45, 0, 7);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 10) in
  let s17 = ints_set(s16, 1017, 43) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 58) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 114) in
  let s22 = ints_set(s21, 1022, 111) in
  let s23 = ints_set(s22, 1023, 111) in
  let s24 = ints_set(s23, 1024, 116) in
  let s25 = ints_set(s24, 1025, 32) in
  let s26 = ints_set(s25, 1026, 58) in
  let s27 = ints_set(s26, 1027, 32) in
  let s28 = ints_set(s27, 1028, 76) in
  let s29 = ints_set(s28, 1029, 79) in
  let s30 = ints_set(s29, 1030, 67) in
  let s31 = ints_set(s30, 1031, 65) in
  let s32 = ints_set(s31, 1032, 76) in
  let s33 = ints_set(s32, 1033, 10) in
  let sv = validate(s33, 34) in
  record_test(sv, 46, 0, 9);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 1000, 43) in
  let s1 = ints_set(s0, 1001, 32) in
  let s2 = ints_set(s1, 1002, 58) in
  let s3 = ints_set(s2, 1003, 32) in
  let s4 = ints_set(s3, 1004, 114) in
  let s5 = ints_set(s4, 1005, 111) in
  let s6 = ints_set(s5, 1006, 111) in
  let s7 = ints_set(s6, 1007, 116) in
  let s8 = ints_set(s7, 1008, 32) in
  let s9 = ints_set(s8, 1009, 58) in
  let s10 = ints_set(s9, 1010, 32) in
  let s11 = ints_set(s10, 1011, 76) in
  let s12 = ints_set(s11, 1012, 79) in
  let s13 = ints_set(s12, 1013, 67) in
  let s14 = ints_set(s13, 1014, 65) in
  let s15 = ints_set(s14, 1015, 76) in
  let s16 = ints_set(s15, 1016, 10) in
  let s17 = ints_set(s16, 1017, 45) in
  let s18 = ints_set(s17, 1018, 32) in
  let s19 = ints_set(s18, 1019, 58) in
  let s20 = ints_set(s19, 1020, 32) in
  let s21 = ints_set(s20, 1021, 65) in
  let s22 = ints_set(s21, 1022, 76) in
  let s23 = ints_set(s22, 1023, 76) in
  let s24 = ints_set(s23, 1024, 32) in
  let s25 = ints_set(s24, 1025, 58) in
  let s26 = ints_set(s25, 1026, 32) in
  let s27 = ints_set(s26, 1027, 65) in
  let s28 = ints_set(s27, 1028, 76) in
  let s29 = ints_set(s28, 1029, 76) in
  let s30 = ints_set(s29, 1030, 10) in
  let s31 = ints_set(s30, 1031, 43) in
  let s32 = ints_set(s31, 1032, 32) in
  let s33 = ints_set(s32, 1033, 58) in
  let s34 = ints_set(s33, 1034, 32) in
  let s35 = ints_set(s34, 1035, 114) in
  let s36 = ints_set(s35, 1036, 111) in
  let s37 = ints_set(s36, 1037, 111) in
  let s38 = ints_set(s37, 1038, 116) in
  let s39 = ints_set(s38, 1039, 32) in
  let s40 = ints_set(s39, 1040, 58) in
  let s41 = ints_set(s40, 1041, 32) in
  let s42 = ints_set(s41, 1042, 76) in
  let s43 = ints_set(s42, 1043, 79) in
  let s44 = ints_set(s43, 1044, 67) in
  let s45 = ints_set(s44, 1045, 65) in
  let s46 = ints_set(s45, 1046, 76) in
  let s47 = ints_set(s46, 1047, 10) in
  let sv = validate(s47, 48) in
  record_test(sv, 47, 0, 9);

fn main(in_s: ints) -> ints =
  let s1 = ints_set(in_s, 0, 1094927174) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 48) in
  let s5 = ints_set(s4, 5, 1094927174) in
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
