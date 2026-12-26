// yamllint-yaml-cfg-hdr-pure-gs: standalone pure-GS zero-libc .yamllint / .yamllint.yml validator
// Output header s[0..7]: (magic="YMLC"=1497910604, ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Error codes: 0=OK, 1=ERR_LEN, 2=ERR_CTRL_BYTE, 3=ERR_TAB, 4=ERR_EMPTY_CONFIG,
//              5=ERR_DUP_KEY, 6=ERR_UNKNOWN_KEY, 7=ERR_MISSING_COLON, 8=ERR_BAD_INDENT,
//              9=ERR_BAD_EXTENDS, 10=ERR_BAD_LIST, 11=ERR_BAD_RULE, 12=ERR_BAD_LOCALE, 13=ERR_BAD_SYNTAX

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);

fn set_slot_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let old = r(s, idx) in w(s, idx, cond == 1 ? val : old);

fn set_err_if(s:ints, cond:int, code:int) -> ints =
  let e0 = r(s, 10) in
  let do_s = (cond == 1 && e0 == 0) ? 1 : 0 in
  w(s, 10, do_s == 1 ? code : e0);

fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p+0, b0) in let s1 = w(s0, p+1, b1) in let s2 = w(s1, p+2, b2) in let s3 = w(s2, p+3, b3) in
  let s4 = w(s3, p+4, b4) in let s5 = w(s4, p+5, b5) in let s6 = w(s5, p+6, b6) in w(s6, p+7, b7);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_ctrl_bad(b:int) -> int =
  ((b >= 0 && b < 9) || b == 11 || b == 12 || (b >= 14 && b < 32) || b == 127) ? 1 : 0;
fn is_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_ext_ch(b:int) -> int =
  (is_alnum(b) == 1 || b == 45 || b == 95 || b == 46 || b == 47 || b == 58) ? 1 : 0;
fn is_loc_ch(b:int) -> int =
  (is_alnum(b) == 1 || b == 45 || b == 95 || b == 46 || b == 64) ? 1 : 0;

// Buffer base = 200; scratch slots 10..31:
// 10=err, 11=len, 12=pos, 13=seen_mask, 14=key_count, 15=in_sec, 16=saw_start, 17=saw_end
// 18=lstate (0=INDENT, 1=KEY, 2=VAL, 3=COMMENT, 4=AFTER_CR)
// 19=indent, 20=quote (0=none,1=sq,2=dq), 21=kstart (-1 if none), 22=kend
// 23=has_colon, 24=vstart (-1 if none), 25=vend, 27=val_bad_ext, 28=val_bad_loc
// 29=prev_ws

fn reset_line(s:ints) -> ints =
  let s0 = w(s, 18, 0) in let s1 = w(s0, 19, 0) in let s2 = w(s1, 20, 0) in
  let s3 = w(s2, 21, -1) in let s4 = w(s3, 22, 0) in let s5 = w(s4, 23, 0) in
  let s6 = w(s5, 24, -1) in let s7 = w(s6, 25, 0) in let s8 = w(s7, 27, 0) in
  let s9 = w(s8, 28, 0) in let s10 = w(s9, 26, 0) in w(s10, 29, 1);

fn reset_line_if(s:ints, act:int) -> ints =
  let s0 = set_slot_if(s, act, 18, 0) in let s1 = set_slot_if(s0, act, 19, 0) in
  let s2 = set_slot_if(s1, act, 20, 0) in let s3 = set_slot_if(s2, act, 21, -1) in
  let s4 = set_slot_if(s3, act, 22, 0) in let s5 = set_slot_if(s4, act, 23, 0) in
  let s6 = set_slot_if(s5, act, 24, -1) in let s7 = set_slot_if(s6, act, 25, 0) in
  let s8 = set_slot_if(s7, act, 27, 0) in let s9 = set_slot_if(s8, act, 28, 0) in let s10 = set_slot_if(s9, act, 26, 0) in
  set_slot_if(s10, act, 29, 1);

fn reset_state(s:ints, ln:int) -> ints =
  let s0 = w(s, 10, 0) in let s1 = w(s0, 11, ln) in let s2 = w(s1, 12, 0) in
  let s3 = w(s2, 13, 0) in let s4 = w(s3, 14, 0) in let s5 = w(s4, 15, 0) in
  let s6 = w(s5, 16, 0) in let s7 = w(s6, 17, 0) in reset_line(s7);

fn k_extends_c0(s:ints, p:int) -> int = (r(s, p+0)==101 && r(s, p+1)==120 && r(s, p+2)==116 && r(s, p+3)==101) ? 1 : 0;
fn k_extends_c1(s:ints, p:int) -> int = (r(s, p+4)==110 && r(s, p+5)==100 && r(s, p+6)==115) ? 1 : 0;
fn k_extends(s:ints, p:int, ln:int) -> int =
  ln != 7 ? 0 : (let v0 = k_extends_c0(s, p) in let v1 = k_extends_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_yaml_files_c0(s:ints, p:int) -> int = (r(s, p+0)==121 && r(s, p+1)==97 && r(s, p+2)==109 && r(s, p+3)==108) ? 1 : 0;
fn k_yaml_files_c1(s:ints, p:int) -> int = (r(s, p+4)==45 && r(s, p+5)==102 && r(s, p+6)==105 && r(s, p+7)==108) ? 1 : 0;
fn k_yaml_files_c2(s:ints, p:int) -> int = (r(s, p+8)==101 && r(s, p+9)==115) ? 1 : 0;
fn k_yaml_files(s:ints, p:int, ln:int) -> int =
  ln != 10 ? 0 : (let v0 = k_yaml_files_c0(s, p) in let v1 = k_yaml_files_c1(s, p) in let v2 = k_yaml_files_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn k_ignore_c0(s:ints, p:int) -> int = (r(s, p+0)==105 && r(s, p+1)==103 && r(s, p+2)==110 && r(s, p+3)==111) ? 1 : 0;
fn k_ignore_c1(s:ints, p:int) -> int = (r(s, p+4)==114 && r(s, p+5)==101) ? 1 : 0;
fn k_ignore(s:ints, p:int, ln:int) -> int =
  ln != 6 ? 0 : (let v0 = k_ignore_c0(s, p) in let v1 = k_ignore_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_ignore_ff_c0(s:ints, p:int) -> int = (r(s, p+0)==105 && r(s, p+1)==103 && r(s, p+2)==110 && r(s, p+3)==111) ? 1 : 0;
fn k_ignore_ff_c1(s:ints, p:int) -> int = (r(s, p+4)==114 && r(s, p+5)==101 && r(s, p+6)==45 && r(s, p+7)==102) ? 1 : 0;
fn k_ignore_ff_c2(s:ints, p:int) -> int = (r(s, p+8)==114 && r(s, p+9)==111 && r(s, p+10)==109 && r(s, p+11)==45) ? 1 : 0;
fn k_ignore_ff_c3(s:ints, p:int) -> int = (r(s, p+12)==102 && r(s, p+13)==105 && r(s, p+14)==108 && r(s, p+15)==101) ? 1 : 0;
fn k_ignore_ff(s:ints, p:int, ln:int) -> int =
  ln != 16 ? 0 : (let v0 = k_ignore_ff_c0(s, p) in let v1 = k_ignore_ff_c1(s, p) in let v2 = k_ignore_ff_c2(s, p) in let v3 = k_ignore_ff_c3(s, p) in (v0 + v1 + v2 + v3) == 4 ? 1 : 0);
fn k_rules_c0(s:ints, p:int) -> int = (r(s, p+0)==114 && r(s, p+1)==117 && r(s, p+2)==108 && r(s, p+3)==101) ? 1 : 0;
fn k_rules_c1(s:ints, p:int) -> int = (r(s, p+4)==115) ? 1 : 0;
fn k_rules(s:ints, p:int, ln:int) -> int =
  ln != 5 ? 0 : (let v0 = k_rules_c0(s, p) in let v1 = k_rules_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_locale_c0(s:ints, p:int) -> int = (r(s, p+0)==108 && r(s, p+1)==111 && r(s, p+2)==99 && r(s, p+3)==97) ? 1 : 0;
fn k_locale_c1(s:ints, p:int) -> int = (r(s, p+4)==108 && r(s, p+5)==101) ? 1 : 0;
fn k_locale(s:ints, p:int, ln:int) -> int =
  ln != 6 ? 0 : (let v0 = k_locale_c0(s, p) in let v1 = k_locale_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);

fn match_top_key(s:ints, st:int, en:int) -> int =
  let p = 200 + st in let ln = en - st in
  let m1 = k_extends(s, p, ln) in
  let m2 = k_yaml_files(s, p, ln) in
  let m3 = k_ignore(s, p, ln) in
  let m4 = k_ignore_ff(s, p, ln) in
  let m5 = k_rules(s, p, ln) in
  let m6 = k_locale(s, p, ln) in
  m1 == 1 ? 1 : (m2 == 1 ? 2 : (m3 == 1 ? 4 : (m4 == 1 ? 8 : (m5 == 1 ? 16 : (m6 == 1 ? 32 : 0)))));

fn is_doc_start(s:ints, a:int, b:int) -> int =
  ((b - a == 3) && r(s, 200+a)==45 && r(s, 200+a+1)==45 && r(s, 200+a+2)==45) ? 1 : 0;
fn is_doc_end(s:ints, a:int, b:int) -> int =
  ((b - a == 3) && r(s, 200+a)==46 && r(s, 200+a+1)==46 && r(s, 200+a+2)==46) ? 1 : 0;

fn fin_top_val(s:ints, tk_ok:int, mask:int) -> ints =
  let vs = r(s, 24) in let ve = r(s, 25) in
  let bad_ext = r(s, 27) in let bad_loc = r(s, 28) in
  let has_v = (vs != -1 && ve > vs) ? 1 : 0 in
  let cv0 = has_v == 1 ? r(s, 200 + vs) : 0 in
  let cvl = has_v == 1 ? r(s, 200 + ve - 1) : 0 in
  let is1 = (tk_ok == 1 && mask == 1) ? 1 : 0 in
  let is2 = (tk_ok == 1 && mask == 2) ? 1 : 0 in
  let is4 = (tk_ok == 1 && mask == 4) ? 1 : 0 in
  let is8 = (tk_ok == 1 && mask == 8) ? 1 : 0 in
  let is16 = (tk_ok == 1 && mask == 16) ? 1 : 0 in
  let is32 = (tk_ok == 1 && mask == 32) ? 1 : 0 in
  let s1 = set_slot_if(s, is1, 15, 1) in
  let s2 = set_err_if(s1, (is1 == 1 && (has_v == 0 || bad_ext != 0)) ? 1 : 0, 9) in
  let s3 = set_slot_if(s2, is2, 15, 2) in
  let yf_bad = (has_v == 1 && (cv0 != 91 || cvl != 93 || ve - vs < 2)) ? 1 : 0 in
  let s4 = set_err_if(s3, (is2 == 1 && yf_bad == 1) ? 1 : 0, 10) in
  let s5 = set_slot_if(s4, is4, 15, 3) in
  let s6 = set_slot_if(s5, is8, 15, 4) in
  let s7 = set_slot_if(s6, is16, 15, 5) in
  let rl_bad = (has_v == 1 && (cv0 != 123 || cvl != 125 || ve - vs < 2)) ? 1 : 0 in
  let s8 = set_err_if(s7, (is16 == 1 && rl_bad == 1) ? 1 : 0, 11) in
  let s9 = set_slot_if(s8, is32, 15, 6) in
  set_err_if(s9, (is32 == 1 && (has_v == 0 || bad_loc != 0)) ? 1 : 0, 12);

fn fin_top(s:ints, is_top:int) -> ints =
  let ks = r(s, 21) in let ke = r(s, 22) in let hc = r(s, 23) in
  let kc = r(s, 14) in let seen = r(s, 13) in
  let s0 = set_err_if(s, (is_top == 1 && (hc == 0 || ke <= ks)) ? 1 : 0, 7) in
  let top_ok = (is_top == 1 && hc == 1 && ke > ks) ? 1 : 0 in
  let mask = top_ok == 1 ? match_top_key(s0, ks, ke) : 0 in
  let s1 = set_err_if(s0, (top_ok == 1 && mask == 0) ? 1 : 0, 6) in
  let dup = (top_ok == 1 && mask > 0 && ((seen / mask) % 2) != 0) ? 1 : 0 in
  let s2 = set_err_if(s1, dup, 5) in
  let tk_ok = (top_ok == 1 && mask > 0 && dup == 0) ? 1 : 0 in
  let s3 = set_slot_if(s2, tk_ok, 13, seen + mask) in
  let s4 = set_slot_if(s3, tk_ok, 14, kc + 1) in
  fin_top_val(s4, tk_ok, mask);

fn fin_nested(s:ints, is_nst:int) -> ints =
  let ks = r(s, 21) in let ke = r(s, 22) in let hc = r(s, 23) in
  let ind = r(s, 19) in let sec = r(s, 15) in
  let bad_ind = (is_nst == 1 && ((sec != 2 && sec != 3 && sec != 4 && sec != 5) || (ind % 2 != 0))) ? 1 : 0 in
  let s0 = set_err_if(s, bad_ind, 8) in
  let ns_ok = (is_nst == 1 && bad_ind == 0) ? 1 : 0 in
  let ck0 = (ns_ok == 1 && ks < ke) ? r(s0, 200 + ks) : 0 in
  let ck1 = (ns_ok == 1 && ks + 1 < ke) ? r(s0, 200 + ks + 1) : 0 in
  let lst_ok = (ck0 == 45 && ck1 == 32 && ke - ks >= 3) ? 1 : 0 in
  let s1 = set_err_if(s0, (ns_ok == 1 && (sec == 2 || sec == 4) && lst_ok == 0) ? 1 : 0, 10) in
  set_err_if(s1, (ns_ok == 1 && sec == 5 && (hc == 0 || ke <= ks)) ? 1 : 0, 11);

fn finalize_line_if(s:ints, do_fin:int) -> ints =
  let err = r(s, 10) in let q = r(s, 20) in
  let ks = r(s, 21) in let ke = r(s, 22) in let hc = r(s, 23) in
  let ind = r(s, 19) in let saw_st = r(s, 16) in let saw_en = r(s, 17) in let kc = r(s, 14) in
  let act = (do_fin == 1 && err == 0) ? 1 : 0 in
  let s0 = set_err_if(s, (act == 1 && q != 0) ? 1 : 0, 13) in
  let has_c = (act == 1 && q == 0 && ks != -1) ? 1 : 0 in
  let s1 = set_err_if(s0, (has_c == 1 && saw_en != 0) ? 1 : 0, 13) in
  let ok_c = (has_c == 1 && saw_en == 0) ? 1 : 0 in
  let is_ds = (ok_c == 1 && ind == 0 && hc == 0 && is_doc_start(s1, ks, ke) == 1) ? 1 : 0 in
  let is_de = (ok_c == 1 && ind == 0 && hc == 0 && is_doc_end(s1, ks, ke) == 1) ? 1 : 0 in
  let s2 = set_slot_if(s1, (is_ds == 1 && kc == 0 && saw_st == 0) ? 1 : 0, 16, 1) in
  let s3 = set_err_if(s2, (is_ds == 1 && (kc != 0 || saw_st != 0)) ? 1 : 0, 13) in
  let s4 = set_slot_if(s3, (is_de == 1 && kc > 0 && saw_en == 0) ? 1 : 0, 17, 1) in
  let s5 = set_err_if(s4, (is_de == 1 && (kc <= 0 || saw_en != 0)) ? 1 : 0, 13) in
  let is_top = (ok_c == 1 && is_ds == 0 && is_de == 0 && ind == 0) ? 1 : 0 in
  let is_nst = (ok_c == 1 && is_ds == 0 && is_de == 0 && ind > 0) ? 1 : 0 in
  let s6 = is_top == 1 ? fin_top(s5, 1) : s5 in
  let s7 = is_nst == 1 ? fin_nested(s6, 1) : s6 in
  reset_line_if(s7, do_fin);

fn step_kv(s:ints, kv:int, st_eff:int, p:int, c:int) -> ints =
  let q = r(s, 20) in
  let is_sq = (kv == 1 && c == 39) ? 1 : 0 in
  let is_dq = (kv == 1 && c == 34) ? 1 : 0 in
  let nq_sq = q == 0 ? 1 : (q == 1 ? 0 : q) in
  let nq_dq = q == 0 ? 2 : (q == 2 ? 0 : q) in
  let nq = is_sq == 1 ? nq_sq : (is_dq == 1 ? nq_dq : q) in
  let s0 = kv == 1 ? w(s, 20, nq) : s in
  let in_key = (kv == 1 && st_eff == 1) ? 1 : 0 in
  let ks_cur = r(s0, 21) in
  let is_col = (in_key == 1 && q == 0 && c == 58) ? 1 : 0 in
  let s1 = set_slot_if(s0, is_col, 23, 1) in
  let s2 = set_slot_if(s1, is_col, 18, 2) in
  let s3 = set_slot_if(s2, (is_col == 1 && ks_cur == -1) ? 1 : 0, 21, p) in
  let s4 = set_slot_if(s3, (is_col == 1 && ks_cur == -1) ? 1 : 0, 22, p) in
  let s5 = set_slot_if(s4, (in_key == 1 && is_col == 0 && ks_cur == -1 && is_ws(c) == 0) ? 1 : 0, 21, p) in
  let s6 = set_slot_if(s5, (in_key == 1 && is_col == 0 && is_ws(c) == 0) ? 1 : 0, 22, p + 1) in
  let in_val = (kv == 1 && st_eff == 2) ? 1 : 0 in
  let vs_cur = r(s6, 24) in
  let s7 = set_slot_if(s6, (in_val == 1 && vs_cur == -1 && is_ws(c) == 0) ? 1 : 0, 24, p) in
  let s8 = set_slot_if(s7, (in_val == 1 && is_ws(c) == 0) ? 1 : 0, 25, p + 1) in
  let sp_after_v = (in_val == 1 && vs_cur != -1 && is_ws(c) == 1) ? 1 : 0 in
  let vsp = r(s8, 26) in
  let s8b = set_slot_if(s8, sp_after_v, 26, 1) in
  let nonws_after_sp = (in_val == 1 && vsp == 1 && is_ws(c) == 0) ? 1 : 0 in
  let s9 = set_slot_if(s8b, (in_val == 1 && is_ws(c) == 0 && (nonws_after_sp == 1 || (is_ext_ch(c) == 0 && c != 34 && c != 39))) ? 1 : 0, 27, 1) in
  set_slot_if(s9, (in_val == 1 && is_ws(c) == 0 && (nonws_after_sp == 1 || (is_loc_ch(c) == 0 && c != 34 && c != 39))) ? 1 : 0, 28, 1);

fn step_byte_act(s:ints, p:int) -> ints =
  let c = r(s, 200 + p) in
  let st = r(s, 18) in let q = r(s, 20) in let prev_ws = r(s, 29) in
  let s0 = set_err_if(s, is_ctrl_bad(c), 2) in
  let s1 = set_err_if(s0, (st == 4 && c != 10) ? 1 : 0, 13) in
  let is_cr = (st != 4 && c == 13) ? 1 : 0 in
  let s2 = is_cr == 1 ? w(s1, 18, 4) : s1 in
  let is_lf = (c == 10) ? 1 : 0 in
  let s3 = is_lf == 1 ? finalize_line_if(s2, 1) : s2 in
  let err3 = r(s3, 10) in
  let nm = (is_cr == 0 && is_lf == 0 && st != 3 && st != 4 && err3 == 0) ? 1 : 0 in
  let in_ind = (nm == 1 && st == 0) ? 1 : 0 in
  let ind0 = r(s3, 19) in
  let s4 = (in_ind == 1 && c == 32) ? w(s3, 19, ind0 + 1) : s3 in
  let s5 = set_err_if(s4, (in_ind == 1 && c == 9) ? 1 : 0, 3) in
  let leave_ind = (in_ind == 1 && c != 32 && c != 9) ? 1 : 0 in
  let s6 = (leave_ind == 1 && c == 35) ? w(s5, 18, 3) : s5 in
  let s7 = (leave_ind == 1 && c != 35) ? w(s6, 18, 1) : s6 in
  let st_eff = (leave_ind == 1 && c != 35) ? 1 : st in
  let active_kv = (nm == 1 && (st_eff == 1 || st_eff == 2) && (in_ind == 0 || leave_ind == 1) && c != 35) ? 1 : 0 in
  let start_cm = (nm == 1 && c == 35 && q == 0 && (prev_ws == 1 || leave_ind == 1)) ? 1 : 0 in
  let s8 = start_cm == 1 ? w(s7, 18, 3) : s7 in
  let kv = (active_kv == 1 && start_cm == 0) ? 1 : 0 in
  let s9 = kv == 1 ? step_kv(s8, 1, st_eff, p, c) : s8 in
  nm == 1 ? w(s9, 29, is_ws(c)) : s9;

fn step_byte(s:ints, p:int) -> ints =
  let err = r(s, 10) in
  let ln = r(s, 11) in
  (err != 0 || p >= ln) ? s : step_byte_act(s, p);

fn validate_buf(s:ints, ln:int) -> ints =
  let s0 = reset_state(s, ln) in
  let bad_ln = (ln < 1 || ln > 256) ? 1 : 0 in
  let s1 = set_err_if(s0, bad_ln, 1) in
  let s2 = r(s1, 10) == 0 ? iterate(step_byte, 256, s1) : s1 in
  let e2 = r(s2, 10) in
  let st2 = r(s2, 18) in
  let s3 = set_err_if(s2, (e2 == 0 && st2 == 4) ? 1 : 0, 13) in
  let s4 = finalize_line_if(s3, 1) in
  let e4 = r(s4, 10) in
  let kc4 = r(s4, 14) in
  let no_k = (e4 == 0 && kc4 == 0) ? 1 : 0 in
  set_err_if(s4, no_k, 4);

fn record_vec(s:ints, idx:int, ln:int, exp:int) -> ints =
  let s1 = validate_buf(s, ln) in
  let got = r(s1, 10) in
  let ok = got == exp ? 1 : 0 in
  let s2 = w(s1, 64 + idx, ok) in
  let s3 = w(s2, 128 + idx, got) in
  let p0 = r(s3, 4) in
  w(s3, 4, p0 + ok);

// t0: pos_01_extends_default (len=17, exp=0)
fn ld0(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 10, 0, 0, 0, 0, 0, 0, 0) in b2;
fn t0(s:ints) -> ints = let s1 = ld0(s) in record_vec(s1, 0, 17, 0);

// t1: pos_02_extends_relaxed (len=17, exp=0)
fn ld1(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 114, 101, 108, 97, 120, 101, 100) in let b2 = wr8(b1, 216, 10, 0, 0, 0, 0, 0, 0, 0) in b2;
fn t1(s:ints) -> ints = let s1 = ld1(s) in record_vec(s1, 1, 17, 0);

// t2: pos_03_rule_disable (len=47, exp=0)
fn ld2(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 10, 114, 117, 108, 101, 115, 58, 10) in let b3 = wr8(b2, 224, 32, 32, 108, 105, 110, 101, 45, 108) in let b4 = wr8(b3, 232, 101, 110, 103, 116, 104, 58, 32, 100) in let b5 = wr8(b4, 240, 105, 115, 97, 98, 108, 101, 10, 0) in b5;
fn t2(s:ints) -> ints = let s1 = ld2(s) in record_vec(s1, 2, 47, 0);

// t3: pos_04_rule_map (len=71, exp=0)
fn ld3(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 10, 114, 117, 108, 101, 115, 58, 10) in let b3 = wr8(b2, 224, 32, 32, 108, 105, 110, 101, 45, 108) in let b4 = wr8(b3, 232, 101, 110, 103, 116, 104, 58, 10, 32) in let b5 = wr8(b4, 240, 32, 32, 32, 109, 97, 120, 58, 32) in let b6 = wr8(b5, 248, 49, 50, 48, 10, 32, 32, 32, 32) in let b7 = wr8(b6, 256, 108, 101, 118, 101, 108, 58, 32, 119) in let b8 = wr8(b7, 264, 97, 114, 110, 105, 110, 103, 10, 0) in b8;
fn t3(s:ints) -> ints = let s1 = ld3(s) in record_vec(s1, 3, 71, 0);

// t4: pos_05_doc_markers (len=25, exp=0)
fn ld4(s:ints) -> ints = let b0 = wr8(s, 200, 45, 45, 45, 10, 101, 120, 116, 101) in let b1 = wr8(b0, 208, 110, 100, 115, 58, 32, 100, 101, 102) in let b2 = wr8(b1, 216, 97, 117, 108, 116, 10, 46, 46, 46) in let b3 = wr8(b2, 224, 10, 0, 0, 0, 0, 0, 0, 0) in b3;
fn t4(s:ints) -> ints = let s1 = ld4(s) in record_vec(s1, 4, 25, 0);

// t5: pos_06_crlf (len=39, exp=0)
fn ld5(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 13, 10, 108, 111, 99, 97, 108, 101) in let b3 = wr8(b2, 224, 58, 32, 101, 110, 95, 85, 83, 46) in let b4 = wr8(b3, 232, 85, 84, 70, 45, 56, 13, 10, 0) in b4;
fn t5(s:ints) -> ints = let s1 = ld5(s) in record_vec(s1, 5, 39, 0);

// t6: pos_07_comments (len=43, exp=0)
fn ld6(s:ints) -> ints = let b0 = wr8(s, 200, 35, 32, 104, 101, 97, 100, 101, 114) in let b1 = wr8(b0, 208, 32, 99, 111, 109, 109, 101, 110, 116) in let b2 = wr8(b1, 216, 10, 101, 120, 116, 101, 110, 100, 115) in let b3 = wr8(b2, 224, 58, 32, 100, 101, 102, 97, 117, 108) in let b4 = wr8(b3, 232, 116, 32, 35, 32, 105, 110, 108, 105) in let b5 = wr8(b4, 240, 110, 101, 10, 0, 0, 0, 0, 0) in b5;
fn t6(s:ints) -> ints = let s1 = ld6(s) in record_vec(s1, 6, 43, 0);

// t7: pos_08_yaml_files_block (len=37, exp=0)
fn ld7(s:ints) -> ints = let b0 = wr8(s, 200, 121, 97, 109, 108, 45, 102, 105, 108) in let b1 = wr8(b0, 208, 101, 115, 58, 10, 32, 32, 45, 32) in let b2 = wr8(b1, 216, 39, 42, 46, 121, 97, 109, 108, 39) in let b3 = wr8(b2, 224, 10, 32, 32, 45, 32, 39, 42, 46) in let b4 = wr8(b3, 232, 121, 109, 108, 39, 10, 0, 0, 0) in b4;
fn t7(s:ints) -> ints = let s1 = ld7(s) in record_vec(s1, 7, 37, 0);

// t8: pos_09_yaml_files_flow (len=32, exp=0)
fn ld8(s:ints) -> ints = let b0 = wr8(s, 200, 121, 97, 109, 108, 45, 102, 105, 108) in let b1 = wr8(b0, 208, 101, 115, 58, 32, 91, 39, 42, 46) in let b2 = wr8(b1, 216, 121, 97, 109, 108, 39, 44, 32, 39) in let b3 = wr8(b2, 224, 42, 46, 121, 109, 108, 39, 93, 10) in b3;
fn t8(s:ints) -> ints = let s1 = ld8(s) in record_vec(s1, 8, 32, 0);

// t9: pos_10_ignore_block_scalar (len=34, exp=0)
fn ld9(s:ints) -> ints = let b0 = wr8(s, 200, 105, 103, 110, 111, 114, 101, 58, 32) in let b1 = wr8(b0, 208, 124, 10, 32, 32, 110, 111, 100, 101) in let b2 = wr8(b1, 216, 95, 109, 111, 100, 117, 108, 101, 115) in let b3 = wr8(b2, 224, 47, 10, 32, 32, 100, 105, 115, 116) in let b4 = wr8(b3, 232, 47, 10, 0, 0, 0, 0, 0, 0) in b4;
fn t9(s:ints) -> ints = let s1 = ld9(s) in record_vec(s1, 9, 34, 0);

// t10: pos_11_ignore_list (len=31, exp=0)
fn ld10(s:ints) -> ints = let b0 = wr8(s, 200, 105, 103, 110, 111, 114, 101, 58, 10) in let b1 = wr8(b0, 208, 32, 32, 45, 32, 98, 117, 105, 108) in let b2 = wr8(b1, 216, 100, 47, 10, 32, 32, 45, 32, 118) in let b3 = wr8(b2, 224, 101, 110, 100, 111, 114, 47, 10, 0) in b3;
fn t10(s:ints) -> ints = let s1 = ld10(s) in record_vec(s1, 10, 31, 0);

// t11: pos_12_ignore_from_file_str (len=29, exp=0)
fn ld11(s:ints) -> ints = let b0 = wr8(s, 200, 105, 103, 110, 111, 114, 101, 45, 102) in let b1 = wr8(b0, 208, 114, 111, 109, 45, 102, 105, 108, 101) in let b2 = wr8(b1, 216, 58, 32, 46, 103, 105, 116, 105, 103) in let b3 = wr8(b2, 224, 110, 111, 114, 101, 10, 0, 0, 0) in b3;
fn t11(s:ints) -> ints = let s1 = ld11(s) in record_vec(s1, 11, 29, 0);

// t12: pos_13_ignore_from_file_list (len=51, exp=0)
fn ld12(s:ints) -> ints = let b0 = wr8(s, 200, 105, 103, 110, 111, 114, 101, 45, 102) in let b1 = wr8(b0, 208, 114, 111, 109, 45, 102, 105, 108, 101) in let b2 = wr8(b1, 216, 58, 10, 32, 32, 45, 32, 46, 103) in let b3 = wr8(b2, 224, 105, 116, 105, 103, 110, 111, 114, 101) in let b4 = wr8(b3, 232, 10, 32, 32, 45, 32, 46, 101, 115) in let b5 = wr8(b4, 240, 108, 105, 110, 116, 105, 103, 110, 111) in let b6 = wr8(b5, 248, 114, 101, 10, 0, 0, 0, 0, 0) in b6;
fn t12(s:ints) -> ints = let s1 = ld12(s) in record_vec(s1, 12, 51, 0);

// t13: pos_14_rules_nested_list (len=81, exp=0)
fn ld13(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 115, 58, 10, 32) in let b1 = wr8(b0, 208, 32, 100, 111, 99, 117, 109, 101, 110) in let b2 = wr8(b1, 216, 116, 45, 115, 116, 97, 114, 116, 58) in let b3 = wr8(b2, 224, 32, 100, 105, 115, 97, 98, 108, 101) in let b4 = wr8(b3, 232, 10, 32, 32, 116, 114, 117, 116, 104) in let b5 = wr8(b4, 240, 121, 58, 10, 32, 32, 32, 32, 97) in let b6 = wr8(b5, 248, 108, 108, 111, 119, 101, 100, 45, 118) in let b7 = wr8(b6, 256, 97, 108, 117, 101, 115, 58, 32, 91) in let b8 = wr8(b7, 264, 39, 116, 114, 117, 101, 39, 44, 32) in let b9 = wr8(b8, 272, 39, 102, 97, 108, 115, 101, 39, 93) in let b10 = wr8(b9, 280, 10, 0, 0, 0, 0, 0, 0, 0) in b10;
fn t13(s:ints) -> ints = let s1 = ld13(s) in record_vec(s1, 13, 81, 0);

// t14: pos_15_rules_empty_flow (len=10, exp=0)
fn ld14(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 115, 58, 32, 123) in let b1 = wr8(b0, 208, 125, 10, 0, 0, 0, 0, 0, 0) in b1;
fn t14(s:ints) -> ints = let s1 = ld14(s) in record_vec(s1, 14, 10, 0);

// t15: pos_16_all_six_keys (len=102, exp=0)
fn ld15(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 10, 121, 97, 109, 108, 45, 102, 105) in let b3 = wr8(b2, 224, 108, 101, 115, 58, 32, 91, 39, 42) in let b4 = wr8(b3, 232, 46, 121, 109, 108, 39, 93, 10, 105) in let b5 = wr8(b4, 240, 103, 110, 111, 114, 101, 58, 32, 100) in let b6 = wr8(b5, 248, 105, 115, 116, 47, 10, 105, 103, 110) in let b7 = wr8(b6, 256, 111, 114, 101, 45, 102, 114, 111, 109) in let b8 = wr8(b7, 264, 45, 102, 105, 108, 101, 58, 32, 46) in let b9 = wr8(b8, 272, 103, 105, 116, 105, 103, 110, 111, 114) in let b10 = wr8(b9, 280, 101, 10, 114, 117, 108, 101, 115, 58) in let b11 = wr8(b10, 288, 32, 123, 125, 10, 108, 111, 99, 97) in let b12 = wr8(b11, 296, 108, 101, 58, 32, 67, 10, 0, 0) in b12;
fn t15(s:ints) -> ints = let s1 = ld15(s) in record_vec(s1, 15, 102, 0);

// t16: neg_01_empty (len=0, exp=1)
fn t16(s:ints) -> ints = record_vec(s, 16, 0, 1);

// t17: neg_02_oversized (len=259, exp=1)
fn t17(s:ints) -> ints = record_vec(s, 17, 259, 1);

// t18: neg_03_nul_byte (len=18, exp=2)
fn ld18(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 0, 10, 0, 0, 0, 0, 0, 0) in b2;
fn t18(s:ints) -> ints = let s1 = ld18(s) in record_vec(s1, 18, 18, 2);

// t19: neg_04_bel_byte (len=18, exp=2)
fn ld19(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 7, 97, 117, 108) in let b2 = wr8(b1, 216, 116, 10, 0, 0, 0, 0, 0, 0) in b2;
fn t19(s:ints) -> ints = let s1 = ld19(s) in record_vec(s1, 19, 18, 2);

// t20: neg_05_del_byte (len=18, exp=2)
fn ld20(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 127, 10, 0, 0, 0, 0, 0, 0) in b2;
fn t20(s:ints) -> ints = let s1 = ld20(s) in record_vec(s1, 20, 18, 2);

// t21: neg_06_tab_top (len=8, exp=3)
fn ld21(s:ints) -> ints = let b0 = wr8(s, 200, 9, 114, 117, 108, 101, 115, 58, 10) in b0;
fn t21(s:ints) -> ints = let s1 = ld21(s) in record_vec(s1, 21, 8, 3);

// t22: neg_07_tab_nested (len=29, exp=3)
fn ld22(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 115, 58, 10, 9) in let b1 = wr8(b0, 208, 108, 105, 110, 101, 45, 108, 101, 110) in let b2 = wr8(b1, 216, 103, 116, 104, 58, 32, 100, 105, 115) in let b3 = wr8(b2, 224, 97, 98, 108, 101, 10, 0, 0, 0) in b3;
fn t22(s:ints) -> ints = let s1 = ld22(s) in record_vec(s1, 22, 29, 3);

// t23: neg_08_comment_only (len=18, exp=4)
fn ld23(s:ints) -> ints = let b0 = wr8(s, 200, 35, 32, 106, 117, 115, 116, 32, 97) in let b1 = wr8(b0, 208, 32, 99, 111, 109, 109, 101, 110, 116) in let b2 = wr8(b1, 216, 10, 10, 0, 0, 0, 0, 0, 0) in b2;
fn t23(s:ints) -> ints = let s1 = ld23(s) in record_vec(s1, 23, 18, 4);

// t24: neg_09_doc_start_only (len=4, exp=4)
fn ld24(s:ints) -> ints = let b0 = wr8(s, 200, 45, 45, 45, 10, 0, 0, 0, 0) in b0;
fn t24(s:ints) -> ints = let s1 = ld24(s) in record_vec(s1, 24, 4, 4);

// t25: neg_10_dup_extends (len=34, exp=5)
fn ld25(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 10, 101, 120, 116, 101, 110, 100, 115) in let b3 = wr8(b2, 224, 58, 32, 114, 101, 108, 97, 120, 101) in let b4 = wr8(b3, 232, 100, 10, 0, 0, 0, 0, 0, 0) in b4;
fn t25(s:ints) -> ints = let s1 = ld25(s) in record_vec(s1, 25, 34, 5);

// t26: neg_11_dup_rules (len=20, exp=5)
fn ld26(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 115, 58, 32, 123) in let b1 = wr8(b0, 208, 125, 10, 114, 117, 108, 101, 115, 58) in let b2 = wr8(b1, 216, 32, 123, 125, 10, 0, 0, 0, 0) in b2;
fn t26(s:ints) -> ints = let s1 = ld26(s) in record_vec(s1, 26, 20, 5);

// t27: neg_12_dup_ignore (len=22, exp=5)
fn ld27(s:ints) -> ints = let b0 = wr8(s, 200, 105, 103, 110, 111, 114, 101, 58, 32) in let b1 = wr8(b0, 208, 97, 47, 10, 105, 103, 110, 111, 114) in let b2 = wr8(b1, 216, 101, 58, 32, 98, 47, 10, 0, 0) in b2;
fn t27(s:ints) -> ints = let s1 = ld27(s) in record_vec(s1, 27, 22, 5);

// t28: neg_13_unknown_key (len=9, exp=6)
fn ld28(s:ints) -> ints = let b0 = wr8(s, 200, 102, 111, 111, 58, 32, 98, 97, 114) in let b1 = wr8(b0, 208, 10, 0, 0, 0, 0, 0, 0, 0) in b1;
fn t28(s:ints) -> ints = let s1 = ld28(s) in record_vec(s1, 28, 9, 6);

// t29: neg_14_unknown_typo (len=9, exp=6)
fn ld29(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 58, 32, 123, 125) in let b1 = wr8(b0, 208, 10, 0, 0, 0, 0, 0, 0, 0) in b1;
fn t29(s:ints) -> ints = let s1 = ld29(s) in record_vec(s1, 29, 9, 6);

// t30: neg_15_missing_colon (len=16, exp=7)
fn ld30(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 32) in let b1 = wr8(b0, 208, 100, 101, 102, 97, 117, 108, 116, 10) in b1;
fn t30(s:ints) -> ints = let s1 = ld30(s) in record_vec(s1, 30, 16, 7);

// t31: neg_16_empty_key (len=10, exp=7)
fn ld31(s:ints) -> ints = let b0 = wr8(s, 200, 58, 32, 100, 101, 102, 97, 117, 108) in let b1 = wr8(b0, 208, 116, 10, 0, 0, 0, 0, 0, 0) in b1;
fn t31(s:ints) -> ints = let s1 = ld31(s) in record_vec(s1, 31, 10, 7);

// t32: neg_17_top_indented (len=19, exp=8)
fn ld32(s:ints) -> ints = let b0 = wr8(s, 200, 32, 32, 101, 120, 116, 101, 110, 100) in let b1 = wr8(b0, 208, 115, 58, 32, 100, 101, 102, 97, 117) in let b2 = wr8(b1, 216, 108, 116, 10, 0, 0, 0, 0, 0) in b2;
fn t32(s:ints) -> ints = let s1 = ld32(s) in record_vec(s1, 32, 19, 8);

// t33: neg_18_odd_indent (len=31, exp=8)
fn ld33(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 115, 58, 10, 32) in let b1 = wr8(b0, 208, 32, 32, 108, 105, 110, 101, 45, 108) in let b2 = wr8(b1, 216, 101, 110, 103, 116, 104, 58, 32, 100) in let b3 = wr8(b2, 224, 105, 115, 97, 98, 108, 101, 10, 0) in b3;
fn t33(s:ints) -> ints = let s1 = ld33(s) in record_vec(s1, 33, 31, 8);

// t34: neg_19_indent_under_extends (len=28, exp=8)
fn ld34(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 10, 32, 32, 102, 111, 111, 58, 32) in let b3 = wr8(b2, 224, 98, 97, 114, 10, 0, 0, 0, 0) in b3;
fn t34(s:ints) -> ints = let s1 = ld34(s) in record_vec(s1, 34, 28, 8);

// t35: neg_20_empty_extends (len=9, exp=9)
fn ld35(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 10, 0, 0, 0, 0, 0, 0, 0) in b1;
fn t35(s:ints) -> ints = let s1 = ld35(s) in record_vec(s1, 35, 9, 9);

// t36: neg_21_space_extends (len=17, exp=9)
fn ld36(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 102, 111, 111, 32, 98, 97, 114) in let b2 = wr8(b1, 216, 10, 0, 0, 0, 0, 0, 0, 0) in b2;
fn t36(s:ints) -> ints = let s1 = ld36(s) in record_vec(s1, 36, 17, 9);

// t37: neg_22_empty_list_item (len=17, exp=10)
fn ld37(s:ints) -> ints = let b0 = wr8(s, 200, 121, 97, 109, 108, 45, 102, 105, 108) in let b1 = wr8(b0, 208, 101, 115, 58, 10, 32, 32, 45, 32) in let b2 = wr8(b1, 216, 10, 0, 0, 0, 0, 0, 0, 0) in b2;
fn t37(s:ints) -> ints = let s1 = ld37(s) in record_vec(s1, 37, 17, 10);

// t38: neg_23_non_list_yaml_files (len=23, exp=10)
fn ld38(s:ints) -> ints = let b0 = wr8(s, 200, 121, 97, 109, 108, 45, 102, 105, 108) in let b1 = wr8(b0, 208, 101, 115, 58, 10, 32, 32, 102, 111) in let b2 = wr8(b1, 216, 111, 58, 32, 98, 97, 114, 10, 0) in b2;
fn t38(s:ints) -> ints = let s1 = ld38(s) in record_vec(s1, 38, 23, 10);

// t39: neg_24_rule_no_colon (len=21, exp=11)
fn ld39(s:ints) -> ints = let b0 = wr8(s, 200, 114, 117, 108, 101, 115, 58, 10, 32) in let b1 = wr8(b0, 208, 32, 108, 105, 110, 101, 45, 108, 101) in let b2 = wr8(b1, 216, 110, 103, 116, 104, 10, 0, 0, 0) in b2;
fn t39(s:ints) -> ints = let s1 = ld39(s) in record_vec(s1, 39, 21, 11);

// t40: neg_25_empty_locale (len=8, exp=12)
fn ld40(s:ints) -> ints = let b0 = wr8(s, 200, 108, 111, 99, 97, 108, 101, 58, 10) in b0;
fn t40(s:ints) -> ints = let s1 = ld40(s) in record_vec(s1, 40, 8, 12);

// t41: neg_26_space_locale (len=14, exp=12)
fn ld41(s:ints) -> ints = let b0 = wr8(s, 200, 108, 111, 99, 97, 108, 101, 58, 32) in let b1 = wr8(b0, 208, 101, 110, 32, 85, 83, 10, 0, 0) in b1;
fn t41(s:ints) -> ints = let s1 = ld41(s) in record_vec(s1, 41, 14, 12);

// t42: neg_27_unclosed_quote (len=18, exp=13)
fn ld42(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 34, 100, 101, 102, 97, 117, 108) in let b2 = wr8(b1, 216, 116, 10, 0, 0, 0, 0, 0, 0) in b2;
fn t42(s:ints) -> ints = let s1 = ld42(s) in record_vec(s1, 42, 18, 13);

// t43: neg_28_bare_cr (len=27, exp=13)
fn ld43(s:ints) -> ints = let b0 = wr8(s, 200, 101, 120, 116, 101, 110, 100, 115, 58) in let b1 = wr8(b0, 208, 32, 100, 101, 102, 97, 117, 108, 116) in let b2 = wr8(b1, 216, 13, 108, 111, 99, 97, 108, 101, 58) in let b3 = wr8(b2, 224, 32, 67, 10, 0, 0, 0, 0, 0) in b3;
fn t43(s:ints) -> ints = let s1 = ld43(s) in record_vec(s1, 43, 27, 13);

fn main(input:ints) -> ints =
  let h0 = w(input, 0, 1497910604) in
  let h1 = w(h0, 1, 1) in
  let h2 = w(h1, 2, 0) in
  let h3 = w(h2, 3, 44) in
  let h4 = w(h3, 4, 0) in
  let h5 = w(h4, 5, 44) in
  let h6 = w(h5, 6, 4) in
  let h7 = w(h6, 7, 16) in
  let k0 = t0(h7) in
  let k1 = t1(k0) in
  let k2 = t2(k1) in
  let k3 = t3(k2) in
  let k4 = t4(k3) in
  let k5 = t5(k4) in
  let k6 = t6(k5) in
  let k7 = t7(k6) in
  let k8 = t8(k7) in
  let k9 = t9(k8) in
  let k10 = t10(k9) in
  let k11 = t11(k10) in
  let k12 = t12(k11) in
  let k13 = t13(k12) in
  let k14 = t14(k13) in
  let k15 = t15(k14) in
  let k16 = t16(k15) in
  let k17 = t17(k16) in
  let k18 = t18(k17) in
  let k19 = t19(k18) in
  let k20 = t20(k19) in
  let k21 = t21(k20) in
  let k22 = t22(k21) in
  let k23 = t23(k22) in
  let k24 = t24(k23) in
  let k25 = t25(k24) in
  let k26 = t26(k25) in
  let k27 = t27(k26) in
  let k28 = t28(k27) in
  let k29 = t29(k28) in
  let k30 = t30(k29) in
  let k31 = t31(k30) in
  let k32 = t32(k31) in
  let k33 = t33(k32) in
  let k34 = t34(k33) in
  let k35 = t35(k34) in
  let k36 = t36(k35) in
  let k37 = t37(k36) in
  let k38 = t38(k37) in
  let k39 = t39(k38) in
  let k40 = t40(k39) in
  let k41 = t41(k40) in
  let k42 = t42(k41) in
  let k43 = t43(k42) in
  r(k43, 4) == 44 ? k43 : w(k43, 2, 1);
