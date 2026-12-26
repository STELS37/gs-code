// Apple II Universal Disk Image (.2mg) 64-byte "2IMG" Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input .2mg header wire bytes (64 B at 0x00..0x3F)
//   s[1024..1039] : parsed state
//     1024=err, 1025=header_size, 1026=version, 1027=image_format (0/1/2),
//     1028=flags, 1029=num_blocks, 1030=data_offset, 1031=data_len,
//     1032=comment_offset, 1033=comment_len, 1034=creator_offset, 1035=creator_len,
//     1036=buf_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x32494D47)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

// Non-empty range [a_off, a_off+a_len) overlaps [b_off, b_off+b_len) without overflow
fn ranges_overlap(a_off:int, a_len:int, b_off:int, b_len:int) -> int =
  (a_len == 0 || b_len == 0) ? 0 :
  (a_off <= b_off ? ((b_off - a_off) < a_len ? 1 : 0)
                  : ((a_off - b_off) < b_len ? 1 : 0));

fn fail(s:ints, code:int) -> ints = w(s, 1024, code);

// Any LE32 field has bit-31 set?
fn any_bit31(s:ints) -> int =
  (rlu32_hi(s, 12) >= 128 || rlu32_hi(s, 16) >= 128 || rlu32_hi(s, 20) >= 128 ||
   rlu32_hi(s, 24) >= 128 || rlu32_hi(s, 28) >= 128 ||
   rlu32_hi(s, 32) >= 128 || rlu32_hi(s, 36) >= 128 ||
   rlu32_hi(s, 40) >= 128 || rlu32_hi(s, 44) >= 128) ? 1 : 0;

// Parse & validate 64-byte .2mg header in s[0..63] against buf_len
fn parse_2mg(s:ints, buf_len:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  let s1 = w(s0, 1036, buf_len) in
  buf_len < 64 ? fail(s1, 1) :
  // Exact 4-byte magic "2IMG" (50, 73, 77, 71)
  (u8(s1, 0) != 50 || u8(s1, 1) != 73 || u8(s1, 2) != 77 || u8(s1, 3) != 71) ? fail(s1, 2) :
  // Printable ASCII creator_id (0x04..0x07)
  (is_print(u8(s1, 4)) == 0 || is_print(u8(s1, 5)) == 0 ||
   is_print(u8(s1, 6)) == 0 || is_print(u8(s1, 7)) == 0) ? fail(s1, 3) :
  let hdr_sz = rlu16(s1, 8) in
  hdr_sz != 64 ? fail(s1, 4) :
  let ver = rlu16(s1, 10) in
  ver != 1 ? fail(s1, 5) :
  any_bit31(s1) == 1 ? fail(s1, 6) :
  let fmt = rlu32_pos(s1, 12) in
  fmt > 2 ? fail(s1, 7) :
  let flags = rlu32_pos(s1, 16) in
  let nblk = rlu32_pos(s1, 20) in
  let d_off = rlu32_pos(s1, 24) in
  let d_len = rlu32_pos(s1, 28) in
  (d_off < 64 || d_len < 1) ? fail(s1, 8) :
  (d_off > buf_len || d_len > buf_len - d_off) ? fail(s1, 9) :
  let c_off = rlu32_pos(s1, 32) in
  let c_len = rlu32_pos(s1, 36) in
  (c_len > 0 && (c_off < 64 || c_off > buf_len || c_len > buf_len - c_off)) ? fail(s1, 10) :
  let r_off = rlu32_pos(s1, 40) in
  let r_len = rlu32_pos(s1, 44) in
  (r_len > 0 && (r_off < 64 || r_off > buf_len || r_len > buf_len - r_off)) ? fail(s1, 11) :
  (ranges_overlap(d_off, d_len, c_off, c_len) == 1 ||
   ranges_overlap(d_off, d_len, r_off, r_len) == 1 ||
   ranges_overlap(c_off, c_len, r_off, r_len) == 1) ? fail(s1, 12) :
  let s2 = w(s1, 1024, 0) in
  let s3 = w(s2, 1025, hdr_sz) in
  let s4 = w(s3, 1026, ver) in
  let s5 = w(s4, 1027, fmt) in
  let s6 = w(s5, 1028, flags) in
  let s7 = w(s6, 1029, nblk) in
  let s8 = w(s7, 1030, d_off) in
  let s9 = w(s8, 1031, d_len) in
  let s10 = w(s9, 1032, c_off) in
  let s11 = w(s10, 1033, c_len) in
  w(w(s11, 1034, r_off), 1035, r_len);

// Construct a clean valid .2mg header in s[0..63]
fn mk_2mg(s:ints, fmt:int, flags:int, nblk:int, d_off:int, d_len:int, c_off:int, c_len:int, r_off:int, r_len:int) -> ints =
  let s0 = zero_range(s, 0, 64) in
  let s1 = wb4(s0, 0, 50, 73, 77, 71) in
  let s2 = wb4(s1, 4, 88, 71, 83, 33) in
  let s3 = wlu16(s2, 8, 64) in
  let s4 = wlu16(s3, 10, 1) in
  let s5 = wlu32(s4, 12, fmt) in
  let s6 = wlu32(s5, 16, flags) in
  let s7 = wlu32(s6, 20, nblk) in
  let s8 = wlu32(s7, 24, d_off) in
  let s9 = wlu32(s8, 28, d_len) in
  let s10 = wlu32(s9, 32, c_off) in
  let s11 = wlu32(s10, 36, c_len) in
  wlu32(wlu32(s11, 40, r_off), 44, r_len);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn check_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 1024) == want ? 1 : 0);

fn run_t1(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  let z1 = zero_range(z0, 1024, 16) in
  // 0: valid DOS 3.3 image (fmt=0)
  let a0 = check_err(parse_2mg(mk_2mg(z1, 0, 0, 280, 64, 143360, 0, 0, 0, 0), 143424), 0, 0) in
  // 1: verify header_size=64, version=1, fmt=0
  let a1 = rec_chk(a0, 1, (r(a0, 1025) == 64 && r(a0, 1026) == 1 && r(a0, 1027) == 0) ? 1 : 0) in
  // 2: verify num_blocks=280, data_offset=64, data_len=143360
  let a2 = rec_chk(a1, 2, (r(a1, 1029) == 280 && r(a1, 1030) == 64 && r(a1, 1031) == 143360) ? 1 : 0) in
  // 3: valid ProDOS image (fmt=1) with flags=0x80000000? no, bit-31 clear flags=256, num_blocks=1600
  let a3 = check_err(parse_2mg(mk_2mg(a2, 1, 256, 1600, 64, 819200, 0, 0, 0, 0), 819264), 3, 0) in
  // 4: verify fmt=1, flags=256, num_blocks=1600
  let a4 = rec_chk(a3, 4, (r(a3, 1027) == 1 && r(a3, 1028) == 256 && r(a3, 1029) == 1600) ? 1 : 0) in
  // 5: valid NIB image (fmt=2)
  let a5 = check_err(parse_2mg(mk_2mg(a4, 2, 0, 0, 64, 232960, 0, 0, 0, 0), 233024), 5, 0) in
  // 6: verify fmt=2, data_len=232960
  let a6 = rec_chk(a5, 6, (r(a5, 1027) == 2 && r(a5, 1031) == 232960) ? 1 : 0) in
  // 7: valid image with non-overlapping comment and creator regions
  let a7 = check_err(parse_2mg(mk_2mg(a6, 1, 1, 280, 64, 512, 576, 16, 592, 8), 600), 7, 0) in
  // 8: verify comment_offset/len and creator_offset/len parsed
  let a8 = rec_chk(a7, 8, (r(a7, 1032) == 576 && r(a7, 1033) == 16 && r(a7, 1034) == 592 && r(a7, 1035) == 8) ? 1 : 0) in
  // 9: valid image with data after comment and creator
  let a9 = check_err(parse_2mg(mk_2mg(a8, 0, 0, 1, 100, 512, 64, 20, 84, 16), 612), 9, 0) in
  // 10: valid minimum 1-byte data image (buf_len=65)
  let a10 = check_err(parse_2mg(mk_2mg(a9, 0, 0, 0, 64, 1, 0, 0, 0, 0), 65), 10, 0) in
  // 11: valid creator_id boundary printable ASCII (space=32, tilde=126)
  let a11 = wb4(mk_2mg(a10, 0, 0, 1, 64, 1, 0, 0, 0, 0), 4, 32, 65, 90, 126) in
  check_err(parse_2mg(a11, 65), 11, 0);

fn run_t2(b0:ints) -> ints =
  // 12: truncated buf_len=63
  let b1 = check_err(parse_2mg(mk_2mg(b0, 0, 0, 1, 64, 1, 0, 0, 0, 0), 63), 12, 1) in
  // 13: truncated buf_len=0
  let b2 = check_err(parse_2mg(mk_2mg(b1, 0, 0, 1, 64, 1, 0, 0, 0, 0), 0), 13, 1) in
  // 14..17: bad magic bytes 0..3
  let b3 = check_err(parse_2mg(wb1(mk_2mg(b2, 0, 0, 1, 64, 1, 0, 0, 0, 0), 0, 51), 65), 14, 2) in
  let b4 = check_err(parse_2mg(wb1(mk_2mg(b3, 0, 0, 1, 64, 1, 0, 0, 0, 0), 1, 74), 65), 15, 2) in
  let b5 = check_err(parse_2mg(wb1(mk_2mg(b4, 0, 0, 1, 64, 1, 0, 0, 0, 0), 2, 78), 65), 16, 2) in
  let b6 = check_err(parse_2mg(wb1(mk_2mg(b5, 0, 0, 1, 64, 1, 0, 0, 0, 0), 3, 72), 65), 17, 2) in
  // 18..20: non-printable creator_id (<32, 0, >126)
  let b7 = check_err(parse_2mg(wb1(mk_2mg(b6, 0, 0, 1, 64, 1, 0, 0, 0, 0), 4, 31), 65), 18, 3) in
  let b8 = check_err(parse_2mg(wb1(mk_2mg(b7, 0, 0, 1, 64, 1, 0, 0, 0, 0), 6, 0), 65), 19, 3) in
  let b9 = check_err(parse_2mg(wb1(mk_2mg(b8, 0, 0, 1, 64, 1, 0, 0, 0, 0), 7, 127), 65), 20, 3) in
  // 21..22: bad header_size (63, 65)
  let b10 = check_err(parse_2mg(wlu16(mk_2mg(b9, 0, 0, 1, 64, 1, 0, 0, 0, 0), 8, 63), 65), 21, 4) in
  let b11 = check_err(parse_2mg(wlu16(mk_2mg(b10, 0, 0, 1, 64, 1, 0, 0, 0, 0), 8, 65), 65), 22, 4) in
  // 23..24: bad version (0, 2)
  let b12 = check_err(parse_2mg(wlu16(mk_2mg(b11, 0, 0, 1, 64, 1, 0, 0, 0, 0), 10, 0), 65), 23, 5) in
  check_err(parse_2mg(wlu16(mk_2mg(b12, 0, 0, 1, 64, 1, 0, 0, 0, 0), 10, 2), 65), 24, 5);

fn run_t3(c0:ints) -> ints =
  // 25..29: bit-31 overflow on fmt, flags, num_blocks, data_offset, data_len
  let c1 = check_err(parse_2mg(wb1(mk_2mg(c0, 0, 0, 1, 64, 1, 0, 0, 0, 0), 15, 128), 65), 25, 6) in
  let c2 = check_err(parse_2mg(wb1(mk_2mg(c1, 0, 0, 1, 64, 1, 0, 0, 0, 0), 19, 128), 65), 26, 6) in
  let c3 = check_err(parse_2mg(wb1(mk_2mg(c2, 0, 0, 1, 64, 1, 0, 0, 0, 0), 23, 128), 65), 27, 6) in
  let c4 = check_err(parse_2mg(wb1(mk_2mg(c3, 0, 0, 1, 64, 1, 0, 0, 0, 0), 27, 128), 65), 28, 6) in
  let c5 = check_err(parse_2mg(wb1(mk_2mg(c4, 0, 0, 1, 64, 1, 0, 0, 0, 0), 31, 128), 65), 29, 6) in
  // 30..31: bit-31 overflow on comment_offset, creator_len
  let c6 = check_err(parse_2mg(wb1(mk_2mg(c5, 0, 0, 1, 64, 1, 0, 0, 0, 0), 35, 128), 65), 30, 6) in
  let c7 = check_err(parse_2mg(wb1(mk_2mg(c6, 0, 0, 1, 64, 1, 0, 0, 0, 0), 47, 128), 65), 31, 6) in
  // 32..33: invalid image_format (3, 99)
  let c8 = check_err(parse_2mg(mk_2mg(c7, 3, 0, 1, 64, 1, 0, 0, 0, 0), 65), 32, 7) in
  let c9 = check_err(parse_2mg(mk_2mg(c8, 99, 0, 1, 64, 1, 0, 0, 0, 0), 65), 33, 7) in
  // 34..35: bad data_offset (<64) and data_len (0)
  let c10 = check_err(parse_2mg(mk_2mg(c9, 0, 0, 1, 63, 1, 0, 0, 0, 0), 65), 34, 8) in
  let c11 = check_err(parse_2mg(mk_2mg(c10, 0, 0, 1, 64, 0, 0, 0, 0, 0), 65), 35, 8) in
  // 36..37: data overflows buf_len
  let c12 = check_err(parse_2mg(mk_2mg(c11, 0, 0, 1, 64, 2, 0, 0, 0, 0), 65), 36, 9) in
  check_err(parse_2mg(mk_2mg(c12, 0, 0, 1, 100, 1, 0, 0, 0, 0), 65), 37, 9);

fn run_t4(d0:ints) -> ints =
  // 38: comment offset < 64 with non-zero length
  let d1 = check_err(parse_2mg(mk_2mg(d0, 1, 0, 1, 64, 10, 32, 4, 0, 0), 100), 38, 10) in
  // 39: comment overflows buf_len
  let d2 = check_err(parse_2mg(mk_2mg(d1, 1, 0, 1, 64, 10, 90, 11, 0, 0), 100), 39, 10) in
  // 40: creator overflows buf_len
  let d3 = check_err(parse_2mg(mk_2mg(d2, 1, 0, 1, 64, 10, 0, 0, 95, 6), 100), 40, 11) in
  // 41: data and comment overlap
  let d4 = check_err(parse_2mg(mk_2mg(d3, 1, 0, 1, 64, 100, 163, 10, 0, 0), 200), 41, 12) in
  // 42: data and creator overlap
  let d5 = check_err(parse_2mg(mk_2mg(d4, 1, 0, 1, 64, 100, 0, 0, 64, 1), 200), 42, 12) in
  // 43: comment and creator overlap
  check_err(parse_2mg(mk_2mg(d5, 1, 0, 1, 64, 16, 80, 20, 99, 5), 200), 43, 12);

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 843664711);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t4(run_t3(run_t2(run_t1(s)))), 0));
