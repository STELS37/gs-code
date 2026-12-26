// a52_atari5200_rom_pure_gs_gate.gs
// Pure-GS zero-libc Atari 5200 (.a52/.bin) cartridge ROM size &
// trailing 28-byte footer (0xBFE4..0xBFFF) validator.
// Strict linear s:ints, flat iterate(), no recursion, no bit-31 shifts.

// Memory layout (8192 x i32):
//   0: magic 0x41353247 ("A52G")
//   1: PASS count
//   2: FAIL count
//   3: TOTAL count (44)
//   4: ALL_OK (1 iff PASS==TOTAL && FAIL==0)
//   10 + idx*3 .. +2: (ok, expected, got) for idx in 0..43
//   500: last err code
//   501: last parsed start_addr (LE16 at 0x1A..0x1B)
//   502: last parsed cart_flag (0x16)
//   503: last parsed rom_kib
//   504: last title printable count
//   505: byte-range scan err
//   506: title scan err
//   507: all-zero accumulator
//   508: all-FF accumulator
//   2000..2027: 28-byte Atari 5200 footer

// Error codes:
//   0 = OK
//   1 = ERR_FTR_SHORT (< 28)
//   2 = ERR_FTR_OVER (> 28)
//   3 = ERR_BYTE_RANGE (byte < 0 or > 255)
//   4 = ERR_ROM_SIZE (not in 4K/8K/16K/32K/40K)
//   5 = ERR_FTR_ALL_ZERO
//   6 = ERR_FTR_ALL_FF
//   7 = ERR_TITLE_CHAR (invalid byte in 0x00..0x13)
//   8 = ERR_YEAR (0x14..0x15 neither valid BCD nor ASCII digit)
//   9 = ERR_CART_FLAG (0x16 not in {0x00, 0xFF, 0x5C})
//  10 = ERR_START_ADDR (< 0x4000 or > 0xBFFF)

fn r(s: ints, i: int) -> int = ints_get(s, i, 0);
fn w(s: ints, i: int, v: int) -> ints = ints_set(s, i, v);

fn is_rom_size_ok(sz: int) -> int =
    (sz == 4096 || sz == 8192 || sz == 16384 || sz == 32768 || sz == 40960) ? 1 : 0;

fn is_year_byte_ok(b: int) -> int =
    let is_bcd = ((b / 16) <= 9 && (b % 16) <= 9) ? 1 : 0 in
    let is_asc = (b >= 48 && b <= 57) ? 1 : 0 in
    (is_bcd != 0 || is_asc != 0) ? 1 : 0;

fn is_cart_flag_ok(b: int) -> int =
    (b == 0 || b == 255 || b == 92) ? 1 : 0;

fn scan_ftr_step(s: ints, i: int, _p: int) -> ints =
    let b = r(s, 2000 + i) in
    let berr = r(s, 505) in
    let nz = r(s, 507) in
    let nff = r(s, 508) in
    let bad = (b < 0 || b > 255) ? 1 : 0 in
    let s1 = w(s, 505, (berr != 0) ? berr : ((bad != 0) ? 3 : 0)) in
    let s2 = w(s1, 507, nz + ((b != 0) ? 1 : 0)) in
    w(s2, 508, nff + ((b != 255) ? 1 : 0));

fn scan_title_step(s: ints, i: int, _p: int) -> ints =
    let err = r(s, 506) in
    let cnt = r(s, 504) in
    let b = r(s, 2000 + i) in
    let ok = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0 in
    let new_err = (err != 0) ? err : ((ok == 0) ? 7 : 0) in
    let add = (b >= 32 && b <= 126) ? 1 : 0 in
    let s1 = w(s, 506, new_err) in
    w(s1, 504, cnt + add);

fn validate_a52_body(s: ints, rom_sz: int) -> ints =
    let s1 = w(s, 506, 0) in
    let s2 = w(s1, 504, 0) in
    let s3 = iterate(scan_title_step, 20, s2, 0) in
    let nz = r(s3, 507) in
    let nff = r(s3, 508) in
    let terr = r(s3, 506) in
    let y0 = r(s3, 2020) in
    let y1 = r(s3, 2021) in
    let cflag = r(s3, 2022) in
    let start_addr = r(s3, 2026) + r(s3, 2027) * 256 in
    let err =
        (is_rom_size_ok(rom_sz) == 0) ? 4 :
        (nz == 0) ? 5 :
        (nff == 0) ? 6 :
        (terr != 0) ? terr :
        (is_year_byte_ok(y0) == 0 || is_year_byte_ok(y1) == 0) ? 8 :
        (is_cart_flag_ok(cflag) == 0) ? 9 :
        (start_addr < 16384 || start_addr > 49151) ? 10 : 0 in
    let s4 = w(s3, 501, start_addr) in
    let s5 = w(s4, 502, cflag) in
    let s6 = w(s5, 503, (is_rom_size_ok(rom_sz) != 0) ? (rom_sz / 1024) : 0) in
    w(s6, 500, err);

fn validate_a52(s: ints, ftr_len: int, rom_sz: int) -> ints =
    let s1 = w(s, 505, 0) in
    let s2 = w(s1, 507, 0) in
    let s3 = w(s2, 508, 0) in
    let s4 = iterate(scan_ftr_step, 28, s3, 0) in
    let berr = r(s4, 505) in
    let herr =
        (ftr_len < 28) ? 1 :
        (ftr_len > 28) ? 2 :
        (berr != 0) ? berr : 0 in
    (herr != 0) ? w(s4, 500, herr) : validate_a52_body(s4, rom_sz);

// Builders
fn fill_step(s: ints, i: int, p: int) -> ints = w(s, 2000 + i, p);
fn fill_ftr(s: ints, v: int) -> ints = iterate(fill_step, 28, s, v);

fn put_title_star(s: ints) -> ints =
    let s1 = w(s, 2000, 83) in // 'S'
    let s2 = w(s1, 2001, 84) in // 'T'
    let s3 = w(s2, 2002, 65) in // 'A'
    let s4 = w(s3, 2003, 82) in // 'R'
    let s5 = w(s4, 2004, 32) in // ' '
    let s6 = w(s5, 2005, 53) in // '5'
    let s7 = w(s6, 2006, 50) in // '2'
    let s8 = w(s7, 2007, 48) in // '0'
    w(s8, 2008, 48);            // '0'

fn put_start_addr(s: ints, addr: int) -> ints =
    let s1 = w(s, 2026, addr % 256) in
    w(s1, 2027, (addr / 256) % 256);

fn build_valid_a52(s: ints) -> ints =
    let s1 = fill_ftr(s, 0) in
    let s2 = put_title_star(s1) in
    // year 1983 in BCD: 0x19, 0x83
    let s3 = w(s2, 2020, 25) in
    let s4 = w(s3, 2021, 131) in
    // cart_flag 0x00
    let s5 = w(s4, 2022, 0) in
    // start_addr 0x8000 (32768)
    put_start_addr(s5, 32768);

fn record_slot(s: ints, idx: int, expected: int, slot: int) -> ints =
    let got = r(s, slot) in
    let ok = (got == expected) ? 1 : 0 in
    let base = 10 + idx * 3 in
    let s1 = w(s, base, ok) in
    let s2 = w(s1, base + 1, expected) in
    let s3 = w(s2, base + 2, got) in
    let p = r(s3, 1) in
    let f = r(s3, 2) in
    let s4 = w(s3, 1, p + ok) in
    w(s4, 2, f + (1 - ok));

fn rc(s: ints, idx: int, expected: int) -> ints = record_slot(s, idx, expected, 500);

// --- 44 Self-Test Vectors (idx 0..43) ---

fn tests_a(s: ints) -> ints =
    // 0: valid 4K ROM
    let s0 = rc(validate_a52(build_valid_a52(s), 28, 4096), 0, 0) in
    // 1: valid 8K ROM
    let s1 = rc(validate_a52(build_valid_a52(s0), 28, 8192), 1, 0) in
    // 2: valid 16K ROM
    let s2 = rc(validate_a52(build_valid_a52(s1), 28, 16384), 2, 0) in
    // 3: valid 32K ROM
    let s3 = rc(validate_a52(build_valid_a52(s2), 28, 32768), 3, 0) in
    // 4: valid 40K ROM (40960)
    let s4 = rc(validate_a52(build_valid_a52(s3), 28, 40960), 4, 0) in
    // 5: parsed rom_kib == 40
    let s5 = record_slot(s4, 5, 40, 503) in
    // 6: parsed title printable count == 9 ("STAR 5200")
    let s6 = record_slot(s5, 6, 9, 504) in
    // 7: parsed start_addr == 0x8000 (32768)
    let s7 = record_slot(s6, 7, 32768, 501) in
    // 8: valid cart_flag == 0xFF (255)
    let s8 = rc(validate_a52(w(build_valid_a52(s7), 2022, 255), 28, 16384), 8, 0) in
    // 9: valid cart_flag == 0x5C (92)
    rc(validate_a52(w(build_valid_a52(s8), 2022, 92), 28, 16384), 9, 0);

fn tests_b(s: ints) -> ints =
    // 10: parsed cart_flag == 92
    let s0 = record_slot(s, 10, 92, 502) in
    // 11: valid ASCII copyright year "84" (56, 52)
    let y0 = w(w(build_valid_a52(s0), 2020, 56), 2021, 52) in
    let s1 = rc(validate_a52(y0, 28, 16384), 11, 0) in
    // 12: valid start_addr == 0x4000 (16384 min)
    let s2 = rc(validate_a52(put_start_addr(build_valid_a52(s1), 16384), 28, 16384), 12, 0) in
    // 13: valid start_addr == 0xBFFF (49151 max)
    let s3 = rc(validate_a52(put_start_addr(build_valid_a52(s2), 49151), 28, 16384), 13, 0) in
    // 14: valid title with '~' (0x7E)
    let s4 = rc(validate_a52(w(build_valid_a52(s3), 2019, 126), 28, 16384), 14, 0) in
    // 15: truncated 0 bytes
    let s5 = rc(validate_a52(fill_ftr(s4, 0), 0, 16384), 15, 1) in
    // 16: truncated 27 bytes
    let s6 = rc(validate_a52(build_valid_a52(s5), 27, 16384), 16, 1) in
    // 17: ftr_len > 28 (29 bytes)
    let s7 = rc(validate_a52(build_valid_a52(s6), 29, 16384), 17, 2) in
    // 18: negative byte in footer
    let s8 = rc(validate_a52(w(build_valid_a52(s7), 2005, -1), 28, 16384), 18, 3) in
    // 19: byte > 255 in footer
    rc(validate_a52(w(build_valid_a52(s8), 2025, 256), 28, 16384), 19, 3);

fn tests_c(s: ints) -> ints =
    // 20: invalid rom_size 0
    let s0 = rc(validate_a52(build_valid_a52(s), 28, 0), 20, 4) in
    // 21: invalid rom_size 2048
    let s1 = rc(validate_a52(build_valid_a52(s0), 28, 2048), 21, 4) in
    // 22: invalid rom_size 12288
    let s2 = rc(validate_a52(build_valid_a52(s1), 28, 12288), 22, 4) in
    // 23: invalid rom_size 24576
    let s3 = rc(validate_a52(build_valid_a52(s2), 28, 24576), 23, 4) in
    // 24: invalid rom_size 65536
    let s4 = rc(validate_a52(build_valid_a52(s3), 28, 65536), 24, 4) in
    // 25: all-zero footer
    let s5 = rc(validate_a52(fill_ftr(s4, 0), 28, 16384), 25, 5) in
    // 26: all-FF footer
    let s6 = rc(validate_a52(fill_ftr(s5, 255), 28, 16384), 26, 6) in
    // 27: invalid control char 0x01 in title
    let s7 = rc(validate_a52(w(build_valid_a52(s6), 2000, 1), 28, 16384), 27, 7) in
    // 28: invalid control char 0x0D (CR) in title
    let s8 = rc(validate_a52(w(build_valid_a52(s7), 2009, 13), 28, 16384), 28, 7) in
    // 29: invalid control char 0x1F in title
    rc(validate_a52(w(build_valid_a52(s8), 2010, 31), 28, 16384), 29, 7);

fn tests_d(s: ints) -> ints =
    // 30: DEL (0x7F) in title
    let s0 = rc(validate_a52(w(build_valid_a52(s), 2005, 127), 28, 16384), 30, 7) in
    // 31: high byte 0x80 in title
    let s1 = rc(validate_a52(w(build_valid_a52(s0), 2005, 128), 28, 16384), 31, 7) in
    // 32: high byte 0xFF in title
    let s2 = rc(validate_a52(w(build_valid_a52(s1), 2019, 255), 28, 16384), 32, 7) in
    // 33: invalid year byte 0x0A (neither BCD nor ASCII digit)
    let s3 = rc(validate_a52(w(build_valid_a52(s2), 2020, 10), 28, 16384), 33, 8) in
    // 34: invalid year byte 0xAA
    let s4 = rc(validate_a52(w(build_valid_a52(s3), 2021, 170), 28, 16384), 34, 8) in
    // 35: invalid year byte 0xFF
    let s5 = rc(validate_a52(w(build_valid_a52(s4), 2021, 255), 28, 16384), 35, 8) in
    // 36: invalid cart_flag 0x01
    let s6 = rc(validate_a52(w(build_valid_a52(s5), 2022, 1), 28, 16384), 36, 9) in
    // 37: invalid cart_flag 0x5D
    let s7 = rc(validate_a52(w(build_valid_a52(s6), 2022, 93), 28, 16384), 37, 9) in
    // 38: invalid cart_flag 0xAA
    let s8 = rc(validate_a52(w(build_valid_a52(s7), 2022, 170), 28, 16384), 38, 9) in
    // 39: start_addr == 0x0000 (< 0x4000)
    rc(validate_a52(put_start_addr(build_valid_a52(s8), 0), 28, 16384), 39, 10);

fn tests_e(s: ints) -> ints =
    // 40: start_addr == 0x3FFF (just below 0x4000)
    let s0 = rc(validate_a52(put_start_addr(build_valid_a52(s), 16383), 28, 16384), 40, 10) in
    // 41: start_addr == 0xC000 (just above 0xBFFF)
    let s1 = rc(validate_a52(put_start_addr(build_valid_a52(s0), 49152), 28, 16384), 41, 10) in
    // 42: start_addr == 0xF000 (BIOS region)
    let s2 = rc(validate_a52(put_start_addr(build_valid_a52(s1), 61440), 28, 16384), 42, 10) in
    // 43: start_addr == 0xFFFF
    rc(validate_a52(put_start_addr(build_valid_a52(s2), 65535), 28, 16384), 43, 10);

fn finalize(s: ints) -> ints =
    let p = r(s, 1) in
    let f = r(s, 2) in
    let s1 = w(s, 0, 1094005319) in // 0x41353247 "A52G"
    let s2 = w(s1, 3, 44) in
    w(s2, 4, (p == 44 && f == 0) ? 1 : 0);

fn main(s: ints) -> ints =
    let s1 = tests_a(s) in
    let s2 = tests_b(s1) in
    let s3 = tests_c(s2) in
    let s4 = tests_d(s3) in
    let s5 = tests_e(s4) in
    finalize(s5);
