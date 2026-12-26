// Pure-GS zero-libc BSD UFS1/FFS 1536-byte superblock & geometry guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le32_hi_set(s:ints, base:int, off:int) -> int =
  (r(s, base + off + 3) >= 128) ? 1 : 0;

fn le32(s:ints, base:int, off:int) -> int =
  let b0 = r(s, base + off) in
  let b1 = r(s, base + off + 1) in
  let b2 = r(s, base + off + 2) in
  let b3 = r(s, base + off + 3) in
  ((b3 * 256 + b2) * 256 + b1) * 256 + b0;

fn is_bsize(v:int) -> int =
  (v == 4096 || v == 8192 || v == 16384 || v == 32768 || v == 65536) ? 1 : 0;

fn is_fsize(v:int) -> int =
  (v == 512 || v == 1024 || v == 2048 || v == 4096 || v == 8192 || v == 16384 || v == 32768 || v == 65536) ? 1 : 0;

fn is_frag_ratio(v:int) -> int =
  (v == 1 || v == 2 || v == 4 || v == 8) ? 1 : 0;

fn bsize_shift(v:int) -> int =
  (v == 4096) ? 12 :
  (v == 8192) ? 13 :
  (v == 16384) ? 14 :
  (v == 32768) ? 15 :
  (v == 65536) ? 16 : -1;

fn fsize_shift(v:int) -> int =
  (v == 512) ? 9 :
  (v == 1024) ? 10 :
  (v == 2048) ? 11 : bsize_shift(v);

fn frag_shift(v:int) -> int =
  (v == 1) ? 0 :
  (v == 2) ? 1 :
  (v == 4) ? 2 :
  (v == 8) ? 3 : -1;

// Validate UFS1/FFS superblock placed at s[100..1635].
// Status code stored at s[90]:
//   0 = OK
//   1 = buf_len < 1536
//   2 = bit-31 set in key LE32 field
//   3 = bad fs_magic (!= 0x00011954 at offset 1372)
//   4 = invalid fs_bsize (not power-of-two in [4096, 65536])
//   5 = invalid fs_fsize (not power-of-two in [512, fs_bsize])
//   6 = invalid fs_bsize/fs_fsize ratio (not in {1,2,4,8}) or fs_frag mismatch
//   7 = fs_bshift / fs_fshift / fs_fragshift inconsistency
//   8 = fs_ncg out of [1, 1024]
//   9 = fs_size < fs_dsize or fs_dsize == 0
//   10 = fs_ipg out of [1, 65536]
//   11 = fs_fpg out of [1, 65536]
//   12 = fs_clean not in {0, 1}
fn validate_ufs1(s:ints, buf_len:int) -> ints =
  let hi_bad =
    (le32_hi_set(s, 100, 36) == 1 ||
     le32_hi_set(s, 100, 40) == 1 ||
     le32_hi_set(s, 100, 44) == 1 ||
     le32_hi_set(s, 100, 48) == 1 ||
     le32_hi_set(s, 100, 52) == 1 ||
     le32_hi_set(s, 100, 56) == 1 ||
     le32_hi_set(s, 100, 80) == 1 ||
     le32_hi_set(s, 100, 84) == 1 ||
     le32_hi_set(s, 100, 96) == 1 ||
     le32_hi_set(s, 100, 184) == 1 ||
     le32_hi_set(s, 100, 188) == 1 ||
     le32_hi_set(s, 100, 1372) == 1) ? 1 : 0 in
  let magic_ok = (r(s, 100 + 1372) == 84 && r(s, 100 + 1373) == 25 && r(s, 100 + 1374) == 1 && r(s, 100 + 1375) == 0) ? 1 : 0 in
  let fsize_tot = le32(s, 100, 36) in
  let dsize = le32(s, 100, 40) in
  let ncg = le32(s, 100, 44) in
  let bsize = le32(s, 100, 48) in
  let fsize = le32(s, 100, 52) in
  let frag = le32(s, 100, 56) in
  let bshift = le32(s, 100, 80) in
  let fshift = le32(s, 100, 84) in
  let fragshift = le32(s, 100, 96) in
  let ipg = le32(s, 100, 184) in
  let fpg = le32(s, 100, 188) in
  let clean = r(s, 100 + 208) in
  let bs_ok = is_bsize(bsize) in
  let fs_ok = (is_fsize(fsize) == 1 && fsize <= bsize) ? 1 : 0 in
  let ratio = (fsize > 0) ? (bsize / fsize) : 0 in
  let ratio_ok = (is_frag_ratio(ratio) == 1 && frag == ratio) ? 1 : 0 in
  let shift_ok = (bshift == bsize_shift(bsize) && fshift == fsize_shift(fsize) && fragshift == frag_shift(ratio) && (bshift - fshift) == fragshift) ? 1 : 0 in
  let code =
    (buf_len < 1536) ? 1 :
    (hi_bad == 1) ? 2 :
    (magic_ok == 0) ? 3 :
    (bs_ok == 0) ? 4 :
    (fs_ok == 0) ? 5 :
    (ratio_ok == 0) ? 6 :
    (shift_ok == 0) ? 7 :
    (ncg < 1 || ncg > 1024) ? 8 :
    (dsize <= 0 || fsize_tot < dsize) ? 9 :
    (ipg < 1 || ipg > 65536) ? 10 :
    (fpg < 1 || fpg > 65536) ? 11 :
    (clean != 0 && clean != 1) ? 12 : 0 in
  w(s, 90, code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 1536, s);

fn write_le32(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let v1 = v / 256 in
  let b1 = v1 % 256 in
  let v2 = v1 / 256 in
  let b2 = v2 % 256 in
  let b3 = (v2 / 256) % 256 in
  let s1 = w(s, 100 + off, b0) in
  let s2 = w(s1, 100 + off + 1, b1) in
  let s3 = w(s2, 100 + off + 2, b2) in
  w(s3, 100 + off + 3, b3);

fn __l_01(s:ints) -> ints = write_le32(s, 36, 65536);
fn __l_02(s:ints) -> ints = write_le32(s, 40, 60000);
fn __l_03(s:ints) -> ints = write_le32(s, 44, 4);
fn __l_04(s:ints) -> ints = write_le32(s, 48, 8192);
fn __l_05(s:ints) -> ints = write_le32(s, 52, 1024);
fn __l_06(s:ints) -> ints = write_le32(s, 56, 8);
fn __l_07(s:ints) -> ints = write_le32(s, 80, 13);
fn __l_08(s:ints) -> ints = write_le32(s, 84, 10);
fn __l_09(s:ints) -> ints = write_le32(s, 96, 3);
fn __l_10(s:ints) -> ints = write_le32(s, 184, 4096);
fn __l_11(s:ints) -> ints = write_le32(s, 188, 16384);
fn __l_12(s:ints) -> ints = w(s, 100 + 208, 1);
fn __l_13(s:ints) -> ints = w(s, 100 + 1372, 84);
fn __l_14(s:ints) -> ints = w(s, 100 + 1373, 25);
fn __l_15(s:ints) -> ints = w(s, 100 + 1374, 1);
fn __l_16(s:ints) -> ints = w(s, 100 + 1375, 0);

// Valid UFS1 base: bsize=8192 (shift 13), fsize=1024 (shift 10), frag=8 (shift 3), ncg=4, size=65536, dsize=60000, ipg=4096, fpg=16384, clean=1, magic=0x00011954.
fn build_valid_ufs1(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = __l_01(s1) in
  let s3 = __l_02(s2) in
  let s4 = __l_03(s3) in
  let s5 = __l_04(s4) in
  let s6 = __l_05(s5) in
  let s7 = __l_06(s6) in
  let s8 = __l_07(s7) in
  let s9 = __l_08(s8) in
  let s10 = __l_09(s9) in
  let s11 = __l_10(s10) in
  let s12 = __l_11(s11) in
  let s13 = __l_12(s12) in
  let s14 = __l_13(s13) in
  let s15 = __l_14(s14) in
  let s16 = __l_15(s15) in
  __l_16(s16);

fn set_geom(s:ints, bs:int, fs:int, fg:int, bsh:int, fsh:int, fgsh:int) -> ints =
  let s1 = write_le32(s, 48, bs) in
  let s2 = write_le32(s1, 52, fs) in
  let s3 = write_le32(s2, 56, fg) in
  let s4 = write_le32(s3, 80, bsh) in
  let s5 = write_le32(s4, 84, fsh) in
  write_le32(s5, 96, fgsh);

fn rec_chk(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

// Positive checks (0..9)
fn t00(s:ints) -> ints = rec_chk(validate_ufs1(build_valid_ufs1(s), 1536), 0, 0);
fn t01(s:ints) -> ints = rec_chk(validate_ufs1(set_geom(build_valid_ufs1(s), 4096, 512, 8, 12, 9, 3), 1536), 1, 0);
fn t02(s:ints) -> ints = rec_chk(validate_ufs1(set_geom(build_valid_ufs1(s), 16384, 2048, 8, 14, 11, 3), 1536), 2, 0);
fn t03(s:ints) -> ints = rec_chk(validate_ufs1(set_geom(build_valid_ufs1(s), 32768, 8192, 4, 15, 13, 2), 1536), 3, 0);
fn t04(s:ints) -> ints = rec_chk(validate_ufs1(set_geom(build_valid_ufs1(s), 65536, 32768, 2, 16, 15, 1), 1536), 4, 0);
fn t05(s:ints) -> ints = rec_chk(validate_ufs1(set_geom(build_valid_ufs1(s), 8192, 8192, 1, 13, 13, 0), 1536), 5, 0);
fn t06(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 208, 0), 1536), 6, 0);
fn t07(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 44, 1024), 1536), 7, 0);
fn t08(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 184, 65536), 1536), 8, 0);
fn t09(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 188, 65536), 1536), 9, 0);

// Negative checks: buf_len / bit-31 / magic / bsize / fsize (10..26)
fn t10(s:ints) -> ints = rec_chk(validate_ufs1(build_valid_ufs1(s), 1535), 10, 1);
fn t11(s:ints) -> ints = rec_chk(validate_ufs1(build_valid_ufs1(s), 0), 11, 1);
fn t12(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 39, 128), 1536), 12, 2);
fn t13(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 47, 128), 1536), 13, 2);
fn t14(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 51, 128), 1536), 14, 2);
fn t15(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 187, 128), 1536), 15, 2);
fn t16(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 1375, 128), 1536), 16, 2);
fn t17(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 1372, 0), 1536), 17, 3);
fn t18(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 1373, 26), 1536), 18, 3);
fn t19(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 1374, 25), 1536), 19, 3);
fn t20(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 48, 0), 1536), 20, 4);
fn t21(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 48, 2048), 1536), 21, 4);
fn t22(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 48, 6000), 1536), 22, 4);
fn t23(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 48, 131072), 1536), 23, 4);
fn t24(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 52, 0), 1536), 24, 5);
fn t25(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 52, 256), 1536), 25, 5);
fn t26(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 52, 16384), 1536), 26, 5);

// Negative checks: ratio / shifts / ncg / size / ipg / fpg / clean (27..43)
fn t27(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 52, 512), 1536), 27, 6);
fn t28(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 56, 4), 1536), 28, 6);
fn t29(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 80, 12), 1536), 29, 7);
fn t30(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 84, 9), 1536), 30, 7);
fn t31(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 96, 2), 1536), 31, 7);
fn t32(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 44, 0), 1536), 32, 8);
fn t33(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 44, 1025), 1536), 33, 8);
fn t34(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 40, 0), 1536), 34, 9);
fn t35(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 36, 59999), 1536), 35, 9);
fn t36(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 184, 0), 1536), 36, 10);
fn t37(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 184, 65537), 1536), 37, 10);
fn t38(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 188, 0), 1536), 38, 11);
fn t39(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 188, 65537), 1536), 39, 11);
fn t40(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 208, 2), 1536), 40, 12);
fn t41(s:ints) -> ints = rec_chk(validate_ufs1(w(build_valid_ufs1(s), 100 + 208, 255), 1536), 41, 12);
fn t42(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 36, 60000), 1536), 42, 0);
fn t43(s:ints) -> ints = rec_chk(validate_ufs1(write_le32(build_valid_ufs1(s), 44, 1), 1536), 43, 0);

fn run_a(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))))))));

fn run_b(s:ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s)))))))))))))));

fn run_c(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(s, 60, 0) in
  let s1 = w(s0, 61, 0) in
  run_c(run_b(run_a(s1)));
