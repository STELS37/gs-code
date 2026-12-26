// GS-CODE-PURE-GS-WBFS-WII-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Nintendo Wii .wbfs
// 12-byte header and disc table slot security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : .wbfs header + optional disc table buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 12)
//                2=ERR_MAGIC (bytes 0..3 != "WBFS")
//                3=ERR_HD_SEC_OVF (BE32 n_hd_sec bit-31 set)
//                4=ERR_HD_SEC_ZERO (n_hd_sec < 1)
//                5=ERR_HD_SHIFT (hd_sec_sz_s < 9 || > 12)
//                6=ERR_WBFS_SHIFT (wbfs_sec_sz_s < 19 || > 24)
//                7=ERR_VERSION (wbfs_version > 1)
//                8=ERR_PADDING_NZ (padding byte 11 != 0)
//                9=ERR_TABLE_TRUNC (table mode && 12 + tbl_len > buf_len)
//                10=ERR_DISC_SLOT_VAL (disc_table[i] not in {0, 1})
//                11=ERR_DISC_TABLE_EMPTY (table mode && zero discs present)
//   7801       : disc_count (count of disc_table[i] == 1)
//   7802       : tmp_slot_bad
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be32_u31(s:ints, o:int) -> int =
  let b0 = r(s, o) in
  b0 >= 128 ? -1 : (b0 * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3));

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_512(s:ints) -> ints = iterate(__l_clr_step, 512, s, 0);

fn __l_disc_step(s:ints, i:int, tbl_len:int) -> ints =
  i >= tbl_len ? s :
  let v = r(s, 12 + i) in
  v == 0 ? s : (v == 1 ? w(s, 7801, r(s, 7801) + 1) : w(s, 7802, 1));

fn __l_check_disc_table(s:ints, tbl_len:int) -> ints =
  let s1 = w(s, 7801, 0) in
  let s2 = w(s1, 7802, 0) in
  let s3 = iterate(__l_disc_step, 500, s2, tbl_len) in
  let e = r(s3, 7802) != 0 ? 10 : (r(s3, 7801) == 0 ? 11 : 0) in
  w(s3, 7800, e);

fn __l_parse_fields(s:ints, buf_len:int, tbl_len:int) -> ints =
  let mag_ok = (r(s, 0) == 87 && r(s, 1) == 66 && r(s, 2) == 70 && r(s, 3) == 83) ? 1 : 0 in
  let nhd = be32_u31(s, 4) in
  let hds = r(s, 8) in
  let wbs = r(s, 9) in
  let ver = r(s, 10) in
  let pad = r(s, 11) in
  let pre_e = mag_ok == 0 ? 2 :
              (nhd < 0 ? 3 :
              (nhd < 1 ? 4 :
              ((hds < 9 || hds > 12) ? 5 :
              ((wbs < 19 || wbs > 24) ? 6 :
              (ver > 1 ? 7 :
              (pad != 0 ? 8 :
              ((tbl_len > 0 && 12 + tbl_len > buf_len) ? 9 : 0))))))) in
  pre_e != 0 ? w(s, 7800, pre_e) :
  (tbl_len > 0 ? __l_check_disc_table(s, tbl_len) : w(s, 7800, 0));

fn parse_wbfs(s:ints, buf_len:int, tbl_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  let s1 = w(s0, 7801, 0) in
  buf_len < 12 ? w(s1, 7800, 1) : __l_parse_fields(s1, buf_len, tbl_len);

fn wr_be32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = w(s, off, b0) in
  let s2 = w(s1, off + 1, b1) in
  let s3 = w(s2, off + 2, b2) in
  w(s3, off + 3, b3);

fn wr_be32_val(s:ints, off:int, v:int) -> ints =
  wr_be32_raw(s, off, (v / 16777216) % 128, (v / 65536) % 256, (v / 256) % 256, v % 256);

// Baseline valid 12-byte .wbfs header + disc table slots (slot 0 = 1)
// magic="WBFS", n_hd_sec=1000000, hd_sec_sz_s=9 (512B), wbfs_sec_sz_s=21 (2MiB), ver=0, pad=0
fn build_valid_wbfs(s:ints) -> ints =
  let s0 = clr_512(s) in
  let s1 = wr_be32_raw(s0, 0, 87, 66, 70, 83) in
  let s2 = wr_be32_val(s1, 4, 1000000) in
  let s3 = w(s2, 8, 9) in
  let s4 = w(s3, 9, 21) in
  let s5 = w(s4, 10, 0) in
  let s6 = w(s5, 11, 0) in
  w(s6, 12, 1);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);
fn check_ok_cnt(s:ints, tid:int, exp_cnt:int) -> ints =
  rec_test(s, tid, (r(s, 7800) == 0 && r(s, 7801) == exp_cnt) ? 1 : 0);

// Group 1 (1..15): valid + truncation + magic + n_hd_sec
fn t01(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 12, 0), 1, 0);
fn t02(s:ints) -> ints = check_ok_cnt(parse_wbfs(build_valid_wbfs(s), 512, 16), 2, 1);
fn t03(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 0, 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 4, 0), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 11, 0), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 0, 88), 12, 0), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 1, 67), 12, 0), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 2, 71), 12, 0), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 3, 84), 12, 0), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_wbfs(wr_be32_raw(build_valid_wbfs(s), 4, 128, 0, 0, 1), 12, 0), 10, 3);
fn t11(s:ints) -> ints = check_err(parse_wbfs(wr_be32_raw(build_valid_wbfs(s), 4, 255, 255, 255, 255), 12, 0), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_wbfs(wr_be32_val(build_valid_wbfs(s), 4, 0), 12, 0), 12, 4);
fn t13(s:ints) -> ints = check_err(parse_wbfs(wr_be32_val(build_valid_wbfs(s), 4, 1), 12, 0), 13, 0);
fn t14(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 8, 8), 12, 0), 14, 5);
fn t15(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 8, 13), 12, 0), 15, 5);

// Group 2 (16..30): shift bounds + version + padding
fn t16(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 8, 10), 12, 0), 16, 0);
fn t17(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 8, 11), 12, 0), 17, 0);
fn t18(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 8, 12), 12, 0), 18, 0);
fn t19(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 8, 0), 12, 0), 19, 5);
fn t20(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 9, 18), 12, 0), 20, 6);
fn t21(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 9, 25), 12, 0), 21, 6);
fn t22(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 9, 19), 12, 0), 22, 0);
fn t23(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 9, 24), 12, 0), 23, 0);
fn t24(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 9, 0), 12, 0), 24, 6);
fn t25(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 10, 0), 12, 0), 25, 0);
fn t26(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 10, 1), 12, 0), 26, 0);
fn t27(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 10, 2), 12, 0), 27, 7);
fn t28(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 10, 255), 12, 0), 28, 7);
fn t29(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 11, 1), 12, 0), 29, 8);
fn t30(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 11, 255), 12, 0), 30, 8);

// Group 3 (31..44): disc table bounds, slot value allowlist, disc counting
fn t31(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 12, 1), 31, 9);
fn t32(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 27, 16), 32, 9);
fn t33(s:ints) -> ints = check_ok_cnt(parse_wbfs(build_valid_wbfs(s), 28, 16), 33, 1);
fn t34(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 13, 2), 28, 16), 34, 10);
fn t35(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 27, 255), 28, 16), 35, 10);
fn t36(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 12, 0), 28, 16), 36, 11);
fn t37(s:ints) -> ints = check_ok_cnt(parse_wbfs(w(w(build_valid_wbfs(s), 13, 1), 15, 1), 28, 16), 37, 3);
fn t38(s:ints) -> ints = check_ok_cnt(parse_wbfs(w(w(build_valid_wbfs(s), 12, 0), 27, 1), 28, 16), 38, 1);
fn t39(s:ints) -> ints = check_ok_cnt(parse_wbfs(w(build_valid_wbfs(s), 28, 9), 28, 16), 39, 1); // beyond tbl_len ignored
fn t40(s:ints) -> ints = check_err(parse_wbfs(build_valid_wbfs(s), 511, 500), 40, 9);
fn t41(s:ints) -> ints = check_ok_cnt(parse_wbfs(build_valid_wbfs(s), 512, 500), 41, 1);
fn t42(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 511, 3), 512, 500), 42, 10);
fn t43(s:ints) -> ints = check_err(parse_wbfs(wr_be32_raw(build_valid_wbfs(s), 0, 83, 70, 66, 87), 12, 0), 43, 2); // LE rejected
fn t44(s:ints) -> ints = check_err(parse_wbfs(w(build_valid_wbfs(s), 12, 0), 12, 0), 44, 0); // header-only ignores table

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
  let a7 = w(a6, 7943, 1463961171) in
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
