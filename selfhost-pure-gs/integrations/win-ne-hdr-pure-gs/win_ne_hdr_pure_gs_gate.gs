// Pure-GS zero-libc Windows 16-bit New Executable ("NE") 64-byte header & segment table bounds validator
// Header offsets (0x00..0x3F):
//   0x00..0x01: magic "NE" (0x4E 0x45)
//   0x02      : linker_ver (u8)
//   0x03      : linker_rev (u8)
//   0x04..0x05: LE16 entry_table_off
//   0x06..0x07: LE16 entry_table_len
//   0x1C..0x1D: LE16 num_segments (0..64)
//   0x22..0x23: LE16 seg_table_off (>= 64)
//   0x32..0x33: LE16 align_shift (0..15, default 9)
//   0x36      : target_os (1=OS/2, 2=Windows, 3=EuroDOS, 4=Win386, 5=Boss)
// Memory map (geo 8192):
//   0..3       : [magic=0x4E453136 ("NE16"), pass_count, total_tests=44, det_sum]
//   512..521   : parser state [ok, err, entry_off, entry_len, num_seg, seg_off, align_shift, target_os, linker_ver, linker_rev]
//   1024..1663 : input buffer (up to 640 bytes)
//   4000..4043 : self-test results (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_magic, 3=bad_target_os, 4=bad_align_shift,
//   5=bad_num_segments, 6=bad_seg_table, 7=bad_entry_table

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn le16(s:ints, off:int) -> int = b(s, off) + (b(s, off + 1) * 256);

fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn wr_base_ne(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s, 0) in
  let s2 = wr_u8(s1, 0, 78) in        // 'N'
  let s3 = wr_u8(s2, 1, 69) in        // 'E'
  let s4 = wr_u8(s3, 2, 5) in         // linker_ver
  let s5 = wr_u8(s4, 3, 10) in        // linker_rev
  let s6 = wr_u16le(s5, 4, 64) in     // entry_table_off
  let s7 = wr_u16le(s6, 6, 16) in     // entry_table_len
  let s8 = wr_u16le(s7, 28, 2) in     // num_segments (0x1C)
  let s9 = wr_u16le(s8, 34, 64) in    // seg_table_off (0x22)
  let s10 = wr_u16le(s9, 50, 9) in    // align_shift (0x32)
  wr_u8(s10, 54, 2);                  // target_os (0x36 = Windows)

fn validate_ne(s:ints, buf_len:int) -> ints =
  let b0 = b(s, 0) in
  let b1 = b(s, 1) in
  let magic_ok = (b0 == 78 && b1 == 69) ? 1 : 0 in
  let lver = b(s, 2) in
  let lrev = b(s, 3) in
  let entry_off = le16(s, 4) in
  let entry_len = le16(s, 6) in
  let num_seg = le16(s, 28) in
  let seg_off = le16(s, 34) in
  let align_sh = le16(s, 50) in
  let tos = b(s, 54) in
  let seg_end = seg_off + (num_seg * 8) in
  let entry_end = entry_off + entry_len in
  let err =
    (buf_len < 64) ? 1 :
    (magic_ok == 0) ? 2 :
    (tos < 1 || tos > 5) ? 3 :
    (align_sh > 15) ? 4 :
    (num_seg > 64) ? 5 :
    (seg_off < 64 || seg_end > buf_len) ? 6 :
    (entry_end > buf_len || (entry_len > 0 && entry_off < 64)) ? 7 : 0 in
  let ok = (err == 0) ? 1 : 0 in
  let s1 = w(s, 512, ok) in
  let s2 = w(s1, 513, err) in
  let s3 = w(s2, 514, entry_off) in
  let s4 = w(s3, 515, entry_len) in
  let s5 = w(s4, 516, num_seg) in
  let s6 = w(s5, 517, seg_off) in
  let s7 = w(s6, 518, align_sh) in
  let s8 = w(s7, 519, tos) in
  let s9 = w(s8, 520, lver) in
  w(s9, 521, lrev);

fn check_err(s:ints, tid:int, expect_err:int) -> ints =
  let got_err = r(s, 513) in
  let got_ok = r(s, 512) in
  let expect_ok = (expect_err == 0) ? 1 : 0 in
  let pass = (got_ok == expect_ok && got_err == expect_err) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, pass) in
  let s2 = add_at(s1, 1, pass) in
  add_at(s2, 7031, pass * (tid + 1));

// T01..T14: valid NE headers (err=0)
fn t01(s:ints) -> ints = check_err(validate_ne(wr_base_ne(s), 128), 0, 0);
fn t02(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 1), 128), 1, 0);
fn t03(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 3), 128), 2, 0);
fn t04(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 4), 128), 3, 0);
fn t05(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 5), 128), 4, 0);
fn t06(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 50, 0), 128), 5, 0);
fn t07(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 50, 15), 128), 6, 0);
fn t08(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 0), 128), 7, 0);
fn t09(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 1), 128), 8, 0);
fn t10(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 4), 128), 9, 0);
fn t11(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 64), 576), 10, 0);
fn t12(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 4, 0), 6, 0), 128), 11, 0);
fn t13(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 4, 64), 6, 64), 128), 12, 0);
fn t14(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 28, 0), 6, 0), 64), 13, 0);

// T15..T19: truncated header (err=1)
fn t15(s:ints) -> ints = check_err(validate_ne(wr_base_ne(s), 0), 14, 1);
fn t16(s:ints) -> ints = check_err(validate_ne(wr_base_ne(s), 1), 15, 1);
fn t17(s:ints) -> ints = check_err(validate_ne(wr_base_ne(s), 2), 16, 1);
fn t18(s:ints) -> ints = check_err(validate_ne(wr_base_ne(s), 32), 17, 1);
fn t19(s:ints) -> ints = check_err(validate_ne(wr_base_ne(s), 63), 18, 1);

// T20..T24: bad magic (err=2)
fn t20(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_u8(wr_base_ne(s), 0, 77), 1, 90), 128), 19, 2);
fn t21(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_u8(wr_base_ne(s), 0, 80), 1, 69), 128), 20, 2);
fn t22(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_u8(wr_base_ne(s), 0, 76), 1, 69), 128), 21, 2);
fn t23(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_u8(wr_base_ne(s), 0, 69), 1, 78), 128), 22, 2);
fn t24(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_u8(wr_base_ne(s), 0, 0), 1, 0), 128), 23, 2);

// T25..T29: bad target_os (err=3)
fn t25(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 0), 128), 24, 3);
fn t26(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 6), 128), 25, 3);
fn t27(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 7), 128), 26, 3);
fn t28(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 128), 128), 27, 3);
fn t29(s:ints) -> ints = check_err(validate_ne(wr_u8(wr_base_ne(s), 54, 255), 128), 28, 3);

// T30..T33: bad align_shift (err=4)
fn t30(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 50, 16), 128), 29, 4);
fn t31(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 50, 17), 128), 30, 4);
fn t32(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 50, 32), 128), 31, 4);
fn t33(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 50, 65535), 128), 32, 4);

// T34..T36: bad num_segments (err=5)
fn t34(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 65), 128), 33, 5);
fn t35(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 100), 128), 34, 5);
fn t36(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 65535), 128), 35, 5);

// T37..T40: bad seg_table bounds (err=6)
fn t37(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 34, 0), 128), 36, 6);
fn t38(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 34, 63), 128), 37, 6);
fn t39(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_base_ne(s), 28, 1), 71), 38, 6);
fn t40(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 28, 4), 34, 100), 128), 39, 6);

// T41..T44: bad entry_table bounds (err=7)
fn t41(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 4, 63), 6, 1), 128), 40, 7);
fn t42(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 4, 64), 6, 65), 128), 41, 7);
fn t43(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 4, 128), 6, 1), 128), 42, 7);
fn t44(s:ints) -> ints = check_err(validate_ne(wr_u16le(wr_u16le(wr_base_ne(s), 4, 65535), 6, 1), 128), 43, 7);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn finalize_hdr(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1313157430) in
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
