// Pure-GS zero-libc Sega Dreamcast VMU .vms 128-byte header,
// icon descriptor & data-size bounds validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x564D5530 ("VMU0"), pass_count, total_tests, det_sum]
//   512..523   : parser state
//     515: err, 516: icon_count, 517: anim_speed, 518: eyecatch_type,
//     519: eyecatch_size, 520: crc16, 521: data_size, 522: total_expected,
//     523: bad_text
//   1024..1151 : 128-byte .vms header buffer (0x00..0x7F)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_short_desc, 3=bad_long_desc, 4=bad_app_id,
//   5=bad_icon_count, 6=bad_eyecatch_type, 7=data_size_overflow,
//   8=data_size_too_large, 9=nonzero_reserved, 10=payload_oob

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);
fn wr_u32le(s:ints, off:int, lo:int, hi:int) -> ints =
  let s1 = wr_u16le(s, off, lo) in
  wr_u16le(s1, off + 2, hi);

fn rd_u16le(s:ints, off:int) -> int =
  b(s, off) + (b(s, off + 1) * 256);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 128, s, 0);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  let s7 = w(s6, 521, 0) in
  let s8 = w(s7, 522, 0) in
  w(s8, 523, 0);

// Printable ASCII / Shift-JIS lead+halfwidth / NUL check
fn vms_char_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126) || (c >= 129 && c <= 159) ||
   (c >= 161 && c <= 223) || (c >= 224 && c <= 252)) ? 1 : 0;

fn app_char_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn check_short_step(s:ints, i:int, dummy:int) -> ints =
  (vms_char_ok(b(s, i)) == 1) ? s : w(s, 523, 1);

fn check_long_step(s:ints, i:int, dummy:int) -> ints =
  (vms_char_ok(b(s, 16 + i)) == 1) ? s : w(s, 523, 1);

fn check_app_step(s:ints, i:int, dummy:int) -> ints =
  (app_char_ok(b(s, 48 + i)) == 1) ? s : w(s, 523, 1);

fn check_rsv_step(s:ints, i:int, dummy:int) -> ints =
  (b(s, 76 + i) == 0) ? s : w(s, 523, 1);

fn eyecatch_bytes(ec:int) -> int =
  (ec == 0) ? 0 :
  (ec == 1) ? 8064 :
  (ec == 2) ? 4544 :
  (ec == 3) ? 2048 : -1;

fn __save_hdr(s:ints, ic:int, spd:int, ec:int, ec_sz:int, crc:int) -> ints =
  let s1 = w(s, 516, ic) in
  let s2 = w(s1, 517, spd) in
  let s3 = w(s2, 518, ec) in
  let s4 = w(s3, 519, ec_sz) in
  w(s4, 520, crc);

fn __parse_meta(s:ints, buf_len:int) -> ints =
  let ic = rd_u16le(s, 64) in
  let spd = rd_u16le(s, 66) in
  let ec = rd_u16le(s, 68) in
  let crc = rd_u16le(s, 70) in
  (ic < 1 || ic > 3) ? w(s, 515, 5) :
  (ec > 3) ? w(s, 515, 6) :
  let d3 = b(s, 75) in
  (d3 >= 128) ? w(s, 515, 7) :
  let dsz = b(s, 72) + (b(s, 73) * 256) + (b(s, 74) * 65536) + (d3 * 16777216) in
  (dsz > 128000) ? w(s, 515, 8) :
  let ec_sz = eyecatch_bytes(ec) in
  let total = 128 + (ic * 512) + ec_sz + dsz in
  let s1 = __save_hdr(s, ic, spd, ec, ec_sz, crc) in
  let s2 = w(w(s1, 521, dsz), 522, total) in
  (total > buf_len) ? w(s2, 515, 10) : s2;

fn __check_rsv_and_meta(s:ints, buf_len:int) -> ints =
  let s1 = iterate(check_rsv_step, 20, w(s, 523, 0), 0) in
  (r(s1, 523) != 0) ? w(s1, 515, 9) :
  __parse_meta(s1, buf_len);

fn parse_vms(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 128) ? w(s0, 515, 1) :
  let s1 = iterate(check_short_step, 16, w(s0, 523, 0), 0) in
  (r(s1, 523) != 0) ? w(s1, 515, 2) :
  let s2 = iterate(check_long_step, 32, w(s1, 523, 0), 0) in
  (r(s2, 523) != 0) ? w(s2, 515, 3) :
  let s3 = iterate(check_app_step, 16, w(s2, 523, 0), 0) in
  (r(s3, 523) != 0) ? w(s3, 515, 4) :
  __check_rsv_and_meta(s3, buf_len);

fn wr_vms(s:ints, ic:int, ec:int, dsz_lo:int, dsz_hi:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u8(s0, 0, 86) in
  let s2 = wr_u8(s1, 1, 77) in
  let s3 = wr_u8(s2, 2, 85) in
  let s4 = wr_u8(s3, 16, 83) in
  let s5 = wr_u8(s4, 48, 65) in
  let s6 = wr_u16le(s5, 64, ic) in
  let s7 = wr_u16le(s6, 66, 1) in
  let s8 = wr_u16le(s7, 68, ec) in
  let s9 = wr_u16le(s8, 70, 4660) in
  wr_u32le(s9, 72, dsz_lo, dsz_hi);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01..T03: valid icon_count 1, 2, 3 with eyecatch=0
fn t01(s:ints) -> ints =
  let s1 = parse_vms(wr_vms(s, 1, 0, 512, 0), 1152) in
  let ok = (r(s1, 515) == 0 && r(s1, 522) == 1152 && r(s1, 520) == 4660) ? 1 : 0 in
  record_test(s1, 0, ok);
fn t02(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 2, 0, 256, 0), 1408), 1, 0);
fn t03(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 3, 0, 0, 0), 1664), 2, 0);

// T04..T06: valid eyecatch types 1 (8064B), 2 (4544B), 3 (2048B)
fn t04(s:ints) -> ints =
  let s1 = parse_vms(wr_vms(s, 1, 1, 0, 0), 8704) in
  let ok = (r(s1, 515) == 0 && r(s1, 519) == 8064) ? 1 : 0 in
  record_test(s1, 3, ok);
fn t05(s:ints) -> ints =
  let s1 = parse_vms(wr_vms(s, 1, 2, 0, 0), 5184) in
  let ok = (r(s1, 515) == 0 && r(s1, 519) == 4544) ? 1 : 0 in
  record_test(s1, 4, ok);
fn t06(s:ints) -> ints =
  let s1 = parse_vms(wr_vms(s, 1, 3, 0, 0), 2688) in
  let ok = (r(s1, 515) == 0 && r(s1, 519) == 2048) ? 1 : 0 in
  record_test(s1, 5, ok);

// T07: valid max data_size=128000 (0x0001F400 => hi=1, lo=62464)
fn t07(s:ints) -> ints =
  let s1 = parse_vms(wr_vms(s, 1, 0, 62464, 1), 128640) in
  let ok = (r(s1, 515) == 0 && r(s1, 521) == 128000) ? 1 : 0 in
  record_test(s1, 6, ok);

// T08..T09: truncated header (0, 127)
fn t08(s:ints) -> ints = check_err(parse_vms(clear_buf(s), 0), 7, 1);
fn t09(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 0, 0), 127), 8, 1);

// T10..T13: bad short description (ctrl 1, 31, 127, 255)
fn t10(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 0, 1), 640), 9, 2);
fn t11(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 7, 31), 640), 10, 2);
fn t12(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 15, 127), 640), 11, 2);
fn t13(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 15, 255), 640), 12, 2);

// T14..T15: valid Shift-JIS byte in short desc (0x82, 0xA1)
fn t14(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 3, 130), 640), 13, 0);
fn t15(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 4, 161), 640), 14, 0);

// T16..T18: bad long description (ctrl 10, 127, 253)
fn t16(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 16, 10), 640), 15, 3);
fn t17(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 32, 127), 640), 16, 3);
fn t18(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 47, 253), 640), 17, 3);

// T19..T21: bad app ID (ctrl 9, 127, 130 non-ASCII)
fn t19(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 48, 9), 640), 18, 4);
fn t20(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 55, 127), 640), 19, 4);
fn t21(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 63, 130), 640), 20, 4);

// T22..T25: bad icon_count (0, 4, 100, 65535)
fn t22(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 0, 0, 0, 0), 640), 21, 5);
fn t23(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 4, 0, 0, 0), 4096), 22, 5);
fn t24(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 100, 0, 0, 0), 60000), 23, 5);
fn t25(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 65535, 0, 0, 0), 640), 24, 5);

// T26..T28: bad eyecatch_type (4, 10, 65535)
fn t26(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 4, 0, 0), 10000), 25, 6);
fn t27(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 10, 0, 0), 10000), 26, 6);
fn t28(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 65535, 0, 0), 10000), 27, 6);

// T29..T30: data_size bit-31 overflow
fn t29(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 0, 32768), 200000), 28, 7);
fn t30(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 65535, 65535), 200000), 29, 7);

// T31..T32: data_size > 128000 (128001 => lo=62465, hi=1; 196608 => lo=0, hi=3)
fn t31(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 62465, 1), 200000), 30, 8);
fn t32(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 0, 3), 300000), 31, 8);

// T33..T36: non-zero reserved padding bytes (0x4C, 0x50, 0x58, 0x5F)
fn t33(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 76, 1), 640), 32, 9);
fn t34(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 80, 2), 640), 33, 9);
fn t35(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 88, 128), 640), 34, 9);
fn t36(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 95, 255), 640), 35, 9);

// T37..T40: payload OOB (1 icon short by 1B, 3 icons short by 1B, ec=1 short by 1B, data short by 1B)
fn t37(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 0, 0), 639), 36, 10);
fn t38(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 3, 0, 0, 0), 1663), 37, 10);
fn t39(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 1, 0, 0), 8703), 38, 10);
fn t40(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 512, 0), 1151), 39, 10);

// T41..T44: valid Shift-JIS long desc (0xE0), valid max icon+eyecatch combo, valid exact fit, valid trailing slack
fn t41(s:ints) -> ints = check_err(parse_vms(wr_u8(wr_vms(s, 1, 0, 0, 0), 20, 224), 640), 40, 0);
fn t42(s:ints) -> ints =
  let s1 = parse_vms(wr_vms(s, 3, 1, 1024, 0), 10752) in
  let ok = (r(s1, 515) == 0 && r(s1, 522) == 10752) ? 1 : 0 in
  record_test(s1, 41, ok);
fn t43(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 0, 0), 640), 42, 0);
fn t44(s:ints) -> ints = check_err(parse_vms(wr_vms(s, 1, 0, 0, 0), 2048), 43, 0);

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

fn __finalize(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1447908656) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
