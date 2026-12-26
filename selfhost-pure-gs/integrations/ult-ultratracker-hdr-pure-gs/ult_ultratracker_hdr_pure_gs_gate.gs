// GS-CODE-PURE-GS-ULT-ULTRATRACKER-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for UltraTracker (.ult) module header (V001..V004).
//
// Strict linear `s:ints` (zero recursion, zero nested `iterate`, no linear reuse,
// no signed bit-31 shifts, constant `iterate` bounds, 3-arg ints_get & step fns).
//
// Region layout (8192 ints):
//   0..1023    : ULT input byte buffer (1 byte per int)
//   7000..7012 : parser state & parsed metadata
//   7936..7943 : summary <8i (total, pass, fail, err, ok, magic, after_samples, num_samples)
//   7944..7986 : per-check flags (43 checks: 1=PASS, 0=FAIL)

fn wb(s:ints, off:int, v:int) -> ints = ints_set(s, off, v & 255);
fn ws(s:ints, off:int, v:int) -> ints = ints_set(s, off, v);
fn rb(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;
fn rs(s:ints, off:int) -> int = ints_get(s, off, 0);

fn clear_buf_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn reset_state(s:ints) -> ints =
  let s1 = iterate(clear_buf_step, 640, s, 0) in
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
  let s13 = ws(s12, 7011, 0) in
  ws(s13, 7012, 0);

// "MAS_UTrack_V00" (14 bytes): 77 65 83 95 85 84 114 97 99 107 95 86 48 48
fn write_magic_a(s:ints) -> ints =
  let s1 = wb(s, 0, 77) in
  let s2 = wb(s1, 1, 65) in
  let s3 = wb(s2, 2, 83) in
  let s4 = wb(s3, 3, 95) in
  let s5 = wb(s4, 4, 85) in
  let s6 = wb(s5, 5, 84) in
  wb(s6, 6, 114);

fn write_magic_b(s:ints) -> ints =
  let s1 = wb(s, 7, 97) in
  let s2 = wb(s1, 8, 99) in
  let s3 = wb(s2, 9, 107) in
  let s4 = wb(s3, 10, 95) in
  let s5 = wb(s4, 11, 86) in
  let s6 = wb(s5, 12, 48) in
  wb(s6, 13, 48);

fn write_ult_hdr(s:ints, ver_byte:int, text_lines:int, num_samples:int) -> ints =
  let s1 = write_magic_a(s) in
  let s2 = write_magic_b(s1) in
  let s3 = wb(s2, 14, ver_byte) in
  // "Demo" title
  let s4 = wb(s3, 15, 68) in
  let s5 = wb(s4, 16, 101) in
  let s6 = wb(s5, 17, 109) in
  let s7 = wb(s6, 18, 111) in
  let s8 = wb(s7, 47, text_lines) in
  wb(s8, 48 + (text_lines * 32), num_samples);

fn write_sample_name(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 66) in
  let s2 = wb(s1, off + 1, 97) in
  let s3 = wb(s2, off + 2, 115) in
  wb(s3, off + 3, 115);

fn fill_ff_step(s:ints, i:int, off:int) -> ints = wb(s, off + i, 255);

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

// --- Read-only validators ---
fn is_printable_or_nul(b:int) -> int =
  ((b == 0) || ((b >= 32) && (b <= 126))) ? 1 : 0;

fn magic_ok_a(s:ints) -> int =
  ((rb(s, 0) == 77) && (rb(s, 1) == 65) && (rb(s, 2) == 83) && (rb(s, 3) == 95) &&
   (rb(s, 4) == 85) && (rb(s, 5) == 84) && (rb(s, 6) == 114)) ? 1 : 0;

fn magic_ok_b(s:ints) -> int =
  ((rb(s, 7) == 97) && (rb(s, 8) == 99) && (rb(s, 9) == 107) && (rb(s, 10) == 95) &&
   (rb(s, 11) == 86) && (rb(s, 12) == 48) && (rb(s, 13) == 48)) ? 1 : 0;

fn magic_ok(s:ints) -> int =
  ((magic_ok_a(s) == 1) && (magic_ok_b(s) == 1)) ? 1 : 0;

// Check 32 bytes at `off` for printable ASCII or NUL (4x8 unrolled, zero nested iterate)
fn ascii8_ok(s:ints, off:int) -> int =
  ((is_printable_or_nul(rb(s, off)) == 1) &&
   (is_printable_or_nul(rb(s, off + 1)) == 1) &&
   (is_printable_or_nul(rb(s, off + 2)) == 1) &&
   (is_printable_or_nul(rb(s, off + 3)) == 1) &&
   (is_printable_or_nul(rb(s, off + 4)) == 1) &&
   (is_printable_or_nul(rb(s, off + 5)) == 1) &&
   (is_printable_or_nul(rb(s, off + 6)) == 1) &&
   (is_printable_or_nul(rb(s, off + 7)) == 1)) ? 1 : 0;

fn ascii32_ok(s:ints, off:int) -> int =
  ((ascii8_ok(s, off) == 1) &&
   (ascii8_ok(s, off + 8) == 1) &&
   (ascii8_ok(s, off + 16) == 1) &&
   (ascii8_ok(s, off + 24) == 1)) ? 1 : 0;

fn sample_bit31_bad(s:ints, off:int) -> int =
  ((rb(s, off + 47) >= 128) || (rb(s, off + 51) >= 128) ||
   (rb(s, off + 55) >= 128) || (rb(s, off + 59) >= 128)) ? 1 : 0;

// --- Parser ---
fn fail_with(s:ints, code:int) -> ints =
  let s1 = ws(s, 7000, code) in
  ws(s1, 7012, 0);

fn order_step(s:ints, i:int, off:int) -> ints =
  let v = rb(s, off + i) in
  let cur = rs(s, 7009) in
  (v != 255) ? ws(s, 7009, cur + 1) : s;

fn parse_orders(s:ints, after:int) -> ints =
  let ch_byte = rb(s, after + 256) in
  let pat_byte = rb(s, after + 257) in
  (ch_byte > 31) ? fail_with(s, 11) :
  let s1 = ws(s, 7008, 1) in
  let s2 = ws(s1, 7009, 0) in
  let s3 = ws(s2, 7010, ch_byte + 1) in
  let s4 = ws(s3, 7011, pat_byte) in
  let s5 = iterate(order_step, 256, s4, after) in
  ws(s5, 7012, 1);

fn sample_check_one(s:ints, i:int) -> ints =
  let sp = rs(s, 7006) in
  let es = rs(s, 7003) in
  let off = sp + (i * es) in
  (ascii32_ok(s, off) == 0) ? fail_with(s, 9) :
  (sample_bit31_bad(s, off) == 1) ? fail_with(s, 10) :
  s;

fn sample_step(s:ints, i:int, _arg:int) -> ints =
  let err = rs(s, 7000) in
  let ns = rs(s, 7005) in
  ((err == 0) && (i < ns)) ? sample_check_one(s, i) : s;

fn after_samples_phase(s:ints, buf_len:int, after:int) -> ints =
  let s1 = ws(s, 7007, after) in
  ((after + 258) <= buf_len) ? parse_orders(s1, after) : ws(s1, 7012, 1);

fn parse_samples(s:ints, buf_len:int, sp:int, ns:int, es:int) -> ints =
  let tbl_bytes = ns * es in
  (tbl_bytes > (buf_len - sp)) ? fail_with(s, 8) :
  let s1 = iterate(sample_step, 64, s, 0) in
  let err = rs(s1, 7000) in
  (err != 0) ? s1 : after_samples_phase(s1, buf_len, sp + tbl_bytes);

fn parse_num_samples(s:ints, buf_len:int, sp:int, es:int) -> ints =
  let ns = rb(s, sp - 1) in
  let s1 = ws(s, 7005, ns) in
  let s2 = ws(s1, 7006, sp) in
  (ns > 64) ? fail_with(s2, 7) :
  parse_samples(s2, buf_len, sp, ns, es);

fn parse_text_len(s:ints, buf_len:int, es:int) -> ints =
  let tl = rb(s, 47) in
  let s1 = ws(s, 7004, tl) in
  (tl > 16) ? fail_with(s1, 5) :
  let sp = 48 + (tl * 32) + 1 in
  (sp > buf_len) ? fail_with(s1, 6) :
  parse_num_samples(s1, buf_len, sp, es);

fn parse_ver_and_title(s:ints, buf_len:int) -> ints =
  let vb = rb(s, 14) in
  ((vb < 49) || (vb > 52)) ? fail_with(s, 3) :
  let ver = vb - 48 in
  let es = (ver == 4) ? 66 : 64 in
  let s1 = ws(s, 7002, ver) in
  let s2 = ws(s1, 7003, es) in
  (ascii32_ok(s2, 15) == 0) ? fail_with(s2, 4) :
  parse_text_len(s2, buf_len, es);

fn parse_ult_hdr(s:ints, buf_len:int) -> ints =
  let s1 = ws(s, 7001, buf_len) in
  (buf_len < 49) ? fail_with(s1, 1) :
  (magic_ok(s1) == 0) ? fail_with(s1, 2) :
  parse_ver_and_title(s1, buf_len);

// --- Test Groups ---
// G1: Valid v1 minimal (49B, 0 text lines, 0 samples) — checks 0..6
fn run_g1(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_ult_hdr(s0, 49, 0, 0) in
  let s2 = parse_ult_hdr(s1, 49) in
  let c0 = chk_eq(s2, 0, 7012, 1) in
  let c1 = chk_eq(c0, 1, 7000, 0) in
  let c2 = chk_eq(c1, 2, 7002, 1) in
  let c3 = chk_eq(c2, 3, 7003, 64) in
  let c4 = chk_eq(c3, 4, 7004, 0) in
  let c5 = chk_eq(c4, 5, 7005, 0) in
  chk_eq(c5, 6, 7006, 49);

// G2: Valid v2 with 1 text line & 1 sample (145B) — checks 7..12
fn run_g2(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_ult_hdr(s0, 50, 1, 1) in
  let s2 = write_sample_name(s1, 81) in
  let s3 = parse_ult_hdr(s2, 145) in
  let c0 = chk_eq(s3, 7, 7012, 1) in
  let c1 = chk_eq(c0, 8, 7002, 2) in
  let c2 = chk_eq(c1, 9, 7003, 64) in
  let c3 = chk_eq(c2, 10, 7004, 1) in
  let c4 = chk_eq(c3, 11, 7005, 1) in
  chk_eq(c4, 12, 7007, 145);

// G3: Valid v4 with 2 text lines & 2 samples (245B, 66B descriptors) — checks 13..18
fn run_g3(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_ult_hdr(s0, 52, 2, 2) in
  let s2 = write_sample_name(s1, 113) in
  let s3 = write_sample_name(s2, 179) in
  let s4 = parse_ult_hdr(s3, 245) in
  let c0 = chk_eq(s4, 13, 7012, 1) in
  let c1 = chk_eq(c0, 14, 7002, 4) in
  let c2 = chk_eq(c1, 15, 7003, 66) in
  let c3 = chk_eq(c2, 16, 7004, 2) in
  let c4 = chk_eq(c3, 17, 7005, 2) in
  chk_eq(c4, 18, 7007, 245);

// G4: Valid v3 with order table & channels (371B) — checks 19..24
fn run_g4(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_ult_hdr(s0, 51, 0, 1) in
  let s2 = write_sample_name(s1, 49) in
  let s3 = iterate(fill_ff_step, 256, s2, 113) in
  let s4 = wb(s3, 113, 0) in
  let s5 = wb(s4, 114, 1) in
  let s6 = wb(s5, 369, 3) in
  let s7 = wb(s6, 370, 2) in
  let s8 = parse_ult_hdr(s7, 371) in
  let c0 = chk_eq(s8, 19, 7012, 1) in
  let c1 = chk_eq(c0, 20, 7002, 3) in
  let c2 = chk_eq(c1, 21, 7008, 1) in
  let c3 = chk_eq(c2, 22, 7009, 2) in
  let c4 = chk_eq(c3, 23, 7010, 4) in
  chk_eq(c4, 24, 7011, 2);

// G5: Valid v4 boundary song_text_lines=16, 0 samples (561B) — checks 25..27
fn run_g5(s:ints) -> ints =
  let s0 = reset_state(s) in
  let s1 = write_ult_hdr(s0, 52, 16, 0) in
  let s2 = parse_ult_hdr(s1, 561) in
  let c0 = chk_eq(s2, 25, 7012, 1) in
  let c1 = chk_eq(c0, 26, 7004, 16) in
  chk_eq(c1, 27, 7006, 561);

// Negative tests 28..32
fn run_neg_a(s:ints) -> ints =
  let a0 = reset_state(s) in
  let a1 = write_ult_hdr(a0, 49, 0, 0) in
  let a2 = parse_ult_hdr(a1, 48) in
  let c28 = chk_eq(a2, 28, 7000, 1) in
  let b0 = reset_state(c28) in
  let b1 = parse_ult_hdr(b0, 0) in
  let c29 = chk_eq(b1, 29, 7000, 1) in
  let d0 = reset_state(c29) in
  let d1 = write_ult_hdr(d0, 49, 0, 0) in
  let d2 = wb(d1, 0, 88) in
  let d3 = parse_ult_hdr(d2, 49) in
  let c30 = chk_eq(d3, 30, 7000, 2) in
  let e0 = reset_state(c30) in
  let e1 = write_ult_hdr(e0, 49, 0, 0) in
  let e2 = wb(e1, 13, 49) in
  let e3 = parse_ult_hdr(e2, 49) in
  let c31 = chk_eq(e3, 31, 7000, 2) in
  let f0 = reset_state(c31) in
  let f1 = write_ult_hdr(f0, 48, 0, 0) in
  let f2 = parse_ult_hdr(f1, 49) in
  chk_eq(f2, 32, 7000, 3);

// Negative tests 33..37
fn run_neg_b(s:ints) -> ints =
  let a0 = reset_state(s) in
  let a1 = write_ult_hdr(a0, 53, 0, 0) in
  let a2 = parse_ult_hdr(a1, 49) in
  let c33 = chk_eq(a2, 33, 7000, 3) in
  let b0 = reset_state(c33) in
  let b1 = write_ult_hdr(b0, 49, 0, 0) in
  let b2 = wb(b1, 20, 7) in
  let b3 = parse_ult_hdr(b2, 49) in
  let c34 = chk_eq(b3, 34, 7000, 4) in
  let d0 = reset_state(c34) in
  let d1 = write_ult_hdr(d0, 49, 0, 0) in
  let d2 = wb(d1, 46, 127) in
  let d3 = parse_ult_hdr(d2, 49) in
  let c35 = chk_eq(d3, 35, 7000, 4) in
  let e0 = reset_state(c35) in
  let e1 = write_ult_hdr(e0, 49, 17, 0) in
  let e2 = parse_ult_hdr(e1, 600) in
  let c36 = chk_eq(e2, 36, 7000, 5) in
  let f0 = reset_state(c36) in
  let f1 = write_ult_hdr(f0, 49, 1, 0) in
  let f2 = parse_ult_hdr(f1, 80) in
  chk_eq(f2, 37, 7000, 6);

// Negative tests 38..42
fn run_neg_c(s:ints) -> ints =
  let a0 = reset_state(s) in
  let a1 = write_ult_hdr(a0, 49, 0, 65) in
  let a2 = parse_ult_hdr(a1, 600) in
  let c38 = chk_eq(a2, 38, 7000, 7) in
  let b0 = reset_state(c38) in
  let b1 = write_ult_hdr(b0, 52, 0, 1) in
  let b2 = parse_ult_hdr(b1, 114) in
  let c39 = chk_eq(b2, 39, 7000, 8) in
  let d0 = reset_state(c39) in
  let d1 = write_ult_hdr(d0, 49, 0, 1) in
  let d2 = wb(d1, 52, 27) in
  let d3 = parse_ult_hdr(d2, 113) in
  let c40 = chk_eq(d3, 40, 7000, 9) in
  let e0 = reset_state(c40) in
  let e1 = write_ult_hdr(e0, 49, 0, 1) in
  let e2 = write_sample_name(e1, 49) in
  let e3 = wb(e2, 49 + 51, 128) in
  let e4 = parse_ult_hdr(e3, 113) in
  let c41 = chk_eq(e4, 41, 7000, 10) in
  let f0 = reset_state(c41) in
  let f1 = write_ult_hdr(f0, 51, 0, 1) in
  let f2 = write_sample_name(f1, 49) in
  let f3 = iterate(fill_ff_step, 256, f2, 113) in
  let f4 = wb(f3, 369, 32) in
  let f5 = parse_ult_hdr(f4, 371) in
  chk_eq(f5, 42, 7000, 11);

fn write_summary(s:ints) -> ints =
  let err = rs(s, 7000) in
  let ok = rs(s, 7012) in
  let aft = rs(s, 7007) in
  let ns = rs(s, 7005) in
  let s1 = ws(s, 7936, 43) in
  let s2 = ws(s1, 7939, err) in
  let s3 = ws(s2, 7940, ok) in
  let s4 = ws(s3, 7941, 1431065649) in
  let s5 = ws(s4, 7942, aft) in
  ws(s5, 7943, ns);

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
