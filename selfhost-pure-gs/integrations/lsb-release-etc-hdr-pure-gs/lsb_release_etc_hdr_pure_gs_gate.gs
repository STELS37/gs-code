// lsb_release_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc static ELF64 Linux /etc/lsb-release validator gate.
// Allowlisted keys: DISTRIB_ID, DISTRIB_RELEASE, DISTRIB_CODENAME, DISTRIB_DESCRIPTION.
// Supports: KEY=VALUE, KEY="VALUE", # full-line comments, LF/CRLF.
// Rejects: unknown/duplicate keys, missing '=', empty values, unclosed quotes,
//          trailing garbage after closing quote, spaces in unquoted values,
//          bare CR, control bytes, DEL.
// Magic: 1280524882 ("LSBR")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_upper(b) == 1 || is_lower(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_key_ch(b:int) -> int = (is_upper(b) == 1 || b == 95) ? 1 : 0;
fn is_unq_ch(b:int) -> int = (is_alnum(b) == 1 || b == 46 || b == 95 || b == 45 || b == 43) ? 1 : 0;
fn is_q_ch(b:int) -> int = (b >= 32 && b <= 126 && b != 34 && b != 92) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn key_id(hv:int, n:int) -> int =
  (n == 10 && hv == 475648) ? 1 :
  (n == 15 && hv == 9072) ? 2 :
  (n == 16 && hv == 655597) ? 3 :
  (n == 19 && hv == 959709) ? 4 :
  0;

// Slots:
//   0: err (0=OK, 1=CTRL, 2=BAD_KEY, 3=MISSING_EQ, 4=EMPTY_VAL,
//           5=DUP_KEY, 6=BAD_VAL, 7=UNCLOSED_Q, 8=TRAILING, 9=BARE_CR)
//   1: phase (0=SOL, 1=KEY, 2=VAL_START, 3=VAL_UNQ, 4=VAL_Q, 5=AFTER_Q, 6=COMMENT)
//   2: tok_hash
//   3: tok_len
//   4: pending_kid (1..4)
//   6: saw_cr
//   7: seen_mask (bit 1..4 via flags in slots 11..14)
//  11..14: seen flags for keys 1..4

fn key_already_seen(s:ints, kid:int) -> int =
  (kid == 1 && r(s, 11) == 1) ? 1 :
  (kid == 2 && r(s, 12) == 1) ? 1 :
  (kid == 3 && r(s, 13) == 1) ? 1 :
  (kid == 4 && r(s, 14) == 1) ? 1 :
  0;

fn flush_seen(s:ints, en:int, kid:int) -> ints =
  let f1 = (en == 1 && kid == 1) ? 1 : r(s, 11) in
  let f2 = (en == 1 && kid == 2) ? 1 : r(s, 12) in
  let f3 = (en == 1 && kid == 3) ? 1 : r(s, 13) in
  let f4 = (en == 1 && kid == 4) ? 1 : r(s, 14) in
  let s1 = w(s, 11, f1) in
  let s2 = w(s1, 12, f2) in
  let s3 = w(s2, 13, f3) in
  w(s3, 14, f4);

fn reset_line(s:ints) -> ints =
  let a = w(s, 1, 0) in
  let b = w(a, 2, 0) in
  let c = w(b, 3, 0) in
  let d = w(c, 4, 0) in
  w(d, 6, 0);

fn commit_eq(s:ints) -> ints =
  let hv = r(s, 2) in
  let n = r(s, 3) in
  let kid = key_id(hv, n) in
  let dup = (kid > 0 && key_already_seen(s, kid) == 1) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (kid == 0) ? 2 : (dup == 1) ? 5 : 0 in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 4, (ne == 0) ? kid : 0) in
  let s3 = flush_seen(s2, (ne == 0) ? 1 : 0, kid) in
  let s4 = w(s3, 1, (ne == 0) ? 2 : r(s3, 1)) in
  let s5 = w(s4, 2, 0) in
  w(s5, 3, 0);

fn key_step(s:ints, b:int) -> ints =
  let hv = r(s, 2) in
  let n = r(s, 3) in
  let ok = (is_key_ch(b) == 1 && n < 24) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 2 : 0 in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 2, (ok == 1) ? hstep(hv, b) : hv) in
  w(s2, 3, (ok == 1) ? (n + 1) : n);

fn val_unq_step(s:ints, b:int) -> ints =
  let n = r(s, 3) in
  let ok = (is_unq_ch(b) == 1 && n < 64) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 6 : 0 in
  let s1 = w(s, 0, ne) in
  w(s1, 3, (ok == 1) ? (n + 1) : n);

fn val_q_step(s:ints, b:int) -> ints =
  let n = r(s, 3) in
  let is_cl = (b == 34) ? 1 : 0 in
  let ok_ch = (is_cl == 0 && is_q_ch(b) == 1 && n < 80) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 :
           (is_cl == 1 && n == 0) ? 4 :
           (is_cl == 0 && ok_ch == 0) ? 6 :
           0 in
  let nph = (ne == 0 && is_cl == 1) ? 5 : 4 in
  let nn = (ok_ch == 1) ? (n + 1) : n in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 1, nph) in
  w(s2, 3, nn);

fn start_val(s:ints, b:int) -> ints =
  let is_q = (b == 34) ? 1 : 0 in
  let s1 = w(s, 1, (is_q == 1) ? 4 : 3) in
  let s2 = w(s1, 3, 0) in
  (is_q == 1) ? s2 : val_unq_step(s2, b);

fn start_key(s:ints, b:int) -> ints =
  let s1 = w(s, 1, 1) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 0) in
  key_step(s3, b);

fn feed_ph0(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? s :
  (b == 35) ? w(s, 1, 6) :
  start_key(s, b);

fn feed_ph1(s:ints, b:int) -> ints =
  (b == 61) ? commit_eq(s) :
  key_step(s, b);

fn feed_ph3(s:ints, b:int) -> ints =
  val_unq_step(s, b);

fn feed_ph5(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  (is_ws(b) == 1) ? s : w(s, 0, (e0 == 0) ? 8 : e0);

fn feed_body(s:ints, b:int) -> ints =
  let ph = r(s, 1) in
  (ph == 6) ? s :
  (ph == 0) ? feed_ph0(s, b) :
  (ph == 1) ? feed_ph1(s, b) :
  (ph == 2) ? start_val(s, b) :
  (ph == 3) ? feed_ph3(s, b) :
  (ph == 4) ? val_q_step(s, b) :
  feed_ph5(s, b);

fn handle_eol(s:ints) -> ints =
  let ph = r(s, 1) in
  let n = r(s, 3) in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 :
           (ph == 1) ? 3 :
           (ph == 2) ? 4 :
           (ph == 3 && n == 0) ? 4 :
           (ph == 4) ? 7 :
           0 in
  let s1 = w(s, 0, ne) in
  reset_line(s1);

fn feed_byte(s:ints, b:int) -> ints =
  let e0 = r(s, 0) in
  let cr = r(s, 6) in
  (e0 != 0) ? s :
  (is_bad_ctrl(b) == 1) ? w(s, 0, 1) :
  (cr == 1 && b != 10) ? w(s, 0, 9) :
  (b == 13) ? w(s, 6, 1) :
  (b == 10) ? handle_eol(s) :
  feed_body(s, b);

fn clear_state(s:ints, i:int) -> ints = w(s, i, 0);
fn validate_step(s:ints, i:int) -> ints =
  let b = r(s, 1000 + i) in
  feed_byte(s, b);

fn validate_doc(s:ints, doc_len:int) -> ints =
  let s0 = iterate(clear_state, 24, s) in
  let s1 = iterate(validate_step, doc_len, s0) in
  let cr_e = (r(s1, 0) == 0 && r(s1, 6) == 1) ? 9 : r(s1, 0) in
  let s2 = w(s1, 0, cr_e) in
  (r(s2, 0) == 0) ? handle_eol(s2) : s2;

fn run_vec(s:ints, idx:int, doc_len:int, want_ok:int) -> ints =
  let s1 = validate_doc(s, doc_len) in
  let err = r(s1, 0) in
  let ok = (want_ok == 1) ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  let s2 = w(s1, 3000 + idx, ok) in
  w(s2, 3100 + idx, err);

fn clr_buf(s:ints, i:int) -> ints = w(s, 1000 + i, 0);
fn p(s:ints, off:int, b:int) -> ints = w(s, 1000 + off, b);

// vec 0: empty (want_ok=1)
fn vec_0(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  run_vec(b0, 0, 0, 1);

// vec 1: blank_ws_lf (want_ok=1)
fn vec_1(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 32) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 9) in
  let c4 = p(c3, 4, 10) in
  let c5 = p(c4, 5, 10) in
  run_vec(c5, 1, 6, 1);

// vec 2: comment_only (want_ok=1)
fn vec_2(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 35) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 108) in
  let c3 = p(c2, 3, 115) in
  let c4 = p(c3, 4, 98) in
  let c5 = p(c4, 5, 45) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 108) in
  let c9 = p(c8, 9, 101) in
  let c10 = p(c9, 10, 97) in
  let c11 = p(c10, 11, 115) in
  let c12 = p(c11, 12, 101) in
  let c13 = p(c12, 13, 10) in
  let c14 = p(c13, 14, 32) in
  let c15 = p(c14, 15, 32) in
  let c16 = p(c15, 16, 35) in
  let c17 = p(c16, 17, 32) in
  let c18 = p(c17, 18, 105) in
  let c19 = p(c18, 19, 110) in
  let c20 = p(c19, 20, 100) in
  let c21 = p(c20, 21, 101) in
  let c22 = p(c21, 22, 110) in
  let c23 = p(c22, 23, 116) in
  let c24 = p(c23, 24, 101) in
  let c25 = p(c24, 25, 100) in
  let c26 = p(c25, 26, 10) in
  run_vec(c26, 2, 27, 1);

// vec 3: distrib_id (want_ok=1)
fn vec_3(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 3, 18, 1);

// vec 4: distrib_id_q (want_ok=1)
fn vec_4(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 34) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 98) in
  let c14 = p(c13, 14, 117) in
  let c15 = p(c14, 15, 110) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 117) in
  let c18 = p(c17, 18, 34) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 4, 20, 1);

// vec 5: distrib_rel (want_ok=1)
fn vec_5(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 82) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 76) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 65) in
  let c13 = p(c12, 13, 83) in
  let c14 = p(c13, 14, 69) in
  let c15 = p(c14, 15, 61) in
  let c16 = p(c15, 16, 50) in
  let c17 = p(c16, 17, 52) in
  let c18 = p(c17, 18, 46) in
  let c19 = p(c18, 19, 48) in
  let c20 = p(c19, 20, 52) in
  let c21 = p(c20, 21, 10) in
  run_vec(c21, 5, 22, 1);

// vec 6: distrib_rel_rolling (want_ok=1)
fn vec_6(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 82) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 76) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 65) in
  let c13 = p(c12, 13, 83) in
  let c14 = p(c13, 14, 69) in
  let c15 = p(c14, 15, 61) in
  let c16 = p(c15, 16, 114) in
  let c17 = p(c16, 17, 111) in
  let c18 = p(c17, 18, 108) in
  let c19 = p(c18, 19, 108) in
  let c20 = p(c19, 20, 105) in
  let c21 = p(c20, 21, 110) in
  let c22 = p(c21, 22, 103) in
  let c23 = p(c22, 23, 10) in
  run_vec(c23, 6, 24, 1);

// vec 7: distrib_code (want_ok=1)
fn vec_7(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 67) in
  let c9 = p(c8, 9, 79) in
  let c10 = p(c9, 10, 68) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 78) in
  let c13 = p(c12, 13, 65) in
  let c14 = p(c13, 14, 77) in
  let c15 = p(c14, 15, 69) in
  let c16 = p(c15, 16, 61) in
  let c17 = p(c16, 17, 110) in
  let c18 = p(c17, 18, 111) in
  let c19 = p(c18, 19, 98) in
  let c20 = p(c19, 20, 108) in
  let c21 = p(c20, 21, 101) in
  let c22 = p(c21, 22, 10) in
  run_vec(c22, 7, 23, 1);

// vec 8: distrib_desc_q (want_ok=1)
fn vec_8(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 85) in
  let c22 = p(c21, 22, 98) in
  let c23 = p(c22, 23, 117) in
  let c24 = p(c23, 24, 110) in
  let c25 = p(c24, 25, 116) in
  let c26 = p(c25, 26, 117) in
  let c27 = p(c26, 27, 32) in
  let c28 = p(c27, 28, 50) in
  let c29 = p(c28, 29, 52) in
  let c30 = p(c29, 30, 46) in
  let c31 = p(c30, 31, 48) in
  let c32 = p(c31, 32, 52) in
  let c33 = p(c32, 33, 46) in
  let c34 = p(c33, 34, 49) in
  let c35 = p(c34, 35, 32) in
  let c36 = p(c35, 36, 76) in
  let c37 = p(c36, 37, 84) in
  let c38 = p(c37, 38, 83) in
  let c39 = p(c38, 39, 34) in
  let c40 = p(c39, 40, 10) in
  run_vec(c40, 8, 41, 1);

// vec 9: full_ubuntu (want_ok=1)
fn vec_9(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 10) in
  let c18 = p(c17, 18, 68) in
  let c19 = p(c18, 19, 73) in
  let c20 = p(c19, 20, 83) in
  let c21 = p(c20, 21, 84) in
  let c22 = p(c21, 22, 82) in
  let c23 = p(c22, 23, 73) in
  let c24 = p(c23, 24, 66) in
  let c25 = p(c24, 25, 95) in
  let c26 = p(c25, 26, 82) in
  let c27 = p(c26, 27, 69) in
  let c28 = p(c27, 28, 76) in
  let c29 = p(c28, 29, 69) in
  let c30 = p(c29, 30, 65) in
  let c31 = p(c30, 31, 83) in
  let c32 = p(c31, 32, 69) in
  let c33 = p(c32, 33, 61) in
  let c34 = p(c33, 34, 50) in
  let c35 = p(c34, 35, 52) in
  let c36 = p(c35, 36, 46) in
  let c37 = p(c36, 37, 48) in
  let c38 = p(c37, 38, 52) in
  let c39 = p(c38, 39, 10) in
  let c40 = p(c39, 40, 68) in
  let c41 = p(c40, 41, 73) in
  let c42 = p(c41, 42, 83) in
  let c43 = p(c42, 43, 84) in
  let c44 = p(c43, 44, 82) in
  let c45 = p(c44, 45, 73) in
  let c46 = p(c45, 46, 66) in
  let c47 = p(c46, 47, 95) in
  let c48 = p(c47, 48, 67) in
  let c49 = p(c48, 49, 79) in
  let c50 = p(c49, 50, 68) in
  let c51 = p(c50, 51, 69) in
  let c52 = p(c51, 52, 78) in
  let c53 = p(c52, 53, 65) in
  let c54 = p(c53, 54, 77) in
  let c55 = p(c54, 55, 69) in
  let c56 = p(c55, 56, 61) in
  let c57 = p(c56, 57, 110) in
  let c58 = p(c57, 58, 111) in
  let c59 = p(c58, 59, 98) in
  let c60 = p(c59, 60, 108) in
  let c61 = p(c60, 61, 101) in
  let c62 = p(c61, 62, 10) in
  let c63 = p(c62, 63, 68) in
  let c64 = p(c63, 64, 73) in
  let c65 = p(c64, 65, 83) in
  let c66 = p(c65, 66, 84) in
  let c67 = p(c66, 67, 82) in
  let c68 = p(c67, 68, 73) in
  let c69 = p(c68, 69, 66) in
  let c70 = p(c69, 70, 95) in
  let c71 = p(c70, 71, 68) in
  let c72 = p(c71, 72, 69) in
  let c73 = p(c72, 73, 83) in
  let c74 = p(c73, 74, 67) in
  let c75 = p(c74, 75, 82) in
  let c76 = p(c75, 76, 73) in
  let c77 = p(c76, 77, 80) in
  let c78 = p(c77, 78, 84) in
  let c79 = p(c78, 79, 73) in
  let c80 = p(c79, 80, 79) in
  let c81 = p(c80, 81, 78) in
  let c82 = p(c81, 82, 61) in
  let c83 = p(c82, 83, 34) in
  let c84 = p(c83, 84, 85) in
  let c85 = p(c84, 85, 98) in
  let c86 = p(c85, 86, 117) in
  let c87 = p(c86, 87, 110) in
  let c88 = p(c87, 88, 116) in
  let c89 = p(c88, 89, 117) in
  let c90 = p(c89, 90, 32) in
  let c91 = p(c90, 91, 50) in
  let c92 = p(c91, 92, 52) in
  let c93 = p(c92, 93, 46) in
  let c94 = p(c93, 94, 48) in
  let c95 = p(c94, 95, 52) in
  let c96 = p(c95, 96, 32) in
  let c97 = p(c96, 97, 76) in
  let c98 = p(c97, 98, 84) in
  let c99 = p(c98, 99, 83) in
  let c100 = p(c99, 100, 34) in
  let c101 = p(c100, 101, 10) in
  run_vec(c101, 9, 102, 1);

// vec 10: no_trailing_nl (want_ok=1)
fn vec_10(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 68) in
  let c12 = p(c11, 12, 101) in
  let c13 = p(c12, 13, 98) in
  let c14 = p(c13, 14, 105) in
  let c15 = p(c14, 15, 97) in
  let c16 = p(c15, 16, 110) in
  run_vec(c16, 10, 17, 1);

// vec 11: crlf_full (want_ok=1)
fn vec_11(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 68) in
  let c12 = p(c11, 12, 101) in
  let c13 = p(c12, 13, 98) in
  let c14 = p(c13, 14, 105) in
  let c15 = p(c14, 15, 97) in
  let c16 = p(c15, 16, 110) in
  let c17 = p(c16, 17, 13) in
  let c18 = p(c17, 18, 10) in
  let c19 = p(c18, 19, 68) in
  let c20 = p(c19, 20, 73) in
  let c21 = p(c20, 21, 83) in
  let c22 = p(c21, 22, 84) in
  let c23 = p(c22, 23, 82) in
  let c24 = p(c23, 24, 73) in
  let c25 = p(c24, 25, 66) in
  let c26 = p(c25, 26, 95) in
  let c27 = p(c26, 27, 82) in
  let c28 = p(c27, 28, 69) in
  let c29 = p(c28, 29, 76) in
  let c30 = p(c29, 30, 69) in
  let c31 = p(c30, 31, 65) in
  let c32 = p(c31, 32, 83) in
  let c33 = p(c32, 33, 69) in
  let c34 = p(c33, 34, 61) in
  let c35 = p(c34, 35, 49) in
  let c36 = p(c35, 36, 50) in
  let c37 = p(c36, 37, 13) in
  let c38 = p(c37, 38, 10) in
  let c39 = p(c38, 39, 68) in
  let c40 = p(c39, 40, 73) in
  let c41 = p(c40, 41, 83) in
  let c42 = p(c41, 42, 84) in
  let c43 = p(c42, 43, 82) in
  let c44 = p(c43, 44, 73) in
  let c45 = p(c44, 45, 66) in
  let c46 = p(c45, 46, 95) in
  let c47 = p(c46, 47, 67) in
  let c48 = p(c47, 48, 79) in
  let c49 = p(c48, 49, 68) in
  let c50 = p(c49, 50, 69) in
  let c51 = p(c50, 51, 78) in
  let c52 = p(c51, 52, 65) in
  let c53 = p(c52, 53, 77) in
  let c54 = p(c53, 54, 69) in
  let c55 = p(c54, 55, 61) in
  let c56 = p(c55, 56, 98) in
  let c57 = p(c56, 57, 111) in
  let c58 = p(c57, 58, 111) in
  let c59 = p(c58, 59, 107) in
  let c60 = p(c59, 60, 119) in
  let c61 = p(c60, 61, 111) in
  let c62 = p(c61, 62, 114) in
  let c63 = p(c62, 63, 109) in
  let c64 = p(c63, 64, 13) in
  let c65 = p(c64, 65, 10) in
  run_vec(c65, 11, 66, 1);

// vec 12: leading_ws (want_ok=1)
fn vec_12(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 32) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 68) in
  let c3 = p(c2, 3, 73) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 84) in
  let c6 = p(c5, 6, 82) in
  let c7 = p(c6, 7, 73) in
  let c8 = p(c7, 8, 66) in
  let c9 = p(c8, 9, 95) in
  let c10 = p(c9, 10, 73) in
  let c11 = p(c10, 11, 68) in
  let c12 = p(c11, 12, 61) in
  let c13 = p(c12, 13, 65) in
  let c14 = p(c13, 14, 114) in
  let c15 = p(c14, 15, 99) in
  let c16 = p(c15, 16, 104) in
  let c17 = p(c16, 17, 10) in
  let c18 = p(c17, 18, 9) in
  let c19 = p(c18, 19, 68) in
  let c20 = p(c19, 20, 73) in
  let c21 = p(c20, 21, 83) in
  let c22 = p(c21, 22, 84) in
  let c23 = p(c22, 23, 82) in
  let c24 = p(c23, 24, 73) in
  let c25 = p(c24, 25, 66) in
  let c26 = p(c25, 26, 95) in
  let c27 = p(c26, 27, 67) in
  let c28 = p(c27, 28, 79) in
  let c29 = p(c28, 29, 68) in
  let c30 = p(c29, 30, 69) in
  let c31 = p(c30, 31, 78) in
  let c32 = p(c31, 32, 65) in
  let c33 = p(c32, 33, 77) in
  let c34 = p(c33, 34, 69) in
  let c35 = p(c34, 35, 61) in
  let c36 = p(c35, 36, 114) in
  let c37 = p(c36, 37, 111) in
  let c38 = p(c37, 38, 108) in
  let c39 = p(c38, 39, 108) in
  let c40 = p(c39, 40, 105) in
  let c41 = p(c40, 41, 110) in
  let c42 = p(c41, 42, 103) in
  let c43 = p(c42, 43, 10) in
  run_vec(c43, 12, 44, 1);

// vec 13: trailing_ws_after_q (want_ok=1)
fn vec_13(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 65) in
  let c22 = p(c21, 22, 114) in
  let c23 = p(c22, 23, 99) in
  let c24 = p(c23, 24, 104) in
  let c25 = p(c24, 25, 32) in
  let c26 = p(c25, 26, 76) in
  let c27 = p(c26, 27, 105) in
  let c28 = p(c27, 28, 110) in
  let c29 = p(c28, 29, 117) in
  let c30 = p(c29, 30, 120) in
  let c31 = p(c30, 31, 34) in
  let c32 = p(c31, 32, 32) in
  let c33 = p(c32, 33, 32) in
  let c34 = p(c33, 34, 9) in
  let c35 = p(c34, 35, 10) in
  run_vec(c35, 13, 36, 1);

// vec 14: plus_in_unq (want_ok=1)
fn vec_14(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 82) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 76) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 65) in
  let c13 = p(c12, 13, 83) in
  let c14 = p(c13, 14, 69) in
  let c15 = p(c14, 15, 61) in
  let c16 = p(c15, 16, 49) in
  let c17 = p(c16, 17, 50) in
  let c18 = p(c17, 18, 46) in
  let c19 = p(c18, 19, 53) in
  let c20 = p(c19, 20, 43) in
  let c21 = p(c20, 21, 100) in
  let c22 = p(c21, 22, 101) in
  let c23 = p(c22, 23, 98) in
  let c24 = p(c23, 24, 49) in
  let c25 = p(c24, 25, 50) in
  let c26 = p(c25, 26, 117) in
  let c27 = p(c26, 27, 49) in
  let c28 = p(c27, 28, 10) in
  run_vec(c28, 14, 29, 1);

// vec 15: dash_in_unq (want_ok=1)
fn vec_15(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 67) in
  let c9 = p(c8, 9, 79) in
  let c10 = p(c9, 10, 68) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 78) in
  let c13 = p(c12, 13, 65) in
  let c14 = p(c13, 14, 77) in
  let c15 = p(c14, 15, 69) in
  let c16 = p(c15, 16, 61) in
  let c17 = p(c16, 17, 106) in
  let c18 = p(c17, 18, 97) in
  let c19 = p(c18, 19, 109) in
  let c20 = p(c19, 20, 109) in
  let c21 = p(c20, 21, 121) in
  let c22 = p(c21, 22, 45) in
  let c23 = p(c22, 23, 106) in
  let c24 = p(c23, 24, 101) in
  let c25 = p(c24, 25, 108) in
  let c26 = p(c25, 26, 108) in
  let c27 = p(c26, 27, 121) in
  let c28 = p(c27, 28, 102) in
  let c29 = p(c28, 29, 105) in
  let c30 = p(c29, 30, 115) in
  let c31 = p(c30, 31, 104) in
  let c32 = p(c31, 32, 10) in
  run_vec(c32, 15, 33, 1);

// vec 16: underscore_in_unq (want_ok=1)
fn vec_16(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 76) in
  let c12 = p(c11, 12, 105) in
  let c13 = p(c12, 13, 110) in
  let c14 = p(c13, 14, 117) in
  let c15 = p(c14, 15, 120) in
  let c16 = p(c15, 16, 95) in
  let c17 = p(c16, 17, 77) in
  let c18 = p(c17, 18, 105) in
  let c19 = p(c18, 19, 110) in
  let c20 = p(c19, 20, 116) in
  let c21 = p(c20, 21, 10) in
  run_vec(c21, 16, 22, 1);

// vec 17: comment_between (want_ok=1)
fn vec_17(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 35) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 116) in
  let c3 = p(c2, 3, 111) in
  let c4 = p(c3, 4, 112) in
  let c5 = p(c4, 5, 10) in
  let c6 = p(c5, 6, 68) in
  let c7 = p(c6, 7, 73) in
  let c8 = p(c7, 8, 83) in
  let c9 = p(c8, 9, 84) in
  let c10 = p(c9, 10, 82) in
  let c11 = p(c10, 11, 73) in
  let c12 = p(c11, 12, 66) in
  let c13 = p(c12, 13, 95) in
  let c14 = p(c13, 14, 73) in
  let c15 = p(c14, 15, 68) in
  let c16 = p(c15, 16, 61) in
  let c17 = p(c16, 17, 70) in
  let c18 = p(c17, 18, 101) in
  let c19 = p(c18, 19, 100) in
  let c20 = p(c19, 20, 111) in
  let c21 = p(c20, 21, 114) in
  let c22 = p(c21, 22, 97) in
  let c23 = p(c22, 23, 10) in
  let c24 = p(c23, 24, 35) in
  let c25 = p(c24, 25, 32) in
  let c26 = p(c25, 26, 109) in
  let c27 = p(c26, 27, 105) in
  let c28 = p(c27, 28, 100) in
  let c29 = p(c28, 29, 10) in
  let c30 = p(c29, 30, 68) in
  let c31 = p(c30, 31, 73) in
  let c32 = p(c31, 32, 83) in
  let c33 = p(c32, 33, 84) in
  let c34 = p(c33, 34, 82) in
  let c35 = p(c34, 35, 73) in
  let c36 = p(c35, 36, 66) in
  let c37 = p(c36, 37, 95) in
  let c38 = p(c37, 38, 82) in
  let c39 = p(c38, 39, 69) in
  let c40 = p(c39, 40, 76) in
  let c41 = p(c40, 41, 69) in
  let c42 = p(c41, 42, 65) in
  let c43 = p(c42, 43, 83) in
  let c44 = p(c43, 44, 69) in
  let c45 = p(c44, 45, 61) in
  let c46 = p(c45, 46, 52) in
  let c47 = p(c46, 47, 49) in
  let c48 = p(c47, 48, 10) in
  run_vec(c48, 17, 49, 1);

// vec 18: desc_unq_word (want_ok=1)
fn vec_18(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 77) in
  let c21 = p(c20, 21, 105) in
  let c22 = p(c21, 22, 110) in
  let c23 = p(c22, 23, 105) in
  let c24 = p(c23, 24, 109) in
  let c25 = p(c24, 25, 97) in
  let c26 = p(c25, 26, 108) in
  let c27 = p(c26, 27, 10) in
  run_vec(c27, 18, 28, 1);

// vec 19: desc_punct_q (want_ok=1)
fn vec_19(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 79) in
  let c22 = p(c21, 22, 83) in
  let c23 = p(c22, 23, 32) in
  let c24 = p(c23, 24, 118) in
  let c25 = p(c24, 25, 49) in
  let c26 = p(c25, 26, 46) in
  let c27 = p(c26, 27, 48) in
  let c28 = p(c27, 28, 32) in
  let c29 = p(c28, 29, 40) in
  let c30 = p(c29, 30, 120) in
  let c31 = p(c30, 31, 56) in
  let c32 = p(c31, 32, 54) in
  let c33 = p(c32, 33, 95) in
  let c34 = p(c33, 34, 54) in
  let c35 = p(c34, 35, 52) in
  let c36 = p(c35, 36, 41) in
  let c37 = p(c36, 37, 32) in
  let c38 = p(c37, 38, 45) in
  let c39 = p(c38, 39, 32) in
  let c40 = p(c39, 40, 76) in
  let c41 = p(c40, 41, 84) in
  let c42 = p(c41, 42, 83) in
  let c43 = p(c42, 43, 34) in
  let c44 = p(c43, 44, 10) in
  run_vec(c44, 19, 45, 1);

// vec 20: unknown_key (want_ok=0)
fn vec_20(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 70) in
  let c1 = p(c0, 1, 79) in
  let c2 = p(c1, 2, 79) in
  let c3 = p(c2, 3, 61) in
  let c4 = p(c3, 4, 98) in
  let c5 = p(c4, 5, 97) in
  let c6 = p(c5, 6, 114) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 20, 8, 0);

// vec 21: lowercase_key (want_ok=0)
fn vec_21(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 100) in
  let c1 = p(c0, 1, 105) in
  let c2 = p(c1, 2, 115) in
  let c3 = p(c2, 3, 116) in
  let c4 = p(c3, 4, 114) in
  let c5 = p(c4, 5, 105) in
  let c6 = p(c5, 6, 98) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 105) in
  let c9 = p(c8, 9, 100) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 21, 18, 0);

// vec 22: missing_eq (want_ok=0)
fn vec_22(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 10) in
  run_vec(c10, 22, 11, 0);

// vec 23: missing_eq_rel (want_ok=0)
fn vec_23(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 82) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 76) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 65) in
  let c13 = p(c12, 13, 83) in
  let c14 = p(c13, 14, 69) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 23, 16, 0);

// vec 24: empty_val_lf (want_ok=0)
fn vec_24(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 10) in
  run_vec(c11, 24, 12, 0);

// vec 25: empty_val_eof (want_ok=0)
fn vec_25(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  run_vec(c10, 25, 11, 0);

// vec 26: empty_quoted (want_ok=0)
fn vec_26(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 34) in
  let c12 = p(c11, 12, 34) in
  let c13 = p(c12, 13, 10) in
  run_vec(c13, 26, 14, 0);

// vec 27: unclosed_quote (want_ok=0)
fn vec_27(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 85) in
  let c22 = p(c21, 22, 98) in
  let c23 = p(c22, 23, 117) in
  let c24 = p(c23, 24, 110) in
  let c25 = p(c24, 25, 116) in
  let c26 = p(c25, 26, 117) in
  let c27 = p(c26, 27, 10) in
  run_vec(c27, 27, 28, 0);

// vec 28: unclosed_quote_eof (want_ok=0)
fn vec_28(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 85) in
  let c22 = p(c21, 22, 98) in
  let c23 = p(c22, 23, 117) in
  let c24 = p(c23, 24, 110) in
  let c25 = p(c24, 25, 116) in
  let c26 = p(c25, 26, 117) in
  run_vec(c26, 28, 27, 0);

// vec 29: trailing_after_q (want_ok=0)
fn vec_29(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 34) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 98) in
  let c14 = p(c13, 14, 117) in
  let c15 = p(c14, 15, 110) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 117) in
  let c18 = p(c17, 18, 34) in
  let c19 = p(c18, 19, 32) in
  let c20 = p(c19, 20, 101) in
  let c21 = p(c20, 21, 120) in
  let c22 = p(c21, 22, 116) in
  let c23 = p(c22, 23, 114) in
  let c24 = p(c23, 24, 97) in
  let c25 = p(c24, 25, 10) in
  run_vec(c25, 29, 26, 0);

// vec 30: space_in_unq (want_ok=0)
fn vec_30(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 85) in
  let c21 = p(c20, 21, 98) in
  let c22 = p(c21, 22, 117) in
  let c23 = p(c22, 23, 110) in
  let c24 = p(c23, 24, 116) in
  let c25 = p(c24, 25, 117) in
  let c26 = p(c25, 26, 32) in
  let c27 = p(c26, 27, 50) in
  let c28 = p(c27, 28, 52) in
  let c29 = p(c28, 29, 10) in
  run_vec(c29, 30, 30, 0);

// vec 31: quote_in_unq (want_ok=0)
fn vec_31(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 34) in
  let c15 = p(c14, 15, 110) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 117) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 31, 19, 0);

// vec 32: hash_in_unq (want_ok=0)
fn vec_32(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 35) in
  let c18 = p(c17, 18, 49) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 32, 20, 0);

// vec 33: dup_id (want_ok=0)
fn vec_33(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 10) in
  let c18 = p(c17, 18, 68) in
  let c19 = p(c18, 19, 73) in
  let c20 = p(c19, 20, 83) in
  let c21 = p(c20, 21, 84) in
  let c22 = p(c21, 22, 82) in
  let c23 = p(c22, 23, 73) in
  let c24 = p(c23, 24, 66) in
  let c25 = p(c24, 25, 95) in
  let c26 = p(c25, 26, 73) in
  let c27 = p(c26, 27, 68) in
  let c28 = p(c27, 28, 61) in
  let c29 = p(c28, 29, 68) in
  let c30 = p(c29, 30, 101) in
  let c31 = p(c30, 31, 98) in
  let c32 = p(c31, 32, 105) in
  let c33 = p(c32, 33, 97) in
  let c34 = p(c33, 34, 110) in
  let c35 = p(c34, 35, 10) in
  run_vec(c35, 33, 36, 0);

// vec 34: dup_rel (want_ok=0)
fn vec_34(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 82) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 76) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 65) in
  let c13 = p(c12, 13, 83) in
  let c14 = p(c13, 14, 69) in
  let c15 = p(c14, 15, 61) in
  let c16 = p(c15, 16, 50) in
  let c17 = p(c16, 17, 50) in
  let c18 = p(c17, 18, 46) in
  let c19 = p(c18, 19, 48) in
  let c20 = p(c19, 20, 52) in
  let c21 = p(c20, 21, 10) in
  let c22 = p(c21, 22, 68) in
  let c23 = p(c22, 23, 73) in
  let c24 = p(c23, 24, 83) in
  let c25 = p(c24, 25, 84) in
  let c26 = p(c25, 26, 82) in
  let c27 = p(c26, 27, 73) in
  let c28 = p(c27, 28, 66) in
  let c29 = p(c28, 29, 95) in
  let c30 = p(c29, 30, 82) in
  let c31 = p(c30, 31, 69) in
  let c32 = p(c31, 32, 76) in
  let c33 = p(c32, 33, 69) in
  let c34 = p(c33, 34, 65) in
  let c35 = p(c34, 35, 83) in
  let c36 = p(c35, 36, 69) in
  let c37 = p(c36, 37, 61) in
  let c38 = p(c37, 38, 50) in
  let c39 = p(c38, 39, 52) in
  let c40 = p(c39, 40, 46) in
  let c41 = p(c40, 41, 48) in
  let c42 = p(c41, 42, 52) in
  let c43 = p(c42, 43, 10) in
  run_vec(c43, 34, 44, 0);

// vec 35: dup_code (want_ok=0)
fn vec_35(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 67) in
  let c9 = p(c8, 9, 79) in
  let c10 = p(c9, 10, 68) in
  let c11 = p(c10, 11, 69) in
  let c12 = p(c11, 12, 78) in
  let c13 = p(c12, 13, 65) in
  let c14 = p(c13, 14, 77) in
  let c15 = p(c14, 15, 69) in
  let c16 = p(c15, 16, 61) in
  let c17 = p(c16, 17, 106) in
  let c18 = p(c17, 18, 97) in
  let c19 = p(c18, 19, 109) in
  let c20 = p(c19, 20, 109) in
  let c21 = p(c20, 21, 121) in
  let c22 = p(c21, 22, 10) in
  let c23 = p(c22, 23, 68) in
  let c24 = p(c23, 24, 73) in
  let c25 = p(c24, 25, 83) in
  let c26 = p(c25, 26, 84) in
  let c27 = p(c26, 27, 82) in
  let c28 = p(c27, 28, 73) in
  let c29 = p(c28, 29, 66) in
  let c30 = p(c29, 30, 95) in
  let c31 = p(c30, 31, 67) in
  let c32 = p(c31, 32, 79) in
  let c33 = p(c32, 33, 68) in
  let c34 = p(c33, 34, 69) in
  let c35 = p(c34, 35, 78) in
  let c36 = p(c35, 36, 65) in
  let c37 = p(c36, 37, 77) in
  let c38 = p(c37, 38, 69) in
  let c39 = p(c38, 39, 61) in
  let c40 = p(c39, 40, 110) in
  let c41 = p(c40, 41, 111) in
  let c42 = p(c41, 42, 98) in
  let c43 = p(c42, 43, 108) in
  let c44 = p(c43, 44, 101) in
  let c45 = p(c44, 45, 10) in
  run_vec(c45, 35, 46, 0);

// vec 36: dup_desc (want_ok=0)
fn vec_36(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 65) in
  let c22 = p(c21, 22, 34) in
  let c23 = p(c22, 23, 10) in
  let c24 = p(c23, 24, 68) in
  let c25 = p(c24, 25, 73) in
  let c26 = p(c25, 26, 83) in
  let c27 = p(c26, 27, 84) in
  let c28 = p(c27, 28, 82) in
  let c29 = p(c28, 29, 73) in
  let c30 = p(c29, 30, 66) in
  let c31 = p(c30, 31, 95) in
  let c32 = p(c31, 32, 68) in
  let c33 = p(c32, 33, 69) in
  let c34 = p(c33, 34, 83) in
  let c35 = p(c34, 35, 67) in
  let c36 = p(c35, 36, 82) in
  let c37 = p(c36, 37, 73) in
  let c38 = p(c37, 38, 80) in
  let c39 = p(c38, 39, 84) in
  let c40 = p(c39, 40, 73) in
  let c41 = p(c40, 41, 79) in
  let c42 = p(c41, 42, 78) in
  let c43 = p(c42, 43, 61) in
  let c44 = p(c43, 44, 34) in
  let c45 = p(c44, 45, 66) in
  let c46 = p(c45, 46, 34) in
  let c47 = p(c46, 47, 10) in
  run_vec(c47, 36, 48, 0);

// vec 37: key_space_before_eq (want_ok=0)
fn vec_37(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 61) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 98) in
  let c14 = p(c13, 14, 117) in
  let c15 = p(c14, 15, 110) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 117) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 37, 19, 0);

// vec 38: backslash_in_q (want_ok=0)
fn vec_38(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 68) in
  let c9 = p(c8, 9, 69) in
  let c10 = p(c9, 10, 83) in
  let c11 = p(c10, 11, 67) in
  let c12 = p(c11, 12, 82) in
  let c13 = p(c12, 13, 73) in
  let c14 = p(c13, 14, 80) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 73) in
  let c17 = p(c16, 17, 79) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 61) in
  let c20 = p(c19, 20, 34) in
  let c21 = p(c20, 21, 97) in
  let c22 = p(c21, 22, 92) in
  let c23 = p(c22, 23, 98) in
  let c24 = p(c23, 24, 34) in
  let c25 = p(c24, 25, 10) in
  run_vec(c25, 38, 26, 0);

// vec 39: bare_cr_mid (want_ok=0)
fn vec_39(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 13) in
  let c18 = p(c17, 18, 68) in
  let c19 = p(c18, 19, 73) in
  let c20 = p(c19, 20, 83) in
  let c21 = p(c20, 21, 84) in
  let c22 = p(c21, 22, 82) in
  let c23 = p(c22, 23, 73) in
  let c24 = p(c23, 24, 66) in
  let c25 = p(c24, 25, 95) in
  let c26 = p(c25, 26, 82) in
  let c27 = p(c26, 27, 69) in
  let c28 = p(c27, 28, 76) in
  let c29 = p(c28, 29, 69) in
  let c30 = p(c29, 30, 65) in
  let c31 = p(c30, 31, 83) in
  let c32 = p(c31, 32, 69) in
  let c33 = p(c32, 33, 61) in
  let c34 = p(c33, 34, 50) in
  let c35 = p(c34, 35, 52) in
  let c36 = p(c35, 36, 10) in
  run_vec(c36, 39, 37, 0);

// vec 40: bare_cr_eof (want_ok=0)
fn vec_40(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 13) in
  run_vec(c17, 40, 18, 0);

// vec 41: nul_byte (want_ok=0)
fn vec_41(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 0) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 41, 19, 0);

// vec 42: del_byte (want_ok=0)
fn vec_42(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 127) in
  let c15 = p(c14, 15, 110) in
  let c16 = p(c15, 16, 116) in
  let c17 = p(c16, 17, 117) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 42, 19, 0);

// vec 43: esc_byte (want_ok=0)
fn vec_43(s:ints) -> ints =
  let b0 = iterate(clr_buf, 128, s) in
  let c0 = p(b0, 0, 68) in
  let c1 = p(c0, 1, 73) in
  let c2 = p(c1, 2, 83) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 73) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 95) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 68) in
  let c10 = p(c9, 10, 61) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 98) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 110) in
  let c15 = p(c14, 15, 116) in
  let c16 = p(c15, 16, 117) in
  let c17 = p(c16, 17, 27) in
  let c18 = p(c17, 18, 91) in
  let c19 = p(c18, 19, 51) in
  let c20 = p(c19, 20, 49) in
  let c21 = p(c20, 21, 109) in
  let c22 = p(c21, 22, 10) in
  run_vec(c22, 43, 23, 0);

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
  let u6 = w(u5, 16006, 1280524882) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);

