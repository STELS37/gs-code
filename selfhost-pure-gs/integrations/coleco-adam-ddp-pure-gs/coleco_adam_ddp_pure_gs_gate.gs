// Coleco Adam .ddp Digital Data Pack EOS Directory Block & Entry Validator (Pure-GS zero-libc)
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts, no reserved keyword 'record'.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn rd_u16_le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn wr_u16_le(s:ints, off:int, v:int) -> ints =
  let lo = v % 256 in
  let hi = (v / 256) % 256 in
  let s1 = w(s, off, lo) in
  w(s1, off + 1, hi);

fn __l_clr(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_1024(s:ints) -> ints = iterate(__l_clr, 1024, s, 0);

fn is_pr(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn chk_11_pr(s:ints, off:int) -> int =
  is_pr(r(s, off)) * is_pr(r(s, off + 1)) * is_pr(r(s, off + 2)) *
  is_pr(r(s, off + 3)) * is_pr(r(s, off + 4)) * is_pr(r(s, off + 5)) *
  is_pr(r(s, off + 6)) * is_pr(r(s, off + 7)) * is_pr(r(s, off + 8)) *
  is_pr(r(s, off + 9)) * is_pr(r(s, off + 10));

// Scratch slots:
// 7800 = err_code (0 = OK)
// 7801 = active_entries
// 7802 = dir_blocks
// 7803 = max_files
// 7804 = total_blocks
// 7805 = scan_limit

fn check_active_entry(s:ints, off:int) -> ints =
  let ftype = r(s, off + 11) in
  let first_blk = rd_u16_le(s, off + 12) in
  let blk_alloc = rd_u16_le(s, off + 14) in
  let blk_used = rd_u16_le(s, off + 16) in
  let fsize_lo = rd_u16_le(s, off + 18) in
  let total_blk = r(s, 7804) in
  let e = r(s, off) == 32 ? 8 :
          (chk_11_pr(s, off) == 0 ? 7 :
          (ftype == 0 ? 9 :
          (blk_alloc == 0 ? 11 :
          (first_blk == 0 ? 10 :
          (blk_used > blk_alloc ? 12 :
          ((total_blk != 0 && first_blk + blk_alloc > total_blk) ? 13 :
          ((blk_used == 0 && fsize_lo != 0) ? 14 : 0))))))) in
  e != 0 ? w(s, 7800, e) : w(s, 7801, r(s, 7801) + 1);

fn parse_one_entry(s:ints, off:int) -> ints =
  let b0 = r(s, off) in
  (b0 == 0 || b0 == 229) ? s : check_active_entry(s, off);

fn __l_walk_entries(s:ints, i:int, ctx:int) -> ints =
  r(s, 7800) != 0 ? s :
  (i >= r(s, 7805) ? s : parse_one_entry(s, 64 + i * 20));

fn walk_entries(s:ints, buf_len:int) -> ints =
  let rem = buf_len - 64 in
  let avail = rem / 20 in
  let mf = r(s, 7803) in
  let lim = avail < mf ? avail : mf in
  let s1 = w(s, 7805, lim) in
  iterate(__l_walk_entries, 48, s1, 0);

fn parse_entries(s:ints, buf_len:int) -> ints =
  ((buf_len - 64) % 20) != 0 ? w(s, 7800, 6) : walk_entries(s, buf_len);

fn check_hdr_fields(s:ints, buf_len:int) -> ints =
  let dir_blk = rd_u16_le(s, 12) in
  let max_f = rd_u16_le(s, 14) in
  let tot_blk = rd_u16_le(s, 16) in
  let s1 = w(s, 7802, dir_blk) in
  let s2 = w(s1, 7803, max_f) in
  let s3 = w(s2, 7804, tot_blk) in
  let e = (dir_blk == 0 || dir_blk > 64) ? 3 :
          ((max_f == 0 || max_f > 48) ? 4 :
          ((tot_blk != 0 && tot_blk < dir_blk) ? 5 : 0)) in
  e != 0 ? w(s3, 7800, e) : parse_entries(s3, buf_len);

fn parse_header(s:ints, buf_len:int) -> ints =
  (r(s, 0) <= 32 || chk_11_pr(s, 0) == 0) ? w(s, 7800, 2) : check_hdr_fields(s, buf_len);

fn parse_ddp(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  let s1 = w(s0, 7801, 0) in
  let s2 = w(s1, 7802, 0) in
  let s3 = w(s2, 7803, 0) in
  let s4 = w(s3, 7804, 0) in
  let s5 = w(s4, 7805, 0) in
  buf_len < 64 ? w(s5, 7800, 1) : parse_header(s5, buf_len);

// Test builders
fn put_label(s:ints) -> ints =
  let s1 = w(s, 0, 65) in let s2 = w(s1, 1, 68) in let s3 = w(s2, 2, 65) in
  let s4 = w(s3, 3, 77) in let s5 = w(s4, 4, 95) in let s6 = w(s5, 5, 80) in
  let s7 = w(s6, 6, 65) in let s8 = w(s7, 7, 67) in let s9 = w(s8, 8, 75) in
  let s10 = w(s9, 9, 32) in w(s10, 10, 32);

fn build_valid_hdr(s:ints) -> ints =
  let s0 = clr_1024(s) in
  let s1 = put_label(s0) in
  let s2 = wr_u16_le(s1, 12, 2) in
  let s3 = wr_u16_le(s2, 14, 16) in
  wr_u16_le(s3, 16, 256);

fn put_entry(s:ints, off:int, c0:int, c1:int, c2:int, ftype:int, fblk:int, ba:int, bu:int, sz:int) -> ints =
  let s1 = w(s, off, c0) in let s2 = w(s1, off + 1, c1) in let s3 = w(s2, off + 2, c2) in
  let s4 = w(s3, off + 3, 32) in let s5 = w(s4, off + 4, 32) in let s6 = w(s5, off + 5, 32) in
  let s7 = w(s6, off + 6, 32) in let s8 = w(s7, off + 7, 32) in let s9 = w(s8, off + 8, 32) in
  let s10 = w(s9, off + 9, 32) in let s11 = w(s10, off + 10, 32) in
  let s12 = w(s11, off + 11, ftype) in
  let s13 = wr_u16_le(s12, off + 12, fblk) in
  let s14 = wr_u16_le(s13, off + 14, ba) in
  let s15 = wr_u16_le(s14, off + 16, bu) in
  wr_u16_le(s15, off + 18, sz);

fn build_1_entry(s:ints) -> ints =
  put_entry(build_valid_hdr(s), 64, 66, 65, 83, 1, 4, 4, 3, 2500);

fn build_3_entries(s:ints) -> ints =
  let s0 = build_valid_hdr(s) in
  let s1 = put_entry(s0, 64, 65, 66, 67, 1, 4, 4, 4, 4096) in
  let s2 = put_entry(s1, 84, 68, 69, 70, 2, 10, 6, 2, 1500) in
  put_entry(s2, 104, 71, 72, 73, 3, 20, 2, 1, 512);

fn build_4_entries(s:ints) -> ints =
  let s0 = build_3_entries(s) in
  put_entry(s0, 124, 74, 75, 76, 4, 30, 8, 5, 4200);

fn rec_test(s:ints, tid:int, ok:int) -> ints =
  w(s, 7943 + tid, ok);

fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

fn check_ok_used(s:ints, tid:int, exp_used:int) -> ints =
  rec_test(s, tid, (r(s, 7800) == 0 && r(s, 7801) == exp_used) ? 1 : 0);

// Group 1 (1..15)
fn t01(s:ints) -> ints = check_ok_used(parse_ddp(build_valid_hdr(s), 1024), 1, 0);
fn t02(s:ints) -> ints = check_ok_used(parse_ddp(build_1_entry(s), 1024), 2, 1);
fn t03(s:ints) -> ints = check_ok_used(parse_ddp(build_3_entries(s), 1024), 3, 3);
fn t04(s:ints) -> ints = check_ok_used(parse_ddp(w(build_valid_hdr(s), 64, 229), 1024), 4, 0);
fn t05(s:ints) -> ints = check_ok_used(parse_ddp(w(build_3_entries(s), 84, 229), 1024), 5, 2);
fn t06(s:ints) -> ints = check_err(parse_ddp(build_valid_hdr(s), 0), 6, 1);
fn t07(s:ints) -> ints = check_err(parse_ddp(build_valid_hdr(s), 32), 7, 1);
fn t08(s:ints) -> ints = check_err(parse_ddp(build_valid_hdr(s), 63), 8, 1);
fn t09(s:ints) -> ints = check_err(parse_ddp(w(build_valid_hdr(s), 0, 0), 1024), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_ddp(w(build_valid_hdr(s), 0, 32), 1024), 10, 2);
fn t11(s:ints) -> ints = check_err(parse_ddp(w(build_valid_hdr(s), 5, 7), 1024), 11, 2);
fn t12(s:ints) -> ints = check_err(parse_ddp(w(build_valid_hdr(s), 10, 127), 1024), 12, 2);
fn t13(s:ints) -> ints = check_err(parse_ddp(w(build_valid_hdr(s), 3, 128), 1024), 13, 2);
fn t14(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_valid_hdr(s), 12, 0), 1024), 14, 3);
fn t15(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_valid_hdr(s), 12, 65), 1024), 15, 3);

// Group 2 (16..30)
fn t16(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_valid_hdr(s), 12, 1), 1024), 16, 0);
fn t17(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_valid_hdr(s), 12, 64), 1024), 17, 0);
fn t18(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_valid_hdr(s), 14, 0), 1024), 18, 4);
fn t19(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_valid_hdr(s), 14, 49), 1024), 19, 4);
fn t20(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_valid_hdr(s), 14, 1), 1024), 20, 0);
fn t21(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_valid_hdr(s), 14, 48), 1024), 21, 0);
fn t22(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_valid_hdr(s), 16, 1), 1024), 22, 5);
fn t23(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_valid_hdr(s), 16, 0), 1024), 23, 0);
fn t24(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_valid_hdr(s), 16, 2), 1024), 24, 0);
fn t25(s:ints) -> ints = check_ok_used(parse_ddp(build_valid_hdr(s), 64), 25, 0);
fn t26(s:ints) -> ints = check_err(parse_ddp(build_valid_hdr(s), 75), 26, 6);
fn t27(s:ints) -> ints = check_err(parse_ddp(build_valid_hdr(s), 83), 27, 6);
fn t28(s:ints) -> ints = check_ok_used(parse_ddp(build_1_entry(s), 84), 28, 1);
fn t29(s:ints) -> ints = check_err(parse_ddp(w(build_1_entry(s), 64 + 1, 1), 1024), 29, 7);
fn t30(s:ints) -> ints = check_err(parse_ddp(w(build_1_entry(s), 64 + 10, 127), 1024), 30, 7);

// Group 3 (31..44)
fn t31(s:ints) -> ints = check_err(parse_ddp(w(build_1_entry(s), 64 + 4, 254), 1024), 31, 7);
fn t32(s:ints) -> ints = check_err(parse_ddp(w(build_1_entry(s), 64, 32), 1024), 32, 8);
fn t33(s:ints) -> ints = check_err(parse_ddp(w(build_1_entry(s), 64 + 11, 0), 1024), 33, 9);
fn t34(s:ints) -> ints = check_ok_used(parse_ddp(w(build_1_entry(s), 64 + 11, 1), 1024), 34, 1);
fn t35(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_1_entry(s), 64 + 12, 0), 1024), 35, 10);
fn t36(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_1_entry(s), 64 + 14, 0), 1024), 36, 11);
fn t37(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_1_entry(s), 64 + 16, 5), 1024), 37, 12);
fn t38(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(build_1_entry(s), 64 + 16, 4), 1024), 38, 1);
fn t39(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(wr_u16_le(build_1_entry(s), 64 + 16, 0), 64 + 18, 0), 1024), 39, 1);
fn t40(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(wr_u16_le(build_1_entry(s), 64 + 16, 0), 64 + 18, 100), 1024), 40, 14);
fn t41(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(wr_u16_le(wr_u16_le(build_1_entry(s), 16, 15), 64 + 12, 10), 64 + 14, 10), 1024), 41, 13);
fn t42(s:ints) -> ints = check_ok_used(parse_ddp(wr_u16_le(wr_u16_le(wr_u16_le(build_1_entry(s), 16, 15), 64 + 12, 10), 64 + 14, 5), 1024), 42, 1);
fn t43(s:ints) -> ints = check_err(parse_ddp(wr_u16_le(build_3_entries(s), 84 + 16, 9), 1024), 43, 12);
fn t44(s:ints) -> ints = check_ok_used(parse_ddp(build_4_entries(s), 1024), 44, 4);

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
  let a7 = w(a6, 7943, 1094992205) in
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
