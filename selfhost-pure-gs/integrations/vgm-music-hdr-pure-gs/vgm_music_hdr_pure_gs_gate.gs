// Standalone Pure-GS Zero-Libc Video Game Music (.VGM) Header Validator
//
// Validates:
//   - buf_len >= 64 (0x40)
//   - Exact 4-byte ASCII magic "Vgm " (0x56 0x67 0x6D 0x20) at 0x00
//   - LE32 eof_rel at 0x04: bit-31 safe, 4 + eof_rel == buf_len
//   - LE32 version BCD at 0x08: allowlist {0x100, 0x101, 0x110, 0x150, 0x151, 0x160, 0x161, 0x170, 0x171}
//   - LE32 gd3_rel at 0x14: 0 or (bit-31 safe, 0x14 + gd3_rel < buf_len and > data_start)
//   - LE32 total_samples at 0x18: bit-31 safe read (no signed i32 shift UB)
//   - LE32 loop_rel at 0x1C: 0 or (bit-31 safe, 0x1C + loop_rel >= 0x40 and < end_of_data)
//   - For version >= 0x150, LE32 data_rel at 0x34: 0 -> 0x40, else bit-31 safe 0x34 + data_rel in [0x40, buf_len)
//   - Terminating 0x66 end-of-sound-data opcode at (gd3_abs - 1) if GD3 present, else (buf_len - 1)
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no bit-31 shifts).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000]      : parse_vgm result (1=valid, 0=invalid)
//   s[1001]      : error code (0=OK)
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)
//   magic = 0x56474d31 = 1447513393 ("VGM1")

fn le32_hi(s:ints, p:int) -> int =
  ints_get(s, p + 3, 0) >= 128 ? 1 : 0;

// Bit-31 safe LE32 reader (valid only when le32_hi == 0)
fn le32_u31(s:ints, p:int) -> int =
  let b0 = ints_get(s, p, 0) & 255 in
  let b1 = ints_get(s, p + 1, 0) & 255 in
  let b2 = ints_get(s, p + 2, 0) & 255 in
  let b3 = ints_get(s, p + 3, 0) & 127 in
  b0 + b1 * 256 + b2 * 65536 + b3 * 16777216;

// Allowlist: 0x100, 0x101, 0x110, 0x150, 0x151, 0x160, 0x161, 0x170, 0x171
fn is_valid_ver(v:int) -> int =
  (v == 256 || v == 257 || v == 272 ||
   v == 336 || v == 337 || v == 352 ||
   v == 353 || v == 368 || v == 369) ? 1 : 0;

fn parse_vgm(s:ints, n:int) -> ints =
  let len_ok = n >= 64 ? 1 : 0 in
  let m0 = ints_get(s, 0, 0) & 255 in
  let m1 = ints_get(s, 1, 0) & 255 in
  let m2 = ints_get(s, 2, 0) & 255 in
  let m3 = ints_get(s, 3, 0) & 255 in
  let magic_ok = (m0 == 86 && m1 == 103 && m2 == 109 && m3 == 32) ? 1 : 0 in

  let eof_hi = le32_hi(s, 4) in
  let eof_rel = le32_u31(s, 4) in
  let eof_ok = (eof_hi == 0 && eof_rel <= 1073741824 && (4 + eof_rel) == n) ? 1 : 0 in

  let ver_hi = le32_hi(s, 8) in
  let ver = le32_u31(s, 8) in
  let ver_ok = (ver_hi == 0 && is_valid_ver(ver) == 1) ? 1 : 0 in

  let gd3_hi = le32_hi(s, 20) in
  let gd3_rel = le32_u31(s, 20) in
  let has_gd3 = (gd3_hi != 0 || gd3_rel != 0) ? 1 : 0 in
  let gd3_abs = 20 + gd3_rel in

  // Bit-31 safe read of total_samples at 0x18 (does not fail if bit 31 is set)
  let _ts_hi = le32_hi(s, 24) in
  let _ts_lo = le32_u31(s, 24) in

  let loop_hi = le32_hi(s, 28) in
  let loop_rel = le32_u31(s, 28) in
  let has_loop = (loop_hi != 0 || loop_rel != 0) ? 1 : 0 in
  let loop_abs = 28 + loop_rel in

  let data_hi = le32_hi(s, 52) in
  let data_rel = le32_u31(s, 52) in
  let use_data_rel = (ver >= 336 && (data_hi != 0 || data_rel != 0)) ? 1 : 0 in
  let data_start = use_data_rel == 1 ? (52 + data_rel) : 64 in
  let data_ok = use_data_rel == 0 ? 1 :
    ((data_hi == 0 && data_rel <= 1073741824 && data_start >= 64 && data_start < n) ? 1 : 0) in

  let gd3_ok = has_gd3 == 0 ? 1 :
    ((gd3_hi == 0 && gd3_rel <= 1073741824 && gd3_abs > data_start && gd3_abs < n) ? 1 : 0) in

  let data_end = (has_gd3 == 1 && gd3_ok == 1) ? gd3_abs : n in

  let loop_ok = has_loop == 0 ? 1 :
    ((loop_hi == 0 && loop_rel <= 1073741824 && loop_abs >= 64 && loop_abs < data_end) ? 1 : 0) in

  let end_pos = (data_end > 0 && data_end <= n) ? (data_end - 1) : 0 in
  let end_byte = ints_get(s, end_pos, 0) & 255 in
  let eos_ok = (data_end > data_start && end_byte == 102) ? 1 : 0 in

  let ec =
    len_ok == 0 ? 1 :
    magic_ok == 0 ? 2 :
    eof_ok == 0 ? 3 :
    ver_ok == 0 ? 4 :
    data_ok == 0 ? 5 :
    gd3_ok == 0 ? 6 :
    loop_ok == 0 ? 7 :
    eos_ok == 0 ? 8 : 0 in
  let ok = ec == 0 ? 1 : 0 in
  let s1 = ints_set(s, 1000, ok) in
  ints_set(s1, 1001, ec);

fn clr_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_step, 320, s);

fn put1(s:ints, p:int, v:int) -> ints = ints_set(s, p, v & 255);
fn put_le32(s:ints, p:int, v:int) -> ints =
  let s1 = ints_set(s, p, v & 255) in
  let s2 = ints_set(s1, p + 1, (v / 256) & 255) in
  let s3 = ints_set(s2, p + 2, (v / 65536) & 255) in
  ints_set(s3, p + 3, (v / 16777216) & 255);

// Minimal valid v1.50 VGM: 65 bytes (64-byte header + 0x66 end opcode)
// eof_rel = 65 - 4 = 61
fn build_v150_min(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = put1(put1(put1(put1(s0, 0, 86), 1, 103), 2, 109), 3, 32) in
  let s2 = put_le32(s1, 4, 61) in
  let s3 = put_le32(s2, 8, 336) in
  let s4 = put_le32(s3, 24, 44100) in
  put1(s4, 64, 102);

// Valid v1.50 with GD3 at 0x50 (80), total size = 84 (eof_rel=80, gd3_rel=60, 0x66 at 79)
fn build_v150_gd3(s:ints) -> ints =
  let s1 = build_v150_min(s) in
  let s2 = put_le32(s1, 4, 80) in
  let s3 = put_le32(s2, 20, 60) in
  let s4 = put1(s3, 64, 97) in
  let s5 = put1(s4, 79, 102) in
  put1(put1(put1(put1(s5, 80, 71), 81, 100), 82, 51), 83, 32);

// Valid v1.50 with custom data_rel at 0x34 -> data_start = 0x48 (72), data_rel = 20, size = 73 (eof_rel=69)
fn build_v150_drel(s:ints) -> ints =
  let s1 = build_v150_min(s) in
  let s2 = put_le32(s1, 4, 69) in
  let s3 = put_le32(s2, 52, 20) in
  let s4 = put1(s3, 64, 0) in
  put1(s4, 72, 102);

// Valid v1.50 with loop_rel -> loop_abs = 64 (0x40), loop_rel = 36, size = 66 (eof_rel=62)
fn build_v150_loop(s:ints) -> ints =
  let s1 = build_v150_min(s) in
  let s2 = put_le32(s1, 4, 62) in
  let s3 = put_le32(s2, 28, 36) in
  let s4 = put1(s3, 64, 97) in
  put1(s4, 65, 102);

// Valid v1.71 256-byte header + 0x66 at 256 (total 257, eof_rel=253, data_rel=204 -> 52+204=256)
fn build_v171_256(s:ints) -> ints =
  let s1 = build_v150_min(s) in
  let s2 = put_le32(s1, 4, 253) in
  let s3 = put_le32(s2, 8, 369) in
  let s4 = put_le32(s3, 52, 204) in
  let s5 = put1(s4, 64, 0) in
  put1(s5, 256, 102);

fn rec(s:ints, tid:int, want:int) -> ints =
  let got = ints_get(s, 1000, 0) in
  let ok = got == want ? 1 : 0 in
  let p = ints_get(s, 7937, 0) in
  let t = ints_get(s, 7938, 0) in
  let f = ints_get(s, 7939, 0) in
  let ff = ints_get(s, 7940, 0) in
  let s1 = ints_set(s, 7937, p + ok) in
  let s2 = ints_set(s1, 7938, t + 1) in
  let s3 = ints_set(s2, 7939, f + (1 - ok)) in
  ints_set(s3, 7940, (ok == 0 && ff == 0) ? tid : ff);

fn t01(s:ints) -> ints = rec(parse_vgm(build_v150_min(s), 65), 1, 1);
fn t02(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 256), 65), 2, 1);  // 0x100
fn t03(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 257), 65), 3, 1);  // 0x101
fn t04(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 272), 65), 4, 1);  // 0x110
fn t05(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 337), 65), 5, 1);  // 0x151
fn t06(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 352), 65), 6, 1);  // 0x160
fn t07(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 353), 65), 7, 1);  // 0x161
fn t08(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 368), 65), 8, 1);  // 0x170
fn t09(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 369), 65), 9, 1);  // 0x171
fn t10(s:ints) -> ints = rec(parse_vgm(build_v150_gd3(s), 84), 10, 1);
fn t11(s:ints) -> ints = rec(parse_vgm(build_v150_drel(s), 73), 11, 1);
fn t12(s:ints) -> ints = rec(parse_vgm(build_v150_loop(s), 66), 12, 1);
fn t13(s:ints) -> ints = rec(parse_vgm(build_v171_256(s), 257), 13, 1);
fn t14(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 24, 0), 65), 14, 1);  // total_samples=0
fn t15(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 27, 128), 65), 15, 1);    // total_samples bit-31 set safe
fn t16(s:ints) -> ints = rec(parse_vgm(put_le32(put_le32(build_v150_min(s), 8, 256), 52, 999), 65), 16, 1); // ver<0x150 ignores data_rel
fn t17(s:ints) -> ints = rec(parse_vgm(clear_buf(s), 0), 17, 0);
fn t18(s:ints) -> ints = rec(parse_vgm(build_v150_min(s), 63), 18, 0);                    // len=63 < 64
fn t19(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 4, 60), 64), 19, 0);   // len=64 no data byte
fn t20(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 0, 88), 65), 20, 0);       // bad magic[0]
fn t21(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 1, 88), 65), 21, 0);       // bad magic[1]
fn t22(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 2, 88), 65), 22, 0);       // bad magic[2]
fn t23(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 3, 88), 65), 23, 0);       // bad magic[3]
fn t24(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 4, 60), 65), 24, 0);   // eof_rel too small
fn t25(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 4, 62), 65), 25, 0);   // eof_rel too large
fn t26(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 7, 128), 65), 26, 0);      // eof_rel bit-31 set
fn t27(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 255), 65), 27, 0);  // ver 0x0FF invalid
fn t28(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 338), 65), 28, 0);  // ver 0x152 invalid
fn t29(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_min(s), 8, 370), 65), 29, 0);  // ver 0x172 invalid
fn t30(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 11, 128), 65), 30, 0);     // ver bit-31 set
fn t31(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_gd3(s), 20, 64), 84), 31, 0);  // gd3_abs == buf_len (OOB)
fn t32(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_gd3(s), 20, 44), 84), 32, 0);  // gd3_abs == 64 (== data_start)
fn t33(s:ints) -> ints = rec(parse_vgm(put1(build_v150_gd3(s), 23, 128), 84), 33, 0);     // gd3_rel bit-31 set
fn t34(s:ints) -> ints = rec(parse_vgm(put1(build_v150_gd3(s), 79, 0), 84), 34, 0);       // missing 0x66 before GD3
fn t35(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 64, 0), 65), 35, 0);       // missing 0x66 at EOF
fn t36(s:ints) -> ints = rec(parse_vgm(put1(build_v150_min(s), 64, 103), 65), 36, 0);     // wrong opcode 0x67
fn t37(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_loop(s), 28, 38), 66), 37, 0); // loop_abs == buf_len (OOB)
fn t38(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_loop(s), 28, 35), 66), 38, 0); // loop_abs == 63 (< 0x40)
fn t39(s:ints) -> ints = rec(parse_vgm(put1(build_v150_loop(s), 31, 128), 66), 39, 0);    // loop_rel bit-31 set
fn t40(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_drel(s), 52, 11), 73), 40, 0); // data_start == 63 (< 0x40)
fn t41(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_drel(s), 52, 21), 73), 41, 0); // data_start == 73 (== buf_len)
fn t42(s:ints) -> ints = rec(parse_vgm(put1(build_v150_drel(s), 55, 128), 73), 42, 0);    // data_rel bit-31 set
fn t43(s:ints) -> ints = rec(parse_vgm(put_le32(build_v150_gd3(s), 28, 52), 84), 43, 0);  // loop_abs == 80 (== gd3_abs)
fn t44(s:ints) -> ints = rec(parse_vgm(put1(build_v171_256(s), 256, 0), 257), 44, 0);     // v1.71 missing 0x66

fn run_a(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))))))))))))))));

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let sf = run_b(run_a(s0)) in
  let passed = ints_get(sf, 7937, 0) in
  let total  = ints_get(sf, 7938, 0) in
  let failed = ints_get(sf, 7939, 0) in
  let all_ok = (failed == 0 && passed == total && total == 44) ? 1 : 0 in
  let s1 = ints_set(sf, 7936, all_ok) in
  let s2 = ints_set(s1, 7941, 1) in
  let s3 = ints_set(s2, 7942, 1) in
  ints_set(s3, 7943, 1447513393);
