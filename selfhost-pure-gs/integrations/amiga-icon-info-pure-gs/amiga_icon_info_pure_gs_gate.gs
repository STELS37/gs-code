// Pure-GS zero-libc AmigaOS Workbench .info 78-byte DiskObject
// (magic 0xE310) header & Gadget bounds validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x494E464F ("INFO"), pass_count, total_tests, det_sum]
//   512..521   : parser state
//     515: err, 516: width, 517: height, 518: do_type, 519: stack_size,
//     520: has_default_tool, 521: has_tool_types
//   1024..1101 : 78-byte DiskObject header buffer (0x00..0x4D)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_magic, 3=bad_version, 4=bad_width,
//   5=bad_height, 6=bad_do_type, 7=stack_size_overflow, 8=bad_stack_size

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16be(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 8) & 255) in
  wr_u8(s1, off + 1, v & 255);
fn wr_u32be(s:ints, off:int, hi:int, lo:int) -> ints =
  let s1 = wr_u16be(s, off, hi) in
  wr_u16be(s1, off + 2, lo);

fn rd_u16be(s:ints, off:int) -> int =
  (b(s, off) * 256) + b(s, off + 1);

fn nonzero_u32(s:ints, off:int) -> int =
  (b(s, off) != 0 || b(s, off + 1) != 0 || b(s, off + 2) != 0 || b(s, off + 3) != 0) ? 1 : 0;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 78, s, 0);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  w(s6, 521, 0);

fn __save_geom(s:ints, wd:int, ht:int, dtype:int) -> ints =
  let s1 = w(s, 516, wd) in
  let s2 = w(s1, 517, ht) in
  w(s2, 518, dtype);

fn __save_flags(s:ints, stack:int, has_dt:int, has_tt:int) -> ints =
  let s1 = w(s, 519, stack) in
  let s2 = w(s1, 520, has_dt) in
  w(s2, 521, has_tt);

fn __parse_body(s:ints) -> ints =
  let magic = rd_u16be(s, 0) in
  let ver = rd_u16be(s, 2) in
  let wd = rd_u16be(s, 12) in
  let ht = rd_u16be(s, 14) in
  let dtype = b(s, 48) in
  (magic != 58128) ? w(s, 515, 2) :
  (ver != 1) ? w(s, 515, 3) :
  (wd < 1 || wd > 1024) ? w(s, 515, 4) :
  (ht < 1 || ht > 1024) ? w(s, 515, 5) :
  (dtype < 1 || dtype > 8) ? w(s, 515, 6) :
  let st0 = b(s, 74) in
  (st0 >= 128) ? w(s, 515, 7) :
  let stack = (st0 * 16777216) + (b(s, 75) * 65536) + (b(s, 76) * 256) + b(s, 77) in
  (stack != 0 && (stack < 1024 || stack > 16777216)) ? w(s, 515, 8) :
  let s1 = __save_geom(s, wd, ht, dtype) in
  __save_flags(s1, stack, nonzero_u32(s1, 50), nonzero_u32(s1, 54));

fn parse_info(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 78) ? w(s0, 515, 1) :
  __parse_body(s0);

fn wr_info(s:ints, wd:int, ht:int, dtype:int, st_hi:int, st_lo:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u16be(s0, 0, 58128) in
  let s2 = wr_u16be(s1, 2, 1) in
  let s3 = wr_u16be(s2, 12, wd) in
  let s4 = wr_u16be(s3, 14, ht) in
  let s5 = wr_u8(s4, 48, dtype) in
  wr_u32be(s5, 74, st_hi, st_lo);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01..T08: valid do_type 1..8 (WBDISK..WBAPPICON)
fn t01(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 1, 0, 4096), 78), 0, 0);
fn t02(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 2, 0, 4096), 78), 1, 0);
fn t03(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 3, 0, 4096), 78), 2, 0);
fn t04(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 4, 0, 4096), 78), 3, 0);
fn t05(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 5, 0, 4096), 78), 4, 0);
fn t06(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 6, 0, 4096), 78), 5, 0);
fn t07(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 7, 0, 4096), 78), 6, 0);
fn t08(s:ints) -> ints = check_err(parse_info(wr_info(s, 48, 32, 8, 0, 4096), 78), 7, 0);

// T09..T11: valid stack sizes (0, 1024, 16777216 = 0x01000000)
fn t09(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 0, 0), 78), 8, 0);
fn t10(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 0, 1024), 78), 9, 0);
fn t11(s:ints) -> ints =
  let s1 = parse_info(wr_info(s, 32, 32, 3, 256, 0), 78) in
  let ok = (r(s1, 515) == 0 && r(s1, 519) == 16777216) ? 1 : 0 in
  record_test(s1, 10, ok);

// T12..T13: valid gadget width/height boundaries (1x1, 1024x1024)
fn t12(s:ints) -> ints = check_err(parse_info(wr_info(s, 1, 1, 1, 0, 0), 78), 11, 0);
fn t13(s:ints) -> ints = check_err(parse_info(wr_info(s, 1024, 1024, 1, 0, 0), 78), 12, 0);

// T14..T15: valid default_tool & tool_types pointer flags
fn t14(s:ints) -> ints =
  let s1 = wr_u32be(wr_info(s, 32, 32, 4, 0, 4096), 50, 0, 1) in
  let s2 = parse_info(s1, 78) in
  let ok = (r(s2, 515) == 0 && r(s2, 520) == 1 && r(s2, 521) == 0) ? 1 : 0 in
  record_test(s2, 13, ok);
fn t15(s:ints) -> ints =
  let s1 = wr_u32be(wr_u32be(wr_info(s, 32, 32, 4, 0, 4096), 50, 1, 0), 54, 0, 1) in
  let s2 = parse_info(s1, 78) in
  let ok = (r(s2, 515) == 0 && r(s2, 520) == 1 && r(s2, 521) == 1) ? 1 : 0 in
  record_test(s2, 14, ok);

// T16..T17: truncated header (0, 77)
fn t16(s:ints) -> ints = check_err(parse_info(clear_buf(s), 0), 15, 1);
fn t17(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 1, 0, 0), 77), 16, 1);

// T18..T21: bad magic (0x0000, 0xE311, 0x10E3 byte-swapped, 0xFFFF)
fn t18(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 0, 0), 78), 17, 2);
fn t19(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 0, 58129), 78), 18, 2);
fn t20(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 0, 4323), 78), 19, 2);
fn t21(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 0, 65535), 78), 20, 2);

// T22..T25: bad version (0, 2, 256, 65535)
fn t22(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 2, 0), 78), 21, 3);
fn t23(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 2, 2), 78), 22, 3);
fn t24(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 2, 256), 78), 23, 3);
fn t25(s:ints) -> ints = check_err(parse_info(wr_u16be(wr_info(s, 32, 32, 1, 0, 0), 2, 65535), 78), 24, 3);

// T26..T28: bad gadget width (0, 1025, 65535)
fn t26(s:ints) -> ints = check_err(parse_info(wr_info(s, 0, 32, 1, 0, 0), 78), 25, 4);
fn t27(s:ints) -> ints = check_err(parse_info(wr_info(s, 1025, 32, 1, 0, 0), 78), 26, 4);
fn t28(s:ints) -> ints = check_err(parse_info(wr_info(s, 65535, 32, 1, 0, 0), 78), 27, 4);

// T29..T31: bad gadget height (0, 1025, 65535)
fn t29(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 0, 1, 0, 0), 78), 28, 5);
fn t30(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 1025, 1, 0, 0), 78), 29, 5);
fn t31(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 65535, 1, 0, 0), 78), 30, 5);

// T32..T35: bad do_type (0, 9, 16, 255)
fn t32(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 0, 0, 0), 78), 31, 6);
fn t33(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 9, 0, 0), 78), 32, 6);
fn t34(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 16, 0, 0), 78), 33, 6);
fn t35(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 255, 0, 0), 78), 34, 6);

// T36..T37: stack_size bit-31 overflow
fn t36(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 32768, 0), 78), 35, 7);
fn t37(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 65535, 65535), 78), 36, 7);

// T38..T41: bad stack_size (1, 1023, 0x01000001, 0x02000000)
fn t38(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 0, 1), 78), 37, 8);
fn t39(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 0, 1023), 78), 38, 8);
fn t40(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 256, 1), 78), 39, 8);
fn t41(s:ints) -> ints = check_err(parse_info(wr_info(s, 32, 32, 3, 512, 0), 78), 40, 8);

// T42..T44: valid trailing bytes beyond 78, valid zero flags, valid standard Workbench icon
fn t42(s:ints) -> ints = check_err(parse_info(wr_info(s, 64, 48, 2, 0, 8192), 2048), 41, 0);
fn t43(s:ints) -> ints =
  let s1 = parse_info(wr_info(s, 64, 48, 2, 0, 8192), 78) in
  let ok = (r(s1, 515) == 0 && r(s1, 520) == 0 && r(s1, 521) == 0) ? 1 : 0 in
  record_test(s1, 42, ok);
fn t44(s:ints) -> ints =
  let s1 = parse_info(wr_info(s, 80, 40, 3, 0, 16384), 1024) in
  let ok = (r(s1, 515) == 0 && r(s1, 516) == 80 && r(s1, 517) == 40 && r(s1, 519) == 16384) ? 1 : 0 in
  record_test(s1, 43, ok);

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
  let s1 = w(s, 0, 1229866575) in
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
