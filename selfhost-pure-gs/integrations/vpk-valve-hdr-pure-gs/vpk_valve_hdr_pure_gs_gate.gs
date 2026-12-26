// Standalone Pure-GS Zero-Libc Valve VPK (v1/v2) Directory Archive Header Guard Gate
//
// Valve VPK header framing (Little-Endian):
//   v1 (12 bytes):
//     0..3   (4B): LE32 signature == 0x55AA1234 (bytes: 0x34, 0x12, 0xAA, 0x55)
//     4..7   (4B): LE32 version == 1 (bit-31 == 0)
//     8..11  (4B): LE32 tree_size (>= 1, bit-31 == 0)
//     exact check: 12 + tree_size == buf_len (via overflow-safe subtraction)
//   v2 (28 bytes):
//     0..3   (4B): LE32 signature == 0x55AA1234
//     4..7   (4B): LE32 version == 2 (bit-31 == 0)
//     8..11  (4B): LE32 tree_size (>= 1, bit-31 == 0)
//     12..15 (4B): LE32 file_data_section_size (bit-31 == 0)
//     16..19 (4B): LE32 archive_md5_section_size (bit-31 == 0, % 28 == 0)
//     20..23 (4B): LE32 other_md5_section_size (bit-31 == 0, in {0, 48})
//     24..27 (4B): LE32 signature_section_size (bit-31 == 0)
//     exact check: 28 + tree + file_data + archive_md5 + other_md5 + sig == buf_len
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (21)
//   s[16005] = group_b_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1448102705 = 0x56504B31 "VPK1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..3], input bytes at s[64..575]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_VERSION,
//               4=BAD_TREE_SIZE, 5=BAD_ARCHIVE_MD5, 6=BAD_OTHER_MD5,
//               7=SECTION_OVERFLOW, 8=TRUNCATED, 9=TRAILING_GARBAGE)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn w_le32(s:ints, off:int, val:int) -> ints =
  let b0 = val & 255 in
  let b1 = (val / 256) & 255 in
  let b2 = (val / 65536) & 255 in
  let b3 = (val / 16777216) & 255 in
  bset(bset(bset(bset(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 128, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn le32_hi_bit(s:ints, off:int) -> int =
  let b3 = ints_get(s, 64 + off + 3, 0) in
  b3 >= 128 ? 1 : 0;

fn rd_le32_pos(s:ints, off:int) -> int =
  let b0 = ints_get(s, 64 + off, 0) in
  let b1 = ints_get(s, 64 + off + 1, 0) in
  let b2 = ints_get(s, 64 + off + 2, 0) in
  let b3 = ints_get(s, 64 + off + 3, 0) in
  b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

fn check_magic(s:ints) -> int =
  let b0 = ints_get(s, 64, 0) in
  let b1 = ints_get(s, 65, 0) in
  let b2 = ints_get(s, 66, 0) in
  let b3 = ints_get(s, 67, 0) in
  (b0 == 52 && b1 == 18 && b2 == 170 && b3 == 85) ? 1 : 0;

fn check_v2_bounds(rem:int, tr:int, fd:int, amd5:int, omd5:int, sig:int) -> int =
  tr > rem ? 8 :
  let r1 = rem - tr in
  fd > r1 ? 8 :
  let r2 = r1 - fd in
  amd5 > r2 ? 8 :
  let r3 = r2 - amd5 in
  omd5 > r3 ? 8 :
  let r4 = r3 - omd5 in
  sig > r4 ? 8 :
  sig < r4 ? 9 : 0;

fn validate_v2(s:ints, buf_len:int) -> ints =
  let tr_hi = le32_hi_bit(s, 8) in
  let tr = rd_le32_pos(s, 8) in
  let fd_hi = le32_hi_bit(s, 12) in
  let fd = rd_le32_pos(s, 12) in
  let am_hi = le32_hi_bit(s, 16) in
  let amd5 = rd_le32_pos(s, 16) in
  let om_hi = le32_hi_bit(s, 20) in
  let omd5 = rd_le32_pos(s, 20) in
  let sg_hi = le32_hi_bit(s, 24) in
  let sig = rd_le32_pos(s, 24) in
  let err =
    (tr_hi == 1 || tr < 1) ? 4 :
    (am_hi == 1 || (amd5 % 28) != 0) ? 5 :
    (om_hi == 1 || (omd5 != 0 && omd5 != 48)) ? 6 :
    (fd_hi == 1 || sg_hi == 1) ? 7 :
    check_v2_bounds(buf_len - 28, tr, fd, amd5, omd5, sig) in
  ints_set(s, 1, err);

fn validate_v1(s:ints, buf_len:int) -> ints =
  let tr_hi = le32_hi_bit(s, 8) in
  let tr = rd_le32_pos(s, 8) in
  let rem = buf_len - 12 in
  let err =
    (tr_hi == 1 || tr < 1) ? 4 :
    tr > rem ? 8 :
    tr < rem ? 9 : 0 in
  ints_set(s, 1, err);

fn parse_vpk(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(ints_set(s, 0, buf_len), 1, 0) in
  let mag_ok = check_magic(s1) in
  let ver_hi = le32_hi_bit(s1, 4) in
  let ver = rd_le32_pos(s1, 4) in
  buf_len < 12 ? fail_with(s1, 1) :
  mag_ok == 0 ? fail_with(s1, 2) :
  (ver_hi == 1 || (ver != 1 && ver != 2)) ? fail_with(s1, 3) :
  ver == 1 ? validate_v1(s1, buf_len) :
  buf_len < 28 ? fail_with(s1, 1) :
  validate_v2(s1, buf_len);

fn std_vpk_v1(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = bset(bset(bset(bset(s1, 0, 52), 1, 18), 2, 170), 3, 85) in // 0x55AA1234
  let s3 = w_le32(s2, 4, 1) in
  w_le32(s3, 8, 10);

fn std_vpk_v2(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = bset(bset(bset(bset(s1, 0, 52), 1, 18), 2, 170), 3, 85) in // 0x55AA1234
  let s3 = w_le32(s2, 4, 2) in
  let s4 = w_le32(s3, 8, 10) in     // tree_size = 10
  let s5 = w_le32(s4, 12, 100) in   // file_data = 100
  let s6 = w_le32(s5, 16, 56) in    // archive_md5 = 56 (2 * 28)
  let s7 = w_le32(s6, 20, 48) in    // other_md5 = 48
  w_le32(s7, 24, 64);               // signature = 64  (total = 28 + 278 = 306)

fn min_vpk_v2(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = bset(bset(bset(bset(s1, 0, 52), 1, 18), 2, 170), 3, 85) in
  let s3 = w_le32(s2, 4, 2) in
  w_le32(s3, 8, 1);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  let s1 = ints_set(s, 4096 + idx, ok) in
  let prev_pass = ints_get(s1, 16001, 0) in
  let prev_ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16001, prev_pass + ok) in
  ints_set(s2, 16003, (ok == 0 && prev_ff == 0) ? (idx + 1) : prev_ff);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let got = ints_get(s, 1, 99) in
  record_check(s, idx, got == want_err ? 1 : 0);

// Group A: Framing, Magic, Version, v1 Exact Match (21 checks: idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v1(s), 22), 0, 0);
fn t02(s:ints) -> ints = expect_err(parse_vpk(w_le32(std_vpk_v1(s), 8, 1), 13), 1, 0);
fn t03(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v1(s), 0), 2, 1);
fn t04(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v1(s), 11), 3, 1);
fn t05(s:ints) -> ints = expect_err(parse_vpk(bset(std_vpk_v1(s), 0, 53), 22), 4, 2);
fn t06(s:ints) -> ints = expect_err(parse_vpk(bset(std_vpk_v1(s), 1, 19), 22), 5, 2);
fn t07(s:ints) -> ints = expect_err(parse_vpk(bset(std_vpk_v1(s), 2, 171), 22), 6, 2);
fn t08(s:ints) -> ints = expect_err(parse_vpk(bset(std_vpk_v1(s), 3, 86), 22), 7, 2);
fn t09(s:ints) -> ints =
  let s1 = bset(bset(bset(bset(std_vpk_v1(s), 0, 85), 1, 170), 2, 18), 3, 52) in
  expect_err(parse_vpk(s1, 22), 8, 2);
fn t10(s:ints) -> ints = expect_err(parse_vpk(w_le32(std_vpk_v1(s), 4, 0), 22), 9, 3);
fn t11(s:ints) -> ints = expect_err(parse_vpk(w_le32(std_vpk_v1(s), 4, 3), 22), 10, 3);
fn t12(s:ints) -> ints =
  expect_err(parse_vpk(bset(w_le32(std_vpk_v1(s), 4, 1), 7, 128), 22), 11, 3);
fn t13(s:ints) -> ints = expect_err(parse_vpk(w_le32(std_vpk_v1(s), 8, 0), 12), 12, 4);
fn t14(s:ints) -> ints =
  expect_err(parse_vpk(bset(w_le32(std_vpk_v1(s), 8, 1), 11, 128), 22), 13, 4);
fn t15(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v1(s), 21), 14, 8);
fn t16(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v1(s), 23), 15, 9);
fn t17(s:ints) -> ints = expect_err(parse_vpk(w_le32(std_vpk_v1(s), 8, 100), 112), 16, 0);
fn t18(s:ints) -> ints = expect_err(parse_vpk(min_vpk_v2(s), 12), 17, 1);
fn t19(s:ints) -> ints = expect_err(parse_vpk(min_vpk_v2(s), 27), 18, 1);
fn t20(s:ints) -> ints = expect_err(parse_vpk(min_vpk_v2(s), 29), 19, 0);
fn t21(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 8, 0), 28), 20, 4);

// Group B: v2 Sections, MD5 Alignment, Bit-31 Overflow, Truncation/Trailing (21 checks: idx 21..41)
fn t22(s:ints) -> ints =
  expect_err(parse_vpk(bset(min_vpk_v2(s), 11, 128), 29), 21, 4);
fn t23(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v2(s), 306), 22, 0);
fn t24(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 16, 28), 57), 23, 0);
fn t25(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 16, 27), 56), 24, 5);
fn t26(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 16, 29), 58), 25, 5);
fn t27(s:ints) -> ints =
  expect_err(parse_vpk(bset(min_vpk_v2(s), 19, 128), 29), 26, 5);
fn t28(s:ints) -> ints = expect_err(parse_vpk(w_le32(std_vpk_v2(s), 20, 0), 258), 27, 0);
fn t29(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 20, 48), 77), 28, 0);
fn t30(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 20, 16), 45), 29, 6);
fn t31(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 20, 47), 76), 30, 6);
fn t32(s:ints) -> ints =
  expect_err(parse_vpk(bset(min_vpk_v2(s), 23, 128), 29), 31, 6);
fn t33(s:ints) -> ints =
  expect_err(parse_vpk(bset(min_vpk_v2(s), 15, 128), 29), 32, 7);
fn t34(s:ints) -> ints =
  expect_err(parse_vpk(bset(min_vpk_v2(s), 27, 128), 29), 33, 7);
fn t35(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v2(s), 305), 34, 8);
fn t36(s:ints) -> ints = expect_err(parse_vpk(std_vpk_v2(s), 307), 35, 9);
fn t37(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 8, 50), 40), 36, 8);
fn t38(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 12, 50), 40), 37, 8);
fn t39(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 16, 28), 40), 38, 8);
fn t40(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 20, 48), 40), 39, 8);
fn t41(s:ints) -> ints = expect_err(parse_vpk(w_le32(min_vpk_v2(s), 24, 50), 40), 40, 8);
fn t42(s:ints) -> ints =
  // Large sum near 32-bit overflow: fd=0x40000000, sig=0x40000000, buf_len=100
  let s1 = bset(bset(min_vpk_v2(s), 15, 64), 27, 64) in
  expect_err(parse_vpk(s1, 100), 41, 8);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1448102705);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
