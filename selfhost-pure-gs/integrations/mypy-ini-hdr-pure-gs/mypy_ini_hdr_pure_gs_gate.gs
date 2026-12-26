// Auto-generated pure-GS zero-libc mypy.ini validator gate (mypy-ini-hdr-pure-gs)
// Strict linear s:ints, single-use pass-through helpers, flat iterate(step_byte, 512, s)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_slot_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let old = r(s, idx) in w(s, idx, cond != 0 ? val : old);

fn set_err_if(s:ints, cond:int, code:int) -> ints =
  let e0 = r(s, 10) in w(s, 10, (cond != 0 && e0 == 0) ? code : e0);

fn hash1_step(h:int, b:int) -> int = (h * 131 + b) % 1000003;
fn hash2_step(h:int, b:int) -> int = (h * 257 + b) % 1000003;

fn is_ws(b:int) -> int = (b == 32) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 10 && b != 13 && b != 9) || b == 127) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_key_char(b:int) -> int = (is_alpha(b) != 0 || is_digit(b) != 0 || b == 95) ? 1 : 0;
fn is_mod_char(b:int) -> int = (is_alpha(b) != 0 || is_digit(b) != 0 || b == 95 || b == 46 || b == 42 || b == 45) ? 1 : 0;

fn pow2(k:int) -> int = k == 0 ? 1 : (k == 1 ? 2 : (k == 2 ? 4 : (k == 3 ? 8 : (k == 4 ? 16 : (k == 5 ? 32 : (k == 6 ? 64 : (k == 7 ? 128 : (k == 8 ? 256 : (k == 9 ? 512 : (k == 10 ? 1024 : (k == 11 ? 2048 : (k == 12 ? 4096 : 8192))))))))))));
fn check_bit(mask:int, bit:int) -> int = ((mask / pow2(bit)) % 2) != 0 ? 1 : 0;
fn set_bit(mask:int, bit:int) -> int = check_bit(mask, bit) != 0 ? mask : (mask + pow2(bit));

fn match_key(kl:int, h1:int, h2:int) -> int =
  ((kl == 14 && h1 == 233601 && h2 == 589396) ? 0 : ((kl == 6 && h1 == 863033 && h2 == 412795) ? 1 : ((kl == 22 && h1 == 738278 && h2 == 950045) ? 2 : ((kl == 15 && h1 == 457992 && h2 == 697965) ? 3 : ((kl == 19 && h1 == 596846 && h2 == 811721) ? 4 : ((kl == 21 && h1 == 818868 && h2 == 764534) ? 5 : ((kl == 18 && h1 == 387281 && h2 == 459763) ? 6 : ((kl == 20 && h1 == 390920 && h2 == 112985) ? 7 : ((kl == 20 && h1 == 922048 && h2 == 874877) ? 8 : ((kl == 19 && h1 == 888011 && h2 == 586623) ? 9 : ((kl == 16 && h1 == 725728 && h2 == 559235) ? 10 : ((kl == 7 && h1 == 362010 && h2 == 945723) ? 11 : ((kl == 7 && h1 == 221159 && h2 == 345442) ? 12 : -1)))))))))))));

fn is_bool_val(vl:int, h1:int, h2:int) -> int =
  ((vl == 4 && h1 == 242813 && h2 == 551693) ? 1 : ((vl == 5 && h1 == 451938 && h2 == 224330) ? 1 : ((vl == 4 && h1 == 304117 && h2 == 366346) ? 1 : ((vl == 5 && h1 == 482738 && h2 == 590295) ? 1 : ((vl == 1 && h1 == 966 && h2 == 3390) ? 1 : ((vl == 1 && h1 == 965 && h2 == 3389) ? 1 : 0))))));

fn is_bool_key(kid:int) -> int = (kid >= 1 && kid <= 10) ? 1 : 0;

fn sec_next_state(st:int, b:int) -> int =
  (st == 0 && b == 109) ? 1 :
  (st == 1 && b == 121) ? 2 :
  (st == 2 && b == 112) ? 3 :
  (st == 3 && b == 121) ? 4 :
  (st == 4 && b == 45) ? 5 :
  (st == 5 && is_mod_char(b) != 0) ? 6 :
  (st == 6 && is_mod_char(b) != 0) ? 6 : 9;

fn ver_next_state(st:int, b:int) -> int =
  (st == 0 && (b == 50 || b == 51)) ? 1 :
  (st == 1 && b == 46) ? 2 :
  (st == 2 && is_digit(b) != 0) ? 3 :
  (st == 3 && is_digit(b) != 0) ? 4 : 9;



fn reset_line(s:ints, go:int) -> ints =
  let s1 = set_slot_if(s, go, 11, 0) in
  let s2 = set_slot_if(s1, go, 16, 0) in
  let s3 = set_slot_if(s2, go, 17, 0) in
  let s4 = set_slot_if(s3, go, 18, 0) in
  let s5 = set_slot_if(s4, go, 19, 0) in
  let s6 = set_slot_if(s5, go, 20, 0) in
  let s7 = set_slot_if(s6, go, 23, 0) in
  let s8 = set_slot_if(s7, go, 24, 7) in
  let s9 = set_slot_if(s8, go, 25, 13) in
  let s10 = set_slot_if(s9, go, 26, 7) in
  let s11 = set_slot_if(s10, go, 27, 13) in
  let s12 = set_slot_if(s11, go, 28, 7) in
  let s13 = set_slot_if(s12, go, 29, 13) in
  let s14 = set_slot_if(s13, go, 30, 0) in
  let s15 = set_slot_if(s14, go, 31, 0) in
  set_slot_if(s15, go, 32, 0);

fn feed_sec(s:ints, b:int, go:int) -> ints =
  let is_close = (go != 0 && b == 93) ? 1 : 0 in
  let do_ch = (go != 0 && b != 93) ? 1 : 0 in
  let sl = r(s, 23) in
  let sh1 = r(s, 24) in
  let sh2 = r(s, 25) in
  let st = r(s, 19) in
  let nst = do_ch != 0 ? sec_next_state(st, b) : st in
  let s1 = set_slot_if(s, is_close, 20, 1) in
  let s2 = set_slot_if(s1, is_close, 11, 3) in
  let s3 = set_slot_if(s2, do_ch, 23, sl + 1) in
  let s4 = set_slot_if(s3, do_ch, 24, hash1_step(sh1, b)) in
  let s5 = set_slot_if(s4, do_ch, 25, hash2_step(sh2, b)) in
  set_slot_if(s5, do_ch, 19, nst);

fn feed_key(s:ints, b:int, go:int) -> ints =
  let is_eq = (go != 0 && b == 61) ? 1 : 0 in
  let is_sp = (go != 0 && is_ws(b) != 0) ? 1 : 0 in
  let do_ch = (go != 0 && b != 61 && is_ws(b) == 0) ? 1 : 0 in
  let kl = r(s, 16) in
  let kh1 = r(s, 26) in
  let kh2 = r(s, 27) in
  let bad = (do_ch != 0 && is_key_char(b) == 0) ? 1 : 0 in
  let s1 = set_slot_if(s, is_eq, 32, 1) in
  let s2 = set_slot_if(s1, is_eq, 11, 6) in
  let s3 = set_slot_if(s2, is_sp, 11, 5) in
  let s4 = set_slot_if(s3, do_ch, 16, kl + 1) in
  let s5 = set_slot_if(s4, do_ch, 26, hash1_step(kh1, b)) in
  let s6 = set_slot_if(s5, do_ch, 27, hash2_step(kh2, b)) in
  set_slot_if(s6, bad, 30, 1);

fn feed_val(s:ints, b:int, go:int) -> ints =
  let m = r(s, 11) in
  let vl = r(s, 17) in
  let vh1 = r(s, 28) in
  let vh2 = r(s, 29) in
  let vst = r(s, 18) in
  let is_gap = (go != 0 && m == 8) ? 1 : 0 in
  let nvst = go != 0 ? ver_next_state(vst, b) : vst in
  let s1 = set_slot_if(s, go, 11, 7) in
  let s2 = set_slot_if(s1, go, 17, vl + 1) in
  let s3 = set_slot_if(s2, go, 28, hash1_step(vh1, b)) in
  let s4 = set_slot_if(s3, go, 29, hash2_step(vh2, b)) in
  let s5 = set_slot_if(s4, go, 18, nvst) in
  set_slot_if(s5, is_gap, 31, 1);

fn fin_sec_store(s:ints, ok:int, sh1:int, sh2:int, cnt:int) -> ints =
  let idx = (cnt < 8) ? cnt : 7 in
  let s1 = set_slot_if(s, ok, 40 + idx, sh1) in
  let s2 = set_slot_if(s1, ok, 48 + idx, sh2) in
  let s3 = set_slot_if(s2, ok, 33, cnt < 8 ? cnt + 1 : 8) in
  set_slot_if(s3, ok, 13, 0);

fn fin_sec(s:ints, go:int) -> ints =
  let closed = r(s, 20) in
  let st = r(s, 19) in
  let sh1 = r(s, 24) in
  let sh2 = r(s, 25) in
  let cnt = r(s, 33) in
  let err0 = r(s, 10) in
  let seen_mypy = r(s, 12) in
  let in_sec0 = r(s, 14) in
  let valid_sec = (closed != 0 && (st == 4 || st == 6)) ? 1 : 0 in
  let is_mypy = (valid_sec != 0 && st == 4) ? 1 : 0 in
  let bad = (go != 0 && valid_sec == 0) ? 1 : 0 in
  let d0 = (cnt > 0 && r(s, 40) == sh1 && r(s, 48) == sh2) ? 1 : 0 in
  let d1 = (cnt > 1 && r(s, 41) == sh1 && r(s, 49) == sh2) ? 1 : 0 in
  let d2 = (cnt > 2 && r(s, 42) == sh1 && r(s, 50) == sh2) ? 1 : 0 in
  let d3 = (cnt > 3 && r(s, 43) == sh1 && r(s, 51) == sh2) ? 1 : 0 in
  let d4 = (cnt > 4 && r(s, 44) == sh1 && r(s, 52) == sh2) ? 1 : 0 in
  let d5 = (cnt > 5 && r(s, 45) == sh1 && r(s, 53) == sh2) ? 1 : 0 in
  let d6 = (cnt > 6 && r(s, 46) == sh1 && r(s, 54) == sh2) ? 1 : 0 in
  let d7 = (cnt > 7 && r(s, 47) == sh1 && r(s, 55) == sh2) ? 1 : 0 in
  let dup_hit = (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) > 0 ? 1 : 0 in
  let dup = (go != 0 && bad == 0 && dup_hit != 0) ? 1 : 0 in
  let ok = (go != 0 && bad == 0 && dup == 0) ? 1 : 0 in
  let nerr = err0 != 0 ? err0 : (bad != 0 ? 5 : (dup != 0 ? 7 : 0)) in
  let nm = (ok != 0 && is_mypy != 0) ? 1 : seen_mypy in
  let nin = ok != 0 ? 1 : in_sec0 in
  let s1 = w(s, 10, nerr) in
  let s2 = w(s1, 12, nm) in
  let s3 = w(s2, 14, nin) in
  fin_sec_store(s3, ok, sh1, sh2, cnt);

fn check_val(s:ints, kid:int, go:int) -> ints =
  let vl = r(s, 17) in
  let vh1 = r(s, 28) in
  let vh2 = r(s, 29) in
  let vst = r(s, 18) in
  let vbad = r(s, 31) in
  let e_empty = (go != 0 && vl == 0) ? 1 : 0 in
  let e_bool = (go != 0 && e_empty == 0 && is_bool_key(kid) != 0 && is_bool_val(vl, vh1, vh2) == 0) ? 1 : 0 in
  let e_ver = (go != 0 && e_empty == 0 && kid == 0 && (vst != 3 && vst != 4)) ? 1 : 0 in
  let e_str = (go != 0 && e_empty == 0 && kid >= 11 && vbad != 0) ? 1 : 0 in
  let s1 = set_err_if(s, e_empty, 13) in
  let s2 = set_err_if(s1, e_bool, 11) in
  let s3 = set_err_if(s2, e_ver, 12) in
  set_err_if(s3, e_str, 13);

fn fin_kv(s:ints, go:int) -> ints =
  let eq = r(s, 32) in
  let in_sec = r(s, 14) in
  let kbad = r(s, 30) in
  let kl = r(s, 16) in
  let kh1 = r(s, 26) in
  let kh2 = r(s, 27) in
  let kid = match_key(kl, kh1, kh2) in
  let dmask = r(s, 13) in
  let e_pre = (go != 0 && in_sec == 0) ? 1 : 0 in
  let e_eq = (go != 0 && in_sec != 0 && eq == 0) ? 1 : 0 in
  let e_unk = (go != 0 && in_sec != 0 && eq != 0 && (kbad != 0 || kid < 0)) ? 1 : 0 in
  let e_dup = (go != 0 && in_sec != 0 && eq != 0 && kbad == 0 && kid >= 0 && check_bit(dmask, kid) != 0) ? 1 : 0 in
  let ok = (go != 0 && e_pre == 0 && e_eq == 0 && e_unk == 0 && e_dup == 0) ? 1 : 0 in
  let nmask = ok != 0 ? set_bit(dmask, kid) : dmask in
  let s1 = set_err_if(s, e_pre, 6) in
  let s2 = set_err_if(s1, e_eq, 8) in
  let s3 = set_err_if(s2, e_unk, 9) in
  let s4 = set_err_if(s3, e_dup, 10) in
  let s5 = set_slot_if(s4, ok, 13, nmask) in
  check_val(s5, kid, ok);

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
  let s7 = set_slot_if(s6, m5_eq, 32, 1) in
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
  let seen_mypy = r(s, 12) in
  let miss_mypy = (e0 == 0 && seen_mypy == 0) ? 1 : 0 in
  set_err_if(s, miss_mypy, 4);

fn validate_buf(s:ints, n:int) -> ints =
  let bad_len = (n <= 0 || n > 511) ? 1 : 0 in
  let s0 = w(s, 10, bad_len) in
  let s1 = w(s0, 12, 0) in
  let s2 = w(s1, 13, 0) in
  let s3 = w(s2, 14, 0) in
  let s4 = w(s3, 15, n) in
  let s5 = w(s4, 21, 0) in
  let s6 = w(s5, 33, 0) in
  let s7 = set_slot_if(s6, bad_len == 0 ? 1 : 0, 1024 + (bad_len == 0 ? n : 0), 10) in
  let s8 = reset_line(s7, 1) in
  finalize_buf(iterate(step_byte, 512, s8));

fn load_tc_0(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 104) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 118) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 51) in
  let s25 = w(s24, 1049, 46) in
  let s26 = w(s25, 1050, 49) in
  let s27 = w(s26, 1051, 49) in
  w(s27, 1052, 10);
fn run_tc_0(s:ints) -> ints =
  let s1 = validate_buf(load_tc_0(s), 29) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 64, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_1(s:ints) -> ints =
  let s0 = w(s, 1024, 35) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 77) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 105) in
  let s5 = w(s4, 1029, 110) in
  let s6 = w(s5, 1030, 32) in
  let s7 = w(s6, 1031, 109) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 112) in
  let s10 = w(s9, 1034, 121) in
  let s11 = w(s10, 1035, 32) in
  let s12 = w(s11, 1036, 99) in
  let s13 = w(s12, 1037, 111) in
  let s14 = w(s13, 1038, 110) in
  let s15 = w(s14, 1039, 102) in
  let s16 = w(s15, 1040, 105) in
  let s17 = w(s16, 1041, 103) in
  let s18 = w(s17, 1042, 10) in
  let s19 = w(s18, 1043, 91) in
  let s20 = w(s19, 1044, 109) in
  let s21 = w(s20, 1045, 121) in
  let s22 = w(s21, 1046, 112) in
  let s23 = w(s22, 1047, 121) in
  let s24 = w(s23, 1048, 93) in
  let s25 = w(s24, 1049, 10) in
  let s26 = w(s25, 1050, 112) in
  let s27 = w(s26, 1051, 121) in
  let s28 = w(s27, 1052, 116) in
  let s29 = w(s28, 1053, 104) in
  let s30 = w(s29, 1054, 111) in
  let s31 = w(s30, 1055, 110) in
  let s32 = w(s31, 1056, 95) in
  let s33 = w(s32, 1057, 118) in
  let s34 = w(s33, 1058, 101) in
  let s35 = w(s34, 1059, 114) in
  let s36 = w(s35, 1060, 115) in
  let s37 = w(s36, 1061, 105) in
  let s38 = w(s37, 1062, 111) in
  let s39 = w(s38, 1063, 110) in
  let s40 = w(s39, 1064, 32) in
  let s41 = w(s40, 1065, 61) in
  let s42 = w(s41, 1066, 32) in
  let s43 = w(s42, 1067, 51) in
  let s44 = w(s43, 1068, 46) in
  let s45 = w(s44, 1069, 49) in
  let s46 = w(s45, 1070, 50) in
  let s47 = w(s46, 1071, 10) in
  let s48 = w(s47, 1072, 115) in
  let s49 = w(s48, 1073, 116) in
  let s50 = w(s49, 1074, 114) in
  let s51 = w(s50, 1075, 105) in
  let s52 = w(s51, 1076, 99) in
  let s53 = w(s52, 1077, 116) in
  let s54 = w(s53, 1078, 32) in
  let s55 = w(s54, 1079, 61) in
  let s56 = w(s55, 1080, 32) in
  let s57 = w(s56, 1081, 116) in
  let s58 = w(s57, 1082, 114) in
  let s59 = w(s58, 1083, 117) in
  let s60 = w(s59, 1084, 101) in
  let s61 = w(s60, 1085, 10) in
  let s62 = w(s61, 1086, 105) in
  let s63 = w(s62, 1087, 103) in
  let s64 = w(s63, 1088, 110) in
  let s65 = w(s64, 1089, 111) in
  let s66 = w(s65, 1090, 114) in
  let s67 = w(s66, 1091, 101) in
  let s68 = w(s67, 1092, 95) in
  let s69 = w(s68, 1093, 109) in
  let s70 = w(s69, 1094, 105) in
  let s71 = w(s70, 1095, 115) in
  let s72 = w(s71, 1096, 115) in
  let s73 = w(s72, 1097, 105) in
  let s74 = w(s73, 1098, 110) in
  let s75 = w(s74, 1099, 103) in
  let s76 = w(s75, 1100, 95) in
  let s77 = w(s76, 1101, 105) in
  let s78 = w(s77, 1102, 109) in
  let s79 = w(s78, 1103, 112) in
  let s80 = w(s79, 1104, 111) in
  let s81 = w(s80, 1105, 114) in
  let s82 = w(s81, 1106, 116) in
  let s83 = w(s82, 1107, 115) in
  let s84 = w(s83, 1108, 32) in
  let s85 = w(s84, 1109, 61) in
  let s86 = w(s85, 1110, 32) in
  let s87 = w(s86, 1111, 102) in
  let s88 = w(s87, 1112, 97) in
  let s89 = w(s88, 1113, 108) in
  let s90 = w(s89, 1114, 115) in
  let s91 = w(s90, 1115, 101) in
  let s92 = w(s91, 1116, 10) in
  let s93 = w(s92, 1117, 119) in
  let s94 = w(s93, 1118, 97) in
  let s95 = w(s94, 1119, 114) in
  let s96 = w(s95, 1120, 110) in
  let s97 = w(s96, 1121, 95) in
  let s98 = w(s97, 1122, 114) in
  let s99 = w(s98, 1123, 101) in
  let s100 = w(s99, 1124, 116) in
  let s101 = w(s100, 1125, 117) in
  let s102 = w(s101, 1126, 114) in
  let s103 = w(s102, 1127, 110) in
  let s104 = w(s103, 1128, 95) in
  let s105 = w(s104, 1129, 97) in
  let s106 = w(s105, 1130, 110) in
  let s107 = w(s106, 1131, 121) in
  let s108 = w(s107, 1132, 32) in
  let s109 = w(s108, 1133, 61) in
  let s110 = w(s109, 1134, 32) in
  let s111 = w(s110, 1135, 84) in
  let s112 = w(s111, 1136, 114) in
  let s113 = w(s112, 1137, 117) in
  let s114 = w(s113, 1138, 101) in
  let s115 = w(s114, 1139, 10) in
  let s116 = w(s115, 1140, 119) in
  let s117 = w(s116, 1141, 97) in
  let s118 = w(s117, 1142, 114) in
  let s119 = w(s118, 1143, 110) in
  let s120 = w(s119, 1144, 95) in
  let s121 = w(s120, 1145, 117) in
  let s122 = w(s121, 1146, 110) in
  let s123 = w(s122, 1147, 117) in
  let s124 = w(s123, 1148, 115) in
  let s125 = w(s124, 1149, 101) in
  let s126 = w(s125, 1150, 100) in
  let s127 = w(s126, 1151, 95) in
  let s128 = w(s127, 1152, 99) in
  let s129 = w(s128, 1153, 111) in
  let s130 = w(s129, 1154, 110) in
  let s131 = w(s130, 1155, 102) in
  let s132 = w(s131, 1156, 105) in
  let s133 = w(s132, 1157, 103) in
  let s134 = w(s133, 1158, 115) in
  let s135 = w(s134, 1159, 32) in
  let s136 = w(s135, 1160, 61) in
  let s137 = w(s136, 1161, 32) in
  let s138 = w(s137, 1162, 70) in
  let s139 = w(s138, 1163, 97) in
  let s140 = w(s139, 1164, 108) in
  let s141 = w(s140, 1165, 115) in
  let s142 = w(s141, 1166, 101) in
  let s143 = w(s142, 1167, 10) in
  let s144 = w(s143, 1168, 100) in
  let s145 = w(s144, 1169, 105) in
  let s146 = w(s145, 1170, 115) in
  let s147 = w(s146, 1171, 97) in
  let s148 = w(s147, 1172, 108) in
  let s149 = w(s148, 1173, 108) in
  let s150 = w(s149, 1174, 111) in
  let s151 = w(s150, 1175, 119) in
  let s152 = w(s151, 1176, 95) in
  let s153 = w(s152, 1177, 117) in
  let s154 = w(s153, 1178, 110) in
  let s155 = w(s154, 1179, 116) in
  let s156 = w(s155, 1180, 121) in
  let s157 = w(s156, 1181, 112) in
  let s158 = w(s157, 1182, 101) in
  let s159 = w(s158, 1183, 100) in
  let s160 = w(s159, 1184, 95) in
  let s161 = w(s160, 1185, 100) in
  let s162 = w(s161, 1186, 101) in
  let s163 = w(s162, 1187, 102) in
  let s164 = w(s163, 1188, 115) in
  let s165 = w(s164, 1189, 32) in
  let s166 = w(s165, 1190, 61) in
  let s167 = w(s166, 1191, 32) in
  let s168 = w(s167, 1192, 49) in
  let s169 = w(s168, 1193, 10) in
  let s170 = w(s169, 1194, 99) in
  let s171 = w(s170, 1195, 104) in
  let s172 = w(s171, 1196, 101) in
  let s173 = w(s172, 1197, 99) in
  let s174 = w(s173, 1198, 107) in
  let s175 = w(s174, 1199, 95) in
  let s176 = w(s175, 1200, 117) in
  let s177 = w(s176, 1201, 110) in
  let s178 = w(s177, 1202, 116) in
  let s179 = w(s178, 1203, 121) in
  let s180 = w(s179, 1204, 112) in
  let s181 = w(s180, 1205, 101) in
  let s182 = w(s181, 1206, 100) in
  let s183 = w(s182, 1207, 95) in
  let s184 = w(s183, 1208, 100) in
  let s185 = w(s184, 1209, 101) in
  let s186 = w(s185, 1210, 102) in
  let s187 = w(s186, 1211, 115) in
  let s188 = w(s187, 1212, 32) in
  let s189 = w(s188, 1213, 61) in
  let s190 = w(s189, 1214, 32) in
  let s191 = w(s190, 1215, 48) in
  let s192 = w(s191, 1216, 10) in
  let s193 = w(s192, 1217, 110) in
  let s194 = w(s193, 1218, 111) in
  let s195 = w(s194, 1219, 95) in
  let s196 = w(s195, 1220, 105) in
  let s197 = w(s196, 1221, 109) in
  let s198 = w(s197, 1222, 112) in
  let s199 = w(s198, 1223, 108) in
  let s200 = w(s199, 1224, 105) in
  let s201 = w(s200, 1225, 99) in
  let s202 = w(s201, 1226, 105) in
  let s203 = w(s202, 1227, 116) in
  let s204 = w(s203, 1228, 95) in
  let s205 = w(s204, 1229, 111) in
  let s206 = w(s205, 1230, 112) in
  let s207 = w(s206, 1231, 116) in
  let s208 = w(s207, 1232, 105) in
  let s209 = w(s208, 1233, 111) in
  let s210 = w(s209, 1234, 110) in
  let s211 = w(s210, 1235, 97) in
  let s212 = w(s211, 1236, 108) in
  let s213 = w(s212, 1237, 32) in
  let s214 = w(s213, 1238, 61) in
  let s215 = w(s214, 1239, 32) in
  let s216 = w(s215, 1240, 116) in
  let s217 = w(s216, 1241, 114) in
  let s218 = w(s217, 1242, 117) in
  let s219 = w(s218, 1243, 101) in
  let s220 = w(s219, 1244, 10) in
  let s221 = w(s220, 1245, 119) in
  let s222 = w(s221, 1246, 97) in
  let s223 = w(s222, 1247, 114) in
  let s224 = w(s223, 1248, 110) in
  let s225 = w(s224, 1249, 95) in
  let s226 = w(s225, 1250, 114) in
  let s227 = w(s226, 1251, 101) in
  let s228 = w(s227, 1252, 100) in
  let s229 = w(s228, 1253, 117) in
  let s230 = w(s229, 1254, 110) in
  let s231 = w(s230, 1255, 100) in
  let s232 = w(s231, 1256, 97) in
  let s233 = w(s232, 1257, 110) in
  let s234 = w(s233, 1258, 116) in
  let s235 = w(s234, 1259, 95) in
  let s236 = w(s235, 1260, 99) in
  let s237 = w(s236, 1261, 97) in
  let s238 = w(s237, 1262, 115) in
  let s239 = w(s238, 1263, 116) in
  let s240 = w(s239, 1264, 115) in
  let s241 = w(s240, 1265, 32) in
  let s242 = w(s241, 1266, 61) in
  let s243 = w(s242, 1267, 32) in
  let s244 = w(s243, 1268, 116) in
  let s245 = w(s244, 1269, 114) in
  let s246 = w(s245, 1270, 117) in
  let s247 = w(s246, 1271, 101) in
  let s248 = w(s247, 1272, 10) in
  let s249 = w(s248, 1273, 119) in
  let s250 = w(s249, 1274, 97) in
  let s251 = w(s250, 1275, 114) in
  let s252 = w(s251, 1276, 110) in
  let s253 = w(s252, 1277, 95) in
  let s254 = w(s253, 1278, 117) in
  let s255 = w(s254, 1279, 110) in
  let s256 = w(s255, 1280, 117) in
  let s257 = w(s256, 1281, 115) in
  let s258 = w(s257, 1282, 101) in
  let s259 = w(s258, 1283, 100) in
  let s260 = w(s259, 1284, 95) in
  let s261 = w(s260, 1285, 105) in
  let s262 = w(s261, 1286, 103) in
  let s263 = w(s262, 1287, 110) in
  let s264 = w(s263, 1288, 111) in
  let s265 = w(s264, 1289, 114) in
  let s266 = w(s265, 1290, 101) in
  let s267 = w(s266, 1291, 115) in
  let s268 = w(s267, 1292, 32) in
  let s269 = w(s268, 1293, 61) in
  let s270 = w(s269, 1294, 32) in
  let s271 = w(s270, 1295, 116) in
  let s272 = w(s271, 1296, 114) in
  let s273 = w(s272, 1297, 117) in
  let s274 = w(s273, 1298, 101) in
  let s275 = w(s274, 1299, 10) in
  let s276 = w(s275, 1300, 115) in
  let s277 = w(s276, 1301, 104) in
  let s278 = w(s277, 1302, 111) in
  let s279 = w(s278, 1303, 119) in
  let s280 = w(s279, 1304, 95) in
  let s281 = w(s280, 1305, 101) in
  let s282 = w(s281, 1306, 114) in
  let s283 = w(s282, 1307, 114) in
  let s284 = w(s283, 1308, 111) in
  let s285 = w(s284, 1309, 114) in
  let s286 = w(s285, 1310, 95) in
  let s287 = w(s286, 1311, 99) in
  let s288 = w(s287, 1312, 111) in
  let s289 = w(s288, 1313, 100) in
  let s290 = w(s289, 1314, 101) in
  let s291 = w(s290, 1315, 115) in
  let s292 = w(s291, 1316, 32) in
  let s293 = w(s292, 1317, 61) in
  let s294 = w(s293, 1318, 32) in
  let s295 = w(s294, 1319, 116) in
  let s296 = w(s295, 1320, 114) in
  let s297 = w(s296, 1321, 117) in
  let s298 = w(s297, 1322, 101) in
  let s299 = w(s298, 1323, 10) in
  let s300 = w(s299, 1324, 101) in
  let s301 = w(s300, 1325, 120) in
  let s302 = w(s301, 1326, 99) in
  let s303 = w(s302, 1327, 108) in
  let s304 = w(s303, 1328, 117) in
  let s305 = w(s304, 1329, 100) in
  let s306 = w(s305, 1330, 101) in
  let s307 = w(s306, 1331, 32) in
  let s308 = w(s307, 1332, 61) in
  let s309 = w(s308, 1333, 32) in
  let s310 = w(s309, 1334, 94) in
  let s311 = w(s310, 1335, 98) in
  let s312 = w(s311, 1336, 117) in
  let s313 = w(s312, 1337, 105) in
  let s314 = w(s313, 1338, 108) in
  let s315 = w(s314, 1339, 100) in
  let s316 = w(s315, 1340, 47) in
  let s317 = w(s316, 1341, 10) in
  let s318 = w(s317, 1342, 112) in
  let s319 = w(s318, 1343, 108) in
  let s320 = w(s319, 1344, 117) in
  let s321 = w(s320, 1345, 103) in
  let s322 = w(s321, 1346, 105) in
  let s323 = w(s322, 1347, 110) in
  let s324 = w(s323, 1348, 115) in
  let s325 = w(s324, 1349, 32) in
  let s326 = w(s325, 1350, 61) in
  let s327 = w(s326, 1351, 32) in
  let s328 = w(s327, 1352, 112) in
  let s329 = w(s328, 1353, 121) in
  let s330 = w(s329, 1354, 100) in
  let s331 = w(s330, 1355, 97) in
  let s332 = w(s331, 1356, 110) in
  let s333 = w(s332, 1357, 116) in
  let s334 = w(s333, 1358, 105) in
  let s335 = w(s334, 1359, 99) in
  let s336 = w(s335, 1360, 46) in
  let s337 = w(s336, 1361, 109) in
  let s338 = w(s337, 1362, 121) in
  let s339 = w(s338, 1363, 112) in
  let s340 = w(s339, 1364, 121) in
  w(s340, 1365, 10);
fn run_tc_1(s:ints) -> ints =
  let s1 = validate_buf(load_tc_1(s), 342) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 65, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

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
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 121) in
  let s17 = w(s16, 1041, 112) in
  let s18 = w(s17, 1042, 121) in
  let s19 = w(s18, 1043, 93) in
  let s20 = w(s19, 1044, 10) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 32) in
  let s23 = w(s22, 1047, 35) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 105) in
  let s26 = w(s25, 1050, 110) in
  let s27 = w(s26, 1051, 100) in
  let s28 = w(s27, 1052, 101) in
  let s29 = w(s28, 1053, 110) in
  let s30 = w(s29, 1054, 116) in
  let s31 = w(s30, 1055, 101) in
  let s32 = w(s31, 1056, 100) in
  let s33 = w(s32, 1057, 10) in
  let s34 = w(s33, 1058, 115) in
  let s35 = w(s34, 1059, 116) in
  let s36 = w(s35, 1060, 114) in
  let s37 = w(s36, 1061, 105) in
  let s38 = w(s37, 1062, 99) in
  let s39 = w(s38, 1063, 116) in
  let s40 = w(s39, 1064, 32) in
  let s41 = w(s40, 1065, 61) in
  let s42 = w(s41, 1066, 32) in
  let s43 = w(s42, 1067, 116) in
  let s44 = w(s43, 1068, 114) in
  let s45 = w(s44, 1069, 117) in
  let s46 = w(s45, 1070, 101) in
  w(s46, 1071, 10);
fn run_tc_2(s:ints) -> ints =
  let s1 = validate_buf(load_tc_2(s), 48) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 66, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_3(s:ints) -> ints =
  let s0 = w(s, 1024, 59) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 115) in
  let s3 = w(s2, 1027, 101) in
  let s4 = w(s3, 1028, 109) in
  let s5 = w(s4, 1029, 105) in
  let s6 = w(s5, 1030, 99) in
  let s7 = w(s6, 1031, 111) in
  let s8 = w(s7, 1032, 108) in
  let s9 = w(s8, 1033, 111) in
  let s10 = w(s9, 1034, 110) in
  let s11 = w(s10, 1035, 10) in
  let s12 = w(s11, 1036, 91) in
  let s13 = w(s12, 1037, 109) in
  let s14 = w(s13, 1038, 121) in
  let s15 = w(s14, 1039, 112) in
  let s16 = w(s15, 1040, 121) in
  let s17 = w(s16, 1041, 93) in
  let s18 = w(s17, 1042, 10) in
  let s19 = w(s18, 1043, 59) in
  let s20 = w(s19, 1044, 32) in
  let s21 = w(s20, 1045, 97) in
  let s22 = w(s21, 1046, 110) in
  let s23 = w(s22, 1047, 111) in
  let s24 = w(s23, 1048, 116) in
  let s25 = w(s24, 1049, 104) in
  let s26 = w(s25, 1050, 101) in
  let s27 = w(s26, 1051, 114) in
  let s28 = w(s27, 1052, 10) in
  let s29 = w(s28, 1053, 119) in
  let s30 = w(s29, 1054, 97) in
  let s31 = w(s30, 1055, 114) in
  let s32 = w(s31, 1056, 110) in
  let s33 = w(s32, 1057, 95) in
  let s34 = w(s33, 1058, 114) in
  let s35 = w(s34, 1059, 101) in
  let s36 = w(s35, 1060, 116) in
  let s37 = w(s36, 1061, 117) in
  let s38 = w(s37, 1062, 114) in
  let s39 = w(s38, 1063, 110) in
  let s40 = w(s39, 1064, 95) in
  let s41 = w(s40, 1065, 97) in
  let s42 = w(s41, 1066, 110) in
  let s43 = w(s42, 1067, 121) in
  let s44 = w(s43, 1068, 32) in
  let s45 = w(s44, 1069, 61) in
  let s46 = w(s45, 1070, 32) in
  let s47 = w(s46, 1071, 116) in
  let s48 = w(s47, 1072, 114) in
  let s49 = w(s48, 1073, 117) in
  let s50 = w(s49, 1074, 101) in
  w(s50, 1075, 10);
fn run_tc_3(s:ints) -> ints =
  let s1 = validate_buf(load_tc_3(s), 52) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 67, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_4(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 13) in
  let s7 = w(s6, 1031, 10) in
  let s8 = w(s7, 1032, 112) in
  let s9 = w(s8, 1033, 121) in
  let s10 = w(s9, 1034, 116) in
  let s11 = w(s10, 1035, 104) in
  let s12 = w(s11, 1036, 111) in
  let s13 = w(s12, 1037, 110) in
  let s14 = w(s13, 1038, 95) in
  let s15 = w(s14, 1039, 118) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 115) in
  let s19 = w(s18, 1043, 105) in
  let s20 = w(s19, 1044, 111) in
  let s21 = w(s20, 1045, 110) in
  let s22 = w(s21, 1046, 32) in
  let s23 = w(s22, 1047, 61) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 51) in
  let s26 = w(s25, 1050, 46) in
  let s27 = w(s26, 1051, 49) in
  let s28 = w(s27, 1052, 48) in
  let s29 = w(s28, 1053, 13) in
  let s30 = w(s29, 1054, 10) in
  let s31 = w(s30, 1055, 115) in
  let s32 = w(s31, 1056, 116) in
  let s33 = w(s32, 1057, 114) in
  let s34 = w(s33, 1058, 105) in
  let s35 = w(s34, 1059, 99) in
  let s36 = w(s35, 1060, 116) in
  let s37 = w(s36, 1061, 32) in
  let s38 = w(s37, 1062, 61) in
  let s39 = w(s38, 1063, 32) in
  let s40 = w(s39, 1064, 116) in
  let s41 = w(s40, 1065, 114) in
  let s42 = w(s41, 1066, 117) in
  let s43 = w(s42, 1067, 101) in
  let s44 = w(s43, 1068, 13) in
  w(s44, 1069, 10);
fn run_tc_4(s:ints) -> ints =
  let s1 = validate_buf(load_tc_4(s), 46) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 68, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_5(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 102) in
  let s17 = w(s16, 1041, 97) in
  let s18 = w(s17, 1042, 108) in
  let s19 = w(s18, 1043, 115) in
  w(s19, 1044, 101);
fn run_tc_5(s:ints) -> ints =
  let s1 = validate_buf(load_tc_5(s), 21) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 69, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_6(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  w(s5, 1030, 10);
fn run_tc_6(s:ints) -> ints =
  let s1 = validate_buf(load_tc_6(s), 7) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 70, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_7(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 117) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 10) in
  let s21 = w(s20, 1045, 91) in
  let s22 = w(s21, 1046, 109) in
  let s23 = w(s22, 1047, 121) in
  let s24 = w(s23, 1048, 112) in
  let s25 = w(s24, 1049, 121) in
  let s26 = w(s25, 1050, 45) in
  let s27 = w(s26, 1051, 110) in
  let s28 = w(s27, 1052, 117) in
  let s29 = w(s28, 1053, 109) in
  let s30 = w(s29, 1054, 112) in
  let s31 = w(s30, 1055, 121) in
  let s32 = w(s31, 1056, 46) in
  let s33 = w(s32, 1057, 42) in
  let s34 = w(s33, 1058, 93) in
  let s35 = w(s34, 1059, 10) in
  let s36 = w(s35, 1060, 105) in
  let s37 = w(s36, 1061, 103) in
  let s38 = w(s37, 1062, 110) in
  let s39 = w(s38, 1063, 111) in
  let s40 = w(s39, 1064, 114) in
  let s41 = w(s40, 1065, 101) in
  let s42 = w(s41, 1066, 95) in
  let s43 = w(s42, 1067, 109) in
  let s44 = w(s43, 1068, 105) in
  let s45 = w(s44, 1069, 115) in
  let s46 = w(s45, 1070, 115) in
  let s47 = w(s46, 1071, 105) in
  let s48 = w(s47, 1072, 110) in
  let s49 = w(s48, 1073, 103) in
  let s50 = w(s49, 1074, 95) in
  let s51 = w(s50, 1075, 105) in
  let s52 = w(s51, 1076, 109) in
  let s53 = w(s52, 1077, 112) in
  let s54 = w(s53, 1078, 111) in
  let s55 = w(s54, 1079, 114) in
  let s56 = w(s55, 1080, 116) in
  let s57 = w(s56, 1081, 115) in
  let s58 = w(s57, 1082, 32) in
  let s59 = w(s58, 1083, 61) in
  let s60 = w(s59, 1084, 32) in
  let s61 = w(s60, 1085, 116) in
  let s62 = w(s61, 1086, 114) in
  let s63 = w(s62, 1087, 117) in
  let s64 = w(s63, 1088, 101) in
  w(s64, 1089, 10);
fn run_tc_7(s:ints) -> ints =
  let s1 = validate_buf(load_tc_7(s), 66) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 71, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_8(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 104) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 118) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 51) in
  let s25 = w(s24, 1049, 46) in
  let s26 = w(s25, 1050, 49) in
  let s27 = w(s26, 1051, 49) in
  let s28 = w(s27, 1052, 10) in
  let s29 = w(s28, 1053, 91) in
  let s30 = w(s29, 1054, 109) in
  let s31 = w(s30, 1055, 121) in
  let s32 = w(s31, 1056, 112) in
  let s33 = w(s32, 1057, 121) in
  let s34 = w(s33, 1058, 45) in
  let s35 = w(s34, 1059, 112) in
  let s36 = w(s35, 1060, 107) in
  let s37 = w(s36, 1061, 103) in
  let s38 = w(s37, 1062, 46) in
  let s39 = w(s38, 1063, 115) in
  let s40 = w(s39, 1064, 117) in
  let s41 = w(s40, 1065, 98) in
  let s42 = w(s41, 1066, 95) in
  let s43 = w(s42, 1067, 97) in
  let s44 = w(s43, 1068, 93) in
  let s45 = w(s44, 1069, 10) in
  let s46 = w(s45, 1070, 105) in
  let s47 = w(s46, 1071, 103) in
  let s48 = w(s47, 1072, 110) in
  let s49 = w(s48, 1073, 111) in
  let s50 = w(s49, 1074, 114) in
  let s51 = w(s50, 1075, 101) in
  let s52 = w(s51, 1076, 95) in
  let s53 = w(s52, 1077, 109) in
  let s54 = w(s53, 1078, 105) in
  let s55 = w(s54, 1079, 115) in
  let s56 = w(s55, 1080, 115) in
  let s57 = w(s56, 1081, 105) in
  let s58 = w(s57, 1082, 110) in
  let s59 = w(s58, 1083, 103) in
  let s60 = w(s59, 1084, 95) in
  let s61 = w(s60, 1085, 105) in
  let s62 = w(s61, 1086, 109) in
  let s63 = w(s62, 1087, 112) in
  let s64 = w(s63, 1088, 111) in
  let s65 = w(s64, 1089, 114) in
  let s66 = w(s65, 1090, 116) in
  let s67 = w(s66, 1091, 115) in
  let s68 = w(s67, 1092, 32) in
  let s69 = w(s68, 1093, 61) in
  let s70 = w(s69, 1094, 32) in
  let s71 = w(s70, 1095, 116) in
  let s72 = w(s71, 1096, 114) in
  let s73 = w(s72, 1097, 117) in
  let s74 = w(s73, 1098, 101) in
  let s75 = w(s74, 1099, 10) in
  let s76 = w(s75, 1100, 91) in
  let s77 = w(s76, 1101, 109) in
  let s78 = w(s77, 1102, 121) in
  let s79 = w(s78, 1103, 112) in
  let s80 = w(s79, 1104, 121) in
  let s81 = w(s80, 1105, 45) in
  let s82 = w(s81, 1106, 112) in
  let s83 = w(s82, 1107, 107) in
  let s84 = w(s83, 1108, 103) in
  let s85 = w(s84, 1109, 46) in
  let s86 = w(s85, 1110, 115) in
  let s87 = w(s86, 1111, 117) in
  let s88 = w(s87, 1112, 98) in
  let s89 = w(s88, 1113, 45) in
  let s90 = w(s89, 1114, 98) in
  let s91 = w(s90, 1115, 46) in
  let s92 = w(s91, 1116, 42) in
  let s93 = w(s92, 1117, 93) in
  let s94 = w(s93, 1118, 10) in
  let s95 = w(s94, 1119, 115) in
  let s96 = w(s95, 1120, 116) in
  let s97 = w(s96, 1121, 114) in
  let s98 = w(s97, 1122, 105) in
  let s99 = w(s98, 1123, 99) in
  let s100 = w(s99, 1124, 116) in
  let s101 = w(s100, 1125, 32) in
  let s102 = w(s101, 1126, 61) in
  let s103 = w(s102, 1127, 32) in
  let s104 = w(s103, 1128, 102) in
  let s105 = w(s104, 1129, 97) in
  let s106 = w(s105, 1130, 108) in
  let s107 = w(s106, 1131, 115) in
  let s108 = w(s107, 1132, 101) in
  w(s108, 1133, 10);
fn run_tc_8(s:ints) -> ints =
  let s1 = validate_buf(load_tc_8(s), 110) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 72, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_9(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 105) in
  let s8 = w(s7, 1032, 103) in
  let s9 = w(s8, 1033, 110) in
  let s10 = w(s9, 1034, 111) in
  let s11 = w(s10, 1035, 114) in
  let s12 = w(s11, 1036, 101) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 109) in
  let s15 = w(s14, 1039, 105) in
  let s16 = w(s15, 1040, 115) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 110) in
  let s20 = w(s19, 1044, 103) in
  let s21 = w(s20, 1045, 95) in
  let s22 = w(s21, 1046, 105) in
  let s23 = w(s22, 1047, 109) in
  let s24 = w(s23, 1048, 112) in
  let s25 = w(s24, 1049, 111) in
  let s26 = w(s25, 1050, 114) in
  let s27 = w(s26, 1051, 116) in
  let s28 = w(s27, 1052, 115) in
  let s29 = w(s28, 1053, 32) in
  let s30 = w(s29, 1054, 61) in
  let s31 = w(s30, 1055, 32) in
  let s32 = w(s31, 1056, 102) in
  let s33 = w(s32, 1057, 97) in
  let s34 = w(s33, 1058, 108) in
  let s35 = w(s34, 1059, 115) in
  let s36 = w(s35, 1060, 101) in
  let s37 = w(s36, 1061, 10) in
  let s38 = w(s37, 1062, 91) in
  let s39 = w(s38, 1063, 109) in
  let s40 = w(s39, 1064, 121) in
  let s41 = w(s40, 1065, 112) in
  let s42 = w(s41, 1066, 121) in
  let s43 = w(s42, 1067, 45) in
  let s44 = w(s43, 1068, 114) in
  let s45 = w(s44, 1069, 101) in
  let s46 = w(s45, 1070, 113) in
  let s47 = w(s46, 1071, 117) in
  let s48 = w(s47, 1072, 101) in
  let s49 = w(s48, 1073, 115) in
  let s50 = w(s49, 1074, 116) in
  let s51 = w(s50, 1075, 115) in
  let s52 = w(s51, 1076, 46) in
  let s53 = w(s52, 1077, 42) in
  let s54 = w(s53, 1078, 93) in
  let s55 = w(s54, 1079, 10) in
  let s56 = w(s55, 1080, 105) in
  let s57 = w(s56, 1081, 103) in
  let s58 = w(s57, 1082, 110) in
  let s59 = w(s58, 1083, 111) in
  let s60 = w(s59, 1084, 114) in
  let s61 = w(s60, 1085, 101) in
  let s62 = w(s61, 1086, 95) in
  let s63 = w(s62, 1087, 109) in
  let s64 = w(s63, 1088, 105) in
  let s65 = w(s64, 1089, 115) in
  let s66 = w(s65, 1090, 115) in
  let s67 = w(s66, 1091, 105) in
  let s68 = w(s67, 1092, 110) in
  let s69 = w(s68, 1093, 103) in
  let s70 = w(s69, 1094, 95) in
  let s71 = w(s70, 1095, 105) in
  let s72 = w(s71, 1096, 109) in
  let s73 = w(s72, 1097, 112) in
  let s74 = w(s73, 1098, 111) in
  let s75 = w(s74, 1099, 114) in
  let s76 = w(s75, 1100, 116) in
  let s77 = w(s76, 1101, 115) in
  let s78 = w(s77, 1102, 32) in
  let s79 = w(s78, 1103, 61) in
  let s80 = w(s79, 1104, 32) in
  let s81 = w(s80, 1105, 116) in
  let s82 = w(s81, 1106, 114) in
  let s83 = w(s82, 1107, 117) in
  let s84 = w(s83, 1108, 101) in
  w(s84, 1109, 10);
fn run_tc_9(s:ints) -> ints =
  let s1 = validate_buf(load_tc_9(s), 86) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 73, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_10(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 45) in
  let s6 = w(s5, 1030, 102) in
  let s7 = w(s6, 1031, 111) in
  let s8 = w(s7, 1032, 111) in
  let s9 = w(s8, 1033, 93) in
  let s10 = w(s9, 1034, 10) in
  let s11 = w(s10, 1035, 105) in
  let s12 = w(s11, 1036, 103) in
  let s13 = w(s12, 1037, 110) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 95) in
  let s18 = w(s17, 1042, 109) in
  let s19 = w(s18, 1043, 105) in
  let s20 = w(s19, 1044, 115) in
  let s21 = w(s20, 1045, 115) in
  let s22 = w(s21, 1046, 105) in
  let s23 = w(s22, 1047, 110) in
  let s24 = w(s23, 1048, 103) in
  let s25 = w(s24, 1049, 95) in
  let s26 = w(s25, 1050, 105) in
  let s27 = w(s26, 1051, 109) in
  let s28 = w(s27, 1052, 112) in
  let s29 = w(s28, 1053, 111) in
  let s30 = w(s29, 1054, 114) in
  let s31 = w(s30, 1055, 116) in
  let s32 = w(s31, 1056, 115) in
  let s33 = w(s32, 1057, 32) in
  let s34 = w(s33, 1058, 61) in
  let s35 = w(s34, 1059, 32) in
  let s36 = w(s35, 1060, 116) in
  let s37 = w(s36, 1061, 114) in
  let s38 = w(s37, 1062, 117) in
  let s39 = w(s38, 1063, 101) in
  let s40 = w(s39, 1064, 10) in
  let s41 = w(s40, 1065, 91) in
  let s42 = w(s41, 1066, 109) in
  let s43 = w(s42, 1067, 121) in
  let s44 = w(s43, 1068, 112) in
  let s45 = w(s44, 1069, 121) in
  let s46 = w(s45, 1070, 93) in
  let s47 = w(s46, 1071, 10) in
  let s48 = w(s47, 1072, 115) in
  let s49 = w(s48, 1073, 116) in
  let s50 = w(s49, 1074, 114) in
  let s51 = w(s50, 1075, 105) in
  let s52 = w(s51, 1076, 99) in
  let s53 = w(s52, 1077, 116) in
  let s54 = w(s53, 1078, 32) in
  let s55 = w(s54, 1079, 61) in
  let s56 = w(s55, 1080, 32) in
  let s57 = w(s56, 1081, 116) in
  let s58 = w(s57, 1082, 114) in
  let s59 = w(s58, 1083, 117) in
  let s60 = w(s59, 1084, 101) in
  w(s60, 1085, 10);
fn run_tc_10(s:ints) -> ints =
  let s1 = validate_buf(load_tc_10(s), 62) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 74, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_11(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 104) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 118) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 50) in
  let s25 = w(s24, 1049, 46) in
  let s26 = w(s25, 1050, 55) in
  w(s26, 1051, 10);
fn run_tc_11(s:ints) -> ints =
  let s1 = validate_buf(load_tc_11(s), 28) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 75, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_12(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 104) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 118) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 51) in
  let s25 = w(s24, 1049, 46) in
  let s26 = w(s25, 1050, 49) in
  let s27 = w(s26, 1051, 51) in
  w(s27, 1052, 10);
fn run_tc_12(s:ints) -> ints =
  let s1 = validate_buf(load_tc_12(s), 29) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 76, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_13(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 61) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 117) in
  let s17 = w(s16, 1041, 101) in
  let s18 = w(s17, 1042, 10) in
  let s19 = w(s18, 1043, 115) in
  let s20 = w(s19, 1044, 104) in
  let s21 = w(s20, 1045, 111) in
  let s22 = w(s21, 1046, 119) in
  let s23 = w(s22, 1047, 95) in
  let s24 = w(s23, 1048, 101) in
  let s25 = w(s24, 1049, 114) in
  let s26 = w(s25, 1050, 114) in
  let s27 = w(s26, 1051, 111) in
  let s28 = w(s27, 1052, 114) in
  let s29 = w(s28, 1053, 95) in
  let s30 = w(s29, 1054, 99) in
  let s31 = w(s30, 1055, 111) in
  let s32 = w(s31, 1056, 100) in
  let s33 = w(s32, 1057, 101) in
  let s34 = w(s33, 1058, 115) in
  let s35 = w(s34, 1059, 61) in
  let s36 = w(s35, 1060, 49) in
  w(s36, 1061, 10);
fn run_tc_13(s:ints) -> ints =
  let s1 = validate_buf(load_tc_13(s), 38) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 77, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_14(s:ints) -> ints =
  let s0 = w(s, 1024, 32) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 91) in
  let s3 = w(s2, 1027, 109) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 112) in
  let s6 = w(s5, 1030, 121) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 32) in
  let s9 = w(s8, 1033, 32) in
  let s10 = w(s9, 1034, 10) in
  let s11 = w(s10, 1035, 32) in
  let s12 = w(s11, 1036, 32) in
  let s13 = w(s12, 1037, 115) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 105) in
  let s17 = w(s16, 1041, 99) in
  let s18 = w(s17, 1042, 116) in
  let s19 = w(s18, 1043, 32) in
  let s20 = w(s19, 1044, 32) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 32) in
  let s26 = w(s25, 1050, 116) in
  let s27 = w(s26, 1051, 114) in
  let s28 = w(s27, 1052, 117) in
  let s29 = w(s28, 1053, 101) in
  let s30 = w(s29, 1054, 32) in
  let s31 = w(s30, 1055, 32) in
  w(s31, 1056, 10);
fn run_tc_14(s:ints) -> ints =
  let s1 = validate_buf(load_tc_14(s), 33) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 78, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_15(s:ints) -> ints =
  let s0 = w(s, 1024, 10) in
  let s1 = w(s0, 1025, 10) in
  let s2 = w(s1, 1026, 91) in
  let s3 = w(s2, 1027, 109) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 112) in
  let s6 = w(s5, 1030, 121) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 10) in
  let s10 = w(s9, 1034, 115) in
  let s11 = w(s10, 1035, 116) in
  let s12 = w(s11, 1036, 114) in
  let s13 = w(s12, 1037, 105) in
  let s14 = w(s13, 1038, 99) in
  let s15 = w(s14, 1039, 116) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 61) in
  let s18 = w(s17, 1042, 32) in
  let s19 = w(s18, 1043, 116) in
  let s20 = w(s19, 1044, 114) in
  let s21 = w(s20, 1045, 117) in
  let s22 = w(s21, 1046, 101) in
  let s23 = w(s22, 1047, 10) in
  w(s23, 1048, 10);
fn run_tc_15(s:ints) -> ints =
  let s1 = validate_buf(load_tc_15(s), 25) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 79, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_16(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 108) in
  let s9 = w(s8, 1033, 117) in
  let s10 = w(s9, 1034, 103) in
  let s11 = w(s10, 1035, 105) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 115) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 112) in
  let s18 = w(s17, 1042, 121) in
  let s19 = w(s18, 1043, 100) in
  let s20 = w(s19, 1044, 97) in
  let s21 = w(s20, 1045, 110) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 105) in
  let s24 = w(s23, 1048, 99) in
  let s25 = w(s24, 1049, 46) in
  let s26 = w(s25, 1050, 109) in
  let s27 = w(s26, 1051, 121) in
  let s28 = w(s27, 1052, 112) in
  let s29 = w(s28, 1053, 121) in
  let s30 = w(s29, 1054, 44) in
  let s31 = w(s30, 1055, 115) in
  let s32 = w(s31, 1056, 113) in
  let s33 = w(s32, 1057, 108) in
  let s34 = w(s33, 1058, 97) in
  let s35 = w(s34, 1059, 108) in
  let s36 = w(s35, 1060, 99) in
  let s37 = w(s36, 1061, 104) in
  let s38 = w(s37, 1062, 101) in
  let s39 = w(s38, 1063, 109) in
  let s40 = w(s39, 1064, 121) in
  let s41 = w(s40, 1065, 46) in
  let s42 = w(s41, 1066, 101) in
  let s43 = w(s42, 1067, 120) in
  let s44 = w(s43, 1068, 116) in
  let s45 = w(s44, 1069, 46) in
  let s46 = w(s45, 1070, 109) in
  let s47 = w(s46, 1071, 121) in
  let s48 = w(s47, 1072, 112) in
  let s49 = w(s48, 1073, 121) in
  let s50 = w(s49, 1074, 46) in
  let s51 = w(s50, 1075, 112) in
  let s52 = w(s51, 1076, 108) in
  let s53 = w(s52, 1077, 117) in
  let s54 = w(s53, 1078, 103) in
  let s55 = w(s54, 1079, 105) in
  let s56 = w(s55, 1080, 110) in
  w(s56, 1081, 10);
fn run_tc_16(s:ints) -> ints =
  let s1 = validate_buf(load_tc_16(s), 58) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 80, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_17(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 120) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 108) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 100) in
  let s13 = w(s12, 1037, 101) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 40) in
  let s18 = w(s17, 1042, 118) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 118) in
  let s22 = w(s21, 1046, 124) in
  let s23 = w(s22, 1047, 98) in
  let s24 = w(s23, 1048, 117) in
  let s25 = w(s24, 1049, 105) in
  let s26 = w(s25, 1050, 108) in
  let s27 = w(s26, 1051, 100) in
  let s28 = w(s27, 1052, 124) in
  let s29 = w(s28, 1053, 100) in
  let s30 = w(s29, 1054, 105) in
  let s31 = w(s30, 1055, 115) in
  let s32 = w(s31, 1056, 116) in
  let s33 = w(s32, 1057, 41) in
  let s34 = w(s33, 1058, 47) in
  let s35 = w(s34, 1059, 46) in
  let s36 = w(s35, 1060, 42) in
  w(s36, 1061, 10);
fn run_tc_17(s:ints) -> ints =
  let s1 = validate_buf(load_tc_17(s), 38) in
  let got = r(s1, 10) in
  let ok = (got == 0) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 81, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_18(s:ints) -> ints =
  s;
fn run_tc_18(s:ints) -> ints =
  let s1 = validate_buf(load_tc_18(s), 0) in
  let got = r(s1, 10) in
  let ok = (got == 1) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 82, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_19(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 13) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 117) in
  let s19 = w(s18, 1043, 101) in
  w(s19, 1044, 10);
fn run_tc_19(s:ints) -> ints =
  let s1 = validate_buf(load_tc_19(s), 21) in
  let got = r(s1, 10) in
  let ok = (got == 2) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 83, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_20(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 117) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 0) in
  w(s20, 1045, 10);
fn run_tc_20(s:ints) -> ints =
  let s1 = validate_buf(load_tc_20(s), 22) in
  let got = r(s1, 10) in
  let ok = (got == 2) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 84, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_21(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 117) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 127) in
  w(s20, 1045, 10);
fn run_tc_21(s:ints) -> ints =
  let s1 = validate_buf(load_tc_21(s), 22) in
  let got = r(s1, 10) in
  let ok = (got == 2) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 85, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_22(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 9) in
  let s8 = w(s7, 1032, 115) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 114) in
  let s11 = w(s10, 1035, 105) in
  let s12 = w(s11, 1036, 99) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 116) in
  let s18 = w(s17, 1042, 114) in
  let s19 = w(s18, 1043, 117) in
  let s20 = w(s19, 1044, 101) in
  w(s20, 1045, 10);
fn run_tc_22(s:ints) -> ints =
  let s1 = validate_buf(load_tc_22(s), 22) in
  let got = r(s1, 10) in
  let ok = (got == 3) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 86, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_23(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 120) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 108) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 100) in
  let s13 = w(s12, 1037, 101) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 97) in
  let s18 = w(s17, 1042, 9) in
  let s19 = w(s18, 1043, 98) in
  w(s19, 1044, 10);
fn run_tc_23(s:ints) -> ints =
  let s1 = validate_buf(load_tc_23(s), 21) in
  let got = r(s1, 10) in
  let ok = (got == 3) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 87, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_24(s:ints) -> ints =
  let s0 = w(s, 1024, 32) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 32) in
  let s3 = w(s2, 1027, 10) in
  let s4 = w(s3, 1028, 10) in
  let s5 = w(s4, 1029, 32) in
  let s6 = w(s5, 1030, 32) in
  w(s6, 1031, 10);
fn run_tc_24(s:ints) -> ints =
  let s1 = validate_buf(load_tc_24(s), 8) in
  let got = r(s1, 10) in
  let ok = (got == 4) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 88, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_25(s:ints) -> ints =
  let s0 = w(s, 1024, 35) in
  let s1 = w(s0, 1025, 32) in
  let s2 = w(s1, 1026, 106) in
  let s3 = w(s2, 1027, 117) in
  let s4 = w(s3, 1028, 115) in
  let s5 = w(s4, 1029, 116) in
  let s6 = w(s5, 1030, 32) in
  let s7 = w(s6, 1031, 99) in
  let s8 = w(s7, 1032, 111) in
  let s9 = w(s8, 1033, 109) in
  let s10 = w(s9, 1034, 109) in
  let s11 = w(s10, 1035, 101) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 10) in
  let s15 = w(s14, 1039, 59) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 97) in
  let s18 = w(s17, 1042, 110) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 116) in
  let s21 = w(s20, 1045, 104) in
  let s22 = w(s21, 1046, 101) in
  let s23 = w(s22, 1047, 114) in
  w(s23, 1048, 10);
fn run_tc_25(s:ints) -> ints =
  let s1 = validate_buf(load_tc_25(s), 25) in
  let got = r(s1, 10) in
  let ok = (got == 4) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 89, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_26(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 45) in
  let s6 = w(s5, 1030, 102) in
  let s7 = w(s6, 1031, 111) in
  let s8 = w(s7, 1032, 111) in
  let s9 = w(s8, 1033, 93) in
  let s10 = w(s9, 1034, 10) in
  let s11 = w(s10, 1035, 105) in
  let s12 = w(s11, 1036, 103) in
  let s13 = w(s12, 1037, 110) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 101) in
  let s17 = w(s16, 1041, 95) in
  let s18 = w(s17, 1042, 109) in
  let s19 = w(s18, 1043, 105) in
  let s20 = w(s19, 1044, 115) in
  let s21 = w(s20, 1045, 115) in
  let s22 = w(s21, 1046, 105) in
  let s23 = w(s22, 1047, 110) in
  let s24 = w(s23, 1048, 103) in
  let s25 = w(s24, 1049, 95) in
  let s26 = w(s25, 1050, 105) in
  let s27 = w(s26, 1051, 109) in
  let s28 = w(s27, 1052, 112) in
  let s29 = w(s28, 1053, 111) in
  let s30 = w(s29, 1054, 114) in
  let s31 = w(s30, 1055, 116) in
  let s32 = w(s31, 1056, 115) in
  let s33 = w(s32, 1057, 32) in
  let s34 = w(s33, 1058, 61) in
  let s35 = w(s34, 1059, 32) in
  let s36 = w(s35, 1060, 116) in
  let s37 = w(s36, 1061, 114) in
  let s38 = w(s37, 1062, 117) in
  let s39 = w(s38, 1063, 101) in
  w(s39, 1064, 10);
fn run_tc_26(s:ints) -> ints =
  let s1 = validate_buf(load_tc_26(s), 41) in
  let got = r(s1, 10) in
  let ok = (got == 4) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 90, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_27(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 10) in
  let s6 = w(s5, 1030, 115) in
  let s7 = w(s6, 1031, 116) in
  let s8 = w(s7, 1032, 114) in
  let s9 = w(s8, 1033, 105) in
  let s10 = w(s9, 1034, 99) in
  let s11 = w(s10, 1035, 116) in
  let s12 = w(s11, 1036, 32) in
  let s13 = w(s12, 1037, 61) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 116) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 117) in
  let s18 = w(s17, 1042, 101) in
  w(s18, 1043, 10);
fn run_tc_27(s:ints) -> ints =
  let s1 = validate_buf(load_tc_27(s), 20) in
  let got = r(s1, 10) in
  let ok = (got == 5) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 91, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_28(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 102) in
  let s2 = w(s1, 1026, 108) in
  let s3 = w(s2, 1027, 97) in
  let s4 = w(s3, 1028, 107) in
  let s5 = w(s4, 1029, 101) in
  let s6 = w(s5, 1030, 56) in
  let s7 = w(s6, 1031, 93) in
  let s8 = w(s7, 1032, 10) in
  let s9 = w(s8, 1033, 115) in
  let s10 = w(s9, 1034, 116) in
  let s11 = w(s10, 1035, 114) in
  let s12 = w(s11, 1036, 105) in
  let s13 = w(s12, 1037, 99) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 61) in
  let s17 = w(s16, 1041, 32) in
  let s18 = w(s17, 1042, 116) in
  let s19 = w(s18, 1043, 114) in
  let s20 = w(s19, 1044, 117) in
  let s21 = w(s20, 1045, 101) in
  w(s21, 1046, 10);
fn run_tc_28(s:ints) -> ints =
  let s1 = validate_buf(load_tc_28(s), 23) in
  let got = r(s1, 10) in
  let ok = (got == 5) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 92, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_29(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 32) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 120) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 114) in
  let s11 = w(s10, 1035, 97) in
  let s12 = w(s11, 1036, 10) in
  let s13 = w(s12, 1037, 115) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 105) in
  let s17 = w(s16, 1041, 99) in
  let s18 = w(s17, 1042, 116) in
  let s19 = w(s18, 1043, 32) in
  let s20 = w(s19, 1044, 61) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 114) in
  let s24 = w(s23, 1048, 117) in
  let s25 = w(s24, 1049, 101) in
  w(s25, 1050, 10);
fn run_tc_29(s:ints) -> ints =
  let s1 = validate_buf(load_tc_29(s), 27) in
  let got = r(s1, 10) in
  let ok = (got == 5) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 93, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_30(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 45) in
  let s6 = w(s5, 1030, 93) in
  let s7 = w(s6, 1031, 10) in
  let s8 = w(s7, 1032, 115) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 114) in
  let s11 = w(s10, 1035, 105) in
  let s12 = w(s11, 1036, 99) in
  let s13 = w(s12, 1037, 116) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 116) in
  let s18 = w(s17, 1042, 114) in
  let s19 = w(s18, 1043, 117) in
  let s20 = w(s19, 1044, 101) in
  w(s20, 1045, 10);
fn run_tc_30(s:ints) -> ints =
  let s1 = validate_buf(load_tc_30(s), 22) in
  let got = r(s1, 10) in
  let ok = (got == 5) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 94, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_31(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 45) in
  let s6 = w(s5, 1030, 102) in
  let s7 = w(s6, 1031, 111) in
  let s8 = w(s7, 1032, 111) in
  let s9 = w(s8, 1033, 47) in
  let s10 = w(s9, 1034, 98) in
  let s11 = w(s10, 1035, 97) in
  let s12 = w(s11, 1036, 114) in
  let s13 = w(s12, 1037, 93) in
  let s14 = w(s13, 1038, 10) in
  let s15 = w(s14, 1039, 115) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 99) in
  let s20 = w(s19, 1044, 116) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 116) in
  let s25 = w(s24, 1049, 114) in
  let s26 = w(s25, 1050, 117) in
  let s27 = w(s26, 1051, 101) in
  w(s27, 1052, 10);
fn run_tc_31(s:ints) -> ints =
  let s1 = validate_buf(load_tc_31(s), 29) in
  let got = r(s1, 10) in
  let ok = (got == 5) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 95, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_32(s:ints) -> ints =
  let s0 = w(s, 1024, 115) in
  let s1 = w(s0, 1025, 116) in
  let s2 = w(s1, 1026, 114) in
  let s3 = w(s2, 1027, 105) in
  let s4 = w(s3, 1028, 99) in
  let s5 = w(s4, 1029, 116) in
  let s6 = w(s5, 1030, 32) in
  let s7 = w(s6, 1031, 61) in
  let s8 = w(s7, 1032, 32) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 114) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 101) in
  let s13 = w(s12, 1037, 10) in
  let s14 = w(s13, 1038, 91) in
  let s15 = w(s14, 1039, 109) in
  let s16 = w(s15, 1040, 121) in
  let s17 = w(s16, 1041, 112) in
  let s18 = w(s17, 1042, 121) in
  let s19 = w(s18, 1043, 93) in
  w(s19, 1044, 10);
fn run_tc_32(s:ints) -> ints =
  let s1 = validate_buf(load_tc_32(s), 21) in
  let got = r(s1, 10) in
  let ok = (got == 6) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 96, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_33(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 117) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 10) in
  let s21 = w(s20, 1045, 91) in
  let s22 = w(s21, 1046, 109) in
  let s23 = w(s22, 1047, 121) in
  let s24 = w(s23, 1048, 112) in
  let s25 = w(s24, 1049, 121) in
  let s26 = w(s25, 1050, 93) in
  let s27 = w(s26, 1051, 10) in
  let s28 = w(s27, 1052, 115) in
  let s29 = w(s28, 1053, 104) in
  let s30 = w(s29, 1054, 111) in
  let s31 = w(s30, 1055, 119) in
  let s32 = w(s31, 1056, 95) in
  let s33 = w(s32, 1057, 101) in
  let s34 = w(s33, 1058, 114) in
  let s35 = w(s34, 1059, 114) in
  let s36 = w(s35, 1060, 111) in
  let s37 = w(s36, 1061, 114) in
  let s38 = w(s37, 1062, 95) in
  let s39 = w(s38, 1063, 99) in
  let s40 = w(s39, 1064, 111) in
  let s41 = w(s40, 1065, 100) in
  let s42 = w(s41, 1066, 101) in
  let s43 = w(s42, 1067, 115) in
  let s44 = w(s43, 1068, 32) in
  let s45 = w(s44, 1069, 61) in
  let s46 = w(s45, 1070, 32) in
  let s47 = w(s46, 1071, 116) in
  let s48 = w(s47, 1072, 114) in
  let s49 = w(s48, 1073, 117) in
  let s50 = w(s49, 1074, 101) in
  w(s50, 1075, 10);
fn run_tc_33(s:ints) -> ints =
  let s1 = validate_buf(load_tc_33(s), 52) in
  let got = r(s1, 10) in
  let ok = (got == 7) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 97, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_34(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 91) in
  let s8 = w(s7, 1032, 109) in
  let s9 = w(s8, 1033, 121) in
  let s10 = w(s9, 1034, 112) in
  let s11 = w(s10, 1035, 121) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 102) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 111) in
  let s16 = w(s15, 1040, 93) in
  let s17 = w(s16, 1041, 10) in
  let s18 = w(s17, 1042, 115) in
  let s19 = w(s18, 1043, 116) in
  let s20 = w(s19, 1044, 114) in
  let s21 = w(s20, 1045, 105) in
  let s22 = w(s21, 1046, 99) in
  let s23 = w(s22, 1047, 116) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 61) in
  let s26 = w(s25, 1050, 32) in
  let s27 = w(s26, 1051, 116) in
  let s28 = w(s27, 1052, 114) in
  let s29 = w(s28, 1053, 117) in
  let s30 = w(s29, 1054, 101) in
  let s31 = w(s30, 1055, 10) in
  let s32 = w(s31, 1056, 91) in
  let s33 = w(s32, 1057, 109) in
  let s34 = w(s33, 1058, 121) in
  let s35 = w(s34, 1059, 112) in
  let s36 = w(s35, 1060, 121) in
  let s37 = w(s36, 1061, 45) in
  let s38 = w(s37, 1062, 102) in
  let s39 = w(s38, 1063, 111) in
  let s40 = w(s39, 1064, 111) in
  let s41 = w(s40, 1065, 93) in
  let s42 = w(s41, 1066, 10) in
  let s43 = w(s42, 1067, 115) in
  let s44 = w(s43, 1068, 116) in
  let s45 = w(s44, 1069, 114) in
  let s46 = w(s45, 1070, 105) in
  let s47 = w(s46, 1071, 99) in
  let s48 = w(s47, 1072, 116) in
  let s49 = w(s48, 1073, 32) in
  let s50 = w(s49, 1074, 61) in
  let s51 = w(s50, 1075, 32) in
  let s52 = w(s51, 1076, 102) in
  let s53 = w(s52, 1077, 97) in
  let s54 = w(s53, 1078, 108) in
  let s55 = w(s54, 1079, 115) in
  let s56 = w(s55, 1080, 101) in
  w(s56, 1081, 10);
fn run_tc_34(s:ints) -> ints =
  let s1 = validate_buf(load_tc_34(s), 58) in
  let got = r(s1, 10) in
  let ok = (got == 7) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 98, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_35(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 114) in
  let s16 = w(s15, 1040, 117) in
  let s17 = w(s16, 1041, 101) in
  w(s17, 1042, 10);
fn run_tc_35(s:ints) -> ints =
  let s1 = validate_buf(load_tc_35(s), 19) in
  let got = r(s1, 10) in
  let ok = (got == 8) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 99, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_36(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  w(s12, 1037, 10);
fn run_tc_36(s:ints) -> ints =
  let s1 = validate_buf(load_tc_36(s), 14) in
  let got = r(s1, 10) in
  let ok = (got == 8) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 100, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_37(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 109) in
  let s8 = w(s7, 1032, 97) in
  let s9 = w(s8, 1033, 120) in
  let s10 = w(s9, 1034, 95) in
  let s11 = w(s10, 1035, 108) in
  let s12 = w(s11, 1036, 105) in
  let s13 = w(s12, 1037, 110) in
  let s14 = w(s13, 1038, 101) in
  let s15 = w(s14, 1039, 95) in
  let s16 = w(s15, 1040, 108) in
  let s17 = w(s16, 1041, 101) in
  let s18 = w(s17, 1042, 110) in
  let s19 = w(s18, 1043, 103) in
  let s20 = w(s19, 1044, 116) in
  let s21 = w(s20, 1045, 104) in
  let s22 = w(s21, 1046, 32) in
  let s23 = w(s22, 1047, 61) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 56) in
  let s26 = w(s25, 1050, 56) in
  w(s26, 1051, 10);
fn run_tc_37(s:ints) -> ints =
  let s1 = validate_buf(load_tc_37(s), 28) in
  let got = r(s1, 10) in
  let ok = (got == 9) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 101, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_38(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 115) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  let s16 = w(s15, 1040, 32) in
  let s17 = w(s16, 1041, 116) in
  let s18 = w(s17, 1042, 114) in
  let s19 = w(s18, 1043, 117) in
  let s20 = w(s19, 1044, 101) in
  w(s20, 1045, 10);
fn run_tc_38(s:ints) -> ints =
  let s1 = validate_buf(load_tc_38(s), 22) in
  let got = r(s1, 10) in
  let ok = (got == 9) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 102, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_39(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 116) in
  let s17 = w(s16, 1041, 114) in
  let s18 = w(s17, 1042, 117) in
  let s19 = w(s18, 1043, 101) in
  let s20 = w(s19, 1044, 10) in
  let s21 = w(s20, 1045, 115) in
  let s22 = w(s21, 1046, 116) in
  let s23 = w(s22, 1047, 114) in
  let s24 = w(s23, 1048, 105) in
  let s25 = w(s24, 1049, 99) in
  let s26 = w(s25, 1050, 116) in
  let s27 = w(s26, 1051, 32) in
  let s28 = w(s27, 1052, 61) in
  let s29 = w(s28, 1053, 32) in
  let s30 = w(s29, 1054, 102) in
  let s31 = w(s30, 1055, 97) in
  let s32 = w(s31, 1056, 108) in
  let s33 = w(s32, 1057, 115) in
  let s34 = w(s33, 1058, 101) in
  w(s34, 1059, 10);
fn run_tc_39(s:ints) -> ints =
  let s1 = validate_buf(load_tc_39(s), 36) in
  let got = r(s1, 10) in
  let ok = (got == 10) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 103, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_40(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 91) in
  let s8 = w(s7, 1032, 109) in
  let s9 = w(s8, 1033, 121) in
  let s10 = w(s9, 1034, 112) in
  let s11 = w(s10, 1035, 121) in
  let s12 = w(s11, 1036, 45) in
  let s13 = w(s12, 1037, 102) in
  let s14 = w(s13, 1038, 111) in
  let s15 = w(s14, 1039, 111) in
  let s16 = w(s15, 1040, 93) in
  let s17 = w(s16, 1041, 10) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 103) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 111) in
  let s22 = w(s21, 1046, 114) in
  let s23 = w(s22, 1047, 101) in
  let s24 = w(s23, 1048, 95) in
  let s25 = w(s24, 1049, 109) in
  let s26 = w(s25, 1050, 105) in
  let s27 = w(s26, 1051, 115) in
  let s28 = w(s27, 1052, 115) in
  let s29 = w(s28, 1053, 105) in
  let s30 = w(s29, 1054, 110) in
  let s31 = w(s30, 1055, 103) in
  let s32 = w(s31, 1056, 95) in
  let s33 = w(s32, 1057, 105) in
  let s34 = w(s33, 1058, 109) in
  let s35 = w(s34, 1059, 112) in
  let s36 = w(s35, 1060, 111) in
  let s37 = w(s36, 1061, 114) in
  let s38 = w(s37, 1062, 116) in
  let s39 = w(s38, 1063, 115) in
  let s40 = w(s39, 1064, 32) in
  let s41 = w(s40, 1065, 61) in
  let s42 = w(s41, 1066, 32) in
  let s43 = w(s42, 1067, 116) in
  let s44 = w(s43, 1068, 114) in
  let s45 = w(s44, 1069, 117) in
  let s46 = w(s45, 1070, 101) in
  let s47 = w(s46, 1071, 10) in
  let s48 = w(s47, 1072, 105) in
  let s49 = w(s48, 1073, 103) in
  let s50 = w(s49, 1074, 110) in
  let s51 = w(s50, 1075, 111) in
  let s52 = w(s51, 1076, 114) in
  let s53 = w(s52, 1077, 101) in
  let s54 = w(s53, 1078, 95) in
  let s55 = w(s54, 1079, 109) in
  let s56 = w(s55, 1080, 105) in
  let s57 = w(s56, 1081, 115) in
  let s58 = w(s57, 1082, 115) in
  let s59 = w(s58, 1083, 105) in
  let s60 = w(s59, 1084, 110) in
  let s61 = w(s60, 1085, 103) in
  let s62 = w(s61, 1086, 95) in
  let s63 = w(s62, 1087, 105) in
  let s64 = w(s63, 1088, 109) in
  let s65 = w(s64, 1089, 112) in
  let s66 = w(s65, 1090, 111) in
  let s67 = w(s66, 1091, 114) in
  let s68 = w(s67, 1092, 116) in
  let s69 = w(s68, 1093, 115) in
  let s70 = w(s69, 1094, 32) in
  let s71 = w(s70, 1095, 61) in
  let s72 = w(s71, 1096, 32) in
  let s73 = w(s72, 1097, 102) in
  let s74 = w(s73, 1098, 97) in
  let s75 = w(s74, 1099, 108) in
  let s76 = w(s75, 1100, 115) in
  let s77 = w(s76, 1101, 101) in
  w(s77, 1102, 10);
fn run_tc_40(s:ints) -> ints =
  let s1 = validate_buf(load_tc_40(s), 79) in
  let got = r(s1, 10) in
  let ok = (got == 10) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 104, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_41(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 115) in
  let s8 = w(s7, 1032, 116) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 105) in
  let s11 = w(s10, 1035, 99) in
  let s12 = w(s11, 1036, 116) in
  let s13 = w(s12, 1037, 32) in
  let s14 = w(s13, 1038, 61) in
  let s15 = w(s14, 1039, 32) in
  let s16 = w(s15, 1040, 121) in
  let s17 = w(s16, 1041, 101) in
  let s18 = w(s17, 1042, 115) in
  w(s18, 1043, 10);
fn run_tc_41(s:ints) -> ints =
  let s1 = validate_buf(load_tc_41(s), 20) in
  let got = r(s1, 10) in
  let ok = (got == 11) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 105, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_42(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 119) in
  let s8 = w(s7, 1032, 97) in
  let s9 = w(s8, 1033, 114) in
  let s10 = w(s9, 1034, 110) in
  let s11 = w(s10, 1035, 95) in
  let s12 = w(s11, 1036, 114) in
  let s13 = w(s12, 1037, 101) in
  let s14 = w(s13, 1038, 116) in
  let s15 = w(s14, 1039, 117) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 110) in
  let s18 = w(s17, 1042, 95) in
  let s19 = w(s18, 1043, 97) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 121) in
  let s22 = w(s21, 1046, 32) in
  let s23 = w(s22, 1047, 61) in
  let s24 = w(s23, 1048, 32) in
  let s25 = w(s24, 1049, 50) in
  w(s25, 1050, 10);
fn run_tc_42(s:ints) -> ints =
  let s1 = validate_buf(load_tc_42(s), 27) in
  let got = r(s1, 10) in
  let ok = (got == 11) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 106, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_43(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 104) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 118) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 52) in
  let s25 = w(s24, 1049, 46) in
  let s26 = w(s25, 1050, 48) in
  w(s26, 1051, 10);
fn run_tc_43(s:ints) -> ints =
  let s1 = validate_buf(load_tc_43(s), 28) in
  let got = r(s1, 10) in
  let ok = (got == 12) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 107, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_44(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 112) in
  let s8 = w(s7, 1032, 121) in
  let s9 = w(s8, 1033, 116) in
  let s10 = w(s9, 1034, 104) in
  let s11 = w(s10, 1035, 111) in
  let s12 = w(s11, 1036, 110) in
  let s13 = w(s12, 1037, 95) in
  let s14 = w(s13, 1038, 118) in
  let s15 = w(s14, 1039, 101) in
  let s16 = w(s15, 1040, 114) in
  let s17 = w(s16, 1041, 115) in
  let s18 = w(s17, 1042, 105) in
  let s19 = w(s18, 1043, 111) in
  let s20 = w(s19, 1044, 110) in
  let s21 = w(s20, 1045, 32) in
  let s22 = w(s21, 1046, 61) in
  let s23 = w(s22, 1047, 32) in
  let s24 = w(s23, 1048, 51) in
  let s25 = w(s24, 1049, 49) in
  let s26 = w(s25, 1050, 49) in
  w(s26, 1051, 10);
fn run_tc_44(s:ints) -> ints =
  let s1 = validate_buf(load_tc_44(s), 28) in
  let got = r(s1, 10) in
  let ok = (got == 12) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 108, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn load_tc_45(s:ints) -> ints =
  let s0 = w(s, 1024, 91) in
  let s1 = w(s0, 1025, 109) in
  let s2 = w(s1, 1026, 121) in
  let s3 = w(s2, 1027, 112) in
  let s4 = w(s3, 1028, 121) in
  let s5 = w(s4, 1029, 93) in
  let s6 = w(s5, 1030, 10) in
  let s7 = w(s6, 1031, 101) in
  let s8 = w(s7, 1032, 120) in
  let s9 = w(s8, 1033, 99) in
  let s10 = w(s9, 1034, 108) in
  let s11 = w(s10, 1035, 117) in
  let s12 = w(s11, 1036, 100) in
  let s13 = w(s12, 1037, 101) in
  let s14 = w(s13, 1038, 32) in
  let s15 = w(s14, 1039, 61) in
  w(s15, 1040, 10);
fn run_tc_45(s:ints) -> ints =
  let s1 = validate_buf(load_tc_45(s), 17) in
  let got = r(s1, 10) in
  let ok = (got == 13) ? 1 : 0 in
  let p0 = r(s1, 4) in
  let f0 = r(s1, 2) in
  let s2 = w(s1, 109, got) in
  let s3 = w(s2, 4, p0 + ok) in
  w(s3, 2, f0 + (1 - ok));

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1297707097) in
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
