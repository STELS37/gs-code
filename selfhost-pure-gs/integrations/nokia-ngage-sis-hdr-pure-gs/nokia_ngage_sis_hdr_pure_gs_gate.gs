// Symbian EPOC / Nokia (.SIS) Legacy Package Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input .SIS header wire bytes (>= 64 B)
//   s[1024..1040] : parser state & outputs
//     1024=err, 1025=num_langs, 1026=num_files, 1027=num_reqs,
//     1028=install_lang, 1029=install_files, 1030=install_drive,
//     1031=num_caps, 1032=options, 1033=sis_type, 1034=ver_major,
//     1035=ver_minor, 1036=langs_ptr, 1037=files_ptr, 1038=reqs_ptr,
//     1039=checksum, 1040=in_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x53495331)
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
// Legacy 64-byte Symbian .SIS Header Validator
// Error codes:
//   0  = OK
//   1  = truncated header (in_len < 64)
//   2  = invalid uid3 (expected 0x10000419)
//   3  = invalid num_langs (outside 1..32)
//   4  = invalid num_files (outside 1..64)
//   5  = langs_ptr bit-31 overflow
//   6  = langs_ptr out of bounds (< 64 or > in_len)
//   7  = files_ptr bit-31 overflow
//   8  = files_ptr out of bounds (< 64 or > in_len)
//   9  = reqs_ptr bit-31 overflow
//   10 = reqs_ptr out of bounds (non-zero and (< 64 or > in_len))
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_commit_meta(s:ints, lp:int, fp:int, rp:int) -> ints =
  let s1 = w(w(w(w(s, 1027, rlu16(s, 22)), 1028, rlu16(s, 24)), 1029, rlu16(s, 26)), 1030, rlu16(s, 28)) in
  let s2 = w(w(w(w(s1, 1031, rlu16(s1, 30)), 1032, rlu16(s1, 36)), 1033, rlu16(s1, 38)), 1034, rlu16(s1, 40)) in
  let s3 = w(w(w(s2, 1035, rlu16(s2, 42)), 1039, rlu16(s2, 16)), 1036, lp) in
  w(w(s3, 1037, fp), 1038, rp);

fn __l_p2(s:ints, in_len:int) -> ints =
  rlu32_hi(s, 48) >= 128 ? __l_fail(s, 5) :
  let lp = rlu32_pos(s, 48) in
  (lp < 64 || lp > in_len) ? __l_fail(s, 6) :
  rlu32_hi(s, 52) >= 128 ? __l_fail(s, 7) :
  let fp = rlu32_pos(s, 52) in
  (fp < 64 || fp > in_len) ? __l_fail(s, 8) :
  rlu32_hi(s, 56) >= 128 ? __l_fail(s, 9) :
  let rp = rlu32_pos(s, 56) in
  (rp != 0 && (rp < 64 || rp > in_len)) ? __l_fail(s, 10) :
  __l_commit_meta(s, lp, fp, rp);

fn __l_p1(s:ints, in_len:int) -> ints =
  let nl = rlu16(s, 18) in
  (nl == 0 || nl > 32) ? __l_fail(s, 3) :
  let nf = rlu16(s, 20) in
  (nf == 0 || nf > 64) ? __l_fail(s, 4) :
  __l_p2(w(w(s, 1025, nl), 1026, nf), in_len);

fn parse_sis(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 17), 1040, in_len) in
  in_len < 64 ? __l_fail(s0, 1) :
  (u8(s0, 8) != 25 || u8(s0, 9) != 4 || u8(s0, 10) != 0 || u8(s0, 11) != 16) ? __l_fail(s0, 2) :
  __l_p1(s0, in_len);

// ---------------------------------------------------------------------------
// Test-vector builder (canonical valid legacy .SIS 64-byte header in 128 B)
// ---------------------------------------------------------------------------
fn put_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = wb4(wb4(s0, 0, 10, 0, 0, 16), 8, 25, 4, 0, 16) in
  let s2 = wlu16(wlu16(wlu16(s1, 16, 43981), 18, 2), 20, 4) in
  let s3 = wlu16(wlu16(wlu16(wlu16(s2, 22, 1), 24, 1), 26, 4), 28, 67) in
  let s4 = wlu16(wlu16(wlu16(wlu16(s3, 30, 0), 36, 1), 38, 0), 40, 1) in
  let s5 = wlu16(s4, 42, 5) in
  wlu32(wlu32(wlu32(s5, 48, 64), 52, 80), 56, 96);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive canonical header & field extraction
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_sis(put_ok(s), 128), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1025, 2) in
  let s2  = chk_eq(s1, 2, 1026, 4) in
  let s3  = chk_eq(s2, 3, 1027, 1) in
  let s4  = chk_eq(s3, 4, 1028, 1) in
  let s5  = chk_eq(s4, 5, 1029, 4) in
  let s6  = chk_eq(s5, 6, 1030, 67) in
  let s7  = chk_eq(s6, 7, 1034, 1) in
  let s8  = chk_eq(s7, 8, 1035, 5) in
  let s9  = chk_eq(s8, 9, 1036, 64) in
  let s10 = chk_eq(s9, 10, 1037, 80) in
  chk_eq(s10, 11, 1038, 96);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive boundaries
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: exact 64 B buffer with langs_ptr=64, files_ptr=64, reqs_ptr=0
  let s12 = chk_eq(parse_sis(wlu32(wlu32(put_ok(s), 52, 64), 56, 0), 64), 12, 1024, 0) in
  // 13: num_langs=1 lower bound
  let s13 = chk_eq(parse_sis(wlu16(put_ok(s12), 18, 1), 128), 13, 1024, 0) in
  // 14: num_langs=32 upper bound
  let s14 = chk_eq(parse_sis(wlu16(put_ok(s13), 18, 32), 128), 14, 1024, 0) in
  // 15: num_files=1 lower bound
  let s15 = chk_eq(parse_sis(wlu16(put_ok(s14), 20, 1), 128), 15, 1024, 0) in
  // 16: num_files=64 upper bound
  let s16 = chk_eq(parse_sis(wlu16(put_ok(s15), 20, 64), 128), 16, 1024, 0) in
  // 17: reqs_ptr=0 (no prerequisites)
  let s17 = chk_eq(parse_sis(wlu32(put_ok(s16), 56, 0), 128), 17, 1024, 0) in
  // 18: langs_ptr=128 (exact EOF)
  let s18 = chk_eq(parse_sis(wlu32(put_ok(s17), 48, 128), 128), 18, 1024, 0) in
  // 19: files_ptr=128 (exact EOF)
  let s19 = chk_eq(parse_sis(wlu32(put_ok(s18), 52, 128), 128), 19, 1024, 0) in
  // 20: reqs_ptr=128 (exact EOF)
  let s20 = chk_eq(parse_sis(wlu32(put_ok(s19), 56, 128), 128), 20, 1024, 0) in
  // 21: checksum extraction matches 0xABCD (43981)
  chk_eq(parse_sis(put_ok(s20), 128), 21, 1039, 43981);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative truncation, uid3, num_langs & num_files
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty buffer (0 B)
  let s22 = chk_eq(parse_sis(put_ok(s), 0), 22, 1024, 1) in
  // 23: truncated header (63 B)
  let s23 = chk_eq(parse_sis(put_ok(s22), 63), 23, 1024, 1) in
  // 24: bad uid3 byte 0
  let s24 = chk_eq(parse_sis(wb1(put_ok(s23), 8, 26), 128), 24, 1024, 2) in
  // 25: bad uid3 byte 1
  let s25 = chk_eq(parse_sis(wb1(put_ok(s24), 9, 5), 128), 25, 1024, 2) in
  // 26: bad uid3 byte 2
  let s26 = chk_eq(parse_sis(wb1(put_ok(s25), 10, 1), 128), 26, 1024, 2) in
  // 27: bad uid3 byte 3
  let s27 = chk_eq(parse_sis(wb1(put_ok(s26), 11, 17), 128), 27, 1024, 2) in
  // 28: zero uid3
  let s28 = chk_eq(parse_sis(wb4(put_ok(s27), 8, 0, 0, 0, 0), 128), 28, 1024, 2) in
  // 29: num_langs == 0
  let s29 = chk_eq(parse_sis(wlu16(put_ok(s28), 18, 0), 128), 29, 1024, 3) in
  // 30: num_langs == 33 (> 32)
  let s30 = chk_eq(parse_sis(wlu16(put_ok(s29), 18, 33), 128), 30, 1024, 3) in
  // 31: num_files == 0
  let s31 = chk_eq(parse_sis(wlu16(put_ok(s30), 20, 0), 128), 31, 1024, 4) in
  // 32: num_files == 65 (> 64)
  chk_eq(parse_sis(wlu16(put_ok(s31), 20, 65), 128), 32, 1024, 4);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative pointer overflow & OOB checks
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: langs_ptr bit-31 set
  let s33 = chk_eq(parse_sis(wb4(put_ok(s), 48, 0, 0, 0, 128), 128), 33, 1024, 5) in
  // 34: langs_ptr < 64 (63)
  let s34 = chk_eq(parse_sis(wlu32(put_ok(s33), 48, 63), 128), 34, 1024, 6) in
  // 35: langs_ptr == 0
  let s35 = chk_eq(parse_sis(wlu32(put_ok(s34), 48, 0), 128), 35, 1024, 6) in
  // 36: langs_ptr > in_len (129)
  let s36 = chk_eq(parse_sis(wlu32(put_ok(s35), 48, 129), 128), 36, 1024, 6) in
  // 37: files_ptr bit-31 set
  let s37 = chk_eq(parse_sis(wb4(put_ok(s36), 52, 0, 0, 0, 128), 128), 37, 1024, 7) in
  // 38: files_ptr < 64 (32)
  let s38 = chk_eq(parse_sis(wlu32(put_ok(s37), 52, 32), 128), 38, 1024, 8) in
  // 39: files_ptr > in_len (129)
  let s39 = chk_eq(parse_sis(wlu32(put_ok(s38), 52, 129), 128), 39, 1024, 8) in
  // 40: reqs_ptr bit-31 set
  let s40 = chk_eq(parse_sis(wb4(put_ok(s39), 56, 0, 0, 0, 128), 128), 40, 1024, 9) in
  // 41: reqs_ptr non-zero and < 64 (16)
  let s41 = chk_eq(parse_sis(wlu32(put_ok(s40), 56, 16), 128), 41, 1024, 10) in
  // 42: reqs_ptr > in_len (129)
  let s42 = chk_eq(parse_sis(wlu32(put_ok(s41), 56, 129), 128), 42, 1024, 10) in
  // 43: reqs_ptr=64 exact header boundary accepted
  chk_eq(parse_sis(wlu32(put_ok(s42), 56, 64), 128), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1397314353);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
