// GS-CODE-PURE-GS-SMD-GENESIS-ROM-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Sega Mega Drive / Genesis 256-byte cartridge header (at 0x100 or standalone).
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..511     : ROM/header input byte buffer (1 byte per int)
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, console, checksum, region)
//   7944..7993 : per-check flags (50 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn fill_space_step(s:ints, i:int, start:int) -> ints = wb(s, start + i, 32);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 512, s, 0) in
  let s2 = ws(s1, 7000, 0) in
  let s3 = ws(s2, 7001, 0) in
  let s4 = ws(s3, 7002, 0) in
  let s5 = ws(s4, 7003, 0) in
  let s6 = ws(s5, 7004, 0) in
  let s7 = ws(s6, 7005, 0) in
  let s8 = ws(s7, 7006, 0) in
  let s9 = ws(s8, 7007, 0) in
  ws(s9, 7008, 0);

fn w_be16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 256) & 255) in
  wb(s1, off + 1, v & 255);

fn w_be32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 16777216) & 255) in
  let s2 = wb(s1, off + 1, (v / 65536) & 255) in
  let s3 = wb(s2, off + 2, (v / 256) & 255) in
  wb(s3, off + 3, v & 255);

fn be16(s:ints, off:int) -> int =
  (rb(s, off) * 256) + rb(s, off + 1);

fn be32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off) >= 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (rb(s, off) * 16777216) + (rb(s, off + 1) * 65536) + (rb(s, off + 2) * 256) + rb(s, off + 3);

// --- Check helpers ---
fn rec_check(s:ints, idx:int, ok:int) -> ints =
  let flag = (ok == 1) ? 1 : 0 in
  let s1 = ws(s, 7944 + idx, flag) in
  let prev_pass = rs(s1, 7937) in
  let prev_fail = rs(s1, 7938) in
  let s2 = ws(s1, 7937, prev_pass + flag) in
  ws(s2, 7938, prev_fail + (1 - flag));

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  let v = rs(s, slot) in
  rec_check(s, idx, (v == expected) ? 1 : 0);

// --- Header writers for self-test vectors ---
// "SEGA MEGA DRIVE "
fn write_sys_megadrive(s:ints, base:int) -> ints =
  let s1 = wb(s, base + 0, 83) in
  let s2 = wb(s1, base + 1, 69) in
  let s3 = wb(s2, base + 2, 71) in
  let s4 = wb(s3, base + 3, 65) in
  let s5 = wb(s4, base + 4, 32) in
  let s6 = wb(s5, base + 5, 77) in
  let s7 = wb(s6, base + 6, 69) in
  let s8 = wb(s7, base + 7, 71) in
  let s9 = wb(s8, base + 8, 65) in
  let s10 = wb(s9, base + 9, 32) in
  let s11 = wb(s10, base + 10, 68) in
  let s12 = wb(s11, base + 11, 82) in
  let s13 = wb(s12, base + 12, 73) in
  let s14 = wb(s13, base + 13, 86) in
  let s15 = wb(s14, base + 14, 69) in
  wb(s15, base + 15, 32);

// "SEGA GENESIS    "
fn write_sys_genesis(s:ints, base:int) -> ints =
  let s1 = wb(s, base + 0, 83) in
  let s2 = wb(s1, base + 1, 69) in
  let s3 = wb(s2, base + 2, 71) in
  let s4 = wb(s3, base + 3, 65) in
  let s5 = wb(s4, base + 4, 32) in
  let s6 = wb(s5, base + 5, 71) in
  let s7 = wb(s6, base + 6, 69) in
  let s8 = wb(s7, base + 7, 78) in
  let s9 = wb(s8, base + 8, 69) in
  let s10 = wb(s9, base + 9, 83) in
  let s11 = wb(s10, base + 10, 73) in
  let s12 = wb(s11, base + 11, 83) in
  let s13 = wb(s12, base + 12, 32) in
  let s14 = wb(s13, base + 13, 32) in
  let s15 = wb(s14, base + 14, 32) in
  wb(s15, base + 15, 32);

fn write_base_hdr(s:ints, base:int, sys_kind:int, ser_kind:int, csum:int, rom_end:int, ram_s:int, ram_e:int, r0:int, r1:int, r2:int) -> ints =
  let s0 = iterate(fill_space_step, 256, s, base) in
  let s1 = (sys_kind == 1) ? write_sys_megadrive(s0, base) : write_sys_genesis(s0, base) in
  let p0 = (ser_kind == 1) ? 71 : 65 in
  let p1 = (ser_kind == 1) ? 77 : 76 in
  let s2 = wb(s1, base + 128, p0) in
  let s3 = wb(s2, base + 129, p1) in
  let s4 = wb(s3, base + 130, 32) in
  let s5 = w_be16(s4, base + 142, csum) in
  let s6 = w_be32(s5, base + 160, 0) in
  let s7 = w_be32(s6, base + 164, rom_end) in
  let s8 = w_be32(s7, base + 168, ram_s) in
  let s9 = w_be32(s8, base + 172, ram_e) in
  let s10 = wb(s9, base + 240, r0) in
  let s11 = wb(s10, base + 241, r1) in
  wb(s11, base + 242, r2);

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  ws(s1, 7008, 0);

fn is_printable(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

fn is_sys_megadrive(s:ints, base:int) -> int =
  ((rb(s, base + 0) == 83) && (rb(s, base + 1) == 69) && (rb(s, base + 2) == 71) && (rb(s, base + 3) == 65) &&
   (rb(s, base + 4) == 32) && (rb(s, base + 5) == 77) && (rb(s, base + 6) == 69) && (rb(s, base + 7) == 71) &&
   (rb(s, base + 8) == 65) && (rb(s, base + 9) == 32) && (rb(s, base + 10) == 68) && (rb(s, base + 11) == 82) &&
   (rb(s, base + 12) == 73) && (rb(s, base + 13) == 86) && (rb(s, base + 14) == 69) && (rb(s, base + 15) == 32)) ? 1 : 0;

fn is_sys_genesis(s:ints, base:int) -> int =
  ((rb(s, base + 0) == 83) && (rb(s, base + 1) == 69) && (rb(s, base + 2) == 71) && (rb(s, base + 3) == 65) &&
   (rb(s, base + 4) == 32) && (rb(s, base + 5) == 71) && (rb(s, base + 6) == 69) && (rb(s, base + 7) == 78) &&
   (rb(s, base + 8) == 69) && (rb(s, base + 9) == 83) && (rb(s, base + 10) == 73) && (rb(s, base + 11) == 83) &&
   (rb(s, base + 12) == 32) && (rb(s, base + 13) == 32) && (rb(s, base + 14) == 32) && (rb(s, base + 15) == 32)) ? 1 : 0;

fn chk_copy_step(s:ints, i:int, base:int) -> ints =
  let err = rs(s, 7000) in
  (err != 0) ? s :
  (is_printable(rb(s, base + 16 + i)) == 1) ? s : fail_with(s, 3);

fn chk_dom_step(s:ints, i:int, base:int) -> ints =
  let err = rs(s, 7000) in
  (err != 0) ? s :
  (is_printable(rb(s, base + 32 + i)) == 1) ? s : fail_with(s, 4);

fn chk_ovr_step(s:ints, i:int, base:int) -> ints =
  let err = rs(s, 7000) in
  (err != 0) ? s :
  (is_printable(rb(s, base + 80 + i)) == 1) ? s : fail_with(s, 5);

fn chk_ser_step(s:ints, i:int, base:int) -> ints =
  let err = rs(s, 7000) in
  (err != 0) ? s :
  (is_printable(rb(s, base + 131 + i)) == 1) ? s : fail_with(s, 6);

fn serial_prefix_kind(s:ints, base:int) -> int =
  let b0 = rb(s, base + 128) in
  let b1 = rb(s, base + 129) in
  let b2 = rb(s, base + 130) in
  ((b0 == 71) && (b1 == 77) && (b2 == 32)) ? 1 :
  ((b0 == 65) && (b1 == 76) && (b2 == 32)) ? 2 : 0;

fn hex_val(b:int) -> int =
  ((b >= 48) && (b <= 57)) ? (b - 48) :
  ((b >= 65) && (b <= 70)) ? (b - 55) : -1;

fn region_bit(b:int) -> int =
  (b == 74) ? 1 :
  (b == 85) ? 2 :
  (b == 69) ? 4 :
  (b == 32) ? 0 : -1;

fn parse_region(s:ints, base:int) -> ints =
  let r0 = rb(s, base + 240) in
  let r1 = rb(s, base + 241) in
  let r2 = rb(s, base + 242) in
  let b0 = region_bit(r0) in
  let b1 = region_bit(r1) in
  let b2 = region_bit(r2) in
  let j_ok = ((b0 >= 0) && (b1 >= 0) && (b2 >= 0) && ((b0 | b1 | b2) > 0)) ? 1 : 0 in
  let hv = hex_val(r0) in
  let h_ok = ((hv >= 0) && (r1 == 32) && (r2 == 32)) ? 1 : 0 in
  (j_ok == 1) ? ws(ws(s, 7007, b0 | b1 | b2), 7008, 1) :
  (h_ok == 1) ? ws(ws(s, 7007, 256 + hv), 7008, 1) :
  fail_with(s, 10);

fn parse_addrs(s:ints, base:int) -> ints =
  ((be32_hi_bad(s, base + 160) == 1) || (be32_pos(s, base + 160) != 0)) ? fail_with(s, 7) :
  ((be32_hi_bad(s, base + 164) == 1) || (be32_pos(s, base + 164) < 511)) ? fail_with(s, 8) :
  ((be32_hi_bad(s, base + 168) == 1) || (be32_hi_bad(s, base + 172) == 1)) ? fail_with(s, 9) :
  let rom_end = be32_pos(s, base + 164) in
  let ram_s = be32_pos(s, base + 168) in
  let ram_e = be32_pos(s, base + 172) in
  (ram_s > ram_e) ? fail_with(s, 9) :
  let s1 = ws(s, 7003, be16(s, base + 142)) in
  let s2 = ws(s1, 7004, rom_end) in
  let s3 = ws(s2, 7005, ram_s) in
  let s4 = ws(s3, 7006, ram_e) in
  parse_region(s4, base);

fn parse_hdr_at(s:ints, base:int) -> ints =
  let sys_k = (is_sys_megadrive(s, base) == 1) ? 1 : (is_sys_genesis(s, base) == 1) ? 2 : 0 in
  (sys_k == 0) ? fail_with(s, 2) :
  let s1 = ws(s, 7001, sys_k) in
  let s2 = iterate(chk_copy_step, 16, s1, base) in
  (rs(s2, 7000) != 0) ? s2 :
  let s3 = iterate(chk_dom_step, 48, s2, base) in
  (rs(s3, 7000) != 0) ? s3 :
  let s4 = iterate(chk_ovr_step, 48, s3, base) in
  (rs(s4, 7000) != 0) ? s4 :
  let ser_k = serial_prefix_kind(s4, base) in
  (ser_k == 0) ? fail_with(s4, 6) :
  let s5 = ws(s4, 7002, ser_k) in
  let s6 = iterate(chk_ser_step, 11, s5, base) in
  (rs(s6, 7000) != 0) ? s6 :
  parse_addrs(s6, base);

fn parse_smd(s:ints, buf_len:int) -> ints =
  (buf_len == 256) ? parse_hdr_at(s, 0) :
  (buf_len >= 512) ? parse_hdr_at(s, 256) :
  fail_with(s, 1);

// --- 50 Self-test vectors ---
fn run_tests(s:ints) -> ints =
  let s0 = ws(ws(ws(s, 7936, 50), 7937, 0), 7938, 0) in

  // G1: valid MEGA DRIVE 512-byte ROM at 0x100 (8 checks: 0..7)
  let a0 = reset_state(s0) in
  let a1 = write_base_hdr(a0, 256, 1, 1, 4660, 524287, 16711680, 16777215, 74, 85, 69) in
  let a2 = parse_smd(a1, 512) in
  let a3 = chk_eq(a2, 0, 7000, 0) in
  let a4 = chk_eq(a3, 1, 7008, 1) in
  let a5 = chk_eq(a4, 2, 7001, 1) in
  let a6 = chk_eq(a5, 3, 7002, 1) in
  let a7 = chk_eq(a6, 4, 7003, 4660) in
  let a8 = chk_eq(a7, 5, 7004, 524287) in
  let a9 = chk_eq(a8, 6, 7005, 16711680) in
  let a10 = chk_eq(a9, 7, 7007, 7) in

  // G2: valid GENESIS standalone 256-byte header (6 checks: 8..13)
  let b0 = reset_state(a10) in
  let b1 = write_base_hdr(b0, 0, 2, 2, 48879, 511, 16711680, 16777215, 85, 32, 32) in
  let b2 = parse_smd(b1, 256) in
  let b3 = chk_eq(b2, 8, 7000, 0) in
  let b4 = chk_eq(b3, 9, 7008, 1) in
  let b5 = chk_eq(b4, 10, 7001, 2) in
  let b6 = chk_eq(b5, 11, 7002, 2) in
  let b7 = chk_eq(b6, 12, 7003, 48879) in
  let b8 = chk_eq(b7, 13, 7007, 2) in

  // G3: valid J region (2 checks: 14..15)
  let c0 = reset_state(b8) in
  let c1 = write_base_hdr(c0, 0, 1, 1, 0, 1023, 16711680, 16777215, 74, 32, 32) in
  let c2 = parse_smd(c1, 256) in
  let c3 = chk_eq(c2, 14, 7000, 0) in
  let c4 = chk_eq(c3, 15, 7007, 1) in

  // G4: valid hex region "F  " -> 256 + 15 = 271 (2 checks: 16..17)
  let d0 = reset_state(c4) in
  let d1 = write_base_hdr(d0, 0, 1, 1, 0, 1023, 16711680, 16777215, 70, 32, 32) in
  let d2 = parse_smd(d1, 256) in
  let d3 = chk_eq(d2, 16, 7000, 0) in
  let d4 = chk_eq(d3, 17, 7007, 271) in

  // G5: valid "JE " region -> 5 (2 checks: 18..19)
  let e0 = reset_state(d4) in
  let e1 = write_base_hdr(e0, 0, 2, 1, 0, 1023, 16711680, 16777215, 74, 69, 32) in
  let e2 = parse_smd(e1, 256) in
  let e3 = chk_eq(e2, 18, 7000, 0) in
  let e4 = chk_eq(e3, 19, 7007, 5) in

  // N1: truncated buf_len=255 (20..21)
  let n1a = reset_state(e4) in
  let n1b = parse_smd(n1a, 255) in
  let n1c = chk_eq(n1b, 20, 7000, 1) in
  let n1d = chk_eq(n1c, 21, 7008, 0) in

  // N2: ambiguous truncated buf_len=300 (22..23)
  let n2a = reset_state(n1d) in
  let n2b = parse_smd(n2a, 300) in
  let n2c = chk_eq(n2b, 22, 7000, 1) in
  let n2d = chk_eq(n2c, 23, 7008, 0) in

  // N3: bad system string (24..25)
  let n3a = reset_state(n2d) in
  let n3b = wb(write_base_hdr(n3a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 5, 88) in
  let n3c = parse_smd(n3b, 256) in
  let n3d = chk_eq(n3c, 24, 7000, 2) in
  let n3e = chk_eq(n3d, 25, 7008, 0) in

  // N4: non-printable copyright (26..27)
  let n4a = reset_state(n3e) in
  let n4b = wb(write_base_hdr(n4a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 20, 1) in
  let n4c = parse_smd(n4b, 256) in
  let n4d = chk_eq(n4c, 26, 7000, 3) in
  let n4e = chk_eq(n4d, 27, 7008, 0) in

  // N5: non-printable domestic title (28..29)
  let n5a = reset_state(n4e) in
  let n5b = wb(write_base_hdr(n5a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 40, 127) in
  let n5c = parse_smd(n5b, 256) in
  let n5d = chk_eq(n5c, 28, 7000, 4) in
  let n5e = chk_eq(n5d, 29, 7008, 0) in

  // N6: non-printable overseas title (30..31)
  let n6a = reset_state(n5e) in
  let n6b = wb(write_base_hdr(n6a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 90, 0) in
  let n6c = parse_smd(n6b, 256) in
  let n6d = chk_eq(n6c, 30, 7000, 5) in
  let n6e = chk_eq(n6d, 31, 7008, 0) in

  // N7: bad serial prefix (32..33)
  let n7a = reset_state(n6e) in
  let n7b = wb(write_base_hdr(n7a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 128, 88) in
  let n7c = parse_smd(n7b, 256) in
  let n7d = chk_eq(n7c, 32, 7000, 6) in
  let n7e = chk_eq(n7d, 33, 7008, 0) in

  // N8: non-printable serial body (34..35)
  let n8a = reset_state(n7e) in
  let n8b = wb(write_base_hdr(n8a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 135, 10) in
  let n8c = parse_smd(n8b, 256) in
  let n8d = chk_eq(n8c, 34, 7000, 6) in
  let n8e = chk_eq(n8d, 35, 7008, 0) in

  // N9: rom_start != 0 (36..37)
  let n9a = reset_state(n8e) in
  let n9b = w_be32(write_base_hdr(n9a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 160, 512) in
  let n9c = parse_smd(n9b, 256) in
  let n9d = chk_eq(n9c, 36, 7000, 7) in
  let n9e = chk_eq(n9d, 37, 7008, 0) in

  // N10: rom_end < 511 (38..39)
  let n10a = reset_state(n9e) in
  let n10b = write_base_hdr(n10a, 0, 1, 1, 0, 510, 16711680, 16777215, 74, 85, 69) in
  let n10c = parse_smd(n10b, 256) in
  let n10d = chk_eq(n10c, 38, 7000, 8) in
  let n10e = chk_eq(n10d, 39, 7008, 0) in

  // N11: rom_end bit-31 set (40..41)
  let n11a = reset_state(n10e) in
  let n11b = wb(write_base_hdr(n11a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 164, 128) in
  let n11c = parse_smd(n11b, 256) in
  let n11d = chk_eq(n11c, 40, 7000, 8) in
  let n11e = chk_eq(n11d, 41, 7008, 0) in

  // N12: ram_start > ram_end (42..43)
  let n12a = reset_state(n11e) in
  let n12b = write_base_hdr(n12a, 0, 1, 1, 0, 511, 16777215, 16711680, 74, 85, 69) in
  let n12c = parse_smd(n12b, 256) in
  let n12d = chk_eq(n12c, 42, 7000, 9) in
  let n12e = chk_eq(n12d, 43, 7008, 0) in

  // N13: ram_end bit-31 set (44..45)
  let n13a = reset_state(n12e) in
  let n13b = wb(write_base_hdr(n13a, 0, 1, 1, 0, 511, 16711680, 16777215, 74, 85, 69), 172, 128) in
  let n13c = parse_smd(n13b, 256) in
  let n13d = chk_eq(n13c, 44, 7000, 9) in
  let n13e = chk_eq(n13d, 45, 7008, 0) in

  // N14: invalid region char "X  " (46..47)
  let n14a = reset_state(n13e) in
  let n14b = write_base_hdr(n14a, 0, 1, 1, 0, 511, 16711680, 16777215, 88, 32, 32) in
  let n14c = parse_smd(n14b, 256) in
  let n14d = chk_eq(n14c, 46, 7000, 10) in
  let n14e = chk_eq(n14d, 47, 7008, 0) in

  // N15: empty region "   " (48..49)
  let n15a = reset_state(n14e) in
  let n15b = write_base_hdr(n15a, 0, 1, 1, 0, 511, 16711680, 16777215, 32, 32, 32) in
  let n15c = parse_smd(n15b, 256) in
  let n15d = chk_eq(n15c, 48, 7000, 10) in
  let n15e = chk_eq(n15d, 49, 7008, 0) in

  // Final summary snapshot from G1
  let f0 = reset_state(n15e) in
  let f1 = write_base_hdr(f0, 256, 1, 1, 4660, 524287, 16711680, 16777215, 74, 85, 69) in
  let f2 = parse_smd(f1, 512) in
  let f3 = ws(f2, 7939, rs(f2, 7000)) in
  let f4 = ws(f3, 7940, rs(f3, 7008)) in
  let f5 = ws(f4, 7941, rs(f4, 7001)) in
  let f6 = ws(f5, 7942, rs(f5, 7003)) in
  ws(f6, 7943, rs(f6, 7007));

fn main(s:ints) -> ints = run_tests(s);
