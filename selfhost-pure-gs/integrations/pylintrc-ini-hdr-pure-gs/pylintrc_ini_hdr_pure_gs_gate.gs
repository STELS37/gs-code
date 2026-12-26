fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn is_key_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45 || c == 46) ? 1 : 0;
fn is_sec_char(c:int) -> int = (is_key_char(c) == 1 || c == 32) ? 1 : 0;
fn h1_step(h:int, c:int) -> int = (h * 131 + c) % 1000003;
fn h2_step(h:int, c:int) -> int = (h * 257 + c) % 1000003;

fn cls_sec(a:int, b:int, ln:int) -> int =
  (ln == 4 && a == 720855 && b == 296829) ? 1 :
  (ln == 6 && a == 148473 && b == 359335) ? 2 :
  (ln == 16 && a == 936174 && b == 72614) ? 4 :
  (ln == 7 && a == 344396 && b == 620908) ? 8 :
  (ln == 5 && a == 113331 && b == 913647) ? 16 :
  (ln == 6 && a == 148875 && b == 616600) ? 32 :
  (ln == 7 && a == 556745 && b == 761862) ? 64 :
  (ln == 9 && a == 459807 && b == 428609) ? 128 :
  (ln == 9 && a == 653564 && b == 195508) ? 256 :
  (ln == 6 && a == 590896 && b == 696142) ? 512 :
  (ln == 7 && a == 744952 && b == 811488) ? 1024 :
  (ln == 7 && a == 492416 && b == 887351) ? 2048 :
  0;

fn cls_key(a:int, b:int, ln:int) -> int =
  (ln == 15 && a == 833820 && b == 801191) ? 1 :
  (ln == 7 && a == 701394 && b == 238049) ? 2 :
  (ln == 6 && a == 297631 && b == 227220) ? 4 :
  (ln == 10 && a == 870532 && b == 503735) ? 8 :
  (ln == 4 && a == 708014 && b == 603257) ? 16 :
  (ln == 6 && a == 748995 && b == 673659) ? 32 :
  (ln == 23 && a == 11231 && b == 661835) ? 64 :
  (ln == 10 && a == 337852 && b == 95412) ? 128 :
  (ln == 13 && a == 319834 && b == 895423) ? 256 :
  (ln == 7 && a == 213664 && b == 959616) ? 512 :
  (ln == 12 && a == 21667 && b == 751470) ? 1024 :
  (ln == 10 && a == 653942 && b == 924162) ? 2048 :
  0;

fn is_bool_key(bit:int) -> int = (bit == 512) ? 1 : 0;
fn is_int_key(bit:int) -> int = (bit == 1 || bit == 16) ? 1 : 0;

fn is_bool_val(a:int, b:int, ln:int) -> int =
  (ln == 4 && a == 242813 && b == 551693) ? 1 :
  (ln == 5 && a == 451938 && b == 224330) ? 1 :
  (ln == 4 && a == 304117 && b == 366346) ? 1 :
  (ln == 5 && a == 482738 && b == 590295) ? 1 :
  (ln == 3 && a == 826413 && b == 687026) ? 1 :
  (ln == 2 && a == 134648 && b == 887018) ? 1 :
  (ln == 1 && a == 966 && b == 3390) ? 1 :
  (ln == 1 && a == 965 && b == 3389) ? 1 :
  0;

fn set_err(s:ints, e:int) -> ints =
  (rd(s, 400) != 0) ? s : wr(s, 400, e);

fn reset_line(s:ints) -> ints =
  let s1 = wr(s, 401, 0) in
  let s2 = wr(s1, 403, 7) in
  let s3 = wr(s2, 404, 13) in
  let s4 = wr(s3, 405, 0) in
  let s5 = wr(s4, 409, 0) in
  let s6 = wr(s5, 412, 0) in
  let s7 = wr(s6, 413, 7) in
  let s8 = wr(s7, 414, 13) in
  let s9 = wr(s8, 415, 0) in
  let s10 = wr(s9, 418, 0) in
  let s11 = wr(s10, 419, 0) in
  let s12 = wr(s11, 420, 1) in
  wr(s12, 421, 0);

fn has_bit(mask:int, bit:int) -> int = ((mask / bit) % 2) == 1 ? 1 : 0;

fn fin_sec_ok(s:ints, bit:int, seen:int, sc:int) -> ints =
  let s1 = wr(s, 406, seen + bit) in
  let s2 = wr(s1, 407, bit) in
  let s3 = wr(s2, 408, 0) in
  let s4 = wr(s3, 410, sc + 1) in
  wr(s4, 401, 3);

fn fin_sec(s:ints) -> ints =
  let ln = rd(s, 405) in
  let a = rd(s, 403) in
  let b = rd(s, 404) in
  let bit = cls_sec(a, b, ln) in
  let seen = rd(s, 406) in
  let sc = rd(s, 410) in
  (ln == 0) ? set_err(s, 3) :
  (bit == 0) ? set_err(s, 4) :
  (has_bit(seen, bit) == 1) ? set_err(s, 5) :
  fin_sec_ok(s, bit, seen, sc);

fn fin_key_ok(s:ints, bit:int, kseen:int) -> ints =
  let s1 = wr(s, 408, kseen + bit) in
  let s2 = wr(s1, 409, bit) in
  let s3 = wr(s2, 412, 0) in
  let s4 = wr(s3, 413, 7) in
  let s5 = wr(s4, 414, 13) in
  let s6 = wr(s5, 415, 0) in
  let s7 = wr(s6, 418, 0) in
  let s8 = wr(s7, 419, 0) in
  let s9 = wr(s8, 420, 1) in
  let s10 = wr(s9, 421, 0) in
  wr(s10, 401, 5);

fn fin_key(s:ints) -> ints =
  let ln = rd(s, 405) in
  let a = rd(s, 403) in
  let b = rd(s, 404) in
  let bit = cls_key(a, b, ln) in
  let kseen = rd(s, 408) in
  let csec = rd(s, 407) in
  (csec == 0) ? set_err(s, 6) :
  (ln == 0) ? set_err(s, 7) :
  (bit == 0) ? set_err(s, 8) :
  (has_bit(kseen, bit) == 1) ? set_err(s, 9) :
  fin_key_ok(s, bit, kseen);

fn fin_val_ok(s:ints, kc:int) -> ints =
  let s1 = wr(s, 411, kc + 1) in
  reset_line(s1);

fn fin_val(s:ints) -> ints =
  let kbit = rd(s, 409) in
  let vseen = rd(s, 412) in
  let va = rd(s, 413) in
  let vb = rd(s, 414) in
  let vln = rd(s, 415) in
  let tbad = rd(s, 419) in
  let adig = rd(s, 420) in
  let vnum = rd(s, 421) in
  let kc = rd(s, 411) in
  let isb = is_bool_key(kbit) in
  let isi = is_int_key(kbit) in
  (vseen == 0) ? set_err(s, 7) :
  (isb == 1 && (tbad == 1 || is_bool_val(va, vb, vln) == 0)) ? set_err(s, 10) :
  (isi == 1 && (tbad == 1 || adig == 0 || (kbit == 1 && (vnum < 1 || vnum > 1000)) || (kbit == 16 && vnum > 256))) ? set_err(s, 13) :
  fin_val_ok(s, kc);

fn fin_line(s:ints) -> ints =
  let m = rd(s, 401) in
  (m == 0) ? reset_line(s) :
  (m == 1) ? reset_line(s) :
  (m == 2) ? set_err(s, 3) :
  (m == 3) ? reset_line(s) :
  (m == 4) ? ((rd(s, 407) == 0) ? set_err(s, 6) : set_err(s, 7)) :
  (m == 5) ? set_err(s, 7) :
  (m == 6) ? fin_val(s) :
  reset_line(s);

fn sls_open_sec(s:ints) -> ints =
  let s1 = wr(s, 403, 7) in
  let s2 = wr(s1, 404, 13) in
  let s3 = wr(s2, 405, 0) in
  wr(s3, 401, 2);

fn sls_open_key(s:ints, c:int) -> ints =
  let a = h1_step(7, c) in
  let b = h2_step(13, c) in
  let s1 = wr(s, 403, a) in
  let s2 = wr(s1, 404, b) in
  let s3 = wr(s2, 405, 1) in
  wr(s3, 401, 4);

fn step_line_start(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s :
  (c == 35 || c == 59) ? wr(s, 401, 1) :
  (c == 91) ? sls_open_sec(s) :
  (rd(s, 407) == 0) ? set_err(s, 6) :
  (is_key_char(c) == 1) ? sls_open_key(s, c) :
  set_err(s, 7);

fn tok_add(s:ints, c:int, ln:int) -> ints =
  let a = h1_step(rd(s, 403), c) in
  let b = h2_step(rd(s, 404), c) in
  let s1 = wr(s, 403, a) in
  let s2 = wr(s1, 404, b) in
  wr(s2, 405, ln + 1);

fn step_sec_char(s:ints, c:int) -> ints =
  let ln = rd(s, 405) in
  (ln >= 48) ? set_err(s, 12) : tok_add(s, c, ln);

fn step_sec_name(s:ints, c:int) -> ints =
  (c == 93) ? fin_sec(s) :
  (is_sec_char(c) == 1) ? step_sec_char(s, c) :
  set_err(s, 3);

fn step_sec_after(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s : set_err(s, 3);

fn step_key_char(s:ints, c:int) -> ints =
  let ln = rd(s, 405) in
  (ln >= 48) ? set_err(s, 12) : tok_add(s, c, ln);

fn step_key(s:ints, c:int) -> ints =
  (c == 61) ? fin_key(s) :
  (is_ws(c) == 1) ? s :
  (is_key_char(c) == 1) ? step_key_char(s, c) :
  set_err(s, 7);

fn svl_start(s:ints, c:int) -> ints =
  let a = h1_step(7, c) in
  let b = h2_step(13, c) in
  let dig = is_digit(c) in
  let dv = (dig == 1) ? (c - 48) : 0 in
  let s1 = wr(s, 412, 1) in
  let s2 = wr(s1, 413, a) in
  let s3 = wr(s2, 414, b) in
  let s4 = wr(s3, 415, 1) in
  let s5 = wr(s4, 420, dig) in
  let s6 = wr(s5, 421, dv) in
  wr(s6, 401, 6);

fn step_val_lead(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? s : svl_start(s, c);

fn sv_add(s:ints, c:int, vln:int) -> ints =
  let a = h1_step(rd(s, 413), c) in
  let b = h2_step(rd(s, 414), c) in
  let dig = is_digit(c) in
  let ad = (rd(s, 420) == 1 && dig == 1) ? 1 : 0 in
  let nv = (ad == 1 && rd(s, 421) < 100000) ? (rd(s, 421) * 10 + (c - 48)) : rd(s, 421) in
  let s1 = wr(s, 413, a) in
  let s2 = wr(s1, 414, b) in
  let s3 = wr(s2, 415, vln + 1) in
  let s4 = wr(s3, 420, ad) in
  wr(s4, 421, nv);

fn sv_nonws(s:ints, c:int) -> ints =
  let tw = rd(s, 418) in
  let vln = rd(s, 415) in
  (tw == 1) ? wr(s, 419, 1) :
  (vln >= 128) ? set_err(s, 12) :
  sv_add(s, c, vln);

fn step_val(s:ints, c:int) -> ints =
  (is_ws(c) == 1) ? wr(s, 418, 1) : sv_nonws(s, c);

fn step_byte_act(s:ints, c:int) -> ints =
  let m = rd(s, 401) in
  (m == 0) ? step_line_start(s, c) :
  (m == 1) ? s :
  (m == 2) ? step_sec_name(s, c) :
  (m == 3) ? step_sec_after(s, c) :
  (m == 4) ? step_key(s, c) :
  (m == 5) ? step_val_lead(s, c) :
  (m == 6) ? step_val(s, c) :
  s;

fn sb_cr_lf(s:ints) -> ints =
  let s1 = wr(s, 416, 0) in
  fin_line(s1);

fn sb_live(s:ints, i:int) -> ints =
  let c = rd(s, i) in
  let scr = rd(s, 416) in
  (scr == 1) ? ((c == 10) ? sb_cr_lf(s) : set_err(s, 2)) :
  (is_ctrl(c) == 1) ? set_err(s, 1) :
  (c == 13) ? wr(s, 416, 1) :
  (c == 10) ? fin_line(s) :
  step_byte_act(s, c);

fn step_byte(s:ints, i:int) -> ints =
  let n = rd(s, 417) in
  (i >= n || rd(s, 400) != 0) ? s : sb_live(s, i);

fn init_state(s:ints, n:int) -> ints =
  let s0 = wr(s, 400, 0) in
  let s1 = wr(s0, 401, 0) in
  let s2 = wr(s1, 403, 7) in
  let s3 = wr(s2, 404, 13) in
  let s4 = wr(s3, 405, 0) in
  let s5 = wr(s4, 406, 0) in
  let s6 = wr(s5, 407, 0) in
  let s7 = wr(s6, 408, 0) in
  let s8 = wr(s7, 409, 0) in
  let s9 = wr(s8, 410, 0) in
  let s10 = wr(s9, 411, 0) in
  let s11 = wr(s10, 412, 0) in
  let s12 = wr(s11, 413, 7) in
  let s13 = wr(s12, 414, 13) in
  let s14 = wr(s13, 415, 0) in
  let s15 = wr(s14, 416, 0) in
  let s16 = wr(s15, 417, n) in
  let s17 = wr(s16, 418, 0) in
  let s18 = wr(s17, 419, 0) in
  let s19 = wr(s18, 420, 1) in
  wr(s19, 421, 0);

fn rv_eof(s:ints) -> ints =
  let s3 = fin_line(s) in
  (rd(s3, 400) != 0) ? s3 :
  (rd(s3, 410) == 0) ? set_err(s3, 11) :
  s3;

fn run_validate(s:ints, n:int) -> ints =
  let s1 = init_state(s, n) in
  let s2 = iterate(step_byte, 320, s1) in
  (rd(s2, 400) != 0) ? s2 :
  (rd(s2, 416) == 1) ? set_err(s2, 2) :
  rv_eof(s2);

fn load_t0(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 52) in
  let s15 = wr(s14, 15, 10) in
  s15;
fn run_t0(s:ints) -> ints =
  let s1 = load_t0(s) in
  let s2 = run_validate(s1, 16) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 510, got);
fn load_t1(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 83) in
  let s4 = wr(s3, 4, 84) in
  let s5 = wr(s4, 5, 69) in
  let s6 = wr(s5, 6, 82) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 105) in
  let s10 = wr(s9, 10, 103) in
  let s11 = wr(s10, 11, 110) in
  let s12 = wr(s11, 12, 111) in
  let s13 = wr(s12, 13, 114) in
  let s14 = wr(s13, 14, 101) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 61) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 67) in
  let s19 = wr(s18, 19, 86) in
  let s20 = wr(s19, 20, 83) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn run_t1(s:ints) -> ints =
  let s1 = load_t1(s) in
  let s2 = run_validate(s1, 22) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 511, got);
fn load_t2(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 83) in
  let s4 = wr(s3, 4, 83) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 71) in
  let s7 = wr(s6, 7, 69) in
  let s8 = wr(s7, 8, 83) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 67) in
  let s11 = wr(s10, 11, 79) in
  let s12 = wr(s11, 12, 78) in
  let s13 = wr(s12, 13, 84) in
  let s14 = wr(s13, 14, 82) in
  let s15 = wr(s14, 15, 79) in
  let s16 = wr(s15, 16, 76) in
  let s17 = wr(s16, 17, 93) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 100) in
  let s20 = wr(s19, 20, 105) in
  let s21 = wr(s20, 21, 115) in
  let s22 = wr(s21, 22, 97) in
  let s23 = wr(s22, 23, 98) in
  let s24 = wr(s23, 24, 108) in
  let s25 = wr(s24, 25, 101) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 61) in
  let s28 = wr(s27, 28, 32) in
  let s29 = wr(s28, 29, 109) in
  let s30 = wr(s29, 30, 105) in
  let s31 = wr(s30, 31, 115) in
  let s32 = wr(s31, 32, 115) in
  let s33 = wr(s32, 33, 105) in
  let s34 = wr(s33, 34, 110) in
  let s35 = wr(s34, 35, 103) in
  let s36 = wr(s35, 36, 45) in
  let s37 = wr(s36, 37, 100) in
  let s38 = wr(s37, 38, 111) in
  let s39 = wr(s38, 39, 99) in
  let s40 = wr(s39, 40, 115) in
  let s41 = wr(s40, 41, 116) in
  let s42 = wr(s41, 42, 114) in
  let s43 = wr(s42, 43, 105) in
  let s44 = wr(s43, 44, 110) in
  let s45 = wr(s44, 45, 103) in
  let s46 = wr(s45, 46, 10) in
  s46;
fn run_t2(s:ints) -> ints =
  let s1 = load_t2(s) in
  let s2 = run_validate(s1, 47) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 512, got);
fn load_t3(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 82) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 111) in
  let s22 = wr(s21, 22, 10) in
  let s23 = wr(s22, 23, 111) in
  let s24 = wr(s23, 24, 117) in
  let s25 = wr(s24, 25, 116) in
  let s26 = wr(s25, 26, 112) in
  let s27 = wr(s26, 27, 117) in
  let s28 = wr(s27, 28, 116) in
  let s29 = wr(s28, 29, 45) in
  let s30 = wr(s29, 30, 102) in
  let s31 = wr(s30, 31, 111) in
  let s32 = wr(s31, 32, 114) in
  let s33 = wr(s32, 33, 109) in
  let s34 = wr(s33, 34, 97) in
  let s35 = wr(s34, 35, 116) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 61) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 116) in
  let s40 = wr(s39, 40, 101) in
  let s41 = wr(s40, 41, 120) in
  let s42 = wr(s41, 42, 116) in
  let s43 = wr(s42, 43, 10) in
  s43;
fn run_t3(s:ints) -> ints =
  let s1 = load_t3(s) in
  let s2 = run_validate(s1, 44) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 513, got);
fn load_t4(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 66) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 83) in
  let s4 = wr(s3, 4, 73) in
  let s5 = wr(s4, 5, 67) in
  let s6 = wr(s5, 6, 93) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 103) in
  let s9 = wr(s8, 9, 111) in
  let s10 = wr(s9, 10, 111) in
  let s11 = wr(s10, 11, 100) in
  let s12 = wr(s11, 12, 45) in
  let s13 = wr(s12, 13, 110) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 109) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 61) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 105) in
  let s22 = wr(s21, 22, 44) in
  let s23 = wr(s22, 23, 106) in
  let s24 = wr(s23, 24, 44) in
  let s25 = wr(s24, 25, 107) in
  let s26 = wr(s25, 26, 10) in
  s26;
fn run_t4(s:ints) -> ints =
  let s1 = load_t4(s) in
  let s2 = run_validate(s1, 27) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 514, got);
fn load_t5(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 70) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 77) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 120) in
  let s12 = wr(s11, 12, 45) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 105) in
  let s15 = wr(s14, 15, 110) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 45) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 104) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 61) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 49) in
  let s28 = wr(s27, 28, 50) in
  let s29 = wr(s28, 29, 48) in
  let s30 = wr(s29, 30, 10) in
  s30;
fn run_t5(s:ints) -> ints =
  let s1 = load_t5(s) in
  let s2 = run_validate(s1, 31) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 515, got);
fn load_t6(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 76) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 71) in
  let s4 = wr(s3, 4, 71) in
  let s5 = wr(s4, 5, 73) in
  let s6 = wr(s5, 6, 78) in
  let s7 = wr(s6, 7, 71) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn run_t6(s:ints) -> ints =
  let s1 = load_t6(s) in
  let s2 = run_validate(s1, 10) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 516, got);
fn load_t7(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 84) in
  let s2 = wr(s1, 2, 89) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 69) in
  let s5 = wr(s4, 5, 67) in
  let s6 = wr(s5, 6, 72) in
  let s7 = wr(s6, 7, 69) in
  let s8 = wr(s7, 8, 67) in
  let s9 = wr(s8, 9, 75) in
  let s10 = wr(s9, 10, 93) in
  let s11 = wr(s10, 11, 10) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 120) in
  let s14 = wr(s13, 14, 116) in
  let s15 = wr(s14, 15, 101) in
  let s16 = wr(s15, 16, 110) in
  let s17 = wr(s16, 17, 115) in
  let s18 = wr(s17, 18, 105) in
  let s19 = wr(s18, 19, 111) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 45) in
  let s22 = wr(s21, 22, 112) in
  let s23 = wr(s22, 23, 107) in
  let s24 = wr(s23, 24, 103) in
  let s25 = wr(s24, 25, 45) in
  let s26 = wr(s25, 26, 119) in
  let s27 = wr(s26, 27, 104) in
  let s28 = wr(s27, 28, 105) in
  let s29 = wr(s28, 29, 116) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 108) in
  let s32 = wr(s31, 32, 105) in
  let s33 = wr(s32, 33, 115) in
  let s34 = wr(s33, 34, 116) in
  let s35 = wr(s34, 35, 32) in
  let s36 = wr(s35, 36, 61) in
  let s37 = wr(s36, 37, 32) in
  let s38 = wr(s37, 38, 112) in
  let s39 = wr(s38, 39, 121) in
  let s40 = wr(s39, 40, 100) in
  let s41 = wr(s40, 41, 97) in
  let s42 = wr(s41, 42, 110) in
  let s43 = wr(s42, 43, 116) in
  let s44 = wr(s43, 44, 105) in
  let s45 = wr(s44, 45, 99) in
  let s46 = wr(s45, 46, 10) in
  s46;
fn run_t7(s:ints) -> ints =
  let s1 = load_t7(s) in
  let s2 = run_validate(s1, 47) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 517, got);
fn load_t8(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 86) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 73) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 66) in
  let s7 = wr(s6, 7, 76) in
  let s8 = wr(s7, 8, 69) in
  let s9 = wr(s8, 9, 83) in
  let s10 = wr(s9, 10, 93) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn run_t8(s:ints) -> ints =
  let s1 = load_t8(s) in
  let s2 = run_validate(s1, 12) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 518, got);
fn load_t9(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 68) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 83) in
  let s4 = wr(s3, 4, 73) in
  let s5 = wr(s4, 5, 71) in
  let s6 = wr(s5, 6, 78) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  s8;
fn run_t9(s:ints) -> ints =
  let s1 = load_t9(s) in
  let s2 = run_validate(s1, 9) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 519, got);
fn load_t10(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 67) in
  let s2 = wr(s1, 2, 76) in
  let s3 = wr(s2, 3, 65) in
  let s4 = wr(s3, 4, 83) in
  let s5 = wr(s4, 5, 83) in
  let s6 = wr(s5, 6, 69) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn run_t10(s:ints) -> ints =
  let s1 = load_t10(s) in
  let s2 = run_validate(s1, 10) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 520, got);
fn load_t11(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 73) in
  let s2 = wr(s1, 2, 77) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn run_t11(s:ints) -> ints =
  let s1 = load_t11(s) in
  let s2 = run_validate(s1, 10) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 521, got);
fn load_t12(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 102) in
  let s8 = wr(s7, 8, 97) in
  let s9 = wr(s8, 9, 105) in
  let s10 = wr(s9, 10, 108) in
  let s11 = wr(s10, 11, 45) in
  let s12 = wr(s11, 12, 117) in
  let s13 = wr(s12, 13, 110) in
  let s14 = wr(s13, 14, 100) in
  let s15 = wr(s14, 15, 101) in
  let s16 = wr(s15, 16, 114) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 57) in
  let s21 = wr(s20, 21, 46) in
  let s22 = wr(s21, 22, 53) in
  let s23 = wr(s22, 23, 10) in
  let s24 = wr(s23, 24, 108) in
  let s25 = wr(s24, 25, 111) in
  let s26 = wr(s25, 26, 97) in
  let s27 = wr(s26, 27, 100) in
  let s28 = wr(s27, 28, 45) in
  let s29 = wr(s28, 29, 112) in
  let s30 = wr(s29, 30, 108) in
  let s31 = wr(s30, 31, 117) in
  let s32 = wr(s31, 32, 103) in
  let s33 = wr(s32, 33, 105) in
  let s34 = wr(s33, 34, 110) in
  let s35 = wr(s34, 35, 115) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 61) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 112) in
  let s40 = wr(s39, 40, 121) in
  let s41 = wr(s40, 41, 108) in
  let s42 = wr(s41, 42, 105) in
  let s43 = wr(s42, 43, 110) in
  let s44 = wr(s43, 44, 116) in
  let s45 = wr(s44, 45, 95) in
  let s46 = wr(s45, 46, 100) in
  let s47 = wr(s46, 47, 106) in
  let s48 = wr(s47, 48, 97) in
  let s49 = wr(s48, 49, 110) in
  let s50 = wr(s49, 50, 103) in
  let s51 = wr(s50, 51, 111) in
  let s52 = wr(s51, 52, 10) in
  let s53 = wr(s52, 53, 112) in
  let s54 = wr(s53, 54, 121) in
  let s55 = wr(s54, 55, 45) in
  let s56 = wr(s55, 56, 118) in
  let s57 = wr(s56, 57, 101) in
  let s58 = wr(s57, 58, 114) in
  let s59 = wr(s58, 59, 115) in
  let s60 = wr(s59, 60, 105) in
  let s61 = wr(s60, 61, 111) in
  let s62 = wr(s61, 62, 110) in
  let s63 = wr(s62, 63, 32) in
  let s64 = wr(s63, 64, 61) in
  let s65 = wr(s64, 65, 32) in
  let s66 = wr(s65, 66, 51) in
  let s67 = wr(s66, 67, 46) in
  let s68 = wr(s67, 68, 49) in
  let s69 = wr(s68, 69, 49) in
  let s70 = wr(s69, 70, 10) in
  s70;
fn run_t12(s:ints) -> ints =
  let s1 = load_t12(s) in
  let s2 = run_validate(s1, 71) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 522, got);
fn load_t13(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 83) in
  let s4 = wr(s3, 4, 83) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 71) in
  let s7 = wr(s6, 7, 69) in
  let s8 = wr(s7, 8, 83) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 67) in
  let s11 = wr(s10, 11, 79) in
  let s12 = wr(s11, 12, 78) in
  let s13 = wr(s12, 13, 84) in
  let s14 = wr(s13, 14, 82) in
  let s15 = wr(s14, 15, 79) in
  let s16 = wr(s15, 16, 76) in
  let s17 = wr(s16, 17, 93) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 97) in
  let s22 = wr(s21, 22, 98) in
  let s23 = wr(s22, 23, 108) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 32) in
  let s26 = wr(s25, 26, 61) in
  let s27 = wr(s26, 27, 32) in
  let s28 = wr(s27, 28, 117) in
  let s29 = wr(s28, 29, 115) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 108) in
  let s32 = wr(s31, 32, 101) in
  let s33 = wr(s32, 33, 115) in
  let s34 = wr(s33, 34, 115) in
  let s35 = wr(s34, 35, 45) in
  let s36 = wr(s35, 36, 115) in
  let s37 = wr(s36, 37, 117) in
  let s38 = wr(s37, 38, 112) in
  let s39 = wr(s38, 39, 112) in
  let s40 = wr(s39, 40, 114) in
  let s41 = wr(s40, 41, 101) in
  let s42 = wr(s41, 42, 115) in
  let s43 = wr(s42, 43, 115) in
  let s44 = wr(s43, 44, 105) in
  let s45 = wr(s44, 45, 111) in
  let s46 = wr(s45, 46, 110) in
  let s47 = wr(s46, 47, 10) in
  s47;
fn run_t13(s:ints) -> ints =
  let s1 = load_t13(s) in
  let s2 = run_validate(s1, 48) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 523, got);
fn load_t14(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 82) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 121) in
  let s21 = wr(s20, 21, 101) in
  let s22 = wr(s21, 22, 115) in
  let s23 = wr(s22, 23, 10) in
  s23;
fn run_t14(s:ints) -> ints =
  let s1 = load_t14(s) in
  let s2 = run_validate(s1, 24) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 524, got);
fn load_t15(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 82) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 116) in
  let s21 = wr(s20, 21, 114) in
  let s22 = wr(s21, 22, 117) in
  let s23 = wr(s22, 23, 101) in
  let s24 = wr(s23, 24, 10) in
  s24;
fn run_t15(s:ints) -> ints =
  let s1 = load_t15(s) in
  let s2 = run_validate(s1, 25) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 525, got);
fn load_t16(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 82) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 70) in
  let s21 = wr(s20, 21, 97) in
  let s22 = wr(s21, 22, 108) in
  let s23 = wr(s22, 23, 115) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 10) in
  s25;
fn run_t16(s:ints) -> ints =
  let s1 = load_t16(s) in
  let s2 = run_validate(s1, 26) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 526, got);
fn load_t17(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 82) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 49) in
  let s21 = wr(s20, 21, 10) in
  s21;
fn run_t17(s:ints) -> ints =
  let s1 = load_t17(s) in
  let s2 = run_validate(s1, 22) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 527, got);
fn load_t18(s:ints) -> ints =
  let s0 = wr(s, 0, 35) in
  let s1 = wr(s0, 1, 32) in
  let s2 = wr(s1, 2, 99) in
  let s3 = wr(s2, 3, 111) in
  let s4 = wr(s3, 4, 109) in
  let s5 = wr(s4, 5, 109) in
  let s6 = wr(s5, 6, 101) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 116) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 59) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 115) in
  let s13 = wr(s12, 13, 101) in
  let s14 = wr(s13, 14, 109) in
  let s15 = wr(s14, 15, 105) in
  let s16 = wr(s15, 16, 10) in
  let s17 = wr(s16, 17, 91) in
  let s18 = wr(s17, 18, 70) in
  let s19 = wr(s18, 19, 79) in
  let s20 = wr(s19, 20, 82) in
  let s21 = wr(s20, 21, 77) in
  let s22 = wr(s21, 22, 65) in
  let s23 = wr(s22, 23, 84) in
  let s24 = wr(s23, 24, 93) in
  let s25 = wr(s24, 25, 10) in
  let s26 = wr(s25, 26, 109) in
  let s27 = wr(s26, 27, 97) in
  let s28 = wr(s27, 28, 120) in
  let s29 = wr(s28, 29, 45) in
  let s30 = wr(s29, 30, 108) in
  let s31 = wr(s30, 31, 105) in
  let s32 = wr(s31, 32, 110) in
  let s33 = wr(s32, 33, 101) in
  let s34 = wr(s33, 34, 45) in
  let s35 = wr(s34, 35, 108) in
  let s36 = wr(s35, 36, 101) in
  let s37 = wr(s36, 37, 110) in
  let s38 = wr(s37, 38, 103) in
  let s39 = wr(s38, 39, 116) in
  let s40 = wr(s39, 40, 104) in
  let s41 = wr(s40, 41, 32) in
  let s42 = wr(s41, 42, 61) in
  let s43 = wr(s42, 43, 32) in
  let s44 = wr(s43, 44, 56) in
  let s45 = wr(s44, 45, 56) in
  let s46 = wr(s45, 46, 10) in
  s46;
fn run_t18(s:ints) -> ints =
  let s1 = load_t18(s) in
  let s2 = run_validate(s1, 47) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 528, got);
fn load_t19(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 13) in
  let s7 = wr(s6, 7, 10) in
  let s8 = wr(s7, 8, 106) in
  let s9 = wr(s8, 9, 111) in
  let s10 = wr(s9, 10, 98) in
  let s11 = wr(s10, 11, 115) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 61) in
  let s14 = wr(s13, 14, 32) in
  let s15 = wr(s14, 15, 48) in
  let s16 = wr(s15, 16, 13) in
  let s17 = wr(s16, 17, 10) in
  let s18 = wr(s17, 18, 91) in
  let s19 = wr(s18, 19, 82) in
  let s20 = wr(s19, 20, 69) in
  let s21 = wr(s20, 21, 80) in
  let s22 = wr(s21, 22, 79) in
  let s23 = wr(s22, 23, 82) in
  let s24 = wr(s23, 24, 84) in
  let s25 = wr(s24, 25, 83) in
  let s26 = wr(s25, 26, 93) in
  let s27 = wr(s26, 27, 13) in
  let s28 = wr(s27, 28, 10) in
  let s29 = wr(s28, 29, 114) in
  let s30 = wr(s29, 30, 101) in
  let s31 = wr(s30, 31, 112) in
  let s32 = wr(s31, 32, 111) in
  let s33 = wr(s32, 33, 114) in
  let s34 = wr(s33, 34, 116) in
  let s35 = wr(s34, 35, 115) in
  let s36 = wr(s35, 36, 32) in
  let s37 = wr(s36, 37, 61) in
  let s38 = wr(s37, 38, 32) in
  let s39 = wr(s38, 39, 48) in
  let s40 = wr(s39, 40, 13) in
  let s41 = wr(s40, 41, 10) in
  s41;
fn run_t19(s:ints) -> ints =
  let s1 = load_t19(s) in
  let s2 = run_validate(s1, 42) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 529, got);
fn load_t20(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 70) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 77) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 120) in
  let s12 = wr(s11, 12, 45) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 105) in
  let s15 = wr(s14, 15, 110) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 45) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 104) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 61) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 49) in
  let s28 = wr(s27, 28, 48) in
  let s29 = wr(s28, 29, 48) in
  s29;
fn run_t20(s:ints) -> ints =
  let s1 = load_t20(s) in
  let s2 = run_validate(s1, 30) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 530, got);
fn load_t21(s:ints) -> ints =
  let s0 = wr(s, 0, 32) in
  let s1 = wr(s0, 1, 32) in
  let s2 = wr(s1, 2, 91) in
  let s3 = wr(s2, 3, 77) in
  let s4 = wr(s3, 4, 65) in
  let s5 = wr(s4, 5, 73) in
  let s6 = wr(s5, 6, 78) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 32) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 10) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 32) in
  let s13 = wr(s12, 13, 106) in
  let s14 = wr(s13, 14, 111) in
  let s15 = wr(s14, 15, 98) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 49) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 10) in
  s23;
fn run_t21(s:ints) -> ints =
  let s1 = load_t21(s) in
  let s2 = run_validate(s1, 24) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 531, got);
fn load_t22(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 50) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 91) in
  let s17 = wr(s16, 17, 77) in
  let s18 = wr(s17, 18, 65) in
  let s19 = wr(s18, 19, 83) in
  let s20 = wr(s19, 20, 84) in
  let s21 = wr(s20, 21, 69) in
  let s22 = wr(s21, 22, 82) in
  let s23 = wr(s22, 23, 93) in
  let s24 = wr(s23, 24, 10) in
  let s25 = wr(s24, 25, 106) in
  let s26 = wr(s25, 26, 111) in
  let s27 = wr(s26, 27, 98) in
  let s28 = wr(s27, 28, 115) in
  let s29 = wr(s28, 29, 32) in
  let s30 = wr(s29, 30, 61) in
  let s31 = wr(s30, 31, 32) in
  let s32 = wr(s31, 32, 52) in
  let s33 = wr(s32, 33, 10) in
  s33;
fn run_t22(s:ints) -> ints =
  let s1 = load_t22(s) in
  let s2 = run_validate(s1, 34) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 532, got);
fn load_t23(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 70) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 77) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 120) in
  let s12 = wr(s11, 12, 45) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 105) in
  let s15 = wr(s14, 15, 110) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 45) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 104) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 61) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 49) in
  let s28 = wr(s27, 28, 48) in
  let s29 = wr(s28, 29, 48) in
  let s30 = wr(s29, 30, 48) in
  let s31 = wr(s30, 31, 10) in
  s31;
fn run_t23(s:ints) -> ints =
  let s1 = load_t23(s) in
  let s2 = run_validate(s1, 32) in
  let got = rd(s2, 400) in
  let ok = (got == 0) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 533, got);
fn load_t24(s:ints) -> ints =
  s;
fn run_t24(s:ints) -> ints =
  let s1 = load_t24(s) in
  let s2 = run_validate(s1, 0) in
  let got = rd(s2, 400) in
  let ok = (got == 11) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 534, got);
fn load_t25(s:ints) -> ints =
  let s0 = wr(s, 0, 32) in
  let s1 = wr(s0, 1, 32) in
  let s2 = wr(s1, 2, 32) in
  let s3 = wr(s2, 3, 10) in
  let s4 = wr(s3, 4, 9) in
  let s5 = wr(s4, 5, 10) in
  s5;
fn run_t25(s:ints) -> ints =
  let s1 = load_t25(s) in
  let s2 = run_validate(s1, 6) in
  let got = rd(s2, 400) in
  let ok = (got == 11) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 535, got);
fn load_t26(s:ints) -> ints =
  let s0 = wr(s, 0, 35) in
  let s1 = wr(s0, 1, 32) in
  let s2 = wr(s1, 2, 111) in
  let s3 = wr(s2, 3, 110) in
  let s4 = wr(s3, 4, 108) in
  let s5 = wr(s4, 5, 121) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 99) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 109) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 110) in
  let s13 = wr(s12, 13, 116) in
  let s14 = wr(s13, 14, 10) in
  let s15 = wr(s14, 15, 59) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 111) in
  let s18 = wr(s17, 18, 110) in
  let s19 = wr(s18, 19, 108) in
  let s20 = wr(s19, 20, 121) in
  let s21 = wr(s20, 21, 32) in
  let s22 = wr(s21, 22, 115) in
  let s23 = wr(s22, 23, 101) in
  let s24 = wr(s23, 24, 109) in
  let s25 = wr(s24, 25, 105) in
  let s26 = wr(s25, 26, 10) in
  s26;
fn run_t26(s:ints) -> ints =
  let s1 = load_t26(s) in
  let s2 = run_validate(s1, 27) in
  let got = rd(s2, 400) in
  let ok = (got == 11) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 536, got);
fn load_t27(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 105) in
  let s8 = wr(s7, 8, 103) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 111) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 0) in
  let s18 = wr(s17, 18, 98) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn run_t27(s:ints) -> ints =
  let s1 = load_t27(s) in
  let s2 = run_validate(s1, 20) in
  let got = rd(s2, 400) in
  let ok = (got == 1) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 537, got);
fn load_t28(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 105) in
  let s8 = wr(s7, 8, 103) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 111) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 8) in
  let s18 = wr(s17, 18, 98) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn run_t28(s:ints) -> ints =
  let s1 = load_t28(s) in
  let s2 = run_validate(s1, 20) in
  let got = rd(s2, 400) in
  let ok = (got == 1) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 538, got);
fn load_t29(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 105) in
  let s8 = wr(s7, 8, 103) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 111) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 97) in
  let s17 = wr(s16, 17, 127) in
  let s18 = wr(s17, 18, 98) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn run_t29(s:ints) -> ints =
  let s1 = load_t29(s) in
  let s2 = run_validate(s1, 20) in
  let got = rd(s2, 400) in
  let ok = (got == 1) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 539, got);
fn load_t30(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 13) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 49) in
  let s15 = wr(s14, 15, 10) in
  s15;
fn run_t30(s:ints) -> ints =
  let s1 = load_t30(s) in
  let s2 = run_validate(s1, 16) in
  let got = rd(s2, 400) in
  let ok = (got == 2) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 540, got);
fn load_t31(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 49) in
  let s15 = wr(s14, 15, 13) in
  s15;
fn run_t31(s:ints) -> ints =
  let s1 = load_t31(s) in
  let s2 = run_validate(s1, 16) in
  let got = rd(s2, 400) in
  let ok = (got == 2) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 541, got);
fn load_t32(s:ints) -> ints =
  let s0 = wr(s, 0, 13) in
  s0;
fn run_t32(s:ints) -> ints =
  let s1 = load_t32(s) in
  let s2 = run_validate(s1, 1) in
  let got = rd(s2, 400) in
  let ok = (got == 2) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 542, got);
fn load_t33(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 93) in
  let s2 = wr(s1, 2, 10) in
  s2;
fn run_t33(s:ints) -> ints =
  let s1 = load_t33(s) in
  let s2 = run_validate(s1, 3) in
  let got = rd(s2, 400) in
  let ok = (got == 3) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 543, got);
fn load_t34(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 10) in
  s5;
fn run_t34(s:ints) -> ints =
  let s1 = load_t34(s) in
  let s2 = run_validate(s1, 6) in
  let got = rd(s2, 400) in
  let ok = (got == 3) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 544, got);
fn load_t35(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 117) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 107) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn run_t35(s:ints) -> ints =
  let s1 = load_t35(s) in
  let s2 = run_validate(s1, 12) in
  let got = rd(s2, 400) in
  let ok = (got == 3) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 545, got);
fn load_t36(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 102) in
  let s2 = wr(s1, 2, 108) in
  let s3 = wr(s2, 3, 97) in
  let s4 = wr(s3, 4, 107) in
  let s5 = wr(s4, 5, 101) in
  let s6 = wr(s5, 6, 56) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  s8;
fn run_t36(s:ints) -> ints =
  let s1 = load_t36(s) in
  let s2 = run_validate(s1, 9) in
  let got = rd(s2, 400) in
  let ok = (got == 4) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 546, got);
fn load_t37(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 83) in
  let s4 = wr(s3, 4, 83) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 71) in
  let s7 = wr(s6, 7, 69) in
  let s8 = wr(s7, 8, 83) in
  let s9 = wr(s8, 9, 32) in
  let s10 = wr(s9, 10, 32) in
  let s11 = wr(s10, 11, 67) in
  let s12 = wr(s11, 12, 79) in
  let s13 = wr(s12, 13, 78) in
  let s14 = wr(s13, 14, 84) in
  let s15 = wr(s14, 15, 82) in
  let s16 = wr(s15, 16, 79) in
  let s17 = wr(s16, 17, 76) in
  let s18 = wr(s17, 18, 93) in
  let s19 = wr(s18, 19, 10) in
  s19;
fn run_t37(s:ints) -> ints =
  let s1 = load_t37(s) in
  let s2 = run_validate(s1, 20) in
  let got = rd(s2, 400) in
  let ok = (got == 4) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 547, got);
fn load_t38(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 85) in
  let s2 = wr(s1, 2, 78) in
  let s3 = wr(s2, 3, 75) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 79) in
  let s6 = wr(s5, 6, 87) in
  let s7 = wr(s6, 7, 78) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  s9;
fn run_t38(s:ints) -> ints =
  let s1 = load_t38(s) in
  let s2 = run_validate(s1, 10) in
  let got = rd(s2, 400) in
  let ok = (got == 4) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 548, got);
fn load_t39(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 49) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 91) in
  let s17 = wr(s16, 17, 77) in
  let s18 = wr(s17, 18, 65) in
  let s19 = wr(s18, 19, 73) in
  let s20 = wr(s19, 20, 78) in
  let s21 = wr(s20, 21, 93) in
  let s22 = wr(s21, 22, 10) in
  s22;
fn run_t39(s:ints) -> ints =
  let s1 = load_t39(s) in
  let s2 = run_validate(s1, 23) in
  let got = rd(s2, 400) in
  let ok = (got == 5) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 549, got);
fn load_t40(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 70) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 77) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 91) in
  let s10 = wr(s9, 10, 82) in
  let s11 = wr(s10, 11, 69) in
  let s12 = wr(s11, 12, 80) in
  let s13 = wr(s12, 13, 79) in
  let s14 = wr(s13, 14, 82) in
  let s15 = wr(s14, 15, 84) in
  let s16 = wr(s15, 16, 83) in
  let s17 = wr(s16, 17, 93) in
  let s18 = wr(s17, 18, 10) in
  let s19 = wr(s18, 19, 91) in
  let s20 = wr(s19, 20, 70) in
  let s21 = wr(s20, 21, 79) in
  let s22 = wr(s21, 22, 82) in
  let s23 = wr(s22, 23, 77) in
  let s24 = wr(s23, 24, 65) in
  let s25 = wr(s24, 25, 84) in
  let s26 = wr(s25, 26, 93) in
  let s27 = wr(s26, 27, 10) in
  s27;
fn run_t40(s:ints) -> ints =
  let s1 = load_t40(s) in
  let s2 = run_validate(s1, 28) in
  let got = rd(s2, 400) in
  let ok = (got == 5) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 550, got);
fn load_t41(s:ints) -> ints =
  let s0 = wr(s, 0, 106) in
  let s1 = wr(s0, 1, 111) in
  let s2 = wr(s1, 2, 98) in
  let s3 = wr(s2, 3, 115) in
  let s4 = wr(s3, 4, 32) in
  let s5 = wr(s4, 5, 61) in
  let s6 = wr(s5, 6, 32) in
  let s7 = wr(s6, 7, 49) in
  let s8 = wr(s7, 8, 10) in
  s8;
fn run_t41(s:ints) -> ints =
  let s1 = load_t41(s) in
  let s2 = run_validate(s1, 9) in
  let got = rd(s2, 400) in
  let ok = (got == 6) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 551, got);
fn load_t42(s:ints) -> ints =
  let s0 = wr(s, 0, 111) in
  let s1 = wr(s0, 1, 114) in
  let s2 = wr(s1, 2, 112) in
  let s3 = wr(s2, 3, 104) in
  let s4 = wr(s3, 4, 97) in
  let s5 = wr(s4, 5, 110) in
  let s6 = wr(s5, 6, 10) in
  s6;
fn run_t42(s:ints) -> ints =
  let s1 = load_t42(s) in
  let s2 = run_validate(s1, 7) in
  let got = rd(s2, 400) in
  let ok = (got == 6) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 552, got);
fn load_t43(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 10) in
  s11;
fn run_t43(s:ints) -> ints =
  let s1 = load_t43(s) in
  let s2 = run_validate(s1, 12) in
  let got = rd(s2, 400) in
  let ok = (got == 7) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 553, got);
fn load_t44(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 105) in
  let s8 = wr(s7, 8, 103) in
  let s9 = wr(s8, 9, 110) in
  let s10 = wr(s9, 10, 111) in
  let s11 = wr(s10, 11, 114) in
  let s12 = wr(s11, 12, 101) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 61) in
  let s15 = wr(s14, 15, 32) in
  let s16 = wr(s15, 16, 32) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 10) in
  s18;
fn run_t44(s:ints) -> ints =
  let s1 = load_t44(s) in
  let s2 = run_validate(s1, 19) in
  let got = rd(s2, 400) in
  let ok = (got == 7) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 554, got);
fn load_t45(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 110) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 95) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 117) in
  let s12 = wr(s11, 12, 99) in
  let s13 = wr(s12, 13, 104) in
  let s14 = wr(s13, 14, 95) in
  let s15 = wr(s14, 15, 107) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 121) in
  let s18 = wr(s17, 18, 32) in
  let s19 = wr(s18, 19, 61) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 49) in
  let s22 = wr(s21, 22, 10) in
  s22;
fn run_t45(s:ints) -> ints =
  let s1 = load_t45(s) in
  let s2 = run_validate(s1, 23) in
  let got = rd(s2, 400) in
  let ok = (got == 8) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 555, got);
fn load_t46(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 49) in
  let s15 = wr(s14, 15, 10) in
  let s16 = wr(s15, 16, 106) in
  let s17 = wr(s16, 17, 111) in
  let s18 = wr(s17, 18, 98) in
  let s19 = wr(s18, 19, 115) in
  let s20 = wr(s19, 20, 32) in
  let s21 = wr(s20, 21, 61) in
  let s22 = wr(s21, 22, 32) in
  let s23 = wr(s22, 23, 50) in
  let s24 = wr(s23, 24, 10) in
  s24;
fn run_t46(s:ints) -> ints =
  let s1 = load_t46(s) in
  let s2 = run_validate(s1, 25) in
  let got = rd(s2, 400) in
  let ok = (got == 9) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 556, got);
fn load_t47(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 82) in
  let s2 = wr(s1, 2, 69) in
  let s3 = wr(s2, 3, 80) in
  let s4 = wr(s3, 4, 79) in
  let s5 = wr(s4, 5, 82) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 83) in
  let s8 = wr(s7, 8, 93) in
  let s9 = wr(s8, 9, 10) in
  let s10 = wr(s9, 10, 114) in
  let s11 = wr(s10, 11, 101) in
  let s12 = wr(s11, 12, 112) in
  let s13 = wr(s12, 13, 111) in
  let s14 = wr(s13, 14, 114) in
  let s15 = wr(s14, 15, 116) in
  let s16 = wr(s15, 16, 115) in
  let s17 = wr(s16, 17, 32) in
  let s18 = wr(s17, 18, 61) in
  let s19 = wr(s18, 19, 32) in
  let s20 = wr(s19, 20, 109) in
  let s21 = wr(s20, 21, 97) in
  let s22 = wr(s21, 22, 121) in
  let s23 = wr(s22, 23, 98) in
  let s24 = wr(s23, 24, 101) in
  let s25 = wr(s24, 25, 10) in
  s25;
fn run_t47(s:ints) -> ints =
  let s1 = load_t47(s) in
  let s2 = run_validate(s1, 26) in
  let got = rd(s2, 400) in
  let ok = (got == 10) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 557, got);
fn load_t48(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 70) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 77) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 120) in
  let s12 = wr(s11, 12, 45) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 105) in
  let s15 = wr(s14, 15, 110) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 45) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 104) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 61) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 48) in
  let s28 = wr(s27, 28, 10) in
  s28;
fn run_t48(s:ints) -> ints =
  let s1 = load_t48(s) in
  let s2 = run_validate(s1, 29) in
  let got = rd(s2, 400) in
  let ok = (got == 13) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 558, got);
fn load_t49(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 70) in
  let s2 = wr(s1, 2, 79) in
  let s3 = wr(s2, 3, 82) in
  let s4 = wr(s3, 4, 77) in
  let s5 = wr(s4, 5, 65) in
  let s6 = wr(s5, 6, 84) in
  let s7 = wr(s6, 7, 93) in
  let s8 = wr(s7, 8, 10) in
  let s9 = wr(s8, 9, 109) in
  let s10 = wr(s9, 10, 97) in
  let s11 = wr(s10, 11, 120) in
  let s12 = wr(s11, 12, 45) in
  let s13 = wr(s12, 13, 108) in
  let s14 = wr(s13, 14, 105) in
  let s15 = wr(s14, 15, 110) in
  let s16 = wr(s15, 16, 101) in
  let s17 = wr(s16, 17, 45) in
  let s18 = wr(s17, 18, 108) in
  let s19 = wr(s18, 19, 101) in
  let s20 = wr(s19, 20, 110) in
  let s21 = wr(s20, 21, 103) in
  let s22 = wr(s21, 22, 116) in
  let s23 = wr(s22, 23, 104) in
  let s24 = wr(s23, 24, 32) in
  let s25 = wr(s24, 25, 61) in
  let s26 = wr(s25, 26, 32) in
  let s27 = wr(s26, 27, 49) in
  let s28 = wr(s27, 28, 48) in
  let s29 = wr(s28, 29, 48) in
  let s30 = wr(s29, 30, 49) in
  let s31 = wr(s30, 31, 10) in
  s31;
fn run_t49(s:ints) -> ints =
  let s1 = load_t49(s) in
  let s2 = run_validate(s1, 32) in
  let got = rd(s2, 400) in
  let ok = (got == 13) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 559, got);
fn load_t50(s:ints) -> ints =
  let s0 = wr(s, 0, 91) in
  let s1 = wr(s0, 1, 77) in
  let s2 = wr(s1, 2, 65) in
  let s3 = wr(s2, 3, 73) in
  let s4 = wr(s3, 4, 78) in
  let s5 = wr(s4, 5, 93) in
  let s6 = wr(s5, 6, 10) in
  let s7 = wr(s6, 7, 106) in
  let s8 = wr(s7, 8, 111) in
  let s9 = wr(s8, 9, 98) in
  let s10 = wr(s9, 10, 115) in
  let s11 = wr(s10, 11, 32) in
  let s12 = wr(s11, 12, 61) in
  let s13 = wr(s12, 13, 32) in
  let s14 = wr(s13, 14, 97) in
  let s15 = wr(s14, 15, 98) in
  let s16 = wr(s15, 16, 99) in
  let s17 = wr(s16, 17, 10) in
  s17;
fn run_t50(s:ints) -> ints =
  let s1 = load_t50(s) in
  let s2 = run_validate(s1, 18) in
  let got = rd(s2, 400) in
  let ok = (got == 13) ? 1 : 0 in
  let pc = rd(s2, 500) + ok in
  let fc = rd(s2, 501) + (1 - ok) in
  let s3 = wr(s2, 500, pc) in
  let s4 = wr(s3, 501, fc) in
  wr(s4, 560, got);
fn main(inp:ints) -> ints =
  let s0 = wr(inp, 500, 0) in
  let s1 = wr(s0, 501, 0) in
  let t0 = run_t0(s1) in
  let t1 = run_t1(t0) in
  let t2 = run_t2(t1) in
  let t3 = run_t3(t2) in
  let t4 = run_t4(t3) in
  let t5 = run_t5(t4) in
  let t6 = run_t6(t5) in
  let t7 = run_t7(t6) in
  let t8 = run_t8(t7) in
  let t9 = run_t9(t8) in
  let t10 = run_t10(t9) in
  let t11 = run_t11(t10) in
  let t12 = run_t12(t11) in
  let t13 = run_t13(t12) in
  let t14 = run_t14(t13) in
  let t15 = run_t15(t14) in
  let t16 = run_t16(t15) in
  let t17 = run_t17(t16) in
  let t18 = run_t18(t17) in
  let t19 = run_t19(t18) in
  let t20 = run_t20(t19) in
  let t21 = run_t21(t20) in
  let t22 = run_t22(t21) in
  let t23 = run_t23(t22) in
  let t24 = run_t24(t23) in
  let t25 = run_t25(t24) in
  let t26 = run_t26(t25) in
  let t27 = run_t27(t26) in
  let t28 = run_t28(t27) in
  let t29 = run_t29(t28) in
  let t30 = run_t30(t29) in
  let t31 = run_t31(t30) in
  let t32 = run_t32(t31) in
  let t33 = run_t33(t32) in
  let t34 = run_t34(t33) in
  let t35 = run_t35(t34) in
  let t36 = run_t36(t35) in
  let t37 = run_t37(t36) in
  let t38 = run_t38(t37) in
  let t39 = run_t39(t38) in
  let t40 = run_t40(t39) in
  let t41 = run_t41(t40) in
  let t42 = run_t42(t41) in
  let t43 = run_t43(t42) in
  let t44 = run_t44(t43) in
  let t45 = run_t45(t44) in
  let t46 = run_t46(t45) in
  let t47 = run_t47(t46) in
  let t48 = run_t48(t47) in
  let t49 = run_t49(t48) in
  let t50 = run_t50(t49) in
  let pc = rd(t50, 500) in
  let fc = rd(t50, 501) in
  let r0 = wr(t50, 0, 1347898450) in
  let r1 = wr(r0, 1, 1) in
  let r2 = wr(r1, 2, fc) in
  let r3 = wr(r2, 3, pc) in
  let r4 = wr(r3, 4, 51) in
  let r5 = wr(r4, 5, pc) in
  let r6 = wr(r5, 6, 4) in
  let r7 = wr(r6, 7, 16) in
  r7;
