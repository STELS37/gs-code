// GS-CODE-PURE-GS-SEGA-MD-SMD-COPIER-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Sega Mega Drive /
// Genesis (.smd) Super Magic Drive 512-byte copier header & 16KB block count.
//
// Region layout (8192 ints):
//   0..511    : synthetic 512-byte SMD copier header (1 byte per int)
//   6000..6004: scratch slots (err, last_num_blocks, last_exp_size, zero1_bad, pad_bad)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_num_blocks,
//               last_exp_size, 0x534D4430]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

// Flat iterate step: check bytes 0x03..0x07 are all 0
fn zero1_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6003) in
  let cur = rb(s, 3 + i) in
  let bad = (cur != 0) ? 1 : prev in
  ws(s, 6003, bad);

// Flat iterate step: check strict zero padding 0x0B..0x1FF (501 bytes)
fn pad_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let cur = rb(s, 11 + i) in
  let bad = (cur != 0) ? 1 : prev in
  ws(s, 6004, bad);

// Validate 512-byte Super Magic Drive copier header against buf_len
fn validate_smd(s:ints, buf_len:int) -> ints =
  let s0 = ws(s, 6003, 0) in
  let s1 = ws(s0, 6004, 0) in
  let s2 = iterate(zero1_step, 5, s1, 0) in
  let s3 = iterate(pad_step, 501, s2, 0) in
  let nblk = rb(s3, 0) in
  let m03 = rb(s3, 1) in
  let split = rb(s3, 2) in
  let z1_bad = rs(s3, 6003) in
  let sig_ok = ((rb(s3, 8) == 170) && (rb(s3, 9) == 187)) ? 1 : 0 in
  let ftype = rb(s3, 10) in
  let pad_bad = rs(s3, 6004) in
  let payload = nblk * 16384 in
  let rem = (buf_len >= 512) ? (buf_len - 512) : (0 - 1) in
  let err =
    (buf_len < 512) ? 1 :
    ((nblk < 1) || (nblk > 255)) ? 2 :
    (m03 != 3) ? 3 :
    ((split != 0) && (split != 64)) ? 4 :
    (z1_bad != 0) ? 5 :
    (sig_ok == 0) ? 6 :
    ((ftype != 6) && (ftype != 7)) ? 7 :
    (pad_bad != 0) ? 8 :
    ((rem < 0) || (payload > rem)) ? 9 : 0 in
  let s4 = ws(s3, 6000, err) in
  let s5 = ws(s4, 6001, (err == 0) ? nblk : 0) in
  ws(s5, 6002, (err == 0) ? (512 + payload) : 0);

// Buffer helpers
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn build_base(s:ints) -> ints =
  let s0 = iterate(zero_step, 512, s, 0) in
  let s1 = wb(s0, 0, 1) in
  let s2 = wb(s1, 1, 3) in
  let s3 = wb(s2, 2, 0) in
  let s4 = wb(s3, 8, 170) in
  let s5 = wb(s4, 9, 187) in
  wb(s5, 10, 6);

fn build_blocks(s:ints, nblk:int) -> ints =
  wb(build_base(s), 0, nblk);

// Record test case result into summary 7936..7943 and flag slot 7944 + tid
fn rec_case(s:ints, tid:int, buf_len:int, expect_err:int) -> ints =
  let sv = validate_smd(s, buf_len) in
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

fn t_mut(s:ints, tid:int, off:int, val:int, buf_len:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(wb(sb, off, val), tid, buf_len, exp);

// 16 valid vectors (tid 0..15)
fn run_pos_batch(s:ints) -> ints =
  let s0  = rec_case(build_base(s), 0, 16896, 0) in
  let s1  = rec_case(build_base(s0), 1, 20000, 0) in
  let s2  = rec_case(wb(build_base(s1), 2, 64), 2, 16896, 0) in
  let s3  = rec_case(wb(build_base(s2), 10, 7), 3, 16896, 0) in
  let s4  = rec_case(wb(wb(build_base(s3), 2, 64), 10, 7), 4, 16896, 0) in
  let s5  = rec_case(build_blocks(s4, 2), 5, 33280, 0) in
  let s6  = rec_case(build_blocks(s5, 4), 6, 66048, 0) in
  let s7  = rec_case(build_blocks(s6, 8), 7, 131584, 0) in
  let s8  = rec_case(build_blocks(s7, 16), 8, 262656, 0) in
  let s9  = rec_case(build_blocks(s8, 32), 9, 524800, 0) in
  let s10 = rec_case(build_blocks(s9, 64), 10, 1049088, 0) in
  let s11 = rec_case(build_blocks(s10, 128), 11, 2097664, 0) in
  let s12 = rec_case(build_blocks(s11, 255), 12, 4178432, 0) in
  let s13 = rec_case(build_blocks(s12, 255), 13, 4178944, 0) in
  let s14 = rec_case(wb(build_blocks(s13, 32), 2, 64), 14, 524800, 0) in
  rec_case(wb(build_blocks(s14, 16), 10, 7), 15, 262656, 0);

// 14 negative vectors (tid 16..29): truncation, num_blocks, magic_03, split_flag, zero1, sig
fn run_neg_batch1(s:ints) -> ints =
  let s16 = rec_case(build_base(s), 16, 0, 1) in
  let s17 = rec_case(build_base(s16), 17, 10, 1) in
  let s18 = rec_case(build_base(s17), 18, 256, 1) in
  let s19 = rec_case(build_base(s18), 19, 511, 1) in
  let s20 = t_mut(s19, 20, 0, 0, 16896, 2) in
  let s21 = t_mut(s20, 21, 1, 0, 16896, 3) in
  let s22 = t_mut(s21, 22, 1, 4, 16896, 3) in
  let s23 = t_mut(s22, 23, 2, 1, 16896, 4) in
  let s24 = t_mut(s23, 24, 2, 63, 16896, 4) in
  let s25 = t_mut(s24, 25, 2, 128, 16896, 4) in
  let s26 = t_mut(s25, 26, 3, 1, 16896, 5) in
  let s27 = t_mut(s26, 27, 7, 255, 16896, 5) in
  let s28 = t_mut(s27, 28, 8, 171, 16896, 6) in
  t_mut(s28, 29, 9, 186, 16896, 6);

// 14 negative vectors (tid 30..43): file_type, padding, block-count bounds
fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut(s, 30, 10, 0, 16896, 7) in
  let s31 = t_mut(s30, 31, 10, 5, 16896, 7) in
  let s32 = t_mut(s31, 32, 10, 8, 16896, 7) in
  let s33 = t_mut(s32, 33, 10, 255, 16896, 7) in
  let s34 = t_mut(s33, 34, 11, 1, 16896, 8) in
  let s35 = t_mut(s34, 35, 16, 128, 16896, 8) in
  let s36 = t_mut(s35, 36, 128, 42, 16896, 8) in
  let s37 = t_mut(s36, 37, 255, 1, 16896, 8) in
  let s38 = t_mut(s37, 38, 510, 1, 16896, 8) in
  let s39 = t_mut(s38, 39, 511, 255, 16896, 8) in
  let s40 = rec_case(build_base(s39), 40, 512, 9) in
  let s41 = rec_case(build_base(s40), 41, 16895, 9) in
  let s42 = rec_case(build_blocks(s41, 2), 42, 33279, 9) in
  rec_case(build_blocks(s42, 255), 43, 4178431, 9);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1397572656);

fn finalize_summary(s:ints) -> ints =
  let nb = rs(s, 6001) in
  let es = rs(s, 6002) in
  let s1 = ws(s,  7941, nb) in
  let s2 = ws(s1, 7942, es) in
  ws(s2, 7943, 1397572656);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
