fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_if(s:ints, cond:int, i:int, v:int) -> ints = (cond != 0) ? wr(s, i, v) : s;
fn pow2(k:int) -> int = ((k == 0) ? 1 : ((k == 1) ? 2 : ((k == 2) ? 4 : ((k == 3) ? 8 : ((k == 4) ? 16 : ((k == 5) ? 32 : ((k == 6) ? 64 : ((k == 7) ? 128 : ((k == 8) ? 256 : ((k == 9) ? 512 : ((k == 10) ? 1024 : ((k == 11) ? 2048 : ((k == 12) ? 4096 : ((k == 13) ? 8192 : ((k == 14) ? 16384 : 32768)))))))))))))));
fn bit_test(mask:int, k:int) -> int = (mask / pow2(k)) % 2;
fn bit_set(mask:int, k:int) -> int = (bit_test(mask, k) == 1) ? mask : (mask + pow2(k));
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_ctrl(b:int) -> int = ((b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn is_key_char(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 65 && b <= 90) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn is_sec_char(b:int) -> int = ((b >= 97 && b <= 122) || (b >= 65 && b <= 90) || (b >= 48 && b <= 57) || b == 95 || b == 45 || b == 46) ? 1 : 0;
fn rh1(h:int, b:int) -> int = (h * 131 + b) % 1000003;
fn rh2(h:int, b:int) -> int = (h * 257 + b) % 1000003;
fn sec_id(tl:int, h1:int, h2:int) -> int = ((tl == 3 && h1 == 708377 && h2 == 228790) ? 1 : ((tl == 6 && h1 == 612319 && h2 == 474552) ? 2 : ((tl == 4 && h1 == 299083 && h2 == 987238) ? 3 : ((tl == 3 && h1 == 810293 && h2 == 623026) ? 4 : ((tl == 4 && h1 == 778356 && h2 == 870789) ? 5 : ((tl == 5 && h1 == 578174 && h2 == 323044) ? 6 : 0))))));
fn key_id(tl:int, h1:int, h2:int) -> int = ((tl == 6 && h1 == 266530 && h2 == 644278) ? 1 : ((tl == 4 && h1 == 915032 && h2 == 345669) ? 2 : ((tl == 7 && h1 == 553230 && h2 == 80975) ? 3 : ((tl == 6 && h1 == 376798 && h2 == 257943) ? 4 : ((tl == 8 && h1 == 755528 && h2 == 47661) ? 5 : ((tl == 11 && h1 == 216680 && h2 == 657700) ? 6 : ((tl == 9 && h1 == 914958 && h2 == 354657) ? 7 : ((tl == 10 && h1 == 566175 && h2 == 983857) ? 8 : ((tl == 12 && h1 == 317536 && h2 == 366040) ? 9 : ((tl == 12 && h1 == 804278 && h2 == 19305) ? 10 : ((tl == 13 && h1 == 706454 && h2 == 868419) ? 11 : ((tl == 9 && h1 == 769767 && h2 == 805382) ? 12 : ((tl == 6 && h1 == 485071 && h2 == 167750) ? 13 : 0)))))))))))));
fn is_bool_val(vl:int, vh1:int, vh2:int) -> int = ((vl == 4 && vh1 == 242813 && vh2 == 551693) || (vl == 5 && vh1 == 451938 && vh2 == 224330) || (vl == 3 && vh1 == 826413 && vh2 == 687026) || (vl == 2 && vh1 == 134648 && vh2 == 887018) || (vl == 1 && vh1 == 966 && vh2 == 3390) || (vl == 1 && vh1 == 965 && vh2 == 3389)) ? 1 : 0;
fn is_conc_val(vl:int, vh1:int, vh2:int) -> int = ((vl == 6 && vh1 == 179572 && vh2 == 189908) || (vl == 15 && vh1 == 329592 && vh2 == 802918) || (vl == 8 && vh1 == 620832 && vh2 == 387200) || (vl == 8 && vh1 == 93214 && vh2 == 362240) || (vl == 6 && vh1 == 815650 && vh2 == 834663)) ? 1 : 0;
fn check_val(kid:int, vl:int, vh1:int, vh2:int, vnum:int, vok:int, multi:int) -> int =
  (vl == 0) ? 10 :
  ((kid == 4 || kid == 5 || kid == 9 || kid == 10) ? (((multi == 0 && is_bool_val(vl, vh1, vh2) == 1) ? 0 : 11)) :
  ((kid == 6) ? (((multi == 0 && is_conc_val(vl, vh1, vh2) == 1) ? 0 : 11)) :
  ((kid == 8) ? (((multi == 0 && vok == 1 && vnum >= 0 && vnum <= 100) ? 0 : 11)) : 0)));

fn set_err_if(s:ints, go:int, e:int) -> ints =
  let cur = rd(s, 100) in
  set_if(s, (go != 0 && cur == 0) ? 1 : 0, 100, e);

fn reset_line(s:ints, go:int) -> ints =
  let s1 = set_if(s, go, 103, 0) in
  let s2 = set_if(s1, go, 104, 7) in
  let s3 = set_if(s2, go, 105, 13) in
  let s4 = set_if(s3, go, 106, 0) in
  let s5 = set_if(s4, go, 107, 0) in
  let s6 = set_if(s5, go, 108, 0) in
  let s7 = set_if(s6, go, 109, 0) in
  let s8 = set_if(s7, go, 110, 1) in
  let s9 = set_if(s8, go, 111, 7) in
  let s10 = set_if(s9, go, 112, 13) in
  let s11 = set_if(s10, go, 113, 0) in
  let s12 = set_if(s11, go, 115, 0) in
  set_if(s12, go, 116, 0);

fn fin_sec(s:ints, go:int) -> ints =
  let smask = rd(s, 101) in
  let tl = rd(s, 106) in
  let h1 = rd(s, 104) in
  let h2 = rd(s, 105) in
  let sid = sec_id(tl, h1, h2) in
  let bad = (go != 0 && sid == 0) ? 1 : 0 in
  let dup = (go != 0 && sid > 0 && bit_test(smask, sid) == 1) ? 1 : 0 in
  let ok = (go != 0 && sid > 0 && bit_test(smask, sid) == 0) ? 1 : 0 in
  let s1 = set_err_if(s, bad, 3) in
  let s2 = set_err_if(s1, dup, 4) in
  let nsm = bit_set(smask, sid) in
  let s3 = set_if(s2, ok, 101, nsm) in
  let s4 = set_if(s3, ok, 117, sid) in
  set_if(s4, ok, 102, 0);

fn fin_kv(s:ints, go:int) -> ints =
  let kid = rd(s, 107) in
  let vl = rd(s, 108) in
  let vh1 = rd(s, 111) in
  let vh2 = rd(s, 112) in
  let vnum = rd(s, 109) in
  let vok = rd(s, 110) in
  let multi = rd(s, 116) in
  let ve = check_val(kid, vl, vh1, vh2, vnum, vok, multi) in
  set_err_if(s, (go != 0 && ve != 0) ? 1 : 0, ve);

fn fin_line(s:ints, go:int) -> ints =
  let mode = rd(s, 103) in
  let s1 = fin_sec(s, (go != 0 && mode == 3) ? 1 : 0) in
  let s2 = set_err_if(s1, (go != 0 && mode == 2) ? 1 : 0, 3) in
  let s3 = set_err_if(s2, (go != 0 && (mode == 4 || mode == 5)) ? 1 : 0, 6) in
  let s4 = set_err_if(s3, (go != 0 && mode == 6) ? 1 : 0, 10) in
  let s5 = fin_kv(s4, (go != 0 && mode == 7) ? 1 : 0) in
  reset_line(s5, go);

fn finish_key_eq(s:ints, go:int) -> ints =
  let cur_sec = rd(s, 117) in
  let tl = rd(s, 106) in
  let h1 = rd(s, 104) in
  let h2 = rd(s, 105) in
  let mask = rd(s, 102) in
  let kid = key_id(tl, h1, h2) in
  let no_sec = (go != 0 && cur_sec == 0) ? 1 : 0 in
  let emp_k = (go != 0 && cur_sec > 0 && tl == 0) ? 1 : 0 in
  let unk_k = (go != 0 && cur_sec > 0 && tl > 0 && kid == 0) ? 1 : 0 in
  let dup_k = (go != 0 && cur_sec > 0 && kid > 0 && bit_test(mask, kid) == 1) ? 1 : 0 in
  let ok = (go != 0 && cur_sec > 0 && kid > 0 && bit_test(mask, kid) == 0) ? 1 : 0 in
  let s1 = set_err_if(s, no_sec, 5) in
  let s2 = set_err_if(s1, emp_k, 7) in
  let s3 = set_err_if(s2, unk_k, 8) in
  let s4 = set_err_if(s3, dup_k, 9) in
  let nm = bit_set(mask, kid) in
  let s5 = set_if(s4, ok, 102, nm) in
  let s6 = set_if(s5, ok, 107, kid) in
  let s7 = set_if(s6, ok, 103, 6) in
  let s8 = set_if(s7, ok, 108, 0) in
  let s9 = set_if(s8, ok, 109, 0) in
  let s10 = set_if(s9, ok, 110, 1) in
  let s11 = set_if(s10, ok, 111, 7) in
  let s12 = set_if(s11, ok, 112, 13) in
  let s13 = set_if(s12, ok, 113, 0) in
  set_if(s13, ok, 116, 0);

fn handle_val_byte(s:ints, b:int, go:int) -> ints =
  let ws = is_ws(b) in
  let do_ws = (go != 0 && ws == 1) ? 1 : 0 in
  let do_ch = (go != 0 && ws == 0) ? 1 : 0 in
  let vl = rd(s, 108) in
  let vh1 = rd(s, 111) in
  let vh2 = rd(s, 112) in
  let vnum = rd(s, 109) in
  let vok = rd(s, 110) in
  let has_ws = rd(s, 113) in
  let multi = rd(s, 116) in
  let nm = (has_ws == 1) ? 1 : multi in
  let nh1 = (nm == 0) ? rh1(vh1, b) : vh1 in
  let nh2 = (nm == 0) ? rh2(vh2, b) : vh2 in
  let nok = (nm == 0 && vok == 1 && is_digit(b) == 1) ? 1 : 0 in
  let nnum = (nok == 1 && vnum < 10000) ? (vnum * 10 + (b - 48)) : vnum in
  let s1 = set_if(s, do_ws, 113, 1) in
  let s2 = set_if(s1, do_ch, 108, vl + 1) in
  let s3 = set_if(s2, do_ch, 111, nh1) in
  let s4 = set_if(s3, do_ch, 112, nh2) in
  let s5 = set_if(s4, do_ch, 109, nnum) in
  let s6 = set_if(s5, do_ch, 110, nok) in
  let s7 = set_if(s6, do_ch, 116, nm) in
  set_if(s7, do_ch, 113, 0);

fn step_mode0(s:ints, b:int, go:int) -> ints =
  let ws = is_ws(b) in
  let is_cmt = (go != 0 && (b == 35 || b == 59)) ? 1 : 0 in
  let is_ob = (go != 0 && b == 91) ? 1 : 0 in
  let is_eq = (go != 0 && b == 61) ? 1 : 0 in
  let is_kc = (go != 0 && is_key_char(b) == 1) ? 1 : 0 in
  let is_bad = (go != 0 && ws == 0 && is_cmt == 0 && is_ob == 0 && is_eq == 0 && is_kc == 0) ? 1 : 0 in
  let s1 = set_if(s, is_cmt, 103, 1) in
  let s2 = set_if(s1, is_ob, 103, 2) in
  let s3 = set_if(s2, is_ob, 104, 7) in
  let s4 = set_if(s3, is_ob, 105, 13) in
  let s5 = set_if(s4, is_ob, 106, 0) in
  let s6 = set_err_if(s5, is_eq, 7) in
  let nh1 = rh1(7, b) in
  let nh2 = rh2(13, b) in
  let s7 = set_if(s6, is_kc, 103, 4) in
  let s8 = set_if(s7, is_kc, 104, nh1) in
  let s9 = set_if(s8, is_kc, 105, nh2) in
  let s10 = set_if(s9, is_kc, 106, 1) in
  set_err_if(s10, is_bad, 6);

fn step_mode2(s:ints, b:int, go:int) -> ints =
  let is_cb = (go != 0 && b == 93) ? 1 : 0 in
  let is_sc = (go != 0 && is_sec_char(b) == 1) ? 1 : 0 in
  let is_bad = (go != 0 && is_cb == 0 && is_sc == 0) ? 1 : 0 in
  let h1 = rd(s, 104) in
  let h2 = rd(s, 105) in
  let tl = rd(s, 106) in
  let nh1 = rh1(h1, b) in
  let nh2 = rh2(h2, b) in
  let s1 = set_if(s, is_cb, 103, 3) in
  let s2 = set_if(s1, is_sc, 104, nh1) in
  let s3 = set_if(s2, is_sc, 105, nh2) in
  let s4 = set_if(s3, is_sc, 106, tl + 1) in
  set_err_if(s4, is_bad, 3);

fn step_mode3(s:ints, b:int, go:int) -> ints =
  set_err_if(s, (go != 0 && is_ws(b) == 0) ? 1 : 0, 3);

fn step_mode4(s:ints, b:int, go:int) -> ints =
  let is_eq = (go != 0 && b == 61) ? 1 : 0 in
  let ws = (go != 0 && is_ws(b) == 1) ? 1 : 0 in
  let is_kc = (go != 0 && is_key_char(b) == 1) ? 1 : 0 in
  let is_bad = (go != 0 && is_eq == 0 && ws == 0 && is_kc == 0) ? 1 : 0 in
  let h1 = rd(s, 104) in
  let h2 = rd(s, 105) in
  let tl = rd(s, 106) in
  let nh1 = rh1(h1, b) in
  let nh2 = rh2(h2, b) in
  let s1 = finish_key_eq(s, is_eq) in
  let s2 = set_if(s1, ws, 103, 5) in
  let s3 = set_if(s2, is_kc, 104, nh1) in
  let s4 = set_if(s3, is_kc, 105, nh2) in
  let s5 = set_if(s4, is_kc, 106, tl + 1) in
  set_err_if(s5, is_bad, 6);

fn step_mode5(s:ints, b:int, go:int) -> ints =
  let is_eq = (go != 0 && b == 61) ? 1 : 0 in
  let is_bad = (go != 0 && is_ws(b) == 0 && b != 61) ? 1 : 0 in
  let s1 = finish_key_eq(s, is_eq) in
  set_err_if(s1, is_bad, 6);

fn step_mode6(s:ints, b:int, go:int) -> ints =
  let do_ch = (go != 0 && is_ws(b) == 0) ? 1 : 0 in
  let s1 = set_if(s, do_ch, 103, 7) in
  handle_val_byte(s1, b, do_ch);

fn step_content(s:ints, b:int, go:int) -> ints =
  let ll = rd(s, 115) in
  let too_long = (go != 0 && ll >= 256) ? 1 : 0 in
  let ok = (go != 0 && ll < 256) ? 1 : 0 in
  let mode = rd(s, 103) in
  let s0 = set_err_if(s, too_long, 13) in
  let s1 = set_if(s0, ok, 115, ll + 1) in
  let s2 = step_mode0(s1, b, (ok != 0 && mode == 0) ? 1 : 0) in
  let s3 = step_mode2(s2, b, (ok != 0 && mode == 2) ? 1 : 0) in
  let s4 = step_mode3(s3, b, (ok != 0 && mode == 3) ? 1 : 0) in
  let s5 = step_mode4(s4, b, (ok != 0 && mode == 4) ? 1 : 0) in
  let s6 = step_mode5(s5, b, (ok != 0 && mode == 5) ? 1 : 0) in
  let s7 = step_mode6(s6, b, (ok != 0 && mode == 6) ? 1 : 0) in
  handle_val_byte(s7, b, (ok != 0 && mode == 7) ? 1 : 0);

fn step_byte(s:ints, i:int) -> ints =
  let blen = rd(s, 119) in
  let err = rd(s, 100) in
  let go = (i < blen && err == 0) ? 1 : 0 in
  let b = (i < blen) ? rd(s, 200 + i) : 0 in
  let pcr = rd(s, 114) in
  let cr_lf = (go != 0 && pcr == 1 && b == 10) ? 1 : 0 in
  let cr_bad = (go != 0 && pcr == 1 && b != 10) ? 1 : 0 in
  let ctrl = (go != 0 && pcr == 0 && is_ctrl(b) == 1) ? 1 : 0 in
  let is_cr = (go != 0 && pcr == 0 && ctrl == 0 && b == 13) ? 1 : 0 in
  let is_lf = (go != 0 && pcr == 0 && ctrl == 0 && b == 10) ? 1 : 0 in
  let norm = (go != 0 && pcr == 0 && ctrl == 0 && b != 13 && b != 10) ? 1 : 0 in
  let s1 = set_if(s, cr_lf, 114, 0) in
  let s2 = fin_line(s1, cr_lf) in
  let s3 = set_if(s2, cr_bad, 114, 0) in
  let s4 = set_err_if(s3, cr_bad, 2) in
  let s5 = set_err_if(s4, ctrl, 1) in
  let s6 = set_if(s5, is_cr, 114, 1) in
  let s7 = fin_line(s6, is_lf) in
  step_content(s7, b, norm);

fn finalize_buf(s:ints) -> ints =
  let err = rd(s, 100) in
  let pcr = rd(s, 114) in
  let cr_bad = (err == 0 && pcr == 1) ? 1 : 0 in
  let s1 = set_err_if(s, cr_bad, 2) in
  let e1 = rd(s1, 100) in
  let s2 = fin_line(s1, (e1 == 0) ? 1 : 0) in
  let e2 = rd(s2, 100) in
  let smask = rd(s2, 101) in
  set_err_if(s2, (e2 == 0 && smask == 0) ? 1 : 0, 12);

fn init_parser(s:ints, blen:int) -> ints =
  let s1 = wr(s, 100, 0) in
  let s2 = wr(s1, 101, 0) in
  let s3 = wr(s2, 102, 0) in
  let s4 = wr(s3, 103, 0) in
  let s5 = wr(s4, 104, 7) in
  let s6 = wr(s5, 105, 13) in
  let s7 = wr(s6, 106, 0) in
  let s8 = wr(s7, 107, 0) in
  let s9 = wr(s8, 108, 0) in
  let s10 = wr(s9, 109, 0) in
  let s11 = wr(s10, 110, 1) in
  let s12 = wr(s11, 111, 7) in
  let s13 = wr(s12, 112, 13) in
  let s14 = wr(s13, 113, 0) in
  let s15 = wr(s14, 114, 0) in
  let s16 = wr(s15, 115, 0) in
  let s17 = wr(s16, 116, 0) in
  let s18 = wr(s17, 117, 0) in
  wr(s18, 119, blen);

fn record_tc(s:ints, tid:int, exp:int) -> ints =
  let got = rd(s, 100) in
  let passed = rd(s, 4) in
  let np = (got == exp) ? (passed + 1) : passed in
  let s1 = wr(s, 4, np) in
  let s2 = wr(s1, 8 + tid, got) in
  wr(s2, 8 + 46 + tid, exp);

fn run_tc_0(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 115) in
  let b16 = wr(b15, 216, 114) in
  let b17 = wr(b16, 217, 99) in
  let b18 = wr(b17, 218, 10) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 0, 0);

fn run_tc_1(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let s_init = init_parser(b5, 6) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 1, 0);

fn run_tc_2(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 13) in
  let b6 = wr(b5, 206, 10) in
  let b7 = wr(b6, 207, 98) in
  let b8 = wr(b7, 208, 114) in
  let b9 = wr(b8, 209, 97) in
  let b10 = wr(b9, 210, 110) in
  let b11 = wr(b10, 211, 99) in
  let b12 = wr(b11, 212, 104) in
  let b13 = wr(b12, 213, 32) in
  let b14 = wr(b13, 214, 61) in
  let b15 = wr(b14, 215, 32) in
  let b16 = wr(b15, 216, 116) in
  let b17 = wr(b16, 217, 114) in
  let b18 = wr(b17, 218, 117) in
  let b19 = wr(b18, 219, 101) in
  let b20 = wr(b19, 220, 13) in
  let b21 = wr(b20, 221, 10) in
  let b22 = wr(b21, 222, 91) in
  let b23 = wr(b22, 223, 114) in
  let b24 = wr(b23, 224, 101) in
  let b25 = wr(b24, 225, 112) in
  let b26 = wr(b25, 226, 111) in
  let b27 = wr(b26, 227, 114) in
  let b28 = wr(b27, 228, 116) in
  let b29 = wr(b28, 229, 93) in
  let b30 = wr(b29, 230, 13) in
  let b31 = wr(b30, 231, 10) in
  let b32 = wr(b31, 232, 102) in
  let b33 = wr(b32, 233, 97) in
  let b34 = wr(b33, 234, 105) in
  let b35 = wr(b34, 235, 108) in
  let b36 = wr(b35, 236, 95) in
  let b37 = wr(b36, 237, 117) in
  let b38 = wr(b37, 238, 110) in
  let b39 = wr(b38, 239, 100) in
  let b40 = wr(b39, 240, 101) in
  let b41 = wr(b40, 241, 114) in
  let b42 = wr(b41, 242, 32) in
  let b43 = wr(b42, 243, 61) in
  let b44 = wr(b43, 244, 32) in
  let b45 = wr(b44, 245, 56) in
  let b46 = wr(b45, 246, 48) in
  let b47 = wr(b46, 247, 13) in
  let b48 = wr(b47, 248, 10) in
  let s_init = init_parser(b48, 49) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 2, 0);

fn run_tc_3(s0:ints) -> ints =
  let b0 = wr(s0, 200, 35) in
  let b1 = wr(b0, 201, 32) in
  let b2 = wr(b1, 202, 104) in
  let b3 = wr(b2, 203, 100) in
  let b4 = wr(b3, 204, 114) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 59) in
  let b7 = wr(b6, 207, 32) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 111) in
  let b10 = wr(b9, 210, 116) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 10) in
  let b13 = wr(b12, 213, 91) in
  let b14 = wr(b13, 214, 114) in
  let b15 = wr(b14, 215, 117) in
  let b16 = wr(b15, 216, 110) in
  let b17 = wr(b16, 217, 93) in
  let b18 = wr(b17, 218, 10) in
  let b19 = wr(b18, 219, 35) in
  let b20 = wr(b19, 220, 32) in
  let b21 = wr(b20, 221, 111) in
  let b22 = wr(b21, 222, 112) in
  let b23 = wr(b22, 223, 116) in
  let b24 = wr(b23, 224, 10) in
  let b25 = wr(b24, 225, 115) in
  let b26 = wr(b25, 226, 111) in
  let b27 = wr(b26, 227, 117) in
  let b28 = wr(b27, 228, 114) in
  let b29 = wr(b28, 229, 99) in
  let b30 = wr(b29, 230, 101) in
  let b31 = wr(b30, 231, 32) in
  let b32 = wr(b31, 232, 61) in
  let b33 = wr(b32, 233, 32) in
  let b34 = wr(b33, 234, 112) in
  let b35 = wr(b34, 235, 107) in
  let b36 = wr(b35, 236, 103) in
  let b37 = wr(b36, 237, 10) in
  let s_init = init_parser(b37, 38) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 3, 0);

fn run_tc_4(s0:ints) -> ints =
  let b0 = wr(s0, 200, 32) in
  let b1 = wr(b0, 201, 32) in
  let b2 = wr(b1, 202, 35) in
  let b3 = wr(b2, 203, 32) in
  let b4 = wr(b3, 204, 108) in
  let b5 = wr(b4, 205, 101) in
  let b6 = wr(b5, 206, 97) in
  let b7 = wr(b6, 207, 100) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 9) in
  let b10 = wr(b9, 210, 59) in
  let b11 = wr(b10, 211, 32) in
  let b12 = wr(b11, 212, 116) in
  let b13 = wr(b12, 213, 97) in
  let b14 = wr(b13, 214, 98) in
  let b15 = wr(b14, 215, 10) in
  let b16 = wr(b15, 216, 10) in
  let b17 = wr(b16, 217, 91) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 117) in
  let b20 = wr(b19, 220, 110) in
  let b21 = wr(b20, 221, 93) in
  let b22 = wr(b21, 222, 10) in
  let b23 = wr(b22, 223, 32) in
  let b24 = wr(b23, 224, 32) in
  let b25 = wr(b24, 225, 115) in
  let b26 = wr(b25, 226, 111) in
  let b27 = wr(b26, 227, 117) in
  let b28 = wr(b27, 228, 114) in
  let b29 = wr(b28, 229, 99) in
  let b30 = wr(b29, 230, 101) in
  let b31 = wr(b30, 231, 32) in
  let b32 = wr(b31, 232, 61) in
  let b33 = wr(b32, 233, 32) in
  let b34 = wr(b33, 234, 97) in
  let b35 = wr(b34, 235, 112) in
  let b36 = wr(b35, 236, 112) in
  let b37 = wr(b36, 237, 10) in
  let s_init = init_parser(b37, 38) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 4, 0);

fn run_tc_5(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 98) in
  let b7 = wr(b6, 207, 114) in
  let b8 = wr(b7, 208, 97) in
  let b9 = wr(b8, 209, 110) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 104) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 116) in
  let b16 = wr(b15, 216, 114) in
  let b17 = wr(b16, 217, 117) in
  let b18 = wr(b17, 218, 101) in
  let b19 = wr(b18, 219, 10) in
  let b20 = wr(b19, 220, 91) in
  let b21 = wr(b20, 221, 114) in
  let b22 = wr(b21, 222, 101) in
  let b23 = wr(b22, 223, 112) in
  let b24 = wr(b23, 224, 111) in
  let b25 = wr(b24, 225, 114) in
  let b26 = wr(b25, 226, 116) in
  let b27 = wr(b26, 227, 93) in
  let b28 = wr(b27, 228, 10) in
  let b29 = wr(b28, 229, 102) in
  let b30 = wr(b29, 230, 97) in
  let b31 = wr(b30, 231, 105) in
  let b32 = wr(b31, 232, 108) in
  let b33 = wr(b32, 233, 95) in
  let b34 = wr(b33, 234, 117) in
  let b35 = wr(b34, 235, 110) in
  let b36 = wr(b35, 236, 100) in
  let b37 = wr(b36, 237, 101) in
  let b38 = wr(b37, 238, 114) in
  let b39 = wr(b38, 239, 32) in
  let b40 = wr(b39, 240, 61) in
  let b41 = wr(b40, 241, 32) in
  let b42 = wr(b41, 242, 57) in
  let b43 = wr(b42, 243, 48) in
  let b44 = wr(b43, 244, 10) in
  let b45 = wr(b44, 245, 91) in
  let b46 = wr(b45, 246, 104) in
  let b47 = wr(b46, 247, 116) in
  let b48 = wr(b47, 248, 109) in
  let b49 = wr(b48, 249, 108) in
  let b50 = wr(b49, 250, 93) in
  let b51 = wr(b50, 251, 10) in
  let b52 = wr(b51, 252, 100) in
  let b53 = wr(b52, 253, 105) in
  let b54 = wr(b53, 254, 114) in
  let b55 = wr(b54, 255, 101) in
  let b56 = wr(b55, 256, 99) in
  let b57 = wr(b56, 257, 116) in
  let b58 = wr(b57, 258, 111) in
  let b59 = wr(b58, 259, 114) in
  let b60 = wr(b59, 260, 121) in
  let b61 = wr(b60, 261, 32) in
  let b62 = wr(b61, 262, 61) in
  let b63 = wr(b62, 263, 32) in
  let b64 = wr(b63, 264, 99) in
  let b65 = wr(b64, 265, 111) in
  let b66 = wr(b65, 266, 118) in
  let b67 = wr(b66, 267, 95) in
  let b68 = wr(b67, 268, 104) in
  let b69 = wr(b68, 269, 116) in
  let b70 = wr(b69, 270, 109) in
  let b71 = wr(b70, 271, 108) in
  let b72 = wr(b71, 272, 10) in
  let b73 = wr(b72, 273, 91) in
  let b74 = wr(b73, 274, 120) in
  let b75 = wr(b74, 275, 109) in
  let b76 = wr(b75, 276, 108) in
  let b77 = wr(b76, 277, 93) in
  let b78 = wr(b77, 278, 10) in
  let b79 = wr(b78, 279, 111) in
  let b80 = wr(b79, 280, 117) in
  let b81 = wr(b80, 281, 116) in
  let b82 = wr(b81, 282, 112) in
  let b83 = wr(b82, 283, 117) in
  let b84 = wr(b83, 284, 116) in
  let b85 = wr(b84, 285, 32) in
  let b86 = wr(b85, 286, 61) in
  let b87 = wr(b86, 287, 32) in
  let b88 = wr(b87, 288, 99) in
  let b89 = wr(b88, 289, 111) in
  let b90 = wr(b89, 290, 118) in
  let b91 = wr(b90, 291, 46) in
  let b92 = wr(b91, 292, 120) in
  let b93 = wr(b92, 293, 109) in
  let b94 = wr(b93, 294, 108) in
  let b95 = wr(b94, 295, 10) in
  let b96 = wr(b95, 296, 91) in
  let b97 = wr(b96, 297, 106) in
  let b98 = wr(b97, 298, 115) in
  let b99 = wr(b98, 299, 111) in
  let b100 = wr(b99, 300, 110) in
  let b101 = wr(b100, 301, 93) in
  let b102 = wr(b101, 302, 10) in
  let b103 = wr(b102, 303, 111) in
  let b104 = wr(b103, 304, 117) in
  let b105 = wr(b104, 305, 116) in
  let b106 = wr(b105, 306, 112) in
  let b107 = wr(b106, 307, 117) in
  let b108 = wr(b107, 308, 116) in
  let b109 = wr(b108, 309, 32) in
  let b110 = wr(b109, 310, 61) in
  let b111 = wr(b110, 311, 32) in
  let b112 = wr(b111, 312, 99) in
  let b113 = wr(b112, 313, 111) in
  let b114 = wr(b113, 314, 118) in
  let b115 = wr(b114, 315, 46) in
  let b116 = wr(b115, 316, 106) in
  let b117 = wr(b116, 317, 115) in
  let b118 = wr(b117, 318, 111) in
  let b119 = wr(b118, 319, 110) in
  let b120 = wr(b119, 320, 10) in
  let b121 = wr(b120, 321, 91) in
  let b122 = wr(b121, 322, 112) in
  let b123 = wr(b122, 323, 97) in
  let b124 = wr(b123, 324, 116) in
  let b125 = wr(b124, 325, 104) in
  let b126 = wr(b125, 326, 115) in
  let b127 = wr(b126, 327, 93) in
  let b128 = wr(b127, 328, 10) in
  let b129 = wr(b128, 329, 115) in
  let b130 = wr(b129, 330, 111) in
  let b131 = wr(b130, 331, 117) in
  let b132 = wr(b131, 332, 114) in
  let b133 = wr(b132, 333, 99) in
  let b134 = wr(b133, 334, 101) in
  let b135 = wr(b134, 335, 32) in
  let b136 = wr(b135, 336, 61) in
  let b137 = wr(b136, 337, 32) in
  let b138 = wr(b137, 338, 115) in
  let b139 = wr(b138, 339, 114) in
  let b140 = wr(b139, 340, 99) in
  let b141 = wr(b140, 341, 10) in
  let s_init = init_parser(b141, 142) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 5, 0);

fn run_tc_6(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 115) in
  let b16 = wr(b15, 216, 114) in
  let b17 = wr(b16, 217, 99) in
  let b18 = wr(b17, 218, 10) in
  let b19 = wr(b18, 219, 111) in
  let b20 = wr(b19, 220, 109) in
  let b21 = wr(b20, 221, 105) in
  let b22 = wr(b21, 222, 116) in
  let b23 = wr(b22, 223, 32) in
  let b24 = wr(b23, 224, 61) in
  let b25 = wr(b24, 225, 32) in
  let b26 = wr(b25, 226, 42) in
  let b27 = wr(b26, 227, 47) in
  let b28 = wr(b27, 228, 116) in
  let b29 = wr(b28, 229, 101) in
  let b30 = wr(b29, 230, 115) in
  let b31 = wr(b30, 231, 116) in
  let b32 = wr(b31, 232, 115) in
  let b33 = wr(b32, 233, 47) in
  let b34 = wr(b33, 234, 42) in
  let b35 = wr(b34, 235, 10) in
  let b36 = wr(b35, 236, 105) in
  let b37 = wr(b36, 237, 110) in
  let b38 = wr(b37, 238, 99) in
  let b39 = wr(b38, 239, 108) in
  let b40 = wr(b39, 240, 117) in
  let b41 = wr(b40, 241, 100) in
  let b42 = wr(b41, 242, 101) in
  let b43 = wr(b42, 243, 32) in
  let b44 = wr(b43, 244, 61) in
  let b45 = wr(b44, 245, 32) in
  let b46 = wr(b45, 246, 115) in
  let b47 = wr(b46, 247, 114) in
  let b48 = wr(b47, 248, 99) in
  let b49 = wr(b48, 249, 47) in
  let b50 = wr(b49, 250, 42) in
  let b51 = wr(b50, 251, 10) in
  let b52 = wr(b51, 252, 98) in
  let b53 = wr(b52, 253, 114) in
  let b54 = wr(b53, 254, 97) in
  let b55 = wr(b54, 255, 110) in
  let b56 = wr(b55, 256, 99) in
  let b57 = wr(b56, 257, 104) in
  let b58 = wr(b57, 258, 32) in
  let b59 = wr(b58, 259, 61) in
  let b60 = wr(b59, 260, 32) in
  let b61 = wr(b60, 261, 116) in
  let b62 = wr(b61, 262, 114) in
  let b63 = wr(b62, 263, 117) in
  let b64 = wr(b63, 264, 101) in
  let b65 = wr(b64, 265, 10) in
  let b66 = wr(b65, 266, 112) in
  let b67 = wr(b66, 267, 97) in
  let b68 = wr(b67, 268, 114) in
  let b69 = wr(b68, 269, 97) in
  let b70 = wr(b69, 270, 108) in
  let b71 = wr(b70, 271, 108) in
  let b72 = wr(b71, 272, 101) in
  let b73 = wr(b72, 273, 108) in
  let b74 = wr(b73, 274, 32) in
  let b75 = wr(b74, 275, 61) in
  let b76 = wr(b75, 276, 32) in
  let b77 = wr(b76, 277, 102) in
  let b78 = wr(b77, 278, 97) in
  let b79 = wr(b78, 279, 108) in
  let b80 = wr(b79, 280, 115) in
  let b81 = wr(b80, 281, 101) in
  let b82 = wr(b81, 282, 10) in
  let b83 = wr(b82, 283, 99) in
  let b84 = wr(b83, 284, 111) in
  let b85 = wr(b84, 285, 110) in
  let b86 = wr(b85, 286, 99) in
  let b87 = wr(b86, 287, 117) in
  let b88 = wr(b87, 288, 114) in
  let b89 = wr(b88, 289, 114) in
  let b90 = wr(b89, 290, 101) in
  let b91 = wr(b90, 291, 110) in
  let b92 = wr(b91, 292, 99) in
  let b93 = wr(b92, 293, 121) in
  let b94 = wr(b93, 294, 32) in
  let b95 = wr(b94, 295, 61) in
  let b96 = wr(b95, 296, 32) in
  let b97 = wr(b96, 297, 116) in
  let b98 = wr(b97, 298, 104) in
  let b99 = wr(b98, 299, 114) in
  let b100 = wr(b99, 300, 101) in
  let b101 = wr(b100, 301, 97) in
  let b102 = wr(b101, 302, 100) in
  let b103 = wr(b102, 303, 10) in
  let b104 = wr(b103, 304, 100) in
  let b105 = wr(b104, 305, 97) in
  let b106 = wr(b105, 306, 116) in
  let b107 = wr(b106, 307, 97) in
  let b108 = wr(b107, 308, 95) in
  let b109 = wr(b108, 309, 102) in
  let b110 = wr(b109, 310, 105) in
  let b111 = wr(b110, 311, 108) in
  let b112 = wr(b111, 312, 101) in
  let b113 = wr(b112, 313, 32) in
  let b114 = wr(b113, 314, 61) in
  let b115 = wr(b114, 315, 32) in
  let b116 = wr(b115, 316, 46) in
  let b117 = wr(b116, 317, 99) in
  let b118 = wr(b117, 318, 111) in
  let b119 = wr(b118, 319, 118) in
  let b120 = wr(b119, 320, 101) in
  let b121 = wr(b120, 321, 114) in
  let b122 = wr(b121, 322, 97) in
  let b123 = wr(b122, 323, 103) in
  let b124 = wr(b123, 324, 101) in
  let b125 = wr(b124, 325, 10) in
  let s_init = init_parser(b125, 126) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 6, 0);

fn run_tc_7(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 102) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 108) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 117) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 100) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 56) in
  let b23 = wr(b22, 223, 53) in
  let b24 = wr(b23, 224, 10) in
  let b25 = wr(b24, 225, 115) in
  let b26 = wr(b25, 226, 104) in
  let b27 = wr(b26, 227, 111) in
  let b28 = wr(b27, 228, 119) in
  let b29 = wr(b28, 229, 95) in
  let b30 = wr(b29, 230, 109) in
  let b31 = wr(b30, 231, 105) in
  let b32 = wr(b31, 232, 115) in
  let b33 = wr(b32, 233, 115) in
  let b34 = wr(b33, 234, 105) in
  let b35 = wr(b34, 235, 110) in
  let b36 = wr(b35, 236, 103) in
  let b37 = wr(b36, 237, 32) in
  let b38 = wr(b37, 238, 61) in
  let b39 = wr(b38, 239, 32) in
  let b40 = wr(b39, 240, 116) in
  let b41 = wr(b40, 241, 114) in
  let b42 = wr(b41, 242, 117) in
  let b43 = wr(b42, 243, 101) in
  let b44 = wr(b43, 244, 10) in
  let b45 = wr(b44, 245, 115) in
  let b46 = wr(b45, 246, 107) in
  let b47 = wr(b46, 247, 105) in
  let b48 = wr(b47, 248, 112) in
  let b49 = wr(b48, 249, 95) in
  let b50 = wr(b49, 250, 99) in
  let b51 = wr(b50, 251, 111) in
  let b52 = wr(b51, 252, 118) in
  let b53 = wr(b52, 253, 101) in
  let b54 = wr(b53, 254, 114) in
  let b55 = wr(b54, 255, 101) in
  let b56 = wr(b55, 256, 100) in
  let b57 = wr(b56, 257, 32) in
  let b58 = wr(b57, 258, 61) in
  let b59 = wr(b58, 259, 32) in
  let b60 = wr(b59, 260, 102) in
  let b61 = wr(b60, 261, 97) in
  let b62 = wr(b61, 262, 108) in
  let b63 = wr(b62, 263, 115) in
  let b64 = wr(b63, 264, 101) in
  let b65 = wr(b64, 265, 10) in
  let b66 = wr(b65, 266, 101) in
  let b67 = wr(b66, 267, 120) in
  let b68 = wr(b67, 268, 99) in
  let b69 = wr(b68, 269, 108) in
  let b70 = wr(b69, 270, 117) in
  let b71 = wr(b70, 271, 100) in
  let b72 = wr(b71, 272, 101) in
  let b73 = wr(b72, 273, 95) in
  let b74 = wr(b73, 274, 108) in
  let b75 = wr(b74, 275, 105) in
  let b76 = wr(b75, 276, 110) in
  let b77 = wr(b76, 277, 101) in
  let b78 = wr(b77, 278, 115) in
  let b79 = wr(b78, 279, 32) in
  let b80 = wr(b79, 280, 61) in
  let b81 = wr(b80, 281, 32) in
  let b82 = wr(b81, 282, 112) in
  let b83 = wr(b82, 283, 114) in
  let b84 = wr(b83, 284, 97) in
  let b85 = wr(b84, 285, 103) in
  let b86 = wr(b85, 286, 109) in
  let b87 = wr(b86, 287, 97) in
  let b88 = wr(b87, 288, 58) in
  let b89 = wr(b88, 289, 32) in
  let b90 = wr(b89, 290, 110) in
  let b91 = wr(b90, 291, 111) in
  let b92 = wr(b91, 292, 32) in
  let b93 = wr(b92, 293, 99) in
  let b94 = wr(b93, 294, 111) in
  let b95 = wr(b94, 295, 118) in
  let b96 = wr(b95, 296, 101) in
  let b97 = wr(b96, 297, 114) in
  let b98 = wr(b97, 298, 10) in
  let s_init = init_parser(b98, 99) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 7, 0);

fn run_tc_8(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 120) in
  let b2 = wr(b1, 202, 109) in
  let b3 = wr(b2, 203, 108) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 111) in
  let b7 = wr(b6, 207, 117) in
  let b8 = wr(b7, 208, 116) in
  let b9 = wr(b8, 209, 112) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 116) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 111) in
  let b17 = wr(b16, 217, 118) in
  let b18 = wr(b17, 218, 46) in
  let b19 = wr(b18, 219, 120) in
  let b20 = wr(b19, 220, 109) in
  let b21 = wr(b20, 221, 108) in
  let b22 = wr(b21, 222, 10) in
  let b23 = wr(b22, 223, 91) in
  let b24 = wr(b23, 224, 106) in
  let b25 = wr(b24, 225, 115) in
  let b26 = wr(b25, 226, 111) in
  let b27 = wr(b26, 227, 110) in
  let b28 = wr(b27, 228, 93) in
  let b29 = wr(b28, 229, 10) in
  let b30 = wr(b29, 230, 111) in
  let b31 = wr(b30, 231, 117) in
  let b32 = wr(b31, 232, 116) in
  let b33 = wr(b32, 233, 112) in
  let b34 = wr(b33, 234, 117) in
  let b35 = wr(b34, 235, 116) in
  let b36 = wr(b35, 236, 32) in
  let b37 = wr(b36, 237, 61) in
  let b38 = wr(b37, 238, 32) in
  let b39 = wr(b38, 239, 99) in
  let b40 = wr(b39, 240, 111) in
  let b41 = wr(b40, 241, 118) in
  let b42 = wr(b41, 242, 46) in
  let b43 = wr(b42, 243, 106) in
  let b44 = wr(b43, 244, 115) in
  let b45 = wr(b44, 245, 111) in
  let b46 = wr(b45, 246, 110) in
  let b47 = wr(b46, 247, 10) in
  let s_init = init_parser(b47, 48) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 8, 0);

fn run_tc_9(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 98) in
  let b7 = wr(b6, 207, 114) in
  let b8 = wr(b7, 208, 97) in
  let b9 = wr(b8, 209, 110) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 104) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 116) in
  let b16 = wr(b15, 216, 114) in
  let b17 = wr(b16, 217, 117) in
  let b18 = wr(b17, 218, 101) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 9, 0);

fn run_tc_10(s0:ints) -> ints =
  let b0 = wr(s0, 200, 32) in
  let b1 = wr(b0, 201, 32) in
  let b2 = wr(b1, 202, 91) in
  let b3 = wr(b2, 203, 114) in
  let b4 = wr(b3, 204, 117) in
  let b5 = wr(b4, 205, 110) in
  let b6 = wr(b5, 206, 93) in
  let b7 = wr(b6, 207, 32) in
  let b8 = wr(b7, 208, 32) in
  let b9 = wr(b8, 209, 10) in
  let b10 = wr(b9, 210, 32) in
  let b11 = wr(b10, 211, 32) in
  let b12 = wr(b11, 212, 98) in
  let b13 = wr(b12, 213, 114) in
  let b14 = wr(b13, 214, 97) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 99) in
  let b17 = wr(b16, 217, 104) in
  let b18 = wr(b17, 218, 32) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 32) in
  let b23 = wr(b22, 223, 102) in
  let b24 = wr(b23, 224, 97) in
  let b25 = wr(b24, 225, 108) in
  let b26 = wr(b25, 226, 115) in
  let b27 = wr(b26, 227, 101) in
  let b28 = wr(b27, 228, 32) in
  let b29 = wr(b28, 229, 32) in
  let b30 = wr(b29, 230, 10) in
  let s_init = init_parser(b30, 31) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 10, 0);

fn run_tc_11(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 112) in
  let b7 = wr(b6, 207, 97) in
  let b8 = wr(b7, 208, 114) in
  let b9 = wr(b8, 209, 97) in
  let b10 = wr(b9, 210, 108) in
  let b11 = wr(b10, 211, 108) in
  let b12 = wr(b11, 212, 101) in
  let b13 = wr(b12, 213, 108) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 61) in
  let b16 = wr(b15, 216, 32) in
  let b17 = wr(b16, 217, 121) in
  let b18 = wr(b17, 218, 101) in
  let b19 = wr(b18, 219, 115) in
  let b20 = wr(b19, 220, 10) in
  let s_init = init_parser(b20, 21) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 11, 0);

fn run_tc_12(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 112) in
  let b7 = wr(b6, 207, 97) in
  let b8 = wr(b7, 208, 114) in
  let b9 = wr(b8, 209, 97) in
  let b10 = wr(b9, 210, 108) in
  let b11 = wr(b10, 211, 108) in
  let b12 = wr(b11, 212, 101) in
  let b13 = wr(b12, 213, 108) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 61) in
  let b16 = wr(b15, 216, 32) in
  let b17 = wr(b16, 217, 110) in
  let b18 = wr(b17, 218, 111) in
  let b19 = wr(b18, 219, 10) in
  let s_init = init_parser(b19, 20) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 12, 0);

fn run_tc_13(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 115) in
  let b10 = wr(b9, 210, 104) in
  let b11 = wr(b10, 211, 111) in
  let b12 = wr(b11, 212, 119) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 109) in
  let b15 = wr(b14, 215, 105) in
  let b16 = wr(b15, 216, 115) in
  let b17 = wr(b16, 217, 115) in
  let b18 = wr(b17, 218, 105) in
  let b19 = wr(b18, 219, 110) in
  let b20 = wr(b19, 220, 103) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 61) in
  let b23 = wr(b22, 223, 32) in
  let b24 = wr(b23, 224, 49) in
  let b25 = wr(b24, 225, 10) in
  let s_init = init_parser(b25, 26) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 13, 0);

fn run_tc_14(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 115) in
  let b10 = wr(b9, 210, 107) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 112) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 99) in
  let b15 = wr(b14, 215, 111) in
  let b16 = wr(b15, 216, 118) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 101) in
  let b20 = wr(b19, 220, 100) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 61) in
  let b23 = wr(b22, 223, 32) in
  let b24 = wr(b23, 224, 48) in
  let b25 = wr(b24, 225, 10) in
  let s_init = init_parser(b25, 26) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 14, 0);

fn run_tc_15(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 99) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 110) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 121) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 116) in
  let b21 = wr(b20, 221, 104) in
  let b22 = wr(b21, 222, 114) in
  let b23 = wr(b22, 223, 101) in
  let b24 = wr(b23, 224, 97) in
  let b25 = wr(b24, 225, 100) in
  let b26 = wr(b25, 226, 10) in
  let s_init = init_parser(b26, 27) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 15, 0);

fn run_tc_16(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 99) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 110) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 121) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 109) in
  let b21 = wr(b20, 221, 117) in
  let b22 = wr(b21, 222, 108) in
  let b23 = wr(b22, 223, 116) in
  let b24 = wr(b23, 224, 105) in
  let b25 = wr(b24, 225, 112) in
  let b26 = wr(b25, 226, 114) in
  let b27 = wr(b26, 227, 111) in
  let b28 = wr(b27, 228, 99) in
  let b29 = wr(b28, 229, 101) in
  let b30 = wr(b29, 230, 115) in
  let b31 = wr(b30, 231, 115) in
  let b32 = wr(b31, 232, 105) in
  let b33 = wr(b32, 233, 110) in
  let b34 = wr(b33, 234, 103) in
  let b35 = wr(b34, 235, 10) in
  let s_init = init_parser(b35, 36) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 16, 0);

fn run_tc_17(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 99) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 110) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 121) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 103) in
  let b21 = wr(b20, 221, 114) in
  let b22 = wr(b21, 222, 101) in
  let b23 = wr(b22, 223, 101) in
  let b24 = wr(b23, 224, 110) in
  let b25 = wr(b24, 225, 108) in
  let b26 = wr(b25, 226, 101) in
  let b27 = wr(b26, 227, 116) in
  let b28 = wr(b27, 228, 10) in
  let s_init = init_parser(b28, 29) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 17, 0);

fn run_tc_18(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 99) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 110) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 121) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 101) in
  let b21 = wr(b20, 221, 118) in
  let b22 = wr(b21, 222, 101) in
  let b23 = wr(b22, 223, 110) in
  let b24 = wr(b23, 224, 116) in
  let b25 = wr(b24, 225, 108) in
  let b26 = wr(b25, 226, 101) in
  let b27 = wr(b26, 227, 116) in
  let b28 = wr(b27, 228, 10) in
  let s_init = init_parser(b28, 29) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 18, 0);

fn run_tc_19(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 99) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 110) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 121) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 103) in
  let b21 = wr(b20, 221, 101) in
  let b22 = wr(b21, 222, 118) in
  let b23 = wr(b22, 223, 101) in
  let b24 = wr(b23, 224, 110) in
  let b25 = wr(b24, 225, 116) in
  let b26 = wr(b25, 226, 10) in
  let s_init = init_parser(b26, 27) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 19, 0);

fn run_tc_20(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 102) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 108) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 117) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 100) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 48) in
  let b23 = wr(b22, 223, 10) in
  let s_init = init_parser(b23, 24) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 20, 0);

fn run_tc_21(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 102) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 108) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 117) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 100) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 49) in
  let b23 = wr(b22, 223, 48) in
  let b24 = wr(b23, 224, 48) in
  let b25 = wr(b24, 225, 10) in
  let s_init = init_parser(b25, 26) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 21, 0);

fn run_tc_22(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 104) in
  let b2 = wr(b1, 202, 116) in
  let b3 = wr(b2, 203, 109) in
  let b4 = wr(b3, 204, 108) in
  let b5 = wr(b4, 205, 93) in
  let b6 = wr(b5, 206, 10) in
  let b7 = wr(b6, 207, 100) in
  let b8 = wr(b7, 208, 105) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 101) in
  let b11 = wr(b10, 211, 99) in
  let b12 = wr(b11, 212, 116) in
  let b13 = wr(b12, 213, 111) in
  let b14 = wr(b13, 214, 114) in
  let b15 = wr(b14, 215, 121) in
  let b16 = wr(b15, 216, 32) in
  let b17 = wr(b16, 217, 61) in
  let b18 = wr(b17, 218, 32) in
  let b19 = wr(b18, 219, 104) in
  let b20 = wr(b19, 220, 116) in
  let b21 = wr(b20, 221, 109) in
  let b22 = wr(b21, 222, 108) in
  let b23 = wr(b22, 223, 99) in
  let b24 = wr(b23, 224, 111) in
  let b25 = wr(b24, 225, 118) in
  let b26 = wr(b25, 226, 10) in
  let s_init = init_parser(b26, 27) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 22, 0);

fn run_tc_23(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 112) in
  let b2 = wr(b1, 202, 97) in
  let b3 = wr(b2, 203, 116) in
  let b4 = wr(b3, 204, 104) in
  let b5 = wr(b4, 205, 115) in
  let b6 = wr(b5, 206, 93) in
  let b7 = wr(b6, 207, 10) in
  let b8 = wr(b7, 208, 115) in
  let b9 = wr(b8, 209, 111) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 99) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 61) in
  let b16 = wr(b15, 216, 32) in
  let b17 = wr(b16, 217, 115) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 99) in
  let b20 = wr(b19, 220, 47) in
  let b21 = wr(b20, 221, 10) in
  let s_init = init_parser(b21, 22) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 23, 0);

fn run_tc_24(s0:ints) -> ints =
  let s_init = init_parser(s0, 0) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 24, 12);

fn run_tc_25(s0:ints) -> ints =
  let b0 = wr(s0, 200, 35) in
  let b1 = wr(b0, 201, 32) in
  let b2 = wr(b1, 202, 99) in
  let b3 = wr(b2, 203, 111) in
  let b4 = wr(b3, 204, 109) in
  let b5 = wr(b4, 205, 109) in
  let b6 = wr(b5, 206, 101) in
  let b7 = wr(b6, 207, 110) in
  let b8 = wr(b7, 208, 116) in
  let b9 = wr(b8, 209, 10) in
  let b10 = wr(b9, 210, 59) in
  let b11 = wr(b10, 211, 32) in
  let b12 = wr(b11, 212, 110) in
  let b13 = wr(b12, 213, 111) in
  let b14 = wr(b13, 214, 116) in
  let b15 = wr(b14, 215, 101) in
  let b16 = wr(b15, 216, 10) in
  let s_init = init_parser(b16, 17) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 25, 12);

fn run_tc_26(s0:ints) -> ints =
  let b0 = wr(s0, 200, 115) in
  let b1 = wr(b0, 201, 111) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 114) in
  let b4 = wr(b3, 204, 99) in
  let b5 = wr(b4, 205, 101) in
  let b6 = wr(b5, 206, 32) in
  let b7 = wr(b6, 207, 61) in
  let b8 = wr(b7, 208, 32) in
  let b9 = wr(b8, 209, 115) in
  let b10 = wr(b9, 210, 114) in
  let b11 = wr(b10, 211, 99) in
  let b12 = wr(b11, 212, 10) in
  let b13 = wr(b12, 213, 91) in
  let b14 = wr(b13, 214, 114) in
  let b15 = wr(b14, 215, 117) in
  let b16 = wr(b15, 216, 110) in
  let b17 = wr(b16, 217, 93) in
  let b18 = wr(b17, 218, 10) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 26, 5);

fn run_tc_27(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 112) in
  let b2 = wr(b1, 202, 121) in
  let b3 = wr(b2, 203, 116) in
  let b4 = wr(b3, 204, 101) in
  let b5 = wr(b4, 205, 115) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 115) in
  let b10 = wr(b9, 210, 111) in
  let b11 = wr(b10, 211, 117) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 99) in
  let b14 = wr(b13, 214, 101) in
  let b15 = wr(b14, 215, 32) in
  let b16 = wr(b15, 216, 61) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 115) in
  let b19 = wr(b18, 219, 114) in
  let b20 = wr(b19, 220, 99) in
  let b21 = wr(b20, 221, 10) in
  let s_init = init_parser(b21, 22) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 27, 3);

fn run_tc_28(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 10) in
  let b5 = wr(b4, 205, 115) in
  let b6 = wr(b5, 206, 111) in
  let b7 = wr(b6, 207, 117) in
  let b8 = wr(b7, 208, 114) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 101) in
  let b11 = wr(b10, 211, 32) in
  let b12 = wr(b11, 212, 61) in
  let b13 = wr(b12, 213, 32) in
  let b14 = wr(b13, 214, 115) in
  let b15 = wr(b14, 215, 114) in
  let b16 = wr(b15, 216, 99) in
  let b17 = wr(b16, 217, 10) in
  let s_init = init_parser(b17, 18) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 28, 3);

fn run_tc_29(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 32) in
  let b6 = wr(b5, 206, 106) in
  let b7 = wr(b6, 207, 117) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 107) in
  let b10 = wr(b9, 210, 10) in
  let b11 = wr(b10, 211, 115) in
  let b12 = wr(b11, 212, 111) in
  let b13 = wr(b12, 213, 117) in
  let b14 = wr(b13, 214, 114) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 101) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 115) in
  let b21 = wr(b20, 221, 114) in
  let b22 = wr(b21, 222, 99) in
  let b23 = wr(b22, 223, 10) in
  let s_init = init_parser(b23, 24) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 29, 3);

fn run_tc_30(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 97) in
  let b16 = wr(b15, 216, 10) in
  let b17 = wr(b16, 217, 91) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 117) in
  let b20 = wr(b19, 220, 110) in
  let b21 = wr(b20, 221, 93) in
  let b22 = wr(b21, 222, 10) in
  let b23 = wr(b22, 223, 111) in
  let b24 = wr(b23, 224, 109) in
  let b25 = wr(b24, 225, 105) in
  let b26 = wr(b25, 226, 116) in
  let b27 = wr(b26, 227, 32) in
  let b28 = wr(b27, 228, 61) in
  let b29 = wr(b28, 229, 32) in
  let b30 = wr(b29, 230, 98) in
  let b31 = wr(b30, 231, 10) in
  let s_init = init_parser(b31, 32) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 30, 4);

fn run_tc_31(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 102) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 108) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 117) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 100) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 53) in
  let b23 = wr(b22, 223, 48) in
  let b24 = wr(b23, 224, 10) in
  let b25 = wr(b24, 225, 91) in
  let b26 = wr(b25, 226, 104) in
  let b27 = wr(b26, 227, 116) in
  let b28 = wr(b27, 228, 109) in
  let b29 = wr(b28, 229, 108) in
  let b30 = wr(b29, 230, 93) in
  let b31 = wr(b30, 231, 10) in
  let b32 = wr(b31, 232, 100) in
  let b33 = wr(b32, 233, 105) in
  let b34 = wr(b33, 234, 114) in
  let b35 = wr(b34, 235, 101) in
  let b36 = wr(b35, 236, 99) in
  let b37 = wr(b36, 237, 116) in
  let b38 = wr(b37, 238, 111) in
  let b39 = wr(b38, 239, 114) in
  let b40 = wr(b39, 240, 121) in
  let b41 = wr(b40, 241, 32) in
  let b42 = wr(b41, 242, 61) in
  let b43 = wr(b42, 243, 32) in
  let b44 = wr(b43, 244, 104) in
  let b45 = wr(b44, 245, 10) in
  let b46 = wr(b45, 246, 91) in
  let b47 = wr(b46, 247, 114) in
  let b48 = wr(b47, 248, 101) in
  let b49 = wr(b48, 249, 112) in
  let b50 = wr(b49, 250, 111) in
  let b51 = wr(b50, 251, 114) in
  let b52 = wr(b51, 252, 116) in
  let b53 = wr(b52, 253, 93) in
  let b54 = wr(b53, 254, 10) in
  let b55 = wr(b54, 255, 115) in
  let b56 = wr(b55, 256, 104) in
  let b57 = wr(b56, 257, 111) in
  let b58 = wr(b57, 258, 119) in
  let b59 = wr(b58, 259, 95) in
  let b60 = wr(b59, 260, 109) in
  let b61 = wr(b60, 261, 105) in
  let b62 = wr(b61, 262, 115) in
  let b63 = wr(b62, 263, 115) in
  let b64 = wr(b63, 264, 105) in
  let b65 = wr(b64, 265, 110) in
  let b66 = wr(b65, 266, 103) in
  let b67 = wr(b66, 267, 32) in
  let b68 = wr(b67, 268, 61) in
  let b69 = wr(b68, 269, 32) in
  let b70 = wr(b69, 270, 116) in
  let b71 = wr(b70, 271, 114) in
  let b72 = wr(b71, 272, 117) in
  let b73 = wr(b72, 273, 101) in
  let b74 = wr(b73, 274, 10) in
  let s_init = init_parser(b74, 75) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 31, 4);

fn run_tc_32(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 102) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 111) in
  let b9 = wr(b8, 209, 98) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 49) in
  let b16 = wr(b15, 216, 10) in
  let s_init = init_parser(b16, 17) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 32, 8);

fn run_tc_33(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 97) in
  let b16 = wr(b15, 216, 10) in
  let b17 = wr(b16, 217, 115) in
  let b18 = wr(b17, 218, 111) in
  let b19 = wr(b18, 219, 117) in
  let b20 = wr(b19, 220, 114) in
  let b21 = wr(b20, 221, 99) in
  let b22 = wr(b21, 222, 101) in
  let b23 = wr(b22, 223, 32) in
  let b24 = wr(b23, 224, 61) in
  let b25 = wr(b24, 225, 32) in
  let b26 = wr(b25, 226, 98) in
  let b27 = wr(b26, 227, 10) in
  let s_init = init_parser(b27, 28) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 33, 9);

fn run_tc_34(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 98) in
  let b7 = wr(b6, 207, 114) in
  let b8 = wr(b7, 208, 97) in
  let b9 = wr(b8, 209, 110) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 104) in
  let b12 = wr(b11, 212, 10) in
  let s_init = init_parser(b12, 13) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 34, 6);

fn run_tc_35(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 61) in
  let b7 = wr(b6, 207, 32) in
  let b8 = wr(b7, 208, 115) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 10) in
  let s_init = init_parser(b11, 12) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 35, 7);

fn run_tc_36(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 32) in
  let b16 = wr(b15, 216, 32) in
  let b17 = wr(b16, 217, 10) in
  let s_init = init_parser(b17, 18) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 36, 10);

fn run_tc_37(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 97) in
  let b16 = wr(b15, 216, 0) in
  let b17 = wr(b16, 217, 98) in
  let b18 = wr(b17, 218, 10) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 37, 1);

fn run_tc_38(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 97) in
  let b16 = wr(b15, 216, 7) in
  let b17 = wr(b16, 217, 98) in
  let b18 = wr(b17, 218, 10) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 38, 1);

fn run_tc_39(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 97) in
  let b16 = wr(b15, 216, 127) in
  let b17 = wr(b16, 217, 98) in
  let b18 = wr(b17, 218, 10) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 39, 1);

fn run_tc_40(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 13) in
  let b6 = wr(b5, 206, 115) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 117) in
  let b9 = wr(b8, 209, 114) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 101) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 115) in
  let b16 = wr(b15, 216, 114) in
  let b17 = wr(b16, 217, 99) in
  let b18 = wr(b17, 218, 10) in
  let s_init = init_parser(b18, 19) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 40, 2);

fn run_tc_41(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 98) in
  let b7 = wr(b6, 207, 114) in
  let b8 = wr(b7, 208, 97) in
  let b9 = wr(b8, 209, 110) in
  let b10 = wr(b9, 210, 99) in
  let b11 = wr(b10, 211, 104) in
  let b12 = wr(b11, 212, 32) in
  let b13 = wr(b12, 213, 61) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 109) in
  let b16 = wr(b15, 216, 97) in
  let b17 = wr(b16, 217, 121) in
  let b18 = wr(b17, 218, 98) in
  let b19 = wr(b18, 219, 101) in
  let b20 = wr(b19, 220, 10) in
  let s_init = init_parser(b20, 21) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 41, 11);

fn run_tc_42(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 112) in
  let b7 = wr(b6, 207, 97) in
  let b8 = wr(b7, 208, 114) in
  let b9 = wr(b8, 209, 97) in
  let b10 = wr(b9, 210, 108) in
  let b11 = wr(b10, 211, 108) in
  let b12 = wr(b11, 212, 101) in
  let b13 = wr(b12, 213, 108) in
  let b14 = wr(b13, 214, 32) in
  let b15 = wr(b14, 215, 61) in
  let b16 = wr(b15, 216, 32) in
  let b17 = wr(b16, 217, 111) in
  let b18 = wr(b17, 218, 110) in
  let b19 = wr(b18, 219, 10) in
  let s_init = init_parser(b19, 20) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 42, 11);

fn run_tc_43(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 117) in
  let b3 = wr(b2, 203, 110) in
  let b4 = wr(b3, 204, 93) in
  let b5 = wr(b4, 205, 10) in
  let b6 = wr(b5, 206, 99) in
  let b7 = wr(b6, 207, 111) in
  let b8 = wr(b7, 208, 110) in
  let b9 = wr(b8, 209, 99) in
  let b10 = wr(b9, 210, 117) in
  let b11 = wr(b10, 211, 114) in
  let b12 = wr(b11, 212, 114) in
  let b13 = wr(b12, 213, 101) in
  let b14 = wr(b13, 214, 110) in
  let b15 = wr(b14, 215, 99) in
  let b16 = wr(b15, 216, 121) in
  let b17 = wr(b16, 217, 32) in
  let b18 = wr(b17, 218, 61) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 97) in
  let b21 = wr(b20, 221, 115) in
  let b22 = wr(b21, 222, 121) in
  let b23 = wr(b22, 223, 110) in
  let b24 = wr(b23, 224, 99) in
  let b25 = wr(b24, 225, 105) in
  let b26 = wr(b25, 226, 111) in
  let b27 = wr(b26, 227, 10) in
  let s_init = init_parser(b27, 28) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 43, 11);

fn run_tc_44(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 102) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 108) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 117) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 100) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 49) in
  let b23 = wr(b22, 223, 48) in
  let b24 = wr(b23, 224, 49) in
  let b25 = wr(b24, 225, 10) in
  let s_init = init_parser(b25, 26) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 44, 11);

fn run_tc_45(s0:ints) -> ints =
  let b0 = wr(s0, 200, 91) in
  let b1 = wr(b0, 201, 114) in
  let b2 = wr(b1, 202, 101) in
  let b3 = wr(b2, 203, 112) in
  let b4 = wr(b3, 204, 111) in
  let b5 = wr(b4, 205, 114) in
  let b6 = wr(b5, 206, 116) in
  let b7 = wr(b6, 207, 93) in
  let b8 = wr(b7, 208, 10) in
  let b9 = wr(b8, 209, 102) in
  let b10 = wr(b9, 210, 97) in
  let b11 = wr(b10, 211, 105) in
  let b12 = wr(b11, 212, 108) in
  let b13 = wr(b12, 213, 95) in
  let b14 = wr(b13, 214, 117) in
  let b15 = wr(b14, 215, 110) in
  let b16 = wr(b15, 216, 100) in
  let b17 = wr(b16, 217, 101) in
  let b18 = wr(b17, 218, 114) in
  let b19 = wr(b18, 219, 32) in
  let b20 = wr(b19, 220, 61) in
  let b21 = wr(b20, 221, 32) in
  let b22 = wr(b21, 222, 104) in
  let b23 = wr(b22, 223, 105) in
  let b24 = wr(b23, 224, 103) in
  let b25 = wr(b24, 225, 104) in
  let b26 = wr(b25, 226, 10) in
  let s_init = init_parser(b26, 27) in
  let s_end = finalize_buf(iterate(step_byte, 320, s_init)) in
  record_tc(s_end, 45, 11);

fn finalize_hdr(s:ints) -> ints =
  let pc = rd(s, 4) in
  wr(s, 2, 46 - pc);

fn main(inp:ints) -> ints =
  let s1 = wr(inp, 0, 1129272914) in
  let s2 = wr(s1, 1, 1) in
  let s3 = wr(s2, 3, 46) in
  let s4 = wr(s3, 4, 0) in
  let s5 = wr(s4, 5, 46) in
  let s6 = wr(s5, 6, 4) in
  let s7 = wr(s6, 7, 16) in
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
  let t45 = run_tc_45(t44) in
  finalize_hdr(t45);
