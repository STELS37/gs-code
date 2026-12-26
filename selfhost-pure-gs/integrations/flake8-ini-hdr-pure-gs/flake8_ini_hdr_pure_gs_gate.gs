
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_slot_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let old = r(s, idx) in w(s, idx, cond != 0 ? val : old);
fn set_err_if(s:ints, cond:int, e:int) -> ints =
  let e0 = r(s, 10) in w(s, 10, (cond != 0 && e0 == 0) ? e : e0);

fn is_ws(b:int) -> int = (b == 32) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_key_ch(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 65 && b <= 90) || (b >= 48 && b <= 57) || b == 45 || b == 95) ? 1 : 0;
fn is_sec_ch(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 65 && b <= 90) || (b >= 48 && b <= 57) || b == 45 || b == 95 || b == 46) ? 1 : 0;
fn is_code_ch(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 65 && b <= 90) || (b >= 48 && b <= 57) || b == 44 || b == 32 || b == 95 || b == 45) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 10 && b != 13 && b != 9) || b == 127) ? 1 : 0;

fn match_key(kl:int, kh1:int, kh2:int) -> int = ((kl == 15 && kh1 == 833820 && kh2 == 25802) ? 0 : (((kl == 14 && kh1 == 264347 && kh2 == 800368) ? 1 : (((kl == 14 && kh1 == 835651 && kh2 == 165333) ? 2 : (((kl == 11 && kh1 == 167868 && kh2 == 656213) ? 3 : (((kl == 6 && kh1 == 748995 && kh2 == 815185) ? 4 : (((kl == 13 && kh1 == 607342 && kh2 == 334845) ? 5 : (((kl == 6 && kh1 == 820321 && kh2 == 274161) ? 6 : (((kl == 13 && kh1 == 678668 && kh2 == 793854) ? 7 : (((kl == 7 && kh1 == 362010 && kh2 == 93652) ? 8 : (((kl == 16 && kh1 == 754125 && kh2 == 529508) ? 9 : (((kl == 5 && kh1 == 581814 && kh2 == 446103) ? 10 : (((kl == 10 && kh1 == 757521 && kh2 == 632646) ? 11 : (((kl == 11 && kh1 == 337078 && kh2 == 640498) ? 12 : (((kl == 6 && kh1 == 575359 && kh2 == 774678) ? 13 : (-1))))))))))))))))))))))))))));
fn is_bool_val(vl:int, vh1:int, vh2:int) -> int = ((vl == 4 && vh1 == 242813 && vh2 == 851430) || (vl == 5 && vh1 == 451938 && vh2 == 71300) || (vl == 4 && vh1 == 304117 && vh2 == 570840) || (vl == 5 && vh1 == 482738 && vh2 == 631757) || (vl == 3 && vh1 == 826413 && vh2 == 711435) || (vl == 2 && vh1 == 134648 && vh2 == 259178) || (vl == 1 && vh1 == 966 && vh2 == 1830) || (vl == 1 && vh1 == 965 && vh2 == 1829)) ? 1 : 0;
fn is_fmt_val(vl:int, vh1:int, vh2:int) -> int = ((vl == 7 && vh1 == 44326 && vh2 == 29887) || (vl == 6 && vh1 == 749417 && vh2 == 229848) || (vl == 14 && vh1 == 817562 && vh2 == 176) || (vl == 13 && vh1 == 648357 && vh2 == 690346)) ? 1 : 0;
fn is_flake8_sec(sl:int, sh1:int, sh2:int) -> int = (sl == 6 && sh1 == 826957 && sh2 == 234844) ? 1 : 0;

fn pow2(k:int) -> int = k == 0 ? 1 : (k == 1 ? 2 : (k == 2 ? 4 : (k == 3 ? 8 : (k == 4 ? 16 : (k == 5 ? 32 : (k == 6 ? 64 : (k == 7 ? 128 : (k == 8 ? 256 : (k == 9 ? 512 : (k == 10 ? 1024 : (k == 11 ? 2048 : (k == 12 ? 4096 : 8192))))))))))));
fn check_bit(mask:int, bit:int) -> int = ((mask / pow2(bit)) % 2) != 0 ? 1 : 0;
fn set_bit(mask:int, bit:int) -> int = check_bit(mask, bit) != 0 ? mask : (mask + pow2(bit));

fn rs(s:ints, go:int, i:int, v:int) -> ints = let o = r(s, i) in w(s, i, go != 0 ? v : o);
fn rst_a(s:ints, go:int) -> ints =
  let s1 = rs(s, go, 11, 0) in let s2 = rs(s1, go, 14, 7) in let s3 = rs(s2, go, 29, 13) in
  let s4 = rs(s3, go, 23, 0) in let s5 = rs(s4, go, 33, 0) in let s6 = rs(s5, go, 36, 0) in
  let s7 = rs(s6, go, 26, 7) in let s8 = rs(s7, go, 28, 13) in rs(s8, go, 16, 0);
fn rst_b(s:ints, go:int) -> ints =
  let s1 = rs(s, go, 34, 0) in let s2 = rs(s1, go, 35, 0) in let s3 = rs(s2, go, 25, 7) in
  let s4 = rs(s3, go, 27, 13) in let s5 = rs(s4, go, 17, 0) in let s6 = rs(s5, go, 18, 0) in
  let s7 = rs(s6, go, 19, 0) in let s8 = rs(s7, go, 20, 1) in let s9 = rs(s8, go, 31, 0) in
  rs(s9, go, 32, 0);
fn reset_line(s:ints, go:int) -> ints = let s1 = rst_a(s, go) in rst_b(s1, go);

fn fin_sec(s:ints, go:int) -> ints =
  let closed = r(s, 36) in
  let sbad = r(s, 33) in
  let sl = r(s, 23) in
  let sh1 = r(s, 14) in
  let sh2 = r(s, 29) in
  let seen = r(s, 12) in
  let err0 = r(s, 10) in
  let hd0 = r(s, 22) in
  let bad = (go != 0 && (closed == 0 || sbad != 0 || is_flake8_sec(sl, sh1, sh2) == 0)) ? 1 : 0 in
  let dup = (go != 0 && bad == 0 && seen != 0) ? 1 : 0 in
  let ok = (go != 0 && bad == 0 && dup == 0) ? 1 : 0 in
  let nerr = err0 != 0 ? err0 : (bad != 0 ? 5 : (dup != 0 ? 7 : 0)) in
  let nseen = ok != 0 ? 1 : seen in
  let nhd = ok != 0 ? 1 : hd0 in
  let s1 = w(s, 10, nerr) in
  let s2 = w(s1, 12, nseen) in
  w(s2, 22, nhd);

fn check_val(s:ints, kid:int, go:int) -> ints =
  let vl = r(s, 17) in
  let vh1 = r(s, 25) in
  let vh2 = r(s, 27) in
  let vint = r(s, 18) in
  let vneg = r(s, 19) in
  let vall = r(s, 20) in
  let vbad = r(s, 32) in
  let vlc = r(s, 31) in
  let e_empty = (go != 0 && vl == 0) ? 1 : 0 in
  let e_i1024 = (go != 0 && vl != 0 && (kid == 0 || kid == 2) && (vall == 0 || vneg != 0 || vint < 1 || vint > 1024)) ? 1 : 0 in
  let comp_pos = (vneg == 0 && vint >= 1 && vint <= 100) ? 1 : 0 in
  let comp_neg = (vneg == 1 && vint == 1) ? 1 : 0 in
  let comp_ok = (vall != 0 && (comp_pos != 0 || comp_neg != 0)) ? 1 : 0 in
  let e_comp = (go != 0 && vl != 0 && kid == 1 && comp_ok == 0) ? 1 : 0 in
  let e_ind = (go != 0 && vl != 0 && kid == 3 && (vall == 0 || vneg != 0 || vint < 1 || vint > 16)) ? 1 : 0 in
  let e_code = (go != 0 && vl != 0 && kid >= 4 && kid <= 7 && (vbad != 0 || vlc != 0)) ? 1 : 0 in
  let e_bool = (go != 0 && vl != 0 && kid >= 10 && kid <= 12 && is_bool_val(vl, vh1, vh2) == 0) ? 1 : 0 in
  let e_fmt = (go != 0 && vl != 0 && kid == 13 && is_fmt_val(vl, vh1, vh2) == 0) ? 1 : 0 in
  let s1 = set_err_if(s, e_empty, 13) in
  let s2 = set_err_if(s1, e_i1024, 11) in
  let s3 = set_err_if(s2, e_comp, 11) in
  let s4 = set_err_if(s3, e_ind, 11) in
  let s5 = set_err_if(s4, e_code, 13) in
  let s6 = set_err_if(s5, e_bool, 12) in
  set_err_if(s6, e_fmt, 13);

fn fin_kv(s:ints, go:int) -> ints =
  let eq = r(s, 35) in
  let seen = r(s, 12) in
  let kbad = r(s, 34) in
  let kl = r(s, 16) in
  let kh1 = r(s, 26) in
  let kh2 = r(s, 28) in
  let kid = match_key(kl, kh1, kh2) in
  let dmask = r(s, 13) in
  let e_pre = (go != 0 && seen == 0) ? 1 : 0 in
  let e_eq = (go != 0 && seen != 0 && eq == 0) ? 1 : 0 in
  let e_unk = (go != 0 && seen != 0 && eq != 0 && (kbad != 0 || kid < 0)) ? 1 : 0 in
  let e_dup = (go != 0 && seen != 0 && eq != 0 && kbad == 0 && kid >= 0 && check_bit(dmask, kid) != 0) ? 1 : 0 in
  let ok = (go != 0 && e_pre == 0 && e_eq == 0 && e_unk == 0 && e_dup == 0) ? 1 : 0 in
  let nmask = ok != 0 ? set_bit(dmask, kid) : dmask in
  let s1 = set_err_if(s, e_pre, 6) in
  let s2 = set_err_if(s1, e_eq, 8) in
  let s3 = set_err_if(s2, e_unk, 9) in
  let s4 = set_err_if(s3, e_dup, 10) in
  let s5 = set_slot_if(s4, ok, 13, nmask) in
  let s6 = set_slot_if(s5, ok, 22, 1) in
  check_val(s6, kid, ok);

fn fin_line_do(s:ints) -> ints =
  let m = r(s, 11) in
  let err = r(s, 10) in
  let s1 = (err == 0 && (m == 2 || m == 3)) ? fin_sec(s, 1) : ((err == 0 && m >= 4) ? fin_kv(s, 1) : s) in
  let err2 = r(s1, 10) in
  err2 == 0 ? reset_line(s1, 1) : s1;

fn fin_line(s:ints, go:int) -> ints = go != 0 ? fin_line_do(s) : s;

fn feed_key(s:ints, b:int, go:int) -> ints =
  let is_eq = (go != 0 && b == 61) ? 1 : 0 in
  let ws = (go != 0 && is_ws(b) != 0) ? 1 : 0 in
  let is_ch = (go != 0 && is_eq == 0 && ws == 0) ? 1 : 0 in
  let kl = r(s, 16) in
  let kh1 = r(s, 26) in
  let kh2 = r(s, 28) in
  let kb = is_key_ch(b) == 0 ? 1 : r(s, 34) in
  let s1 = set_slot_if(s, is_eq, 35, 1) in
  let s2 = set_slot_if(s1, is_eq, 11, 6) in
  let s3 = set_slot_if(s2, ws, 11, 5) in
  let s4 = set_slot_if(s3, is_ch, 16, kl + 1) in
  let s5 = set_slot_if(s4, is_ch, 26, (kh1 * 131 + b) % 1000003) in
  let s6 = set_slot_if(s5, is_ch, 28, (kh2 * 137 + b) % 1000033) in
  set_slot_if(s6, is_ch, 34, kb);

fn feed_val(s:ints, b:int, go:int) -> ints =
  let vl = r(s, 17) in
  let vh1 = r(s, 25) in
  let vh2 = r(s, 27) in
  let vint = r(s, 18) in
  let vneg = r(s, 19) in
  let vall = r(s, 20) in
  let vbad = (is_code_ch(b) == 0 ? 1 : r(s, 32)) in
  let vlc = (b == 44 ? 1 : 0) in
  let nvneg = (vl == 0 && b == 45) ? 1 : vneg in
  let nvall = (vl == 0 && b == 45) ? vall : (is_digit(b) != 0 ? vall : 0) in
  let nvint = (is_digit(b) != 0 && vint < 100000) ? (vint * 10 + (b - 48)) : vint in
  let s1 = set_slot_if(s, go, 17, vl + 1) in
  let s2 = set_slot_if(s1, go, 25, (vh1 * 131 + b) % 1000003) in
  let s3 = set_slot_if(s2, go, 27, (vh2 * 137 + b) % 1000033) in
  let s4 = set_slot_if(s3, go, 18, nvint) in
  let s5 = set_slot_if(s4, go, 19, nvneg) in
  let s6 = set_slot_if(s5, go, 20, nvall) in
  let s7 = set_slot_if(s6, go, 32, vbad) in
  let s8 = set_slot_if(s7, go, 31, vlc) in
  set_slot_if(s8, go, 11, 7);

fn feed_sec(s:ints, b:int, go:int) -> ints =
  let is_cl = (go != 0 && b == 93) ? 1 : 0 in
  let is_ch = (go != 0 && is_cl == 0) ? 1 : 0 in
  let sl = r(s, 23) in
  let sh1 = r(s, 14) in
  let sh2 = r(s, 29) in
  let sb = is_sec_ch(b) == 0 ? 1 : r(s, 33) in
  let s1 = set_slot_if(s, is_cl, 36, 1) in
  let s2 = set_slot_if(s1, is_cl, 11, 3) in
  let s3 = set_slot_if(s2, is_ch, 23, sl + 1) in
  let s4 = set_slot_if(s3, is_ch, 14, (sh1 * 131 + b) % 1000003) in
  let s5 = set_slot_if(s4, is_ch, 29, (sh2 * 137 + b) % 1000033) in
  set_slot_if(s5, is_ch, 33, sb);

fn step_byte_act(s:ints, b:int, go:int) -> ints =
  let m = r(s, 11) in
  let ws = is_ws(b) in
  let m0_cmt = (go != 0 && m == 0 && (b == 35 || b == 59)) ? 1 : 0 in
  let m0_sec = (go != 0 && m == 0 && b == 91) ? 1 : 0 in
  let m0_key = (go != 0 && m == 0 && ws == 0 && m0_cmt == 0 && m0_sec == 0) ? 1 : 0 in
  let m2_do = (go != 0 && m == 2) ? 1 : 0 in
  let m3_err = (go != 0 && m == 3 && ws == 0) ? 1 : 0 in
  let m4_do = (go != 0 && m == 4) ? 1 : 0 in
  let m5_eq = (go != 0 && m == 5 && b == 61) ? 1 : 0 in
  let m5_err = (go != 0 && m == 5 && ws == 0 && b != 61) ? 1 : 0 in
  let m6_do = (go != 0 && m == 6 && ws == 0) ? 1 : 0 in
  let m7_ws = (go != 0 && m == 7 && ws != 0) ? 1 : 0 in
  let m7_do = (go != 0 && m == 7 && ws == 0) ? 1 : 0 in
  let m8_do = (go != 0 && m == 8 && ws == 0) ? 1 : 0 in
  let s1 = set_slot_if(s, m0_cmt, 11, 1) in
  let s2 = set_slot_if(s1, m0_sec, 11, 2) in
  let s3 = set_slot_if(s2, m0_key, 11, 4) in
  let s4 = feed_key(s3, b, (m0_key != 0 || m4_do != 0) ? 1 : 0) in
  let s5 = feed_sec(s4, b, m2_do) in
  let s6 = set_err_if(s5, m3_err, 5) in
  let s7 = set_slot_if(s6, m5_eq, 35, 1) in
  let s8 = set_slot_if(s7, m5_eq, 11, 6) in
  let s9 = set_err_if(s8, m5_err, 8) in
  let s10 = set_slot_if(s9, m7_ws, 11, 8) in
  feed_val(s10, b, (m6_do != 0 || m7_do != 0 || m8_do != 0) ? 1 : 0);

fn sb_rst(s:ints, b:int, is_lf:int, is_reg:int) -> ints =
  let e = r(s, 10) in
  let fl_rst = (is_lf != 0 && e == 0) ? 1 : 0 in
  step_byte_act(reset_line(s, fl_rst), b, is_reg);

fn sb_fin(s:ints, b:int, is_lf:int, is_reg:int) -> ints =
  let m_fl = r(s, 11) in
  let e_fl = r(s, 10) in
  let fl_sec = (is_lf != 0 && e_fl == 0 && (m_fl == 2 || m_fl == 3)) ? 1 : 0 in
  let fl_kv = (is_lf != 0 && e_fl == 0 && m_fl >= 4) ? 1 : 0 in
  sb_rst(fin_kv(fin_sec(s, fl_sec), fl_kv), b, is_lf, is_reg);

fn step_byte(s:ints, i:int) -> ints =
  let err = r(s, 10) in
  let n = r(s, 15) in
  let go = (err == 0 && i <= n) ? 1 : 0 in
  let b = r(s, 1024 + i) in
  let cr = r(s, 21) in
  let e_cr = (go != 0 && cr != 0 && b != 10) ? 1 : 0 in
  let e_tab = (go != 0 && e_cr == 0 && b == 9) ? 1 : 0 in
  let e_ctl = (go != 0 && e_cr == 0 && e_tab == 0 && is_ctrl(b) != 0) ? 1 : 0 in
  let is_cr = (go != 0 && e_cr == 0 && e_tab == 0 && e_ctl == 0 && b == 13) ? 1 : 0 in
  let is_lf = (go != 0 && e_cr == 0 && e_tab == 0 && e_ctl == 0 && b == 10) ? 1 : 0 in
  let is_reg = (go != 0 && e_cr == 0 && e_tab == 0 && e_ctl == 0 && is_cr == 0 && is_lf == 0) ? 1 : 0 in
  let s1 = set_err_if(s, e_cr, 2) in
  let s2 = set_err_if(s1, e_tab, 3) in
  let s3 = set_err_if(s2, e_ctl, 2) in
  let s4 = set_slot_if(s3, is_cr, 21, 1) in
  let s5 = set_slot_if(s4, is_lf, 21, 0) in
  sb_fin(s5, b, is_lf, is_reg);

fn finalize_buf(s:ints) -> ints =
  let e0 = r(s, 10) in
  let hd = r(s, 22) in
  let empty_cfg = (e0 == 0 && hd == 0) ? 1 : 0 in
  set_err_if(s, empty_cfg, 4);

fn validate_buf(s:ints, n:int) -> ints =
  let bad_len = (n <= 0 || n > 511) ? 1 : 0 in
  let s0 = w(s, 10, bad_len) in
  let s1 = w(s0, 12, 0) in
  let s2 = w(s1, 13, 0) in
  let s3 = w(s2, 21, 0) in
  let s4 = w(s3, 22, 0) in
  let s5 = w(s4, 15, n) in
  let s6 = set_slot_if(s5, bad_len == 0 ? 1 : 0, 1024 + (bad_len == 0 ? n : 0), 10) in
  let s7 = reset_line(s6, 1) in
  finalize_buf(iterate(step_byte, 512, s7));

fn load_tc_0(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  let s28 = w(s27, 1052, 56) in
  w(s28, 1053, 10);
fn run_tc_0(s:ints) -> ints =
  let s1 = load_tc_0(s) in
  let s2 = validate_buf(s1, 30) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 0, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_1(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 49) in
  let s28 = w(s27, 1052, 50) in
  let s29 = w(s28, 1053, 48) in
  let s30 = w(s29, 1054, 10) in
  let s31 = w(s30, 1055, 109) in
  let s32 = w(s31, 1056, 97) in
  let s33 = w(s32, 1057, 120) in
  let s34 = w(s33, 1058, 45) in
  let s35 = w(s34, 1059, 99) in
  let s36 = w(s35, 1060, 111) in
  let s37 = w(s36, 1061, 109) in
  let s38 = w(s37, 1062, 112) in
  let s39 = w(s38, 1063, 108) in
  let s40 = w(s39, 1064, 101) in
  let s41 = w(s40, 1065, 120) in
  let s42 = w(s41, 1066, 105) in
  let s43 = w(s42, 1067, 116) in
  let s44 = w(s43, 1068, 121) in
  let s45 = w(s44, 1069, 32) in
  let s46 = w(s45, 1070, 61) in
  let s47 = w(s46, 1071, 32) in
  let s48 = w(s47, 1072, 49) in
  let s49 = w(s48, 1073, 53) in
  let s50 = w(s49, 1074, 10) in
  let s51 = w(s50, 1075, 109) in
  let s52 = w(s51, 1076, 97) in
  let s53 = w(s52, 1077, 120) in
  let s54 = w(s53, 1078, 45) in
  let s55 = w(s54, 1079, 100) in
  let s56 = w(s55, 1080, 111) in
  let s57 = w(s56, 1081, 99) in
  let s58 = w(s57, 1082, 45) in
  let s59 = w(s58, 1083, 108) in
  let s60 = w(s59, 1084, 101) in
  let s61 = w(s60, 1085, 110) in
  let s62 = w(s61, 1086, 103) in
  let s63 = w(s62, 1087, 116) in
  let s64 = w(s63, 1088, 104) in
  let s65 = w(s64, 1089, 32) in
  let s66 = w(s65, 1090, 61) in
  let s67 = w(s66, 1091, 32) in
  let s68 = w(s67, 1092, 49) in
  let s69 = w(s68, 1093, 48) in
  let s70 = w(s69, 1094, 48) in
  let s71 = w(s70, 1095, 10) in
  let s72 = w(s71, 1096, 105) in
  let s73 = w(s72, 1097, 110) in
  let s74 = w(s73, 1098, 100) in
  let s75 = w(s74, 1099, 101) in
  let s76 = w(s75, 1100, 110) in
  let s77 = w(s76, 1101, 116) in
  let s78 = w(s77, 1102, 45) in
  let s79 = w(s78, 1103, 115) in
  let s80 = w(s79, 1104, 105) in
  let s81 = w(s80, 1105, 122) in
  let s82 = w(s81, 1106, 101) in
  let s83 = w(s82, 1107, 32) in
  let s84 = w(s83, 1108, 61) in
  let s85 = w(s84, 1109, 32) in
  let s86 = w(s85, 1110, 52) in
  let s87 = w(s86, 1111, 10) in
  let s88 = w(s87, 1112, 105) in
  let s89 = w(s88, 1113, 103) in
  let s90 = w(s89, 1114, 110) in
  let s91 = w(s90, 1115, 111) in
  let s92 = w(s91, 1116, 114) in
  let s93 = w(s92, 1117, 101) in
  let s94 = w(s93, 1118, 32) in
  let s95 = w(s94, 1119, 61) in
  let s96 = w(s95, 1120, 32) in
  let s97 = w(s96, 1121, 69) in
  let s98 = w(s97, 1122, 50) in
  let s99 = w(s98, 1123, 48) in
  let s100 = w(s99, 1124, 51) in
  let s101 = w(s100, 1125, 44) in
  let s102 = w(s101, 1126, 32) in
  let s103 = w(s102, 1127, 87) in
  let s104 = w(s103, 1128, 53) in
  let s105 = w(s104, 1129, 48) in
  let s106 = w(s105, 1130, 51) in
  let s107 = w(s106, 1131, 10) in
  let s108 = w(s107, 1132, 101) in
  let s109 = w(s108, 1133, 120) in
  let s110 = w(s109, 1134, 116) in
  let s111 = w(s110, 1135, 101) in
  let s112 = w(s111, 1136, 110) in
  let s113 = w(s112, 1137, 100) in
  let s114 = w(s113, 1138, 45) in
  let s115 = w(s114, 1139, 105) in
  let s116 = w(s115, 1140, 103) in
  let s117 = w(s116, 1141, 110) in
  let s118 = w(s117, 1142, 111) in
  let s119 = w(s118, 1143, 114) in
  let s120 = w(s119, 1144, 101) in
  let s121 = w(s120, 1145, 32) in
  let s122 = w(s121, 1146, 61) in
  let s123 = w(s122, 1147, 32) in
  let s124 = w(s123, 1148, 69) in
  let s125 = w(s124, 1149, 53) in
  let s126 = w(s125, 1150, 48) in
  let s127 = w(s126, 1151, 49) in
  let s128 = w(s127, 1152, 10) in
  let s129 = w(s128, 1153, 115) in
  let s130 = w(s129, 1154, 101) in
  let s131 = w(s130, 1155, 108) in
  let s132 = w(s131, 1156, 101) in
  let s133 = w(s132, 1157, 99) in
  let s134 = w(s133, 1158, 116) in
  let s135 = w(s134, 1159, 32) in
  let s136 = w(s135, 1160, 61) in
  let s137 = w(s136, 1161, 32) in
  let s138 = w(s137, 1162, 69) in
  let s139 = w(s138, 1163, 44) in
  let s140 = w(s139, 1164, 32) in
  let s141 = w(s140, 1165, 87) in
  let s142 = w(s141, 1166, 44) in
  let s143 = w(s142, 1167, 32) in
  let s144 = w(s143, 1168, 70) in
  let s145 = w(s144, 1169, 10) in
  let s146 = w(s145, 1170, 101) in
  let s147 = w(s146, 1171, 120) in
  let s148 = w(s147, 1172, 116) in
  let s149 = w(s148, 1173, 101) in
  let s150 = w(s149, 1174, 110) in
  let s151 = w(s150, 1175, 100) in
  let s152 = w(s151, 1176, 45) in
  let s153 = w(s152, 1177, 115) in
  let s154 = w(s153, 1178, 101) in
  let s155 = w(s154, 1179, 108) in
  let s156 = w(s155, 1180, 101) in
  let s157 = w(s156, 1181, 99) in
  let s158 = w(s157, 1182, 116) in
  let s159 = w(s158, 1183, 32) in
  let s160 = w(s159, 1184, 61) in
  let s161 = w(s160, 1185, 32) in
  let s162 = w(s161, 1186, 66) in
  let s163 = w(s162, 1187, 57) in
  let s164 = w(s163, 1188, 53) in
  let s165 = w(s164, 1189, 48) in
  let s166 = w(s165, 1190, 10) in
  let s167 = w(s166, 1191, 101) in
  let s168 = w(s167, 1192, 120) in
  let s169 = w(s168, 1193, 99) in
  let s170 = w(s169, 1194, 108) in
  let s171 = w(s170, 1195, 117) in
  let s172 = w(s171, 1196, 100) in
  let s173 = w(s172, 1197, 101) in
  let s174 = w(s173, 1198, 32) in
  let s175 = w(s174, 1199, 61) in
  let s176 = w(s175, 1200, 32) in
  let s177 = w(s176, 1201, 46) in
  let s178 = w(s177, 1202, 103) in
  let s179 = w(s178, 1203, 105) in
  let s180 = w(s179, 1204, 116) in
  let s181 = w(s180, 1205, 44) in
  let s182 = w(s181, 1206, 95) in
  let s183 = w(s182, 1207, 95) in
  let s184 = w(s183, 1208, 112) in
  let s185 = w(s184, 1209, 121) in
  let s186 = w(s185, 1210, 99) in
  let s187 = w(s186, 1211, 97) in
  let s188 = w(s187, 1212, 99) in
  let s189 = w(s188, 1213, 104) in
  let s190 = w(s189, 1214, 101) in
  let s191 = w(s190, 1215, 95) in
  let s192 = w(s191, 1216, 95) in
  let s193 = w(s192, 1217, 44) in
  let s194 = w(s193, 1218, 98) in
  let s195 = w(s194, 1219, 117) in
  let s196 = w(s195, 1220, 105) in
  let s197 = w(s196, 1221, 108) in
  let s198 = w(s197, 1222, 100) in
  let s199 = w(s198, 1223, 10) in
  let s200 = w(s199, 1224, 112) in
  let s201 = w(s200, 1225, 101) in
  let s202 = w(s201, 1226, 114) in
  let s203 = w(s202, 1227, 45) in
  let s204 = w(s203, 1228, 102) in
  let s205 = w(s204, 1229, 105) in
  let s206 = w(s205, 1230, 108) in
  let s207 = w(s206, 1231, 101) in
  let s208 = w(s207, 1232, 45) in
  let s209 = w(s208, 1233, 105) in
  let s210 = w(s209, 1234, 103) in
  let s211 = w(s210, 1235, 110) in
  let s212 = w(s211, 1236, 111) in
  let s213 = w(s212, 1237, 114) in
  let s214 = w(s213, 1238, 101) in
  let s215 = w(s214, 1239, 115) in
  let s216 = w(s215, 1240, 32) in
  let s217 = w(s216, 1241, 61) in
  let s218 = w(s217, 1242, 32) in
  let s219 = w(s218, 1243, 95) in
  let s220 = w(s219, 1244, 95) in
  let s221 = w(s220, 1245, 105) in
  let s222 = w(s221, 1246, 110) in
  let s223 = w(s222, 1247, 105) in
  let s224 = w(s223, 1248, 116) in
  let s225 = w(s224, 1249, 95) in
  let s226 = w(s225, 1250, 95) in
  let s227 = w(s226, 1251, 46) in
  let s228 = w(s227, 1252, 112) in
  let s229 = w(s228, 1253, 121) in
  let s230 = w(s229, 1254, 58) in
  let s231 = w(s230, 1255, 70) in
  let s232 = w(s231, 1256, 52) in
  let s233 = w(s232, 1257, 48) in
  let s234 = w(s233, 1258, 49) in
  let s235 = w(s234, 1259, 10) in
  let s236 = w(s235, 1260, 99) in
  let s237 = w(s236, 1261, 111) in
  let s238 = w(s237, 1262, 117) in
  let s239 = w(s238, 1263, 110) in
  let s240 = w(s239, 1264, 116) in
  let s241 = w(s240, 1265, 32) in
  let s242 = w(s241, 1266, 61) in
  let s243 = w(s242, 1267, 32) in
  let s244 = w(s243, 1268, 116) in
  let s245 = w(s244, 1269, 114) in
  let s246 = w(s245, 1270, 117) in
  let s247 = w(s246, 1271, 101) in
  let s248 = w(s247, 1272, 10) in
  let s249 = w(s248, 1273, 115) in
  let s250 = w(s249, 1274, 116) in
  let s251 = w(s250, 1275, 97) in
  let s252 = w(s251, 1276, 116) in
  let s253 = w(s252, 1277, 105) in
  let s254 = w(s253, 1278, 115) in
  let s255 = w(s254, 1279, 116) in
  let s256 = w(s255, 1280, 105) in
  let s257 = w(s256, 1281, 99) in
  let s258 = w(s257, 1282, 115) in
  let s259 = w(s258, 1283, 32) in
  let s260 = w(s259, 1284, 61) in
  let s261 = w(s260, 1285, 32) in
  let s262 = w(s261, 1286, 102) in
  let s263 = w(s262, 1287, 97) in
  let s264 = w(s263, 1288, 108) in
  let s265 = w(s264, 1289, 115) in
  let s266 = w(s265, 1290, 101) in
  let s267 = w(s266, 1291, 10) in
  let s268 = w(s267, 1292, 115) in
  let s269 = w(s268, 1293, 104) in
  let s270 = w(s269, 1294, 111) in
  let s271 = w(s270, 1295, 119) in
  let s272 = w(s271, 1296, 45) in
  let s273 = w(s272, 1297, 115) in
  let s274 = w(s273, 1298, 111) in
  let s275 = w(s274, 1299, 117) in
  let s276 = w(s275, 1300, 114) in
  let s277 = w(s276, 1301, 99) in
  let s278 = w(s277, 1302, 101) in
  let s279 = w(s278, 1303, 32) in
  let s280 = w(s279, 1304, 61) in
  let s281 = w(s280, 1305, 32) in
  let s282 = w(s281, 1306, 84) in
  let s283 = w(s282, 1307, 114) in
  let s284 = w(s283, 1308, 117) in
  let s285 = w(s284, 1309, 101) in
  let s286 = w(s285, 1310, 10) in
  let s287 = w(s286, 1311, 102) in
  let s288 = w(s287, 1312, 111) in
  let s289 = w(s288, 1313, 114) in
  let s290 = w(s289, 1314, 109) in
  let s291 = w(s290, 1315, 97) in
  let s292 = w(s291, 1316, 116) in
  let s293 = w(s292, 1317, 32) in
  let s294 = w(s293, 1318, 61) in
  let s295 = w(s294, 1319, 32) in
  let s296 = w(s295, 1320, 112) in
  let s297 = w(s296, 1321, 121) in
  let s298 = w(s297, 1322, 108) in
  let s299 = w(s298, 1323, 105) in
  let s300 = w(s299, 1324, 110) in
  let s301 = w(s300, 1325, 116) in
  w(s301, 1326, 10);
fn run_tc_1(s:ints) -> ints =
  let s1 = load_tc_1(s) in
  let s2 = validate_buf(s1, 303) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 1, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_2(s:ints) -> ints =
  let s0 = w(s, 1024, 35) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 116) in
  let s3 = w(s2, 1027, 111) in
  let s4 = w(s3, 1028, 112) in
  let s5 = w(s4, 1029, 32) in
  let s6 = w(s5, 1030, 99) in
  let s7 = w(s6, 1031, 111) in
  let s8 = w(s7, 1032, 109) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 101) in
  let s11 = w(s10, 1035, 110) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 10) in
  let s14 = w(s13, 1038, 91) in
  let s15 = w(s14, 1039, 102) in
  let s16 = w(s15, 1040, 108) in
  let s17 = w(s16, 1041, 97) in
  let s18 = w(s17, 1042, 107) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 56) in
  let s21 = w(s20, 1045, 93) in
  let s22 = w(s21, 1046, 10) in
  let s23 = w(s22, 1047, 35) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 105) in
  let s26 = w(s25, 1050, 110) in
  let s27 = w(s26, 1051, 108) in
  let s28 = w(s27, 1052, 105) in
  let s29 = w(s28, 1053, 110) in
  let s30 = w(s29, 1054, 101) in
  let s31 = w(s30, 1055, 32) in
  let s32 = w(s31, 1056, 115) in
  let s33 = w(s32, 1057, 116) in
  let s34 = w(s33, 1058, 121) in
  let s35 = w(s34, 1059, 108) in
  let s36 = w(s35, 1060, 101) in
  let s37 = w(s36, 1061, 10) in
  let s38 = w(s37, 1062, 109) in
  let s39 = w(s38, 1063, 97) in
  let s40 = w(s39, 1064, 120) in
  let s41 = w(s40, 1065, 45) in
  let s42 = w(s41, 1066, 108) in
  let s43 = w(s42, 1067, 105) in
  let s44 = w(s43, 1068, 110) in
  let s45 = w(s44, 1069, 101) in
  let s46 = w(s45, 1070, 45) in
  let s47 = w(s46, 1071, 108) in
  let s48 = w(s47, 1072, 101) in
  let s49 = w(s48, 1073, 110) in
  let s50 = w(s49, 1074, 103) in
  let s51 = w(s50, 1075, 116) in
  let s52 = w(s51, 1076, 104) in
  let s53 = w(s52, 1077, 32) in
  let s54 = w(s53, 1078, 61) in
  let s55 = w(s54, 1079, 32) in
  let s56 = w(s55, 1080, 55) in
  let s57 = w(s56, 1081, 57) in
  w(s57, 1082, 10);
fn run_tc_2(s:ints) -> ints =
  let s1 = load_tc_2(s) in
  let s2 = validate_buf(s1, 59) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 2, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_3(s:ints) -> ints =
  let s0 = w(s, 1024, 59) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 116) in
  let s3 = w(s2, 1027, 111) in
  let s4 = w(s3, 1028, 112) in
  let s5 = w(s4, 1029, 32) in
  let s6 = w(s5, 1030, 115) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 109) in
  let s9 = w(s8, 1033, 105) in
  let s10 = w(s9, 1034, 99) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 108) in
  let s13 = w(s12, 1037, 111) in
  let s14 = w(s13, 1038, 110) in
  let s15 = w(s14, 1039, 10) in
  let s16 = w(s15, 1040, 91) in
  let s17 = w(s16, 1041, 102) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 97) in
  let s20 = w(s19, 1044, 107) in
  let s21 = w(s20, 1045, 101) in
  let s22 = w(s21, 1046, 56) in
  let s23 = w(s22, 1047, 93) in
  let s24 = w(s23, 1048, 10) in
  let s25 = w(s24, 1049, 59) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 107) in
  let s28 = w(s27, 1052, 101) in
  let s29 = w(s28, 1053, 121) in
  let s30 = w(s29, 1054, 32) in
  let s31 = w(s30, 1055, 99) in
  let s32 = w(s31, 1056, 111) in
  let s33 = w(s32, 1057, 109) in
  let s34 = w(s33, 1058, 109) in
  let s35 = w(s34, 1059, 101) in
  let s36 = w(s35, 1060, 110) in
  let s37 = w(s36, 1061, 116) in
  let s38 = w(s37, 1062, 10) in
  let s39 = w(s38, 1063, 105) in
  let s40 = w(s39, 1064, 110) in
  let s41 = w(s40, 1065, 100) in
  let s42 = w(s41, 1066, 101) in
  let s43 = w(s42, 1067, 110) in
  let s44 = w(s43, 1068, 116) in
  let s45 = w(s44, 1069, 45) in
  let s46 = w(s45, 1070, 115) in
  let s47 = w(s46, 1071, 105) in
  let s48 = w(s47, 1072, 122) in
  let s49 = w(s48, 1073, 101) in
  let s50 = w(s49, 1074, 32) in
  let s51 = w(s50, 1075, 61) in
  let s52 = w(s51, 1076, 32) in
  let s53 = w(s52, 1077, 50) in
  w(s53, 1078, 10);
fn run_tc_3(s:ints) -> ints =
  let s1 = load_tc_3(s) in
  let s2 = validate_buf(s1, 55) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 3, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_4(s:ints) -> ints =
  let s0 = w(s, 1024, 10) in
  let s1 = w(s0, 1025, 10) in
  let s2 = w(s1, 1026, 91) in
  let s3 = w(s2, 1027, 102) in
  let s4 = w(s3, 1028, 108) in
  let s5 = w(s4, 1029, 97) in
  let s6 = w(s5, 1030, 107) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 56) in
  let s9 = w(s8, 1033, 93) in
  let s10 = w(s9, 1034, 10) in
  let s11 = w(s10, 1035, 10) in
  let s12 = w(s11, 1036, 109) in
  let s13 = w(s12, 1037, 97) in
  let s14 = w(s13, 1038, 120) in
  let s15 = w(s14, 1039, 45) in
  let s16 = w(s15, 1040, 108) in
  let s17 = w(s16, 1041, 105) in
  let s18 = w(s17, 1042, 110) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 45) in
  let s21 = w(s20, 1045, 108) in
  let s22 = w(s21, 1046, 101) in
  let s23 = w(s22, 1047, 110) in
  let s24 = w(s23, 1048, 103) in
  let s25 = w(s24, 1049, 116) in
  let s26 = w(s25, 1050, 104) in
  let s27 = w(s26, 1051, 32) in
  let s28 = w(s27, 1052, 61) in
  let s29 = w(s28, 1053, 32) in
  let s30 = w(s29, 1054, 49) in
  let s31 = w(s30, 1055, 48) in
  let s32 = w(s31, 1056, 48) in
  let s33 = w(s32, 1057, 10) in
  w(s33, 1058, 10);
fn run_tc_4(s:ints) -> ints =
  let s1 = load_tc_4(s) in
  let s2 = validate_buf(s1, 35) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 4, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_5(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 13) in
  let s9 = w(s8, 1033, 10) in
  let s10 = w(s9, 1034, 109) in
  let s11 = w(s10, 1035, 97) in
  let s12 = w(s11, 1036, 120) in
  let s13 = w(s12, 1037, 45) in
  let s14 = w(s13, 1038, 108) in
  let s15 = w(s14, 1039, 105) in
  let s16 = w(s15, 1040, 110) in
  let s17 = w(s16, 1041, 101) in
  let s18 = w(s17, 1042, 45) in
  let s19 = w(s18, 1043, 108) in
  let s20 = w(s19, 1044, 101) in
  let s21 = w(s20, 1045, 110) in
  let s22 = w(s21, 1046, 103) in
  let s23 = w(s22, 1047, 116) in
  let s24 = w(s23, 1048, 104) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 61) in
  let s27 = w(s26, 1051, 32) in
  let s28 = w(s27, 1052, 56) in
  let s29 = w(s28, 1053, 56) in
  let s30 = w(s29, 1054, 13) in
  let s31 = w(s30, 1055, 10) in
  let s32 = w(s31, 1056, 99) in
  let s33 = w(s32, 1057, 111) in
  let s34 = w(s33, 1058, 117) in
  let s35 = w(s34, 1059, 110) in
  let s36 = w(s35, 1060, 116) in
  let s37 = w(s36, 1061, 32) in
  let s38 = w(s37, 1062, 61) in
  let s39 = w(s38, 1063, 32) in
  let s40 = w(s39, 1064, 121) in
  let s41 = w(s40, 1065, 101) in
  let s42 = w(s41, 1066, 115) in
  let s43 = w(s42, 1067, 13) in
  w(s43, 1068, 10);
fn run_tc_5(s:ints) -> ints =
  let s1 = load_tc_5(s) in
  let s2 = validate_buf(s1, 45) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 5, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_6(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  w(s27, 1052, 56);
fn run_tc_6(s:ints) -> ints =
  let s1 = load_tc_6(s) in
  let s2 = validate_buf(s1, 29) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 6, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_7(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 56) in
  let s26 = w(s25, 1050, 56) in
  let s27 = w(s26, 1051, 10) in
  let s28 = w(s27, 1052, 102) in
  let s29 = w(s28, 1053, 111) in
  let s30 = w(s29, 1054, 114) in
  let s31 = w(s30, 1055, 109) in
  let s32 = w(s31, 1056, 97) in
  let s33 = w(s32, 1057, 116) in
  let s34 = w(s33, 1058, 61) in
  let s35 = w(s34, 1059, 100) in
  let s36 = w(s35, 1060, 101) in
  let s37 = w(s36, 1061, 102) in
  let s38 = w(s37, 1062, 97) in
  let s39 = w(s38, 1063, 117) in
  let s40 = w(s39, 1064, 108) in
  let s41 = w(s40, 1065, 116) in
  w(s41, 1066, 10);
fn run_tc_7(s:ints) -> ints =
  let s1 = load_tc_7(s) in
  let s2 = validate_buf(s1, 43) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 7, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_8(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 61) in
  let s28 = w(s27, 1052, 32) in
  let s29 = w(s28, 1053, 32) in
  let s30 = w(s29, 1054, 32) in
  let s31 = w(s30, 1055, 56) in
  let s32 = w(s31, 1056, 56) in
  let s33 = w(s32, 1057, 32) in
  let s34 = w(s33, 1058, 32) in
  let s35 = w(s34, 1059, 32) in
  w(s35, 1060, 10);
fn run_tc_8(s:ints) -> ints =
  let s1 = load_tc_8(s) in
  let s2 = validate_buf(s1, 37) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 8, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_9(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 99) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 112) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 120) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 121) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 45) in
  let s27 = w(s26, 1051, 49) in
  w(s27, 1052, 10);
fn run_tc_9(s:ints) -> ints =
  let s1 = load_tc_9(s) in
  let s2 = validate_buf(s1, 29) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 9, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_10(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 99) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 112) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 120) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 121) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 49) in
  let s27 = w(s26, 1051, 48) in
  let s28 = w(s27, 1052, 48) in
  w(s28, 1053, 10);
fn run_tc_10(s:ints) -> ints =
  let s1 = load_tc_10(s) in
  let s2 = validate_buf(s1, 30) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 10, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_11(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 49) in
  w(s27, 1052, 10);
fn run_tc_11(s:ints) -> ints =
  let s1 = load_tc_11(s) in
  let s2 = validate_buf(s1, 29) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 11, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_12(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 49) in
  let s28 = w(s27, 1052, 48) in
  let s29 = w(s28, 1053, 50) in
  let s30 = w(s29, 1054, 52) in
  w(s30, 1055, 10);
fn run_tc_12(s:ints) -> ints =
  let s1 = load_tc_12(s) in
  let s2 = validate_buf(s1, 32) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 12, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_13(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 105) in
  let s10 = w(s9, 1034, 110) in
  let s11 = w(s10, 1035, 100) in
  let s12 = w(s11, 1036, 101) in
  let s13 = w(s12, 1037, 110) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 45) in
  let s16 = w(s15, 1040, 115) in
  let s17 = w(s16, 1041, 105) in
  let s18 = w(s17, 1042, 122) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 32) in
  let s21 = w(s20, 1045, 61) in
  let s22 = w(s21, 1046, 32) in
  let s23 = w(s22, 1047, 49) in
  let s24 = w(s23, 1048, 54) in
  w(s24, 1049, 10);
fn run_tc_13(s:ints) -> ints =
  let s1 = load_tc_13(s) in
  let s2 = validate_buf(s1, 26) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 13, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_14(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 49) in
  let s18 = w(s17, 1042, 10) in
  let s19 = w(s18, 1043, 115) in
  let s20 = w(s19, 1044, 116) in
  let s21 = w(s20, 1045, 97) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 105) in
  let s24 = w(s23, 1048, 115) in
  let s25 = w(s24, 1049, 116) in
  let s26 = w(s25, 1050, 105) in
  let s27 = w(s26, 1051, 99) in
  let s28 = w(s27, 1052, 115) in
  let s29 = w(s28, 1053, 32) in
  let s30 = w(s29, 1054, 61) in
  let s31 = w(s30, 1055, 32) in
  let s32 = w(s31, 1056, 48) in
  let s33 = w(s32, 1057, 10) in
  let s34 = w(s33, 1058, 115) in
  let s35 = w(s34, 1059, 104) in
  let s36 = w(s35, 1060, 111) in
  let s37 = w(s36, 1061, 119) in
  let s38 = w(s37, 1062, 45) in
  let s39 = w(s38, 1063, 115) in
  let s40 = w(s39, 1064, 111) in
  let s41 = w(s40, 1065, 117) in
  let s42 = w(s41, 1066, 114) in
  let s43 = w(s42, 1067, 99) in
  let s44 = w(s43, 1068, 101) in
  let s45 = w(s44, 1069, 32) in
  let s46 = w(s45, 1070, 61) in
  let s47 = w(s46, 1071, 32) in
  let s48 = w(s47, 1072, 110) in
  let s49 = w(s48, 1073, 111) in
  w(s49, 1074, 10);
fn run_tc_14(s:ints) -> ints =
  let s1 = load_tc_14(s) in
  let s2 = validate_buf(s1, 51) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 14, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_15(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 70) in
  let s18 = w(s17, 1042, 97) in
  let s19 = w(s18, 1043, 108) in
  let s20 = w(s19, 1044, 115) in
  let s21 = w(s20, 1045, 101) in
  let s22 = w(s21, 1046, 10) in
  let s23 = w(s22, 1047, 115) in
  let s24 = w(s23, 1048, 116) in
  let s25 = w(s24, 1049, 97) in
  let s26 = w(s25, 1050, 116) in
  let s27 = w(s26, 1051, 105) in
  let s28 = w(s27, 1052, 115) in
  let s29 = w(s28, 1053, 116) in
  let s30 = w(s29, 1054, 105) in
  let s31 = w(s30, 1055, 99) in
  let s32 = w(s31, 1056, 115) in
  let s33 = w(s32, 1057, 32) in
  let s34 = w(s33, 1058, 61) in
  let s35 = w(s34, 1059, 32) in
  let s36 = w(s35, 1060, 121) in
  let s37 = w(s36, 1061, 101) in
  let s38 = w(s37, 1062, 115) in
  w(s38, 1063, 10);
fn run_tc_15(s:ints) -> ints =
  let s1 = load_tc_15(s) in
  let s2 = validate_buf(s1, 40) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 15, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_16(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 102) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 114) in
  let s12 = w(s11, 1036, 109) in
  let s13 = w(s12, 1037, 97) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 61) in
  let s17 = w(s16, 1041, 32) in
  let s18 = w(s17, 1042, 113) in
  let s19 = w(s18, 1043, 117) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 101) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 45) in
  let s24 = w(s23, 1048, 102) in
  let s25 = w(s24, 1049, 105) in
  let s26 = w(s25, 1050, 108) in
  let s27 = w(s26, 1051, 101) in
  let s28 = w(s27, 1052, 110) in
  let s29 = w(s28, 1053, 97) in
  let s30 = w(s29, 1054, 109) in
  let s31 = w(s30, 1055, 101) in
  w(s31, 1056, 10);
fn run_tc_16(s:ints) -> ints =
  let s1 = load_tc_16(s) in
  let s2 = validate_buf(s1, 33) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 16, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_17(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 102) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 114) in
  let s12 = w(s11, 1036, 109) in
  let s13 = w(s12, 1037, 97) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 61) in
  let s17 = w(s16, 1041, 32) in
  let s18 = w(s17, 1042, 113) in
  let s19 = w(s18, 1043, 117) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 101) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 45) in
  let s24 = w(s23, 1048, 110) in
  let s25 = w(s24, 1049, 111) in
  let s26 = w(s25, 1050, 116) in
  let s27 = w(s26, 1051, 104) in
  let s28 = w(s27, 1052, 105) in
  let s29 = w(s28, 1053, 110) in
  let s30 = w(s29, 1054, 103) in
  w(s30, 1055, 10);
fn run_tc_17(s:ints) -> ints =
  let s1 = load_tc_17(s) in
  let s2 = validate_buf(s1, 32) in
  let got = r(s2, 10) in
  let pass = (got == 0) ? 1 : 0 in
  let s3 = w(s2, 64 + 17, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_18(s:ints) -> ints =
  s;
fn run_tc_18(s:ints) -> ints =
  let s1 = load_tc_18(s) in
  let s2 = validate_buf(s1, 0) in
  let got = r(s2, 10) in
  let pass = (got == 1) ? 1 : 0 in
  let s3 = w(s2, 64 + 18, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_19(s:ints) -> ints =
  let s0 = w(s, 1024, 35) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 106) in
  let s3 = w(s2, 1027, 117) in
  let s4 = w(s3, 1028, 115) in
  let s5 = w(s4, 1029, 116) in
  let s6 = w(s5, 1030, 32) in
  let s7 = w(s6, 1031, 97) in
  let s8 = w(s7, 1032, 32) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 109) in
  let s12 = w(s11, 1036, 109) in
  let s13 = w(s12, 1037, 101) in
  let s14 = w(s13, 1038, 110) in
  let s15 = w(s14, 1039, 116) in
  let s16 = w(s15, 1040, 10) in
  let s17 = w(s16, 1041, 59) in
  let s18 = w(s17, 1042, 32) in
  let s19 = w(s18, 1043, 97) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 111) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 101) in
  let s25 = w(s24, 1049, 114) in
  let s26 = w(s25, 1050, 10) in
  w(s26, 1051, 10);
fn run_tc_19(s:ints) -> ints =
  let s1 = load_tc_19(s) in
  let s2 = validate_buf(s1, 28) in
  let got = r(s2, 10) in
  let pass = (got == 4) ? 1 : 0 in
  let s3 = w(s2, 64 + 19, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_20(s:ints) -> ints =
  let s0 = w(s, 1024, 32) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 32) in
  let s3 = w(s2, 1027, 10) in
  let s4 = w(s3, 1028, 32) in
  let s5 = w(s4, 1029, 32) in
  w(s5, 1030, 10);
fn run_tc_20(s:ints) -> ints =
  let s1 = load_tc_20(s) in
  let s2 = validate_buf(s1, 7) in
  let got = r(s2, 10) in
  let pass = (got == 4) ? 1 : 0 in
  let s3 = w(s2, 64 + 20, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_21(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 0) in
  w(s8, 1033, 10);
fn run_tc_21(s:ints) -> ints =
  let s1 = load_tc_21(s) in
  let s2 = validate_buf(s1, 10) in
  let got = r(s2, 10) in
  let pass = (got == 2) ? 1 : 0 in
  let s3 = w(s2, 64 + 21, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_22(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  let s28 = w(s27, 1052, 56) in
  let s29 = w(s28, 1053, 7) in
  w(s29, 1054, 10);
fn run_tc_22(s:ints) -> ints =
  let s1 = load_tc_22(s) in
  let s2 = validate_buf(s1, 31) in
  let got = r(s2, 10) in
  let pass = (got == 2) ? 1 : 0 in
  let s3 = w(s2, 64 + 22, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_23(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  let s28 = w(s27, 1052, 56) in
  let s29 = w(s28, 1053, 127) in
  w(s29, 1054, 10);
fn run_tc_23(s:ints) -> ints =
  let s1 = load_tc_23(s) in
  let s2 = validate_buf(s1, 31) in
  let got = r(s2, 10) in
  let pass = (got == 2) ? 1 : 0 in
  let s3 = w(s2, 64 + 23, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_24(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 9) in
  let s10 = w(s9, 1034, 109) in
  let s11 = w(s10, 1035, 97) in
  let s12 = w(s11, 1036, 120) in
  let s13 = w(s12, 1037, 45) in
  let s14 = w(s13, 1038, 108) in
  let s15 = w(s14, 1039, 105) in
  let s16 = w(s15, 1040, 110) in
  let s17 = w(s16, 1041, 101) in
  let s18 = w(s17, 1042, 45) in
  let s19 = w(s18, 1043, 108) in
  let s20 = w(s19, 1044, 101) in
  let s21 = w(s20, 1045, 110) in
  let s22 = w(s21, 1046, 103) in
  let s23 = w(s22, 1047, 116) in
  let s24 = w(s23, 1048, 104) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 61) in
  let s27 = w(s26, 1051, 32) in
  let s28 = w(s27, 1052, 56) in
  let s29 = w(s28, 1053, 56) in
  w(s29, 1054, 10);
fn run_tc_24(s:ints) -> ints =
  let s1 = load_tc_24(s) in
  let s2 = validate_buf(s1, 31) in
  let got = r(s2, 10) in
  let pass = (got == 3) ? 1 : 0 in
  let s3 = w(s2, 64 + 24, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_25(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 13) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  let s28 = w(s27, 1052, 56) in
  w(s28, 1053, 10);
fn run_tc_25(s:ints) -> ints =
  let s1 = load_tc_25(s) in
  let s2 = validate_buf(s1, 30) in
  let got = r(s2, 10) in
  let pass = (got == 2) ? 1 : 0 in
  let s3 = w(s2, 64 + 25, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_26(s:ints) -> ints =
  let s0 = w(s, 1024, 109) in
  let s1 = w(s0, 1025, 97) in
  let s2 = w(s1, 1026, 120) in
  let s3 = w(s2, 1027, 45) in
  let s4 = w(s3, 1028, 108) in
  let s5 = w(s4, 1029, 105) in
  let s6 = w(s5, 1030, 110) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 45) in
  let s9 = w(s8, 1033, 108) in
  let s10 = w(s9, 1034, 101) in
  let s11 = w(s10, 1035, 110) in
  let s12 = w(s11, 1036, 103) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 104) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 61) in
  let s17 = w(s16, 1041, 32) in
  let s18 = w(s17, 1042, 56) in
  let s19 = w(s18, 1043, 56) in
  w(s19, 1044, 10);
fn run_tc_26(s:ints) -> ints =
  let s1 = load_tc_26(s) in
  let s2 = validate_buf(s1, 21) in
  let got = r(s2, 10) in
  let pass = (got == 6) ? 1 : 0 in
  let s3 = w(s2, 64 + 26, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_27(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 112) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 108) in
  let s4 = w(s3, 1028, 105) in
  let s5 = w(s4, 1029, 110) in
  let s6 = w(s5, 1030, 116) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  let s28 = w(s27, 1052, 56) in
  w(s28, 1053, 10);
fn run_tc_27(s:ints) -> ints =
  let s1 = load_tc_27(s) in
  let s2 = validate_buf(s1, 30) in
  let got = r(s2, 10) in
  let pass = (got == 5) ? 1 : 0 in
  let s3 = w(s2, 64 + 27, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_28(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 10) in
  let s8 = w(s7, 1032, 109) in
  let s9 = w(s8, 1033, 97) in
  let s10 = w(s9, 1034, 120) in
  let s11 = w(s10, 1035, 45) in
  let s12 = w(s11, 1036, 108) in
  let s13 = w(s12, 1037, 105) in
  let s14 = w(s13, 1038, 110) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 45) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 110) in
  let s20 = w(s19, 1044, 103) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 104) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 56) in
  let s27 = w(s26, 1051, 56) in
  w(s27, 1052, 10);
fn run_tc_28(s:ints) -> ints =
  let s1 = load_tc_28(s) in
  let s2 = validate_buf(s1, 29) in
  let got = r(s2, 10) in
  let pass = (got == 5) ? 1 : 0 in
  let s3 = w(s2, 64 + 28, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_29(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 93) in
  w(s1, 1026, 10);
fn run_tc_29(s:ints) -> ints =
  let s1 = load_tc_29(s) in
  let s2 = validate_buf(s1, 3) in
  let got = r(s2, 10) in
  let pass = (got == 5) ? 1 : 0 in
  let s3 = w(s2, 64 + 29, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_30(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 32) in
  let s9 = w(s8, 1033, 101) in
  let s10 = w(s9, 1034, 120) in
  let s11 = w(s10, 1035, 116) in
  let s12 = w(s11, 1036, 114) in
  let s13 = w(s12, 1037, 97) in
  w(s13, 1038, 10);
fn run_tc_30(s:ints) -> ints =
  let s1 = load_tc_30(s) in
  let s2 = validate_buf(s1, 15) in
  let got = r(s2, 10) in
  let pass = (got == 5) ? 1 : 0 in
  let s3 = w(s2, 64 + 30, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_31(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 91) in
  let s10 = w(s9, 1034, 102) in
  let s11 = w(s10, 1035, 108) in
  let s12 = w(s11, 1036, 97) in
  let s13 = w(s12, 1037, 107) in
  let s14 = w(s13, 1038, 101) in
  let s15 = w(s14, 1039, 56) in
  let s16 = w(s15, 1040, 93) in
  w(s16, 1041, 10);
fn run_tc_31(s:ints) -> ints =
  let s1 = load_tc_31(s) in
  let s2 = validate_buf(s1, 18) in
  let got = r(s2, 10) in
  let pass = (got == 7) ? 1 : 0 in
  let s3 = w(s2, 64 + 31, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_32(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 56) in
  let s26 = w(s25, 1050, 56) in
  w(s26, 1051, 10);
fn run_tc_32(s:ints) -> ints =
  let s1 = load_tc_32(s) in
  let s2 = validate_buf(s1, 28) in
  let got = r(s2, 10) in
  let pass = (got == 8) ? 1 : 0 in
  let s3 = w(s2, 64 + 32, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_33(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 102) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 98) in
  let s14 = w(s13, 1038, 97) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 61) in
  let s18 = w(s17, 1042, 32) in
  let s19 = w(s18, 1043, 49) in
  w(s19, 1044, 10);
fn run_tc_33(s:ints) -> ints =
  let s1 = load_tc_33(s) in
  let s2 = validate_buf(s1, 21) in
  let got = r(s2, 10) in
  let pass = (got == 9) ? 1 : 0 in
  let s3 = w(s2, 64 + 33, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_34(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 56) in
  let s28 = w(s27, 1052, 56) in
  let s29 = w(s28, 1053, 10) in
  let s30 = w(s29, 1054, 109) in
  let s31 = w(s30, 1055, 97) in
  let s32 = w(s31, 1056, 120) in
  let s33 = w(s32, 1057, 45) in
  let s34 = w(s33, 1058, 108) in
  let s35 = w(s34, 1059, 105) in
  let s36 = w(s35, 1060, 110) in
  let s37 = w(s36, 1061, 101) in
  let s38 = w(s37, 1062, 45) in
  let s39 = w(s38, 1063, 108) in
  let s40 = w(s39, 1064, 101) in
  let s41 = w(s40, 1065, 110) in
  let s42 = w(s41, 1066, 103) in
  let s43 = w(s42, 1067, 116) in
  let s44 = w(s43, 1068, 104) in
  let s45 = w(s44, 1069, 32) in
  let s46 = w(s45, 1070, 61) in
  let s47 = w(s46, 1071, 32) in
  let s48 = w(s47, 1072, 49) in
  let s49 = w(s48, 1073, 48) in
  let s50 = w(s49, 1074, 48) in
  w(s50, 1075, 10);
fn run_tc_34(s:ints) -> ints =
  let s1 = load_tc_34(s) in
  let s2 = validate_buf(s1, 52) in
  let got = r(s2, 10) in
  let pass = (got == 10) ? 1 : 0 in
  let s3 = w(s2, 64 + 34, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_35(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 48) in
  w(s27, 1052, 10);
fn run_tc_35(s:ints) -> ints =
  let s1 = load_tc_35(s) in
  let s2 = validate_buf(s1, 29) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 35, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_36(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 49) in
  let s28 = w(s27, 1052, 48) in
  let s29 = w(s28, 1053, 50) in
  let s30 = w(s29, 1054, 53) in
  w(s30, 1055, 10);
fn run_tc_36(s:ints) -> ints =
  let s1 = load_tc_36(s) in
  let s2 = validate_buf(s1, 32) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 36, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_37(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 108) in
  let s14 = w(s13, 1038, 105) in
  let s15 = w(s14, 1039, 110) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 45) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 103) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 104) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 97) in
  let s28 = w(s27, 1052, 98) in
  let s29 = w(s28, 1053, 99) in
  w(s29, 1054, 10);
fn run_tc_37(s:ints) -> ints =
  let s1 = load_tc_37(s) in
  let s2 = validate_buf(s1, 31) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 37, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_38(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 99) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 112) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 120) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 121) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 48) in
  w(s26, 1051, 10);
fn run_tc_38(s:ints) -> ints =
  let s1 = load_tc_38(s) in
  let s2 = validate_buf(s1, 28) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 38, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_39(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 99) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 112) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 120) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 121) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 45) in
  let s27 = w(s26, 1051, 50) in
  w(s27, 1052, 10);
fn run_tc_39(s:ints) -> ints =
  let s1 = load_tc_39(s) in
  let s2 = validate_buf(s1, 29) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 39, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_40(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 99) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 112) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 120) in
  let s20 = w(s19, 1044, 105) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 121) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 49) in
  let s27 = w(s26, 1051, 48) in
  let s28 = w(s27, 1052, 49) in
  w(s28, 1053, 10);
fn run_tc_40(s:ints) -> ints =
  let s1 = load_tc_40(s) in
  let s2 = validate_buf(s1, 30) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 40, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_41(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 105) in
  let s10 = w(s9, 1034, 110) in
  let s11 = w(s10, 1035, 100) in
  let s12 = w(s11, 1036, 101) in
  let s13 = w(s12, 1037, 110) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 45) in
  let s16 = w(s15, 1040, 115) in
  let s17 = w(s16, 1041, 105) in
  let s18 = w(s17, 1042, 122) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 32) in
  let s21 = w(s20, 1045, 61) in
  let s22 = w(s21, 1046, 32) in
  let s23 = w(s22, 1047, 49) in
  let s24 = w(s23, 1048, 55) in
  w(s24, 1049, 10);
fn run_tc_41(s:ints) -> ints =
  let s1 = load_tc_41(s) in
  let s2 = validate_buf(s1, 26) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 41, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_42(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 97) in
  let s11 = w(s10, 1035, 120) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 100) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 99) in
  let s16 = w(s15, 1040, 45) in
  let s17 = w(s16, 1041, 108) in
  let s18 = w(s17, 1042, 101) in
  let s19 = w(s18, 1043, 110) in
  let s20 = w(s19, 1044, 103) in
  let s21 = w(s20, 1045, 116) in
  let s22 = w(s21, 1046, 104) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 61) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 48) in
  w(s26, 1051, 10);
fn run_tc_42(s:ints) -> ints =
  let s1 = load_tc_42(s) in
  let s2 = validate_buf(s1, 28) in
  let got = r(s2, 10) in
  let pass = (got == 11) ? 1 : 0 in
  let s3 = w(s2, 64 + 42, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_43(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 109) in
  let s18 = w(s17, 1042, 97) in
  let s19 = w(s18, 1043, 121) in
  let s20 = w(s19, 1044, 98) in
  let s21 = w(s20, 1045, 101) in
  w(s21, 1046, 10);
fn run_tc_43(s:ints) -> ints =
  let s1 = load_tc_43(s) in
  let s2 = validate_buf(s1, 23) in
  let got = r(s2, 10) in
  let pass = (got == 12) ? 1 : 0 in
  let s3 = w(s2, 64 + 43, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_44(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 102) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 114) in
  let s12 = w(s11, 1036, 109) in
  let s13 = w(s12, 1037, 97) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 61) in
  let s17 = w(s16, 1041, 32) in
  let s18 = w(s17, 1042, 106) in
  let s19 = w(s18, 1043, 115) in
  let s20 = w(s19, 1044, 111) in
  let s21 = w(s20, 1045, 110) in
  w(s21, 1046, 10);
fn run_tc_44(s:ints) -> ints =
  let s1 = load_tc_44(s) in
  let s2 = validate_buf(s1, 23) in
  let got = r(s2, 10) in
  let pass = (got == 13) ? 1 : 0 in
  let s3 = w(s2, 64 + 44, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn load_tc_45(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 101) in
  let s10 = w(s9, 1034, 120) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 108) in
  let s13 = w(s12, 1037, 117) in
  let s14 = w(s13, 1038, 100) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 61) in
  w(s17, 1042, 10);
fn run_tc_45(s:ints) -> ints =
  let s1 = load_tc_45(s) in
  let s2 = validate_buf(s1, 19) in
  let got = r(s2, 10) in
  let pass = (got == 13) ? 1 : 0 in
  let s3 = w(s2, 64 + 45, got) in
  let pf = r(s3, 2) in
  let pp = r(s3, 4) in
  let s4 = w(s3, 2, pf + (pass == 0 ? 1 : 0)) in
  w(s4, 4, pp + pass);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 944458822) in
  let s1 = w(s0, 1, 1) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 46) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 46) in
  let s6 = w(s5, 6, 4) in
  let s7 = w(s6, 7, 16) in
  let t0 = run_tc_0(s7) in
  let t1 = run_tc_1(t0) in
  let t2 = run_tc_2(t1) in
  let t3 = run_tc_3(t2) in
  let t4 = run_tc_4(t3) in
  let t5 = run_tc_5(t4) in
  let t6 = run_tc_6(t5) in
  let t7 = run_tc_7(t6) in
  let t8 = run_tc_8(t7) in
  let t9 = run_tc_9(t8) in
  let t10 = run_tc_10(t9) in
  let t11 = run_tc_11(t10) in
  let t12 = run_tc_12(t11) in
  let t13 = run_tc_13(t12) in
  let t14 = run_tc_14(t13) in
  let t15 = run_tc_15(t14) in
  let t16 = run_tc_16(t15) in
  let t17 = run_tc_17(t16) in
  let t18 = run_tc_18(t17) in
  let t19 = run_tc_19(t18) in
  let t20 = run_tc_20(t19) in
  let t21 = run_tc_21(t20) in
  let t22 = run_tc_22(t21) in
  let t23 = run_tc_23(t22) in
  let t24 = run_tc_24(t23) in
  let t25 = run_tc_25(t24) in
  let t26 = run_tc_26(t25) in
  let t27 = run_tc_27(t26) in
  let t28 = run_tc_28(t27) in
  let t29 = run_tc_29(t28) in
  let t30 = run_tc_30(t29) in
  let t31 = run_tc_31(t30) in
  let t32 = run_tc_32(t31) in
  let t33 = run_tc_33(t32) in
  let t34 = run_tc_34(t33) in
  let t35 = run_tc_35(t34) in
  let t36 = run_tc_36(t35) in
  let t37 = run_tc_37(t36) in
  let t38 = run_tc_38(t37) in
  let t39 = run_tc_39(t38) in
  let t40 = run_tc_40(t39) in
  let t41 = run_tc_41(t40) in
  let t42 = run_tc_42(t41) in
  let t43 = run_tc_43(t42) in
  let t44 = run_tc_44(t43) in
  run_tc_45(t44);
