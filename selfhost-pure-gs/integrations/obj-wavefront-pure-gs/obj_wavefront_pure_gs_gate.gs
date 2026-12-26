// GS-CODE-PURE-GS-OBJ-WAVEFRONT-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Wavefront .obj ASCII 3D geometry (single-pass byte state machine, zero nested iterate).
//
// Input: w[0]=op (1=validate, 99=selftest), w[1]=buf_len (1..2048), w[16..]=bytes
// Output: w[0]=1330006817 ("OBJ!"), w[1]=OK, w[2]=ERR, w[3]=v_count/TOTAL, w[4]=PASS
// State: s[2100]=err, s[2101]=lines, s[2102]=v_cnt, s[2103]=f_cnt,
//        s[2105]=state, s[2106]=kw_len, s[2107]=tok_cnt, s[2108]=in_tok,
//        s[2109]=tok_sub, s[2110]=tok_val, s[2111]=tok_bad, s[2112]=has_arg,
//        s[2113]=kind, s[2120..2127]=kw_bytes

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int =
  (c == 9 || c == 10 || c == 13) ? 0 :
  (c < 32 || c >= 127) ? 1 : 0;

fn set_err(s:ints, e:int) -> ints =
  g(s, 2100) != 0 ? s : ints_set(s, 2100, e);

fn kw_match_2(s:ints, c0:int, c1:int) -> int =
  (g(s, 2106) == 2 && g(s, 2120) == c0 && g(s, 2121) == c1) ? 1 : 0;

fn kw_match_6_usemtl(s:ints) -> int =
  (g(s, 2106) == 6 &&
   g(s, 2120) == 117 && g(s, 2121) == 115 && g(s, 2122) == 101 &&
   g(s, 2123) == 109 && g(s, 2124) == 116 && g(s, 2125) == 108) ? 1 : 0;

fn kw_match_6_mtllib(s:ints) -> int =
  (g(s, 2106) == 6 &&
   g(s, 2120) == 109 && g(s, 2121) == 116 && g(s, 2122) == 108 &&
   g(s, 2123) == 108 && g(s, 2124) == 105 && g(s, 2125) == 98) ? 1 : 0;

// Classify keyword: 0=bad, 1=v, 2=vt, 3=vn, 4=f, 5=mtllib, 6=other/comment
fn classify_kw(s:ints) -> int =
  let kl = g(s, 2106) in
  let c0 = g(s, 2120) in
  (kl == 1 && c0 == 118) ? 1 :
  (kl == 1 && c0 == 102) ? 4 :
  (kl == 1 && (c0 == 111 || c0 == 103 || c0 == 115 || c0 == 35)) ? 6 :
  kw_match_2(s, 118, 116) == 1 ? 2 :
  kw_match_2(s, 118, 110) == 1 ? 3 :
  kw_match_6_usemtl(s) == 1 ? 6 :
  kw_match_6_mtllib(s) == 1 ? 5 : 0;

fn reset_line_state(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  ints_set(s, 2105, 0),
                  2106, 0),
                2107, 0),
              2108, 0),
            2109, 0),
          2110, 0),
        2111, 0),
      2112, 0),
    2113, 0);

// Finalize a numeric token (state 5 or 6) when whitespace/EOL reached
fn end_num_tok(s:ints) -> ints =
  let sub = g(s, 2109) in
  let bad = g(s, 2111) in
  let ok = (bad == 0 && (sub == 2 || sub == 4)) ? 1 : 0 in
  let tc = g(s, 2107) + 1 in
  let err_code = g(s, 2105) == 6 ? 10 : 5 in
  ok == 0 ? set_err(s, err_code) :
  ints_set(ints_set(ints_set(ints_set(s, 2107, tc), 2108, 0), 2109, 0), 2111, 0);

// Finalize a face token (state 7) when whitespace/EOL reached
fn end_face_tok(s:ints) -> ints =
  let bad = g(s, 2111) in
  let val = g(s, 2110) in
  let vc = g(s, 2102) in
  let tc = g(s, 2107) + 1 in
  (bad != 0 || val < 1 || val > vc) ? set_err(s, 7) :
  ints_set(ints_set(ints_set(ints_set(ints_set(s, 2107, tc), 2108, 0), 2109, 0), 2110, 0), 2111, 0);

fn end_cur_tok(s:ints) -> ints =
  g(s, 2108) == 0 ? s :
  let st = g(s, 2105) in
  (st == 5 || st == 6) ? end_num_tok(s) :
  st == 7 ? end_face_tok(s) :
  ints_set(s, 2108, 0);

fn finish_line_check(s:ints) -> ints =
  let s1 = end_cur_tok(s) in
  g(s1, 2100) != 0 ? s1 :
  let st = g(s1, 2105) in
  let tc = g(s1, 2107) in
  let lc = g(s1, 2101) + 1 in
  let k = g(s1, 2113) in
  let ha = g(s1, 2112) in
  let vc = g(s1, 2102) in
  let fc = g(s1, 2103) in
  st == 0 ? s1 :
  lc > 64 ? set_err(s1, 3) :
  (k == 1 && tc != 3) ? set_err(s1, 5) :
  (k == 3 && tc != 3) ? set_err(s1, 5) :
  (k == 2 && tc < 2) ? set_err(s1, 10) :
  (k == 4 && tc < 3) ? set_err(s1, 6) :
  (k == 5 && ha == 0) ? set_err(s1, 8) :
  reset_line_state(
    ints_set(
      ints_set(
        ints_set(s1, 2101, lc),
        2102, k == 1 ? vc + 1 : vc),
      2103, k == 4 ? fc + 1 : fc));

fn enter_kw_done(s:ints) -> ints =
  let k = classify_kw(s) in
  k == 0 ? set_err(s, 4) :
  let nst =
    k == 1 ? 5 :
    k == 3 ? 5 :
    k == 2 ? 6 :
    k == 4 ? 7 :
    k == 5 ? 4 :
    3 in
  ints_set(ints_set(ints_set(s, 2113, k), 2105, nst), 2108, 0);

fn step_eol(s:ints) -> ints =
  let st = g(s, 2105) in
  st == 0 ? s :
  st == 1 ? finish_line_check(enter_kw_done(s)) :
  finish_line_check(s);

fn step_kw_char(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? enter_kw_done(s) :
  let kl = g(s, 2106) in
  kl >= 8 ? set_err(s, 4) :
  ints_set(ints_set(s, 2120 + kl, c), 2106, kl + 1);

fn step_num_char(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? end_cur_tok(s) :
  let in_t = g(s, 2108) in
  let sub = in_t == 0 ? 0 : g(s, 2109) in
  let nsub =
    (sub == 0 && (c == 43 || c == 45)) ? 1 :
    (sub == 0 && is_digit(c) == 1) ? 2 :
    (sub == 1 && is_digit(c) == 1) ? 2 :
    (sub == 2 && is_digit(c) == 1) ? 2 :
    (sub == 2 && c == 46) ? 3 :
    (sub == 3 && is_digit(c) == 1) ? 4 :
    (sub == 4 && is_digit(c) == 1) ? 4 :
    -1 in
  let nb = nsub == -1 ? 1 : g(s, 2111) in
  ints_set(ints_set(ints_set(s, 2108, 1), 2109, nsub == -1 ? sub : nsub), 2111, nb);

fn step_face_char(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? end_cur_tok(s) :
  let in_t = g(s, 2108) in
  let sub = in_t == 0 ? 0 : g(s, 2109) in
  let val = in_t == 0 ? 0 : g(s, 2110) in
  let bad = in_t == 0 ? 0 : g(s, 2111) in
  let nv = (sub == 0 && is_digit(c) == 1) ? (val < 100000 ? (val * 10) + (c - 48) : val) : val in
  let ns = (sub == 0 && c == 47) ? 1 : sub in
  let nb =
    (sub == 0 && c == 47) ? bad :
    (sub == 0 && is_digit(c) == 0) ? 1 :
    (sub == 1 && c != 47 && is_digit(c) == 0) ? 1 :
    bad in
  ints_set(ints_set(ints_set(ints_set(s, 2108, 1), 2109, ns), 2110, nv), 2111, nb);

fn step_mtllib_char(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? ints_set(s, 2109, 0) :
  (c == 47 || c == 92 || c == 58) ? set_err(s, 8) :
  (c == 46 && g(s, 2109) == 1) ? set_err(s, 8) :
  ints_set(ints_set(s, 2112, 1), 2109, c == 46 ? 1 : 0);

fn step_start_char(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  c == 35 ? ints_set(ints_set(s, 2105, 3), 2113, 6) :
  ints_set(ints_set(ints_set(s, 2105, 1), 2106, 1), 2120, c);

fn __obj_byte_step(s:ints, i:int, buf_len:int) -> ints =
  g(s, 2100) != 0 ? s :
  i >= buf_len ? s :
  let c = g(s, 16 + i) & 255 in
  is_ctrl(c) == 1 ? set_err(s, 2) :
  c == 10 ? step_eol(s) :
  let st = g(s, 2105) in
  st == 0 ? step_start_char(s, c) :
  st == 1 ? step_kw_char(s, c) :
  st == 3 ? s :
  st == 4 ? step_mtllib_char(s, c) :
  (st == 5 || st == 6) ? step_num_char(s, c) :
  st == 7 ? step_face_char(s, c) : s;

fn __l_finish(s:ints, err:int, vc:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1330006817),
          1, err == 0 ? 1 : 0),
        2, err),
      3, vc),
    4, 0);

fn __obj_finalize(s:ints) -> ints =
  let s1 = g(s, 2100) != 0 ? s : step_eol(s) in
  let err = g(s1, 2100) in
  let vc = g(s1, 2102) in
  let fe = err != 0 ? err : (vc < 1 ? 9 : 0) in
  __l_finish(s1, fe, fe == 0 ? vc : 0);

fn __obj_init(s:ints) -> ints =
  reset_line_state(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 2100, 0),
          2101, 0),
        2102, 0),
      2103, 0));

fn run_validate_args(s:ints, buf_len:int) -> ints =
  (buf_len <= 0 || buf_len > 2048) ? __l_finish(s, 1, 0) :
  __obj_finalize(iterate(__obj_byte_step, buf_len, __obj_init(s), buf_len));

fn run_validate(s:ints) -> ints =
  let bl = g(s, 1) in
  run_validate_args(s, bl);

// --- Compact selftest helpers ---
fn wb1(s:ints, o:int, c0:int) -> ints = ints_set(s, 16 + o, c0);
fn wb2(s:ints, o:int, c0:int, c1:int) -> ints =
  ints_set(ints_set(s, 16 + o, c0), 16 + o + 1, c1);
fn wb4(s:ints, o:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  wb2(wb2(s, o, c0, c1), o + 2, c2, c3);
fn wb6(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> ints =
  wb2(wb4(s, o, c0, c1, c2, c3), o + 4, c4, c5);

// "v 0 0 0\n" (8 bytes)
fn wr_v0(s:ints, o:int) -> ints =
  wb4(wb4(s, o, 118, 32, 48, 32), o + 4, 48, 32, 48, 10);

// "v 1 0 0\nv 0 1 0\nv 0 0 1\n" (24 bytes)
fn wr_3v(s:ints) -> ints =
  wr_v0(wr_v0(wr_v0(s, 0), 8), 16);

// "f 1 2 3\n" (8 bytes)
fn wr_f123(s:ints, o:int) -> ints =
  wb4(wb4(s, o, 102, 32, 49, 32), o + 4, 50, 32, 51, 10);

// "mtllib " (7 bytes)
fn wr_mtllib_pfx(s:ints, o:int) -> ints =
  wb1(wb6(s, o, 109, 116, 108, 108, 105, 98), o + 6, 32);

// "v 1 0 0\n" + extra line at offset 8
fn wr_1v(s:ints) -> ints = wr_v0(s, 0);

// Build N repeated "v 0 0 0\n" lines using single iterate (non-nested)
fn __rep_v_step(s:ints, i:int) -> ints = wr_v0(s, i * 8);

fn rec_chk(s:ints, idx:int, exp_ok:int, exp_err:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let inc = (ok == exp_ok && err == exp_err) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn rec_chk_val(s:ints, idx:int, exp_ok:int, exp_err:int, exp_val:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let val = g(s, 3) in
  let inc = (ok == exp_ok && err == exp_err && val == exp_val) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn st_b1(s:ints) -> ints =
  // 0: 3v + f 1 2 3 -> OK, v_cnt=3
  let s0 = rec_chk_val(run_validate_args(wr_f123(wr_3v(s), 24), 32), 0, 1, 0, 3) in
  // 1: 1v only -> OK, v_cnt=1
  let s1 = rec_chk_val(run_validate_args(wr_1v(s0), 8), 1, 1, 0, 1) in
  // 2: buf_len=0 -> err 1
  let s2 = rec_chk(run_validate_args(s1, 0), 2, 0, 1) in
  // 3: buf_len=-5 -> err 1
  let s3 = rec_chk(run_validate_args(s2, -5), 3, 0, 1) in
  // 4: buf_len=2049 -> err 1
  let s4 = rec_chk(run_validate_args(s3, 2049), 4, 0, 1) in
  // 5: NUL byte -> err 2
  rec_chk(run_validate_args(wb1(wr_1v(s4), 7, 0), 8), 5, 0, 2);

fn st_b2(s:ints) -> ints =
  // 6: ESC (27) -> err 2
  let s0 = rec_chk(run_validate_args(wb1(wr_1v(s), 7, 27), 8), 6, 0, 2) in
  // 7: DEL (127) -> err 2
  let s1 = rec_chk(run_validate_args(wb1(wr_1v(s0), 7, 127), 8), 7, 0, 2) in
  // 8: high byte (200) -> err 2
  let s2 = rec_chk(run_validate_args(wb1(wr_1v(s1), 7, 200), 8), 8, 0, 2) in
  // 9: 64 v lines -> OK, v_cnt=64
  let s3 = rec_chk_val(run_validate_args(iterate(__rep_v_step, 64, s2), 512), 9, 1, 0, 64) in
  // 10: 65 v lines -> err 3
  let s4 = rec_chk(run_validate_args(iterate(__rep_v_step, 65, s3), 520), 10, 0, 3) in
  // 11: comment only -> err 9 (no v lines)
  rec_chk(run_validate_args(wb4(s4, 0, 35, 32, 104, 10), 4), 11, 0, 9);

fn st_b3(s:ints) -> ints =
  // 12: unknown directive "foo\n" -> err 4
  let s0 = rec_chk(run_validate_args(wb4(wr_1v(s), 8, 102, 111, 111, 10), 12), 12, 0, 4) in
  // 13: unknown directive "x 1\n" -> err 4
  let s1 = rec_chk(run_validate_args(wb4(wr_1v(s0), 8, 120, 32, 49, 10), 12), 13, 0, 4) in
  // 14: valid comment + v -> OK
  let s2 = rec_chk(run_validate_args(wb4(wr_1v(s1), 8, 35, 32, 97, 10), 12), 14, 1, 0) in
  // 15: valid "o a\n" + v -> OK
  let s3 = rec_chk(run_validate_args(wb4(wr_1v(s2), 8, 111, 32, 97, 10), 12), 15, 1, 0) in
  // 16: valid "g a\n" + v -> OK
  let s4 = rec_chk(run_validate_args(wb4(wr_1v(s3), 8, 103, 32, 97, 10), 12), 16, 1, 0) in
  // 17: valid "s 1\n" + v -> OK
  rec_chk(run_validate_args(wb4(wr_1v(s4), 8, 115, 32, 49, 10), 12), 17, 1, 0);

fn st_b4(s:ints) -> ints =
  // 18: valid "usemtl m\n" -> OK
  let s0 = rec_chk(run_validate_args(wb2(wb6(wr_1v(s), 8, 117, 115, 101, 109, 116, 108), 14, 32, 109), 16), 18, 1, 0) in
  // 19: valid signed float "v -1.5 +2.0 0.25" (16 B) -> OK
  let s1 = rec_chk(run_validate_args(wb4(wb6(wb6(s0, 0, 118, 32, 45, 49, 46, 53), 6, 32, 43, 50, 46, 48, 32), 12, 48, 46, 50, 53), 16), 19, 1, 0) in
  // 20: malformed v (only 2 nums) "v 1 2\n" -> err 5
  let s2 = rec_chk(run_validate_args(wb6(s1, 0, 118, 32, 49, 32, 50, 10), 6), 20, 0, 5) in
  // 21: malformed v (4 nums) "v 1 2 3 4" -> err 5
  let s3 = rec_chk(run_validate_args(wb1(wb4(wb4(s2, 0, 118, 32, 49, 32), 4, 50, 32, 51, 32), 8, 52), 9), 21, 0, 5) in
  // 22: malformed v (alpha) "v a 0 0\n" -> err 5
  let s4 = rec_chk(run_validate_args(wb4(wb4(s3, 0, 118, 32, 97, 32), 4, 48, 32, 48, 10), 8), 22, 0, 5) in
  // 23: malformed v (trailing dot) "v 1. 0 0" -> err 5
  rec_chk(run_validate_args(wb4(wb4(s4, 0, 118, 32, 49, 46), 4, 32, 48, 32, 48), 8), 23, 0, 5);

fn st_b5(s:ints) -> ints =
  // 24: valid "vn 0 1 0\n" + v -> OK
  let s0 = rec_chk(run_validate_args(wb1(wb4(wb4(wr_1v(s), 8, 118, 110, 32, 48), 12, 32, 49, 32, 48), 16, 10), 17), 24, 1, 0) in
  // 25: bad vn (2 nums) "vn 0 1\n" -> err 5
  let s1 = rec_chk(run_validate_args(wb1(wb6(wr_1v(s0), 8, 118, 110, 32, 48, 32, 49), 14, 10), 15), 25, 0, 5) in
  // 26: valid "vt 0 1\n" + v -> OK
  let s2 = rec_chk(run_validate_args(wb1(wb6(wr_1v(s1), 8, 118, 116, 32, 48, 32, 49), 14, 10), 15), 26, 1, 0) in
  // 27: bad vt (1 num) "vt 0\n" -> err 10
  let s3 = rec_chk(run_validate_args(wb1(wb4(wr_1v(s2), 8, 118, 116, 32, 48), 12, 10), 13), 27, 0, 10) in
  // 28: valid "f 1/1/1 2/1/1 3/1/1" (19 B) -> OK
  let s4 = rec_chk(run_validate_args(wb1(wb6(wb6(wb6(wr_3v(s3), 24, 102, 32, 49, 47, 49, 47), 30, 49, 32, 50, 47, 49, 47), 36, 49, 32, 51, 47, 49, 47), 42, 49), 43), 28, 1, 0) in
  // 29: valid quad "f 1 2 3 1" -> OK
  rec_chk(run_validate_args(wb1(wb4(wb4(wr_3v(s4), 24, 102, 32, 49, 32), 28, 50, 32, 51, 32), 32, 49), 33), 29, 1, 0);

fn st_b6(s:ints) -> ints =
  // 30: f with only 2 verts "f 1 2\n" -> err 6
  let s0 = rec_chk(run_validate_args(wb6(wr_3v(s), 24, 102, 32, 49, 32, 50, 10), 30), 30, 0, 6) in
  // 31: f index 0 -> err 7
  let s1 = rec_chk(run_validate_args(wb4(wb4(wr_3v(s0), 24, 102, 32, 48, 32), 28, 50, 32, 51, 10), 32), 31, 0, 7) in
  // 32: f index negative "-1" -> err 7
  let s2 = rec_chk(run_validate_args(wb1(wb4(wb4(wr_3v(s1), 24, 102, 32, 45, 49), 28, 32, 50, 32, 51), 32, 10), 33), 32, 0, 7) in
  // 33: f index out of bounds (4 > 3) -> err 7
  let s3 = rec_chk(run_validate_args(wb4(wb4(wr_3v(s2), 24, 102, 32, 49, 32), 28, 50, 32, 52, 10), 32), 33, 0, 7) in
  // 34: f before v (vc==0) -> err 7
  let s4 = rec_chk(run_validate_args(wr_f123(s3, 0), 8), 34, 0, 7) in
  // 35: f non-numeric "f a 2 3" -> err 7
  rec_chk(run_validate_args(wb4(wb4(wr_3v(s4), 24, 102, 32, 97, 32), 28, 50, 32, 51, 10), 32), 35, 0, 7);

fn st_b7(s:ints) -> ints =
  // 36: valid "mtllib a.mtl" -> OK
  let s0 = rec_chk(run_validate_args(wb2(wb4(wr_mtllib_pfx(wr_1v(s), 8), 15, 97, 46, 109, 116), 19, 108, 10), 21), 36, 1, 0) in
  // 37: mtllib traversal ".." -> err 8
  let s1 = rec_chk(run_validate_args(wb2(wr_mtllib_pfx(wr_1v(s0), 8), 15, 46, 46), 17), 37, 0, 8) in
  // 38: mtllib forward slash "/" -> err 8
  let s2 = rec_chk(run_validate_args(wb2(wr_mtllib_pfx(wr_1v(s1), 8), 15, 47, 97), 17), 38, 0, 8) in
  // 39: mtllib backslash "\" -> err 8
  let s3 = rec_chk(run_validate_args(wb2(wr_mtllib_pfx(wr_1v(s2), 8), 15, 92, 97), 17), 39, 0, 8) in
  // 40: mtllib colon "C:" -> err 8
  let s4 = rec_chk(run_validate_args(wb2(wr_mtllib_pfx(wr_1v(s3), 8), 15, 67, 58), 17), 40, 0, 8) in
  // 41: mtllib empty arg -> err 8
  rec_chk(run_validate_args(wr_mtllib_pfx(wr_1v(s4), 8), 15), 41, 0, 8);

fn st_b8(s:ints) -> ints =
  // 42: blank lines + tab + CRLF + valid v -> OK
  let s0 = rec_chk(run_validate_args(wb1(wb2(wr_1v(s), 8, 13, 10), 10, 9), 11), 42, 1, 0) in
  // 43: spaces/newlines only -> err 9 (no v lines)
  rec_chk(run_validate_args(wb4(s0, 0, 32, 10, 32, 10), 4), 43, 0, 9);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1330006817),
          1, p == t ? 1 : 0),
        2, p == t ? 0 : 99),
      3, t),
    4, p);

fn run_selftest(s:ints) -> ints =
  __st_finish(st_b8(st_b7(st_b6(st_b5(st_b4(st_b3(st_b2(st_b1(ints_set(ints_set(s, 1000, 0), 1001, 0))))))))));

fn main(s:ints) -> ints =
  let op = g(s, 0) in
  op == 99 ? run_selftest(s) :
  op == 1 ? run_validate(s) :
  __l_finish(s, 16, 0);
