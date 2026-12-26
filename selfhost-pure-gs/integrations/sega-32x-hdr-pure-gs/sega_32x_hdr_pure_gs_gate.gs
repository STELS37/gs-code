// GS-CODE-PURE-GS-SEGA-32X-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for the Sega 32X
// 256-byte ROM header (0x0100..0x01FF mapped at 0x00..0xFF).
//
// Region layout (8192 ints):
//   0..255    : synthetic 256-byte Sega 32X header (1 byte per int)
//   6000..6005: scratch slots (err, rom_start, rom_end, checksum, text_bad, reg_bad)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_rom_end,
//               last_checksum, 0x33325830]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn be16(s:ints, off:int) -> int =
  (rb(s, off) * 256) + rb(s, off + 1);

fn be32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off) >= 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (rb(s, off) * 16777216) + (rb(s, off + 1) * 65536) + (rb(s, off + 2) * 256) + rb(s, off + 3);

fn w_be16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 256) & 255) in
  wb(s1, off + 1, v & 255);

fn w_be32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 16777216) & 255) in
  let s2 = wb(s1, off + 1, (v / 65536) & 255) in
  let s3 = wb(s2, off + 2, (v / 256) & 255) in
  wb(s3, off + 3, v & 255);

fn is_print(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

fn is_region_char(b:int) -> int =
  ((b == 74) || (b == 85) || (b == 69) || (b == 65) ||
   (b == 52) || (b == 56) || (b == 70) || (b == 32)) ? 1 : 0;

// Exact 16-byte system string "SEGA 32X        " at 0x00..0x0F
fn is_32x_magic(s:ints) -> int =
  let p0 = ((rb(s, 0) == 83) && (rb(s, 1) == 69) && (rb(s, 2) == 71) && (rb(s, 3) == 65) &&
            (rb(s, 4) == 32) && (rb(s, 5) == 51) && (rb(s, 6) == 50) && (rb(s, 7) == 88)) ? 1 : 0 in
  let p1 = ((rb(s, 8)  == 32) && (rb(s, 9)  == 32) && (rb(s, 10) == 32) && (rb(s, 11) == 32) &&
            (rb(s, 12) == 32) && (rb(s, 13) == 32) && (rb(s, 14) == 32) && (rb(s, 15) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

// Check copyright/titles (0x10..0x7F = 112 bytes) -> slot 6004 = 1 if any bad
fn text_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let bad = (is_print(rb(s, 16 + i)) == 0) ? 1 : prev in
  ws(s, 6004, bad);

// Check I/O flags (0x90..0x9F = 16 bytes) -> slot 6004
fn io_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let bad = (is_print(rb(s, 144 + i)) == 0) ? 1 : prev in
  ws(s, 6004, bad);

// Check product serial (0x80..0x8D = 14 bytes) -> 6010 = bad, 6011 = non-space seen
fn serial_step(s:ints, i:int, _arg:int) -> ints =
  let b = rb(s, 128 + i) in
  let prev_bad = rs(s, 6010) in
  let prev_ns = rs(s, 6011) in
  let bad = (is_print(b) == 0) ? 1 : prev_bad in
  let ns = (b != 32) ? 1 : prev_ns in
  let s1 = ws(s, 6010, bad) in
  ws(s1, 6011, ns);

// Check region code (0xF0..0xFF = 16 bytes) -> slot 6005 = 1 if any bad
fn region_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6005) in
  let bad = (is_region_char(rb(s, 240 + i)) == 0) ? 1 : prev in
  ws(s, 6005, bad);

fn validate_32x_core(s:ints, buf_len:int) -> ints =
  let s1 = ws(s, 6004, 0) in
  let s2 = ws(s1, 6005, 0) in
  let s3 = ws(s2, 6010, 0) in
  let s4 = ws(s3, 6011, 0) in
  let s5 = iterate(text_step, 112, s4, 0) in
  let s6 = iterate(io_step, 16, s5, 0) in
  let s7 = iterate(serial_step, 14, s6, 0) in
  let s8 = iterate(region_step, 16, s7, 0) in
  let m_ok = is_32x_magic(s8) in
  let tbad = rs(s8, 6004) in
  let sbad = rs(s8, 6010) in
  let sns = rs(s8, 6011) in
  let rbad = rs(s8, 6005) in
  let csum = be16(s8, 142) in
  let rs_hi = be32_hi_bad(s8, 160) in
  let rstart = (rs_hi == 0) ? be32_pos(s8, 160) : 1 in
  let re_hi = be32_hi_bad(s8, 164) in
  let rend = (re_hi == 0) ? be32_pos(s8, 164) : 0 in
  let err =
    (buf_len < 256) ? 1 :
    (m_ok == 0) ? 2 :
    (tbad != 0) ? 3 :
    ((sbad != 0) || (sns == 0)) ? 4 :
    ((rs_hi != 0) || (rstart != 0)) ? 5 :
    ((re_hi != 0) || (rend <= rstart)) ? 6 :
    (rbad != 0) ? 7 :
    0 in
  let s9 = ws(s8, 6000, err) in
  let s10 = ws(s9, 6001, rstart) in
  let s11 = ws(s10, 6002, rend) in
  ws(s11, 6003, csum);

// Buffer helpers
fn fill_space_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 32);
fn fill_spaces(s:ints) -> ints = iterate(fill_space_step, 256, s, 0);

fn build_base(s:ints) -> ints =
  let s0  = fill_spaces(s) in
  let s1  = wb(s0, 0, 83) in
  let s2  = wb(s1, 1, 69) in
  let s3  = wb(s2, 2, 71) in
  let s4  = wb(s3, 3, 65) in
  let s5  = wb(s4, 4, 32) in
  let s6  = wb(s5, 5, 51) in
  let s7  = wb(s6, 6, 50) in
  let s8  = wb(s7, 7, 88) in
  let s9  = wb(s8, 16, 40) in
  let s10 = wb(s9, 17, 67) in
  let s11 = wb(s10, 18, 41) in
  let s12 = wb(s11, 32, 68) in
  let s13 = wb(s12, 33, 79) in
  let s14 = wb(s13, 34, 79) in
  let s15 = wb(s14, 35, 77) in
  let s16 = wb(s15, 80, 68) in
  let s17 = wb(s16, 81, 79) in
  let s18 = wb(s17, 82, 79) in
  let s19 = wb(s18, 83, 77) in
  let s20 = wb(s19, 128, 71) in
  let s21 = wb(s20, 129, 77) in
  let s22 = wb(s21, 130, 32) in
  let s23 = wb(s22, 131, 56) in
  let s24 = wb(s23, 132, 52) in
  let s25 = w_be16(s24, 142, 4660) in
  let s26 = wb(s25, 144, 74) in
  let s27 = w_be32(s26, 160, 0) in
  let s28 = w_be32(s27, 164, 3145727) in
  let s29 = wb(s28, 240, 74) in
  let s30 = wb(s29, 241, 85) in
  wb(s30, 242, 69);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = rs(s, 6000) in
  let ok = (got == exp_err) ? 1 : 0 in
  let s1 = ws(s, 7944 + tid, ok) in
  let prev_tot = rs(s1, 7936) in
  let prev_pass = rs(s1, 7937) in
  let prev_fail = rs(s1, 7938) in
  let prev_ok = rs(s1, 7939) in
  let prev_rej = rs(s1, 7940) in
  let add_ok = ((ok == 1) && (exp_err == 0)) ? 1 : 0 in
  let add_rej = ((ok == 1) && (exp_err != 0)) ? 1 : 0 in
  let s2 = ws(s1, 7936, prev_tot + 1) in
  let s3 = ws(s2, 7937, prev_pass + ok) in
  let s4 = ws(s3, 7938, prev_fail + (1 - ok)) in
  let s5 = ws(s4, 7939, prev_ok + add_ok) in
  ws(s5, 7940, prev_rej + add_rej);

fn run_case(s:ints, tid:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_32x_core(s, buf_len) in
  rec_test(s1, tid, exp_err);

fn t_mut(s:ints, tid:int, off:int, val:int, exp_err:int) -> ints =
  run_case(wb(build_base(s), off, val), tid, 256, exp_err);

fn clear_serial_step(s:ints, i:int, _arg:int) -> ints = wb(s, 128 + i, 32);

fn run_pos_batch(s:ints) -> ints =
  let s0  = run_case(build_base(s), 0, 256, 0) in
  let s1  = run_case(build_base(s0), 1, 512, 0) in
  let s2  = t_mut(s1, 2, 240, 74, 0) in
  let s3  = t_mut(s2, 3, 240, 85, 0) in
  let s4  = t_mut(s3, 4, 240, 69, 0) in
  let s5  = t_mut(s4, 5, 240, 65, 0) in
  let s6  = t_mut(s5, 6, 240, 52, 0) in
  let s7  = t_mut(s6, 7, 240, 56, 0) in
  let s8  = t_mut(s7, 8, 240, 70, 0) in
  let s9  = t_mut(s8, 9, 240, 32, 0) in
  let s10 = run_case(w_be32(build_base(s9), 164, 1), 10, 256, 0) in
  let s11 = run_case(w_be32(build_base(s10), 164, 4194303), 11, 256, 0) in
  let s12 = t_mut(s11, 12, 16, 126, 0) in
  let s13 = t_mut(s12, 13, 32, 65, 0) in
  let s14 = t_mut(s13, 14, 144, 54, 0) in
  run_case(w_be16(build_base(s14), 142, 65535), 15, 256, 0);

fn run_neg_batch1(s:ints) -> ints =
  let s16 = run_case(build_base(s), 16, 0, 1) in
  let s17 = run_case(build_base(s16), 17, 128, 1) in
  let s18 = run_case(build_base(s17), 18, 255, 1) in
  let s19 = t_mut(s18, 19, 0, 77, 2) in
  let s20 = t_mut(s19, 20, 5, 50, 2) in
  let s21 = t_mut(s20, 21, 7, 89, 2) in
  let s22 = t_mut(s21, 22, 15, 0, 2) in
  let s23 = t_mut(s22, 23, 16, 0, 3) in
  let s24 = t_mut(s23, 24, 32, 10, 3) in
  let s25 = t_mut(s24, 25, 80, 127, 3) in
  let s26 = t_mut(s25, 26, 127, 200, 3) in
  let s27 = t_mut(s26, 27, 144, 31, 3) in
  let s28 = t_mut(s27, 28, 159, 255, 3) in
  t_mut(s28, 29, 128, 0, 4);

fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut(s,   30, 135, 127, 4) in
  let s31 = run_case(iterate(clear_serial_step, 14, build_base(s30), 0), 31, 256, 4) in
  let s32 = run_case(w_be32(build_base(s31), 160, 1), 32, 256, 5) in
  let s33 = run_case(w_be32(build_base(s32), 160, 512), 33, 256, 5) in
  let s34 = t_mut(s33, 34, 160, 128, 5) in
  let s35 = run_case(w_be32(build_base(s34), 164, 0), 35, 256, 6) in
  let s36 = t_mut(s35, 36, 164, 128, 6) in
  let s37 = t_mut(s36, 37, 164, 255, 6) in
  let s38 = t_mut(s37, 38, 240, 88, 7) in
  let s39 = t_mut(s38, 39, 241, 0, 7) in
  let s40 = t_mut(s39, 40, 242, 106, 7) in
  let s41 = t_mut(s40, 41, 243, 49, 7) in
  let s42 = t_mut(s41, 42, 250, 127, 7) in
  t_mut(s42, 43, 255, 90, 7);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 858937392);

fn finalize_summary(s:ints) -> ints =
  let re = rs(s, 6002) in
  let cs = rs(s, 6003) in
  let s1 = ws(s,  7941, re) in
  let s2 = ws(s1, 7942, cs) in
  ws(s2, 7943, 858937392);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
