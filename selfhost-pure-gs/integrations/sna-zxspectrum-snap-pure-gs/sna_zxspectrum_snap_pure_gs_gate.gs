// GS-CODE-PURE-GS-SNA-ZXSPECTRUM-SNAP-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for ZX Spectrum (.sna) 48K/128K snapshot header & exact size framing.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..63      : SNA header + optional 4-byte 128K footer byte buffer
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, mode, sp, im)
//   7944..7987 : per-check flags (44 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 64, s, 0) in
  let s2 = ws(s1, 7000, 0) in
  let s3 = ws(s2, 7001, 0) in
  let s4 = ws(s3, 7002, 0) in
  let s5 = ws(s4, 7003, 0) in
  let s6 = ws(s5, 7004, 0) in
  let s7 = ws(s6, 7005, 0) in
  let s8 = ws(s7, 7006, 0) in
  let s9 = ws(s8, 7007, 0) in
  ws(s9, 7008, 0);

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v / 256) & 255);

fn le16(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256);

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
fn write_sna(s:ints, reg_i:int, iff2:int, sp:int, im:int, border:int, pc:int, p7ffd:int, tr_dos:int) -> ints =
  let s1 = wb(s, 0, reg_i) in
  let s2 = wb(s1, 19, iff2) in
  let s3 = wb(s2, 20, 42) in
  let s4 = w_le16(s3, 23, sp) in
  let s5 = wb(s4, 25, im) in
  let s6 = wb(s5, 26, border) in
  let s7 = w_le16(s6, 27, pc) in
  let s8 = wb(s7, 29, p7ffd) in
  wb(s8, 30, tr_dos);

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  ws(s1, 7008, 0);

fn size_mode(declared_size:int) -> int =
  (declared_size == 49179) ? 1 :
  (declared_size == 131103) ? 2 :
  (declared_size == 147487) ? 3 : 0;

fn parse_ext(s:ints, mode:int, hdr_len:int) -> ints =
  (mode == 1) ? ws(ws(s, 7007, 0), 7008, 1) :
  (hdr_len < 31) ? fail_with(s, 1) :
  let tr_dos = rb(s, 30) in
  (tr_dos > 1) ? fail_with(s, 5) :
  let s1 = ws(s, 7007, tr_dos) in
  ws(s1, 7008, 1);

fn parse_regs(s:ints, mode:int, hdr_len:int) -> ints =
  let reg_i = rb(s, 0) in
  let iff2_raw = rb(s, 19) in
  let sp = le16(s, 23) in
  let im = rb(s, 25) in
  let border = rb(s, 26) in
  ((iff2_raw & 251) != 0) ? fail_with(s, 6) :
  (im > 2) ? fail_with(s, 2) :
  (border > 7) ? fail_with(s, 3) :
  ((mode == 1) && ((sp < 16384) || (sp > 65534))) ? fail_with(s, 4) :
  let s1 = ws(s, 7001, mode) in
  let s2 = ws(s1, 7002, reg_i) in
  let s3 = ws(s2, 7003, ((iff2_raw & 4) != 0) ? 1 : 0) in
  let s4 = ws(s3, 7004, sp) in
  let s5 = ws(s4, 7005, im) in
  let s6 = ws(s5, 7006, border) in
  parse_ext(s6, mode, hdr_len);

fn parse_sna(s:ints, hdr_len:int, declared_size:int) -> ints =
  let mode = size_mode(declared_size) in
  ((hdr_len < 27) || (mode == 0)) ? fail_with(s, 1) :
  parse_regs(s, mode, hdr_len);

// --- 44 Self-test vectors ---
fn run_tests(s:ints) -> ints =
  let s0 = ws(ws(ws(s, 7936, 44), 7937, 0), 7938, 0) in

  // G1: valid 48K snapshot (0..7)
  let a0 = reset_state(s0) in
  let a1 = write_sna(a0, 63, 4, 23808, 1, 7, 0, 0, 0) in
  let a2 = parse_sna(a1, 27, 49179) in
  let a3 = chk_eq(a2, 0, 7000, 0) in
  let a4 = chk_eq(a3, 1, 7008, 1) in
  let a5 = chk_eq(a4, 2, 7001, 1) in
  let a6 = chk_eq(a5, 3, 7002, 63) in
  let a7 = chk_eq(a6, 4, 7003, 1) in
  let a8 = chk_eq(a7, 5, 7004, 23808) in
  let a9 = chk_eq(a8, 6, 7005, 1) in
  let a10 = chk_eq(a9, 7, 7006, 7) in

  // G2: valid 128K snapshot A (131103) (8..13)
  let b0 = reset_state(a10) in
  let b1 = write_sna(b0, 0, 0, 65535, 2, 0, 32768, 16, 0) in
  let b2 = parse_sna(b1, 31, 131103) in
  let b3 = chk_eq(b2, 8, 7000, 0) in
  let b4 = chk_eq(b3, 9, 7008, 1) in
  let b5 = chk_eq(b4, 10, 7001, 2) in
  let b6 = chk_eq(b5, 11, 7003, 0) in
  let b7 = chk_eq(b6, 12, 7005, 2) in
  let b8 = chk_eq(b7, 13, 7007, 0) in

  // G3: valid 128K snapshot B (147487) with tr_dos=1 (14..19)
  let c0 = reset_state(b8) in
  let c1 = write_sna(c0, 128, 4, 16384, 0, 5, 49152, 23, 1) in
  let c2 = parse_sna(c1, 31, 147487) in
  let c3 = chk_eq(c2, 14, 7000, 0) in
  let c4 = chk_eq(c3, 15, 7008, 1) in
  let c5 = chk_eq(c4, 16, 7001, 3) in
  let c6 = chk_eq(c5, 17, 7005, 0) in
  let c7 = chk_eq(c6, 18, 7006, 5) in
  let c8 = chk_eq(c7, 19, 7007, 1) in

  // G4: 48K boundary SP=0x4000 (20..21)
  let d0 = reset_state(c8) in
  let d1 = write_sna(d0, 63, 0, 16384, 1, 0, 0, 0, 0) in
  let d2 = parse_sna(d1, 27, 49179) in
  let d3 = chk_eq(d2, 20, 7000, 0) in
  let d4 = chk_eq(d3, 21, 7008, 1) in

  // G5: 48K boundary SP=0xFFFE (22..23)
  let e0 = reset_state(d4) in
  let e1 = write_sna(e0, 63, 4, 65534, 1, 0, 0, 0, 0) in
  let e2 = parse_sna(e1, 27, 49179) in
  let e3 = chk_eq(e2, 22, 7000, 0) in
  let e4 = chk_eq(e3, 23, 7008, 1) in

  // N1: truncated hdr_len=26 (24..25)
  let n1a = reset_state(e4) in
  let n1b = write_sna(n1a, 63, 4, 23808, 1, 7, 0, 0, 0) in
  let n1c = parse_sna(n1b, 26, 49179) in
  let n1d = chk_eq(n1c, 24, 7000, 1) in
  let n1e = chk_eq(n1d, 25, 7008, 0) in

  // N2: invalid declared_size=49178 (26..27)
  let n2a = reset_state(n1e) in
  let n2b = write_sna(n2a, 63, 4, 23808, 1, 7, 0, 0, 0) in
  let n2c = parse_sna(n2b, 27, 49178) in
  let n2d = chk_eq(n2c, 26, 7000, 1) in
  let n2e = chk_eq(n2d, 27, 7008, 0) in

  // N3: invalid declared_size=131104 (28..29)
  let n3a = reset_state(n2e) in
  let n3b = write_sna(n3a, 63, 4, 23808, 1, 7, 0, 0, 0) in
  let n3c = parse_sna(n3b, 31, 131104) in
  let n3d = chk_eq(n3c, 28, 7000, 1) in
  let n3e = chk_eq(n3d, 29, 7008, 0) in

  // N4: 128K missing 4-byte footer (hdr_len=27, declared_size=131103) (30..31)
  let n4a = reset_state(n3e) in
  let n4b = write_sna(n4a, 63, 4, 23808, 1, 7, 0, 0, 0) in
  let n4c = parse_sna(n4b, 27, 131103) in
  let n4d = chk_eq(n4c, 30, 7000, 1) in
  let n4e = chk_eq(n4d, 31, 7008, 0) in

  // N5: invalid IM=3 (32..33)
  let n5a = reset_state(n4e) in
  let n5b = write_sna(n5a, 63, 4, 23808, 3, 7, 0, 0, 0) in
  let n5c = parse_sna(n5b, 27, 49179) in
  let n5d = chk_eq(n5c, 32, 7000, 2) in
  let n5e = chk_eq(n5d, 33, 7008, 0) in

  // N6: invalid border=8 (34..35)
  let n6a = reset_state(n5e) in
  let n6b = write_sna(n6a, 63, 4, 23808, 1, 8, 0, 0, 0) in
  let n6c = parse_sna(n6b, 27, 49179) in
  let n6d = chk_eq(n6c, 34, 7000, 3) in
  let n6e = chk_eq(n6d, 35, 7008, 0) in

  // N7: 48K SP=0x3FFF below RAM (36..37)
  let n7a = reset_state(n6e) in
  let n7b = write_sna(n7a, 63, 4, 16383, 1, 7, 0, 0, 0) in
  let n7c = parse_sna(n7b, 27, 49179) in
  let n7d = chk_eq(n7c, 36, 7000, 4) in
  let n7e = chk_eq(n7d, 37, 7008, 0) in

  // N8: 48K SP=0xFFFF out of range (38..39)
  let n8a = reset_state(n7e) in
  let n8b = write_sna(n8a, 63, 4, 65535, 1, 7, 0, 0, 0) in
  let n8c = parse_sna(n8b, 27, 49179) in
  let n8d = chk_eq(n8c, 38, 7000, 4) in
  let n8e = chk_eq(n8d, 39, 7008, 0) in

  // N9: 128K tr_dos=2 (40..41)
  let n9a = reset_state(n8e) in
  let n9b = write_sna(n9a, 63, 4, 23808, 1, 7, 32768, 16, 2) in
  let n9c = parse_sna(n9b, 31, 131103) in
  let n9d = chk_eq(n9c, 40, 7000, 5) in
  let n9e = chk_eq(n9d, 41, 7008, 0) in

  // N10: non-canonical IFF2=0x08 (42..43)
  let n10a = reset_state(n9e) in
  let n10b = write_sna(n10a, 63, 8, 23808, 1, 7, 0, 0, 0) in
  let n10c = parse_sna(n10b, 27, 49179) in
  let n10d = chk_eq(n10c, 42, 7000, 6) in
  let n10e = chk_eq(n10d, 43, 7008, 0) in

  // Final summary snapshot from G1
  let f0 = reset_state(n10e) in
  let f1 = write_sna(f0, 63, 4, 23808, 1, 7, 0, 0, 0) in
  let f2 = parse_sna(f1, 27, 49179) in
  let f3 = ws(f2, 7939, rs(f2, 7000)) in
  let f4 = ws(f3, 7940, rs(f3, 7008)) in
  let f5 = ws(f4, 7941, rs(f4, 7001)) in
  let f6 = ws(f5, 7942, rs(f5, 7004)) in
  ws(f6, 7943, rs(f6, 7005));

fn main(s:ints) -> ints = run_tests(s);
