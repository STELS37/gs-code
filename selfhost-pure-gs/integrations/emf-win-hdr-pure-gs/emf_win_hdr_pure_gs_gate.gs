// Pure-GS zero-libc Microsoft Enhanced Metafile (.emf) 88-byte ENHMETAHEADER & EMR walk guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.
// Note: avoids reserved keyword `record` (uses `ent`/`rec`).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le16(s:ints, base:int, off:int) -> int =
  r(s, base + off) + r(s, base + off + 1) * 256;

fn le32_hi_set(s:ints, base:int, off:int) -> int =
  (r(s, base + off + 3) >= 128) ? 1 : 0;

fn le32(s:ints, base:int, off:int) -> int =
  let b0 = r(s, base + off) in
  let b1 = r(s, base + off + 1) in
  let b2 = r(s, base + off + 2) in
  let b3 = r(s, base + off + 3) in
  ((b3 * 256 + b2) * 256 + b1) * 256 + b0;

// Signed 32-bit comparison helper for rclBounds/rclFrame (compares two LE32 as unsigned-ordered vs sign bit).
// Avoids i32 bit-31 shifts by separating sign bit (byte+3 >= 128).
fn le32_le_signed(s:ints, base:int, off_a:int, off_b:int) -> int =
  let sa = le32_hi_set(s, base, off_a) in
  let sb = le32_hi_set(s, base, off_b) in
  let va = le32(s, base, off_a) in
  let vb = le32(s, base, off_b) in
  (sa != sb) ? ((sa == 1) ? 1 : 0) : ((va <= vb) ? 1 : 0);

// Walk state slots:
//   s[80] = cur offset
//   s[81] = buf_len
//   s[82] = entry count (starts at 1 for EMR_HEADER)
//   s[83] = last entry type
//   s[84] = done flag (1 when off == buf_len)
//   s[85] = error code (0 = ok, 10 = bad rec_size/align/truncation/bit31)
//   s[86] = nrec_target
fn walk_step(s:ints, idx:int) -> ints =
  let done = r(s, 84) in
  let err = r(s, 85) in
  let off = r(s, 80) in
  let blen = r(s, 81) in
  let cnt = r(s, 82) in
  let skip = (done == 1 || err != 0) ? 1 : 0 in
  let rem = blen - off in
  let hdr_bad = (skip == 0 && rem < 8) ? 1 : 0 in
  let rtype = (skip == 0 && hdr_bad == 0) ? le32(s, 100, off) : 0 in
  let rhi = (skip == 0 && hdr_bad == 0) ? le32_hi_set(s, 100, off + 4) : 0 in
  let rsz = (skip == 0 && hdr_bad == 0 && rhi == 0) ? le32(s, 100, off + 4) : 0 in
  let sz_bad = (skip == 0 && hdr_bad == 0 && (rhi == 1 || rsz < 8 || (rsz % 4) != 0 || rsz > rem)) ? 1 : 0 in
  let n_err = (skip == 1) ? err : ((hdr_bad == 1 || sz_bad == 1) ? 10 : 0) in
  let n_off = (skip == 0 && n_err == 0) ? (off + rsz) : off in
  let n_cnt = (skip == 0 && n_err == 0) ? (cnt + 1) : cnt in
  let n_last = (skip == 0 && n_err == 0) ? rtype : r(s, 83) in
  let n_done = (skip == 0 && n_err == 0 && n_off == blen) ? 1 : done in
  let s1 = w(s, 80, n_off) in
  let s2 = w(s1, 82, n_cnt) in
  let s3 = w(s2, 83, n_last) in
  let s4 = w(s3, 84, n_done) in
  w(s4, 85, n_err);

// Validate EMF header + EMR walk to EMR_EOF (14).
// Status code stored at s[90]:
//   0 = OK
//   1 = buf_len < 88
//   2 = bit-31 set in key header LE32 (nSize/nVersion/nBytes/nRecords)
//   3 = iType != 1 (EMR_HEADER)
//   4 = nSize < 88 or nSize % 4 != 0 or nSize > buf_len
//   5 = bad " EMF" signature at offset 40
//   6 = nVersion != 0x00010000
//   7 = nBytes != buf_len
//   8 = nRecords < 1 or nRecords > 32
//   9 = nHandles < 1 or nHandles > 4096
//   10 = rclBounds ordering invalid
//   11 = rclFrame ordering invalid
//   12 = EMR walk error (truncation/align/size<8/bit31/overflow)
//   13 = EMR count != nRecords
//   14 = final EMR entry != EMR_EOF (14)
fn validate_emf(s:ints, buf_len:int) -> ints =
  let hi_bad =
    (le32_hi_set(s, 100, 4) == 1 ||
     le32_hi_set(s, 100, 44) == 1 ||
     le32_hi_set(s, 100, 48) == 1 ||
     le32_hi_set(s, 100, 52) == 1) ? 1 : 0 in
  let itype = le32(s, 100, 0) in
  let nsize = le32(s, 100, 4) in
  let b_ok = (le32_le_signed(s, 100, 8, 16) == 1 && le32_le_signed(s, 100, 12, 20) == 1) ? 1 : 0 in
  let f_ok = (le32_le_signed(s, 100, 24, 32) == 1 && le32_le_signed(s, 100, 28, 36) == 1) ? 1 : 0 in
  let sig_ok = (r(s, 100 + 40) == 32 && r(s, 100 + 41) == 69 && r(s, 100 + 42) == 77 && r(s, 100 + 43) == 70) ? 1 : 0 in
  let nver = le32(s, 100, 44) in
  let nbytes = le32(s, 100, 48) in
  let nrec = le32(s, 100, 52) in
  let nhnd = le16(s, 100, 56) in
  let hdr_err =
    (buf_len < 88) ? 1 :
    (hi_bad == 1) ? 2 :
    (itype != 1) ? 3 :
    (nsize < 88 || (nsize % 4) != 0 || nsize > buf_len) ? 4 :
    (sig_ok == 0) ? 5 :
    (nver != 65536) ? 6 :
    (nbytes != buf_len) ? 7 :
    (nrec < 1 || nrec > 32) ? 8 :
    (nhnd < 1 || nhnd > 4096) ? 9 :
    (b_ok == 0) ? 10 :
    (f_ok == 0) ? 11 : 0 in
  let s1 = w(s, 80, (hdr_err == 0) ? nsize : buf_len) in
  let s2 = w(s1, 81, buf_len) in
  let s3 = w(s2, 82, 1) in
  let s4 = w(s3, 83, 1) in
  let s5 = w(s4, 84, (hdr_err == 0 && nsize == buf_len) ? 1 : 0) in
  let s6 = w(s5, 85, 0) in
  let s7 = iterate(walk_step, 32, s6) in
  let w_err = r(s7, 85) in
  let w_done = r(s7, 84) in
  let w_cnt = r(s7, 82) in
  let w_last = r(s7, 83) in
  let final_code =
    (hdr_err != 0) ? hdr_err :
    (w_err != 0 || w_done == 0) ? 12 :
    (w_cnt != nrec) ? 13 :
    (w_last != 14) ? 14 : 0 in
  w(s7, 90, final_code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 256, s);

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

fn write_le16(s:ints, off:int, v:int) -> ints =
  let lo = v % 256 in
  let hi = (v / 256) % 256 in
  let s1 = w(s, 100 + off, lo) in
  w(s1, 100 + off + 1, hi);

fn __l_01(s:ints) -> ints = write_le32(s, 0, 1);
fn __l_02(s:ints) -> ints = write_le32(s, 4, 88);
fn __l_03(s:ints) -> ints = write_le32(s, 16, 100);
fn __l_04(s:ints) -> ints = write_le32(s, 20, 100);
fn __l_05(s:ints) -> ints = write_le32(s, 32, 2000);
fn __l_06(s:ints) -> ints = write_le32(s, 36, 2000);
fn __l_07(s:ints) -> ints = w(s, 100 + 40, 32);
fn __l_08(s:ints) -> ints = w(s, 100 + 41, 69);
fn __l_09(s:ints) -> ints = w(s, 100 + 42, 77);
fn __l_10(s:ints) -> ints = w(s, 100 + 43, 70);
fn __l_11(s:ints) -> ints = write_le32(s, 44, 65536);
fn __l_12(s:ints) -> ints = write_le32(s, 48, 108);
fn __l_13(s:ints) -> ints = write_le32(s, 52, 2);
fn __l_14(s:ints) -> ints = write_le16(s, 56, 1);
fn __l_15(s:ints) -> ints = write_le32(s, 88, 14);
fn __l_16(s:ints) -> ints = write_le32(s, 92, 20);

// Valid base EMF: 88B EMR_HEADER + 20B EMR_EOF = 108B, nRecords = 2, nHandles = 1.
fn build_valid_emf(s:ints) -> ints =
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

// Valid 3-entry EMF: 88B EMR_HEADER + 12B EMR_SELECTOBJECT(37) + 20B EMR_EOF(14) = 120B.
fn build_valid_3ent(s:ints) -> ints =
  let s1 = build_valid_emf(s) in
  let s2 = write_le32(s1, 48, 120) in
  let s3 = write_le32(s2, 52, 3) in
  let s4 = write_le32(s3, 88, 37) in
  let s5 = write_le32(s4, 92, 12) in
  let s6 = write_le32(s5, 100, 14) in
  write_le32(s6, 104, 20);

fn rec_chk(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

// Positive checks (0..7)
fn t00(s:ints) -> ints = rec_chk(validate_emf(build_valid_emf(s), 108), 0, 0);
fn t01(s:ints) -> ints = rec_chk(validate_emf(build_valid_3ent(s), 120), 1, 0);
fn t02(s:ints) -> ints = rec_chk(validate_emf(write_le16(build_valid_emf(s), 56, 4096), 108), 2, 0);
fn t03(s:ints) -> ints = rec_chk(validate_emf(write_le32(write_le32(write_le32(write_le32(build_valid_emf(s), 4, 96), 48, 116), 96, 14), 100, 20), 116), 3, 0);
fn t04(s:ints) -> ints = rec_chk(validate_emf(write_le32(write_le32(build_valid_emf(s), 8, 100), 12, 100), 108), 4, 0);
fn t05(s:ints) -> ints = rec_chk(validate_emf(write_le32(write_le32(build_valid_emf(s), 24, 2000), 28, 2000), 108), 5, 0);
fn t06(s:ints) -> ints = rec_chk(validate_emf(w(w(build_valid_emf(s), 100 + 8 + 3, 255), 100 + 16, 10), 108), 6, 0);
fn t07(s:ints) -> ints = rec_chk(validate_emf(write_le32(write_le32(build_valid_emf(s), 48, 104), 92, 16), 104), 7, 0);

// Negative checks: buf_len / bit-31 / iType / nSize / sig / ver / nBytes (8..26)
fn t08(s:ints) -> ints = rec_chk(validate_emf(build_valid_emf(s), 87), 8, 1);
fn t09(s:ints) -> ints = rec_chk(validate_emf(build_valid_emf(s), 0), 9, 1);
fn t10(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 7, 128), 108), 10, 2);
fn t11(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 47, 128), 108), 11, 2);
fn t12(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 51, 128), 108), 12, 2);
fn t13(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 55, 128), 108), 13, 2);
fn t14(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 0, 0), 108), 14, 3);
fn t15(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 0, 14), 108), 15, 3);
fn t16(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 4, 84), 108), 16, 4);
fn t17(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 4, 90), 108), 17, 4);
fn t18(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 4, 112), 108), 18, 4);
fn t19(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 40, 65), 108), 19, 5);
fn t20(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 43, 0), 108), 20, 5);
fn t21(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 44, 65537), 108), 21, 6);
fn t22(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 44, 0), 108), 22, 6);
fn t23(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 48, 107), 108), 23, 7);
fn t24(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 48, 112), 108), 24, 7);
fn t25(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 52, 0), 108), 25, 8);
fn t26(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 52, 33), 108), 26, 8);

// Negative checks: nHandles / rclBounds / rclFrame / EMR walk (27..43)
fn t27(s:ints) -> ints = rec_chk(validate_emf(write_le16(build_valid_emf(s), 56, 0), 108), 27, 9);
fn t28(s:ints) -> ints = rec_chk(validate_emf(write_le16(build_valid_emf(s), 56, 4097), 108), 28, 9);
fn t29(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 8, 101), 108), 29, 10);
fn t30(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 12, 101), 108), 30, 10);
fn t31(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 24, 2001), 108), 31, 11);
fn t32(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 28, 2001), 108), 32, 11);
fn t33(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 92, 4), 108), 33, 12);
fn t34(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 92, 10), 108), 34, 12);
fn t35(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 92, 24), 108), 35, 12);
fn t36(s:ints) -> ints = rec_chk(validate_emf(w(build_valid_emf(s), 100 + 95, 128), 108), 36, 12);
fn t37(s:ints) -> ints = rec_chk(validate_emf(write_le32(write_le32(build_valid_emf(s), 48, 92), 92, 20), 92), 37, 12);
fn t38(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 52, 3), 108), 38, 13);
fn t39(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_3ent(s), 52, 2), 120), 39, 13);
fn t40(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 88, 37), 108), 40, 14);
fn t41(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 88, 0), 108), 41, 14);
fn t42(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_3ent(s), 100, 37), 120), 42, 14);
fn t43(s:ints) -> ints = rec_chk(validate_emf(write_le32(build_valid_emf(s), 52, 1), 108), 43, 13);

fn run_a(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))))))));

fn run_b(s:ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s)))))))))))))));

fn run_c(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(w(s, 60, 0), 61, 0) in
  run_c(run_b(run_a(s0)));
