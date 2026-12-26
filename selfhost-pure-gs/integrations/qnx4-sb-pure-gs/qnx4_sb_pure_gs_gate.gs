// GS-CODE-PURE-GS-QNX4-SB-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc QNX4 filesystem 512-byte superblock,
// root directory entry (slot 0, "/") and child 64-byte directory entry (slots 1..7) verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : 512-byte QNX4 sector buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_SECTOR (buf_len < 512)
//                2=ERR_ROOT_NAME (di_fname[0..15] != "/" NUL-padded)
//                3=ERR_ROOT_SIZE_OVF (root di_size bit-31 set)
//                4=ERR_ROOT_SIZE (root di_size < 64 || di_size % 64 != 0)
//                5=ERR_ROOT_XTNT_BLK_OVF (root xtnt_blk bit-31 set)
//                6=ERR_ROOT_XTNT_BLK (root xtnt_blk < 1)
//                7=ERR_ROOT_XTNT_SIZE_OVF (root xtnt_size bit-31 set)
//                8=ERR_ROOT_NUM_XTNTS (root di_num_xtnts < 1 || > 3)
//                9=ERR_ROOT_STATUS (root di_status != 0x03)
//                10=ERR_ROOT_MODE ((root di_mode & 0xF000) != 0x4000)
//                11=ERR_CHILD_STATUS_LINK (child di_status has QNX4_FILE_LINK 0x04)
//                12=ERR_CHILD_NAME_EMPTY (child di_fname starts with NUL)
//                13=ERR_CHILD_NAME_CTRL (child di_fname has non-printable ASCII < 0x20 or > 0x7E)
//                14=ERR_CHILD_NAME_SLASH (child di_fname contains '/')
//                15=ERR_CHILD_NAME_GARBAGE (child di_fname has non-zero byte after first NUL)
//                16=ERR_CHILD_SIZE_OVF (child di_size bit-31 set)
//                17=ERR_CHILD_XTNT_OVF (child xtnt_blk or xtnt_size bit-31 set)
//                18=ERR_CHILD_NUM_XTNTS (child di_num_xtnts > 3)
//   7801       : used_children count
//   7802       : tmp_seen_nul
//   7803       : tmp_root_name_bad
//   7804       : tmp_name_len
//   7812       : tmp_child_name_err
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn rd_u16_le(s:ints, off:int) -> int =
  r(s, off) + r(s, off + 1) * 256;

fn rd_u32_u31(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  b3 >= 128 ? -1 : (r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_512(s:ints) -> ints = iterate(__l_clr_step, 512, s, 0);

fn wr_u16_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, v % 256) in
  w(s1, off + 1, (v / 256) % 256);

fn wr_u32_le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

// Root name check: byte 0 == 47 ('/'), bytes 1..15 == 0
fn __l_root_name_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, i) in
  let bad = i == 0 ? (b != 47 ? 1 : 0) : (b != 0 ? 1 : 0) in
  bad != 0 ? w(s, 7803, 1) : s;

fn __l_check_root_name(s:ints) -> ints =
  let s1 = w(s, 7803, 0) in
  iterate(__l_root_name_step, 16, s1, 0);

// Child filename check helper (branchless linear state update)
fn __l_cname_after_nul(s:ints, b:int) -> ints =
  b != 0 ? w(s, 7812, 15) : s;

fn __l_cname_at_nul(s:ints, i:int) -> ints =
  let s1 = w(s, 7802, 1) in
  i == 0 ? w(s1, 7812, 12) : s1;

fn __l_cname_char(s:ints, b:int) -> ints =
  b == 47 ? w(s, 7812, 14) :
  ((b < 32 || b > 126) ? w(s, 7812, 13) : w(s, 7804, r(s, 7804) + 1));

fn __l_cname_before_nul(s:ints, i:int, b:int) -> ints =
  b == 0 ? __l_cname_at_nul(s, i) : __l_cname_char(s, b);

fn __l_child_name_step(s:ints, i:int, off:int) -> ints =
  r(s, 7812) != 0 ? s :
  (r(s, 7802) != 0 ? __l_cname_after_nul(s, r(s, off + i)) : __l_cname_before_nul(s, i, r(s, off + i)));

fn __l_check_child_name(s:ints, off:int) -> ints =
  let s1 = w(s, 7802, 0) in
  let s2 = w(s1, 7804, 0) in
  let s3 = w(s2, 7812, 0) in
  let s4 = iterate(__l_child_name_step, 16, s3, off) in
  (r(s4, 7812) == 0 && r(s4, 7804) == 0) ? w(s4, 7812, 12) : s4;

fn __l_child_fields(s:ints, off:int) -> ints =
  let s1 = __l_check_child_name(s, off) in
  let nerr = r(s1, 7812) in
  let csz = rd_u32_u31(s1, off + 16) in
  let cxblk = rd_u32_u31(s1, off + 20) in
  let cxsz = rd_u32_u31(s1, off + 24) in
  let cnx = rd_u16_le(s1, off + 48) in
  let e = nerr != 0 ? nerr :
          (csz < 0 ? 16 :
          (cxblk < 0 ? 17 :
          (cxsz < 0 ? 17 :
          (cnx > 3 ? 18 : 0)))) in
  e != 0 ? w(s1, 7800, e) : w(s1, 7801, r(s1, 7801) + 1);

fn __l_child_validate(s:ints, off:int) -> ints =
  let st = r(s, off + 63) in
  let is_link = (st % 8) >= 4 ? 1 : 0 in
  let is_used = (st % 2) == 1 ? 1 : 0 in
  is_link != 0 ? w(s, 7800, 11) :
  (is_used == 0 ? s : __l_child_fields(s, off));

fn __l_child_step(s:ints, i:int, ctx:int) -> ints =
  r(s, 7800) != 0 ? s : __l_child_validate(s, (i + 1) * 64);

fn __l_parse_children(s:ints) -> ints =
  let s1 = w(s, 7801, 0) in
  iterate(__l_child_step, 7, s1, 0);

fn __l_parse_root(s:ints) -> ints =
  let s1 = __l_check_root_name(s) in
  let rname_bad = r(s1, 7803) in
  let rsz = rd_u32_u31(s1, 16) in
  let xblk = rd_u32_u31(s1, 20) in
  let xsz = rd_u32_u31(s1, 24) in
  let nxt = rd_u16_le(s1, 48) in
  let st = r(s1, 63) in
  let mode = rd_u16_le(s1, 50) in
  let e = rname_bad != 0 ? 2 :
          (rsz < 0 ? 3 :
          ((rsz < 64 || rsz % 64 != 0) ? 4 :
          (xblk < 0 ? 5 :
          (xblk < 1 ? 6 :
          (xsz < 0 ? 7 :
          ((nxt < 1 || nxt > 3) ? 8 :
          (st != 3 ? 9 :
          (((mode / 4096) % 16) != 4 ? 10 : 0)))))))) in
  e != 0 ? w(s1, 7800, e) : __l_parse_children(s1);

fn parse_qnx4(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  let s1 = w(s0, 7801, 0) in
  buf_len < 512 ? w(s1, 7800, 1) : __l_parse_root(s1);

// Test buffer builders
fn build_valid_root(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = w(s0, 0, 47) in
  let s2 = wr_u32_le(s1, 16, 128, 0, 0, 0) in
  let s3 = wr_u32_le(s2, 20, 2, 0, 0, 0) in
  let s4 = wr_u32_le(s3, 24, 1, 0, 0, 0) in
  let s5 = wr_u16_le(s4, 48, 1) in
  let s6 = wr_u16_le(s5, 50, 16877) in
  w(s6, 63, 3);

fn put_child_basic(s:ints, off:int, b0:int, b1:int, b2:int, b3:int, st:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  let s4 = w(s3, off + 3, b3) in
  let s5 = wr_u32_le(s4, off + 16, 64, 0, 0, 0) in
  let s6 = wr_u32_le(s5, off + 20, 4, 0, 0, 0) in
  let s7 = wr_u32_le(s6, off + 24, 1, 0, 0, 0) in
  let s8 = wr_u16_le(s7, off + 48, 1) in
  let s9 = wr_u16_le(s8, off + 50, 33188) in
  w(s9, off + 63, st);

fn build_with_1_child(s:ints) -> ints =
  put_child_basic(build_valid_root(s), 64, 116, 101, 115, 116, 1);

fn build_with_3_children(s:ints) -> ints =
  let s0 = build_valid_root(s) in
  let s1 = put_child_basic(s0, 64, 97, 98, 99, 0, 1) in
  let s2 = put_child_basic(s1, 128, 100, 101, 102, 0, 1) in
  put_child_basic(s2, 192, 103, 104, 105, 0, 3);

fn rec_test(s:ints, tid:int, ok:int) -> ints =
  w(s, 7943 + tid, ok);

fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

fn check_ok_used(s:ints, tid:int, exp_used:int) -> ints =
  rec_test(s, tid, (r(s, 7800) == 0 && r(s, 7801) == exp_used) ? 1 : 0);

// Group 1 (1..15)
fn t01(s:ints) -> ints = check_ok_used(parse_qnx4(build_valid_root(s), 512), 1, 0);
fn t02(s:ints) -> ints = check_ok_used(parse_qnx4(build_with_1_child(s), 512), 2, 1);
fn t03(s:ints) -> ints = check_err(parse_qnx4(build_valid_root(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_qnx4(build_valid_root(s), 63), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_qnx4(build_valid_root(s), 511), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 0, 0), 512), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 0, 97), 512), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 1, 97), 512), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 15, 32), 512), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 0, 0, 0, 128), 512), 10, 3);
fn t11(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 255, 255, 255, 255), 512), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 0, 0, 0, 0), 512), 12, 4);
fn t13(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 63, 0, 0, 0), 512), 13, 4);
fn t14(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 65, 0, 0, 0), 512), 14, 4);
fn t15(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 100, 0, 0, 0), 512), 15, 4);

// Group 2 (16..30)
fn t16(s:ints) -> ints = check_ok_used(parse_qnx4(wr_u32_le(build_valid_root(s), 16, 64, 0, 0, 0), 512), 16, 0);
fn t17(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 20, 0, 0, 0, 128), 512), 17, 5);
fn t18(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 20, 0, 0, 0, 0), 512), 18, 6);
fn t19(s:ints) -> ints = check_ok_used(parse_qnx4(wr_u32_le(build_valid_root(s), 20, 1, 0, 0, 0), 512), 19, 0);
fn t20(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_valid_root(s), 24, 0, 0, 0, 128), 512), 20, 7);
fn t21(s:ints) -> ints = check_err(parse_qnx4(wr_u16_le(build_valid_root(s), 48, 0), 512), 21, 8);
fn t22(s:ints) -> ints = check_err(parse_qnx4(wr_u16_le(build_valid_root(s), 48, 4), 512), 22, 8);
fn t23(s:ints) -> ints = check_ok_used(parse_qnx4(wr_u16_le(build_valid_root(s), 48, 3), 512), 23, 0);
fn t24(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 63, 0), 512), 24, 9);
fn t25(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 63, 1), 512), 25, 9);
fn t26(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 63, 2), 512), 26, 9);
fn t27(s:ints) -> ints = check_err(parse_qnx4(w(build_valid_root(s), 63, 7), 512), 27, 9);
fn t28(s:ints) -> ints = check_err(parse_qnx4(wr_u16_le(build_valid_root(s), 50, 33188), 512), 28, 10);
fn t29(s:ints) -> ints = check_err(parse_qnx4(wr_u16_le(build_valid_root(s), 50, 0), 512), 29, 10);
fn t30(s:ints) -> ints = check_ok_used(parse_qnx4(wr_u16_le(build_valid_root(s), 50, 16384), 512), 30, 0);

// Group 3 (31..44)
fn t31(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64 + 63, 4), 512), 31, 11);
fn t32(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64 + 63, 5), 512), 32, 11);
fn t33(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64, 0), 512), 33, 12);
fn t34(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64 + 1, 7), 512), 34, 13);
fn t35(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64 + 1, 127), 512), 35, 13);
fn t36(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64 + 1, 47), 512), 36, 14);
fn t37(s:ints) -> ints = check_err(parse_qnx4(w(build_with_1_child(s), 64 + 10, 65), 512), 37, 15);
fn t38(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_with_1_child(s), 64 + 16, 0, 0, 0, 128), 512), 38, 16);
fn t39(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_with_1_child(s), 64 + 20, 0, 0, 0, 128), 512), 39, 17);
fn t40(s:ints) -> ints = check_err(parse_qnx4(wr_u32_le(build_with_1_child(s), 64 + 24, 0, 0, 0, 128), 512), 40, 17);
fn t41(s:ints) -> ints = check_err(parse_qnx4(wr_u16_le(build_with_1_child(s), 64 + 48, 4), 512), 41, 18);
fn t42(s:ints) -> ints = check_ok_used(parse_qnx4(w(build_with_1_child(s), 64 + 63, 0), 512), 42, 0);
fn t43(s:ints) -> ints = check_ok_used(parse_qnx4(build_valid_root(s), 1024), 43, 0);
fn t44(s:ints) -> ints = check_ok_used(parse_qnx4(build_with_3_children(s), 512), 44, 3);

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
  let a7 = w(a6, 7943, 1364088884) in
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
