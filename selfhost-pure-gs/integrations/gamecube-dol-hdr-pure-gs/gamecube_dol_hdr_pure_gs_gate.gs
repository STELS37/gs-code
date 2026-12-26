// Pure-GS zero-libc Nintendo GameCube/Wii .dol 256-byte executable header
// & 18-section (7 text + 11 data) bounds validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x444F4C30 ("DOL0"), pass_count, total_tests, det_sum]
//   512..520   : parser state
//     515: err, 516: active_sections, 517: text_sections, 518: data_sections,
//     519: bss_size, 520: bad_pad
//   1024..1279 : 256-byte .dol header buffer (0x00..0xFF)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=nonzero_padding, 3=offset_overflow, 4=size_overflow,
//   5=offset_in_hdr, 6=offset_unaligned, 7=section_oob, 8=bad_load_addr,
//   9=bss_size_overflow, 10=bad_bss_addr, 11=bad_entry_point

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

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 256, s, 0);

fn check_pad_step(s:ints, i:int, dummy:int) -> ints =
  (b(s, 228 + i) == 0) ? s : w(s, 520, 1);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  w(s5, 520, 0);

// Byte-level MEM1 (0x80000000..0x817FFFFF) / MEM2 (0x90000000..0x93FFFFFF)
// checks avoid bit-31 signed i32 shifts.
fn is_mem1(b0:int, b1:int) -> int =
  (b0 == 128 || (b0 == 129 && b1 <= 127)) ? 1 : 0;

fn is_mem2(b0:int) -> int =
  (b0 >= 144 && b0 <= 147) ? 1 : 0;

fn is_valid_addr(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  (is_mem1(b0, b1) == 1 || is_mem2(b0) == 1) ? 1 : 0;

fn __record_sec(s:ints, i:int) -> ints =
  let s1 = add_at(s, 516, 1) in
  (i < 7) ? add_at(s1, 517, 1) : add_at(s1, 518, 1);

fn walk_sec_step(s:ints, i:int, buf_len:int) -> ints =
  let err = r(s, 515) in
  (err != 0) ? s :
  let op = i * 4 in
  let ap = 72 + (i * 4) in
  let sp = 144 + (i * 4) in
  let s0 = b(s, sp) in
  (s0 >= 128) ? w(s, 515, 4) :
  let sz = (s0 * 16777216) + (b(s, sp + 1) * 65536) + (b(s, sp + 2) * 256) + b(s, sp + 3) in
  (sz == 0) ? s :
  let o0 = b(s, op) in
  (o0 >= 128) ? w(s, 515, 3) :
  let off = (o0 * 16777216) + (b(s, op + 1) * 65536) + (b(s, op + 2) * 256) + b(s, op + 3) in
  (off < 256) ? w(s, 515, 5) :
  ((off & 31) != 0) ? w(s, 515, 6) :
  (off > buf_len || sz > buf_len - off) ? w(s, 515, 7) :
  (is_valid_addr(s, ap) == 0) ? w(s, 515, 8) :
  __record_sec(s, i);

fn __check_bss_entry(s:ints) -> ints =
  let bs0 = b(s, 220) in
  (bs0 >= 128) ? w(s, 515, 9) :
  let bss_sz = (bs0 * 16777216) + (b(s, 221) * 65536) + (b(s, 222) * 256) + b(s, 223) in
  (bss_sz > 0 && is_valid_addr(s, 216) == 0) ? w(s, 515, 10) :
  (is_valid_addr(s, 224) == 0 || (b(s, 227) & 3) != 0) ? w(s, 515, 11) :
  w(s, 519, bss_sz);

fn parse_dol(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 256) ? w(s0, 515, 1) :
  let s1 = iterate(check_pad_step, 28, s0, 0) in
  (r(s1, 520) != 0) ? w(s1, 515, 2) :
  let s2 = __check_bss_entry(s1) in
  (r(s2, 515) != 0) ? s2 :
  iterate(walk_sec_step, 18, s2, buf_len);

fn wr_base_dol(s:ints) -> ints =
  let s0 = clear_buf(s) in
  // Default valid entry point: 0x80003100 (MEM1, 4-byte aligned)
  wr_u32be(s0, 224, 32768, 12544);

fn wr_sec(s:ints, i:int, off_hi:int, off_lo:int, addr_hi:int, addr_lo:int) -> ints =
  let s1 = wr_u32be(s, i * 4, off_hi, off_lo) in
  wr_u32be(s1, 72 + (i * 4), addr_hi, addr_lo);

fn wr_sec_sz(s:ints, i:int, sz_hi:int, sz_lo:int) -> ints =
  wr_u32be(s, 144 + (i * 4), sz_hi, sz_lo);

fn mk_1text(s:ints, off:int, sz:int, addr_hi:int) -> ints =
  wr_sec_sz(wr_sec(wr_base_dol(s), 0, 0, off, addr_hi, 12288), 0, 0, sz);

fn wr_all18_step(s:ints, i:int, dummy:int) -> ints =
  let off = 256 + (i * 64) in
  wr_sec_sz(wr_sec(s, i, 0, off, 32768, 12288 + (i * 64)), i, 0, 64);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01: valid empty sections with MEM1 entry point
fn t01(s:ints) -> ints = check_err(parse_dol(wr_base_dol(s), 256), 0, 0);

// T02: valid 1 text section in MEM1 (0x80003000)
fn t02(s:ints) -> ints =
  let s1 = parse_dol(mk_1text(s, 256, 512, 32768), 768) in
  let ok = (r(s1, 515) == 0 && r(s1, 516) == 1 && r(s1, 517) == 1 && r(s1, 518) == 0) ? 1 : 0 in
  record_test(s1, 1, ok);

// T03: valid 1 text section in MEM1 high (0x817F3000)
fn t03(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 33151), 288), 2, 0);

// T04: valid 1 text section in MEM2 low (0x90003000)
fn t04(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 36864), 288), 3, 0);

// T05: valid 1 text section in MEM2 high (0x93FF3000)
fn t05(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 37887), 288), 4, 0);

// T06: valid all 18 sections (7 text + 11 data)
fn t06(s:ints) -> ints =
  let s1 = iterate(wr_all18_step, 18, wr_base_dol(s), 0) in
  let s2 = parse_dol(s1, 256 + (18 * 64)) in
  let ok = (r(s2, 515) == 0 && r(s2, 516) == 18 && r(s2, 517) == 7 && r(s2, 518) == 11) ? 1 : 0 in
  record_test(s2, 5, ok);

// T07: valid data section 0 (index 7)
fn t07(s:ints) -> ints =
  let s1 = wr_sec_sz(wr_sec(wr_base_dol(s), 7, 0, 256, 32768, 16384), 7, 0, 128) in
  let s2 = parse_dol(s1, 384) in
  let ok = (r(s2, 515) == 0 && r(s2, 517) == 0 && r(s2, 518) == 1) ? 1 : 0 in
  record_test(s2, 6, ok);

// T08: valid BSS in MEM1
fn t08(s:ints) -> ints =
  let s1 = wr_u32be(wr_u32be(wr_base_dol(s), 216, 32768, 32768), 220, 0, 4096) in
  let s2 = parse_dol(s1, 256) in
  let ok = (r(s2, 515) == 0 && r(s2, 519) == 4096) ? 1 : 0 in
  record_test(s2, 7, ok);

// T09: valid MEM2 entry point (0x90003100)
fn t09(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 224, 36864, 12544), 256), 8, 0);

// T10..T11: truncated header (0, 255)
fn t10(s:ints) -> ints = check_err(parse_dol(clear_buf(s), 0), 9, 1);
fn t11(s:ints) -> ints = check_err(parse_dol(wr_base_dol(s), 255), 10, 1);

// T12..T14: non-zero padding (0xE4, 0xF0, 0xFF)
fn t12(s:ints) -> ints = check_err(parse_dol(wr_u8(wr_base_dol(s), 228, 1), 256), 11, 2);
fn t13(s:ints) -> ints = check_err(parse_dol(wr_u8(wr_base_dol(s), 240, 16), 256), 12, 2);
fn t14(s:ints) -> ints = check_err(parse_dol(wr_u8(wr_base_dol(s), 255, 255), 256), 13, 2);

// T15..T16: section offset bit-31 overflow
fn t15(s:ints) -> ints =
  let s1 = wr_sec_sz(wr_sec(wr_base_dol(s), 0, 32768, 0, 32768, 12288), 0, 0, 32) in
  check_err(parse_dol(s1, 1024), 14, 3);
fn t16(s:ints) -> ints =
  let s1 = wr_sec_sz(wr_sec(wr_base_dol(s), 17, 65535, 65535, 32768, 12288), 17, 0, 32) in
  check_err(parse_dol(s1, 1024), 15, 3);

// T17..T18: section size bit-31 overflow
fn t17(s:ints) -> ints =
  let s1 = wr_sec_sz(wr_sec(wr_base_dol(s), 0, 0, 256, 32768, 12288), 0, 32768, 0) in
  check_err(parse_dol(s1, 1024), 16, 4);
fn t18(s:ints) -> ints =
  let s1 = wr_sec_sz(wr_sec(wr_base_dol(s), 7, 0, 256, 32768, 12288), 7, 65535, 0) in
  check_err(parse_dol(s1, 1024), 17, 4);

// T19..T21: section offset < 0x100 (0, 32, 224)
fn t19(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 0, 32, 32768), 1024), 18, 5);
fn t20(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 32, 32, 32768), 1024), 19, 5);
fn t21(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 224, 32, 32768), 1024), 20, 5);

// T22..T25: unaligned section offset (257, 260, 272, 287)
fn t22(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 257, 32, 32768), 1024), 21, 6);
fn t23(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 260, 32, 32768), 1024), 22, 6);
fn t24(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 272, 32, 32768), 1024), 23, 6);
fn t25(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 287, 32, 32768), 1024), 24, 6);

// T26..T28: section OOB (off == buf_len, short by 1B, data section OOB)
fn t26(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 32768), 256), 25, 7);
fn t27(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 512, 32768), 767), 26, 7);
fn t28(s:ints) -> ints =
  let s1 = wr_sec_sz(wr_sec(wr_base_dol(s), 17, 0, 512, 32768, 16384), 17, 0, 512) in
  check_err(parse_dol(s1, 1023), 27, 7);

// T29..T33: bad load_addr (0x00000000, 0x7FFFFFFF, 0x81800000, 0x8FFFFFFF, 0x94000000)
fn t29(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 0), 512), 28, 8);
fn t30(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 32767), 512), 29, 8);
fn t31(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 33152), 512), 30, 8);
fn t32(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 36863), 512), 31, 8);
fn t33(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 256, 32, 37888), 512), 32, 8);

// T34..T35: bss_size bit-31 overflow
fn t34(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 220, 32768, 0), 256), 33, 9);
fn t35(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 220, 65535, 65535), 256), 34, 9);

// T36..T38: bad bss_addr with bss_size > 0
fn t36(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 220, 0, 16), 256), 35, 10);
fn t37(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_u32be(wr_base_dol(s), 216, 33152, 0), 220, 0, 16), 256), 36, 10);
fn t38(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_u32be(wr_base_dol(s), 216, 37888, 0), 220, 0, 16), 256), 37, 10);

// T39..T42: bad entry_point (0, unaligned +1, unaligned +2, out of MEM1/MEM2)
fn t39(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 224, 0, 0), 256), 38, 11);
fn t40(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 224, 32768, 12545), 256), 39, 11);
fn t41(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 224, 32768, 12546), 256), 40, 11);
fn t42(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 224, 49152, 0), 256), 41, 11);

// T43..T44: valid bss_size==0 with bss_addr==0, valid exact 32B aligned section with slack
fn t43(s:ints) -> ints = check_err(parse_dol(wr_u32be(wr_base_dol(s), 216, 0, 0), 256), 42, 0);
fn t44(s:ints) -> ints = check_err(parse_dol(mk_1text(s, 288, 1, 32768), 4096), 43, 0);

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
  let s1 = w(s, 0, 1146047536) in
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
