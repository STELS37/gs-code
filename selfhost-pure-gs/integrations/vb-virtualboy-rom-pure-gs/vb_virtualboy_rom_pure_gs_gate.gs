// GS-CODE-PURE-GS-VB-VIRTUALBOY-ROM-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Nintendo Virtual Boy (.vb) 32-byte ROM header (footer -0x220 or standalone).
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..1023    : ROM/header input byte buffer (1 byte per int)
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, hdr_off, maker, ver)
//   7944..7987 : per-check flags (44 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn fill_space_step(s:ints, i:int, start:int) -> ints = wb(s, start + i, 32);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 1024, s, 0) in
  let s2 = ws(s1, 7000, 0) in
  let s3 = ws(s2, 7001, 0) in
  let s4 = ws(s3, 7002, 0) in
  let s5 = ws(s4, 7003, 0) in
  let s6 = ws(s5, 7004, 0) in
  let s7 = ws(s6, 7005, 0) in
  let s8 = ws(s7, 7006, 0) in
  let s9 = ws(s8, 7007, 0) in
  ws(s9, 7008, 0);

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
// Writes "VIRTUAL BOY WARIO   " (17 non-space) or custom title via preset
fn write_title_wario(s:ints, base:int) -> ints =
  let s0 = iterate(fill_space_step, 20, s, base) in
  let s1 = wb(s0, base + 0, 86) in
  let s2 = wb(s1, base + 1, 73) in
  let s3 = wb(s2, base + 2, 82) in
  let s4 = wb(s3, base + 3, 84) in
  let s5 = wb(s4, base + 4, 85) in
  let s6 = wb(s5, base + 5, 65) in
  let s7 = wb(s6, base + 6, 76) in
  let s8 = wb(s7, base + 7, 32) in
  let s9 = wb(s8, base + 8, 66) in
  let s10 = wb(s9, base + 9, 79) in
  let s11 = wb(s10, base + 10, 89) in
  let s12 = wb(s11, base + 11, 32) in
  let s13 = wb(s12, base + 12, 87) in
  let s14 = wb(s13, base + 13, 65) in
  let s15 = wb(s14, base + 14, 82) in
  let s16 = wb(s15, base + 15, 73) in
  wb(s16, base + 16, 79);

// "MARIO TENNIS        " (12 chars, 11 non-space + 1 space)
fn write_title_tennis(s:ints, base:int) -> ints =
  let s0 = iterate(fill_space_step, 20, s, base) in
  let s1 = wb(s0, base + 0, 77) in
  let s2 = wb(s1, base + 1, 65) in
  let s3 = wb(s2, base + 2, 82) in
  let s4 = wb(s3, base + 3, 73) in
  let s5 = wb(s4, base + 4, 79) in
  let s6 = wb(s5, base + 5, 32) in
  let s7 = wb(s6, base + 6, 84) in
  let s8 = wb(s7, base + 7, 69) in
  let s9 = wb(s8, base + 8, 78) in
  let s10 = wb(s9, base + 9, 78) in
  let s11 = wb(s10, base + 10, 73) in
  wb(s11, base + 11, 83);

fn write_vb_hdr(s:ints, base:int, m0:int, m1:int, g0:int, g1:int, g2:int, g3:int, ver:int) -> ints =
  let s0 = write_title_wario(s, base) in
  let s1 = wb(s0, base + 20, 0) in
  let s2 = wb(s1, base + 21, 0) in
  let s3 = wb(s2, base + 22, 0) in
  let s4 = wb(s3, base + 23, 0) in
  let s5 = wb(s4, base + 24, 0) in
  let s6 = wb(s5, base + 25, m0) in
  let s7 = wb(s6, base + 26, m1) in
  let s8 = wb(s7, base + 27, g0) in
  let s9 = wb(s8, base + 28, g1) in
  let s10 = wb(s9, base + 29, g2) in
  let s11 = wb(s10, base + 30, g3) in
  wb(s11, base + 31, ver);

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  ws(s1, 7008, 0);

fn is_printable(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

fn is_alnum_upper(b:int) -> int =
  (((b >= 48) && (b <= 57)) || ((b >= 65) && (b <= 90))) ? 1 : 0;

fn title_step(s:ints, i:int, base:int) -> ints =
  let err = rs(s, 7000) in
  let b = rb(s, base + i) in
  let prev = (i == 0) ? 0 : rs(s, 7002) in
  let ns = (b != 32) ? 1 : 0 in
  (err != 0) ? s :
  (is_printable(b) == 0) ? fail_with(s, 2) :
  ws(s, 7002, prev + ns);

fn reserved_step(s:ints, i:int, base:int) -> ints =
  let err = rs(s, 7000) in
  let b = rb(s, base + 20 + i) in
  let prev = (i == 0) ? 0 : rs(s, 7007) in
  (err != 0) ? s :
  (b != 0) ? ws(fail_with(s, 3), 7007, prev + 1) :
  ws(s, 7007, prev);

fn parse_ids(s:ints, base:int) -> ints =
  let m0 = rb(s, base + 25) in
  let m1 = rb(s, base + 26) in
  let g0 = rb(s, base + 27) in
  let g1 = rb(s, base + 28) in
  let g2 = rb(s, base + 29) in
  let g3 = rb(s, base + 30) in
  let ver = rb(s, base + 31) in
  ((is_alnum_upper(m0) == 0) || (is_alnum_upper(m1) == 0)) ? fail_with(s, 4) :
  ((is_alnum_upper(g0) == 0) || (is_alnum_upper(g1) == 0) ||
   (is_alnum_upper(g2) == 0) || (is_alnum_upper(g3) == 0)) ? fail_with(s, 5) :
  let s1 = ws(s, 7003, (m0 * 256) + m1) in
  let s2 = ws(s1, 7004, (g0 * 256) + g1) in
  let s3 = ws(s2, 7005, (g2 * 256) + g3) in
  let s4 = ws(s3, 7006, ver) in
  ws(s4, 7008, 1);

fn parse_hdr_at(s:ints, base:int) -> ints =
  let s1 = ws(s, 7001, base) in
  let s2 = iterate(title_step, 20, s1, base) in
  (rs(s2, 7000) != 0) ? s2 :
  (rs(s2, 7002) == 0) ? fail_with(s2, 2) :
  let s3 = iterate(reserved_step, 5, s2, base) in
  (rs(s3, 7000) != 0) ? s3 :
  parse_ids(s3, base);

fn parse_vb(s:ints, buf_len:int) -> ints =
  (buf_len == 32) ? parse_hdr_at(s, 0) :
  (buf_len >= 544) ? parse_hdr_at(s, buf_len - 544) :
  fail_with(s, 1);

// --- 44 Self-test vectors ---
fn run_tests(s:ints) -> ints =
  let s0 = ws(ws(ws(s, 7936, 44), 7937, 0), 7938, 0) in

  // G1: valid standalone 32-byte header (0..7)
  // "VIRTUAL BOY WARIO   " -> 15 non-space chars (7+3+5), maker "01" (0x3031=12337), "VMCJ" (0x564D=22093, 0x434A=17226), ver 0
  let a0 = reset_state(s0) in
  let a1 = write_vb_hdr(a0, 0, 48, 49, 86, 77, 67, 74, 0) in
  let a2 = parse_vb(a1, 32) in
  let a3 = chk_eq(a2, 0, 7000, 0) in
  let a4 = chk_eq(a3, 1, 7008, 1) in
  let a5 = chk_eq(a4, 2, 7001, 0) in
  let a6 = chk_eq(a5, 3, 7002, 15) in
  let a7 = chk_eq(a6, 4, 7003, 12337) in
  let a8 = chk_eq(a7, 5, 7004, 22093) in
  let a9 = chk_eq(a8, 6, 7005, 17226) in
  let a10 = chk_eq(a9, 7, 7006, 0) in

  // G2: valid footer-mode 1024-byte ROM (hdr_off = 480) (8..13)
  let b0 = reset_state(a10) in
  let b1 = write_vb_hdr(b0, 480, 48, 49, 86, 77, 84, 69, 1) in
  let b2 = write_title_tennis(b1, 480) in
  let b3 = parse_vb(b2, 1024) in
  let b4 = chk_eq(b3, 8, 7000, 0) in
  let b5 = chk_eq(b4, 9, 7008, 1) in
  let b6 = chk_eq(b5, 10, 7001, 480) in
  let b7 = chk_eq(b6, 11, 7002, 11) in
  let b8 = chk_eq(b7, 12, 7003, 12337) in
  let b9 = chk_eq(b8, 13, 7006, 1) in

  // G3: valid exact min footer-mode 544-byte ROM (hdr_off = 0) (14..17)
  let c0 = reset_state(b9) in
  let c1 = write_vb_hdr(c0, 0, 57, 57, 86, 71, 80, 74, 2) in
  let c2 = parse_vb(c1, 544) in
  let c3 = chk_eq(c2, 14, 7000, 0) in
  let c4 = chk_eq(c3, 15, 7008, 1) in
  let c5 = chk_eq(c4, 16, 7001, 0) in
  let c6 = chk_eq(c5, 17, 7006, 2) in

  // N1: truncated buf_len=31 (18..19)
  let n1a = reset_state(c6) in
  let n1b = parse_vb(n1a, 31) in
  let n1c = chk_eq(n1b, 18, 7000, 1) in
  let n1d = chk_eq(n1c, 19, 7008, 0) in

  // N2: empty buf_len=0 (20..21)
  let n2a = reset_state(n1d) in
  let n2b = parse_vb(n2a, 0) in
  let n2c = chk_eq(n2b, 20, 7000, 1) in
  let n2d = chk_eq(n2c, 21, 7008, 0) in

  // N3: ambiguous buf_len=543 (22..23)
  let n3a = reset_state(n2d) in
  let n3b = parse_vb(n3a, 543) in
  let n3c = chk_eq(n3b, 22, 7000, 1) in
  let n3d = chk_eq(n3c, 23, 7008, 0) in

  // N4: ambiguous buf_len=100 (24..25)
  let n4a = reset_state(n3d) in
  let n4b = parse_vb(n4a, 100) in
  let n4c = chk_eq(n4b, 24, 7000, 1) in
  let n4d = chk_eq(n4c, 25, 7008, 0) in

  // N5: non-printable byte 0x01 at title[0] (26..27)
  let n5a = reset_state(n4d) in
  let n5b = wb(write_vb_hdr(n5a, 0, 48, 49, 86, 77, 67, 74, 0), 0, 1) in
  let n5c = parse_vb(n5b, 32) in
  let n5d = chk_eq(n5c, 26, 7000, 2) in
  let n5e = chk_eq(n5d, 27, 7008, 0) in

  // N6: non-printable byte 0x7F at title[19] (28..29)
  let n6a = reset_state(n5e) in
  let n6b = wb(write_vb_hdr(n6a, 0, 48, 49, 86, 77, 67, 74, 0), 19, 127) in
  let n6c = parse_vb(n6b, 32) in
  let n6d = chk_eq(n6c, 28, 7000, 2) in
  let n6e = chk_eq(n6d, 29, 7008, 0) in

  // N7: all-spaces empty title (30..31)
  let n7a = reset_state(n6e) in
  let n7b = iterate(fill_space_step, 20, write_vb_hdr(n7a, 0, 48, 49, 86, 77, 67, 74, 0), 0) in
  let n7c = parse_vb(n7b, 32) in
  let n7d = chk_eq(n7c, 30, 7000, 2) in
  let n7e = chk_eq(n7d, 31, 7008, 0) in

  // N8: non-zero reserved byte at 0x14 (32..33)
  let n8a = reset_state(n7e) in
  let n8b = wb(write_vb_hdr(n8a, 0, 48, 49, 86, 77, 67, 74, 0), 20, 1) in
  let n8c = parse_vb(n8b, 32) in
  let n8d = chk_eq(n8c, 32, 7000, 3) in
  let n8e = chk_eq(n8d, 33, 7008, 0) in

  // N9: non-zero reserved byte at 0x18 (34..35)
  let n9a = reset_state(n8e) in
  let n9b = wb(write_vb_hdr(n9a, 0, 48, 49, 86, 77, 67, 74, 0), 24, 255) in
  let n9c = parse_vb(n9b, 32) in
  let n9d = chk_eq(n9c, 34, 7000, 3) in
  let n9e = chk_eq(n9d, 35, 7008, 0) in

  // N10: invalid lowercase maker code "ab" (36..37)
  let n10a = reset_state(n9e) in
  let n10b = write_vb_hdr(n10a, 0, 97, 98, 86, 77, 67, 74, 0) in
  let n10c = parse_vb(n10b, 32) in
  let n10d = chk_eq(n10c, 36, 7000, 4) in
  let n10e = chk_eq(n10d, 37, 7008, 0) in

  // N11: invalid symbol maker code "0-" (38..39)
  let n11a = reset_state(n10e) in
  let n11b = write_vb_hdr(n11a, 0, 48, 45, 86, 77, 67, 74, 0) in
  let n11c = parse_vb(n11b, 32) in
  let n11d = chk_eq(n11c, 38, 7000, 4) in
  let n11e = chk_eq(n11d, 39, 7008, 0) in

  // N12: invalid lowercase game ID "vmcj" (40..41)
  let n12a = reset_state(n11e) in
  let n12b = write_vb_hdr(n12a, 0, 48, 49, 118, 109, 99, 106, 0) in
  let n12c = parse_vb(n12b, 32) in
  let n12d = chk_eq(n12c, 40, 7000, 5) in
  let n12e = chk_eq(n12d, 41, 7008, 0) in

  // N13: invalid space in game ID "VMC " (42..43)
  let n13a = reset_state(n12e) in
  let n13b = write_vb_hdr(n13a, 0, 48, 49, 86, 77, 67, 32, 0) in
  let n13c = parse_vb(n13b, 32) in
  let n13d = chk_eq(n13c, 42, 7000, 5) in
  let n13e = chk_eq(n13d, 43, 7008, 0) in

  // Final summary snapshot from G1
  let f0 = reset_state(n13e) in
  let f1 = write_vb_hdr(f0, 0, 48, 49, 86, 77, 67, 74, 0) in
  let f2 = parse_vb(f1, 32) in
  let f3 = ws(f2, 7939, rs(f2, 7000)) in
  let f4 = ws(f3, 7940, rs(f3, 7008)) in
  let f5 = ws(f4, 7941, rs(f4, 7001)) in
  let f6 = ws(f5, 7942, rs(f5, 7003)) in
  ws(f6, 7943, rs(f6, 7006));

fn main(s:ints) -> ints = run_tests(s);
