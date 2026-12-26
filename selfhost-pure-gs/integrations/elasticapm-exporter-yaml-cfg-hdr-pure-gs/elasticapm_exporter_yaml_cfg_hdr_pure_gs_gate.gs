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
  ((klen == 8) && (ints_get(s, 200, 0) == 101) && (ints_get(s, 201, 0) == 110) && (ints_get(s, 202, 0) == 100) && (ints_get(s, 203, 0) == 112) && (ints_get(s, 204, 0) == 111) && (ints_get(s, 205, 0) == 105) && (ints_get(s, 206, 0) == 110) && (ints_get(s, 207, 0) == 116)) ? 1 :
  ((klen == 12) && (ints_get(s, 200, 0) == 115) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 99) && (ints_get(s, 203, 0) == 114) && (ints_get(s, 204, 0) == 101) && (ints_get(s, 205, 0) == 116) && (ints_get(s, 206, 0) == 95) && (ints_get(s, 207, 0) == 116) && (ints_get(s, 208, 0) == 111) && (ints_get(s, 209, 0) == 107) && (ints_get(s, 210, 0) == 101) && (ints_get(s, 211, 0) == 110)) ? 2 :
  ((klen == 7) && (ints_get(s, 200, 0) == 97) && (ints_get(s, 201, 0) == 112) && (ints_get(s, 202, 0) == 105) && (ints_get(s, 203, 0) == 95) && (ints_get(s, 204, 0) == 107) && (ints_get(s, 205, 0) == 101) && (ints_get(s, 206, 0) == 121)) ? 3 :
  ((klen == 3) && (ints_get(s, 200, 0) == 116) && (ints_get(s, 201, 0) == 108) && (ints_get(s, 202, 0) == 115)) ? 4 :
  ((klen == 7) && (ints_get(s, 200, 0) == 116) && (ints_get(s, 201, 0) == 105) && (ints_get(s, 202, 0) == 109) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 111) && (ints_get(s, 205, 0) == 117) && (ints_get(s, 206, 0) == 116)) ? 5 :
  ((klen == 13) && (ints_get(s, 200, 0) == 115) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 110) && (ints_get(s, 203, 0) == 100) && (ints_get(s, 204, 0) == 105) && (ints_get(s, 205, 0) == 110) && (ints_get(s, 206, 0) == 103) && (ints_get(s, 207, 0) == 95) && (ints_get(s, 208, 0) == 113) && (ints_get(s, 209, 0) == 117) && (ints_get(s, 210, 0) == 101) && (ints_get(s, 211, 0) == 117) && (ints_get(s, 212, 0) == 101)) ? 6 :
  ((klen == 16) && (ints_get(s, 200, 0) == 114) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 116) && (ints_get(s, 203, 0) == 114) && (ints_get(s, 204, 0) == 121) && (ints_get(s, 205, 0) == 95) && (ints_get(s, 206, 0) == 111) && (ints_get(s, 207, 0) == 110) && (ints_get(s, 208, 0) == 95) && (ints_get(s, 209, 0) == 102) && (ints_get(s, 210, 0) == 97) && (ints_get(s, 211, 0) == 105) && (ints_get(s, 212, 0) == 108) && (ints_get(s, 213, 0) == 117) && (ints_get(s, 214, 0) == 114) && (ints_get(s, 215, 0) == 101)) ? 7 :
  ((klen == 8) && (ints_get(s, 200, 0) == 105) && (ints_get(s, 201, 0) == 110) && (ints_get(s, 202, 0) == 115) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 99) && (ints_get(s, 205, 0) == 117) && (ints_get(s, 206, 0) == 114) && (ints_get(s, 207, 0) == 101)) ? 8 :
  ((klen == 7) && (ints_get(s, 200, 0) == 99) && (ints_get(s, 201, 0) == 97) && (ints_get(s, 202, 0) == 95) && (ints_get(s, 203, 0) == 102) && (ints_get(s, 204, 0) == 105) && (ints_get(s, 205, 0) == 108) && (ints_get(s, 206, 0) == 101)) ? 9 :
  ((klen == 9) && (ints_get(s, 200, 0) == 99) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 114) && (ints_get(s, 203, 0) == 116) && (ints_get(s, 204, 0) == 95) && (ints_get(s, 205, 0) == 102) && (ints_get(s, 206, 0) == 105) && (ints_get(s, 207, 0) == 108) && (ints_get(s, 208, 0) == 101)) ? 10 :
  ((klen == 7) && (ints_get(s, 200, 0) == 104) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 97) && (ints_get(s, 203, 0) == 100) && (ints_get(s, 204, 0) == 101) && (ints_get(s, 205, 0) == 114) && (ints_get(s, 206, 0) == 115)) ? 11 :
  ((klen == 11) && (ints_get(s, 200, 0) == 99) && (ints_get(s, 201, 0) == 111) && (ints_get(s, 202, 0) == 109) && (ints_get(s, 203, 0) == 112) && (ints_get(s, 204, 0) == 114) && (ints_get(s, 205, 0) == 101) && (ints_get(s, 206, 0) == 115) && (ints_get(s, 207, 0) == 115) && (ints_get(s, 208, 0) == 105) && (ints_get(s, 209, 0) == 111) && (ints_get(s, 210, 0) == 110)) ? 12 :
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
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 104) in
  let s_11 = ints_set(s_10, 311, 116) in
  let s_12 = ints_set(s_11, 312, 116) in
  let s_13 = ints_set(s_12, 313, 112) in
  let s_14 = ints_set(s_13, 314, 115) in
  let s_15 = ints_set(s_14, 315, 58) in
  let s_16 = ints_set(s_15, 316, 47) in
  let s_17 = ints_set(s_16, 317, 47) in
  let s_18 = ints_set(s_17, 318, 101) in
  let s_19 = ints_set(s_18, 319, 120) in
  let s_20 = ints_set(s_19, 320, 97) in
  let s_21 = ints_set(s_20, 321, 109) in
  let s_22 = ints_set(s_21, 322, 112) in
  let s_23 = ints_set(s_22, 323, 108) in
  let s_24 = ints_set(s_23, 324, 101) in
  let s_25 = ints_set(s_24, 325, 46) in
  let s_26 = ints_set(s_25, 326, 99) in
  let s_27 = ints_set(s_26, 327, 111) in
  let s_28 = ints_set(s_27, 328, 109) in
  let s_29 = ints_set(s_28, 329, 10) in
  record_vec(s_29, 0, 30, 1);

fn vec_1(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 104) in
  let s_11 = ints_set(s_10, 311, 116) in
  let s_12 = ints_set(s_11, 312, 116) in
  let s_13 = ints_set(s_12, 313, 112) in
  let s_14 = ints_set(s_13, 314, 115) in
  let s_15 = ints_set(s_14, 315, 58) in
  let s_16 = ints_set(s_15, 316, 47) in
  let s_17 = ints_set(s_16, 317, 47) in
  let s_18 = ints_set(s_17, 318, 101) in
  let s_19 = ints_set(s_18, 319, 120) in
  let s_20 = ints_set(s_19, 320, 97) in
  let s_21 = ints_set(s_20, 321, 109) in
  let s_22 = ints_set(s_21, 322, 112) in
  let s_23 = ints_set(s_22, 323, 108) in
  let s_24 = ints_set(s_23, 324, 101) in
  let s_25 = ints_set(s_24, 325, 46) in
  let s_26 = ints_set(s_25, 326, 99) in
  let s_27 = ints_set(s_26, 327, 111) in
  let s_28 = ints_set(s_27, 328, 109) in
  let s_29 = ints_set(s_28, 329, 13) in
  let s_30 = ints_set(s_29, 330, 10) in
  record_vec(s_30, 1, 31, 1);

fn vec_2(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 35) in
  let s_1 = ints_set(s_0, 301, 32) in
  let s_2 = ints_set(s_1, 302, 99) in
  let s_3 = ints_set(s_2, 303, 111) in
  let s_4 = ints_set(s_3, 304, 109) in
  let s_5 = ints_set(s_4, 305, 109) in
  let s_6 = ints_set(s_5, 306, 101) in
  let s_7 = ints_set(s_6, 307, 110) in
  let s_8 = ints_set(s_7, 308, 116) in
  let s_9 = ints_set(s_8, 309, 10) in
  let s_10 = ints_set(s_9, 310, 101) in
  let s_11 = ints_set(s_10, 311, 110) in
  let s_12 = ints_set(s_11, 312, 100) in
  let s_13 = ints_set(s_12, 313, 112) in
  let s_14 = ints_set(s_13, 314, 111) in
  let s_15 = ints_set(s_14, 315, 105) in
  let s_16 = ints_set(s_15, 316, 110) in
  let s_17 = ints_set(s_16, 317, 116) in
  let s_18 = ints_set(s_17, 318, 58) in
  let s_19 = ints_set(s_18, 319, 32) in
  let s_20 = ints_set(s_19, 320, 104) in
  let s_21 = ints_set(s_20, 321, 116) in
  let s_22 = ints_set(s_21, 322, 116) in
  let s_23 = ints_set(s_22, 323, 112) in
  let s_24 = ints_set(s_23, 324, 115) in
  let s_25 = ints_set(s_24, 325, 58) in
  let s_26 = ints_set(s_25, 326, 47) in
  let s_27 = ints_set(s_26, 327, 47) in
  let s_28 = ints_set(s_27, 328, 101) in
  let s_29 = ints_set(s_28, 329, 120) in
  let s_30 = ints_set(s_29, 330, 97) in
  let s_31 = ints_set(s_30, 331, 109) in
  let s_32 = ints_set(s_31, 332, 112) in
  let s_33 = ints_set(s_32, 333, 108) in
  let s_34 = ints_set(s_33, 334, 101) in
  let s_35 = ints_set(s_34, 335, 46) in
  let s_36 = ints_set(s_35, 336, 99) in
  let s_37 = ints_set(s_36, 337, 111) in
  let s_38 = ints_set(s_37, 338, 109) in
  let s_39 = ints_set(s_38, 339, 10) in
  record_vec(s_39, 2, 40, 1);

fn vec_3(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 32) in
  let s_1 = ints_set(s_0, 301, 32) in
  let s_2 = ints_set(s_1, 302, 35) in
  let s_3 = ints_set(s_2, 303, 32) in
  let s_4 = ints_set(s_3, 304, 105) in
  let s_5 = ints_set(s_4, 305, 110) in
  let s_6 = ints_set(s_5, 306, 100) in
  let s_7 = ints_set(s_6, 307, 101) in
  let s_8 = ints_set(s_7, 308, 110) in
  let s_9 = ints_set(s_8, 309, 116) in
  let s_10 = ints_set(s_9, 310, 101) in
  let s_11 = ints_set(s_10, 311, 100) in
  let s_12 = ints_set(s_11, 312, 32) in
  let s_13 = ints_set(s_12, 313, 99) in
  let s_14 = ints_set(s_13, 314, 111) in
  let s_15 = ints_set(s_14, 315, 109) in
  let s_16 = ints_set(s_15, 316, 109) in
  let s_17 = ints_set(s_16, 317, 101) in
  let s_18 = ints_set(s_17, 318, 110) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 10) in
  let s_21 = ints_set(s_20, 321, 115) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 99) in
  let s_24 = ints_set(s_23, 324, 114) in
  let s_25 = ints_set(s_24, 325, 101) in
  let s_26 = ints_set(s_25, 326, 116) in
  let s_27 = ints_set(s_26, 327, 95) in
  let s_28 = ints_set(s_27, 328, 116) in
  let s_29 = ints_set(s_28, 329, 111) in
  let s_30 = ints_set(s_29, 330, 107) in
  let s_31 = ints_set(s_30, 331, 101) in
  let s_32 = ints_set(s_31, 332, 110) in
  let s_33 = ints_set(s_32, 333, 58) in
  let s_34 = ints_set(s_33, 334, 32) in
  let s_35 = ints_set(s_34, 335, 118) in
  let s_36 = ints_set(s_35, 336, 97) in
  let s_37 = ints_set(s_36, 337, 108) in
  let s_38 = ints_set(s_37, 338, 49) in
  let s_39 = ints_set(s_38, 339, 10) in
  record_vec(s_39, 3, 40, 1);

fn vec_4(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 104) in
  let s_11 = ints_set(s_10, 311, 116) in
  let s_12 = ints_set(s_11, 312, 116) in
  let s_13 = ints_set(s_12, 313, 112) in
  let s_14 = ints_set(s_13, 314, 115) in
  let s_15 = ints_set(s_14, 315, 58) in
  let s_16 = ints_set(s_15, 316, 47) in
  let s_17 = ints_set(s_16, 317, 47) in
  let s_18 = ints_set(s_17, 318, 97) in
  let s_19 = ints_set(s_18, 319, 46) in
  let s_20 = ints_set(s_19, 320, 101) in
  let s_21 = ints_set(s_20, 321, 120) in
  let s_22 = ints_set(s_21, 322, 97) in
  let s_23 = ints_set(s_22, 323, 109) in
  let s_24 = ints_set(s_23, 324, 112) in
  let s_25 = ints_set(s_24, 325, 108) in
  let s_26 = ints_set(s_25, 326, 101) in
  let s_27 = ints_set(s_26, 327, 10) in
  let s_28 = ints_set(s_27, 328, 115) in
  let s_29 = ints_set(s_28, 329, 101) in
  let s_30 = ints_set(s_29, 330, 99) in
  let s_31 = ints_set(s_30, 331, 114) in
  let s_32 = ints_set(s_31, 332, 101) in
  let s_33 = ints_set(s_32, 333, 116) in
  let s_34 = ints_set(s_33, 334, 95) in
  let s_35 = ints_set(s_34, 335, 116) in
  let s_36 = ints_set(s_35, 336, 111) in
  let s_37 = ints_set(s_36, 337, 107) in
  let s_38 = ints_set(s_37, 338, 101) in
  let s_39 = ints_set(s_38, 339, 110) in
  let s_40 = ints_set(s_39, 340, 58) in
  let s_41 = ints_set(s_40, 341, 32) in
  let s_42 = ints_set(s_41, 342, 118) in
  let s_43 = ints_set(s_42, 343, 49) in
  let s_44 = ints_set(s_43, 344, 10) in
  record_vec(s_44, 4, 45, 1);

fn vec_5(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 104) in
  let s_11 = ints_set(s_10, 311, 116) in
  let s_12 = ints_set(s_11, 312, 116) in
  let s_13 = ints_set(s_12, 313, 112) in
  let s_14 = ints_set(s_13, 314, 115) in
  let s_15 = ints_set(s_14, 315, 58) in
  let s_16 = ints_set(s_15, 316, 47) in
  let s_17 = ints_set(s_16, 317, 47) in
  let s_18 = ints_set(s_17, 318, 97) in
  let s_19 = ints_set(s_18, 319, 46) in
  let s_20 = ints_set(s_19, 320, 101) in
  let s_21 = ints_set(s_20, 321, 120) in
  let s_22 = ints_set(s_21, 322, 97) in
  let s_23 = ints_set(s_22, 323, 109) in
  let s_24 = ints_set(s_23, 324, 112) in
  let s_25 = ints_set(s_24, 325, 108) in
  let s_26 = ints_set(s_25, 326, 101) in
  let s_27 = ints_set(s_26, 327, 13) in
  let s_28 = ints_set(s_27, 328, 10) in
  let s_29 = ints_set(s_28, 329, 97) in
  let s_30 = ints_set(s_29, 330, 112) in
  let s_31 = ints_set(s_30, 331, 105) in
  let s_32 = ints_set(s_31, 332, 95) in
  let s_33 = ints_set(s_32, 333, 107) in
  let s_34 = ints_set(s_33, 334, 101) in
  let s_35 = ints_set(s_34, 335, 121) in
  let s_36 = ints_set(s_35, 336, 58) in
  let s_37 = ints_set(s_36, 337, 32) in
  let s_38 = ints_set(s_37, 338, 118) in
  let s_39 = ints_set(s_38, 339, 50) in
  let s_40 = ints_set(s_39, 340, 13) in
  let s_41 = ints_set(s_40, 341, 10) in
  record_vec(s_41, 5, 42, 1);

fn vec_6(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 116) in
  let s_1 = ints_set(s_0, 301, 108) in
  let s_2 = ints_set(s_1, 302, 115) in
  let s_3 = ints_set(s_2, 303, 58) in
  let s_4 = ints_set(s_3, 304, 32) in
  let s_5 = ints_set(s_4, 305, 116) in
  let s_6 = ints_set(s_5, 306, 114) in
  let s_7 = ints_set(s_6, 307, 117) in
  let s_8 = ints_set(s_7, 308, 101) in
  let s_9 = ints_set(s_8, 309, 10) in
  let s_10 = ints_set(s_9, 310, 116) in
  let s_11 = ints_set(s_10, 311, 105) in
  let s_12 = ints_set(s_11, 312, 109) in
  let s_13 = ints_set(s_12, 313, 101) in
  let s_14 = ints_set(s_13, 314, 111) in
  let s_15 = ints_set(s_14, 315, 117) in
  let s_16 = ints_set(s_15, 316, 116) in
  let s_17 = ints_set(s_16, 317, 58) in
  let s_18 = ints_set(s_17, 318, 32) in
  let s_19 = ints_set(s_18, 319, 51) in
  let s_20 = ints_set(s_19, 320, 48) in
  let s_21 = ints_set(s_20, 321, 115) in
  let s_22 = ints_set(s_21, 322, 10) in
  record_vec(s_22, 6, 23, 1);

fn vec_7(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 115) in
  let s_1 = ints_set(s_0, 301, 101) in
  let s_2 = ints_set(s_1, 302, 110) in
  let s_3 = ints_set(s_2, 303, 100) in
  let s_4 = ints_set(s_3, 304, 105) in
  let s_5 = ints_set(s_4, 305, 110) in
  let s_6 = ints_set(s_5, 306, 103) in
  let s_7 = ints_set(s_6, 307, 95) in
  let s_8 = ints_set(s_7, 308, 113) in
  let s_9 = ints_set(s_8, 309, 117) in
  let s_10 = ints_set(s_9, 310, 101) in
  let s_11 = ints_set(s_10, 311, 117) in
  let s_12 = ints_set(s_11, 312, 101) in
  let s_13 = ints_set(s_12, 313, 58) in
  let s_14 = ints_set(s_13, 314, 32) in
  let s_15 = ints_set(s_14, 315, 101) in
  let s_16 = ints_set(s_15, 316, 110) in
  let s_17 = ints_set(s_16, 317, 97) in
  let s_18 = ints_set(s_17, 318, 98) in
  let s_19 = ints_set(s_18, 319, 108) in
  let s_20 = ints_set(s_19, 320, 101) in
  let s_21 = ints_set(s_20, 321, 100) in
  let s_22 = ints_set(s_21, 322, 10) in
  let s_23 = ints_set(s_22, 323, 114) in
  let s_24 = ints_set(s_23, 324, 101) in
  let s_25 = ints_set(s_24, 325, 116) in
  let s_26 = ints_set(s_25, 326, 114) in
  let s_27 = ints_set(s_26, 327, 121) in
  let s_28 = ints_set(s_27, 328, 95) in
  let s_29 = ints_set(s_28, 329, 111) in
  let s_30 = ints_set(s_29, 330, 110) in
  let s_31 = ints_set(s_30, 331, 95) in
  let s_32 = ints_set(s_31, 332, 102) in
  let s_33 = ints_set(s_32, 333, 97) in
  let s_34 = ints_set(s_33, 334, 105) in
  let s_35 = ints_set(s_34, 335, 108) in
  let s_36 = ints_set(s_35, 336, 117) in
  let s_37 = ints_set(s_36, 337, 114) in
  let s_38 = ints_set(s_37, 338, 101) in
  let s_39 = ints_set(s_38, 339, 58) in
  let s_40 = ints_set(s_39, 340, 32) in
  let s_41 = ints_set(s_40, 341, 53) in
  let s_42 = ints_set(s_41, 342, 115) in
  let s_43 = ints_set(s_42, 343, 10) in
  record_vec(s_43, 7, 44, 1);

fn vec_8(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 105) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 115) in
  let s_3 = ints_set(s_2, 303, 101) in
  let s_4 = ints_set(s_3, 304, 99) in
  let s_5 = ints_set(s_4, 305, 117) in
  let s_6 = ints_set(s_5, 306, 114) in
  let s_7 = ints_set(s_6, 307, 101) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 102) in
  let s_11 = ints_set(s_10, 311, 97) in
  let s_12 = ints_set(s_11, 312, 108) in
  let s_13 = ints_set(s_12, 313, 115) in
  let s_14 = ints_set(s_13, 314, 101) in
  let s_15 = ints_set(s_14, 315, 10) in
  let s_16 = ints_set(s_15, 316, 99) in
  let s_17 = ints_set(s_16, 317, 97) in
  let s_18 = ints_set(s_17, 318, 95) in
  let s_19 = ints_set(s_18, 319, 102) in
  let s_20 = ints_set(s_19, 320, 105) in
  let s_21 = ints_set(s_20, 321, 108) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 58) in
  let s_24 = ints_set(s_23, 324, 32) in
  let s_25 = ints_set(s_24, 325, 47) in
  let s_26 = ints_set(s_25, 326, 101) in
  let s_27 = ints_set(s_26, 327, 116) in
  let s_28 = ints_set(s_27, 328, 99) in
  let s_29 = ints_set(s_28, 329, 47) in
  let s_30 = ints_set(s_29, 330, 99) in
  let s_31 = ints_set(s_30, 331, 97) in
  let s_32 = ints_set(s_31, 332, 46) in
  let s_33 = ints_set(s_32, 333, 112) in
  let s_34 = ints_set(s_33, 334, 101) in
  let s_35 = ints_set(s_34, 335, 109) in
  let s_36 = ints_set(s_35, 336, 10) in
  record_vec(s_36, 8, 37, 1);

fn vec_9(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 99) in
  let s_1 = ints_set(s_0, 301, 101) in
  let s_2 = ints_set(s_1, 302, 114) in
  let s_3 = ints_set(s_2, 303, 116) in
  let s_4 = ints_set(s_3, 304, 95) in
  let s_5 = ints_set(s_4, 305, 102) in
  let s_6 = ints_set(s_5, 306, 105) in
  let s_7 = ints_set(s_6, 307, 108) in
  let s_8 = ints_set(s_7, 308, 101) in
  let s_9 = ints_set(s_8, 309, 58) in
  let s_10 = ints_set(s_9, 310, 32) in
  let s_11 = ints_set(s_10, 311, 47) in
  let s_12 = ints_set(s_11, 312, 101) in
  let s_13 = ints_set(s_12, 313, 116) in
  let s_14 = ints_set(s_13, 314, 99) in
  let s_15 = ints_set(s_14, 315, 47) in
  let s_16 = ints_set(s_15, 316, 99) in
  let s_17 = ints_set(s_16, 317, 101) in
  let s_18 = ints_set(s_17, 318, 114) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 46) in
  let s_21 = ints_set(s_20, 321, 112) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 109) in
  let s_24 = ints_set(s_23, 324, 10) in
  let s_25 = ints_set(s_24, 325, 104) in
  let s_26 = ints_set(s_25, 326, 101) in
  let s_27 = ints_set(s_26, 327, 97) in
  let s_28 = ints_set(s_27, 328, 100) in
  let s_29 = ints_set(s_28, 329, 101) in
  let s_30 = ints_set(s_29, 330, 114) in
  let s_31 = ints_set(s_30, 331, 115) in
  let s_32 = ints_set(s_31, 332, 58) in
  let s_33 = ints_set(s_32, 333, 32) in
  let s_34 = ints_set(s_33, 334, 47) in
  let s_35 = ints_set(s_34, 335, 101) in
  let s_36 = ints_set(s_35, 336, 116) in
  let s_37 = ints_set(s_36, 337, 99) in
  let s_38 = ints_set(s_37, 338, 47) in
  let s_39 = ints_set(s_38, 339, 107) in
  let s_40 = ints_set(s_39, 340, 101) in
  let s_41 = ints_set(s_40, 341, 121) in
  let s_42 = ints_set(s_41, 342, 46) in
  let s_43 = ints_set(s_42, 343, 112) in
  let s_44 = ints_set(s_43, 344, 101) in
  let s_45 = ints_set(s_44, 345, 109) in
  let s_46 = ints_set(s_45, 346, 10) in
  record_vec(s_46, 9, 47, 1);

fn vec_10(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 99) in
  let s_1 = ints_set(s_0, 301, 111) in
  let s_2 = ints_set(s_1, 302, 109) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 114) in
  let s_5 = ints_set(s_4, 305, 101) in
  let s_6 = ints_set(s_5, 306, 115) in
  let s_7 = ints_set(s_6, 307, 115) in
  let s_8 = ints_set(s_7, 308, 105) in
  let s_9 = ints_set(s_8, 309, 111) in
  let s_10 = ints_set(s_9, 310, 110) in
  let s_11 = ints_set(s_10, 311, 58) in
  let s_12 = ints_set(s_11, 312, 32) in
  let s_13 = ints_set(s_12, 313, 103) in
  let s_14 = ints_set(s_13, 314, 122) in
  let s_15 = ints_set(s_14, 315, 105) in
  let s_16 = ints_set(s_15, 316, 112) in
  let s_17 = ints_set(s_16, 317, 10) in
  record_vec(s_17, 10, 18, 1);

fn vec_11(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 115) in
  let s_13 = ints_set(s_12, 313, 101) in
  let s_14 = ints_set(s_13, 314, 99) in
  let s_15 = ints_set(s_14, 315, 114) in
  let s_16 = ints_set(s_15, 316, 101) in
  let s_17 = ints_set(s_16, 317, 116) in
  let s_18 = ints_set(s_17, 318, 95) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 111) in
  let s_21 = ints_set(s_20, 321, 107) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 110) in
  let s_24 = ints_set(s_23, 324, 58) in
  let s_25 = ints_set(s_24, 325, 32) in
  let s_26 = ints_set(s_25, 326, 98) in
  let s_27 = ints_set(s_26, 327, 10) in
  let s_28 = ints_set(s_27, 328, 97) in
  let s_29 = ints_set(s_28, 329, 112) in
  let s_30 = ints_set(s_29, 330, 105) in
  let s_31 = ints_set(s_30, 331, 95) in
  let s_32 = ints_set(s_31, 332, 107) in
  let s_33 = ints_set(s_32, 333, 101) in
  let s_34 = ints_set(s_33, 334, 121) in
  let s_35 = ints_set(s_34, 335, 58) in
  let s_36 = ints_set(s_35, 336, 32) in
  let s_37 = ints_set(s_36, 337, 99) in
  let s_38 = ints_set(s_37, 338, 10) in
  record_vec(s_38, 11, 39, 1);

fn vec_12(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 115) in
  let s_13 = ints_set(s_12, 313, 101) in
  let s_14 = ints_set(s_13, 314, 99) in
  let s_15 = ints_set(s_14, 315, 114) in
  let s_16 = ints_set(s_15, 316, 101) in
  let s_17 = ints_set(s_16, 317, 116) in
  let s_18 = ints_set(s_17, 318, 95) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 111) in
  let s_21 = ints_set(s_20, 321, 107) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 110) in
  let s_24 = ints_set(s_23, 324, 58) in
  let s_25 = ints_set(s_24, 325, 32) in
  let s_26 = ints_set(s_25, 326, 98) in
  let s_27 = ints_set(s_26, 327, 10) in
  let s_28 = ints_set(s_27, 328, 97) in
  let s_29 = ints_set(s_28, 329, 112) in
  let s_30 = ints_set(s_29, 330, 105) in
  let s_31 = ints_set(s_30, 331, 95) in
  let s_32 = ints_set(s_31, 332, 107) in
  let s_33 = ints_set(s_32, 333, 101) in
  let s_34 = ints_set(s_33, 334, 121) in
  let s_35 = ints_set(s_34, 335, 58) in
  let s_36 = ints_set(s_35, 336, 32) in
  let s_37 = ints_set(s_36, 337, 99) in
  let s_38 = ints_set(s_37, 338, 10) in
  let s_39 = ints_set(s_38, 339, 116) in
  let s_40 = ints_set(s_39, 340, 108) in
  let s_41 = ints_set(s_40, 341, 115) in
  let s_42 = ints_set(s_41, 342, 58) in
  let s_43 = ints_set(s_42, 343, 32) in
  let s_44 = ints_set(s_43, 344, 100) in
  let s_45 = ints_set(s_44, 345, 10) in
  record_vec(s_45, 12, 46, 1);

fn vec_13(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 116) in
  let s_1 = ints_set(s_0, 301, 105) in
  let s_2 = ints_set(s_1, 302, 109) in
  let s_3 = ints_set(s_2, 303, 101) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 117) in
  let s_6 = ints_set(s_5, 306, 116) in
  let s_7 = ints_set(s_6, 307, 58) in
  let s_8 = ints_set(s_7, 308, 32) in
  let s_9 = ints_set(s_8, 309, 101) in
  let s_10 = ints_set(s_9, 310, 10) in
  let s_11 = ints_set(s_10, 311, 115) in
  let s_12 = ints_set(s_11, 312, 101) in
  let s_13 = ints_set(s_12, 313, 110) in
  let s_14 = ints_set(s_13, 314, 100) in
  let s_15 = ints_set(s_14, 315, 105) in
  let s_16 = ints_set(s_15, 316, 110) in
  let s_17 = ints_set(s_16, 317, 103) in
  let s_18 = ints_set(s_17, 318, 95) in
  let s_19 = ints_set(s_18, 319, 113) in
  let s_20 = ints_set(s_19, 320, 117) in
  let s_21 = ints_set(s_20, 321, 101) in
  let s_22 = ints_set(s_21, 322, 117) in
  let s_23 = ints_set(s_22, 323, 101) in
  let s_24 = ints_set(s_23, 324, 58) in
  let s_25 = ints_set(s_24, 325, 32) in
  let s_26 = ints_set(s_25, 326, 102) in
  let s_27 = ints_set(s_26, 327, 10) in
  let s_28 = ints_set(s_27, 328, 114) in
  let s_29 = ints_set(s_28, 329, 101) in
  let s_30 = ints_set(s_29, 330, 116) in
  let s_31 = ints_set(s_30, 331, 114) in
  let s_32 = ints_set(s_31, 332, 121) in
  let s_33 = ints_set(s_32, 333, 95) in
  let s_34 = ints_set(s_33, 334, 111) in
  let s_35 = ints_set(s_34, 335, 110) in
  let s_36 = ints_set(s_35, 336, 95) in
  let s_37 = ints_set(s_36, 337, 102) in
  let s_38 = ints_set(s_37, 338, 97) in
  let s_39 = ints_set(s_38, 339, 105) in
  let s_40 = ints_set(s_39, 340, 108) in
  let s_41 = ints_set(s_40, 341, 117) in
  let s_42 = ints_set(s_41, 342, 114) in
  let s_43 = ints_set(s_42, 343, 101) in
  let s_44 = ints_set(s_43, 344, 58) in
  let s_45 = ints_set(s_44, 345, 32) in
  let s_46 = ints_set(s_45, 346, 103) in
  let s_47 = ints_set(s_46, 347, 10) in
  let s_48 = ints_set(s_47, 348, 105) in
  let s_49 = ints_set(s_48, 349, 110) in
  let s_50 = ints_set(s_49, 350, 115) in
  let s_51 = ints_set(s_50, 351, 101) in
  let s_52 = ints_set(s_51, 352, 99) in
  let s_53 = ints_set(s_52, 353, 117) in
  let s_54 = ints_set(s_53, 354, 114) in
  let s_55 = ints_set(s_54, 355, 101) in
  let s_56 = ints_set(s_55, 356, 58) in
  let s_57 = ints_set(s_56, 357, 32) in
  let s_58 = ints_set(s_57, 358, 104) in
  let s_59 = ints_set(s_58, 359, 10) in
  record_vec(s_59, 13, 60, 1);

fn vec_14(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 99) in
  let s_1 = ints_set(s_0, 301, 97) in
  let s_2 = ints_set(s_1, 302, 95) in
  let s_3 = ints_set(s_2, 303, 102) in
  let s_4 = ints_set(s_3, 304, 105) in
  let s_5 = ints_set(s_4, 305, 108) in
  let s_6 = ints_set(s_5, 306, 101) in
  let s_7 = ints_set(s_6, 307, 58) in
  let s_8 = ints_set(s_7, 308, 32) in
  let s_9 = ints_set(s_8, 309, 105) in
  let s_10 = ints_set(s_9, 310, 10) in
  let s_11 = ints_set(s_10, 311, 99) in
  let s_12 = ints_set(s_11, 312, 101) in
  let s_13 = ints_set(s_12, 313, 114) in
  let s_14 = ints_set(s_13, 314, 116) in
  let s_15 = ints_set(s_14, 315, 95) in
  let s_16 = ints_set(s_15, 316, 102) in
  let s_17 = ints_set(s_16, 317, 105) in
  let s_18 = ints_set(s_17, 318, 108) in
  let s_19 = ints_set(s_18, 319, 101) in
  let s_20 = ints_set(s_19, 320, 58) in
  let s_21 = ints_set(s_20, 321, 32) in
  let s_22 = ints_set(s_21, 322, 106) in
  let s_23 = ints_set(s_22, 323, 10) in
  let s_24 = ints_set(s_23, 324, 104) in
  let s_25 = ints_set(s_24, 325, 101) in
  let s_26 = ints_set(s_25, 326, 97) in
  let s_27 = ints_set(s_26, 327, 100) in
  let s_28 = ints_set(s_27, 328, 101) in
  let s_29 = ints_set(s_28, 329, 114) in
  let s_30 = ints_set(s_29, 330, 115) in
  let s_31 = ints_set(s_30, 331, 58) in
  let s_32 = ints_set(s_31, 332, 32) in
  let s_33 = ints_set(s_32, 333, 107) in
  let s_34 = ints_set(s_33, 334, 10) in
  let s_35 = ints_set(s_34, 335, 99) in
  let s_36 = ints_set(s_35, 336, 111) in
  let s_37 = ints_set(s_36, 337, 109) in
  let s_38 = ints_set(s_37, 338, 112) in
  let s_39 = ints_set(s_38, 339, 114) in
  let s_40 = ints_set(s_39, 340, 101) in
  let s_41 = ints_set(s_40, 341, 115) in
  let s_42 = ints_set(s_41, 342, 115) in
  let s_43 = ints_set(s_42, 343, 105) in
  let s_44 = ints_set(s_43, 344, 111) in
  let s_45 = ints_set(s_44, 345, 110) in
  let s_46 = ints_set(s_45, 346, 58) in
  let s_47 = ints_set(s_46, 347, 32) in
  let s_48 = ints_set(s_47, 348, 108) in
  let s_49 = ints_set(s_48, 349, 10) in
  record_vec(s_49, 14, 50, 1);

fn vec_15(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 104) in
  let s_11 = ints_set(s_10, 311, 116) in
  let s_12 = ints_set(s_11, 312, 116) in
  let s_13 = ints_set(s_12, 313, 112) in
  let s_14 = ints_set(s_13, 314, 58) in
  let s_15 = ints_set(s_14, 315, 47) in
  let s_16 = ints_set(s_15, 316, 47) in
  let s_17 = ints_set(s_16, 317, 49) in
  let s_18 = ints_set(s_17, 318, 50) in
  let s_19 = ints_set(s_18, 319, 55) in
  let s_20 = ints_set(s_19, 320, 46) in
  let s_21 = ints_set(s_20, 321, 48) in
  let s_22 = ints_set(s_21, 322, 46) in
  let s_23 = ints_set(s_22, 323, 48) in
  let s_24 = ints_set(s_23, 324, 46) in
  let s_25 = ints_set(s_24, 325, 49) in
  let s_26 = ints_set(s_25, 326, 58) in
  let s_27 = ints_set(s_26, 327, 52) in
  let s_28 = ints_set(s_27, 328, 51) in
  let s_29 = ints_set(s_28, 329, 49) in
  let s_30 = ints_set(s_29, 330, 56) in
  let s_31 = ints_set(s_30, 331, 10) in
  record_vec(s_31, 15, 32, 1);

fn vec_16(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 118) in
  let s_11 = ints_set(s_10, 311, 97) in
  let s_12 = ints_set(s_11, 312, 108) in
  let s_13 = ints_set(s_12, 313, 117) in
  let s_14 = ints_set(s_13, 314, 101) in
  let s_15 = ints_set(s_14, 315, 58) in
  let s_16 = ints_set(s_15, 316, 119) in
  let s_17 = ints_set(s_16, 317, 105) in
  let s_18 = ints_set(s_17, 318, 116) in
  let s_19 = ints_set(s_18, 319, 104) in
  let s_20 = ints_set(s_19, 320, 58) in
  let s_21 = ints_set(s_20, 321, 99) in
  let s_22 = ints_set(s_21, 322, 111) in
  let s_23 = ints_set(s_22, 323, 108) in
  let s_24 = ints_set(s_23, 324, 111) in
  let s_25 = ints_set(s_24, 325, 110) in
  let s_26 = ints_set(s_25, 326, 115) in
  let s_27 = ints_set(s_26, 327, 10) in
  record_vec(s_27, 16, 28, 1);

fn vec_17(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 118) in
  let s_11 = ints_set(s_10, 311, 97) in
  let s_12 = ints_set(s_11, 312, 108) in
  let s_13 = ints_set(s_12, 313, 117) in
  let s_14 = ints_set(s_13, 314, 101) in
  let s_15 = ints_set(s_14, 315, 32) in
  let s_16 = ints_set(s_15, 316, 119) in
  let s_17 = ints_set(s_16, 317, 105) in
  let s_18 = ints_set(s_17, 318, 116) in
  let s_19 = ints_set(s_18, 319, 104) in
  let s_20 = ints_set(s_19, 320, 32) in
  let s_21 = ints_set(s_20, 321, 115) in
  let s_22 = ints_set(s_21, 322, 112) in
  let s_23 = ints_set(s_22, 323, 97) in
  let s_24 = ints_set(s_23, 324, 99) in
  let s_25 = ints_set(s_24, 325, 101) in
  let s_26 = ints_set(s_25, 326, 115) in
  let s_27 = ints_set(s_26, 327, 10) in
  record_vec(s_27, 17, 28, 1);

fn vec_18(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 35) in
  let s_11 = ints_set(s_10, 311, 110) in
  let s_12 = ints_set(s_11, 312, 111) in
  let s_13 = ints_set(s_12, 313, 116) in
  let s_14 = ints_set(s_13, 314, 45) in
  let s_15 = ints_set(s_14, 315, 97) in
  let s_16 = ints_set(s_15, 316, 45) in
  let s_17 = ints_set(s_16, 317, 99) in
  let s_18 = ints_set(s_17, 318, 111) in
  let s_19 = ints_set(s_18, 319, 109) in
  let s_20 = ints_set(s_19, 320, 109) in
  let s_21 = ints_set(s_20, 321, 101) in
  let s_22 = ints_set(s_21, 322, 110) in
  let s_23 = ints_set(s_22, 323, 116) in
  let s_24 = ints_set(s_23, 324, 10) in
  record_vec(s_24, 18, 25, 1);

fn vec_19(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 10) in
  let s_1 = ints_set(s_0, 301, 10) in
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
  let s_12 = ints_set(s_11, 312, 120) in
  let s_13 = ints_set(s_12, 313, 10) in
  let s_14 = ints_set(s_13, 314, 10) in
  record_vec(s_14, 19, 15, 1);

fn vec_20(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 32) in
  let s_1 = ints_set(s_0, 301, 32) in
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
  let s_12 = ints_set(s_11, 312, 108) in
  let s_13 = ints_set(s_12, 313, 101) in
  let s_14 = ints_set(s_13, 314, 97) in
  let s_15 = ints_set(s_14, 315, 100) in
  let s_16 = ints_set(s_15, 316, 105) in
  let s_17 = ints_set(s_16, 317, 110) in
  let s_18 = ints_set(s_17, 318, 103) in
  let s_19 = ints_set(s_18, 319, 95) in
  let s_20 = ints_set(s_19, 320, 115) in
  let s_21 = ints_set(s_20, 321, 112) in
  let s_22 = ints_set(s_21, 322, 97) in
  let s_23 = ints_set(s_22, 323, 99) in
  let s_24 = ints_set(s_23, 324, 101) in
  let s_25 = ints_set(s_24, 325, 95) in
  let s_26 = ints_set(s_25, 326, 107) in
  let s_27 = ints_set(s_26, 327, 101) in
  let s_28 = ints_set(s_27, 328, 121) in
  let s_29 = ints_set(s_28, 329, 10) in
  record_vec(s_29, 20, 30, 1);

fn vec_21(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 120) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 35) in
  let s_13 = ints_set(s_12, 313, 32) in
  let s_14 = ints_set(s_13, 314, 109) in
  let s_15 = ints_set(s_14, 315, 105) in
  let s_16 = ints_set(s_15, 316, 100) in
  let s_17 = ints_set(s_16, 317, 10) in
  let s_18 = ints_set(s_17, 318, 99) in
  let s_19 = ints_set(s_18, 319, 111) in
  let s_20 = ints_set(s_19, 320, 109) in
  let s_21 = ints_set(s_20, 321, 112) in
  let s_22 = ints_set(s_21, 322, 114) in
  let s_23 = ints_set(s_22, 323, 101) in
  let s_24 = ints_set(s_23, 324, 115) in
  let s_25 = ints_set(s_24, 325, 115) in
  let s_26 = ints_set(s_25, 326, 105) in
  let s_27 = ints_set(s_26, 327, 111) in
  let s_28 = ints_set(s_27, 328, 110) in
  let s_29 = ints_set(s_28, 329, 58) in
  let s_30 = ints_set(s_29, 330, 32) in
  let s_31 = ints_set(s_30, 331, 122) in
  let s_32 = ints_set(s_31, 332, 115) in
  let s_33 = ints_set(s_32, 333, 116) in
  let s_34 = ints_set(s_33, 334, 100) in
  let s_35 = ints_set(s_34, 335, 10) in
  record_vec(s_35, 21, 36, 1);

fn vec_22(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 115) in
  let s_13 = ints_set(s_12, 313, 101) in
  let s_14 = ints_set(s_13, 314, 99) in
  let s_15 = ints_set(s_14, 315, 114) in
  let s_16 = ints_set(s_15, 316, 101) in
  let s_17 = ints_set(s_16, 317, 116) in
  let s_18 = ints_set(s_17, 318, 95) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 111) in
  let s_21 = ints_set(s_20, 321, 107) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 110) in
  let s_24 = ints_set(s_23, 324, 58) in
  let s_25 = ints_set(s_24, 325, 32) in
  let s_26 = ints_set(s_25, 326, 98) in
  let s_27 = ints_set(s_26, 327, 10) in
  let s_28 = ints_set(s_27, 328, 97) in
  let s_29 = ints_set(s_28, 329, 112) in
  let s_30 = ints_set(s_29, 330, 105) in
  let s_31 = ints_set(s_30, 331, 95) in
  let s_32 = ints_set(s_31, 332, 107) in
  let s_33 = ints_set(s_32, 333, 101) in
  let s_34 = ints_set(s_33, 334, 121) in
  let s_35 = ints_set(s_34, 335, 58) in
  let s_36 = ints_set(s_35, 336, 32) in
  let s_37 = ints_set(s_36, 337, 99) in
  let s_38 = ints_set(s_37, 338, 10) in
  let s_39 = ints_set(s_38, 339, 116) in
  let s_40 = ints_set(s_39, 340, 108) in
  let s_41 = ints_set(s_40, 341, 115) in
  let s_42 = ints_set(s_41, 342, 58) in
  let s_43 = ints_set(s_42, 343, 32) in
  let s_44 = ints_set(s_43, 344, 100) in
  let s_45 = ints_set(s_44, 345, 10) in
  let s_46 = ints_set(s_45, 346, 116) in
  let s_47 = ints_set(s_46, 347, 105) in
  let s_48 = ints_set(s_47, 348, 109) in
  let s_49 = ints_set(s_48, 349, 101) in
  let s_50 = ints_set(s_49, 350, 111) in
  let s_51 = ints_set(s_50, 351, 117) in
  let s_52 = ints_set(s_51, 352, 116) in
  let s_53 = ints_set(s_52, 353, 58) in
  let s_54 = ints_set(s_53, 354, 32) in
  let s_55 = ints_set(s_54, 355, 101) in
  let s_56 = ints_set(s_55, 356, 10) in
  let s_57 = ints_set(s_56, 357, 115) in
  let s_58 = ints_set(s_57, 358, 101) in
  let s_59 = ints_set(s_58, 359, 110) in
  let s_60 = ints_set(s_59, 360, 100) in
  let s_61 = ints_set(s_60, 361, 105) in
  let s_62 = ints_set(s_61, 362, 110) in
  let s_63 = ints_set(s_62, 363, 103) in
  let s_64 = ints_set(s_63, 364, 95) in
  let s_65 = ints_set(s_64, 365, 113) in
  let s_66 = ints_set(s_65, 366, 117) in
  let s_67 = ints_set(s_66, 367, 101) in
  let s_68 = ints_set(s_67, 368, 117) in
  let s_69 = ints_set(s_68, 369, 101) in
  let s_70 = ints_set(s_69, 370, 58) in
  let s_71 = ints_set(s_70, 371, 32) in
  let s_72 = ints_set(s_71, 372, 102) in
  let s_73 = ints_set(s_72, 373, 10) in
  record_vec(s_73, 22, 74, 1);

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
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 101) in
  let s_13 = ints_set(s_12, 313, 110) in
  let s_14 = ints_set(s_13, 314, 100) in
  let s_15 = ints_set(s_14, 315, 112) in
  let s_16 = ints_set(s_15, 316, 111) in
  let s_17 = ints_set(s_16, 317, 105) in
  let s_18 = ints_set(s_17, 318, 110) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 58) in
  let s_21 = ints_set(s_20, 321, 32) in
  let s_22 = ints_set(s_21, 322, 98) in
  let s_23 = ints_set(s_22, 323, 10) in
  record_vec(s_23, 24, 24, 0);

fn vec_25(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 115) in
  let s_1 = ints_set(s_0, 301, 101) in
  let s_2 = ints_set(s_1, 302, 99) in
  let s_3 = ints_set(s_2, 303, 114) in
  let s_4 = ints_set(s_3, 304, 101) in
  let s_5 = ints_set(s_4, 305, 116) in
  let s_6 = ints_set(s_5, 306, 95) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 111) in
  let s_9 = ints_set(s_8, 309, 107) in
  let s_10 = ints_set(s_9, 310, 101) in
  let s_11 = ints_set(s_10, 311, 110) in
  let s_12 = ints_set(s_11, 312, 58) in
  let s_13 = ints_set(s_12, 313, 32) in
  let s_14 = ints_set(s_13, 314, 97) in
  let s_15 = ints_set(s_14, 315, 10) in
  let s_16 = ints_set(s_15, 316, 115) in
  let s_17 = ints_set(s_16, 317, 101) in
  let s_18 = ints_set(s_17, 318, 99) in
  let s_19 = ints_set(s_18, 319, 114) in
  let s_20 = ints_set(s_19, 320, 101) in
  let s_21 = ints_set(s_20, 321, 116) in
  let s_22 = ints_set(s_21, 322, 95) in
  let s_23 = ints_set(s_22, 323, 116) in
  let s_24 = ints_set(s_23, 324, 111) in
  let s_25 = ints_set(s_24, 325, 107) in
  let s_26 = ints_set(s_25, 326, 101) in
  let s_27 = ints_set(s_26, 327, 110) in
  let s_28 = ints_set(s_27, 328, 58) in
  let s_29 = ints_set(s_28, 329, 32) in
  let s_30 = ints_set(s_29, 330, 98) in
  let s_31 = ints_set(s_30, 331, 10) in
  record_vec(s_31, 25, 32, 0);

fn vec_26(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 97) in
  let s_1 = ints_set(s_0, 301, 112) in
  let s_2 = ints_set(s_1, 302, 105) in
  let s_3 = ints_set(s_2, 303, 95) in
  let s_4 = ints_set(s_3, 304, 107) in
  let s_5 = ints_set(s_4, 305, 101) in
  let s_6 = ints_set(s_5, 306, 121) in
  let s_7 = ints_set(s_6, 307, 58) in
  let s_8 = ints_set(s_7, 308, 32) in
  let s_9 = ints_set(s_8, 309, 97) in
  let s_10 = ints_set(s_9, 310, 10) in
  let s_11 = ints_set(s_10, 311, 97) in
  let s_12 = ints_set(s_11, 312, 112) in
  let s_13 = ints_set(s_12, 313, 105) in
  let s_14 = ints_set(s_13, 314, 95) in
  let s_15 = ints_set(s_14, 315, 107) in
  let s_16 = ints_set(s_15, 316, 101) in
  let s_17 = ints_set(s_16, 317, 121) in
  let s_18 = ints_set(s_17, 318, 58) in
  let s_19 = ints_set(s_18, 319, 32) in
  let s_20 = ints_set(s_19, 320, 98) in
  let s_21 = ints_set(s_20, 321, 10) in
  record_vec(s_21, 26, 22, 0);

fn vec_27(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 116) in
  let s_1 = ints_set(s_0, 301, 108) in
  let s_2 = ints_set(s_1, 302, 115) in
  let s_3 = ints_set(s_2, 303, 58) in
  let s_4 = ints_set(s_3, 304, 32) in
  let s_5 = ints_set(s_4, 305, 97) in
  let s_6 = ints_set(s_5, 306, 10) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 108) in
  let s_9 = ints_set(s_8, 309, 115) in
  let s_10 = ints_set(s_9, 310, 58) in
  let s_11 = ints_set(s_10, 311, 32) in
  let s_12 = ints_set(s_11, 312, 98) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 27, 14, 0);

fn vec_28(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 99) in
  let s_1 = ints_set(s_0, 301, 111) in
  let s_2 = ints_set(s_1, 302, 109) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 114) in
  let s_5 = ints_set(s_4, 305, 101) in
  let s_6 = ints_set(s_5, 306, 115) in
  let s_7 = ints_set(s_6, 307, 115) in
  let s_8 = ints_set(s_7, 308, 105) in
  let s_9 = ints_set(s_8, 309, 111) in
  let s_10 = ints_set(s_9, 310, 110) in
  let s_11 = ints_set(s_10, 311, 58) in
  let s_12 = ints_set(s_11, 312, 32) in
  let s_13 = ints_set(s_12, 313, 97) in
  let s_14 = ints_set(s_13, 314, 10) in
  let s_15 = ints_set(s_14, 315, 99) in
  let s_16 = ints_set(s_15, 316, 111) in
  let s_17 = ints_set(s_16, 317, 109) in
  let s_18 = ints_set(s_17, 318, 112) in
  let s_19 = ints_set(s_18, 319, 114) in
  let s_20 = ints_set(s_19, 320, 101) in
  let s_21 = ints_set(s_20, 321, 115) in
  let s_22 = ints_set(s_21, 322, 115) in
  let s_23 = ints_set(s_22, 323, 105) in
  let s_24 = ints_set(s_23, 324, 111) in
  let s_25 = ints_set(s_24, 325, 110) in
  let s_26 = ints_set(s_25, 326, 58) in
  let s_27 = ints_set(s_26, 327, 32) in
  let s_28 = ints_set(s_27, 328, 98) in
  let s_29 = ints_set(s_28, 329, 10) in
  record_vec(s_29, 28, 30, 0);

fn vec_29(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 9) in
  let s_13 = ints_set(s_12, 313, 115) in
  let s_14 = ints_set(s_13, 314, 101) in
  let s_15 = ints_set(s_14, 315, 99) in
  let s_16 = ints_set(s_15, 316, 114) in
  let s_17 = ints_set(s_16, 317, 101) in
  let s_18 = ints_set(s_17, 318, 116) in
  let s_19 = ints_set(s_18, 319, 95) in
  let s_20 = ints_set(s_19, 320, 116) in
  let s_21 = ints_set(s_20, 321, 111) in
  let s_22 = ints_set(s_21, 322, 107) in
  let s_23 = ints_set(s_22, 323, 101) in
  let s_24 = ints_set(s_23, 324, 110) in
  let s_25 = ints_set(s_24, 325, 58) in
  let s_26 = ints_set(s_25, 326, 32) in
  let s_27 = ints_set(s_26, 327, 98) in
  let s_28 = ints_set(s_27, 328, 10) in
  record_vec(s_28, 29, 29, 0);

fn vec_30(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 9) in
  let s_1 = ints_set(s_0, 301, 101) in
  let s_2 = ints_set(s_1, 302, 110) in
  let s_3 = ints_set(s_2, 303, 100) in
  let s_4 = ints_set(s_3, 304, 112) in
  let s_5 = ints_set(s_4, 305, 111) in
  let s_6 = ints_set(s_5, 306, 105) in
  let s_7 = ints_set(s_6, 307, 110) in
  let s_8 = ints_set(s_7, 308, 116) in
  let s_9 = ints_set(s_8, 309, 58) in
  let s_10 = ints_set(s_9, 310, 32) in
  let s_11 = ints_set(s_10, 311, 97) in
  let s_12 = ints_set(s_11, 312, 10) in
  record_vec(s_12, 30, 13, 0);

fn vec_31(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 9) in
  let s_10 = ints_set(s_9, 310, 118) in
  let s_11 = ints_set(s_10, 311, 97) in
  let s_12 = ints_set(s_11, 312, 108) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 31, 14, 0);

fn vec_32(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 8) in
  let s_12 = ints_set(s_11, 312, 98) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 32, 14, 0);

fn vec_33(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 1) in
  let s_12 = ints_set(s_11, 312, 98) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 33, 14, 0);

fn vec_34(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 127) in
  let s_12 = ints_set(s_11, 312, 98) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 34, 14, 0);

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
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 98) in
  let s_13 = ints_set(s_12, 313, 97) in
  let s_14 = ints_set(s_13, 314, 100) in
  let s_15 = ints_set(s_14, 315, 95) in
  let s_16 = ints_set(s_15, 316, 107) in
  let s_17 = ints_set(s_16, 317, 101) in
  let s_18 = ints_set(s_17, 318, 121) in
  let s_19 = ints_set(s_18, 319, 58) in
  let s_20 = ints_set(s_19, 320, 32) in
  let s_21 = ints_set(s_20, 321, 98) in
  let s_22 = ints_set(s_21, 322, 10) in
  record_vec(s_22, 39, 23, 0);

fn vec_40(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 13) in
  let s_12 = ints_set(s_11, 312, 10) in
  let s_13 = ints_set(s_12, 313, 98) in
  let s_14 = ints_set(s_13, 314, 97) in
  let s_15 = ints_set(s_14, 315, 100) in
  let s_16 = ints_set(s_15, 316, 95) in
  let s_17 = ints_set(s_16, 317, 107) in
  let s_18 = ints_set(s_17, 318, 101) in
  let s_19 = ints_set(s_18, 319, 121) in
  let s_20 = ints_set(s_19, 320, 58) in
  let s_21 = ints_set(s_20, 321, 32) in
  let s_22 = ints_set(s_21, 322, 98) in
  let s_23 = ints_set(s_22, 323, 13) in
  let s_24 = ints_set(s_23, 324, 10) in
  record_vec(s_24, 40, 25, 0);

fn vec_41(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 115) in
  let s_13 = ints_set(s_12, 313, 101) in
  let s_14 = ints_set(s_13, 314, 99) in
  let s_15 = ints_set(s_14, 315, 114) in
  let s_16 = ints_set(s_15, 316, 101) in
  let s_17 = ints_set(s_16, 317, 116) in
  let s_18 = ints_set(s_17, 318, 95) in
  let s_19 = ints_set(s_18, 319, 116) in
  let s_20 = ints_set(s_19, 320, 111) in
  let s_21 = ints_set(s_20, 321, 107) in
  let s_22 = ints_set(s_21, 322, 101) in
  let s_23 = ints_set(s_22, 323, 110) in
  let s_24 = ints_set(s_23, 324, 58) in
  let s_25 = ints_set(s_24, 325, 32) in
  let s_26 = ints_set(s_25, 326, 98) in
  let s_27 = ints_set(s_26, 327, 10) in
  let s_28 = ints_set(s_27, 328, 101) in
  let s_29 = ints_set(s_28, 329, 110) in
  let s_30 = ints_set(s_29, 330, 100) in
  let s_31 = ints_set(s_30, 331, 112) in
  let s_32 = ints_set(s_31, 332, 111) in
  let s_33 = ints_set(s_32, 333, 105) in
  let s_34 = ints_set(s_33, 334, 110) in
  let s_35 = ints_set(s_34, 335, 116) in
  let s_36 = ints_set(s_35, 336, 58) in
  let s_37 = ints_set(s_36, 337, 32) in
  let s_38 = ints_set(s_37, 338, 99) in
  let s_39 = ints_set(s_38, 339, 10) in
  record_vec(s_39, 41, 40, 0);

fn vec_42(s: ints) -> ints =
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 10) in
  let s_12 = ints_set(s_11, 312, 99) in
  let s_13 = ints_set(s_12, 313, 111) in
  let s_14 = ints_set(s_13, 314, 109) in
  let s_15 = ints_set(s_14, 315, 112) in
  let s_16 = ints_set(s_15, 316, 114) in
  let s_17 = ints_set(s_16, 317, 101) in
  let s_18 = ints_set(s_17, 318, 115) in
  let s_19 = ints_set(s_18, 319, 115) in
  let s_20 = ints_set(s_19, 320, 105) in
  let s_21 = ints_set(s_20, 321, 111) in
  let s_22 = ints_set(s_21, 322, 110) in
  let s_23 = ints_set(s_22, 323, 58) in
  let s_24 = ints_set(s_23, 324, 32) in
  let s_25 = ints_set(s_24, 325, 98) in
  let s_26 = ints_set(s_25, 326, 10) in
  let s_27 = ints_set(s_26, 327, 99) in
  let s_28 = ints_set(s_27, 328, 111) in
  let s_29 = ints_set(s_28, 329, 109) in
  let s_30 = ints_set(s_29, 330, 112) in
  let s_31 = ints_set(s_30, 331, 114) in
  let s_32 = ints_set(s_31, 332, 101) in
  let s_33 = ints_set(s_32, 333, 115) in
  let s_34 = ints_set(s_33, 334, 115) in
  let s_35 = ints_set(s_34, 335, 105) in
  let s_36 = ints_set(s_35, 336, 111) in
  let s_37 = ints_set(s_36, 337, 110) in
  let s_38 = ints_set(s_37, 338, 58) in
  let s_39 = ints_set(s_38, 339, 32) in
  let s_40 = ints_set(s_39, 340, 99) in
  let s_41 = ints_set(s_40, 341, 10) in
  record_vec(s_41, 42, 42, 0);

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
  let s_0 = ints_set(s, 300, 101) in
  let s_1 = ints_set(s_0, 301, 110) in
  let s_2 = ints_set(s_1, 302, 100) in
  let s_3 = ints_set(s_2, 303, 112) in
  let s_4 = ints_set(s_3, 304, 111) in
  let s_5 = ints_set(s_4, 305, 105) in
  let s_6 = ints_set(s_5, 306, 110) in
  let s_7 = ints_set(s_6, 307, 116) in
  let s_8 = ints_set(s_7, 308, 58) in
  let s_9 = ints_set(s_8, 309, 32) in
  let s_10 = ints_set(s_9, 310, 97) in
  let s_11 = ints_set(s_10, 311, 0) in
  let s_12 = ints_set(s_11, 312, 98) in
  let s_13 = ints_set(s_12, 313, 10) in
  record_vec(s_13, 45, 14, 0);

fn run_all(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1480933712) in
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
