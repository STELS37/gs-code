// Pure-GS zero-libc SGI IRIX Volume Header (0x0BE5A941, 512-byte BE disk label) validator
// Layout (0x000..0x1FF, big-endian):
//   0x000..0x003: BE32 vh_magic == 0x0BE5A941
//   0x004..0x005: BE16 vh_rootpt (0..15)
//   0x006..0x007: BE16 vh_swappt (0..15)
//   0x008..0x017: 16-byte NUL-padded printable ASCII vh_bootfile (0x20..0x7E)
//   0x018..0x047: vh_dp (48 B device parameters, included in checksum)
//   0x048..0x137: vh_vd[15] (240 B volume directory, included in checksum)
//   0x138..0x1F7: vh_pt[16] (16 * 12 B: BE32 pt_nblks, pt_firstlbn, pt_type 0..13)
//   0x1F8..0x1FB: BE32 vh_csum (two's complement: sum of 128 BE32 words == 0 mod 2^32)
//   0x1FC..0x1FF: BE32 vh_pad (included in checksum)
// Memory map (geo 8192, --region-result):
//   0..3       : [magic=0x49524958 ("IRIX"), pass_count, total_tests=44, det_sum]
//   512..522   : [len, err, sum_hi, sum_lo, boot_nul_seen, rootpt, swappt, active_parts, boot_err, ptype_err, ptovf_err]
//   1024..1535 : 512-byte input buffer
//   4000..4043 : self-test results (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc, 2=bad_magic, 3=bad_root_or_swap, 4=bad_bootfile,
//   5=bad_pt_type, 6=bad_pt_bounds_or_ovf, 7=bad_checksum

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);
fn set_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let cur = r(s, idx) in w(s, idx, (cond != 0) ? val : cur);

fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn ne(a:int, b:int) -> int = (a != b) ? 1 : 0;
fn lt(a:int, b:int) -> int = (a < b) ? 1 : 0;
fn gt(a:int, b:int) -> int = (a > b) ? 1 : 0;
fn le(a:int, b:int) -> int = (a <= b) ? 1 : 0;

fn rd_be16(s:ints, off:int) -> int = r(s, 1024 + off) * 256 + r(s, 1024 + off + 1);

fn clear_buf_step(s:ints, i:int, dummy:int) -> ints = w(s, 1024 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 512, s, 0);

fn wr_be16(s:ints, off:int, val:int) -> ints =
  let s1 = w(s, 1024 + off, (val / 256) & 255) in
  w(s1, 1024 + off + 1, val & 255);

fn wr_be32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  let s1 = wr_be16(s, off, hi) in
  wr_be16(s1, off + 2, lo);

fn wr_pt(s:ints, idx:int, n_hi:int, n_lo:int, f_hi:int, f_lo:int, t_hi:int, t_lo:int) -> ints =
  let base = 312 + idx * 12 in
  let s1 = wr_be32_hl(s, base, n_hi, n_lo) in
  let s2 = wr_be32_hl(s1, base + 4, f_hi, f_lo) in
  wr_be32_hl(s2, base + 8, t_hi, t_lo);

fn wr_magic(s:ints) -> ints =
  let s1 = w(s, 1024, 11) in
  let s2 = w(s1, 1025, 229) in
  let s3 = w(s2, 1026, 169) in
  w(s3, 1027, 65);

fn csum_accum_step(s:ints, i:int, dummy:int) -> ints =
  let off = 1024 + i * 4 in
  let w_hi = r(s, off) * 256 + r(s, off + 1) in
  let w_lo = r(s, off + 2) * 256 + r(s, off + 3) in
  let s_hi = r(s, 514) in
  let s_lo = r(s, 515) in
  let lo_tot = s_lo + w_lo in
  let carry = lo_tot / 65536 in
  let new_lo = lo_tot - carry * 65536 in
  let hi_tot = s_hi + w_hi + carry in
  let new_hi = hi_tot - (hi_tot / 65536) * 65536 in
  let s1 = w(s, 514, new_hi) in
  w(s1, 515, new_lo);

fn run_csum(s:ints) -> ints =
  let s1 = w(s, 514, 0) in
  let s2 = w(s1, 515, 0) in
  iterate(csum_accum_step, 128, s2, 0);

fn fix_csum(s:ints) -> ints =
  let s1 = wr_be32_hl(s, 504, 0, 0) in
  let s2 = run_csum(s1) in
  let sh = r(s2, 514) in
  let sl = r(s2, 515) in
  let is_zero = eq(sh, 0) * eq(sl, 0) in
  let c_lo = (sl == 0) ? 0 : (65536 - sl) in
  let borrow = (sl == 0) ? 0 : 1 in
  let c_hi_raw = 65536 - sh - borrow in
  let c_hi = c_hi_raw - (c_hi_raw / 65536) * 65536 in
  let f_hi = (is_zero != 0) ? 0 : c_hi in
  let f_lo = (is_zero != 0) ? 0 : c_lo in
  wr_be32_hl(s2, 504, f_hi, f_lo);

fn bootfile_step(s:ints, i:int, dummy:int) -> ints =
  let ch = r(s, 1032 + i) in
  let nul_seen = r(s, 516) in
  let is_nul = eq(ch, 0) in
  let bad_after_nul = ne(nul_seen, 0) * ne(ch, 0) in
  let out_rng = lt(ch, 32) + gt(ch, 126) in
  let bad_ascii = eq(nul_seen, 0) * ne(ch, 0) * out_rng in
  let s1 = set_if(s, is_nul, 516, 1) in
  set_if(s1, bad_after_nul + bad_ascii, 520, 1);

fn run_bootfile(s:ints) -> ints =
  let s1 = w(s, 516, 0) in
  let s2 = w(s1, 520, 0) in
  iterate(bootfile_step, 16, s2, 0);

fn part_step(s:ints, i:int, dummy:int) -> ints =
  let base = 312 + i * 12 in
  let n_hi = rd_be16(s, base) in
  let n_lo = rd_be16(s, base + 2) in
  let f_hi = rd_be16(s, base + 4) in
  let f_lo = rd_be16(s, base + 6) in
  let t_hi = rd_be16(s, base + 8) in
  let t_lo = rd_be16(s, base + 10) in
  let bad_type = ne(t_hi, 0) + gt(t_lo, 13) in
  let n_zero = eq(n_hi, 0) * eq(n_lo, 0) in
  let f_nz = ne(f_hi, 0) + ne(f_lo, 0) in
  let bad_empty = n_zero * f_nz in
  let lo_sum = n_lo + f_lo in
  let carry = lo_sum / 65536 in
  let hi_sum = n_hi + f_hi + carry in
  let ovf = gt(hi_sum, 65535) in
  let s1 = set_if(s, bad_type, 521, 1) in
  let s2 = set_if(s1, bad_empty + ovf, 522, 1) in
  let cur_act = r(s2, 519) in
  w(s2, 519, (n_zero == 0) ? (cur_act + 1) : cur_act);

fn run_parts(s:ints) -> ints =
  let s1 = w(s, 519, 0) in
  let s2 = w(s1, 521, 0) in
  let s3 = w(s2, 522, 0) in
  iterate(part_step, 16, s3, 0);

fn validate_irix_vh(s:ints, length:int) -> ints =
  let s0 = w(s, 512, length) in
  let s1 = run_bootfile(s0) in
  let s2 = run_parts(s1) in
  let s3 = run_csum(s2) in
  let m_hi = rd_be16(s3, 0) in
  let m_lo = rd_be16(s3, 2) in
  let magic_ok = eq(m_hi, 3045) * eq(m_lo, 43329) in
  let rootpt = rd_be16(s3, 4) in
  let swappt = rd_be16(s3, 6) in
  let s4 = w(s3, 517, rootpt) in
  let s5 = w(s4, 518, swappt) in
  let pts_ok = le(rootpt, 15) * le(swappt, 15) in
  let boot_err = r(s5, 520) in
  let ptype_err = r(s5, 521) in
  let ptovf_err = r(s5, 522) in
  let csum_ok = eq(r(s5, 514), 0) * eq(r(s5, 515), 0) in
  let e7 = (csum_ok == 0) ? 7 : 0 in
  let e6 = (ptovf_err != 0) ? 6 : e7 in
  let e5 = (ptype_err != 0) ? 5 : e6 in
  let e4 = (boot_err != 0) ? 4 : e5 in
  let e3 = (pts_ok == 0) ? 3 : e4 in
  let e2 = (magic_ok == 0) ? 2 : e3 in
  let err = (length < 512) ? 1 : e2 in
  w(s5, 513, err);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = r(s, 513) in
  let ok = (got == exp_err) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, ok) in
  let pc = r(s1, 1) in
  let acc = r(s1, 7031) in
  let d = (ok != 0) ? (tid + 1) : 0 in
  let s2 = w(s1, 1, pc + ok) in
  w(s2, 7031, acc + d);

fn base_vh(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = wr_magic(s1) in
  let s3 = wr_be16(s2, 4, 0) in
  wr_be16(s3, 6, 1);

fn wr_unix_boot(s:ints) -> ints =
  let s1 = w(s, 1032, 47) in
  let s2 = w(s1, 1033, 117) in
  let s3 = w(s2, 1034, 110) in
  let s4 = w(s3, 1035, 105) in
  w(s4, 1036, 120);

fn fill_full_boot_step(s:ints, i:int, dummy:int) -> ints = w(s, 1032 + i, 65 + i);
fn fill_full_boot(s:ints) -> ints = iterate(fill_full_boot_step, 16, s, 0);

fn fill_14_types_step(s:ints, i:int, dummy:int) -> ints = wr_pt(s, i, 0, 100, 0, i * 100, 0, i);
fn fill_14_types(s:ints) -> ints = iterate(fill_14_types_step, 14, s, 0);

fn fill_16_parts_step(s:ints, i:int, dummy:int) -> ints =
  let m = i - (i / 3) * 3 in
  let pt = (m == 0) ? 10 : ((m == 1) ? 7 : 8) in
  wr_pt(s, i, 0, 200, 0, i * 200, 0, pt);
fn fill_16_parts(s:ints) -> ints = iterate(fill_16_parts_step, 16, s, 0);

fn fill_dp_vd_step(s:ints, i:int, dummy:int) -> ints = w(s, 1048 + i, (i * 13 + 7) & 255);
fn fill_dp_vd(s:ints) -> ints = iterate(fill_dp_vd_step, 288, s, 0);

// Batch 1: valid vectors t01..t12
fn t01(s:ints) -> ints = let s1 = fix_csum(base_vh(s)) in rec_test(validate_irix_vh(s1, 512), 0, 0);
fn t02(s:ints) -> ints =
  let s1 = wr_unix_boot(base_vh(s)) in
  let s2 = wr_pt(s1, 0, 1, 0, 0, 4096, 0, 10) in
  let s3 = wr_pt(s2, 1, 0, 32768, 1, 4096, 0, 3) in
  let s4 = wr_pt(s3, 8, 0, 4096, 0, 0, 0, 0) in
  let s5 = wr_pt(s4, 10, 2, 0, 0, 0, 0, 6) in
  let s6 = fix_csum(s5) in
  rec_test(validate_irix_vh(s6, 512), 1, 0);
fn t03(s:ints) -> ints =
  let s1 = wr_be16(wr_be16(base_vh(s), 4, 15), 6, 15) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 2, 0);
fn t04(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(fill_full_boot(base_vh(s))), 512), 3, 0);
fn t05(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1032, 97)), 512), 4, 0);
fn t06(s:ints) -> ints =
  let s1 = w(w(base_vh(s), 1032, 32), 1033, 126) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 5, 0);
fn t07(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(fill_14_types(base_vh(s))), 512), 6, 0);
fn t08(s:ints) -> ints =
  let s1 = wr_pt(base_vh(s), 0, 0, 65535, 32767, 0, 0, 10) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 7, 0);
fn t09(s:ints) -> ints =
  let s1 = wr_be32_hl(base_vh(s), 508, 4660, 22136) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 8, 0);
fn t10(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(fill_dp_vd(base_vh(s))), 512), 9, 0);
fn t11(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(fill_16_parts(base_vh(s))), 512), 10, 0);
fn t12(s:ints) -> ints =
  let s1 = wr_pt(base_vh(s), 0, 0, 65535, 65535, 0, 0, 6) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 11, 0);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in let s11 = t11(s10) in t12(s11);

// Batch 2: truncation (err=1), bad magic (err=2), bad rootpt/swappt (err=3)
fn t13(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(base_vh(s)), 0), 12, 1);
fn t14(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(base_vh(s)), 4), 13, 1);
fn t15(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(base_vh(s)), 508), 14, 1);
fn t16(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(base_vh(s)), 511), 15, 1);
fn t17(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be32_hl(base_vh(s), 0, 0, 0)), 512), 16, 2);
fn t18(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1027, 64)), 512), 17, 2);
fn t19(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1027, 66)), 512), 18, 2);
fn t20(s:ints) -> ints =
  let s1 = w(w(w(w(base_vh(s), 1024, 65), 1025, 169), 1026, 229), 1027, 11) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 19, 2);
fn t21(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1024, 123)), 512), 20, 2);
fn t22(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be16(base_vh(s), 4, 16)), 512), 21, 3);
fn t23(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be16(base_vh(s), 4, 255)), 512), 22, 3);
fn t24(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be16(base_vh(s), 4, 32768)), 512), 23, 3);
fn t25(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be16(base_vh(s), 6, 16)), 512), 24, 3);
fn t26(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be16(base_vh(s), 6, 256)), 512), 25, 3);
fn t27(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_be16(wr_be16(base_vh(s), 4, 20), 6, 30)), 512), 26, 3);

fn run_batch2(s:ints) -> ints =
  let s1 = t13(s) in let s2 = t14(s1) in let s3 = t15(s2) in let s4 = t16(s3) in
  let s5 = t17(s4) in let s6 = t18(s5) in let s7 = t19(s6) in let s8 = t20(s7) in
  let s9 = t21(s8) in let s10 = t22(s9) in let s11 = t23(s10) in let s12 = t24(s11) in
  let s13 = t25(s12) in let s14 = t26(s13) in t27(s14);

// Batch 3: bad bootfile (err=4)
fn t28(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1032, 1)), 512), 27, 4);
fn t29(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1032, 31)), 512), 28, 4);
fn t30(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1032, 127)), 512), 29, 4);
fn t31(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1032, 128)), 512), 30, 4);
fn t32(s:ints) -> ints =
  let s1 = w(wr_unix_boot(base_vh(s)), 1038, 120) in
  rec_test(validate_irix_vh(fix_csum(s1), 512), 31, 4);
fn t33(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(w(base_vh(s), 1047, 32)), 512), 32, 4);

fn run_batch3(s:ints) -> ints =
  let s1 = t28(s) in let s2 = t29(s1) in let s3 = t30(s2) in
  let s4 = t31(s3) in let s5 = t32(s4) in t33(s5);

// Batch 4: bad ptype (err=5), partition overflow/empty (err=6), bad checksum (err=7)
fn t34(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 0, 0, 100, 0, 0, 0, 14)), 512), 33, 5);
fn t35(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 5, 0, 100, 0, 0, 0, 99)), 512), 34, 5);
fn t36(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 15, 0, 100, 0, 0, 1, 0)), 512), 35, 5);
fn t37(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 2, 0, 100, 0, 0, 65535, 65535)), 512), 36, 5);
fn t38(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 0, 1, 0, 65535, 0, 0, 10)), 512), 37, 6);
fn t39(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 3, 0, 1, 65535, 65535, 0, 10)), 512), 38, 6);
fn t40(s:ints) -> ints = rec_test(validate_irix_vh(fix_csum(wr_pt(base_vh(s), 1, 0, 0, 0, 100, 0, 0)), 512), 39, 6);
fn t41(s:ints) -> ints =
  let s1 = fix_csum(base_vh(s)) in
  let lo = r(s1, 1531) in
  let s2 = w(s1, 1531, (lo + 1) & 255) in
  rec_test(validate_irix_vh(s2, 512), 40, 7);
fn t42(s:ints) -> ints =
  let s1 = fix_csum(base_vh(s)) in
  let lo = r(s1, 1531) in
  let s2 = w(s1, 1531, (lo + 255) & 255) in
  rec_test(validate_irix_vh(s2, 512), 41, 7);
fn t43(s:ints) -> ints =
  let s1 = fix_csum(base_vh(s)) in
  let s2 = w(s1, 1048, 1) in
  rec_test(validate_irix_vh(s2, 512), 42, 7);
fn t44(s:ints) -> ints =
  let s1 = fix_csum(base_vh(s)) in
  let s2 = w(s1, 1535, 1) in
  rec_test(validate_irix_vh(s2, 512), 43, 7);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn finalize_hdr(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1229998424) in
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
