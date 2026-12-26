// Atari 7800 .a78 128-byte "ATARI7800" header & cart-type validator (Pure-GS zero-libc ELF64)
// BL-051: strict linear s:ints, flat iterate, zero bit-31 shifts, no reserved keyword 'record'

fn b_at(s: ints, off: int) -> int = ints_get(s, off, 0);

fn zero_hdr_step(s: ints, idx: int) -> ints = ints_set(s, idx, 0);

fn copy_magic_step(s: ints, idx: int) -> ints =
  ints_set(s, 1 + idx, b_at(s, 7000 + idx));

fn copy_footer_step(s: ints, idx: int) -> ints =
  ints_set(s, 100 + idx, b_at(s, 7020 + idx));

fn check_magic_step(s: ints, idx: int) -> ints =
  let ok = (b_at(s, 1 + idx) == b_at(s, 7000 + idx)) ? 1 : 0 in
  ints_set(s, 7900, ints_get(s, 7900, 0) + ok);

fn check_title_step(s: ints, idx: int) -> ints =
  let b = b_at(s, 17 + idx) in
  let ok = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0 in
  ints_set(s, 7901, ints_get(s, 7901, 0) + ok);

fn check_footer_step(s: ints, idx: int) -> ints =
  let ok = (b_at(s, 100 + idx) == b_at(s, 7020 + idx)) ? 1 : 0 in
  ints_set(s, 7902, ints_get(s, 7902, 0) + ok);

fn validate_and_store(s0: ints, raw_len: int, buf_len: int, tid: int, expect_ok: int) -> ints =
  let s1 = ints_set(s0, 7900, 0) in
  let s2 = iterate(check_magic_step, 16, s1) in
  let s3 = ints_set(s2, 7901, 0) in
  let s4 = iterate(check_title_step, 32, s3) in
  let s5 = ints_set(s4, 7902, 0) in
  let s6 = iterate(check_footer_step, 28, s5) in
  let len_ok = (raw_len == 128 && buf_len >= 128) ? 1 : 0 in
  let ver = b_at(s6, 0) in
  let ver_ok = (ver >= 1 && ver <= 4) ? 1 : 0 in
  let mag_ok = (ints_get(s6, 7900, 0) == 16) ? 1 : 0 in
  let tit_ok = (ints_get(s6, 7901, 0) == 32) ? 1 : 0 in
  let foot_ok = (ints_get(s6, 7902, 0) == 28) ? 1 : 0 in
  let rs_u31 = (b_at(s6, 49) < 128) ? 1 : 0 in
  let rs = (rs_u31 == 1) ? (b_at(s6, 49) * 16777216 + b_at(s6, 50) * 65536 + b_at(s6, 51) * 256 + b_at(s6, 52)) : 0 in
  let rs_ok = (len_ok == 1 && rs_u31 == 1 && rs >= 16384 && (rs % 8192) == 0 && rs <= (buf_len - 128)) ? 1 : 0 in
  let c1_ok = (b_at(s6, 55) <= 12) ? 1 : 0 in
  let c2_ok = (b_at(s6, 56) <= 12) ? 1 : 0 in
  let tv_ok = (b_at(s6, 57) <= 1) ? 1 : 0 in
  let sd_ok = (b_at(s6, 58) <= 3) ? 1 : 0 in
  let got = ((len_ok + ver_ok + mag_ok + tit_ok + foot_ok + rs_ok + c1_ok + c2_ok + tv_ok + sd_ok) == 10) ? 1 : 0 in
  let pass = (got == expect_ok) ? 1 : 0 in
  ints_set(s6, 7944 + tid, pass);

fn init_refs(s0: ints) -> ints =
  let s1 = ints_set(s0, 7000, 65) in
  let s2 = ints_set(s1, 7001, 84) in
  let s3 = ints_set(s2, 7002, 65) in
  let s4 = ints_set(s3, 7003, 82) in
  let s5 = ints_set(s4, 7004, 73) in
  let s6 = ints_set(s5, 7005, 55) in
  let s7 = ints_set(s6, 7006, 56) in
  let s8 = ints_set(s7, 7007, 48) in
  let s9 = ints_set(s8, 7008, 48) in
  let s10 = ints_set(s9, 7009, 32) in
  let s11 = ints_set(s10, 7010, 32) in
  let s12 = ints_set(s11, 7011, 32) in
  let s13 = ints_set(s12, 7012, 32) in
  let s14 = ints_set(s13, 7013, 32) in
  let s15 = ints_set(s14, 7014, 32) in
  let s16 = ints_set(s15, 7015, 32) in
  let s17 = ints_set(s16, 7020, 65) in
  let s18 = ints_set(s17, 7021, 67) in
  let s19 = ints_set(s18, 7022, 84) in
  let s20 = ints_set(s19, 7023, 85) in
  let s21 = ints_set(s20, 7024, 65) in
  let s22 = ints_set(s21, 7025, 76) in
  let s23 = ints_set(s22, 7026, 32) in
  let s24 = ints_set(s23, 7027, 67) in
  let s25 = ints_set(s24, 7028, 65) in
  let s26 = ints_set(s25, 7029, 82) in
  let s27 = ints_set(s26, 7030, 84) in
  let s28 = ints_set(s27, 7031, 32) in
  let s29 = ints_set(s28, 7032, 68) in
  let s30 = ints_set(s29, 7033, 65) in
  let s31 = ints_set(s30, 7034, 84) in
  let s32 = ints_set(s31, 7035, 65) in
  let s33 = ints_set(s32, 7036, 32) in
  let s34 = ints_set(s33, 7037, 83) in
  let s35 = ints_set(s34, 7038, 84) in
  let s36 = ints_set(s35, 7039, 65) in
  let s37 = ints_set(s36, 7040, 82) in
  let s38 = ints_set(s37, 7041, 84) in
  let s39 = ints_set(s38, 7042, 83) in
  let s40 = ints_set(s39, 7043, 32) in
  let s41 = ints_set(s40, 7044, 72) in
  let s42 = ints_set(s41, 7045, 69) in
  let s43 = ints_set(s42, 7046, 82) in
  ints_set(s43, 7047, 69);

// t0: pos_v1_ntsc (expect=1, raw_len=128, buf_len=16512)
fn run_t0(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 1) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 0, 1);

// t1: pos_v2_pal (expect=1, raw_len=128, buf_len=16512)
fn run_t1(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 2) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 57, 1) in
  validate_and_store(s17, 128, 16512, 1, 1);

// t2: pos_v3_default (expect=1, raw_len=128, buf_len=16512)
fn run_t2(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 2, 1);

// t3: pos_v4_save3 (expect=1, raw_len=128, buf_len=16512)
fn run_t3(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 4) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 58, 3) in
  validate_and_store(s17, 128, 16512, 3, 1);

// t4: pos_rom_24k (expect=1, raw_len=128, buf_len=24704)
fn run_t4(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 96) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 24704, 4, 1);

// t5: pos_rom_32k (expect=1, raw_len=128, buf_len=32896)
fn run_t5(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 128) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 32896, 5, 1);

// t6: pos_rom_48k (expect=1, raw_len=128, buf_len=49280)
fn run_t6(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 192) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 49280, 6, 1);

// t7: pos_rom_128k (expect=1, raw_len=128, buf_len=131200)
fn run_t7(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 50, 2) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 131200, 7, 1);

// t8: pos_ctrl_0_12 (expect=1, raw_len=128, buf_len=16512)
fn run_t8(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 56, 12) in
  validate_and_store(s15, 128, 16512, 8, 1);

// t9: pos_title_32_full (expect=1, raw_len=128, buf_len=16512)
fn run_t9(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 66) in
  let s7 = ints_set(s6, 19, 67) in
  let s8 = ints_set(s7, 20, 68) in
  let s9 = ints_set(s8, 21, 69) in
  let s10 = ints_set(s9, 22, 70) in
  let s11 = ints_set(s10, 23, 71) in
  let s12 = ints_set(s11, 24, 72) in
  let s13 = ints_set(s12, 25, 73) in
  let s14 = ints_set(s13, 26, 74) in
  let s15 = ints_set(s14, 27, 75) in
  let s16 = ints_set(s15, 28, 76) in
  let s17 = ints_set(s16, 29, 77) in
  let s18 = ints_set(s17, 30, 78) in
  let s19 = ints_set(s18, 31, 79) in
  let s20 = ints_set(s19, 32, 80) in
  let s21 = ints_set(s20, 33, 81) in
  let s22 = ints_set(s21, 34, 82) in
  let s23 = ints_set(s22, 35, 83) in
  let s24 = ints_set(s23, 36, 84) in
  let s25 = ints_set(s24, 37, 85) in
  let s26 = ints_set(s25, 38, 86) in
  let s27 = ints_set(s26, 39, 87) in
  let s28 = ints_set(s27, 40, 88) in
  let s29 = ints_set(s28, 41, 89) in
  let s30 = ints_set(s29, 42, 90) in
  let s31 = ints_set(s30, 43, 48) in
  let s32 = ints_set(s31, 44, 49) in
  let s33 = ints_set(s32, 45, 50) in
  let s34 = ints_set(s33, 46, 51) in
  let s35 = ints_set(s34, 47, 52) in
  let s36 = ints_set(s35, 48, 53) in
  let s37 = ints_set(s36, 51, 64) in
  let s38 = ints_set(s37, 55, 1) in
  let s39 = ints_set(s38, 56, 1) in
  validate_and_store(s39, 128, 16512, 9, 1);

// t10: pos_title_empty (expect=1, raw_len=128, buf_len=16512)
fn run_t10(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 51, 64) in
  let s6 = ints_set(s5, 55, 1) in
  let s7 = ints_set(s6, 56, 1) in
  validate_and_store(s7, 128, 16512, 10, 1);

// t11: pos_cart_type_nonzero (expect=1, raw_len=128, buf_len=16512)
fn run_t11(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 54, 65) in
  let s16 = ints_set(s15, 55, 1) in
  let s17 = ints_set(s16, 56, 1) in
  let s18 = ints_set(s17, 58, 1) in
  validate_and_store(s18, 128, 16512, 11, 1);

// t12: neg_empty (expect=0, raw_len=0, buf_len=0)
fn run_t12(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 1, 0) in
  let s5 = ints_set(s4, 2, 0) in
  let s6 = ints_set(s5, 3, 0) in
  let s7 = ints_set(s6, 4, 0) in
  let s8 = ints_set(s7, 5, 0) in
  let s9 = ints_set(s8, 6, 0) in
  let s10 = ints_set(s9, 7, 0) in
  let s11 = ints_set(s10, 8, 0) in
  let s12 = ints_set(s11, 9, 0) in
  let s13 = ints_set(s12, 10, 0) in
  let s14 = ints_set(s13, 11, 0) in
  let s15 = ints_set(s14, 12, 0) in
  let s16 = ints_set(s15, 13, 0) in
  let s17 = ints_set(s16, 14, 0) in
  let s18 = ints_set(s17, 15, 0) in
  let s19 = ints_set(s18, 16, 0) in
  let s20 = ints_set(s19, 100, 0) in
  let s21 = ints_set(s20, 101, 0) in
  let s22 = ints_set(s21, 102, 0) in
  let s23 = ints_set(s22, 103, 0) in
  let s24 = ints_set(s23, 104, 0) in
  let s25 = ints_set(s24, 105, 0) in
  let s26 = ints_set(s25, 106, 0) in
  let s27 = ints_set(s26, 107, 0) in
  let s28 = ints_set(s27, 108, 0) in
  let s29 = ints_set(s28, 109, 0) in
  let s30 = ints_set(s29, 110, 0) in
  let s31 = ints_set(s30, 111, 0) in
  let s32 = ints_set(s31, 112, 0) in
  let s33 = ints_set(s32, 113, 0) in
  let s34 = ints_set(s33, 114, 0) in
  let s35 = ints_set(s34, 115, 0) in
  let s36 = ints_set(s35, 116, 0) in
  let s37 = ints_set(s36, 117, 0) in
  let s38 = ints_set(s37, 118, 0) in
  let s39 = ints_set(s38, 119, 0) in
  let s40 = ints_set(s39, 120, 0) in
  let s41 = ints_set(s40, 121, 0) in
  let s42 = ints_set(s41, 122, 0) in
  let s43 = ints_set(s42, 123, 0) in
  let s44 = ints_set(s43, 124, 0) in
  let s45 = ints_set(s44, 125, 0) in
  let s46 = ints_set(s45, 126, 0) in
  let s47 = ints_set(s46, 127, 0) in
  validate_and_store(s47, 0, 0, 12, 0);

// t13: neg_len_16 (expect=0, raw_len=16, buf_len=16)
fn run_t13(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 16, 0) in
  let s6 = ints_set(s5, 100, 0) in
  let s7 = ints_set(s6, 101, 0) in
  let s8 = ints_set(s7, 102, 0) in
  let s9 = ints_set(s8, 103, 0) in
  let s10 = ints_set(s9, 104, 0) in
  let s11 = ints_set(s10, 105, 0) in
  let s12 = ints_set(s11, 106, 0) in
  let s13 = ints_set(s12, 107, 0) in
  let s14 = ints_set(s13, 108, 0) in
  let s15 = ints_set(s14, 109, 0) in
  let s16 = ints_set(s15, 110, 0) in
  let s17 = ints_set(s16, 111, 0) in
  let s18 = ints_set(s17, 112, 0) in
  let s19 = ints_set(s18, 113, 0) in
  let s20 = ints_set(s19, 114, 0) in
  let s21 = ints_set(s20, 115, 0) in
  let s22 = ints_set(s21, 116, 0) in
  let s23 = ints_set(s22, 117, 0) in
  let s24 = ints_set(s23, 118, 0) in
  let s25 = ints_set(s24, 119, 0) in
  let s26 = ints_set(s25, 120, 0) in
  let s27 = ints_set(s26, 121, 0) in
  let s28 = ints_set(s27, 122, 0) in
  let s29 = ints_set(s28, 123, 0) in
  let s30 = ints_set(s29, 124, 0) in
  let s31 = ints_set(s30, 125, 0) in
  let s32 = ints_set(s31, 126, 0) in
  let s33 = ints_set(s32, 127, 0) in
  validate_and_store(s33, 16, 16, 13, 0);

// t14: neg_len_100 (expect=0, raw_len=100, buf_len=100)
fn run_t14(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 100, 0) in
  let s18 = ints_set(s17, 101, 0) in
  let s19 = ints_set(s18, 102, 0) in
  let s20 = ints_set(s19, 103, 0) in
  let s21 = ints_set(s20, 104, 0) in
  let s22 = ints_set(s21, 105, 0) in
  let s23 = ints_set(s22, 106, 0) in
  let s24 = ints_set(s23, 107, 0) in
  let s25 = ints_set(s24, 108, 0) in
  let s26 = ints_set(s25, 109, 0) in
  let s27 = ints_set(s26, 110, 0) in
  let s28 = ints_set(s27, 111, 0) in
  let s29 = ints_set(s28, 112, 0) in
  let s30 = ints_set(s29, 113, 0) in
  let s31 = ints_set(s30, 114, 0) in
  let s32 = ints_set(s31, 115, 0) in
  let s33 = ints_set(s32, 116, 0) in
  let s34 = ints_set(s33, 117, 0) in
  let s35 = ints_set(s34, 118, 0) in
  let s36 = ints_set(s35, 119, 0) in
  let s37 = ints_set(s36, 120, 0) in
  let s38 = ints_set(s37, 121, 0) in
  let s39 = ints_set(s38, 122, 0) in
  let s40 = ints_set(s39, 123, 0) in
  let s41 = ints_set(s40, 124, 0) in
  let s42 = ints_set(s41, 125, 0) in
  let s43 = ints_set(s42, 126, 0) in
  let s44 = ints_set(s43, 127, 0) in
  validate_and_store(s44, 100, 100, 14, 0);

// t15: neg_len_127 (expect=0, raw_len=127, buf_len=16512)
fn run_t15(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 127, 0) in
  validate_and_store(s17, 127, 16512, 15, 0);

// t16: neg_len_129 (expect=0, raw_len=129, buf_len=16512)
fn run_t16(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 129, 16512, 16, 0);

// t17: neg_ver_0 (expect=0, raw_len=128, buf_len=16512)
fn run_t17(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 17, 65) in
  let s5 = ints_set(s4, 18, 83) in
  let s6 = ints_set(s5, 19, 84) in
  let s7 = ints_set(s6, 20, 69) in
  let s8 = ints_set(s7, 21, 82) in
  let s9 = ints_set(s8, 22, 79) in
  let s10 = ints_set(s9, 23, 73) in
  let s11 = ints_set(s10, 24, 68) in
  let s12 = ints_set(s11, 25, 83) in
  let s13 = ints_set(s12, 51, 64) in
  let s14 = ints_set(s13, 55, 1) in
  let s15 = ints_set(s14, 56, 1) in
  validate_and_store(s15, 128, 16512, 17, 0);

// t18: neg_ver_5 (expect=0, raw_len=128, buf_len=16512)
fn run_t18(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 5) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 18, 0);

// t19: neg_ver_9 (expect=0, raw_len=128, buf_len=16512)
fn run_t19(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 9) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 19, 0);

// t20: neg_ver_ff (expect=0, raw_len=128, buf_len=16512)
fn run_t20(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 255) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 20, 0);

// t21: neg_magic_lower (expect=0, raw_len=128, buf_len=16512)
fn run_t21(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 1, 97) in
  let s6 = ints_set(s5, 2, 116) in
  let s7 = ints_set(s6, 3, 97) in
  let s8 = ints_set(s7, 4, 114) in
  let s9 = ints_set(s8, 5, 105) in
  let s10 = ints_set(s9, 17, 65) in
  let s11 = ints_set(s10, 18, 83) in
  let s12 = ints_set(s11, 19, 84) in
  let s13 = ints_set(s12, 20, 69) in
  let s14 = ints_set(s13, 21, 82) in
  let s15 = ints_set(s14, 22, 79) in
  let s16 = ints_set(s15, 23, 73) in
  let s17 = ints_set(s16, 24, 68) in
  let s18 = ints_set(s17, 25, 83) in
  let s19 = ints_set(s18, 51, 64) in
  let s20 = ints_set(s19, 55, 1) in
  let s21 = ints_set(s20, 56, 1) in
  validate_and_store(s21, 128, 16512, 21, 0);

// t22: neg_magic_5200 (expect=0, raw_len=128, buf_len=16512)
fn run_t22(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 6, 53) in
  let s6 = ints_set(s5, 7, 50) in
  let s7 = ints_set(s6, 17, 65) in
  let s8 = ints_set(s7, 18, 83) in
  let s9 = ints_set(s8, 19, 84) in
  let s10 = ints_set(s9, 20, 69) in
  let s11 = ints_set(s10, 21, 82) in
  let s12 = ints_set(s11, 22, 79) in
  let s13 = ints_set(s12, 23, 73) in
  let s14 = ints_set(s13, 24, 68) in
  let s15 = ints_set(s14, 25, 83) in
  let s16 = ints_set(s15, 51, 64) in
  let s17 = ints_set(s16, 55, 1) in
  let s18 = ints_set(s17, 56, 1) in
  validate_and_store(s18, 128, 16512, 22, 0);

// t23: neg_magic_nopad (expect=0, raw_len=128, buf_len=16512)
fn run_t23(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 10, 0) in
  let s6 = ints_set(s5, 11, 0) in
  let s7 = ints_set(s6, 12, 0) in
  let s8 = ints_set(s7, 13, 0) in
  let s9 = ints_set(s8, 14, 0) in
  let s10 = ints_set(s9, 15, 0) in
  let s11 = ints_set(s10, 16, 0) in
  let s12 = ints_set(s11, 17, 65) in
  let s13 = ints_set(s12, 18, 83) in
  let s14 = ints_set(s13, 19, 84) in
  let s15 = ints_set(s14, 20, 69) in
  let s16 = ints_set(s15, 21, 82) in
  let s17 = ints_set(s16, 22, 79) in
  let s18 = ints_set(s17, 23, 73) in
  let s19 = ints_set(s18, 24, 68) in
  let s20 = ints_set(s19, 25, 83) in
  let s21 = ints_set(s20, 51, 64) in
  let s22 = ints_set(s21, 55, 1) in
  let s23 = ints_set(s22, 56, 1) in
  validate_and_store(s23, 128, 16512, 23, 0);

// t24: neg_magic_zero (expect=0, raw_len=128, buf_len=16512)
fn run_t24(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 1, 0) in
  let s6 = ints_set(s5, 2, 0) in
  let s7 = ints_set(s6, 3, 0) in
  let s8 = ints_set(s7, 4, 0) in
  let s9 = ints_set(s8, 5, 0) in
  let s10 = ints_set(s9, 6, 0) in
  let s11 = ints_set(s10, 7, 0) in
  let s12 = ints_set(s11, 8, 0) in
  let s13 = ints_set(s12, 9, 0) in
  let s14 = ints_set(s13, 10, 0) in
  let s15 = ints_set(s14, 11, 0) in
  let s16 = ints_set(s15, 12, 0) in
  let s17 = ints_set(s16, 13, 0) in
  let s18 = ints_set(s17, 14, 0) in
  let s19 = ints_set(s18, 15, 0) in
  let s20 = ints_set(s19, 16, 0) in
  let s21 = ints_set(s20, 17, 65) in
  let s22 = ints_set(s21, 18, 83) in
  let s23 = ints_set(s22, 19, 84) in
  let s24 = ints_set(s23, 20, 69) in
  let s25 = ints_set(s24, 21, 82) in
  let s26 = ints_set(s25, 22, 79) in
  let s27 = ints_set(s26, 23, 73) in
  let s28 = ints_set(s27, 24, 68) in
  let s29 = ints_set(s28, 25, 83) in
  let s30 = ints_set(s29, 51, 64) in
  let s31 = ints_set(s30, 55, 1) in
  let s32 = ints_set(s31, 56, 1) in
  validate_and_store(s32, 128, 16512, 24, 0);

// t25: neg_title_ctrl (expect=0, raw_len=128, buf_len=16512)
fn run_t25(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 66) in
  let s6 = ints_set(s5, 18, 65) in
  let s7 = ints_set(s6, 19, 68) in
  let s8 = ints_set(s7, 20, 1) in
  let s9 = ints_set(s8, 21, 84) in
  let s10 = ints_set(s9, 22, 73) in
  let s11 = ints_set(s10, 23, 84) in
  let s12 = ints_set(s11, 24, 76) in
  let s13 = ints_set(s12, 25, 69) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 25, 0);

// t26: neg_title_del (expect=0, raw_len=128, buf_len=16512)
fn run_t26(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 66) in
  let s6 = ints_set(s5, 18, 65) in
  let s7 = ints_set(s6, 19, 68) in
  let s8 = ints_set(s7, 20, 127) in
  let s9 = ints_set(s8, 21, 84) in
  let s10 = ints_set(s9, 22, 73) in
  let s11 = ints_set(s10, 23, 84) in
  let s12 = ints_set(s11, 24, 76) in
  let s13 = ints_set(s12, 25, 69) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 26, 0);

// t27: neg_title_high (expect=0, raw_len=128, buf_len=16512)
fn run_t27(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 66) in
  let s6 = ints_set(s5, 18, 65) in
  let s7 = ints_set(s6, 19, 68) in
  let s8 = ints_set(s7, 20, 255) in
  let s9 = ints_set(s8, 21, 84) in
  let s10 = ints_set(s9, 22, 73) in
  let s11 = ints_set(s10, 23, 84) in
  let s12 = ints_set(s11, 24, 76) in
  let s13 = ints_set(s12, 25, 69) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 27, 0);

// t28: neg_rom_0 (expect=0, raw_len=128, buf_len=128)
fn run_t28(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 55, 1) in
  let s15 = ints_set(s14, 56, 1) in
  validate_and_store(s15, 128, 128, 28, 0);

// t29: neg_rom_8192 (expect=0, raw_len=128, buf_len=8320)
fn run_t29(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 32) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 8320, 29, 0);

// t30: neg_rom_16383 (expect=0, raw_len=128, buf_len=16511)
fn run_t30(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 63) in
  let s15 = ints_set(s14, 52, 255) in
  let s16 = ints_set(s15, 55, 1) in
  let s17 = ints_set(s16, 56, 1) in
  validate_and_store(s17, 128, 16511, 30, 0);

// t31: neg_rom_16385 (expect=0, raw_len=128, buf_len=16513)
fn run_t31(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 52, 1) in
  let s16 = ints_set(s15, 55, 1) in
  let s17 = ints_set(s16, 56, 1) in
  validate_and_store(s17, 128, 16513, 31, 0);

// t32: neg_rom_oob_buf (expect=0, raw_len=128, buf_len=16384)
fn run_t32(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 128) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16384, 32, 0);

// t33: neg_rom_bit31 (expect=0, raw_len=128, buf_len=2147483647)
fn run_t33(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 49, 128) in
  let s15 = ints_set(s14, 51, 64) in
  let s16 = ints_set(s15, 55, 1) in
  let s17 = ints_set(s16, 56, 1) in
  validate_and_store(s17, 128, 2147483647, 33, 0);

// t34: neg_c1_13 (expect=0, raw_len=128, buf_len=16512)
fn run_t34(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 13) in
  let s16 = ints_set(s15, 56, 1) in
  validate_and_store(s16, 128, 16512, 34, 0);

// t35: neg_c2_255 (expect=0, raw_len=128, buf_len=16512)
fn run_t35(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 255) in
  validate_and_store(s16, 128, 16512, 35, 0);

// t36: neg_tv_2 (expect=0, raw_len=128, buf_len=16512)
fn run_t36(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 57, 2) in
  validate_and_store(s17, 128, 16512, 36, 0);

// t37: neg_tv_ff (expect=0, raw_len=128, buf_len=16512)
fn run_t37(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 57, 255) in
  validate_and_store(s17, 128, 16512, 37, 0);

// t38: neg_save_4 (expect=0, raw_len=128, buf_len=16512)
fn run_t38(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 58, 4) in
  validate_and_store(s17, 128, 16512, 38, 0);

// t39: neg_save_ff (expect=0, raw_len=128, buf_len=16512)
fn run_t39(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 58, 255) in
  validate_and_store(s17, 128, 16512, 39, 0);

// t40: neg_footer_lower (expect=0, raw_len=128, buf_len=16512)
fn run_t40(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 100, 97) in
  let s18 = ints_set(s17, 101, 99) in
  let s19 = ints_set(s18, 102, 116) in
  let s20 = ints_set(s19, 103, 117) in
  let s21 = ints_set(s20, 104, 97) in
  let s22 = ints_set(s21, 105, 108) in
  let s23 = ints_set(s22, 107, 99) in
  let s24 = ints_set(s23, 108, 97) in
  let s25 = ints_set(s24, 109, 114) in
  let s26 = ints_set(s25, 110, 116) in
  let s27 = ints_set(s26, 112, 100) in
  let s28 = ints_set(s27, 113, 97) in
  let s29 = ints_set(s28, 114, 116) in
  let s30 = ints_set(s29, 115, 97) in
  let s31 = ints_set(s30, 117, 115) in
  let s32 = ints_set(s31, 118, 116) in
  let s33 = ints_set(s32, 119, 97) in
  let s34 = ints_set(s33, 120, 114) in
  let s35 = ints_set(s34, 121, 116) in
  let s36 = ints_set(s35, 122, 115) in
  let s37 = ints_set(s36, 124, 104) in
  let s38 = ints_set(s37, 125, 101) in
  let s39 = ints_set(s38, 126, 114) in
  let s40 = ints_set(s39, 127, 101) in
  validate_and_store(s40, 128, 16512, 40, 0);

// t41: neg_footer_flip_first (expect=0, raw_len=128, buf_len=16512)
fn run_t41(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 100, 88) in
  validate_and_store(s17, 128, 16512, 41, 0);

// t42: neg_footer_flip_last (expect=0, raw_len=128, buf_len=16512)
fn run_t42(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 127, 88) in
  validate_and_store(s17, 128, 16512, 42, 0);

// t43: neg_footer_zero (expect=0, raw_len=128, buf_len=16512)
fn run_t43(s0: ints) -> ints =
  let s1 = iterate(zero_hdr_step, 128, s0) in
  let s2 = iterate(copy_magic_step, 16, s1) in
  let s3 = iterate(copy_footer_step, 28, s2) in
  let s4 = ints_set(s3, 0, 3) in
  let s5 = ints_set(s4, 17, 65) in
  let s6 = ints_set(s5, 18, 83) in
  let s7 = ints_set(s6, 19, 84) in
  let s8 = ints_set(s7, 20, 69) in
  let s9 = ints_set(s8, 21, 82) in
  let s10 = ints_set(s9, 22, 79) in
  let s11 = ints_set(s10, 23, 73) in
  let s12 = ints_set(s11, 24, 68) in
  let s13 = ints_set(s12, 25, 83) in
  let s14 = ints_set(s13, 51, 64) in
  let s15 = ints_set(s14, 55, 1) in
  let s16 = ints_set(s15, 56, 1) in
  let s17 = ints_set(s16, 100, 0) in
  let s18 = ints_set(s17, 101, 0) in
  let s19 = ints_set(s18, 102, 0) in
  let s20 = ints_set(s19, 103, 0) in
  let s21 = ints_set(s20, 104, 0) in
  let s22 = ints_set(s21, 105, 0) in
  let s23 = ints_set(s22, 106, 0) in
  let s24 = ints_set(s23, 107, 0) in
  let s25 = ints_set(s24, 108, 0) in
  let s26 = ints_set(s25, 109, 0) in
  let s27 = ints_set(s26, 110, 0) in
  let s28 = ints_set(s27, 111, 0) in
  let s29 = ints_set(s28, 112, 0) in
  let s30 = ints_set(s29, 113, 0) in
  let s31 = ints_set(s30, 114, 0) in
  let s32 = ints_set(s31, 115, 0) in
  let s33 = ints_set(s32, 116, 0) in
  let s34 = ints_set(s33, 117, 0) in
  let s35 = ints_set(s34, 118, 0) in
  let s36 = ints_set(s35, 119, 0) in
  let s37 = ints_set(s36, 120, 0) in
  let s38 = ints_set(s37, 121, 0) in
  let s39 = ints_set(s38, 122, 0) in
  let s40 = ints_set(s39, 123, 0) in
  let s41 = ints_set(s40, 124, 0) in
  let s42 = ints_set(s41, 125, 0) in
  let s43 = ints_set(s42, 126, 0) in
  let s44 = ints_set(s43, 127, 0) in
  validate_and_store(s44, 128, 16512, 43, 0);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7903, 0) in
  let p = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7903, acc + p);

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
  let sr = init_refs(s0) in
  let s1 = run_all(sr) in
  let s2 = ints_set(s1, 7903, 0) in
  let s3 = iterate(sum_pass_step, 44, s2) in
  let pc = ints_get(s3, 7903, 0) in
  let all_ok = (pc == 44) ? 1 : 0 in
  let s4 = ints_set(s3, 7936, 1094137908) in
  let s5 = ints_set(s4, 7937, all_ok) in
  let s6 = ints_set(s5, 7938, pc) in
  let s7 = ints_set(s6, 7939, 44) in
  let s8 = ints_set(s7, 7940, all_ok) in
  let s9 = ints_set(s8, 7941, all_ok) in
  let s10 = ints_set(s9, 7942, all_ok) in
  ints_set(s10, 7943, 1);
