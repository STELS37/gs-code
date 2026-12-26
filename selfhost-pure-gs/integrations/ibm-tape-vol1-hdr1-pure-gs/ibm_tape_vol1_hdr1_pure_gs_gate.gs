// Pure-GS zero-libc ANSI X3.27 / IBM Standard Label VOL1/HDR1/HDR2 80-byte tape label validator
// Memory map (geo 8192, --region-result):
//   0..3       : [magic=0x564F4C31 ("VOL1"), pass_count, total_tests=44, det_sum]
//   512..530   : parser state & error flags
//   1024..1263 : up to 240-byte input buffer (VOL1 + optional HDR1 + optional HDR2)
//   4000..4043 : self-test results (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=bad_len, 2=bad_vol1_tag, 3=bad_vol_or_owner, 4=bad_std_ver,
//   5=bad_hdr1_tag_or_id, 6=bad_hdr1_num_or_date, 7=bad_hdr2_tag_or_fmt, 8=bad_hdr2_lens

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);
fn set_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let cur = r(s, idx) in w(s, idx, (cond != 0) ? val : cur);

fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn ne(a:int, b:int) -> int = (a != b) ? 1 : 0;
fn lt(a:int, b:int) -> int = (a < b) ? 1 : 0;
fn gt(a:int, b:int) -> int = (a > b) ? 1 : 0;
fn le(a:int, b:int) -> int = (a <= b) ? 1 : 0;
fn ge(a:int, b:int) -> int = (a >= b) ? 1 : 0;

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_b(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn is_print(ch:int) -> int = ge(ch, 32) * le(ch, 126);
fn is_digit(ch:int) -> int = ge(ch, 48) * le(ch, 57);
fn is_upper_alnum(ch:int) -> int = (ge(ch, 65) * le(ch, 90)) + is_digit(ch);

fn fill_space_step(s:ints, i:int, dummy:int) -> ints = w(s, 1024 + i, 32);
fn fill_space(s:ints) -> ints = iterate(fill_space_step, 240, s, 0);

fn chk_print_step(s:ints, i:int, packed:int) -> ints =
  let start = packed / 32 in
  let slen = packed & 31 in
  let active = lt(i, slen) in
  let bad = active * eq(is_print(b(s, start + i)), 0) in
  set_if(s, bad, 520, 1);
fn chk_print(s:ints, start:int, slen:int, dst:int) -> ints =
  let s1 = w(s, 520, 0) in
  let s2 = iterate(chk_print_step, 17, s1, start * 32 + slen) in
  w(s2, dst, r(s2, 520));

fn chk_alnum_step(s:ints, i:int, start:int) -> ints =
  let bad = eq(is_upper_alnum(b(s, start + i)), 0) in
  set_if(s, bad, 520, 1);
fn chk_vol_id(s:ints) -> ints =
  let s1 = w(s, 520, 0) in
  let s2 = iterate(chk_alnum_step, 6, s1, 4) in
  w(s2, 514, r(s2, 520));

fn chk_dig_step(s:ints, i:int, packed:int) -> ints =
  let start = packed / 16 in
  let dlen = packed & 15 in
  let active = lt(i, dlen) in
  let bad = active * eq(is_digit(b(s, start + i)), 0) in
  set_if(s, bad, 520, 1);
fn chk_digits(s:ints, start:int, dlen:int, dst:int) -> ints =
  let s1 = w(s, 520, 0) in
  let s2 = iterate(chk_dig_step, 5, s1, start * 16 + dlen) in
  w(s2, dst, r(s2, 520));

fn parse_dig4(s:ints, off:int) -> int =
  (b(s, off) - 48) * 1000 + (b(s, off + 1) - 48) * 100 + (b(s, off + 2) - 48) * 10 + (b(s, off + 3) - 48);
fn parse_dig5(s:ints, off:int) -> int =
  (b(s, off) - 48) * 10000 + (b(s, off + 1) - 48) * 1000 + (b(s, off + 2) - 48) * 100 + (b(s, off + 3) - 48) * 10 + (b(s, off + 4) - 48);

fn run_hdr1_checks(s:ints) -> ints =
  let s1 = chk_print(s, 84, 17, 516) in
  let s2 = chk_print(s1, 101, 6, 517) in
  let s3 = chk_digits(s2, 107, 4, 521) in
  let s4 = chk_digits(s3, 111, 4, 522) in
  let s5 = chk_digits(s4, 115, 4, 523) in
  let s6 = chk_digits(s5, 119, 2, 524) in
  let s7 = chk_digits(s6, 122, 5, 525) in
  let d_sec = r(s7, 521) in
  let d_seq = r(s7, 522) in
  let d_gen = r(s7, 523) in
  let d_ver = r(s7, 524) in
  let d_dat = r(s7, 525) in
  let dat_sp_bad = ne(b(s7, 121), 32) in
  let seq_zero = eq(d_seq, 0) * lt(parse_dig4(s7, 111), 1) in
  let num_err = d_sec + d_seq + d_gen + d_ver + d_dat + dat_sp_bad + seq_zero in
  w(s7, 518, num_err);

fn run_hdr2_checks(s:ints) -> ints =
  let s1 = chk_digits(s, 165, 5, 526) in
  let s2 = chk_digits(s1, 170, 5, 527) in
  let d_blk = r(s2, 526) in
  let d_rec = r(s2, 527) in
  let blk = (d_blk == 0) ? parse_dig5(s2, 165) : 0 in
  let rec_v = (d_rec == 0) ? parse_dig5(s2, 170) : 0 in
  let bad_lens = d_blk + d_rec + lt(blk, 1) + lt(rec_v, 1) + gt(rec_v, blk) in
  w(s2, 519, bad_lens);

fn validate_tape(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 512, buf_len) in
  let s1 = chk_vol_id(s0) in
  let s2 = chk_print(s1, 37, 14, 515) in
  let s3 = run_hdr1_checks(s2) in
  let s4 = run_hdr2_checks(s3) in
  let rem = buf_len - (buf_len / 80) * 80 in
  let bad_len = lt(buf_len, 80) + ne(rem, 0) + gt(buf_len, 240) in
  let vol1_ok = eq(b(s4, 0), 86) * eq(b(s4, 1), 79) * eq(b(s4, 2), 76) * eq(b(s4, 3), 49) in
  let bad_vol_owner = r(s4, 514) + r(s4, 515) in
  let lsv = b(s4, 79) in
  let lsv_ok = eq(lsv, 49) + eq(lsv, 50) + eq(lsv, 51) + eq(lsv, 52) + eq(lsv, 32) in
  let has_h1 = ge(buf_len, 160) in
  let h1_tag_ok = eq(b(s4, 80), 72) * eq(b(s4, 81), 68) * eq(b(s4, 82), 82) * eq(b(s4, 83), 49) in
  let bad_h1_tag_id = has_h1 * (eq(h1_tag_ok, 0) + r(s4, 516) + r(s4, 517)) in
  let bad_h1_num = has_h1 * r(s4, 518) in
  let has_h2 = ge(buf_len, 240) in
  let h2_tag_ok = eq(b(s4, 160), 72) * eq(b(s4, 161), 68) * eq(b(s4, 162), 82) * eq(b(s4, 163), 50) in
  let rf = b(s4, 164) in
  let rf_ok = eq(rf, 70) + eq(rf, 68) + eq(rf, 83) + eq(rf, 85) + eq(rf, 86) in
  let bad_h2_tag_fmt = has_h2 * (eq(h2_tag_ok, 0) + eq(rf_ok, 0)) in
  let bad_h2_lens = has_h2 * r(s4, 519) in
  let e8 = (bad_h2_lens != 0) ? 8 : 0 in
  let e7 = (bad_h2_tag_fmt != 0) ? 7 : e8 in
  let e6 = (bad_h1_num != 0) ? 6 : e7 in
  let e5 = (bad_h1_tag_id != 0) ? 5 : e6 in
  let e4 = (lsv_ok == 0) ? 4 : e5 in
  let e3 = (bad_vol_owner != 0) ? 3 : e4 in
  let e2 = (vol1_ok == 0) ? 2 : e3 in
  let err = (bad_len != 0) ? 1 : e2 in
  w(s4, 513, err);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = r(s, 513) in
  let ok = eq(got, exp_err) in
  let s1 = w(s, 4000 + tid, ok) in
  let pc = r(s1, 1) in
  let acc = r(s1, 7031) in
  let d = (ok != 0) ? (tid + 1) : 0 in
  let s2 = w(s1, 1, pc + ok) in
  w(s2, 7031, acc + d);

fn wr_str4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = wr_b(s, off, c0) in
  let s2 = wr_b(s1, off + 1, c1) in
  let s3 = wr_b(s2, off + 2, c2) in
  wr_b(s3, off + 3, c3);

fn wr_dig4(s:ints, off:int, v:int) -> ints =
  let d0 = v / 1000 in
  let r0 = v - d0 * 1000 in
  let d1 = r0 / 100 in
  let r1 = r0 - d1 * 100 in
  let d2 = r1 / 10 in
  let d3 = r1 - d2 * 10 in
  wr_str4(s, off, 48 + d0, 48 + d1, 48 + d2, 48 + d3);

fn wr_dig5(s:ints, off:int, v:int) -> ints =
  let d0 = v / 10000 in
  let s1 = wr_b(s, off, 48 + d0) in
  wr_dig4(s1, off + 1, v - d0 * 10000);

fn base_tape(s:ints) -> ints =
  let s1 = fill_space(s) in
  let s2 = wr_str4(s1, 0, 86, 79, 76, 49) in
  let s3 = wr_str4(s2, 4, 84, 65, 80, 48) in
  let s4 = wr_b(wr_b(s3, 8, 48), 9, 49) in
  let s5 = wr_b(wr_b(s4, 37, 71), 38, 83) in
  let s6 = wr_b(s5, 79, 51) in
  let s7 = wr_str4(s6, 80, 72, 68, 82, 49) in
  let s8 = wr_str4(s7, 84, 68, 65, 84, 65) in
  let s9 = wr_dig4(s8, 107, 1) in
  let s10 = wr_dig4(s9, 111, 1) in
  let s11 = wr_dig4(s10, 115, 1) in
  let s12 = wr_b(wr_b(s11, 119, 48), 120, 48) in
  let s13 = wr_b(s12, 121, 32) in
  let s14 = wr_dig5(s13, 122, 26360) in
  let s15 = wr_str4(s14, 160, 72, 68, 82, 50) in
  let s16 = wr_b(s15, 164, 70) in
  let s17 = wr_dig5(s16, 165, 800) in
  wr_dig5(s17, 170, 80);

// Batch 1: valid vectors t01..t12
fn t01(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 80), 0, 0);
fn t02(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 49), 80), 1, 0);
fn t03(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 50), 80), 2, 0);
fn t04(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 52), 80), 3, 0);
fn t05(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 32), 80), 4, 0);
fn t06(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 160), 5, 0);
fn t07(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 240), 6, 0);
fn t08(s:ints) -> ints = rec_test(validate_tape(wr_dig5(wr_dig5(wr_b(base_tape(s), 164, 68), 165, 2048), 170, 2048), 240), 7, 0);
fn t09(s:ints) -> ints = rec_test(validate_tape(wr_dig5(wr_dig5(wr_b(base_tape(s), 164, 83), 165, 32760), 170, 1000), 240), 8, 0);
fn t10(s:ints) -> ints = rec_test(validate_tape(wr_dig5(wr_dig5(wr_b(base_tape(s), 164, 85), 165, 4096), 170, 4096), 240), 9, 0);
fn t11(s:ints) -> ints = rec_test(validate_tape(wr_dig5(wr_dig5(wr_b(base_tape(s), 164, 86), 165, 65535), 170, 1), 240), 10, 0);
fn t12(s:ints) -> ints =
  let s1 = wr_str4(base_tape(s), 4, 48, 49, 50, 51) in
  let s2 = wr_b(wr_b(s1, 8, 52), 9, 53) in
  rec_test(validate_tape(wr_dig4(s2, 111, 9999), 160), 11, 0);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in let s11 = t11(s10) in t12(s11);

// Batch 2: err=1 len, err=2 VOL1 tag, err=3 vol_id/owner, err=4 std_ver
fn t13(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 0), 12, 1);
fn t14(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 79), 13, 1);
fn t15(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 81), 14, 1);
fn t16(s:ints) -> ints = rec_test(validate_tape(base_tape(s), 165), 15, 1);
fn t17(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 3, 50), 80), 16, 2);
fn t18(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 0, 118), 80), 17, 2);
fn t19(s:ints) -> ints = rec_test(validate_tape(wr_str4(base_tape(s), 0, 72, 68, 82, 49), 80), 18, 2);
fn t20(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 4, 97), 80), 19, 3);
fn t21(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 6, 32), 80), 20, 3);
fn t22(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 9, 45), 80), 21, 3);
fn t23(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 37, 31), 80), 22, 3);
fn t24(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 50, 127), 80), 23, 3);
fn t25(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 48), 80), 24, 4);
fn t26(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 53), 80), 25, 4);
fn t27(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 79, 65), 80), 26, 4);

fn run_batch2(s:ints) -> ints =
  let s1 = t13(s) in let s2 = t14(s1) in let s3 = t15(s2) in let s4 = t16(s3) in
  let s5 = t17(s4) in let s6 = t18(s5) in let s7 = t19(s6) in let s8 = t20(s7) in
  let s9 = t21(s8) in let s10 = t22(s9) in let s11 = t23(s10) in let s12 = t24(s11) in
  let s13 = t25(s12) in let s14 = t26(s13) in t27(s14);

// Batch 3: err=5 HDR1 tag/id, err=6 HDR1 num/date
fn t28(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 83, 50), 160), 27, 5);
fn t29(s:ints) -> ints = rec_test(validate_tape(wr_str4(base_tape(s), 80, 69, 79, 70, 49), 160), 28, 5);
fn t30(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 84, 7), 160), 29, 5);
fn t31(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 101, 128), 160), 30, 5);
fn t32(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 107, 65), 160), 31, 6);
fn t33(s:ints) -> ints = rec_test(validate_tape(wr_dig4(base_tape(s), 111, 0), 160), 32, 6);
fn t34(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 115, 32), 160), 33, 6);
fn t35(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 120, 88), 160), 34, 6);
fn t36(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 121, 48), 160), 35, 6);

fn run_batch3(s:ints) -> ints =
  let s1 = t28(s) in let s2 = t29(s1) in let s3 = t30(s2) in let s4 = t31(s3) in
  let s5 = t32(s4) in let s6 = t33(s5) in let s7 = t34(s6) in let s8 = t35(s7) in t36(s8);

// Batch 4: err=7 HDR2 tag/fmt, err=8 HDR2 lens
fn t37(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 163, 49), 240), 36, 7);
fn t38(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 164, 66), 240), 37, 7);
fn t39(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 164, 102), 240), 38, 7);
fn t40(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 164, 32), 240), 39, 7);
fn t41(s:ints) -> ints = rec_test(validate_tape(wr_dig5(base_tape(s), 165, 0), 240), 40, 8);
fn t42(s:ints) -> ints = rec_test(validate_tape(wr_dig5(base_tape(s), 170, 0), 240), 41, 8);
fn t43(s:ints) -> ints = rec_test(validate_tape(wr_dig5(base_tape(s), 170, 801), 240), 42, 8);
fn t44(s:ints) -> ints = rec_test(validate_tape(wr_b(base_tape(s), 165, 65), 240), 43, 8);

fn run_batch4(s:ints) -> ints =
  let s1 = t37(s) in let s2 = t38(s1) in let s3 = t39(s2) in let s4 = t40(s3) in
  let s5 = t41(s4) in let s6 = t42(s5) in let s7 = t43(s6) in t44(s7);

fn finalize_hdr(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1448037425) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  finalize_hdr(s5);
