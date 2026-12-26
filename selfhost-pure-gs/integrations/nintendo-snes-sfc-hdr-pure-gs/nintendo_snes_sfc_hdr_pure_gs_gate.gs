// Pure-GS zero-libc SNES LoROM/HiROM/ExHiROM internal 64-byte ROM header validator
// Header offsets (mapped 0x00..0x3F):
//   0x00..0x14 (21 B): title (printable ASCII 0x20..0x7E)
//   0x15       (1 B):  map_mode in {0x20,0x21,0x22,0x23,0x25,0x30,0x31,0x32,0x35}
//   0x16       (1 B):  cart_type (0x00..0xFF)
//   0x17       (1 B):  rom_size_code in 0x07..0x0D
//   0x18       (1 B):  sram_size_code in 0x00..0x08
//   0x19       (1 B):  country_code in 0x00..0x14
//   0x1A       (1 B):  dev_id (0x00..0xFF)
//   0x1B       (1 B):  version (0x00..0xFF)
//   0x1C..0x1D (2 B):  checksum_complement LE16
//   0x1E..0x1F (2 B):  checksum LE16, must satisfy (checksum ^ complement) == 0xFFFF
//   0x20..0x3F (32 B): interrupt vectors (must be present -> total len == 64)
// Memory map (geo 8192):
//   0..3       : [magic=0x534E4553 ("SNES"), pass_count, total_tests, det_sum]
//   512..522   : parser state [ok, err, map_mode, cart_type, rom_sz, sram_sz, country, dev_id, version, csum16, title_bad]
//   1024..1087 : 64-byte header buffer
//   4000..4043 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=bad_len, 2=bad_title, 3=bad_map_mode, 4=bad_rom_size, 5=bad_sram_size, 6=bad_country, 7=bad_checksum

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn is_valid_map_mode(m:int) -> int =
  (m == 32 || m == 33 || m == 34 || m == 35 || m == 37 ||
   m == 48 || m == 49 || m == 50 || m == 53) ? 1 : 0;

fn is_valid_rom_size(x:int) -> int =
  (x >= 7 && x <= 13) ? 1 : 0;

fn is_valid_sram_size(x:int) -> int =
  (x >= 0 && x <= 8) ? 1 : 0;

fn is_valid_country(c:int) -> int =
  (c >= 0 && c <= 20) ? 1 : 0;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn space_title_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 32);

fn wr_base_snes(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s, 0) in
  let s2 = iterate(space_title_step, 21, s1, 0) in
  let s3 = wr_u8(s2, 0, 83) in
  let s4 = wr_u8(s3, 1, 85) in
  let s5 = wr_u8(s4, 2, 80) in
  let s6 = wr_u8(s5, 3, 69) in
  let s7 = wr_u8(s6, 4, 82) in
  let s8 = wr_u8(s7, 21, 32) in
  let s9 = wr_u8(s8, 22, 2) in
  let s10 = wr_u8(s9, 23, 11) in
  let s11 = wr_u8(s10, 24, 3) in
  let s12 = wr_u8(s11, 25, 1) in
  let s13 = wr_u8(s12, 26, 1) in
  let s14 = wr_u8(s13, 27, 0) in
  let s15 = wr_u8(s14, 28, 203) in
  let s16 = wr_u8(s15, 29, 237) in
  let s17 = wr_u8(s16, 30, 52) in
  wr_u8(s17, 31, 18);

fn title_bad_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, i) in
  (ch >= 32 && ch <= 126) ? s : w(s, 522, 1);

fn validate_hdr(s:ints, hdr_len:int) -> ints =
  let s1 = w(s, 522, 0) in
  let s2 = iterate(title_bad_step, 21, s1, 0) in
  let title_bad = r(s2, 522) in
  let map_mode = b(s2, 21) in
  let cart_type = b(s2, 22) in
  let rom_sz = b(s2, 23) in
  let sram_sz = b(s2, 24) in
  let country = b(s2, 25) in
  let dev_id = b(s2, 26) in
  let version = b(s2, 27) in
  let comp_lo = b(s2, 28) in
  let comp_hi = b(s2, 29) in
  let csum_lo = b(s2, 30) in
  let csum_hi = b(s2, 31) in
  let csum_ok = ((comp_lo + csum_lo) == 255 && (comp_hi + csum_hi) == 255) ? 1 : 0 in
  let err =
    (hdr_len != 64) ? 1 :
    (title_bad != 0) ? 2 :
    (is_valid_map_mode(map_mode) == 0) ? 3 :
    (is_valid_rom_size(rom_sz) == 0) ? 4 :
    (is_valid_sram_size(sram_sz) == 0) ? 5 :
    (is_valid_country(country) == 0) ? 6 :
    (csum_ok == 0) ? 7 : 0 in
  let ok = (err == 0) ? 1 : 0 in
  let csum16 = csum_lo + csum_hi * 256 in
  let s3 = w(s2, 512, ok) in
  let s4 = w(s3, 513, err) in
  let s5 = w(s4, 514, map_mode) in
  let s6 = w(s5, 515, cart_type) in
  let s7 = w(s6, 516, rom_sz) in
  let s8 = w(s7, 517, sram_sz) in
  let s9 = w(s8, 518, country) in
  let s10 = w(s9, 519, dev_id) in
  let s11 = w(s10, 520, version) in
  w(s11, 521, csum16);

fn check_err(s:ints, tid:int, expect_err:int) -> ints =
  let got_err = r(s, 513) in
  let got_ok = r(s, 512) in
  let expect_ok = (expect_err == 0) ? 1 : 0 in
  let pass = (got_ok == expect_ok && got_err == expect_err) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, pass) in
  let s2 = add_at(s1, 1, pass) in
  add_at(s2, 7031, pass * (tid + 1));

// T01..T09: all valid map_mode allowlist values
fn t01(s:ints) -> ints = check_err(validate_hdr(wr_base_snes(s), 64), 0, 0);
fn t02(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 33), 64), 1, 0);
fn t03(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 34), 64), 2, 0);
fn t04(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 35), 64), 3, 0);
fn t05(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 37), 64), 4, 0);
fn t06(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 48), 64), 5, 0);
fn t07(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 49), 64), 6, 0);
fn t08(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 50), 64), 7, 0);
fn t09(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 53), 64), 8, 0);

// T10..T17: valid rom_size, sram_size, country_code, and title ASCII boundaries
fn t10(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 23, 7), 64), 9, 0);
fn t11(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 23, 13), 64), 10, 0);
fn t12(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 24, 0), 64), 11, 0);
fn t13(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 24, 8), 64), 12, 0);
fn t14(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 25, 0), 64), 13, 0);
fn t15(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 25, 20), 64), 14, 0);
fn t16(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 0, 32), 64), 15, 0);
fn t17(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 20, 126), 64), 16, 0);

// T18..T20: valid checksum/complement extremes & cart_type/dev_id/version=0xFF
fn t18(s:ints) -> ints =
  let s1 = wr_base_snes(s) in
  let s2 = wr_u8(s1, 28, 255) in
  let s3 = wr_u8(s2, 29, 255) in
  let s4 = wr_u8(s3, 30, 0) in
  let s5 = wr_u8(s4, 31, 0) in
  check_err(validate_hdr(s5, 64), 17, 0);

fn t19(s:ints) -> ints =
  let s1 = wr_base_snes(s) in
  let s2 = wr_u8(s1, 28, 0) in
  let s3 = wr_u8(s2, 29, 0) in
  let s4 = wr_u8(s3, 30, 255) in
  let s5 = wr_u8(s4, 31, 255) in
  check_err(validate_hdr(s5, 64), 18, 0);

fn t20(s:ints) -> ints =
  let s1 = wr_base_snes(s) in
  let s2 = wr_u8(s1, 22, 255) in
  let s3 = wr_u8(s2, 26, 255) in
  let s4 = wr_u8(s3, 27, 255) in
  check_err(validate_hdr(s4, 64), 19, 0);

// T21..T25: bad length (truncation & overlength -> err=1)
fn t21(s:ints) -> ints = check_err(validate_hdr(wr_base_snes(s), 0), 20, 1);
fn t22(s:ints) -> ints = check_err(validate_hdr(wr_base_snes(s), 31), 21, 1);
fn t23(s:ints) -> ints = check_err(validate_hdr(wr_base_snes(s), 32), 22, 1);
fn t24(s:ints) -> ints = check_err(validate_hdr(wr_base_snes(s), 63), 23, 1);
fn t25(s:ints) -> ints = check_err(validate_hdr(wr_base_snes(s), 65), 24, 1);

// T26..T30: non-printable title (err=2)
fn t26(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 0, 0), 64), 25, 2);
fn t27(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 5, 31), 64), 26, 2);
fn t28(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 10, 127), 64), 27, 2);
fn t29(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 15, 128), 64), 28, 2);
fn t30(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 20, 255), 64), 29, 2);

// T31..T35: bad map_mode (err=3)
fn t31(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 0), 64), 30, 3);
fn t32(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 31), 64), 31, 3);
fn t33(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 36), 64), 32, 3);
fn t34(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 51), 64), 33, 3);
fn t35(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 21, 255), 64), 34, 3);

// T36..T37: bad rom_size_code (err=4)
fn t36(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 23, 6), 64), 35, 4);
fn t37(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 23, 14), 64), 36, 4);

// T38..T39: bad sram_size_code (err=5)
fn t38(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 24, 9), 64), 37, 5);
fn t39(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 24, 255), 64), 38, 5);

// T40..T41: bad country_code (err=6)
fn t40(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 25, 21), 64), 39, 6);
fn t41(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 25, 255), 64), 40, 6);

// T42..T44: bad checksum complement (err=7)
fn t42(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 30, 53), 64), 41, 7);
fn t43(s:ints) -> ints = check_err(validate_hdr(wr_u8(wr_base_snes(s), 29, 236), 64), 42, 7);
fn t44(s:ints) -> ints =
  let s1 = wr_base_snes(s) in
  let s2 = wr_u8(s1, 28, 0) in
  let s3 = wr_u8(s2, 29, 0) in
  let s4 = wr_u8(s3, 30, 0) in
  let s5 = wr_u8(s4, 31, 0) in
  check_err(validate_hdr(s5, 64), 43, 7);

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
  let s1 = w(s, 0, 1397638483) in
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
