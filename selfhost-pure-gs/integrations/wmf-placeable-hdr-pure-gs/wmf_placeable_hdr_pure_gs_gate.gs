// Pure-GS zero-libc Aldus Placeable Windows Metafile (.wmf) 22B APM + 18B META_HEADER & walk guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.
// Note: avoids reserved keyword `record` (uses `rec`/`ent`).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn le16(s:ints, base:int, off:int) -> int =
  r(s, base + off) + r(s, base + off + 1) * 256;

fn le16_le_signed(s:ints, base:int, off_a:int, off_b:int) -> int =
  let sa = (r(s, base + off_a + 1) >= 128) ? 1 : 0 in
  let sb = (r(s, base + off_b + 1) >= 128) ? 1 : 0 in
  let va = le16(s, base, off_a) in
  let vb = le16(s, base, off_b) in
  (sa != sb) ? ((sa == 1) ? 1 : 0) : ((va <= vb) ? 1 : 0);

fn le32_hi_set(s:ints, base:int, off:int) -> int =
  (r(s, base + off + 3) >= 128) ? 1 : 0;

fn le32(s:ints, base:int, off:int) -> int =
  let b0 = r(s, base + off) in
  let b1 = r(s, base + off + 1) in
  let b2 = r(s, base + off + 2) in
  let b3 = r(s, base + off + 3) in
  ((b3 * 256 + b2) * 256 + b1) * 256 + b0;

// Pure arithmetic 16-bit XOR via 16-step bit loop (zero bitwise operator assumptions).
fn xor16_step(s:ints, idx:int) -> ints =
  let a = r(s, 70) in
  let b = r(s, 71) in
  let acc = r(s, 72) in
  let p2 = r(s, 73) in
  let ba = a % 2 in
  let bb = b % 2 in
  let xb = (ba != bb) ? 1 : 0 in
  let s1 = w(s, 70, a / 2) in
  let s2 = w(s1, 71, b / 2) in
  let s3 = w(s2, 72, acc + xb * p2) in
  w(s3, 73, p2 * 2);

fn xor16_into(s:ints, a:int, b:int) -> ints =
  let s1 = w(s, 70, a) in
  let s2 = w(s1, 71, b) in
  let s3 = w(s2, 72, 0) in
  let s4 = w(s3, 73, 1) in
  iterate(xor16_step, 16, s4);

fn xor_w(s:ints, wv:int) -> ints =
  let cur = r(s, 72) in
  xor16_into(s, cur, wv);

// XOR of first 10 LE16 words (offsets 0..18) -> s[72].
// All scalar reads happen before any linear state update.
fn apm_checksum(s:ints) -> ints =
  let w0 = le16(s, 100, 0) in
  let w1 = le16(s, 100, 2) in
  let w2 = le16(s, 100, 4) in
  let w3 = le16(s, 100, 6) in
  let w4 = le16(s, 100, 8) in
  let w5 = le16(s, 100, 10) in
  let w6 = le16(s, 100, 12) in
  let w7 = le16(s, 100, 14) in
  let w8 = le16(s, 100, 16) in
  let w9 = le16(s, 100, 18) in
  let s0 = w(s, 72, 0) in
  let s1 = xor_w(s0, w0) in
  let s2 = xor_w(s1, w1) in
  let s3 = xor_w(s2, w2) in
  let s4 = xor_w(s3, w3) in
  let s5 = xor_w(s4, w4) in
  let s6 = xor_w(s5, w5) in
  let s7 = xor_w(s6, w6) in
  let s8 = xor_w(s7, w7) in
  let s9 = xor_w(s8, w8) in
  xor_w(s9, w9);

// Walk state slots:
//   s[80] = cur byte offset
//   s[81] = buf_len
//   s[82] = entry count
//   s[83] = last rdFunction
//   s[84] = last rdSize (in 16-bit words)
//   s[85] = done flag
//   s[86] = error code (0 = ok, 1 = bad entry)
fn walk_step(s:ints, idx:int) -> ints =
  let done = r(s, 85) in
  let err = r(s, 86) in
  let off = r(s, 80) in
  let blen = r(s, 81) in
  let cnt = r(s, 82) in
  let prev_fn = r(s, 83) in
  let prev_sz = r(s, 84) in
  let skip = (done == 1 || err != 0) ? 1 : 0 in
  let rem = blen - off in
  let hdr_bad = (skip == 0 && rem < 6) ? 1 : 0 in
  let rhi = (skip == 0 && hdr_bad == 0) ? le32_hi_set(s, 100, off) : 0 in
  let rsz_w = (skip == 0 && hdr_bad == 0 && rhi == 0) ? le32(s, 100, off) : 0 in
  let rfn = (skip == 0 && hdr_bad == 0) ? le16(s, 100, off + 4) : 0 in
  let sz_b = rsz_w * 2 in
  let sz_bad = (skip == 0 && hdr_bad == 0 && (rhi == 1 || rsz_w < 3 || rsz_w > 134217728 || sz_b > rem)) ? 1 : 0 in
  let n_err = (skip == 1) ? err : ((hdr_bad == 1 || sz_bad == 1) ? 1 : 0) in
  let n_off = (skip == 0 && n_err == 0) ? (off + sz_b) : off in
  let n_cnt = (skip == 0 && n_err == 0) ? (cnt + 1) : cnt in
  let n_fn = (skip == 0 && n_err == 0) ? rfn : prev_fn in
  let n_sz = (skip == 0 && n_err == 0) ? rsz_w : prev_sz in
  let n_done = (skip == 0 && n_err == 0 && n_off == blen) ? 1 : done in
  let s1 = w(s, 80, n_off) in
  let s2 = w(s1, 82, n_cnt) in
  let s3 = w(s2, 83, n_fn) in
  let s4 = w(s3, 84, n_sz) in
  let s5 = w(s4, 85, n_done) in
  w(s5, 86, n_err);

// Validate APM + META_HEADER + WMF entry walk to META_EOF (rdSize=3, rdFunction=0x0000).
// Status code stored at s[90]:
//   0 = OK
//   1 = buf_len < 40 or odd
//   2 = bad APM magic key (!= 0x9AC6CDD7)
//   3 = hmf != 0
//   4 = bbox ordering invalid (left > right or top > bottom)
//   5 = inch == 0
//   6 = reserved != 0
//   7 = bad 16-bit XOR checksum
//   8 = bad mtType (not 1/2)
//   9 = mtHeaderSize != 9
//   10 = bad mtVersion (not 0x0100/0x0300)
//   11 = bit-31 set in mtSize or 22 + mtSize*2 != buf_len
//   12 = WMF walk error (truncation/size<3/bit31/overflow/over-cap)
//   13 = final entry != META_EOF (rdSize==3 && rdFunction==0)
fn validate_wmf(s:ints, buf_len:int) -> ints =
  let s0 = apm_checksum(s) in
  let calc_cs = r(s0, 72) in
  let key_ok = (r(s0, 100 + 0) == 215 && r(s0, 100 + 1) == 205 && r(s0, 100 + 2) == 198 && r(s0, 100 + 3) == 154) ? 1 : 0 in
  let hmf = le16(s0, 100, 4) in
  let bbox_ok = (le16_le_signed(s0, 100, 6, 10) == 1 && le16_le_signed(s0, 100, 8, 12) == 1) ? 1 : 0 in
  let inch = le16(s0, 100, 14) in
  let res_ok = (r(s0, 100 + 16) == 0 && r(s0, 100 + 17) == 0 && r(s0, 100 + 18) == 0 && r(s0, 100 + 19) == 0) ? 1 : 0 in
  let got_cs = le16(s0, 100, 20) in
  let mt_type = le16(s0, 100, 22) in
  let mt_hsz = le16(s0, 100, 24) in
  let mt_ver = le16(s0, 100, 26) in
  let mt_hi = le32_hi_set(s0, 100, 28) in
  let mt_sz = (mt_hi == 0) ? le32(s0, 100, 28) : 0 in
  let sz_ok = (mt_hi == 0 && mt_sz <= 134217728 && (22 + mt_sz * 2) == buf_len) ? 1 : 0 in
  let hdr_err =
    (buf_len < 40 || (buf_len % 2) != 0) ? 1 :
    (key_ok == 0) ? 2 :
    (hmf != 0) ? 3 :
    (bbox_ok == 0) ? 4 :
    (inch == 0) ? 5 :
    (res_ok == 0) ? 6 :
    (got_cs != calc_cs) ? 7 :
    (mt_type != 1 && mt_type != 2) ? 8 :
    (mt_hsz != 9) ? 9 :
    (mt_ver != 256 && mt_ver != 768) ? 10 :
    (sz_ok == 0) ? 11 : 0 in
  let s1 = w(s0, 80, 40) in
  let s2 = w(s1, 81, buf_len) in
  let s3 = w(s2, 82, 0) in
  let s4 = w(s3, 83, 65535) in
  let s5 = w(s4, 84, 0) in
  let s6 = w(s5, 85, (hdr_err == 0 && buf_len == 40) ? 1 : 0) in
  let s7 = w(s6, 86, 0) in
  let s8 = iterate(walk_step, 32, s7) in
  let w_err = r(s8, 86) in
  let w_done = r(s8, 85) in
  let w_cnt = r(s8, 82) in
  let w_fn = r(s8, 83) in
  let w_sz = r(s8, 84) in
  let final_code =
    (hdr_err != 0) ? hdr_err :
    (w_err != 0 || w_done == 0 || w_cnt == 0) ? 12 :
    (w_fn != 0 || w_sz != 3) ? 13 : 0 in
  w(s8, 90, final_code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 256, s);

fn write_le16(s:ints, off:int, v:int) -> ints =
  let lo = v % 256 in
  let hi = (v / 256) % 256 in
  let s1 = w(s, 100 + off, lo) in
  w(s1, 100 + off + 1, hi);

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

fn refresh_cs(s:ints) -> ints =
  let s1 = apm_checksum(s) in
  let cs = r(s1, 72) in
  write_le16(s1, 20, cs);

fn __l_01(s:ints) -> ints = w(s, 100 + 0, 215);
fn __l_02(s:ints) -> ints = w(s, 100 + 1, 205);
fn __l_03(s:ints) -> ints = w(s, 100 + 2, 198);
fn __l_04(s:ints) -> ints = w(s, 100 + 3, 154);
fn __l_05(s:ints) -> ints = write_le16(s, 10, 100);
fn __l_06(s:ints) -> ints = write_le16(s, 12, 100);
fn __l_07(s:ints) -> ints = write_le16(s, 14, 1440);
fn __l_08(s:ints) -> ints = write_le16(s, 22, 1);
fn __l_09(s:ints) -> ints = write_le16(s, 24, 9);
fn __l_10(s:ints) -> ints = write_le16(s, 26, 768);
fn __l_11(s:ints) -> ints = write_le32(s, 28, 12);
fn __l_12(s:ints) -> ints = write_le32(s, 40, 3);
fn __l_13(s:ints) -> ints = write_le16(s, 44, 0);

// Valid base WMF: 22B APM + 18B META_HEADER + 6B META_EOF = 46B (mtSize = 12 words).
fn build_valid_wmf(s:ints) -> ints =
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
  refresh_cs(s14);

// Valid 2-entry WMF: 22B APM + 18B hdr + 8B draw(rdSize=4, fn=0x0102) + 6B META_EOF = 54B (mtSize = 16 words).
fn build_valid_2ent(s:ints) -> ints =
  let s1 = build_valid_wmf(s) in
  let s2 = write_le32(s1, 28, 16) in
  let s3 = write_le32(s2, 40, 4) in
  let s4 = write_le16(s3, 44, 258) in
  let s5 = write_le32(s4, 48, 3) in
  write_le16(s5, 52, 0);

fn rec_chk(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

// Positive checks (0..7)
fn t00(s:ints) -> ints = rec_chk(validate_wmf(build_valid_wmf(s), 46), 0, 0);
fn t01(s:ints) -> ints = rec_chk(validate_wmf(build_valid_2ent(s), 54), 1, 0);
fn t02(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 22, 2), 46), 2, 0);
fn t03(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 26, 256), 46), 3, 0);
fn t04(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(build_valid_wmf(s), 14, 96)), 46), 4, 0);
fn t05(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(write_le16(build_valid_wmf(s), 6, 100), 8, 100)), 46), 5, 0);
fn t06(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(w(build_valid_wmf(s), 100 + 7, 255)), 46), 6, 0);
fn t07(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(build_valid_wmf(s), 14, 65535)), 46), 7, 0);

// Negative checks: buf_len / key / hmf / bbox / inch / reserved / checksum (8..23)
fn t08(s:ints) -> ints = rec_chk(validate_wmf(build_valid_wmf(s), 38), 8, 1);
fn t09(s:ints) -> ints = rec_chk(validate_wmf(build_valid_wmf(s), 45), 9, 1);
fn t10(s:ints) -> ints = rec_chk(validate_wmf(build_valid_wmf(s), 0), 10, 1);
fn t11(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(w(build_valid_wmf(s), 100 + 0, 0)), 46), 11, 2);
fn t12(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(w(build_valid_wmf(s), 100 + 3, 155)), 46), 12, 2);
fn t13(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(build_valid_wmf(s), 4, 1)), 46), 13, 3);
fn t14(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(build_valid_wmf(s), 6, 101)), 46), 14, 4);
fn t15(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(build_valid_wmf(s), 8, 101)), 46), 15, 4);
fn t16(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(write_le16(build_valid_wmf(s), 14, 0)), 46), 16, 5);
fn t17(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(w(build_valid_wmf(s), 100 + 16, 1)), 46), 17, 6);
fn t18(s:ints) -> ints = rec_chk(validate_wmf(refresh_cs(w(build_valid_wmf(s), 100 + 19, 128)), 46), 18, 6);
fn t19(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 20, 0), 46), 19, 7);
fn t20(s:ints) -> ints = rec_chk(validate_wmf(w(build_valid_wmf(s), 100 + 21, 1), 46), 20, 7);
fn t21(s:ints) -> ints = rec_chk(validate_wmf(w(build_valid_wmf(s), 100 + 6, 1), 46), 21, 7);
fn t22(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 22, 0), 46), 22, 8);
fn t23(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 22, 3), 46), 23, 8);

// Negative checks: mtHeaderSize / mtVersion / mtSize / walk / META_EOF (24..41)
fn t24(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 24, 8), 46), 24, 9);
fn t25(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 24, 10), 46), 25, 9);
fn t26(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 26, 0), 46), 26, 10);
fn t27(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 26, 512), 46), 27, 10);
fn t28(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 26, 1024), 46), 28, 10);
fn t29(s:ints) -> ints = rec_chk(validate_wmf(w(build_valid_wmf(s), 100 + 31, 128), 46), 29, 11);
fn t30(s:ints) -> ints = rec_chk(validate_wmf(write_le32(build_valid_wmf(s), 28, 11), 46), 30, 11);
fn t31(s:ints) -> ints = rec_chk(validate_wmf(write_le32(build_valid_wmf(s), 28, 13), 46), 31, 11);
fn t32(s:ints) -> ints = rec_chk(validate_wmf(write_le32(build_valid_wmf(s), 40, 2), 46), 32, 12);
fn t33(s:ints) -> ints = rec_chk(validate_wmf(write_le32(build_valid_wmf(s), 40, 4), 46), 33, 12);
fn t34(s:ints) -> ints = rec_chk(validate_wmf(w(build_valid_wmf(s), 100 + 43, 128), 46), 34, 12);
fn t35(s:ints) -> ints = rec_chk(validate_wmf(write_le32(build_valid_wmf(s), 28, 9), 40), 35, 12);
fn t36(s:ints) -> ints = rec_chk(validate_wmf(write_le32(write_le32(build_valid_wmf(s), 28, 11), 40, 2), 44), 36, 12);
fn t37(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 44, 1), 46), 37, 13);
fn t38(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_wmf(s), 44, 258), 46), 38, 13);
fn t39(s:ints) -> ints = rec_chk(validate_wmf(write_le32(write_le32(build_valid_wmf(s), 28, 13), 40, 4), 48), 39, 13);
fn t40(s:ints) -> ints = rec_chk(validate_wmf(write_le16(build_valid_2ent(s), 52, 258), 54), 40, 13);
fn t41(s:ints) -> ints = rec_chk(validate_wmf(write_le32(write_le32(build_valid_2ent(s), 28, 17), 48, 4), 56), 41, 13);

fn run_a(s:ints) -> ints =
  t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))))));

fn run_b(s:ints) -> ints =
  t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(s))))))))))))));

fn run_c(s:ints) -> ints =
  t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(s, 60, 0) in
  let s1 = w(s0, 61, 0) in
  run_c(run_b(run_a(s1)));
