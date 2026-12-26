// GS-CODE-PURE-GS-BSP-SOURCE-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Valve Source Engine VBSP (.bsp) 1036-byte map header.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..1035    : VBSP header input byte buffer (1 byte per int)
//   7000..7008 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, magic, version, non_empty)
//   7944..7986 : per-check flags (43 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 1036, s, 0) in
  let s2 = ws(s1, 7000, 0) in
  let s3 = ws(s2, 7001, 0) in
  let s4 = ws(s3, 7002, 0) in
  let s5 = ws(s4, 7003, 0) in
  let s6 = ws(s5, 7004, 0) in
  let s7 = ws(s6, 7005, 0) in
  let s8 = ws(s7, 7006, 0) in
  let s9 = ws(s8, 7007, -1) in
  ws(s9, 7008, 0);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

// "VBSP": 86 66 83 80
fn write_vbsp_hdr(s:ints, ver:int, map_rev:int) -> ints =
  let s1 = wb(s, 0, 86) in
  let s2 = wb(s1, 1, 66) in
  let s3 = wb(s2, 2, 83) in
  let s4 = wb(s3, 3, 80) in
  let s5 = w_le32(s4, 4, ver) in
  w_le32(s5, 1032, map_rev);

fn write_lump(s:ints, idx:int, ofs:int, len:int, lver:int) -> ints =
  let off = 8 + (idx * 16) in
  let s1 = w_le32(s, off, ofs) in
  let s2 = w_le32(s1, off + 4, len) in
  let s3 = w_le32(s2, off + 8, lver) in
  w_le32(s3, off + 12, 0);

fn le32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536) + (rb(s, off + 3) * 16777216);

// --- Check helpers (single-use linear state) ---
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
  ws(s1, 7008, 0);

fn fail_lump(s:ints, code:int, idx:int) -> ints =
  let s1 = ws(s, 7007, idx) in
  fail_with(s1, code);

fn magic_ok(s:ints) -> int =
  ((rb(s, 0) == 86) && (rb(s, 1) == 66) && (rb(s, 2) == 83) && (rb(s, 3) == 80)) ? 1 : 0;

fn sum_lump_step(s:ints, i:int, _arg:int) -> ints =
  let err = rs(s, 7000) in
  let off = 8 + (i * 16) in
  let ofs = le32_pos(s, off) in
  let len = le32_pos(s, off + 4) in
  let end = ofs + len in
  let c = (i == 0) ? 0 : rs(s, 7004) in
  let m = (i == 0) ? 0 : rs(s, 7005) in
  let t = (i == 0) ? 0 : rs(s, 7006) in
  let active = ((err == 0) && (len > 0)) ? 1 : 0 in
  let nm = ((active == 1) && (end > m)) ? end : m in
  let s1 = ws(s, 7004, c + active) in
  let s2 = ws(s1, 7005, nm) in
  ws(s2, 7006, t + (active * len));

fn check_lump_bounds(s:ints, idx:int, ofs:int, len:int, buf_len:int) -> ints =
  (len == 0) ? s :
  (ofs < 1036) ? fail_lump(s, 7, idx) :
  (len > (buf_len - ofs)) ? fail_lump(s, 8, idx) :
  s;

fn check_lump_one(s:ints, idx:int, buf_len:int) -> ints =
  let off = 8 + (idx * 16) in
  ((le32_hi_bad(s, off) == 1) || (le32_hi_bad(s, off + 4) == 1) || (le32_hi_bad(s, off + 8) == 1))
    ? fail_lump(s, 5, idx) :
  let ofs = le32_pos(s, off) in
  let len = le32_pos(s, off + 4) in
  let lver = le32_pos(s, off + 8) in
  (lver > 10) ? fail_lump(s, 6, idx) :
  check_lump_bounds(s, idx, ofs, len, buf_len);

fn lump_step(s:ints, i:int, buf_len:int) -> ints =
  let err = rs(s, 7000) in
  (err == 0) ? check_lump_one(s, i, buf_len) : s;

fn parse_lumps(s:ints, buf_len:int) -> ints =
  let s1 = iterate(lump_step, 64, s, buf_len) in
  let s2 = iterate(sum_lump_step, 64, s1, 0) in
  let err = rs(s2, 7000) in
  let cnt = rs(s2, 7004) in
  (err != 0) ? s2 :
  (cnt < 1) ? fail_with(s2, 9) :
  ws(s2, 7008, 1);

fn parse_rev_and_lumps(s:ints, buf_len:int) -> ints =
  (le32_hi_bad(s, 1032) == 1) ? fail_with(s, 4) :
  let rev = le32_pos(s, 1032) in
  let s1 = ws(s, 7003, rev) in
  parse_lumps(s1, buf_len);

fn parse_version(s:ints, buf_len:int) -> ints =
  (le32_hi_bad(s, 4) == 1) ? fail_with(s, 3) :
  let ver = le32_pos(s, 4) in
  let s1 = ws(s, 7002, ver) in
  ((ver < 19) || (ver > 21)) ? fail_with(s1, 3) :
  parse_rev_and_lumps(s1, buf_len);

fn parse_vbsp_hdr(s:ints, buf_len:int) -> ints =
  let s1 = ws(s, 7001, buf_len) in
  (buf_len < 1036) ? fail_with(s1, 1) :
  (magic_ok(s1) == 0) ? fail_with(s1, 2) :
  parse_version(s1, buf_len);

// --- Test Groups ---
// G1: Valid v19 single lump (ofs=1036, len=64, ver=0, mapRev=1, buf_len=1100) — checks 0..7
fn run_g1(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_vbsp_hdr(s0, 19, 1) in
  let s2 = write_lump(s1, 0, 1036, 64, 0) in
  let s3 = parse_vbsp_hdr(s2, 1100) in
  let c0 = chk_eq(s3, 0, 7008, 1) in
  let c1 = chk_eq(c0, 1, 7000, 0) in
  let c2 = chk_eq(c1, 2, 7002, 19) in
  let c3 = chk_eq(c2, 3, 7003, 1) in
  let c4 = chk_eq(c3, 4, 7004, 1) in
  let c5 = chk_eq(c4, 5, 7005, 1100) in
  let c6 = chk_eq(c5, 6, 7006, 64) in
  chk_eq(c6, 7, 7007, -1);

// G2: Valid v20 two lumps — checks 8..14
fn run_g2(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_vbsp_hdr(s0, 20, 42) in
  let s2 = write_lump(s1, 0, 1036, 64, 1) in
  let s3 = write_lump(s2, 10, 1100, 128, 2) in
  let s4 = parse_vbsp_hdr(s3, 1228) in
  let c0 = chk_eq(s4, 8, 7008, 1) in
  let c1 = chk_eq(c0, 9, 7002, 20) in
  let c2 = chk_eq(c1, 10, 7003, 42) in
  let c3 = chk_eq(c2, 11, 7004, 2) in
  let c4 = chk_eq(c3, 12, 7005, 1228) in
  let c5 = chk_eq(c4, 13, 7006, 192) in
  chk_eq(c5, 14, 7000, 0);

// G3: Valid v21 max lump_version=10 on lump 63 — checks 15..20
fn run_g3(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_vbsp_hdr(s0, 21, 7) in
  let s2 = write_lump(s1, 63, 2048, 256, 10) in
  let s3 = parse_vbsp_hdr(s2, 2304) in
  let c0 = chk_eq(s3, 15, 7008, 1) in
  let c1 = chk_eq(c0, 16, 7002, 21) in
  let c2 = chk_eq(c1, 17, 7003, 7) in
  let c3 = chk_eq(c2, 18, 7004, 1) in
  let c4 = chk_eq(c3, 19, 7005, 2304) in
  chk_eq(c4, 20, 7006, 256);

// G4: Valid v20 with empty lump 0 (ofs=0, len=0) + non-empty lump 1 — checks 21..24
fn run_g4(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_vbsp_hdr(s0, 20, 5) in
  let s2 = write_lump(s1, 0, 0, 0, 0) in
  let s3 = write_lump(s2, 1, 1036, 100, 0) in
  let s4 = parse_vbsp_hdr(s3, 1200) in
  let c0 = chk_eq(s4, 21, 7008, 1) in
  let c1 = chk_eq(c0, 22, 7004, 1) in
  let c2 = chk_eq(c1, 23, 7005, 1136) in
  chk_eq(c2, 24, 7006, 100);

fn build_min_bsp(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_vbsp_hdr(s0, 20, 1) in
  write_lump(s1, 0, 1036, 64, 0);

// Negative tests 25..30
fn run_neg_a(s:ints) -> ints =
  let a0 = build_min_bsp(s) in
  let a1 = parse_vbsp_hdr(a0, 1035) in
  let c25 = chk_eq(a1, 25, 7000, 1) in
  let b0 = reset_state(c25) in
  let b1 = parse_vbsp_hdr(b0, 0) in
  let c26 = chk_eq(b1, 26, 7000, 1) in
  let d0 = build_min_bsp(c26) in
  let d1 = wb(d0, 0, 88) in
  let d2 = parse_vbsp_hdr(d1, 1100) in
  let c27 = chk_eq(d2, 27, 7000, 2) in
  let e0 = build_min_bsp(c27) in
  let e1 = wb(e0, 3, 81) in
  let e2 = parse_vbsp_hdr(e1, 1100) in
  let c28 = chk_eq(e2, 28, 7000, 2) in
  let f0 = build_min_bsp(c28) in
  let f1 = w_le32(f0, 4, 18) in
  let f2 = parse_vbsp_hdr(f1, 1100) in
  let c29 = chk_eq(f2, 29, 7000, 3) in
  let g0 = build_min_bsp(c29) in
  let g1 = w_le32(g0, 4, 22) in
  let g2 = parse_vbsp_hdr(g1, 1100) in
  chk_eq(g2, 30, 7000, 3);

// Negative tests 31..36
fn run_neg_b(s:ints) -> ints =
  let a0 = build_min_bsp(s) in
  let a1 = wb(a0, 7, 128) in
  let a2 = parse_vbsp_hdr(a1, 1100) in
  let c31 = chk_eq(a2, 31, 7000, 3) in
  let b0 = build_min_bsp(c31) in
  let b1 = wb(b0, 1035, 128) in
  let b2 = parse_vbsp_hdr(b1, 1100) in
  let c32 = chk_eq(b2, 32, 7000, 4) in
  let d0 = build_min_bsp(c32) in
  let d1 = wb(d0, 11, 128) in
  let d2 = parse_vbsp_hdr(d1, 1100) in
  let c33 = chk_eq(d2, 33, 7000, 5) in
  let e0 = build_min_bsp(c33) in
  let e1 = wb(e0, 15, 128) in
  let e2 = parse_vbsp_hdr(e1, 1100) in
  let c34 = chk_eq(e2, 34, 7000, 5) in
  let f0 = build_min_bsp(c34) in
  let f1 = wb(f0, 19, 128) in
  let f2 = parse_vbsp_hdr(f1, 1100) in
  let c35 = chk_eq(f2, 35, 7000, 5) in
  let g0 = build_min_bsp(c35) in
  let g1 = write_lump(g0, 0, 1036, 64, 11) in
  let g2 = parse_vbsp_hdr(g1, 1100) in
  chk_eq(g2, 36, 7000, 6);

// Negative tests 37..42
fn run_neg_c(s:ints) -> ints =
  let a0 = build_min_bsp(s) in
  let a1 = write_lump(a0, 0, 1035, 64, 0) in
  let a2 = parse_vbsp_hdr(a1, 1100) in
  let c37 = chk_eq(a2, 37, 7000, 7) in
  let b0 = build_min_bsp(c37) in
  let b1 = write_lump(b0, 0, 0, 64, 0) in
  let b2 = parse_vbsp_hdr(b1, 1100) in
  let c38 = chk_eq(b2, 38, 7000, 7) in
  let d0 = build_min_bsp(c38) in
  let d1 = write_lump(d0, 0, 1036, 65, 0) in
  let d2 = parse_vbsp_hdr(d1, 1100) in
  let c39 = chk_eq(d2, 39, 7000, 8) in
  let e0 = build_min_bsp(c39) in
  let e1 = write_lump(e0, 63, 1036, 100, 0) in
  let e2 = parse_vbsp_hdr(e1, 1100) in
  let c40 = chk_eq(e2, 40, 7000, 8) in
  let f0 = reset_state(c40) in
  let f1 = write_vbsp_hdr(f0, 20, 1) in
  let f2 = parse_vbsp_hdr(f1, 1100) in
  let c41 = chk_eq(f2, 41, 7000, 9) in
  let g0 = build_min_bsp(c41) in
  let g1 = write_lump(g0, 63, 1036, 64, 11) in
  let g2 = parse_vbsp_hdr(g1, 1100) in
  chk_eq(g2, 42, 7000, 6);

fn write_summary(s:ints) -> ints =
  let err = rs(s, 7000) in
  let ok = rs(s, 7008) in
  let ver = rs(s, 7002) in
  let cnt = rs(s, 7004) in
  let s1 = ws(s, 7936, 43) in
  let s2 = ws(s1, 7939, err) in
  let s3 = ws(s2, 7940, ok) in
  let s4 = ws(s3, 7941, 1447187280) in
  let s5 = ws(s4, 7942, ver) in
  ws(s5, 7943, cnt);

fn main(s:ints) -> ints =
  let s0 = ws(s, 7937, 0) in
  let s1 = ws(s0, 7938, 0) in
  let s2 = run_g1(s1) in
  let s3 = run_g2(s2) in
  let s4 = run_g3(s3) in
  let s5 = run_g4(s4) in
  let s6 = run_neg_a(s5) in
  let s7 = run_neg_b(s6) in
  let s8 = run_neg_c(s7) in
  write_summary(s8);
