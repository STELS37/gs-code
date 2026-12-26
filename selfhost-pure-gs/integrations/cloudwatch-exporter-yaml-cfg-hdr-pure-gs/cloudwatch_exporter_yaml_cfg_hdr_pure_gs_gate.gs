// newrelic_exporter_yaml_cfg_hdr_pure_gs_gate.gs
// Grafana Alloy telemetry YAML config validator in pure GS zero-libc ELF64

fn is_ctrl_bad(c: int) -> int = ((c >= 0 && c <= 8) || (c >= 11 && c <= 12) || (c >= 14 && c <= 31) || c == 127) ? 1 : 0;
fn is_tab(c: int) -> int = (c == 9) ? 1 : 0;
fn is_lf(c: int) -> int = (c == 10) ? 1 : 0;
fn is_cr(c: int) -> int = (c == 13) ? 1 : 0;
fn is_space(c: int) -> int = (c == 32) ? 1 : 0;
fn is_hash(c: int) -> int = (c == 35) ? 1 : 0;
fn is_colon(c: int) -> int = (c == 58) ? 1 : 0;
fn is_key_char(c: int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;








fn classify_key(s: ints) -> int =
  let klen = ints_get(s, 17, 0) in
  ((klen == 6) && (ints_get(s, 200, 0) == 114) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 103) && (ints_get(s, 203, 0) == 105) && (ints_get(s, 204, 0) == 111) && (ints_get(s, 205, 0) == 110)) ? 1 :
  ((klen == 8) && (ints_get(s, 200, 0) == 114) && (ints_get(s, 201, 0) == 111) && (ints_get(s, 202, 0) == 108) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 95) && (ints_get(s, 205, 0) == 97) && (ints_get(s, 206, 0) == 114) && (ints_get(s, 207, 0) == 110)) ? 2 :
  ((klen == 9) && (ints_get(s, 200, 0) == 110) && (ints_get(s, 201, 0) == 97) && (ints_get(s, 202, 0) == 109) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 115) && (ints_get(s, 205, 0) == 112) && (ints_get(s, 206, 0) == 97) && (ints_get(s, 207, 0) == 99) && (ints_get(s, 208, 0) == 101)) ? 3 :
  ((klen == 7) && (ints_get(s, 200, 0) == 109) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 116) && (ints_get(s, 203, 0) == 114) && (ints_get(s, 204, 0) == 105) && (ints_get(s, 205, 0) == 99) && (ints_get(s, 206, 0) == 115)) ? 4 :
  ((klen == 14) && (ints_get(s, 200, 0) == 112) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 114) && (ints_get(s, 203, 0) == 105) && (ints_get(s, 204, 0) == 111) && (ints_get(s, 205, 0) == 100) && (ints_get(s, 206, 0) == 95) && (ints_get(s, 207, 0) == 115) && (ints_get(s, 208, 0) == 101) && (ints_get(s, 209, 0) == 99) && (ints_get(s, 210, 0) == 111) && (ints_get(s, 211, 0) == 110) && (ints_get(s, 212, 0) == 100) && (ints_get(s, 213, 0) == 115)) ? 5 :
  ((klen == 13) && (ints_get(s, 200, 0) == 100) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 108) && (ints_get(s, 203, 0) == 97) && (ints_get(s, 204, 0) == 121) && (ints_get(s, 205, 0) == 95) && (ints_get(s, 206, 0) == 115) && (ints_get(s, 207, 0) == 101) && (ints_get(s, 208, 0) == 99) && (ints_get(s, 209, 0) == 111) && (ints_get(s, 210, 0) == 110) && (ints_get(s, 211, 0) == 100) && (ints_get(s, 212, 0) == 115)) ? 6 :
  ((klen == 3) && (ints_get(s, 200, 0) == 116) && (ints_get(s, 201, 0) == 108) && (ints_get(s, 202, 0) == 115)) ? 7 :
  ((klen == 7) && (ints_get(s, 200, 0) == 116) && (ints_get(s, 201, 0) == 105) && (ints_get(s, 202, 0) == 109) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 111) && (ints_get(s, 205, 0) == 117) && (ints_get(s, 206, 0) == 116)) ? 8 :
  ((klen == 13) && (ints_get(s, 200, 0) == 115) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 110) && (ints_get(s, 203, 0) == 100) && (ints_get(s, 204, 0) == 105) && (ints_get(s, 205, 0) == 110) && (ints_get(s, 206, 0) == 103) && (ints_get(s, 207, 0) == 95) && (ints_get(s, 208, 0) == 113) && (ints_get(s, 209, 0) == 117) && (ints_get(s, 210, 0) == 101) && (ints_get(s, 211, 0) == 117) && (ints_get(s, 212, 0) == 101)) ? 9 :
  ((klen == 16) && (ints_get(s, 200, 0) == 114) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 116) && (ints_get(s, 203, 0) == 114) && (ints_get(s, 204, 0) == 121) && (ints_get(s, 205, 0) == 95) && (ints_get(s, 206, 0) == 111) && (ints_get(s, 207, 0) == 110) && (ints_get(s, 208, 0) == 95) && (ints_get(s, 209, 0) == 102) && (ints_get(s, 210, 0) == 97) && (ints_get(s, 211, 0) == 105) && (ints_get(s, 212, 0) == 108) && (ints_get(s, 213, 0) == 117) && (ints_get(s, 214, 0) == 114) && (ints_get(s, 215, 0) == 101)) ? 10 :
  ((klen == 8) && (ints_get(s, 200, 0) == 105) && (ints_get(s, 201, 0) == 110) && (ints_get(s, 202, 0) == 115) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 99) && (ints_get(s, 205, 0) == 117) && (ints_get(s, 206, 0) == 114) && (ints_get(s, 207, 0) == 101)) ? 11 :
  ((klen == 7) && (ints_get(s, 200, 0) == 104) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 97) && (ints_get(s, 203, 0) == 100) && (ints_get(s, 204, 0) == 101) && (ints_get(s, 205, 0) == 114) && (ints_get(s, 206, 0) == 115)) ? 12 :
  0;

fn flush_key_slot(s: ints) -> ints =
  let err0 = ints_get(s, 11, 0) in
  let pk = ints_get(s, 15, 0) in
  let slot = (pk >= 1 && pk <= 12) ? (19 + pk) : 19 in
  let already = (pk >= 1 && pk <= 12) ? ints_get(s, slot, 0) : 0 in
  let dup = (pk >= 1 && pk <= 12 && already != 0) ? 1 : 0 in
  let bad_pk = (pk == -1) ? 1 : 0 in
  let new_err = (err0 != 0) ? err0 : ((bad_pk != 0) ? 3 : ((dup != 0) ? 4 : 0)) in
  let new_seen = (pk >= 1 && pk <= 12 && err0 == 0 && dup == 0) ? 1 : already in
  let new_cnt = ints_get(s, 13, 0) + ((pk >= 1 && pk <= 12 && err0 == 0 && dup == 0) ? 1 : 0) in
  let s1 = ints_set(s, 11, new_err) in
  let s2 = ints_set(s1, slot, new_seen) in
  let s3 = ints_set(s2, 13, new_cnt) in
  ints_set(s3, 15, 0);

fn step_char(s: ints, i: int, p: int) -> ints =
  let c = ints_get(s, 300 + i, 0) in
  let st = ints_get(s, 10, 0) in
  let err0 = ints_get(s, 11, 0) in
  let klen = ints_get(s, 17, 0) in
  let lcnt = ints_get(s, 12, 0) in
  let bad_c = (is_ctrl_bad(c) != 0 || is_tab(c) != 0) ? 1 : 0 in
  let cr = is_cr(c) in
  let lf = is_lf(c) in
  let sp = is_space(c) in
  let hs = is_hash(c) in
  let col = is_colon(c) in
  let kc = is_key_char(c) in
  let err_bad = (err0 != 0) ? err0 : ((bad_c != 0) ? 1 : 0) in
  let write_k = (err_bad == 0 && ((st == 0 && kc != 0) || (st == 1 && kc != 0 && klen < 60))) ? 1 : 0 in
  let kpos = (st == 0) ? 200 : ((klen < 60) ? (200 + klen) : 259) in
  let old_kv = ints_get(s, kpos, 0) in
  let new_kv = (write_k != 0) ? c : old_kv in
  let new_klen = (err_bad != 0) ? klen : ((st == 0 && kc != 0) ? 1 : ((st == 1 && kc != 0) ? (klen + 1) : ((st == 1 && col != 0) ? 0 : klen))) in
  let key_overflow = (err_bad == 0 && st == 1 && kc != 0 && klen >= 60) ? 1 : 0 in
  let do_col = (err_bad == 0 && st == 1 && col != 0) ? 1 : 0 in
  let kid = (do_col != 0) ? classify_key(s) : 0 in
  let pk_val = (do_col != 0) ? ((kid != 0) ? kid : -1) : 0 in
  let bad_trans = (err_bad == 0 && ((st == 0 && lf == 0 && cr == 0 && hs == 0 && sp == 0 && kc == 0) || (st == 1 && kc == 0 && col == 0))) ? 1 : 0 in
  let new_st = (err_bad != 0) ? st :
    ((st == 0) ? ((lf != 0) ? 0 : ((cr != 0) ? 0 : ((hs != 0) ? 4 : ((sp != 0) ? 5 : ((kc != 0) ? 1 : 0))))) :
    ((st == 1) ? ((kc != 0) ? 1 : ((col != 0) ? 2 : 1)) :
    ((st == 2) ? ((lf != 0) ? 0 : ((cr != 0) ? 2 : ((sp != 0) ? 2 : ((hs != 0) ? 4 : 3)))) :
    ((st == 3) ? ((lf != 0) ? 0 : 3) :
    ((st == 4) ? ((lf != 0) ? 0 : 4) :
    ((lf != 0) ? 0 : 5)))))) in
  let new_lcnt = lcnt + ((err_bad == 0 && lf != 0) ? 1 : 0) in
  let new_err = (err_bad != 0) ? err_bad : ((key_overflow != 0) ? 5 : ((bad_trans != 0) ? 2 : 0)) in
  let s1 = ints_set(s, kpos, new_kv) in
  let s2 = ints_set(s1, 10, new_st) in
  let s3 = ints_set(s2, 11, new_err) in
  let s4 = ints_set(s3, 12, new_lcnt) in
  let s5 = ints_set(s4, 15, pk_val) in
  let s6 = ints_set(s5, 17, new_klen) in
  flush_key_slot(s6);

fn reset_state(s: ints) -> ints =
  let s0 = ints_set(s, 10, 0) in
  let s1 = ints_set(s0, 11, 0) in
  let s2 = ints_set(s1, 12, 0) in
  let s3 = ints_set(s2, 13, 0) in
  let s4 = ints_set(s3, 14, 0) in
  let s5 = ints_set(s4, 15, 0) in
  let s6 = ints_set(s5, 16, 0) in
  let s7 = ints_set(s6, 17, 0) in
  let z20 = ints_set(s7, 20, 0) in
  let z21 = ints_set(z20, 21, 0) in
  let z22 = ints_set(z21, 22, 0) in
  let z23 = ints_set(z22, 23, 0) in
  let z24 = ints_set(z23, 24, 0) in
  let z25 = ints_set(z24, 25, 0) in
  let z26 = ints_set(z25, 26, 0) in
  let z27 = ints_set(z26, 27, 0) in
  let z28 = ints_set(z27, 28, 0) in
  let z29 = ints_set(z28, 29, 0) in
  let z30 = ints_set(ints_set(z29, 30, 0), 31, 0) in
  z30;

fn validate_buf(s: ints, n: int) -> ints =
  let s1 = reset_state(s) in
  let s2 = iterate(step_char, n, s1, 0) in
  let st = ints_get(s2, 10, 0) in
  let err0 = ints_get(s2, 11, 0) in
  let err_eof = (err0 != 0) ? err0 : ((st == 1) ? 6 : 0) in
  ints_set(s2, 11, err_eof);

fn record_vec(s: ints, vid: int, n: int, want_ok: int) -> ints =
  let s1 = validate_buf(s, n) in
  let err = ints_get(s1, 11, 0) in
  let got_ok = (err == 0) ? 1 : 0 in
  let pass = (got_ok == want_ok) ? 1 : 0 in
  let s2 = ints_set(s1, 40 + vid, pass) in
  let tot = ints_get(s2, 1, 0) + 1 in
  let fail = ints_get(s2, 2, 0) + ((pass == 0) ? 1 : 0) in
  let passed = ints_get(s2, 3, 0) + pass in
  let s3 = ints_set(s2, 1, tot) in
  let s4 = ints_set(s3, 2, fail) in
  ints_set(s4, 3, passed);

fn vec_0(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 104) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 116) in
  let s_12 = ints_set(s_11, 311, 112) in
  let s_13 = ints_set(s_12, 312, 115) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 47) in
  let s_16 = ints_set(s_15, 315, 47) in
  let s_17 = ints_set(s_16, 316, 101) in
  let s_18 = ints_set(s_17, 317, 120) in
  let s_19 = ints_set(s_18, 318, 97) in
  let s_20 = ints_set(s_19, 319, 109) in
  let s_21 = ints_set(s_20, 320, 112) in
  let s_22 = ints_set(s_21, 321, 108) in
  let s_23 = ints_set(s_22, 322, 101) in
  let s_24 = ints_set(s_23, 323, 46) in
  let s_25 = ints_set(s_24, 324, 99) in
  let s_26 = ints_set(s_25, 325, 111) in
  let s_27 = ints_set(s_26, 326, 109) in
  let s_28 = ints_set(s_27, 327, 10) in
  record_vec(s_28, 0, 28, 1);

fn vec_1(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 104) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 116) in
  let s_12 = ints_set(s_11, 311, 112) in
  let s_13 = ints_set(s_12, 312, 115) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 47) in
  let s_16 = ints_set(s_15, 315, 47) in
  let s_17 = ints_set(s_16, 316, 101) in
  let s_18 = ints_set(s_17, 317, 120) in
  let s_19 = ints_set(s_18, 318, 97) in
  let s_20 = ints_set(s_19, 319, 109) in
  let s_21 = ints_set(s_20, 320, 112) in
  let s_22 = ints_set(s_21, 321, 108) in
  let s_23 = ints_set(s_22, 322, 101) in
  let s_24 = ints_set(s_23, 323, 46) in
  let s_25 = ints_set(s_24, 324, 99) in
  let s_26 = ints_set(s_25, 325, 111) in
  let s_27 = ints_set(s_26, 326, 109) in
  let s_28 = ints_set(s_27, 327, 13) in
  let s_29 = ints_set(s_28, 328, 10) in
  record_vec(s_29, 1, 29, 1);

fn vec_2(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 35) in
  let s_2 = ints_set(s_1, 301, 32) in
  let s_3 = ints_set(s_2, 302, 99) in
  let s_4 = ints_set(s_3, 303, 111) in
  let s_5 = ints_set(s_4, 304, 109) in
  let s_6 = ints_set(s_5, 305, 109) in
  let s_7 = ints_set(s_6, 306, 101) in
  let s_8 = ints_set(s_7, 307, 110) in
  let s_9 = ints_set(s_8, 308, 116) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 101) in
  let s_13 = ints_set(s_12, 312, 103) in
  let s_14 = ints_set(s_13, 313, 105) in
  let s_15 = ints_set(s_14, 314, 111) in
  let s_16 = ints_set(s_15, 315, 110) in
  let s_17 = ints_set(s_16, 316, 58) in
  let s_18 = ints_set(s_17, 317, 32) in
  let s_19 = ints_set(s_18, 318, 104) in
  let s_20 = ints_set(s_19, 319, 116) in
  let s_21 = ints_set(s_20, 320, 116) in
  let s_22 = ints_set(s_21, 321, 112) in
  let s_23 = ints_set(s_22, 322, 115) in
  let s_24 = ints_set(s_23, 323, 58) in
  let s_25 = ints_set(s_24, 324, 47) in
  let s_26 = ints_set(s_25, 325, 47) in
  let s_27 = ints_set(s_26, 326, 101) in
  let s_28 = ints_set(s_27, 327, 120) in
  let s_29 = ints_set(s_28, 328, 97) in
  let s_30 = ints_set(s_29, 329, 109) in
  let s_31 = ints_set(s_30, 330, 112) in
  let s_32 = ints_set(s_31, 331, 108) in
  let s_33 = ints_set(s_32, 332, 101) in
  let s_34 = ints_set(s_33, 333, 46) in
  let s_35 = ints_set(s_34, 334, 99) in
  let s_36 = ints_set(s_35, 335, 111) in
  let s_37 = ints_set(s_36, 336, 109) in
  let s_38 = ints_set(s_37, 337, 10) in
  record_vec(s_38, 2, 38, 1);

fn vec_3(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 32) in
  let s_2 = ints_set(s_1, 301, 32) in
  let s_3 = ints_set(s_2, 302, 35) in
  let s_4 = ints_set(s_3, 303, 32) in
  let s_5 = ints_set(s_4, 304, 105) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 100) in
  let s_8 = ints_set(s_7, 307, 101) in
  let s_9 = ints_set(s_8, 308, 110) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 101) in
  let s_12 = ints_set(s_11, 311, 100) in
  let s_13 = ints_set(s_12, 312, 32) in
  let s_14 = ints_set(s_13, 313, 99) in
  let s_15 = ints_set(s_14, 314, 111) in
  let s_16 = ints_set(s_15, 315, 109) in
  let s_17 = ints_set(s_16, 316, 109) in
  let s_18 = ints_set(s_17, 317, 101) in
  let s_19 = ints_set(s_18, 318, 110) in
  let s_20 = ints_set(s_19, 319, 116) in
  let s_21 = ints_set(s_20, 320, 10) in
  let s_22 = ints_set(s_21, 321, 114) in
  let s_23 = ints_set(s_22, 322, 111) in
  let s_24 = ints_set(s_23, 323, 108) in
  let s_25 = ints_set(s_24, 324, 101) in
  let s_26 = ints_set(s_25, 325, 95) in
  let s_27 = ints_set(s_26, 326, 97) in
  let s_28 = ints_set(s_27, 327, 114) in
  let s_29 = ints_set(s_28, 328, 110) in
  let s_30 = ints_set(s_29, 329, 58) in
  let s_31 = ints_set(s_30, 330, 32) in
  let s_32 = ints_set(s_31, 331, 118) in
  let s_33 = ints_set(s_32, 332, 97) in
  let s_34 = ints_set(s_33, 333, 108) in
  let s_35 = ints_set(s_34, 334, 49) in
  let s_36 = ints_set(s_35, 335, 10) in
  record_vec(s_36, 3, 36, 1);

fn vec_4(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 104) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 116) in
  let s_12 = ints_set(s_11, 311, 112) in
  let s_13 = ints_set(s_12, 312, 115) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 47) in
  let s_16 = ints_set(s_15, 315, 47) in
  let s_17 = ints_set(s_16, 316, 97) in
  let s_18 = ints_set(s_17, 317, 46) in
  let s_19 = ints_set(s_18, 318, 101) in
  let s_20 = ints_set(s_19, 319, 120) in
  let s_21 = ints_set(s_20, 320, 97) in
  let s_22 = ints_set(s_21, 321, 109) in
  let s_23 = ints_set(s_22, 322, 112) in
  let s_24 = ints_set(s_23, 323, 108) in
  let s_25 = ints_set(s_24, 324, 101) in
  let s_26 = ints_set(s_25, 325, 10) in
  let s_27 = ints_set(s_26, 326, 114) in
  let s_28 = ints_set(s_27, 327, 111) in
  let s_29 = ints_set(s_28, 328, 108) in
  let s_30 = ints_set(s_29, 329, 101) in
  let s_31 = ints_set(s_30, 330, 95) in
  let s_32 = ints_set(s_31, 331, 97) in
  let s_33 = ints_set(s_32, 332, 114) in
  let s_34 = ints_set(s_33, 333, 110) in
  let s_35 = ints_set(s_34, 334, 58) in
  let s_36 = ints_set(s_35, 335, 32) in
  let s_37 = ints_set(s_36, 336, 118) in
  let s_38 = ints_set(s_37, 337, 49) in
  let s_39 = ints_set(s_38, 338, 10) in
  record_vec(s_39, 4, 39, 1);

fn vec_5(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 104) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 116) in
  let s_12 = ints_set(s_11, 311, 112) in
  let s_13 = ints_set(s_12, 312, 115) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 47) in
  let s_16 = ints_set(s_15, 315, 47) in
  let s_17 = ints_set(s_16, 316, 97) in
  let s_18 = ints_set(s_17, 317, 46) in
  let s_19 = ints_set(s_18, 318, 101) in
  let s_20 = ints_set(s_19, 319, 120) in
  let s_21 = ints_set(s_20, 320, 97) in
  let s_22 = ints_set(s_21, 321, 109) in
  let s_23 = ints_set(s_22, 322, 112) in
  let s_24 = ints_set(s_23, 323, 108) in
  let s_25 = ints_set(s_24, 324, 101) in
  let s_26 = ints_set(s_25, 325, 13) in
  let s_27 = ints_set(s_26, 326, 10) in
  let s_28 = ints_set(s_27, 327, 110) in
  let s_29 = ints_set(s_28, 328, 97) in
  let s_30 = ints_set(s_29, 329, 109) in
  let s_31 = ints_set(s_30, 330, 101) in
  let s_32 = ints_set(s_31, 331, 115) in
  let s_33 = ints_set(s_32, 332, 112) in
  let s_34 = ints_set(s_33, 333, 97) in
  let s_35 = ints_set(s_34, 334, 99) in
  let s_36 = ints_set(s_35, 335, 101) in
  let s_37 = ints_set(s_36, 336, 58) in
  let s_38 = ints_set(s_37, 337, 32) in
  let s_39 = ints_set(s_38, 338, 118) in
  let s_40 = ints_set(s_39, 339, 50) in
  let s_41 = ints_set(s_40, 340, 13) in
  let s_42 = ints_set(s_41, 341, 10) in
  record_vec(s_42, 5, 42, 1);

fn vec_6(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 109) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 116) in
  let s_4 = ints_set(s_3, 303, 114) in
  let s_5 = ints_set(s_4, 304, 105) in
  let s_6 = ints_set(s_5, 305, 99) in
  let s_7 = ints_set(s_6, 306, 115) in
  let s_8 = ints_set(s_7, 307, 58) in
  let s_9 = ints_set(s_8, 308, 32) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 117) in
  let s_13 = ints_set(s_12, 312, 101) in
  let s_14 = ints_set(s_13, 313, 10) in
  let s_15 = ints_set(s_14, 314, 112) in
  let s_16 = ints_set(s_15, 315, 101) in
  let s_17 = ints_set(s_16, 316, 114) in
  let s_18 = ints_set(s_17, 317, 105) in
  let s_19 = ints_set(s_18, 318, 111) in
  let s_20 = ints_set(s_19, 319, 100) in
  let s_21 = ints_set(s_20, 320, 95) in
  let s_22 = ints_set(s_21, 321, 115) in
  let s_23 = ints_set(s_22, 322, 101) in
  let s_24 = ints_set(s_23, 323, 99) in
  let s_25 = ints_set(s_24, 324, 111) in
  let s_26 = ints_set(s_25, 325, 110) in
  let s_27 = ints_set(s_26, 326, 100) in
  let s_28 = ints_set(s_27, 327, 115) in
  let s_29 = ints_set(s_28, 328, 58) in
  let s_30 = ints_set(s_29, 329, 32) in
  let s_31 = ints_set(s_30, 330, 51) in
  let s_32 = ints_set(s_31, 331, 48) in
  let s_33 = ints_set(s_32, 332, 115) in
  let s_34 = ints_set(s_33, 333, 10) in
  record_vec(s_34, 6, 34, 1);

fn vec_7(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 100) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 108) in
  let s_4 = ints_set(s_3, 303, 97) in
  let s_5 = ints_set(s_4, 304, 121) in
  let s_6 = ints_set(s_5, 305, 95) in
  let s_7 = ints_set(s_6, 306, 115) in
  let s_8 = ints_set(s_7, 307, 101) in
  let s_9 = ints_set(s_8, 308, 99) in
  let s_10 = ints_set(s_9, 309, 111) in
  let s_11 = ints_set(s_10, 310, 110) in
  let s_12 = ints_set(s_11, 311, 100) in
  let s_13 = ints_set(s_12, 312, 115) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 32) in
  let s_16 = ints_set(s_15, 315, 101) in
  let s_17 = ints_set(s_16, 316, 110) in
  let s_18 = ints_set(s_17, 317, 97) in
  let s_19 = ints_set(s_18, 318, 98) in
  let s_20 = ints_set(s_19, 319, 108) in
  let s_21 = ints_set(s_20, 320, 101) in
  let s_22 = ints_set(s_21, 321, 100) in
  let s_23 = ints_set(s_22, 322, 10) in
  let s_24 = ints_set(s_23, 323, 116) in
  let s_25 = ints_set(s_24, 324, 108) in
  let s_26 = ints_set(s_25, 325, 115) in
  let s_27 = ints_set(s_26, 326, 58) in
  let s_28 = ints_set(s_27, 327, 32) in
  let s_29 = ints_set(s_28, 328, 53) in
  let s_30 = ints_set(s_29, 329, 115) in
  let s_31 = ints_set(s_30, 330, 10) in
  record_vec(s_31, 7, 31, 1);

fn vec_8(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 116) in
  let s_2 = ints_set(s_1, 301, 105) in
  let s_3 = ints_set(s_2, 302, 109) in
  let s_4 = ints_set(s_3, 303, 101) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 117) in
  let s_7 = ints_set(s_6, 306, 116) in
  let s_8 = ints_set(s_7, 307, 58) in
  let s_9 = ints_set(s_8, 308, 32) in
  let s_10 = ints_set(s_9, 309, 102) in
  let s_11 = ints_set(s_10, 310, 97) in
  let s_12 = ints_set(s_11, 311, 108) in
  let s_13 = ints_set(s_12, 312, 115) in
  let s_14 = ints_set(s_13, 313, 101) in
  let s_15 = ints_set(s_14, 314, 10) in
  let s_16 = ints_set(s_15, 315, 115) in
  let s_17 = ints_set(s_16, 316, 101) in
  let s_18 = ints_set(s_17, 317, 110) in
  let s_19 = ints_set(s_18, 318, 100) in
  let s_20 = ints_set(s_19, 319, 105) in
  let s_21 = ints_set(s_20, 320, 110) in
  let s_22 = ints_set(s_21, 321, 103) in
  let s_23 = ints_set(s_22, 322, 95) in
  let s_24 = ints_set(s_23, 323, 113) in
  let s_25 = ints_set(s_24, 324, 117) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 117) in
  let s_28 = ints_set(s_27, 327, 101) in
  let s_29 = ints_set(s_28, 328, 58) in
  let s_30 = ints_set(s_29, 329, 32) in
  let s_31 = ints_set(s_30, 330, 47) in
  let s_32 = ints_set(s_31, 331, 101) in
  let s_33 = ints_set(s_32, 332, 116) in
  let s_34 = ints_set(s_33, 333, 99) in
  let s_35 = ints_set(s_34, 334, 47) in
  let s_36 = ints_set(s_35, 335, 99) in
  let s_37 = ints_set(s_36, 336, 97) in
  let s_38 = ints_set(s_37, 337, 46) in
  let s_39 = ints_set(s_38, 338, 112) in
  let s_40 = ints_set(s_39, 339, 101) in
  let s_41 = ints_set(s_40, 340, 109) in
  let s_42 = ints_set(s_41, 341, 10) in
  record_vec(s_42, 8, 42, 1);

fn vec_9(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 116) in
  let s_4 = ints_set(s_3, 303, 114) in
  let s_5 = ints_set(s_4, 304, 121) in
  let s_6 = ints_set(s_5, 305, 95) in
  let s_7 = ints_set(s_6, 306, 111) in
  let s_8 = ints_set(s_7, 307, 110) in
  let s_9 = ints_set(s_8, 308, 95) in
  let s_10 = ints_set(s_9, 309, 102) in
  let s_11 = ints_set(s_10, 310, 97) in
  let s_12 = ints_set(s_11, 311, 105) in
  let s_13 = ints_set(s_12, 312, 108) in
  let s_14 = ints_set(s_13, 313, 117) in
  let s_15 = ints_set(s_14, 314, 114) in
  let s_16 = ints_set(s_15, 315, 101) in
  let s_17 = ints_set(s_16, 316, 58) in
  let s_18 = ints_set(s_17, 317, 32) in
  let s_19 = ints_set(s_18, 318, 47) in
  let s_20 = ints_set(s_19, 319, 101) in
  let s_21 = ints_set(s_20, 320, 116) in
  let s_22 = ints_set(s_21, 321, 99) in
  let s_23 = ints_set(s_22, 322, 47) in
  let s_24 = ints_set(s_23, 323, 99) in
  let s_25 = ints_set(s_24, 324, 101) in
  let s_26 = ints_set(s_25, 325, 114) in
  let s_27 = ints_set(s_26, 326, 116) in
  let s_28 = ints_set(s_27, 327, 46) in
  let s_29 = ints_set(s_28, 328, 112) in
  let s_30 = ints_set(s_29, 329, 101) in
  let s_31 = ints_set(s_30, 330, 109) in
  let s_32 = ints_set(s_31, 331, 10) in
  let s_33 = ints_set(s_32, 332, 105) in
  let s_34 = ints_set(s_33, 333, 110) in
  let s_35 = ints_set(s_34, 334, 115) in
  let s_36 = ints_set(s_35, 335, 101) in
  let s_37 = ints_set(s_36, 336, 99) in
  let s_38 = ints_set(s_37, 337, 117) in
  let s_39 = ints_set(s_38, 338, 114) in
  let s_40 = ints_set(s_39, 339, 101) in
  let s_41 = ints_set(s_40, 340, 58) in
  let s_42 = ints_set(s_41, 341, 32) in
  let s_43 = ints_set(s_42, 342, 47) in
  let s_44 = ints_set(s_43, 343, 101) in
  let s_45 = ints_set(s_44, 344, 116) in
  let s_46 = ints_set(s_45, 345, 99) in
  let s_47 = ints_set(s_46, 346, 47) in
  let s_48 = ints_set(s_47, 347, 107) in
  let s_49 = ints_set(s_48, 348, 101) in
  let s_50 = ints_set(s_49, 349, 121) in
  let s_51 = ints_set(s_50, 350, 46) in
  let s_52 = ints_set(s_51, 351, 112) in
  let s_53 = ints_set(s_52, 352, 101) in
  let s_54 = ints_set(s_53, 353, 109) in
  let s_55 = ints_set(s_54, 354, 10) in
  record_vec(s_55, 9, 55, 1);

fn vec_10(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 104) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 97) in
  let s_4 = ints_set(s_3, 303, 100) in
  let s_5 = ints_set(s_4, 304, 101) in
  let s_6 = ints_set(s_5, 305, 114) in
  let s_7 = ints_set(s_6, 306, 115) in
  let s_8 = ints_set(s_7, 307, 58) in
  let s_9 = ints_set(s_8, 308, 32) in
  let s_10 = ints_set(s_9, 309, 103) in
  let s_11 = ints_set(s_10, 310, 122) in
  let s_12 = ints_set(s_11, 311, 105) in
  let s_13 = ints_set(s_12, 312, 112) in
  let s_14 = ints_set(s_13, 313, 10) in
  record_vec(s_14, 10, 14, 1);

fn vec_11(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 111) in
  let s_13 = ints_set(s_12, 312, 108) in
  let s_14 = ints_set(s_13, 313, 101) in
  let s_15 = ints_set(s_14, 314, 95) in
  let s_16 = ints_set(s_15, 315, 97) in
  let s_17 = ints_set(s_16, 316, 114) in
  let s_18 = ints_set(s_17, 317, 110) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 10) in
  let s_23 = ints_set(s_22, 322, 110) in
  let s_24 = ints_set(s_23, 323, 97) in
  let s_25 = ints_set(s_24, 324, 109) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 115) in
  let s_28 = ints_set(s_27, 327, 112) in
  let s_29 = ints_set(s_28, 328, 97) in
  let s_30 = ints_set(s_29, 329, 99) in
  let s_31 = ints_set(s_30, 330, 101) in
  let s_32 = ints_set(s_31, 331, 58) in
  let s_33 = ints_set(s_32, 332, 32) in
  let s_34 = ints_set(s_33, 333, 99) in
  let s_35 = ints_set(s_34, 334, 10) in
  record_vec(s_35, 11, 35, 1);

fn vec_12(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 111) in
  let s_13 = ints_set(s_12, 312, 108) in
  let s_14 = ints_set(s_13, 313, 101) in
  let s_15 = ints_set(s_14, 314, 95) in
  let s_16 = ints_set(s_15, 315, 97) in
  let s_17 = ints_set(s_16, 316, 114) in
  let s_18 = ints_set(s_17, 317, 110) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 10) in
  let s_23 = ints_set(s_22, 322, 110) in
  let s_24 = ints_set(s_23, 323, 97) in
  let s_25 = ints_set(s_24, 324, 109) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 115) in
  let s_28 = ints_set(s_27, 327, 112) in
  let s_29 = ints_set(s_28, 328, 97) in
  let s_30 = ints_set(s_29, 329, 99) in
  let s_31 = ints_set(s_30, 330, 101) in
  let s_32 = ints_set(s_31, 331, 58) in
  let s_33 = ints_set(s_32, 332, 32) in
  let s_34 = ints_set(s_33, 333, 99) in
  let s_35 = ints_set(s_34, 334, 10) in
  let s_36 = ints_set(s_35, 335, 109) in
  let s_37 = ints_set(s_36, 336, 101) in
  let s_38 = ints_set(s_37, 337, 116) in
  let s_39 = ints_set(s_38, 338, 114) in
  let s_40 = ints_set(s_39, 339, 105) in
  let s_41 = ints_set(s_40, 340, 99) in
  let s_42 = ints_set(s_41, 341, 115) in
  let s_43 = ints_set(s_42, 342, 58) in
  let s_44 = ints_set(s_43, 343, 32) in
  let s_45 = ints_set(s_44, 344, 100) in
  let s_46 = ints_set(s_45, 345, 10) in
  record_vec(s_46, 12, 46, 1);

fn vec_13(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 112) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 114) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 100) in
  let s_7 = ints_set(s_6, 306, 95) in
  let s_8 = ints_set(s_7, 307, 115) in
  let s_9 = ints_set(s_8, 308, 101) in
  let s_10 = ints_set(s_9, 309, 99) in
  let s_11 = ints_set(s_10, 310, 111) in
  let s_12 = ints_set(s_11, 311, 110) in
  let s_13 = ints_set(s_12, 312, 100) in
  let s_14 = ints_set(s_13, 313, 115) in
  let s_15 = ints_set(s_14, 314, 58) in
  let s_16 = ints_set(s_15, 315, 32) in
  let s_17 = ints_set(s_16, 316, 101) in
  let s_18 = ints_set(s_17, 317, 10) in
  let s_19 = ints_set(s_18, 318, 100) in
  let s_20 = ints_set(s_19, 319, 101) in
  let s_21 = ints_set(s_20, 320, 108) in
  let s_22 = ints_set(s_21, 321, 97) in
  let s_23 = ints_set(s_22, 322, 121) in
  let s_24 = ints_set(s_23, 323, 95) in
  let s_25 = ints_set(s_24, 324, 115) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 99) in
  let s_28 = ints_set(s_27, 327, 111) in
  let s_29 = ints_set(s_28, 328, 110) in
  let s_30 = ints_set(s_29, 329, 100) in
  let s_31 = ints_set(s_30, 330, 115) in
  let s_32 = ints_set(s_31, 331, 58) in
  let s_33 = ints_set(s_32, 332, 32) in
  let s_34 = ints_set(s_33, 333, 102) in
  let s_35 = ints_set(s_34, 334, 10) in
  let s_36 = ints_set(s_35, 335, 116) in
  let s_37 = ints_set(s_36, 336, 108) in
  let s_38 = ints_set(s_37, 337, 115) in
  let s_39 = ints_set(s_38, 338, 58) in
  let s_40 = ints_set(s_39, 339, 32) in
  let s_41 = ints_set(s_40, 340, 103) in
  let s_42 = ints_set(s_41, 341, 10) in
  let s_43 = ints_set(s_42, 342, 116) in
  let s_44 = ints_set(s_43, 343, 105) in
  let s_45 = ints_set(s_44, 344, 109) in
  let s_46 = ints_set(s_45, 345, 101) in
  let s_47 = ints_set(s_46, 346, 111) in
  let s_48 = ints_set(s_47, 347, 117) in
  let s_49 = ints_set(s_48, 348, 116) in
  let s_50 = ints_set(s_49, 349, 58) in
  let s_51 = ints_set(s_50, 350, 32) in
  let s_52 = ints_set(s_51, 351, 104) in
  let s_53 = ints_set(s_52, 352, 10) in
  record_vec(s_53, 13, 53, 1);

fn vec_14(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 115) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 110) in
  let s_4 = ints_set(s_3, 303, 100) in
  let s_5 = ints_set(s_4, 304, 105) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 103) in
  let s_8 = ints_set(s_7, 307, 95) in
  let s_9 = ints_set(s_8, 308, 113) in
  let s_10 = ints_set(s_9, 309, 117) in
  let s_11 = ints_set(s_10, 310, 101) in
  let s_12 = ints_set(s_11, 311, 117) in
  let s_13 = ints_set(s_12, 312, 101) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 32) in
  let s_16 = ints_set(s_15, 315, 105) in
  let s_17 = ints_set(s_16, 316, 10) in
  let s_18 = ints_set(s_17, 317, 114) in
  let s_19 = ints_set(s_18, 318, 101) in
  let s_20 = ints_set(s_19, 319, 116) in
  let s_21 = ints_set(s_20, 320, 114) in
  let s_22 = ints_set(s_21, 321, 121) in
  let s_23 = ints_set(s_22, 322, 95) in
  let s_24 = ints_set(s_23, 323, 111) in
  let s_25 = ints_set(s_24, 324, 110) in
  let s_26 = ints_set(s_25, 325, 95) in
  let s_27 = ints_set(s_26, 326, 102) in
  let s_28 = ints_set(s_27, 327, 97) in
  let s_29 = ints_set(s_28, 328, 105) in
  let s_30 = ints_set(s_29, 329, 108) in
  let s_31 = ints_set(s_30, 330, 117) in
  let s_32 = ints_set(s_31, 331, 114) in
  let s_33 = ints_set(s_32, 332, 101) in
  let s_34 = ints_set(s_33, 333, 58) in
  let s_35 = ints_set(s_34, 334, 32) in
  let s_36 = ints_set(s_35, 335, 106) in
  let s_37 = ints_set(s_36, 336, 10) in
  let s_38 = ints_set(s_37, 337, 105) in
  let s_39 = ints_set(s_38, 338, 110) in
  let s_40 = ints_set(s_39, 339, 115) in
  let s_41 = ints_set(s_40, 340, 101) in
  let s_42 = ints_set(s_41, 341, 99) in
  let s_43 = ints_set(s_42, 342, 117) in
  let s_44 = ints_set(s_43, 343, 114) in
  let s_45 = ints_set(s_44, 344, 101) in
  let s_46 = ints_set(s_45, 345, 58) in
  let s_47 = ints_set(s_46, 346, 32) in
  let s_48 = ints_set(s_47, 347, 107) in
  let s_49 = ints_set(s_48, 348, 10) in
  let s_50 = ints_set(s_49, 349, 104) in
  let s_51 = ints_set(s_50, 350, 101) in
  let s_52 = ints_set(s_51, 351, 97) in
  let s_53 = ints_set(s_52, 352, 100) in
  let s_54 = ints_set(s_53, 353, 101) in
  let s_55 = ints_set(s_54, 354, 114) in
  let s_56 = ints_set(s_55, 355, 115) in
  let s_57 = ints_set(s_56, 356, 58) in
  let s_58 = ints_set(s_57, 357, 32) in
  let s_59 = ints_set(s_58, 358, 108) in
  let s_60 = ints_set(s_59, 359, 10) in
  record_vec(s_60, 14, 60, 1);

fn vec_15(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 104) in
  let s_10 = ints_set(s_9, 309, 116) in
  let s_11 = ints_set(s_10, 310, 116) in
  let s_12 = ints_set(s_11, 311, 112) in
  let s_13 = ints_set(s_12, 312, 58) in
  let s_14 = ints_set(s_13, 313, 47) in
  let s_15 = ints_set(s_14, 314, 47) in
  let s_16 = ints_set(s_15, 315, 49) in
  let s_17 = ints_set(s_16, 316, 50) in
  let s_18 = ints_set(s_17, 317, 55) in
  let s_19 = ints_set(s_18, 318, 46) in
  let s_20 = ints_set(s_19, 319, 48) in
  let s_21 = ints_set(s_20, 320, 46) in
  let s_22 = ints_set(s_21, 321, 48) in
  let s_23 = ints_set(s_22, 322, 46) in
  let s_24 = ints_set(s_23, 323, 49) in
  let s_25 = ints_set(s_24, 324, 58) in
  let s_26 = ints_set(s_25, 325, 52) in
  let s_27 = ints_set(s_26, 326, 51) in
  let s_28 = ints_set(s_27, 327, 49) in
  let s_29 = ints_set(s_28, 328, 56) in
  let s_30 = ints_set(s_29, 329, 10) in
  record_vec(s_30, 15, 30, 1);

fn vec_16(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 118) in
  let s_10 = ints_set(s_9, 309, 97) in
  let s_11 = ints_set(s_10, 310, 108) in
  let s_12 = ints_set(s_11, 311, 117) in
  let s_13 = ints_set(s_12, 312, 101) in
  let s_14 = ints_set(s_13, 313, 58) in
  let s_15 = ints_set(s_14, 314, 119) in
  let s_16 = ints_set(s_15, 315, 105) in
  let s_17 = ints_set(s_16, 316, 116) in
  let s_18 = ints_set(s_17, 317, 104) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 99) in
  let s_21 = ints_set(s_20, 320, 111) in
  let s_22 = ints_set(s_21, 321, 108) in
  let s_23 = ints_set(s_22, 322, 111) in
  let s_24 = ints_set(s_23, 323, 110) in
  let s_25 = ints_set(s_24, 324, 115) in
  let s_26 = ints_set(s_25, 325, 10) in
  record_vec(s_26, 16, 26, 1);

fn vec_17(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 118) in
  let s_10 = ints_set(s_9, 309, 97) in
  let s_11 = ints_set(s_10, 310, 108) in
  let s_12 = ints_set(s_11, 311, 117) in
  let s_13 = ints_set(s_12, 312, 101) in
  let s_14 = ints_set(s_13, 313, 32) in
  let s_15 = ints_set(s_14, 314, 119) in
  let s_16 = ints_set(s_15, 315, 105) in
  let s_17 = ints_set(s_16, 316, 116) in
  let s_18 = ints_set(s_17, 317, 104) in
  let s_19 = ints_set(s_18, 318, 32) in
  let s_20 = ints_set(s_19, 319, 115) in
  let s_21 = ints_set(s_20, 320, 112) in
  let s_22 = ints_set(s_21, 321, 97) in
  let s_23 = ints_set(s_22, 322, 99) in
  let s_24 = ints_set(s_23, 323, 101) in
  let s_25 = ints_set(s_24, 324, 115) in
  let s_26 = ints_set(s_25, 325, 10) in
  record_vec(s_26, 17, 26, 1);

fn vec_18(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 35) in
  let s_10 = ints_set(s_9, 309, 110) in
  let s_11 = ints_set(s_10, 310, 111) in
  let s_12 = ints_set(s_11, 311, 116) in
  let s_13 = ints_set(s_12, 312, 45) in
  let s_14 = ints_set(s_13, 313, 97) in
  let s_15 = ints_set(s_14, 314, 45) in
  let s_16 = ints_set(s_15, 315, 99) in
  let s_17 = ints_set(s_16, 316, 111) in
  let s_18 = ints_set(s_17, 317, 109) in
  let s_19 = ints_set(s_18, 318, 109) in
  let s_20 = ints_set(s_19, 319, 101) in
  let s_21 = ints_set(s_20, 320, 110) in
  let s_22 = ints_set(s_21, 321, 116) in
  let s_23 = ints_set(s_22, 322, 10) in
  record_vec(s_23, 18, 23, 1);

fn vec_19(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 10) in
  let s_2 = ints_set(s_1, 301, 10) in
  let s_3 = ints_set(s_2, 302, 114) in
  let s_4 = ints_set(s_3, 303, 101) in
  let s_5 = ints_set(s_4, 304, 103) in
  let s_6 = ints_set(s_5, 305, 105) in
  let s_7 = ints_set(s_6, 306, 111) in
  let s_8 = ints_set(s_7, 307, 110) in
  let s_9 = ints_set(s_8, 308, 58) in
  let s_10 = ints_set(s_9, 309, 32) in
  let s_11 = ints_set(s_10, 310, 120) in
  let s_12 = ints_set(s_11, 311, 10) in
  let s_13 = ints_set(s_12, 312, 10) in
  record_vec(s_13, 19, 13, 1);

fn vec_20(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 32) in
  let s_2 = ints_set(s_1, 301, 32) in
  let s_3 = ints_set(s_2, 302, 114) in
  let s_4 = ints_set(s_3, 303, 101) in
  let s_5 = ints_set(s_4, 304, 103) in
  let s_6 = ints_set(s_5, 305, 105) in
  let s_7 = ints_set(s_6, 306, 111) in
  let s_8 = ints_set(s_7, 307, 110) in
  let s_9 = ints_set(s_8, 308, 58) in
  let s_10 = ints_set(s_9, 309, 32) in
  let s_11 = ints_set(s_10, 310, 108) in
  let s_12 = ints_set(s_11, 311, 101) in
  let s_13 = ints_set(s_12, 312, 97) in
  let s_14 = ints_set(s_13, 313, 100) in
  let s_15 = ints_set(s_14, 314, 105) in
  let s_16 = ints_set(s_15, 315, 110) in
  let s_17 = ints_set(s_16, 316, 103) in
  let s_18 = ints_set(s_17, 317, 95) in
  let s_19 = ints_set(s_18, 318, 115) in
  let s_20 = ints_set(s_19, 319, 112) in
  let s_21 = ints_set(s_20, 320, 97) in
  let s_22 = ints_set(s_21, 321, 99) in
  let s_23 = ints_set(s_22, 322, 101) in
  let s_24 = ints_set(s_23, 323, 95) in
  let s_25 = ints_set(s_24, 324, 107) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 121) in
  let s_28 = ints_set(s_27, 327, 10) in
  record_vec(s_28, 20, 28, 1);

fn vec_21(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 120) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 35) in
  let s_12 = ints_set(s_11, 311, 32) in
  let s_13 = ints_set(s_12, 312, 109) in
  let s_14 = ints_set(s_13, 313, 105) in
  let s_15 = ints_set(s_14, 314, 100) in
  let s_16 = ints_set(s_15, 315, 10) in
  let s_17 = ints_set(s_16, 316, 104) in
  let s_18 = ints_set(s_17, 317, 101) in
  let s_19 = ints_set(s_18, 318, 97) in
  let s_20 = ints_set(s_19, 319, 100) in
  let s_21 = ints_set(s_20, 320, 101) in
  let s_22 = ints_set(s_21, 321, 114) in
  let s_23 = ints_set(s_22, 322, 115) in
  let s_24 = ints_set(s_23, 323, 58) in
  let s_25 = ints_set(s_24, 324, 32) in
  let s_26 = ints_set(s_25, 325, 122) in
  let s_27 = ints_set(s_26, 326, 115) in
  let s_28 = ints_set(s_27, 327, 116) in
  let s_29 = ints_set(s_28, 328, 100) in
  let s_30 = ints_set(s_29, 329, 10) in
  record_vec(s_30, 21, 30, 1);

fn vec_22(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 111) in
  let s_13 = ints_set(s_12, 312, 108) in
  let s_14 = ints_set(s_13, 313, 101) in
  let s_15 = ints_set(s_14, 314, 95) in
  let s_16 = ints_set(s_15, 315, 97) in
  let s_17 = ints_set(s_16, 316, 114) in
  let s_18 = ints_set(s_17, 317, 110) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 10) in
  let s_23 = ints_set(s_22, 322, 110) in
  let s_24 = ints_set(s_23, 323, 97) in
  let s_25 = ints_set(s_24, 324, 109) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 115) in
  let s_28 = ints_set(s_27, 327, 112) in
  let s_29 = ints_set(s_28, 328, 97) in
  let s_30 = ints_set(s_29, 329, 99) in
  let s_31 = ints_set(s_30, 330, 101) in
  let s_32 = ints_set(s_31, 331, 58) in
  let s_33 = ints_set(s_32, 332, 32) in
  let s_34 = ints_set(s_33, 333, 99) in
  let s_35 = ints_set(s_34, 334, 10) in
  let s_36 = ints_set(s_35, 335, 109) in
  let s_37 = ints_set(s_36, 336, 101) in
  let s_38 = ints_set(s_37, 337, 116) in
  let s_39 = ints_set(s_38, 338, 114) in
  let s_40 = ints_set(s_39, 339, 105) in
  let s_41 = ints_set(s_40, 340, 99) in
  let s_42 = ints_set(s_41, 341, 115) in
  let s_43 = ints_set(s_42, 342, 58) in
  let s_44 = ints_set(s_43, 343, 32) in
  let s_45 = ints_set(s_44, 344, 100) in
  let s_46 = ints_set(s_45, 345, 10) in
  let s_47 = ints_set(s_46, 346, 112) in
  let s_48 = ints_set(s_47, 347, 101) in
  let s_49 = ints_set(s_48, 348, 114) in
  let s_50 = ints_set(s_49, 349, 105) in
  let s_51 = ints_set(s_50, 350, 111) in
  let s_52 = ints_set(s_51, 351, 100) in
  let s_53 = ints_set(s_52, 352, 95) in
  let s_54 = ints_set(s_53, 353, 115) in
  let s_55 = ints_set(s_54, 354, 101) in
  let s_56 = ints_set(s_55, 355, 99) in
  let s_57 = ints_set(s_56, 356, 111) in
  let s_58 = ints_set(s_57, 357, 110) in
  let s_59 = ints_set(s_58, 358, 100) in
  let s_60 = ints_set(s_59, 359, 115) in
  let s_61 = ints_set(s_60, 360, 58) in
  let s_62 = ints_set(s_61, 361, 32) in
  let s_63 = ints_set(s_62, 362, 101) in
  let s_64 = ints_set(s_63, 363, 10) in
  let s_65 = ints_set(s_64, 364, 100) in
  let s_66 = ints_set(s_65, 365, 101) in
  let s_67 = ints_set(s_66, 366, 108) in
  let s_68 = ints_set(s_67, 367, 97) in
  let s_69 = ints_set(s_68, 368, 121) in
  let s_70 = ints_set(s_69, 369, 95) in
  let s_71 = ints_set(s_70, 370, 115) in
  let s_72 = ints_set(s_71, 371, 101) in
  let s_73 = ints_set(s_72, 372, 99) in
  let s_74 = ints_set(s_73, 373, 111) in
  let s_75 = ints_set(s_74, 374, 110) in
  let s_76 = ints_set(s_75, 375, 100) in
  let s_77 = ints_set(s_76, 376, 115) in
  let s_78 = ints_set(s_77, 377, 58) in
  let s_79 = ints_set(s_78, 378, 32) in
  let s_80 = ints_set(s_79, 379, 102) in
  let s_81 = ints_set(s_80, 380, 10) in
  record_vec(s_81, 22, 81, 1);

fn vec_23(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 117) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 107) in
  let s_3 = ints_set(s_2, 303, 110) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 119) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 95) in
  let s_8 = ints_set(s_7, 308, 107) in
  let s_9 = ints_set(s_8, 309, 101) in
  let s_10 = ints_set(s_9, 310, 121) in
  let s_11 = ints_set(s_10, 311, 58) in
  let s_12 = ints_set(s_11, 312, 32) in
  let s_13 = ints_set(s_12, 313, 118) in
  let s_14 = ints_set(s_13, 314, 97) in
  let s_15 = ints_set(s_14, 315, 108) in
  let s_16 = ints_set(s_15, 316, 10) in
  record_vec(s_16, 23, 17, 0);

fn vec_24(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 101) in
  let s_13 = ints_set(s_12, 312, 103) in
  let s_14 = ints_set(s_13, 313, 105) in
  let s_15 = ints_set(s_14, 314, 111) in
  let s_16 = ints_set(s_15, 315, 110) in
  let s_17 = ints_set(s_16, 316, 58) in
  let s_18 = ints_set(s_17, 317, 32) in
  let s_19 = ints_set(s_18, 318, 98) in
  let s_20 = ints_set(s_19, 319, 10) in
  record_vec(s_20, 24, 20, 0);

fn vec_25(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 111) in
  let s_3 = ints_set(s_2, 302, 108) in
  let s_4 = ints_set(s_3, 303, 101) in
  let s_5 = ints_set(s_4, 304, 95) in
  let s_6 = ints_set(s_5, 305, 97) in
  let s_7 = ints_set(s_6, 306, 114) in
  let s_8 = ints_set(s_7, 307, 110) in
  let s_9 = ints_set(s_8, 308, 58) in
  let s_10 = ints_set(s_9, 309, 32) in
  let s_11 = ints_set(s_10, 310, 97) in
  let s_12 = ints_set(s_11, 311, 10) in
  let s_13 = ints_set(s_12, 312, 114) in
  let s_14 = ints_set(s_13, 313, 111) in
  let s_15 = ints_set(s_14, 314, 108) in
  let s_16 = ints_set(s_15, 315, 101) in
  let s_17 = ints_set(s_16, 316, 95) in
  let s_18 = ints_set(s_17, 317, 97) in
  let s_19 = ints_set(s_18, 318, 114) in
  let s_20 = ints_set(s_19, 319, 110) in
  let s_21 = ints_set(s_20, 320, 58) in
  let s_22 = ints_set(s_21, 321, 32) in
  let s_23 = ints_set(s_22, 322, 98) in
  let s_24 = ints_set(s_23, 323, 10) in
  record_vec(s_24, 25, 24, 0);

fn vec_26(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 110) in
  let s_2 = ints_set(s_1, 301, 97) in
  let s_3 = ints_set(s_2, 302, 109) in
  let s_4 = ints_set(s_3, 303, 101) in
  let s_5 = ints_set(s_4, 304, 115) in
  let s_6 = ints_set(s_5, 305, 112) in
  let s_7 = ints_set(s_6, 306, 97) in
  let s_8 = ints_set(s_7, 307, 99) in
  let s_9 = ints_set(s_8, 308, 101) in
  let s_10 = ints_set(s_9, 309, 58) in
  let s_11 = ints_set(s_10, 310, 32) in
  let s_12 = ints_set(s_11, 311, 97) in
  let s_13 = ints_set(s_12, 312, 10) in
  let s_14 = ints_set(s_13, 313, 110) in
  let s_15 = ints_set(s_14, 314, 97) in
  let s_16 = ints_set(s_15, 315, 109) in
  let s_17 = ints_set(s_16, 316, 101) in
  let s_18 = ints_set(s_17, 317, 115) in
  let s_19 = ints_set(s_18, 318, 112) in
  let s_20 = ints_set(s_19, 319, 97) in
  let s_21 = ints_set(s_20, 320, 99) in
  let s_22 = ints_set(s_21, 321, 101) in
  let s_23 = ints_set(s_22, 322, 58) in
  let s_24 = ints_set(s_23, 323, 32) in
  let s_25 = ints_set(s_24, 324, 98) in
  let s_26 = ints_set(s_25, 325, 10) in
  record_vec(s_26, 26, 26, 0);

fn vec_27(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 109) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 116) in
  let s_4 = ints_set(s_3, 303, 114) in
  let s_5 = ints_set(s_4, 304, 105) in
  let s_6 = ints_set(s_5, 305, 99) in
  let s_7 = ints_set(s_6, 306, 115) in
  let s_8 = ints_set(s_7, 307, 58) in
  let s_9 = ints_set(s_8, 308, 32) in
  let s_10 = ints_set(s_9, 309, 97) in
  let s_11 = ints_set(s_10, 310, 10) in
  let s_12 = ints_set(s_11, 311, 109) in
  let s_13 = ints_set(s_12, 312, 101) in
  let s_14 = ints_set(s_13, 313, 116) in
  let s_15 = ints_set(s_14, 314, 114) in
  let s_16 = ints_set(s_15, 315, 105) in
  let s_17 = ints_set(s_16, 316, 99) in
  let s_18 = ints_set(s_17, 317, 115) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 10) in
  record_vec(s_22, 27, 22, 0);

fn vec_28(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 104) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 97) in
  let s_4 = ints_set(s_3, 303, 100) in
  let s_5 = ints_set(s_4, 304, 101) in
  let s_6 = ints_set(s_5, 305, 114) in
  let s_7 = ints_set(s_6, 306, 115) in
  let s_8 = ints_set(s_7, 307, 58) in
  let s_9 = ints_set(s_8, 308, 32) in
  let s_10 = ints_set(s_9, 309, 97) in
  let s_11 = ints_set(s_10, 310, 10) in
  let s_12 = ints_set(s_11, 311, 104) in
  let s_13 = ints_set(s_12, 312, 101) in
  let s_14 = ints_set(s_13, 313, 97) in
  let s_15 = ints_set(s_14, 314, 100) in
  let s_16 = ints_set(s_15, 315, 101) in
  let s_17 = ints_set(s_16, 316, 114) in
  let s_18 = ints_set(s_17, 317, 115) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 10) in
  record_vec(s_22, 28, 22, 0);

fn vec_29(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 9) in
  let s_12 = ints_set(s_11, 311, 114) in
  let s_13 = ints_set(s_12, 312, 111) in
  let s_14 = ints_set(s_13, 313, 108) in
  let s_15 = ints_set(s_14, 314, 101) in
  let s_16 = ints_set(s_15, 315, 95) in
  let s_17 = ints_set(s_16, 316, 97) in
  let s_18 = ints_set(s_17, 317, 114) in
  let s_19 = ints_set(s_18, 318, 110) in
  let s_20 = ints_set(s_19, 319, 58) in
  let s_21 = ints_set(s_20, 320, 32) in
  let s_22 = ints_set(s_21, 321, 98) in
  let s_23 = ints_set(s_22, 322, 10) in
  record_vec(s_23, 29, 23, 0);

fn vec_30(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 9) in
  let s_2 = ints_set(s_1, 301, 114) in
  let s_3 = ints_set(s_2, 302, 101) in
  let s_4 = ints_set(s_3, 303, 103) in
  let s_5 = ints_set(s_4, 304, 105) in
  let s_6 = ints_set(s_5, 305, 111) in
  let s_7 = ints_set(s_6, 306, 110) in
  let s_8 = ints_set(s_7, 307, 58) in
  let s_9 = ints_set(s_8, 308, 32) in
  let s_10 = ints_set(s_9, 309, 97) in
  let s_11 = ints_set(s_10, 310, 10) in
  record_vec(s_11, 30, 11, 0);

fn vec_31(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 9) in
  let s_9 = ints_set(s_8, 308, 118) in
  let s_10 = ints_set(s_9, 309, 97) in
  let s_11 = ints_set(s_10, 310, 108) in
  let s_12 = ints_set(s_11, 311, 10) in
  record_vec(s_12, 31, 12, 0);

fn vec_32(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 8) in
  let s_11 = ints_set(s_10, 310, 98) in
  let s_12 = ints_set(s_11, 311, 10) in
  record_vec(s_12, 32, 12, 0);

fn vec_33(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 1) in
  let s_11 = ints_set(s_10, 310, 98) in
  let s_12 = ints_set(s_11, 311, 10) in
  record_vec(s_12, 33, 12, 0);

fn vec_34(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 127) in
  let s_11 = ints_set(s_10, 310, 98) in
  let s_12 = ints_set(s_11, 311, 10) in
  record_vec(s_12, 34, 12, 0);

fn vec_35(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 95) in
  let s_9 = ints_set(s_8, 309, 101) in
  let s_10 = ints_set(s_9, 310, 120) in
  let s_11 = ints_set(s_10, 311, 116) in
  let s_12 = ints_set(s_11, 312, 114) in
  let s_13 = ints_set(s_12, 313, 97) in
  let s_14 = ints_set(s_13, 314, 58) in
  let s_15 = ints_set(s_14, 315, 32) in
  let s_16 = ints_set(s_15, 316, 97) in
  let s_17 = ints_set(s_16, 317, 10) in
  record_vec(s_17, 35, 18, 0);

fn vec_36(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 120) in
  let s_1 = ints_set(s_0, 301, 95) in
  let s_2 = ints_set(s_1, 302, 101) in
  let s_3 = ints_set(s_2, 303, 110) in
  let s_4 = ints_set(s_3, 304, 100) in
  let s_5 = ints_set(s_4, 305, 112) in
  let s_6 = ints_set(s_5, 306, 111) in
  let s_7 = ints_set(s_6, 307, 105) in
  let s_8 = ints_set(s_7, 308, 110) in
  let s_9 = ints_set(s_8, 309, 116) in
  let s_10 = ints_set(s_9, 310, 58) in
  let s_11 = ints_set(s_10, 311, 32) in
  let s_12 = ints_set(s_11, 312, 97) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 36, 14, 0);

fn vec_37(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 110) in
  let s_1 = ints_set(s_0, 301, 111) in
  let s_2 = ints_set(s_1, 302, 95) in
  let s_3 = ints_set(s_2, 303, 99) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 108) in
  let s_6 = ints_set(s_5, 306, 111) in
  let s_7 = ints_set(s_6, 307, 110) in
  let s_8 = ints_set(s_7, 308, 95) in
  let s_9 = ints_set(s_8, 309, 104) in
  let s_10 = ints_set(s_9, 310, 101) in
  let s_11 = ints_set(s_10, 311, 114) in
  let s_12 = ints_set(s_11, 312, 101) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 37, 14, 0);

fn vec_38(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 58) in
  let s_1 = ints_set(s_0, 301, 32) in
  let s_2 = ints_set(s_1, 302, 101) in
  let s_3 = ints_set(s_2, 303, 109) in
  let s_4 = ints_set(s_3, 304, 112) in
  let s_5 = ints_set(s_4, 305, 116) in
  let s_6 = ints_set(s_5, 306, 121) in
  let s_7 = ints_set(s_6, 307, 95) in
  let s_8 = ints_set(s_7, 308, 107) in
  let s_9 = ints_set(s_8, 309, 101) in
  let s_10 = ints_set(s_9, 310, 121) in
  let s_11 = ints_set(s_10, 311, 10) in
  record_vec(s_11, 38, 12, 0);

fn vec_39(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 98) in
  let s_12 = ints_set(s_11, 311, 97) in
  let s_13 = ints_set(s_12, 312, 100) in
  let s_14 = ints_set(s_13, 313, 95) in
  let s_15 = ints_set(s_14, 314, 107) in
  let s_16 = ints_set(s_15, 315, 101) in
  let s_17 = ints_set(s_16, 316, 121) in
  let s_18 = ints_set(s_17, 317, 58) in
  let s_19 = ints_set(s_18, 318, 32) in
  let s_20 = ints_set(s_19, 319, 98) in
  let s_21 = ints_set(s_20, 320, 10) in
  record_vec(s_21, 39, 21, 0);

fn vec_40(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 13) in
  let s_11 = ints_set(s_10, 310, 10) in
  let s_12 = ints_set(s_11, 311, 98) in
  let s_13 = ints_set(s_12, 312, 97) in
  let s_14 = ints_set(s_13, 313, 100) in
  let s_15 = ints_set(s_14, 314, 95) in
  let s_16 = ints_set(s_15, 315, 107) in
  let s_17 = ints_set(s_16, 316, 101) in
  let s_18 = ints_set(s_17, 317, 121) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 13) in
  let s_23 = ints_set(s_22, 322, 10) in
  record_vec(s_23, 40, 23, 0);

fn vec_41(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 114) in
  let s_12 = ints_set(s_11, 311, 111) in
  let s_13 = ints_set(s_12, 312, 108) in
  let s_14 = ints_set(s_13, 313, 101) in
  let s_15 = ints_set(s_14, 314, 95) in
  let s_16 = ints_set(s_15, 315, 97) in
  let s_17 = ints_set(s_16, 316, 114) in
  let s_18 = ints_set(s_17, 317, 110) in
  let s_19 = ints_set(s_18, 318, 58) in
  let s_20 = ints_set(s_19, 319, 32) in
  let s_21 = ints_set(s_20, 320, 98) in
  let s_22 = ints_set(s_21, 321, 10) in
  let s_23 = ints_set(s_22, 322, 114) in
  let s_24 = ints_set(s_23, 323, 101) in
  let s_25 = ints_set(s_24, 324, 103) in
  let s_26 = ints_set(s_25, 325, 105) in
  let s_27 = ints_set(s_26, 326, 111) in
  let s_28 = ints_set(s_27, 327, 110) in
  let s_29 = ints_set(s_28, 328, 58) in
  let s_30 = ints_set(s_29, 329, 32) in
  let s_31 = ints_set(s_30, 330, 99) in
  let s_32 = ints_set(s_31, 331, 10) in
  record_vec(s_32, 41, 32, 0);

fn vec_42(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 10) in
  let s_11 = ints_set(s_10, 310, 104) in
  let s_12 = ints_set(s_11, 311, 101) in
  let s_13 = ints_set(s_12, 312, 97) in
  let s_14 = ints_set(s_13, 313, 100) in
  let s_15 = ints_set(s_14, 314, 101) in
  let s_16 = ints_set(s_15, 315, 114) in
  let s_17 = ints_set(s_16, 316, 115) in
  let s_18 = ints_set(s_17, 317, 58) in
  let s_19 = ints_set(s_18, 318, 32) in
  let s_20 = ints_set(s_19, 319, 98) in
  let s_21 = ints_set(s_20, 320, 10) in
  let s_22 = ints_set(s_21, 321, 104) in
  let s_23 = ints_set(s_22, 322, 101) in
  let s_24 = ints_set(s_23, 323, 97) in
  let s_25 = ints_set(s_24, 324, 100) in
  let s_26 = ints_set(s_25, 325, 101) in
  let s_27 = ints_set(s_26, 326, 114) in
  let s_28 = ints_set(s_27, 327, 115) in
  let s_29 = ints_set(s_28, 328, 58) in
  let s_30 = ints_set(s_29, 329, 32) in
  let s_31 = ints_set(s_30, 330, 99) in
  let s_32 = ints_set(s_31, 331, 10) in
  record_vec(s_32, 42, 32, 0);

fn vec_43(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 120) in
  let s_9 = ints_set(s_8, 309, 58) in
  let s_10 = ints_set(s_9, 310, 32) in
  let s_11 = ints_set(s_10, 311, 104) in
  let s_12 = ints_set(s_11, 312, 116) in
  let s_13 = ints_set(s_12, 313, 116) in
  let s_14 = ints_set(s_13, 314, 112) in
  let s_15 = ints_set(s_14, 315, 115) in
  let s_16 = ints_set(s_15, 316, 58) in
  let s_17 = ints_set(s_16, 317, 47) in
  let s_18 = ints_set(s_17, 318, 47) in
  let s_19 = ints_set(s_18, 319, 97) in
  let s_20 = ints_set(s_19, 320, 10) in
  record_vec(s_20, 43, 21, 0);

fn vec_44(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 102) in
  let s_1 = ints_set(s_0, 301, 111) in
  let s_2 = ints_set(s_1, 302, 111) in
  let s_3 = ints_set(s_2, 303, 58) in
  let s_4 = ints_set(s_3, 304, 32) in
  let s_5 = ints_set(s_4, 305, 98) in
  let s_6 = ints_set(s_5, 306, 97) in
  let s_7 = ints_set(s_6, 307, 114) in
  let s_8 = ints_set(s_7, 308, 10) in
  record_vec(s_8, 44, 9, 0);

fn vec_45(s: ints) -> ints =
  let s_1 = ints_set(s, 300, 114) in
  let s_2 = ints_set(s_1, 301, 101) in
  let s_3 = ints_set(s_2, 302, 103) in
  let s_4 = ints_set(s_3, 303, 105) in
  let s_5 = ints_set(s_4, 304, 111) in
  let s_6 = ints_set(s_5, 305, 110) in
  let s_7 = ints_set(s_6, 306, 58) in
  let s_8 = ints_set(s_7, 307, 32) in
  let s_9 = ints_set(s_8, 308, 97) in
  let s_10 = ints_set(s_9, 309, 0) in
  let s_11 = ints_set(s_10, 310, 98) in
  let s_12 = ints_set(s_11, 311, 10) in
  record_vec(s_12, 45, 12, 0);

fn run_all(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1480808261) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 0) in
  let s4 = ints_set(s3, 4, 0) in
  let r0 = vec_0(s4) in
  let r1 = vec_1(r0) in
  let r2 = vec_2(r1) in
  let r3 = vec_3(r2) in
  let r4 = vec_4(r3) in
  let r5 = vec_5(r4) in
  let r6 = vec_6(r5) in
  let r7 = vec_7(r6) in
  let r8 = vec_8(r7) in
  let r9 = vec_9(r8) in
  let r10 = vec_10(r9) in
  let r11 = vec_11(r10) in
  let r12 = vec_12(r11) in
  let r13 = vec_13(r12) in
  let r14 = vec_14(r13) in
  let r15 = vec_15(r14) in
  let r16 = vec_16(r15) in
  let r17 = vec_17(r16) in
  let r18 = vec_18(r17) in
  let r19 = vec_19(r18) in
  let r20 = vec_20(r19) in
  let r21 = vec_21(r20) in
  let r22 = vec_22(r21) in
  let r23 = vec_23(r22) in
  let r24 = vec_24(r23) in
  let r25 = vec_25(r24) in
  let r26 = vec_26(r25) in
  let r27 = vec_27(r26) in
  let r28 = vec_28(r27) in
  let r29 = vec_29(r28) in
  let r30 = vec_30(r29) in
  let r31 = vec_31(r30) in
  let r32 = vec_32(r31) in
  let r33 = vec_33(r32) in
  let r34 = vec_34(r33) in
  let r35 = vec_35(r34) in
  let r36 = vec_36(r35) in
  let r37 = vec_37(r36) in
  let r38 = vec_38(r37) in
  let r39 = vec_39(r38) in
  let r40 = vec_40(r39) in
  let r41 = vec_41(r40) in
  let r42 = vec_42(r41) in
  let r43 = vec_43(r42) in
  let r44 = vec_44(r43) in
  let r45 = vec_45(r44) in
  let fail = ints_get(r45, 2, 0) in
  ints_set(r45, 4, (fail == 0) ? 1 : 0);

fn main(s: ints) -> ints = run_all(s);
