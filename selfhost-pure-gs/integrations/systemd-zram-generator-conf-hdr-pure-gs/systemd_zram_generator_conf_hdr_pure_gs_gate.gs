// systemd_zram_generator_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 zram-generator.conf(5) INI validator.
// Magic: 0x5a524d31 (1515343153 "ZRM1"), ABI v1, 44 deterministic self-tests.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_key_ch(c:int) -> int = (is_alpha(c) == 1 || is_dig(c) == 1 || c == 45) ? 1 : 0;
fn is_ctrl(c:int) -> int = ((c < 32 && c != 9 && c != 10 && c != 13) || c == 127) ? 1 : 0;
fn hstep(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn kbit(k:int) -> int =
  k == 1 ? 1 : k == 2 ? 2 : k == 3 ? 4 : k == 4 ? 8 :
  k == 5 ? 16 : k == 6 ? 32 : k == 7 ? 64 : k == 8 ? 128 :
  k == 9 ? 256 : 0;

fn bit_set(mask:int, b:int) -> int = (b > 0 && ((mask / b) % 2 == 1)) ? 1 : 0;

fn sbit(idx:int) -> int =
  idx == 0 ? 1 : idx == 1 ? 2 : idx == 2 ? 4 : idx == 3 ? 8 :
  idx == 4 ? 16 : idx == 5 ? 32 : idx == 6 ? 64 : idx == 7 ? 128 :
  idx == 8 ? 256 : idx == 9 ? 512 : 0;

fn key_id(kl:int, kh:int) -> int =
  (kl == 9 && kh == 315593418) ? 1 :
  (kl == 19 && kh == 32832647) ? 2 :
  (kl == 21 && kh == 7858376) ? 3 :
  (kl == 13 && kh == 231276702) ? 4 :
  (kl == 11 && kh == 45838044) ? 5 :
  (kl == 7 && kh == 447323194) ? 6 :
  (kl == 7 && kh == 361137822) ? 7 :
  (kl == 17 && kh == 506345460) ? 8 :
  (kl == 16 && kh == 214489277) ? 9 : 0;

fn algo_ok(vl:int, vh:int) -> int =
  ((vl == 3 && vh == 107681) || (vl == 7 && vh == 125999679) ||
   (vl == 3 && vh == 107622) || (vl == 5 && vh == 103428065) ||
   (vl == 4 && vh == 3748713) || (vl == 7 && vh == 471370795) ||
   (vl == 3 && vh == 55478)) ? 1 : 0;

fn fs_ok(vl:int, vh:int) -> int =
  ((vl == 4 && vh == 3127857) || (vl == 4 && vh == 3127859) ||
   (vl == 3 && vh == 118597) || (vl == 5 && vh == 94073645) ||
   (vl == 4 && vh == 3616483)) ? 1 : 0;

fn reset_val_a(s:ints, k:int) -> ints =
  w(w(w(w(s, 1034, k), 1032, 0), 1033, 0), 1035, 0);
fn reset_val_b(s:ints) -> ints =
  w(w(w(w(s, 1036, 1), 1037, 0), 1038, 0), 1039, 0);

// sec_stage: 0=expect 'z',1='r',2='a',3='m',4=digit,5=done
fn fin_sec(s:ints) -> ints =
  let tl = r(s, 1033) in
  let sd = r(s, 1040) in
  let sm = r(s, 1042) in
  let b = sbit(sd) in
  (tl == 5 && r(s, 1039) == 1 && b > 0 && bit_set(sm, b) == 0) ?
    w(w(w(w(w(s, 1027, 1), 1028, 1), 1041, 0), 1042, sm + b), 1026, 7) :
    w(s, 1025, 0);

fn fin_val(s:ints, k:int) -> ints =
  let vok = r(s, 1036) in
  let vl = r(s, 1037) in
  let th = r(s, 1032) in
  let vn = r(s, 1035) in
  let neg = r(s, 1038) in
  let signed = neg == 1 ? (0 - vn) : vn in
  (k == 1 || k == 2 || k == 7) ? ((vok == 1 && vl >= 1) ? s : w(s, 1025, 0)) :
  k == 3 ? ((vok == 1 && algo_ok(vl, th) == 1) ? s : w(s, 1025, 0)) :
  k == 4 ? ((vok == 1 && vl >= 1 && (neg == 0 || r(s, 1039) == 1) && signed >= -1 && signed <= 32767) ? s : w(s, 1025, 0)) :
  (k == 5 || k == 9) ? ((vok == 1 && vl >= 1 && r(s, 1039) == 1) ? s : w(s, 1025, 0)) :
  k == 6 ? ((vok == 1 && fs_ok(vl, th) == 1) ? s : w(s, 1025, 0)) :
  k == 8 ? ((vok == 1 && vl >= 1 && vn >= 1) ? s : w(s, 1025, 0)) :
  w(s, 1025, 0);

fn fin_line(s:ints, next_m:int) -> ints =
  let m = r(s, 1026) in
  let k = r(s, 1034) in
  (m == 0 || m == 1 || m == 7 || m == 6) ? w(s, 1026, next_m) :
  (m == 4 || m == 8) ? w(fin_val(s, k), 1026, next_m) :
  w(w(s, 1025, 0), 1026, next_m);

fn val_prio_ch(s:ints, c:int) -> ints =
  let vl = r(s, 1037) in
  let vn = r(s, 1035) in
  (vl == 0 && c == 45) ? w(w(s, 1038, 1), 1037, 1) :
  (is_dig(c) == 1 && vl < 7) ?
    w(w(w(s, 1035, vn * 10 + (c - 48)), 1037, vl + 1), 1039, 1) :
  w(s, 1036, 0);

fn val_path_ch(s:ints, c:int) -> ints =
  let vl = r(s, 1037) in
  (vl == 0) ? (c == 47 ? w(w(s, 1039, 1), 1037, 1) : w(s, 1036, 0)) :
  (c > 32 && c <= 126) ? w(s, 1037, vl + 1) : w(s, 1036, 0);

fn val_char(s:ints, k:int, c:int) -> ints =
  let vl = r(s, 1037) in
  let th = r(s, 1032) in
  let vn = r(s, 1035) in
  (k == 1 || k == 2 || k == 7) ? ((c >= 32 && c <= 126) ? w(s, 1037, vl + 1) : w(s, 1036, 0)) :
  (k == 3 || k == 6) ? (c > 32 && c <= 126 ? w(w(s, 1032, hstep(th, c)), 1037, vl + 1) : w(s, 1036, 0)) :
  k == 4 ? val_prio_ch(s, c) :
  (k == 5 || k == 9) ? val_path_ch(s, c) :
  k == 8 ? ((is_dig(c) == 1 && vl < 9) ? w(w(s, 1035, vn * 10 + (c - 48)), 1037, vl + 1) : w(s, 1036, 0)) :
  w(s, 1036, 0);

fn on_key_eq(s:ints) -> ints =
  let sec = r(s, 1027) in
  let kid = key_id(r(s, 1033), r(s, 1032)) in
  let seen = r(s, 1041) in
  let kb = kbit(kid) in
  (sec == 0 || kid == 0 || bit_set(seen, kb) == 1) ? w(s, 1025, 0) :
  w(w(reset_val_b(reset_val_a(s, kid)), 1041, seen + kb), 1026, 4);

fn step_start(s:ints, c:int) -> ints =
  is_ws(c) == 1 ? s :
  (c == 35 || c == 59) ? w(s, 1026, 1) :
  c == 91 ? w(w(w(w(s, 1026, 2), 1033, 0), 1039, 0), 1040, 0) :
  is_key_ch(c) == 1 ? w(w(w(s, 1026, 3), 1032, hstep(0, c)), 1033, 1) :
  w(s, 1025, 0);

fn step_sec(s:ints, c:int) -> ints =
  let tl = r(s, 1033) in
  c == 93 ? fin_sec(s) :
  (tl == 0 && c == 122) ? w(s, 1033, 1) :
  (tl == 1 && c == 114) ? w(s, 1033, 2) :
  (tl == 2 && c == 97) ? w(s, 1033, 3) :
  (tl == 3 && c == 109) ? w(s, 1033, 4) :
  (tl == 4 && is_dig(c) == 1) ? w(w(w(s, 1040, c - 48), 1039, 1), 1033, 5) :
  w(s, 1025, 0);

fn step_key(s:ints, c:int) -> ints =
  let th = r(s, 1032) in
  let tl = r(s, 1033) in
  c == 61 ? on_key_eq(s) :
  is_ws(c) == 1 ? w(s, 1026, 5) :
  is_key_ch(c) == 1 ? w(w(s, 1032, hstep(th, c)), 1033, tl + 1) :
  w(s, 1025, 0);

fn step_in_val(s:ints, c:int) -> ints =
  let vl = r(s, 1037) in
  let k = r(s, 1034) in
  (vl == 0 && is_ws(c) == 1) ? s :
  (k == 1 || k == 2 || k == 7) ? val_char(s, k, c) :
  is_ws(c) == 1 ? w(s, 1026, 8) :
  val_char(s, k, c);

fn step_active(s:ints, c:int) -> ints =
  let m = r(s, 1026) in
  c == 10 ? fin_line(s, 0) :
  c == 13 ? fin_line(s, 6) :
  m == 0 ? step_start(s, c) :
  m == 1 ? s :
  m == 2 ? step_sec(s, c) :
  m == 7 ? (is_ws(c) == 1 ? s : w(s, 1025, 0)) :
  m == 3 ? step_key(s, c) :
  m == 5 ? (c == 61 ? on_key_eq(s) : (is_ws(c) == 1 ? s : w(s, 1025, 0))) :
  m == 4 ? step_in_val(s, c) :
  m == 8 ? (is_ws(c) == 1 ? s : w(s, 1025, 0)) :
  w(s, 1025, 0);

fn step_byte(s:ints, i:int, dummy:int) -> ints =
  let c = r(s, i) in
  let m = r(s, 1026) in
  is_ctrl(c) == 1 ? w(s, 1025, 0) :
  m == 6 ? (c == 10 ? w(s, 1026, 0) : step_active(w(s, 1026, 0), c)) :
  step_active(s, c);

fn init_a(s:ints) -> ints = w(w(w(w(s, 1025, 1), 1026, 0), 1027, 0), 1028, 0);
fn init_b(s:ints) -> ints = w(w(w(w(s, 1032, 0), 1033, 0), 1034, 0), 1041, 0);
fn init_parse(s:ints) -> ints = w(init_b(init_a(s)), 1042, 0);

fn rec_flag(s:ints, idx:int, ok:int) -> ints =
  let slot = 7944 + idx - 1 in
  ok == 1 ? inc(w(s, slot, 1), 7937) : w(w(s, slot, 0), 7939, idx);

fn rec_eof(s:ints, idx:int, want:int) -> ints =
  let s1 = fin_line(s, 0) in
  let ok = (r(s1, 1025) == 1 && r(s1, 1028) == 1) ? 1 : 0 in
  rec_flag(s1, idx, ok == want ? 1 : 0);

fn chk(s:ints, idx:int, want:int) -> ints =
  let n = r(s, 1024) in
  (n == 0 || n > 256) ? rec_flag(s, idx, want == 0 ? 1 : 0) :
  rec_eof(iterate(step_byte, n, init_parse(s), 0), idx, want);

fn clr(s:ints) -> ints = w(s, 1024, 0);
fn pb(s:ints, c:int) -> ints = let p = r(s, 1024) in w(w(s, p, c), 1024, p + 1);
fn ap4(s:ints, a:int, b:int, c:int, d:int) -> ints = pb(pb(pb(pb(s, a), b), c), d);
fn ap8(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  ap4(ap4(s, a, b, c, d), e, f, g, h);
fn pnl(s:ints) -> ints = pb(s, 10);
fn pcrlf(s:ints) -> ints = pb(pb(s, 13), 10);

fn p_zram0(s:ints) -> ints = pb(pb(pb(ap4(s, 91, 122, 114, 97), 109), 48), 93);
fn p_zram1(s:ints) -> ints = pb(pb(pb(ap4(s, 91, 122, 114, 97), 109), 49), 93);
fn p_zram9(s:ints) -> ints = pb(pb(pb(ap4(s, 91, 122, 114, 97), 109), 57), 93);
fn p_sz_eq(s:ints) -> ints = pb(pb(ap8(s, 122, 114, 97, 109, 45, 115, 105, 122), 101), 61);
fn p_alg_eq(s:ints) -> ints = ap4(ap8(ap8(s, 99, 111, 109, 112, 114, 101, 115, 115), 105, 111, 110, 45, 97, 108, 103, 111), 114, 105, 116, 104);
fn p_alg_eq2(s:ints) -> ints = pb(pb(p_alg_eq(s), 109), 61);
fn p_pri_eq(s:ints) -> ints = ap4(ap8(s, 115, 119, 97, 112, 45, 112, 114, 105), 111, 114, 105, 116);
fn p_pri_eq2(s:ints) -> ints = pb(pb(p_pri_eq(s), 121), 61);
fn p_mp_eq(s:ints) -> ints = ap4(ap8(s, 109, 111, 117, 110, 116, 45, 112, 111), 105, 110, 116, 61);
fn p_fs_eq(s:ints) -> ints = ap8(s, 102, 115, 45, 116, 121, 112, 101, 61);
fn p_opt_eq(s:ints) -> ints = ap8(s, 111, 112, 116, 105, 111, 110, 115, 61);
fn p_hml_eq(s:ints) -> ints = ap8(ap8(s, 104, 111, 115, 116, 45, 109, 101, 109), 111, 114, 121, 45, 108, 105, 109, 105);
fn p_hml_eq2(s:ints) -> ints = pb(pb(p_hml_eq(s), 116), 61);
fn p_wbd_eq(s:ints) -> ints = ap8(ap8(s, 119, 114, 105, 116, 101, 98, 97, 99), 107, 45, 100, 101, 118, 105, 99, 101);
fn p_wbd_eq2(s:ints) -> ints = pb(p_wbd_eq(s), 61);
fn p_rl_eq(s:ints) -> ints = ap4(ap8(ap8(s, 122, 114, 97, 109, 45, 114, 101, 115), 105, 100, 101, 110, 116, 45, 108, 105), 109, 105, 116, 61);

fn bz(s:ints) -> ints = pnl(p_zram0(clr(s)));
fn bsz(s:ints) -> ints = pnl(ap4(p_sz_eq(bz(s)), 52, 48, 57, 54));

fn t1(s:ints) -> ints = chk(bz(s), 1, 1);
fn t2(s:ints) -> ints = chk(bsz(s), 2, 1);
fn t3(s:ints) -> ints = chk(pcrlf(ap4(p_sz_eq(pcrlf(p_zram0(clr(s)))), 52, 48, 57, 54)), 3, 1);
fn t4(s:ints) -> ints = chk(pnl(p_zram1(bsz(s))), 4, 1);
fn t5(s:ints) -> ints = chk(pnl(p_zram9(clr(s))), 5, 1);
fn t6(s:ints) -> ints = chk(pnl(ap4(p_sz_eq(bz(s)), 114, 97, 109, 47)), 6, 1);
fn t7(s:ints) -> ints = chk(pnl(pb(pb(pb(p_alg_eq2(bz(s)), 108), 122), 111)), 7, 1);
fn t8(s:ints) -> ints = chk(pnl(ap8(p_alg_eq2(bz(s)), 108, 122, 111, 45, 114, 108, 101, 10)), 8, 1);
fn t9(s:ints) -> ints = chk(pnl(pb(pb(pb(p_alg_eq2(bz(s)), 108), 122), 52)), 9, 1);
fn t10(s:ints) -> ints = chk(pnl(pb(ap4(p_alg_eq2(bz(s)), 108, 122, 52, 104), 99)), 10, 1);
fn t11(s:ints) -> ints = chk(pnl(ap4(p_alg_eq2(bz(s)), 122, 115, 116, 100)), 11, 1);

fn t12(s:ints) -> ints = chk(pnl(ap8(p_alg_eq2(bz(s)), 100, 101, 102, 108, 97, 116, 101, 10)), 12, 1);
fn t13(s:ints) -> ints = chk(pnl(pb(pb(pb(p_alg_eq2(bz(s)), 56), 52), 50)), 13, 1);
fn t14(s:ints) -> ints = chk(pnl(pb(pb(p_pri_eq2(bz(s)), 45), 49)), 14, 1);
fn t15(s:ints) -> ints = chk(pnl(pb(p_pri_eq2(bz(s)), 48)), 15, 1);
fn t16(s:ints) -> ints = chk(pnl(pb(ap4(p_pri_eq2(bz(s)), 51, 50, 55, 54), 55)), 16, 1);
fn t17(s:ints) -> ints = chk(pnl(ap4(p_mp_eq(bz(s)), 47, 116, 109, 112)), 17, 1);
fn t18(s:ints) -> ints = chk(pnl(ap4(p_fs_eq(bz(s)), 101, 120, 116, 50)), 18, 1);
fn t19(s:ints) -> ints = chk(pnl(ap4(p_fs_eq(bz(s)), 101, 120, 116, 52)), 19, 1);
fn t20(s:ints) -> ints = chk(pnl(pb(pb(pb(p_fs_eq(bz(s)), 120), 102), 115)), 20, 1);
fn t21(s:ints) -> ints = chk(pnl(pb(ap4(p_fs_eq(bz(s)), 98, 116, 114, 102), 115)), 21, 1);
fn t22(s:ints) -> ints = chk(pnl(ap4(p_fs_eq(bz(s)), 118, 102, 97, 116)), 22, 1);

fn t23(s:ints) -> ints = chk(pnl(ap4(p_opt_eq(bz(s)), 109, 111, 100, 101)), 23, 1);
fn t24(s:ints) -> ints = chk(pnl(ap4(p_hml_eq2(bz(s)), 56, 49, 57, 50)), 24, 1);
fn t25(s:ints) -> ints = chk(pnl(ap8(p_wbd_eq2(bz(s)), 47, 100, 101, 118, 47, 115, 100, 97)), 25, 1);
fn t26(s:ints) -> ints = chk(pnl(ap4(p_rl_eq(bz(s)), 50, 48, 52, 56)), 26, 1);
fn t27(s:ints) -> ints = chk(pnl(p_zram0(pnl(pb(pnl(ap4(clr(s), 35, 32, 99, 109)), 59)))), 27, 1);
fn t28(s:ints) -> ints = chk(pnl(ap4(p_sz_eq(pnl(p_zram1(bsz(s)))), 49, 48, 50, 52)), 28, 1);
fn t29(s:ints) -> ints = chk(clr(s), 29, 0);
fn t30(s:ints) -> ints = chk(w(clr(s), 1024, 257), 30, 0);
fn t31(s:ints) -> ints = chk(pnl(ap4(p_sz_eq(clr(s)), 52, 48, 57, 54)), 31, 0);
fn t32(s:ints) -> ints = chk(pnl(ap8(clr(s), 91, 102, 111, 111, 93, 10, 10, 10)), 32, 0);
fn t33(s:ints) -> ints = chk(pnl(p_zram0(bz(s))), 33, 0);

fn t34(s:ints) -> ints = chk(pnl(ap4(p_sz_eq(bsz(s)), 50, 48, 52, 56)), 34, 0);
fn t35(s:ints) -> ints = chk(pnl(ap8(bz(s), 102, 111, 111, 61, 98, 97, 114, 10)), 35, 0);
fn t36(s:ints) -> ints = chk(pnl(ap4(p_alg_eq2(bz(s)), 103, 122, 105, 112)), 36, 0);
fn t37(s:ints) -> ints = chk(pnl(ap4(p_fs_eq(bz(s)), 110, 116, 102, 115)), 37, 0);
fn t38(s:ints) -> ints = chk(pnl(pb(ap4(p_pri_eq2(bz(s)), 51, 50, 55, 54), 56)), 38, 0);
fn t39(s:ints) -> ints = chk(pnl(pb(pb(p_pri_eq2(bz(s)), 45), 50)), 39, 0);
fn t40(s:ints) -> ints = chk(pnl(ap4(p_mp_eq(bz(s)), 114, 101, 108, 47)), 40, 0);
fn t41(s:ints) -> ints = chk(pnl(pb(p_hml_eq2(bz(s)), 48)), 41, 0);
fn t42(s:ints) -> ints = chk(pnl(ap4(p_hml_eq2(bz(s)), 97, 98, 99, 10)), 42, 0);
fn t43(s:ints) -> ints = chk(pnl(ap4(bz(s), 102, 111, 111, 10)), 43, 0);
fn t44(s:ints) -> ints = chk(pb(bsz(s), 7), 44, 0);

fn run_a(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(s)))))))))));
fn run_b(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_c(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_d(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn finalize(s:ints) -> ints =
  let p = r(s, 7937) in
  let ok = p == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, ok), 7938, 44), 7940, ok), 7941, ok), 7942, 1), 7943, 1515343153);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(s, 7937, 0), 7939, 0))))));
