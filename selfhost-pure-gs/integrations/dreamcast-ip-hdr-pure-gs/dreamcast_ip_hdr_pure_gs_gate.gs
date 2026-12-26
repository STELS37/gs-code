// Pure-GS zero-libc validator for Sega Dreamcast IP.BIN 256-byte GD-ROM boot header (0x00..0xFF).
// Strict linear s:ints, flat iterate loops, no recursion, no bit-31 shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=bad_hw, 67=err, 68=bad_area, 69=bad_periph,
//                70=bad_date, 71=bad_print, 72=bad_boot, 73=bad_sw.
// Buffer base: 256 (raw binary bytes stored 1 byte per int, 0x00..0xFF -> slots 256..511).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn is_printable(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex_or_sp(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102) || c == 32) ? 1 : 0;
fn is_area(c:int) -> int = (c == 74 || c == 85 || c == 69 || c == 32) ? 1 : 0;

fn fill_space_step(s:ints, i:int) -> ints = wb(s, i, 32);
fn fill_space(s:ints) -> ints = iterate(fill_space_step, 256, s);

// Write "SEGA SEGAKATANA " (16 bytes at 0x00..0x0F)
fn write_hw_id(s:ints) -> ints =
  let s1 = wb(wb(wb(wb(s, 0, 83), 1, 69), 2, 71), 3, 65) in       // "SEGA"
  let s2 = wb(wb(wb(wb(s1, 4, 32), 5, 83), 6, 69), 7, 71) in     // " SEG"
  let s3 = wb(wb(wb(wb(s2, 8, 65), 9, 75), 10, 65), 11, 84) in   // "AKAT"
  wb(wb(wb(wb(s3, 12, 65), 13, 78), 14, 65), 15, 32);            // "ANA "

fn expected_hw(i:int) -> int =
  i == 0 ? 83 : i == 1 ? 69 : i == 2 ? 71 : i == 3 ? 65 :
  i == 4 ? 32 : i == 5 ? 83 : i == 6 ? 69 : i == 7 ? 71 :
  i == 8 ? 65 : i == 9 ? 75 : i == 10 ? 65 : i == 11 ? 84 :
  i == 12 ? 65 : i == 13 ? 78 : i == 14 ? 65 : 32;

fn build_base(s:ints) -> ints =
  let s0 = fill_space(s) in
  let s1 = write_hw_id(s0) in
  // Area symbols "JUE     " at 0x30..0x37
  let s2 = wb(wb(wb(s1, 48, 74), 49, 85), 50, 69) in
  // Peripherals hex "0799A10 " at 0x38..0x3F
  let s3 = wb(wb(wb(wb(s2, 56, 48), 57, 55), 58, 57), 59, 57) in
  let s4 = wb(wb(wb(s3, 60, 65), 61, 49), 62, 48) in
  // Release date "20001122" at 0x50..0x57
  let s5 = wb(wb(wb(wb(s4, 80, 50), 81, 48), 82, 48), 83, 48) in
  let s6 = wb(wb(wb(wb(s5, 84, 49), 85, 49), 86, 50), 87, 50) in
  // Boot filename "1ST_READ.BIN" at 0x60..0x6B
  let s7 = wb(wb(wb(wb(s6, 96, 49), 97, 83), 98, 84), 99, 95) in
  let s8 = wb(wb(wb(wb(s7, 100, 82), 101, 69), 102, 65), 103, 68) in
  let s9 = wb(wb(wb(wb(s8, 104, 46), 105, 66), 106, 73), 107, 78) in
  // Software name "TEST" at 0x80..0x83
  let s10 = wb(wb(wb(wb(s9, 128, 84), 129, 69), 130, 83), 131, 84) in
  w(s10, 65, 256);

fn scan_hw_step(s:ints, i:int) -> ints =
  let b = rb(s, i) in
  let cur = r(s, 66) in
  w(s, 66, b != expected_hw(i) ? 1 : cur);

fn scan_area_step(s:ints, i:int) -> ints =
  let b = rb(s, 48 + i) in
  let cur = r(s, 68) in
  w(s, 68, is_area(b) == 0 ? 1 : cur);

fn scan_periph_step(s:ints, i:int) -> ints =
  let b = rb(s, 56 + i) in
  let cur = r(s, 69) in
  w(s, 69, is_hex_or_sp(b) == 0 ? 1 : cur);

fn scan_date_step(s:ints, i:int) -> ints =
  let b = rb(s, 80 + i) in
  let cur = r(s, 70) in
  w(s, 70, is_digit(b) == 0 ? 1 : cur);

fn scan_boot_step(s:ints, i:int) -> ints =
  let b = rb(s, 96 + i) in
  let cur = r(s, 72) in
  w(s, 72, is_printable(b) == 0 ? 1 : cur);

fn scan_sw_step(s:ints, i:int) -> ints =
  let b = rb(s, 128 + i) in
  let cur = r(s, 73) in
  w(s, 73, is_printable(b) == 0 ? 1 : cur);

// Other ASCII fields: maker+device (0x10..0x2F), product+ver (0x40..0x4F), date tail (0x58..0x5F), company (0x70..0x7F)
fn scan_misc_md_step(s:ints, i:int) -> ints =
  let b = rb(s, 16 + i) in
  let cur = r(s, 71) in
  w(s, 71, is_printable(b) == 0 ? 1 : cur);

fn scan_misc_pv_step(s:ints, i:int) -> ints =
  let b = rb(s, 64 + i) in
  let cur = r(s, 71) in
  w(s, 71, is_printable(b) == 0 ? 1 : cur);

fn scan_misc_dt_step(s:ints, i:int) -> ints =
  let b = rb(s, 88 + i) in
  let cur = r(s, 71) in
  w(s, 71, is_printable(b) == 0 ? 1 : cur);

fn scan_misc_co_step(s:ints, i:int) -> ints =
  let b = rb(s, 112 + i) in
  let cur = r(s, 71) in
  w(s, 71, is_printable(b) == 0 ? 1 : cur);

// Error codes:
// 0 = OK
// 1 = truncation (<256)
// 2 = bad hardware ID ("SEGA SEGAKATANA ")
// 3 = bad area symbol (not J/U/E/space)
// 4 = bad peripherals hex (not 0-9/A-F/a-f/space)
// 5 = bad release date YYYYMMDD (not 8 ASCII digits)
// 6 = non-printable boot filename (0x60..0x6F)
// 7 = non-printable software name (0x80..0xFF)
// 8 = non-printable misc ASCII field (maker/device/product/ver/date-tail/company)
fn validate_all(s:ints) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 66, 0), 67, 0), 68, 0), 69, 0), 70, 0), 71, 0), 72, 0), 73, 0) in
  let s1 = iterate(scan_hw_step, 16, s0) in
  let s2 = iterate(scan_area_step, 8, s1) in
  let s3 = iterate(scan_periph_step, 8, s2) in
  let s4 = iterate(scan_date_step, 8, s3) in
  let s5 = iterate(scan_boot_step, 16, s4) in
  let s6 = iterate(scan_sw_step, 128, s5) in
  let s7 = iterate(scan_misc_md_step, 32, s6) in
  let s8 = iterate(scan_misc_pv_step, 16, s7) in
  let s9 = iterate(scan_misc_dt_step, 8, s8) in
  let s10 = iterate(scan_misc_co_step, 16, s9) in
  let bl = r(s10, 65) in
  let bh = r(s10, 66) in
  let ba = r(s10, 68) in
  let bp = r(s10, 69) in
  let bd = r(s10, 70) in
  let bb = r(s10, 72) in
  let bs = r(s10, 73) in
  let bm = r(s10, 71) in
  let e =
    bl < 256 ? 1 :
    bh != 0 ? 2 :
    ba != 0 ? 3 :
    bp != 0 ? 4 :
    bd != 0 ? 5 :
    bb != 0 ? 6 :
    bs != 0 ? 7 :
    bm != 0 ? 8 : 0 in
  w(s10, 67, e);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

// 10 positive vectors (0..9)
fn pos_tests(s:ints) -> ints =
  let s0 = rec_test(build_base(s), 0, 0) in
  let s1 = rec_test(w(build_base(s0), 65, 512), 1, 0) in
  let s2 = rec_test(wb(wb(wb(build_base(s1), 48, 74), 49, 32), 50, 32), 2, 0) in
  let s3 = rec_test(wb(wb(wb(build_base(s2), 48, 85), 49, 32), 50, 32), 3, 0) in
  let s4 = rec_test(wb(wb(wb(build_base(s3), 48, 69), 49, 32), 50, 32), 4, 0) in
  let s5 = rec_test(wb(wb(wb(build_base(s4), 48, 32), 49, 32), 50, 32), 5, 0) in
  let s6 = rec_test(wb(build_base(s5), 60, 97), 6, 0) in  // lowercase 'a' hex
  let s7 = rec_test(wb(build_base(s6), 63, 102), 7, 0) in // lowercase 'f' hex
  let s8 = rec_test(wb(build_base(s7), 16, 126), 8, 0) in // '~' printable
  rec_test(wb(build_base(s8), 255, 126), 9, 0);

// Negative vectors 10..26 (truncation, hw_id, area, peripherals)
fn neg_tests_a(s:ints) -> ints =
  let s0 = rec_test(w(build_base(s), 65, 0), 10, 1) in
  let s1 = rec_test(w(build_base(s0), 65, 255), 11, 1) in
  let s2 = rec_test(w(build_base(s1), 65, 16), 12, 1) in
  let s3 = rec_test(wb(build_base(s2), 0, 88), 13, 2) in
  let s4 = rec_test(wb(build_base(s3), 4, 95), 14, 2) in
  let s5 = rec_test(wb(build_base(s4), 9, 76), 15, 2) in
  let s6 = rec_test(wb(build_base(s5), 15, 0), 16, 2) in
  let s7 = rec_test(wb(build_base(s6), 48, 65), 17, 3) in  // 'A' bad area
  let s8 = rec_test(wb(build_base(s7), 50, 106), 18, 3) in // 'j' bad area
  let s9 = rec_test(wb(build_base(s8), 55, 88), 19, 3) in  // 'X' bad area
  let s10 = rec_test(wb(build_base(s9), 51, 0), 20, 3) in  // NUL bad area
  let s11 = rec_test(wb(build_base(s10), 56, 71), 21, 4) in // 'G' bad hex
  let s12 = rec_test(wb(build_base(s11), 60, 103), 22, 4) in // 'g' bad hex
  let s13 = rec_test(wb(build_base(s12), 63, 45), 23, 4) in  // '-' bad hex
  let s14 = rec_test(wb(build_base(s13), 59, 0), 24, 4) in   // NUL bad hex
  let s15 = rec_test(wb(build_base(s14), 80, 32), 25, 5) in  // space in YYYY
  rec_test(wb(build_base(s15), 87, 65), 26, 5);              // 'A' in DD

// Negative vectors 27..43 (date, boot filename, software name, misc printable fields)
fn neg_tests_b(s:ints) -> ints =
  let s0 = rec_test(wb(build_base(s), 83, 0), 27, 5) in
  let s1 = rec_test(wb(build_base(s0), 84, 47), 28, 5) in  // '/' < '0'
  let s2 = rec_test(wb(build_base(s1), 85, 58), 29, 5) in  // ':' > '9'
  let s3 = rec_test(wb(build_base(s2), 96, 0), 30, 6) in   // boot NUL
  let s4 = rec_test(wb(build_base(s3), 100, 31), 31, 6) in // boot ctrl
  let s5 = rec_test(wb(build_base(s4), 111, 127), 32, 6) in // boot DEL
  let s6 = rec_test(wb(build_base(s5), 128, 0), 33, 7) in  // sw NUL
  let s7 = rec_test(wb(build_base(s6), 192, 10), 34, 7) in // sw LF
  let s8 = rec_test(wb(build_base(s7), 255, 127), 35, 7) in // sw DEL
  let s9 = rec_test(wb(build_base(s8), 16, 0), 36, 8) in   // maker NUL
  let s10 = rec_test(wb(build_base(s9), 32, 127), 37, 8) in // device DEL
  let s11 = rec_test(wb(build_base(s10), 47, 9), 38, 8) in // device TAB
  let s12 = rec_test(wb(build_base(s11), 64, 0), 39, 8) in // product NUL
  let s13 = rec_test(wb(build_base(s12), 79, 127), 40, 8) in // version DEL
  let s14 = rec_test(wb(build_base(s13), 88, 0), 41, 8) in // date tail NUL
  let s15 = rec_test(wb(build_base(s14), 112, 31), 42, 8) in // company ctrl
  rec_test(wb(build_base(s15), 127, 255), 43, 8);          // company 0xFF

fn count_step(s:ints, i:int) -> ints =
  let p = r(s, i) in
  let cur = r(s, 60) in
  w(s, 60, cur + (p == 1 ? 1 : 0));

fn main(s:ints) -> ints =
  let s0 = w(w(s, 60, 0), 61, 44) in
  let s1 = pos_tests(s0) in
  let s2 = neg_tests_a(s1) in
  let s3 = neg_tests_b(s2) in
  iterate(count_step, 44, s3);
