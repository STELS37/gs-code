// Pure-GS zero-libc SNES Pro Fighter / Super Magicom .fig 512-byte
// copier header & SRAM/HiROM mode validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x46494730 ("FIG0"), pass_count, total_tests, det_sum]
//   512..520   : parser state
//     515: err, 516: rom_size_8k, 517: multi_flag, 518: hirom_flag,
//     519: dsp_sram_mode, 520: bad_pad
//   1024..1535 : 512-byte .fig copier header buffer (0x00..0x1FF)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_rom_size, 3=bad_multi_flag,
//   4=bad_hirom_flag, 5=bad_dsp_sram_mode, 6=nonzero_padding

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
fn wr_u16be(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 8) & 255) in
  wr_u8(s1, off + 1, v & 255);

fn rd_u16le(s:ints, off:int) -> int =
  b(s, off) + (b(s, off + 1) * 256);
fn rd_u16be(s:ints, off:int) -> int =
  (b(s, off) * 256) + b(s, off + 1);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 512, s, 0);

fn check_pad_step(s:ints, i:int, dummy:int) -> ints =
  (b(s, 6 + i) == 0) ? s : w(s, 520, 1);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  w(s5, 520, 0);

// Allowlist: {0x0000, 0x7783, 0xDD02, 0xF783, 0xFD82, 0x4783, 0x1102}
fn mode_ok(m:int) -> int =
  (m == 0 || m == 30595 || m == 56578 || m == 63363 ||
   m == 64898 || m == 18307 || m == 4354) ? 1 : 0;

fn __save_hdr(s:ints, sz:int, mf:int, hf:int, mode:int) -> ints =
  let s1 = w(s, 516, sz) in
  let s2 = w(s1, 517, mf) in
  let s3 = w(s2, 518, hf) in
  w(s3, 519, mode);

fn __parse_body(s:ints) -> ints =
  let sz = rd_u16le(s, 0) in
  let mf = b(s, 2) in
  let hf = b(s, 3) in
  let mode = rd_u16be(s, 4) in
  (sz < 1 || sz > 1024) ? w(s, 515, 2) :
  (mf != 0 && mf != 64) ? w(s, 515, 3) :
  (hf != 0 && hf != 128) ? w(s, 515, 4) :
  (mode_ok(mode) == 0) ? w(s, 515, 5) :
  let s1 = iterate(check_pad_step, 506, s, 0) in
  (r(s1, 520) != 0) ? w(s1, 515, 6) :
  __save_hdr(s1, sz, mf, hf, mode);

fn parse_fig(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 512) ? w(s0, 515, 1) :
  __parse_body(s0);

fn wr_fig(s:ints, sz:int, mf:int, hf:int, mode:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u16le(s0, 0, sz) in
  let s2 = wr_u8(s1, 2, mf) in
  let s3 = wr_u8(s2, 3, hf) in
  wr_u16be(s3, 4, mode);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01..T07: all 7 valid dsp_sram_mode allowlist entries
fn t01(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 0), 512), 0, 0);
fn t02(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 30595), 512), 1, 0);
fn t03(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 56578), 512), 2, 0);
fn t04(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 63363), 512), 3, 0);
fn t05(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 64898), 512), 4, 0);
fn t06(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 18307), 512), 5, 0);
fn t07(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 4354), 512), 6, 0);

// T08..T10: valid flags (multi=0x40, hirom=0x80, both)
fn t08(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 128, 64, 0, 0), 512), 7, 0);
fn t09(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 128, 0, 128, 0), 512), 8, 0);
fn t10(s:ints) -> ints =
  let s1 = parse_fig(wr_fig(s, 256, 64, 128, 63363), 512) in
  let ok = (r(s1, 515) == 0 && r(s1, 517) == 64 && r(s1, 518) == 128 && r(s1, 519) == 63363) ? 1 : 0 in
  record_test(s1, 9, ok);

// T11..T12: valid rom_size_8k boundaries (1, 1024)
fn t11(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 1, 0, 0, 0), 512), 10, 0);
fn t12(s:ints) -> ints =
  let s1 = parse_fig(wr_fig(s, 1024, 0, 0, 0), 512) in
  let ok = (r(s1, 515) == 0 && r(s1, 516) == 1024) ? 1 : 0 in
  record_test(s1, 11, ok);

// T13..T15: truncated header (0, 6, 511)
fn t13(s:ints) -> ints = check_err(parse_fig(clear_buf(s), 0), 12, 1);
fn t14(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 0), 6), 13, 1);
fn t15(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 0), 511), 14, 1);

// T16..T19: bad rom_size_8k (0, 1025, 2048, 65535)
fn t16(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 0, 0, 0, 0), 512), 15, 2);
fn t17(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 1025, 0, 0, 0), 512), 16, 2);
fn t18(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 2048, 0, 0, 0), 512), 17, 2);
fn t19(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 65535, 0, 0, 0), 512), 18, 2);

// T20..T24: bad multi_flag (1, 0x3F, 0x41, 0x80, 0xFF)
fn t20(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 1, 0, 0), 512), 19, 3);
fn t21(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 63, 0, 0), 512), 20, 3);
fn t22(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 65, 0, 0), 512), 21, 3);
fn t23(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 128, 0, 0), 512), 22, 3);
fn t24(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 255, 0, 0), 512), 23, 3);

// T25..T29: bad hirom_flag (1, 0x40, 0x7F, 0x81, 0xFF)
fn t25(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 1, 0), 512), 24, 4);
fn t26(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 64, 0), 512), 25, 4);
fn t27(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 127, 0), 512), 26, 4);
fn t28(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 129, 0), 512), 27, 4);
fn t29(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 255, 0), 512), 28, 4);

// T30..T36: invalid dsp_sram_mode (0x0001, 0x7782, 0x7784, 0x8377 swapped, 0xDD03, 0xF782, 0xFFFF)
fn t30(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 1), 512), 29, 5);
fn t31(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 30594), 512), 30, 5);
fn t32(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 30596), 512), 31, 5);
fn t33(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 33655), 512), 32, 5);
fn t34(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 56579), 512), 33, 5);
fn t35(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 63362), 512), 34, 5);
fn t36(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 65535), 512), 35, 5);

// T37..T41: non-zero padding at offsets 6, 7, 128, 256, 511
fn t37(s:ints) -> ints = check_err(parse_fig(wr_u8(wr_fig(s, 64, 0, 0, 0), 6, 1), 512), 36, 6);
fn t38(s:ints) -> ints = check_err(parse_fig(wr_u8(wr_fig(s, 64, 0, 0, 0), 7, 170), 512), 37, 6);
fn t39(s:ints) -> ints = check_err(parse_fig(wr_u8(wr_fig(s, 64, 0, 0, 0), 128, 1), 512), 38, 6);
fn t40(s:ints) -> ints = check_err(parse_fig(wr_u8(wr_fig(s, 64, 0, 0, 0), 256, 128), 512), 39, 6);
fn t41(s:ints) -> ints = check_err(parse_fig(wr_u8(wr_fig(s, 64, 0, 0, 0), 511, 255), 512), 40, 6);

// T42..T44: valid ROM payload length beyond 512, valid LoROM 4Mbit, valid HiROM 16Mbit
fn t42(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 30595), 524800), 41, 0);
fn t43(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 64, 0, 0, 18307), 512), 42, 0);
fn t44(s:ints) -> ints = check_err(parse_fig(wr_fig(s, 256, 0, 128, 4354), 512), 43, 0);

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
  let s1 = w(s, 0, 1179207472) in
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
