// Pure-GS zero-libc strict CloneCD (.ccd) text disc descriptor & TOC entry
// parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero eager ints_set inside ternaries, zero signed i32 bit-31 shifts,
// zero reserved words, zero external imports.
//
// Input buffer: s[0..1023] (length at s[7900])
// Line table:   s[6999]=line_count, s[7000+2*k]=start, s[7001+2*k]=end (max 128 lines)
// Scratch:      s[7899..7929]
// Summary:      s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1128481841) ("CCD1")
// Per-case ok:  s[7944..7987] (1=PASS, 0=FAIL)
// Per-case err: s[7988..8031] (got error code)

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

// Conditional write without eager ints_set inside a ternary
fn cw(s:ints, cond:int, o:int, v:int) -> ints =
  let old = r(s, o) in
  w(s, o, (cond == 1) ? v : old);

fn c_set_err(s:ints, cond:int, code:int) -> ints =
  let cur = r(s, 7899) in
  w(s, 7899, (cur == 0 && cond == 1) ? code : cur);

fn is_valid_byte(b:int) -> int =
  (b == 10 || b == 13 || (b >= 32 && b <= 126)) ? 1 : 0;

fn check_byte_step(s:ints, i:int) -> ints =
  let len = r(s, 7900) in
  let b = r(s, i) in
  let bad = (i < len && is_valid_byte(b) == 0) ? 1 : 0 in
  c_set_err(s, bad, 2);

fn split_line_step(s:ints, i:int) -> ints =
  let len = r(s, 7900) in
  let lc = r(s, 6999) in
  let ls = r(s, 7912) in
  let b = r(s, i) in
  let is_lf = (i < len && b == 10) ? 1 : 0 in
  let is_last = (i == len && len > 0 && ls < len) ? 1 : 0 in
  let emit = ((is_lf == 1 || is_last == 1) && lc < 128) ? 1 : 0 in
  let prev = (i > ls) ? r(s, i - 1) : 0 in
  let stripped_end = (prev == 13) ? (i - 1) : i in
  let s1 = cw(s, emit, 7000 + lc * 2, ls) in
  let s2 = cw(s1, emit, 7001 + lc * 2, stripped_end) in
  let s3 = cw(s2, emit, 6999, lc + 1) in
  cw(s3, is_lf, 7912, i + 1);

fn match_char(s:ints, pos:int, end:int, ch:int) -> int =
  (pos < end && r(s, pos) == ch) ? 1 : 0;

fn eq_clonecd(s:ints, p:int, e:int) -> int =
  ((e - p) == 9 &&
   r(s, p) == 91 && r(s, p + 1) == 67 && r(s, p + 2) == 108 &&
   r(s, p + 3) == 111 && r(s, p + 4) == 110 && r(s, p + 5) == 101 &&
   r(s, p + 6) == 67 && r(s, p + 7) == 68 && r(s, p + 8) == 93) ? 1 : 0;

fn eq_disc(s:ints, p:int, e:int) -> int =
  ((e - p) == 6 &&
   r(s, p) == 91 && r(s, p + 1) == 68 && r(s, p + 2) == 105 &&
   r(s, p + 3) == 115 && r(s, p + 4) == 99 && r(s, p + 5) == 93) ? 1 : 0;

fn eq_session1(s:ints, p:int, e:int) -> int =
  ((e - p) == 11 &&
   r(s, p) == 91 && r(s, p + 1) == 83 && r(s, p + 2) == 101 &&
   r(s, p + 3) == 115 && r(s, p + 4) == 115 && r(s, p + 5) == 105 &&
   r(s, p + 6) == 111 && r(s, p + 7) == 110 && r(s, p + 8) == 32 &&
   r(s, p + 9) == 49 && r(s, p + 10) == 93) ? 1 : 0;

fn is_entry_prefix(s:ints, p:int, e:int) -> int =
  ((e - p) >= 9 &&
   r(s, p) == 91 && r(s, p + 1) == 69 && r(s, p + 2) == 110 &&
   r(s, p + 3) == 116 && r(s, p + 4) == 114 && r(s, p + 5) == 121 &&
   r(s, p + 6) == 32 && r(s, e - 1) == 93) ? 1 : 0;

fn eq_version(s:ints, p:int, e:int) -> int =
  ((e - p) == 7 &&
   r(s, p) == 86 && r(s, p + 1) == 101 && r(s, p + 2) == 114 &&
   r(s, p + 3) == 115 && r(s, p + 4) == 105 && r(s, p + 5) == 111 && r(s, p + 6) == 110) ? 1 : 0;

fn eq_tocentries(s:ints, p:int, e:int) -> int =
  ((e - p) == 10 &&
   r(s, p) == 84 && r(s, p + 1) == 111 && r(s, p + 2) == 99 &&
   r(s, p + 3) == 69 && r(s, p + 4) == 110 && r(s, p + 5) == 116 &&
   r(s, p + 6) == 114 && r(s, p + 7) == 105 && r(s, p + 8) == 101 && r(s, p + 9) == 115) ? 1 : 0;

fn eq_sessions(s:ints, p:int, e:int) -> int =
  ((e - p) == 8 &&
   r(s, p) == 83 && r(s, p + 1) == 101 && r(s, p + 2) == 115 &&
   r(s, p + 3) == 115 && r(s, p + 4) == 105 && r(s, p + 5) == 111 &&
   r(s, p + 6) == 110 && r(s, p + 7) == 115) ? 1 : 0;

fn eq_scrambled(s:ints, p:int, e:int) -> int =
  ((e - p) == 19 &&
   r(s, p) == 68 && r(s, p + 1) == 97 && r(s, p + 2) == 116 && r(s, p + 3) == 97 &&
   r(s, p + 4) == 84 && r(s, p + 5) == 114 && r(s, p + 6) == 97 && r(s, p + 7) == 99 &&
   r(s, p + 8) == 107 && r(s, p + 9) == 115 && r(s, p + 10) == 83 && r(s, p + 11) == 99 &&
   r(s, p + 12) == 114 && r(s, p + 13) == 97 && r(s, p + 14) == 109 && r(s, p + 15) == 98 &&
   r(s, p + 16) == 108 && r(s, p + 17) == 101 && r(s, p + 18) == 100) ? 1 : 0;

fn eq_session_key(s:ints, p:int, e:int) -> int =
  ((e - p) == 7 &&
   r(s, p) == 83 && r(s, p + 1) == 101 && r(s, p + 2) == 115 &&
   r(s, p + 3) == 115 && r(s, p + 4) == 105 && r(s, p + 5) == 111 && r(s, p + 6) == 110) ? 1 : 0;

fn eq_point(s:ints, p:int, e:int) -> int =
  ((e - p) == 5 &&
   r(s, p) == 80 && r(s, p + 1) == 111 && r(s, p + 2) == 105 &&
   r(s, p + 3) == 110 && r(s, p + 4) == 116) ? 1 : 0;

fn eq_control(s:ints, p:int, e:int) -> int =
  ((e - p) == 7 &&
   r(s, p) == 67 && r(s, p + 1) == 111 && r(s, p + 2) == 110 &&
   r(s, p + 3) == 116 && r(s, p + 4) == 114 && r(s, p + 5) == 111 && r(s, p + 6) == 108) ? 1 : 0;

fn eq_adr(s:ints, p:int, e:int) -> int =
  ((e - p) == 3 &&
   r(s, p) == 65 && r(s, p + 1) == 68 && r(s, p + 2) == 82) ? 1 : 0;

fn eq_pmin(s:ints, p:int, e:int) -> int =
  ((e - p) == 4 &&
   r(s, p) == 80 && r(s, p + 1) == 77 && r(s, p + 2) == 105 && r(s, p + 3) == 110) ? 1 : 0;

fn eq_psec(s:ints, p:int, e:int) -> int =
  ((e - p) == 4 &&
   r(s, p) == 80 && r(s, p + 1) == 83 && r(s, p + 2) == 101 && r(s, p + 3) == 99) ? 1 : 0;

fn eq_pframe(s:ints, p:int, e:int) -> int =
  ((e - p) == 6 &&
   r(s, p) == 80 && r(s, p + 1) == 70 && r(s, p + 2) == 114 &&
   r(s, p + 3) == 97 && r(s, p + 4) == 109 && r(s, p + 5) == 101) ? 1 : 0;

fn is_dec_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;

fn hex_val(b:int) -> int =
  (b >= 48 && b <= 57) ? (b - 48) :
  (b >= 65 && b <= 70) ? (b - 55) :
  (b >= 97 && b <= 102) ? (b - 87) : -1;

fn parse_dec(s:ints, p:int, e:int) -> int =
  let n = e - p in
  let d0 = (n >= 1 && is_dec_digit(r(s, p)) == 1) ? (r(s, p) - 48) : -1 in
  let d1 = (n >= 2 && is_dec_digit(r(s, p + 1)) == 1) ? (r(s, p + 1) - 48) : -1 in
  let d2 = (n >= 3 && is_dec_digit(r(s, p + 2)) == 1) ? (r(s, p + 2) - 48) : -1 in
  let d3 = (n >= 4 && is_dec_digit(r(s, p + 3)) == 1) ? (r(s, p + 3) - 48) : -1 in
  (n == 1 && d0 >= 0) ? d0 :
  (n == 2 && d0 >= 0 && d1 >= 0) ? (d0 * 10 + d1) :
  (n == 3 && d0 >= 0 && d1 >= 0 && d2 >= 0) ? (d0 * 100 + d1 * 10 + d2) :
  (n == 4 && d0 >= 0 && d1 >= 0 && d2 >= 0 && d3 >= 0) ? (d0 * 1000 + d1 * 100 + d2 * 10 + d3) : -1;

fn parse_hex_or_dec(s:ints, p:int, e:int) -> int =
  let n = e - p in
  let is_hex = (n >= 3 && r(s, p) == 48 && (r(s, p + 1) == 120 || r(s, p + 1) == 88)) ? 1 : 0 in
  let h0 = (is_hex == 1) ? hex_val(r(s, p + 2)) : -1 in
  let h1 = (is_hex == 1 && n == 4) ? hex_val(r(s, p + 3)) : -1 in
  (is_hex == 1 && n == 3 && h0 >= 0) ? h0 :
  (is_hex == 1 && n == 4 && h0 >= 0 && h1 >= 0) ? (h0 * 16 + h1) :
  (is_hex == 1) ? -1 :
  parse_dec(s, p, e);

fn find_eq(s:ints, p:int, e:int) -> int =
  (match_char(s, p + 0, e, 61) == 1) ? (p + 0) :
  (match_char(s, p + 1, e, 61) == 1) ? (p + 1) :
  (match_char(s, p + 2, e, 61) == 1) ? (p + 2) :
  (match_char(s, p + 3, e, 61) == 1) ? (p + 3) :
  (match_char(s, p + 4, e, 61) == 1) ? (p + 4) :
  (match_char(s, p + 5, e, 61) == 1) ? (p + 5) :
  (match_char(s, p + 6, e, 61) == 1) ? (p + 6) :
  (match_char(s, p + 7, e, 61) == 1) ? (p + 7) :
  (match_char(s, p + 8, e, 61) == 1) ? (p + 8) :
  (match_char(s, p + 9, e, 61) == 1) ? (p + 9) :
  (match_char(s, p + 10, e, 61) == 1) ? (p + 10) :
  (match_char(s, p + 11, e, 61) == 1) ? (p + 11) :
  (match_char(s, p + 12, e, 61) == 1) ? (p + 12) :
  (match_char(s, p + 13, e, 61) == 1) ? (p + 13) :
  (match_char(s, p + 14, e, 61) == 1) ? (p + 14) :
  (match_char(s, p + 15, e, 61) == 1) ? (p + 15) :
  (match_char(s, p + 16, e, 61) == 1) ? (p + 16) :
  (match_char(s, p + 17, e, 61) == 1) ? (p + 17) :
  (match_char(s, p + 18, e, 61) == 1) ? (p + 18) :
  (match_char(s, p + 19, e, 61) == 1) ? (p + 19) :
  (match_char(s, p + 20, e, 61) == 1) ? (p + 20) :
  (match_char(s, p + 21, e, 61) == 1) ? (p + 21) :
  (match_char(s, p + 22, e, 61) == 1) ? (p + 22) :
  (match_char(s, p + 23, e, 61) == 1) ? (p + 23) : -1;

fn handle_section_line(s:ints, p:int, e:int) -> ints =
  let has_close = (e - p >= 2 && r(s, e - 1) == 93) ? 1 : 0 in
  let empty_sec = (e - p <= 2) ? 1 : 0 in
  let is_cc = eq_clonecd(s, p, e) in
  let is_di = eq_disc(s, p, e) in
  let is_s1 = eq_session1(s, p, e) in
  let is_en = is_entry_prefix(s, p, e) in
  let en_idx = (is_en == 1) ? parse_dec(s, p + 7, e - 1) : -1 in
  let bad_sec = (has_close == 0 || empty_sec == 1) ? 1 : 0 in
  let bad_en = (is_en == 1 && (en_idx < 0 || en_idx > 99)) ? 1 : 0 in
  let sec_id = (is_cc == 1) ? 1 : (is_di == 1) ? 2 : (is_s1 == 1) ? 3 : (is_en == 1) ? 4 : 5 in
  let ec = r(s, 7911) in
  let s1 = c_set_err(s, bad_sec, 3) in
  let s2 = c_set_err(s1, bad_en, 19) in
  let s3 = w(s2, 7901, sec_id) in
  let s4 = cw(s3, is_cc, 7902, 1) in
  let s5 = cw(s4, is_di, 7904, 1) in
  let s6 = cw(s5, is_s1, 7910, 1) in
  cw(s6, is_en, 7911, ec + 1);

fn handle_kv_clonecd(s:ints, p:int, eq:int, e:int) -> ints =
  let is_v = eq_version(s, p, eq) in
  let v = (is_v == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let ok_v = (is_v == 1 && v == 3) ? 1 : 0 in
  let bad_v = (is_v == 1 && v != 3) ? 1 : 0 in
  let s1 = cw(s, ok_v, 7903, 1) in
  c_set_err(s1, bad_v, 5);

fn handle_kv_disc(s:ints, p:int, eq:int, e:int) -> ints =
  let is_te = eq_tocentries(s, p, eq) in
  let is_ss = eq_sessions(s, p, eq) in
  let is_sc = eq_scrambled(s, p, eq) in
  let te = (is_te == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let ss = (is_ss == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let sc = (is_sc == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let ok_te = (is_te == 1 && te >= 1 && te <= 99) ? 1 : 0 in
  let bad_te = (is_te == 1 && ok_te == 0) ? 1 : 0 in
  let ok_ss = (is_ss == 1 && ss >= 1 && ss <= 9) ? 1 : 0 in
  let bad_ss = (is_ss == 1 && ok_ss == 0) ? 1 : 0 in
  let ok_sc = (is_sc == 1 && (sc == 0 || sc == 1)) ? 1 : 0 in
  let bad_sc = (is_sc == 1 && ok_sc == 0) ? 1 : 0 in
  let s1 = cw(s, ok_te, 7905, 1) in
  let s2 = cw(s1, ok_te, 7906, te) in
  let s3 = c_set_err(s2, bad_te, 7) in
  let s4 = cw(s3, ok_ss, 7907, 1) in
  let s5 = cw(s4, ok_ss, 7908, ss) in
  let s6 = c_set_err(s5, bad_ss, 8) in
  let s7 = cw(s6, ok_sc, 7909, 1) in
  c_set_err(s7, bad_sc, 9);

fn handle_kv_entry(s:ints, p:int, eq:int, e:int) -> ints =
  let is_ses = eq_session_key(s, p, eq) in
  let is_pt = eq_point(s, p, eq) in
  let is_ctl = eq_control(s, p, eq) in
  let is_adr = eq_adr(s, p, eq) in
  let is_pm = eq_pmin(s, p, eq) in
  let is_ps = eq_psec(s, p, eq) in
  let is_pf = eq_pframe(s, p, eq) in
  let v_ses = (is_ses == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let v_pt = (is_pt == 1) ? parse_hex_or_dec(s, eq + 1, e) : -1 in
  let v_ctl = (is_ctl == 1) ? parse_hex_or_dec(s, eq + 1, e) : -1 in
  let v_adr = (is_adr == 1) ? parse_hex_or_dec(s, eq + 1, e) : -1 in
  let v_pm = (is_pm == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let v_ps = (is_ps == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let v_pf = (is_pf == 1) ? parse_dec(s, eq + 1, e) : -1 in
  let b_ses = (is_ses == 1 && (v_ses < 1 || v_ses > 9)) ? 1 : 0 in
  let b_pt = (is_pt == 1 && (v_pt < 0 || v_pt > 255)) ? 1 : 0 in
  let b_ctl = (is_ctl == 1 && (v_ctl < 0 || v_ctl > 15)) ? 1 : 0 in
  let b_adr = (is_adr == 1 && (v_adr < 0 || v_adr > 15)) ? 1 : 0 in
  let b_pm = (is_pm == 1 && (v_pm < 0 || v_pm > 99)) ? 1 : 0 in
  let b_ps = (is_ps == 1 && (v_ps < 0 || v_ps > 59)) ? 1 : 0 in
  let b_pf = (is_pf == 1 && (v_pf < 0 || v_pf > 74)) ? 1 : 0 in
  let s1 = c_set_err(s, b_ses, 12) in
  let s2 = c_set_err(s1, b_pt, 13) in
  let s3 = c_set_err(s2, b_ctl, 14) in
  let s4 = c_set_err(s3, b_adr, 15) in
  let s5 = c_set_err(s4, b_pm, 16) in
  let s6 = c_set_err(s5, b_ps, 17) in
  c_set_err(s6, b_pf, 18);

fn handle_kv_line(s:ints, active:int, p:int, e:int) -> ints =
  let eq = (active == 1) ? find_eq(s, p, e) : 0 in
  let sec = r(s, 7901) in
  let s1 = c_set_err(s, (active == 1 && eq < 0) ? 1 : 0, 11) in
  let s2 = (active == 1 && eq >= 0 && sec == 1) ? handle_kv_clonecd(s1, p, eq, e) : s1 in
  let s3 = (active == 1 && eq >= 0 && sec == 2) ? handle_kv_disc(s2, p, eq, e) : s2 in
  (active == 1 && eq >= 0 && sec == 4) ? handle_kv_entry(s3, p, eq, e) : s3;

// Inline-free line processor: always call section/kv with active flag so no branch skips s
fn process_line_step(s:ints, k:int) -> ints =
  let lc = r(s, 6999) in
  let active = (k < lc && r(s, 7899) == 0) ? 1 : 0 in
  let p = (active == 1) ? r(s, 7000 + k * 2) : 0 in
  let e = (active == 1) ? r(s, 7001 + k * 2) : 0 in
  let nonempty = (active == 1 && e > p) ? 1 : 0 in
  let is_sec = (nonempty == 1 && r(s, p) == 91) ? 1 : 0 in
  let is_kv = (nonempty == 1 && is_sec == 0) ? 1 : 0 in
  let s1 = (is_sec == 1) ? handle_section_line(s, p, e) : s in
  handle_kv_line(s1, is_kv, p, e);

fn reset_scratch(s:ints) -> ints =
  let s1 = w(s, 6999, 0) in
  let s2 = w(s1, 7899, 0) in
  let s3 = w(s2, 7901, 0) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  let s7 = w(s6, 7905, 0) in
  let s8 = w(s7, 7906, 0) in
  let s9 = w(s8, 7907, 0) in
  let s10 = w(s9, 7908, 0) in
  let s11 = w(s10, 7909, 0) in
  let s12 = w(s11, 7910, 0) in
  let s13 = w(s12, 7911, 0) in
  w(s13, 7912, 0);

fn finalize_checks(s:ints) -> ints =
  let f4 = (r(s, 7902) == 0) ? 1 : 0 in
  let s1 = c_set_err(s, f4, 4) in
  let f5 = (r(s1, 7903) == 0) ? 1 : 0 in
  let s2 = c_set_err(s1, f5, 5) in
  let f6 = (r(s2, 7904) == 0) ? 1 : 0 in
  let s3 = c_set_err(s2, f6, 6) in
  let f7 = (r(s3, 7905) == 0) ? 1 : 0 in
  let s4 = c_set_err(s3, f7, 7) in
  let f8 = (r(s4, 7907) == 0) ? 1 : 0 in
  let s5 = c_set_err(s4, f8, 8) in
  let f9 = (r(s5, 7909) == 0) ? 1 : 0 in
  let s6 = c_set_err(s5, f9, 9) in
  let f10 = (r(s6, 7910) == 0) ? 1 : 0 in
  c_set_err(s6, f10, 10);

fn validate_ccd(s:ints) -> ints =
  let s1 = reset_scratch(s) in
  let len = r(s1, 7900) in
  let s2 = c_set_err(s1, (len <= 0) ? 1 : 0, 1) in
  let s3 = iterate(check_byte_step, 1024, s2) in
  let s4 = iterate(split_line_step, 1025, s3) in
  let s5 = iterate(process_line_step, 128, s4) in
  finalize_checks(s5);

// Helper to append bytes cleanly
fn pb(s:ints, b:int) -> ints =
  let p = r(s, 7900) in
  let s1 = w(s, p, b) in
  w(s1, 7900, p + 1);

fn pb2(s:ints, a:int, b:int) -> ints = pb(pb(s, a), b);
fn pb3(s:ints, a:int, b:int, c:int) -> ints = pb(pb(pb(s, a), b), c);
fn pb4(s:ints, a:int, b:int, c:int, d:int) -> ints = pb(pb(pb(pb(s, a), b), c), d);
fn pb5(s:ints, a:int, b:int, c:int, d:int, e:int) -> ints = pb(pb(pb(pb(pb(s, a), b), c), d), e);
fn pb_nl(s:ints) -> ints = pb(s, 10);
fn pb_crlf(s:ints) -> ints = pb2(s, 13, 10);
fn clear_buf(s:ints) -> ints = w(s, 7900, 0);

fn emit_hdr_clonecd(s:ints) -> ints = pb_nl(pb4(pb5(s, 91, 67, 108, 111, 110), 101, 67, 68, 93));
fn emit_key_version(s:ints) -> ints = pb4(pb4(s, 86, 101, 114, 115), 105, 111, 110, 61);
fn emit_hdr_disc(s:ints) -> ints = pb_nl(pb2(pb4(s, 91, 68, 105, 115), 99, 93));
fn emit_key_te(s:ints) -> ints = pb3(pb4(pb4(s, 84, 111, 99, 69), 110, 116, 114, 105), 101, 115, 61);
fn emit_key_ss(s:ints) -> ints = pb5(pb4(s, 83, 101, 115, 115), 105, 111, 110, 115, 61);
fn emit_key_sc(s:ints) -> ints = pb5(pb5(pb5(pb5(s, 68, 97, 116, 97, 84), 114, 97, 99, 107, 115), 83, 99, 114, 97, 109), 98, 108, 101, 100, 61);
fn emit_hdr_session1(s:ints) -> ints = pb_nl(pb2(pb4(pb5(s, 91, 83, 101, 115, 115), 105, 111, 110, 32), 49, 93));
fn emit_hdr_entry0(s:ints) -> ints = pb_nl(pb4(pb5(s, 91, 69, 110, 116, 114), 121, 32, 48, 93));
fn emit_key_ses(s:ints) -> ints = pb4(pb4(s, 83, 101, 115, 115), 105, 111, 110, 61);
fn emit_key_pt(s:ints) -> ints = pb2(pb4(s, 80, 111, 105, 110), 116, 61);
fn emit_key_ctl(s:ints) -> ints = pb4(pb4(s, 67, 111, 110, 116), 114, 111, 108, 61);
fn emit_key_adr(s:ints) -> ints = pb4(s, 65, 68, 82, 61);
fn emit_key_pm(s:ints) -> ints = pb5(s, 80, 77, 105, 110, 61);
fn emit_key_ps(s:ints) -> ints = pb5(s, 80, 83, 101, 99, 61);
fn emit_key_pf(s:ints) -> ints = pb3(pb4(s, 80, 70, 114, 97), 109, 101, 61);

fn build_base_ccd(s:ints, ver:int, te_a:int, te_b:int, ss:int, sc:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = emit_hdr_clonecd(s1) in
  let s3 = pb_nl(pb(emit_key_version(s2), ver)) in
  let s4 = emit_hdr_disc(s3) in
  let s5 = pb(emit_key_te(s4), te_a) in
  let s6 = pb_nl((te_b >= 0) ? pb(s5, te_b) : s5) in
  let s7 = pb_nl(pb(emit_key_ss(s6), ss)) in
  let s8 = pb_nl(pb(emit_key_sc(s7), sc)) in
  emit_hdr_session1(s8);

fn build_valid_ccd(s:ints) -> ints = build_base_ccd(s, 51, 51, -1, 49, 48);

fn add_entry_hdr(s:ints, ses:int) -> ints =
  pb_nl(pb(emit_key_ses(emit_hdr_entry0(s)), ses));

fn add_entry_hdr_d2(s:ints, a:int, b:int) -> ints =
  pb_nl(pb2(emit_key_ses(emit_hdr_entry0(s)), a, b));

fn record_case(s:ints, idx:int, expected_err:int) -> ints =
  let s1 = validate_ccd(s) in
  let got = r(s1, 7899) in
  let ok = (got == expected_err) ? 1 : 0 in
  let s2 = w(s1, 7944 + idx, ok) in
  let s3 = w(s2, 7988 + idx, got) in
  let p = r(s3, 7938) in
  let f = r(s3, 7939) in
  let s4 = w(s3, 7938, p + ok) in
  w(s4, 7939, f + (1 - ok));

fn run_suite_a(s:ints) -> ints =
  let s0 = record_case(build_valid_ccd(s), 0, 0) in
  let s1 = record_case(build_base_ccd(s0, 51, 51, -1, 49, 49), 1, 0) in
  let s2 = record_case(build_base_ccd(s1, 51, 49, -1, 49, 48), 2, 0) in
  let s3 = record_case(build_base_ccd(s2, 51, 57, 57, 49, 48), 3, 0) in
  let s4 = record_case(build_base_ccd(s3, 51, 51, -1, 57, 48), 4, 0) in
  let c5a = add_entry_hdr(build_valid_ccd(s4), 49) in
  let c5b = pb_nl(pb4(emit_key_pt(c5a), 48, 120, 97, 48)) in
  let c5c = pb_nl(pb4(emit_key_ctl(c5b), 48, 120, 48, 52)) in
  let c5d = pb_nl(pb4(emit_key_adr(c5c), 48, 120, 48, 49)) in
  let c5e = pb_nl(pb(emit_key_pm(c5d), 49)) in
  let c5f = pb_nl(pb(emit_key_ps(c5e), 48)) in
  let s5 = record_case(pb_nl(pb(emit_key_pf(c5f), 48)), 5, 0) in
  let c6a = emit_hdr_entry0(build_valid_ccd(s5)) in
  let c6b = pb_nl(pb2(emit_key_pm(c6a), 57, 57)) in
  let c6c = pb_nl(pb2(emit_key_ps(c6b), 53, 57)) in
  let s6 = record_case(pb_nl(pb2(emit_key_pf(c6c), 55, 52)), 6, 0) in
  let s7 = record_case(pb_nl(pb4(emit_key_pt(emit_hdr_entry0(build_valid_ccd(s6))), 48, 120, 70, 70)), 7, 0) in
  let s8 = record_case(pb_nl(pb3(emit_key_pt(emit_hdr_entry0(build_valid_ccd(s7))), 48, 120, 48)), 8, 0) in
  let s9 = record_case(pb_nl(pb3(emit_key_pt(emit_hdr_entry0(build_valid_ccd(s8))), 50, 53, 53)), 9, 0) in
  let c10a = pb_nl(pb4(emit_key_ctl(emit_hdr_entry0(build_valid_ccd(s9))), 48, 120, 48, 102)) in
  record_case(pb_nl(pb4(emit_key_adr(c10a), 48, 120, 48, 102)), 10, 0);

fn build_crlf_ccd(s:ints) -> ints =
  let a = pb_crlf(pb4(pb5(clear_buf(s), 91, 67, 108, 111, 110), 101, 67, 68, 93)) in
  let b = pb_crlf(pb(emit_key_version(a), 51)) in
  let c = pb_crlf(pb2(pb4(b, 91, 68, 105, 115), 99, 93)) in
  let d = pb_crlf(pb(emit_key_te(c), 51)) in
  let e = pb_crlf(pb(emit_key_ss(d), 49)) in
  let f = pb_crlf(pb(emit_key_sc(e), 48)) in
  pb_crlf(pb2(pb4(pb5(f, 91, 83, 101, 115, 115), 105, 111, 110, 32), 49, 93));

fn run_suite_b(s:ints) -> ints =
  let s11 = record_case(build_crlf_ccd(s), 11, 0) in
  let t12 = build_valid_ccd(s11) in
  let l12 = r(t12, 7900) in
  let s12 = record_case(w(t12, 7900, l12 - 1), 12, 0) in
  let t13a = emit_hdr_clonecd(clear_buf(s12)) in
  let t13b = pb_nl(pb(emit_key_version(t13a), 51)) in
  let t13c = pb_nl(t13b) in
  let t13d = emit_hdr_disc(t13c) in
  let t13e = pb_nl(pb(emit_key_te(t13d), 51)) in
  let t13f = pb_nl(pb(emit_key_ss(t13e), 49)) in
  let t13g = pb_nl(pb(emit_key_sc(t13f), 48)) in
  let s13 = record_case(emit_hdr_session1(t13g), 13, 0) in
  let s14 = record_case(clear_buf(s13), 14, 1) in
  let s15 = record_case(pb(build_valid_ccd(s14), 0), 15, 2) in
  let s16 = record_case(pb(build_valid_ccd(s15), 9), 16, 2) in
  let s17 = record_case(pb(build_valid_ccd(s16), 127), 17, 2) in
  let s18 = record_case(pb(build_valid_ccd(s17), 200), 18, 2) in
  let s19 = record_case(pb(build_valid_ccd(s18), 7), 19, 2) in
  let s20 = record_case(pb_nl(pb3(pb5(build_valid_ccd(s19), 91, 69, 110, 116, 114), 121, 32, 48)), 20, 3) in
  record_case(pb_nl(pb2(build_valid_ccd(s20), 91, 93)), 21, 3);

fn build_c22(s:ints) -> ints =
  let a = emit_hdr_disc(clear_buf(s)) in
  let b = pb_nl(pb(emit_key_te(a), 51)) in
  let c = pb_nl(pb(emit_key_ss(b), 49)) in
  let d = pb_nl(pb(emit_key_sc(c), 48)) in
  emit_hdr_session1(d);

fn build_c25(s:ints) -> ints =
  let a = emit_hdr_disc(emit_hdr_clonecd(clear_buf(s))) in
  let b = pb_nl(pb(emit_key_te(a), 51)) in
  let c = pb_nl(pb(emit_key_ss(b), 49)) in
  let d = pb_nl(pb(emit_key_sc(c), 48)) in
  emit_hdr_session1(d);

fn build_c28(s:ints) -> ints =
  let a = pb_nl(pb(emit_key_version(emit_hdr_clonecd(clear_buf(s))), 51)) in
  let b = emit_hdr_disc(a) in
  let c = pb_nl(pb3(emit_key_te(b), 49, 48, 48)) in
  let d = pb_nl(pb(emit_key_ss(c), 49)) in
  let e = pb_nl(pb(emit_key_sc(d), 48)) in
  emit_hdr_session1(e);

fn build_c31(s:ints) -> ints =
  let a = pb_nl(pb(emit_key_version(emit_hdr_clonecd(clear_buf(s))), 51)) in
  let b = emit_hdr_disc(a) in
  let c = pb_nl(pb(emit_key_te(b), 51)) in
  let d = pb_nl(pb(emit_key_ss(c), 49)) in
  pb_nl(pb(emit_key_sc(d), 48));

fn run_suite_c(s:ints) -> ints =
  let s22 = record_case(build_c22(s), 22, 4) in
  let s23 = record_case(build_base_ccd(s22, 50, 51, -1, 49, 48), 23, 5) in
  let s24 = record_case(build_base_ccd(s23, 52, 51, -1, 49, 48), 24, 5) in
  let s25 = record_case(build_c25(s24), 25, 5) in
  let s26 = record_case(emit_hdr_session1(pb_nl(pb(emit_key_version(emit_hdr_clonecd(clear_buf(s25))), 51))), 26, 6) in
  let s27 = record_case(build_base_ccd(s26, 51, 48, -1, 49, 48), 27, 7) in
  let s28 = record_case(build_c28(s27), 28, 7) in
  let s29 = record_case(build_base_ccd(s28, 51, 51, -1, 48, 48), 29, 8) in
  let s30 = record_case(build_base_ccd(s29, 51, 51, -1, 49, 50), 30, 9) in
  let s31 = record_case(build_c31(s30), 31, 10) in
  record_case(pb_nl(pb4(build_valid_ccd(s31), 70, 79, 79, 66)), 32, 11);

fn run_suite_d(s:ints) -> ints =
  let s33 = record_case(add_entry_hdr(build_valid_ccd(s), 48), 33, 12) in
  let s34 = record_case(add_entry_hdr_d2(build_valid_ccd(s33), 49, 48), 34, 12) in
  let s35 = record_case(pb_nl(pb3(emit_key_pt(emit_hdr_entry0(build_valid_ccd(s34))), 50, 53, 54)), 35, 13) in
  let s36 = record_case(pb_nl(pb4(emit_key_pt(emit_hdr_entry0(build_valid_ccd(s35))), 48, 120, 71, 71)), 36, 13) in
  let s37 = record_case(pb_nl(pb2(emit_key_ctl(emit_hdr_entry0(build_valid_ccd(s36))), 49, 54)), 37, 14) in
  let s38 = record_case(pb_nl(pb2(emit_key_adr(emit_hdr_entry0(build_valid_ccd(s37))), 49, 54)), 38, 15) in
  let s39 = record_case(pb_nl(pb3(emit_key_pm(emit_hdr_entry0(build_valid_ccd(s38))), 49, 48, 48)), 39, 16) in
  let s40 = record_case(pb_nl(pb2(emit_key_ps(emit_hdr_entry0(build_valid_ccd(s39))), 54, 48)), 40, 17) in
  let s41 = record_case(pb_nl(pb2(emit_key_pf(emit_hdr_entry0(build_valid_ccd(s40))), 55, 53)), 41, 18) in
  let s42 = record_case(pb_nl(pb2(emit_key_ps(emit_hdr_entry0(build_valid_ccd(s41))), 57, 57)), 42, 17) in
  record_case(pb_nl(pb(pb5(pb5(build_valid_ccd(s42), 91, 69, 110, 116, 114), 121, 32, 49, 48, 48), 93)), 43, 19);

fn run_tests(s:ints) -> ints =
  run_suite_d(run_suite_c(run_suite_b(run_suite_a(s))));

fn sum_pass_step(s:ints, i:int) -> ints =
  let prev = r(s, 7938) in
  let flag = r(s, 7944 + i) in
  w(s, 7938, prev + flag);

fn finalize_summary(s:ints) -> ints =
  let s1 = w(s, 7938, 0) in
  let s2 = iterate(sum_pass_step, 44, s1) in
  let passed = r(s2, 7938) in
  let failed = 44 - passed in
  let all_ok = (failed == 0) ? 1 : 0 in
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1128481841);

fn main(s:ints) -> ints =
  finalize_summary(run_tests(s));
