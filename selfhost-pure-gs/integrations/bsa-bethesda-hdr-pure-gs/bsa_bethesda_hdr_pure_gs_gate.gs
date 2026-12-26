// GS-CODE-PURE-GS-BSA-BETHESDA-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for Bethesda Softworks Archive (.bsa v103/v104/v105) 36-byte header.
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..127     : BSA header input byte buffer (1 byte per int)
//   7000..7011 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, magic, version, after_folders)
//   7944..7986 : per-check flags (43 checks: 1=PASS, 0=FAIL)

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
  let s10 = ws(s9, 7008, 0) in
  let s11 = ws(s10, 7009, 0) in
  let s12 = ws(s11, 7010, 0) in
  ws(s12, 7011, 0);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

// "BSA\x00": 66 83 65 0
fn write_bsa_hdr(s:ints, ver:int, aflags:int, nfold:int, nfile:int, fflags:int) -> ints =
  let s1 = wb(s, 0, 66) in
  let s2 = wb(s1, 1, 83) in
  let s3 = wb(s2, 2, 65) in
  let s4 = wb(s3, 3, 0) in
  let s5 = w_le32(s4, 4, ver) in
  let s6 = w_le32(s5, 8, 36) in
  let s7 = w_le32(s6, 12, aflags) in
  let s8 = w_le32(s7, 16, nfold) in
  let s9 = w_le32(s8, 20, nfile) in
  let s10 = w_le32(s9, 24, 16) in
  let s11 = w_le32(s10, 28, 32) in
  w_le32(s11, 32, fflags);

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
  ws(s1, 7011, 0);

fn magic_ok(s:ints) -> int =
  ((rb(s, 0) == 66) && (rb(s, 1) == 83) && (rb(s, 2) == 65) && (rb(s, 3) == 0)) ? 1 : 0;

fn parse_folder_bounds(s:ints, buf_len:int, nfold:int, rec_sz:int) -> ints =
  let need = 36 + (nfold * rec_sz) in
  (need > buf_len) ? fail_with(s, 11) :
  let s1 = ws(s, 7010, need) in
  ws(s1, 7011, 1);

fn parse_file_flags(s:ints, buf_len:int, nfold:int, rec_sz:int) -> ints =
  (le32_hi_bad(s, 32) == 1) ? fail_with(s, 10) :
  let ff = le32_pos(s, 32) in
  let s1 = ws(s, 7009, ff) in
  (ff > 65535) ? fail_with(s1, 10) :
  parse_folder_bounds(s1, buf_len, nfold, rec_sz);

fn parse_name_lens(s:ints, buf_len:int, nfold:int, rec_sz:int) -> ints =
  (le32_hi_bad(s, 24) == 1) ? fail_with(s, 8) :
  let tf = le32_pos(s, 24) in
  let s1 = ws(s, 7007, tf) in
  (tf > 1048576) ? fail_with(s1, 8) :
  (le32_hi_bad(s1, 28) == 1) ? fail_with(s1, 9) :
  let tn = le32_pos(s1, 28) in
  let s2 = ws(s1, 7008, tn) in
  (tn > 16777216) ? fail_with(s2, 9) :
  parse_file_flags(s2, buf_len, nfold, rec_sz);

fn parse_counts(s:ints, buf_len:int, rec_sz:int) -> ints =
  (le32_hi_bad(s, 16) == 1) ? fail_with(s, 6) :
  let nfold = le32_pos(s, 16) in
  let s1 = ws(s, 7005, nfold) in
  ((nfold < 1) || (nfold > 4096)) ? fail_with(s1, 6) :
  (le32_hi_bad(s1, 20) == 1) ? fail_with(s1, 7) :
  let nfile = le32_pos(s1, 20) in
  let s2 = ws(s1, 7006, nfile) in
  ((nfile < 1) || (nfile > 65536)) ? fail_with(s2, 7) :
  parse_name_lens(s2, buf_len, nfold, rec_sz);

fn parse_flags(s:ints, buf_len:int, rec_sz:int) -> ints =
  (le32_hi_bad(s, 12) == 1) ? fail_with(s, 5) :
  let af = le32_pos(s, 12) in
  let s1 = ws(s, 7004, af) in
  ((af & 2047) != af) ? fail_with(s1, 5) :
  parse_counts(s1, buf_len, rec_sz);

fn parse_offset(s:ints, buf_len:int, rec_sz:int) -> ints =
  (le32_hi_bad(s, 8) == 1) ? fail_with(s, 4) :
  let off = le32_pos(s, 8) in
  (off != 36) ? fail_with(s, 4) :
  parse_flags(s, buf_len, rec_sz);

fn parse_version(s:ints, buf_len:int) -> ints =
  (le32_hi_bad(s, 4) == 1) ? fail_with(s, 3) :
  let ver = le32_pos(s, 4) in
  let s1 = ws(s, 7002, ver) in
  ((ver != 103) && (ver != 104) && (ver != 105)) ? fail_with(s1, 3) :
  let rec_sz = (ver == 105) ? 24 : 16 in
  let s2 = ws(s1, 7003, rec_sz) in
  parse_offset(s2, buf_len, rec_sz);

fn parse_bsa_hdr(s:ints, buf_len:int) -> ints =
  let s1 = ws(s, 7001, buf_len) in
  (buf_len < 36) ? fail_with(s1, 1) :
  (magic_ok(s1) == 0) ? fail_with(s1, 2) :
  parse_version(s1, buf_len);

// --- Test Groups ---
// G1: Valid v103 Oblivion (1 folder, 1 file, rec_sz=16, buf_len=52) — checks 0..6
fn run_g1(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_bsa_hdr(s0, 103, 7, 1, 1, 0) in
  let s2 = parse_bsa_hdr(s1, 52) in
  let c0 = chk_eq(s2, 0, 7011, 1) in
  let c1 = chk_eq(c0, 1, 7000, 0) in
  let c2 = chk_eq(c1, 2, 7002, 103) in
  let c3 = chk_eq(c2, 3, 7003, 16) in
  let c4 = chk_eq(c3, 4, 7005, 1) in
  let c5 = chk_eq(c4, 5, 7006, 1) in
  chk_eq(c5, 6, 7010, 52);

// G2: Valid v104 Skyrim (2 folders, 5 files, flags=263, buf_len=68) — checks 7..12
fn run_g2(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_bsa_hdr(s0, 104, 263, 2, 5, 15) in
  let s2 = parse_bsa_hdr(s1, 68) in
  let c0 = chk_eq(s2, 7, 7011, 1) in
  let c1 = chk_eq(c0, 8, 7002, 104) in
  let c2 = chk_eq(c1, 9, 7004, 263) in
  let c3 = chk_eq(c2, 10, 7005, 2) in
  let c4 = chk_eq(c3, 11, 7006, 5) in
  chk_eq(c4, 12, 7010, 68);

// G3: Valid v105 Skyrim SE (3 folders, 10 files, rec_sz=24, buf_len=108) — checks 13..18
fn run_g3(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_bsa_hdr(s0, 105, 7, 3, 10, 3) in
  let s2 = parse_bsa_hdr(s1, 108) in
  let c0 = chk_eq(s2, 13, 7011, 1) in
  let c1 = chk_eq(c0, 14, 7002, 105) in
  let c2 = chk_eq(c1, 15, 7003, 24) in
  let c3 = chk_eq(c2, 16, 7005, 3) in
  let c4 = chk_eq(c3, 17, 7006, 10) in
  chk_eq(c4, 18, 7010, 108);

// G4: Valid v105 max allowed archive_flags=2047, file_flags=511 — checks 19..21
fn run_g4(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_bsa_hdr(s0, 105, 2047, 1, 1, 511) in
  let s2 = parse_bsa_hdr(s1, 60) in
  let c0 = chk_eq(s2, 19, 7011, 1) in
  let c1 = chk_eq(c0, 20, 7004, 2047) in
  chk_eq(c1, 21, 7009, 511);

// G5: Valid v104 boundary folder_count=4096, file_count=65536 — checks 22..24
fn run_g5(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_bsa_hdr(s0, 104, 3, 4096, 65536, 0) in
  let s2 = parse_bsa_hdr(s1, 65572) in
  let c0 = chk_eq(s2, 22, 7011, 1) in
  let c1 = chk_eq(c0, 23, 7005, 4096) in
  chk_eq(c1, 24, 7006, 65536);

// Negative tests 25..30
fn run_neg_a(s:ints) -> ints =
  let a0 = reset_state(s) in
  let a1 = write_bsa_hdr(a0, 104, 7, 1, 1, 0) in
  let a2 = parse_bsa_hdr(a1, 35) in
  let c25 = chk_eq(a2, 25, 7000, 1) in
  let b0 = reset_state(c25) in
  let b1 = parse_bsa_hdr(b0, 0) in
  let c26 = chk_eq(b1, 26, 7000, 1) in
  let d0 = reset_state(c26) in
  let d1 = write_bsa_hdr(d0, 104, 7, 1, 1, 0) in
  let d2 = wb(d1, 0, 88) in
  let d3 = parse_bsa_hdr(d2, 52) in
  let c27 = chk_eq(d3, 27, 7000, 2) in
  let e0 = reset_state(c27) in
  let e1 = write_bsa_hdr(e0, 104, 7, 1, 1, 0) in
  let e2 = wb(e1, 3, 1) in
  let e3 = parse_bsa_hdr(e2, 52) in
  let c28 = chk_eq(e3, 28, 7000, 2) in
  let f0 = reset_state(c28) in
  let f1 = write_bsa_hdr(f0, 102, 7, 1, 1, 0) in
  let f2 = parse_bsa_hdr(f1, 52) in
  let c29 = chk_eq(f2, 29, 7000, 3) in
  let g0 = reset_state(c29) in
  let g1 = write_bsa_hdr(g0, 106, 7, 1, 1, 0) in
  let g2 = parse_bsa_hdr(g1, 60) in
  chk_eq(g2, 30, 7000, 3);

// Negative tests 31..36
fn run_neg_b(s:ints) -> ints =
  let a0 = reset_state(s) in
  let a1 = write_bsa_hdr(a0, 104, 7, 1, 1, 0) in
  let a2 = w_le32(a1, 8, 32) in
  let a3 = parse_bsa_hdr(a2, 52) in
  let c31 = chk_eq(a3, 31, 7000, 4) in
  let b0 = reset_state(c31) in
  let b1 = write_bsa_hdr(b0, 104, 2048, 1, 1, 0) in
  let b2 = parse_bsa_hdr(b1, 52) in
  let c32 = chk_eq(b2, 32, 7000, 5) in
  let d0 = reset_state(c32) in
  let d1 = write_bsa_hdr(d0, 104, 7, 1, 1, 0) in
  let d2 = wb(d1, 15, 128) in
  let d3 = parse_bsa_hdr(d2, 52) in
  let c33 = chk_eq(d3, 33, 7000, 5) in
  let e0 = reset_state(c33) in
  let e1 = write_bsa_hdr(e0, 104, 7, 0, 1, 0) in
  let e2 = parse_bsa_hdr(e1, 52) in
  let c34 = chk_eq(e2, 34, 7000, 6) in
  let f0 = reset_state(c34) in
  let f1 = write_bsa_hdr(f0, 104, 7, 4097, 1, 0) in
  let f2 = parse_bsa_hdr(f1, 70000) in
  let c35 = chk_eq(f2, 35, 7000, 6) in
  let g0 = reset_state(c35) in
  let g1 = write_bsa_hdr(g0, 104, 7, 1, 0, 0) in
  let g2 = parse_bsa_hdr(g1, 52) in
  chk_eq(g2, 36, 7000, 7);

// Negative tests 37..42
fn run_neg_c(s:ints) -> ints =
  let a0 = reset_state(s) in
  let a1 = write_bsa_hdr(a0, 104, 7, 1, 65537, 0) in
  let a2 = parse_bsa_hdr(a1, 52) in
  let c37 = chk_eq(a2, 37, 7000, 7) in
  let b0 = reset_state(c37) in
  let b1 = write_bsa_hdr(b0, 104, 7, 1, 1, 0) in
  let b2 = wb(b1, 27, 128) in
  let b3 = parse_bsa_hdr(b2, 52) in
  let c38 = chk_eq(b3, 38, 7000, 8) in
  let d0 = reset_state(c38) in
  let d1 = write_bsa_hdr(d0, 104, 7, 1, 1, 0) in
  let d2 = wb(d1, 31, 128) in
  let d3 = parse_bsa_hdr(d2, 52) in
  let c39 = chk_eq(d3, 39, 7000, 9) in
  let e0 = reset_state(c39) in
  let e1 = write_bsa_hdr(e0, 104, 7, 1, 1, 0) in
  let e2 = wb(e1, 35, 128) in
  let e3 = parse_bsa_hdr(e2, 52) in
  let c40 = chk_eq(e3, 40, 7000, 10) in
  let f0 = reset_state(c40) in
  let f1 = write_bsa_hdr(f0, 103, 7, 1, 1, 0) in
  let f2 = parse_bsa_hdr(f1, 51) in
  let c41 = chk_eq(f2, 41, 7000, 11) in
  let g0 = reset_state(c41) in
  let g1 = write_bsa_hdr(g0, 105, 7, 1, 1, 0) in
  let g2 = parse_bsa_hdr(g1, 59) in
  chk_eq(g2, 42, 7000, 11);

fn write_summary(s:ints) -> ints =
  let err = rs(s, 7000) in
  let ok = rs(s, 7011) in
  let ver = rs(s, 7002) in
  let aft = rs(s, 7010) in
  let s1 = ws(s, 7936, 43) in
  let s2 = ws(s1, 7939, err) in
  let s3 = ws(s2, 7940, ok) in
  let s4 = ws(s3, 7941, 1112752433) in
  let s5 = ws(s4, 7942, ver) in
  ws(s5, 7943, aft);

fn main(s:ints) -> ints =
  let s0 = ws(s, 7937, 0) in
  let s1 = ws(s0, 7938, 0) in
  let s2 = run_g1(s1) in
  let s3 = run_g2(s2) in
  let s4 = run_g3(s3) in
  let s5 = run_g4(s4) in
  let s6 = run_g5(s5) in
  let s7 = run_neg_a(s6) in
  let s8 = run_neg_b(s7) in
  let s9 = run_neg_c(s8) in
  write_summary(s9);
