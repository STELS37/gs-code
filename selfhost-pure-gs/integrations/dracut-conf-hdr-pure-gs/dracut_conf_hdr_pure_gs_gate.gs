// dracut_conf_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 validator for dracut /etc/dracut.conf & /etc/dracut.conf.d/*.conf
// Magic: 0x44524331 ("DRC1" = 1146241841), ABI v1, 44 deterministic self-tests.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn h_step(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn is_space(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_key_ch(c:int) -> int = ((c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = (c == 127 || (c < 32 && c != 9 && c != 10 && c != 13)) ? 1 : 0;

fn pow2(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 2 :
  k == 2 ? 4 :
  k == 3 ? 8 :
  k == 4 ? 16 :
  k == 5 ? 32 :
  k == 6 ? 64 :
  k == 7 ? 128 :
  k == 8 ? 256 :
  k == 9 ? 512 :
  k == 10 ? 1024 :
  k == 11 ? 2048 :
  k == 12 ? 4096 : 8192;

fn key_id(h:int, n:int) -> int =
  (n == 8 && h == 237109588) ? 0 :
  (n == 16 && h == 408033347) ? 1 :
  (n == 15 && h == 530144469) ? 2 :
  (n == 9 && h == 338889456) ? 3 :
  (n == 4 && h == 3585875) ? 4 :
  (n == 8 && h == 474475362) ? 5 :
  (n == 9 && h == 357392961) ? 6 :
  (n == 17 && h == 304872890) ? 7 :
  (n == 18 && h == 452160162) ? 8 :
  (n == 11 && h == 18439085) ? 9 :
  (n == 12 && h == 462329493) ? 10 :
  (n == 13 && h == 41911287) ? 11 :
  (n == 11 && h == 107346728) ? 12 :
  (n == 13 && h == 272535580) ? 13 : -1;

fn is_valid_bool(h:int, n:int) -> int =
  ((n == 3 && h == 119527) || (n == 2 && h == 3521)) ? 1 : 0;

fn is_valid_compress(h:int, n:int) -> int =
  ((n == 3 && h == 98262) ||
   (n == 4 && h == 3189082) ||
   (n == 5 && h == 94243987) ||
   (n == 4 && h == 3338146) ||
   (n == 2 && h == 3842) ||
   (n == 3 && h == 107681) ||
   (n == 3 && h == 107622) ||
   (n == 4 && h == 3748713)) ? 1 : 0;

fn set_err(s:ints, e:int) -> ints =
  rd(s, 8004) == 0 ? wr(s, 8004, e) : s;

fn inc_slot(s:ints, idx:int) -> ints =
  let v = rd(s, idx) in
  wr(s, idx, v + 1);

fn commit_key(s:ints) -> ints =
  let kh = rd(s, 8011) in
  let kn = rd(s, 8012) in
  let kid = key_id(kh, kn) in
  kid < 0 ? set_err(s, 4) :
    let mask = rd(s, 8000) in
    let bit = pow2(kid) in
    ((mask / bit) % 2 == 1) ? set_err(s, 5) :
      let kc = rd(s, 8001) in
      let s1 = wr(s, 8000, mask + bit) in
      let s2 = wr(s1, 8001, kc + 1) in
      let s3 = wr(s2, 8015, kid) in
      let s4 = wr(s3, 8013, 0) in
      let s5 = wr(s4, 8014, 0) in
      let s6 = wr(s5, 8016, 0) in
      wr(s6, 8010, 4);

fn check_val(s:ints) -> ints =
  let kid = rd(s, 8015) in
  let vh = rd(s, 8013) in
  let vn = rd(s, 8014) in
  let vb = rd(s, 8016) in
  (kid >= 0 && kid <= 4) ? (is_valid_bool(vh, vn) == 1 ? s : set_err(s, 6)) :
  kid == 5 ? (is_valid_compress(vh, vn) == 1 ? s : set_err(s, 7)) :
  kid == 6 ? ((vn == 1 && vb >= 48 && vb <= 54) ? s : set_err(s, 8)) :
  s;

fn append_val(s:ints, c:int, next_st:int) -> ints =
  let vh = rd(s, 8013) in
  let vn = rd(s, 8014) in
  let s1 = wr(s, 8013, h_step(vh, c)) in
  let s2 = wr(s1, 8014, vn + 1) in
  let s3 = wr(s2, 8016, c) in
  wr(s3, 8010, next_st);

fn st_line_start(s:ints, c:int) -> ints =
  (is_space(c) == 1 || c == 13) ? s :
  c == 10 ? inc_slot(s, 8003) :
  c == 35 ? wr(inc_slot(s, 8002), 8010, 1) :
  is_key_ch(c) == 1 ? wr(wr(wr(s, 8011, h_step(0, c)), 8012, 1), 8010, 2) :
  set_err(s, 3);

fn st_comment(s:ints, c:int) -> ints =
  c == 10 ? wr(inc_slot(s, 8003), 8010, 0) : s;

fn st_key(s:ints, c:int) -> ints =
  is_key_ch(c) == 1 ?
    (let kh = rd(s, 8011) in
     let kn = rd(s, 8012) in
     wr(wr(s, 8011, h_step(kh, c)), 8012, kn + 1)) :
  c == 61 ? commit_key(s) :
  c == 43 ? wr(s, 8010, 3) :
  set_err(s, 3);

fn st_plus_eq(s:ints, c:int) -> ints =
  c == 61 ? commit_key(s) : set_err(s, 3);

fn st_val_start(s:ints, c:int) -> ints =
  c == 34 ? wr(s, 8010, 5) :
  c == 39 ? wr(s, 8010, 6) :
  c == 10 ? wr(inc_slot(check_val(s), 8003), 8010, 0) :
  (c == 13 || is_space(c) == 1) ? wr(check_val(s), 8010, 8) :
  c == 35 ? wr(inc_slot(check_val(s), 8002), 8010, 1) :
  append_val(s, c, 7);

fn st_val_dq(s:ints, c:int) -> ints =
  c == 34 ? wr(check_val(s), 8010, 8) :
  c == 92 ? wr(s, 8010, 9) :
  c == 10 ? set_err(s, 2) :
  append_val(s, c, 5);

fn st_val_sq(s:ints, c:int) -> ints =
  c == 39 ? wr(check_val(s), 8010, 8) :
  c == 10 ? set_err(s, 2) :
  append_val(s, c, 6);

fn st_val_unq(s:ints, c:int) -> ints =
  c == 10 ? wr(inc_slot(check_val(s), 8003), 8010, 0) :
  (c == 13 || is_space(c) == 1) ? wr(check_val(s), 8010, 8) :
  c == 35 ? wr(inc_slot(check_val(s), 8002), 8010, 1) :
  append_val(s, c, 7);

fn st_after_val(s:ints, c:int) -> ints =
  (is_space(c) == 1 || c == 13) ? s :
  c == 10 ? wr(inc_slot(s, 8003), 8010, 0) :
  c == 35 ? wr(inc_slot(s, 8002), 8010, 1) :
  set_err(s, 3);

fn st_val_dq_esc(s:ints, c:int) -> ints =
  c == 10 ? set_err(s, 2) : append_val(s, c, 5);

fn step_byte(s:ints, i:int, _arg:int) -> ints =
  rd(s, 8004) != 0 ? s :
  let c = rd(s, i) in
  is_bad_ctrl(c) == 1 ? set_err(s, 1) :
  let st = rd(s, 8010) in
  st == 0 ? st_line_start(s, c) :
  st == 1 ? st_comment(s, c) :
  st == 2 ? st_key(s, c) :
  st == 3 ? st_plus_eq(s, c) :
  st == 4 ? st_val_start(s, c) :
  st == 5 ? st_val_dq(s, c) :
  st == 6 ? st_val_sq(s, c) :
  st == 7 ? st_val_unq(s, c) :
  st == 8 ? st_after_val(s, c) :
  st_val_dq_esc(s, c);

fn parse_dracut(s:ints, n:int) -> ints =
  let s1 = wr(s, 8000, 0) in
  let s2 = wr(s1, 8001, 0) in
  let s3 = wr(s2, 8002, 0) in
  let s4 = wr(s3, 8003, 0) in
  let s5 = wr(s4, 8004, 0) in
  let s6 = wr(s5, 8010, 0) in
  let s7 = wr(s6, 8011, 0) in
  let s8 = wr(s7, 8012, 0) in
  let s9 = wr(s8, 8013, 0) in
  let s10 = wr(s9, 8014, 0) in
  let s11 = wr(s10, 8015, -1) in
  let s12 = wr(s11, 8016, 0) in
  let s13 = iterate(step_byte, n, s12, 0) in
  rd(s13, 8004) != 0 ? s13 :
  let st = rd(s13, 8010) in
  (st == 5 || st == 6 || st == 9) ? set_err(s13, 2) :
  (st == 2 || st == 3) ? set_err(s13, 3) :
  (st == 4 || st == 7) ? check_val(s13) :
  s13;

// Compact byte-writing helpers
fn p1(s:ints, i:int, a:int) -> ints = wr(s, i, a);
fn p2(s:ints, i:int, a:int, b:int) -> ints = wr(wr(s, i, a), i + 1, b);
fn p4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, i, a, b), i + 2, c, d);
fn p6(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints = p2(p4(s, i, a, b, c, d), i + 4, e, f);
fn p8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints = p4(p4(s, i, a, b, c, d), i + 4, e, f, g, h);

// Common key writers
fn w_hostonly(s:ints, i:int) -> ints = p1(p8(s, i, 104, 111, 115, 116, 111, 110, 108, 121), i + 8, 61);
fn w_uefi(s:ints, i:int) -> ints = p1(p4(s, i, 117, 101, 102, 105), i + 4, 61);
fn w_use_fstab(s:ints, i:int) -> ints = p2(p8(s, i, 117, 115, 101, 95, 102, 115, 116, 97), i + 8, 98, 61);
fn w_early_mc(s:ints, i:int) -> ints = p8(p8(s, i, 101, 97, 114, 108, 121, 95, 109, 105), i + 8, 99, 114, 111, 99, 111, 100, 101, 61);
fn w_hostonly_cmd(s:ints, i:int) -> ints = p1(p8(p8(s, i, 104, 111, 115, 116, 111, 110, 108, 121), i + 8, 95, 99, 109, 100, 108, 105, 110, 101), i + 16, 61);
fn w_compress(s:ints, i:int) -> ints = p1(p8(s, i, 99, 111, 109, 112, 114, 101, 115, 115), i + 8, 61);
fn w_stdloglvl(s:ints, i:int) -> ints = p2(p8(s, i, 115, 116, 100, 108, 111, 103, 108, 118), i + 8, 108, 61);
fn w_add_drv(s:ints, i:int) -> ints = p4(p8(s, i, 97, 100, 100, 95, 100, 114, 105, 118), i + 8, 101, 114, 115, 61);
fn w_omit_drv(s:ints, i:int) -> ints = p6(p8(s, i, 111, 109, 105, 116, 95, 100, 114, 105), i + 8, 118, 101, 114, 115, 61, 34);
fn w_force_drv(s:ints, i:int) -> ints = p6(p8(s, i, 102, 111, 114, 99, 101, 95, 100, 114), i + 8, 105, 118, 101, 114, 115, 61);
fn w_fs(s:ints, i:int) -> ints = p4(p8(s, i, 102, 105, 108, 101, 115, 121, 115, 116), i + 8, 101, 109, 115, 61);
fn w_items(s:ints, i:int) -> ints = p6(p8(s, i, 105, 110, 115, 116, 97, 108, 108, 95), i + 8, 105, 116, 101, 109, 115, 61);
fn w_add_mod(s:ints, i:int) -> ints = p2(p8(p8(s, i, 97, 100, 100, 95, 100, 114, 97, 99), i + 8, 117, 116, 109, 111, 100, 117, 108, 101), i + 16, 115, 61);
fn w_omit_mod(s:ints, i:int) -> ints = p4(p8(p8(s, i, 111, 109, 105, 116, 95, 100, 114, 97), i + 8, 99, 117, 116, 109, 111, 100, 117, 108), i + 16, 101, 115, 61, 34);

// Value writers
fn w_dq_yes(s:ints, i:int) -> ints = p6(s, i, 34, 121, 101, 115, 34, 10);
fn w_dq_no(s:ints, i:int) -> ints = p4(s, i, 34, 110, 111, 34);
fn w_sq_yes(s:ints, i:int) -> ints = p6(s, i, 39, 121, 101, 115, 39, 10);
fn w_sq_no(s:ints, i:int) -> ints = p4(s, i, 39, 110, 111, 39);
fn w_yes(s:ints, i:int) -> ints = p4(s, i, 121, 101, 115, 10);
fn w_no(s:ints, i:int) -> ints = p2(s, i, 110, 111);

// Record test result at s[7944 + idx]
fn rec(s:ints, idx:int, ok:int) -> ints =
  let p = rd(s, 8008) in
  let s1 = wr(s, 7944 + idx, ok) in
  ok == 1 ? wr(s1, 8008, p + 1) : wr(s1, 8007, idx);

fn expect_err(s:ints, idx:int, n:int, want:int) -> ints =
  let s1 = parse_dracut(s, n) in
  let ok = rd(s1, 8004) == want ? 1 : 0 in
  rec(s1, idx, ok);

fn expect_ok_kc(s:ints, idx:int, n:int, want_kc:int) -> ints =
  let s1 = parse_dracut(s, n) in
  let ok = (rd(s1, 8004) == 0 && rd(s1, 8001) == want_kc) ? 1 : 0 in
  rec(s1, idx, ok);

// Individual test functions (t0..t43)
fn t0(s:ints) -> ints = expect_ok_kc(s, 0, 0, 0);
fn t1(s:ints) -> ints = expect_ok_kc(p4(s, 0, 32, 9, 10, 10), 1, 4, 0);
fn t2(s:ints) -> ints = expect_ok_kc(p8(s, 0, 35, 32, 100, 114, 97, 99, 117, 116), 2, 8, 0);
fn t3(s:ints) -> ints = expect_ok_kc(p6(s, 0, 35, 32, 99, 13, 10, 10), 3, 6, 0);
fn t4(s:ints) -> ints = expect_ok_kc(w_dq_yes(w_hostonly(s, 0), 9), 4, 15, 1);
fn t5(s:ints) -> ints = expect_ok_kc(w_sq_no(w_hostonly(s, 0), 9), 5, 13, 1);
fn t6(s:ints) -> ints = expect_ok_kc(w_yes(w_hostonly(s, 0), 9), 6, 13, 1);
fn t7(s:ints) -> ints = expect_ok_kc(w_no(w_uefi(s, 0), 5), 7, 7, 1);
fn t8(s:ints) -> ints = expect_ok_kc(w_dq_yes(w_uefi(s, 0), 5), 8, 11, 1);
fn t9(s:ints) -> ints = expect_ok_kc(w_sq_yes(w_use_fstab(s, 0), 10), 9, 16, 1);
fn t10(s:ints) -> ints = expect_ok_kc(w_dq_yes(w_early_mc(s, 0), 16), 10, 22, 1);
fn t11(s:ints) -> ints = expect_ok_kc(w_dq_no(w_hostonly_cmd(s, 0), 17), 11, 21, 1);
fn t12(s:ints) -> ints = expect_ok_kc(p6(w_compress(s, 0), 9, 34, 99, 97, 116, 34, 10), 12, 15, 1);
fn t13(s:ints) -> ints = expect_ok_kc(p6(w_compress(s, 0), 9, 34, 103, 122, 105, 112, 34), 13, 15, 1);
fn t14(s:ints) -> ints = expect_ok_kc(p8(w_compress(s, 0), 9, 34, 98, 122, 105, 112, 50, 34, 10), 14, 17, 1);
fn t15(s:ints) -> ints = expect_ok_kc(p6(w_compress(s, 0), 9, 34, 108, 122, 109, 97, 34), 15, 15, 1);
fn t16(s:ints) -> ints = expect_ok_kc(p2(w_compress(s, 0), 9, 120, 122), 16, 11, 1);
fn t17(s:ints) -> ints = expect_ok_kc(p4(w_compress(s, 0), 9, 108, 122, 111, 10), 17, 13, 1);
fn t18(s:ints) -> ints = expect_ok_kc(p4(w_compress(s, 0), 9, 108, 122, 52, 10), 18, 13, 1);
fn t19(s:ints) -> ints = expect_ok_kc(p6(w_compress(s, 0), 9, 34, 122, 115, 116, 100, 34), 19, 15, 1);
fn t20(s:ints) -> ints = expect_ok_kc(p1(w_stdloglvl(s, 0), 10, 48), 20, 11, 1);
fn t21(s:ints) -> ints = expect_ok_kc(p4(w_stdloglvl(s, 0), 10, 34, 51, 34, 10), 21, 14, 1);
fn t22(s:ints) -> ints = expect_ok_kc(p4(w_stdloglvl(s, 0), 10, 39, 54, 39, 10), 22, 14, 1);
fn t23(s:ints) -> ints = expect_ok_kc(p8(w_add_drv(s, 0), 12, 34, 32, 110, 118, 109, 101, 32, 34), 23, 20, 1);
fn t24(s:ints) -> ints = expect_ok_kc(p4(w_omit_drv(s, 0), 14, 120, 102, 115, 34), 24, 18, 1);
fn t25(s:ints) -> ints = expect_ok_kc(p6(w_force_drv(s, 0), 14, 34, 101, 120, 116, 52, 34), 25, 20, 1);
fn t26(s:ints) -> ints = expect_ok_kc(p6(w_fs(s, 0), 12, 34, 98, 116, 114, 102, 34), 26, 18, 1);
fn t27(s:ints) -> ints = expect_ok_kc(p8(w_items(s, 0), 14, 34, 47, 101, 116, 99, 47, 97, 34), 27, 22, 1);
fn t28(s:ints) -> ints = expect_ok_kc(p6(w_add_mod(s, 0), 18, 34, 108, 118, 109, 34, 10), 28, 24, 1);
fn t29(s:ints) -> ints = expect_ok_kc(p4(w_omit_mod(s, 0), 19, 110, 102, 115, 34), 29, 23, 1);
fn t30(s:ints) -> ints =
  let s1 = p8(s, 0, 97, 100, 100, 95, 100, 114, 105, 118) in
  let s2 = p6(s1, 8, 101, 114, 115, 43, 61, 34) in
  let s3 = p6(s2, 14, 32, 118, 102, 111, 34, 10) in
  expect_ok_kc(s3, 30, 20, 1);
fn t31(s:ints) -> ints =
  let s1 = w_items(s, 0) in
  let s2 = p8(s1, 14, 34, 92, 34, 47, 97, 92, 34, 34) in
  expect_ok_kc(s2, 31, 22, 1);
fn t32(s:ints) -> ints =
  let s1 = w_hostonly(s, 0) in
  let s2 = p8(s1, 9, 121, 101, 115, 32, 35, 32, 111, 107) in
  let s3 = p2(s2, 17, 13, 10) in
  expect_ok_kc(s3, 32, 19, 1);
fn t33(s:ints) -> ints = expect_err(p8(s, 0, 102, 111, 111, 61, 34, 97, 34, 10), 33, 8, 4);
fn t34(s:ints) -> ints =
  let s1 = w_yes(w_hostonly(s, 0), 9) in
  let s2 = w_no(w_hostonly(s1, 13), 22) in
  expect_err(s2, 34, 24, 5);
fn t35(s:ints) -> ints =
  let s1 = p4(w_compress(s, 0), 9, 120, 122, 10, 0) in
  let s2 = p4(w_compress(s1, 12), 21, 108, 122, 52, 10) in
  expect_err(s2, 35, 25, 5);
fn t36(s:ints) -> ints = expect_err(p8(w_hostonly(s, 0), 9, 34, 109, 97, 121, 98, 101, 34, 10), 36, 17, 6);
fn t37(s:ints) -> ints = expect_err(p6(w_compress(s, 0), 9, 34, 114, 97, 114, 34, 10), 37, 15, 7);
fn t38(s:ints) -> ints = expect_err(p4(w_stdloglvl(s, 0), 10, 34, 55, 34, 10), 38, 14, 8);
fn t39(s:ints) -> ints = expect_err(p4(w_stdloglvl(s, 0), 10, 34, 49, 48, 34), 39, 14, 8);
fn t40(s:ints) -> ints = expect_err(p4(w_add_drv(s, 0), 12, 34, 97, 98, 99), 40, 16, 2);
fn t41(s:ints) -> ints = expect_err(p4(w_hostonly(s, 0), 9, 39, 121, 101, 115), 41, 13, 2);
fn t42(s:ints) -> ints = expect_err(p4(s, 0, 117, 101, 102, 105), 42, 4, 3);
fn t43(s:ints) -> ints = expect_err(p4(w_hostonly(s, 0), 9, 7, 10, 0, 0), 43, 11, 1);

fn run_batch1(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s))))))))))));
fn run_batch2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_batch3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_batch4(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn finalize(s:ints) -> ints =
  let passed = rd(s, 8008) in
  let last_fail = rd(s, 8007) in
  let overall = passed == 44 ? 1 : 0 in
  let s1 = wr(s, 7936, overall) in
  let s2 = wr(s1, 7937, passed) in
  let s3 = wr(s2, 7938, 44) in
  let s4 = wr(s3, 7939, last_fail) in
  let s5 = wr(s4, 7940, 1) in
  let s6 = wr(s5, 7941, 1) in
  let s7 = wr(s6, 7942, 1) in
  wr(s7, 7943, 1146241841);

fn main(s:ints) -> ints =
  let s1 = wr(s, 8007, 0) in
  let s2 = wr(s1, 8008, 0) in
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s2)))));
