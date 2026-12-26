// GS-CODE-PURE-GS-SEGA-SATURN-IP-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Sega Saturn disc
// IP.BIN 256-byte boot header ("SEGA SEGASATURN ").
//
// Region layout (8192 ints):
//   0..255    : synthetic 256-byte Sega Saturn IP.BIN header (1 byte per int)
//   6000..6005: scratch slots (err, ip_size, first_read, date_bad, area_bad, text_bad)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_ip_size,
//               last_first_read, 0x53415430]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn be32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off) >= 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (rb(s, off) * 16777216) + (rb(s, off + 1) * 65536) + (rb(s, off + 2) * 256) + rb(s, off + 3);

fn w_be32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 16777216) & 255) in
  let s2 = wb(s1, off + 1, (v / 65536) & 255) in
  let s3 = wb(s2, off + 2, (v / 256) & 255) in
  wb(s3, off + 3, v & 255);

fn is_digit(b:int) -> int =
  ((b >= 48) && (b <= 57)) ? 1 : 0;

fn is_print(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

fn is_area_char(b:int) -> int =
  ((b == 74) || (b == 84) || (b == 85) || (b == 66) ||
   (b == 75) || (b == 65) || (b == 69) || (b == 76) ||
   (b == 32)) ? 1 : 0;

// Exact 16-byte hardware ID "SEGA SEGASATURN " at 0x00..0x0F
fn is_saturn_magic(s:ints) -> int =
  let p0 = ((rb(s, 0) == 83) && (rb(s, 1) == 69) && (rb(s, 2) == 71) && (rb(s, 3) == 65) &&
            (rb(s, 4) == 32) && (rb(s, 5) == 83) && (rb(s, 6) == 69) && (rb(s, 7) == 71)) ? 1 : 0 in
  let p1 = ((rb(s, 8)  == 65) && (rb(s, 9)  == 83) && (rb(s, 10) == 65) && (rb(s, 11) == 84) &&
            (rb(s, 12) == 85) && (rb(s, 13) == 82) && (rb(s, 14) == 78) && (rb(s, 15) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

fn is_cd_prefix(s:ints) -> int =
  ((rb(s, 56) == 67) && (rb(s, 57) == 68) && (rb(s, 58) == 45)) ? 1 : 0;

// Flat iterate checks
fn date_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6003) in
  let bad = (is_digit(rb(s, 48 + i)) == 0) ? 1 : prev in
  ws(s, 6003, bad);

fn area_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let bad = (is_area_char(rb(s, 64 + i)) == 0) ? 1 : prev in
  ws(s, 6004, bad);

fn meta_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6005) in
  let bad = (is_print(rb(s, 16 + i)) == 0) ? 1 : prev in
  ws(s, 6005, bad);

fn periph_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6005) in
  let bad = (is_print(rb(s, 80 + i)) == 0) ? 1 : prev in
  ws(s, 6005, bad);

fn title_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6005) in
  let bad = (is_print(rb(s, 96 + i)) == 0) ? 1 : prev in
  ws(s, 6005, bad);

fn validate_saturn_core(s:ints, buf_len:int) -> ints =
  let s1 = ws(s, 6003, 0) in
  let s2 = ws(s1, 6004, 0) in
  let s3 = ws(s2, 6005, 0) in
  let s4 = iterate(date_step, 8, s3, 0) in
  let s5 = iterate(area_step, 10, s4, 0) in
  let s6 = iterate(meta_step, 32, s5, 0) in
  let s7 = iterate(periph_step, 16, s6, 0) in
  let s8 = iterate(title_step, 112, s7, 0) in
  let m_ok = is_saturn_magic(s8) in
  let dbad = rs(s8, 6003) in
  let cd_ok = is_cd_prefix(s8) in
  let abad = rs(s8, 6004) in
  let tbad = rs(s8, 6005) in
  let ip_hi = be32_hi_bad(s8, 224) in
  let ip_sz = (ip_hi == 0) ? be32_pos(s8, 224) : 0 in
  let fr_hi = be32_hi_bad(s8, 240) in
  let fr_addr = (fr_hi == 0) ? be32_pos(s8, 240) : 0 in
  let err =
    (buf_len < 256) ? 1 :
    (m_ok == 0) ? 2 :
    (dbad != 0) ? 3 :
    (cd_ok == 0) ? 4 :
    (abad != 0) ? 5 :
    (tbad != 0) ? 6 :
    ((ip_hi != 0) || (ip_sz == 0)) ? 7 :
    0 in
  let s9 = ws(s8, 6000, err) in
  let s10 = ws(s9, 6001, ip_sz) in
  ws(s10, 6002, fr_addr);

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
  let s6  = wb(s5, 5, 83) in
  let s7  = wb(s6, 6, 69) in
  let s8  = wb(s7, 7, 71) in
  let s9  = wb(s8, 8, 65) in
  let s10 = wb(s9, 9, 83) in
  let s11 = wb(s10, 10, 65) in
  let s12 = wb(s11, 11, 84) in
  let s13 = wb(s12, 12, 85) in
  let s14 = wb(s13, 13, 82) in
  let s15 = wb(s14, 14, 78) in
  let s16 = wb(s15, 15, 32) in
  let s17 = wb(s16, 48, 49) in
  let s18 = wb(s17, 49, 57) in
  let s19 = wb(s18, 50, 57) in
  let s20 = wb(s19, 51, 53) in
  let s21 = wb(s20, 52, 48) in
  let s22 = wb(s21, 53, 55) in
  let s23 = wb(s22, 54, 48) in
  let s24 = wb(s23, 55, 49) in
  let s25 = wb(s24, 56, 67) in
  let s26 = wb(s25, 57, 68) in
  let s27 = wb(s26, 58, 45) in
  let s28 = wb(s27, 64, 74) in
  let s29 = wb(s28, 65, 85) in
  let s30 = wb(s29, 66, 69) in
  let s31 = wb(s30, 80, 74) in
  let s32 = wb(s31, 96, 83) in
  let s33 = wb(s32, 97, 65) in
  let s34 = wb(s33, 98, 84) in
  let s35 = w_be32(s34, 224, 2048) in
  w_be32(s35, 240, 100925440);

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
  let s1 = validate_saturn_core(s, buf_len) in
  rec_test(s1, tid, exp_err);

fn t_mut(s:ints, tid:int, off:int, val:int, exp_err:int) -> ints =
  run_case(wb(build_base(s), off, val), tid, 256, exp_err);

fn run_pos_batch(s:ints) -> ints =
  let s0  = run_case(build_base(s), 0, 256, 0) in
  let s1  = run_case(build_base(s0), 1, 512, 0) in
  let s2  = t_mut(s1, 2, 64, 74, 0) in
  let s3  = t_mut(s2, 3, 64, 84, 0) in
  let s4  = t_mut(s3, 4, 64, 85, 0) in
  let s5  = t_mut(s4, 5, 64, 66, 0) in
  let s6  = t_mut(s5, 6, 64, 75, 0) in
  let s7  = t_mut(s6, 7, 64, 65, 0) in
  let s8  = t_mut(s7, 8, 64, 69, 0) in
  let s9  = t_mut(s8, 9, 64, 76, 0) in
  let s10 = t_mut(s9, 10, 64, 32, 0) in
  let s11 = run_case(w_be32(build_base(s10), 224, 1), 11, 256, 0) in
  let s12 = run_case(w_be32(build_base(s11), 224, 65536), 12, 256, 0) in
  let s13 = t_mut(s12, 13, 16, 126, 0) in
  let s14 = t_mut(s13, 14, 96, 65, 0) in
  t_mut(s14, 15, 207, 90, 0);

fn run_neg_batch1(s:ints) -> ints =
  let s16 = run_case(build_base(s), 16, 0, 1) in
  let s17 = run_case(build_base(s16), 17, 128, 1) in
  let s18 = run_case(build_base(s17), 18, 255, 1) in
  let s19 = t_mut(s18, 19, 0, 88, 2) in
  let s20 = t_mut(s19, 20, 5, 68, 2) in
  let s21 = t_mut(s20, 21, 14, 77, 2) in
  let s22 = t_mut(s21, 22, 15, 0, 2) in
  let s23 = t_mut(s22, 23, 48, 65, 3) in
  let s24 = t_mut(s23, 24, 51, 32, 3) in
  let s25 = t_mut(s24, 25, 55, 47, 3) in
  let s26 = t_mut(s25, 26, 55, 58, 3) in
  let s27 = t_mut(s26, 27, 56, 68, 4) in
  let s28 = t_mut(s27, 28, 57, 86, 4) in
  t_mut(s28, 29, 58, 95, 4);

fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut(s,   30, 64, 88, 5) in
  let s31 = t_mut(s30, 31, 65, 0, 5) in
  let s32 = t_mut(s31, 32, 70, 106, 5) in
  let s33 = t_mut(s32, 33, 73, 49, 5) in
  let s34 = t_mut(s33, 34, 16, 0, 6) in
  let s35 = t_mut(s34, 35, 32, 10, 6) in
  let s36 = t_mut(s35, 36, 80, 127, 6) in
  let s37 = t_mut(s36, 37, 96, 0, 6) in
  let s38 = t_mut(s37, 38, 150, 31, 6) in
  let s39 = t_mut(s38, 39, 207, 200, 6) in
  let s40 = run_case(w_be32(build_base(s39), 224, 0), 40, 256, 7) in
  let s41 = t_mut(s40, 41, 224, 128, 7) in
  let s42 = t_mut(s41, 42, 224, 255, 7) in
  t_mut(s42, 43, 224, 200, 7);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1396790320);

fn finalize_summary(s:ints) -> ints =
  let ip = rs(s, 6001) in
  let fr = rs(s, 6002) in
  let s1 = ws(s,  7941, ip) in
  let s2 = ws(s1, 7942, fr) in
  ws(s2, 7943, 1396790320);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
