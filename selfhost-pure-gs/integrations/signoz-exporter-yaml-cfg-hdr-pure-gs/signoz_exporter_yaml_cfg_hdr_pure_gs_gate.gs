// signoz_exporter_yaml_cfg_hdr_pure_gs_gate.gs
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
  ((klen == 7) && (ints_get(s, 200, 0) == 97) && (ints_get(s, 201, 0) == 112) && (ints_get(s, 202, 0) == 105) && (ints_get(s, 203, 0) == 95) && (ints_get(s, 204, 0) == 107) && (ints_get(s, 205, 0) == 101) && (ints_get(s, 206, 0) == 121)) ? 2 :
  ((klen == 12) && (ints_get(s, 200, 0) == 115) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 114) && (ints_get(s, 203, 0) == 118) && (ints_get(s, 204, 0) == 105) && (ints_get(s, 205, 0) == 99) && (ints_get(s, 206, 0) == 101) && (ints_get(s, 207, 0) == 95) && (ints_get(s, 208, 0) == 110) && (ints_get(s, 209, 0) == 97) && (ints_get(s, 210, 0) == 109) && (ints_get(s, 211, 0) == 101)) ? 3 :
  ((klen == 11) && (ints_get(s, 200, 0) == 101) && (ints_get(s, 201, 0) == 110) && (ints_get(s, 202, 0) == 118) && (ints_get(s, 203, 0) == 105) && (ints_get(s, 204, 0) == 114) && (ints_get(s, 205, 0) == 111) && (ints_get(s, 206, 0) == 110) && (ints_get(s, 207, 0) == 109) && (ints_get(s, 208, 0) == 101) && (ints_get(s, 209, 0) == 110) && (ints_get(s, 210, 0) == 116)) ? 4 :
  ((klen == 13) && (ints_get(s, 200, 0) == 105) && (ints_get(s, 201, 0) == 110) && (ints_get(s, 202, 0) == 103) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 115) && (ints_get(s, 205, 0) == 116) && (ints_get(s, 206, 0) == 105) && (ints_get(s, 207, 0) == 111) && (ints_get(s, 208, 0) == 110) && (ints_get(s, 209, 0) == 95) && (ints_get(s, 210, 0) == 107) && (ints_get(s, 211, 0) == 101) && (ints_get(s, 212, 0) == 121)) ? 5 :
  ((klen == 10) && (ints_get(s, 200, 0) == 98) && (ints_get(s, 201, 0) == 97) && (ints_get(s, 202, 0) == 116) && (ints_get(s, 203, 0) == 99) && (ints_get(s, 204, 0) == 104) && (ints_get(s, 205, 0) == 95) && (ints_get(s, 206, 0) == 115) && (ints_get(s, 207, 0) == 105) && (ints_get(s, 208, 0) == 122) && (ints_get(s, 209, 0) == 101)) ? 6 :
  ((klen == 14) && (ints_get(s, 200, 0) == 102) && (ints_get(s, 201, 0) == 108) && (ints_get(s, 202, 0) == 117) && (ints_get(s, 203, 0) == 115) && (ints_get(s, 204, 0) == 104) && (ints_get(s, 205, 0) == 95) && (ints_get(s, 206, 0) == 105) && (ints_get(s, 207, 0) == 110) && (ints_get(s, 208, 0) == 116) && (ints_get(s, 209, 0) == 101) && (ints_get(s, 210, 0) == 114) && (ints_get(s, 211, 0) == 118) && (ints_get(s, 212, 0) == 97) && (ints_get(s, 213, 0) == 108)) ? 7 :
  ((klen == 7) && (ints_get(s, 200, 0) == 116) && (ints_get(s, 201, 0) == 105) && (ints_get(s, 202, 0) == 109) && (ints_get(s, 203, 0) == 101) && (ints_get(s, 204, 0) == 111) && (ints_get(s, 205, 0) == 117) && (ints_get(s, 206, 0) == 116)) ? 8 :
  ((klen == 11) && (ints_get(s, 200, 0) == 99) && (ints_get(s, 201, 0) == 111) && (ints_get(s, 202, 0) == 109) && (ints_get(s, 203, 0) == 112) && (ints_get(s, 204, 0) == 114) && (ints_get(s, 205, 0) == 101) && (ints_get(s, 206, 0) == 115) && (ints_get(s, 207, 0) == 115) && (ints_get(s, 208, 0) == 105) && (ints_get(s, 209, 0) == 111) && (ints_get(s, 210, 0) == 110)) ? 9 :
  ((klen == 12) && (ints_get(s, 200, 0) == 116) && (ints_get(s, 201, 0) == 108) && (ints_get(s, 202, 0) == 115) && (ints_get(s, 203, 0) == 95) && (ints_get(s, 204, 0) == 105) && (ints_get(s, 205, 0) == 110) && (ints_get(s, 206, 0) == 115) && (ints_get(s, 207, 0) == 101) && (ints_get(s, 208, 0) == 99) && (ints_get(s, 209, 0) == 117) && (ints_get(s, 210, 0) == 114) && (ints_get(s, 211, 0) == 101)) ? 10 :
  ((klen == 7) && (ints_get(s, 200, 0) == 104) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 97) && (ints_get(s, 203, 0) == 100) && (ints_get(s, 204, 0) == 101) && (ints_get(s, 205, 0) == 114) && (ints_get(s, 206, 0) == 115)) ? 11 :
  ((klen == 13) && (ints_get(s, 200, 0) == 114) && (ints_get(s, 201, 0) == 101) && (ints_get(s, 202, 0) == 116) && (ints_get(s, 203, 0) == 114) && (ints_get(s, 204, 0) == 121) && (ints_get(s, 205, 0) == 95) && (ints_get(s, 206, 0) == 101) && (ints_get(s, 207, 0) == 110) && (ints_get(s, 208, 0) == 97) && (ints_get(s, 209, 0) == 98) && (ints_get(s, 210, 0) == 108) && (ints_get(s, 211, 0) == 101) && (ints_get(s, 212, 0) == 100)) ? 12 :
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
  record_vec(s, 0, 0, 1);

fn vec_1(s: ints) -> ints =
  let v1_0 = ints_set(s, 300, 35) in
  let v1_1 = ints_set(v1_0, 301, 32) in
  let v1_2 = ints_set(v1_1, 302, 115) in
  let v1_3 = ints_set(v1_2, 303, 105) in
  let v1_4 = ints_set(v1_3, 304, 103) in
  let v1_5 = ints_set(v1_4, 305, 110) in
  let v1_6 = ints_set(v1_5, 306, 111) in
  let v1_7 = ints_set(v1_6, 307, 122) in
  let v1_8 = ints_set(v1_7, 308, 32) in
  let v1_9 = ints_set(v1_8, 309, 99) in
  let v1_10 = ints_set(v1_9, 310, 111) in
  let v1_11 = ints_set(v1_10, 311, 110) in
  let v1_12 = ints_set(v1_11, 312, 102) in
  let v1_13 = ints_set(v1_12, 313, 105) in
  let v1_14 = ints_set(v1_13, 314, 103) in
  let v1_15 = ints_set(v1_14, 315, 10) in
  record_vec(v1_15, 1, 16, 1);

fn vec_2(s: ints) -> ints =
  let v2_0 = ints_set(s, 300, 35) in
  let v2_1 = ints_set(v2_0, 301, 32) in
  let v2_2 = ints_set(v2_1, 302, 99) in
  let v2_3 = ints_set(v2_2, 303, 111) in
  let v2_4 = ints_set(v2_3, 304, 109) in
  let v2_5 = ints_set(v2_4, 305, 109) in
  let v2_6 = ints_set(v2_5, 306, 101) in
  let v2_7 = ints_set(v2_6, 307, 110) in
  let v2_8 = ints_set(v2_7, 308, 116) in
  let v2_9 = ints_set(v2_8, 309, 13) in
  let v2_10 = ints_set(v2_9, 310, 10) in
  record_vec(v2_10, 2, 11, 1);

fn vec_3(s: ints) -> ints =
  let v3_0 = ints_set(s, 300, 101) in
  let v3_1 = ints_set(v3_0, 301, 110) in
  let v3_2 = ints_set(v3_1, 302, 100) in
  let v3_3 = ints_set(v3_2, 303, 112) in
  let v3_4 = ints_set(v3_3, 304, 111) in
  let v3_5 = ints_set(v3_4, 305, 105) in
  let v3_6 = ints_set(v3_5, 306, 110) in
  let v3_7 = ints_set(v3_6, 307, 116) in
  let v3_8 = ints_set(v3_7, 308, 58) in
  let v3_9 = ints_set(v3_8, 309, 10) in
  record_vec(v3_9, 3, 10, 1);

fn vec_4(s: ints) -> ints =
  let v4_0 = ints_set(s, 300, 97) in
  let v4_1 = ints_set(v4_0, 301, 112) in
  let v4_2 = ints_set(v4_1, 302, 105) in
  let v4_3 = ints_set(v4_2, 303, 95) in
  let v4_4 = ints_set(v4_3, 304, 107) in
  let v4_5 = ints_set(v4_4, 305, 101) in
  let v4_6 = ints_set(v4_5, 306, 121) in
  let v4_7 = ints_set(v4_6, 307, 58) in
  let v4_8 = ints_set(v4_7, 308, 10) in
  record_vec(v4_8, 4, 9, 1);

fn vec_5(s: ints) -> ints =
  let v5_0 = ints_set(s, 300, 115) in
  let v5_1 = ints_set(v5_0, 301, 101) in
  let v5_2 = ints_set(v5_1, 302, 114) in
  let v5_3 = ints_set(v5_2, 303, 118) in
  let v5_4 = ints_set(v5_3, 304, 105) in
  let v5_5 = ints_set(v5_4, 305, 99) in
  let v5_6 = ints_set(v5_5, 306, 101) in
  let v5_7 = ints_set(v5_6, 307, 95) in
  let v5_8 = ints_set(v5_7, 308, 110) in
  let v5_9 = ints_set(v5_8, 309, 97) in
  let v5_10 = ints_set(v5_9, 310, 109) in
  let v5_11 = ints_set(v5_10, 311, 101) in
  let v5_12 = ints_set(v5_11, 312, 58) in
  let v5_13 = ints_set(v5_12, 313, 10) in
  record_vec(v5_13, 5, 14, 1);

fn vec_6(s: ints) -> ints =
  let v6_0 = ints_set(s, 300, 101) in
  let v6_1 = ints_set(v6_0, 301, 110) in
  let v6_2 = ints_set(v6_1, 302, 118) in
  let v6_3 = ints_set(v6_2, 303, 105) in
  let v6_4 = ints_set(v6_3, 304, 114) in
  let v6_5 = ints_set(v6_4, 305, 111) in
  let v6_6 = ints_set(v6_5, 306, 110) in
  let v6_7 = ints_set(v6_6, 307, 109) in
  let v6_8 = ints_set(v6_7, 308, 101) in
  let v6_9 = ints_set(v6_8, 309, 110) in
  let v6_10 = ints_set(v6_9, 310, 116) in
  let v6_11 = ints_set(v6_10, 311, 58) in
  let v6_12 = ints_set(v6_11, 312, 10) in
  record_vec(v6_12, 6, 13, 1);

fn vec_7(s: ints) -> ints =
  let v7_0 = ints_set(s, 300, 105) in
  let v7_1 = ints_set(v7_0, 301, 110) in
  let v7_2 = ints_set(v7_1, 302, 103) in
  let v7_3 = ints_set(v7_2, 303, 101) in
  let v7_4 = ints_set(v7_3, 304, 115) in
  let v7_5 = ints_set(v7_4, 305, 116) in
  let v7_6 = ints_set(v7_5, 306, 105) in
  let v7_7 = ints_set(v7_6, 307, 111) in
  let v7_8 = ints_set(v7_7, 308, 110) in
  let v7_9 = ints_set(v7_8, 309, 95) in
  let v7_10 = ints_set(v7_9, 310, 107) in
  let v7_11 = ints_set(v7_10, 311, 101) in
  let v7_12 = ints_set(v7_11, 312, 121) in
  let v7_13 = ints_set(v7_12, 313, 58) in
  let v7_14 = ints_set(v7_13, 314, 10) in
  record_vec(v7_14, 7, 15, 1);

fn vec_8(s: ints) -> ints =
  let v8_0 = ints_set(s, 300, 98) in
  let v8_1 = ints_set(v8_0, 301, 97) in
  let v8_2 = ints_set(v8_1, 302, 116) in
  let v8_3 = ints_set(v8_2, 303, 99) in
  let v8_4 = ints_set(v8_3, 304, 104) in
  let v8_5 = ints_set(v8_4, 305, 95) in
  let v8_6 = ints_set(v8_5, 306, 115) in
  let v8_7 = ints_set(v8_6, 307, 105) in
  let v8_8 = ints_set(v8_7, 308, 122) in
  let v8_9 = ints_set(v8_8, 309, 101) in
  let v8_10 = ints_set(v8_9, 310, 58) in
  let v8_11 = ints_set(v8_10, 311, 10) in
  record_vec(v8_11, 8, 12, 1);

fn vec_9(s: ints) -> ints =
  let v9_0 = ints_set(s, 300, 102) in
  let v9_1 = ints_set(v9_0, 301, 108) in
  let v9_2 = ints_set(v9_1, 302, 117) in
  let v9_3 = ints_set(v9_2, 303, 115) in
  let v9_4 = ints_set(v9_3, 304, 104) in
  let v9_5 = ints_set(v9_4, 305, 95) in
  let v9_6 = ints_set(v9_5, 306, 105) in
  let v9_7 = ints_set(v9_6, 307, 110) in
  let v9_8 = ints_set(v9_7, 308, 116) in
  let v9_9 = ints_set(v9_8, 309, 101) in
  let v9_10 = ints_set(v9_9, 310, 114) in
  let v9_11 = ints_set(v9_10, 311, 118) in
  let v9_12 = ints_set(v9_11, 312, 97) in
  let v9_13 = ints_set(v9_12, 313, 108) in
  let v9_14 = ints_set(v9_13, 314, 58) in
  let v9_15 = ints_set(v9_14, 315, 10) in
  record_vec(v9_15, 9, 16, 1);

fn vec_10(s: ints) -> ints =
  let v10_0 = ints_set(s, 300, 116) in
  let v10_1 = ints_set(v10_0, 301, 105) in
  let v10_2 = ints_set(v10_1, 302, 109) in
  let v10_3 = ints_set(v10_2, 303, 101) in
  let v10_4 = ints_set(v10_3, 304, 111) in
  let v10_5 = ints_set(v10_4, 305, 117) in
  let v10_6 = ints_set(v10_5, 306, 116) in
  let v10_7 = ints_set(v10_6, 307, 58) in
  let v10_8 = ints_set(v10_7, 308, 10) in
  record_vec(v10_8, 10, 9, 1);

fn vec_11(s: ints) -> ints =
  let v11_0 = ints_set(s, 300, 99) in
  let v11_1 = ints_set(v11_0, 301, 111) in
  let v11_2 = ints_set(v11_1, 302, 109) in
  let v11_3 = ints_set(v11_2, 303, 112) in
  let v11_4 = ints_set(v11_3, 304, 114) in
  let v11_5 = ints_set(v11_4, 305, 101) in
  let v11_6 = ints_set(v11_5, 306, 115) in
  let v11_7 = ints_set(v11_6, 307, 115) in
  let v11_8 = ints_set(v11_7, 308, 105) in
  let v11_9 = ints_set(v11_8, 309, 111) in
  let v11_10 = ints_set(v11_9, 310, 110) in
  let v11_11 = ints_set(v11_10, 311, 58) in
  let v11_12 = ints_set(v11_11, 312, 10) in
  record_vec(v11_12, 11, 13, 1);

fn vec_12(s: ints) -> ints =
  let v12_0 = ints_set(s, 300, 116) in
  let v12_1 = ints_set(v12_0, 301, 108) in
  let v12_2 = ints_set(v12_1, 302, 115) in
  let v12_3 = ints_set(v12_2, 303, 95) in
  let v12_4 = ints_set(v12_3, 304, 105) in
  let v12_5 = ints_set(v12_4, 305, 110) in
  let v12_6 = ints_set(v12_5, 306, 115) in
  let v12_7 = ints_set(v12_6, 307, 101) in
  let v12_8 = ints_set(v12_7, 308, 99) in
  let v12_9 = ints_set(v12_8, 309, 117) in
  let v12_10 = ints_set(v12_9, 310, 114) in
  let v12_11 = ints_set(v12_10, 311, 101) in
  let v12_12 = ints_set(v12_11, 312, 58) in
  let v12_13 = ints_set(v12_12, 313, 10) in
  record_vec(v12_13, 12, 14, 1);

fn vec_13(s: ints) -> ints =
  let v13_0 = ints_set(s, 300, 104) in
  let v13_1 = ints_set(v13_0, 301, 101) in
  let v13_2 = ints_set(v13_1, 302, 97) in
  let v13_3 = ints_set(v13_2, 303, 100) in
  let v13_4 = ints_set(v13_3, 304, 101) in
  let v13_5 = ints_set(v13_4, 305, 114) in
  let v13_6 = ints_set(v13_5, 306, 115) in
  let v13_7 = ints_set(v13_6, 307, 58) in
  let v13_8 = ints_set(v13_7, 308, 10) in
  record_vec(v13_8, 13, 9, 1);

fn vec_14(s: ints) -> ints =
  let v14_0 = ints_set(s, 300, 114) in
  let v14_1 = ints_set(v14_0, 301, 101) in
  let v14_2 = ints_set(v14_1, 302, 116) in
  let v14_3 = ints_set(v14_2, 303, 114) in
  let v14_4 = ints_set(v14_3, 304, 121) in
  let v14_5 = ints_set(v14_4, 305, 95) in
  let v14_6 = ints_set(v14_5, 306, 101) in
  let v14_7 = ints_set(v14_6, 307, 110) in
  let v14_8 = ints_set(v14_7, 308, 97) in
  let v14_9 = ints_set(v14_8, 309, 98) in
  let v14_10 = ints_set(v14_9, 310, 108) in
  let v14_11 = ints_set(v14_10, 311, 101) in
  let v14_12 = ints_set(v14_11, 312, 100) in
  let v14_13 = ints_set(v14_12, 313, 58) in
  let v14_14 = ints_set(v14_13, 314, 10) in
  record_vec(v14_14, 14, 15, 1);

fn vec_15(s: ints) -> ints =
  let v15_0 = ints_set(s, 300, 101) in
  let v15_1 = ints_set(v15_0, 301, 110) in
  let v15_2 = ints_set(v15_1, 302, 100) in
  let v15_3 = ints_set(v15_2, 303, 112) in
  let v15_4 = ints_set(v15_3, 304, 111) in
  let v15_5 = ints_set(v15_4, 305, 105) in
  let v15_6 = ints_set(v15_5, 306, 110) in
  let v15_7 = ints_set(v15_6, 307, 116) in
  let v15_8 = ints_set(v15_7, 308, 58) in
  let v15_9 = ints_set(v15_8, 309, 10) in
  let v15_10 = ints_set(v15_9, 310, 97) in
  let v15_11 = ints_set(v15_10, 311, 112) in
  let v15_12 = ints_set(v15_11, 312, 105) in
  let v15_13 = ints_set(v15_12, 313, 95) in
  let v15_14 = ints_set(v15_13, 314, 107) in
  let v15_15 = ints_set(v15_14, 315, 101) in
  let v15_16 = ints_set(v15_15, 316, 121) in
  let v15_17 = ints_set(v15_16, 317, 58) in
  let v15_18 = ints_set(v15_17, 318, 10) in
  record_vec(v15_18, 15, 19, 1);

fn vec_16(s: ints) -> ints =
  let v16_0 = ints_set(s, 300, 115) in
  let v16_1 = ints_set(v16_0, 301, 101) in
  let v16_2 = ints_set(v16_1, 302, 114) in
  let v16_3 = ints_set(v16_2, 303, 118) in
  let v16_4 = ints_set(v16_3, 304, 105) in
  let v16_5 = ints_set(v16_4, 305, 99) in
  let v16_6 = ints_set(v16_5, 306, 101) in
  let v16_7 = ints_set(v16_6, 307, 95) in
  let v16_8 = ints_set(v16_7, 308, 110) in
  let v16_9 = ints_set(v16_8, 309, 97) in
  let v16_10 = ints_set(v16_9, 310, 109) in
  let v16_11 = ints_set(v16_10, 311, 101) in
  let v16_12 = ints_set(v16_11, 312, 58) in
  let v16_13 = ints_set(v16_12, 313, 10) in
  let v16_14 = ints_set(v16_13, 314, 32) in
  let v16_15 = ints_set(v16_14, 315, 32) in
  let v16_16 = ints_set(v16_15, 316, 101) in
  let v16_17 = ints_set(v16_16, 317, 110) in
  let v16_18 = ints_set(v16_17, 318, 97) in
  let v16_19 = ints_set(v16_18, 319, 98) in
  let v16_20 = ints_set(v16_19, 320, 108) in
  let v16_21 = ints_set(v16_20, 321, 101) in
  let v16_22 = ints_set(v16_21, 322, 100) in
  let v16_23 = ints_set(v16_22, 323, 58) in
  let v16_24 = ints_set(v16_23, 324, 32) in
  let v16_25 = ints_set(v16_24, 325, 116) in
  let v16_26 = ints_set(v16_25, 326, 114) in
  let v16_27 = ints_set(v16_26, 327, 117) in
  let v16_28 = ints_set(v16_27, 328, 101) in
  let v16_29 = ints_set(v16_28, 329, 10) in
  record_vec(v16_29, 16, 30, 1);

fn vec_17(s: ints) -> ints =
  let v17_0 = ints_set(s, 300, 101) in
  let v17_1 = ints_set(v17_0, 301, 110) in
  let v17_2 = ints_set(v17_1, 302, 100) in
  let v17_3 = ints_set(v17_2, 303, 112) in
  let v17_4 = ints_set(v17_3, 304, 111) in
  let v17_5 = ints_set(v17_4, 305, 105) in
  let v17_6 = ints_set(v17_5, 306, 110) in
  let v17_7 = ints_set(v17_6, 307, 116) in
  let v17_8 = ints_set(v17_7, 308, 58) in
  let v17_9 = ints_set(v17_8, 309, 32) in
  let v17_10 = ints_set(v17_9, 310, 117) in
  let v17_11 = ints_set(v17_10, 311, 114) in
  let v17_12 = ints_set(v17_11, 312, 108) in
  let v17_13 = ints_set(v17_12, 313, 13) in
  let v17_14 = ints_set(v17_13, 314, 10) in
  let v17_15 = ints_set(v17_14, 315, 101) in
  let v17_16 = ints_set(v17_15, 316, 110) in
  let v17_17 = ints_set(v17_16, 317, 118) in
  let v17_18 = ints_set(v17_17, 318, 105) in
  let v17_19 = ints_set(v17_18, 319, 114) in
  let v17_20 = ints_set(v17_19, 320, 111) in
  let v17_21 = ints_set(v17_20, 321, 110) in
  let v17_22 = ints_set(v17_21, 322, 109) in
  let v17_23 = ints_set(v17_22, 323, 101) in
  let v17_24 = ints_set(v17_23, 324, 110) in
  let v17_25 = ints_set(v17_24, 325, 116) in
  let v17_26 = ints_set(v17_25, 326, 58) in
  let v17_27 = ints_set(v17_26, 327, 32) in
  let v17_28 = ints_set(v17_27, 328, 112) in
  let v17_29 = ints_set(v17_28, 329, 114) in
  let v17_30 = ints_set(v17_29, 330, 111) in
  let v17_31 = ints_set(v17_30, 331, 100) in
  let v17_32 = ints_set(v17_31, 332, 13) in
  let v17_33 = ints_set(v17_32, 333, 10) in
  record_vec(v17_33, 17, 34, 1);

fn vec_18(s: ints) -> ints =
  let v18_0 = ints_set(s, 300, 35) in
  let v18_1 = ints_set(v18_0, 301, 32) in
  let v18_2 = ints_set(v18_1, 302, 104) in
  let v18_3 = ints_set(v18_2, 303, 101) in
  let v18_4 = ints_set(v18_3, 304, 97) in
  let v18_5 = ints_set(v18_4, 305, 100) in
  let v18_6 = ints_set(v18_5, 306, 101) in
  let v18_7 = ints_set(v18_6, 307, 114) in
  let v18_8 = ints_set(v18_7, 308, 10) in
  let v18_9 = ints_set(v18_8, 309, 105) in
  let v18_10 = ints_set(v18_9, 310, 110) in
  let v18_11 = ints_set(v18_10, 311, 103) in
  let v18_12 = ints_set(v18_11, 312, 101) in
  let v18_13 = ints_set(v18_12, 313, 115) in
  let v18_14 = ints_set(v18_13, 314, 116) in
  let v18_15 = ints_set(v18_14, 315, 105) in
  let v18_16 = ints_set(v18_15, 316, 111) in
  let v18_17 = ints_set(v18_16, 317, 110) in
  let v18_18 = ints_set(v18_17, 318, 95) in
  let v18_19 = ints_set(v18_18, 319, 107) in
  let v18_20 = ints_set(v18_19, 320, 101) in
  let v18_21 = ints_set(v18_20, 321, 121) in
  let v18_22 = ints_set(v18_21, 322, 58) in
  let v18_23 = ints_set(v18_22, 323, 32) in
  let v18_24 = ints_set(v18_23, 324, 116) in
  let v18_25 = ints_set(v18_24, 325, 111) in
  let v18_26 = ints_set(v18_25, 326, 107) in
  let v18_27 = ints_set(v18_26, 327, 10) in
  record_vec(v18_27, 18, 28, 1);

fn vec_19(s: ints) -> ints =
  let v19_0 = ints_set(s, 300, 98) in
  let v19_1 = ints_set(v19_0, 301, 97) in
  let v19_2 = ints_set(v19_1, 302, 116) in
  let v19_3 = ints_set(v19_2, 303, 99) in
  let v19_4 = ints_set(v19_3, 304, 104) in
  let v19_5 = ints_set(v19_4, 305, 95) in
  let v19_6 = ints_set(v19_5, 306, 115) in
  let v19_7 = ints_set(v19_6, 307, 105) in
  let v19_8 = ints_set(v19_7, 308, 122) in
  let v19_9 = ints_set(v19_8, 309, 101) in
  let v19_10 = ints_set(v19_9, 310, 58) in
  let v19_11 = ints_set(v19_10, 311, 10) in
  let v19_12 = ints_set(v19_11, 312, 10) in
  let v19_13 = ints_set(v19_12, 313, 102) in
  let v19_14 = ints_set(v19_13, 314, 108) in
  let v19_15 = ints_set(v19_14, 315, 117) in
  let v19_16 = ints_set(v19_15, 316, 115) in
  let v19_17 = ints_set(v19_16, 317, 104) in
  let v19_18 = ints_set(v19_17, 318, 95) in
  let v19_19 = ints_set(v19_18, 319, 105) in
  let v19_20 = ints_set(v19_19, 320, 110) in
  let v19_21 = ints_set(v19_20, 321, 116) in
  let v19_22 = ints_set(v19_21, 322, 101) in
  let v19_23 = ints_set(v19_22, 323, 114) in
  let v19_24 = ints_set(v19_23, 324, 118) in
  let v19_25 = ints_set(v19_24, 325, 97) in
  let v19_26 = ints_set(v19_25, 326, 108) in
  let v19_27 = ints_set(v19_26, 327, 58) in
  let v19_28 = ints_set(v19_27, 328, 10) in
  record_vec(v19_28, 19, 29, 1);

fn vec_20(s: ints) -> ints =
  let v20_0 = ints_set(s, 300, 116) in
  let v20_1 = ints_set(v20_0, 301, 105) in
  let v20_2 = ints_set(v20_1, 302, 109) in
  let v20_3 = ints_set(v20_2, 303, 101) in
  let v20_4 = ints_set(v20_3, 304, 111) in
  let v20_5 = ints_set(v20_4, 305, 117) in
  let v20_6 = ints_set(v20_5, 306, 116) in
  let v20_7 = ints_set(v20_6, 307, 58) in
  let v20_8 = ints_set(v20_7, 308, 32) in
  let v20_9 = ints_set(v20_8, 309, 53) in
  let v20_10 = ints_set(v20_9, 310, 115) in
  let v20_11 = ints_set(v20_10, 311, 10) in
  let v20_12 = ints_set(v20_11, 312, 99) in
  let v20_13 = ints_set(v20_12, 313, 111) in
  let v20_14 = ints_set(v20_13, 314, 109) in
  let v20_15 = ints_set(v20_14, 315, 112) in
  let v20_16 = ints_set(v20_15, 316, 114) in
  let v20_17 = ints_set(v20_16, 317, 101) in
  let v20_18 = ints_set(v20_17, 318, 115) in
  let v20_19 = ints_set(v20_18, 319, 115) in
  let v20_20 = ints_set(v20_19, 320, 105) in
  let v20_21 = ints_set(v20_20, 321, 111) in
  let v20_22 = ints_set(v20_21, 322, 110) in
  let v20_23 = ints_set(v20_22, 323, 58) in
  let v20_24 = ints_set(v20_23, 324, 32) in
  let v20_25 = ints_set(v20_24, 325, 103) in
  let v20_26 = ints_set(v20_25, 326, 122) in
  let v20_27 = ints_set(v20_26, 327, 105) in
  let v20_28 = ints_set(v20_27, 328, 112) in
  let v20_29 = ints_set(v20_28, 329, 10) in
  record_vec(v20_29, 20, 30, 1);

fn vec_21(s: ints) -> ints =
  let v21_0 = ints_set(s, 300, 35) in
  let v21_1 = ints_set(v21_0, 301, 32) in
  let v21_2 = ints_set(v21_1, 302, 116) in
  let v21_3 = ints_set(v21_2, 303, 111) in
  let v21_4 = ints_set(v21_3, 304, 112) in
  let v21_5 = ints_set(v21_4, 305, 10) in
  let v21_6 = ints_set(v21_5, 306, 116) in
  let v21_7 = ints_set(v21_6, 307, 108) in
  let v21_8 = ints_set(v21_7, 308, 115) in
  let v21_9 = ints_set(v21_8, 309, 95) in
  let v21_10 = ints_set(v21_9, 310, 105) in
  let v21_11 = ints_set(v21_10, 311, 110) in
  let v21_12 = ints_set(v21_11, 312, 115) in
  let v21_13 = ints_set(v21_12, 313, 101) in
  let v21_14 = ints_set(v21_13, 314, 99) in
  let v21_15 = ints_set(v21_14, 315, 117) in
  let v21_16 = ints_set(v21_15, 316, 114) in
  let v21_17 = ints_set(v21_16, 317, 101) in
  let v21_18 = ints_set(v21_17, 318, 58) in
  let v21_19 = ints_set(v21_18, 319, 10) in
  record_vec(v21_19, 21, 20, 1);

fn vec_22(s: ints) -> ints =
  let v22_0 = ints_set(s, 300, 104) in
  let v22_1 = ints_set(v22_0, 301, 101) in
  let v22_2 = ints_set(v22_1, 302, 97) in
  let v22_3 = ints_set(v22_2, 303, 100) in
  let v22_4 = ints_set(v22_3, 304, 101) in
  let v22_5 = ints_set(v22_4, 305, 114) in
  let v22_6 = ints_set(v22_5, 306, 115) in
  let v22_7 = ints_set(v22_6, 307, 58) in
  let v22_8 = ints_set(v22_7, 308, 10) in
  let v22_9 = ints_set(v22_8, 309, 114) in
  let v22_10 = ints_set(v22_9, 310, 101) in
  let v22_11 = ints_set(v22_10, 311, 116) in
  let v22_12 = ints_set(v22_11, 312, 114) in
  let v22_13 = ints_set(v22_12, 313, 121) in
  let v22_14 = ints_set(v22_13, 314, 95) in
  let v22_15 = ints_set(v22_14, 315, 101) in
  let v22_16 = ints_set(v22_15, 316, 110) in
  let v22_17 = ints_set(v22_16, 317, 97) in
  let v22_18 = ints_set(v22_17, 318, 98) in
  let v22_19 = ints_set(v22_18, 319, 108) in
  let v22_20 = ints_set(v22_19, 320, 101) in
  let v22_21 = ints_set(v22_20, 321, 100) in
  let v22_22 = ints_set(v22_21, 322, 58) in
  let v22_23 = ints_set(v22_22, 323, 32) in
  let v22_24 = ints_set(v22_23, 324, 116) in
  let v22_25 = ints_set(v22_24, 325, 114) in
  let v22_26 = ints_set(v22_25, 326, 117) in
  let v22_27 = ints_set(v22_26, 327, 101) in
  let v22_28 = ints_set(v22_27, 328, 10) in
  record_vec(v22_28, 22, 29, 1);

fn vec_23(s: ints) -> ints =
  let v23_0 = ints_set(s, 300, 117) in
  let v23_1 = ints_set(v23_0, 301, 110) in
  let v23_2 = ints_set(v23_1, 302, 107) in
  let v23_3 = ints_set(v23_2, 303, 110) in
  let v23_4 = ints_set(v23_3, 304, 111) in
  let v23_5 = ints_set(v23_4, 305, 119) in
  let v23_6 = ints_set(v23_5, 306, 110) in
  let v23_7 = ints_set(v23_6, 307, 58) in
  let v23_8 = ints_set(v23_7, 308, 10) in
  record_vec(v23_8, 23, 9, 0);

fn vec_24(s: ints) -> ints =
  let v24_0 = ints_set(s, 300, 102) in
  let v24_1 = ints_set(v24_0, 301, 111) in
  let v24_2 = ints_set(v24_1, 302, 111) in
  let v24_3 = ints_set(v24_2, 303, 98) in
  let v24_4 = ints_set(v24_3, 304, 97) in
  let v24_5 = ints_set(v24_4, 305, 114) in
  let v24_6 = ints_set(v24_5, 306, 58) in
  let v24_7 = ints_set(v24_6, 307, 32) in
  let v24_8 = ints_set(v24_7, 308, 49) in
  let v24_9 = ints_set(v24_8, 309, 10) in
  record_vec(v24_9, 24, 10, 0);

fn vec_25(s: ints) -> ints =
  let v25_0 = ints_set(s, 300, 101) in
  let v25_1 = ints_set(v25_0, 301, 110) in
  let v25_2 = ints_set(v25_1, 302, 100) in
  let v25_3 = ints_set(v25_2, 303, 112) in
  let v25_4 = ints_set(v25_3, 304, 111) in
  let v25_5 = ints_set(v25_4, 305, 105) in
  let v25_6 = ints_set(v25_5, 306, 110) in
  let v25_7 = ints_set(v25_6, 307, 116) in
  let v25_8 = ints_set(v25_7, 308, 58) in
  let v25_9 = ints_set(v25_8, 309, 10) in
  let v25_10 = ints_set(v25_9, 310, 101) in
  let v25_11 = ints_set(v25_10, 311, 110) in
  let v25_12 = ints_set(v25_11, 312, 100) in
  let v25_13 = ints_set(v25_12, 313, 112) in
  let v25_14 = ints_set(v25_13, 314, 111) in
  let v25_15 = ints_set(v25_14, 315, 105) in
  let v25_16 = ints_set(v25_15, 316, 110) in
  let v25_17 = ints_set(v25_16, 317, 116) in
  let v25_18 = ints_set(v25_17, 318, 58) in
  let v25_19 = ints_set(v25_18, 319, 10) in
  record_vec(v25_19, 25, 20, 0);

fn vec_26(s: ints) -> ints =
  let v26_0 = ints_set(s, 300, 97) in
  let v26_1 = ints_set(v26_0, 301, 112) in
  let v26_2 = ints_set(v26_1, 302, 105) in
  let v26_3 = ints_set(v26_2, 303, 95) in
  let v26_4 = ints_set(v26_3, 304, 107) in
  let v26_5 = ints_set(v26_4, 305, 101) in
  let v26_6 = ints_set(v26_5, 306, 121) in
  let v26_7 = ints_set(v26_6, 307, 58) in
  let v26_8 = ints_set(v26_7, 308, 10) in
  let v26_9 = ints_set(v26_8, 309, 97) in
  let v26_10 = ints_set(v26_9, 310, 112) in
  let v26_11 = ints_set(v26_10, 311, 105) in
  let v26_12 = ints_set(v26_11, 312, 95) in
  let v26_13 = ints_set(v26_12, 313, 107) in
  let v26_14 = ints_set(v26_13, 314, 101) in
  let v26_15 = ints_set(v26_14, 315, 121) in
  let v26_16 = ints_set(v26_15, 316, 58) in
  let v26_17 = ints_set(v26_16, 317, 10) in
  record_vec(v26_17, 26, 18, 0);

fn vec_27(s: ints) -> ints =
  let v27_0 = ints_set(s, 300, 115) in
  let v27_1 = ints_set(v27_0, 301, 101) in
  let v27_2 = ints_set(v27_1, 302, 114) in
  let v27_3 = ints_set(v27_2, 303, 118) in
  let v27_4 = ints_set(v27_3, 304, 105) in
  let v27_5 = ints_set(v27_4, 305, 99) in
  let v27_6 = ints_set(v27_5, 306, 101) in
  let v27_7 = ints_set(v27_6, 307, 95) in
  let v27_8 = ints_set(v27_7, 308, 110) in
  let v27_9 = ints_set(v27_8, 309, 97) in
  let v27_10 = ints_set(v27_9, 310, 109) in
  let v27_11 = ints_set(v27_10, 311, 101) in
  let v27_12 = ints_set(v27_11, 312, 58) in
  let v27_13 = ints_set(v27_12, 313, 10) in
  let v27_14 = ints_set(v27_13, 314, 115) in
  let v27_15 = ints_set(v27_14, 315, 101) in
  let v27_16 = ints_set(v27_15, 316, 114) in
  let v27_17 = ints_set(v27_16, 317, 118) in
  let v27_18 = ints_set(v27_17, 318, 105) in
  let v27_19 = ints_set(v27_18, 319, 99) in
  let v27_20 = ints_set(v27_19, 320, 101) in
  let v27_21 = ints_set(v27_20, 321, 95) in
  let v27_22 = ints_set(v27_21, 322, 110) in
  let v27_23 = ints_set(v27_22, 323, 97) in
  let v27_24 = ints_set(v27_23, 324, 109) in
  let v27_25 = ints_set(v27_24, 325, 101) in
  let v27_26 = ints_set(v27_25, 326, 58) in
  let v27_27 = ints_set(v27_26, 327, 10) in
  record_vec(v27_27, 27, 28, 0);

fn vec_28(s: ints) -> ints =
  let v28_0 = ints_set(s, 300, 101) in
  let v28_1 = ints_set(v28_0, 301, 110) in
  let v28_2 = ints_set(v28_1, 302, 118) in
  let v28_3 = ints_set(v28_2, 303, 105) in
  let v28_4 = ints_set(v28_3, 304, 114) in
  let v28_5 = ints_set(v28_4, 305, 111) in
  let v28_6 = ints_set(v28_5, 306, 110) in
  let v28_7 = ints_set(v28_6, 307, 109) in
  let v28_8 = ints_set(v28_7, 308, 101) in
  let v28_9 = ints_set(v28_8, 309, 110) in
  let v28_10 = ints_set(v28_9, 310, 116) in
  let v28_11 = ints_set(v28_10, 311, 58) in
  let v28_12 = ints_set(v28_11, 312, 10) in
  let v28_13 = ints_set(v28_12, 313, 105) in
  let v28_14 = ints_set(v28_13, 314, 110) in
  let v28_15 = ints_set(v28_14, 315, 103) in
  let v28_16 = ints_set(v28_15, 316, 101) in
  let v28_17 = ints_set(v28_16, 317, 115) in
  let v28_18 = ints_set(v28_17, 318, 116) in
  let v28_19 = ints_set(v28_18, 319, 105) in
  let v28_20 = ints_set(v28_19, 320, 111) in
  let v28_21 = ints_set(v28_20, 321, 110) in
  let v28_22 = ints_set(v28_21, 322, 95) in
  let v28_23 = ints_set(v28_22, 323, 107) in
  let v28_24 = ints_set(v28_23, 324, 101) in
  let v28_25 = ints_set(v28_24, 325, 121) in
  let v28_26 = ints_set(v28_25, 326, 58) in
  let v28_27 = ints_set(v28_26, 327, 10) in
  let v28_28 = ints_set(v28_27, 328, 101) in
  let v28_29 = ints_set(v28_28, 329, 110) in
  let v28_30 = ints_set(v28_29, 330, 118) in
  let v28_31 = ints_set(v28_30, 331, 105) in
  let v28_32 = ints_set(v28_31, 332, 114) in
  let v28_33 = ints_set(v28_32, 333, 111) in
  let v28_34 = ints_set(v28_33, 334, 110) in
  let v28_35 = ints_set(v28_34, 335, 109) in
  let v28_36 = ints_set(v28_35, 336, 101) in
  let v28_37 = ints_set(v28_36, 337, 110) in
  let v28_38 = ints_set(v28_37, 338, 116) in
  let v28_39 = ints_set(v28_38, 339, 58) in
  let v28_40 = ints_set(v28_39, 340, 10) in
  record_vec(v28_40, 28, 41, 0);

fn vec_29(s: ints) -> ints =
  let v29_0 = ints_set(s, 300, 98) in
  let v29_1 = ints_set(v29_0, 301, 97) in
  let v29_2 = ints_set(v29_1, 302, 116) in
  let v29_3 = ints_set(v29_2, 303, 99) in
  let v29_4 = ints_set(v29_3, 304, 104) in
  let v29_5 = ints_set(v29_4, 305, 95) in
  let v29_6 = ints_set(v29_5, 306, 115) in
  let v29_7 = ints_set(v29_6, 307, 105) in
  let v29_8 = ints_set(v29_7, 308, 122) in
  let v29_9 = ints_set(v29_8, 309, 101) in
  let v29_10 = ints_set(v29_9, 310, 58) in
  let v29_11 = ints_set(v29_10, 311, 10) in
  let v29_12 = ints_set(v29_11, 312, 98) in
  let v29_13 = ints_set(v29_12, 313, 97) in
  let v29_14 = ints_set(v29_13, 314, 116) in
  let v29_15 = ints_set(v29_14, 315, 99) in
  let v29_16 = ints_set(v29_15, 316, 104) in
  let v29_17 = ints_set(v29_16, 317, 95) in
  let v29_18 = ints_set(v29_17, 318, 115) in
  let v29_19 = ints_set(v29_18, 319, 105) in
  let v29_20 = ints_set(v29_19, 320, 122) in
  let v29_21 = ints_set(v29_20, 321, 101) in
  let v29_22 = ints_set(v29_21, 322, 58) in
  let v29_23 = ints_set(v29_22, 323, 10) in
  record_vec(v29_23, 29, 24, 0);

fn vec_30(s: ints) -> ints =
  let v30_0 = ints_set(s, 300, 102) in
  let v30_1 = ints_set(v30_0, 301, 108) in
  let v30_2 = ints_set(v30_1, 302, 117) in
  let v30_3 = ints_set(v30_2, 303, 115) in
  let v30_4 = ints_set(v30_3, 304, 104) in
  let v30_5 = ints_set(v30_4, 305, 95) in
  let v30_6 = ints_set(v30_5, 306, 105) in
  let v30_7 = ints_set(v30_6, 307, 110) in
  let v30_8 = ints_set(v30_7, 308, 116) in
  let v30_9 = ints_set(v30_8, 309, 101) in
  let v30_10 = ints_set(v30_9, 310, 114) in
  let v30_11 = ints_set(v30_10, 311, 118) in
  let v30_12 = ints_set(v30_11, 312, 97) in
  let v30_13 = ints_set(v30_12, 313, 108) in
  let v30_14 = ints_set(v30_13, 314, 58) in
  let v30_15 = ints_set(v30_14, 315, 10) in
  let v30_16 = ints_set(v30_15, 316, 102) in
  let v30_17 = ints_set(v30_16, 317, 108) in
  let v30_18 = ints_set(v30_17, 318, 117) in
  let v30_19 = ints_set(v30_18, 319, 115) in
  let v30_20 = ints_set(v30_19, 320, 104) in
  let v30_21 = ints_set(v30_20, 321, 95) in
  let v30_22 = ints_set(v30_21, 322, 105) in
  let v30_23 = ints_set(v30_22, 323, 110) in
  let v30_24 = ints_set(v30_23, 324, 116) in
  let v30_25 = ints_set(v30_24, 325, 101) in
  let v30_26 = ints_set(v30_25, 326, 114) in
  let v30_27 = ints_set(v30_26, 327, 118) in
  let v30_28 = ints_set(v30_27, 328, 97) in
  let v30_29 = ints_set(v30_28, 329, 108) in
  let v30_30 = ints_set(v30_29, 330, 58) in
  let v30_31 = ints_set(v30_30, 331, 10) in
  record_vec(v30_31, 30, 32, 0);

fn vec_31(s: ints) -> ints =
  let v31_0 = ints_set(s, 300, 116) in
  let v31_1 = ints_set(v31_0, 301, 105) in
  let v31_2 = ints_set(v31_1, 302, 109) in
  let v31_3 = ints_set(v31_2, 303, 101) in
  let v31_4 = ints_set(v31_3, 304, 111) in
  let v31_5 = ints_set(v31_4, 305, 117) in
  let v31_6 = ints_set(v31_5, 306, 116) in
  let v31_7 = ints_set(v31_6, 307, 58) in
  let v31_8 = ints_set(v31_7, 308, 10) in
  let v31_9 = ints_set(v31_8, 309, 116) in
  let v31_10 = ints_set(v31_9, 310, 105) in
  let v31_11 = ints_set(v31_10, 311, 109) in
  let v31_12 = ints_set(v31_11, 312, 101) in
  let v31_13 = ints_set(v31_12, 313, 111) in
  let v31_14 = ints_set(v31_13, 314, 117) in
  let v31_15 = ints_set(v31_14, 315, 116) in
  let v31_16 = ints_set(v31_15, 316, 58) in
  let v31_17 = ints_set(v31_16, 317, 10) in
  record_vec(v31_17, 31, 18, 0);

fn vec_32(s: ints) -> ints =
  let v32_0 = ints_set(s, 300, 99) in
  let v32_1 = ints_set(v32_0, 301, 111) in
  let v32_2 = ints_set(v32_1, 302, 109) in
  let v32_3 = ints_set(v32_2, 303, 112) in
  let v32_4 = ints_set(v32_3, 304, 114) in
  let v32_5 = ints_set(v32_4, 305, 101) in
  let v32_6 = ints_set(v32_5, 306, 115) in
  let v32_7 = ints_set(v32_6, 307, 115) in
  let v32_8 = ints_set(v32_7, 308, 105) in
  let v32_9 = ints_set(v32_8, 309, 111) in
  let v32_10 = ints_set(v32_9, 310, 110) in
  let v32_11 = ints_set(v32_10, 311, 58) in
  let v32_12 = ints_set(v32_11, 312, 10) in
  let v32_13 = ints_set(v32_12, 313, 99) in
  let v32_14 = ints_set(v32_13, 314, 111) in
  let v32_15 = ints_set(v32_14, 315, 109) in
  let v32_16 = ints_set(v32_15, 316, 112) in
  let v32_17 = ints_set(v32_16, 317, 114) in
  let v32_18 = ints_set(v32_17, 318, 101) in
  let v32_19 = ints_set(v32_18, 319, 115) in
  let v32_20 = ints_set(v32_19, 320, 115) in
  let v32_21 = ints_set(v32_20, 321, 105) in
  let v32_22 = ints_set(v32_21, 322, 111) in
  let v32_23 = ints_set(v32_22, 323, 110) in
  let v32_24 = ints_set(v32_23, 324, 58) in
  let v32_25 = ints_set(v32_24, 325, 10) in
  record_vec(v32_25, 32, 26, 0);

fn vec_33(s: ints) -> ints =
  let v33_0 = ints_set(s, 300, 114) in
  let v33_1 = ints_set(v33_0, 301, 101) in
  let v33_2 = ints_set(v33_1, 302, 116) in
  let v33_3 = ints_set(v33_2, 303, 114) in
  let v33_4 = ints_set(v33_3, 304, 121) in
  let v33_5 = ints_set(v33_4, 305, 95) in
  let v33_6 = ints_set(v33_5, 306, 101) in
  let v33_7 = ints_set(v33_6, 307, 110) in
  let v33_8 = ints_set(v33_7, 308, 97) in
  let v33_9 = ints_set(v33_8, 309, 98) in
  let v33_10 = ints_set(v33_9, 310, 108) in
  let v33_11 = ints_set(v33_10, 311, 101) in
  let v33_12 = ints_set(v33_11, 312, 100) in
  let v33_13 = ints_set(v33_12, 313, 58) in
  let v33_14 = ints_set(v33_13, 314, 10) in
  let v33_15 = ints_set(v33_14, 315, 114) in
  let v33_16 = ints_set(v33_15, 316, 101) in
  let v33_17 = ints_set(v33_16, 317, 116) in
  let v33_18 = ints_set(v33_17, 318, 114) in
  let v33_19 = ints_set(v33_18, 319, 121) in
  let v33_20 = ints_set(v33_19, 320, 95) in
  let v33_21 = ints_set(v33_20, 321, 101) in
  let v33_22 = ints_set(v33_21, 322, 110) in
  let v33_23 = ints_set(v33_22, 323, 97) in
  let v33_24 = ints_set(v33_23, 324, 98) in
  let v33_25 = ints_set(v33_24, 325, 108) in
  let v33_26 = ints_set(v33_25, 326, 101) in
  let v33_27 = ints_set(v33_26, 327, 100) in
  let v33_28 = ints_set(v33_27, 328, 58) in
  let v33_29 = ints_set(v33_28, 329, 10) in
  record_vec(v33_29, 33, 30, 0);

fn vec_34(s: ints) -> ints =
  let v34_0 = ints_set(s, 300, 9) in
  let v34_1 = ints_set(v34_0, 301, 101) in
  let v34_2 = ints_set(v34_1, 302, 110) in
  let v34_3 = ints_set(v34_2, 303, 100) in
  let v34_4 = ints_set(v34_3, 304, 112) in
  let v34_5 = ints_set(v34_4, 305, 111) in
  let v34_6 = ints_set(v34_5, 306, 105) in
  let v34_7 = ints_set(v34_6, 307, 110) in
  let v34_8 = ints_set(v34_7, 308, 116) in
  let v34_9 = ints_set(v34_8, 309, 58) in
  let v34_10 = ints_set(v34_9, 310, 10) in
  record_vec(v34_10, 34, 11, 0);

fn vec_35(s: ints) -> ints =
  let v35_0 = ints_set(s, 300, 101) in
  let v35_1 = ints_set(v35_0, 301, 110) in
  let v35_2 = ints_set(v35_1, 302, 100) in
  let v35_3 = ints_set(v35_2, 303, 112) in
  let v35_4 = ints_set(v35_3, 304, 111) in
  let v35_5 = ints_set(v35_4, 305, 105) in
  let v35_6 = ints_set(v35_5, 306, 110) in
  let v35_7 = ints_set(v35_6, 307, 116) in
  let v35_8 = ints_set(v35_7, 308, 58) in
  let v35_9 = ints_set(v35_8, 309, 9) in
  let v35_10 = ints_set(v35_9, 310, 118) in
  let v35_11 = ints_set(v35_10, 311, 97) in
  let v35_12 = ints_set(v35_11, 312, 108) in
  let v35_13 = ints_set(v35_12, 313, 10) in
  record_vec(v35_13, 35, 14, 0);

fn vec_36(s: ints) -> ints =
  let v36_0 = ints_set(s, 300, 101) in
  let v36_1 = ints_set(v36_0, 301, 110) in
  let v36_2 = ints_set(v36_1, 302, 100) in
  let v36_3 = ints_set(v36_2, 303, 112) in
  let v36_4 = ints_set(v36_3, 304, 111) in
  let v36_5 = ints_set(v36_4, 305, 105) in
  let v36_6 = ints_set(v36_5, 306, 110) in
  let v36_7 = ints_set(v36_6, 307, 116) in
  let v36_8 = ints_set(v36_7, 308, 58) in
  let v36_9 = ints_set(v36_8, 309, 32) in
  let v36_10 = ints_set(v36_9, 310, 1) in
  let v36_11 = ints_set(v36_10, 311, 10) in
  record_vec(v36_11, 36, 12, 0);

fn vec_37(s: ints) -> ints =
  let v37_0 = ints_set(s, 300, 115) in
  let v37_1 = ints_set(v37_0, 301, 101) in
  let v37_2 = ints_set(v37_1, 302, 114) in
  let v37_3 = ints_set(v37_2, 303, 118) in
  let v37_4 = ints_set(v37_3, 304, 105) in
  let v37_5 = ints_set(v37_4, 305, 99) in
  let v37_6 = ints_set(v37_5, 306, 101) in
  let v37_7 = ints_set(v37_6, 307, 95) in
  let v37_8 = ints_set(v37_7, 308, 110) in
  let v37_9 = ints_set(v37_8, 309, 97) in
  let v37_10 = ints_set(v37_9, 310, 109) in
  let v37_11 = ints_set(v37_10, 311, 101) in
  let v37_12 = ints_set(v37_11, 312, 58) in
  let v37_13 = ints_set(v37_12, 313, 7) in
  let v37_14 = ints_set(v37_13, 314, 10) in
  record_vec(v37_14, 37, 15, 0);

fn vec_38(s: ints) -> ints =
  let v38_0 = ints_set(s, 300, 27) in
  let v38_1 = ints_set(v38_0, 301, 101) in
  let v38_2 = ints_set(v38_1, 302, 110) in
  let v38_3 = ints_set(v38_2, 303, 100) in
  let v38_4 = ints_set(v38_3, 304, 112) in
  let v38_5 = ints_set(v38_4, 305, 111) in
  let v38_6 = ints_set(v38_5, 306, 105) in
  let v38_7 = ints_set(v38_6, 307, 110) in
  let v38_8 = ints_set(v38_7, 308, 116) in
  let v38_9 = ints_set(v38_8, 309, 58) in
  let v38_10 = ints_set(v38_9, 310, 10) in
  record_vec(v38_10, 38, 11, 0);

fn vec_39(s: ints) -> ints =
  let v39_0 = ints_set(s, 300, 101) in
  let v39_1 = ints_set(v39_0, 301, 110) in
  let v39_2 = ints_set(v39_1, 302, 100) in
  let v39_3 = ints_set(v39_2, 303, 112) in
  let v39_4 = ints_set(v39_3, 304, 111) in
  let v39_5 = ints_set(v39_4, 305, 105) in
  let v39_6 = ints_set(v39_5, 306, 110) in
  let v39_7 = ints_set(v39_6, 307, 116) in
  let v39_8 = ints_set(v39_7, 308, 58) in
  let v39_9 = ints_set(v39_8, 309, 32) in
  let v39_10 = ints_set(v39_9, 310, 127) in
  let v39_11 = ints_set(v39_10, 311, 10) in
  record_vec(v39_11, 39, 12, 0);

fn vec_40(s: ints) -> ints =
  let v40_0 = ints_set(s, 300, 101) in
  let v40_1 = ints_set(v40_0, 301, 110) in
  let v40_2 = ints_set(v40_1, 302, 100) in
  let v40_3 = ints_set(v40_2, 303, 112) in
  let v40_4 = ints_set(v40_3, 304, 111) in
  let v40_5 = ints_set(v40_4, 305, 105) in
  let v40_6 = ints_set(v40_5, 306, 110) in
  let v40_7 = ints_set(v40_6, 307, 116) in
  let v40_8 = ints_set(v40_7, 308, 58) in
  let v40_9 = ints_set(v40_8, 309, 32) in
  let v40_10 = ints_set(v40_9, 310, 0) in
  let v40_11 = ints_set(v40_10, 311, 10) in
  record_vec(v40_11, 40, 12, 0);

fn vec_41(s: ints) -> ints =
  let v41_0 = ints_set(s, 300, 101) in
  let v41_1 = ints_set(v41_0, 301, 110) in
  let v41_2 = ints_set(v41_1, 302, 100) in
  let v41_3 = ints_set(v41_2, 303, 112) in
  let v41_4 = ints_set(v41_3, 304, 111) in
  let v41_5 = ints_set(v41_4, 305, 105) in
  let v41_6 = ints_set(v41_5, 306, 110) in
  let v41_7 = ints_set(v41_6, 307, 116) in
  let v41_8 = ints_set(v41_7, 308, 10) in
  record_vec(v41_8, 41, 9, 0);

fn vec_42(s: ints) -> ints =
  let v42_0 = ints_set(s, 300, 33) in
  let v42_1 = ints_set(v42_0, 301, 101) in
  let v42_2 = ints_set(v42_1, 302, 110) in
  let v42_3 = ints_set(v42_2, 303, 100) in
  let v42_4 = ints_set(v42_3, 304, 112) in
  let v42_5 = ints_set(v42_4, 305, 111) in
  let v42_6 = ints_set(v42_5, 306, 105) in
  let v42_7 = ints_set(v42_6, 307, 110) in
  let v42_8 = ints_set(v42_7, 308, 116) in
  let v42_9 = ints_set(v42_8, 309, 58) in
  let v42_10 = ints_set(v42_9, 310, 10) in
  record_vec(v42_10, 42, 11, 0);

fn vec_43(s: ints) -> ints =
  let v43_0 = ints_set(s, 300, 45) in
  let v43_1 = ints_set(v43_0, 301, 32) in
  let v43_2 = ints_set(v43_1, 302, 101) in
  let v43_3 = ints_set(v43_2, 303, 110) in
  let v43_4 = ints_set(v43_3, 304, 100) in
  let v43_5 = ints_set(v43_4, 305, 112) in
  let v43_6 = ints_set(v43_5, 306, 111) in
  let v43_7 = ints_set(v43_6, 307, 105) in
  let v43_8 = ints_set(v43_7, 308, 110) in
  let v43_9 = ints_set(v43_8, 309, 116) in
  let v43_10 = ints_set(v43_9, 310, 58) in
  let v43_11 = ints_set(v43_10, 311, 10) in
  record_vec(v43_11, 43, 12, 0);

fn vec_44(s: ints) -> ints =
  let v44_0 = ints_set(s, 300, 49) in
  let v44_1 = ints_set(v44_0, 301, 101) in
  let v44_2 = ints_set(v44_1, 302, 110) in
  let v44_3 = ints_set(v44_2, 303, 100) in
  let v44_4 = ints_set(v44_3, 304, 112) in
  let v44_5 = ints_set(v44_4, 305, 111) in
  let v44_6 = ints_set(v44_5, 306, 105) in
  let v44_7 = ints_set(v44_6, 307, 110) in
  let v44_8 = ints_set(v44_7, 308, 116) in
  let v44_9 = ints_set(v44_8, 309, 58) in
  let v44_10 = ints_set(v44_9, 310, 10) in
  record_vec(v44_10, 44, 11, 0);

fn vec_45(s: ints) -> ints =
  let v45_0 = ints_set(s, 300, 101) in
  let v45_1 = ints_set(v45_0, 301, 110) in
  let v45_2 = ints_set(v45_1, 302, 100) in
  let v45_3 = ints_set(v45_2, 303, 112) in
  let v45_4 = ints_set(v45_3, 304, 111) in
  let v45_5 = ints_set(v45_4, 305, 105) in
  let v45_6 = ints_set(v45_5, 306, 110) in
  let v45_7 = ints_set(v45_6, 307, 116) in
  let v45_8 = ints_set(v45_7, 308, 58) in
  let v45_9 = ints_set(v45_8, 309, 10) in
  let v45_10 = ints_set(v45_9, 310, 98) in
  let v45_11 = ints_set(v45_10, 311, 97) in
  let v45_12 = ints_set(v45_11, 312, 100) in
  let v45_13 = ints_set(v45_12, 313, 95) in
  let v45_14 = ints_set(v45_13, 314, 107) in
  let v45_15 = ints_set(v45_14, 315, 101) in
  let v45_16 = ints_set(v45_15, 316, 121) in
  let v45_17 = ints_set(v45_16, 317, 58) in
  let v45_18 = ints_set(v45_17, 318, 32) in
  let v45_19 = ints_set(v45_18, 319, 120) in
  let v45_20 = ints_set(v45_19, 320, 10) in
  record_vec(v45_20, 45, 21, 0);

fn run_all(s: ints) -> ints =
  let h0 = ints_set(s, 0, 1481525075) in
  let h1 = ints_set(h0, 1, 0) in
  let h2 = ints_set(h1, 2, 0) in
  let h3 = ints_set(h2, 3, 0) in
  let h4 = ints_set(h3, 4, 0) in
  let r0 = vec_0(h4) in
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
