// SNES MSU-1 .pcm streaming audio "MSU1" 8-byte header & loop point bounds validator
// BL-051: pure-GS zero-libc static ELF64, strict linear s:ints, flat iterate, zero bit-31 shifts

fn b_at(s: ints, off: int) -> int = ints_get(s, off, 0);

fn zero_hdr_step(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn validate_and_store(s: ints, raw_len: int, buf_len: int, tid: int, expect_ok: int) -> ints =
  let hdr_ok = (raw_len >= 8 && buf_len >= 8) ? 1 : 0 in
  let mag_ok = (b_at(s, 0) == 77 && b_at(s, 1) == 83 && b_at(s, 2) == 85 && b_at(s, 3) == 49) ? 1 : 0 in
  let lp_u31 = (b_at(s, 7) < 128) ? 1 : 0 in
  let lp = (lp_u31 == 1) ? (b_at(s, 4) + b_at(s, 5) * 256 + b_at(s, 6) * 65536 + b_at(s, 7) * 16777216) : 0 in
  let plen = (hdr_ok == 1) ? (buf_len - 8) : 0 in
  let align_ok = (hdr_ok == 1 && (plen & 3) == 0) ? 1 : 0 in
  let sc = (align_ok == 1) ? (plen >> 2) : 0 in
  let sc_ok = (sc >= 1) ? 1 : 0 in
  let lp_ok = (lp_u31 == 1 && sc_ok == 1 && lp < sc) ? 1 : 0 in
  let got = ((hdr_ok + mag_ok + align_ok + sc_ok + lp_ok) == 5) ? 1 : 0 in
  let pass = (got == expect_ok) ? 1 : 0 in
  ints_set(s, 7944 + tid, pass);

// t0: pos_1_sample_loop0 (expect=1, raw_len=8, buf_len=12)
fn run_t0(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 12, 0, 1);

// t1: pos_2_samples_loop0 (expect=1, raw_len=8, buf_len=16)
fn run_t1(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 16, 1, 1);

// t2: pos_2_samples_loop1 (expect=1, raw_len=8, buf_len=16)
fn run_t2(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 8, 16, 2, 1);

// t3: pos_4_samples_loop3 (expect=1, raw_len=8, buf_len=24)
fn run_t3(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 3) in
  validate_and_store(s6, 8, 24, 3, 1);

// t4: pos_100_samples_loop0 (expect=1, raw_len=8, buf_len=408)
fn run_t4(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 408, 4, 1);

// t5: pos_100_samples_loop50 (expect=1, raw_len=8, buf_len=408)
fn run_t5(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 50) in
  validate_and_store(s6, 8, 408, 5, 1);

// t6: pos_100_samples_loop99 (expect=1, raw_len=8, buf_len=408)
fn run_t6(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 99) in
  validate_and_store(s6, 8, 408, 6, 1);

// t7: pos_1024_samples_loop256 (expect=1, raw_len=8, buf_len=4104)
fn run_t7(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 5, 1) in
  validate_and_store(s6, 8, 4104, 7, 1);

// t8: pos_44100_samples_loop0 (expect=1, raw_len=8, buf_len=176408)
fn run_t8(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 176408, 8, 1);

// t9: pos_44100_samples_loop44099 (expect=1, raw_len=8, buf_len=176408)
fn run_t9(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 67) in
  let s7 = ints_set(s6, 5, 172) in
  validate_and_store(s7, 8, 176408, 9, 1);

// t10: pos_1m_samples_loop500k (expect=1, raw_len=8, buf_len=4000008)
fn run_t10(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 32) in
  let s7 = ints_set(s6, 5, 161) in
  let s8 = ints_set(s7, 6, 7) in
  validate_and_store(s8, 8, 4000008, 10, 1);

// t11: pos_max_u31_aligned_len (expect=1, raw_len=8, buf_len=2147483644)
fn run_t11(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 2147483644, 11, 1);

// t12: pos_max_u31_loop_minus1 (expect=1, raw_len=8, buf_len=2147483644)
fn run_t12(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 252) in
  let s7 = ints_set(s6, 5, 255) in
  let s8 = ints_set(s7, 6, 255) in
  let s9 = ints_set(s8, 7, 31) in
  validate_and_store(s9, 8, 2147483644, 12, 1);

// t13: pos_65536_samples_loop65535 (expect=1, raw_len=8, buf_len=262152)
fn run_t13(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 255) in
  let s7 = ints_set(s6, 5, 255) in
  validate_and_store(s7, 8, 262152, 13, 1);

// t14: neg_empty (expect=0, raw_len=0, buf_len=0)
fn run_t14(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  validate_and_store(s1, 0, 0, 14, 0);

// t15: neg_len_1 (expect=0, raw_len=1, buf_len=1)
fn run_t15(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  validate_and_store(s2, 1, 1, 15, 0);

// t16: neg_len_3 (expect=0, raw_len=3, buf_len=3)
fn run_t16(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  validate_and_store(s4, 3, 3, 16, 0);

// t17: neg_len_4 (expect=0, raw_len=4, buf_len=4)
fn run_t17(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 4, 4, 17, 0);

// t18: neg_len_5 (expect=0, raw_len=5, buf_len=5)
fn run_t18(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 5, 5, 18, 0);

// t19: neg_len_7 (expect=0, raw_len=7, buf_len=7)
fn run_t19(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 7, 7, 19, 0);

// t20: neg_zero_samples_8 (expect=0, raw_len=8, buf_len=8)
fn run_t20(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 8, 20, 0);

// t21: neg_hdr_only_7_of_16 (expect=0, raw_len=7, buf_len=16)
fn run_t21(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 7, 16, 21, 0);

// t22: neg_magic_lower (expect=0, raw_len=8, buf_len=16)
fn run_t22(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 109) in
  let s3 = ints_set(s2, 1, 115) in
  let s4 = ints_set(s3, 2, 117) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 16, 22, 0);

// t23: neg_magic_msu2 (expect=0, raw_len=8, buf_len=16)
fn run_t23(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 50) in
  validate_and_store(s5, 8, 16, 23, 0);

// t24: neg_magic_msu0 (expect=0, raw_len=8, buf_len=16)
fn run_t24(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 48) in
  validate_and_store(s5, 8, 16, 24, 0);

// t25: neg_magic_zero (expect=0, raw_len=8, buf_len=16)
fn run_t25(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  validate_and_store(s1, 8, 16, 25, 0);

// t26: neg_magic_1usm (expect=0, raw_len=8, buf_len=16)
fn run_t26(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 49) in
  let s3 = ints_set(s2, 1, 85) in
  let s4 = ints_set(s3, 2, 83) in
  let s5 = ints_set(s4, 3, 77) in
  validate_and_store(s5, 8, 16, 26, 0);

// t27: neg_magic_riff (expect=0, raw_len=8, buf_len=16)
fn run_t27(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 82) in
  let s3 = ints_set(s2, 1, 73) in
  let s4 = ints_set(s3, 2, 70) in
  let s5 = ints_set(s4, 3, 70) in
  validate_and_store(s5, 8, 16, 27, 0);

// t28: neg_unalign_9 (expect=0, raw_len=8, buf_len=9)
fn run_t28(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 9, 28, 0);

// t29: neg_unalign_10 (expect=0, raw_len=8, buf_len=10)
fn run_t29(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 10, 29, 0);

// t30: neg_unalign_11 (expect=0, raw_len=8, buf_len=11)
fn run_t30(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 11, 30, 0);

// t31: neg_unalign_13 (expect=0, raw_len=8, buf_len=13)
fn run_t31(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 13, 31, 0);

// t32: neg_unalign_14 (expect=0, raw_len=8, buf_len=14)
fn run_t32(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 14, 32, 0);

// t33: neg_unalign_15 (expect=0, raw_len=8, buf_len=15)
fn run_t33(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  validate_and_store(s5, 8, 15, 33, 0);

// t34: neg_loop_eq_1 (expect=0, raw_len=8, buf_len=12)
fn run_t34(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 1) in
  validate_and_store(s6, 8, 12, 34, 0);

// t35: neg_loop_eq_2 (expect=0, raw_len=8, buf_len=16)
fn run_t35(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 2) in
  validate_and_store(s6, 8, 16, 35, 0);

// t36: neg_loop_eq_100 (expect=0, raw_len=8, buf_len=408)
fn run_t36(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 100) in
  validate_and_store(s6, 8, 408, 36, 0);

// t37: neg_loop_gt_100 (expect=0, raw_len=8, buf_len=408)
fn run_t37(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 101) in
  validate_and_store(s6, 8, 408, 37, 0);

// t38: neg_loop_eq_max (expect=0, raw_len=8, buf_len=2147483644)
fn run_t38(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 253) in
  let s7 = ints_set(s6, 5, 255) in
  let s8 = ints_set(s7, 6, 255) in
  let s9 = ints_set(s8, 7, 31) in
  validate_and_store(s9, 8, 2147483644, 38, 0);

// t39: neg_loop_7fffffff (expect=0, raw_len=8, buf_len=2147483644)
fn run_t39(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 255) in
  let s7 = ints_set(s6, 5, 255) in
  let s8 = ints_set(s7, 6, 255) in
  let s9 = ints_set(s8, 7, 127) in
  validate_and_store(s9, 8, 2147483644, 39, 0);

// t40: neg_loop_bit31_80000000 (expect=0, raw_len=8, buf_len=16)
fn run_t40(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 7, 128) in
  validate_and_store(s6, 8, 16, 40, 0);

// t41: neg_loop_bit31_80000001 (expect=0, raw_len=8, buf_len=408)
fn run_t41(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 1) in
  let s7 = ints_set(s6, 7, 128) in
  validate_and_store(s7, 8, 408, 41, 0);

// t42: neg_loop_ffffffff (expect=0, raw_len=8, buf_len=408)
fn run_t42(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 255) in
  let s7 = ints_set(s6, 5, 255) in
  let s8 = ints_set(s7, 6, 255) in
  let s9 = ints_set(s8, 7, 255) in
  validate_and_store(s9, 8, 408, 42, 0);

// t43: neg_loop_huge_u31 (expect=0, raw_len=8, buf_len=408)
fn run_t43(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 8, s0) in
  let s2 = ints_set(s1, 0, 77) in
  let s3 = ints_set(s2, 1, 83) in
  let s4 = ints_set(s3, 2, 85) in
  let s5 = ints_set(s4, 3, 49) in
  let s6 = ints_set(s5, 4, 64) in
  let s7 = ints_set(s6, 5, 66) in
  let s8 = ints_set(s7, 6, 15) in
  validate_and_store(s8, 8, 408, 43, 0);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7900, 0) in
  let p = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7900, acc + p);

fn run_all(s0: ints) -> ints =
  let s1 = run_t0(s0) in
  let s2 = run_t1(s1) in
  let s3 = run_t2(s2) in
  let s4 = run_t3(s3) in
  let s5 = run_t4(s4) in
  let s6 = run_t5(s5) in
  let s7 = run_t6(s6) in
  let s8 = run_t7(s7) in
  let s9 = run_t8(s8) in
  let s10 = run_t9(s9) in
  let s11 = run_t10(s10) in
  let s12 = run_t11(s11) in
  let s13 = run_t12(s12) in
  let s14 = run_t13(s13) in
  let s15 = run_t14(s14) in
  let s16 = run_t15(s15) in
  let s17 = run_t16(s16) in
  let s18 = run_t17(s17) in
  let s19 = run_t18(s18) in
  let s20 = run_t19(s19) in
  let s21 = run_t20(s20) in
  let s22 = run_t21(s21) in
  let s23 = run_t22(s22) in
  let s24 = run_t23(s23) in
  let s25 = run_t24(s24) in
  let s26 = run_t25(s25) in
  let s27 = run_t26(s26) in
  let s28 = run_t27(s27) in
  let s29 = run_t28(s28) in
  let s30 = run_t29(s29) in
  let s31 = run_t30(s30) in
  let s32 = run_t31(s31) in
  let s33 = run_t32(s32) in
  let s34 = run_t33(s33) in
  let s35 = run_t34(s34) in
  let s36 = run_t35(s35) in
  let s37 = run_t36(s36) in
  let s38 = run_t37(s37) in
  let s39 = run_t38(s38) in
  let s40 = run_t39(s39) in
  let s41 = run_t40(s40) in
  let s42 = run_t41(s41) in
  let s43 = run_t42(s42) in
  let s44 = run_t43(s43) in
  s44;

fn main(s0: ints) -> ints =
  let s1 = run_all(s0) in
  let s2 = ints_set(s1, 7900, 0) in
  let s3 = iterate(sum_pass_step, 44, s2) in
  let pc = ints_get(s3, 7900, 0) in
  let all_ok = (pc == 44) ? 1 : 0 in
  let s4 = ints_set(s3, 7936, 1297306932) in
  let s5 = ints_set(s4, 7937, all_ok) in
  let s6 = ints_set(s5, 7938, pc) in
  let s7 = ints_set(s6, 7939, 44) in
  let s8 = ints_set(s7, 7940, all_ok) in
  let s9 = ints_set(s8, 7941, all_ok) in
  let s10 = ints_set(s9, 7942, all_ok) in
  ints_set(s10, 7943, 1);
