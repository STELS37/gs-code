// Standalone Pure-GS Zero-Libc Atari Lynx (.lnx) 64-byte Cartridge Header Validator Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (44)
//   s[16002] = checks_total (44)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (22)
//   s[16005] = group_b_ok (1 = checks 23..44 PASS)
//   s[16006] = magic (1280921176 = 0x4C594E58 "LYNX")
//   s[4096..4139] = per-check PASS(1)/FAIL(0) flags (checks 1..44)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn bget(s:ints, idx:int) -> int =
  ints_get(s, 64 + idx, 0);

fn w_le16(s:ints, off:int, val:int) -> ints =
  bset(bset(s, off, val & 255), off + 1, (val / 256) & 255);

fn rd_le16(s:ints, off:int) -> int =
  bget(s, off) + bget(s, off + 1) * 256;

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 128, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn is_valid_bank_sz(v:int) -> int =
  (v == 0 || v == 256 || v == 512 || v == 1024 || v == 2048) ? 1 : 0;

fn is_print_or_nul(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn name_step(s:ints, i:int) -> ints =
  let bad = ints_get(s, 2, 0) in
  let c = bget(s, 10 + i) in
  ints_set(s, 2, is_print_or_nul(c) == 1 ? bad : 1);

fn mfr_step(s:ints, i:int) -> ints =
  let bad = ints_get(s, 3, 0) in
  let c = bget(s, 42 + i) in
  ints_set(s, 3, is_print_or_nul(c) == 1 ? bad : 1);

fn rsv_step(s:ints, i:int) -> ints =
  let bad = ints_get(s, 4, 0) in
  let c = bget(s, 59 + i) in
  ints_set(s, 4, c == 0 ? bad : 1);

fn validate_lnx(s:ints, blen:int, full_rom:int) -> ints =
  let m0 = bget(s, 0) in
  let m1 = bget(s, 1) in
  let m2 = bget(s, 2) in
  let m3 = bget(s, 3) in
  let b0 = rd_le16(s, 4) in
  let b1 = rd_le16(s, 6) in
  let ver = rd_le16(s, 8) in
  let rot = bget(s, 58) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 1, 0), 2, 0), 3, 0), 4, 0) in
  let s2 = iterate(name_step, 32, s1) in
  let s3 = iterate(mfr_step, 16, s2) in
  let s4 = iterate(rsv_step, 5, s3) in
  let nbad = ints_get(s4, 2, 0) in
  let mbad = ints_get(s4, 3, 0) in
  let rbad = ints_get(s4, 4, 0) in
  blen < 64 ? fail_with(s4, 1) :
  (m0 != 76 || m1 != 89 || m2 != 78 || m3 != 88) ? fail_with(s4, 2) :
  is_valid_bank_sz(b0) == 0 ? fail_with(s4, 3) :
  is_valid_bank_sz(b1) == 0 ? fail_with(s4, 4) :
  ver != 1 ? fail_with(s4, 5) :
  rot > 2 ? fail_with(s4, 6) :
  rbad != 0 ? fail_with(s4, 7) :
  nbad != 0 ? fail_with(s4, 8) :
  mbad != 0 ? fail_with(s4, 9) :
  (full_rom == 1 && (blen <= 64 || (b0 > 0 && blen - 64 < b0))) ? fail_with(s4, 10) :
  s4;

fn rec_check(s:ints, cid:int, expect_ok:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let ok = expect_ok == 1 ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  ints_set(s, 4096 + cid - 1, ok);

fn w_magic(s:ints) -> ints =
  bset(bset(bset(bset(s, 0, 76), 1, 89), 2, 78), 3, 88);

fn w_name_atari(s:ints) -> ints =
  bset(bset(bset(bset(bset(bset(bset(bset(s, 10, 67), 11, 72), 12, 69), 13, 67), 14, 75), 15, 69), 16, 82), 17, 83);

fn w_mfr_atari(s:ints) -> ints =
  bset(bset(bset(bset(bset(s, 42, 65), 43, 84), 44, 65), 45, 82), 46, 73);

fn build_lnx(s:ints, b0:int, b1:int, ver:int, rot:int) -> ints =
  bset(w_le16(w_le16(w_le16(w_magic(clear_buf(s)), 4, b0), 6, b1), 8, ver), 58, rot);

fn build_std(s:ints) -> ints =
  w_mfr_atari(w_name_atari(build_lnx(s, 512, 0, 1, 0)));

// Group A (22 checks)
fn t_a1(s:ints) -> ints = rec_check(validate_lnx(build_std(s), 64, 0), 1, 1);
fn t_a2(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 0, 0, 1, 0), 64, 0), 2, 1);
fn t_a3(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 256, 256, 1, 0), 64, 0), 3, 1);
fn t_a4(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 1024, 512, 1, 0), 64, 0), 4, 1);
fn t_a5(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 2048, 2048, 1, 0), 64, 0), 5, 1);
fn t_a6(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 1, 1), 64, 0), 6, 1);
fn t_a7(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 1, 2), 64, 0), 7, 1);
fn t_a8(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 256, 0, 1, 0), 64, 0), 8, 1);
fn t_a9(s:ints) -> ints = rec_check(validate_lnx(bset(bset(bset(bset(build_lnx(s, 512, 0, 1, 0), 10, 32), 41, 126), 42, 32), 57, 126), 64, 0), 9, 1);
fn t_a10(s:ints) -> ints = rec_check(validate_lnx(build_std(s), 576, 1), 10, 1);
fn t_a11(s:ints) -> ints = rec_check(validate_lnx(build_std(s), 0, 0), 11, 0);
fn t_a12(s:ints) -> ints = rec_check(validate_lnx(build_std(s), 63, 0), 12, 0);
fn t_a13(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 0, 77), 64, 0), 13, 0);
fn t_a14(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 1, 88), 64, 0), 14, 0);
fn t_a15(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 2, 79), 64, 0), 15, 0);
fn t_a16(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 3, 89), 64, 0), 16, 0);
fn t_a17(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 0, 108), 64, 0), 17, 0);
fn t_a18(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 128, 0, 1, 0), 64, 0), 18, 0);
fn t_a19(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 513, 0, 1, 0), 64, 0), 19, 0);
fn t_a20(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 4096, 0, 1, 0), 64, 0), 20, 0);
fn t_a21(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 100, 1, 0), 64, 0), 21, 0);
fn t_a22(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 4096, 1, 0), 64, 0), 22, 0);

// Group B (22 checks)
fn t_b23(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 0, 0), 64, 0), 23, 0);
fn t_b24(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 2, 0), 64, 0), 24, 0);
fn t_b25(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 257, 0), 64, 0), 25, 0);
fn t_b26(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 1, 3), 64, 0), 26, 0);
fn t_b27(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 512, 0, 1, 255), 64, 0), 27, 0);
fn t_b28(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 59, 1), 64, 0), 28, 0);
fn t_b29(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 60, 1), 64, 0), 29, 0);
fn t_b30(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 61, 1), 64, 0), 30, 0);
fn t_b31(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 62, 1), 64, 0), 31, 0);
fn t_b32(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 63, 255), 64, 0), 32, 0);
fn t_b33(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 10, 1), 64, 0), 33, 0);
fn t_b34(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 25, 31), 64, 0), 34, 0);
fn t_b35(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 41, 127), 64, 0), 35, 0);
fn t_b36(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 15, 128), 64, 0), 36, 0);
fn t_b37(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 42, 10), 64, 0), 37, 0);
fn t_b38(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 49, 127), 64, 0), 38, 0);
fn t_b39(s:ints) -> ints = rec_check(validate_lnx(bset(build_std(s), 57, 255), 64, 0), 39, 0);
fn t_b40(s:ints) -> ints = rec_check(validate_lnx(build_std(s), 64, 1), 40, 0);
fn t_b41(s:ints) -> ints = rec_check(validate_lnx(build_std(s), 320, 1), 41, 0);
fn t_b42(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 0, 0, 1, 0), 65, 1), 42, 1);
fn t_b43(s:ints) -> ints = rec_check(validate_lnx(w_mfr_atari(w_name_atari(build_lnx(s, 1024, 0, 1, 2))), 64, 0), 43, 1);
fn t_b44(s:ints) -> ints = rec_check(validate_lnx(build_lnx(s, 65535, 0, 1, 0), 64, 0), 44, 0);

fn run_a(s:ints) -> ints =
  t_a22(t_a21(t_a20(t_a19(t_a18(t_a17(t_a16(t_a15(t_a14(t_a13(t_a12(t_a11(t_a10(t_a9(t_a8(t_a7(t_a6(t_a5(t_a4(t_a3(t_a2(t_a1(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t_b44(t_b43(t_b42(t_b41(t_b40(t_b39(t_b38(t_b37(t_b36(t_b35(t_b34(t_b33(t_b32(t_b31(t_b30(t_b29(t_b28(t_b27(t_b26(t_b25(t_b24(t_b23(s))))))))))))))))))))));

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) in
  let passed = ints_get(s, 16001, 0) in
  let ffail = ints_get(s, 16003, 0) in
  let apass = ints_get(s, 16004, 0) in
  let bpass = ints_get(s, 16005, 0) in
  let n_pass = passed + ok in
  let n_ff = (ffail == 0 && ok == 0) ? (i + 1) : ffail in
  let n_a = i < 22 ? (apass + ok) : apass in
  let n_b = i >= 22 ? (bpass + ok) : bpass in
  ints_set(ints_set(ints_set(ints_set(s, 16001, n_pass), 16003, n_ff), 16004, n_a), 16005, n_b);

fn summarize(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_step, 44, s1) in
  let passed = ints_get(s2, 16001, 0) in
  let bpass = ints_get(s2, 16005, 0) in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = bpass == 22 ? 1 : 0 in
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 1280921176);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
