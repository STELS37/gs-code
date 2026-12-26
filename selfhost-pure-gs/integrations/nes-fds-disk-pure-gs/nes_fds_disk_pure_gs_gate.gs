// Pure-GS zero-libc validator for Nintendo Famicom Disk System (.fds)
// fwNES 16-byte header and 56-byte Disk Info Block (*NINTENDO-HVC*).
// Strict linear s:ints, flat iterate, no recursion, no libc.
// Output slots: [0..47] per-check flags (1=PASS), [60]=passed, [61]=total (48).
// Scratch slots: 65=buf_len, 66=mode (0=full disk, 1=header+info), 67=err, 68=tmp.
// Buffer base: 256.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 80, s);

fn set_fds_hdr(s:ints) -> ints =
  let s1 = wb(s, 0, 70) in
  let s2 = wb(s1, 1, 68) in
  let s3 = wb(s2, 2, 83) in
  let s4 = wb(s3, 3, 26) in
  wb(s4, 4, 2);

fn set_hvc_a(s:ints) -> ints =
  let s1 = wb(s, 16, 1) in
  let s2 = wb(s1, 17, 42) in
  let s3 = wb(s2, 18, 78) in
  let s4 = wb(s3, 19, 73) in
  let s5 = wb(s4, 20, 78) in
  let s6 = wb(s5, 21, 84) in
  let s7 = wb(s6, 22, 69) in
  wb(s7, 23, 78);

fn set_hvc_b(s:ints) -> ints =
  let s1 = wb(s, 24, 68) in
  let s2 = wb(s1, 25, 79) in
  let s3 = wb(s2, 26, 45) in
  let s4 = wb(s3, 27, 72) in
  let s5 = wb(s4, 28, 86) in
  let s6 = wb(s5, 29, 67) in
  wb(s6, 30, 42);

fn set_meta(s:ints) -> ints =
  let s1 = wb(s, 31, 1) in
  let s2 = wb(s1, 32, 83) in
  let s3 = wb(s2, 33, 77) in
  let s4 = wb(s3, 34, 66) in
  let s5 = wb(s4, 35, 32) in
  let s6 = wb(s5, 36, 0) in
  let s7 = wb(s6, 37, 0) in
  let s8 = wb(s7, 38, 0) in
  let s9 = wb(s8, 39, 0) in
  wb(s9, 71, 0);

fn build_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_fds_hdr(s1) in
  let s3 = set_hvc_a(s2) in
  let s4 = set_hvc_b(s3) in
  let s5 = set_meta(s4) in
  let s6 = w(s5, 65, 131016) in
  w(s6, 66, 0);

// Validation helpers: update slot 67 only if slot 67 == 0 (first error wins)
fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 67) in
  cur == 0 ? w(s, 67, code) : s;

fn hvc_byte_lo(i:int) -> int =
  i == 0 ? 42 :
  i == 1 ? 78 :
  i == 2 ? 73 :
  i == 3 ? 78 :
  i == 4 ? 84 :
  i == 5 ? 69 : 78;

fn hvc_byte_hi(i:int) -> int =
  i == 7 ? 68 :
  i == 8 ? 79 :
  i == 9 ? 45 :
  i == 10 ? 72 :
  i == 11 ? 86 :
  i == 12 ? 67 : 42;

fn hvc_byte(i:int) -> int =
  i < 7 ? hvc_byte_lo(i) : hvc_byte_hi(i);

fn chk_len(s:ints) -> ints =
  let bl = r(s, 65) in
  bl < 72 ? set_err(s, 1) : s;

fn chk_magic_byte(s:ints, off:int, exp:int) -> ints =
  let v = rb(s, off) in
  v != exp ? set_err(s, 2) : s;

fn chk_magic(s:ints) -> ints =
  let s1 = chk_magic_byte(s, 0, 70) in
  let s2 = chk_magic_byte(s1, 1, 68) in
  let s3 = chk_magic_byte(s2, 2, 83) in
  chk_magic_byte(s3, 3, 26);

fn chk_sides(s:ints) -> ints =
  let ns = rb(s, 4) in
  (ns < 1 || ns > 8) ? set_err(s, 3) : s;

fn chk_res_step(s:ints, i:int) -> ints =
  let v = rb(s, 5 + i) in
  v != 0 ? set_err(s, 4) : s;

fn chk_reserved(s:ints) -> ints =
  iterate(chk_res_step, 11, s);

fn chk_block_code(s:ints) -> ints =
  let bc = rb(s, 16) in
  bc != 1 ? set_err(s, 5) : s;

fn chk_hvc_step(s:ints, i:int) -> ints =
  let v = rb(s, 17 + i) in
  v != hvc_byte(i) ? set_err(s, 6) : s;

fn chk_hvc(s:ints) -> ints =
  iterate(chk_hvc_step, 14, s);

fn chk_mfr(s:ints) -> ints =
  let m = rb(s, 31) in
  (m < 1 || m > 254) ? set_err(s, 7) : s;

fn chk_name_step(s:ints, i:int) -> ints =
  let c = rb(s, 32 + i) in
  (c < 32 || c > 126) ? set_err(s, 8) : s;

fn chk_name(s:ints) -> ints =
  iterate(chk_name_step, 3, s);

fn chk_disk_type(s:ints) -> ints =
  let t = rb(s, 35) in
  (t == 0 || t == 32 || t == 69 || t == 70 || t == 71) ? s : set_err(s, 9);

fn chk_ver(s:ints) -> ints =
  let v = rb(s, 36) in
  (v < 0 || v > 99) ? set_err(s, 10) : s;

fn chk_side_num(s:ints) -> ints =
  let sn = rb(s, 37) in
  (sn == 0 || sn == 1) ? s : set_err(s, 11);

fn chk_disk_idx(s:ints) -> ints =
  let dn = rb(s, 38) in
  let sn = rb(s, 37) in
  let ns = rb(s, 4) in
  (dn < 0 || dn > 7 || (dn * 2 + sn) >= ns) ? set_err(s, 12) : s;

fn chk_check_byte(s:ints) -> ints =
  let cb = rb(s, 71) in
  cb != 0 ? set_err(s, 13) : s;

fn chk_size(s:ints) -> ints =
  let mode = r(s, 66) in
  let bl = r(s, 65) in
  let ns = rb(s, 4) in
  let need = mode == 1 ? 72 : (16 + ns * 65500) in
  bl < need ? set_err(s, 14) : s;

fn validate_all(s:ints) -> ints =
  let s0 = w(s, 67, 0) in
  let s1 = chk_len(s0) in
  let s2 = chk_magic(s1) in
  let s3 = chk_sides(s2) in
  let s4 = chk_reserved(s3) in
  let s5 = chk_block_code(s4) in
  let s6 = chk_hvc(s5) in
  let s7 = chk_mfr(s6) in
  let s8 = chk_name(s7) in
  let s9 = chk_disk_type(s8) in
  let s10 = chk_ver(s9) in
  let s11 = chk_side_num(s10) in
  let s12 = chk_disk_idx(s11) in
  let s13 = chk_check_byte(s12) in
  chk_size(s13);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive test cases (0..17)
fn t00(s:ints) -> ints = rec_test(w(wb(build_valid(s), 4, 1), 65, 65516), 0, 0);
fn t01(s:ints) -> ints = rec_test(build_valid(s), 1, 0);
fn t02(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 4, 4), 37, 1), 38, 1), 65, 262016), 2, 0);
fn t03(s:ints) -> ints = rec_test(w(wb(wb(wb(build_valid(s), 4, 8), 37, 1), 38, 3), 65, 524016), 3, 0);
fn t04(s:ints) -> ints = rec_test(w(w(wb(build_valid(s), 4, 1), 65, 72), 66, 1), 4, 0);
fn t05(s:ints) -> ints = rec_test(w(w(build_valid(s), 65, 72), 66, 1), 5, 0);
fn t06(s:ints) -> ints = rec_test(wb(build_valid(s), 31, 1), 6, 0);
fn t07(s:ints) -> ints = rec_test(wb(build_valid(s), 31, 178), 7, 0);
fn t08(s:ints) -> ints = rec_test(wb(wb(wb(build_valid(s), 32, 90), 33, 69), 34, 76), 8, 0);
fn t09(s:ints) -> ints = rec_test(wb(wb(wb(build_valid(s), 32, 32), 33, 32), 34, 32), 9, 0);
fn t10(s:ints) -> ints = rec_test(wb(wb(wb(build_valid(s), 32, 48), 33, 48), 34, 55), 10, 0);
fn t11(s:ints) -> ints = rec_test(wb(build_valid(s), 35, 32), 11, 0);
fn t12(s:ints) -> ints = rec_test(wb(build_valid(s), 35, 69), 12, 0);
fn t13(s:ints) -> ints = rec_test(wb(build_valid(s), 35, 70), 13, 0);
fn t14(s:ints) -> ints = rec_test(wb(build_valid(s), 35, 71), 14, 0);
fn t15(s:ints) -> ints = rec_test(wb(build_valid(s), 35, 0), 15, 0);
fn t16(s:ints) -> ints = rec_test(wb(build_valid(s), 36, 99), 16, 0);
fn t17(s:ints) -> ints = rec_test(wb(build_valid(s), 37, 1), 17, 0);

// Negative test cases (18..47)
fn t18(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 18, 1);
fn t19(s:ints) -> ints = rec_test(w(build_valid(s), 65, 15), 19, 1);
fn t20(s:ints) -> ints = rec_test(w(build_valid(s), 65, 16), 20, 1);
fn t21(s:ints) -> ints = rec_test(w(build_valid(s), 65, 71), 21, 1);
fn t22(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 71), 22, 2);
fn t23(s:ints) -> ints = rec_test(wb(build_valid(s), 1, 69), 23, 2);
fn t24(s:ints) -> ints = rec_test(wb(build_valid(s), 2, 84), 24, 2);
fn t25(s:ints) -> ints = rec_test(wb(build_valid(s), 3, 27), 25, 2);
fn t26(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 0), 26, 3);
fn t27(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 9), 27, 3);
fn t28(s:ints) -> ints = rec_test(wb(build_valid(s), 4, 255), 28, 3);
fn t29(s:ints) -> ints = rec_test(wb(build_valid(s), 5, 1), 29, 4);
fn t30(s:ints) -> ints = rec_test(wb(build_valid(s), 10, 128), 30, 4);
fn t31(s:ints) -> ints = rec_test(wb(build_valid(s), 15, 255), 31, 4);
fn t32(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 0), 32, 5);
fn t33(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 2), 33, 5);
fn t34(s:ints) -> ints = rec_test(wb(build_valid(s), 17, 33), 34, 6);
fn t35(s:ints) -> ints = rec_test(wb(build_valid(s), 24, 88), 35, 6);
fn t36(s:ints) -> ints = rec_test(wb(build_valid(s), 30, 33), 36, 6);
fn t37(s:ints) -> ints = rec_test(wb(build_valid(s), 31, 0), 37, 7);
fn t38(s:ints) -> ints = rec_test(wb(build_valid(s), 31, 255), 38, 7);
fn t39(s:ints) -> ints = rec_test(wb(build_valid(s), 32, 31), 39, 8);
fn t40(s:ints) -> ints = rec_test(wb(build_valid(s), 34, 127), 40, 8);
fn t41(s:ints) -> ints = rec_test(wb(build_valid(s), 35, 90), 41, 9);
fn t42(s:ints) -> ints = rec_test(wb(build_valid(s), 36, 100), 42, 10);
fn t43(s:ints) -> ints = rec_test(wb(build_valid(s), 37, 2), 43, 11);
fn t44(s:ints) -> ints = rec_test(wb(build_valid(s), 38, 1), 44, 12);
fn t45(s:ints) -> ints = rec_test(wb(build_valid(s), 71, 1), 45, 13);
fn t46(s:ints) -> ints = rec_test(w(build_valid(s), 65, 131015), 46, 14);
fn t47(s:ints) -> ints = rec_test(w(wb(build_valid(s), 4, 1), 65, 65515), 47, 14);

fn run_pos_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_pos_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_neg_a(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_neg_b(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_neg_c(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(s)))))))));
fn run_neg_d(s:ints) -> ints = t47(t46(t45(s)));

fn sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(sum_step, 48, s1) in
  w(s2, 61, 48);

fn main(s:ints) -> ints =
  let s1 = run_pos_a(s) in
  let s2 = run_pos_b(s1) in
  let s3 = run_neg_a(s2) in
  let s4 = run_neg_b(s3) in
  let s5 = run_neg_c(s4) in
  let s6 = run_neg_d(s5) in
  finalize(s6);
