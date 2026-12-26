// Standalone Pure-GS Zero-Libc NEC PC-98 Anex86 (.hdi) Hard Disk Header Validator Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31. Uses exact division for overflow-free geometry checks.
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
//   s[16006] = magic (4736073 = 0x484449 "HDI")
//   s[4096..4139] = per-check PASS(1)/FAIL(0) flags (checks 1..44)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn bget(s:ints, idx:int) -> int =
  ints_get(s, 64 + idx, 0);

fn w_le32(s:ints, off:int, val:int) -> ints =
  bset(bset(bset(bset(s, off, val & 255), off + 1, (val / 256) & 255), off + 2, (val / 65536) & 255), off + 3, (val / 16777216) & 255);

fn rd_le32_pos(s:ints, off:int) -> int =
  bget(s, off) + bget(s, off + 1) * 256 + bget(s, off + 2) * 65536 + bget(s, off + 3) * 16777216;

fn le32_hi(s:ints, off:int) -> int =
  bget(s, off + 3) >= 128 ? 1 : 0;

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 64, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn is_valid_hdd_type(t:int) -> int =
  (t == 0 || t == 1 || t == 2 || t == 3 || t == 4 || t == 5 || t == 6 || t == 16 || t == 17 || t == 18) ? 1 : 0;

fn is_valid_bps(b:int) -> int =
  (b == 256 || b == 512 || b == 1024) ? 1 : 0;

fn geom_exact(dsz:int, bps:int, spt:int, heads:int, cyl:int) -> int =
  (dsz % bps != 0) ? 0 :
  let q1 = dsz / bps in
  (q1 % spt != 0) ? 0 :
  let q2 = q1 / spt in
  (q2 % heads != 0) ? 0 :
  let q3 = q2 / heads in
  q3 == cyl ? 1 : 0;

fn validate_hdi(s:ints, blen:int) -> ints =
  let dummy_hi = le32_hi(s, 0) in
  let dummy = rd_le32_pos(s, 0) in
  let htype_hi = le32_hi(s, 4) in
  let htype = rd_le32_pos(s, 4) in
  let hsz_hi = le32_hi(s, 8) in
  let hsz = rd_le32_pos(s, 8) in
  let dsz_hi = le32_hi(s, 12) in
  let dsz = rd_le32_pos(s, 12) in
  let bps_hi = le32_hi(s, 16) in
  let bps = rd_le32_pos(s, 16) in
  let spt_hi = le32_hi(s, 20) in
  let spt = rd_le32_pos(s, 20) in
  let heads_hi = le32_hi(s, 24) in
  let heads = rd_le32_pos(s, 24) in
  let cyl_hi = le32_hi(s, 28) in
  let cyl = rd_le32_pos(s, 28) in
  let s1 = ints_set(s, 1, 0) in
  blen < 32 ? fail_with(s1, 1) :
  (dummy_hi == 1 || dummy != 0) ? fail_with(s1, 2) :
  (htype_hi == 1 || is_valid_hdd_type(htype) == 0) ? fail_with(s1, 3) :
  (hsz_hi == 1 || hsz < 4096 || hsz % 512 != 0) ? fail_with(s1, 4) :
  (dsz_hi == 1 || dsz < 512) ? fail_with(s1, 5) :
  (bps_hi == 1 || is_valid_bps(bps) == 0) ? fail_with(s1, 6) :
  (spt_hi == 1 || spt < 1 || spt > 255) ? fail_with(s1, 7) :
  (heads_hi == 1 || heads < 1 || heads > 255) ? fail_with(s1, 8) :
  (cyl_hi == 1 || cyl < 1 || cyl > 65535) ? fail_with(s1, 9) :
  geom_exact(dsz, bps, spt, heads, cyl) == 0 ? fail_with(s1, 10) :
  s1;

fn rec_check(s:ints, cid:int, expect_ok:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let ok = expect_ok == 1 ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  ints_set(s, 4096 + cid - 1, ok);

fn build_hdi(s:ints, dummy:int, htype:int, hsz:int, dsz:int, bps:int, spt:int, heads:int, cyl:int) -> ints =
  w_le32(w_le32(w_le32(w_le32(w_le32(w_le32(w_le32(w_le32(clear_buf(s),
    0, dummy), 4, htype), 8, hsz), 12, dsz), 16, bps), 20, spt), 24, heads), 28, cyl);

fn build_std(s:ints, htype:int) -> ints =
  build_hdi(s, 0, htype, 4096, 20613120, 512, 33, 4, 305);

// Group A (22 checks)
fn t_a1(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 0), 32), 1, 1);
fn t_a2(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 1), 32), 2, 1);
fn t_a3(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 2), 32), 3, 1);
fn t_a4(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 3), 32), 4, 1);
fn t_a5(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 4), 32), 5, 1);
fn t_a6(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 5), 32), 6, 1);
fn t_a7(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 6), 32), 7, 1);
fn t_a8(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 16), 32), 8, 1);
fn t_a9(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 17), 32), 9, 1);
fn t_a10(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 18), 32), 10, 1);
fn t_a11(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 81920, 256, 16, 2, 10), 32), 11, 1);
fn t_a12(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 163840, 1024, 8, 2, 10), 32), 12, 1);
fn t_a13(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4608, 20613120, 512, 33, 4, 305), 32), 13, 1);
fn t_a14(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 8192, 20613120, 512, 33, 4, 305), 32), 14, 1);
fn t_a15(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 130560, 512, 255, 1, 1), 32), 15, 1);
fn t_a16(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 130560, 512, 1, 255, 1), 32), 16, 1);
fn t_a17(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 33553920, 512, 1, 1, 65535), 32), 17, 1);
fn t_a18(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 512, 512, 1, 1, 1), 32), 18, 1);
fn t_a19(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 0), 0), 19, 0);
fn t_a20(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 0), 31), 20, 0);
fn t_a21(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 1, 0, 4096, 20613120, 512, 33, 4, 305), 32), 21, 0);
fn t_a22(s:ints) -> ints = rec_check(validate_hdi(bset(build_std(s, 0), 3, 128), 32), 22, 0);

// Group B (22 checks)
fn t_b23(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 7), 32), 23, 0);
fn t_b24(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 15), 32), 24, 0);
fn t_b25(s:ints) -> ints = rec_check(validate_hdi(build_std(s, 19), 32), 25, 0);
fn t_b26(s:ints) -> ints = rec_check(validate_hdi(bset(build_std(s, 0), 7, 128), 32), 26, 0);
fn t_b27(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 0, 20613120, 512, 33, 4, 305), 32), 27, 0);
fn t_b28(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 3584, 20613120, 512, 33, 4, 305), 32), 28, 0);
fn t_b29(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4097, 20613120, 512, 33, 4, 305), 32), 29, 0);
fn t_b30(s:ints) -> ints = rec_check(validate_hdi(bset(build_std(s, 0), 11, 128), 32), 30, 0);
fn t_b31(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 0, 512, 33, 4, 305), 32), 31, 0);
fn t_b32(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 256, 256, 1, 1, 1), 32), 32, 0);
fn t_b33(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 513, 512, 1, 1, 1), 32), 33, 0);
fn t_b34(s:ints) -> ints = rec_check(validate_hdi(bset(build_std(s, 0), 15, 128), 32), 34, 0);
fn t_b35(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 512, 128, 4, 1, 1), 32), 35, 0);
fn t_b36(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 2048, 2048, 1, 1, 1), 32), 36, 0);
fn t_b37(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 513, 513, 1, 1, 1), 32), 37, 0);
fn t_b38(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 512, 512, 0, 1, 1), 32), 38, 0);
fn t_b39(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 131072, 512, 256, 1, 1), 32), 39, 0);
fn t_b40(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 512, 512, 1, 0, 1), 32), 40, 0);
fn t_b41(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 131072, 512, 1, 256, 1), 32), 41, 0);
fn t_b42(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 512, 512, 1, 1, 0), 32), 42, 0);
fn t_b43(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 33554432, 512, 1, 1, 65536), 32), 43, 0);
fn t_b44(s:ints) -> ints = rec_check(validate_hdi(build_hdi(s, 0, 0, 4096, 20613120, 512, 33, 4, 306), 32), 44, 0);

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
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 4736073);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
