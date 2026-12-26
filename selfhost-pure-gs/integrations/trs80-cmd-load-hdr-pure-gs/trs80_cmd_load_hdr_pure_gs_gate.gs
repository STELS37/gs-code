// TRS-80 /CMD Load Module Entry Stream Validator (Pure-GS zero-libc)
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts, no reserved keyword 'record'.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_512(s:ints) -> ints = iterate(__l_clr, 512, s, 0);

fn is_pr(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn step_name_byte(s:ints) -> ints =
  let pos = r(s, 7804) in
  let nend = r(s, 7808) in
  pos >= nend ? w(s, 7807, 0) :
  (is_pr(r(s, pos)) == 0 ? w(s, 7800, 6) : w(s, 7804, pos + 1));

fn handle_05_ok(s:ints, pos:int, lb:int) -> ints =
  let s1 = w(s, 7802, r(s, 7802) + 1) in
  let s2 = w(s1, 7804, pos + 2) in
  let s3 = w(s2, 7807, 1) in
  w(s3, 7808, pos + 2 + lb);

fn handle_05(s:ints, pos:int, lb:int, blen:int) -> ints =
  (lb == 0 || lb > 64) ? w(s, 7800, 4) :
  (pos + 2 + lb > blen ? w(s, 7800, 5) : handle_05_ok(s, pos, lb));

fn handle_01_ok(s:ints, pos:int, eff:int) -> ints =
  let s1 = w(s, 7801, r(s, 7801) + 1) in
  w(s1, 7804, pos + 2 + eff);

fn handle_01(s:ints, pos:int, lb:int, blen:int) -> ints =
  let eff = lb == 0 ? 256 : lb in
  eff < 2 ? w(s, 7800, 7) :
  (pos + 2 + eff > blen ? w(s, 7800, 8) : handle_01_ok(s, pos, eff));

fn handle_02_ok(s:ints, pos:int) -> ints =
  let s1 = w(s, 7803, 1) in
  let s2 = w(s1, 7805, 1) in
  w(s2, 7804, pos + 4);

fn handle_02(s:ints, pos:int, lb:int, blen:int) -> ints =
  lb != 2 ? w(s, 7800, 9) :
  (pos + 4 > blen ? w(s, 7800, 10) : handle_02_ok(s, pos));

fn handle_1f(s:ints, pos:int, lb:int, blen:int) -> ints =
  pos + 2 + lb > blen ? w(s, 7800, 11) :
  w(s, 7804, pos + 2 + lb);

fn dispatch_entry(s:ints, pos:int, blen:int) -> ints =
  let t = r(s, pos) in
  let lb = r(s, pos + 1) in
  t == 5 ? handle_05(s, pos, lb, blen) :
  (t == 1 ? handle_01(s, pos, lb, blen) :
  (t == 2 ? handle_02(s, pos, lb, blen) :
  (t == 31 ? handle_1f(s, pos, lb, blen) : w(s, 7800, 3))));

fn step_entry(s:ints) -> ints =
  let pos = r(s, 7804) in
  let blen = r(s, 7806) in
  pos >= blen ? w(s, 7805, 1) :
  (pos + 2 > blen ? w(s, 7800, 2) : dispatch_entry(s, pos, blen));

fn __l_step(s:ints, i:int, ctx:int) -> ints =
  (r(s, 7800) != 0 || r(s, 7805) != 0) ? s :
  (r(s, 7807) != 0 ? step_name_byte(s) : step_entry(s));

fn finalize_stream(s:ints) -> ints =
  r(s, 7800) != 0 ? s :
  (r(s, 7801) == 0 ? w(s, 7800, 12) :
  (r(s, 7803) == 0 ? w(s, 7800, 13) : s));

fn run_cmd_loop(s:ints) -> ints =
  let s1 = iterate(__l_step, 160, s, 0) in
  finalize_stream(s1);

fn parse_cmd(s:ints, blen:int) -> ints =
  let s0 = w(s, 7800, 0) in
  let s1 = w(s0, 7801, 0) in
  let s2 = w(s1, 7802, 0) in
  let s3 = w(s2, 7803, 0) in
  let s4 = w(s3, 7804, 0) in
  let s5 = w(s4, 7805, 0) in
  let s6 = w(s5, 7806, blen) in
  let s7 = w(s6, 7807, 0) in
  let s8 = w(s7, 7808, 0) in
  blen == 0 ? w(s8, 7800, 1) : run_cmd_loop(s8);

fn build_valid_cmd(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 5) in let s2 = w(s1, 1, 4) in
  let s3 = w(s2, 2, 84) in let s4 = w(s3, 3, 69) in let s5 = w(s4, 4, 83) in let s6 = w(s5, 5, 84) in
  let s7 = w(s6, 6, 1) in let s8 = w(s7, 7, 4) in
  let s9 = w(s8, 8, 0) in let s10 = w(s9, 9, 80) in let s11 = w(s10, 10, 170) in let s12 = w(s11, 11, 187) in
  let s13 = w(s12, 12, 2) in let s14 = w(s13, 13, 2) in
  let s15 = w(s14, 14, 0) in w(s15, 15, 80);

fn build_no_hdr(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 1) in let s2 = w(s1, 1, 2) in let s3 = w(s2, 2, 0) in let s4 = w(s3, 3, 80) in
  let s5 = w(s4, 4, 2) in let s6 = w(s5, 5, 2) in let s7 = w(s6, 6, 0) in w(s7, 7, 80);

fn build_with_skip(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 31) in let s2 = w(s1, 1, 2) in let s3 = w(s2, 2, 65) in let s4 = w(s3, 3, 66) in
  let s5 = w(s4, 4, 1) in let s6 = w(s5, 5, 2) in let s7 = w(s6, 6, 0) in let s8 = w(s7, 7, 64) in
  let s9 = w(s8, 8, 1) in let s10 = w(s9, 9, 3) in let s11 = w(s10, 10, 0) in let s12 = w(s11, 11, 80) in let s13 = w(s12, 12, 204) in
  let s14 = w(s13, 13, 2) in let s15 = w(s14, 14, 2) in let s16 = w(s15, 15, 0) in w(s16, 16, 64);

fn build_skip0(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 31) in let s2 = w(s1, 1, 0) in
  let s3 = w(s2, 2, 1) in let s4 = w(s3, 3, 2) in let s5 = w(s4, 4, 0) in let s6 = w(s5, 5, 80) in
  let s7 = w(s6, 6, 2) in let s8 = w(s7, 7, 2) in let s9 = w(s8, 8, 0) in w(s9, 9, 80);

fn build_len0_256(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 1) in let s2 = w(s1, 1, 0) in
  let s3 = w(s2, 258, 2) in let s4 = w(s3, 259, 2) in let s5 = w(s4, 260, 0) in w(s5, 261, 80);

fn build_no_load(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 5) in let s2 = w(s1, 1, 2) in let s3 = w(s2, 2, 65) in let s4 = w(s3, 3, 66) in
  let s5 = w(s4, 4, 2) in let s6 = w(s5, 5, 2) in let s7 = w(s6, 6, 0) in w(s7, 7, 80);

fn build_no_xfer(s:ints) -> ints = build_valid_cmd(s);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints = rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);
fn check_ok_lb(s:ints, tid:int, exp_lb:int) -> ints = rec_test(s, tid, (r(s, 7800) == 0 && r(s, 7801) == exp_lb) ? 1 : 0);

fn t01(s:ints) -> ints = check_ok_lb(parse_cmd(build_valid_cmd(s), 16), 1, 1);
fn t02(s:ints) -> ints = check_ok_lb(parse_cmd(build_no_hdr(s), 8), 2, 1);
fn t03(s:ints) -> ints = check_ok_lb(parse_cmd(build_with_skip(s), 17), 3, 2);
fn t04(s:ints) -> ints = check_ok_lb(parse_cmd(build_len0_256(s), 262), 4, 1);
fn t05(s:ints) -> ints = check_ok_lb(parse_cmd(build_valid_cmd(s), 20), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_cmd(clr_512(s), 0), 6, 1);
fn t07(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 1), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 0, 99), 8), 8, 3);
fn t09(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 0, 0), 8), 9, 3);
fn t10(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 0, 255), 8), 10, 3);
fn t11(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 1, 0), 16), 11, 4);
fn t12(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 1, 65), 16), 12, 4);
fn t13(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 1, 100), 16), 13, 4);
fn t14(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 4), 14, 5);
fn t15(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 5), 15, 5);

fn t16(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 2, 0), 16), 16, 6);
fn t17(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 3, 7), 16), 17, 6);
fn t18(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 4, 127), 16), 18, 6);
fn t19(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 5, 200), 16), 19, 6);
fn t20(s:ints) -> ints = check_ok_lb(parse_cmd(w(build_valid_cmd(s), 2, 32), 16), 20, 1);
fn t21(s:ints) -> ints = check_ok_lb(parse_cmd(w(build_valid_cmd(s), 5, 126), 16), 21, 1);
fn t22(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 1, 1), 8), 22, 7);
fn t23(s:ints) -> ints = check_err(parse_cmd(w(build_valid_cmd(s), 7, 1), 16), 23, 7);
fn t24(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 9), 24, 8);
fn t25(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 11), 25, 8);
fn t26(s:ints) -> ints = check_err(parse_cmd(build_len0_256(s), 257), 26, 8);
fn t27(s:ints) -> ints = check_err(parse_cmd(build_len0_256(s), 100), 27, 8);
fn t28(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 5, 0), 8), 28, 9);
fn t29(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 5, 1), 8), 29, 9);
fn t30(s:ints) -> ints = check_err(parse_cmd(w(build_no_hdr(s), 5, 3), 8), 30, 9);

fn t31(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 14), 31, 10);
fn t32(s:ints) -> ints = check_err(parse_cmd(build_valid_cmd(s), 15), 32, 10);
fn t33(s:ints) -> ints = check_err(parse_cmd(build_no_hdr(s), 6), 33, 10);
fn t34(s:ints) -> ints = check_err(parse_cmd(build_no_hdr(s), 7), 34, 10);
fn t35(s:ints) -> ints = check_err(parse_cmd(build_with_skip(s), 3), 35, 11);
fn t36(s:ints) -> ints = check_err(parse_cmd(w(build_with_skip(s), 1, 20), 17), 36, 11);
fn t37(s:ints) -> ints = check_err(parse_cmd(build_no_load(s), 8), 37, 12);
fn t38(s:ints) -> ints = check_err(parse_cmd(w(w(clr_512(s), 0, 2), 1, 2), 4), 38, 12);
fn t39(s:ints) -> ints = check_err(parse_cmd(build_no_xfer(s), 12), 39, 13);
fn t40(s:ints) -> ints = check_err(parse_cmd(build_no_xfer(s), 6), 40, 12);
fn t41(s:ints) -> ints = check_err(parse_cmd(build_with_skip(s), 4), 41, 12);
fn t42(s:ints) -> ints = check_ok_lb(parse_cmd(w(build_valid_cmd(s), 8, 255), 16), 42, 1);
fn t43(s:ints) -> ints = check_ok_lb(parse_cmd(w(build_valid_cmd(s), 14, 255), 16), 43, 1);
fn t44(s:ints) -> ints = check_ok_lb(parse_cmd(build_skip0(s), 10), 44, 1);

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + ok) in
  (ok == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let gslot = 7936 + (ctx % 256) in
  let ok = r(s, 7943 + start + i) in
  ok == 0 ? w(s, gslot, 0) : s;

fn run_g1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in let s5 = t05(s4) in
  let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in
  let s11 = t11(s10) in let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in t15(s14);

fn run_g2(s:ints) -> ints =
  let s16 = t16(s) in let s17 = t17(s16) in let s18 = t18(s17) in let s19 = t19(s18) in let s20 = t20(s19) in
  let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in let s24 = t24(s23) in let s25 = t25(s24) in
  let s26 = t26(s25) in let s27 = t27(s26) in let s28 = t28(s27) in let s29 = t29(s28) in t30(s29);

fn run_g3(s:ints) -> ints =
  let s31 = t31(s) in let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in let s35 = t35(s34) in
  let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in let s40 = t40(s39) in
  let s41 = t41(s40) in let s42 = t42(s41) in let s43 = t43(s42) in t44(s43);

fn finalize(s:ints) -> ints =
  let a1 = w(s, 7937, 0) in
  let a2 = w(a1, 7938, 44) in
  let a3 = w(a2, 7939, 0) in
  let a4 = w(a3, 7940, 1) in
  let a5 = w(a4, 7941, 1) in
  let a6 = w(a5, 7942, 1) in
  let a7 = w(a6, 7943, 1414681400) in
  let b1 = iterate(__l_sum_passed, 44, a7, 0) in
  let b2 = iterate(__l_sum_g, 15, b1, 1 * 256 + 4) in
  let b3 = iterate(__l_sum_g, 15, b2, 16 * 256 + 5) in
  let b4 = iterate(__l_sum_g, 14, b3, 31 * 256 + 6) in
  let overall = (r(b4, 7937) == 44 && r(b4, 7940) == 1 && r(b4, 7941) == 1 && r(b4, 7942) == 1) ? 1 : 0 in
  w(b4, 7936, overall);

fn main(s:ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  finalize(s3);
