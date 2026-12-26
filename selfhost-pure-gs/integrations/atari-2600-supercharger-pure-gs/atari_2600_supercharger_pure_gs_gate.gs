// GS-CODE-PURE-GS-ATARI-2600-SUPERCHARGER-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Atari 2600 Starpath
// Supercharger (.ar) 256-byte header block (0x00..0xFF), page table & checksum.
//
// Region layout (8192 ints):
//   0..255    : synthetic 256-byte Supercharger header (1 byte per int)
//   6000..6005: scratch slots (err, last_num_pages, last_start_addr, sum_acc, pg_bad, np_slot)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_num_pages,
//               last_start_addr, 0x53435230]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn le16(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256);

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v / 256) & 255);

// Flat iterate step: accumulate 8-bit sum over bytes 0x00..0xFF
fn sum_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6003) in
  let cur = rb(s, i) in
  ws(s, 6003, (prev + cur) & 255);

// Flat iterate step: check active page table entries 0x10..0x27 (<= 0x1F)
fn page_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6004) in
  let np = rs(s, 6005) in
  let cur = rb(s, 16 + i) in
  let bad = ((i < np) && (cur > 31)) ? 1 : prev in
  ws(s, 6004, bad);

// Validate 256-byte Starpath Supercharger header against buf_len
fn validate_ar(s:ints, buf_len:int) -> ints =
  let np = rb(s, 3) in
  let s0 = ws(s, 6003, 0) in
  let s1 = ws(s0, 6004, 0) in
  let s2 = ws(s1, 6005, ((np >= 1) && (np <= 24)) ? np : 0) in
  let s3 = iterate(sum_step, 256, s2, 0) in
  let s4 = iterate(page_step, 24, s3, 0) in
  let start_addr = le16(s4, 0) in
  let ctrl = rb(s4, 2) in
  let sum8 = rs(s4, 6003) in
  let pg_bad = rs(s4, 6004) in
  let err =
    (buf_len < 256) ? 1 :
    ((start_addr < 61440) || (start_addr > 65528)) ? 2 :
    (ctrl > 31) ? 3 :
    ((np < 1) || (np > 24)) ? 4 :
    (pg_bad != 0) ? 5 :
    (sum8 != 85) ? 6 : 0 in
  let s5 = ws(s4, 6000, err) in
  let s6 = ws(s5, 6001, (err == 0) ? np : 0) in
  ws(s6, 6002, (err == 0) ? start_addr : 0);

// Recompute checksum byte at offset 4 so sum(0..255) & 255 == 0x55 (85)
fn fix_checksum(s:ints) -> ints =
  let s0 = wb(s, 4, 0) in
  let s1 = ws(s0, 6003, 0) in
  let s2 = iterate(sum_step, 256, s1, 0) in
  let cur_sum = rs(s2, 6003) in
  let chk = (85 - cur_sum) & 255 in
  wb(s2, 4, chk);

fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

fn build_base(s:ints) -> ints =
  let s0 = iterate(zero_step, 256, s, 0) in
  let s1 = w_le16(s0, 0, 61440) in
  let s2 = wb(s1, 2, 0) in
  let s3 = wb(s2, 3, 4) in
  let s4 = wb(s3, 5, 1) in
  let s5 = w_le16(s4, 6, 100) in
  let s6 = wb(s5, 16, 0) in
  let s7 = wb(s6, 17, 1) in
  let s8 = wb(s7, 18, 2) in
  let s9 = wb(s8, 19, 3) in
  fix_checksum(s9);

// Record test case result into summary 7936..7943 and flag slot 7944 + tid
fn rec_case(s:ints, tid:int, buf_len:int, expect_err:int) -> ints =
  let sv = validate_ar(s, buf_len) in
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

fn t_mut_fix(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = fix_checksum(wb(build_base(s), off, val)) in
  rec_case(sb, tid, 256, exp);

fn t_mut16_fix(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = fix_checksum(w_le16(build_base(s), off, val)) in
  rec_case(sb, tid, 256, exp);

fn t_raw(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = wb(build_base(s), off, val) in
  rec_case(sb, tid, 256, exp);

// 16 valid vectors (tid 0..15)
fn run_pos_batch(s:ints) -> ints =
  let s0  = rec_case(build_base(s), 0, 256, 0) in
  let s1  = rec_case(build_base(s0), 1, 8448, 0) in
  let s2  = t_mut16_fix(s1, 2, 0, 65528, 0) in
  let s3  = t_mut16_fix(s2, 3, 0, 63488, 0) in
  let s4  = t_mut_fix(s3, 4, 2, 1, 0) in
  let s5  = t_mut_fix(s4, 5, 2, 15, 0) in
  let s6  = t_mut_fix(s5, 6, 2, 31, 0) in
  let s7  = t_mut_fix(s6, 7, 3, 1, 0) in
  let s8  = t_mut_fix(s7, 8, 3, 12, 0) in
  let s9  = t_mut_fix(s8, 9, 3, 24, 0) in
  let s10 = t_mut_fix(s9, 10, 5, 0, 0) in
  let s11 = t_mut_fix(s10, 11, 5, 255, 0) in
  let s12 = t_mut16_fix(s11, 12, 6, 65535, 0) in
  let s13 = t_mut_fix(s12, 13, 16, 31, 0) in
  let s14 = t_mut_fix(s13, 14, 19, 31, 0) in
  t_mut_fix(s14, 15, 20, 255, 0);

// 14 negative vectors (tid 16..29): truncation, start_addr, control_byte, num_pages
fn run_neg_batch1(s:ints) -> ints =
  let s16 = rec_case(build_base(s), 16, 0, 1) in
  let s17 = rec_case(build_base(s16), 17, 15, 1) in
  let s18 = rec_case(build_base(s17), 18, 128, 1) in
  let s19 = rec_case(build_base(s18), 19, 255, 1) in
  let s20 = t_mut16_fix(s19, 20, 0, 0, 2) in
  let s21 = t_mut16_fix(s20, 21, 0, 61439, 2) in
  let s22 = t_mut16_fix(s21, 22, 0, 65529, 2) in
  let s23 = t_mut16_fix(s22, 23, 0, 65535, 2) in
  let s24 = t_mut_fix(s23, 24, 2, 32, 3) in
  let s25 = t_mut_fix(s24, 25, 2, 128, 3) in
  let s26 = t_mut_fix(s25, 26, 2, 255, 3) in
  let s27 = t_mut_fix(s26, 27, 3, 0, 4) in
  let s28 = t_mut_fix(s27, 28, 3, 25, 4) in
  t_mut_fix(s28, 29, 3, 255, 4);

// 14 negative vectors (tid 30..43): page table entries & checksum mismatch
fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut_fix(s, 30, 16, 32, 5) in
  let s31 = t_mut_fix(s30, 31, 17, 100, 5) in
  let s32 = t_mut_fix(s31, 32, 18, 255, 5) in
  let s33 = t_mut_fix(s32, 33, 19, 32, 5) in
  let s34 = rec_case(fix_checksum(wb(wb(build_base(s33), 3, 24), 39, 32)), 34, 256, 5) in
  let s35 = rec_case(fix_checksum(wb(wb(build_base(s34), 3, 8), 23, 200)), 35, 256, 5) in
  let s36 = t_raw(s35, 36, 4, 0, 6) in
  let s37 = t_raw(s36, 37, 4, 255, 6) in
  let s38 = t_raw(s37, 38, 5, 2, 6) in
  let s39 = t_raw(s38, 39, 6, 101, 6) in
  let s40 = t_raw(s39, 40, 16, 1, 6) in
  let s41 = t_raw(s40, 41, 100, 1, 6) in
  let s42 = t_raw(s41, 42, 200, 42, 6) in
  t_raw(s42, 43, 255, 1, 6);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1396920880);

fn finalize_summary(s:ints) -> ints =
  let np = rs(s, 6001) in
  let sa = rs(s, 6002) in
  let s1 = ws(s,  7941, np) in
  let s2 = ws(s1, 7942, sa) in
  ws(s2, 7943, 1396920880);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
