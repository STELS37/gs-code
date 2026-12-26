// default_nss_etc_hdr_pure_gs_gate.gs
// Standalone pure-GS zero-libc static ELF64 Debian/Ubuntu /etc/default/nss validator gate.
// Allowlisted keys: NETID_AUTHORITATIVE, SERVICES_AUTHORITATIVE, SETENT_BATCH_READ,
//   ADJUNCT_AS_SHADOW, PASSWD_USE_HESIOD, GROUP_USE_HESIOD, INITGROUPS_DYNAGROUP,
//   ALIASES_USE_NIS, RPC_USE_NIS, PROTOCOLS_USE_NIS, ETHERS_USE_NIS, NETMASKS_USE_NIS.
// Supports: KEY=VALUE, KEY="VALUE", # full-line comments, blank lines, LF/CRLF.
// Duplicate key rejection via staged pending key bit (slot 6) flushed into seen_mask (slot 5) on EOL.
// Rejects: unknown keys, duplicate keys, missing '=', empty values, unclosed quotes,
//          trailing garbage after closing quote, spaces in unquoted values,
//          bare CR, control bytes, DEL.
// Magic: 1145983827 ("DNSS")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn hstep(h:int, b:int) -> int = ((h * 31) + b) % 1000003;
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_upper(b:int) -> int = (b >= 65 && b <= 90) ? 1 : 0;
fn is_key_ch(b:int) -> int = (is_upper(b) == 1 || b == 95) ? 1 : 0;
fn is_unq_ch(b:int) -> int = (b >= 33 && b <= 126 && b != 34 && b != 39 && b != 92 && b != 35) ? 1 : 0;
fn is_q_ch(b:int) -> int = (b >= 32 && b <= 126 && b != 34 && b != 92) ? 1 : 0;
fn is_bad_ctrl(b:int) -> int = ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn key_id(hv:int, n:int) -> int =
  (n == 19 && hv == 220661) ? 1 :
  (n == 22 && hv == 431088) ? 2 :
  (n == 17 && hv == 226944) ? 3 :
  (n == 17 && hv == 696544) ? 4 :
  (n == 17 && hv == 169286) ? 5 :
  (n == 16 && hv == 743106) ? 6 :
  (n == 20 && hv == 155648) ? 7 :
  (n == 15 && hv == 112387) ? 8 :
  (n == 11 && hv == 841980) ? 9 :
  (n == 17 && hv == 949154) ? 10 :
  (n == 14 && hv == 201111) ? 11 :
  (n == 16 && hv == 486004) ? 12 :
  0;

fn bit_of(kid:int) -> int = (kid >= 1 && kid <= 12) ? (1 << (kid - 1)) : 0;

fn reset_st(s:ints) -> ints =
  let s0 = w(s, 0, 0) in
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 0) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  w(s5, 6, 0);

fn feed_byte(s:ints, b:int) -> ints =
  let err = r(s, 0) in
  let ph = r(s, 1) in
  let hv = r(s, 2) in
  let ln = r(s, 3) in
  let scr = r(s, 4) in
  let seen = r(s, 5) in
  let pbit = r(s, 6) in
  let bad_ctrl = is_bad_ctrl(b) in
  let is_cr = (b == 13) ? 1 : 0 in
  let is_lf = (b == 10) ? 1 : 0 in
  let bare_cr = (scr == 1 && is_lf == 0) ? 1 : 0 in
  let n_err_pre = bad_ctrl == 1 ? 1 : bare_cr == 1 ? 9 : 0 in
  let eol_err = (ph == 1) ? 3 : (ph == 2) ? 4 : (ph == 4) ? 7 : 0 in
  let eol_commit = (ph == 3 || ph == 5 || ph == 6) ? 1 : 0 in
  let ws = is_ws(b) in
  let is_eq = (b == 61) ? 1 : 0 in
  let is_dq = (b == 34) ? 1 : 0 in
  let is_hash = (b == 35) ? 1 : 0 in
  let p0_ph = ws == 1 ? 0 : is_hash == 1 ? 7 : is_key_ch(b) == 1 ? 1 : 0 in
  let p0_err = (ws == 1 || is_hash == 1 || is_key_ch(b) == 1) ? 0 : 2 in
  let p0_hv = is_key_ch(b) == 1 ? hstep(0, b) : 0 in
  let p0_ln = is_key_ch(b) == 1 ? 1 : 0 in
  let k_cont = (is_key_ch(b) == 1 && ln < 32) ? 1 : 0 in
  let k_kid = key_id(hv, ln) in
  let k_bit = bit_of(k_kid) in
  let k_dup = (is_eq == 1 && k_kid != 0 && (seen & k_bit) != 0) ? 1 : 0 in
  let p1_ph = k_cont == 1 ? 1 : is_eq == 1 ? 2 : 0 in
  let p1_err = k_cont == 1 ? 0 : is_eq == 1 ? (k_kid == 0 ? 2 : k_dup == 1 ? 5 : 0) : ws == 1 ? 3 : 2 in
  let p1_hv = k_cont == 1 ? hstep(hv, b) : hv in
  let p1_ln = k_cont == 1 ? (ln + 1) : ln in
  let p1_pbit = is_eq == 1 ? k_bit : pbit in
  let p2_ph = is_dq == 1 ? 4 : is_unq_ch(b) == 1 ? 3 : 0 in
  let p2_err = (is_dq == 1 || is_unq_ch(b) == 1) ? 0 : ws == 1 ? 4 : 6 in
  let p3_ph = is_unq_ch(b) == 1 ? 3 : ws == 1 ? 6 : 0 in
  let p3_err = (is_unq_ch(b) == 1 || ws == 1) ? 0 : 6 in
  let p4_ph = is_dq == 1 ? 5 : is_q_ch(b) == 1 ? 4 : 0 in
  let p4_err = (is_dq == 1 || is_q_ch(b) == 1) ? 0 : 6 in
  let p5_ph = ws == 1 ? 5 : 0 in
  let p5_err = ws == 1 ? 0 : 8 in
  let p6_ph = ws == 1 ? 6 : 0 in
  let p6_err = ws == 1 ? 0 : 6 in
  let c_ph = ph == 0 ? p0_ph : ph == 1 ? p1_ph : ph == 2 ? p2_ph : ph == 3 ? p3_ph : ph == 4 ? p4_ph : ph == 5 ? p5_ph : ph == 6 ? p6_ph : 7 in
  let c_err = ph == 0 ? p0_err : ph == 1 ? p1_err : ph == 2 ? p2_err : ph == 3 ? p3_err : ph == 4 ? p4_err : ph == 5 ? p5_err : ph == 6 ? p6_err : 0 in
  let c_hv = ph == 0 ? p0_hv : ph == 1 ? p1_hv : 0 in
  let c_ln = ph == 0 ? p0_ln : ph == 1 ? p1_ln : 0 in
  let c_pbit = ph == 1 ? p1_pbit : pbit in
  let do_eol = is_lf in
  let do_cr = (is_cr == 1 && bare_cr == 0 && bad_ctrl == 0) ? 1 : 0 in
  let f_err = err != 0 ? err : n_err_pre != 0 ? n_err_pre : do_cr == 1 ? 0 : do_eol == 1 ? eol_err : c_err in
  let f_ph = err != 0 ? ph : do_cr == 1 ? ph : do_eol == 1 ? 0 : c_ph in
  let f_hv = err != 0 ? hv : (do_cr == 1 || do_eol == 1) ? 0 : c_hv in
  let f_ln = err != 0 ? ln : (do_cr == 1 || do_eol == 1) ? 0 : c_ln in
  let f_scr = err != 0 ? scr : do_cr == 1 ? 1 : 0 in
  let do_commit = (err == 0 && n_err_pre == 0 && do_eol == 1 && eol_err == 0 && eol_commit == 1) ? 1 : 0 in
  let f_seen = do_commit == 1 ? (seen | pbit) : seen in
  let f_pbit = (err != 0 || do_cr == 1) ? pbit : do_eol == 1 ? 0 : c_pbit in
  let u0 = w(s, 0, f_err) in
  let u1 = w(u0, 1, f_ph) in
  let u2 = w(u1, 2, f_hv) in
  let u3 = w(u2, 3, f_ln) in
  let u4 = w(u3, 4, f_scr) in
  let u5 = w(u4, 5, f_seen) in
  w(u5, 6, f_pbit);

fn finish_eof(s:ints) -> ints =
  let err = r(s, 0) in
  let scr = r(s, 4) in
  let ph = r(s, 1) in
  let eol_err = (scr == 1) ? 9 : (ph == 1) ? 3 : (ph == 2) ? 4 : (ph == 4) ? 7 : 0 in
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
  let c7 = feed_byte(c6, 100) in
  let c8 = feed_byte(c7, 101) in
  let c9 = feed_byte(c8, 102) in
  let c10 = feed_byte(c9, 97) in
  let c11 = feed_byte(c10, 117) in
  let c12 = feed_byte(c11, 108) in
  let c13 = feed_byte(c12, 116) in
  let c14 = feed_byte(c13, 47) in
  let c15 = feed_byte(c14, 110) in
  let c16 = feed_byte(c15, 115) in
  let c17 = feed_byte(c16, 115) in
  let c18 = feed_byte(c17, 10) in
  let fin = finish_eof(c18) in
  w(fin, 3003, r(fin, 0) == 0 ? 1 : 0);

fn vec_4(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 32) in
  let c1 = feed_byte(c0, 32) in
  let c2 = feed_byte(c1, 9) in
  let c3 = feed_byte(c2, 35) in
  let c4 = feed_byte(c3, 32) in
  let c5 = feed_byte(c4, 110) in
  let c6 = feed_byte(c5, 115) in
  let c7 = feed_byte(c6, 115) in
  let c8 = feed_byte(c7, 32) in
  let c9 = feed_byte(c8, 100) in
  let c10 = feed_byte(c9, 101) in
  let c11 = feed_byte(c10, 102) in
  let c12 = feed_byte(c11, 97) in
  let c13 = feed_byte(c12, 117) in
  let c14 = feed_byte(c13, 108) in
  let c15 = feed_byte(c14, 116) in
  let c16 = feed_byte(c15, 115) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3004, r(fin, 0) == 0 ? 1 : 0);

fn vec_5(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 78) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 73) in
  let c4 = feed_byte(c3, 68) in
  let c5 = feed_byte(c4, 95) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 84) in
  let c9 = feed_byte(c8, 72) in
  let c10 = feed_byte(c9, 79) in
  let c11 = feed_byte(c10, 82) in
  let c12 = feed_byte(c11, 73) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 73) in
  let c17 = feed_byte(c16, 86) in
  let c18 = feed_byte(c17, 69) in
  let c19 = feed_byte(c18, 61) in
  let c20 = feed_byte(c19, 84) in
  let c21 = feed_byte(c20, 82) in
  let c22 = feed_byte(c21, 85) in
  let c23 = feed_byte(c22, 69) in
  let c24 = feed_byte(c23, 10) in
  let fin = finish_eof(c24) in
  w(fin, 3005, r(fin, 0) == 0 ? 1 : 0);

fn vec_6(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 78) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 73) in
  let c4 = feed_byte(c3, 68) in
  let c5 = feed_byte(c4, 95) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 84) in
  let c9 = feed_byte(c8, 72) in
  let c10 = feed_byte(c9, 79) in
  let c11 = feed_byte(c10, 82) in
  let c12 = feed_byte(c11, 73) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 73) in
  let c17 = feed_byte(c16, 86) in
  let c18 = feed_byte(c17, 69) in
  let c19 = feed_byte(c18, 61) in
  let c20 = feed_byte(c19, 70) in
  let c21 = feed_byte(c20, 65) in
  let c22 = feed_byte(c21, 76) in
  let c23 = feed_byte(c22, 83) in
  let c24 = feed_byte(c23, 69) in
  let fin = finish_eof(c24) in
  w(fin, 3006, r(fin, 0) == 0 ? 1 : 0);

fn vec_7(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 83) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 82) in
  let c3 = feed_byte(c2, 86) in
  let c4 = feed_byte(c3, 73) in
  let c5 = feed_byte(c4, 67) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 83) in
  let c8 = feed_byte(c7, 95) in
  let c9 = feed_byte(c8, 65) in
  let c10 = feed_byte(c9, 85) in
  let c11 = feed_byte(c10, 84) in
  let c12 = feed_byte(c11, 72) in
  let c13 = feed_byte(c12, 79) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 73) in
  let c16 = feed_byte(c15, 84) in
  let c17 = feed_byte(c16, 65) in
  let c18 = feed_byte(c17, 84) in
  let c19 = feed_byte(c18, 73) in
  let c20 = feed_byte(c19, 86) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 61) in
  let c23 = feed_byte(c22, 84) in
  let c24 = feed_byte(c23, 82) in
  let c25 = feed_byte(c24, 85) in
  let c26 = feed_byte(c25, 69) in
  let c27 = feed_byte(c26, 10) in
  let fin = finish_eof(c27) in
  w(fin, 3007, r(fin, 0) == 0 ? 1 : 0);

fn vec_8(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 83) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 78) in
  let c5 = feed_byte(c4, 84) in
  let c6 = feed_byte(c5, 95) in
  let c7 = feed_byte(c6, 66) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 84) in
  let c10 = feed_byte(c9, 67) in
  let c11 = feed_byte(c10, 72) in
  let c12 = feed_byte(c11, 95) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 69) in
  let c15 = feed_byte(c14, 65) in
  let c16 = feed_byte(c15, 68) in
  let c17 = feed_byte(c16, 61) in
  let c18 = feed_byte(c17, 84) in
  let c19 = feed_byte(c18, 82) in
  let c20 = feed_byte(c19, 85) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 10) in
  let fin = finish_eof(c22) in
  w(fin, 3008, r(fin, 0) == 0 ? 1 : 0);

fn vec_9(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 65) in
  let c1 = feed_byte(c0, 68) in
  let c2 = feed_byte(c1, 74) in
  let c3 = feed_byte(c2, 85) in
  let c4 = feed_byte(c3, 78) in
  let c5 = feed_byte(c4, 67) in
  let c6 = feed_byte(c5, 84) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 65) in
  let c9 = feed_byte(c8, 83) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 83) in
  let c12 = feed_byte(c11, 72) in
  let c13 = feed_byte(c12, 65) in
  let c14 = feed_byte(c13, 68) in
  let c15 = feed_byte(c14, 79) in
  let c16 = feed_byte(c15, 87) in
  let c17 = feed_byte(c16, 61) in
  let c18 = feed_byte(c17, 70) in
  let c19 = feed_byte(c18, 65) in
  let c20 = feed_byte(c19, 76) in
  let c21 = feed_byte(c20, 83) in
  let c22 = feed_byte(c21, 69) in
  let c23 = feed_byte(c22, 10) in
  let fin = finish_eof(c23) in
  w(fin, 3009, r(fin, 0) == 0 ? 1 : 0);

fn vec_10(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 65) in
  let c2 = feed_byte(c1, 83) in
  let c3 = feed_byte(c2, 83) in
  let c4 = feed_byte(c3, 87) in
  let c5 = feed_byte(c4, 68) in
  let c6 = feed_byte(c5, 95) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 69) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 72) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 83) in
  let c14 = feed_byte(c13, 73) in
  let c15 = feed_byte(c14, 79) in
  let c16 = feed_byte(c15, 68) in
  let c17 = feed_byte(c16, 61) in
  let c18 = feed_byte(c17, 70) in
  let c19 = feed_byte(c18, 65) in
  let c20 = feed_byte(c19, 76) in
  let c21 = feed_byte(c20, 83) in
  let c22 = feed_byte(c21, 69) in
  let c23 = feed_byte(c22, 10) in
  let fin = finish_eof(c23) in
  w(fin, 3010, r(fin, 0) == 0 ? 1 : 0);

fn vec_11(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 71) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 79) in
  let c3 = feed_byte(c2, 85) in
  let c4 = feed_byte(c3, 80) in
  let c5 = feed_byte(c4, 95) in
  let c6 = feed_byte(c5, 85) in
  let c7 = feed_byte(c6, 83) in
  let c8 = feed_byte(c7, 69) in
  let c9 = feed_byte(c8, 95) in
  let c10 = feed_byte(c9, 72) in
  let c11 = feed_byte(c10, 69) in
  let c12 = feed_byte(c11, 83) in
  let c13 = feed_byte(c12, 73) in
  let c14 = feed_byte(c13, 79) in
  let c15 = feed_byte(c14, 68) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 70) in
  let c18 = feed_byte(c17, 65) in
  let c19 = feed_byte(c18, 76) in
  let c20 = feed_byte(c19, 83) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 10) in
  let fin = finish_eof(c22) in
  w(fin, 3011, r(fin, 0) == 0 ? 1 : 0);

fn vec_12(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 73) in
  let c1 = feed_byte(c0, 78) in
  let c2 = feed_byte(c1, 73) in
  let c3 = feed_byte(c2, 84) in
  let c4 = feed_byte(c3, 71) in
  let c5 = feed_byte(c4, 82) in
  let c6 = feed_byte(c5, 79) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 80) in
  let c9 = feed_byte(c8, 83) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 68) in
  let c12 = feed_byte(c11, 89) in
  let c13 = feed_byte(c12, 78) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 71) in
  let c16 = feed_byte(c15, 82) in
  let c17 = feed_byte(c16, 79) in
  let c18 = feed_byte(c17, 85) in
  let c19 = feed_byte(c18, 80) in
  let c20 = feed_byte(c19, 61) in
  let c21 = feed_byte(c20, 84) in
  let c22 = feed_byte(c21, 82) in
  let c23 = feed_byte(c22, 85) in
  let c24 = feed_byte(c23, 69) in
  let c25 = feed_byte(c24, 10) in
  let fin = finish_eof(c25) in
  w(fin, 3012, r(fin, 0) == 0 ? 1 : 0);

fn vec_13(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 65) in
  let c1 = feed_byte(c0, 76) in
  let c2 = feed_byte(c1, 73) in
  let c3 = feed_byte(c2, 65) in
  let c4 = feed_byte(c3, 83) in
  let c5 = feed_byte(c4, 69) in
  let c6 = feed_byte(c5, 83) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 85) in
  let c9 = feed_byte(c8, 83) in
  let c10 = feed_byte(c9, 69) in
  let c11 = feed_byte(c10, 95) in
  let c12 = feed_byte(c11, 78) in
  let c13 = feed_byte(c12, 73) in
  let c14 = feed_byte(c13, 83) in
  let c15 = feed_byte(c14, 61) in
  let c16 = feed_byte(c15, 70) in
  let c17 = feed_byte(c16, 65) in
  let c18 = feed_byte(c17, 76) in
  let c19 = feed_byte(c18, 83) in
  let c20 = feed_byte(c19, 69) in
  let c21 = feed_byte(c20, 10) in
  let fin = finish_eof(c21) in
  w(fin, 3013, r(fin, 0) == 0 ? 1 : 0);

fn vec_14(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 70) in
  let c13 = feed_byte(c12, 65) in
  let c14 = feed_byte(c13, 76) in
  let c15 = feed_byte(c14, 83) in
  let c16 = feed_byte(c15, 69) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3014, r(fin, 0) == 0 ? 1 : 0);

fn vec_15(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 80) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 79) in
  let c3 = feed_byte(c2, 84) in
  let c4 = feed_byte(c3, 79) in
  let c5 = feed_byte(c4, 67) in
  let c6 = feed_byte(c5, 79) in
  let c7 = feed_byte(c6, 76) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 95) in
  let c10 = feed_byte(c9, 85) in
  let c11 = feed_byte(c10, 83) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 95) in
  let c14 = feed_byte(c13, 78) in
  let c15 = feed_byte(c14, 73) in
  let c16 = feed_byte(c15, 83) in
  let c17 = feed_byte(c16, 61) in
  let c18 = feed_byte(c17, 84) in
  let c19 = feed_byte(c18, 82) in
  let c20 = feed_byte(c19, 85) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 10) in
  let fin = finish_eof(c22) in
  w(fin, 3015, r(fin, 0) == 0 ? 1 : 0);

fn vec_16(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 69) in
  let c1 = feed_byte(c0, 84) in
  let c2 = feed_byte(c1, 72) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 82) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 95) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 69) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 78) in
  let c12 = feed_byte(c11, 73) in
  let c13 = feed_byte(c12, 83) in
  let c14 = feed_byte(c13, 61) in
  let c15 = feed_byte(c14, 34) in
  let c16 = feed_byte(c15, 70) in
  let c17 = feed_byte(c16, 65) in
  let c18 = feed_byte(c17, 76) in
  let c19 = feed_byte(c18, 83) in
  let c20 = feed_byte(c19, 69) in
  let c21 = feed_byte(c20, 34) in
  let c22 = feed_byte(c21, 10) in
  let fin = finish_eof(c22) in
  w(fin, 3016, r(fin, 0) == 0 ? 1 : 0);

fn vec_17(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 78) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 77) in
  let c4 = feed_byte(c3, 65) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 75) in
  let c7 = feed_byte(c6, 83) in
  let c8 = feed_byte(c7, 95) in
  let c9 = feed_byte(c8, 85) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 69) in
  let c12 = feed_byte(c11, 95) in
  let c13 = feed_byte(c12, 78) in
  let c14 = feed_byte(c13, 73) in
  let c15 = feed_byte(c14, 83) in
  let c16 = feed_byte(c15, 61) in
  let c17 = feed_byte(c16, 34) in
  let c18 = feed_byte(c17, 84) in
  let c19 = feed_byte(c18, 82) in
  let c20 = feed_byte(c19, 85) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 34) in
  let c23 = feed_byte(c22, 10) in
  let fin = finish_eof(c23) in
  w(fin, 3017, r(fin, 0) == 0 ? 1 : 0);

fn vec_18(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 13) in
  let c17 = feed_byte(c16, 10) in
  let c18 = feed_byte(c17, 69) in
  let c19 = feed_byte(c18, 84) in
  let c20 = feed_byte(c19, 72) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 82) in
  let c23 = feed_byte(c22, 83) in
  let c24 = feed_byte(c23, 95) in
  let c25 = feed_byte(c24, 85) in
  let c26 = feed_byte(c25, 83) in
  let c27 = feed_byte(c26, 69) in
  let c28 = feed_byte(c27, 95) in
  let c29 = feed_byte(c28, 78) in
  let c30 = feed_byte(c29, 73) in
  let c31 = feed_byte(c30, 83) in
  let c32 = feed_byte(c31, 61) in
  let c33 = feed_byte(c32, 70) in
  let c34 = feed_byte(c33, 65) in
  let c35 = feed_byte(c34, 76) in
  let c36 = feed_byte(c35, 83) in
  let c37 = feed_byte(c36, 69) in
  let c38 = feed_byte(c37, 13) in
  let c39 = feed_byte(c38, 10) in
  let fin = finish_eof(c39) in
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
  let c11 = feed_byte(c10, 78) in
  let c12 = feed_byte(c11, 69) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 73) in
  let c15 = feed_byte(c14, 68) in
  let c16 = feed_byte(c15, 95) in
  let c17 = feed_byte(c16, 65) in
  let c18 = feed_byte(c17, 85) in
  let c19 = feed_byte(c18, 84) in
  let c20 = feed_byte(c19, 72) in
  let c21 = feed_byte(c20, 79) in
  let c22 = feed_byte(c21, 82) in
  let c23 = feed_byte(c22, 73) in
  let c24 = feed_byte(c23, 84) in
  let c25 = feed_byte(c24, 65) in
  let c26 = feed_byte(c25, 84) in
  let c27 = feed_byte(c26, 73) in
  let c28 = feed_byte(c27, 86) in
  let c29 = feed_byte(c28, 69) in
  let c30 = feed_byte(c29, 61) in
  let c31 = feed_byte(c30, 84) in
  let c32 = feed_byte(c31, 82) in
  let c33 = feed_byte(c32, 85) in
  let c34 = feed_byte(c33, 69) in
  let c35 = feed_byte(c34, 10) in
  let c36 = feed_byte(c35, 83) in
  let c37 = feed_byte(c36, 69) in
  let c38 = feed_byte(c37, 84) in
  let c39 = feed_byte(c38, 69) in
  let c40 = feed_byte(c39, 78) in
  let c41 = feed_byte(c40, 84) in
  let c42 = feed_byte(c41, 95) in
  let c43 = feed_byte(c42, 66) in
  let c44 = feed_byte(c43, 65) in
  let c45 = feed_byte(c44, 84) in
  let c46 = feed_byte(c45, 67) in
  let c47 = feed_byte(c46, 72) in
  let c48 = feed_byte(c47, 95) in
  let c49 = feed_byte(c48, 82) in
  let c50 = feed_byte(c49, 69) in
  let c51 = feed_byte(c50, 65) in
  let c52 = feed_byte(c51, 68) in
  let c53 = feed_byte(c52, 61) in
  let c54 = feed_byte(c53, 84) in
  let c55 = feed_byte(c54, 82) in
  let c56 = feed_byte(c55, 85) in
  let c57 = feed_byte(c56, 69) in
  let c58 = feed_byte(c57, 10) in
  let c59 = feed_byte(c58, 82) in
  let c60 = feed_byte(c59, 80) in
  let c61 = feed_byte(c60, 67) in
  let c62 = feed_byte(c61, 95) in
  let c63 = feed_byte(c62, 85) in
  let c64 = feed_byte(c63, 83) in
  let c65 = feed_byte(c64, 69) in
  let c66 = feed_byte(c65, 95) in
  let c67 = feed_byte(c66, 78) in
  let c68 = feed_byte(c67, 73) in
  let c69 = feed_byte(c68, 83) in
  let c70 = feed_byte(c69, 61) in
  let c71 = feed_byte(c70, 70) in
  let c72 = feed_byte(c71, 65) in
  let c73 = feed_byte(c72, 76) in
  let c74 = feed_byte(c73, 83) in
  let c75 = feed_byte(c74, 69) in
  let c76 = feed_byte(c75, 10) in
  let fin = finish_eof(c76) in
  w(fin, 3019, r(fin, 0) == 0 ? 1 : 0);

fn vec_20(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 70) in
  let c1 = feed_byte(c0, 79) in
  let c2 = feed_byte(c1, 79) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 66) in
  let c5 = feed_byte(c4, 65) in
  let c6 = feed_byte(c5, 82) in
  let c7 = feed_byte(c6, 61) in
  let c8 = feed_byte(c7, 84) in
  let c9 = feed_byte(c8, 82) in
  let c10 = feed_byte(c9, 85) in
  let c11 = feed_byte(c10, 69) in
  let c12 = feed_byte(c11, 10) in
  let fin = finish_eof(c12) in
  w(fin, 3020, r(fin, 0) == 2 ? 1 : 0);

fn vec_21(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 72) in
  let c1 = feed_byte(c0, 79) in
  let c2 = feed_byte(c1, 83) in
  let c3 = feed_byte(c2, 84) in
  let c4 = feed_byte(c3, 83) in
  let c5 = feed_byte(c4, 95) in
  let c6 = feed_byte(c5, 85) in
  let c7 = feed_byte(c6, 83) in
  let c8 = feed_byte(c7, 69) in
  let c9 = feed_byte(c8, 95) in
  let c10 = feed_byte(c9, 78) in
  let c11 = feed_byte(c10, 73) in
  let c12 = feed_byte(c11, 83) in
  let c13 = feed_byte(c12, 61) in
  let c14 = feed_byte(c13, 84) in
  let c15 = feed_byte(c14, 82) in
  let c16 = feed_byte(c15, 85) in
  let c17 = feed_byte(c16, 69) in
  let c18 = feed_byte(c17, 10) in
  let fin = finish_eof(c18) in
  w(fin, 3021, r(fin, 0) == 2 ? 1 : 0);

fn vec_22(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 114) in
  let c1 = feed_byte(c0, 112) in
  let c2 = feed_byte(c1, 99) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 117) in
  let c5 = feed_byte(c4, 115) in
  let c6 = feed_byte(c5, 101) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 110) in
  let c9 = feed_byte(c8, 105) in
  let c10 = feed_byte(c9, 115) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 10) in
  let fin = finish_eof(c16) in
  w(fin, 3022, r(fin, 0) == 2 ? 1 : 0);

fn vec_23(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 112) in
  let c2 = feed_byte(c1, 99) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 117) in
  let c5 = feed_byte(c4, 115) in
  let c6 = feed_byte(c5, 101) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 110) in
  let c9 = feed_byte(c8, 105) in
  let c10 = feed_byte(c9, 115) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 10) in
  let fin = finish_eof(c16) in
  w(fin, 3023, r(fin, 0) == 2 ? 1 : 0);

fn vec_24(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 49) in
  let c1 = feed_byte(c0, 82) in
  let c2 = feed_byte(c1, 80) in
  let c3 = feed_byte(c2, 67) in
  let c4 = feed_byte(c3, 95) in
  let c5 = feed_byte(c4, 85) in
  let c6 = feed_byte(c5, 83) in
  let c7 = feed_byte(c6, 69) in
  let c8 = feed_byte(c7, 95) in
  let c9 = feed_byte(c8, 78) in
  let c10 = feed_byte(c9, 73) in
  let c11 = feed_byte(c10, 83) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 69) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3024, r(fin, 0) == 2 ? 1 : 0);

fn vec_25(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 45) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 45) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 10) in
  let fin = finish_eof(c16) in
  w(fin, 3025, r(fin, 0) == 2 ? 1 : 0);

fn vec_26(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 101) in
  let c1 = feed_byte(c0, 120) in
  let c2 = feed_byte(c1, 112) in
  let c3 = feed_byte(c2, 111) in
  let c4 = feed_byte(c3, 114) in
  let c5 = feed_byte(c4, 116) in
  let c6 = feed_byte(c5, 32) in
  let c7 = feed_byte(c6, 82) in
  let c8 = feed_byte(c7, 80) in
  let c9 = feed_byte(c8, 67) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 85) in
  let c12 = feed_byte(c11, 83) in
  let c13 = feed_byte(c12, 69) in
  let c14 = feed_byte(c13, 95) in
  let c15 = feed_byte(c14, 78) in
  let c16 = feed_byte(c15, 73) in
  let c17 = feed_byte(c16, 83) in
  let c18 = feed_byte(c17, 61) in
  let c19 = feed_byte(c18, 84) in
  let c20 = feed_byte(c19, 82) in
  let c21 = feed_byte(c20, 85) in
  let c22 = feed_byte(c21, 69) in
  let c23 = feed_byte(c22, 10) in
  let fin = finish_eof(c23) in
  w(fin, 3026, r(fin, 0) == 2 ? 1 : 0);

fn vec_27(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 61) in
  let c1 = feed_byte(c0, 84) in
  let c2 = feed_byte(c1, 82) in
  let c3 = feed_byte(c2, 85) in
  let c4 = feed_byte(c3, 69) in
  let c5 = feed_byte(c4, 10) in
  let fin = finish_eof(c5) in
  w(fin, 3027, r(fin, 0) == 2 ? 1 : 0);

fn vec_28(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 10) in
  let fin = finish_eof(c11) in
  w(fin, 3028, r(fin, 0) == 3 ? 1 : 0);

fn vec_29(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 69) in
  let c1 = feed_byte(c0, 84) in
  let c2 = feed_byte(c1, 72) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 82) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 95) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 69) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 78) in
  let c12 = feed_byte(c11, 73) in
  let c13 = feed_byte(c12, 83) in
  let fin = finish_eof(c13) in
  w(fin, 3029, r(fin, 0) == 3 ? 1 : 0);

fn vec_30(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 32) in
  let c12 = feed_byte(c11, 61) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 69) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3030, r(fin, 0) == 3 ? 1 : 0);

fn vec_31(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 10) in
  let fin = finish_eof(c12) in
  w(fin, 3031, r(fin, 0) == 4 ? 1 : 0);

fn vec_32(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let fin = finish_eof(c11) in
  w(fin, 3032, r(fin, 0) == 4 ? 1 : 0);

fn vec_33(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 32) in
  let c13 = feed_byte(c12, 32) in
  let c14 = feed_byte(c13, 32) in
  let c15 = feed_byte(c14, 10) in
  let fin = finish_eof(c15) in
  w(fin, 3033, r(fin, 0) == 4 ? 1 : 0);

fn vec_34(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 10) in
  let c17 = feed_byte(c16, 82) in
  let c18 = feed_byte(c17, 80) in
  let c19 = feed_byte(c18, 67) in
  let c20 = feed_byte(c19, 95) in
  let c21 = feed_byte(c20, 85) in
  let c22 = feed_byte(c21, 83) in
  let c23 = feed_byte(c22, 69) in
  let c24 = feed_byte(c23, 95) in
  let c25 = feed_byte(c24, 78) in
  let c26 = feed_byte(c25, 73) in
  let c27 = feed_byte(c26, 83) in
  let c28 = feed_byte(c27, 61) in
  let c29 = feed_byte(c28, 70) in
  let c30 = feed_byte(c29, 65) in
  let c31 = feed_byte(c30, 76) in
  let c32 = feed_byte(c31, 83) in
  let c33 = feed_byte(c32, 69) in
  let c34 = feed_byte(c33, 10) in
  let fin = finish_eof(c34) in
  w(fin, 3034, r(fin, 0) == 5 ? 1 : 0);

fn vec_35(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 78) in
  let c1 = feed_byte(c0, 69) in
  let c2 = feed_byte(c1, 84) in
  let c3 = feed_byte(c2, 73) in
  let c4 = feed_byte(c3, 68) in
  let c5 = feed_byte(c4, 95) in
  let c6 = feed_byte(c5, 65) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 84) in
  let c9 = feed_byte(c8, 72) in
  let c10 = feed_byte(c9, 79) in
  let c11 = feed_byte(c10, 82) in
  let c12 = feed_byte(c11, 73) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 65) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 73) in
  let c17 = feed_byte(c16, 86) in
  let c18 = feed_byte(c17, 69) in
  let c19 = feed_byte(c18, 61) in
  let c20 = feed_byte(c19, 84) in
  let c21 = feed_byte(c20, 82) in
  let c22 = feed_byte(c21, 85) in
  let c23 = feed_byte(c22, 69) in
  let c24 = feed_byte(c23, 10) in
  let c25 = feed_byte(c24, 78) in
  let c26 = feed_byte(c25, 69) in
  let c27 = feed_byte(c26, 84) in
  let c28 = feed_byte(c27, 73) in
  let c29 = feed_byte(c28, 68) in
  let c30 = feed_byte(c29, 95) in
  let c31 = feed_byte(c30, 65) in
  let c32 = feed_byte(c31, 85) in
  let c33 = feed_byte(c32, 84) in
  let c34 = feed_byte(c33, 72) in
  let c35 = feed_byte(c34, 79) in
  let c36 = feed_byte(c35, 82) in
  let c37 = feed_byte(c36, 73) in
  let c38 = feed_byte(c37, 84) in
  let c39 = feed_byte(c38, 65) in
  let c40 = feed_byte(c39, 84) in
  let c41 = feed_byte(c40, 73) in
  let c42 = feed_byte(c41, 86) in
  let c43 = feed_byte(c42, 69) in
  let c44 = feed_byte(c43, 61) in
  let c45 = feed_byte(c44, 70) in
  let c46 = feed_byte(c45, 65) in
  let c47 = feed_byte(c46, 76) in
  let c48 = feed_byte(c47, 83) in
  let c49 = feed_byte(c48, 69) in
  let c50 = feed_byte(c49, 10) in
  let fin = finish_eof(c50) in
  w(fin, 3035, r(fin, 0) == 5 ? 1 : 0);

fn vec_36(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 69) in
  let c1 = feed_byte(c0, 84) in
  let c2 = feed_byte(c1, 72) in
  let c3 = feed_byte(c2, 69) in
  let c4 = feed_byte(c3, 82) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 95) in
  let c7 = feed_byte(c6, 85) in
  let c8 = feed_byte(c7, 83) in
  let c9 = feed_byte(c8, 69) in
  let c10 = feed_byte(c9, 95) in
  let c11 = feed_byte(c10, 78) in
  let c12 = feed_byte(c11, 73) in
  let c13 = feed_byte(c12, 83) in
  let c14 = feed_byte(c13, 61) in
  let c15 = feed_byte(c14, 84) in
  let c16 = feed_byte(c15, 82) in
  let c17 = feed_byte(c16, 85) in
  let c18 = feed_byte(c17, 69) in
  let c19 = feed_byte(c18, 13) in
  let c20 = feed_byte(c19, 10) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 84) in
  let c23 = feed_byte(c22, 72) in
  let c24 = feed_byte(c23, 69) in
  let c25 = feed_byte(c24, 82) in
  let c26 = feed_byte(c25, 83) in
  let c27 = feed_byte(c26, 95) in
  let c28 = feed_byte(c27, 85) in
  let c29 = feed_byte(c28, 83) in
  let c30 = feed_byte(c29, 69) in
  let c31 = feed_byte(c30, 95) in
  let c32 = feed_byte(c31, 78) in
  let c33 = feed_byte(c32, 73) in
  let c34 = feed_byte(c33, 83) in
  let c35 = feed_byte(c34, 61) in
  let c36 = feed_byte(c35, 70) in
  let c37 = feed_byte(c36, 65) in
  let c38 = feed_byte(c37, 76) in
  let c39 = feed_byte(c38, 83) in
  let c40 = feed_byte(c39, 69) in
  let c41 = feed_byte(c40, 13) in
  let c42 = feed_byte(c41, 10) in
  let fin = finish_eof(c42) in
  w(fin, 3036, r(fin, 0) == 5 ? 1 : 0);

fn vec_37(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 34) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 69) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3037, r(fin, 0) == 7 ? 1 : 0);

fn vec_38(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 34) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 69) in
  let fin = finish_eof(c16) in
  w(fin, 3038, r(fin, 0) == 7 ? 1 : 0);

fn vec_39(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 34) in
  let c13 = feed_byte(c12, 84) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 69) in
  let c17 = feed_byte(c16, 34) in
  let c18 = feed_byte(c17, 32) in
  let c19 = feed_byte(c18, 101) in
  let c20 = feed_byte(c19, 120) in
  let c21 = feed_byte(c20, 116) in
  let c22 = feed_byte(c21, 114) in
  let c23 = feed_byte(c22, 97) in
  let c24 = feed_byte(c23, 10) in
  let fin = finish_eof(c24) in
  w(fin, 3039, r(fin, 0) == 8 ? 1 : 0);

fn vec_40(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 32) in
  let c17 = feed_byte(c16, 70) in
  let c18 = feed_byte(c17, 65) in
  let c19 = feed_byte(c18, 76) in
  let c20 = feed_byte(c19, 83) in
  let c21 = feed_byte(c20, 69) in
  let c22 = feed_byte(c21, 10) in
  let fin = finish_eof(c22) in
  w(fin, 3040, r(fin, 0) == 6 ? 1 : 0);

fn vec_41(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 13) in
  let c17 = feed_byte(c16, 69) in
  let c18 = feed_byte(c17, 84) in
  let c19 = feed_byte(c18, 72) in
  let c20 = feed_byte(c19, 69) in
  let c21 = feed_byte(c20, 82) in
  let c22 = feed_byte(c21, 83) in
  let c23 = feed_byte(c22, 95) in
  let c24 = feed_byte(c23, 85) in
  let c25 = feed_byte(c24, 83) in
  let c26 = feed_byte(c25, 69) in
  let c27 = feed_byte(c26, 95) in
  let c28 = feed_byte(c27, 78) in
  let c29 = feed_byte(c28, 73) in
  let c30 = feed_byte(c29, 83) in
  let c31 = feed_byte(c30, 61) in
  let c32 = feed_byte(c31, 70) in
  let c33 = feed_byte(c32, 65) in
  let c34 = feed_byte(c33, 76) in
  let c35 = feed_byte(c34, 83) in
  let c36 = feed_byte(c35, 69) in
  let c37 = feed_byte(c36, 10) in
  let fin = finish_eof(c37) in
  w(fin, 3041, r(fin, 0) == 9 ? 1 : 0);

fn vec_42(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 0) in
  let c14 = feed_byte(c13, 82) in
  let c15 = feed_byte(c14, 85) in
  let c16 = feed_byte(c15, 69) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
  w(fin, 3042, r(fin, 0) == 1 ? 1 : 0);

fn vec_43(s:ints) -> ints =
  let s0 = reset_st(s) in
  let c0 = feed_byte(s0, 82) in
  let c1 = feed_byte(c0, 80) in
  let c2 = feed_byte(c1, 67) in
  let c3 = feed_byte(c2, 95) in
  let c4 = feed_byte(c3, 85) in
  let c5 = feed_byte(c4, 83) in
  let c6 = feed_byte(c5, 69) in
  let c7 = feed_byte(c6, 95) in
  let c8 = feed_byte(c7, 78) in
  let c9 = feed_byte(c8, 73) in
  let c10 = feed_byte(c9, 83) in
  let c11 = feed_byte(c10, 61) in
  let c12 = feed_byte(c11, 84) in
  let c13 = feed_byte(c12, 82) in
  let c14 = feed_byte(c13, 85) in
  let c15 = feed_byte(c14, 69) in
  let c16 = feed_byte(c15, 127) in
  let c17 = feed_byte(c16, 10) in
  let fin = finish_eof(c17) in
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
  let u6 = w(u5, 16006, 1145983827) in
  let u7 = iterate(sum_step, 44, u6) in
  let u8 = w(u7, 16000, r(u7, 16001) == 44 ? 1 : 0) in
  w(u8, 0, 0);
