// GS-CODE-PURE-GS-D80-C8050-DISK-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Commodore 8050 (.d80)
// disk image geometry & CBM DOS 2.5C track-39/sector-0 256-byte header block.
//
// Region layout (8192 ints):
//   0..255    : track-39/sector-0 256-byte header block (1 byte per int)
//   6000..6005: scratch slots (err, bam_t, bam_s, dos_ver, disk_id_16, img_len)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_sectors,
//               last_dos_ver, 0x44383043]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn is_dname_byte_ok(b:int) -> int =
  (((b >= 32) && (b <= 126)) || (b == 160)) ? 1 : 0;

fn dname_ok(s:ints) -> int =
  let c0 =
    is_dname_byte_ok(rb(s, 6))  + is_dname_byte_ok(rb(s, 7))  +
    is_dname_byte_ok(rb(s, 8))  + is_dname_byte_ok(rb(s, 9))  +
    is_dname_byte_ok(rb(s, 10)) + is_dname_byte_ok(rb(s, 11)) +
    is_dname_byte_ok(rb(s, 12)) + is_dname_byte_ok(rb(s, 13)) in
  let c1 =
    is_dname_byte_ok(rb(s, 14)) + is_dname_byte_ok(rb(s, 15)) +
    is_dname_byte_ok(rb(s, 16)) + is_dname_byte_ok(rb(s, 17)) +
    is_dname_byte_ok(rb(s, 18)) + is_dname_byte_ok(rb(s, 19)) +
    is_dname_byte_ok(rb(s, 20)) + is_dname_byte_ok(rb(s, 21)) in
  ((c0 + c1) == 16) ? 1 : 0;

fn filler_ok(s:ints) -> int =
  ((rb(s, 22) == 160) && (rb(s, 23) == 160) &&
   (rb(s, 26) == 160) &&
   (rb(s, 29) == 160) && (rb(s, 30) == 160) &&
   (rb(s, 31) == 160) && (rb(s, 32) == 160)) ? 1 : 0;

fn dos_type_ok(s:ints) -> int =
  ((rb(s, 27) == 50) && (rb(s, 28) == 67)) ? 1 : 0;

fn img_len_ok(img_len:int) -> int =
  ((img_len == 0) || (img_len == 533248) || (img_len == 536832)) ? 1 : 0;

fn validate_d80_core(s:ints, buf_len:int, img_len:int) -> ints =
  let bt = rb(s, 0) in
  let bs = rb(s, 1) in
  let dv = rb(s, 2) in
  let u3 = rb(s, 3) in
  let dn = dname_ok(s) in
  let fl = filler_ok(s) in
  let dt = dos_type_ok(s) in
  let il = img_len_ok(img_len) in
  let did = rb(s, 24) + (rb(s, 25) * 256) in
  let err =
    (buf_len < 256) ? 1 :
    ((bt != 38) || (bs != 0)) ? 2 :
    (dv != 67) ? 3 :
    (u3 != 0) ? 4 :
    (dn == 0) ? 5 :
    (fl == 0) ? 6 :
    (dt == 0) ? 7 :
    (il == 0) ? 8 :
    0 in
  let s1 = ws(s, 6000, err) in
  let s2 = ws(s1, 6001, bt) in
  let s3 = ws(s2, 6002, bs) in
  let s4 = ws(s3, 6003, dv) in
  let s5 = ws(s4, 6004, did) in
  ws(s5, 6005, img_len);

// Buffer helpers
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 256, s, 0);

fn fill_dname_a0_step(s:ints, i:int, _arg:int) -> ints = wb(s, 6 + i, 160);

// Write canonical valid track-39/sector-0 header ("CBM 8050" padded with 0xA0)
fn build_base(s:ints) -> ints =
  let s0  = zero_buf(s) in
  let s1  = wb(s0, 0, 38) in
  let s2  = wb(s1, 1, 0) in
  let s3  = wb(s2, 2, 67) in
  let s4  = wb(s3, 3, 0) in
  let s5  = iterate(fill_dname_a0_step, 16, s4, 0) in
  let s6  = wb(s5, 6, 67) in
  let s7  = wb(s6, 7, 66) in
  let s8  = wb(s7, 8, 77) in
  let s9  = wb(s8, 9, 32) in
  let s10 = wb(s9, 10, 56) in
  let s11 = wb(s10, 11, 48) in
  let s12 = wb(s11, 12, 53) in
  let s13 = wb(s12, 13, 48) in
  let s14 = wb(s13, 22, 160) in
  let s15 = wb(s14, 23, 160) in
  let s16 = wb(s15, 24, 48) in
  let s17 = wb(s16, 25, 49) in
  let s18 = wb(s17, 26, 160) in
  let s19 = wb(s18, 27, 50) in
  let s20 = wb(s19, 28, 67) in
  let s21 = wb(s20, 29, 160) in
  let s22 = wb(s21, 30, 160) in
  let s23 = wb(s22, 31, 160) in
  wb(s23, 32, 160);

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

fn run_case(s:ints, tid:int, buf_len:int, img_len:int, exp_err:int) -> ints =
  let s1 = validate_d80_core(s, buf_len, img_len) in
  rec_test(s1, tid, exp_err);

fn t_mut_byte(s:ints, tid:int, off:int, val:int, img_len:int, exp_err:int) -> ints =
  run_case(wb(build_base(s), off, val), tid, 256, img_len, exp_err);

fn run_pos_batch(s:ints) -> ints =
  let s0  = run_case(build_base(s), 0, 256, 0, 0) in
  let s1  = run_case(build_base(s0), 1, 256, 533248, 0) in
  let s2  = run_case(build_base(s1), 2, 256, 536832, 0) in
  let s3  = run_case(build_base(s2), 3, 512, 0, 0) in
  let s4  = run_case(build_base(s3), 4, 512, 533248, 0) in
  let s5  = t_mut_byte(s4, 5, 6, 32, 0, 0) in
  let s6  = t_mut_byte(s5, 6, 6, 126, 0, 0) in
  let s7  = t_mut_byte(s6, 7, 21, 90, 0, 0) in
  let s8  = t_mut_byte(s7, 8, 21, 160, 0, 0) in
  let s9  = t_mut_byte(s8, 9, 24, 65, 533248, 0) in
  let s10 = t_mut_byte(s9, 10, 25, 66, 536832, 0) in
  let s11 = t_mut_byte(s10, 11, 4, 255, 0, 0) in
  let s12 = t_mut_byte(s11, 12, 5, 170, 0, 0) in
  let s13 = t_mut_byte(s12, 13, 13, 122, 0, 0) in
  let s14 = t_mut_byte(s13, 14, 15, 45, 533248, 0) in
  t_mut_byte(s14, 15, 24, 57, 536832, 0);

fn run_neg_batch1(s:ints) -> ints =
  let s16 = run_case(build_base(s), 16, 0, 0, 1) in
  let s17 = run_case(build_base(s16), 17, 128, 0, 1) in
  let s18 = run_case(build_base(s17), 18, 255, 0, 1) in
  let s19 = t_mut_byte(s18, 19, 0, 39, 0, 2) in
  let s20 = t_mut_byte(s19, 20, 0, 18, 0, 2) in
  let s21 = t_mut_byte(s20, 21, 1, 1, 0, 2) in
  let s22 = t_mut_byte(s21, 22, 1, 2, 0, 2) in
  let s23 = t_mut_byte(s22, 23, 2, 65, 0, 3) in
  let s24 = t_mut_byte(s23, 24, 2, 68, 0, 3) in
  let s25 = t_mut_byte(s24, 25, 2, 0, 0, 3) in
  let s26 = t_mut_byte(s25, 26, 3, 1, 0, 4) in
  let s27 = t_mut_byte(s26, 27, 3, 128, 0, 4) in
  let s28 = t_mut_byte(s27, 28, 6, 0, 0, 5) in
  t_mut_byte(s28, 29, 10, 31, 0, 5);

fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut_byte(s,   30, 15, 127, 0, 5) in
  let s31 = t_mut_byte(s30, 31, 21, 255, 0, 5) in
  let s32 = t_mut_byte(s31, 32, 22, 32, 0, 6) in
  let s33 = t_mut_byte(s32, 33, 23, 0, 0, 6) in
  let s34 = t_mut_byte(s33, 34, 26, 32, 0, 6) in
  let s35 = t_mut_byte(s34, 35, 29, 0, 0, 6) in
  let s36 = t_mut_byte(s35, 36, 32, 161, 0, 6) in
  let s37 = t_mut_byte(s36, 37, 27, 49, 0, 7) in
  let s38 = t_mut_byte(s37, 38, 28, 65, 0, 7) in
  let s39 = t_mut_byte(s38, 39, 28, 68, 0, 7) in
  let s40 = run_case(build_base(s39), 40, 256, 174848, 8) in
  let s41 = run_case(build_base(s40), 41, 256, 533247, 8) in
  let s42 = run_case(build_base(s41), 42, 256, 533249, 8) in
  run_case(build_base(s42), 43, 256, 1066496, 8);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1144533059);

fn finalize_summary(s:ints) -> ints =
  let il = rs(s, 6005) in
  let dv = rs(s, 6003) in
  let s1 = ws(s,  7941, il / 256) in
  let s2 = ws(s1, 7942, dv) in
  ws(s2, 7943, 1144533059);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
