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
  (klen == 9 && ints_get(s, 200, 0) == 101 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 100 && ints_get(s, 203, 0) == 112 && ints_get(s, 204, 0) == 111 && ints_get(s, 205, 0) == 105 && ints_get(s, 206, 0) == 110 && ints_get(s, 207, 0) == 116 && ints_get(s, 208, 0) == 115) ? 1 :
  (klen == 7 && ints_get(s, 200, 0) == 97 && ints_get(s, 201, 0) == 112 && ints_get(s, 202, 0) == 105 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 107 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 121) ? 2 :
  (klen == 8 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 111 && ints_get(s, 203, 0) == 117 && ints_get(s, 204, 0) == 100 && ints_get(s, 205, 0) == 95 && ints_get(s, 206, 0) == 105 && ints_get(s, 207, 0) == 100) ? 3 :
  (klen == 4 && ints_get(s, 200, 0) == 97 && ints_get(s, 201, 0) == 117 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 104) ? 4 :
  (klen == 5 && ints_get(s, 200, 0) == 105 && ints_get(s, 201, 0) == 110 && ints_get(s, 202, 0) == 100 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 120) ? 5 :
  (klen == 8 && ints_get(s, 200, 0) == 112 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 112 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 108 && ints_get(s, 205, 0) == 105 && ints_get(s, 206, 0) == 110 && ints_get(s, 207, 0) == 101) ? 6 :
  (klen == 7 && ints_get(s, 200, 0) == 116 && ints_get(s, 201, 0) == 105 && ints_get(s, 202, 0) == 109 && ints_get(s, 203, 0) == 101 && ints_get(s, 204, 0) == 111 && ints_get(s, 205, 0) == 117 && ints_get(s, 206, 0) == 116) ? 7 :
  (klen == 16 && ints_get(s, 200, 0) == 114 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 114 && ints_get(s, 204, 0) == 121 && ints_get(s, 205, 0) == 95 && ints_get(s, 206, 0) == 111 && ints_get(s, 207, 0) == 110 && ints_get(s, 208, 0) == 95 && ints_get(s, 209, 0) == 102 && ints_get(s, 210, 0) == 97 && ints_get(s, 211, 0) == 105 && ints_get(s, 212, 0) == 108 && ints_get(s, 213, 0) == 117 && ints_get(s, 214, 0) == 114 && ints_get(s, 215, 0) == 101) ? 8 :
  (klen == 13 && ints_get(s, 200, 0) == 115 && ints_get(s, 201, 0) == 101 && ints_get(s, 202, 0) == 110 && ints_get(s, 203, 0) == 100 && ints_get(s, 204, 0) == 105 && ints_get(s, 205, 0) == 110 && ints_get(s, 206, 0) == 103 && ints_get(s, 207, 0) == 95 && ints_get(s, 208, 0) == 113 && ints_get(s, 209, 0) == 117 && ints_get(s, 210, 0) == 101 && ints_get(s, 211, 0) == 117 && ints_get(s, 212, 0) == 101) ? 9 :
  (klen == 11 && ints_get(s, 200, 0) == 99 && ints_get(s, 201, 0) == 111 && ints_get(s, 202, 0) == 109 && ints_get(s, 203, 0) == 112 && ints_get(s, 204, 0) == 114 && ints_get(s, 205, 0) == 101 && ints_get(s, 206, 0) == 115 && ints_get(s, 207, 0) == 115 && ints_get(s, 208, 0) == 105 && ints_get(s, 209, 0) == 111 && ints_get(s, 210, 0) == 110) ? 10 :
  (klen == 12 && ints_get(s, 200, 0) == 116 && ints_get(s, 201, 0) == 108 && ints_get(s, 202, 0) == 115 && ints_get(s, 203, 0) == 95 && ints_get(s, 204, 0) == 105 && ints_get(s, 205, 0) == 110 && ints_get(s, 206, 0) == 115 && ints_get(s, 207, 0) == 101 && ints_get(s, 208, 0) == 99 && ints_get(s, 209, 0) == 117 && ints_get(s, 210, 0) == 114 && ints_get(s, 211, 0) == 101) ? 11 :
  (klen == 10 && ints_get(s, 200, 0) == 98 && ints_get(s, 201, 0) == 97 && ints_get(s, 202, 0) == 116 && ints_get(s, 203, 0) == 99 && ints_get(s, 204, 0) == 104 && ints_get(s, 205, 0) == 95 && ints_get(s, 206, 0) == 115 && ints_get(s, 207, 0) == 105 && ints_get(s, 208, 0) == 122 && ints_get(s, 209, 0) == 101) ? 12 :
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
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 104) in
  let b12 = ints_set(b11, 312, 116) in
  let b13 = ints_set(b12, 313, 116) in
  let b14 = ints_set(b13, 314, 112) in
  let b15 = ints_set(b14, 315, 115) in
  let b16 = ints_set(b15, 316, 58) in
  let b17 = ints_set(b16, 317, 47) in
  let b18 = ints_set(b17, 318, 47) in
  let b19 = ints_set(b18, 319, 101) in
  let b20 = ints_set(b19, 320, 115) in
  let b21 = ints_set(b20, 321, 46) in
  let b22 = ints_set(b21, 322, 108) in
  let b23 = ints_set(b22, 323, 111) in
  let b24 = ints_set(b23, 324, 99) in
  let b25 = ints_set(b24, 325, 97) in
  let b26 = ints_set(b25, 326, 108) in
  let b27 = ints_set(b26, 327, 58) in
  let b28 = ints_set(b27, 328, 57) in
  let b29 = ints_set(b28, 329, 50) in
  let b30 = ints_set(b29, 330, 48) in
  let b31 = ints_set(b30, 331, 48) in
  let b32 = ints_set(b31, 332, 10) in
  record_vec(b32, 1, 33, 1);

fn vec_2(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 112) in
  let b2 = ints_set(b1, 302, 105) in
  let b3 = ints_set(b2, 303, 95) in
  let b4 = ints_set(b3, 304, 107) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 121) in
  let b7 = ints_set(b6, 307, 58) in
  let b8 = ints_set(b7, 308, 32) in
  let b9 = ints_set(b8, 309, 101) in
  let b10 = ints_set(b9, 310, 115) in
  let b11 = ints_set(b10, 311, 95) in
  let b12 = ints_set(b11, 312, 115) in
  let b13 = ints_set(b12, 313, 101) in
  let b14 = ints_set(b13, 314, 99) in
  let b15 = ints_set(b14, 315, 114) in
  let b16 = ints_set(b15, 316, 101) in
  let b17 = ints_set(b16, 317, 116) in
  let b18 = ints_set(b17, 318, 95) in
  let b19 = ints_set(b18, 319, 107) in
  let b20 = ints_set(b19, 320, 101) in
  let b21 = ints_set(b20, 321, 121) in
  let b22 = ints_set(b21, 322, 10) in
  record_vec(b22, 2, 23, 1);

fn vec_3(s: ints) -> ints =
  let b0 = ints_set(s, 300, 99) in
  let b1 = ints_set(b0, 301, 108) in
  let b2 = ints_set(b1, 302, 111) in
  let b3 = ints_set(b2, 303, 117) in
  let b4 = ints_set(b3, 304, 100) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 105) in
  let b7 = ints_set(b6, 307, 100) in
  let b8 = ints_set(b7, 308, 58) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 112) in
  let b11 = ints_set(b10, 311, 114) in
  let b12 = ints_set(b11, 312, 111) in
  let b13 = ints_set(b12, 313, 100) in
  let b14 = ints_set(b13, 314, 58) in
  let b15 = ints_set(b14, 315, 100) in
  let b16 = ints_set(b15, 316, 88) in
  let b17 = ints_set(b16, 317, 77) in
  let b18 = ints_set(b17, 318, 116) in
  let b19 = ints_set(b18, 319, 90) in
  let b20 = ints_set(b19, 320, 87) in
  let b21 = ints_set(b20, 321, 70) in
  let b22 = ints_set(b21, 322, 122) in
  let b23 = ints_set(b22, 323, 100) in
  let b24 = ints_set(b23, 324, 67) in
  let b25 = ints_set(b24, 325, 48) in
  let b26 = ints_set(b25, 326, 120) in
  let b27 = ints_set(b26, 327, 10) in
  record_vec(b27, 3, 28, 1);

fn vec_4(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 117) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 104) in
  let b4 = ints_set(b3, 304, 58) in
  let b5 = ints_set(b4, 305, 32) in
  let b6 = ints_set(b5, 306, 98) in
  let b7 = ints_set(b6, 307, 101) in
  let b8 = ints_set(b7, 308, 97) in
  let b9 = ints_set(b8, 309, 114) in
  let b10 = ints_set(b9, 310, 101) in
  let b11 = ints_set(b10, 311, 114) in
  let b12 = ints_set(b11, 312, 10) in
  record_vec(b12, 4, 13, 1);

fn vec_5(s: ints) -> ints =
  let b0 = ints_set(s, 300, 105) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 120) in
  let b5 = ints_set(b4, 305, 58) in
  let b6 = ints_set(b5, 306, 32) in
  let b7 = ints_set(b6, 307, 108) in
  let b8 = ints_set(b7, 308, 111) in
  let b9 = ints_set(b8, 309, 103) in
  let b10 = ints_set(b9, 310, 115) in
  let b11 = ints_set(b10, 311, 45) in
  let b12 = ints_set(b11, 312, 111) in
  let b13 = ints_set(b12, 313, 116) in
  let b14 = ints_set(b13, 314, 101) in
  let b15 = ints_set(b14, 315, 108) in
  let b16 = ints_set(b15, 316, 45) in
  let b17 = ints_set(b16, 317, 100) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 102) in
  let b20 = ints_set(b19, 320, 97) in
  let b21 = ints_set(b20, 321, 117) in
  let b22 = ints_set(b21, 322, 108) in
  let b23 = ints_set(b22, 323, 116) in
  let b24 = ints_set(b23, 324, 10) in
  record_vec(b24, 5, 25, 1);

fn vec_6(s: ints) -> ints =
  let b0 = ints_set(s, 300, 112) in
  let b1 = ints_set(b0, 301, 105) in
  let b2 = ints_set(b1, 302, 112) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 108) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 101) in
  let b8 = ints_set(b7, 308, 58) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 111) in
  let b11 = ints_set(b10, 311, 116) in
  let b12 = ints_set(b11, 312, 101) in
  let b13 = ints_set(b12, 313, 108) in
  let b14 = ints_set(b13, 314, 45) in
  let b15 = ints_set(b14, 315, 105) in
  let b16 = ints_set(b15, 316, 110) in
  let b17 = ints_set(b16, 317, 103) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 115) in
  let b20 = ints_set(b19, 320, 116) in
  let b21 = ints_set(b20, 321, 10) in
  record_vec(b21, 6, 22, 1);

fn vec_7(s: ints) -> ints =
  let b0 = ints_set(s, 300, 116) in
  let b1 = ints_set(b0, 301, 105) in
  let b2 = ints_set(b1, 302, 109) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 117) in
  let b6 = ints_set(b5, 306, 116) in
  let b7 = ints_set(b6, 307, 58) in
  let b8 = ints_set(b7, 308, 32) in
  let b9 = ints_set(b8, 309, 49) in
  let b10 = ints_set(b9, 310, 53) in
  let b11 = ints_set(b10, 311, 115) in
  let b12 = ints_set(b11, 312, 10) in
  record_vec(b12, 7, 13, 1);

fn vec_8(s: ints) -> ints =
  let b0 = ints_set(s, 300, 114) in
  let b1 = ints_set(b0, 301, 101) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 114) in
  let b4 = ints_set(b3, 304, 121) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 111) in
  let b7 = ints_set(b6, 307, 110) in
  let b8 = ints_set(b7, 308, 95) in
  let b9 = ints_set(b8, 309, 102) in
  let b10 = ints_set(b9, 310, 97) in
  let b11 = ints_set(b10, 311, 105) in
  let b12 = ints_set(b11, 312, 108) in
  let b13 = ints_set(b12, 313, 117) in
  let b14 = ints_set(b13, 314, 114) in
  let b15 = ints_set(b14, 315, 101) in
  let b16 = ints_set(b15, 316, 58) in
  let b17 = ints_set(b16, 317, 32) in
  let b18 = ints_set(b17, 318, 116) in
  let b19 = ints_set(b18, 319, 114) in
  let b20 = ints_set(b19, 320, 117) in
  let b21 = ints_set(b20, 321, 101) in
  let b22 = ints_set(b21, 322, 10) in
  record_vec(b22, 8, 23, 1);

fn vec_9(s: ints) -> ints =
  let b0 = ints_set(s, 300, 115) in
  let b1 = ints_set(b0, 301, 101) in
  let b2 = ints_set(b1, 302, 110) in
  let b3 = ints_set(b2, 303, 100) in
  let b4 = ints_set(b3, 304, 105) in
  let b5 = ints_set(b4, 305, 110) in
  let b6 = ints_set(b5, 306, 103) in
  let b7 = ints_set(b6, 307, 95) in
  let b8 = ints_set(b7, 308, 113) in
  let b9 = ints_set(b8, 309, 117) in
  let b10 = ints_set(b9, 310, 101) in
  let b11 = ints_set(b10, 311, 117) in
  let b12 = ints_set(b11, 312, 101) in
  let b13 = ints_set(b12, 313, 58) in
  let b14 = ints_set(b13, 314, 32) in
  let b15 = ints_set(b14, 315, 116) in
  let b16 = ints_set(b15, 316, 114) in
  let b17 = ints_set(b16, 317, 117) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 10) in
  record_vec(b19, 9, 20, 1);

fn vec_10(s: ints) -> ints =
  let b0 = ints_set(s, 300, 99) in
  let b1 = ints_set(b0, 301, 111) in
  let b2 = ints_set(b1, 302, 109) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 114) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 115) in
  let b8 = ints_set(b7, 308, 105) in
  let b9 = ints_set(b8, 309, 111) in
  let b10 = ints_set(b9, 310, 110) in
  let b11 = ints_set(b10, 311, 58) in
  let b12 = ints_set(b11, 312, 32) in
  let b13 = ints_set(b12, 313, 103) in
  let b14 = ints_set(b13, 314, 122) in
  let b15 = ints_set(b14, 315, 105) in
  let b16 = ints_set(b15, 316, 112) in
  let b17 = ints_set(b16, 317, 10) in
  record_vec(b17, 10, 18, 1);

fn vec_11(s: ints) -> ints =
  let b0 = ints_set(s, 300, 116) in
  let b1 = ints_set(b0, 301, 108) in
  let b2 = ints_set(b1, 302, 115) in
  let b3 = ints_set(b2, 303, 95) in
  let b4 = ints_set(b3, 304, 105) in
  let b5 = ints_set(b4, 305, 110) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 101) in
  let b8 = ints_set(b7, 308, 99) in
  let b9 = ints_set(b8, 309, 117) in
  let b10 = ints_set(b9, 310, 114) in
  let b11 = ints_set(b10, 311, 101) in
  let b12 = ints_set(b11, 312, 58) in
  let b13 = ints_set(b12, 313, 32) in
  let b14 = ints_set(b13, 314, 102) in
  let b15 = ints_set(b14, 315, 97) in
  let b16 = ints_set(b15, 316, 108) in
  let b17 = ints_set(b16, 317, 115) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 10) in
  record_vec(b19, 11, 20, 1);

fn vec_12(s: ints) -> ints =
  let b0 = ints_set(s, 300, 98) in
  let b1 = ints_set(b0, 301, 97) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 99) in
  let b4 = ints_set(b3, 304, 104) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 105) in
  let b8 = ints_set(b7, 308, 122) in
  let b9 = ints_set(b8, 309, 101) in
  let b10 = ints_set(b9, 310, 58) in
  let b11 = ints_set(b10, 311, 32) in
  let b12 = ints_set(b11, 312, 53) in
  let b13 = ints_set(b12, 313, 49) in
  let b14 = ints_set(b13, 314, 50) in
  let b15 = ints_set(b14, 315, 10) in
  record_vec(b15, 12, 16, 1);

fn vec_13(s: ints) -> ints =
  let b0 = ints_set(s, 300, 35) in
  let b1 = ints_set(b0, 301, 32) in
  let b2 = ints_set(b1, 302, 99) in
  let b3 = ints_set(b2, 303, 111) in
  let b4 = ints_set(b3, 304, 109) in
  let b5 = ints_set(b4, 305, 109) in
  let b6 = ints_set(b5, 306, 101) in
  let b7 = ints_set(b6, 307, 110) in
  let b8 = ints_set(b7, 308, 116) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 108) in
  let b11 = ints_set(b10, 311, 105) in
  let b12 = ints_set(b11, 312, 110) in
  let b13 = ints_set(b12, 313, 101) in
  let b14 = ints_set(b13, 314, 32) in
  let b15 = ints_set(b14, 315, 111) in
  let b16 = ints_set(b15, 316, 110) in
  let b17 = ints_set(b16, 317, 108) in
  let b18 = ints_set(b17, 318, 121) in
  let b19 = ints_set(b18, 319, 10) in
  record_vec(b19, 13, 20, 1);

fn vec_14(s: ints) -> ints =
  let b0 = ints_set(s, 300, 35) in
  let b1 = ints_set(b0, 301, 32) in
  let b2 = ints_set(b1, 302, 104) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 97) in
  let b5 = ints_set(b4, 305, 100) in
  let b6 = ints_set(b5, 306, 101) in
  let b7 = ints_set(b6, 307, 114) in
  let b8 = ints_set(b7, 308, 10) in
  let b9 = ints_set(b8, 309, 101) in
  let b10 = ints_set(b9, 310, 110) in
  let b11 = ints_set(b10, 311, 100) in
  let b12 = ints_set(b11, 312, 112) in
  let b13 = ints_set(b12, 313, 111) in
  let b14 = ints_set(b13, 314, 105) in
  let b15 = ints_set(b14, 315, 110) in
  let b16 = ints_set(b15, 316, 116) in
  let b17 = ints_set(b16, 317, 115) in
  let b18 = ints_set(b17, 318, 58) in
  let b19 = ints_set(b18, 319, 32) in
  let b20 = ints_set(b19, 320, 104) in
  let b21 = ints_set(b20, 321, 116) in
  let b22 = ints_set(b21, 322, 116) in
  let b23 = ints_set(b22, 323, 112) in
  let b24 = ints_set(b23, 324, 115) in
  let b25 = ints_set(b24, 325, 58) in
  let b26 = ints_set(b25, 326, 47) in
  let b27 = ints_set(b26, 327, 47) in
  let b28 = ints_set(b27, 328, 101) in
  let b29 = ints_set(b28, 329, 115) in
  let b30 = ints_set(b29, 330, 49) in
  let b31 = ints_set(b30, 331, 58) in
  let b32 = ints_set(b31, 332, 57) in
  let b33 = ints_set(b32, 333, 50) in
  let b34 = ints_set(b33, 334, 48) in
  let b35 = ints_set(b34, 335, 48) in
  let b36 = ints_set(b35, 336, 10) in
  record_vec(b36, 14, 37, 1);

fn vec_15(s: ints) -> ints =
  let b0 = ints_set(s, 300, 99) in
  let b1 = ints_set(b0, 301, 108) in
  let b2 = ints_set(b1, 302, 111) in
  let b3 = ints_set(b2, 303, 117) in
  let b4 = ints_set(b3, 304, 100) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 105) in
  let b7 = ints_set(b6, 307, 100) in
  let b8 = ints_set(b7, 308, 58) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 99) in
  let b11 = ints_set(b10, 311, 105) in
  let b12 = ints_set(b11, 312, 100) in
  let b13 = ints_set(b12, 313, 13) in
  let b14 = ints_set(b13, 314, 10) in
  let b15 = ints_set(b14, 315, 116) in
  let b16 = ints_set(b15, 316, 105) in
  let b17 = ints_set(b16, 317, 109) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 111) in
  let b20 = ints_set(b19, 320, 117) in
  let b21 = ints_set(b20, 321, 116) in
  let b22 = ints_set(b21, 322, 58) in
  let b23 = ints_set(b22, 323, 32) in
  let b24 = ints_set(b23, 324, 49) in
  let b25 = ints_set(b24, 325, 48) in
  let b26 = ints_set(b25, 326, 115) in
  let b27 = ints_set(b26, 327, 13) in
  let b28 = ints_set(b27, 328, 10) in
  record_vec(b28, 15, 29, 1);

fn vec_16(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 104) in
  let b12 = ints_set(b11, 312, 116) in
  let b13 = ints_set(b12, 313, 116) in
  let b14 = ints_set(b13, 314, 112) in
  let b15 = ints_set(b14, 315, 115) in
  let b16 = ints_set(b15, 316, 58) in
  let b17 = ints_set(b16, 317, 47) in
  let b18 = ints_set(b17, 318, 47) in
  let b19 = ints_set(b18, 319, 101) in
  let b20 = ints_set(b19, 320, 115) in
  let b21 = ints_set(b20, 321, 50) in
  let b22 = ints_set(b21, 322, 58) in
  let b23 = ints_set(b22, 323, 57) in
  let b24 = ints_set(b23, 324, 50) in
  let b25 = ints_set(b24, 325, 48) in
  let b26 = ints_set(b25, 326, 48) in
  let b27 = ints_set(b26, 327, 10) in
  let b28 = ints_set(b27, 328, 105) in
  let b29 = ints_set(b28, 329, 110) in
  let b30 = ints_set(b29, 330, 100) in
  let b31 = ints_set(b30, 331, 101) in
  let b32 = ints_set(b31, 332, 120) in
  let b33 = ints_set(b32, 333, 58) in
  let b34 = ints_set(b33, 334, 32) in
  let b35 = ints_set(b34, 335, 109) in
  let b36 = ints_set(b35, 336, 101) in
  let b37 = ints_set(b36, 337, 116) in
  let b38 = ints_set(b37, 338, 114) in
  let b39 = ints_set(b38, 339, 105) in
  let b40 = ints_set(b39, 340, 99) in
  let b41 = ints_set(b40, 341, 115) in
  let b42 = ints_set(b41, 342, 10) in
  record_vec(b42, 16, 43, 1);

fn vec_17(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 112) in
  let b2 = ints_set(b1, 302, 105) in
  let b3 = ints_set(b2, 303, 95) in
  let b4 = ints_set(b3, 304, 107) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 121) in
  let b7 = ints_set(b6, 307, 58) in
  let b8 = ints_set(b7, 308, 32) in
  let b9 = ints_set(b8, 309, 107) in
  let b10 = ints_set(b9, 310, 49) in
  let b11 = ints_set(b10, 311, 10) in
  let b12 = ints_set(b11, 312, 112) in
  let b13 = ints_set(b12, 313, 105) in
  let b14 = ints_set(b13, 314, 112) in
  let b15 = ints_set(b14, 315, 101) in
  let b16 = ints_set(b15, 316, 108) in
  let b17 = ints_set(b16, 317, 105) in
  let b18 = ints_set(b17, 318, 110) in
  let b19 = ints_set(b18, 319, 101) in
  let b20 = ints_set(b19, 320, 58) in
  let b21 = ints_set(b20, 321, 32) in
  let b22 = ints_set(b21, 322, 112) in
  let b23 = ints_set(b22, 323, 49) in
  let b24 = ints_set(b23, 324, 10) in
  record_vec(b24, 17, 25, 1);

fn vec_18(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 117) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 104) in
  let b4 = ints_set(b3, 304, 58) in
  let b5 = ints_set(b4, 305, 32) in
  let b6 = ints_set(b5, 306, 98) in
  let b7 = ints_set(b6, 307, 97) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 105) in
  let b10 = ints_set(b9, 310, 99) in
  let b11 = ints_set(b10, 311, 10) in
  let b12 = ints_set(b11, 312, 98) in
  let b13 = ints_set(b12, 313, 97) in
  let b14 = ints_set(b13, 314, 116) in
  let b15 = ints_set(b14, 315, 99) in
  let b16 = ints_set(b15, 316, 104) in
  let b17 = ints_set(b16, 317, 95) in
  let b18 = ints_set(b17, 318, 115) in
  let b19 = ints_set(b18, 319, 105) in
  let b20 = ints_set(b19, 320, 122) in
  let b21 = ints_set(b20, 321, 101) in
  let b22 = ints_set(b21, 322, 58) in
  let b23 = ints_set(b22, 323, 32) in
  let b24 = ints_set(b23, 324, 50) in
  let b25 = ints_set(b24, 325, 53) in
  let b26 = ints_set(b25, 326, 54) in
  let b27 = ints_set(b26, 327, 10) in
  record_vec(b27, 18, 28, 1);

fn vec_19(s: ints) -> ints =
  let b0 = ints_set(s, 300, 114) in
  let b1 = ints_set(b0, 301, 101) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 114) in
  let b4 = ints_set(b3, 304, 121) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 111) in
  let b7 = ints_set(b6, 307, 110) in
  let b8 = ints_set(b7, 308, 95) in
  let b9 = ints_set(b8, 309, 102) in
  let b10 = ints_set(b9, 310, 97) in
  let b11 = ints_set(b10, 311, 105) in
  let b12 = ints_set(b11, 312, 108) in
  let b13 = ints_set(b12, 313, 117) in
  let b14 = ints_set(b13, 314, 114) in
  let b15 = ints_set(b14, 315, 101) in
  let b16 = ints_set(b15, 316, 58) in
  let b17 = ints_set(b16, 317, 32) in
  let b18 = ints_set(b17, 318, 102) in
  let b19 = ints_set(b18, 319, 97) in
  let b20 = ints_set(b19, 320, 108) in
  let b21 = ints_set(b20, 321, 115) in
  let b22 = ints_set(b21, 322, 101) in
  let b23 = ints_set(b22, 323, 10) in
  let b24 = ints_set(b23, 324, 115) in
  let b25 = ints_set(b24, 325, 101) in
  let b26 = ints_set(b25, 326, 110) in
  let b27 = ints_set(b26, 327, 100) in
  let b28 = ints_set(b27, 328, 105) in
  let b29 = ints_set(b28, 329, 110) in
  let b30 = ints_set(b29, 330, 103) in
  let b31 = ints_set(b30, 331, 95) in
  let b32 = ints_set(b31, 332, 113) in
  let b33 = ints_set(b32, 333, 117) in
  let b34 = ints_set(b33, 334, 101) in
  let b35 = ints_set(b34, 335, 117) in
  let b36 = ints_set(b35, 336, 101) in
  let b37 = ints_set(b36, 337, 58) in
  let b38 = ints_set(b37, 338, 32) in
  let b39 = ints_set(b38, 339, 102) in
  let b40 = ints_set(b39, 340, 97) in
  let b41 = ints_set(b40, 341, 108) in
  let b42 = ints_set(b41, 342, 115) in
  let b43 = ints_set(b42, 343, 101) in
  let b44 = ints_set(b43, 344, 10) in
  record_vec(b44, 19, 45, 1);

fn vec_20(s: ints) -> ints =
  let b0 = ints_set(s, 300, 99) in
  let b1 = ints_set(b0, 301, 111) in
  let b2 = ints_set(b1, 302, 109) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 114) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 115) in
  let b8 = ints_set(b7, 308, 105) in
  let b9 = ints_set(b8, 309, 111) in
  let b10 = ints_set(b9, 310, 110) in
  let b11 = ints_set(b10, 311, 58) in
  let b12 = ints_set(b11, 312, 32) in
  let b13 = ints_set(b12, 313, 110) in
  let b14 = ints_set(b13, 314, 111) in
  let b15 = ints_set(b14, 315, 110) in
  let b16 = ints_set(b15, 316, 101) in
  let b17 = ints_set(b16, 317, 10) in
  let b18 = ints_set(b17, 318, 35) in
  let b19 = ints_set(b18, 319, 32) in
  let b20 = ints_set(b19, 320, 109) in
  let b21 = ints_set(b20, 321, 105) in
  let b22 = ints_set(b21, 322, 100) in
  let b23 = ints_set(b22, 323, 32) in
  let b24 = ints_set(b23, 324, 99) in
  let b25 = ints_set(b24, 325, 111) in
  let b26 = ints_set(b25, 326, 109) in
  let b27 = ints_set(b26, 327, 109) in
  let b28 = ints_set(b27, 328, 101) in
  let b29 = ints_set(b28, 329, 110) in
  let b30 = ints_set(b29, 330, 116) in
  let b31 = ints_set(b30, 331, 10) in
  let b32 = ints_set(b31, 332, 116) in
  let b33 = ints_set(b32, 333, 108) in
  let b34 = ints_set(b33, 334, 115) in
  let b35 = ints_set(b34, 335, 95) in
  let b36 = ints_set(b35, 336, 105) in
  let b37 = ints_set(b36, 337, 110) in
  let b38 = ints_set(b37, 338, 115) in
  let b39 = ints_set(b38, 339, 101) in
  let b40 = ints_set(b39, 340, 99) in
  let b41 = ints_set(b40, 341, 117) in
  let b42 = ints_set(b41, 342, 114) in
  let b43 = ints_set(b42, 343, 101) in
  let b44 = ints_set(b43, 344, 58) in
  let b45 = ints_set(b44, 345, 32) in
  let b46 = ints_set(b45, 346, 116) in
  let b47 = ints_set(b46, 347, 114) in
  let b48 = ints_set(b47, 348, 117) in
  let b49 = ints_set(b48, 349, 101) in
  let b50 = ints_set(b49, 350, 10) in
  record_vec(b50, 20, 51, 1);

fn vec_21(s: ints) -> ints =
  let b0 = ints_set(s, 300, 105) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 120) in
  let b5 = ints_set(b4, 305, 58) in
  let b6 = ints_set(b5, 306, 32) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 114) in
  let b9 = ints_set(b8, 309, 97) in
  let b10 = ints_set(b9, 310, 99) in
  let b11 = ints_set(b10, 311, 101) in
  let b12 = ints_set(b11, 312, 115) in
  let b13 = ints_set(b12, 313, 13) in
  let b14 = ints_set(b13, 314, 10) in
  let b15 = ints_set(b14, 315, 13) in
  let b16 = ints_set(b15, 316, 10) in
  let b17 = ints_set(b16, 317, 112) in
  let b18 = ints_set(b17, 318, 105) in
  let b19 = ints_set(b18, 319, 112) in
  let b20 = ints_set(b19, 320, 101) in
  let b21 = ints_set(b20, 321, 108) in
  let b22 = ints_set(b21, 322, 105) in
  let b23 = ints_set(b22, 323, 110) in
  let b24 = ints_set(b23, 324, 101) in
  let b25 = ints_set(b24, 325, 58) in
  let b26 = ints_set(b25, 326, 32) in
  let b27 = ints_set(b26, 327, 116) in
  let b28 = ints_set(b27, 328, 114) in
  let b29 = ints_set(b28, 329, 13) in
  let b30 = ints_set(b29, 330, 10) in
  record_vec(b30, 21, 31, 1);

fn vec_22(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 101) in
  let b12 = ints_set(b11, 312, 10) in
  let b13 = ints_set(b12, 313, 97) in
  let b14 = ints_set(b13, 314, 112) in
  let b15 = ints_set(b14, 315, 105) in
  let b16 = ints_set(b15, 316, 95) in
  let b17 = ints_set(b16, 317, 107) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 121) in
  let b20 = ints_set(b19, 320, 58) in
  let b21 = ints_set(b20, 321, 32) in
  let b22 = ints_set(b21, 322, 107) in
  let b23 = ints_set(b22, 323, 10) in
  let b24 = ints_set(b23, 324, 105) in
  let b25 = ints_set(b24, 325, 110) in
  let b26 = ints_set(b25, 326, 100) in
  let b27 = ints_set(b26, 327, 101) in
  let b28 = ints_set(b27, 328, 120) in
  let b29 = ints_set(b28, 329, 58) in
  let b30 = ints_set(b29, 330, 32) in
  let b31 = ints_set(b30, 331, 105) in
  let b32 = ints_set(b31, 332, 10) in
  let b33 = ints_set(b32, 333, 116) in
  let b34 = ints_set(b33, 334, 105) in
  let b35 = ints_set(b34, 335, 109) in
  let b36 = ints_set(b35, 336, 101) in
  let b37 = ints_set(b36, 337, 111) in
  let b38 = ints_set(b37, 338, 117) in
  let b39 = ints_set(b38, 339, 116) in
  let b40 = ints_set(b39, 340, 58) in
  let b41 = ints_set(b40, 341, 32) in
  let b42 = ints_set(b41, 342, 53) in
  let b43 = ints_set(b42, 343, 115) in
  let b44 = ints_set(b43, 344, 10) in
  record_vec(b44, 22, 45, 1);

fn vec_23(s: ints) -> ints =
  let b0 = ints_set(s, 300, 117) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 107) in
  let b3 = ints_set(b2, 303, 110) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 119) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 95) in
  let b8 = ints_set(b7, 308, 107) in
  let b9 = ints_set(b8, 309, 101) in
  let b10 = ints_set(b9, 310, 121) in
  let b11 = ints_set(b10, 311, 58) in
  let b12 = ints_set(b11, 312, 32) in
  let b13 = ints_set(b12, 313, 49) in
  let b14 = ints_set(b13, 314, 10) in
  record_vec(b14, 23, 15, 0);

fn vec_24(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 97) in
  let b12 = ints_set(b11, 312, 10) in
  let b13 = ints_set(b12, 313, 101) in
  let b14 = ints_set(b13, 314, 110) in
  let b15 = ints_set(b14, 315, 100) in
  let b16 = ints_set(b15, 316, 112) in
  let b17 = ints_set(b16, 317, 111) in
  let b18 = ints_set(b17, 318, 105) in
  let b19 = ints_set(b18, 319, 110) in
  let b20 = ints_set(b19, 320, 116) in
  let b21 = ints_set(b20, 321, 115) in
  let b22 = ints_set(b21, 322, 58) in
  let b23 = ints_set(b22, 323, 32) in
  let b24 = ints_set(b23, 324, 98) in
  let b25 = ints_set(b24, 325, 10) in
  record_vec(b25, 24, 26, 0);

fn vec_25(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 112) in
  let b2 = ints_set(b1, 302, 105) in
  let b3 = ints_set(b2, 303, 95) in
  let b4 = ints_set(b3, 304, 107) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 121) in
  let b7 = ints_set(b6, 307, 58) in
  let b8 = ints_set(b7, 308, 32) in
  let b9 = ints_set(b8, 309, 97) in
  let b10 = ints_set(b9, 310, 10) in
  let b11 = ints_set(b10, 311, 97) in
  let b12 = ints_set(b11, 312, 112) in
  let b13 = ints_set(b12, 313, 105) in
  let b14 = ints_set(b13, 314, 95) in
  let b15 = ints_set(b14, 315, 107) in
  let b16 = ints_set(b15, 316, 101) in
  let b17 = ints_set(b16, 317, 121) in
  let b18 = ints_set(b17, 318, 58) in
  let b19 = ints_set(b18, 319, 32) in
  let b20 = ints_set(b19, 320, 98) in
  let b21 = ints_set(b20, 321, 10) in
  record_vec(b21, 25, 22, 0);

fn vec_26(s: ints) -> ints =
  let b0 = ints_set(s, 300, 99) in
  let b1 = ints_set(b0, 301, 108) in
  let b2 = ints_set(b1, 302, 111) in
  let b3 = ints_set(b2, 303, 117) in
  let b4 = ints_set(b3, 304, 100) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 105) in
  let b7 = ints_set(b6, 307, 100) in
  let b8 = ints_set(b7, 308, 58) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 97) in
  let b11 = ints_set(b10, 311, 10) in
  let b12 = ints_set(b11, 312, 99) in
  let b13 = ints_set(b12, 313, 108) in
  let b14 = ints_set(b13, 314, 111) in
  let b15 = ints_set(b14, 315, 117) in
  let b16 = ints_set(b15, 316, 100) in
  let b17 = ints_set(b16, 317, 95) in
  let b18 = ints_set(b17, 318, 105) in
  let b19 = ints_set(b18, 319, 100) in
  let b20 = ints_set(b19, 320, 58) in
  let b21 = ints_set(b20, 321, 32) in
  let b22 = ints_set(b21, 322, 98) in
  let b23 = ints_set(b22, 323, 10) in
  record_vec(b23, 26, 24, 0);

fn vec_27(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 117) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 104) in
  let b4 = ints_set(b3, 304, 58) in
  let b5 = ints_set(b4, 305, 32) in
  let b6 = ints_set(b5, 306, 97) in
  let b7 = ints_set(b6, 307, 10) in
  let b8 = ints_set(b7, 308, 97) in
  let b9 = ints_set(b8, 309, 117) in
  let b10 = ints_set(b9, 310, 116) in
  let b11 = ints_set(b10, 311, 104) in
  let b12 = ints_set(b11, 312, 58) in
  let b13 = ints_set(b12, 313, 32) in
  let b14 = ints_set(b13, 314, 98) in
  let b15 = ints_set(b14, 315, 10) in
  record_vec(b15, 27, 16, 0);

fn vec_28(s: ints) -> ints =
  let b0 = ints_set(s, 300, 105) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 120) in
  let b5 = ints_set(b4, 305, 58) in
  let b6 = ints_set(b5, 306, 32) in
  let b7 = ints_set(b6, 307, 97) in
  let b8 = ints_set(b7, 308, 10) in
  let b9 = ints_set(b8, 309, 105) in
  let b10 = ints_set(b9, 310, 110) in
  let b11 = ints_set(b10, 311, 100) in
  let b12 = ints_set(b11, 312, 101) in
  let b13 = ints_set(b12, 313, 120) in
  let b14 = ints_set(b13, 314, 58) in
  let b15 = ints_set(b14, 315, 32) in
  let b16 = ints_set(b15, 316, 98) in
  let b17 = ints_set(b16, 317, 10) in
  record_vec(b17, 28, 18, 0);

fn vec_29(s: ints) -> ints =
  let b0 = ints_set(s, 300, 112) in
  let b1 = ints_set(b0, 301, 105) in
  let b2 = ints_set(b1, 302, 112) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 108) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 101) in
  let b8 = ints_set(b7, 308, 58) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 97) in
  let b11 = ints_set(b10, 311, 10) in
  let b12 = ints_set(b11, 312, 112) in
  let b13 = ints_set(b12, 313, 105) in
  let b14 = ints_set(b13, 314, 112) in
  let b15 = ints_set(b14, 315, 101) in
  let b16 = ints_set(b15, 316, 108) in
  let b17 = ints_set(b16, 317, 105) in
  let b18 = ints_set(b17, 318, 110) in
  let b19 = ints_set(b18, 319, 101) in
  let b20 = ints_set(b19, 320, 58) in
  let b21 = ints_set(b20, 321, 32) in
  let b22 = ints_set(b21, 322, 98) in
  let b23 = ints_set(b22, 323, 10) in
  record_vec(b23, 29, 24, 0);

fn vec_30(s: ints) -> ints =
  let b0 = ints_set(s, 300, 116) in
  let b1 = ints_set(b0, 301, 105) in
  let b2 = ints_set(b1, 302, 109) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 117) in
  let b6 = ints_set(b5, 306, 116) in
  let b7 = ints_set(b6, 307, 58) in
  let b8 = ints_set(b7, 308, 32) in
  let b9 = ints_set(b8, 309, 49) in
  let b10 = ints_set(b9, 310, 115) in
  let b11 = ints_set(b10, 311, 10) in
  let b12 = ints_set(b11, 312, 116) in
  let b13 = ints_set(b12, 313, 105) in
  let b14 = ints_set(b13, 314, 109) in
  let b15 = ints_set(b14, 315, 101) in
  let b16 = ints_set(b15, 316, 111) in
  let b17 = ints_set(b16, 317, 117) in
  let b18 = ints_set(b17, 318, 116) in
  let b19 = ints_set(b18, 319, 58) in
  let b20 = ints_set(b19, 320, 32) in
  let b21 = ints_set(b20, 321, 50) in
  let b22 = ints_set(b21, 322, 115) in
  let b23 = ints_set(b22, 323, 10) in
  record_vec(b23, 30, 24, 0);

fn vec_31(s: ints) -> ints =
  let b0 = ints_set(s, 300, 114) in
  let b1 = ints_set(b0, 301, 101) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 114) in
  let b4 = ints_set(b3, 304, 121) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 111) in
  let b7 = ints_set(b6, 307, 110) in
  let b8 = ints_set(b7, 308, 95) in
  let b9 = ints_set(b8, 309, 102) in
  let b10 = ints_set(b9, 310, 97) in
  let b11 = ints_set(b10, 311, 105) in
  let b12 = ints_set(b11, 312, 108) in
  let b13 = ints_set(b12, 313, 117) in
  let b14 = ints_set(b13, 314, 114) in
  let b15 = ints_set(b14, 315, 101) in
  let b16 = ints_set(b15, 316, 58) in
  let b17 = ints_set(b16, 317, 32) in
  let b18 = ints_set(b17, 318, 116) in
  let b19 = ints_set(b18, 319, 114) in
  let b20 = ints_set(b19, 320, 117) in
  let b21 = ints_set(b20, 321, 101) in
  let b22 = ints_set(b21, 322, 10) in
  let b23 = ints_set(b22, 323, 114) in
  let b24 = ints_set(b23, 324, 101) in
  let b25 = ints_set(b24, 325, 116) in
  let b26 = ints_set(b25, 326, 114) in
  let b27 = ints_set(b26, 327, 121) in
  let b28 = ints_set(b27, 328, 95) in
  let b29 = ints_set(b28, 329, 111) in
  let b30 = ints_set(b29, 330, 110) in
  let b31 = ints_set(b30, 331, 95) in
  let b32 = ints_set(b31, 332, 102) in
  let b33 = ints_set(b32, 333, 97) in
  let b34 = ints_set(b33, 334, 105) in
  let b35 = ints_set(b34, 335, 108) in
  let b36 = ints_set(b35, 336, 117) in
  let b37 = ints_set(b36, 337, 114) in
  let b38 = ints_set(b37, 338, 101) in
  let b39 = ints_set(b38, 339, 58) in
  let b40 = ints_set(b39, 340, 32) in
  let b41 = ints_set(b40, 341, 102) in
  let b42 = ints_set(b41, 342, 97) in
  let b43 = ints_set(b42, 343, 108) in
  let b44 = ints_set(b43, 344, 115) in
  let b45 = ints_set(b44, 345, 101) in
  let b46 = ints_set(b45, 346, 10) in
  record_vec(b46, 31, 47, 0);

fn vec_32(s: ints) -> ints =
  let b0 = ints_set(s, 300, 115) in
  let b1 = ints_set(b0, 301, 101) in
  let b2 = ints_set(b1, 302, 110) in
  let b3 = ints_set(b2, 303, 100) in
  let b4 = ints_set(b3, 304, 105) in
  let b5 = ints_set(b4, 305, 110) in
  let b6 = ints_set(b5, 306, 103) in
  let b7 = ints_set(b6, 307, 95) in
  let b8 = ints_set(b7, 308, 113) in
  let b9 = ints_set(b8, 309, 117) in
  let b10 = ints_set(b9, 310, 101) in
  let b11 = ints_set(b10, 311, 117) in
  let b12 = ints_set(b11, 312, 101) in
  let b13 = ints_set(b12, 313, 58) in
  let b14 = ints_set(b13, 314, 32) in
  let b15 = ints_set(b14, 315, 116) in
  let b16 = ints_set(b15, 316, 114) in
  let b17 = ints_set(b16, 317, 117) in
  let b18 = ints_set(b17, 318, 101) in
  let b19 = ints_set(b18, 319, 10) in
  let b20 = ints_set(b19, 320, 115) in
  let b21 = ints_set(b20, 321, 101) in
  let b22 = ints_set(b21, 322, 110) in
  let b23 = ints_set(b22, 323, 100) in
  let b24 = ints_set(b23, 324, 105) in
  let b25 = ints_set(b24, 325, 110) in
  let b26 = ints_set(b25, 326, 103) in
  let b27 = ints_set(b26, 327, 95) in
  let b28 = ints_set(b27, 328, 113) in
  let b29 = ints_set(b28, 329, 117) in
  let b30 = ints_set(b29, 330, 101) in
  let b31 = ints_set(b30, 331, 117) in
  let b32 = ints_set(b31, 332, 101) in
  let b33 = ints_set(b32, 333, 58) in
  let b34 = ints_set(b33, 334, 32) in
  let b35 = ints_set(b34, 335, 102) in
  let b36 = ints_set(b35, 336, 97) in
  let b37 = ints_set(b36, 337, 108) in
  let b38 = ints_set(b37, 338, 115) in
  let b39 = ints_set(b38, 339, 101) in
  let b40 = ints_set(b39, 340, 10) in
  record_vec(b40, 32, 41, 0);

fn vec_33(s: ints) -> ints =
  let b0 = ints_set(s, 300, 99) in
  let b1 = ints_set(b0, 301, 111) in
  let b2 = ints_set(b1, 302, 109) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 114) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 115) in
  let b8 = ints_set(b7, 308, 105) in
  let b9 = ints_set(b8, 309, 111) in
  let b10 = ints_set(b9, 310, 110) in
  let b11 = ints_set(b10, 311, 58) in
  let b12 = ints_set(b11, 312, 32) in
  let b13 = ints_set(b12, 313, 103) in
  let b14 = ints_set(b13, 314, 122) in
  let b15 = ints_set(b14, 315, 105) in
  let b16 = ints_set(b15, 316, 112) in
  let b17 = ints_set(b16, 317, 10) in
  let b18 = ints_set(b17, 318, 99) in
  let b19 = ints_set(b18, 319, 111) in
  let b20 = ints_set(b19, 320, 109) in
  let b21 = ints_set(b20, 321, 112) in
  let b22 = ints_set(b21, 322, 114) in
  let b23 = ints_set(b22, 323, 101) in
  let b24 = ints_set(b23, 324, 115) in
  let b25 = ints_set(b24, 325, 115) in
  let b26 = ints_set(b25, 326, 105) in
  let b27 = ints_set(b26, 327, 111) in
  let b28 = ints_set(b27, 328, 110) in
  let b29 = ints_set(b28, 329, 58) in
  let b30 = ints_set(b29, 330, 32) in
  let b31 = ints_set(b30, 331, 122) in
  let b32 = ints_set(b31, 332, 115) in
  let b33 = ints_set(b32, 333, 116) in
  let b34 = ints_set(b33, 334, 100) in
  let b35 = ints_set(b34, 335, 10) in
  record_vec(b35, 33, 36, 0);

fn vec_34(s: ints) -> ints =
  let b0 = ints_set(s, 300, 116) in
  let b1 = ints_set(b0, 301, 108) in
  let b2 = ints_set(b1, 302, 115) in
  let b3 = ints_set(b2, 303, 95) in
  let b4 = ints_set(b3, 304, 105) in
  let b5 = ints_set(b4, 305, 110) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 101) in
  let b8 = ints_set(b7, 308, 99) in
  let b9 = ints_set(b8, 309, 117) in
  let b10 = ints_set(b9, 310, 114) in
  let b11 = ints_set(b10, 311, 101) in
  let b12 = ints_set(b11, 312, 58) in
  let b13 = ints_set(b12, 313, 32) in
  let b14 = ints_set(b13, 314, 116) in
  let b15 = ints_set(b14, 315, 114) in
  let b16 = ints_set(b15, 316, 117) in
  let b17 = ints_set(b16, 317, 101) in
  let b18 = ints_set(b17, 318, 10) in
  let b19 = ints_set(b18, 319, 116) in
  let b20 = ints_set(b19, 320, 108) in
  let b21 = ints_set(b20, 321, 115) in
  let b22 = ints_set(b21, 322, 95) in
  let b23 = ints_set(b22, 323, 105) in
  let b24 = ints_set(b23, 324, 110) in
  let b25 = ints_set(b24, 325, 115) in
  let b26 = ints_set(b25, 326, 101) in
  let b27 = ints_set(b26, 327, 99) in
  let b28 = ints_set(b27, 328, 117) in
  let b29 = ints_set(b28, 329, 114) in
  let b30 = ints_set(b29, 330, 101) in
  let b31 = ints_set(b30, 331, 58) in
  let b32 = ints_set(b31, 332, 32) in
  let b33 = ints_set(b32, 333, 102) in
  let b34 = ints_set(b33, 334, 97) in
  let b35 = ints_set(b34, 335, 108) in
  let b36 = ints_set(b35, 336, 115) in
  let b37 = ints_set(b36, 337, 101) in
  let b38 = ints_set(b37, 338, 10) in
  record_vec(b38, 34, 39, 0);

fn vec_35(s: ints) -> ints =
  let b0 = ints_set(s, 300, 98) in
  let b1 = ints_set(b0, 301, 97) in
  let b2 = ints_set(b1, 302, 116) in
  let b3 = ints_set(b2, 303, 99) in
  let b4 = ints_set(b3, 304, 104) in
  let b5 = ints_set(b4, 305, 95) in
  let b6 = ints_set(b5, 306, 115) in
  let b7 = ints_set(b6, 307, 105) in
  let b8 = ints_set(b7, 308, 122) in
  let b9 = ints_set(b8, 309, 101) in
  let b10 = ints_set(b9, 310, 58) in
  let b11 = ints_set(b10, 311, 32) in
  let b12 = ints_set(b11, 312, 49) in
  let b13 = ints_set(b12, 313, 10) in
  let b14 = ints_set(b13, 314, 98) in
  let b15 = ints_set(b14, 315, 97) in
  let b16 = ints_set(b15, 316, 116) in
  let b17 = ints_set(b16, 317, 99) in
  let b18 = ints_set(b17, 318, 104) in
  let b19 = ints_set(b18, 319, 95) in
  let b20 = ints_set(b19, 320, 115) in
  let b21 = ints_set(b20, 321, 105) in
  let b22 = ints_set(b21, 322, 122) in
  let b23 = ints_set(b22, 323, 101) in
  let b24 = ints_set(b23, 324, 58) in
  let b25 = ints_set(b24, 325, 32) in
  let b26 = ints_set(b25, 326, 50) in
  let b27 = ints_set(b26, 327, 10) in
  record_vec(b27, 35, 28, 0);

fn vec_36(s: ints) -> ints =
  let b0 = ints_set(s, 300, 9) in
  let b1 = ints_set(b0, 301, 101) in
  let b2 = ints_set(b1, 302, 110) in
  let b3 = ints_set(b2, 303, 100) in
  let b4 = ints_set(b3, 304, 112) in
  let b5 = ints_set(b4, 305, 111) in
  let b6 = ints_set(b5, 306, 105) in
  let b7 = ints_set(b6, 307, 110) in
  let b8 = ints_set(b7, 308, 116) in
  let b9 = ints_set(b8, 309, 115) in
  let b10 = ints_set(b9, 310, 58) in
  let b11 = ints_set(b10, 311, 32) in
  let b12 = ints_set(b11, 312, 120) in
  let b13 = ints_set(b12, 313, 10) in
  record_vec(b13, 36, 14, 0);

fn vec_37(s: ints) -> ints =
  let b0 = ints_set(s, 300, 97) in
  let b1 = ints_set(b0, 301, 112) in
  let b2 = ints_set(b1, 302, 105) in
  let b3 = ints_set(b2, 303, 95) in
  let b4 = ints_set(b3, 304, 107) in
  let b5 = ints_set(b4, 305, 101) in
  let b6 = ints_set(b5, 306, 121) in
  let b7 = ints_set(b6, 307, 58) in
  let b8 = ints_set(b7, 308, 9) in
  let b9 = ints_set(b8, 309, 120) in
  let b10 = ints_set(b9, 310, 10) in
  record_vec(b10, 37, 11, 0);

fn vec_38(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 120) in
  let b12 = ints_set(b11, 312, 0) in
  let b13 = ints_set(b12, 313, 10) in
  record_vec(b13, 38, 14, 0);

fn vec_39(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 120) in
  let b12 = ints_set(b11, 312, 7) in
  let b13 = ints_set(b12, 313, 10) in
  record_vec(b13, 39, 14, 0);

fn vec_40(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 58) in
  let b10 = ints_set(b9, 310, 32) in
  let b11 = ints_set(b10, 311, 120) in
  let b12 = ints_set(b11, 312, 127) in
  let b13 = ints_set(b12, 313, 10) in
  record_vec(b13, 40, 14, 0);

fn vec_41(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 112) in
  let b4 = ints_set(b3, 304, 111) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 116) in
  let b8 = ints_set(b7, 308, 115) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 110) in
  let b11 = ints_set(b10, 311, 111) in
  let b12 = ints_set(b11, 312, 32) in
  let b13 = ints_set(b12, 313, 99) in
  let b14 = ints_set(b13, 314, 111) in
  let b15 = ints_set(b14, 315, 108) in
  let b16 = ints_set(b15, 316, 111) in
  let b17 = ints_set(b16, 317, 110) in
  let b18 = ints_set(b17, 318, 10) in
  record_vec(b18, 41, 19, 0);

fn vec_42(s: ints) -> ints =
  let b0 = ints_set(s, 300, 58) in
  let b1 = ints_set(b0, 301, 32) in
  let b2 = ints_set(b1, 302, 118) in
  let b3 = ints_set(b2, 303, 97) in
  let b4 = ints_set(b3, 304, 108) in
  let b5 = ints_set(b4, 305, 117) in
  let b6 = ints_set(b5, 306, 101) in
  let b7 = ints_set(b6, 307, 95) in
  let b8 = ints_set(b7, 308, 119) in
  let b9 = ints_set(b8, 309, 105) in
  let b10 = ints_set(b9, 310, 116) in
  let b11 = ints_set(b10, 311, 104) in
  let b12 = ints_set(b11, 312, 111) in
  let b13 = ints_set(b12, 313, 117) in
  let b14 = ints_set(b13, 314, 116) in
  let b15 = ints_set(b14, 315, 95) in
  let b16 = ints_set(b15, 316, 107) in
  let b17 = ints_set(b16, 317, 101) in
  let b18 = ints_set(b17, 318, 121) in
  let b19 = ints_set(b18, 319, 10) in
  record_vec(b19, 42, 20, 0);

fn vec_43(s: ints) -> ints =
  let b0 = ints_set(s, 300, 105) in
  let b1 = ints_set(b0, 301, 110) in
  let b2 = ints_set(b1, 302, 100) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 120) in
  let b5 = ints_set(b4, 305, 58) in
  let b6 = ints_set(b5, 306, 32) in
  let b7 = ints_set(b6, 307, 111) in
  let b8 = ints_set(b7, 308, 107) in
  let b9 = ints_set(b8, 309, 10) in
  let b10 = ints_set(b9, 310, 35) in
  let b11 = ints_set(b10, 311, 32) in
  let b12 = ints_set(b11, 312, 99) in
  let b13 = ints_set(b12, 313, 111) in
  let b14 = ints_set(b13, 314, 109) in
  let b15 = ints_set(b14, 315, 109) in
  let b16 = ints_set(b15, 316, 101) in
  let b17 = ints_set(b16, 317, 110) in
  let b18 = ints_set(b17, 318, 116) in
  let b19 = ints_set(b18, 319, 10) in
  let b20 = ints_set(b19, 320, 105) in
  let b21 = ints_set(b20, 321, 110) in
  let b22 = ints_set(b21, 322, 100) in
  let b23 = ints_set(b22, 323, 101) in
  let b24 = ints_set(b23, 324, 120) in
  let b25 = ints_set(b24, 325, 58) in
  let b26 = ints_set(b25, 326, 32) in
  let b27 = ints_set(b26, 327, 100) in
  let b28 = ints_set(b27, 328, 117) in
  let b29 = ints_set(b28, 329, 112) in
  let b30 = ints_set(b29, 330, 10) in
  record_vec(b30, 43, 31, 0);

fn vec_44(s: ints) -> ints =
  let b0 = ints_set(s, 300, 101) in
  let b1 = ints_set(b0, 301, 108) in
  let b2 = ints_set(b1, 302, 97) in
  let b3 = ints_set(b2, 303, 115) in
  let b4 = ints_set(b3, 304, 116) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 99) in
  let b7 = ints_set(b6, 307, 95) in
  let b8 = ints_set(b7, 308, 105) in
  let b9 = ints_set(b8, 309, 110) in
  let b10 = ints_set(b9, 310, 100) in
  let b11 = ints_set(b10, 311, 101) in
  let b12 = ints_set(b11, 312, 120) in
  let b13 = ints_set(b12, 313, 58) in
  let b14 = ints_set(b13, 314, 32) in
  let b15 = ints_set(b14, 315, 119) in
  let b16 = ints_set(b15, 316, 114) in
  let b17 = ints_set(b16, 317, 111) in
  let b18 = ints_set(b17, 318, 110) in
  let b19 = ints_set(b18, 319, 103) in
  let b20 = ints_set(b19, 320, 95) in
  let b21 = ints_set(b20, 321, 110) in
  let b22 = ints_set(b21, 322, 97) in
  let b23 = ints_set(b22, 323, 109) in
  let b24 = ints_set(b23, 324, 101) in
  let b25 = ints_set(b24, 325, 10) in
  record_vec(b25, 44, 26, 0);

fn vec_45(s: ints) -> ints =
  let b0 = ints_set(s, 300, 112) in
  let b1 = ints_set(b0, 301, 105) in
  let b2 = ints_set(b1, 302, 112) in
  let b3 = ints_set(b2, 303, 101) in
  let b4 = ints_set(b3, 304, 108) in
  let b5 = ints_set(b4, 305, 105) in
  let b6 = ints_set(b5, 306, 110) in
  let b7 = ints_set(b6, 307, 101) in
  let b8 = ints_set(b7, 308, 58) in
  let b9 = ints_set(b8, 309, 32) in
  let b10 = ints_set(b9, 310, 111) in
  let b11 = ints_set(b10, 311, 107) in
  let b12 = ints_set(b11, 312, 13) in
  let b13 = ints_set(b12, 313, 10) in
  let b14 = ints_set(b13, 314, 112) in
  let b15 = ints_set(b14, 315, 105) in
  let b16 = ints_set(b15, 316, 112) in
  let b17 = ints_set(b16, 317, 101) in
  let b18 = ints_set(b17, 318, 108) in
  let b19 = ints_set(b18, 319, 105) in
  let b20 = ints_set(b19, 320, 110) in
  let b21 = ints_set(b20, 321, 101) in
  let b22 = ints_set(b21, 322, 58) in
  let b23 = ints_set(b22, 323, 32) in
  let b24 = ints_set(b23, 324, 100) in
  let b25 = ints_set(b24, 325, 117) in
  let b26 = ints_set(b25, 326, 112) in
  let b27 = ints_set(b26, 327, 95) in
  let b28 = ints_set(b27, 328, 99) in
  let b29 = ints_set(b28, 329, 114) in
  let b30 = ints_set(b29, 330, 108) in
  let b31 = ints_set(b30, 331, 102) in
  let b32 = ints_set(b31, 332, 13) in
  let b33 = ints_set(b32, 333, 10) in
  record_vec(b33, 45, 34, 0);

fn run_all(s: ints) -> ints =
  let h0 = ints_set(s, 0, 1480674373) in
  let h1 = ints_set(h0, 1, 0) in
  let h2 = ints_set(h1, 2, 0) in
  let h3 = ints_set(h2, 3, 0) in
  let h4 = ints_set(h3, 4, 0) in
  let v0 = vec_0(h4) in
  let v1 = vec_1(v0) in
  let v2 = vec_2(v1) in
  let v3 = vec_3(v2) in
  let v4 = vec_4(v3) in
  let v5 = vec_5(v4) in
  let v6 = vec_6(v5) in
  let v7 = vec_7(v6) in
  let v8 = vec_8(v7) in
  let v9 = vec_9(v8) in
  let v10 = vec_10(v9) in
  let v11 = vec_11(v10) in
  let v12 = vec_12(v11) in
  let v13 = vec_13(v12) in
  let v14 = vec_14(v13) in
  let v15 = vec_15(v14) in
  let v16 = vec_16(v15) in
  let v17 = vec_17(v16) in
  let v18 = vec_18(v17) in
  let v19 = vec_19(v18) in
  let v20 = vec_20(v19) in
  let v21 = vec_21(v20) in
  let v22 = vec_22(v21) in
  let v23 = vec_23(v22) in
  let v24 = vec_24(v23) in
  let v25 = vec_25(v24) in
  let v26 = vec_26(v25) in
  let v27 = vec_27(v26) in
  let v28 = vec_28(v27) in
  let v29 = vec_29(v28) in
  let v30 = vec_30(v29) in
  let v31 = vec_31(v30) in
  let v32 = vec_32(v31) in
  let v33 = vec_33(v32) in
  let v34 = vec_34(v33) in
  let v35 = vec_35(v34) in
  let v36 = vec_36(v35) in
  let v37 = vec_37(v36) in
  let v38 = vec_38(v37) in
  let v39 = vec_39(v38) in
  let v40 = vec_40(v39) in
  let v41 = vec_41(v40) in
  let v42 = vec_42(v41) in
  let v43 = vec_43(v42) in
  let v44 = vec_44(v43) in
  let v45 = vec_45(v44) in
  let fail = ints_get(v45, 2, 0) in
  ints_set(v45, 4, (fail == 0) ? 1 : 0);

fn main(s: ints) -> ints = run_all(s);
