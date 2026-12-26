// FastTracker 2 Extended Module (.xm) Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16)).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input XM header bytes (80 B + 256 B order table = 336 B)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=version, 1026=hdr_size_lo, 1027=song_len,
//     1028=restart_pos, 1029=channels, 1030=patterns, 1031=instruments,
//     1032=flags, 1033=tempo, 1034=bpm, 1035=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x584D3031)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlo16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rhi16(s:ints, o:int) -> int = u8(s, o + 2) + u8(s, o + 3) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wu16(wu16(s, i, lo), i + 2, hi);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// "Extended Module: " (17 bytes at offset 0..16)
fn magic_ok(s:ints) -> int =
  (u8(s, 0) == 69 && u8(s, 1) == 120 && u8(s, 2) == 116 && u8(s, 3) == 101 &&
   u8(s, 4) == 110 && u8(s, 5) == 100 && u8(s, 6) == 101 && u8(s, 7) == 100 &&
   u8(s, 8) == 32 && u8(s, 9) == 77 && u8(s, 10) == 111 && u8(s, 11) == 100 &&
   u8(s, 12) == 117 && u8(s, 13) == 108 && u8(s, 14) == 101 && u8(s, 15) == 58 &&
   u8(s, 16) == 32) ? 1 : 0;

// ---------------------------------------------------------------------------
// Pattern order table walker (single flat iterate over 0..255)
// ---------------------------------------------------------------------------
fn order_step(s:ints, i:int, _d:int) -> ints =
  (r(s, 1024) != 0 || i >= r(s, 1027)) ? s :
  u8(s, 80 + i) >= r(s, 1030) ? w(s, 1024, 12) : s;

// ---------------------------------------------------------------------------
// XM Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated buffer (< 80 B)
//   2  = invalid 17-byte "Extended Module: " magic
//   3  = byte 37 != 0x1A
//   4  = invalid version (!= 0x0104)
//   5  = invalid header_size (< 276, bit 31 set, or 60 + header_size > in_len)
//   6  = invalid song_length (outside 1..256)
//   7  = invalid restart_pos (>= song_length)
//   8  = invalid channels (outside 1..32)
//   9  = invalid patterns (> 256) or instruments (> 128)
//   10 = invalid flags (outside {0, 1})
//   11 = invalid default_tempo (outside 1..31) or default_bpm (outside 32..255)
//   12 = active pattern order entry >= patterns
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_timing(s:ints) -> ints =
  let fl = ru16(s, 74) in
  let tp = ru16(s, 76) in
  let bp = ru16(s, 78) in
  let s1 = w(w(w(s, 1032, fl), 1033, tp), 1034, bp) in
  (fl != 0 && fl != 1) ? __l_fail(s1, 10) :
  (tp < 1 || tp > 31 || bp < 32 || bp > 255) ? __l_fail(s1, 11) :
  iterate(order_step, 256, s1, 0);

fn __l_check_counts(s:ints) -> ints =
  let sl = ru16(s, 64) in
  let rp = ru16(s, 66) in
  let ch = ru16(s, 68) in
  let pt = ru16(s, 70) in
  let in_ = ru16(s, 72) in
  let s1 = w(w(w(w(w(s, 1027, sl), 1028, rp), 1029, ch), 1030, pt), 1031, in_) in
  (sl < 1 || sl > 256) ? __l_fail(s1, 6) :
  rp >= sl ? __l_fail(s1, 7) :
  (ch < 1 || ch > 32) ? __l_fail(s1, 8) :
  (pt > 256 || in_ > 128) ? __l_fail(s1, 9) :
  __l_check_timing(s1);

fn __l_check_hdr(s:ints, in_len:int) -> ints =
  let ver = ru16(s, 58) in
  let hsz_h = rhi16(s, 60) in
  let hsz_l = rlo16(s, 60) in
  let s1 = w(w(s, 1025, ver), 1026, hsz_l) in
  ver != 260 ? __l_fail(s1, 4) :
  (hsz_h != 0 || hsz_l < 276 || hsz_l > in_len - 60) ? __l_fail(s1, 5) :
  __l_check_counts(s1);

fn parse_xm(s:ints, in_len:int) -> ints =
  let s1 = w(w(s, 1035, in_len), 1024, 0) in
  in_len < 80 ? __l_fail(s1, 1) :
  magic_ok(s1) == 0 ? __l_fail(s1, 2) :
  u8(s1, 37) != 26 ? __l_fail(s1, 3) :
  __l_check_hdr(s1, in_len);

// ---------------------------------------------------------------------------
// Synthetic XM header builders
// ---------------------------------------------------------------------------
fn put_magic(s:ints) -> ints =
  let s0 = zero_range(s, 0, 512) in
  let s1 = wb4(s0, 0, 69, 120, 116, 101) in
  let s2 = wb4(s1, 4, 110, 100, 101, 100) in
  let s3 = wb4(s2, 8, 32, 77, 111, 100) in
  let s4 = wb4(s3, 12, 117, 108, 101, 58) in
  w(wb1(s4, 16, 32), 37, 26);

fn put_xm(s:ints, ver:int, hsz:int, sl:int, rp:int, ch:int, pt:int) -> ints =
  let s1 = wu32_lh(wu16(put_magic(s), 58, ver), 60, 0, hsz) in
  let s2 = wu16(wu16(wu16(wu16(s1, 64, sl), 66, rp), 68, ch), 70, pt) in
  wu16(wu16(wu16(wu16(s2, 72, 1), 74, 1), 76, 6), 78, 125);

fn put_ok(s:ints) -> ints =
  put_xm(s, 260, 276, 4, 0, 8, 2);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard XM (336 B = 60 + 276)
  let s0 = chk_eq(parse_xm(put_ok(s), 336), 0, 1024, 0) in
  // 1: reject truncated buffer (0 B)
  let s1 = chk_eq(parse_xm(put_ok(s0), 0), 1, 1024, 1) in
  // 2: reject truncated buffer (79 B)
  let s2 = chk_eq(parse_xm(put_ok(s1), 79), 2, 1024, 1) in
  // 3: reject wrong magic byte 0
  let s3 = chk_eq(parse_xm(wb1(put_ok(s2), 0, 88), 336), 3, 1024, 2) in
  // 4: reject wrong trailing space at byte 16
  let s4 = chk_eq(parse_xm(wb1(put_ok(s3), 16, 0), 336), 4, 1024, 2) in
  // 5: reject wrong byte 37 (0x1B instead of 0x1A)
  let s5 = chk_eq(parse_xm(wb1(put_ok(s4), 37, 27), 336), 5, 1024, 3) in
  // 6: reject version 0x0103
  let s6 = chk_eq(parse_xm(put_xm(s5, 259, 276, 4, 0, 8, 2), 336), 6, 1024, 4) in
  // 7: reject version 0x0105
  let s7 = chk_eq(parse_xm(put_xm(s6, 261, 276, 4, 0, 8, 2), 336), 7, 1024, 4) in
  // 8: reject header_size == 275
  let s8 = chk_eq(parse_xm(put_xm(s7, 260, 275, 4, 0, 8, 2), 336), 8, 1024, 5) in
  // 9: reject 60 + header_size > buf_len (335 < 336)
  let s9 = chk_eq(parse_xm(put_ok(s8), 335), 9, 1024, 5) in
  // 10: reject header_size bit 31 set
  chk_eq(parse_xm(wu32_lh(put_ok(s9), 60, 32768, 276), 336), 10, 1024, 5);

fn run_h1(s:ints) -> ints =
  // 11: accept larger header_size (280, buf_len=340)
  let s11 = chk_eq(parse_xm(put_xm(s, 260, 280, 4, 0, 8, 2), 340), 11, 1024, 0) in
  // 12: reject song_length == 0
  let s12 = chk_eq(parse_xm(put_xm(s11, 260, 276, 0, 0, 8, 2), 336), 12, 1024, 6) in
  // 13: accept song_length == 256
  let s13 = chk_eq(parse_xm(put_xm(s12, 260, 276, 256, 0, 8, 2), 336), 13, 1024, 0) in
  // 14: reject song_length == 257
  let s14 = chk_eq(parse_xm(put_xm(s13, 260, 276, 257, 0, 8, 2), 336), 14, 1024, 6) in
  // 15: reject restart_pos == song_length (4 == 4)
  let s15 = chk_eq(parse_xm(put_xm(s14, 260, 276, 4, 4, 8, 2), 336), 15, 1024, 7) in
  // 16: accept restart_pos == song_length - 1 (3 < 4)
  let s16 = chk_eq(parse_xm(put_xm(s15, 260, 276, 4, 3, 8, 2), 336), 16, 1024, 0) in
  // 17: reject channels == 0
  let s17 = chk_eq(parse_xm(put_xm(s16, 260, 276, 4, 0, 0, 2), 336), 17, 1024, 8) in
  // 18: accept channels == 32
  let s18 = chk_eq(parse_xm(put_xm(s17, 260, 276, 4, 0, 32, 2), 336), 18, 1024, 0) in
  // 19: reject channels == 33
  let s19 = chk_eq(parse_xm(put_xm(s18, 260, 276, 4, 0, 33, 2), 336), 19, 1024, 8) in
  // 20: accept patterns == 256
  chk_eq(parse_xm(put_xm(s19, 260, 276, 4, 0, 8, 256), 336), 20, 1024, 0);

fn run_s0(s:ints) -> ints =
  // 21: reject patterns == 257
  let s21 = chk_eq(parse_xm(put_xm(s, 260, 276, 4, 0, 8, 257), 336), 21, 1024, 9) in
  // 22: accept instruments == 0
  let s22 = chk_eq(parse_xm(wu16(put_ok(s21), 72, 0), 336), 22, 1024, 0) in
  // 23: accept instruments == 128
  let s23 = chk_eq(parse_xm(wu16(put_ok(s22), 72, 128), 336), 23, 1024, 0) in
  // 24: reject instruments == 129
  let s24 = chk_eq(parse_xm(wu16(put_ok(s23), 72, 129), 336), 24, 1024, 9) in
  // 25: accept flags == 0 (Amiga frequency table)
  let s25 = chk_eq(parse_xm(wu16(put_ok(s24), 74, 0), 336), 25, 1024, 0) in
  // 26: reject flags == 2
  let s26 = chk_eq(parse_xm(wu16(put_ok(s25), 74, 2), 336), 26, 1024, 10) in
  // 27: reject default_tempo == 0
  let s27 = chk_eq(parse_xm(wu16(put_ok(s26), 76, 0), 336), 27, 1024, 11) in
  // 28: accept default_tempo == 31
  let s28 = chk_eq(parse_xm(wu16(put_ok(s27), 76, 31), 336), 28, 1024, 0) in
  // 29: reject default_tempo == 32
  let s29 = chk_eq(parse_xm(wu16(put_ok(s28), 76, 32), 336), 29, 1024, 11) in
  // 30: reject default_bpm == 31
  chk_eq(parse_xm(wu16(put_ok(s29), 78, 31), 336), 30, 1024, 11);

fn run_s1(s:ints) -> ints =
  // 31: accept default_bpm == 32
  let s31 = chk_eq(parse_xm(wu16(put_ok(s), 78, 32), 336), 31, 1024, 0) in
  // 32: accept default_bpm == 255
  let s32 = chk_eq(parse_xm(wu16(put_ok(s31), 78, 255), 336), 32, 1024, 0) in
  // 33: reject default_bpm == 256
  let s33 = chk_eq(parse_xm(wu16(put_ok(s32), 78, 256), 336), 33, 1024, 11) in
  // 34: accept valid active pattern order entry (1 < patterns=2)
  let s34 = chk_eq(parse_xm(wb1(put_ok(s33), 83, 1), 336), 34, 1024, 0) in
  // 35: reject out-of-range active pattern order entry (2 >= patterns=2)
  let s35 = chk_eq(parse_xm(wb1(put_ok(s34), 83, 2), 336), 35, 1024, 12) in
  // 36: ignore out-of-range INACTIVE pattern order entry (index 4 >= song_length=4)
  let s36 = chk_eq(parse_xm(wb1(put_ok(s35), 84, 99), 336), 36, 1024, 0) in
  // 37..41: verify parsed fields on valid XM
  let s37 = chk_eq(parse_xm(put_xm(s36, 260, 276, 6, 2, 16, 5), 336), 37, 1025, 260) in
  let s38 = chk_eq(s37, 38, 1027, 6) in
  let s39 = chk_eq(s38, 39, 1029, 16) in
  let s40 = chk_eq(s39, 40, 1030, 5) in
  chk_eq(s40, 41, 1034, 125);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1481453617);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
