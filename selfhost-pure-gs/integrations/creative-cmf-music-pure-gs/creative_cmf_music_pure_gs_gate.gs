// Creative Music Format (.CMF) "CTMF" Header & Offset Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input .CMF binary bytes (0..255)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=version, 1026=instr_offset, 1027=music_offset,
//     1028=ticks_per_quarter, 1029=clock_ticks_per_sec, 1030=title_offset,
//     1031=composer_offset, 1032=remarks_offset, 1033=active_channels,
//     1034=num_instruments, 1035=instr_table_end, 1036=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, tbl_ok, abi_ver=1, magic=0x43544D46)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0  = OK
//   1  = truncated header (< 38 B: 36-byte base header + LE16 num_instruments)
//   2  = bad magic (expected "CTMF")
//   3  = invalid version (expected 0x0100 or 0x0101)
//   4  = invalid instr_offset (< 36 or > buf_len)
//   5  = invalid music_offset (< instr_offset or > buf_len)
//   6  = ticks_per_quarter == 0
//   7  = clock_ticks_per_sec == 0
//   8  = invalid title_offset (not 0 and not in 36..buf_len-1)
//   9  = invalid composer_offset (not 0 and not in 36..buf_len-1)
//   10 = invalid remarks_offset (not 0 and not in 36..buf_len-1)
//   11 = invalid num_instruments (0 or > 128)
//   12 = instrument table overflow (instr_offset + num_instruments * 16 > music_offset)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn ru16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn opt_off_ok(off:int, n:int) -> int =
  (off == 0 || (off >= 36 && off < n)) ? 1 : 0;

fn count_ch_step(s:ints, i:int, _d:int) -> ints =
  u8(s, 20 + i) != 0 ? w(s, 1033, r(s, 1033) + 1) : s;

// ---------------------------------------------------------------------------
// .CMF Header Validator
// ---------------------------------------------------------------------------
fn fail_at(s:ints, code:int) -> ints = w(s, 1024, code);

fn check_fields(s:ints, n:int) -> ints =
  let ver = ru16(s, 4) in
  let ioff = ru16(s, 6) in
  let moff = ru16(s, 8) in
  let tpq = ru16(s, 10) in
  let cps = ru16(s, 12) in
  let toff = ru16(s, 14) in
  let coff = ru16(s, 16) in
  let roff = ru16(s, 18) in
  let ninstr = ru16(s, 36) in
  let iend = ioff + ninstr * 16 in
  let s1 = w(w(w(w(s, 1025, ver), 1026, ioff), 1027, moff), 1028, tpq) in
  let s2 = w(w(w(w(s1, 1029, cps), 1030, toff), 1031, coff), 1032, roff) in
  let s3 = w(w(s2, 1034, ninstr), 1035, iend) in
  let s4 = iterate(count_ch_step, 16, s3, 0) in
  (ver != 256 && ver != 257) ? fail_at(s4, 3) :
  ((ioff < 36 || ioff > n) ? fail_at(s4, 4) :
  ((moff < ioff || moff > n) ? fail_at(s4, 5) :
  (tpq == 0 ? fail_at(s4, 6) :
  (cps == 0 ? fail_at(s4, 7) :
  (opt_off_ok(toff, n) == 0 ? fail_at(s4, 8) :
  (opt_off_ok(coff, n) == 0 ? fail_at(s4, 9) :
  (opt_off_ok(roff, n) == 0 ? fail_at(s4, 10) :
  ((ninstr < 1 || ninstr > 128) ? fail_at(s4, 11) :
  (iend > moff ? fail_at(s4, 12) : s4)))))))));

fn parse_cmf(s:ints, n:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1036, n) in
  n < 38 ? fail_at(s0, 1) :
  ((u8(s0, 0) != 67 || u8(s0, 1) != 84 || u8(s0, 2) != 77 || u8(s0, 3) != 70) ? fail_at(s0, 2) :
   check_fields(s0, n));

// ---------------------------------------------------------------------------
// Test buffer builders (s[0..127])
// ---------------------------------------------------------------------------
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);

fn wr_magic(s:ints) -> ints =
  w(w(w(w(s, 0, 67), 1, 84), 2, 77), 3, 70);

// Valid CMF v1.0 (256), 1 instrument at 36, music at 52, 96 tpq, 120 cps, len=64
fn put_valid_v10(s:ints) -> ints =
  let s0 = wr_magic(zero_range(s, 0, 128)) in
  let s1 = wu16(wu16(wu16(s0, 4, 256), 6, 36), 8, 52) in
  let s2 = wu16(wu16(s1, 10, 96), 12, 120) in
  let s3 = wu16(wu16(wu16(s2, 14, 0), 16, 0), 18, 0) in
  let s4 = w(w(s3, 20, 1), 22, 1) in
  wu16(s4, 36, 1);

// Valid CMF v1.1 (257), 3 instruments at 40, music at 88, string offsets 36, 38, 63, len=100
fn put_valid_v11(s:ints) -> ints =
  let s0 = wr_magic(zero_range(s, 0, 128)) in
  let s1 = wu16(wu16(wu16(s0, 4, 257), 6, 40), 8, 88) in
  let s2 = wu16(wu16(s1, 10, 48), 12, 240) in
  let s3 = wu16(wu16(wu16(s2, 14, 36), 16, 38), 18, 99) in
  let s4 = w(w(w(w(s3, 20, 1), 21, 1), 25, 1), 35, 1) in
  wu16(s4, 36, 3);

fn chk_eq(s:ints, idx:int, slot:int, expect:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-Test Vectors (groups h0, h1, g0, g1)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid v1.0 -> err=0
  let s0 = chk_eq(parse_cmf(put_valid_v10(s), 64), 0, 1024, 0) in
  // 1: version==256
  let s1 = chk_eq(s0, 1, 1025, 256) in
  // 2: instr_offset==36
  let s2 = chk_eq(s1, 2, 1026, 36) in
  // 3: music_offset==52
  let s3 = chk_eq(s2, 3, 1027, 52) in
  // 4: ticks_per_quarter==96
  let s4 = chk_eq(s3, 4, 1028, 96) in
  // 5: clock_ticks_per_sec==120
  let s5 = chk_eq(s4, 5, 1029, 120) in
  // 6: title_offset==0
  let s6 = chk_eq(s5, 6, 1030, 0) in
  // 7: active_channels==2
  let s7 = chk_eq(s6, 7, 1033, 2) in
  // 8: num_instruments==1
  let s8 = chk_eq(s7, 8, 1034, 1) in
  // 9: instr_table_end==52
  let s9 = chk_eq(s8, 9, 1035, 52) in
  // 10: valid v1.1 with optional string offsets -> err=0
  let s10 = chk_eq(parse_cmf(put_valid_v11(s9), 100), 10, 1024, 0) in
  // 11: v1.1 version==257
  chk_eq(s10, 11, 1025, 257);

fn run_h1(s:ints) -> ints =
  // 12: v1.1 instr_offset==40
  let s12 = chk_eq(s, 12, 1026, 40) in
  // 13: v1.1 music_offset==88
  let s13 = chk_eq(s12, 13, 1027, 88) in
  // 14: v1.1 title_offset==36
  let s14 = chk_eq(s13, 14, 1030, 36) in
  // 15: v1.1 composer_offset==38
  let s15 = chk_eq(s14, 15, 1031, 38) in
  // 16: v1.1 remarks_offset==99
  let s16 = chk_eq(s15, 16, 1032, 99) in
  // 17: v1.1 active_channels==4
  let s17 = chk_eq(s16, 17, 1033, 4) in
  // 18: v1.1 num_instruments==3
  let s18 = chk_eq(s17, 18, 1034, 3) in
  // 19: v1.1 instr_table_end==88
  let s19 = chk_eq(s18, 19, 1035, 88) in
  // 20: exact boundary music_offset == buf_len (52 == 52) -> err=0
  let s20 = chk_eq(parse_cmf(put_valid_v10(s19), 52), 20, 1024, 0) in
  // 21: reject empty input (len=0) -> err=1
  let s21 = chk_eq(parse_cmf(zero_range(s20, 0, 16), 0), 21, 1024, 1) in
  // 22: reject truncated header (len=35) -> err=1
  let s22 = chk_eq(parse_cmf(put_valid_v10(s21), 35), 22, 1024, 1) in
  // 23: reject truncated header (len=37, missing hi byte of num_instruments) -> err=1
  chk_eq(parse_cmf(put_valid_v10(s22), 37), 23, 1024, 1);

fn run_g0(s:ints) -> ints =
  // 24: reject bad magic byte 0 ('X') -> err=2
  let s24 = chk_eq(parse_cmf(w(put_valid_v10(s), 0, 88), 64), 24, 1024, 2) in
  // 25: reject bad magic byte 3 ('x') -> err=2
  let s25 = chk_eq(parse_cmf(w(put_valid_v10(s24), 3, 120), 64), 25, 1024, 2) in
  // 26: reject bad version 0x00FF -> err=3
  let s26 = chk_eq(parse_cmf(wu16(put_valid_v10(s25), 4, 255), 64), 26, 1024, 3) in
  // 27: reject bad version 0x0102 -> err=3
  let s27 = chk_eq(parse_cmf(wu16(put_valid_v10(s26), 4, 258), 64), 27, 1024, 3) in
  // 28: reject instr_offset == 35 (< 36) -> err=4
  let s28 = chk_eq(parse_cmf(wu16(put_valid_v10(s27), 6, 35), 64), 28, 1024, 4) in
  // 29: reject instr_offset > buf_len (65 > 64) -> err=4
  let s29 = chk_eq(parse_cmf(wu16(put_valid_v10(s28), 6, 65), 64), 29, 1024, 4) in
  // 30: reject music_offset < instr_offset (35 < 36) -> err=5
  let s30 = chk_eq(parse_cmf(wu16(put_valid_v10(s29), 8, 35), 64), 30, 1024, 5) in
  // 31: reject music_offset > buf_len (65 > 64) -> err=5
  let s31 = chk_eq(parse_cmf(wu16(put_valid_v10(s30), 8, 65), 64), 31, 1024, 5) in
  // 32: reject ticks_per_quarter == 0 -> err=6
  let s32 = chk_eq(parse_cmf(wu16(put_valid_v10(s31), 10, 0), 64), 32, 1024, 6) in
  // 33: reject clock_ticks_per_sec == 0 -> err=7
  let s33 = chk_eq(parse_cmf(wu16(put_valid_v10(s32), 12, 0), 64), 33, 1024, 7) in
  // 34: reject title_offset in header (35) -> err=8
  chk_eq(parse_cmf(wu16(put_valid_v10(s33), 14, 35), 64), 34, 1024, 8);

fn run_g1(s:ints) -> ints =
  // 35: reject title_offset == buf_len (64) -> err=8
  let s35 = chk_eq(parse_cmf(wu16(put_valid_v10(s), 14, 64), 64), 35, 1024, 8) in
  // 36: reject composer_offset in header (10) -> err=9
  let s36 = chk_eq(parse_cmf(wu16(put_valid_v10(s35), 16, 10), 64), 36, 1024, 9) in
  // 37: reject composer_offset > buf_len (100) -> err=9
  let s37 = chk_eq(parse_cmf(wu16(put_valid_v10(s36), 16, 100), 64), 37, 1024, 9) in
  // 38: reject remarks_offset in header (20) -> err=10
  let s38 = chk_eq(parse_cmf(wu16(put_valid_v10(s37), 18, 20), 64), 38, 1024, 10) in
  // 39: reject remarks_offset == buf_len (64) -> err=10
  let s39 = chk_eq(parse_cmf(wu16(put_valid_v10(s38), 18, 64), 64), 39, 1024, 10) in
  // 40: reject num_instruments == 0 -> err=11
  let s40 = chk_eq(parse_cmf(wu16(put_valid_v10(s39), 36, 0), 64), 40, 1024, 11) in
  // 41: reject num_instruments == 129 (> 128) -> err=11
  let s41 = chk_eq(parse_cmf(wu16(put_valid_v10(s40), 36, 129), 64), 41, 1024, 11) in
  // 42: reject instrument table overflow (2*16 + 36 = 68 > 52) -> err=12
  let s42 = chk_eq(parse_cmf(wu16(put_valid_v10(s41), 36, 2), 64), 42, 1024, 12) in
  // 43: reject music_offset == 51 (1 byte short of 36+16=52) -> err=12
  chk_eq(parse_cmf(wu16(put_valid_v10(s42), 8, 51), 64), 43, 1024, 12);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1129600326);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
