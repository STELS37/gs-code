// SNK Neo Geo (.neo) ROM Container Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input .neo header descriptor bytes (>= 128 B)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=p_sz, 1026=s_sz, 1027=m_sz, 1028=v1_sz, 1029=v2_sz,
//     1030=c_sz, 1031=year, 1032=genre, 1033=screenshot, 1034=ngh,
//     1035=str_state (0=active, 1=nul_seen, 2=bad), 1036=in_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4E454F31)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// .neo Header Descriptor Validator
// Error codes:
//   0  = OK
//   1  = truncated header (in_len < 128)
//   2  = invalid magic (expected "NEO\x01")
//   3  = ROM size field bit-31 overflow
//   4  = zero total ROM size (P+S+M+V1+V2+C == 0)
//   5  = invalid year (outside 1990..2026 or bit-31 overflow)
//   6  = invalid genre (> 15 or bit-31 overflow)
//   7  = screenshot bit-31 overflow
//   8  = invalid ngh (== 0 or bit-31 overflow)
//   9  = invalid name string (44..76: non-printable or non-NUL after NUL)
//   10 = invalid manufacturer string (77..93: non-printable or non-NUL after NUL)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn _cstr_step(s:ints, i:int, base:int) -> ints =
  let st = r(s, 1035) in
  st == 2 ? s :
  let b = u8(s, base + i) in
  st == 1 ? (b == 0 ? s : w(s, 1035, 2)) :
  b == 0 ? w(s, 1035, 1) :
  (b >= 32 && b <= 126) ? s : w(s, 1035, 2);

fn __l_check_strs(s:ints) -> ints =
  let s1 = iterate(_cstr_step, 33, w(s, 1035, 0), 44) in
  r(s1, 1035) == 2 ? __l_fail(s1, 9) :
  let s2 = iterate(_cstr_step, 17, w(s1, 1035, 0), 77) in
  r(s2, 1035) == 2 ? __l_fail(s2, 10) : s2;

fn __l_p2(s:ints) -> ints =
  rlu32_hi(s, 28) >= 128 ? __l_fail(s, 5) :
  let yr = rlu32_pos(s, 28) in
  (yr < 1990 || yr > 2026) ? __l_fail(s, 5) :
  rlu32_hi(s, 32) >= 128 ? __l_fail(s, 6) :
  let gn = rlu32_pos(s, 32) in
  gn > 15 ? __l_fail(s, 6) :
  rlu32_hi(s, 36) >= 128 ? __l_fail(s, 7) :
  let sc = rlu32_pos(s, 36) in
  rlu32_hi(s, 40) >= 128 ? __l_fail(s, 8) :
  let ngh = rlu32_pos(s, 40) in
  ngh == 0 ? __l_fail(s, 8) :
  __l_check_strs(w(w(w(w(s, 1031, yr), 1032, gn), 1033, sc), 1034, ngh));

fn __l_p1(s:ints) -> ints =
  (rlu32_hi(s, 4) >= 128 || rlu32_hi(s, 8) >= 128 || rlu32_hi(s, 12) >= 128 ||
   rlu32_hi(s, 16) >= 128 || rlu32_hi(s, 20) >= 128 || rlu32_hi(s, 24) >= 128)
    ? __l_fail(s, 3) :
  let p  = rlu32_pos(s, 4) in
  let ss = rlu32_pos(s, 8) in
  let m  = rlu32_pos(s, 12) in
  let v1 = rlu32_pos(s, 16) in
  let v2 = rlu32_pos(s, 20) in
  let c  = rlu32_pos(s, 24) in
  (p == 0 && ss == 0 && m == 0 && v1 == 0 && v2 == 0 && c == 0) ? __l_fail(s, 4) :
  let s1 = w(w(w(s, 1025, p), 1026, ss), 1027, m) in
  let s2 = w(w(w(s1, 1028, v1), 1029, v2), 1030, c) in
  __l_p2(s2);

fn parse_neo(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 13), 1036, in_len) in
  in_len < 128 ? __l_fail(s0, 1) :
  (u8(s0, 0) != 78 || u8(s0, 1) != 69 || u8(s0, 2) != 79 || u8(s0, 3) != 1) ? __l_fail(s0, 2) :
  __l_p1(s0);

// ---------------------------------------------------------------------------
// Test-vector builder (canonical valid .neo header descriptor)
// ---------------------------------------------------------------------------
fn put_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = wb4(s0, 0, 78, 69, 79, 1) in
  let s2 = wlu32(wlu32(wlu32(s1, 4, 1048576), 8, 131072), 12, 131072) in
  let s3 = wlu32(wlu32(wlu32(s2, 16, 2097152), 20, 0), 24, 4194304) in
  let s4 = wlu32(wlu32(wlu32(wlu32(s3, 28, 1996), 32, 2), 36, 7), 40, 201) in
  let s5 = wb4(s4, 44, 77, 83, 76, 85) in
  wb4(s5, 77, 83, 78, 75, 0);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive canonical header & field extraction
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_neo(put_ok(s), 128), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1025, 1048576) in
  let s2  = chk_eq(s1, 2, 1026, 131072) in
  let s3  = chk_eq(s2, 3, 1027, 131072) in
  let s4  = chk_eq(s3, 4, 1028, 2097152) in
  let s5  = chk_eq(s4, 5, 1029, 0) in
  let s6  = chk_eq(s5, 6, 1030, 4194304) in
  let s7  = chk_eq(s6, 7, 1031, 1996) in
  let s8  = chk_eq(s7, 8, 1032, 2) in
  let s9  = chk_eq(s8, 9, 1033, 7) in
  let s10 = chk_eq(s9, 10, 1034, 201) in
  // 11: accept larger slice (256 B)
  chk_eq(parse_neo(put_ok(s10), 256), 11, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive boundaries
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: year lower bound 1990
  let s12 = chk_eq(parse_neo(wlu32(put_ok(s), 28, 1990), 128), 12, 1024, 0) in
  // 13: year upper bound 2026
  let s13 = chk_eq(parse_neo(wlu32(put_ok(s12), 28, 2026), 128), 13, 1024, 0) in
  // 14: genre lower bound 0
  let s14 = chk_eq(parse_neo(wlu32(put_ok(s13), 32, 0), 128), 14, 1024, 0) in
  // 15: genre upper bound 15
  let s15 = chk_eq(parse_neo(wlu32(put_ok(s14), 32, 15), 128), 15, 1024, 0) in
  // 16: single non-zero ROM region (only P_size=1)
  let s16 = chk_eq(parse_neo(wlu32(wlu32(wlu32(wlu32(wlu32(wlu32(put_ok(s15), 4, 1), 8, 0), 12, 0), 16, 0), 20, 0), 24, 0), 128), 16, 1024, 0) in
  // 17: single non-zero ROM region (only C_size=1)
  let s17 = chk_eq(parse_neo(wlu32(wlu32(wlu32(wlu32(wlu32(wlu32(put_ok(s16), 4, 0), 8, 0), 12, 0), 16, 0), 20, 0), 24, 1), 128), 17, 1024, 0) in
  // 18: empty NUL-only name & manufacturer accepted
  let s18 = chk_eq(parse_neo(wb4(wb4(put_ok(s17), 44, 0, 0, 0, 0), 77, 0, 0, 0, 0), 128), 18, 1024, 0) in
  // 19: space (0x20) & tilde (0x7E) in name accepted
  let s19 = chk_eq(parse_neo(wb1(wb1(put_ok(s18), 44, 32), 45, 126), 128), 19, 1024, 0) in
  // 20: screenshot=0 accepted
  let s20 = chk_eq(parse_neo(wlu32(put_ok(s19), 36, 0), 128), 20, 1024, 0) in
  // 21: ngh=1 lower bound
  chk_eq(parse_neo(wlu32(put_ok(s20), 40, 1), 128), 21, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative truncation, magic, ROM size overflow/zero
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty buffer (0 B)
  let s22 = chk_eq(parse_neo(put_ok(s), 0), 22, 1024, 1) in
  // 23: truncated header (127 B)
  let s23 = chk_eq(parse_neo(put_ok(s22), 127), 23, 1024, 1) in
  // 24: bad magic byte 0 ('X')
  let s24 = chk_eq(parse_neo(wb1(put_ok(s23), 0, 88), 128), 24, 1024, 2) in
  // 25: bad version byte 3 (0 instead of 1)
  let s25 = chk_eq(parse_neo(wb1(put_ok(s24), 3, 0), 128), 25, 1024, 2) in
  // 26: bad version byte 3 (2 instead of 1)
  let s26 = chk_eq(parse_neo(wb1(put_ok(s25), 3, 2), 128), 26, 1024, 2) in
  // 27: lowercase "neo\x01" rejected
  let s27 = chk_eq(parse_neo(wb4(put_ok(s26), 0, 110, 101, 111, 1), 128), 27, 1024, 2) in
  // 28: P_size bit-31 set
  let s28 = chk_eq(parse_neo(wb4(put_ok(s27), 4, 0, 0, 0, 128), 128), 28, 1024, 3) in
  // 29: S_size bit-31 set
  let s29 = chk_eq(parse_neo(wb4(put_ok(s28), 8, 0, 0, 0, 128), 128), 29, 1024, 3) in
  // 30: M_size bit-31 set
  let s30 = chk_eq(parse_neo(wb4(put_ok(s29), 12, 0, 0, 0, 128), 128), 30, 1024, 3) in
  // 31: C_size bit-31 set
  let s31 = chk_eq(parse_neo(wb4(put_ok(s30), 24, 0, 0, 0, 128), 128), 31, 1024, 3) in
  // 32: all six ROM sizes zero
  chk_eq(parse_neo(wlu32(wlu32(wlu32(wlu32(wlu32(wlu32(put_ok(s31), 4, 0), 8, 0), 12, 0), 16, 0), 20, 0), 24, 0), 128), 32, 1024, 4);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative year, genre, screenshot, ngh & NUL-padded strings
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: year too low (1989)
  let s33 = chk_eq(parse_neo(wlu32(put_ok(s), 28, 1989), 128), 33, 1024, 5) in
  // 34: year too high (2027)
  let s34 = chk_eq(parse_neo(wlu32(put_ok(s33), 28, 2027), 128), 34, 1024, 5) in
  // 35: year bit-31 set
  let s35 = chk_eq(parse_neo(wb4(put_ok(s34), 28, 0, 0, 0, 128), 128), 35, 1024, 5) in
  // 36: genre=16 (> 15)
  let s36 = chk_eq(parse_neo(wlu32(put_ok(s35), 32, 16), 128), 36, 1024, 6) in
  // 37: genre bit-31 set
  let s37 = chk_eq(parse_neo(wb4(put_ok(s36), 32, 0, 0, 0, 128), 128), 37, 1024, 6) in
  // 38: screenshot bit-31 set
  let s38 = chk_eq(parse_neo(wb4(put_ok(s37), 36, 0, 0, 0, 128), 128), 38, 1024, 7) in
  // 39: ngh == 0
  let s39 = chk_eq(parse_neo(wlu32(put_ok(s38), 40, 0), 128), 39, 1024, 8) in
  // 40: ngh bit-31 set
  let s40 = chk_eq(parse_neo(wb4(put_ok(s39), 40, 0, 0, 0, 128), 128), 40, 1024, 8) in
  // 41: non-printable byte (0x07) in name
  let s41 = chk_eq(parse_neo(wb1(put_ok(s40), 46, 7), 128), 41, 1024, 9) in
  // 42: non-NUL byte after NUL in name
  let s42 = chk_eq(parse_neo(wb1(put_ok(s41), 50, 65), 128), 42, 1024, 9) in
  // 43: non-printable byte (0x7F) in manufacturer
  chk_eq(parse_neo(wb1(put_ok(s42), 78, 127), 128), 43, 1024, 10);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1313165105);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
