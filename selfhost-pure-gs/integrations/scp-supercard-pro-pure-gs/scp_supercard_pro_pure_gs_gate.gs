// GS-CODE-PURE-GS-SCP-SUPERCARD-PRO-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for SuperCard Pro (.scp) 16-byte flux disk image header & track offset table.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..1023    : SCP header & track offset table byte buffer (1 byte per int)
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, revs, tbl_end, first_off)
//   7944..7987 : per-check flags (44 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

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

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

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

// --- Header writer ---
// "SCP": 83 67 80
fn write_scp_hdr(s:ints, ver:int, dtype:int, revs:int, st:int, et:int, flags:int, width:int, heads:int, res:int) -> ints =
  let s1 = wb(s, 0, 83) in
  let s2 = wb(s1, 1, 67) in
  let s3 = wb(s2, 2, 80) in
  let s4 = wb(s3, 3, ver) in
  let s5 = wb(s4, 4, dtype) in
  let s6 = wb(s5, 5, revs) in
  let s7 = wb(s6, 6, st) in
  let s8 = wb(s7, 7, et) in
  let s9 = wb(s8, 8, flags) in
  let s10 = wb(s9, 9, width) in
  let s11 = wb(s10, 10, heads) in
  let s12 = wb(s11, 11, res) in
  w_le32(s12, 12, 0);

fn write_trk_off(s:ints, idx:int, off:int) -> ints =
  w_le32(s, 16 + (idx * 4), off);

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  ws(s1, 7008, 0);

fn magic_ok(s:ints) -> int =
  ((rb(s, 0) == 83) && (rb(s, 1) == 67) && (rb(s, 2) == 80)) ? 1 : 0;

fn width_ok(w:int) -> int =
  ((w == 0) || (w == 8) || (w == 16)) ? 1 : 0;

fn check_track_one(s:ints, i:int, buf_len:int) -> ints =
  let tbl_end = rs(s, 7005) in
  let off = 16 + (i * 4) in
  (le32_hi_bad(s, off) == 1) ? fail_with(s, 9) :
  let toff = le32_pos(s, off) in
  (toff == 0) ? s :
  ((toff < tbl_end) || (toff >= buf_len)) ? fail_with(s, 9) :
  let prev = rs(s, 7007) in
  (prev == 0) ? ws(s, 7007, toff) : s;

fn track_step(s:ints, i:int, buf_len:int) -> ints =
  let err = rs(s, 7000) in
  let st = rs(s, 7003) in
  let et = rs(s, 7004) in
  ((err != 0) || (i < st) || (i > et)) ? s :
  check_track_one(s, i, buf_len);

fn parse_tracks(s:ints, buf_len:int, et:int) -> ints =
  let tbl_end = 16 + ((et + 1) * 4) in
  (buf_len < tbl_end) ? fail_with(s, 1) :
  let s1 = ws(s, 7005, tbl_end) in
  let s2 = iterate(track_step, 168, s1, buf_len) in
  (rs(s2, 7000) != 0) ? s2 :
  ws(s2, 7008, 1);

fn parse_scp(s:ints, buf_len:int) -> ints =
  (buf_len < 16) ? fail_with(s, 1) :
  (magic_ok(s) == 0) ? fail_with(s, 2) :
  let ver = rb(s, 3) in
  let revs = rb(s, 5) in
  let st = rb(s, 6) in
  let et = rb(s, 7) in
  let flags = rb(s, 8) in
  let width = rb(s, 9) in
  let heads = rb(s, 10) in
  let res = rb(s, 11) in
  ((revs < 1) || (revs > 5)) ? fail_with(s, 3) :
  ((st > 167) || (et > 167) || (st > et)) ? fail_with(s, 4) :
  ((flags & 192) != 0) ? fail_with(s, 5) :
  (width_ok(width) == 0) ? fail_with(s, 6) :
  (heads > 2) ? fail_with(s, 7) :
  (res > 10) ? fail_with(s, 8) :
  let s1 = ws(s, 7001, ver) in
  let s2 = ws(s1, 7002, revs) in
  let s3 = ws(s2, 7003, st) in
  let s4 = ws(s3, 7004, et) in
  let s5 = ws(s4, 7006, heads) in
  parse_tracks(s5, buf_len, et);

// --- 44 Self-test vectors ---
fn run_tests(s:ints) -> ints =
  let s0 = ws(ws(ws(s, 7936, 44), 7937, 0), 7938, 0) in

  // G1: valid .scp (ver=25, revs=2, tracks=0..3, tbl_end=32, flags=1, width=0, heads=0, res=0, t0=64, t3=128) (0..7)
  let a0 = reset_state(s0) in
  let a1 = write_scp_hdr(a0, 25, 0, 2, 0, 3, 1, 0, 0, 0) in
  let a2 = write_trk_off(write_trk_off(a1, 0, 64), 3, 128) in
  let a3 = parse_scp(a2, 256) in
  let a4 = chk_eq(a3, 0, 7000, 0) in
  let a5 = chk_eq(a4, 1, 7008, 1) in
  let a6 = chk_eq(a5, 2, 7001, 25) in
  let a7 = chk_eq(a6, 3, 7002, 2) in
  let a8 = chk_eq(a7, 4, 7003, 0) in
  let a9 = chk_eq(a8, 5, 7004, 3) in
  let a10 = chk_eq(a9, 6, 7005, 32) in
  let a11 = chk_eq(a10, 7, 7007, 64) in

  // G2: valid .scp (ver=34, revs=5, tracks=2..5, tbl_end=40, flags=63, width=8, heads=2, res=10, t2=40) (8..13)
  let b0 = reset_state(a11) in
  let b1 = write_scp_hdr(b0, 34, 4, 5, 2, 5, 63, 8, 2, 10) in
  let b2 = write_trk_off(b1, 2, 40) in
  let b3 = parse_scp(b2, 128) in
  let b4 = chk_eq(b3, 8, 7000, 0) in
  let b5 = chk_eq(b4, 9, 7008, 1) in
  let b6 = chk_eq(b5, 10, 7002, 5) in
  let b7 = chk_eq(b6, 11, 7005, 40) in
  let b8 = chk_eq(b7, 12, 7006, 2) in
  let b9 = chk_eq(b8, 13, 7007, 40) in

  // G3: valid width=16, revs=1, heads=1, tracks=0..0, all zero offsets (14..17)
  let c0 = reset_state(b9) in
  let c1 = write_scp_hdr(c0, 16, 0, 1, 0, 0, 0, 16, 1, 0) in
  let c2 = parse_scp(c1, 20) in
  let c3 = chk_eq(c2, 14, 7000, 0) in
  let c4 = chk_eq(c3, 15, 7008, 1) in
  let c5 = chk_eq(c4, 16, 7005, 20) in
  let c6 = chk_eq(c5, 17, 7007, 0) in

  // N1: truncated buf_len=15 (18..19)
  let n1a = reset_state(c6) in
  let n1b = parse_scp(n1a, 15) in
  let n1c = chk_eq(n1b, 18, 7000, 1) in
  let n1d = chk_eq(n1c, 19, 7008, 0) in

  // N2: table truncated (end_track=3 needs 32, buf_len=31) (20..21)
  let n2a = reset_state(n1d) in
  let n2b = write_scp_hdr(n2a, 25, 0, 1, 0, 3, 0, 0, 0, 0) in
  let n2c = parse_scp(n2b, 31) in
  let n2d = chk_eq(n2c, 20, 7000, 1) in
  let n2e = chk_eq(n2d, 21, 7008, 0) in

  // N3: bad magic "SCX" (22..23)
  let n3a = reset_state(n2e) in
  let n3b = wb(write_scp_hdr(n3a, 25, 0, 1, 0, 0, 0, 0, 0, 0), 2, 88) in
  let n3c = parse_scp(n3b, 32) in
  let n3d = chk_eq(n3c, 22, 7000, 2) in
  let n3e = chk_eq(n3d, 23, 7008, 0) in

  // N4: num_revolutions=0 (24..25)
  let n4a = reset_state(n3e) in
  let n4b = write_scp_hdr(n4a, 25, 0, 0, 0, 0, 0, 0, 0, 0) in
  let n4c = parse_scp(n4b, 32) in
  let n4d = chk_eq(n4c, 24, 7000, 3) in
  let n4e = chk_eq(n4d, 25, 7008, 0) in

  // N5: num_revolutions=6 (26..27)
  let n5a = reset_state(n4e) in
  let n5b = write_scp_hdr(n5a, 25, 0, 6, 0, 0, 0, 0, 0, 0) in
  let n5c = parse_scp(n5b, 32) in
  let n5d = chk_eq(n5c, 26, 7000, 3) in
  let n5e = chk_eq(n5d, 27, 7008, 0) in

  // N6: start_track > end_track (28..29)
  let n6a = reset_state(n5e) in
  let n6b = write_scp_hdr(n6a, 25, 0, 1, 5, 3, 0, 0, 0, 0) in
  let n6c = parse_scp(n6b, 64) in
  let n6d = chk_eq(n6c, 28, 7000, 4) in
  let n6e = chk_eq(n6d, 29, 7008, 0) in

  // N7: end_track=168 (30..31)
  let n7a = reset_state(n6e) in
  let n7b = write_scp_hdr(n7a, 25, 0, 1, 0, 168, 0, 0, 0, 0) in
  let n7c = parse_scp(n7b, 800) in
  let n7d = chk_eq(n7c, 30, 7000, 4) in
  let n7e = chk_eq(n7d, 31, 7008, 0) in

  // N8: reserved flag bit set (flags=0x40=64) (32..33)
  let n8a = reset_state(n7e) in
  let n8b = write_scp_hdr(n8a, 25, 0, 1, 0, 0, 64, 0, 0, 0) in
  let n8c = parse_scp(n8b, 32) in
  let n8d = chk_eq(n8c, 32, 7000, 5) in
  let n8e = chk_eq(n8d, 33, 7008, 0) in

  // N9: invalid bit_cell_width=12 (34..35)
  let n9a = reset_state(n8e) in
  let n9b = write_scp_hdr(n9a, 25, 0, 1, 0, 0, 0, 12, 0, 0) in
  let n9c = parse_scp(n9b, 32) in
  let n9d = chk_eq(n9c, 34, 7000, 6) in
  let n9e = chk_eq(n9d, 35, 7008, 0) in

  // N10: invalid heads=3 (36..37)
  let n10a = reset_state(n9e) in
  let n10b = write_scp_hdr(n10a, 25, 0, 1, 0, 0, 0, 0, 3, 0) in
  let n10c = parse_scp(n10b, 32) in
  let n10d = chk_eq(n10c, 36, 7000, 7) in
  let n10e = chk_eq(n10d, 37, 7008, 0) in

  // N11: invalid resolution=11 (38..39)
  let n11a = reset_state(n10e) in
  let n11b = write_scp_hdr(n11a, 25, 0, 1, 0, 0, 0, 0, 0, 11) in
  let n11c = parse_scp(n11b, 32) in
  let n11d = chk_eq(n11c, 38, 7000, 8) in
  let n11e = chk_eq(n11d, 39, 7008, 0) in

  // N12: track offset < tbl_end (t0=20 < 32) (40..41)
  let n12a = reset_state(n11e) in
  let n12b = write_trk_off(write_scp_hdr(n12a, 25, 0, 1, 0, 3, 0, 0, 0, 0), 0, 20) in
  let n12c = parse_scp(n12b, 64) in
  let n12d = chk_eq(n12c, 40, 7000, 9) in
  let n12e = chk_eq(n12d, 41, 7008, 0) in

  // N13: track offset bit-31 set (42..43)
  let n13a = reset_state(n12e) in
  let n13b = wb(write_scp_hdr(n13a, 25, 0, 1, 0, 3, 0, 0, 0, 0), 19, 128) in
  let n13c = parse_scp(n13b, 64) in
  let n13d = chk_eq(n13c, 42, 7000, 9) in
  let n13e = chk_eq(n13d, 43, 7008, 0) in

  // Final summary snapshot from G1
  let f0 = reset_state(n13e) in
  let f1 = write_scp_hdr(f0, 25, 0, 2, 0, 3, 1, 0, 0, 0) in
  let f2 = write_trk_off(write_trk_off(f1, 0, 64), 3, 128) in
  let f3 = parse_scp(f2, 256) in
  let f4 = ws(f3, 7939, rs(f3, 7000)) in
  let f5 = ws(f4, 7940, rs(f4, 7008)) in
  let f6 = ws(f5, 7941, rs(f5, 7002)) in
  let f7 = ws(f6, 7942, rs(f6, 7005)) in
  ws(f7, 7943, rs(f7, 7007));

fn main(s:ints) -> ints = run_tests(s);
