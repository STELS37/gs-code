// pam_env_conf_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc static ELF64 Linux PAM /etc/security/pam_env.conf validator gate.
// Syntax: VARIABLE [DEFAULT=[value]] [OVERRIDE=[value]]
// Supports: # full-line comments, blank lines, LF/CRLF, unquoted and quoted option values,
//           empty DEFAULT=/OVERRIDE= values, @{VAR} /  expansions.
// Duplicate variable rejection via staged pending slot (pend_tag) flushed to 16-slot table on EOL.
// Rejects: invalid variable names, unknown/duplicate options, unclosed quotes,
//          trailing garbage after quote, duplicate variables, bare CR, control bytes, DEL.
// Magic: 1346719318 ("PENV")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_var_start(b:int) -> int = (is_upper(b) == 1 || b == 95) ? 1 : 0;
fn is_var_ch(b:int) -> int = (is_upper(b) == 1 || is_digit(b) == 1 || b == 95) ? 1 : 0;
fn is_unq_ch(b:int) -> int = (b >= 33 && b <= 126 && b != 34 && b != 35) ? 1 : 0;
fn is_q_ch(b:int) -> int = (b >= 32 && b <= 126 && b != 34 && b != 92) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn opt_bit(hv:int, n:int) -> int = (n == 7 && hv == 141561) ? 1 : (n == 8 && hv == 731064) ? 2 : 0;

fn has_tag_a(s:ints, tag:int) -> int =
  (r(s, 200) == tag || r(s, 201) == tag || r(s, 202) == tag || r(s, 203) == tag ||
   r(s, 204) == tag || r(s, 205) == tag || r(s, 206) == tag || r(s, 207) == tag) ? 1 : 0;
fn has_tag_b(s:ints, tag:int) -> int =
  (r(s, 208) == tag || r(s, 209) == tag || r(s, 210) == tag || r(s, 211) == tag ||
   r(s, 212) == tag || r(s, 213) == tag || r(s, 214) == tag || r(s, 215) == tag) ? 1 : 0;
fn has_tag(s:ints, tag:int) -> int = (tag != 0 && (has_tag_a(s, tag) == 1 || has_tag_b(s, tag) == 1)) ? 1 : 0;

fn clear_tags(s:ints, i:int) -> ints = w(s, 200 + i, 0);
fn reset_st(s:ints) -> ints =
  let s0 = w(s, 0, 0) in
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 0) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  let s6 = w(s5, 6, 0) in
  let s7 = w(s6, 7, 0) in
  iterate(clear_tags, 16, s7);

fn feed_byte(s:ints, b:int) -> ints =
  let err = r(s, 0) in
  let ph = r(s, 1) in
  let hv = r(s, 2) in
  let ln = r(s, 3) in
  let scr = r(s, 4) in
  let nkeys = r(s, 5) in
  let ptag = r(s, 6) in
  let omask = r(s, 7) in
  let bad_ctrl = is_bad_ctrl(b) in
  let is_cr = (b == 13) ? 1 : 0 in
  let is_lf = (b == 10) ? 1 : 0 in
  let bare_cr = (scr == 1 && is_lf == 0) ? 1 : 0 in
  let n_err_pre = bad_ctrl == 1 ? 1 : bare_cr == 1 ? 9 : 0 in
  let ws = is_ws(b) in
  let is_eq = (b == 61) ? 1 : 0 in
  let is_dq = (b == 34) ? 1 : 0 in
  let is_hash = (b == 35) ? 1 : 0 in
  // EOL handling
  let v_tag_eol = (ph == 1) ? ((hv * 65) + ln) : ptag in
  let v_dup_eol = (ph == 1 && has_tag(s, v_tag_eol) == 1) ? 1 : 0 in
  let eol_err = (ph == 1 && v_dup_eol == 1) ? 5 : (ph == 3) ? 3 : (ph == 6) ? 7 : 0 in
  let eol_commit = (ph == 1 || ph == 2 || ph == 4 || ph == 5 || ph == 7) ? 1 : 0 in
  let commit_tag = (ph == 1) ? v_tag_eol : ptag in
  // Phase 0: SOL
  let p0_ph = ws == 1 ? 0 : is_hash == 1 ? 8 : is_var_start(b) == 1 ? 1 : 0 in
  let p0_err = (ws == 1 || is_hash == 1 || is_var_start(b) == 1) ? 0 : 2 in
  let p0_hv = is_var_start(b) == 1 ? hstep(0, b) : 0 in
  let p0_ln = is_var_start(b) == 1 ? 1 : 0 in
  // Phase 1: VAR
  let v_cont = (is_var_ch(b) == 1 && ln < 32) ? 1 : 0 in
  let v_tag = (hv * 65) + ln in
  let v_dup = (ws == 1 && has_tag(s, v_tag) == 1) ? 1 : 0 in
  let p1_ph = v_cont == 1 ? 1 : ws == 1 ? 2 : 0 in
  let p1_err = v_cont == 1 ? 0 : ws == 1 ? (v_dup == 1 ? 5 : 0) : 2 in
  let p1_hv = v_cont == 1 ? hstep(hv, b) : hv in
  let p1_ln = v_cont == 1 ? (ln + 1) : ln in
  let p1_ptag = (ws == 1) ? v_tag : ptag in
  // Phase 2: AFTER_VAR (expect ws or OPT start)
  let p2_ph = ws == 1 ? 2 : is_upper(b) == 1 ? 3 : 0 in
  let p2_err = (ws == 1 || is_upper(b) == 1) ? 0 : 3 in
  let p2_hv = is_upper(b) == 1 ? hstep(0, b) : 0 in
  let p2_ln = is_upper(b) == 1 ? 1 : 0 in
  // Phase 3: OPT (DEFAULT or OVERRIDE followed by '=')
  let o_cont = (is_upper(b) == 1 && ln < 16) ? 1 : 0 in
  let o_bit = opt_bit(hv, ln) in
  let o_dup = (is_eq == 1 && o_bit != 0 && (omask & o_bit) != 0) ? 1 : 0 in
  let p3_ph = o_cont == 1 ? 3 : is_eq == 1 ? 4 : 0 in
  let p3_err = o_cont == 1 ? 0 : is_eq == 1 ? (o_bit == 0 ? 3 : o_dup == 1 ? 4 : 0) : 3 in
  let p3_hv = o_cont == 1 ? hstep(hv, b) : hv in
  let p3_ln = o_cont == 1 ? (ln + 1) : ln in
  let p3_omask = is_eq == 1 ? (omask | o_bit) : omask in
  // Phase 4: VAL_START (allow empty ws, quoted, or unquoted)
  let p4_ph = ws == 1 ? 2 : is_dq == 1 ? 6 : is_unq_ch(b) == 1 ? 5 : 0 in
  let p4_err = (ws == 1 || is_dq == 1 || is_unq_ch(b) == 1) ? 0 : 6 in
  // Phase 5: VAL_UNQ
  let p5_ph = is_unq_ch(b) == 1 ? 5 : ws == 1 ? 2 : 0 in
  let p5_err = (is_unq_ch(b) == 1 || ws == 1) ? 0 : 6 in
  // Phase 6: VAL_Q
  let p6_ph = is_dq == 1 ? 7 : is_q_ch(b) == 1 ? 6 : 0 in
  let p6_err = (is_dq == 1 || is_q_ch(b) == 1) ? 0 : 6 in
  // Phase 7: AFTER_Q
  let p7_ph = ws == 1 ? 2 : 0 in
  let p7_err = ws == 1 ? 0 : 8 in
  // Select next state
  let c_ph = ph == 0 ? p0_ph : ph == 1 ? p1_ph : ph == 2 ? p2_ph : ph == 3 ? p3_ph : ph == 4 ? p4_ph : ph == 5 ? p5_ph : ph == 6 ? p6_ph : ph == 7 ? p7_ph : 8 in
  let c_err = ph == 0 ? p0_err : ph == 1 ? p1_err : ph == 2 ? p2_err : ph == 3 ? p3_err : ph == 4 ? p4_err : ph == 5 ? p5_err : ph == 6 ? p6_err : ph == 7 ? p7_err : 0 in
  let c_hv = ph == 0 ? p0_hv : ph == 1 ? p1_hv : ph == 2 ? p2_hv : ph == 3 ? p3_hv : 0 in
  let c_ln = ph == 0 ? p0_ln : ph == 1 ? p1_ln : ph == 2 ? p2_ln : ph == 3 ? p3_ln : 0 in
  let c_ptag = ph == 1 ? p1_ptag : ptag in
  let c_omask = ph == 3 ? p3_omask : omask in
  let do_eol = is_lf in
  let do_cr = (is_cr == 1 && bare_cr == 0 && bad_ctrl == 0) ? 1 : 0 in
  let f_err = err != 0 ? err : n_err_pre != 0 ? n_err_pre : do_cr == 1 ? 0 : do_eol == 1 ? eol_err : c_err in
  let f_ph = err != 0 ? ph : do_cr == 1 ? ph : do_eol == 1 ? 0 : c_ph in
  let f_hv = err != 0 ? hv : (do_cr == 1 || do_eol == 1) ? 0 : c_hv in
  let f_ln = err != 0 ? ln : (do_cr == 1 || do_eol == 1) ? 0 : c_ln in
  let f_scr = err != 0 ? scr : do_cr == 1 ? 1 : 0 in
  let do_commit = (err == 0 && n_err_pre == 0 && do_eol == 1 && eol_err == 0 && eol_commit == 1) ? 1 : 0 in
  let f_nkeys = do_commit == 1 ? (nkeys + 1) : nkeys in
  let f_ptag = (err != 0 || do_cr == 1) ? ptag : do_eol == 1 ? 0 : c_ptag in
  let f_omask = (err != 0 || do_cr == 1) ? omask : do_eol == 1 ? 0 : c_omask in
  let tag_slot = (do_commit == 1 && nkeys < 16) ? (200 + nkeys) : 220 in
  let tag_val = (do_commit == 1 && nkeys < 16) ? commit_tag : 0 in
  let u0 = w(s, 0, f_err) in
  let u1 = w(u0, 1, f_ph) in
  let u2 = w(u1, 2, f_hv) in
  let u3 = w(u2, 3, f_ln) in
  let u4 = w(u3, 4, f_scr) in
  let u5 = w(u4, 5, f_nkeys) in
  let u6 = w(u5, 6, f_ptag) in
  let u7 = w(u6, 7, f_omask) in
  w(u7, tag_slot, tag_val);

fn finish_eof(s:ints) -> ints =
  let err = r(s, 0) in
  let scr = r(s, 4) in
  let ph = r(s, 1) in
  let hv = r(s, 2) in
  let ln = r(s, 3) in
  let v_tag = (ph == 1) ? ((hv * 65) + ln) : 0 in
  let v_dup = (ph == 1 && has_tag(s, v_tag) == 1) ? 1 : 0 in
  let eol_err = (scr == 1) ? 9 : (ph == 1 && v_dup == 1) ? 5 : (ph == 3) ? 3 : (ph == 6) ? 7 : 0 in
  w(s, 0, err != 0 ? err : eol_err);

fn vec_0(s:ints) -> ints =
  let s0 = reset_st(s) in
  let fin = finish_eof(s0) in
  w(fin, 3000, r(fin, 0) == 0 ? 1 : 0);

fn vec_1(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 10) in
  let c1 = feed_byte(c0, 10) in
  let fin = finish_eof(c1) in
  w(fin, 3001, r(fin, 0) == 0 ? 1 : 0);

fn vec_2(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 13) in
  let c1 = feed_byte(c0, 10) in
  let c2 = feed_byte(c1, 13) in
  let c3 = feed_byte(c2, 10) in
  let fin = finish_eof(c3) in
  w(fin, 3002, r(fin, 0) == 0 ? 1 : 0);

fn vec_3(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 35) in
  let c1 = feed_byte(c0, 32) in
  let c2 = feed_byte(c1, 47) in
  let c3 = feed_byte(c2, 101) in
  let c4 = feed_byte(c3, 116) in
  let c5 = feed_byte(c4, 99) in
  let c6 = feed_byte(c5, 47) in
  let c7 = feed_byte(c6, 115) in
  let c8 = feed_byte(c7, 101) in
  let c9 = feed_byte(c8, 99) in
  let c10 = feed_byte(c9, 117) in
  let c11 = feed_byte(c10, 114) in
  let c12 = feed_byte(c11, 105) in
  let c13 = feed_byte(c12, 116) in
  let c14 = feed_byte(c13, 121) in
  let c15 = feed_byte(c14, 47) in
  let c16 = feed_byte(c15, 112) in
  let c17 = feed_byte(c16, 97) in
  let c18 = feed_byte(c17, 109) in
  let c19 = feed_byte(c18, 95) in
  let c20 = feed_byte(c19, 101) in
  let c21 = feed_byte(c20, 110) in
  let c22 = feed_byte(c21, 118) in
  let c23 = feed_byte(c22, 46) in
  let c24 = feed_byte(c23, 99) in
  let c25 = feed_byte(c24, 111) in
  let c26 = feed_byte(c25, 110) in
  let c27 = feed_byte(c26, 102) in
  let c28 = feed_byte(c27, 10) in
  let fin = finish_eof(c28) in
  w(fin, 3003, r(fin, 0) == 0 ? 1 : 0);

fn vec_4(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 32) in
  let c1 = feed_byte(c0, 32) in
  let c2 = feed_byte(c1, 9) in
  let c3 = feed_byte(c2, 35) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 80) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 77) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 101) in
  let c10 = feed_byte(c9, 110) in
  let c11 = feed_byte(c10, 118) in
  let c12 = feed_byte(c11, 32) in
  let c13 = feed_byte(c12, 114) in
  let c14 = feed_byte(c13, 117) in
  let c15 = feed_byte(c14, 108) in
  let c16 = feed_byte(c15, 101) in
  let c17 = feed_byte(c16, 115) in
  let c18 = feed_byte(c17, 10) in
  let fin = finish_eof(c18) in
  w(fin, 3004, r(fin, 0) == 0 ? 1 : 0);

fn vec_5(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 77) in
  let c1 = feed_byte(c0, 89) in
  let c2 = feed_byte(c1, 95) in
  let c3 = feed_byte(c2, 86) in
  let c4 = feed_byte(c3, 65) in
  let c5 = feed_byte(c4, 82) in
  let c6 = feed_byte(c5, 10) in
  let fin = finish_eof(c6) in
  w(fin, 3005, r(fin, 0) == 0 ? 1 : 0);

fn vec_6(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 77) in
  let c3 = feed_byte(c2, 79) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 69) in
  let c6 = feed_byte(c5, 72) in
  let c7 = feed_byte(c6, 79) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 84) in
  let fin = finish_eof(c9) in
  w(fin, 3006, r(fin, 0) == 0 ? 1 : 0);

fn vec_7(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 69) in
  let c1 = feed_byte(c0, 68) in
  let c2 = feed_byte(c1, 73) in
  let c3 = feed_byte(c2, 84) in
  let c4 = feed_byte(c3, 79) in
  let c5 = feed_byte(c4, 82) in
  let c6 = feed_byte(c5, 32) in
  let c7 = feed_byte(c6, 68) in
  let c8 = feed_byte(c7, 69) in
  let c9 = feed_byte(c8, 70) in
  let c10 = feed_byte(c9, 65) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 76) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 61) in
  let c15 = feed_byte(c14, 47) in
  let c16 = feed_byte(c15, 117) in
  let c17 = feed_byte(c16, 115) in
  let c18 = feed_byte(c17, 114) in
  let c19 = feed_byte(c18, 47) in
  let c20 = feed_byte(c19, 98) in
  let c21 = feed_byte(c20, 105) in
  let c22 = feed_byte(c21, 110) in
  let c23 = feed_byte(c22, 47) in
  let c24 = feed_byte(c23, 118) in
  let c25 = feed_byte(c24, 105) in
  let c26 = feed_byte(c25, 109) in
  let c27 = feed_byte(c26, 10) in
  let fin = finish_eof(c27) in
  w(fin, 3007, r(fin, 0) == 0 ? 1 : 0);

fn vec_8(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 77) in
  let c3 = feed_byte(c2, 79) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 69) in
  let c6 = feed_byte(c5, 72) in
  let c7 = feed_byte(c6, 79) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 32) in
  let c11 = feed_byte(c10, 79) in
  let c12 = feed_byte(c11, 86) in
  let c13 = feed_byte(c12, 69) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 82) in
  let c16 = feed_byte(c15, 73) in
  let c17 = feed_byte(c16, 68) in
  let c18 = feed_byte(c17, 69) in
  let c19 = feed_byte(c18, 61) in
  let c20 = feed_byte(c19, 64) in
  let c21 = feed_byte(c20, 123) in
  let c22 = feed_byte(c21, 80) in
  let c23 = feed_byte(c22, 65) in
  let c24 = feed_byte(c23, 77) in
  let c25 = feed_byte(c24, 95) in
  let c26 = feed_byte(c25, 82) in
  let c27 = feed_byte(c26, 72) in
  let c28 = feed_byte(c27, 79) in
  let c29 = feed_byte(c28, 83) in
  let c30 = feed_byte(c29, 84) in
  let c31 = feed_byte(c30, 125) in
  let c32 = feed_byte(c31, 10) in
  let fin = finish_eof(c32) in
  w(fin, 3008, r(fin, 0) == 0 ? 1 : 0);

fn vec_9(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 77) in
  let c3 = feed_byte(c2, 79) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 69) in
  let c6 = feed_byte(c5, 72) in
  let c7 = feed_byte(c6, 79) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 32) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 70) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 76) in
  let c17 = feed_byte(c16, 84) in
  let c18 = feed_byte(c17, 61) in
  let c19 = feed_byte(c18, 108) in
  let c20 = feed_byte(c19, 111) in
  let c21 = feed_byte(c20, 99) in
  let c22 = feed_byte(c21, 97) in
  let c23 = feed_byte(c22, 108) in
  let c24 = feed_byte(c23, 104) in
  let c25 = feed_byte(c24, 111) in
  let c26 = feed_byte(c25, 115) in
  let c27 = feed_byte(c26, 116) in
  let c28 = feed_byte(c27, 32) in
  let c29 = feed_byte(c28, 79) in
  let c30 = feed_byte(c29, 86) in
  let c31 = feed_byte(c30, 69) in
  let c32 = feed_byte(c31, 82) in
  let c33 = feed_byte(c32, 82) in
  let c34 = feed_byte(c33, 73) in
  let c35 = feed_byte(c34, 68) in
  let c36 = feed_byte(c35, 69) in
  let c37 = feed_byte(c36, 61) in
  let c38 = feed_byte(c37, 64) in
  let c39 = feed_byte(c38, 123) in
  let c40 = feed_byte(c39, 80) in
  let c41 = feed_byte(c40, 65) in
  let c42 = feed_byte(c41, 77) in
  let c43 = feed_byte(c42, 95) in
  let c44 = feed_byte(c43, 82) in
  let c45 = feed_byte(c44, 72) in
  let c46 = feed_byte(c45, 79) in
  let c47 = feed_byte(c46, 83) in
  let c48 = feed_byte(c47, 84) in
  let c49 = feed_byte(c48, 125) in
  let c50 = feed_byte(c49, 10) in
  let fin = finish_eof(c50) in
  w(fin, 3009, r(fin, 0) == 0 ? 1 : 0);

fn vec_10(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 68) in
  let c1 = feed_byte(c0, 73) in
  let c2 = feed_byte(c1, 83) in
  let c3 = feed_byte(c2, 80) in
  let c4 = feed_byte(c3, 76) in
  let c5 = feed_byte(c4, 65) in
  let c6 = feed_byte(c5, 89) in
  let c7 = feed_byte(c6, 32) in
  let c8 = feed_byte(c7, 79) in
  let c9 = feed_byte(c8, 86) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 82) in
  let c12 = feed_byte(c11, 82) in
  let c13 = feed_byte(c12, 73) in
  let c14 = feed_byte(c13, 68) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 32) in
  let c18 = feed_byte(c17, 68) in
  let c19 = feed_byte(c18, 69) in
  let c20 = feed_byte(c19, 70) in
  let c21 = feed_byte(c20, 65) in
  let c22 = feed_byte(c21, 85) in
  let c23 = feed_byte(c22, 76) in
  let c24 = feed_byte(c23, 84) in
  let c25 = feed_byte(c24, 61) in
  let c26 = feed_byte(c25, 58) in
  let c27 = feed_byte(c26, 48) in
  let c28 = feed_byte(c27, 10) in
  let fin = finish_eof(c28) in
  w(fin, 3010, r(fin, 0) == 0 ? 1 : 0);

fn vec_11(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 77) in
  let c3 = feed_byte(c2, 79) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 69) in
  let c6 = feed_byte(c5, 72) in
  let c7 = feed_byte(c6, 79) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 32) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 70) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 76) in
  let c17 = feed_byte(c16, 84) in
  let c18 = feed_byte(c17, 61) in
  let c19 = feed_byte(c18, 32) in
  let c20 = feed_byte(c19, 79) in
  let c21 = feed_byte(c20, 86) in
  let c22 = feed_byte(c21, 69) in
  let c23 = feed_byte(c22, 82) in
  let c24 = feed_byte(c23, 82) in
  let c25 = feed_byte(c24, 73) in
  let c26 = feed_byte(c25, 68) in
  let c27 = feed_byte(c26, 69) in
  let c28 = feed_byte(c27, 61) in
  let c29 = feed_byte(c28, 64) in
  let c30 = feed_byte(c29, 123) in
  let c31 = feed_byte(c30, 80) in
  let c32 = feed_byte(c31, 65) in
  let c33 = feed_byte(c32, 77) in
  let c34 = feed_byte(c33, 95) in
  let c35 = feed_byte(c34, 82) in
  let c36 = feed_byte(c35, 72) in
  let c37 = feed_byte(c36, 79) in
  let c38 = feed_byte(c37, 83) in
  let c39 = feed_byte(c38, 84) in
  let c40 = feed_byte(c39, 125) in
  let c41 = feed_byte(c40, 10) in
  let fin = finish_eof(c41) in
  w(fin, 3011, r(fin, 0) == 0 ? 1 : 0);

fn vec_12(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 71) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 82) in
  let c5 = feed_byte(c4, 32) in
  let c6 = feed_byte(c5, 68) in
  let c7 = feed_byte(c6, 69) in
  let c8 = feed_byte(c7, 70) in
  let c9 = feed_byte(c8, 65) in
  let c10 = feed_byte(c9, 85) in
  let c11 = feed_byte(c10, 76) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 61) in
  let c14 = feed_byte(c13, 108) in
  let c15 = feed_byte(c14, 101) in
  let c16 = feed_byte(c15, 115) in
  let c17 = feed_byte(c16, 115) in
  let c18 = feed_byte(c17, 32) in
  let c19 = feed_byte(c18, 79) in
  let c20 = feed_byte(c19, 86) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 82) in
  let c23 = feed_byte(c22, 82) in
  let c24 = feed_byte(c23, 73) in
  let c25 = feed_byte(c24, 68) in
  let c26 = feed_byte(c25, 69) in
  let c27 = feed_byte(c26, 61) in
  let c28 = feed_byte(c27, 10) in
  let fin = finish_eof(c28) in
  w(fin, 3012, r(fin, 0) == 0 ? 1 : 0);

fn vec_13(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 71) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 69) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 73) in
  let c6 = feed_byte(c5, 78) in
  let c7 = feed_byte(c6, 71) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 68) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 65) in
  let c13 = feed_byte(c12, 85) in
  let c14 = feed_byte(c13, 76) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 34) in
  let c18 = feed_byte(c17, 104) in
  let c19 = feed_byte(c18, 101) in
  let c20 = feed_byte(c19, 108) in
  let c21 = feed_byte(c20, 108) in
  let c22 = feed_byte(c21, 111) in
  let c23 = feed_byte(c22, 32) in
  let c24 = feed_byte(c23, 119) in
  let c25 = feed_byte(c24, 111) in
  let c26 = feed_byte(c25, 114) in
  let c27 = feed_byte(c26, 108) in
  let c28 = feed_byte(c27, 100) in
  let c29 = feed_byte(c28, 34) in
  let c30 = feed_byte(c29, 10) in
  let fin = finish_eof(c30) in
  w(fin, 3013, r(fin, 0) == 0 ? 1 : 0);

fn vec_14(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 79) in
  let c6 = feed_byte(c5, 86) in
  let c7 = feed_byte(c6, 69) in
  let c8 = feed_byte(c7, 82) in
  let c9 = feed_byte(c8, 82) in
  let c10 = feed_byte(c9, 73) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 61) in
  let c14 = feed_byte(c13, 34) in
  let c15 = feed_byte(c14, 47) in
  let c16 = feed_byte(c15, 117) in
  let c17 = feed_byte(c16, 115) in
  let c18 = feed_byte(c17, 114) in
  let c19 = feed_byte(c18, 47) in
  let c20 = feed_byte(c19, 108) in
  let c21 = feed_byte(c20, 111) in
  let c22 = feed_byte(c21, 99) in
  let c23 = feed_byte(c22, 97) in
  let c24 = feed_byte(c23, 108) in
  let c25 = feed_byte(c24, 47) in
  let c26 = feed_byte(c25, 98) in
  let c27 = feed_byte(c26, 105) in
  let c28 = feed_byte(c27, 110) in
  let c29 = feed_byte(c28, 58) in
  let c30 = feed_byte(c29, 47) in
  let c31 = feed_byte(c30, 117) in
  let c32 = feed_byte(c31, 115) in
  let c33 = feed_byte(c32, 114) in
  let c34 = feed_byte(c33, 47) in
  let c35 = feed_byte(c34, 98) in
  let c36 = feed_byte(c35, 105) in
  let c37 = feed_byte(c36, 110) in
  let c38 = feed_byte(c37, 34) in
  let c39 = feed_byte(c38, 10) in
  let fin = finish_eof(c39) in
  w(fin, 3014, r(fin, 0) == 0 ? 1 : 0);

fn vec_15(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 72) in
  let c1 = feed_byte(c0, 84) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 80) in
  let c4 = feed_byte(c3, 95) in
  let c5 = feed_byte(c4, 80) in
  let c6 = feed_byte(c5, 82) in
  let c7 = feed_byte(c6, 79) in
  let c8 = feed_byte(c7, 88) in
  let c9 = feed_byte(c8, 89) in
  let c10 = feed_byte(c9, 32) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 70) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 76) in
  let c17 = feed_byte(c16, 84) in
  let c18 = feed_byte(c17, 61) in
  let c19 = feed_byte(c18, 34) in
  let c20 = feed_byte(c19, 34) in
  let c21 = feed_byte(c20, 10) in
  let fin = finish_eof(c21) in
  w(fin, 3015, r(fin, 0) == 0 ? 1 : 0);

fn vec_16(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 76) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 78) in
  let c3 = feed_byte(c2, 71) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 67) in
  let c14 = feed_byte(c13, 13) in
  let c15 = feed_byte(c14, 10) in
  let c16 = feed_byte(c15, 84) in
  let c17 = feed_byte(c16, 90) in
  let c18 = feed_byte(c17, 32) in
  let c19 = feed_byte(c18, 68) in
  let c20 = feed_byte(c19, 69) in
  let c21 = feed_byte(c20, 70) in
  let c22 = feed_byte(c21, 65) in
  let c23 = feed_byte(c22, 85) in
  let c24 = feed_byte(c23, 76) in
  let c25 = feed_byte(c24, 84) in
  let c26 = feed_byte(c25, 61) in
  let c27 = feed_byte(c26, 85) in
  let c28 = feed_byte(c27, 84) in
  let c29 = feed_byte(c28, 67) in
  let c30 = feed_byte(c29, 13) in
  let c31 = feed_byte(c30, 10) in
  let fin = finish_eof(c31) in
  w(fin, 3016, r(fin, 0) == 0 ? 1 : 0);

fn vec_17(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 83) in
  let c1 = feed_byte(c0, 72) in
  let c2 = feed_byte(c1, 69) in
  let c3 = feed_byte(c2, 76) in
  let c4 = feed_byte(c3, 76) in
  let c5 = feed_byte(c4, 9) in
  let c6 = feed_byte(c5, 68) in
  let c7 = feed_byte(c6, 69) in
  let c8 = feed_byte(c7, 70) in
  let c9 = feed_byte(c8, 65) in
  let c10 = feed_byte(c9, 85) in
  let c11 = feed_byte(c10, 76) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 61) in
  let c14 = feed_byte(c13, 47) in
  let c15 = feed_byte(c14, 98) in
  let c16 = feed_byte(c15, 105) in
  let c17 = feed_byte(c16, 110) in
  let c18 = feed_byte(c17, 47) in
  let c19 = feed_byte(c18, 115) in
  let c20 = feed_byte(c19, 104) in
  let c21 = feed_byte(c20, 9) in
  let c22 = feed_byte(c21, 79) in
  let c23 = feed_byte(c22, 86) in
  let c24 = feed_byte(c23, 69) in
  let c25 = feed_byte(c24, 82) in
  let c26 = feed_byte(c25, 82) in
  let c27 = feed_byte(c26, 73) in
  let c28 = feed_byte(c27, 68) in
  let c29 = feed_byte(c28, 69) in
  let c30 = feed_byte(c29, 61) in
  let c31 = feed_byte(c30, 47) in
  let c32 = feed_byte(c31, 98) in
  let c33 = feed_byte(c32, 105) in
  let c34 = feed_byte(c33, 110) in
  let c35 = feed_byte(c34, 47) in
  let c36 = feed_byte(c35, 98) in
  let c37 = feed_byte(c36, 97) in
  let c38 = feed_byte(c37, 115) in
  let c39 = feed_byte(c38, 104) in
  let c40 = feed_byte(c39, 10) in
  let fin = finish_eof(c40) in
  w(fin, 3017, r(fin, 0) == 0 ? 1 : 0);

fn vec_18(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 95) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 80) in
  let c3 = feed_byte(c2, 80) in
  let c4 = feed_byte(c3, 95) in
  let c5 = feed_byte(c4, 69) in
  let c6 = feed_byte(c5, 78) in
  let c7 = feed_byte(c6, 86) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 68) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 65) in
  let c13 = feed_byte(c12, 85) in
  let c14 = feed_byte(c13, 76) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 112) in
  let c18 = feed_byte(c17, 114) in
  let c19 = feed_byte(c18, 111) in
  let c20 = feed_byte(c19, 100) in
  let c21 = feed_byte(c20, 10) in
  let fin = finish_eof(c21) in
  w(fin, 3018, r(fin, 0) == 0 ? 1 : 0);

fn vec_19(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 35) in
  let c1 = feed_byte(c0, 32) in
  let c2 = feed_byte(c1, 100) in
  let c3 = feed_byte(c2, 101) in
  let c4 = feed_byte(c3, 102) in
  let c5 = feed_byte(c4, 97) in
  let c6 = feed_byte(c5, 117) in
  let c7 = feed_byte(c6, 108) in
  let c8 = feed_byte(c7, 116) in
  let c9 = feed_byte(c8, 115) in
  let c10 = feed_byte(c9, 10) in
  let c11 = feed_byte(c10, 72) in
  let c12 = feed_byte(c11, 79) in
  let c13 = feed_byte(c12, 77) in
  let c14 = feed_byte(c13, 69) in
  let c15 = feed_byte(c14, 32) in
  let c16 = feed_byte(c15, 68) in
  let c17 = feed_byte(c16, 69) in
  let c18 = feed_byte(c17, 70) in
  let c19 = feed_byte(c18, 65) in
  let c20 = feed_byte(c19, 85) in
  let c21 = feed_byte(c20, 76) in
  let c22 = feed_byte(c21, 84) in
  let c23 = feed_byte(c22, 61) in
  let c24 = feed_byte(c23, 47) in
  let c25 = feed_byte(c24, 114) in
  let c26 = feed_byte(c25, 111) in
  let c27 = feed_byte(c26, 111) in
  let c28 = feed_byte(c27, 116) in
  let c29 = feed_byte(c28, 10) in
  let c30 = feed_byte(c29, 85) in
  let c31 = feed_byte(c30, 83) in
  let c32 = feed_byte(c31, 69) in
  let c33 = feed_byte(c32, 82) in
  let c34 = feed_byte(c33, 32) in
  let c35 = feed_byte(c34, 68) in
  let c36 = feed_byte(c35, 69) in
  let c37 = feed_byte(c36, 70) in
  let c38 = feed_byte(c37, 65) in
  let c39 = feed_byte(c38, 85) in
  let c40 = feed_byte(c39, 76) in
  let c41 = feed_byte(c40, 84) in
  let c42 = feed_byte(c41, 61) in
  let c43 = feed_byte(c42, 114) in
  let c44 = feed_byte(c43, 111) in
  let c45 = feed_byte(c44, 111) in
  let c46 = feed_byte(c45, 116) in
  let c47 = feed_byte(c46, 10) in
  let c48 = feed_byte(c47, 84) in
  let c49 = feed_byte(c48, 69) in
  let c50 = feed_byte(c49, 82) in
  let c51 = feed_byte(c50, 77) in
  let c52 = feed_byte(c51, 32) in
  let c53 = feed_byte(c52, 68) in
  let c54 = feed_byte(c53, 69) in
  let c55 = feed_byte(c54, 70) in
  let c56 = feed_byte(c55, 65) in
  let c57 = feed_byte(c56, 85) in
  let c58 = feed_byte(c57, 76) in
  let c59 = feed_byte(c58, 84) in
  let c60 = feed_byte(c59, 61) in
  let c61 = feed_byte(c60, 120) in
  let c62 = feed_byte(c61, 116) in
  let c63 = feed_byte(c62, 101) in
  let c64 = feed_byte(c63, 114) in
  let c65 = feed_byte(c64, 109) in
  let c66 = feed_byte(c65, 10) in
  let c67 = feed_byte(c66, 76) in
  let c68 = feed_byte(c67, 67) in
  let c69 = feed_byte(c68, 95) in
  let c70 = feed_byte(c69, 65) in
  let c71 = feed_byte(c70, 76) in
  let c72 = feed_byte(c71, 76) in
  let c73 = feed_byte(c72, 32) in
  let c74 = feed_byte(c73, 68) in
  let c75 = feed_byte(c74, 69) in
  let c76 = feed_byte(c75, 70) in
  let c77 = feed_byte(c76, 65) in
  let c78 = feed_byte(c77, 85) in
  let c79 = feed_byte(c78, 76) in
  let c80 = feed_byte(c79, 84) in
  let c81 = feed_byte(c80, 61) in
  let c82 = feed_byte(c81, 67) in
  let c83 = feed_byte(c82, 10) in
  let fin = finish_eof(c83) in
  w(fin, 3019, r(fin, 0) == 0 ? 1 : 0);

fn vec_20(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 112) in
  let c1 = feed_byte(c0, 97) in
  let c2 = feed_byte(c1, 116) in
  let c3 = feed_byte(c2, 104) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 47) in
  let c14 = feed_byte(c13, 117) in
  let c15 = feed_byte(c14, 115) in
  let c16 = feed_byte(c15, 114) in
  let c17 = feed_byte(c16, 47) in
  let c18 = feed_byte(c17, 98) in
  let c19 = feed_byte(c18, 105) in
  let c20 = feed_byte(c19, 110) in
  let c21 = feed_byte(c20, 10) in
  let fin = finish_eof(c21) in
  w(fin, 3020, r(fin, 0) == 2 ? 1 : 0);

fn vec_21(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 97) in
  let c2 = feed_byte(c1, 116) in
  let c3 = feed_byte(c2, 104) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 47) in
  let c14 = feed_byte(c13, 117) in
  let c15 = feed_byte(c14, 115) in
  let c16 = feed_byte(c15, 114) in
  let c17 = feed_byte(c16, 47) in
  let c18 = feed_byte(c17, 98) in
  let c19 = feed_byte(c18, 105) in
  let c20 = feed_byte(c19, 110) in
  let c21 = feed_byte(c20, 10) in
  let fin = finish_eof(c21) in
  w(fin, 3021, r(fin, 0) == 2 ? 1 : 0);

fn vec_22(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 49) in
  let c1 = feed_byte(c0, 86) in
  let c2 = feed_byte(c1, 65) in
  let c3 = feed_byte(c2, 82) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 120) in
  let c14 = feed_byte(c13, 10) in
  let fin = finish_eof(c14) in
  w(fin, 3022, r(fin, 0) == 2 ? 1 : 0);

fn vec_23(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 77) in
  let c1 = feed_byte(c0, 89) in
  let c2 = feed_byte(c1, 45) in
  let c3 = feed_byte(c2, 86) in
  let c4 = feed_byte(c3, 65) in
  let c5 = feed_byte(c4, 82) in
  let c6 = feed_byte(c5, 32) in
  let c7 = feed_byte(c6, 68) in
  let c8 = feed_byte(c7, 69) in
  let c9 = feed_byte(c8, 70) in
  let c10 = feed_byte(c9, 65) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 76) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 61) in
  let c15 = feed_byte(c14, 120) in
  let c16 = feed_byte(c15, 10) in
  let fin = finish_eof(c16) in
  w(fin, 3023, r(fin, 0) == 2 ? 1 : 0);

fn vec_24(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 77) in
  let c1 = feed_byte(c0, 89) in
  let c2 = feed_byte(c1, 46) in
  let c3 = feed_byte(c2, 86) in
  let c4 = feed_byte(c3, 65) in
  let c5 = feed_byte(c4, 82) in
  let c6 = feed_byte(c5, 32) in
  let c7 = feed_byte(c6, 68) in
  let c8 = feed_byte(c7, 69) in
  let c9 = feed_byte(c8, 70) in
  let c10 = feed_byte(c9, 65) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 76) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 61) in
  let c15 = feed_byte(c14, 120) in
  let c16 = feed_byte(c15, 10) in
  let fin = finish_eof(c16) in
  w(fin, 3024, r(fin, 0) == 2 ? 1 : 0);

fn vec_25(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 61) in
  let c1 = feed_byte(c0, 102) in
  let c2 = feed_byte(c1, 111) in
  let c3 = feed_byte(c2, 111) in
  let c4 = feed_byte(c3, 10) in
  let fin = finish_eof(c4) in
  w(fin, 3025, r(fin, 0) == 2 ? 1 : 0);

fn vec_26(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 61) in
  let c5 = feed_byte(c4, 47) in
  let c6 = feed_byte(c5, 117) in
  let c7 = feed_byte(c6, 115) in
  let c8 = feed_byte(c7, 114) in
  let c9 = feed_byte(c8, 47) in
  let c10 = feed_byte(c9, 98) in
  let c11 = feed_byte(c10, 105) in
  let c12 = feed_byte(c11, 110) in
  let c13 = feed_byte(c12, 10) in
  let fin = finish_eof(c13) in
  w(fin, 3026, r(fin, 0) == 2 ? 1 : 0);

fn vec_27(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 86) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 76) in
  let c8 = feed_byte(c7, 85) in
  let c9 = feed_byte(c8, 69) in
  let c10 = feed_byte(c9, 61) in
  let c11 = feed_byte(c10, 47) in
  let c12 = feed_byte(c11, 117) in
  let c13 = feed_byte(c12, 115) in
  let c14 = feed_byte(c13, 114) in
  let c15 = feed_byte(c14, 47) in
  let c16 = feed_byte(c15, 98) in
  let c17 = feed_byte(c16, 105) in
  let c18 = feed_byte(c17, 110) in
  let c19 = feed_byte(c18, 10) in
  let fin = finish_eof(c19) in
  w(fin, 3027, r(fin, 0) == 3 ? 1 : 0);

fn vec_28(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 10) in
  let fin = finish_eof(c12) in
  w(fin, 3028, r(fin, 0) == 3 ? 1 : 0);

fn vec_29(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 79) in
  let c6 = feed_byte(c5, 86) in
  let c7 = feed_byte(c6, 69) in
  let c8 = feed_byte(c7, 82) in
  let c9 = feed_byte(c8, 82) in
  let c10 = feed_byte(c9, 73) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 69) in
  let fin = finish_eof(c12) in
  w(fin, 3029, r(fin, 0) == 3 ? 1 : 0);

fn vec_30(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 100) in
  let c6 = feed_byte(c5, 101) in
  let c7 = feed_byte(c6, 102) in
  let c8 = feed_byte(c7, 97) in
  let c9 = feed_byte(c8, 117) in
  let c10 = feed_byte(c9, 108) in
  let c11 = feed_byte(c10, 116) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 47) in
  let c14 = feed_byte(c13, 98) in
  let c15 = feed_byte(c14, 105) in
  let c16 = feed_byte(c15, 110) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3030, r(fin, 0) == 3 ? 1 : 0);

fn vec_31(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 47) in
  let c6 = feed_byte(c5, 98) in
  let c7 = feed_byte(c6, 105) in
  let c8 = feed_byte(c7, 110) in
  let c9 = feed_byte(c8, 10) in
  let fin = finish_eof(c9) in
  w(fin, 3031, r(fin, 0) == 3 ? 1 : 0);

fn vec_32(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 47) in
  let c14 = feed_byte(c13, 98) in
  let c15 = feed_byte(c14, 105) in
  let c16 = feed_byte(c15, 110) in
  let c17 = feed_byte(c16, 32) in
  let c18 = feed_byte(c17, 68) in
  let c19 = feed_byte(c18, 69) in
  let c20 = feed_byte(c19, 70) in
  let c21 = feed_byte(c20, 65) in
  let c22 = feed_byte(c21, 85) in
  let c23 = feed_byte(c22, 76) in
  let c24 = feed_byte(c23, 84) in
  let c25 = feed_byte(c24, 61) in
  let c26 = feed_byte(c25, 47) in
  let c27 = feed_byte(c26, 117) in
  let c28 = feed_byte(c27, 115) in
  let c29 = feed_byte(c28, 114) in
  let c30 = feed_byte(c29, 47) in
  let c31 = feed_byte(c30, 98) in
  let c32 = feed_byte(c31, 105) in
  let c33 = feed_byte(c32, 110) in
  let c34 = feed_byte(c33, 10) in
  let fin = finish_eof(c34) in
  w(fin, 3032, r(fin, 0) == 4 ? 1 : 0);

fn vec_33(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 79) in
  let c6 = feed_byte(c5, 86) in
  let c7 = feed_byte(c6, 69) in
  let c8 = feed_byte(c7, 82) in
  let c9 = feed_byte(c8, 82) in
  let c10 = feed_byte(c9, 73) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 61) in
  let c14 = feed_byte(c13, 47) in
  let c15 = feed_byte(c14, 98) in
  let c16 = feed_byte(c15, 105) in
  let c17 = feed_byte(c16, 110) in
  let c18 = feed_byte(c17, 32) in
  let c19 = feed_byte(c18, 79) in
  let c20 = feed_byte(c19, 86) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 82) in
  let c23 = feed_byte(c22, 82) in
  let c24 = feed_byte(c23, 73) in
  let c25 = feed_byte(c24, 68) in
  let c26 = feed_byte(c25, 69) in
  let c27 = feed_byte(c26, 61) in
  let c28 = feed_byte(c27, 47) in
  let c29 = feed_byte(c28, 115) in
  let c30 = feed_byte(c29, 98) in
  let c31 = feed_byte(c30, 105) in
  let c32 = feed_byte(c31, 110) in
  let c33 = feed_byte(c32, 10) in
  let fin = finish_eof(c33) in
  w(fin, 3033, r(fin, 0) == 4 ? 1 : 0);

fn vec_34(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 72) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 70) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 76) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 47) in
  let c14 = feed_byte(c13, 98) in
  let c15 = feed_byte(c14, 105) in
  let c16 = feed_byte(c15, 110) in
  let c17 = feed_byte(c16, 10) in
  let c18 = feed_byte(c17, 80) in
  let c19 = feed_byte(c18, 65) in
  let c20 = feed_byte(c19, 84) in
  let c21 = feed_byte(c20, 72) in
  let c22 = feed_byte(c21, 32) in
  let c23 = feed_byte(c22, 68) in
  let c24 = feed_byte(c23, 69) in
  let c25 = feed_byte(c24, 70) in
  let c26 = feed_byte(c25, 65) in
  let c27 = feed_byte(c26, 85) in
  let c28 = feed_byte(c27, 76) in
  let c29 = feed_byte(c28, 84) in
  let c30 = feed_byte(c29, 61) in
  let c31 = feed_byte(c30, 47) in
  let c32 = feed_byte(c31, 117) in
  let c33 = feed_byte(c32, 115) in
  let c34 = feed_byte(c33, 114) in
  let c35 = feed_byte(c34, 47) in
  let c36 = feed_byte(c35, 98) in
  let c37 = feed_byte(c36, 105) in
  let c38 = feed_byte(c37, 110) in
  let c39 = feed_byte(c38, 10) in
  let fin = finish_eof(c39) in
  w(fin, 3034, r(fin, 0) == 5 ? 1 : 0);

fn vec_35(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 77) in
  let c1 = feed_byte(c0, 89) in
  let c2 = feed_byte(c1, 95) in
  let c3 = feed_byte(c2, 70) in
  let c4 = feed_byte(c3, 76) in
  let c5 = feed_byte(c4, 65) in
  let c6 = feed_byte(c5, 71) in
  let c7 = feed_byte(c6, 10) in
  let c8 = feed_byte(c7, 77) in
  let c9 = feed_byte(c8, 89) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 76) in
  let c13 = feed_byte(c12, 65) in
  let c14 = feed_byte(c13, 71) in
  let c15 = feed_byte(c14, 10) in
  let fin = finish_eof(c15) in
  w(fin, 3035, r(fin, 0) == 5 ? 1 : 0);

fn vec_36(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 77) in
  let c1 = feed_byte(c0, 89) in
  let c2 = feed_byte(c1, 95) in
  let c3 = feed_byte(c2, 70) in
  let c4 = feed_byte(c3, 76) in
  let c5 = feed_byte(c4, 65) in
  let c6 = feed_byte(c5, 71) in
  let c7 = feed_byte(c6, 10) in
  let c8 = feed_byte(c7, 77) in
  let c9 = feed_byte(c8, 89) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 76) in
  let c13 = feed_byte(c12, 65) in
  let c14 = feed_byte(c13, 71) in
  let fin = finish_eof(c14) in
  w(fin, 3036, r(fin, 0) == 5 ? 1 : 0);

fn vec_37(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 84) in
  let c1 = feed_byte(c0, 90) in
  let c2 = feed_byte(c1, 32) in
  let c3 = feed_byte(c2, 68) in
  let c4 = feed_byte(c3, 69) in
  let c5 = feed_byte(c4, 70) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 76) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 61) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 67) in
  let c14 = feed_byte(c13, 13) in
  let c15 = feed_byte(c14, 10) in
  let c16 = feed_byte(c15, 84) in
  let c17 = feed_byte(c16, 90) in
  let c18 = feed_byte(c17, 32) in
  let c19 = feed_byte(c18, 68) in
  let c20 = feed_byte(c19, 69) in
  let c21 = feed_byte(c20, 70) in
  let c22 = feed_byte(c21, 65) in
  let c23 = feed_byte(c22, 85) in
  let c24 = feed_byte(c23, 76) in
  let c25 = feed_byte(c24, 84) in
  let c26 = feed_byte(c25, 61) in
  let c27 = feed_byte(c26, 71) in
  let c28 = feed_byte(c27, 77) in
  let c29 = feed_byte(c28, 84) in
  let c30 = feed_byte(c29, 13) in
  let c31 = feed_byte(c30, 10) in
  let fin = finish_eof(c31) in
  w(fin, 3037, r(fin, 0) == 5 ? 1 : 0);

fn vec_38(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 71) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 69) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 73) in
  let c6 = feed_byte(c5, 78) in
  let c7 = feed_byte(c6, 71) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 68) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 65) in
  let c13 = feed_byte(c12, 85) in
  let c14 = feed_byte(c13, 76) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 34) in
  let c18 = feed_byte(c17, 104) in
  let c19 = feed_byte(c18, 101) in
  let c20 = feed_byte(c19, 108) in
  let c21 = feed_byte(c20, 108) in
  let c22 = feed_byte(c21, 111) in
  let c23 = feed_byte(c22, 10) in
  let fin = finish_eof(c23) in
  w(fin, 3038, r(fin, 0) == 7 ? 1 : 0);

fn vec_39(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 71) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 69) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 73) in
  let c6 = feed_byte(c5, 78) in
  let c7 = feed_byte(c6, 71) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 68) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 65) in
  let c13 = feed_byte(c12, 85) in
  let c14 = feed_byte(c13, 76) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 34) in
  let c18 = feed_byte(c17, 104) in
  let c19 = feed_byte(c18, 101) in
  let c20 = feed_byte(c19, 108) in
  let c21 = feed_byte(c20, 108) in
  let c22 = feed_byte(c21, 111) in
  let fin = finish_eof(c22) in
  w(fin, 3039, r(fin, 0) == 7 ? 1 : 0);

fn vec_40(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 71) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 69) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 84) in
  let c5 = feed_byte(c4, 73) in
  let c6 = feed_byte(c5, 78) in
  let c7 = feed_byte(c6, 71) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 68) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 70) in
  let c12 = feed_byte(c11, 65) in
  let c13 = feed_byte(c12, 85) in
  let c14 = feed_byte(c13, 76) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 34) in
  let c18 = feed_byte(c17, 104) in
  let c19 = feed_byte(c18, 101) in
  let c20 = feed_byte(c19, 108) in
  let c21 = feed_byte(c20, 108) in
  let c22 = feed_byte(c21, 111) in
  let c23 = feed_byte(c22, 34) in
  let c24 = feed_byte(c23, 101) in
  let c25 = feed_byte(c24, 120) in
  let c26 = feed_byte(c25, 116) in
  let c27 = feed_byte(c26, 114) in
  let c28 = feed_byte(c27, 97) in
  let c29 = feed_byte(c28, 10) in
  let fin = finish_eof(c29) in
  w(fin, 3040, r(fin, 0) == 8 ? 1 : 0);

fn vec_41(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 84) in
  let c1 = feed_byte(c0, 90) in
  let c2 = feed_byte(c1, 32) in
  let c3 = feed_byte(c2, 68) in
  let c4 = feed_byte(c3, 69) in
  let c5 = feed_byte(c4, 70) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 76) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 61) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 67) in
  let c14 = feed_byte(c13, 13) in
  let c15 = feed_byte(c14, 76) in
  let c16 = feed_byte(c15, 65) in
  let c17 = feed_byte(c16, 78) in
  let c18 = feed_byte(c17, 71) in
  let c19 = feed_byte(c18, 32) in
  let c20 = feed_byte(c19, 68) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 70) in
  let c23 = feed_byte(c22, 65) in
  let c24 = feed_byte(c23, 85) in
  let c25 = feed_byte(c24, 76) in
  let c26 = feed_byte(c25, 84) in
  let c27 = feed_byte(c26, 61) in
  let c28 = feed_byte(c27, 67) in
  let c29 = feed_byte(c28, 10) in
  let fin = finish_eof(c29) in
  w(fin, 3041, r(fin, 0) == 9 ? 1 : 0);

fn vec_42(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 84) in
  let c1 = feed_byte(c0, 90) in
  let c2 = feed_byte(c1, 32) in
  let c3 = feed_byte(c2, 68) in
  let c4 = feed_byte(c3, 69) in
  let c5 = feed_byte(c4, 70) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 76) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 61) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 0) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 67) in
  let c15 = feed_byte(c14, 10) in
  let fin = finish_eof(c15) in
  w(fin, 3042, r(fin, 0) == 1 ? 1 : 0);

fn vec_43(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 84) in
  let c1 = feed_byte(c0, 90) in
  let c2 = feed_byte(c1, 32) in
  let c3 = feed_byte(c2, 68) in
  let c4 = feed_byte(c3, 69) in
  let c5 = feed_byte(c4, 70) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 76) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 61) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 67) in
  let c14 = feed_byte(c13, 127) in
  let c15 = feed_byte(c14, 10) in
  let fin = finish_eof(c15) in
  w(fin, 3043, r(fin, 0) == 1 ? 1 : 0);

fn tests_g0(s:ints) -> ints =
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

fn tests_g1(s:ints) -> ints =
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

fn tests_g2(s:ints) -> ints =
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

fn tests_g3(s:ints) -> ints =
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
  let t0 = tests_g0(s) in
  let t1 = tests_g1(t0) in
  let t2 = tests_g2(t1) in
  let t3 = tests_g3(t2) in
  let u0 = w(t3, 16000, 0) in
  let u1 = w(u0, 16001, 0) in
  let u2 = w(u1, 16002, 44) in
  let u3 = w(u2, 16003, 0) in
  let u4 = w(u3, 16004, 0) in
  let u5 = w(u4, 16005, 1) in
  let u6 = w(u5, 16006, 1346719318) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);
