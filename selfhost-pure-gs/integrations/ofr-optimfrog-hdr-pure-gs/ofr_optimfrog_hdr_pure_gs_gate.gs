// OptimFROG (.ofr) Lossless Audio Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input OptimFROG wire bytes (little-endian 23-byte header + payload)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=hdr_size, 1026=length, 1027=hi_length, 1028=sample_type,
//     1029=channel_mode, 1030=sample_rate, 1031=encoder_id, 1032=compression, 1033=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4F465220)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// OptimFROG Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated buffer (< 23 B)
//   2  = invalid magic (expected "OFR ")
//   3  = hdr_size bit-31 negative-like
//   4  = hdr_size < 15
//   5  = 8 + hdr_size > in_len (overflow/truncation)
//   6  = length bit-31 negative-like
//   7  = invalid sample_type (outside 0..9)
//   8  = invalid channel_mode (outside 0..1)
//   9  = sample_rate bit-31 negative-like
//   10 = invalid sample_rate (outside 8000..192000)
//   11 = invalid compression (outside 0..15)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_p5(s:ints, in_len:int) -> ints =
  let comp = u8(s, 22) in
  comp > 15 ? __l_fail(s, 11) :
  w(w(w(s, 1032, comp), 1033, in_len), 1024, 0);

fn __l_p4(s:ints, in_len:int) -> ints =
  rlu32_hi(s, 16) >= 128 ? __l_fail(s, 9) :
  let sr = rlu32_pos(s, 16) in
  (sr < 8000 || sr > 192000) ? __l_fail(s, 10) :
  let enc = rlu16(s, 20) in
  __l_p5(w(w(s, 1030, sr), 1031, enc), in_len);

fn __l_p3(s:ints, in_len:int) -> ints =
  let st = u8(s, 14) in
  st > 9 ? __l_fail(s, 7) :
  let cm = u8(s, 15) in
  cm > 1 ? __l_fail(s, 8) :
  __l_p4(w(w(s, 1028, st), 1029, cm), in_len);

fn __l_p2(s:ints, in_len:int) -> ints =
  rlu32_hi(s, 8) >= 128 ? __l_fail(s, 6) :
  let len_lo = rlu32_pos(s, 8) in
  let len_hi = rlu16(s, 12) in
  __l_p3(w(w(s, 1026, len_lo), 1027, len_hi), in_len);

fn __l_p1(s:ints, in_len:int) -> ints =
  rlu32_hi(s, 4) >= 128 ? __l_fail(s, 3) :
  let hsz = rlu32_pos(s, 4) in
  hsz < 15 ? __l_fail(s, 4) :
  (in_len - 8 < hsz) ? __l_fail(s, 5) :
  __l_p2(w(s, 1025, hsz), in_len);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 23 ? __l_fail(s, 1) :
  (u8(s, 0) != 79 || u8(s, 1) != 70 || u8(s, 2) != 82 || u8(s, 3) != 32) ? __l_fail(s, 2) :
  __l_p1(s, in_len);

fn parse_ofr(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 16), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

// Standard valid 23-byte OptimFROG header:
//   magic="OFR ", hdr_size=15, length=441000, hi_length=2,
//   sample_type=2, channel_mode=1, sample_rate=44100, encoder_id=500, compression=3
fn put_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wb4(s0, 0, 79, 70, 82, 32) in
  let s2 = wlu32(s1, 4, 15) in
  let s3 = wlu32(s2, 8, 441000) in
  let s4 = wlu16(s3, 12, 2) in
  let s5 = wb1(s4, 14, 2) in
  let s6 = wb1(s5, 15, 1) in
  let s7 = wlu32(s6, 16, 44100) in
  let s8 = wlu16(s7, 20, 500) in
  wb1(s8, 22, 3);

// ---------------------------------------------------------------------------
// Test groups (42 checks: 0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..9: valid standard 23-byte header + all extracted fields
  let s0 = chk_eq(parse_ofr(put_ok(s), 23), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 15) in
  let s2 = chk_eq(s1, 2, 1026, 441000) in
  let s3 = chk_eq(s2, 3, 1027, 2) in
  let s4 = chk_eq(s3, 4, 1028, 2) in
  let s5 = chk_eq(s4, 5, 1029, 1) in
  let s6 = chk_eq(s5, 6, 1030, 44100) in
  let s7 = chk_eq(s6, 7, 1031, 500) in
  let s8 = chk_eq(s7, 8, 1032, 3) in
  chk_eq(s8, 9, 1033, 23);

fn run_h1(s:ints) -> ints =
  // 10: reject empty buffer
  let s10 = chk_eq(parse_ofr(put_ok(s), 0), 10, 1024, 1) in
  // 11: reject off-by-one truncated buffer (22 B)
  let s11 = chk_eq(parse_ofr(put_ok(s10), 22), 11, 1024, 1) in
  // 12..16: reject invalid magic variants
  let s12 = chk_eq(parse_ofr(wb1(put_ok(s11), 0, 88), 23), 12, 1024, 2) in
  let s13 = chk_eq(parse_ofr(wb1(put_ok(s12), 1, 88), 23), 13, 1024, 2) in
  let s14 = chk_eq(parse_ofr(wb1(put_ok(s13), 2, 88), 23), 14, 1024, 2) in
  let s15 = chk_eq(parse_ofr(wb1(put_ok(s14), 3, 88), 23), 15, 1024, 2) in
  let s16 = chk_eq(parse_ofr(wb4(put_ok(s15), 0, 111, 102, 114, 32), 23), 16, 1024, 2) in
  // 17..22: reject bad hdr_size (bit-31, 0xFFFFFFFF, 0, 14, 16>23, 100>64)
  let s17 = chk_eq(parse_ofr(wb4(put_ok(s16), 4, 15, 0, 0, 128), 23), 17, 1024, 3) in
  let s18 = chk_eq(parse_ofr(wb4(put_ok(s17), 4, 255, 255, 255, 255), 23), 18, 1024, 3) in
  let s19 = chk_eq(parse_ofr(wlu32(put_ok(s18), 4, 0), 23), 19, 1024, 4) in
  let s20 = chk_eq(parse_ofr(wlu32(put_ok(s19), 4, 14), 23), 20, 1024, 4) in
  let s21 = chk_eq(parse_ofr(wlu32(put_ok(s20), 4, 16), 23), 21, 1024, 5) in
  chk_eq(parse_ofr(wlu32(put_ok(s21), 4, 100), 64), 22, 1024, 5);

fn run_s0(s:ints) -> ints =
  // 23: accept extended hdr_size=16 with exact fit 24 B
  let s23 = chk_eq(parse_ofr(wlu32(put_ok(s), 4, 16), 24), 23, 1024, 0) in
  // 24: accept standard hdr_size=15 with trailing payload (64 B)
  let s24 = chk_eq(parse_ofr(put_ok(s23), 64), 24, 1024, 0) in
  // 25..26: reject length bit-31 set & 0xFFFFFFFF
  let s25 = chk_eq(parse_ofr(wb4(put_ok(s24), 8, 0, 0, 0, 128), 23), 25, 1024, 6) in
  let s26 = chk_eq(parse_ofr(wb4(put_ok(s25), 8, 255, 255, 255, 255), 23), 26, 1024, 6) in
  // 27..28: accept length=0 and max positive signed i32 (0x7FFFFFFF)
  let s27 = chk_eq(parse_ofr(wlu32(put_ok(s26), 8, 0), 23), 27, 1024, 0) in
  let s28 = chk_eq(parse_ofr(wb4(put_ok(s27), 8, 255, 255, 255, 127), 23), 28, 1024, 0) in
  // 29..30: reject sample_type=10 and 255
  let s29 = chk_eq(parse_ofr(wb1(put_ok(s28), 14, 10), 23), 29, 1024, 7) in
  let s30 = chk_eq(parse_ofr(wb1(put_ok(s29), 14, 255), 23), 30, 1024, 7) in
  // 31..32: accept sample_type=0 and sample_type=9
  let s31 = chk_eq(parse_ofr(wb1(put_ok(s30), 14, 0), 23), 31, 1024, 0) in
  chk_eq(parse_ofr(wb1(put_ok(s31), 14, 9), 23), 32, 1024, 0);

fn run_s1(s:ints) -> ints =
  // 33..34: reject channel_mode=2 and 255
  let s33 = chk_eq(parse_ofr(wb1(put_ok(s), 15, 2), 23), 33, 1024, 8) in
  let s34 = chk_eq(parse_ofr(wb1(put_ok(s33), 15, 255), 23), 34, 1024, 8) in
  // 35..38: reject sample_rate 0, 7999, 192001, bit-31 set
  let s35 = chk_eq(parse_ofr(wlu32(put_ok(s34), 16, 0), 23), 35, 1024, 10) in
  let s36 = chk_eq(parse_ofr(wlu32(put_ok(s35), 16, 7999), 23), 36, 1024, 10) in
  let s37 = chk_eq(parse_ofr(wlu32(put_ok(s36), 16, 192001), 23), 37, 1024, 10) in
  let s38 = chk_eq(parse_ofr(wb4(put_ok(s37), 16, 68, 172, 0, 128), 23), 38, 1024, 9) in
  // 39..40: accept sample_rate boundary values 8000 and 192000
  let s39 = chk_eq(parse_ofr(wlu32(put_ok(s38), 16, 8000), 23), 39, 1024, 0) in
  let s40 = chk_eq(parse_ofr(wlu32(put_ok(s39), 16, 192000), 23), 40, 1024, 0) in
  // 41: reject compression=16
  chk_eq(parse_ofr(wb1(put_ok(s40), 22, 16), 23), 41, 1024, 11);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1330008608);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
