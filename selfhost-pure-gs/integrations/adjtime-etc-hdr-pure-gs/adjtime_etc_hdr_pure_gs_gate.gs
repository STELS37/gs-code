// adjtime_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc static ELF64 Linux /etc/adjtime validator gate.
// Format (adjtime_config(5) / hwclock(8)):
//   Line 1: <drift_float> <last_adjust_epoch_u> <adjustment_s>
//   Line 2: <last_calib_epoch_u>
//   Line 3: UTC | LOCAL
// Rules: LF/CRLF, optional trailing newline, strict token counts & number syntax,
//        no leading zeros on multi-digit ints, reject bare CR, control bytes, DEL.
// Magic: 1094994516 ("ADJT")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_mode_ok(hv:int, n:int) -> int =
  ((n == 3 && hv == 84356) || (n == 5 && hv == 607347)) ? 1 : 0;

// Slots:
//   0: err (0=OK, 1=CTRL, 2=BAD_DRIFT, 3=BAD_INT, 4=BAD_MODE, 5=MISSING_FIELD,
//           6=EXTRA_TOK, 7=EXTRA_LINE, 8=BARE_CR, 9=MISSING_LINE)
//   1: line_idx (0=line1, 1=line2, 2=line3, 3=after_line3)
//   2: field_idx (0, 1, 2)
//   3: in_tok (0=between/before, 1=in_token, 2=after_all_fields_ws)
//   4: tok_len
//   5: tok_hash (for line3 mode)
//   6: saw_cr
//   7: num_st (for int/float):
//      for float: 0=start, 1=after_sign, 2=int_zero, 3=int_digits, 4=after_dot, 5=frac_digits
//      for int:   0=start, 1=after_sign, 2=zero, 3=digits
//   8: line1_done, 9: line2_done, 10: line3_done

fn float_ok_end(st:int) -> int = (st == 2 || st == 3 || st == 5) ? 1 : 0;
fn int_ok_end(st:int) -> int = (st == 2 || st == 3) ? 1 : 0;

fn float_next_st(st:int, b:int) -> int =
  (st == 0 && b == 45) ? 1 :
  (st == 0 && b == 48) ? 2 :
  (st == 0 && is_digit(b) == 1) ? 3 :
  (st == 1 && b == 48) ? 2 :
  (st == 1 && is_digit(b) == 1) ? 3 :
  (st == 2 && b == 46) ? 4 :
  (st == 3 && is_digit(b) == 1) ? 3 :
  (st == 3 && b == 46) ? 4 :
  (st == 4 && is_digit(b) == 1) ? 5 :
  (st == 5 && is_digit(b) == 1) ? 5 :
  -1;

fn int_next_st(st:int, b:int, allow_sign:int) -> int =
  (st == 0 && allow_sign == 1 && b == 45) ? 1 :
  (st == 0 && b == 48) ? 2 :
  (st == 0 && is_digit(b) == 1) ? 3 :
  (st == 1 && is_digit(b) == 1 && b != 48) ? 3 :
  (st == 3 && is_digit(b) == 1) ? 3 :
  -1;

fn tok_step_float(s:ints, b:int) -> ints =
  let st = r(s, 7) in
  let tl = r(s, 4) in
  let nst = float_next_st(st, b) in
  let ok = (nst >= 0 && tl < 20) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 7, (ok == 1) ? nst : st) in
  w(s2, 4, (ok == 1) ? (tl + 1) : tl);

fn tok_step_int(s:ints, b:int, allow_sign:int) -> ints =
  let st = r(s, 7) in
  let tl = r(s, 4) in
  let nst = int_next_st(st, b, allow_sign) in
  let ok = (nst >= 0 && tl < 16) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 3 : 0 in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 7, (ok == 1) ? nst : st) in
  w(s2, 4, (ok == 1) ? (tl + 1) : tl);

fn tok_step_mode(s:ints, b:int) -> ints =
  let hv = r(s, 5) in
  let tl = r(s, 4) in
  let ok = (b >= 65 && b <= 90 && tl < 8) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 4 : 0 in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 5, (ok == 1) ? hstep(hv, b) : hv) in
  w(s2, 4, (ok == 1) ? (tl + 1) : tl);

fn tok_char(s:ints, b:int) -> ints =
  let ln = r(s, 1) in
  let fi = r(s, 2) in
  (ln == 0 && fi == 0) ? tok_step_float(s, b) :
  (ln == 0 && fi == 1) ? tok_step_int(s, b, 0) :
  (ln == 0 && fi == 2) ? tok_step_int(s, b, 1) :
  (ln == 1 && fi == 0) ? tok_step_int(s, b, 0) :
  (ln == 2 && fi == 0) ? tok_step_mode(s, b) :
  let e0 = r(s, 0) in
  w(s, 0, (e0 == 0) ? 6 : e0);

fn commit_tok(s:ints) -> ints =
  let ln = r(s, 1) in
  let fi = r(s, 2) in
  let st = r(s, 7) in
  let tl = r(s, 4) in
  let hv = r(s, 5) in
  let err0 = r(s, 0) in
  let bad_f = (ln == 0 && fi == 0 && float_ok_end(st) == 0) ? 2 : 0 in
  let bad_i = ((ln == 0 && (fi == 1 || fi == 2) && int_ok_end(st) == 0) ||
               (ln == 1 && fi == 0 && int_ok_end(st) == 0)) ? 3 : 0 in
  let bad_m = (ln == 2 && fi == 0 && is_mode_ok(hv, tl) == 0) ? 4 : 0 in
  let ne = (err0 != 0) ? err0 : (bad_f != 0) ? bad_f : (bad_i != 0) ? bad_i : bad_m in
  let s1 = w(s, 0, ne) in
  let max_fi = (ln == 0) ? 2 : 0 in
  let nfi = (fi < max_fi) ? (fi + 1) : fi in
  let nin = (fi < max_fi) ? 0 : 2 in
  let s2 = w(s1, 2, nfi) in
  let s3 = w(s2, 3, nin) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  w(s5, 7, 0);

fn commit_tok_if_in(s:ints, en:int) -> ints =
  (en == 1) ? commit_tok(s) : s;

fn handle_eol_active(s:ints, ln:int) -> ints =
  let in_t = r(s, 3) in
  let s1 = commit_tok_if_in(s, (in_t == 1) ? 1 : 0) in
  let e0 = r(s1, 0) in
  let done_all = (r(s1, 3) == 2) ? 1 : 0 in
  let ne = (e0 != 0) ? e0 : (done_all == 0) ? 5 : 0 in
  let s2 = w(s1, 0, ne) in
  let s3 = w(s2, 8, (ln == 0 && ne == 0) ? 1 : r(s2, 8)) in
  let s4 = w(s3, 9, (ln == 1 && ne == 0) ? 1 : r(s3, 9)) in
  let s5 = w(s4, 10, (ln == 2 && ne == 0) ? 1 : r(s4, 10)) in
  let s6 = w(s5, 1, ln + 1) in
  let s7 = w(s6, 2, 0) in
  let s8 = w(s7, 3, 0) in
  let s9 = w(s8, 4, 0) in
  let s10 = w(s9, 5, 0) in
  let s11 = w(s10, 6, 0) in
  w(s11, 7, 0);

fn handle_eol(s:ints) -> ints =
  let ln = r(s, 1) in
  let e0 = r(s, 0) in
  let ne_cr = w(s, 6, 0) in
  (e0 != 0) ? ne_cr :
  (ln >= 3) ? ne_cr :
  handle_eol_active(ne_cr, ln);

fn feed_byte_body(s:ints, b:int) -> ints =
  let ln = r(s, 1) in
  let in_t = r(s, 3) in
  let e0 = r(s, 0) in
  (ln >= 3) ? w(s, 0, (e0 == 0) ? 7 : e0) :
  (in_t == 0) ?
    ((is_ws(b) == 1) ? s :
     let s1 = w(s, 3, 1) in
     let s2 = w(s1, 4, 0) in
     let s3 = w(s2, 5, 0) in
     let s4 = w(s3, 7, 0) in
     tok_char(s4, b)) :
  (in_t == 1) ?
    ((is_ws(b) == 1) ? commit_tok(s) :
     tok_char(s, b)) :
  ((is_ws(b) == 1) ? s : w(s, 0, (e0 == 0) ? 6 : e0));

fn feed_byte(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  let cr = r(s, 6) in
  (e0 != 0) ? s :
  (is_bad_ctrl(b) == 1) ? w(s, 0, 1) :
  (cr == 1 && b != 10) ? w(s, 0, 8) :
  (b == 13) ? w(s, 6, 1) :
  (b == 10) ? handle_eol(s) :
  feed_byte_body(s, b);

fn clear_state(s:ints, i:int) -> ints = w(s, i, 0);
fn validate_step(s:ints, i:int) -> ints =
  let b = r(s, 1000 + i) in
  feed_byte(s, b);

fn validate_doc(s:ints, doc_len:int) -> ints =
  let s0 = iterate(clear_state, 32, s) in
  let s1 = iterate(validate_step, doc_len, s0) in
  let cr_e = (r(s1, 0) == 0 && r(s1, 6) == 1) ? 8 : r(s1, 0) in
  let s2 = w(s1, 0, cr_e) in
  let need_eol = (r(s2, 0) == 0 && r(s2, 1) < 3 && (r(s2, 3) != 0 || r(s2, 2) != 0)) ? 1 : 0 in
  let s3 = (need_eol == 1) ? handle_eol(s2) : s2 in
  let ok_all = (r(s3, 8) == 1 && r(s3, 9) == 1 && r(s3, 10) == 1) ? 1 : 0 in
  let fe = (r(s3, 0) != 0) ? r(s3, 0) : (ok_all == 0) ? 9 : 0 in
  w(s3, 0, fe);

fn run_vec(s:ints, idx:int, doc_len:int, want_ok:int) -> ints =
  let s1 = validate_doc(s, doc_len) in
  let err = r(s1, 0) in
  let ok = (want_ok == 1) ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  let s2 = w(s1, 3000 + idx, ok) in
  w(s2, 3100 + idx, err);

fn clr_buf(s:ints, i:int) -> ints = w(s, 1000 + i, 0);
fn p(s:ints, off:int, b:int) -> ints = w(s, 1000 + off, b);

// vec 0: std_utc (want_ok=1)
fn vec_0(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 10) in
  run_vec(c13, 0, 14, 1);

// vec 1: std_local (want_ok=1)
fn vec_1(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 76) in
  let c11 = p(c10, 11, 79) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 65) in
  let c14 = p(c13, 14, 76) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 1, 16, 1);

// vec 2: pos_drift_epoch (want_ok=1)
fn vec_2(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 50) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 51) in
  let c4 = p(c3, 4, 52) in
  let c5 = p(c4, 5, 53) in
  let c6 = p(c5, 6, 54) in
  let c7 = p(c6, 7, 55) in
  let c8 = p(c7, 8, 56) in
  let c9 = p(c8, 9, 32) in
  let c10 = p(c9, 10, 49) in
  let c11 = p(c10, 11, 55) in
  let c12 = p(c11, 12, 48) in
  let c13 = p(c12, 13, 48) in
  let c14 = p(c13, 14, 48) in
  let c15 = p(c14, 15, 48) in
  let c16 = p(c15, 16, 48) in
  let c17 = p(c16, 17, 48) in
  let c18 = p(c17, 18, 48) in
  let c19 = p(c18, 19, 48) in
  let c20 = p(c19, 20, 32) in
  let c21 = p(c20, 21, 48) in
  let c22 = p(c21, 22, 10) in
  let c23 = p(c22, 23, 49) in
  let c24 = p(c23, 24, 55) in
  let c25 = p(c24, 25, 48) in
  let c26 = p(c25, 26, 48) in
  let c27 = p(c26, 27, 48) in
  let c28 = p(c27, 28, 48) in
  let c29 = p(c28, 29, 48) in
  let c30 = p(c29, 30, 48) in
  let c31 = p(c30, 31, 48) in
  let c32 = p(c31, 32, 48) in
  let c33 = p(c32, 33, 10) in
  let c34 = p(c33, 34, 85) in
  let c35 = p(c34, 35, 84) in
  let c36 = p(c35, 36, 67) in
  let c37 = p(c36, 37, 10) in
  run_vec(c37, 2, 38, 1);

// vec 3: neg_drift_pos_adj (want_ok=1)
fn vec_3(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 45) in
  let c1 = p(c0, 1, 48) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 52) in
  let c4 = p(c3, 4, 53) in
  let c5 = p(c4, 5, 54) in
  let c6 = p(c5, 6, 55) in
  let c7 = p(c6, 7, 56) in
  let c8 = p(c7, 8, 57) in
  let c9 = p(c8, 9, 32) in
  let c10 = p(c9, 10, 49) in
  let c11 = p(c10, 11, 54) in
  let c12 = p(c11, 12, 57) in
  let c13 = p(c12, 13, 57) in
  let c14 = p(c13, 14, 57) in
  let c15 = p(c14, 15, 57) in
  let c16 = p(c15, 16, 57) in
  let c17 = p(c16, 17, 57) in
  let c18 = p(c17, 18, 57) in
  let c19 = p(c18, 19, 57) in
  let c20 = p(c19, 20, 32) in
  let c21 = p(c20, 21, 52) in
  let c22 = p(c21, 22, 50) in
  let c23 = p(c22, 23, 10) in
  let c24 = p(c23, 24, 49) in
  let c25 = p(c24, 25, 54) in
  let c26 = p(c25, 26, 57) in
  let c27 = p(c26, 27, 57) in
  let c28 = p(c27, 28, 57) in
  let c29 = p(c28, 29, 57) in
  let c30 = p(c29, 30, 48) in
  let c31 = p(c30, 31, 48) in
  let c32 = p(c31, 32, 48) in
  let c33 = p(c32, 33, 48) in
  let c34 = p(c33, 34, 10) in
  let c35 = p(c34, 35, 85) in
  let c36 = p(c35, 36, 84) in
  let c37 = p(c36, 37, 67) in
  let c38 = p(c37, 38, 10) in
  run_vec(c38, 3, 39, 1);

// vec 4: neg_drift_neg_adj (want_ok=1)
fn vec_4(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 45) in
  let c1 = p(c0, 1, 51) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 50) in
  let c4 = p(c3, 4, 53) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 49) in
  let c7 = p(c6, 7, 54) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 48) in
  let c12 = p(c11, 12, 48) in
  let c13 = p(c12, 13, 48) in
  let c14 = p(c13, 14, 48) in
  let c15 = p(c14, 15, 48) in
  let c16 = p(c15, 16, 32) in
  let c17 = p(c16, 17, 45) in
  let c18 = p(c17, 18, 49) in
  let c19 = p(c18, 19, 55) in
  let c20 = p(c19, 20, 10) in
  let c21 = p(c20, 21, 49) in
  let c22 = p(c21, 22, 53) in
  let c23 = p(c22, 23, 57) in
  let c24 = p(c23, 24, 57) in
  let c25 = p(c24, 25, 57) in
  let c26 = p(c25, 26, 57) in
  let c27 = p(c26, 27, 48) in
  let c28 = p(c27, 28, 48) in
  let c29 = p(c28, 29, 48) in
  let c30 = p(c29, 30, 48) in
  let c31 = p(c30, 31, 10) in
  let c32 = p(c31, 32, 76) in
  let c33 = p(c32, 33, 79) in
  let c34 = p(c33, 34, 67) in
  let c35 = p(c34, 35, 65) in
  let c36 = p(c35, 36, 76) in
  let c37 = p(c36, 37, 10) in
  run_vec(c37, 4, 38, 1);

// vec 5: no_trailing_nl (want_ok=1)
fn vec_5(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  run_vec(c12, 5, 13, 1);

// vec 6: crlf_utc (want_ok=1)
fn vec_6(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 13) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 13) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 67) in
  let c15 = p(c14, 15, 13) in
  let c16 = p(c15, 16, 10) in
  run_vec(c16, 6, 17, 1);

// vec 7: crlf_local_no_nl (want_ok=1)
fn vec_7(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 53) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 50) in
  let c6 = p(c5, 6, 51) in
  let c7 = p(c6, 7, 52) in
  let c8 = p(c7, 8, 53) in
  let c9 = p(c8, 9, 32) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 53) in
  let c12 = p(c11, 12, 13) in
  let c13 = p(c12, 13, 10) in
  let c14 = p(c13, 14, 49) in
  let c15 = p(c14, 15, 50) in
  let c16 = p(c15, 16, 51) in
  let c17 = p(c16, 17, 52) in
  let c18 = p(c17, 18, 53) in
  let c19 = p(c18, 19, 13) in
  let c20 = p(c19, 20, 10) in
  let c21 = p(c20, 21, 76) in
  let c22 = p(c21, 22, 79) in
  let c23 = p(c22, 23, 67) in
  let c24 = p(c23, 24, 65) in
  let c25 = p(c24, 25, 76) in
  run_vec(c25, 7, 26, 1);

// vec 8: zero_int_drift (want_ok=1)
fn vec_8(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 10) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 85) in
  let c9 = p(c8, 9, 84) in
  let c10 = p(c9, 10, 67) in
  let c11 = p(c10, 11, 10) in
  run_vec(c11, 8, 12, 1);

// vec 9: int_drift_pos (want_ok=1)
fn vec_9(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 53) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 49) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 50) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 49) in
  let c11 = p(c10, 11, 48) in
  let c12 = p(c11, 12, 48) in
  let c13 = p(c12, 13, 10) in
  let c14 = p(c13, 14, 85) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 67) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 9, 18, 1);

// vec 10: int_drift_neg (want_ok=1)
fn vec_10(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 45) in
  let c1 = p(c0, 1, 49) in
  let c2 = p(c1, 2, 53) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 49) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 32) in
  let c8 = p(c7, 8, 45) in
  let c9 = p(c8, 9, 50) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 49) in
  let c13 = p(c12, 13, 48) in
  let c14 = p(c13, 14, 48) in
  let c15 = p(c14, 15, 10) in
  let c16 = p(c15, 16, 76) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 67) in
  let c19 = p(c18, 19, 65) in
  let c20 = p(c19, 20, 76) in
  let c21 = p(c20, 21, 10) in
  run_vec(c21, 10, 22, 1);

// vec 11: neg_zero_float (want_ok=1)
fn vec_11(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 45) in
  let c1 = p(c0, 1, 48) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 11, 15, 1);

// vec 12: multi_ws_line1 (want_ok=1)
fn vec_12(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 9) in
  let c8 = p(c7, 8, 9) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 48) in
  let c12 = p(c11, 12, 10) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 67) in
  let c16 = p(c15, 16, 10) in
  run_vec(c16, 12, 17, 1);

// vec 13: trailing_ws_all (want_ok=1)
fn vec_13(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 32) in
  let c8 = p(c7, 8, 32) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 9) in
  let c12 = p(c11, 12, 10) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 67) in
  let c16 = p(c15, 16, 32) in
  let c17 = p(c16, 17, 32) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 13, 19, 1);

// vec 14: leading_ws_all (want_ok=1)
fn vec_14(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 32) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 46) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 32) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 9) in
  let c11 = p(c10, 11, 48) in
  let c12 = p(c11, 12, 10) in
  let c13 = p(c12, 13, 32) in
  let c14 = p(c13, 14, 32) in
  let c15 = p(c14, 15, 85) in
  let c16 = p(c15, 16, 84) in
  let c17 = p(c16, 17, 67) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 14, 19, 1);

// vec 15: extra_blank_eof (want_ok=1)
fn vec_15(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 10) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 15, 15, 1);

// vec 16: small_frac (want_ok=1)
fn vec_16(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 49) in
  let c8 = p(c7, 8, 32) in
  let c9 = p(c8, 9, 49) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 48) in
  let c12 = p(c11, 12, 10) in
  let c13 = p(c12, 13, 49) in
  let c14 = p(c13, 14, 10) in
  let c15 = p(c14, 15, 85) in
  let c16 = p(c15, 16, 84) in
  let c17 = p(c16, 17, 67) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 16, 19, 1);

// vec 17: large_epoch (want_ok=1)
fn vec_17(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 49) in
  let c3 = p(c2, 3, 50) in
  let c4 = p(c3, 4, 51) in
  let c5 = p(c4, 5, 52) in
  let c6 = p(c5, 6, 53) in
  let c7 = p(c6, 7, 54) in
  let c8 = p(c7, 8, 32) in
  let c9 = p(c8, 9, 50) in
  let c10 = p(c9, 10, 49) in
  let c11 = p(c10, 11, 52) in
  let c12 = p(c11, 12, 55) in
  let c13 = p(c12, 13, 52) in
  let c14 = p(c13, 14, 56) in
  let c15 = p(c14, 15, 51) in
  let c16 = p(c15, 16, 54) in
  let c17 = p(c16, 17, 52) in
  let c18 = p(c17, 18, 55) in
  let c19 = p(c18, 19, 32) in
  let c20 = p(c19, 20, 48) in
  let c21 = p(c20, 21, 10) in
  let c22 = p(c21, 22, 50) in
  let c23 = p(c22, 23, 49) in
  let c24 = p(c23, 24, 52) in
  let c25 = p(c24, 25, 55) in
  let c26 = p(c25, 26, 52) in
  let c27 = p(c26, 27, 56) in
  let c28 = p(c27, 28, 51) in
  let c29 = p(c28, 29, 54) in
  let c30 = p(c29, 30, 52) in
  let c31 = p(c30, 31, 55) in
  let c32 = p(c31, 32, 10) in
  let c33 = p(c32, 33, 85) in
  let c34 = p(c33, 34, 84) in
  let c35 = p(c34, 35, 67) in
  let c36 = p(c35, 36, 10) in
  run_vec(c36, 17, 37, 1);

// vec 18: crlf_trailing_blank (want_ok=1)
fn vec_18(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 13) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 13) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 67) in
  let c15 = p(c14, 15, 13) in
  let c16 = p(c15, 16, 10) in
  let c17 = p(c16, 17, 13) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 18, 19, 1);

// vec 19: neg_frac_zero (want_ok=1)
fn vec_19(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 45) in
  let c1 = p(c0, 1, 48) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 49) in
  let c4 = p(c3, 4, 50) in
  let c5 = p(c4, 5, 53) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 53) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 32) in
  let c10 = p(c9, 10, 49) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 53) in
  let c13 = p(c12, 13, 48) in
  let c14 = p(c13, 14, 10) in
  let c15 = p(c14, 15, 76) in
  let c16 = p(c15, 16, 79) in
  let c17 = p(c16, 17, 67) in
  let c18 = p(c17, 18, 65) in
  let c19 = p(c18, 19, 76) in
  let c20 = p(c19, 20, 10) in
  run_vec(c20, 19, 21, 1);

// vec 20: empty (want_ok=0)
fn vec_20(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  run_vec(b0, 20, 0, 0);

// vec 21: only_line1 (want_ok=0)
fn vec_21(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 21, 8, 0);

// vec 22: only_line1_2 (want_ok=0)
fn vec_22(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 22, 10, 0);

// vec 23: extra_line4 (want_ok=0)
fn vec_23(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 10) in
  let c14 = p(c13, 14, 101) in
  let c15 = p(c14, 15, 120) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 114) in
  let c18 = p(c17, 18, 97) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 23, 20, 0);

// vec 24: bad_mode_lower (want_ok=0)
fn vec_24(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 117) in
  let c11 = p(c10, 11, 116) in
  let c12 = p(c11, 12, 99) in
  let c13 = p(c12, 13, 10) in
  run_vec(c13, 24, 14, 0);

// vec 25: bad_mode_local_lower (want_ok=0)
fn vec_25(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 108) in
  let c11 = p(c10, 11, 111) in
  let c12 = p(c11, 12, 99) in
  let c13 = p(c12, 13, 97) in
  let c14 = p(c13, 14, 108) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 25, 16, 0);

// vec 26: bad_mode_gmt (want_ok=0)
fn vec_26(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 71) in
  let c11 = p(c10, 11, 77) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 10) in
  run_vec(c13, 26, 14, 0);

// vec 27: extra_tok_line1 (want_ok=0)
fn vec_27(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 32) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 67) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 27, 16, 0);

// vec 28: extra_tok_line2 (want_ok=0)
fn vec_28(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 32) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 67) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 28, 16, 0);

// vec 29: extra_tok_line3 (want_ok=0)
fn vec_29(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 32) in
  let c14 = p(c13, 14, 101) in
  let c15 = p(c14, 15, 120) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 114) in
  let c18 = p(c17, 18, 97) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 29, 20, 0);

// vec 30: missing_adj (want_ok=0)
fn vec_30(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 10) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 85) in
  let c9 = p(c8, 9, 84) in
  let c10 = p(c9, 10, 67) in
  let c11 = p(c10, 11, 10) in
  run_vec(c11, 30, 12, 0);

// vec 31: missing_epoch (want_ok=0)
fn vec_31(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 10) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 10) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 67) in
  let c9 = p(c8, 9, 10) in
  run_vec(c9, 31, 10, 0);

// vec 32: drift_lead_dot (want_ok=0)
fn vec_32(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 46) in
  let c1 = p(c0, 1, 53) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 10) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 85) in
  let c10 = p(c9, 10, 84) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 32, 13, 0);

// vec 33: drift_trail_dot (want_ok=0)
fn vec_33(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 10) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 85) in
  let c10 = p(c9, 10, 84) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 33, 13, 0);

// vec 34: drift_plus_sign (want_ok=0)
fn vec_34(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 43) in
  let c1 = p(c0, 1, 49) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 34, 15, 0);

// vec 35: drift_double_dot (want_ok=0)
fn vec_35(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 49) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 50) in
  let c3 = p(c2, 3, 46) in
  let c4 = p(c3, 4, 51) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 32) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 10) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 67) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 35, 16, 0);

// vec 36: drift_lead_zero (want_ok=0)
fn vec_36(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 49) in
  let c2 = p(c1, 2, 46) in
  let c3 = p(c2, 3, 48) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 48) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 36, 15, 0);

// vec 37: epoch_neg (want_ok=0)
fn vec_37(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 45) in
  let c5 = p(c4, 5, 49) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 37, 15, 0);

// vec 38: epoch_lead_zero (want_ok=0)
fn vec_38(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 49) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 48) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 38, 15, 0);

// vec 39: calib_neg (want_ok=0)
fn vec_39(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 45) in
  let c9 = p(c8, 9, 53) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 39, 15, 0);

// vec 40: adj_lead_zero (want_ok=0)
fn vec_40(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 49) in
  let c8 = p(c7, 8, 10) in
  let c9 = p(c8, 9, 48) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 40, 15, 0);

// vec 41: bare_cr_mid (want_ok=0)
fn vec_41(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 13) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 10) in
  run_vec(c13, 41, 14, 0);

// vec 42: nul_byte (want_ok=0)
fn vec_42(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 10) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 84) in
  let c12 = p(c11, 12, 67) in
  let c13 = p(c12, 13, 0) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 42, 15, 0);

// vec 43: del_byte (want_ok=0)
fn vec_43(s:ints) -> ints =
  let b0 = iterate(clr_buf, 64, s) in
  let c0 = p(b0, 0, 48) in
  let c1 = p(c0, 1, 46) in
  let c2 = p(c1, 2, 48) in
  let c3 = p(c2, 3, 32) in
  let c4 = p(c3, 4, 48) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 48) in
  let c7 = p(c6, 7, 10) in
  let c8 = p(c7, 8, 48) in
  let c9 = p(c8, 9, 127) in
  let c10 = p(c9, 10, 10) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 67) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 43, 15, 0);

fn tests_a0(s:ints) -> ints =
  let t0 = vec_0(s) in
  let t1 = vec_1(t0) in
  let t2 = vec_2(t1) in
  let t3 = vec_3(t2) in
  let t4 = vec_4(t3) in
  let t5 = vec_5(t4) in
  let t6 = vec_6(t5) in
  let t7 = vec_7(t6) in
  let t8 = vec_8(t7) in
  let t9 = vec_9(t8) in
  vec_10(t9);
fn tests_a1(s:ints) -> ints =
  let t11 = vec_11(s) in
  let t12 = vec_12(t11) in
  let t13 = vec_13(t12) in
  let t14 = vec_14(t13) in
  let t15 = vec_15(t14) in
  let t16 = vec_16(t15) in
  let t17 = vec_17(t16) in
  let t18 = vec_18(t17) in
  let t19 = vec_19(t18) in
  let t20 = vec_20(t19) in
  vec_21(t20);
fn tests_b0(s:ints) -> ints =
  let t22 = vec_22(s) in
  let t23 = vec_23(t22) in
  let t24 = vec_24(t23) in
  let t25 = vec_25(t24) in
  let t26 = vec_26(t25) in
  let t27 = vec_27(t26) in
  let t28 = vec_28(t27) in
  let t29 = vec_29(t28) in
  let t30 = vec_30(t29) in
  let t31 = vec_31(t30) in
  vec_32(t31);
fn tests_b1(s:ints) -> ints =
  let t33 = vec_33(s) in
  let t34 = vec_34(t33) in
  let t35 = vec_35(t34) in
  let t36 = vec_36(t35) in
  let t37 = vec_37(t36) in
  let t38 = vec_38(t37) in
  let t39 = vec_39(t38) in
  let t40 = vec_40(t39) in
  let t41 = vec_41(t40) in
  let t42 = vec_42(t41) in
  vec_43(t42);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 3000 + i) in
  let passed = r(s, 16001) in
  let ff = r(s, 16003) in
  let ga = r(s, 16004) in
  let gb = r(s, 16005) in
  let s1 = w(s, 16001, passed + ok) in
  let s2 = w(s1, 16003, (ok == 0 && ff == 0) ? (i + 1) : ff) in
  let s3 = w(s2, 16004, (i < 20 && ok == 1) ? (ga + 1) : ga) in
  w(s3, 16005, (i >= 20 && ok == 0) ? 0 : gb);

fn main(s:ints) -> ints =
  let t0 = tests_a0(s) in
  let t1 = tests_a1(t0) in
  let t2 = tests_b0(t1) in
  let t3 = tests_b1(t2) in
  let u0 = w(t3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1094994516) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);

