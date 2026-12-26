// GS-CODE-PURE-GS-SEGA-CD-ISO-IP-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Sega CD / Mega-CD
// 512-byte disc boot sector header (0x000..0x1FF).
//
// Region layout (8192 ints):
//   0..511    : synthetic 512-byte Sega CD boot sector (1 byte per int)
//   6000..6004: scratch slots (err, last_ip_size, last_sp_size, vol_bad, sys_bad)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_ip_size,
//               last_sp_size, 0x53434430]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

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

// Common 4-byte prefix "SEGA" at 0x00..0x03
fn is_sega_at(s:ints, off:int) -> int =
  ((rb(s, off) == 83) && (rb(s, off + 1) == 69) && (rb(s, off + 2) == 71) && (rb(s, off + 3) == 65)) ? 1 : 0;

// "SEGADISCSYSTEM  " at 0x00..0x0F
fn is_disc_system(s:ints) -> int =
  let p0 = ((is_sega_at(s, 0) == 1) && (rb(s, 4) == 68) && (rb(s, 5) == 73) && (rb(s, 6) == 83) && (rb(s, 7) == 67)) ? 1 : 0 in
  let p1 = ((rb(s, 8) == 83) && (rb(s, 9) == 89) && (rb(s, 10) == 83) && (rb(s, 11) == 84) &&
            (rb(s, 12) == 69) && (rb(s, 13) == 77) && (rb(s, 14) == 32) && (rb(s, 15) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

// "SEGABOOTDISC    " at 0x00..0x0F
fn is_boot_disc(s:ints) -> int =
  let p0 = ((is_sega_at(s, 0) == 1) && (rb(s, 4) == 66) && (rb(s, 5) == 79) && (rb(s, 6) == 79) && (rb(s, 7) == 84)) ? 1 : 0 in
  let p1 = ((rb(s, 8) == 68) && (rb(s, 9) == 73) && (rb(s, 10) == 83) && (rb(s, 11) == 67) &&
            (rb(s, 12) == 32) && (rb(s, 13) == 32) && (rb(s, 14) == 32) && (rb(s, 15) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

// "SEGADISC        " at 0x00..0x0F
fn is_sega_disc(s:ints) -> int =
  let p0 = ((is_sega_at(s, 0) == 1) && (rb(s, 4) == 68) && (rb(s, 5) == 73) && (rb(s, 6) == 83) && (rb(s, 7) == 67)) ? 1 : 0 in
  let p1 = ((rb(s, 8) == 32) && (rb(s, 9) == 32) && (rb(s, 10) == 32) && (rb(s, 11) == 32) &&
            (rb(s, 12) == 32) && (rb(s, 13) == 32) && (rb(s, 14) == 32) && (rb(s, 15) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

fn is_valid_disc_id(s:ints) -> int =
  ((is_disc_system(s) == 1) || (is_boot_disc(s) == 1) || (is_sega_disc(s) == 1)) ? 1 : 0;

// Embedded Mega Drive header at 0x100..0x10F (256..271)
// "SEGA MEGA DRIVE "
fn is_md_magic(s:ints) -> int =
  let p0 = ((is_sega_at(s, 256) == 1) && (rb(s, 260) == 32) && (rb(s, 261) == 77) && (rb(s, 262) == 69) && (rb(s, 263) == 71)) ? 1 : 0 in
  let p1 = ((rb(s, 264) == 65) && (rb(s, 265) == 32) && (rb(s, 266) == 68) && (rb(s, 267) == 82) &&
            (rb(s, 268) == 73) && (rb(s, 269) == 86) && (rb(s, 270) == 69) && (rb(s, 271) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

// "SEGA GENESIS    "
fn is_gen_magic(s:ints) -> int =
  let p0 = ((is_sega_at(s, 256) == 1) && (rb(s, 260) == 32) && (rb(s, 261) == 71) && (rb(s, 262) == 69) && (rb(s, 263) == 78)) ? 1 : 0 in
  let p1 = ((rb(s, 264) == 69) && (rb(s, 265) == 83) && (rb(s, 266) == 73) && (rb(s, 267) == 83) &&
            (rb(s, 268) == 32) && (rb(s, 269) == 32) && (rb(s, 270) == 32) && (rb(s, 271) == 32)) ? 1 : 0 in
  ((p0 + p1) == 2) ? 1 : 0;

fn is_valid_console_magic(s:ints) -> int =
  ((is_md_magic(s) == 1) || (is_gen_magic(s) == 1)) ? 1 : 0;

// Flat iterate checks
fn vol_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6003) in
  let cur = rb(s, 16 + i) in
  let bad = (is_print(cur) == 0) ? 1 : prev in
  ws(s, 6003, bad);

fn sys_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let cur = rb(s, 32 + i) in
  let bad = (is_print(cur) == 0) ? 1 : prev in
  ws(s, 6004, bad);

fn validate_scd(s:ints, buf_len:int) -> ints =
  let s0 = ws(s, 6003, 0) in
  let s1 = ws(s0, 6004, 0) in
  let s2 = iterate(vol_step, 11, s1, 0) in
  let s3 = iterate(sys_step, 11, s2, 0) in
  let id_ok = is_valid_disc_id(s3) in
  let vbad = rs(s3, 6003) in
  let sbad = rs(s3, 6004) in
  let hi_bad = ((be32_hi_bad(s3, 48) != 0) || (be32_hi_bad(s3, 52) != 0) ||
                (be32_hi_bad(s3, 64) != 0) || (be32_hi_bad(s3, 68) != 0)) ? 1 : 0 in
  let ip_sz = (hi_bad == 0) ? be32_pos(s3, 52) : 0 in
  let sp_sz = (hi_bad == 0) ? be32_pos(s3, 68) : 0 in
  let cm_ok = is_valid_console_magic(s3) in
  let err =
    (buf_len < 512) ? 1 :
    (id_ok == 0) ? 2 :
    (vbad != 0) ? 3 :
    (sbad != 0) ? 4 :
    ((hi_bad != 0) || (ip_sz == 0)) ? 5 :
    (cm_ok == 0) ? 6 : 0 in
  let s4 = ws(s3, 6000, err) in
  let s5 = ws(s4, 6001, (err == 0) ? ip_sz : 0) in
  ws(s5, 6002, (err == 0) ? sp_sz : 0);

// Buffer helpers
fn fill_space_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 32);

fn set_disc_system(s:ints) -> ints =
  let s1 = wb(s, 0, 83) in let s2 = wb(s1, 1, 69) in let s3 = wb(s2, 2, 71) in let s4 = wb(s3, 3, 65) in
  let s5 = wb(s4, 4, 68) in let s6 = wb(s5, 5, 73) in let s7 = wb(s6, 6, 83) in let s8 = wb(s7, 7, 67) in
  let s9 = wb(s8, 8, 83) in let s10 = wb(s9, 9, 89) in let s11 = wb(s10, 10, 83) in let s12 = wb(s11, 11, 84) in
  let s13 = wb(s12, 12, 69) in let s14 = wb(s13, 13, 77) in let s15 = wb(s14, 14, 32) in wb(s15, 15, 32);

fn set_boot_disc(s:ints) -> ints =
  let s1 = wb(s, 0, 83) in let s2 = wb(s1, 1, 69) in let s3 = wb(s2, 2, 71) in let s4 = wb(s3, 3, 65) in
  let s5 = wb(s4, 4, 66) in let s6 = wb(s5, 5, 79) in let s7 = wb(s6, 6, 79) in let s8 = wb(s7, 7, 84) in
  let s9 = wb(s8, 8, 68) in let s10 = wb(s9, 9, 73) in let s11 = wb(s10, 10, 83) in let s12 = wb(s11, 11, 67) in
  let s13 = wb(s12, 12, 32) in let s14 = wb(s13, 13, 32) in let s15 = wb(s14, 14, 32) in wb(s15, 15, 32);

fn set_sega_disc(s:ints) -> ints =
  let s1 = wb(s, 0, 83) in let s2 = wb(s1, 1, 69) in let s3 = wb(s2, 2, 71) in let s4 = wb(s3, 3, 65) in
  let s5 = wb(s4, 4, 68) in let s6 = wb(s5, 5, 73) in let s7 = wb(s6, 6, 83) in let s8 = wb(s7, 7, 67) in
  let s9 = wb(s8, 8, 32) in let s10 = wb(s9, 9, 32) in let s11 = wb(s10, 10, 32) in let s12 = wb(s11, 11, 32) in
  let s13 = wb(s12, 12, 32) in let s14 = wb(s13, 13, 32) in let s15 = wb(s14, 14, 32) in wb(s15, 15, 32);

fn set_md_magic(s:ints) -> ints =
  let s1 = wb(s, 256, 83) in let s2 = wb(s1, 257, 69) in let s3 = wb(s2, 258, 71) in let s4 = wb(s3, 259, 65) in
  let s5 = wb(s4, 260, 32) in let s6 = wb(s5, 261, 77) in let s7 = wb(s6, 262, 69) in let s8 = wb(s7, 263, 71) in
  let s9 = wb(s8, 264, 65) in let s10 = wb(s9, 265, 32) in let s11 = wb(s10, 266, 68) in let s12 = wb(s11, 267, 82) in
  let s13 = wb(s12, 268, 73) in let s14 = wb(s13, 269, 86) in let s15 = wb(s14, 270, 69) in wb(s15, 271, 32);

fn set_gen_magic(s:ints) -> ints =
  let s1 = wb(s, 256, 83) in let s2 = wb(s1, 257, 69) in let s3 = wb(s2, 258, 71) in let s4 = wb(s3, 259, 65) in
  let s5 = wb(s4, 260, 32) in let s6 = wb(s5, 261, 71) in let s7 = wb(s6, 262, 69) in let s8 = wb(s7, 263, 78) in
  let s9 = wb(s8, 264, 69) in let s10 = wb(s9, 265, 83) in let s11 = wb(s10, 266, 73) in let s12 = wb(s11, 267, 83) in
  let s13 = wb(s12, 268, 32) in let s14 = wb(s13, 269, 32) in let s15 = wb(s14, 270, 32) in wb(s15, 271, 32);

fn build_base(s:ints) -> ints =
  let s0 = iterate(fill_space_step, 512, s, 0) in
  let s1 = set_disc_system(s0) in
  let s2 = w_be16(s1, 28, 256) in
  let s3 = w_be32(s2, 48, 512) in
  let s4 = w_be32(s3, 52, 2048) in
  let s5 = w_be32(s4, 64, 4096) in
  let s6 = w_be32(s5, 68, 8192) in
  set_md_magic(s6);

fn rec_case(s:ints, tid:int, buf_len:int, expect_err:int) -> ints =
  let sv = validate_scd(s, buf_len) in
  let got = rs(sv, 6000) in
  let ok = (got == expect_err) ? 1 : 0 in
  let tot = rs(sv, 7936) in
  let pss = rs(sv, 7937) in
  let fll = rs(sv, 7938) in
  let okc = rs(sv, 7939) in
  let rjc = rs(sv, 7940) in
  let s1 = ws(sv, 7936, tot + 1) in
  let s2 = ws(s1, 7937, pss + ok) in
  let s3 = ws(s2, 7938, fll + (1 - ok)) in
  let s4 = ws(s3, 7939, okc + ((expect_err == 0) ? ok : 0)) in
  let s5 = ws(s4, 7940, rjc + ((expect_err != 0) ? ok : 0)) in
  ws(s5, 7944 + tid, ok);

fn t_mut(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(wb(sb, off, val), tid, 512, exp);

// 16 valid vectors (tid 0..15)
fn run_pos_batch(s:ints) -> ints =
  let s0  = rec_case(build_base(s), 0, 512, 0) in
  let s1  = rec_case(build_base(s0), 1, 2048, 0) in
  let s2  = rec_case(set_boot_disc(build_base(s1)), 2, 512, 0) in
  let s3  = rec_case(set_sega_disc(build_base(s2)), 3, 512, 0) in
  let s4  = rec_case(set_gen_magic(build_base(s3)), 4, 512, 0) in
  let s5  = rec_case(set_gen_magic(set_boot_disc(build_base(s4))), 5, 512, 0) in
  let s6  = rec_case(set_gen_magic(set_sega_disc(build_base(s5))), 6, 512, 0) in
  let s7  = t_mut(s6, 7, 16, 65, 0) in
  let s8  = t_mut(s7, 8, 26, 90, 0) in
  let s9  = t_mut(s8, 9, 32, 83, 0) in
  let s10 = t_mut(s9, 10, 42, 48, 0) in
  let s11 = rec_case(w_be32(build_base(s10), 48, 0), 11, 512, 0) in
  let s12 = rec_case(w_be32(build_base(s11), 52, 1), 12, 512, 0) in
  let s13 = rec_case(w_be32(build_base(s12), 52, 65536), 13, 512, 0) in
  let s14 = rec_case(w_be32(build_base(s13), 68, 0), 14, 512, 0) in
  rec_case(w_be32(build_base(s14), 68, 131072), 15, 512, 0);

// 14 negative vectors (tid 16..29): truncation, disc ID, volume_name, system_name
fn run_neg_batch1(s:ints) -> ints =
  let s16 = rec_case(build_base(s), 16, 0, 1) in
  let s17 = rec_case(build_base(s16), 17, 15, 1) in
  let s18 = rec_case(build_base(s17), 18, 256, 1) in
  let s19 = rec_case(build_base(s18), 19, 511, 1) in
  let s20 = t_mut(s19, 20, 0, 88, 2) in
  let s21 = t_mut(s20, 21, 4, 65, 2) in
  let s22 = t_mut(s21, 22, 14, 65, 2) in
  let s23 = t_mut(s22, 23, 15, 0, 2) in
  let s24 = t_mut(s23, 24, 16, 0, 3) in
  let s25 = t_mut(s24, 25, 20, 10, 3) in
  let s26 = t_mut(s25, 26, 26, 127, 3) in
  let s27 = t_mut(s26, 27, 32, 0, 4) in
  let s28 = t_mut(s27, 28, 37, 31, 4) in
  t_mut(s28, 29, 42, 200, 4);

// 14 negative vectors (tid 30..43): ip/sp sizes & offsets, embedded console magic
fn run_neg_batch2(s:ints) -> ints =
  let s30 = rec_case(w_be32(build_base(s), 52, 0), 30, 512, 5) in
  let s31 = t_mut(s30, 31, 48, 128, 5) in
  let s32 = t_mut(s31, 32, 52, 128, 5) in
  let s33 = t_mut(s32, 33, 52, 255, 5) in
  let s34 = t_mut(s33, 34, 64, 128, 5) in
  let s35 = t_mut(s34, 35, 68, 128, 5) in
  let s36 = t_mut(s35, 36, 256, 88, 6) in
  let s37 = t_mut(s36, 37, 260, 45, 6) in
  let s38 = t_mut(s37, 38, 261, 65, 6) in
  let s39 = t_mut(s38, 39, 266, 65, 6) in
  let s40 = t_mut(s39, 40, 271, 65, 6) in
  let s41 = t_mut(s40, 41, 271, 0, 6) in
  let s42 = rec_case(wb(set_gen_magic(build_base(s41)), 267, 65), 42, 512, 6) in
  rec_case(wb(set_boot_disc(build_base(s42)), 256, 0), 43, 512, 6);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1396917296);

fn finalize_summary(s:ints) -> ints =
  let ip = rs(s, 6001) in
  let sp = rs(s, 6002) in
  let s1 = ws(s,  7941, ip) in
  let s2 = ws(s1, 7942, sp) in
  ws(s2, 7943, 1396917296);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
