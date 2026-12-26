// GBA backup media SDK signature tag scanner & alignment validator (Pure-GS zero-libc ELF64)
// BL-051: strict linear s:ints, flat iterate, zero bit-31 shifts, no reserved keyword 'record'

fn is_digit(b: int) -> int =
  (b >= 48 && b <= 57) ? 1 : 0;

fn zero_buf_step(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

// Prefix matchers returning 1 if bytes match at off
fn m_eeprom(s: ints, i: int) -> int =
  (ints_get(s, i, 0)==69 && ints_get(s, i+1, 0)==69 && ints_get(s, i+2, 0)==80 && ints_get(s, i+3, 0)==82 && ints_get(s, i+4, 0)==79 && ints_get(s, i+5, 0)==77 && ints_get(s, i+6, 0)==95 && ints_get(s, i+7, 0)==86) ? 1 : 0;

fn m_sram(s: ints, i: int) -> int =
  (ints_get(s, i, 0)==83 && ints_get(s, i+1, 0)==82 && ints_get(s, i+2, 0)==65 && ints_get(s, i+3, 0)==77 && ints_get(s, i+4, 0)==95 && ints_get(s, i+5, 0)==86) ? 1 : 0;

fn m_sram_f(s: ints, i: int) -> int =
  (ints_get(s, i, 0)==83 && ints_get(s, i+1, 0)==82 && ints_get(s, i+2, 0)==65 && ints_get(s, i+3, 0)==77 && ints_get(s, i+4, 0)==95 && ints_get(s, i+5, 0)==70 && ints_get(s, i+6, 0)==95 && ints_get(s, i+7, 0)==86) ? 1 : 0;

fn m_flash(s: ints, i: int) -> int =
  (ints_get(s, i, 0)==70 && ints_get(s, i+1, 0)==76 && ints_get(s, i+2, 0)==65 && ints_get(s, i+3, 0)==83 && ints_get(s, i+4, 0)==72 && ints_get(s, i+5, 0)==95 && ints_get(s, i+6, 0)==86) ? 1 : 0;

fn m_flash512(s: ints, i: int) -> int =
  (ints_get(s, i, 0)==70 && ints_get(s, i+1, 0)==76 && ints_get(s, i+2, 0)==65 && ints_get(s, i+3, 0)==83 && ints_get(s, i+4, 0)==72 && ints_get(s, i+5, 0)==53 && ints_get(s, i+6, 0)==49 && ints_get(s, i+7, 0)==50 && ints_get(s, i+8, 0)==95 && ints_get(s, i+9, 0)==86) ? 1 : 0;

fn m_flash1m(s: ints, i: int) -> int =
  (ints_get(s, i, 0)==70 && ints_get(s, i+1, 0)==76 && ints_get(s, i+2, 0)==65 && ints_get(s, i+3, 0)==83 && ints_get(s, i+4, 0)==72 && ints_get(s, i+5, 0)==49 && ints_get(s, i+6, 0)==77 && ints_get(s, i+7, 0)==95 && ints_get(s, i+8, 0)==86) ? 1 : 0;

fn check_tag(s: ints, i: int, raw_len: int, pref_len: int, cls: int) -> ints =
  let tag_len = pref_len + 3 in
  let rem = tag_len % 4 in
  let pad_len = (rem == 0) ? 0 : (4 - rem) in
  let end_pos = i + tag_len + pad_len in
  let align_ok = ((i % 4) == 0) ? 1 : 0 in
  let len_ok = (end_pos <= raw_len) ? 1 : 0 in
  let d0 = is_digit(ints_get(s, i + pref_len, 0)) in
  let d1 = is_digit(ints_get(s, i + pref_len + 1, 0)) in
  let d2 = is_digit(ints_get(s, i + pref_len + 2, 0)) in
  let dig_ok = ((d0 + d1 + d2) == 3) ? 1 : 0 in
  let p0 = (pad_len >= 1) ? ((ints_get(s, i + tag_len, 0) == 0) ? 1 : 0) : 1 in
  let p1 = (pad_len >= 2) ? ((ints_get(s, i + tag_len + 1, 0) == 0) ? 1 : 0) : 1 in
  let p2 = (pad_len >= 3) ? ((ints_get(s, i + tag_len + 2, 0) == 0) ? 1 : 0) : 1 in
  let pad_ok = ((p0 + p1 + p2) == 3) ? 1 : 0 in
  let prev_cls = ints_get(s, 7900, 0) in
  let prev_err = ints_get(s, 7901, 0) in
  let cls_conflict = (prev_cls != 0 && prev_cls != cls) ? 1 : 0 in
  let this_ok = ((align_ok + len_ok + dig_ok + pad_ok) == 4 && cls_conflict == 0) ? 1 : 0 in
  let new_err = (this_ok == 1) ? prev_err : 1 in
  let new_cls = (prev_cls == 0) ? cls : prev_cls in
  let s1 = ints_set(s, 7900, new_cls) in
  ints_set(s1, 7901, new_err);

fn scan_step(s: ints, i: int) -> ints =
  let raw_len = ints_get(s, 7902, 0) in
  let me = (i < raw_len) ? m_eeprom(s, i) : 0 in
  let ms = (i < raw_len) ? m_sram(s, i) : 0 in
  let msf = (i < raw_len) ? m_sram_f(s, i) : 0 in
  let mf = (i < raw_len) ? m_flash(s, i) : 0 in
  let mf5 = (i < raw_len) ? m_flash512(s, i) : 0 in
  let mf1 = (i < raw_len) ? m_flash1m(s, i) : 0 in
  (me == 1) ? check_tag(s, i, raw_len, 8, 1) :
  ((ms == 1) ? check_tag(s, i, raw_len, 6, 2) :
  ((msf == 1) ? check_tag(s, i, raw_len, 8, 2) :
  ((mf == 1) ? check_tag(s, i, raw_len, 7, 3) :
  ((mf5 == 1) ? check_tag(s, i, raw_len, 10, 3) :
  ((mf1 == 1) ? check_tag(s, i, raw_len, 9, 4) : s)))));

fn validate_and_store(s0: ints, raw_len: int, tid: int, expect_ok: int) -> ints =
  let s1 = ints_set(s0, 7900, 0) in
  let s2 = ints_set(s1, 7901, 0) in
  let s3 = ints_set(s2, 7902, raw_len) in
  let s4 = iterate(scan_step, 40, s3) in
  let cls = ints_get(s4, 7900, 0) in
  let err = ints_get(s4, 7901, 0) in
  let got = (raw_len >= 1 && cls != 0 && err == 0) ? 1 : 0 in
  let pass = (got == expect_ok) ? 1 : 0 in
  ints_set(s4, 7944 + tid, pass);

// t0: pos_eeprom_0 (expect=1, len=12)
fn run_t0(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 50) in
  validate_and_store(s12, 12, 0, 1);

// t1: pos_sram_0 (expect=1, len=12)
fn run_t1(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  validate_and_store(s10, 12, 1, 1);

// t2: pos_sram_f_0 (expect=1, len=12)
fn run_t2(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 70) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 48) in
  let s12 = ints_set(s11, 10, 51) in
  validate_and_store(s12, 12, 2, 1);

// t3: pos_flash_0 (expect=1, len=12)
fn run_t3(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 86) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 50) in
  let s11 = ints_set(s10, 9, 49) in
  validate_and_store(s11, 12, 3, 1);

// t4: pos_flash512_0 (expect=1, len=16)
fn run_t4(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 53) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 50) in
  let s10 = ints_set(s9, 8, 95) in
  let s11 = ints_set(s10, 9, 86) in
  let s12 = ints_set(s11, 10, 49) in
  let s13 = ints_set(s12, 11, 51) in
  let s14 = ints_set(s13, 12, 48) in
  validate_and_store(s14, 16, 4, 1);

// t5: pos_flash1m_0 (expect=1, len=12)
fn run_t5(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 49) in
  let s8 = ints_set(s7, 6, 77) in
  let s9 = ints_set(s8, 7, 95) in
  let s10 = ints_set(s9, 8, 86) in
  let s11 = ints_set(s10, 9, 49) in
  let s12 = ints_set(s11, 10, 48) in
  let s13 = ints_set(s12, 11, 51) in
  validate_and_store(s13, 12, 5, 1);

// t6: pos_eeprom_off4 (expect=1, len=32)
fn run_t6(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 4, 69) in
  let s3 = ints_set(s2, 5, 69) in
  let s4 = ints_set(s3, 6, 80) in
  let s5 = ints_set(s4, 7, 82) in
  let s6 = ints_set(s5, 8, 79) in
  let s7 = ints_set(s6, 9, 77) in
  let s8 = ints_set(s7, 10, 95) in
  let s9 = ints_set(s8, 11, 86) in
  let s10 = ints_set(s9, 12, 48) in
  let s11 = ints_set(s10, 13, 48) in
  let s12 = ints_set(s11, 14, 48) in
  validate_and_store(s12, 32, 6, 1);

// t7: pos_sram_off8 (expect=1, len=32)
fn run_t7(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 8, 83) in
  let s3 = ints_set(s2, 9, 82) in
  let s4 = ints_set(s3, 10, 65) in
  let s5 = ints_set(s4, 11, 77) in
  let s6 = ints_set(s5, 12, 95) in
  let s7 = ints_set(s6, 13, 86) in
  let s8 = ints_set(s7, 14, 49) in
  let s9 = ints_set(s8, 15, 49) in
  let s10 = ints_set(s9, 16, 51) in
  validate_and_store(s10, 32, 7, 1);

// t8: pos_flash1m_off16 (expect=1, len=32)
fn run_t8(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 16, 70) in
  let s3 = ints_set(s2, 17, 76) in
  let s4 = ints_set(s3, 18, 65) in
  let s5 = ints_set(s4, 19, 83) in
  let s6 = ints_set(s5, 20, 72) in
  let s7 = ints_set(s6, 21, 49) in
  let s8 = ints_set(s7, 22, 77) in
  let s9 = ints_set(s8, 23, 95) in
  let s10 = ints_set(s9, 24, 86) in
  let s11 = ints_set(s10, 25, 57) in
  let s12 = ints_set(s11, 26, 57) in
  let s13 = ints_set(s12, 27, 57) in
  validate_and_store(s13, 32, 8, 1);

// t9: pos_dup_eeprom (expect=1, len=32)
fn run_t9(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 50) in
  let s13 = ints_set(s12, 16, 69) in
  let s14 = ints_set(s13, 17, 69) in
  let s15 = ints_set(s14, 18, 80) in
  let s16 = ints_set(s15, 19, 82) in
  let s17 = ints_set(s16, 20, 79) in
  let s18 = ints_set(s17, 21, 77) in
  let s19 = ints_set(s18, 22, 95) in
  let s20 = ints_set(s19, 23, 86) in
  let s21 = ints_set(s20, 24, 49) in
  let s22 = ints_set(s21, 25, 50) in
  let s23 = ints_set(s22, 26, 52) in
  validate_and_store(s23, 32, 9, 1);

// t10: pos_consistent_sram (expect=1, len=32)
fn run_t10(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  let s11 = ints_set(s10, 16, 83) in
  let s12 = ints_set(s11, 17, 82) in
  let s13 = ints_set(s12, 18, 65) in
  let s14 = ints_set(s13, 19, 77) in
  let s15 = ints_set(s14, 20, 95) in
  let s16 = ints_set(s15, 21, 70) in
  let s17 = ints_set(s16, 22, 95) in
  let s18 = ints_set(s17, 23, 86) in
  let s19 = ints_set(s18, 24, 49) in
  let s20 = ints_set(s19, 25, 48) in
  let s21 = ints_set(s20, 26, 51) in
  validate_and_store(s21, 32, 10, 1);

// t11: pos_consistent_flash (expect=1, len=32)
fn run_t11(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 86) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 50) in
  let s11 = ints_set(s10, 9, 49) in
  let s12 = ints_set(s11, 16, 70) in
  let s13 = ints_set(s12, 17, 76) in
  let s14 = ints_set(s13, 18, 65) in
  let s15 = ints_set(s14, 19, 83) in
  let s16 = ints_set(s15, 20, 72) in
  let s17 = ints_set(s16, 21, 53) in
  let s18 = ints_set(s17, 22, 49) in
  let s19 = ints_set(s18, 23, 50) in
  let s20 = ints_set(s19, 24, 95) in
  let s21 = ints_set(s20, 25, 86) in
  let s22 = ints_set(s21, 26, 49) in
  let s23 = ints_set(s22, 27, 51) in
  let s24 = ints_set(s23, 28, 48) in
  validate_and_store(s24, 32, 11, 1);

// t12: pos_filler_aligned (expect=1, len=32)
fn run_t12(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 170) in
  let s3 = ints_set(s2, 1, 170) in
  let s4 = ints_set(s3, 2, 170) in
  let s5 = ints_set(s4, 3, 170) in
  let s6 = ints_set(s5, 4, 69) in
  let s7 = ints_set(s6, 5, 69) in
  let s8 = ints_set(s7, 6, 80) in
  let s9 = ints_set(s8, 7, 82) in
  let s10 = ints_set(s9, 8, 79) in
  let s11 = ints_set(s10, 9, 77) in
  let s12 = ints_set(s11, 10, 95) in
  let s13 = ints_set(s12, 11, 86) in
  let s14 = ints_set(s13, 12, 49) in
  let s15 = ints_set(s14, 13, 50) in
  let s16 = ints_set(s15, 14, 48) in
  let s17 = ints_set(s16, 16, 85) in
  let s18 = ints_set(s17, 17, 85) in
  let s19 = ints_set(s18, 18, 85) in
  let s20 = ints_set(s19, 19, 85) in
  validate_and_store(s20, 32, 12, 1);

// t13: pos_flash512_off12 (expect=1, len=32)
fn run_t13(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 12, 70) in
  let s3 = ints_set(s2, 13, 76) in
  let s4 = ints_set(s3, 14, 65) in
  let s5 = ints_set(s4, 15, 83) in
  let s6 = ints_set(s5, 16, 72) in
  let s7 = ints_set(s6, 17, 53) in
  let s8 = ints_set(s7, 18, 49) in
  let s9 = ints_set(s8, 19, 50) in
  let s10 = ints_set(s9, 20, 95) in
  let s11 = ints_set(s10, 21, 86) in
  let s12 = ints_set(s11, 22, 49) in
  let s13 = ints_set(s12, 23, 51) in
  let s14 = ints_set(s13, 24, 49) in
  validate_and_store(s14, 32, 13, 1);

// t14: neg_unalign_eeprom_1 (expect=0, len=32)
fn run_t14(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 1, 69) in
  let s3 = ints_set(s2, 2, 69) in
  let s4 = ints_set(s3, 3, 80) in
  let s5 = ints_set(s4, 4, 82) in
  let s6 = ints_set(s5, 5, 79) in
  let s7 = ints_set(s6, 6, 77) in
  let s8 = ints_set(s7, 7, 95) in
  let s9 = ints_set(s8, 8, 86) in
  let s10 = ints_set(s9, 9, 49) in
  let s11 = ints_set(s10, 10, 50) in
  let s12 = ints_set(s11, 11, 50) in
  validate_and_store(s12, 32, 14, 0);

// t15: neg_unalign_sram_2 (expect=0, len=32)
fn run_t15(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 2, 83) in
  let s3 = ints_set(s2, 3, 82) in
  let s4 = ints_set(s3, 4, 65) in
  let s5 = ints_set(s4, 5, 77) in
  let s6 = ints_set(s5, 6, 95) in
  let s7 = ints_set(s6, 7, 86) in
  let s8 = ints_set(s7, 8, 49) in
  let s9 = ints_set(s8, 9, 49) in
  let s10 = ints_set(s9, 10, 48) in
  validate_and_store(s10, 32, 15, 0);

// t16: neg_unalign_sram_f_3 (expect=0, len=32)
fn run_t16(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 3, 83) in
  let s3 = ints_set(s2, 4, 82) in
  let s4 = ints_set(s3, 5, 65) in
  let s5 = ints_set(s4, 6, 77) in
  let s6 = ints_set(s5, 7, 95) in
  let s7 = ints_set(s6, 8, 70) in
  let s8 = ints_set(s7, 9, 95) in
  let s9 = ints_set(s8, 10, 86) in
  let s10 = ints_set(s9, 11, 49) in
  let s11 = ints_set(s10, 12, 48) in
  let s12 = ints_set(s11, 13, 51) in
  validate_and_store(s12, 32, 16, 0);

// t17: neg_unalign_flash_5 (expect=0, len=32)
fn run_t17(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 5, 70) in
  let s3 = ints_set(s2, 6, 76) in
  let s4 = ints_set(s3, 7, 65) in
  let s5 = ints_set(s4, 8, 83) in
  let s6 = ints_set(s5, 9, 72) in
  let s7 = ints_set(s6, 10, 95) in
  let s8 = ints_set(s7, 11, 86) in
  let s9 = ints_set(s8, 12, 49) in
  let s10 = ints_set(s9, 13, 50) in
  let s11 = ints_set(s10, 14, 49) in
  validate_and_store(s11, 32, 17, 0);

// t18: neg_unalign_flash512_6 (expect=0, len=32)
fn run_t18(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 6, 70) in
  let s3 = ints_set(s2, 7, 76) in
  let s4 = ints_set(s3, 8, 65) in
  let s5 = ints_set(s4, 9, 83) in
  let s6 = ints_set(s5, 10, 72) in
  let s7 = ints_set(s6, 11, 53) in
  let s8 = ints_set(s7, 12, 49) in
  let s9 = ints_set(s8, 13, 50) in
  let s10 = ints_set(s9, 14, 95) in
  let s11 = ints_set(s10, 15, 86) in
  let s12 = ints_set(s11, 16, 49) in
  let s13 = ints_set(s12, 17, 51) in
  let s14 = ints_set(s13, 18, 48) in
  validate_and_store(s14, 32, 18, 0);

// t19: neg_unalign_flash1m_7 (expect=0, len=32)
fn run_t19(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 7, 70) in
  let s3 = ints_set(s2, 8, 76) in
  let s4 = ints_set(s3, 9, 65) in
  let s5 = ints_set(s4, 10, 83) in
  let s6 = ints_set(s5, 11, 72) in
  let s7 = ints_set(s6, 12, 49) in
  let s8 = ints_set(s7, 13, 77) in
  let s9 = ints_set(s8, 14, 95) in
  let s10 = ints_set(s9, 15, 86) in
  let s11 = ints_set(s10, 16, 49) in
  let s12 = ints_set(s11, 17, 48) in
  let s13 = ints_set(s12, 18, 51) in
  validate_and_store(s13, 32, 19, 0);

// t20: neg_ver_alpha_eeprom (expect=0, len=12)
fn run_t20(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 65) in
  validate_and_store(s12, 12, 20, 0);

// t21: neg_ver_slash_sram (expect=0, len=12)
fn run_t21(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 47) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  validate_and_store(s10, 12, 21, 0);

// t22: neg_ver_colon_sram_f (expect=0, len=12)
fn run_t22(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 70) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 58) in
  let s12 = ints_set(s11, 10, 51) in
  validate_and_store(s12, 12, 22, 0);

// t23: neg_ver_null_flash (expect=0, len=12)
fn run_t23(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 86) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 9, 49) in
  validate_and_store(s10, 12, 23, 0);

// t24: neg_ver_space_flash512 (expect=0, len=16)
fn run_t24(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 53) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 50) in
  let s10 = ints_set(s9, 8, 95) in
  let s11 = ints_set(s10, 9, 86) in
  let s12 = ints_set(s11, 10, 32) in
  let s13 = ints_set(s12, 11, 51) in
  let s14 = ints_set(s13, 12, 48) in
  validate_and_store(s14, 16, 24, 0);

// t25: neg_ver_high_flash1m (expect=0, len=12)
fn run_t25(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 49) in
  let s8 = ints_set(s7, 6, 77) in
  let s9 = ints_set(s8, 7, 95) in
  let s10 = ints_set(s9, 8, 86) in
  let s11 = ints_set(s10, 9, 49) in
  let s12 = ints_set(s11, 10, 255) in
  let s13 = ints_set(s12, 11, 51) in
  validate_and_store(s13, 12, 25, 0);

// t26: neg_pad_eeprom (expect=0, len=12)
fn run_t26(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 50) in
  let s13 = ints_set(s12, 11, 88) in
  validate_and_store(s13, 12, 26, 0);

// t27: neg_pad_sram_b1 (expect=0, len=12)
fn run_t27(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  let s11 = ints_set(s10, 9, 1) in
  validate_and_store(s11, 12, 27, 0);

// t28: neg_pad_sram_b3 (expect=0, len=12)
fn run_t28(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  let s11 = ints_set(s10, 11, 2) in
  validate_and_store(s11, 12, 28, 0);

// t29: neg_pad_flash (expect=0, len=12)
fn run_t29(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 86) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 50) in
  let s11 = ints_set(s10, 9, 49) in
  let s12 = ints_set(s11, 11, 65) in
  validate_and_store(s12, 12, 29, 0);

// t30: neg_pad_flash512 (expect=0, len=16)
fn run_t30(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 53) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 50) in
  let s10 = ints_set(s9, 8, 95) in
  let s11 = ints_set(s10, 9, 86) in
  let s12 = ints_set(s11, 10, 49) in
  let s13 = ints_set(s12, 11, 51) in
  let s14 = ints_set(s13, 12, 48) in
  let s15 = ints_set(s14, 15, 90) in
  validate_and_store(s15, 16, 30, 0);

// t31: neg_conflict_eeprom_sram (expect=0, len=32)
fn run_t31(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 50) in
  let s13 = ints_set(s12, 16, 83) in
  let s14 = ints_set(s13, 17, 82) in
  let s15 = ints_set(s14, 18, 65) in
  let s16 = ints_set(s15, 19, 77) in
  let s17 = ints_set(s16, 20, 95) in
  let s18 = ints_set(s17, 21, 86) in
  let s19 = ints_set(s18, 22, 49) in
  let s20 = ints_set(s19, 23, 49) in
  let s21 = ints_set(s20, 24, 48) in
  validate_and_store(s21, 32, 31, 0);

// t32: neg_conflict_eeprom_flash (expect=0, len=32)
fn run_t32(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 50) in
  let s13 = ints_set(s12, 16, 70) in
  let s14 = ints_set(s13, 17, 76) in
  let s15 = ints_set(s14, 18, 65) in
  let s16 = ints_set(s15, 19, 83) in
  let s17 = ints_set(s16, 20, 72) in
  let s18 = ints_set(s17, 21, 95) in
  let s19 = ints_set(s18, 22, 86) in
  let s20 = ints_set(s19, 23, 49) in
  let s21 = ints_set(s20, 24, 50) in
  let s22 = ints_set(s21, 25, 49) in
  validate_and_store(s22, 32, 32, 0);

// t33: neg_conflict_sram_flash512 (expect=0, len=32)
fn run_t33(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  let s11 = ints_set(s10, 16, 70) in
  let s12 = ints_set(s11, 17, 76) in
  let s13 = ints_set(s12, 18, 65) in
  let s14 = ints_set(s13, 19, 83) in
  let s15 = ints_set(s14, 20, 72) in
  let s16 = ints_set(s15, 21, 53) in
  let s17 = ints_set(s16, 22, 49) in
  let s18 = ints_set(s17, 23, 50) in
  let s19 = ints_set(s18, 24, 95) in
  let s20 = ints_set(s19, 25, 86) in
  let s21 = ints_set(s20, 26, 49) in
  let s22 = ints_set(s21, 27, 51) in
  let s23 = ints_set(s22, 28, 48) in
  validate_and_store(s23, 32, 33, 0);

// t34: neg_conflict_flash_flash1m (expect=0, len=32)
fn run_t34(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 86) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 50) in
  let s11 = ints_set(s10, 9, 49) in
  let s12 = ints_set(s11, 16, 70) in
  let s13 = ints_set(s12, 17, 76) in
  let s14 = ints_set(s13, 18, 65) in
  let s15 = ints_set(s14, 19, 83) in
  let s16 = ints_set(s15, 20, 72) in
  let s17 = ints_set(s16, 21, 49) in
  let s18 = ints_set(s17, 22, 77) in
  let s19 = ints_set(s18, 23, 95) in
  let s20 = ints_set(s19, 24, 86) in
  let s21 = ints_set(s20, 25, 49) in
  let s22 = ints_set(s21, 26, 48) in
  let s23 = ints_set(s22, 27, 51) in
  validate_and_store(s23, 32, 34, 0);

// t35: neg_conflict_sramf_flash1m (expect=0, len=32)
fn run_t35(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 70) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 48) in
  let s12 = ints_set(s11, 10, 51) in
  let s13 = ints_set(s12, 16, 70) in
  let s14 = ints_set(s13, 17, 76) in
  let s15 = ints_set(s14, 18, 65) in
  let s16 = ints_set(s15, 19, 83) in
  let s17 = ints_set(s16, 20, 72) in
  let s18 = ints_set(s17, 21, 49) in
  let s19 = ints_set(s18, 22, 77) in
  let s20 = ints_set(s19, 23, 95) in
  let s21 = ints_set(s20, 24, 86) in
  let s22 = ints_set(s21, 25, 49) in
  let s23 = ints_set(s22, 26, 48) in
  let s24 = ints_set(s23, 27, 51) in
  validate_and_store(s24, 32, 35, 0);

// t36: neg_empty (expect=0, len=0)
fn run_t36(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  validate_and_store(s1, 0, 36, 0);

// t37: neg_all_zero (expect=0, len=32)
fn run_t37(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  validate_and_store(s1, 32, 37, 0);

// t38: neg_no_tag_ascii (expect=0, len=32)
fn run_t38(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 72) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 76) in
  let s5 = ints_set(s4, 3, 76) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 87) in
  let s9 = ints_set(s8, 7, 79) in
  let s10 = ints_set(s9, 8, 82) in
  let s11 = ints_set(s10, 9, 76) in
  let s12 = ints_set(s11, 10, 68) in
  let s13 = ints_set(s12, 11, 95) in
  let s14 = ints_set(s13, 12, 71) in
  let s15 = ints_set(s14, 13, 66) in
  let s16 = ints_set(s15, 14, 65) in
  let s17 = ints_set(s16, 15, 95) in
  let s18 = ints_set(s17, 16, 82) in
  let s19 = ints_set(s18, 17, 79) in
  let s20 = ints_set(s19, 18, 77) in
  let s21 = ints_set(s20, 19, 95) in
  let s22 = ints_set(s21, 20, 84) in
  let s23 = ints_set(s22, 21, 69) in
  let s24 = ints_set(s23, 22, 83) in
  let s25 = ints_set(s24, 23, 84) in
  let s26 = ints_set(s25, 24, 95) in
  let s27 = ints_set(s26, 25, 66) in
  let s28 = ints_set(s27, 26, 89) in
  let s29 = ints_set(s28, 27, 84) in
  let s30 = ints_set(s29, 28, 69) in
  let s31 = ints_set(s30, 29, 83) in
  let s32 = ints_set(s31, 30, 33) in
  let s33 = ints_set(s32, 31, 33) in
  validate_and_store(s33, 32, 38, 0);

// t39: neg_trunc_eeprom_10 (expect=0, len=10)
fn run_t39(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  validate_and_store(s11, 10, 39, 0);

// t40: neg_trunc_eeprom_11 (expect=0, len=11)
fn run_t40(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 69) in
  let s3 = ints_set(s2, 1, 69) in
  let s4 = ints_set(s3, 2, 80) in
  let s5 = ints_set(s4, 3, 82) in
  let s6 = ints_set(s5, 4, 79) in
  let s7 = ints_set(s6, 5, 77) in
  let s8 = ints_set(s7, 6, 95) in
  let s9 = ints_set(s8, 7, 86) in
  let s10 = ints_set(s9, 8, 49) in
  let s11 = ints_set(s10, 9, 50) in
  let s12 = ints_set(s11, 10, 50) in
  validate_and_store(s12, 11, 40, 0);

// t41: neg_trunc_sram_11 (expect=0, len=11)
fn run_t41(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 83) in
  let s3 = ints_set(s2, 1, 82) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 77) in
  let s6 = ints_set(s5, 4, 95) in
  let s7 = ints_set(s6, 5, 86) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 48) in
  validate_and_store(s10, 11, 41, 0);

// t42: neg_trunc_flash_9 (expect=0, len=9)
fn run_t42(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 95) in
  let s8 = ints_set(s7, 6, 86) in
  let s9 = ints_set(s8, 7, 49) in
  let s10 = ints_set(s9, 8, 50) in
  validate_and_store(s10, 9, 42, 0);

// t43: neg_trunc_flash512_15 (expect=0, len=15)
fn run_t43(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 64, s0) in
  let s2 = ints_set(s1, 0, 70) in
  let s3 = ints_set(s2, 1, 76) in
  let s4 = ints_set(s3, 2, 65) in
  let s5 = ints_set(s4, 3, 83) in
  let s6 = ints_set(s5, 4, 72) in
  let s7 = ints_set(s6, 5, 53) in
  let s8 = ints_set(s7, 6, 49) in
  let s9 = ints_set(s8, 7, 50) in
  let s10 = ints_set(s9, 8, 95) in
  let s11 = ints_set(s10, 9, 86) in
  let s12 = ints_set(s11, 10, 49) in
  let s13 = ints_set(s12, 11, 51) in
  let s14 = ints_set(s13, 12, 48) in
  validate_and_store(s14, 15, 43, 0);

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
  let s1 = run_all(s0) in
  let s2 = ints_set(s1, 7903, 0) in
  let s3 = iterate(sum_pass_step, 44, s2) in
  let pc = ints_get(s3, 7903, 0) in
  let all_ok = (pc == 44) ? 1 : 0 in
  let s4 = ints_set(s3, 7936, 1195524404) in
  let s5 = ints_set(s4, 7937, all_ok) in
  let s6 = ints_set(s5, 7938, pc) in
  let s7 = ints_set(s6, 7939, 44) in
  let s8 = ints_set(s7, 7940, all_ok) in
  let s9 = ints_set(s8, 7941, all_ok) in
  let s10 = ints_set(s9, 7942, all_ok) in
  ints_set(s10, 7943, 1);
