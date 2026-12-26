// GS-CODE-PURE-GS-ADF-ACORN-ADFS-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Acorn ADFS OldMap
// 512-byte free-space map header (sectors 0 & 1) and optional "Hugo"/"Nick"
// 4-byte directory marker.
//
// Region layout (8192 ints):
//   0..515    : ADFS OldMap sector0 (0..255), sector1 (256..511),
//               optional directory magic (512..515)
//   6000..6005: scratch slots (csum0, csum1, err, total_sectors, free_end, boot_opt)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_sec,
//               last_free_end, 0x41444653]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn csum_fold(acc:int, b:int) -> int =
  ((acc > 255) ? ((acc & 255) + 1) : acc) + (b & 255);

fn csum0_step(s:ints, i:int, arg:int) -> ints =
  let prev = (i == 0) ? 0 : rs(s, 6000) in
  let b = rb(s, arg + (254 - i)) in
  ws(s, 6000, csum_fold(prev, b));

fn csum1_step(s:ints, i:int, arg:int) -> ints =
  let prev = (i == 0) ? 0 : rs(s, 6001) in
  let b = rb(s, arg + (254 - i)) in
  ws(s, 6001, csum_fold(prev, b));

fn calc_csum0(s:ints) -> ints =
  iterate(csum0_step, 255, s, 0);

fn calc_csum1(s:ints) -> ints =
  iterate(csum1_step, 255, s, 256);

fn le24(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536);

fn is_ascii_print(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

fn name_bad_s0(s:ints) -> int =
  let ok =
    is_ascii_print(rb(s, 247)) +
    is_ascii_print(rb(s, 248)) +
    is_ascii_print(rb(s, 249)) +
    is_ascii_print(rb(s, 250)) +
    is_ascii_print(rb(s, 251)) in
  (ok == 5) ? 0 : 1;

fn name_bad_s1(s:ints) -> int =
  let ok =
    is_ascii_print(rb(s, 502)) +
    is_ascii_print(rb(s, 503)) +
    is_ascii_print(rb(s, 504)) +
    is_ascii_print(rb(s, 505)) +
    is_ascii_print(rb(s, 506)) in
  (ok == 5) ? 0 : 1;

fn is_dir_hugo(s:ints, off:int) -> int =
  ((rb(s, off) == 72) && (rb(s, off + 1) == 117) && (rb(s, off + 2) == 103) && (rb(s, off + 3) == 111)) ? 1 : 0;

fn is_dir_nick(s:ints, off:int) -> int =
  ((rb(s, off) == 78) && (rb(s, off + 1) == 105) && (rb(s, off + 2) == 99) && (rb(s, off + 3) == 107)) ? 1 : 0;

fn validate_adfs_core(s:ints, buf_len:int, mode:int) -> ints =
  let s1 = calc_csum0(s) in
  let s2 = calc_csum1(s1) in
  let c0 = rs(s2, 6000) & 255 in
  let c1 = rs(s2, 6001) & 255 in
  let e0 = rb(s2, 255) in
  let e1 = rb(s2, 511) in
  let tsec = le24(s2, 252) in
  let fend = rb(s2, 510) in
  let bopt = rb(s2, 509) in
  let nbad = ((name_bad_s0(s2) + name_bad_s1(s2)) > 0) ? 1 : 0 in
  let dok = ((is_dir_hugo(s2, 512) + is_dir_nick(s2, 512)) > 0) ? 1 : 0 in
  let err =
    (buf_len < 512) ? 1 :
    (c0 != e0) ? 2 :
    (c1 != e1) ? 3 :
    ((tsec < 320) || (tsec > 65536)) ? 4 :
    ((fend > 246) || ((fend % 3) != 0)) ? 5 :
    (nbad != 0) ? 6 :
    (bopt > 3) ? 7 :
    ((mode != 0) && (mode != 1)) ? 8 :
    ((mode == 1) && (buf_len < 516)) ? 8 :
    ((mode == 1) && (dok == 0)) ? 9 :
    0 in
  let s3 = ws(s2, 6002, err) in
  let s4 = ws(s3, 6003, tsec) in
  let s5 = ws(s4, 6004, fend) in
  ws(s5, 6005, bopt);

// Zero buffer 0..515
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 516, s, 0);

// Write canonical valid 10-byte printable ASCII disc_name "ACORNDISK1"
fn set_valid_name(s:ints) -> ints =
  let s1 = wb(s, 247, 65) in
  let s2 = wb(s1, 248, 67) in
  let s3 = wb(s2, 249, 79) in
  let s4 = wb(s3, 250, 82) in
  let s5 = wb(s4, 251, 78) in
  let s6 = wb(s5, 502, 68) in
  let s7 = wb(s6, 503, 73) in
  let s8 = wb(s7, 504, 83) in
  let s9 = wb(s8, 505, 75) in
  wb(s9, 506, 49);

// Write LE24 total_sectors at 252..254
fn set_total_sectors(s:ints, val:int) -> ints =
  let s1 = wb(s, 252, val & 255) in
  let s2 = wb(s1, 253, (val / 256) & 255) in
  wb(s2, 254, (val / 65536) & 255);

// Write directory marker "Hugo" or "Nick" at 512..515
fn set_hugo(s:ints) -> ints =
  let s1 = wb(s, 512, 72) in
  let s2 = wb(s1, 513, 117) in
  let s3 = wb(s2, 514, 103) in
  wb(s3, 515, 111);

fn set_nick(s:ints) -> ints =
  let s1 = wb(s, 512, 78) in
  let s2 = wb(s1, 513, 105) in
  let s3 = wb(s2, 514, 99) in
  wb(s3, 515, 107);

// Recompute and store valid checksums at 255 and 511
fn fix_csums(s:ints) -> ints =
  let s1 = calc_csum0(s) in
  let s2 = calc_csum1(s1) in
  let c0 = rs(s2, 6000) & 255 in
  let c1 = rs(s2, 6001) & 255 in
  let s3 = wb(s2, 255, c0) in
  wb(s3, 511, c1);

// Build baseline valid ADFS OldMap image (total_sectors=3200, free_end=15, boot_opt=2)
fn build_base(s:ints) -> ints =
  let s0 = zero_buf(s) in
  let s1 = set_valid_name(s0) in
  let s2 = set_total_sectors(s1, 3200) in
  let s3 = wb(s2, 507, 18) in
  let s4 = wb(s3, 508, 52) in
  let s5 = wb(s4, 509, 2) in
  let s6 = wb(s5, 510, 15) in
  let s7 = wb(s6, 0, 200) in
  let s8 = wb(s7, 1, 1) in
  let s9 = wb(s8, 256, 120) in
  let s10 = set_hugo(s9) in
  fix_csums(s10);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = rs(s, 6002) in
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

fn run_case(s:ints, tid:int, buf_len:int, mode:int, exp_err:int) -> ints =
  let s1 = validate_adfs_core(s, buf_len, mode) in
  rec_test(s1, tid, exp_err);

fn t_pos_base(s:ints, tid:int) -> ints =
  run_case(build_base(s), tid, 512, 0, 0);

fn t_pos_sec(s:ints, tid:int, sec:int, fend:int, bopt:int) -> ints =
  let b = build_base(s) in
  let b1 = set_total_sectors(b, sec) in
  let b2 = wb(b1, 510, fend) in
  let b3 = wb(b2, 509, bopt) in
  let b4 = fix_csums(b3) in
  run_case(b4, tid, 512, 0, 0);

fn t_pos_hugo(s:ints, tid:int) -> ints =
  let b = set_hugo(build_base(s)) in
  run_case(b, tid, 516, 1, 0);

fn t_pos_nick(s:ints, tid:int) -> ints =
  let b = set_nick(build_base(s)) in
  run_case(b, tid, 516, 1, 0);

fn t_pos_name_char(s:ints, tid:int, off:int, ch:int) -> ints =
  let b = fix_csums(wb(build_base(s), off, ch)) in
  run_case(b, tid, 512, 0, 0);

fn t_neg_trunc(s:ints, tid:int, blen:int, mode:int, exp:int) -> ints =
  run_case(build_base(s), tid, blen, mode, exp);

fn t_neg_csum(s:ints, tid:int, off:int, delta:int, exp:int) -> ints =
  let b = build_base(s) in
  let old = rb(b, off) in
  let b1 = wb(b, off, (old + delta) & 255) in
  run_case(b1, tid, 512, 0, exp);

fn t_neg_sec(s:ints, tid:int, sec:int) -> ints =
  let b = fix_csums(set_total_sectors(build_base(s), sec)) in
  run_case(b, tid, 512, 0, 4);

fn t_neg_fend(s:ints, tid:int, fend:int) -> ints =
  let b = fix_csums(wb(build_base(s), 510, fend)) in
  run_case(b, tid, 512, 0, 5);

fn t_neg_name(s:ints, tid:int, off:int, ch:int) -> ints =
  let b = fix_csums(wb(build_base(s), off, ch)) in
  run_case(b, tid, 512, 0, 6);

fn t_neg_bopt(s:ints, tid:int, bopt:int) -> ints =
  let b = fix_csums(wb(build_base(s), 509, bopt)) in
  run_case(b, tid, 512, 0, 7);

fn t_neg_mode(s:ints, tid:int, mode:int) -> ints =
  run_case(build_base(s), tid, 516, mode, 8);

fn t_neg_dir(s:ints, tid:int, off:int, ch:int) -> ints =
  let b = wb(build_base(s), off, ch) in
  run_case(b, tid, 516, 1, 9);

fn run_pos_batch(s:ints) -> ints =
  let s0  = t_pos_base(s, 0) in
  let s1  = t_pos_sec(s0, 1, 320, 0, 0) in
  let s2  = t_pos_sec(s1, 2, 640, 3, 1) in
  let s3  = t_pos_sec(s2, 3, 1280, 6, 2) in
  let s4  = t_pos_sec(s3, 4, 2560, 12, 3) in
  let s5  = t_pos_sec(s4, 5, 3200, 246, 0) in
  let s6  = t_pos_sec(s5, 6, 65536, 99, 2) in
  let s7  = t_pos_hugo(s6, 7) in
  let s8  = t_pos_nick(s7, 8) in
  let s9  = t_pos_name_char(s8, 9, 247, 32) in
  let s10 = t_pos_name_char(s9, 10, 251, 126) in
  let s11 = t_pos_name_char(s10, 11, 502, 97) in
  let s12 = t_pos_name_char(s11, 12, 506, 90) in
  let s13 = run_case(build_base(s12), 13, 1024, 0, 0) in
  let s14 = run_case(set_hugo(build_base(s13)), 14, 1024, 1, 0) in
  let s15 = run_case(set_nick(build_base(s14)), 15, 768, 1, 0) in
  let s16 = t_pos_sec(s15, 16, 1600, 30, 1) in
  t_pos_sec(s16, 17, 5120, 243, 3);

fn run_neg_batch1(s:ints) -> ints =
  let s18 = t_neg_trunc(s,   18, 0, 0, 1) in
  let s19 = t_neg_trunc(s18, 19, 255, 0, 1) in
  let s20 = t_neg_trunc(s19, 20, 511, 0, 1) in
  let s21 = t_neg_csum(s20,  21, 255, 1, 2) in
  let s22 = t_neg_csum(s21,  22, 0, 1, 2) in
  let s23 = t_neg_csum(s22,  23, 511, 1, 3) in
  let s24 = t_neg_csum(s23,  24, 256, 7, 3) in
  let s25 = t_neg_sec(s24,   25, 0) in
  let s26 = t_neg_sec(s25,   26, 319) in
  let s27 = t_neg_sec(s26,   27, 65537) in
  let s28 = t_neg_sec(s27,   28, 100000) in
  let s29 = t_neg_fend(s28,  29, 1) in
  t_neg_fend(s29, 30, 2);

fn run_neg_batch2(s:ints) -> ints =
  let s31 = t_neg_fend(s,    31, 247) in
  let s32 = t_neg_fend(s31,  32, 249) in
  let s33 = t_neg_fend(s32,  33, 255) in
  let s34 = t_neg_name(s33,  34, 247, 0) in
  let s35 = t_neg_name(s34,  35, 249, 31) in
  let s36 = t_neg_name(s35,  36, 502, 127) in
  let s37 = t_neg_name(s36,  37, 506, 200) in
  let s38 = t_neg_bopt(s37,  38, 4) in
  let s39 = t_neg_bopt(s38,  39, 255) in
  let s40 = t_neg_mode(s39,  40, 2) in
  let s41 = t_neg_trunc(s40, 41, 515, 1, 8) in
  let s42 = t_neg_dir(s41,   42, 512, 88) in
  t_neg_dir(s42, 43, 515, 33);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1094993491);

fn finalize_summary(s:ints) -> ints =
  let tsec = rs(s, 6003) in
  let fend = rs(s, 6004) in
  let s1 = ws(s,  7941, tsec) in
  let s2 = ws(s1, 7942, fend) in
  ws(s2, 7943, 1094993491);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
