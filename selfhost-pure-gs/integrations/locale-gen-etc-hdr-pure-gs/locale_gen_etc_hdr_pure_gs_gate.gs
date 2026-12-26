// locale_gen_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc ELF64 Linux /etc/locale.gen validator gate.
// Format: <locale> <charset> per active line; # comments; LF/CRLF.
// Locale syntax: <lang>[_<TERRITORY>][.<codeset>][@<modifier>]
// Magic: 1279739214 ("LGEN")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_e(s:ints, code:int) -> ints =
  let cur = r(s, 0) in
  let nv = (cur == 0 && code > 0) ? code : cur in
  w(s, 0, nv);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_lower(b:int) -> int = (b >= 97 && b <= 122) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_alpha(b:int) -> int = (is_lower(b) == 1 || is_upper(b) == 1) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alnum(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_cs_char(b:int) -> int = (is_alnum(b) == 1 || b == 45 || b == 95) ? 1 : 0;

fn is_charset(h:int, n:int) -> int =
  ((n == 5 && h == 70207) || (n == 10 && h == 327411) || (n == 10 && h == 327412) || (n == 10 && h == 327415) || (n == 10 && h == 327417) || (n == 11 && h == 149764) || (n == 6 && h == 367854) || (n == 6 && h == 367857) || (n == 6 && h == 538319) || (n == 6 && h == 946155) || (n == 6 && h == 946188) || (n == 6 && h == 155952) || (n == 7 && h == 59052) || (n == 4 && h == 38607) || (n == 8 && h == 644260) || (n == 9 && h == 99693)) ? 1 : 0;

fn loc_sub_valid(sub:int, slen:int, pdash:int) -> int =
  (sub == 0) ? ((slen >= 2 && slen <= 3) ? 1 : 0) :
  (sub == 1) ? ((slen == 2) ? 1 : 0) :
  (sub == 2) ? ((slen >= 1 && slen <= 16 && pdash == 0) ? 1 : 0) :
  ((slen >= 1 && slen <= 16) ? 1 : 0);

// Slots:
//   0: err (0=OK, 1=CTRL, 2=BAD_LOCALE, 3=MISSING_CHARSET, 4=BAD_CHARSET,
//           5=EXTRA_TOK, 6=DUP_LOCALE, 7=TOO_MANY_ENTRIES, 8=BARE_CR)
//   1: phase (0=SOL/ws, 1=LOCALE, 2=AFTER_LOC_WS, 3=CHARSET, 4=AFTER_CS_WS, 5=COMMENT)
//   2: tok_hash
//   3: tok_len
//   4: loc_sub (0=lang, 1=territory, 2=codeset, 3=modifier)
//   5: loc_sub_len
//   6: saw_cr
//   7: loc_prev_dash
//  18: seen_cnt (0..8)
//  40..47: seen locale hashes
//  50..57: seen locale lengths

fn is_dup_a(s:ints, c:int, lh:int, ln:int) -> int =
  ((c > 0 && r(s, 40) == lh && r(s, 50) == ln) ||
   (c > 1 && r(s, 41) == lh && r(s, 51) == ln) ||
   (c > 2 && r(s, 42) == lh && r(s, 52) == ln) ||
   (c > 3 && r(s, 43) == lh && r(s, 53) == ln)) ? 1 : 0;

fn is_dup_b(s:ints, c:int, lh:int, ln:int) -> int =
  ((c > 4 && r(s, 44) == lh && r(s, 54) == ln) ||
   (c > 5 && r(s, 45) == lh && r(s, 55) == ln) ||
   (c > 6 && r(s, 46) == lh && r(s, 56) == ln) ||
   (c > 7 && r(s, 47) == lh && r(s, 57) == ln)) ? 1 : 0;

fn store_pair(s:ints, idx:int, en:int, c:int, lh:int, ln:int) -> ints =
  let oh = r(s, 40 + idx) in
  let ol = r(s, 50 + idx) in
  let hit = (en == 1 && c == idx) ? 1 : 0 in
  let nh = (hit == 1) ? lh : oh in
  let nl = (hit == 1) ? ln : ol in
  let s1 = w(s, 40 + idx, nh) in
  w(s1, 50 + idx, nl);

fn store_loc_a(s:ints, en:int, c:int, lh:int, ln:int) -> ints =
  let s1 = store_pair(s, 0, en, c, lh, ln) in
  let s2 = store_pair(s1, 1, en, c, lh, ln) in
  let s3 = store_pair(s2, 2, en, c, lh, ln) in
  store_pair(s3, 3, en, c, lh, ln);

fn store_loc_b(s:ints, en:int, c:int, lh:int, ln:int) -> ints =
  let s1 = store_pair(s, 4, en, c, lh, ln) in
  let s2 = store_pair(s1, 5, en, c, lh, ln) in
  let s3 = store_pair(s2, 6, en, c, lh, ln) in
  store_pair(s3, 7, en, c, lh, ln);

fn store_loc_all(s:ints, en:int, lh:int, ln:int) -> ints =
  let c = r(s, 18) in
  let s1 = store_loc_a(s, en, c, lh, ln) in
  let s2 = store_loc_b(s1, en, c, lh, ln) in
  let nc = (en == 1 && c < 8) ? (c + 1) : c in
  let s3 = w(s2, 18, nc) in
  let ev = (en == 1 && c >= 8) ? 7 : r(s3, 0) in
  w(s3, 0, ev);

fn reset_line(s:ints) -> ints =
  let a = w(s, 1, 0) in
  let b = w(a, 2, 0) in
  let c = w(b, 3, 0) in
  let d = w(c, 4, 0) in
  let e = w(d, 5, 0) in
  let f = w(e, 6, 0) in
  w(f, 7, 0);

fn commit_locale(s:ints) -> ints =
  let sub = r(s, 4) in
  let slen = r(s, 5) in
  let pd = r(s, 7) in
  let ok_sub = loc_sub_valid(sub, slen, pd) in
  let lh = r(s, 2) in
  let ln = r(s, 3) in
  let c = r(s, 18) in
  let dup = (is_dup_a(s, c, lh, ln) == 1 || is_dup_b(s, c, lh, ln) == 1) ? 1 : 0 in
  let err0 = r(s, 0) in
  let ne = (err0 != 0) ? err0 : (ok_sub == 0) ? 2 : (dup == 1) ? 6 : 0 in
  let s1 = w(s, 0, ne) in
  let en = (ne == 0) ? 1 : 0 in
  let s2 = store_loc_all(s1, en, lh, ln) in
  let nph = (ne == 0) ? 2 : r(s2, 1) in
  let s3 = w(s2, 1, nph) in
  let s4 = w(s3, 2, 0) in
  w(s4, 3, 0);

fn commit_charset_en(s:ints, en:int) -> ints =
  let ch = r(s, 2) in
  let cn = r(s, 3) in
  let ok = is_charset(ch, cn) in
  let e0 = r(s, 0) in
  let ne = (en == 1 && e0 == 0 && ok == 0) ? 4 : e0 in
  let ph0 = r(s, 1) in
  let nph = (en == 1) ? 4 : ph0 in
  let s1 = w(s, 0, ne) in
  w(s1, 1, nph);

fn handle_eol(s:ints) -> ints =
  let ph = r(s, 1) in
  let e0 = r(s, 0) in
  let ne_miss = (e0 == 0 && (ph == 1 || ph == 2)) ? 3 : e0 in
  let s1 = w(s, 0, ne_miss) in
  let do_cs = (ph == 3) ? 1 : 0 in
  let s2 = commit_charset_en(s1, do_cs) in
  reset_line(s2);

fn loc_delim_target(b:int, sub:int) -> int =
  (b == 95 && sub == 0) ? 1 :
  (b == 46 && (sub == 0 || sub == 1)) ? 2 :
  (b == 64 && (sub == 0 || sub == 1 || sub == 2)) ? 3 :
  0;

fn loc_reg_ok(sub:int, slen:int, b:int) -> int =
  (sub == 0) ? ((is_lower(b) == 1 && slen < 3) ? 1 : 0) :
  (sub == 1) ? ((is_upper(b) == 1 && slen < 2) ? 1 : 0) :
  (sub == 2) ? (((is_alnum(b) == 1 || (b == 45 && slen > 0)) && slen < 16) ? 1 : 0) :
  (((is_alnum(b) == 1 || b == 95) && slen < 16) ? 1 : 0);

fn loc_char_step(s:ints, b:int) -> ints =
  let sub = r(s, 4) in
  let slen = r(s, 5) in
  let pd = r(s, 7) in
  let lh = r(s, 2) in
  let ln = r(s, 3) in
  let d = loc_delim_target(b, sub) in
  let is_d = (d > 0) ? 1 : 0 in
  let ok_d = (is_d == 1 && loc_sub_valid(sub, slen, pd) == 1) ? 1 : 0 in
  let ok_r = (is_d == 0 && loc_reg_ok(sub, slen, b) == 1) ? 1 : 0 in
  let ok = (ok_d == 1 || ok_r == 1) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 2 : 0 in
  let nsub = (ok_d == 1) ? d : sub in
  let nslen = (ok_d == 1) ? 0 : (ok_r == 1) ? (slen + 1) : slen in
  let npd = (ok_d == 1) ? 0 : (sub == 2 && b == 45) ? 1 : 0 in
  let nh = (ok == 1) ? hstep(lh, b) : lh in
  let nn = (ok == 1) ? (ln + 1) : ln in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 4, nsub) in
  let s3 = w(s2, 5, nslen) in
  let s4 = w(s3, 7, npd) in
  let s5 = w(s4, 2, nh) in
  w(s5, 3, nn);

fn cs_char_step(s:ints, b:int) -> ints =
  let ch = r(s, 2) in
  let cn = r(s, 3) in
  let ok = (is_cs_char(b) == 1 && cn < 16) ? 1 : 0 in
  let e0 = r(s, 0) in
  let ne = (e0 != 0) ? e0 : (ok == 0) ? 4 : 0 in
  let nh = (ok == 1) ? hstep(ch, b) : ch in
  let nn = (ok == 1) ? (cn + 1) : cn in
  let s1 = w(s, 0, ne) in
  let s2 = w(s1, 2, nh) in
  w(s2, 3, nn);

fn start_loc(s:ints, b:int) -> ints =
  let s1 = w(s, 1, 1) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 0) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  let s6 = w(s5, 7, 0) in
  loc_char_step(s6, b);

fn start_cs(s:ints, b:int) -> ints =
  let s1 = w(s, 1, 3) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 0) in
  cs_char_step(s3, b);

fn feed_ph0(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? s :
  (b == 35) ? w(s, 1, 5) :
  start_loc(s, b);

fn feed_ph1(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? commit_locale(s) :
  loc_char_step(s, b);

fn feed_ph2(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? s :
  start_cs(s, b);

fn feed_ph3(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? commit_charset_en(s, 1) :
  cs_char_step(s, b);

fn feed_ph4(s:ints, b:int) -> ints =
  (is_ws(b) == 1) ? s : set_e(s, 5);

fn feed_byte_body(s:ints, b:int) -> ints =
  let ph = r(s, 1) in
  (ph == 5) ? s :
  (ph == 0) ? feed_ph0(s, b) :
  (ph == 1) ? feed_ph1(s, b) :
  (ph == 2) ? feed_ph2(s, b) :
  (ph == 3) ? feed_ph3(s, b) :
  feed_ph4(s, b);

fn feed_byte(s:ints, b:int) -> ints =
  let err = r(s, 0) in
  let cr = r(s, 6) in
  (err != 0) ? s :
  (is_bad_ctrl(b) == 1) ? set_e(s, 1) :
  (cr == 1 && b != 10) ? set_e(s, 8) :
  (b == 13) ? w(s, 6, 1) :
  (b == 10) ? handle_eol(s) :
  feed_byte_body(s, b);

fn clear_state_step(s:ints, i:int) -> ints = w(s, i, 0);

fn validate_step(s:ints, i:int) -> ints =
  let b = r(s, 1000 + i) in
  feed_byte(s, b);

fn validate_doc(s:ints, doc_len:int) -> ints =
  let s0 = iterate(clear_state_step, 60, s) in
  let s1 = iterate(validate_step, doc_len, s0) in
  let cr_eof = (r(s1, 0) == 0 && r(s1, 6) == 1) ? 8 : r(s1, 0) in
  let s2 = w(s1, 0, cr_eof) in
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
  let b0 = iterate(clr_buf, 160, s) in
  run_vec(b0, 0, 0, 1);

// vec 1: blank_ws_lf (want_ok=1)
fn vec_1(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 32) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 9) in
  let c4 = p(c3, 4, 32) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 10) in
  let c7 = p(c6, 7, 10) in
  run_vec(c7, 1, 8, 1);

// vec 2: comment_only (want_ok=1)
fn vec_2(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 35) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 108) in
  let c3 = p(c2, 3, 111) in
  let c4 = p(c3, 4, 99) in
  let c5 = p(c4, 5, 97) in
  let c6 = p(c5, 6, 108) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 46) in
  let c9 = p(c8, 9, 103) in
  let c10 = p(c9, 10, 101) in
  let c11 = p(c10, 11, 110) in
  let c12 = p(c11, 12, 10) in
  let c13 = p(c12, 13, 32) in
  let c14 = p(c13, 14, 32) in
  let c15 = p(c14, 15, 35) in
  let c16 = p(c15, 16, 32) in
  let c17 = p(c16, 17, 105) in
  let c18 = p(c17, 18, 110) in
  let c19 = p(c18, 19, 100) in
  let c20 = p(c19, 20, 101) in
  let c21 = p(c20, 21, 110) in
  let c22 = p(c21, 22, 116) in
  let c23 = p(c22, 23, 101) in
  let c24 = p(c23, 24, 100) in
  let c25 = p(c24, 25, 10) in
  run_vec(c25, 2, 26, 1);

// vec 3: en_us_utf8 (want_ok=1)
fn vec_3(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 3, 18, 1);

// vec 4: ru_ru_utf8_no_nl (want_ok=1)
fn vec_4(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 114) in
  let c1 = p(c0, 1, 117) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 82) in
  let c4 = p(c3, 4, 85) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  run_vec(c16, 4, 17, 1);

// vec 5: de_de_euro (want_ok=1)
fn vec_5(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 100) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 68) in
  let c4 = p(c3, 4, 69) in
  let c5 = p(c4, 5, 64) in
  let c6 = p(c5, 6, 101) in
  let c7 = p(c6, 7, 117) in
  let c8 = p(c7, 8, 114) in
  let c9 = p(c8, 9, 111) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 73) in
  let c12 = p(c11, 12, 83) in
  let c13 = p(c12, 13, 79) in
  let c14 = p(c13, 14, 45) in
  let c15 = p(c14, 15, 56) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 53) in
  let c18 = p(c17, 18, 57) in
  let c19 = p(c18, 19, 45) in
  let c20 = p(c19, 20, 49) in
  let c21 = p(c20, 21, 53) in
  let c22 = p(c21, 22, 10) in
  run_vec(c22, 5, 23, 1);

// vec 6: en_gb_iso8859_1 (want_ok=1)
fn vec_6(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 71) in
  let c4 = p(c3, 4, 66) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 73) in
  let c7 = p(c6, 7, 83) in
  let c8 = p(c7, 8, 79) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 56) in
  let c12 = p(c11, 12, 53) in
  let c13 = p(c12, 13, 57) in
  let c14 = p(c13, 14, 45) in
  let c15 = p(c14, 15, 49) in
  let c16 = p(c15, 16, 10) in
  run_vec(c16, 6, 17, 1);

// vec 7: ru_ru_koi8r (want_ok=1)
fn vec_7(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 114) in
  let c1 = p(c0, 1, 117) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 82) in
  let c4 = p(c3, 4, 85) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 75) in
  let c7 = p(c6, 7, 79) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 56) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 82) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 75) in
  let c14 = p(c13, 14, 79) in
  let c15 = p(c14, 15, 73) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 45) in
  let c18 = p(c17, 18, 82) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 7, 20, 1);

// vec 8: uk_ua_koi8u (want_ok=1)
fn vec_8(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 117) in
  let c1 = p(c0, 1, 107) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 65) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 75) in
  let c7 = p(c6, 7, 79) in
  let c8 = p(c7, 8, 73) in
  let c9 = p(c8, 9, 56) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 75) in
  let c14 = p(c13, 14, 79) in
  let c15 = p(c14, 15, 73) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 45) in
  let c18 = p(c17, 18, 85) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 8, 20, 1);

// vec 9: bg_bg_cp1251 (want_ok=1)
fn vec_9(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 98) in
  let c1 = p(c0, 1, 103) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 66) in
  let c4 = p(c3, 4, 71) in
  let c5 = p(c4, 5, 32) in
  let c6 = p(c5, 6, 67) in
  let c7 = p(c6, 7, 80) in
  let c8 = p(c7, 8, 49) in
  let c9 = p(c8, 9, 50) in
  let c10 = p(c9, 10, 53) in
  let c11 = p(c10, 11, 49) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 9, 13, 1);

// vec 10: ja_jp_eucjp (want_ok=1)
fn vec_10(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 106) in
  let c1 = p(c0, 1, 97) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 74) in
  let c4 = p(c3, 4, 80) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 69) in
  let c7 = p(c6, 7, 85) in
  let c8 = p(c7, 8, 67) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 74) in
  let c11 = p(c10, 11, 80) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 69) in
  let c14 = p(c13, 14, 85) in
  let c15 = p(c14, 15, 67) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 74) in
  let c18 = p(c17, 18, 80) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 10, 20, 1);

// vec 11: ko_kr_euckr (want_ok=1)
fn vec_11(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 107) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 75) in
  let c4 = p(c3, 4, 82) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 69) in
  let c7 = p(c6, 7, 85) in
  let c8 = p(c7, 8, 67) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 75) in
  let c11 = p(c10, 11, 82) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 69) in
  let c14 = p(c13, 14, 85) in
  let c15 = p(c14, 15, 67) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 75) in
  let c18 = p(c17, 18, 82) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 11, 20, 1);

// vec 12: zh_cn_gb2312 (want_ok=1)
fn vec_12(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 122) in
  let c1 = p(c0, 1, 104) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 67) in
  let c4 = p(c3, 4, 78) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 71) in
  let c7 = p(c6, 7, 66) in
  let c8 = p(c7, 8, 50) in
  let c9 = p(c8, 9, 51) in
  let c10 = p(c9, 10, 49) in
  let c11 = p(c10, 11, 50) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 71) in
  let c14 = p(c13, 14, 66) in
  let c15 = p(c14, 15, 50) in
  let c16 = p(c15, 16, 51) in
  let c17 = p(c16, 17, 49) in
  let c18 = p(c17, 18, 50) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 12, 20, 1);

// vec 13: zh_cn_gb18030 (want_ok=1)
fn vec_13(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 122) in
  let c1 = p(c0, 1, 104) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 67) in
  let c4 = p(c3, 4, 78) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 71) in
  let c7 = p(c6, 7, 66) in
  let c8 = p(c7, 8, 49) in
  let c9 = p(c8, 9, 56) in
  let c10 = p(c9, 10, 48) in
  let c11 = p(c10, 11, 51) in
  let c12 = p(c11, 12, 48) in
  let c13 = p(c12, 13, 32) in
  let c14 = p(c13, 14, 71) in
  let c15 = p(c14, 15, 66) in
  let c16 = p(c15, 16, 49) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 48) in
  let c19 = p(c18, 19, 51) in
  let c20 = p(c19, 20, 48) in
  let c21 = p(c20, 21, 10) in
  run_vec(c21, 13, 22, 1);

// vec 14: zh_tw_big5 (want_ok=1)
fn vec_14(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 122) in
  let c1 = p(c0, 1, 104) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 84) in
  let c4 = p(c3, 4, 87) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 66) in
  let c7 = p(c6, 7, 73) in
  let c8 = p(c7, 8, 71) in
  let c9 = p(c8, 9, 53) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 66) in
  let c12 = p(c11, 12, 73) in
  let c13 = p(c12, 13, 71) in
  let c14 = p(c13, 14, 53) in
  let c15 = p(c14, 15, 10) in
  run_vec(c15, 14, 16, 1);

// vec 15: crlf_multi (want_ok=1)
fn vec_15(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 35) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 104) in
  let c3 = p(c2, 3, 100) in
  let c4 = p(c3, 4, 114) in
  let c5 = p(c4, 5, 13) in
  let c6 = p(c5, 6, 10) in
  let c7 = p(c6, 7, 101) in
  let c8 = p(c7, 8, 110) in
  let c9 = p(c8, 9, 95) in
  let c10 = p(c9, 10, 85) in
  let c11 = p(c10, 11, 83) in
  let c12 = p(c11, 12, 46) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 32) in
  let c19 = p(c18, 19, 85) in
  let c20 = p(c19, 20, 84) in
  let c21 = p(c20, 21, 70) in
  let c22 = p(c21, 22, 45) in
  let c23 = p(c22, 23, 56) in
  let c24 = p(c23, 24, 13) in
  let c25 = p(c24, 25, 10) in
  let c26 = p(c25, 26, 114) in
  let c27 = p(c26, 27, 117) in
  let c28 = p(c27, 28, 95) in
  let c29 = p(c28, 29, 82) in
  let c30 = p(c29, 30, 85) in
  let c31 = p(c30, 31, 46) in
  let c32 = p(c31, 32, 85) in
  let c33 = p(c32, 33, 84) in
  let c34 = p(c33, 34, 70) in
  let c35 = p(c34, 35, 45) in
  let c36 = p(c35, 36, 56) in
  let c37 = p(c36, 37, 32) in
  let c38 = p(c37, 38, 85) in
  let c39 = p(c38, 39, 84) in
  let c40 = p(c39, 40, 70) in
  let c41 = p(c40, 41, 45) in
  let c42 = p(c41, 42, 56) in
  let c43 = p(c42, 43, 13) in
  let c44 = p(c43, 44, 10) in
  run_vec(c44, 15, 45, 1);

// vec 16: lang3_gez_er (want_ok=1)
fn vec_16(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 103) in
  let c1 = p(c0, 1, 101) in
  let c2 = p(c1, 2, 122) in
  let c3 = p(c2, 3, 95) in
  let c4 = p(c3, 4, 69) in
  let c5 = p(c4, 5, 82) in
  let c6 = p(c5, 6, 46) in
  let c7 = p(c6, 7, 85) in
  let c8 = p(c7, 8, 84) in
  let c9 = p(c8, 9, 70) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 56) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 16, 19, 1);

// vec 17: lang_only_eo (want_ok=1)
fn vec_17(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 111) in
  let c2 = p(c1, 2, 32) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 84) in
  let c5 = p(c4, 5, 70) in
  let c6 = p(c5, 6, 45) in
  let c7 = p(c6, 7, 56) in
  let c8 = p(c7, 8, 10) in
  run_vec(c8, 17, 9, 1);

// vec 18: sr_rs_latin (want_ok=1)
fn vec_18(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 115) in
  let c1 = p(c0, 1, 114) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 82) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 64) in
  let c12 = p(c11, 12, 108) in
  let c13 = p(c12, 13, 97) in
  let c14 = p(c13, 14, 116) in
  let c15 = p(c14, 15, 105) in
  let c16 = p(c15, 16, 110) in
  let c17 = p(c16, 17, 32) in
  let c18 = p(c17, 18, 85) in
  let c19 = p(c18, 19, 84) in
  let c20 = p(c19, 20, 70) in
  let c21 = p(c20, 21, 45) in
  let c22 = p(c21, 22, 56) in
  let c23 = p(c22, 23, 10) in
  run_vec(c23, 18, 24, 1);

// vec 19: leading_trailing_ws (want_ok=1)
fn vec_19(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 32) in
  let c1 = p(c0, 1, 32) in
  let c2 = p(c1, 2, 101) in
  let c3 = p(c2, 3, 110) in
  let c4 = p(c3, 4, 95) in
  let c5 = p(c4, 5, 85) in
  let c6 = p(c5, 6, 83) in
  let c7 = p(c6, 7, 46) in
  let c8 = p(c7, 8, 85) in
  let c9 = p(c8, 9, 84) in
  let c10 = p(c9, 10, 70) in
  let c11 = p(c10, 11, 45) in
  let c12 = p(c11, 12, 56) in
  let c13 = p(c12, 13, 9) in
  let c14 = p(c13, 14, 9) in
  let c15 = p(c14, 15, 85) in
  let c16 = p(c15, 16, 84) in
  let c17 = p(c16, 17, 70) in
  let c18 = p(c17, 18, 45) in
  let c19 = p(c18, 19, 56) in
  let c20 = p(c19, 20, 32) in
  let c21 = p(c20, 21, 32) in
  let c22 = p(c21, 22, 10) in
  let c23 = p(c22, 23, 32) in
  let c24 = p(c23, 24, 32) in
  let c25 = p(c24, 25, 35) in
  let c26 = p(c25, 26, 32) in
  let c27 = p(c26, 27, 116) in
  let c28 = p(c27, 28, 97) in
  let c29 = p(c28, 29, 105) in
  let c30 = p(c29, 30, 108) in
  let c31 = p(c30, 31, 10) in
  run_vec(c31, 19, 32, 1);

// vec 20: missing_charset (want_ok=0)
fn vec_20(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 10) in
  run_vec(c11, 20, 12, 0);

// vec 21: missing_charset_ws (want_ok=0)
fn vec_21(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 32) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 21, 15, 0);

// vec 22: bad_charset (want_ok=0)
fn vec_22(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 78) in
  let c14 = p(c13, 14, 75) in
  let c15 = p(c14, 15, 78) in
  let c16 = p(c15, 16, 79) in
  let c17 = p(c16, 17, 87) in
  let c18 = p(c17, 18, 78) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 22, 20, 0);

// vec 23: lowercase_charset (want_ok=0)
fn vec_23(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 117) in
  let c13 = p(c12, 13, 116) in
  let c14 = p(c13, 14, 102) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 23, 18, 0);

// vec 24: extra_token (want_ok=0)
fn vec_24(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 32) in
  let c18 = p(c17, 18, 101) in
  let c19 = p(c18, 19, 120) in
  let c20 = p(c19, 20, 116) in
  let c21 = p(c20, 21, 114) in
  let c22 = p(c21, 22, 97) in
  let c23 = p(c22, 23, 10) in
  run_vec(c23, 24, 24, 0);

// vec 25: inline_comment (want_ok=0)
fn vec_25(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 32) in
  let c18 = p(c17, 18, 35) in
  let c19 = p(c18, 19, 32) in
  let c20 = p(c19, 20, 99) in
  let c21 = p(c20, 21, 109) in
  let c22 = p(c21, 22, 116) in
  let c23 = p(c22, 23, 10) in
  run_vec(c23, 25, 24, 0);

// vec 26: dup_locale (want_ok=0)
fn vec_26(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 10) in
  let c18 = p(c17, 18, 101) in
  let c19 = p(c18, 19, 110) in
  let c20 = p(c19, 20, 95) in
  let c21 = p(c20, 21, 85) in
  let c22 = p(c21, 22, 83) in
  let c23 = p(c22, 23, 46) in
  let c24 = p(c23, 24, 85) in
  let c25 = p(c24, 25, 84) in
  let c26 = p(c25, 26, 70) in
  let c27 = p(c26, 27, 45) in
  let c28 = p(c27, 28, 56) in
  let c29 = p(c28, 29, 32) in
  let c30 = p(c29, 30, 85) in
  let c31 = p(c30, 31, 84) in
  let c32 = p(c31, 32, 70) in
  let c33 = p(c32, 33, 45) in
  let c34 = p(c33, 34, 56) in
  let c35 = p(c34, 35, 10) in
  run_vec(c35, 26, 36, 0);

// vec 27: dup_locale_diff_cs (want_ok=0)
fn vec_27(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 10) in
  let c18 = p(c17, 18, 101) in
  let c19 = p(c18, 19, 110) in
  let c20 = p(c19, 20, 95) in
  let c21 = p(c20, 21, 85) in
  let c22 = p(c21, 22, 83) in
  let c23 = p(c22, 23, 46) in
  let c24 = p(c23, 24, 85) in
  let c25 = p(c24, 25, 84) in
  let c26 = p(c25, 26, 70) in
  let c27 = p(c26, 27, 45) in
  let c28 = p(c27, 28, 56) in
  let c29 = p(c28, 29, 32) in
  let c30 = p(c29, 30, 73) in
  let c31 = p(c30, 31, 83) in
  let c32 = p(c31, 32, 79) in
  let c33 = p(c32, 33, 45) in
  let c34 = p(c33, 34, 56) in
  let c35 = p(c34, 35, 56) in
  let c36 = p(c35, 36, 53) in
  let c37 = p(c36, 37, 57) in
  let c38 = p(c37, 38, 45) in
  let c39 = p(c38, 39, 49) in
  let c40 = p(c39, 40, 10) in
  run_vec(c40, 27, 41, 0);

// vec 28: lang_too_short (want_ok=0)
fn vec_28(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 95) in
  let c2 = p(c1, 2, 85) in
  let c3 = p(c2, 3, 83) in
  let c4 = p(c3, 4, 46) in
  let c5 = p(c4, 5, 85) in
  let c6 = p(c5, 6, 84) in
  let c7 = p(c6, 7, 70) in
  let c8 = p(c7, 8, 45) in
  let c9 = p(c8, 9, 56) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 70) in
  let c14 = p(c13, 14, 45) in
  let c15 = p(c14, 15, 56) in
  let c16 = p(c15, 16, 10) in
  run_vec(c16, 28, 17, 0);

// vec 29: lang_too_long (want_ok=0)
fn vec_29(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 103) in
  let c3 = p(c2, 3, 108) in
  let c4 = p(c3, 4, 95) in
  let c5 = p(c4, 5, 85) in
  let c6 = p(c5, 6, 83) in
  let c7 = p(c6, 7, 46) in
  let c8 = p(c7, 8, 85) in
  let c9 = p(c8, 9, 84) in
  let c10 = p(c9, 10, 70) in
  let c11 = p(c10, 11, 45) in
  let c12 = p(c11, 12, 56) in
  let c13 = p(c12, 13, 32) in
  let c14 = p(c13, 14, 85) in
  let c15 = p(c14, 15, 84) in
  let c16 = p(c15, 16, 70) in
  let c17 = p(c16, 17, 45) in
  let c18 = p(c17, 18, 56) in
  let c19 = p(c18, 19, 10) in
  run_vec(c19, 29, 20, 0);

// vec 30: lang_upper (want_ok=0)
fn vec_30(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 69) in
  let c1 = p(c0, 1, 78) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 30, 18, 0);

// vec 31: terr_lower (want_ok=0)
fn vec_31(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 117) in
  let c4 = p(c3, 4, 115) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 10) in
  run_vec(c17, 31, 18, 0);

// vec 32: terr_too_short (want_ok=0)
fn vec_32(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 46) in
  let c5 = p(c4, 5, 85) in
  let c6 = p(c5, 6, 84) in
  let c7 = p(c6, 7, 70) in
  let c8 = p(c7, 8, 45) in
  let c9 = p(c8, 9, 56) in
  let c10 = p(c9, 10, 32) in
  let c11 = p(c10, 11, 85) in
  let c12 = p(c11, 12, 84) in
  let c13 = p(c12, 13, 70) in
  let c14 = p(c13, 14, 45) in
  let c15 = p(c14, 15, 56) in
  let c16 = p(c15, 16, 10) in
  run_vec(c16, 32, 17, 0);

// vec 33: terr_too_long (want_ok=0)
fn vec_33(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 65) in
  let c6 = p(c5, 6, 46) in
  let c7 = p(c6, 7, 85) in
  let c8 = p(c7, 8, 84) in
  let c9 = p(c8, 9, 70) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 56) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 33, 19, 0);

// vec 34: codeset_empty (want_ok=0)
fn vec_34(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 32) in
  let c7 = p(c6, 7, 85) in
  let c8 = p(c7, 8, 84) in
  let c9 = p(c8, 9, 70) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 56) in
  let c12 = p(c11, 12, 10) in
  run_vec(c12, 34, 13, 0);

// vec 35: codeset_lead_dash (want_ok=0)
fn vec_35(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 45) in
  let c7 = p(c6, 7, 85) in
  let c8 = p(c7, 8, 84) in
  let c9 = p(c8, 9, 70) in
  let c10 = p(c9, 10, 45) in
  let c11 = p(c10, 11, 56) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 35, 19, 0);

// vec 36: codeset_trail_dash (want_ok=0)
fn vec_36(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 45) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 36, 19, 0);

// vec 37: mod_empty (want_ok=0)
fn vec_37(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 64) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 37, 19, 0);

// vec 38: mod_bad_char (want_ok=0)
fn vec_38(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 64) in
  let c12 = p(c11, 12, 101) in
  let c13 = p(c12, 13, 117) in
  let c14 = p(c13, 14, 45) in
  let c15 = p(c14, 15, 114) in
  let c16 = p(c15, 16, 111) in
  let c17 = p(c16, 17, 32) in
  let c18 = p(c17, 18, 85) in
  let c19 = p(c18, 19, 84) in
  let c20 = p(c19, 20, 70) in
  let c21 = p(c20, 21, 45) in
  let c22 = p(c21, 22, 56) in
  let c23 = p(c22, 23, 10) in
  run_vec(c23, 38, 24, 0);

// vec 39: dup_underscore (want_ok=0)
fn vec_39(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 95) in
  let c6 = p(c5, 6, 71) in
  let c7 = p(c6, 7, 66) in
  let c8 = p(c7, 8, 32) in
  let c9 = p(c8, 9, 85) in
  let c10 = p(c9, 10, 84) in
  let c11 = p(c10, 11, 70) in
  let c12 = p(c11, 12, 45) in
  let c13 = p(c12, 13, 56) in
  let c14 = p(c13, 14, 10) in
  run_vec(c14, 39, 15, 0);

// vec 40: bare_cr_mid (want_ok=0)
fn vec_40(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 13) in
  let c18 = p(c17, 18, 114) in
  let c19 = p(c18, 19, 117) in
  let c20 = p(c19, 20, 95) in
  let c21 = p(c20, 21, 82) in
  let c22 = p(c21, 22, 85) in
  let c23 = p(c22, 23, 46) in
  let c24 = p(c23, 24, 85) in
  let c25 = p(c24, 25, 84) in
  let c26 = p(c25, 26, 70) in
  let c27 = p(c26, 27, 45) in
  let c28 = p(c27, 28, 56) in
  let c29 = p(c28, 29, 32) in
  let c30 = p(c29, 30, 85) in
  let c31 = p(c30, 31, 84) in
  let c32 = p(c31, 32, 70) in
  let c33 = p(c32, 33, 45) in
  let c34 = p(c33, 34, 56) in
  let c35 = p(c34, 35, 10) in
  run_vec(c35, 40, 36, 0);

// vec 41: bare_cr_eof (want_ok=0)
fn vec_41(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 13) in
  run_vec(c17, 41, 18, 0);

// vec 42: nul_byte (want_ok=0)
fn vec_42(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 32) in
  let c12 = p(c11, 12, 85) in
  let c13 = p(c12, 13, 84) in
  let c14 = p(c13, 14, 70) in
  let c15 = p(c14, 15, 45) in
  let c16 = p(c15, 16, 56) in
  let c17 = p(c16, 17, 0) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 42, 19, 0);

// vec 43: del_byte (want_ok=0)
fn vec_43(s:ints) -> ints =
  let b0 = iterate(clr_buf, 160, s) in
  let c0 = p(b0, 0, 101) in
  let c1 = p(c0, 1, 110) in
  let c2 = p(c1, 2, 95) in
  let c3 = p(c2, 3, 85) in
  let c4 = p(c3, 4, 83) in
  let c5 = p(c4, 5, 46) in
  let c6 = p(c5, 6, 85) in
  let c7 = p(c6, 7, 84) in
  let c8 = p(c7, 8, 70) in
  let c9 = p(c8, 9, 45) in
  let c10 = p(c9, 10, 56) in
  let c11 = p(c10, 11, 127) in
  let c12 = p(c11, 12, 32) in
  let c13 = p(c12, 13, 85) in
  let c14 = p(c13, 14, 84) in
  let c15 = p(c14, 15, 70) in
  let c16 = p(c15, 16, 45) in
  let c17 = p(c16, 17, 56) in
  let c18 = p(c17, 18, 10) in
  run_vec(c18, 43, 19, 0);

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
  let u6 = w(u5, 16006, 1279739214) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);

