// GS-CODE-PURE-GS-MDS-MEDIA-DESC-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Alcohol 120% .mds Media Descriptor 88-byte header & 24-byte session table.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..511     : MDS input byte buffer (1 byte per int)
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, ver, med, sessions)
//   7944..7987 : per-check flags (44 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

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

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v / 256) & 255);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

fn le16(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256);

fn le32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536) + (rb(s, off + 3) * 16777216);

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

// --- Header & session writers ---
// "MEDIA DESCRIPTOR"
fn write_magic(s:ints) -> ints =
  let s1 = wb(s, 0, 77) in
  let s2 = wb(s1, 1, 69) in
  let s3 = wb(s2, 2, 68) in
  let s4 = wb(s3, 3, 73) in
  let s5 = wb(s4, 4, 65) in
  let s6 = wb(s5, 5, 32) in
  let s7 = wb(s6, 6, 68) in
  let s8 = wb(s7, 7, 69) in
  let s9 = wb(s8, 8, 83) in
  let s10 = wb(s9, 9, 67) in
  let s11 = wb(s10, 10, 82) in
  let s12 = wb(s11, 11, 73) in
  let s13 = wb(s12, 12, 80) in
  let s14 = wb(s13, 13, 84) in
  let s15 = wb(s14, 14, 79) in
  wb(s15, 15, 82);

fn write_session(s:ints, off:int, snum:int, all_b:int, nt_b:int, first_t:int, last_t:int) -> ints =
  let s1 = w_le32(s, off, 0) in
  let s2 = w_le16(s1, off + 8, snum) in
  let s3 = wb(s2, off + 10, all_b) in
  let s4 = wb(s3, off + 11, nt_b) in
  let s5 = wb(s4, off + 12, first_t) in
  wb(s5, off + 13, last_t);

fn write_mds(s:ints, vmaj:int, vmin:int, med:int, nsess:int, soff:int, toff:int) -> ints =
  let s1 = write_magic(s) in
  let s2 = wb(s1, 16, vmaj) in
  let s3 = wb(s2, 17, vmin) in
  let s4 = w_le16(s3, 18, med) in
  let s5 = w_le16(s4, 20, nsess) in
  let s6 = w_le32(s5, 80, soff) in
  let s7 = w_le32(s6, 84, toff) in
  let s8 = write_session(s7, soff, 1, 3, 2, 1, 2) in
  write_session(s8, soff + 24, 2, 2, 1, 3, 4);

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  ws(s1, 7008, 0);

fn magic_ok(s:ints) -> int =
  ((rb(s, 0) == 77) && (rb(s, 1) == 69) && (rb(s, 2) == 68) && (rb(s, 3) == 73) &&
   (rb(s, 4) == 65) && (rb(s, 5) == 32) && (rb(s, 6) == 68) && (rb(s, 7) == 69) &&
   (rb(s, 8) == 83) && (rb(s, 9) == 67) && (rb(s, 10) == 82) && (rb(s, 11) == 73) &&
   (rb(s, 12) == 80) && (rb(s, 13) == 84) && (rb(s, 14) == 79) && (rb(s, 15) == 82)) ? 1 : 0;

fn medium_ok(med:int) -> int =
  ((med == 0) || (med == 1) || (med == 2) || (med == 16) || (med == 18)) ? 1 : 0;

fn check_session_one(s:ints, i:int, soff:int) -> ints =
  let off = soff + (i * 24) in
  let snum = le16(s, off + 8) in
  let all_b = rb(s, off + 10) in
  let nt_b = rb(s, off + 11) in
  let first_t = rb(s, off + 12) in
  let last_t = rb(s, off + 13) in
  (le32_hi_bad(s, off) == 1) ? fail_with(s, 8) :
  ((snum == 0) || (all_b == 0) || (nt_b > all_b)) ? fail_with(s, 8) :
  ((first_t == 0) || (last_t < first_t)) ? fail_with(s, 9) :
  (i == 0) ? ws(ws(s, 7006, first_t), 7007, last_t) : s;

fn session_step(s:ints, i:int, soff:int) -> ints =
  let err = rs(s, 7000) in
  let nsess = rs(s, 7003) in
  ((err != 0) || (i >= nsess)) ? s :
  check_session_one(s, i, soff);

fn parse_sessions(s:ints, soff:int, nsess:int, buf_len:int) -> ints =
  ((nsess * 24) > (buf_len - soff)) ? fail_with(s, 7) :
  let s1 = iterate(session_step, 8, s, soff) in
  (rs(s1, 7000) != 0) ? s1 :
  ws(s1, 7008, 1);

fn parse_offsets(s:ints, nsess:int, buf_len:int) -> ints =
  ((le32_hi_bad(s, 80) == 1) || (le32_hi_bad(s, 84) == 1)) ? fail_with(s, 6) :
  let soff = le32_pos(s, 80) in
  let toff = le32_pos(s, 84) in
  ((soff < 88) || (soff >= buf_len) || (toff < 88) || (toff >= buf_len)) ? fail_with(s, 6) :
  let s1 = ws(s, 7004, soff) in
  let s2 = ws(s1, 7005, toff) in
  parse_sessions(s2, soff, nsess, buf_len);

fn parse_mds(s:ints, buf_len:int) -> ints =
  (buf_len < 88) ? fail_with(s, 1) :
  (magic_ok(s) == 0) ? fail_with(s, 2) :
  let vmaj = rb(s, 16) in
  let vmin = rb(s, 17) in
  let med = le16(s, 18) in
  let nsess = le16(s, 20) in
  (((vmaj != 1) && (vmaj != 2)) || (vmin > 9)) ? fail_with(s, 3) :
  (medium_ok(med) == 0) ? fail_with(s, 4) :
  ((nsess < 1) || (nsess > 99)) ? fail_with(s, 5) :
  let s1 = ws(s, 7001, (vmaj * 100) + vmin) in
  let s2 = ws(s1, 7002, med) in
  let s3 = ws(s2, 7003, nsess) in
  parse_offsets(s3, nsess, buf_len);

// --- 44 Self-test vectors ---
fn run_tests(s:ints) -> ints =
  let s0 = ws(ws(ws(s, 7936, 44), 7937, 0), 7938, 0) in

  // G1: valid v1.4 CD, 2 sessions at 88, toff=136, buf_len=256 (0..7)
  let a0 = reset_state(s0) in
  let a1 = write_mds(a0, 1, 4, 0, 2, 88, 136) in
  let a2 = parse_mds(a1, 256) in
  let a3 = chk_eq(a2, 0, 7000, 0) in
  let a4 = chk_eq(a3, 1, 7008, 1) in
  let a5 = chk_eq(a4, 2, 7001, 104) in
  let a6 = chk_eq(a5, 3, 7002, 0) in
  let a7 = chk_eq(a6, 4, 7003, 2) in
  let a8 = chk_eq(a7, 5, 7004, 88) in
  let a9 = chk_eq(a8, 6, 7005, 136) in
  let a10 = chk_eq(a9, 7, 7007, 2) in

  // G2: valid v2.1 DVD-R (0x12=18), 1 session at 96, toff=120, buf_len=160 (8..13)
  let b0 = reset_state(a10) in
  let b1 = write_mds(b0, 2, 1, 18, 1, 96, 120) in
  let b2 = parse_mds(b1, 160) in
  let b3 = chk_eq(b2, 8, 7000, 0) in
  let b4 = chk_eq(b3, 9, 7008, 1) in
  let b5 = chk_eq(b4, 10, 7001, 201) in
  let b6 = chk_eq(b5, 11, 7002, 18) in
  let b7 = chk_eq(b6, 12, 7003, 1) in
  let b8 = chk_eq(b7, 13, 7006, 1) in

  // G3a: valid CD-RW (0x02=2) (14..15)
  let c0 = reset_state(b8) in
  let c1 = write_mds(c0, 1, 0, 2, 1, 88, 112) in
  let c2 = parse_mds(c1, 160) in
  let c3 = chk_eq(c2, 14, 7000, 0) in
  let c4 = chk_eq(c3, 15, 7002, 2) in

  // G3b: valid DVD (0x10=16) (16..17)
  let d0 = reset_state(c4) in
  let d1 = write_mds(d0, 2, 9, 16, 1, 88, 112) in
  let d2 = parse_mds(d1, 160) in
  let d3 = chk_eq(d2, 16, 7000, 0) in
  let d4 = chk_eq(d3, 17, 7002, 16) in

  // N1: truncated buf_len=87 (18..19)
  let n1a = reset_state(d4) in
  let n1b = parse_mds(n1a, 87) in
  let n1c = chk_eq(n1b, 18, 7000, 1) in
  let n1d = chk_eq(n1c, 19, 7008, 0) in

  // N2: bad signature byte (20..21)
  let n2a = reset_state(n1d) in
  let n2b = wb(write_mds(n2a, 1, 4, 0, 1, 88, 112), 0, 88) in
  let n2c = parse_mds(n2b, 160) in
  let n2d = chk_eq(n2c, 20, 7000, 2) in
  let n2e = chk_eq(n2d, 21, 7008, 0) in

  // N3: bad ver_major=3 (22..23)
  let n3a = reset_state(n2e) in
  let n3b = write_mds(n3a, 3, 0, 0, 1, 88, 112) in
  let n3c = parse_mds(n3b, 160) in
  let n3d = chk_eq(n3c, 22, 7000, 3) in
  let n3e = chk_eq(n3d, 23, 7008, 0) in

  // N4: bad ver_minor=10 (24..25)
  let n4a = reset_state(n3e) in
  let n4b = write_mds(n4a, 1, 10, 0, 1, 88, 112) in
  let n4c = parse_mds(n4b, 160) in
  let n4d = chk_eq(n4c, 24, 7000, 3) in
  let n4e = chk_eq(n4d, 25, 7008, 0) in

  // N5: invalid medium_type=3 (26..27)
  let n5a = reset_state(n4e) in
  let n5b = write_mds(n5a, 1, 4, 3, 1, 88, 112) in
  let n5c = parse_mds(n5b, 160) in
  let n5d = chk_eq(n5c, 26, 7000, 4) in
  let n5e = chk_eq(n5d, 27, 7008, 0) in

  // N6: num_sessions=0 (28..29)
  let n6a = reset_state(n5e) in
  let n6b = write_mds(n6a, 1, 4, 0, 0, 88, 112) in
  let n6c = parse_mds(n6b, 160) in
  let n6d = chk_eq(n6c, 28, 7000, 5) in
  let n6e = chk_eq(n6d, 29, 7008, 0) in

  // N7: num_sessions=100 (30..31)
  let n7a = reset_state(n6e) in
  let n7b = write_mds(n7a, 1, 4, 0, 100, 88, 112) in
  let n7c = parse_mds(n7b, 160) in
  let n7d = chk_eq(n7c, 30, 7000, 5) in
  let n7e = chk_eq(n7d, 31, 7008, 0) in

  // N8: session_blocks_offset < 88 (32..33)
  let n8a = reset_state(n7e) in
  let n8b = write_mds(n8a, 1, 4, 0, 1, 80, 112) in
  let n8c = parse_mds(n8b, 160) in
  let n8d = chk_eq(n8c, 32, 7000, 6) in
  let n8e = chk_eq(n8d, 33, 7008, 0) in

  // N9: track_blocks_offset bit-31 set (34..35)
  let n9a = reset_state(n8e) in
  let n9b = wb(write_mds(n9a, 1, 4, 0, 1, 88, 112), 87, 128) in
  let n9c = parse_mds(n9b, 160) in
  let n9d = chk_eq(n9c, 34, 7000, 6) in
  let n9e = chk_eq(n9d, 35, 7008, 0) in

  // N10: track_blocks_offset >= buf_len (36..37)
  let n10a = reset_state(n9e) in
  let n10b = write_mds(n10a, 1, 4, 0, 1, 88, 160) in
  let n10c = parse_mds(n10b, 160) in
  let n10d = chk_eq(n10c, 36, 7000, 6) in
  let n10e = chk_eq(n10d, 37, 7008, 0) in

  // N11: session table overflow (num_sessions=2, soff=88, buf_len=135) (38..39)
  let n11a = reset_state(n10e) in
  let n11b = write_mds(n11a, 1, 4, 0, 2, 88, 112) in
  let n11c = parse_mds(n11b, 135) in
  let n11d = chk_eq(n11c, 38, 7000, 7) in
  let n11e = chk_eq(n11d, 39, 7008, 0) in

  // N12: invalid session entry (num_nontrack_blocks > num_all_blocks) (40..41)
  let n12a = reset_state(n11e) in
  let n12b = write_session(write_mds(n12a, 1, 4, 0, 1, 88, 112), 88, 1, 2, 3, 1, 2) in
  let n12c = parse_mds(n12b, 160) in
  let n12d = chk_eq(n12c, 40, 7000, 8) in
  let n12e = chk_eq(n12d, 41, 7008, 0) in

  // N13: invalid track range (last_track < first_track) (42..43)
  let n13a = reset_state(n12e) in
  let n13b = write_session(write_mds(n13a, 1, 4, 0, 1, 88, 112), 88, 1, 3, 2, 5, 4) in
  let n13c = parse_mds(n13b, 160) in
  let n13d = chk_eq(n13c, 42, 7000, 9) in
  let n13e = chk_eq(n13d, 43, 7008, 0) in

  // Final summary snapshot from G1
  let f0 = reset_state(n13e) in
  let f1 = write_mds(f0, 1, 4, 0, 2, 88, 136) in
  let f2 = parse_mds(f1, 256) in
  let f3 = ws(f2, 7939, rs(f2, 7000)) in
  let f4 = ws(f3, 7940, rs(f3, 7008)) in
  let f5 = ws(f4, 7941, rs(f4, 7001)) in
  let f6 = ws(f5, 7942, rs(f5, 7002)) in
  ws(f6, 7943, rs(f6, 7003));

fn main(s:ints) -> ints = run_tests(s);
