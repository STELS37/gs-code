// coleco_col_rom_hdr_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc ColecoVision .col/.rom cartridge header
// (0x55 0xAA / 0xAA 0x55 boot magic, BIOS pointer table, & NAME/PUBLISHER/YEAR title) validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
//
// Scratch slots:
//   0..255     : cartridge header + title metadata buffer
//   4096..4111 : validator state
//     4096=err_code, 4097=show_title, 4098=start_addr, 4099=buf_len,
//     4100=slash_count, 4101=seg_len, 4102=ended, 4103=title_len, 4104=bad_seg
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total(44), s[7939]=first_fail_1based,
//   s[7940]=det(1), s[7941]=zero_libc(1), s[7942]=ver(1), s[7943]=magic(0x434F4C01 = 1129270273)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rle16(s:ints, i:int) -> int = u8(s, i) + u8(s, i + 1) * 256;
fn wle16(s:ints, i:int, v:int) -> ints = wb2(s, i, v & 255, (v / 256) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 4096) == 0 ? w(s, 4096, code) : s;

fn is_printable(b:int) -> int =
  (b >= 32 && b <= 126) ? 1 : 0;

fn __l_title_slash(s:ints) -> ints =
  let sc = r(s, 4100) in
  let sl = r(s, 4101) in
  sl == 0 ? __l_fail(w(s, 4104, 1), 5) :
  w(w(s, 4100, sc + 1), 4101, 0);

fn __l_title_char(s:ints, b:int) -> ints =
  let tl = r(s, 4103) in
  let s1 = w(s, 4103, tl + 1) in
  is_printable(b) == 0 ? __l_fail(s1, 4) :
  b == 47 ? __l_title_slash(s1) :
  w(s1, 4101, r(s1, 4101) + 1);

fn title_step(s:ints, i:int, base:int) -> ints =
  (r(s, 4096) != 0 || r(s, 4102) != 0) ? s :
  let bl = r(s, 4099) in
  let pos = 36 + i in
  pos >= bl ? w(s, 4102, 1) :
  let b = u8(s, base + pos) in
  b == 0 ? w(s, 4102, 1) :
  __l_title_char(s, b);

fn __l_check_title_end(s:ints) -> ints =
  r(s, 4096) != 0 ? s :
  r(s, 4097) == 0 ? s :
  let sc = r(s, 4100) in
  let sl = r(s, 4101) in
  let bs = r(s, 4104) in
  (bs != 0 || sc != 2 || sl == 0) ? __l_fail(s, 5) : s;

fn __l_check_title(s:ints, base:int) -> ints =
  let bl = r(s, 4099) in
  let max_scan = bl > 36 ? (bl - 36) : 0 in
  let scan_n = max_scan > 96 ? 96 : max_scan in
  let s1 = r(s, 4097) == 1 && scan_n == 0 ? __l_fail(s, 5) : s in
  let s2 = r(s1, 4096) != 0 ? s1 : iterate(title_step, scan_n, s1, base) in
  __l_check_title_end(s2);

fn __l_check_start(s:ints, base:int) -> ints =
  let sa = rle16(s, base + 10) in
  sa < 32768 ? __l_fail(s, 3) :
  let s1 = w(s, 4098, sa) in
  __l_check_title(s1, base);

fn __l_check_magic(s:ints, base:int) -> ints =
  let m0 = u8(s, base + 0) in
  let m1 = u8(s, base + 1) in
  (m0 == 85 && m1 == 170) ? __l_check_start(w(s, 4097, 1), base) :
  (m0 == 170 && m1 == 85) ? __l_check_start(w(s, 4097, 0), base) :
  __l_fail(s, 2);

fn validate_col(s:ints, base:int, buf_len:int) -> ints =
  let s0 = w(zero_range(s, 4096, 16), 4099, buf_len) in
  (buf_len < 32 || buf_len > 32768) ? __l_fail(s0, 1) :
  __l_check_magic(s0, base);

// --- Fixture builder ---
// Writes valid 0x55 0xAA header + "DK/NINTENDO/1982\0" at base+36 (total 53 bytes)
fn build_valid_col(s:ints, base:int, m0:int, m1:int, start_addr:int) -> ints =
  let s0 = zero_range(s, base, 128) in
  let s1 = wb2(s0, base, m0, m1) in
  let s2 = wle16(wle16(s1, base + 2, 6144), base + 4, 7040) in
  let s3 = wle16(wle16(s2, base + 6, 28672), base + 8, 28688) in
  let s4 = wle16(s3, base + 10, start_addr) in
  // "DK/NINTENDO/1982" at base+36 (16 bytes)
  let s5 = wb4(s4, base + 36, 68, 75, 47, 78) in   // "DK/N"
  let s6 = wb4(s5, base + 40, 73, 78, 84, 69) in   // "INTE"
  let s7 = wb4(s6, base + 44, 78, 68, 79, 47) in   // "NDO/"
  wb4(s7, base + 48, 49, 57, 56, 50);              // "1982"

// Helper to write short title "A/B/1\0" (6 bytes) at base+36
fn write_short_title(s:ints, base:int) -> ints =
  let s0 = zero_range(s, base + 36, 32) in
  let s1 = wb4(s0, base + 36, 65, 47, 66, 47) in
  wb2(s1, base + 40, 49, 0);

// --- Self-test harness ---
fn rec_ok(s:ints, idx:int) -> ints =
  w(s, 7944 + idx, r(s, 4096) == 0 ? 1 : 0);

fn rec_err(s:ints, idx:int, exp:int) -> ints =
  w(s, 7944 + idx, r(s, 4096) == exp ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let ok = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let np = ok == 1 ? p + 1 : p in
  let nff = (ok == 0 && ff == 0) ? (i + 1) : ff in
  w(w(s, 7937, np), 7939, nff);

// Batch 1: valid cases (0..10)
fn run_batch1(s:ints) -> ints =
  let r0 = rec_ok(validate_col(build_valid_col(s, 0, 85, 170, 32768), 0, 64), 0) in
  let r1 = rec_ok(validate_col(build_valid_col(r0, 0, 85, 170, 32804), 0, 8192), 1) in
  let r2 = rec_ok(validate_col(build_valid_col(r1, 0, 85, 170, 65535), 0, 32768), 2) in
  let r3 = rec_ok(validate_col(build_valid_col(r2, 0, 170, 85, 32768), 0, 32), 3) in
  let r4 = rec_ok(validate_col(build_valid_col(r3, 0, 170, 85, 49152), 0, 16384), 4) in
  let r5 = rec_ok(validate_col(build_valid_col(r4, 0, 170, 85, 65535), 0, 32768), 5) in
  let s6 = zero_range(build_valid_col(r5, 0, 170, 85, 32768), 36, 32) in
  let r6 = rec_ok(validate_col(s6, 0, 64), 6) in
  let s7 = write_short_title(build_valid_col(r6, 0, 85, 170, 32768), 0) in
  let r7 = rec_ok(validate_col(s7, 0, 42), 7) in
  let s8 = wb1(build_valid_col(r7, 0, 85, 170, 32768), 36, 32) in // leading space printable
  let r8 = rec_ok(validate_col(s8, 0, 64), 8) in
  let s9 = wle16(build_valid_col(r8, 0, 85, 170, 32768), 2, 0) in // zero sprite ptr ok
  let r9 = rec_ok(validate_col(s9, 0, 64), 9) in
  let s10 = wb4(build_valid_col(r9, 0, 85, 170, 32768), 12, 201, 16, 128, 201) in // Z80 RST bytes ok
  rec_ok(validate_col(s10, 0, 64), 10);

// Batch 2: buf_len & boot magic errors (11..21)
fn run_batch2(s:ints) -> ints =
  let r11 = rec_err(validate_col(build_valid_col(s, 0, 85, 170, 32768), 0, 0), 11, 1) in
  let r12 = rec_err(validate_col(build_valid_col(r11, 0, 85, 170, 32768), 0, 16), 12, 1) in
  let r13 = rec_err(validate_col(build_valid_col(r12, 0, 85, 170, 32768), 0, 31), 13, 1) in
  let r14 = rec_err(validate_col(build_valid_col(r13, 0, 85, 170, 32768), 0, 32769), 14, 1) in
  let r15 = rec_err(validate_col(build_valid_col(r14, 0, 85, 170, 32768), 0, 65536), 15, 1) in
  let r16 = rec_err(validate_col(build_valid_col(r15, 0, 0, 0, 32768), 0, 64), 16, 2) in
  let r17 = rec_err(validate_col(build_valid_col(r16, 0, 85, 85, 32768), 0, 64), 17, 2) in
  let r18 = rec_err(validate_col(build_valid_col(r17, 0, 170, 170, 32768), 0, 64), 18, 2) in
  let r19 = rec_err(validate_col(build_valid_col(r18, 0, 85, 171, 32768), 0, 64), 19, 2) in
  let r20 = rec_err(validate_col(build_valid_col(r19, 0, 84, 170, 32768), 0, 64), 20, 2) in
  rec_err(validate_col(build_valid_col(r20, 0, 255, 255, 32768), 0, 64), 21, 2);

// Batch 3: start_game_addr & printable errors (22..32)
fn run_batch3(s:ints) -> ints =
  let r22 = rec_err(validate_col(build_valid_col(s, 0, 85, 170, 0), 0, 64), 22, 3) in
  let r23 = rec_err(validate_col(build_valid_col(r22, 0, 85, 170, 4096), 0, 64), 23, 3) in
  let r24 = rec_err(validate_col(build_valid_col(r23, 0, 85, 170, 32767), 0, 64), 24, 3) in
  let r25 = rec_err(validate_col(build_valid_col(r24, 0, 170, 85, 32767), 0, 64), 25, 3) in
  let r26 = rec_err(validate_col(wb1(build_valid_col(r25, 0, 85, 170, 32768), 36, 7), 0, 64), 26, 4) in
  let r27 = rec_err(validate_col(wb1(build_valid_col(r26, 0, 85, 170, 32768), 40, 10), 0, 64), 27, 4) in
  let r28 = rec_err(validate_col(wb1(build_valid_col(r27, 0, 85, 170, 32768), 40, 127), 0, 64), 28, 4) in
  let r29 = rec_err(validate_col(wb1(build_valid_col(r28, 0, 85, 170, 32768), 40, 255), 0, 64), 29, 4) in
  let r30 = rec_err(validate_col(wb1(build_valid_col(r29, 0, 170, 85, 32768), 36, 13), 0, 64), 30, 4) in
  let r31 = rec_err(validate_col(wb1(build_valid_col(r30, 0, 85, 170, 32768), 51, 31), 0, 64), 31, 4) in
  rec_err(validate_col(wb1(build_valid_col(r31, 0, 85, 170, 32768), 51, 128), 0, 64), 32, 4);

// Batch 4: malformed title separator & boundary cases (33..43)
fn run_batch4(s:ints) -> ints =
  // No title area (buf_len == 32) with show_title=1 -> error 5
  let r33 = rec_err(validate_col(build_valid_col(s, 0, 85, 170, 32768), 0, 32), 33, 5) in
  let r34 = rec_err(validate_col(build_valid_col(r33, 0, 85, 170, 32768), 0, 36), 34, 5) in
  // Empty title (NUL at 36) with show_title=1
  let r35 = rec_err(validate_col(zero_range(build_valid_col(r34, 0, 85, 170, 32768), 36, 32), 0, 64), 35, 5) in
  // Missing slash: "DK NINTENDO/1982"
  let r36 = rec_err(validate_col(wb1(build_valid_col(r35, 0, 85, 170, 32768), 38, 32), 0, 64), 36, 5) in
  // Missing second slash: "DK/NINTENDO 1982"
  let r37 = rec_err(validate_col(wb1(build_valid_col(r36, 0, 85, 170, 32768), 47, 32), 0, 64), 37, 5) in
  // Extra slash (3 slashes): "D//NINTENDO/1982"
  let r38 = rec_err(validate_col(wb1(build_valid_col(r37, 0, 85, 170, 32768), 37, 47), 0, 64), 38, 5) in
  // Leading slash: "/K/NINTENDO/1982"
  let r39 = rec_err(validate_col(wb1(build_valid_col(r38, 0, 85, 170, 32768), 36, 47), 0, 64), 39, 5) in
  // Trailing slash: "DK/NINTENDO/198/"
  let r40 = rec_err(validate_col(wb1(build_valid_col(r39, 0, 85, 170, 32768), 51, 47), 0, 64), 40, 5) in
  // Empty middle segment: "DK//1982\0"
  let s41 = wb4(zero_range(build_valid_col(r40, 0, 85, 170, 32768), 36, 32), 36, 68, 47, 47, 49) in
  let r41 = rec_err(validate_col(s41, 0, 64), 41, 5) in
  // Valid skip_title with exact 16KB ROM size
  let r42 = rec_ok(validate_col(build_valid_col(r41, 0, 170, 85, 40960), 0, 16384), 42) in
  // Valid show_title with exact end-of-buffer (no NUL needed at buf_len=52)
  rec_ok(validate_col(build_valid_col(r42, 0, 85, 170, 32768), 0, 52), 43);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1129270273);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_batch1(s0) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  finalize(s4, 44);
