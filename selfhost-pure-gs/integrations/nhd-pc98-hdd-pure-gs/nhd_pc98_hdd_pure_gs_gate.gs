// NEC PC-98 T98-Next .nhd ("T98HDDIMAGE.R0\0") 512-byte HDD image header validator
// Pure-GS S1 zero-libc static ELF64 self-test gate (44/44 vectors)
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : .nhd header buffer (1 byte per int slot, 0..255)
//   7800       : overall_valid (1=valid, 0=invalid)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC (buf_len < 512)
//                2=ERR_SIGNATURE (bytes 0..14 != "T98HDDIMAGE.R0\0")
//                3=ERR_COMMENT (comment byte at 0x10..0x10F not printable ASCII 32..126 or NUL)
//                4=ERR_U31_OVF (LE32 header_size or cylinders byte[3] >= 128)
//                5=ERR_HDR_SIZE (header_size < 512 || header_size > buf_len)
//                6=ERR_CYLINDERS (cylinders < 1 || > 65535)
//                7=ERR_SURFACES (surfaces < 1 || > 255)
//                8=ERR_SECTORS (sectors < 1 || > 255)
//                9=ERR_SECTOR_SIZE (sector_size not in {256, 512, 1024})
//   7802       : bad_comment_flag
//   7803       : header_size
//   7804       : cylinders
//   7805       : surfaces
//   7806       : sectors
//   7807       : sector_size
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_512(s:ints) -> ints = iterate(__l_clr_step, 512, s, 0);

fn __l_put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v % 256), off + 1, (v / 256) % 256);

fn __l_put_le32(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let v1 = v / 256 in
  let b1 = v1 % 256 in
  let v2 = v1 / 256 in
  let b2 = v2 % 256 in
  let b3 = (v2 / 256) % 256 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn __l_put_le32_raw(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn le16(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

fn le32_u31(s:ints, off:int) -> int =
  let b3 = r(s, off + 3) in
  b3 >= 128 ? -1 : (r(s, off) + r(s, off + 1) * 256 + r(s, off + 2) * 65536 + b3 * 16777216);

fn sec_sz_ok(v:int) -> int = (v == 256 || v == 512 || v == 1024) ? 1 : 0;

fn sig_ok(s:ints) -> int =
  (r(s, 0) == 84 && r(s, 1) == 57 && r(s, 2) == 56 && r(s, 3) == 72 &&
   r(s, 4) == 68 && r(s, 5) == 68 && r(s, 6) == 73 && r(s, 7) == 77 &&
   r(s, 8) == 65 && r(s, 9) == 71 && r(s, 10) == 69 && r(s, 11) == 46 &&
   r(s, 12) == 82 && r(s, 13) == 48 && r(s, 14) == 0) ? 1 : 0;

fn is_comment_ok(c:int) -> int = (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn __l_comment_step(s:ints, i:int, ctx:int) -> ints =
  is_comment_ok(r(s, 16 + i)) == 0 ? w(s, 7802, 1) : s;

fn __l_parse_nhd(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7802, 0) in
  let s1 = iterate(__l_comment_step, 256, s0, 0) in
  let s_ok = sig_ok(s1) in
  let c_bad = r(s1, 7802) in
  let hsz = le32_u31(s1, 272) in
  let cyl = le32_u31(s1, 276) in
  let surf = le16(s1, 280) in
  let secs = le16(s1, 282) in
  let ssz = le16(s1, 284) in
  let s2 = w(w(w(w(w(s1, 7803, hsz), 7804, cyl), 7805, surf), 7806, secs), 7807, ssz) in
  let e =
    s_ok == 0 ? 2 :
    (c_bad != 0 ? 3 :
    ((hsz < 0 || cyl < 0) ? 4 :
    ((hsz < 512 || hsz > buf_len) ? 5 :
    ((cyl < 1 || cyl > 65535) ? 6 :
    ((surf < 1 || surf > 255) ? 7 :
    ((secs < 1 || secs > 255) ? 8 :
    (sec_sz_ok(ssz) == 0 ? 9 : 0))))))) in
  e == 0 ? s2 : w(w(s2, 7800, 0), 7801, e);

fn validate_nhd(s:ints, buf_len:int) -> ints =
  let s0 = w(w(s, 7800, 1), 7801, 0) in
  buf_len < 512 ? w(w(s0, 7800, 0), 7801, 1) : __l_parse_nhd(s0, buf_len);

// Standard valid T98-Next .nhd 512-byte header fixture:
// sig="T98HDDIMAGE.R0\0", comment="PC98", hsz=512, cyl=306, surf=4, secs=17, ssz=512
fn __l_write_sig(s:ints) -> ints =
  let s1 = w(w(w(w(w(s, 0, 84), 1, 57), 2, 56), 3, 72), 4, 68) in
  let s2 = w(w(w(w(w(s1, 5, 68), 6, 73), 7, 77), 8, 65), 9, 71) in
  w(w(w(w(w(s2, 10, 69), 11, 46), 12, 82), 13, 48), 14, 0);

fn __l_basic(s:ints) -> ints =
  let s1 = clr_512(s) in
  let s2 = __l_write_sig(s1) in
  let s3 = w(w(w(w(s2, 16, 80), 17, 67), 18, 57), 19, 56) in
  let s4 = __l_put_le32(s3, 272, 512) in
  let s5 = __l_put_le32(s4, 276, 306) in
  let s6 = __l_put_le16(s5, 280, 4) in
  let s7 = __l_put_le16(s6, 282, 17) in
  __l_put_le16(s7, 284, 512);

fn __l_rec(s:ints, t:int, exp_ok:int, exp_err:int) -> ints =
  let pass = (r(s, 7800) == exp_ok && r(s, 7801) == exp_err) ? 1 : 0 in
  w(s, 7943 + t, pass);

// Group 1: Truncation, signature, comment validation (tests 1..15)
fn __l_t1(s:ints) -> ints = __l_rec(validate_nhd(__l_basic(s), 512), 1, 1, 0);
fn __l_t2(s:ints) -> ints = __l_rec(validate_nhd(__l_basic(s), 1024), 2, 1, 0);
fn __l_t3(s:ints) -> ints = __l_rec(validate_nhd(__l_basic(s), 0), 3, 0, 1);
fn __l_t4(s:ints) -> ints = __l_rec(validate_nhd(__l_basic(s), 511), 4, 0, 1);
fn __l_t5(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 0, 85), 512), 5, 0, 2);
fn __l_t6(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 6, 74), 512), 6, 0, 2);
fn __l_t7(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 13, 49), 512), 7, 0, 2);
fn __l_t8(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 14, 32), 512), 8, 0, 2);
fn __l_t9(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 16, 1), 512), 9, 0, 3);
fn __l_t10(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 16, 31), 512), 10, 0, 3);
fn __l_t11(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 100, 127), 512), 11, 0, 3);
fn __l_t12(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 271, 128), 512), 12, 0, 3);
fn __l_t13(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 271, 126), 512), 13, 1, 0);
fn __l_t14(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 271, 32), 512), 14, 1, 0);
fn __l_t15(s:ints) -> ints = __l_rec(validate_nhd(w(__l_basic(s), 16, 0), 512), 15, 1, 0);

fn __l_group1(s:ints) -> ints =
  let s1 = __l_t1(s) in
  let s2 = __l_t2(s1) in
  let s3 = __l_t3(s2) in
  let s4 = __l_t4(s3) in
  let s5 = __l_t5(s4) in
  let s6 = __l_t6(s5) in
  let s7 = __l_t7(s6) in
  let s8 = __l_t8(s7) in
  let s9 = __l_t9(s8) in
  let s10 = __l_t10(s9) in
  let s11 = __l_t11(s10) in
  let s12 = __l_t12(s11) in
  let s13 = __l_t13(s12) in
  let s14 = __l_t14(s13) in
  __l_t15(s14);

// Group 2: bit-31 overflow, header_size, cylinders (tests 16..30)
fn __l_t16(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32_raw(__l_basic(s), 272, 0, 2, 0, 128), 512), 16, 0, 4);
fn __l_t17(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32_raw(__l_basic(s), 272, 0, 0, 0, 255), 512), 17, 0, 4);
fn __l_t18(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32_raw(__l_basic(s), 276, 1, 0, 0, 128), 512), 18, 0, 4);
fn __l_t19(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32_raw(__l_basic(s), 276, 0, 0, 0, 255), 512), 19, 0, 4);
fn __l_t20(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 272, 511), 512), 20, 0, 5);
fn __l_t21(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 272, 0), 512), 21, 0, 5);
fn __l_t22(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 272, 513), 512), 22, 0, 5);
fn __l_t23(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 272, 1024), 1024), 23, 1, 0);
fn __l_t24(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 272, 1024), 1023), 24, 0, 5);
fn __l_t25(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 276, 0), 512), 25, 0, 6);
fn __l_t26(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 276, 1), 512), 26, 1, 0);
fn __l_t27(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 276, 65535), 512), 27, 1, 0);
fn __l_t28(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 276, 65536), 512), 28, 0, 6);
fn __l_t29(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 276, 100000), 512), 29, 0, 6);
fn __l_t30(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le32(__l_basic(s), 276, 1024), 512), 30, 1, 0);

fn __l_group2(s:ints) -> ints =
  let s1 = __l_t16(s) in
  let s2 = __l_t17(s1) in
  let s3 = __l_t18(s2) in
  let s4 = __l_t19(s3) in
  let s5 = __l_t20(s4) in
  let s6 = __l_t21(s5) in
  let s7 = __l_t22(s6) in
  let s8 = __l_t23(s7) in
  let s9 = __l_t24(s8) in
  let s10 = __l_t25(s9) in
  let s11 = __l_t26(s10) in
  let s12 = __l_t27(s11) in
  let s13 = __l_t28(s12) in
  let s14 = __l_t29(s13) in
  __l_t30(s14);

// Group 3: surfaces, sectors, sector_size & combinations (tests 31..44)
fn __l_t31(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 280, 0), 512), 31, 0, 7);
fn __l_t32(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 280, 1), 512), 32, 1, 0);
fn __l_t33(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 280, 255), 512), 33, 1, 0);
fn __l_t34(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 280, 256), 512), 34, 0, 7);
fn __l_t35(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 282, 0), 512), 35, 0, 8);
fn __l_t36(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 282, 1), 512), 36, 1, 0);
fn __l_t37(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 282, 255), 512), 37, 1, 0);
fn __l_t38(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 282, 256), 512), 38, 0, 8);
fn __l_t39(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 284, 256), 512), 39, 1, 0);
fn __l_t40(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 284, 1024), 512), 40, 1, 0);
fn __l_t41(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 284, 0), 512), 41, 0, 9);
fn __l_t42(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 284, 128), 512), 42, 0, 9);
fn __l_t43(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_basic(s), 284, 2048), 512), 43, 0, 9);
fn __l_t44(s:ints) -> ints = __l_rec(validate_nhd(__l_put_le16(__l_put_le16(__l_put_le16(__l_basic(s), 280, 16), 282, 63), 284, 512), 512), 44, 1, 0);

fn __l_group3(s:ints) -> ints =
  let s1 = __l_t31(s) in
  let s2 = __l_t32(s1) in
  let s3 = __l_t33(s2) in
  let s4 = __l_t34(s3) in
  let s5 = __l_t35(s4) in
  let s6 = __l_t36(s5) in
  let s7 = __l_t37(s6) in
  let s8 = __l_t38(s7) in
  let s9 = __l_t39(s8) in
  let s10 = __l_t40(s9) in
  let s11 = __l_t41(s10) in
  let s12 = __l_t42(s11) in
  let s13 = __l_t43(s12) in
  __l_t44(s13);

fn __l_sum_step(s:ints, i:int, ctx:int) -> ints =
  let p = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + p) in
  (p == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_g1_step(s:ints, i:int, ctx:int) -> ints = w(s, 7940, r(s, 7940) + r(s, 7944 + i));
fn __l_g2_step(s:ints, i:int, ctx:int) -> ints = w(s, 7941, r(s, 7941) + r(s, 7959 + i));
fn __l_g3_step(s:ints, i:int, ctx:int) -> ints = w(s, 7942, r(s, 7942) + r(s, 7974 + i));

fn finalize(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 7936, 0), 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s1 = iterate(__l_sum_step, 44, s0, 0) in
  let s2 = iterate(__l_g1_step, 15, s1, 0) in
  let s3 = iterate(__l_g2_step, 15, s2, 0) in
  let s4 = iterate(__l_g3_step, 14, s3, 0) in
  let overall = r(s4, 7937) == 44 ? 1 : 0 in
  let g1 = r(s4, 7940) == 15 ? 1 : 0 in
  let g2 = r(s4, 7941) == 15 ? 1 : 0 in
  let g3 = r(s4, 7942) == 14 ? 1 : 0 in
  w(w(w(w(w(s4, 7936, overall), 7940, g1), 7941, g2), 7942, g3), 7943, 1413036096);

fn main(s:ints) -> ints =
  let s1 = __l_group1(s) in
  let s2 = __l_group2(s1) in
  let s3 = __l_group3(s2) in
  finalize(s3);
