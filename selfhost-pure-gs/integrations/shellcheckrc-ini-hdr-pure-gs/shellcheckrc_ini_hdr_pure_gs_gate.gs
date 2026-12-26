// shellcheckrc-ini-hdr-pure-gs: standalone pure-GS zero-libc .shellcheckrc directive validator
// Output header s[0..7]: (magic="SHCK"=1397244747, ver=1, err, total=44, passed, exp_pass=44, hdr_len=4, flags=16)
// Error codes: 0=OK, 1=ERR_LEN, 2=ERR_CTRL_BYTE, 3=ERR_NO_DIRECTIVE, 4=ERR_MISSING_EQ,
//              5=ERR_UNKNOWN_KEY, 6=ERR_BAD_SC_CODE, 7=ERR_BAD_SHELL, 8=ERR_BAD_SEVERITY,
//              9=ERR_BAD_BOOL, 10=ERR_BAD_SOURCE_PATH

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);
fn set_slot_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let old = r(s, idx) in w(s, idx, cond == 1 ? val : old);
fn set_err_if(s:ints, cond:int, code:int) -> ints =
  let e0 = r(s, 10) in let f0 = r(s, 24) in
  let do_s = (cond == 1 && f0 == 0) ? 1 : 0 in
  let s1 = w(s, 10, do_s == 1 ? code : e0) in
  w(s1, 24, do_s == 1 ? 1 : f0);

fn wr8(s:ints, p:int, b0:int, b1:int, b2:int, b3:int, b4:int, b5:int, b6:int, b7:int) -> ints =
  let s0 = w(s, p+0, b0) in let s1 = w(s0, p+1, b1) in let s2 = w(s1, p+2, b2) in let s3 = w(s2, p+3, b3) in
  let s4 = w(s3, p+4, b4) in let s5 = w(s4, p+5, b5) in let s6 = w(s5, p+6, b6) in w(s6, p+7, b7);

fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl(b:int) -> int =
  ((b >= 0 && b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn k_disable_c0(s:ints, p:int) -> int = (r(s, p+0)==100 && r(s, p+1)==105 && r(s, p+2)==115 && r(s, p+3)==97) ? 1 : 0;
fn k_disable_c1(s:ints, p:int) -> int = (r(s, p+4)==98 && r(s, p+5)==108 && r(s, p+6)==101) ? 1 : 0;
fn k_disable(s:ints, p:int, ln:int) -> int =
  ln != 7 ? 0 : (let v0 = k_disable_c0(s, p) in let v1 = k_disable_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_enable_c0(s:ints, p:int) -> int = (r(s, p+0)==101 && r(s, p+1)==110 && r(s, p+2)==97 && r(s, p+3)==98) ? 1 : 0;
fn k_enable_c1(s:ints, p:int) -> int = (r(s, p+4)==108 && r(s, p+5)==101) ? 1 : 0;
fn k_enable(s:ints, p:int, ln:int) -> int =
  ln != 6 ? 0 : (let v0 = k_enable_c0(s, p) in let v1 = k_enable_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_shell_c0(s:ints, p:int) -> int = (r(s, p+0)==115 && r(s, p+1)==104 && r(s, p+2)==101 && r(s, p+3)==108) ? 1 : 0;
fn k_shell_c1(s:ints, p:int) -> int = (r(s, p+4)==108) ? 1 : 0;
fn k_shell(s:ints, p:int, ln:int) -> int =
  ln != 5 ? 0 : (let v0 = k_shell_c0(s, p) in let v1 = k_shell_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_ext_src_c0(s:ints, p:int) -> int = (r(s, p+0)==101 && r(s, p+1)==120 && r(s, p+2)==116 && r(s, p+3)==101) ? 1 : 0;
fn k_ext_src_c1(s:ints, p:int) -> int = (r(s, p+4)==114 && r(s, p+5)==110 && r(s, p+6)==97 && r(s, p+7)==108) ? 1 : 0;
fn k_ext_src_c2(s:ints, p:int) -> int = (r(s, p+8)==45 && r(s, p+9)==115 && r(s, p+10)==111 && r(s, p+11)==117) ? 1 : 0;
fn k_ext_src_c3(s:ints, p:int) -> int = (r(s, p+12)==114 && r(s, p+13)==99 && r(s, p+14)==101 && r(s, p+15)==115) ? 1 : 0;
fn k_ext_src(s:ints, p:int, ln:int) -> int =
  ln != 16 ? 0 : (let v0 = k_ext_src_c0(s, p) in let v1 = k_ext_src_c1(s, p) in let v2 = k_ext_src_c2(s, p) in let v3 = k_ext_src_c3(s, p) in (v0 + v1 + v2 + v3) == 4 ? 1 : 0);
fn k_src_path_c0(s:ints, p:int) -> int = (r(s, p+0)==115 && r(s, p+1)==111 && r(s, p+2)==117 && r(s, p+3)==114) ? 1 : 0;
fn k_src_path_c1(s:ints, p:int) -> int = (r(s, p+4)==99 && r(s, p+5)==101 && r(s, p+6)==45 && r(s, p+7)==112) ? 1 : 0;
fn k_src_path_c2(s:ints, p:int) -> int = (r(s, p+8)==97 && r(s, p+9)==116 && r(s, p+10)==104) ? 1 : 0;
fn k_src_path(s:ints, p:int, ln:int) -> int =
  ln != 11 ? 0 : (let v0 = k_src_path_c0(s, p) in let v1 = k_src_path_c1(s, p) in let v2 = k_src_path_c2(s, p) in (v0 + v1 + v2) == 3 ? 1 : 0);
fn k_severity_c0(s:ints, p:int) -> int = (r(s, p+0)==115 && r(s, p+1)==101 && r(s, p+2)==118 && r(s, p+3)==101) ? 1 : 0;
fn k_severity_c1(s:ints, p:int) -> int = (r(s, p+4)==114 && r(s, p+5)==105 && r(s, p+6)==116 && r(s, p+7)==121) ? 1 : 0;
fn k_severity(s:ints, p:int, ln:int) -> int =
  ln != 8 ? 0 : (let v0 = k_severity_c0(s, p) in let v1 = k_severity_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn k_ext_ana_c0(s:ints, p:int) -> int = (r(s, p+0)==101 && r(s, p+1)==120 && r(s, p+2)==116 && r(s, p+3)==101) ? 1 : 0;
fn k_ext_ana_c1(s:ints, p:int) -> int = (r(s, p+4)==110 && r(s, p+5)==100 && r(s, p+6)==101 && r(s, p+7)==100) ? 1 : 0;
fn k_ext_ana_c2(s:ints, p:int) -> int = (r(s, p+8)==45 && r(s, p+9)==97 && r(s, p+10)==110 && r(s, p+11)==97) ? 1 : 0;
fn k_ext_ana_c3(s:ints, p:int) -> int = (r(s, p+12)==108 && r(s, p+13)==121 && r(s, p+14)==115 && r(s, p+15)==105) ? 1 : 0;
fn k_ext_ana_c4(s:ints, p:int) -> int = (r(s, p+16)==115) ? 1 : 0;
fn k_ext_ana(s:ints, p:int, ln:int) -> int =
  ln != 17 ? 0 : (let v0 = k_ext_ana_c0(s, p) in let v1 = k_ext_ana_c1(s, p) in let v2 = k_ext_ana_c2(s, p) in let v3 = k_ext_ana_c3(s, p) in let v4 = k_ext_ana_c4(s, p) in (v0 + v1 + v2 + v3 + v4) == 5 ? 1 : 0);
fn k_chk_src_c0(s:ints, p:int) -> int = (r(s, p+0)==99 && r(s, p+1)==104 && r(s, p+2)==101 && r(s, p+3)==99) ? 1 : 0;
fn k_chk_src_c1(s:ints, p:int) -> int = (r(s, p+4)==107 && r(s, p+5)==45 && r(s, p+6)==115 && r(s, p+7)==111) ? 1 : 0;
fn k_chk_src_c2(s:ints, p:int) -> int = (r(s, p+8)==117 && r(s, p+9)==114 && r(s, p+10)==99 && r(s, p+11)==101) ? 1 : 0;
fn k_chk_src_c3(s:ints, p:int) -> int = (r(s, p+12)==100) ? 1 : 0;
fn k_chk_src(s:ints, p:int, ln:int) -> int =
  ln != 13 ? 0 : (let v0 = k_chk_src_c0(s, p) in let v1 = k_chk_src_c1(s, p) in let v2 = k_chk_src_c2(s, p) in let v3 = k_chk_src_c3(s, p) in (v0 + v1 + v2 + v3) == 4 ? 1 : 0);
fn classify_key(s:ints, p:int, ln:int) -> int =
  let m1 = k_disable(s, p, ln) in
  let m2 = k_enable(s, p, ln) in
  let m3 = k_shell(s, p, ln) in
  let m4 = k_ext_src(s, p, ln) in
  let m5 = k_src_path(s, p, ln) in
  let m6 = k_severity(s, p, ln) in
  let m7 = k_ext_ana(s, p, ln) in
  let m8 = k_chk_src(s, p, ln) in
  m1 == 1 ? 1 : (m2 == 1 ? 2 : (m3 == 1 ? 3 : (m4 == 1 ? 4 :
  (m5 == 1 ? 5 : (m6 == 1 ? 6 : (m7 == 1 ? 7 : (m8 == 1 ? 8 : 0)))))));

fn v_all_c0(s:ints, p:int) -> int = (r(s, p+0)==97 && r(s, p+1)==108 && r(s, p+2)==108) ? 1 : 0;
fn v_all(s:ints, p:int, ln:int) -> int =
  ln != 3 ? 0 : (let v0 = v_all_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_sh_c0(s:ints, p:int) -> int = (r(s, p+0)==115 && r(s, p+1)==104) ? 1 : 0;
fn v_sh(s:ints, p:int, ln:int) -> int =
  ln != 2 ? 0 : (let v0 = v_sh_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_bash_c0(s:ints, p:int) -> int = (r(s, p+0)==98 && r(s, p+1)==97 && r(s, p+2)==115 && r(s, p+3)==104) ? 1 : 0;
fn v_bash(s:ints, p:int, ln:int) -> int =
  ln != 4 ? 0 : (let v0 = v_bash_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_dash_c0(s:ints, p:int) -> int = (r(s, p+0)==100 && r(s, p+1)==97 && r(s, p+2)==115 && r(s, p+3)==104) ? 1 : 0;
fn v_dash(s:ints, p:int, ln:int) -> int =
  ln != 4 ? 0 : (let v0 = v_dash_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_ksh_c0(s:ints, p:int) -> int = (r(s, p+0)==107 && r(s, p+1)==115 && r(s, p+2)==104) ? 1 : 0;
fn v_ksh(s:ints, p:int, ln:int) -> int =
  ln != 3 ? 0 : (let v0 = v_ksh_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_busybox_c0(s:ints, p:int) -> int = (r(s, p+0)==98 && r(s, p+1)==117 && r(s, p+2)==115 && r(s, p+3)==121) ? 1 : 0;
fn v_busybox_c1(s:ints, p:int) -> int = (r(s, p+4)==98 && r(s, p+5)==111 && r(s, p+6)==120) ? 1 : 0;
fn v_busybox(s:ints, p:int, ln:int) -> int =
  ln != 7 ? 0 : (let v0 = v_busybox_c0(s, p) in let v1 = v_busybox_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn v_error_c0(s:ints, p:int) -> int = (r(s, p+0)==101 && r(s, p+1)==114 && r(s, p+2)==114 && r(s, p+3)==111) ? 1 : 0;
fn v_error_c1(s:ints, p:int) -> int = (r(s, p+4)==114) ? 1 : 0;
fn v_error(s:ints, p:int, ln:int) -> int =
  ln != 5 ? 0 : (let v0 = v_error_c0(s, p) in let v1 = v_error_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn v_warning_c0(s:ints, p:int) -> int = (r(s, p+0)==119 && r(s, p+1)==97 && r(s, p+2)==114 && r(s, p+3)==110) ? 1 : 0;
fn v_warning_c1(s:ints, p:int) -> int = (r(s, p+4)==105 && r(s, p+5)==110 && r(s, p+6)==103) ? 1 : 0;
fn v_warning(s:ints, p:int, ln:int) -> int =
  ln != 7 ? 0 : (let v0 = v_warning_c0(s, p) in let v1 = v_warning_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn v_info_c0(s:ints, p:int) -> int = (r(s, p+0)==105 && r(s, p+1)==110 && r(s, p+2)==102 && r(s, p+3)==111) ? 1 : 0;
fn v_info(s:ints, p:int, ln:int) -> int =
  ln != 4 ? 0 : (let v0 = v_info_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_style_c0(s:ints, p:int) -> int = (r(s, p+0)==115 && r(s, p+1)==116 && r(s, p+2)==121 && r(s, p+3)==108) ? 1 : 0;
fn v_style_c1(s:ints, p:int) -> int = (r(s, p+4)==101) ? 1 : 0;
fn v_style(s:ints, p:int, ln:int) -> int =
  ln != 5 ? 0 : (let v0 = v_style_c0(s, p) in let v1 = v_style_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn v_true_c0(s:ints, p:int) -> int = (r(s, p+0)==116 && r(s, p+1)==114 && r(s, p+2)==117 && r(s, p+3)==101) ? 1 : 0;
fn v_true(s:ints, p:int, ln:int) -> int =
  ln != 4 ? 0 : (let v0 = v_true_c0(s, p) in (v0) == 1 ? 1 : 0);
fn v_false_c0(s:ints, p:int) -> int = (r(s, p+0)==102 && r(s, p+1)==97 && r(s, p+2)==108 && r(s, p+3)==115) ? 1 : 0;
fn v_false_c1(s:ints, p:int) -> int = (r(s, p+4)==101) ? 1 : 0;
fn v_false(s:ints, p:int, ln:int) -> int =
  ln != 5 ? 0 : (let v0 = v_false_c0(s, p) in let v1 = v_false_c1(s, p) in (v0 + v1) == 2 ? 1 : 0);
fn ok_shell(s:ints, p:int, ln:int) -> int =
  let a = v_sh(s, p, ln) in let b = v_bash(s, p, ln) in let c = v_dash(s, p, ln) in
  let d = v_ksh(s, p, ln) in let e = v_busybox(s, p, ln) in
  (a + b + c + d + e) > 0 ? 1 : 0;

fn ok_severity(s:ints, p:int, ln:int) -> int =
  let a = v_error(s, p, ln) in let b = v_warning(s, p, ln) in
  let c = v_info(s, p, ln) in let d = v_style(s, p, ln) in
  (a + b + c + d) > 0 ? 1 : 0;

fn ok_bool(s:ints, p:int, ln:int) -> int =
  let a = v_true(s, p, ln) in let b = v_false(s, p, ln) in
  (a + b) > 0 ? 1 : 0;

// State slots:
// 10=err, 11=n_dir, 12=mode (0=LINE_START, 1=COMMENT, 2=IN_KEY, 3=KEY_TRAIL, 4=IN_VAL_LEAD, 5=IN_VAL)
// 13=key_start, 14=key_end, 15=key_kind, 16=val_start, 17=val_end
// 18=sc_st (0=expect S, 1=expect C, 2..5=digit, 6=comma/end, 9=invalid)
// 19=val_seen_ws_after, 20=sp_bad, 21=sp_prev1, 22=sp_prev2, 23=sp_prev3
// 24=err_set_flag, 25=in_len, 26=ctrl_found

fn finalize_val(s:ints) -> ints =
  let kk = r(s, 15) in
  let vs = r(s, 16) in
  let ve = r(s, 17) in
  let vl = ve > vs ? (ve - vs) : 0 in
  let sc = r(s, 18) in
  let is_en_all = (kk == 2 && v_all(s, vs, vl) == 1) ? 1 : 0 in
  let bad_sc = ((kk == 1 || kk == 2) && (vl == 0 || (is_en_all == 0 && sc != 6))) ? 1 : 0 in
  let bad_sh = (kk == 3 && ok_shell(s, vs, vl) == 0) ? 1 : 0 in
  let bad_sv = (kk == 6 && ok_severity(s, vs, vl) == 0) ? 1 : 0 in
  let bad_bl = ((kk == 4 || kk == 7 || kk == 8) && ok_bool(s, vs, vl) == 0) ? 1 : 0 in
  let sp_p1 = r(s, 21) in let sp_p2 = r(s, 22) in
  let end_dotdot = (sp_p1 == 46 && sp_p2 == 46 && (vl == 2 || r(s, 23) == 47)) ? 1 : 0 in
  let bad_sp = (kk == 5 && (vl == 0 || r(s, 20) == 1 || end_dotdot == 1)) ? 1 : 0 in
  let s1 = set_err_if(s, bad_sc, 6) in
  let s2 = set_err_if(s1, bad_sh, 7) in
  let s3 = set_err_if(s2, bad_sv, 8) in
  let s4 = set_err_if(s3, bad_bl, 9) in
  let s5 = set_err_if(s4, bad_sp, 10) in
  let nd = r(s5, 11) in
  let s6 = w(s5, 11, nd + 1) in
  let s7 = w(s6, 12, 0) in
  let s8 = w(s7, 15, 0) in
  let s9 = w(s8, 16, 0) in
  let s10 = w(s9, 17, 0) in
  let s11 = w(s10, 18, 0) in
  let s12 = w(s11, 19, 0) in
  let s13 = w(s12, 20, 0) in
  let s14 = w(s13, 21, 0) in
  let s15 = w(s14, 22, 0) in
  w(s15, 23, 0);

fn sc_step(st:int, b:int) -> int =
  st == 0 ? (b == 83 ? 1 : 9) :
  (st == 1 ? (b == 67 ? 2 : 9) :
  ((st >= 2 && st <= 5) ? (is_digit(b) == 1 ? (st + 1) : 9) :
  (st == 6 ? (b == 44 ? 0 : 9) : 9)));

fn handle_in_val(s:ints, i:int, b:int) -> ints =
  let ws = is_ws(b) in
  let seen_ws = r(s, 19) in
  let sc0 = r(s, 18) in
  let p1 = r(s, 21) in let p2 = r(s, 22) in let p3 = r(s, 23) in
  let sp_bad0 = r(s, 20) in
  let sp_ws_mid = (ws == 0 && seen_ws == 1) ? 1 : 0 in
  let sc_next = sc_step(sc0, b) in
  let sc_tmp = ws == 1 ? sc0 : sc_next in
  let sc_ws_mid = (ws == 0 && seen_ws == 1) ? 9 : sc_tmp in
  let p3_ok = (p3 == 0 || p3 == 47) ? 1 : 0 in
  let slash_dotdot = (b == 47 && p1 == 46 && p2 == 46 && p3_ok == 1) ? 1 : 0 in
  let sp_hit = (sp_ws_mid == 1 || slash_dotdot == 1 || sp_bad0 == 1) ? 1 : 0 in
  let nws = ws == 0 ? 1 : 0 in
  let s1 = set_slot_if(s, ws, 19, 1) in
  let s2 = set_slot_if(s1, nws, 17, 400 + i + 1) in
  let s3 = w(s2, 18, sc_ws_mid) in
  let s4 = set_slot_if(s3, sp_hit, 20, 1) in
  let s5 = set_slot_if(s4, nws, 23, p2) in
  let s6 = set_slot_if(s5, nws, 22, p1) in
  set_slot_if(s6, nws, 21, b);

fn start_val(s:ints, i:int, b:int) -> ints =
  let sc1 = sc_step(0, b) in
  let s1 = w(s, 12, 5) in
  let s2 = w(s1, 16, 400 + i) in
  let s3 = w(s2, 17, 400 + i + 1) in
  let s4 = w(s3, 18, sc1) in
  let s5 = w(s4, 19, 0) in
  let s6 = w(s5, 20, 0) in
  let s7 = w(s6, 21, b) in
  let s8 = w(s7, 22, 0) in
  w(s8, 23, 0);

fn start_key(s:ints, i:int) -> ints =
  let s1 = w(s, 12, 2) in
  let s2 = w(s1, 13, 400 + i) in
  w(s2, 14, 400 + i + 1);

fn on_eq(s:ints) -> ints =
  let ks = r(s, 13) in
  let ke = r(s, 14) in
  let kl = ke - ks in
  let kk = classify_key(s, ks, kl) in
  let s1 = set_err_if(s, kk == 0 ? 1 : 0, 5) in
  let s2 = w(s1, 15, kk) in
  w(s2, 12, 4);

fn on_missing_eq(s:ints) -> ints =
  let s1 = set_err_if(s, 1, 4) in
  w(s1, 12, 1);

fn on_missing_eq_nl(s:ints) -> ints =
  let s1 = set_err_if(s, 1, 4) in
  w(s1, 12, 0);

fn step_nl(s:ints, mode:int) -> ints =
  mode == 0 ? s :
  (mode == 1 ? w(s, 12, 0) :
  ((mode == 2 || mode == 3) ? on_missing_eq_nl(s) :
  finalize_val(s)));

fn step_mode0(s:ints, i:int, b:int, ws:int) -> ints =
  ws == 1 ? s : (b == 35 ? w(s, 12, 1) : (b == 61 ? on_missing_eq(s) : start_key(s, i)));

fn step_mode2(s:ints, i:int, b:int, ws:int) -> ints =
  b == 61 ? on_eq(s) : (ws == 1 ? w(s, 12, 3) : w(s, 14, 400 + i + 1));

fn step_mode3(s:ints, b:int, ws:int) -> ints =
  ws == 1 ? s : (b == 61 ? on_eq(s) : on_missing_eq(s));

fn step_mode4(s:ints, i:int, b:int, ws:int) -> ints =
  ws == 1 ? s : start_val(s, i, b);

fn step_m01(s:ints, i:int, b:int, ws:int, mode:int) -> ints =
  mode == 0 ? step_mode0(s, i, b, ws) : s;
fn step_m23(s:ints, i:int, b:int, ws:int, mode:int) -> ints =
  mode == 2 ? step_mode2(s, i, b, ws) : step_mode3(s, b, ws);
fn step_m45(s:ints, i:int, b:int, ws:int, mode:int) -> ints =
  mode == 4 ? step_mode4(s, i, b, ws) : handle_in_val(s, i, b);
fn step_body(s:ints, i:int, b:int, ws:int, mode:int) -> ints =
  let s1 = mode <= 1 ? step_m01(s, i, b, ws, mode) : s in
  let s2 = (mode >= 2 && mode <= 3) ? step_m23(s1, i, b, ws, mode) : s1 in
  mode >= 4 ? step_m45(s2, i, b, ws, mode) : s2;
fn step_char(s:ints, i:int, b:int, is_eof:int) -> ints =
  let mode = r(s, 12) in
  let is_nl = (is_eof == 1 || b == 10) ? 1 : 0 in
  let is_cr = (is_eof == 0 && b == 13) ? 1 : 0 in
  let ws = is_ws(b) in
  let s1 = (is_cr == 0 && is_nl == 1) ? step_nl(s, mode) : s in
  (is_cr == 0 && is_nl == 0) ? step_body(s1, i, b, ws, mode) : s1;

fn at(s:ints, pos:int) -> int = r(s, 400 + pos);
fn sec_step(s:ints, i:int) -> ints =
  let n = r(s, 25) in
  (i < n && is_ctrl(at(s, i)) == 1) ? w(s, 26, 1) : s;

fn parse_step(s:ints, i:int) -> ints =
  let n = r(s, 25) in
  let active = (r(s, 24) == 0 && i <= n) ? 1 : 0 in
  let is_eof = i == n ? 1 : 0 in
  let b = is_eof == 1 ? 10 : r(s, 400 + i) in
  active == 1 ? step_char(s, i, b, is_eof) : s;

fn sc_validate(s:ints, ln:int) -> ints =
  let s0 = w(s, 10, 0) in
  let s1 = w(s0, 11, 0) in
  let s2 = w(s1, 12, 0) in
  let s3 = w(s2, 13, 0) in
  let s4 = w(s3, 14, 0) in
  let s5 = w(s4, 15, 0) in
  let s6 = w(s5, 16, 0) in
  let s7 = w(s6, 17, 0) in
  let s8 = w(s7, 18, 0) in
  let s9 = w(s8, 19, 0) in
  let s10 = w(s9, 20, 0) in
  let s11 = w(s10, 21, 0) in
  let s12 = w(s11, 22, 0) in
  let s13 = w(s12, 23, 0) in
  let s14 = w(s13, 24, 0) in
  let s15 = w(s14, 25, ln) in
  let s16 = w(s15, 26, 0) in
  let s17 = set_err_if(s16, (ln <= 0 || ln > 256) ? 1 : 0, 1) in
  let s18 = r(s17, 24) == 0 ? iterate(sec_step, 256, s17) : s17 in
  let s19 = set_err_if(s18, r(s18, 26), 2) in
  let s20 = r(s19, 24) == 0 ? iterate(parse_step, 257, s19) : s19 in
  set_err_if(s20, (r(s20, 24) == 0 && r(s20, 11) == 0) ? 1 : 0, 3);

fn rec_vec(s:ints, tid:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let p = r(s, 4) in
  let s1 = w(s, 4, p + ok) in
  let s2 = w(s1, 100 + tid, got) in
  w(s2, 200 + tid, exp);

fn run_vec(s:ints, tid:int, ln:int, exp:int) -> ints =
  let sr = sc_validate(s, ln) in
  rec_vec(sr, tid, r(sr, 10), exp);

fn t0(s:ints) -> ints =
  let r0_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r0_8 = w(r0_0, 408, 83) in
  let r0_9 = w(r0_8, 409, 67) in
  let r0_10 = w(r0_9, 410, 50) in
  let r0_11 = w(r0_10, 411, 48) in
  let r0_12 = w(r0_11, 412, 56) in
  let r0_13 = w(r0_12, 413, 54) in
  let r0_14 = w(r0_13, 414, 10) in
  run_vec(r0_14, 0, 15, 0);
fn t1(s:ints) -> ints =
  let r1_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r1_8 = wr8(r1_0, 408, 83, 67, 50, 48, 56, 54, 44, 83) in
  let r1_16 = w(r1_8, 416, 67) in
  let r1_17 = w(r1_16, 417, 50) in
  let r1_18 = w(r1_17, 418, 48) in
  let r1_19 = w(r1_18, 419, 52) in
  let r1_20 = w(r1_19, 420, 54) in
  let r1_21 = w(r1_20, 421, 10) in
  run_vec(r1_21, 1, 22, 0);
fn t2(s:ints) -> ints =
  let r2_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r2_8 = wr8(r2_0, 408, 83, 67, 50, 48, 56, 54, 44, 83) in
  let r2_16 = wr8(r2_8, 416, 67, 50, 48, 52, 54, 44, 83, 67) in
  let r2_24 = w(r2_16, 424, 50) in
  let r2_25 = w(r2_24, 425, 48) in
  let r2_26 = w(r2_25, 426, 48) in
  let r2_27 = w(r2_26, 427, 50) in
  let r2_28 = w(r2_27, 428, 10) in
  run_vec(r2_28, 2, 29, 0);
fn t3(s:ints) -> ints =
  let r3_0 = wr8(s, 400, 101, 110, 97, 98, 108, 101, 61, 97) in
  let r3_8 = w(r3_0, 408, 108) in
  let r3_9 = w(r3_8, 409, 108) in
  let r3_10 = w(r3_9, 410, 10) in
  run_vec(r3_10, 3, 11, 0);
fn t4(s:ints) -> ints =
  let r4_0 = wr8(s, 400, 101, 110, 97, 98, 108, 101, 61, 83) in
  let r4_8 = wr8(r4_0, 408, 67, 50, 50, 52, 56, 44, 83, 67) in
  let r4_16 = w(r4_8, 416, 50) in
  let r4_17 = w(r4_16, 417, 50) in
  let r4_18 = w(r4_17, 418, 53) in
  let r4_19 = w(r4_18, 419, 48) in
  let r4_20 = w(r4_19, 420, 10) in
  run_vec(r4_20, 4, 21, 0);
fn t5(s:ints) -> ints =
  let r5_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 115, 104) in
  let r5_8 = w(r5_0, 408, 10) in
  run_vec(r5_8, 5, 9, 0);
fn t6(s:ints) -> ints =
  let r6_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 98, 97) in
  let r6_8 = w(r6_0, 408, 115) in
  let r6_9 = w(r6_8, 409, 104) in
  let r6_10 = w(r6_9, 410, 10) in
  run_vec(r6_10, 6, 11, 0);
fn t7(s:ints) -> ints =
  let r7_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 100, 97) in
  let r7_8 = w(r7_0, 408, 115) in
  let r7_9 = w(r7_8, 409, 104) in
  let r7_10 = w(r7_9, 410, 10) in
  run_vec(r7_10, 7, 11, 0);
fn t8(s:ints) -> ints =
  let r8_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 107, 115) in
  let r8_8 = w(r8_0, 408, 104) in
  let r8_9 = w(r8_8, 409, 10) in
  run_vec(r8_9, 8, 10, 0);
fn t9(s:ints) -> ints =
  let r9_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 98, 117) in
  let r9_8 = w(r9_0, 408, 115) in
  let r9_9 = w(r9_8, 409, 121) in
  let r9_10 = w(r9_9, 410, 98) in
  let r9_11 = w(r9_10, 411, 111) in
  let r9_12 = w(r9_11, 412, 120) in
  let r9_13 = w(r9_12, 413, 10) in
  run_vec(r9_13, 9, 14, 0);
fn t10(s:ints) -> ints =
  let r10_0 = wr8(s, 400, 115, 101, 118, 101, 114, 105, 116, 121) in
  let r10_8 = w(r10_0, 408, 61) in
  let r10_9 = w(r10_8, 409, 101) in
  let r10_10 = w(r10_9, 410, 114) in
  let r10_11 = w(r10_10, 411, 114) in
  let r10_12 = w(r10_11, 412, 111) in
  let r10_13 = w(r10_12, 413, 114) in
  let r10_14 = w(r10_13, 414, 10) in
  run_vec(r10_14, 10, 15, 0);
fn t11(s:ints) -> ints =
  let r11_0 = wr8(s, 400, 115, 101, 118, 101, 114, 105, 116, 121) in
  let r11_8 = wr8(r11_0, 408, 61, 119, 97, 114, 110, 105, 110, 103) in
  let r11_16 = w(r11_8, 416, 10) in
  run_vec(r11_16, 11, 17, 0);
fn t12(s:ints) -> ints =
  let r12_0 = wr8(s, 400, 115, 101, 118, 101, 114, 105, 116, 121) in
  let r12_8 = w(r12_0, 408, 61) in
  let r12_9 = w(r12_8, 409, 105) in
  let r12_10 = w(r12_9, 410, 110) in
  let r12_11 = w(r12_10, 411, 102) in
  let r12_12 = w(r12_11, 412, 111) in
  let r12_13 = w(r12_12, 413, 10) in
  run_vec(r12_13, 12, 14, 0);
fn t13(s:ints) -> ints =
  let r13_0 = wr8(s, 400, 115, 101, 118, 101, 114, 105, 116, 121) in
  let r13_8 = w(r13_0, 408, 61) in
  let r13_9 = w(r13_8, 409, 115) in
  let r13_10 = w(r13_9, 410, 116) in
  let r13_11 = w(r13_10, 411, 121) in
  let r13_12 = w(r13_11, 412, 108) in
  let r13_13 = w(r13_12, 413, 101) in
  let r13_14 = w(r13_13, 414, 10) in
  run_vec(r13_14, 13, 15, 0);
fn t14(s:ints) -> ints =
  let r14_0 = wr8(s, 400, 101, 120, 116, 101, 114, 110, 97, 108) in
  let r14_8 = wr8(r14_0, 408, 45, 115, 111, 117, 114, 99, 101, 115) in
  let r14_16 = wr8(r14_8, 416, 61, 116, 114, 117, 101, 13, 10, 115) in
  let r14_24 = wr8(r14_16, 424, 111, 117, 114, 99, 101, 45, 112, 97) in
  let r14_32 = wr8(r14_24, 432, 116, 104, 61, 83, 67, 82, 73, 80) in
  let r14_40 = wr8(r14_32, 440, 84, 68, 73, 82, 13, 10, 101, 120) in
  let r14_48 = wr8(r14_40, 448, 116, 101, 110, 100, 101, 100, 45, 97) in
  let r14_56 = wr8(r14_48, 456, 110, 97, 108, 121, 115, 105, 115, 61) in
  let r14_64 = wr8(r14_56, 464, 102, 97, 108, 115, 101, 13, 10, 99) in
  let r14_72 = wr8(r14_64, 472, 104, 101, 99, 107, 45, 115, 111, 117) in
  let r14_80 = wr8(r14_72, 480, 114, 99, 101, 100, 61, 116, 114, 117) in
  let r14_88 = w(r14_80, 488, 101) in
  let r14_89 = w(r14_88, 489, 13) in
  let r14_90 = w(r14_89, 490, 10) in
  run_vec(r14_90, 14, 91, 0);
fn t15(s:ints) -> ints =
  let r15_0 = wr8(s, 400, 35, 32, 99, 111, 109, 109, 101, 110) in
  let r15_8 = wr8(r15_0, 408, 116, 10, 10, 32, 32, 35, 32, 105) in
  let r15_16 = wr8(r15_8, 416, 110, 100, 101, 110, 116, 101, 100, 10) in
  let r15_24 = wr8(r15_16, 424, 32, 32, 115, 104, 101, 108, 108, 32) in
  let r15_32 = wr8(r15_24, 432, 61, 32, 98, 97, 115, 104, 32, 32) in
  let r15_40 = w(r15_32, 440, 10) in
  run_vec(r15_40, 15, 41, 0);
fn t16(s:ints) -> ints =
  run_vec(s, 16, 0, 1);
fn t17(s:ints) -> ints =
  let r17_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 98, 97) in
  let r17_8 = w(r17_0, 408, 115) in
  let r17_9 = w(r17_8, 409, 104) in
  let r17_10 = w(r17_9, 410, 1) in
  let r17_11 = w(r17_10, 411, 10) in
  run_vec(r17_11, 17, 12, 2);
fn t18(s:ints) -> ints =
  let r18_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 98, 97) in
  let r18_8 = w(r18_0, 408, 115) in
  let r18_9 = w(r18_8, 409, 104) in
  let r18_10 = w(r18_9, 410, 127) in
  let r18_11 = w(r18_10, 411, 10) in
  run_vec(r18_11, 18, 12, 2);
fn t19(s:ints) -> ints =
  let r19_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r19_8 = wr8(r19_0, 408, 83, 67, 50, 48, 56, 54, 0, 10) in
  run_vec(r19_8, 19, 16, 2);
fn t20(s:ints) -> ints =
  let r20_0 = wr8(s, 400, 35, 32, 106, 117, 115, 116, 32, 97) in
  let r20_8 = wr8(r20_0, 408, 32, 99, 111, 109, 109, 101, 110, 116) in
  let r20_16 = w(r20_8, 416, 10) in
  run_vec(r20_16, 20, 17, 3);
fn t21(s:ints) -> ints =
  let r21_0 = w(s, 400, 32) in
  let r21_1 = w(r21_0, 401, 32) in
  let r21_2 = w(r21_1, 402, 32) in
  let r21_3 = w(r21_2, 403, 10) in
  let r21_4 = w(r21_3, 404, 13) in
  let r21_5 = w(r21_4, 405, 10) in
  run_vec(r21_5, 21, 6, 3);
fn t22(s:ints) -> ints =
  let r22_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 32) in
  let r22_8 = w(r22_0, 408, 83) in
  let r22_9 = w(r22_8, 409, 67) in
  let r22_10 = w(r22_9, 410, 50) in
  let r22_11 = w(r22_10, 411, 48) in
  let r22_12 = w(r22_11, 412, 56) in
  let r22_13 = w(r22_12, 413, 54) in
  let r22_14 = w(r22_13, 414, 10) in
  run_vec(r22_14, 22, 15, 4);
fn t23(s:ints) -> ints =
  let r23_0 = w(s, 400, 115) in
  let r23_1 = w(r23_0, 401, 104) in
  let r23_2 = w(r23_1, 402, 101) in
  let r23_3 = w(r23_2, 403, 108) in
  let r23_4 = w(r23_3, 404, 108) in
  let r23_5 = w(r23_4, 405, 10) in
  run_vec(r23_5, 23, 6, 4);
fn t24(s:ints) -> ints =
  let r24_0 = wr8(s, 400, 102, 111, 111, 61, 98, 97, 114, 10) in
  run_vec(r24_0, 24, 8, 5);
fn t25(s:ints) -> ints =
  let r25_0 = wr8(s, 400, 115, 104, 101, 108, 108, 115, 61, 98) in
  let r25_8 = w(r25_0, 408, 97) in
  let r25_9 = w(r25_8, 409, 115) in
  let r25_10 = w(r25_9, 410, 104) in
  let r25_11 = w(r25_10, 411, 10) in
  run_vec(r25_11, 25, 12, 5);
fn t26(s:ints) -> ints = run_vec(s, 26, 257, 1);
fn t27(s:ints) -> ints =
  let r27_0 = w(s, 400, 61) in
  let r27_1 = w(r27_0, 401, 98) in
  let r27_2 = w(r27_1, 402, 97) in
  let r27_3 = w(r27_2, 403, 115) in
  let r27_4 = w(r27_3, 404, 104) in
  let r27_5 = w(r27_4, 405, 10) in
  run_vec(r27_5, 27, 6, 4);
fn t28(s:ints) -> ints =
  let r28_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r28_8 = w(r28_0, 408, 83) in
  let r28_9 = w(r28_8, 409, 67) in
  let r28_10 = w(r28_9, 410, 50) in
  let r28_11 = w(r28_10, 411, 48) in
  let r28_12 = w(r28_11, 412, 56) in
  let r28_13 = w(r28_12, 413, 10) in
  run_vec(r28_13, 28, 14, 6);
fn t29(s:ints) -> ints =
  let r29_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r29_8 = wr8(r29_0, 408, 83, 67, 50, 48, 56, 54, 54, 10) in
  run_vec(r29_8, 29, 16, 6);
fn t30(s:ints) -> ints =
  let r30_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r30_8 = w(r30_0, 408, 50) in
  let r30_9 = w(r30_8, 409, 48) in
  let r30_10 = w(r30_9, 410, 56) in
  let r30_11 = w(r30_10, 411, 54) in
  let r30_12 = w(r30_11, 412, 10) in
  run_vec(r30_12, 30, 13, 6);
fn t31(s:ints) -> ints =
  let r31_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r31_8 = w(r31_0, 408, 115) in
  let r31_9 = w(r31_8, 409, 99) in
  let r31_10 = w(r31_9, 410, 50) in
  let r31_11 = w(r31_10, 411, 48) in
  let r31_12 = w(r31_11, 412, 56) in
  let r31_13 = w(r31_12, 413, 54) in
  let r31_14 = w(r31_13, 414, 10) in
  run_vec(r31_14, 31, 15, 6);
fn t32(s:ints) -> ints =
  let r32_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r32_8 = wr8(r32_0, 408, 83, 67, 50, 48, 56, 54, 44, 10) in
  run_vec(r32_8, 32, 16, 6);
fn t33(s:ints) -> ints =
  let r33_0 = wr8(s, 400, 100, 105, 115, 97, 98, 108, 101, 61) in
  let r33_8 = w(r33_0, 408, 97) in
  let r33_9 = w(r33_8, 409, 108) in
  let r33_10 = w(r33_9, 410, 108) in
  let r33_11 = w(r33_10, 411, 10) in
  run_vec(r33_11, 33, 12, 6);
fn t34(s:ints) -> ints =
  let r34_0 = wr8(s, 400, 101, 110, 97, 98, 108, 101, 61, 10) in
  run_vec(r34_0, 34, 8, 6);
fn t35(s:ints) -> ints =
  let r35_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 122, 115) in
  let r35_8 = w(r35_0, 408, 104) in
  let r35_9 = w(r35_8, 409, 10) in
  run_vec(r35_9, 35, 10, 7);
fn t36(s:ints) -> ints =
  let r36_0 = wr8(s, 400, 115, 104, 101, 108, 108, 61, 102, 105) in
  let r36_8 = w(r36_0, 408, 115) in
  let r36_9 = w(r36_8, 409, 104) in
  let r36_10 = w(r36_9, 410, 10) in
  run_vec(r36_10, 36, 11, 7);
fn t37(s:ints) -> ints =
  let r37_0 = wr8(s, 400, 115, 101, 118, 101, 114, 105, 116, 121) in
  let r37_8 = w(r37_0, 408, 61) in
  let r37_9 = w(r37_8, 409, 102) in
  let r37_10 = w(r37_9, 410, 97) in
  let r37_11 = w(r37_10, 411, 116) in
  let r37_12 = w(r37_11, 412, 97) in
  let r37_13 = w(r37_12, 413, 108) in
  let r37_14 = w(r37_13, 414, 10) in
  run_vec(r37_14, 37, 15, 8);
fn t38(s:ints) -> ints =
  let r38_0 = wr8(s, 400, 115, 101, 118, 101, 114, 105, 116, 121) in
  let r38_8 = w(r38_0, 408, 61) in
  let r38_9 = w(r38_8, 409, 119) in
  let r38_10 = w(r38_9, 410, 97) in
  let r38_11 = w(r38_10, 411, 114) in
  let r38_12 = w(r38_11, 412, 110) in
  let r38_13 = w(r38_12, 413, 10) in
  run_vec(r38_13, 38, 14, 8);
fn t39(s:ints) -> ints =
  let r39_0 = wr8(s, 400, 101, 120, 116, 101, 114, 110, 97, 108) in
  let r39_8 = wr8(r39_0, 408, 45, 115, 111, 117, 114, 99, 101, 115) in
  let r39_16 = w(r39_8, 416, 61) in
  let r39_17 = w(r39_16, 417, 121) in
  let r39_18 = w(r39_17, 418, 101) in
  let r39_19 = w(r39_18, 419, 115) in
  let r39_20 = w(r39_19, 420, 10) in
  run_vec(r39_20, 39, 21, 9);
fn t40(s:ints) -> ints =
  let r40_0 = wr8(s, 400, 101, 120, 116, 101, 110, 100, 101, 100) in
  let r40_8 = wr8(r40_0, 408, 45, 97, 110, 97, 108, 121, 115, 105) in
  let r40_16 = w(r40_8, 416, 115) in
  let r40_17 = w(r40_16, 417, 61) in
  let r40_18 = w(r40_17, 418, 49) in
  let r40_19 = w(r40_18, 419, 10) in
  run_vec(r40_19, 40, 20, 9);
fn t41(s:ints) -> ints =
  let r41_0 = wr8(s, 400, 99, 104, 101, 99, 107, 45, 115, 111) in
  let r41_8 = wr8(r41_0, 408, 117, 114, 99, 101, 100, 61, 84, 114) in
  let r41_16 = w(r41_8, 416, 117) in
  let r41_17 = w(r41_16, 417, 101) in
  let r41_18 = w(r41_17, 418, 10) in
  run_vec(r41_18, 41, 19, 9);
fn t42(s:ints) -> ints =
  let r42_0 = wr8(s, 400, 115, 111, 117, 114, 99, 101, 45, 112) in
  let r42_8 = wr8(r42_0, 408, 97, 116, 104, 61, 46, 46, 47, 115) in
  let r42_16 = w(r42_8, 416, 99) in
  let r42_17 = w(r42_16, 417, 114) in
  let r42_18 = w(r42_17, 418, 105) in
  let r42_19 = w(r42_18, 419, 112) in
  let r42_20 = w(r42_19, 420, 116) in
  let r42_21 = w(r42_20, 421, 115) in
  let r42_22 = w(r42_21, 422, 10) in
  run_vec(r42_22, 42, 23, 10);
fn t43(s:ints) -> ints =
  let r43_0 = wr8(s, 400, 115, 111, 117, 114, 99, 101, 45, 112) in
  let r43_8 = wr8(r43_0, 408, 97, 116, 104, 61, 97, 47, 46, 46) in
  let r43_16 = w(r43_8, 416, 47) in
  let r43_17 = w(r43_16, 417, 98) in
  let r43_18 = w(r43_17, 418, 10) in
  run_vec(r43_18, 43, 19, 10);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1397244747) in let s1 = w(s0, 1, 1) in let s2 = w(s1, 2, 0) in let s3 = w(s2, 3, 44) in
  let s4 = w(s3, 4, 0) in let s5 = w(s4, 5, 44) in let s6 = w(s5, 6, 4) in let s7 = w(s6, 7, 16) in
  let k0 = t0(s7) in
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
