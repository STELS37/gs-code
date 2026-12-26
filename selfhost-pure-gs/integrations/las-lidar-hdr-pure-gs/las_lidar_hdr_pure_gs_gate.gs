// ASPRS LAS 1.2-1.4 ("LASF") Public Header Block Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input LAS public header wire bytes (227+ B)
//   s[1024..1035] : parser state & outputs
//     1024=err, 1025=ver_major, 1026=ver_minor, 1027=header_size,
//     1028=offset_to_point_data, 1029=point_data_format,
//     1030=point_data_record_len, 1031=num_point_records,
//     1032=num_vlrs, 1033=file_source_id, 1034=str_bad, 1035=in_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4C415331)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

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
// ASPRS LAS 227-byte Public Header Block Validator
// Error codes:
//   0  = OK
//   1  = truncated header (in_len < 227)
//   2  = invalid magic (expected "LASF")
//   3  = invalid version_major (expected 1)
//   4  = invalid version_minor (expected 0..4)
//   5  = invalid header_size (< 227)
//   6  = offset_to_point_data bit-31 overflow
//   7  = offset_to_point_data < header_size
//   8  = invalid point_data_format (> 10)
//   9  = invalid point_data_record_len (< 20)
//   10 = num_point_records bit-31 overflow
//   11 = non-printable byte in system_identifier (26..57)
//   12 = non-printable byte in generating_software (58..89)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn _str_ok_byte(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;

fn _scan_str_step(s:ints, i:int, base:int) -> ints =
  r(s, 1034) != 0 ? s :
  _str_ok_byte(u8(s, base + i)) == 1 ? s : w(s, 1034, 1);

fn __l_check_strs(s:ints) -> ints =
  let s1 = iterate(_scan_str_step, 32, w(s, 1034, 0), 26) in
  r(s1, 1034) != 0 ? __l_fail(s1, 11) :
  let s2 = iterate(_scan_str_step, 32, w(s1, 1034, 0), 58) in
  r(s2, 1034) != 0 ? __l_fail(s2, 12) : s2;

fn __l_p4(s:ints) -> ints =
  rlu32_hi(s, 107) >= 128 ? __l_fail(s, 10) :
  let npts = rlu32_pos(s, 107) in
  let nvlr = rlu32_pos(s, 100) in
  let fsid = rlu16(s, 4) in
  __l_check_strs(w(w(w(s, 1031, npts), 1032, nvlr), 1033, fsid));

fn __l_p3(s:ints) -> ints =
  let fmt = u8(s, 104) in
  fmt > 10 ? __l_fail(s, 8) :
  let rlen = rlu16(s, 105) in
  rlen < 20 ? __l_fail(s, 9) :
  __l_p4(w(w(s, 1029, fmt), 1030, rlen));

fn __l_p2(s:ints) -> ints =
  let hsz = rlu16(s, 94) in
  hsz < 227 ? __l_fail(s, 5) :
  rlu32_hi(s, 96) >= 128 ? __l_fail(s, 6) :
  let off = rlu32_pos(s, 96) in
  off < hsz ? __l_fail(s, 7) :
  __l_p3(w(w(s, 1027, hsz), 1028, off));

fn __l_p1(s:ints) -> ints =
  let maj = u8(s, 24) in
  maj != 1 ? __l_fail(s, 3) :
  let minv = u8(s, 25) in
  minv > 4 ? __l_fail(s, 4) :
  __l_p2(w(w(s, 1025, maj), 1026, minv));

fn parse_las(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 12), 1035, in_len) in
  in_len < 227 ? __l_fail(s0, 1) :
  (u8(s0, 0) != 76 || u8(s0, 1) != 65 || u8(s0, 2) != 83 || u8(s0, 3) != 70) ? __l_fail(s0, 2) :
  __l_p1(s0);

// ---------------------------------------------------------------------------
// Test-vector builder (canonical valid LAS 1.2 227-byte public header)
// ---------------------------------------------------------------------------
fn put_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let s1 = wb4(s0, 0, 76, 65, 83, 70) in
  let s2 = wlu16(s1, 4, 42) in
  let s3 = wb1(wb1(s2, 24, 1), 25, 2) in
  let s4 = wb4(s3, 26, 71, 83, 45, 76) in
  let s5 = wb4(s4, 58, 80, 117, 114, 101) in
  let s6 = wlu16(s5, 94, 227) in
  let s7 = wlu32(s6, 96, 227) in
  let s8 = wlu32(s7, 100, 2) in
  let s9 = wlu16(wb1(s8, 104, 3), 105, 34) in
  wlu32(s9, 107, 1000);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive canonical LAS 1.2 header & field extraction
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_las(put_ok(s), 227), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1025, 1) in
  let s2  = chk_eq(s1, 2, 1026, 2) in
  let s3  = chk_eq(s2, 3, 1027, 227) in
  let s4  = chk_eq(s3, 4, 1028, 227) in
  let s5  = chk_eq(s4, 5, 1029, 3) in
  let s6  = chk_eq(s5, 6, 1030, 34) in
  let s7  = chk_eq(s6, 7, 1031, 1000) in
  let s8  = chk_eq(s7, 8, 1032, 2) in
  let s9  = chk_eq(s8, 9, 1033, 42) in
  // 10: LAS 1.4 375-byte header size with offset=375, fmt=6, rlen=30
  let s10 = chk_eq(parse_las(wlu16(wb1(wlu32(wlu16(wb1(put_ok(s9), 25, 4), 94, 375), 96, 375), 104, 6), 105, 30), 227), 10, 1024, 0) in
  // 11: LAS 1.0 fmt=0 rlen=20 num_point_records=0
  chk_eq(parse_las(wlu32(wlu16(wb1(wb1(put_ok(s10), 25, 0), 104, 0), 105, 20), 107, 0), 227), 11, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive boundaries (versions, formats, printable ASCII)
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: LAS 1.1
  let s12 = chk_eq(parse_las(wb1(put_ok(s), 25, 1), 227), 12, 1024, 0) in
  // 13: LAS 1.3
  let s13 = chk_eq(parse_las(wb1(put_ok(s12), 25, 3), 227), 13, 1024, 0) in
  // 14: fmt=10 boundary
  let s14 = chk_eq(parse_las(wb1(put_ok(s13), 104, 10), 227), 14, 1024, 0) in
  // 15: rlen=20 exact lower bound
  let s15 = chk_eq(parse_las(wlu16(put_ok(s14), 105, 20), 227), 15, 1024, 0) in
  // 16: offset > header_size (VLR space)
  let s16 = chk_eq(parse_las(wlu32(put_ok(s15), 96, 512), 227), 16, 1024, 0) in
  // 17: all-NUL system_identifier & generating_software accepted
  let s17 = chk_eq(parse_las(wb4(wb4(put_ok(s16), 26, 0, 0, 0, 0), 58, 0, 0, 0, 0), 227), 17, 1024, 0) in
  // 18: space (0x20) & tilde (0x7E) in system_identifier accepted
  let s18 = chk_eq(parse_las(wb1(wb1(put_ok(s17), 26, 32), 57, 126), 227), 18, 1024, 0) in
  // 19: space (0x20) & tilde (0x7E) in generating_software accepted
  let s19 = chk_eq(parse_las(wb1(wb1(put_ok(s18), 58, 32), 89, 126), 227), 19, 1024, 0) in
  // 20: offset_to_point_data max positive byte3=127
  let s20 = chk_eq(parse_las(wb4(put_ok(s19), 96, 255, 255, 255, 127), 227), 20, 1024, 0) in
  // 21: num_point_records max positive byte3=127
  chk_eq(parse_las(wb4(put_ok(s20), 107, 255, 255, 255, 127), 227), 21, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative truncation, magic, version & header_size
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty buffer (0 B)
  let s22 = chk_eq(parse_las(put_ok(s), 0), 22, 1024, 1) in
  // 23: truncated header (226 B)
  let s23 = chk_eq(parse_las(put_ok(s22), 226), 23, 1024, 1) in
  // 24: bad magic byte 0 ('X')
  let s24 = chk_eq(parse_las(wb1(put_ok(s23), 0, 88), 227), 24, 1024, 2) in
  // 25: lowercase "lasf"
  let s25 = chk_eq(parse_las(wb4(put_ok(s24), 0, 108, 97, 115, 102), 227), 25, 1024, 2) in
  // 26: bad magic byte 3 ('Z')
  let s26 = chk_eq(parse_las(wb1(put_ok(s25), 3, 90), 227), 26, 1024, 2) in
  // 27: version_major=0
  let s27 = chk_eq(parse_las(wb1(put_ok(s26), 24, 0), 227), 27, 1024, 3) in
  // 28: version_major=2
  let s28 = chk_eq(parse_las(wb1(put_ok(s27), 24, 2), 227), 28, 1024, 3) in
  // 29: version_minor=5
  let s29 = chk_eq(parse_las(wb1(put_ok(s28), 25, 5), 227), 29, 1024, 4) in
  // 30: version_minor=255
  let s30 = chk_eq(parse_las(wb1(put_ok(s29), 25, 255), 227), 30, 1024, 4) in
  // 31: header_size=226 (< 227)
  let s31 = chk_eq(parse_las(wlu16(put_ok(s30), 94, 226), 227), 31, 1024, 5) in
  // 32: header_size=0
  chk_eq(parse_las(wlu16(put_ok(s31), 94, 0), 227), 32, 1024, 5);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative offset, format, rlen, num_points & ASCII strings
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: offset_to_point_data bit-31 set (byte3=128)
  let s33 = chk_eq(parse_las(wb4(put_ok(s), 96, 0, 0, 0, 128), 227), 33, 1024, 6) in
  // 34: offset_to_point_data < header_size (226 < 227)
  let s34 = chk_eq(parse_las(wlu32(put_ok(s33), 96, 226), 227), 34, 1024, 7) in
  // 35: offset_to_point_data = 0
  let s35 = chk_eq(parse_las(wlu32(put_ok(s34), 96, 0), 227), 35, 1024, 7) in
  // 36: offset < expanded header_size (227 < 375)
  let s36 = chk_eq(parse_las(wlu16(put_ok(s35), 94, 375), 227), 36, 1024, 7) in
  // 37: point_data_format=11 (> 10)
  let s37 = chk_eq(parse_las(wb1(put_ok(s36), 104, 11), 227), 37, 1024, 8) in
  // 38: point_data_format=255
  let s38 = chk_eq(parse_las(wb1(put_ok(s37), 104, 255), 227), 38, 1024, 8) in
  // 39: point_data_record_len=19 (< 20)
  let s39 = chk_eq(parse_las(wlu16(put_ok(s38), 105, 19), 227), 39, 1024, 9) in
  // 40: point_data_record_len=0
  let s40 = chk_eq(parse_las(wlu16(put_ok(s39), 105, 0), 227), 40, 1024, 9) in
  // 41: num_point_records bit-31 set (byte3=128)
  let s41 = chk_eq(parse_las(wb4(put_ok(s40), 107, 0, 0, 0, 128), 227), 41, 1024, 10) in
  // 42: non-printable byte (0x01) in system_identifier
  let s42 = chk_eq(parse_las(wb1(put_ok(s41), 30, 1), 227), 42, 1024, 11) in
  // 43: non-printable byte (0x7F) in generating_software
  chk_eq(parse_las(wb1(put_ok(s42), 62, 127), 227), 43, 1024, 12);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1279349553);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
