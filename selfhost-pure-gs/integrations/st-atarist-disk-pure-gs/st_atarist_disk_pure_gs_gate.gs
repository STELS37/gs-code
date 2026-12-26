// Pure-GS zero-libc validator for Atari ST (.st) 512-byte TOS/FAT12 boot sector
// BPB & optional executable 16-bit BE word sum (0x1234).
// Strict linear s:ints, flat iterate, no recursion, no bit-31 signed shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=check_boot_sum (0/1), 67=err, 68=sum_acc.
// Buffer base: 256 (offsets 0..511).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 512, s);

fn read_u16_le(s:ints, off:int) -> int =
  let b0 = rb(s, off) in
  let b1 = rb(s, off + 1) in
  b0 + (b1 * 256);

fn set_u16_le(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let b1 = (v / 256) % 256 in
  let s1 = wb(s, off, b0) in
  wb(s1, off + 1, b1);

fn set_u16_be(s:ints, off:int, v:int) -> ints =
  let b0 = (v / 256) % 256 in
  let b1 = v % 256 in
  let s1 = wb(s, off, b0) in
  wb(s1, off + 1, b1);

fn set_bpb_a(s:ints) -> ints =
  let s1 = set_u16_le(s, 11, 512) in
  let s2 = wb(s1, 13, 2) in
  let s3 = set_u16_le(s2, 14, 1) in
  let s4 = wb(s3, 16, 2) in
  set_u16_le(s4, 17, 112);

fn set_bpb_b(s:ints) -> ints =
  let s1 = set_u16_le(s, 19, 1440) in
  let s2 = wb(s1, 21, 249) in
  let s3 = set_u16_le(s2, 22, 5) in
  let s4 = set_u16_le(s3, 24, 9) in
  set_u16_le(s4, 26, 2);

fn sum_step(s:ints, i:int) -> ints =
  let off = i * 2 in
  let hi = rb(s, off) in
  let lo = rb(s, off + 1) in
  let wd = (hi * 256) + lo in
  let acc = r(s, 68) in
  w(s, 68, (acc + wd) % 65536);

fn fix_boot_sum(s:ints) -> ints =
  let s0 = w(s, 68, 0) in
  let s1 = iterate(sum_step, 255, s0) in
  let acc = r(s1, 68) in
  let need = (4660 - acc + 65536) % 65536 in
  set_u16_be(s1, 510, need);

fn build_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = set_bpb_a(s1) in
  let s3 = set_bpb_b(s2) in
  let s4 = w(s3, 65, 512) in
  w(s4, 66, 0);

fn build_exec_valid(s:ints) -> ints =
  let s1 = build_valid(s) in
  let s2 = fix_boot_sum(s1) in
  w(s2, 66, 1);

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 67) in
  cur == 0 ? w(s, 67, code) : s;

fn chk_flag(s:ints) -> ints =
  let f = r(s, 66) in
  (f == 0 || f == 1) ? s : set_err(s, 13);

fn chk_len(s:ints) -> ints =
  let bl = r(s, 65) in
  bl < 512 ? set_err(s, 1) : s;

fn chk_bps(s:ints) -> ints =
  let bps = read_u16_le(s, 11) in
  (bps == 512 || bps == 1024) ? s : set_err(s, 2);

fn chk_spc(s:ints) -> ints =
  let spc = rb(s, 13) in
  (spc == 1 || spc == 2 || spc == 4) ? s : set_err(s, 3);

fn chk_res(s:ints) -> ints =
  let res = read_u16_le(s, 14) in
  res < 1 ? set_err(s, 4) : s;

fn chk_fats(s:ints) -> ints =
  let nf = rb(s, 16) in
  (nf == 1 || nf == 2) ? s : set_err(s, 5);

fn chk_root(s:ints) -> ints =
  let re = read_u16_le(s, 17) in
  (re < 16 || (re % 16) != 0) ? set_err(s, 6) : s;

fn chk_tot(s:ints) -> ints =
  let tot = read_u16_le(s, 19) in
  (tot < 180 || tot > 28800) ? set_err(s, 7) : s;

fn chk_media(s:ints) -> ints =
  let md = rb(s, 21) in
  (md == 240 || (md >= 248 && md <= 255)) ? s : set_err(s, 8);

fn chk_spf(s:ints) -> ints =
  let spf = read_u16_le(s, 22) in
  spf < 1 ? set_err(s, 9) : s;

fn chk_spt(s:ints) -> ints =
  let spt = read_u16_le(s, 24) in
  (spt < 1 || spt > 36) ? set_err(s, 10) : s;

fn chk_sides(s:ints) -> ints =
  let ns = read_u16_le(s, 26) in
  (ns == 1 || ns == 2) ? s : set_err(s, 11);

fn chk_boot_sum(s:ints) -> ints =
  let f = r(s, 66) in
  let s0 = w(s, 68, 0) in
  let s1 = iterate(sum_step, 256, s0) in
  let acc = r(s1, 68) in
  (f == 1 && acc != 4660) ? set_err(s1, 12) : s1;

fn validate_all(s:ints) -> ints =
  let s0 = w(s, 67, 0) in
  let s1 = chk_flag(s0) in
  let s2 = chk_len(s1) in
  let s3 = chk_bps(s2) in
  let s4 = chk_spc(s3) in
  let s5 = chk_res(s4) in
  let s6 = chk_fats(s5) in
  let s7 = chk_root(s6) in
  let s8 = chk_tot(s7) in
  let s9 = chk_media(s8) in
  let s10 = chk_spf(s9) in
  let s11 = chk_spt(s10) in
  let s12 = chk_sides(s11) in
  chk_boot_sum(s12);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// Positive vectors (0..15)
fn t00(s:ints) -> ints = rec_test(build_valid(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 11, 1024), 1, 0);
fn t02(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 1), 2, 0);
fn t03(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 4), 3, 0);
fn t04(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 14, 2), 4, 0);
fn t05(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 1), 5, 0);
fn t06(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 17, 16), 6, 0);
fn t07(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 19, 180), 7, 0);
fn t08(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 19, 28800), 8, 0);
fn t09(s:ints) -> ints = rec_test(wb(build_valid(s), 21, 240), 9, 0);
fn t10(s:ints) -> ints = rec_test(wb(build_valid(s), 21, 255), 10, 0);
fn t11(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 24, 1), 11, 0);
fn t12(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 24, 36), 12, 0);
fn t13(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 26, 1), 13, 0);
fn t14(s:ints) -> ints = rec_test(build_exec_valid(s), 14, 0);
fn t15(s:ints) -> ints = rec_test(w(build_valid(s), 65, 737280), 15, 0);

// Negative vectors (16..43)
fn t16(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_valid(s), 65, 511), 17, 1);
fn t18(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 11, 256), 18, 2);
fn t19(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 11, 0), 19, 2);
fn t20(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 11, 2048), 20, 2);
fn t21(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 0), 21, 3);
fn t22(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 3), 22, 3);
fn t23(s:ints) -> ints = rec_test(wb(build_valid(s), 13, 8), 23, 3);
fn t24(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 14, 0), 24, 4);
fn t25(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 0), 25, 5);
fn t26(s:ints) -> ints = rec_test(wb(build_valid(s), 16, 3), 26, 5);
fn t27(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 17, 0), 27, 6);
fn t28(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 17, 15), 28, 6);
fn t29(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 17, 113), 29, 6);
fn t30(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 19, 179), 30, 7);
fn t31(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 19, 28801), 31, 7);
fn t32(s:ints) -> ints = rec_test(wb(build_valid(s), 21, 0), 32, 8);
fn t33(s:ints) -> ints = rec_test(wb(build_valid(s), 21, 241), 33, 8);
fn t34(s:ints) -> ints = rec_test(wb(build_valid(s), 21, 247), 34, 8);
fn t35(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 22, 0), 35, 9);
fn t36(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 24, 0), 36, 10);
fn t37(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 24, 37), 37, 10);
fn t38(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 26, 0), 38, 11);
fn t39(s:ints) -> ints = rec_test(set_u16_le(build_valid(s), 26, 3), 39, 11);
fn t40(s:ints) -> ints = rec_test(wb(build_exec_valid(s), 511, 0), 40, 12);
fn t41(s:ints) -> ints = rec_test(w(build_valid(s), 66, 1), 41, 12);
fn t42(s:ints) -> ints = rec_test(w(build_valid(s), 66, 2), 42, 13);
fn t43(s:ints) -> ints = rec_test(w(build_valid(s), 66, 99), 43, 13);

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn pass_sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(pass_sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
