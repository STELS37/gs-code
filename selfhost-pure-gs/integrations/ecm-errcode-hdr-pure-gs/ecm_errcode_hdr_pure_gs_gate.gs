// GS-CODE-PURE-GS-ECM-ERRCODE-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for ECM (Error Code Modeler .ecm) 4-byte header & block-type run stream framing.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..2559    : ECM stream input byte buffer (1 byte per int)
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, runs, payload, final_pos)
//   7944..7987 : per-check flags (44 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 2560, s, 0) in
  let s2 = ws(s1, 7000, 0) in
  let s3 = ws(s2, 7001, 0) in
  let s4 = ws(s3, 7002, 0) in
  let s5 = ws(s4, 7003, 0) in
  let s6 = ws(s5, 7004, 0) in
  let s7 = ws(s6, 7005, 0) in
  let s8 = ws(s7, 7006, 0) in
  let s9 = ws(s8, 7007, 4) in
  ws(s9, 7008, 0);

fn write_ecm_magic(s:ints) -> ints =
  let s1 = wb(s, 0, 69) in
  let s2 = wb(s1, 1, 67) in
  let s3 = wb(s2, 2, 77) in
  wb(s3, 3, 0);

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

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  let s2 = ws(s1, 7006, 1) in
  ws(s2, 7008, 0);

fn magic_ok(s:ints) -> int =
  ((rb(s, 0) == 69) && (rb(s, 1) == 67) && (rb(s, 2) == 77) && (rb(s, 3) == 0)) ? 1 : 0;

fn unit_bytes(rtype:int) -> int =
  (rtype == 0) ? 1 :
  (rtype == 1) ? 2048 :
  (rtype == 2) ? 2052 : 2324;

fn apply_run(s:ints, run_idx:int, rtype:int, count:int, next_pos:int, buf_len:int) -> ints =
  let ub = unit_bytes(rtype) in
  let max_count = buf_len / ub in
  (count > max_count) ? fail_with(s, 5) :
  let payload = count * ub in
  (payload > (buf_len - next_pos)) ? fail_with(s, 5) :
  let s1 = ws(s, 7001, run_idx + 1) in
  let s2 = ws(s1, 7002, rs(s1, 7002) + payload) in
  let s3 = ws(s2, 7003, rtype) in
  ws(s3, 7007, next_pos + payload);

fn finish_varint(s:ints, run_idx:int, rtype:int, val:int, next_pos:int, buf_len:int) -> ints =
  (val > 65534) ? fail_with(s, 4) :
  let count = val + 1 in
  apply_run(s, run_idx, rtype, count, next_pos, buf_len);

fn varint_b3(s:ints, run_idx:int, rtype:int, acc:int, pos:int, buf_len:int) -> ints =
  (pos >= buf_len) ? fail_with(s, 3) :
  let b = rb(s, pos) in
  ((b & 128) != 0) ? fail_with(s, 4) :
  finish_varint(s, run_idx, rtype, acc + ((b & 127) * 524288), pos + 1, buf_len);

fn varint_b2(s:ints, run_idx:int, rtype:int, acc:int, pos:int, buf_len:int) -> ints =
  (pos >= buf_len) ? fail_with(s, 3) :
  let b = rb(s, pos) in
  let nacc = acc + ((b & 127) * 4096) in
  ((b & 128) != 0) ? varint_b3(s, run_idx, rtype, nacc, pos + 1, buf_len) :
  finish_varint(s, run_idx, rtype, nacc, pos + 1, buf_len);

fn varint_b1(s:ints, run_idx:int, rtype:int, acc:int, pos:int, buf_len:int) -> ints =
  (pos >= buf_len) ? fail_with(s, 3) :
  let b = rb(s, pos) in
  let nacc = acc + ((b & 127) * 32) in
  ((b & 128) != 0) ? varint_b2(s, run_idx, rtype, nacc, pos + 1, buf_len) :
  finish_varint(s, run_idx, rtype, nacc, pos + 1, buf_len);

fn walk_one_run(s:ints, run_idx:int, buf_len:int) -> ints =
  let pos = rs(s, 7007) in
  (pos >= buf_len) ? fail_with(s, 6) :
  let b0 = rb(s, pos) in
  let rtype = b0 & 3 in
  let lo = (b0 / 4) & 31 in
  let cont = (b0 & 128) != 0 ? 1 : 0 in
  ((b0 == 0)) ? ws(ws(ws(s, 7005, 1), 7006, 1), 7007, pos + 1) :
  (cont == 1) ? varint_b1(s, run_idx, rtype, lo, pos + 1, buf_len) :
  finish_varint(s, run_idx, rtype, lo, pos + 1, buf_len);

fn run_step(s:ints, i:int, buf_len:int) -> ints =
  let done = rs(s, 7006) in
  (done != 0) ? s : walk_one_run(s, i, buf_len);

fn check_trailer(s:ints, buf_len:int) -> ints =
  (rs(s, 7000) != 0) ? s :
  (rs(s, 7005) != 1) ? fail_with(s, 6) :
  let pos = rs(s, 7007) in
  (pos + 4 > buf_len) ? fail_with(s, 7) :
  (pos + 4 < buf_len) ? fail_with(s, 8) :
  let s1 = ws(s, 7004, pos + 4) in
  ws(s1, 7008, 1);

fn parse_ecm(s:ints, buf_len:int) -> ints =
  (buf_len < 9) ? fail_with(s, 1) :
  (magic_ok(s) == 0) ? fail_with(s, 2) :
  let s1 = iterate(run_step, 16, s, buf_len) in
  check_trailer(s1, buf_len);

// --- 44 Self-test vectors ---
fn run_tests(s:ints) -> ints =
  let s0 = ws(ws(ws(s, 7936, 44), 7937, 0), 7938, 0) in

  // G1: valid empty ECM stream ("ECM\x00" + 0x00 + 4B EDC, buf_len=9) (0..5)
  let a0 = reset_state(s0) in
  let a1 = wb(write_ecm_magic(a0), 4, 0) in
  let a2 = parse_ecm(a1, 9) in
  let a3 = chk_eq(a2, 0, 7000, 0) in
  let a4 = chk_eq(a3, 1, 7008, 1) in
  let a5 = chk_eq(a4, 2, 7001, 0) in
  let a6 = chk_eq(a5, 3, 7002, 0) in
  let a7 = chk_eq(a6, 4, 7005, 1) in
  let a8 = chk_eq(a7, 5, 7004, 9) in

  // G2: valid single raw run (type=0, count=5 -> b0=4*4=16, buf_len=15) (6..11)
  let b0 = reset_state(a8) in
  let b1 = wb(wb(write_ecm_magic(b0), 4, 16), 10, 0) in
  let b2 = parse_ecm(b1, 15) in
  let b3 = chk_eq(b2, 6, 7000, 0) in
  let b4 = chk_eq(b3, 7, 7008, 1) in
  let b5 = chk_eq(b4, 8, 7001, 1) in
  let b6 = chk_eq(b5, 9, 7002, 5) in
  let b7 = chk_eq(b6, 10, 7003, 0) in
  let b8 = chk_eq(b7, 11, 7004, 15) in

  // G3: valid multi-byte varint raw run (val=32 -> count=33; b0=0x80=128, b1=1) (12..15)
  let c0 = reset_state(b8) in
  let c1 = wb(wb(wb(write_ecm_magic(c0), 4, 128), 5, 1), 39, 0) in
  let c2 = parse_ecm(c1, 44) in
  let c3 = chk_eq(c2, 12, 7000, 0) in
  let c4 = chk_eq(c3, 13, 7008, 1) in
  let c5 = chk_eq(c4, 14, 7001, 1) in
  let c6 = chk_eq(c5, 15, 7002, 33) in

  // G4: valid Mode 1 (type=1, count=1, 2048 bytes, buf_len=2058) (16..17)
  let d0 = reset_state(c6) in
  let d1 = wb(wb(write_ecm_magic(d0), 4, 1), 2053, 0) in
  let d2 = parse_ecm(d1, 2058) in
  let d3 = chk_eq(d2, 16, 7000, 0) in
  let d4 = chk_eq(d3, 17, 7002, 2048) in

  // G5: valid Mode 2 Form 1 (type=2, count=1, 2052 bytes, buf_len=2062) (18..19)
  let e0 = reset_state(d4) in
  let e1 = wb(wb(write_ecm_magic(e0), 4, 2), 2057, 0) in
  let e2 = parse_ecm(e1, 2062) in
  let e3 = chk_eq(e2, 18, 7000, 0) in
  let e4 = chk_eq(e3, 19, 7002, 2052) in

  // G6: valid Mode 2 Form 2 (type=3, count=1, 2324 bytes, buf_len=2334) (20..21)
  let g0 = reset_state(e4) in
  let g1 = wb(wb(write_ecm_magic(g0), 4, 3), 2329, 0) in
  let g2 = parse_ecm(g1, 2334) in
  let g3 = chk_eq(g2, 20, 7000, 0) in
  let g4 = chk_eq(g3, 21, 7002, 2324) in

  // G7: valid 2-run mixed (raw 3 -> b0=8, then Mode 1 count=1 -> b0=1, buf_len=2062) (22..23)
  let m0 = reset_state(g4) in
  let m1 = wb(wb(wb(write_ecm_magic(m0), 4, 8), 8, 1), 2057, 0) in
  let m2 = parse_ecm(m1, 2062) in
  let m3 = chk_eq(m2, 22, 7000, 0) in
  let m4 = chk_eq(m3, 23, 7001, 2) in

  // N1: truncated buf_len=8 (24..25)
  let n1a = reset_state(m4) in
  let n1b = write_ecm_magic(n1a) in
  let n1c = parse_ecm(n1b, 8) in
  let n1d = chk_eq(n1c, 24, 7000, 1) in
  let n1e = chk_eq(n1d, 25, 7008, 0) in

  // N2: bad magic "ECX\x00" (26..27)
  let n2a = reset_state(n1e) in
  let n2b = wb(write_ecm_magic(n2a), 2, 88) in
  let n2c = parse_ecm(n2b, 9) in
  let n2d = chk_eq(n2c, 26, 7000, 2) in
  let n2e = chk_eq(n2d, 27, 7008, 0) in

  // N3: bad magic 4th byte "ECM\x01" (28..29)
  let n3a = reset_state(n2e) in
  let n3b = wb(write_ecm_magic(n3a), 3, 1) in
  let n3c = parse_ecm(n3b, 9) in
  let n3d = chk_eq(n3c, 28, 7000, 2) in
  let n3e = chk_eq(n3d, 29, 7008, 0) in

  // N4: truncated varint continuation (b0=0x80 at pos 4, next=128 at pos 5..8 EOF) (30..31)
  let n4a = reset_state(n3e) in
  let n4b = wb(wb(wb(wb(write_ecm_magic(n4a), 4, 128), 5, 128), 6, 128), 7, 128) in
  let n4c = parse_ecm(n4b, 9) in
  let n4d = chk_eq(n4c, 30, 7000, 4) in
  let n4e = chk_eq(n4d, 31, 7008, 0) in

  // N5: truncated varint at pos 9 (b0=0x80, buf_len=5 -> Wait buf_len>=9 so put raw 4 at pos 4..8, then b0=0x80 at pos 9 EOF!) (32..33)
  let n5a = reset_state(n4e) in
  let n5b = wb(wb(write_ecm_magic(n5a), 4, 12), 9, 128) in
  let n5c = parse_ecm(n5b, 10) in
  let n5d = chk_eq(n5c, 32, 7000, 3) in
  let n5e = chk_eq(n5d, 33, 7008, 0) in

  // N6: raw payload overflow (count=11 -> b0=40, buf_len=15 < 4+1+11) (34..35)
  let n6a = reset_state(n5e) in
  let n6b = wb(write_ecm_magic(n6a), 4, 40) in
  let n6c = parse_ecm(n6b, 15) in
  let n6d = chk_eq(n6c, 34, 7000, 5) in
  let n6e = chk_eq(n6d, 35, 7008, 0) in

  // N7: missing terminator (raw count=2 -> b0=4, payload at 5..6, EOF at 7 -> buf_len=9 -> raw count=4 -> b0=12, payload 5..8 EOF at 9) (36..37)
  let n7a = reset_state(n6e) in
  let n7b = wb(write_ecm_magic(n7a), 4, 12) in
  let n7c = parse_ecm(n7b, 9) in
  let n7d = chk_eq(n7c, 36, 7000, 6) in
  let n7e = chk_eq(n7d, 37, 7008, 0) in

  // N8: truncated trailing EDC (raw count=2 -> b0=4, payload 5..6, term 0 at 7, only 3 EDC bytes -> buf_len=11) (38..39)
  let n8a = reset_state(n7e) in
  let n8b = wb(wb(write_ecm_magic(n8a), 4, 4), 7, 0) in
  let n8c = parse_ecm(n8b, 11) in
  let n8d = chk_eq(n8c, 38, 7000, 7) in
  let n8e = chk_eq(n8d, 39, 7008, 0) in

  // N9: trailing garbage after EDC (empty ECM + 5 bytes, buf_len=10) (40..41)
  let n9a = reset_state(n8e) in
  let n9b = wb(write_ecm_magic(n9a), 4, 0) in
  let n9c = parse_ecm(n9b, 10) in
  let n9d = chk_eq(n9c, 40, 7000, 8) in
  let n9e = chk_eq(n9d, 41, 7008, 0) in

  // N10: Mode 1 payload overflow (type=1, count=1, buf_len=100) (42..43)
  let n10a = reset_state(n9e) in
  let n10b = wb(write_ecm_magic(n10a), 4, 1) in
  let n10c = parse_ecm(n10b, 100) in
  let n10d = chk_eq(n10c, 42, 7000, 5) in
  let n10e = chk_eq(n10d, 43, 7008, 0) in

  // Final summary snapshot from G2
  let f0 = reset_state(n10e) in
  let f1 = wb(wb(write_ecm_magic(f0), 4, 16), 10, 0) in
  let f2 = parse_ecm(f1, 15) in
  let f3 = ws(f2, 7939, rs(f2, 7000)) in
  let f4 = ws(f3, 7940, rs(f3, 7008)) in
  let f5 = ws(f4, 7941, rs(f4, 7001)) in
  let f6 = ws(f5, 7942, rs(f5, 7002)) in
  ws(f6, 7943, rs(f6, 7004));

fn main(s:ints) -> ints = run_tests(s);
