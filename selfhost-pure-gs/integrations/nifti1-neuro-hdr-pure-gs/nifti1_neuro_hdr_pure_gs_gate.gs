// NIfTI-1 (.nii/.hdr) 348-Byte Neuroimaging Header Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input NIfTI-1 header bytes (348 B minimum)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=endian(0=LE,1=BE), 1026=dim0, 1027=bad_dim_cnt,
//     1028=datatype, 1029=bitpix, 1030=expected_bitpix,
//     1031=qform_code, 1032=sform_code, 1033=magic_kind(1=n+1,2=ni1),
//     1034=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x4E494931)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = truncated header (< 348 B)
//   2 = invalid sizeof_hdr (neither LE 348 nor BE 348)
//   3 = invalid dim[0] (expected 1..7)
//   4 = invalid active dim[k] (expected 1..32768)
//   5 = unsupported datatype
//   6 = mismatched bitpix for datatype
//   7 = invalid qform_code (expected 0..4)
//   8 = invalid sform_code (expected 0..4)
//   9 = invalid magic (expected "n+1\0" or "ni1\0")

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rle16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rbe16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);
fn ru16(s:ints, o:int, be:int) -> int = be == 1 ? rbe16(s, o) : rle16(s, o);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Check active dimensions dim[1..dim0] in 1..32768
fn dim_step(s:ints, i:int, dim0:int) -> ints =
  let k = i + 1 in
  let be = r(s, 1025) in
  let v = ru16(s, 40 + k * 2, be) in
  (k <= dim0 && (v < 1 || v > 32768)) ? w(s, 1027, r(s, 1027) + 1) : s;

// Expected bitpix for NIfTI-1 supported datatype (0 if unsupported)
fn exp_bitpix(dt:int) -> int =
  (dt == 2 || dt == 256) ? 8 :
  ((dt == 4 || dt == 512) ? 16 :
  ((dt == 8 || dt == 16 || dt == 768) ? 32 :
  ((dt == 64 || dt == 1024 || dt == 1280) ? 64 : 0)));

// Safe byte match for NIfTI-1 sizeof_hdr == 348 (0x0000015C LE / 0x5C010000 swapped)
fn is_le348(s:ints) -> int =
  (u8(s, 0) == 92 && u8(s, 1) == 1 && u8(s, 2) == 0 && u8(s, 3) == 0) ? 1 : 0;

fn is_be348(s:ints) -> int =
  (u8(s, 0) == 0 && u8(s, 1) == 0 && u8(s, 2) == 1 && u8(s, 3) == 92) ? 1 : 0;

// Magic at 0x158..0x15B (344..347): "n+1\0" -> 1, "ni1\0" -> 2, else 0
fn check_magic(s:ints) -> int =
  (u8(s, 344) == 110 && u8(s, 345) == 43 && u8(s, 346) == 49 && u8(s, 347) == 0) ? 1 :
  ((u8(s, 344) == 110 && u8(s, 345) == 105 && u8(s, 346) == 49 && u8(s, 347) == 0) ? 2 : 0);

// ---------------------------------------------------------------------------
// NIfTI-1 Header Validator
// ---------------------------------------------------------------------------
fn fail_at(s:ints, code:int) -> ints = w(s, 1024, code);

fn check_nifti_fields(s:ints, be:int) -> ints =
  let dim0 = ru16(s, 40, be) in
  let dt = ru16(s, 70, be) in
  let bp = ru16(s, 72, be) in
  let ebp = exp_bitpix(dt) in
  let qf = ru16(s, 252, be) in
  let sf = ru16(s, 254, be) in
  let mk = check_magic(s) in
  let s1 = w(w(w(w(s, 1025, be), 1026, dim0), 1028, dt), 1029, bp) in
  let s2 = w(w(w(w(s1, 1030, ebp), 1031, qf), 1032, sf), 1033, mk) in
  let s3 = iterate(dim_step, 7, s2, dim0) in
  (dim0 < 1 || dim0 > 7) ? fail_at(s3, 3) :
  (r(s3, 1027) != 0 ? fail_at(s3, 4) :
  (ebp == 0 ? fail_at(s3, 5) :
  (bp != ebp ? fail_at(s3, 6) :
  (qf > 4 ? fail_at(s3, 7) :
  (sf > 4 ? fail_at(s3, 8) :
  (mk == 0 ? fail_at(s3, 9) : s3))))));

fn parse_nifti(s:ints, n:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1034, n) in
  n < 348 ? fail_at(s0, 1) :
  (is_le348(s0) == 1 ? check_nifti_fields(s0, 0) :
  (is_be348(s0) == 1 ? check_nifti_fields(s0, 1) : fail_at(s0, 2)));

// ---------------------------------------------------------------------------
// Test buffer builders
// ---------------------------------------------------------------------------
fn wle16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);

fn wbe16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);

fn put_magic_nplus1(s:ints) -> ints =
  w(w(w(w(s, 344, 110), 345, 43), 346, 49), 347, 0);

fn put_magic_ni1(s:ints) -> ints =
  w(w(w(w(s, 344, 110), 345, 105), 346, 49), 347, 0);

// Valid LE NIfTI-1 3D FLOAT32 (dt=16, bp=32) header with "n+1\0"
fn put_valid_le(s:ints) -> ints =
  let s0 = zero_range(s, 0, 360) in
  let s1 = w(w(w(w(s0, 0, 92), 1, 1), 2, 0), 3, 0) in
  let s2 = wle16(wle16(wle16(wle16(s1, 40, 3), 42, 64), 44, 64), 46, 32) in
  let s3 = wle16(wle16(s2, 70, 16), 72, 32) in
  let s4 = wle16(wle16(s3, 252, 1), 254, 2) in
  put_magic_nplus1(s4);

// Valid BE NIfTI-1 4D INT16 (dt=4, bp=16) header with "ni1\0"
fn put_valid_be(s:ints) -> ints =
  let s0 = zero_range(s, 0, 360) in
  let s1 = w(w(w(w(s0, 0, 0), 1, 0), 2, 1), 3, 92) in
  let s2 = wbe16(wbe16(wbe16(wbe16(wbe16(s1, 40, 4), 42, 128), 44, 128), 46, 64), 48, 100) in
  let s3 = wbe16(wbe16(s2, 70, 4), 72, 16) in
  let s4 = wbe16(wbe16(s3, 252, 0), 254, 4) in
  put_magic_ni1(s4);

fn set_flag(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + idx, ok);
fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  set_flag(s, idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-test vectors split into flat functions
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  let s0 = chk_eq(parse_nifti(put_valid_le(s), 348), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 0) in
  let s2 = chk_eq(s1, 2, 1026, 3) in
  let s3 = chk_eq(s2, 3, 1028, 16) in
  let s4 = chk_eq(s3, 4, 1029, 32) in
  let s5 = chk_eq(s4, 5, 1031, 1) in
  let s6 = chk_eq(s5, 6, 1032, 2) in
  let s7 = chk_eq(s6, 7, 1033, 1) in
  let s8 = chk_eq(parse_nifti(put_valid_be(s7), 348), 8, 1024, 0) in
  let s9 = chk_eq(s8, 9, 1025, 1) in
  chk_eq(s9, 10, 1033, 2);

fn run_h1(s:ints) -> ints =
  let s11 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s), 70, 2), 72, 8), 348), 11, 1024, 0) in
  let s12 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s11), 70, 4), 72, 16), 348), 12, 1024, 0) in
  let s13 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s12), 70, 8), 72, 32), 348), 13, 1024, 0) in
  let s14 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s13), 70, 16), 72, 32), 348), 14, 1024, 0) in
  let s15 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s14), 70, 64), 72, 64), 348), 15, 1024, 0) in
  let s16 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s15), 70, 256), 72, 8), 348), 16, 1024, 0) in
  let s17 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s16), 70, 512), 72, 16), 348), 17, 1024, 0) in
  let s18 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s17), 70, 768), 72, 32), 348), 18, 1024, 0) in
  let s19 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s18), 70, 1024), 72, 64), 348), 19, 1024, 0) in
  chk_eq(parse_nifti(wle16(wle16(put_valid_le(s19), 70, 1280), 72, 64), 348), 20, 1024, 0);

fn put_dim7_valid(s:ints) -> ints =
  let s0 = put_valid_le(s) in
  let s1 = wle16(wle16(wle16(wle16(s0, 40, 7), 42, 1), 44, 32768), 46, 2) in
  wle16(wle16(wle16(wle16(s1, 48, 3), 50, 4), 52, 5), 54, 6);

fn run_g0(s:ints) -> ints =
  let s21 = chk_eq(parse_nifti(put_dim7_valid(s), 348), 21, 1024, 0) in
  let s22 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s21), 40, 1), 44, 0), 348), 22, 1024, 0) in
  let s23 = chk_eq(parse_nifti(put_valid_le(s22), 352), 23, 1024, 0) in
  let s24 = chk_eq(parse_nifti(put_valid_le(s23), 0), 24, 1024, 1) in
  let s25 = chk_eq(parse_nifti(put_valid_le(s24), 347), 25, 1024, 1) in
  let s26 = chk_eq(parse_nifti(w(put_valid_le(s25), 0, 91), 348), 26, 1024, 2) in
  let s27 = chk_eq(parse_nifti(w(put_valid_le(s26), 0, 93), 348), 27, 1024, 2) in
  let s28 = chk_eq(parse_nifti(w(w(put_valid_le(s27), 0, 0), 1, 0), 348), 28, 1024, 2) in
  let s29 = chk_eq(parse_nifti(wle16(put_valid_le(s28), 40, 0), 348), 29, 1024, 3) in
  let s30 = chk_eq(parse_nifti(wle16(put_valid_le(s29), 40, 8), 348), 30, 1024, 3) in
  chk_eq(parse_nifti(wle16(put_valid_le(s30), 40, 65535), 348), 31, 1024, 3);

fn run_g1(s:ints) -> ints =
  let s32 = chk_eq(parse_nifti(wle16(put_valid_le(s), 42, 0), 348), 32, 1024, 4) in
  let s33 = chk_eq(parse_nifti(wle16(put_valid_le(s32), 46, 32769), 348), 33, 1024, 4) in
  let s34 = chk_eq(parse_nifti(wbe16(put_valid_be(s33), 48, 0), 348), 34, 1024, 4) in
  let s35 = chk_eq(parse_nifti(wle16(put_valid_le(s34), 70, 0), 348), 35, 1024, 5) in
  let s36 = chk_eq(parse_nifti(wle16(put_valid_le(s35), 70, 32), 348), 36, 1024, 5) in
  let s37 = chk_eq(parse_nifti(wle16(put_valid_le(s36), 70, 128), 348), 37, 1024, 5) in
  let s38 = chk_eq(parse_nifti(wle16(put_valid_le(s37), 72, 16), 348), 38, 1024, 6) in
  let s39 = chk_eq(parse_nifti(wle16(wle16(put_valid_le(s38), 70, 2), 72, 16), 348), 39, 1024, 6) in
  let s40 = chk_eq(parse_nifti(wle16(put_valid_le(s39), 252, 5), 348), 40, 1024, 7) in
  let s41 = chk_eq(parse_nifti(wle16(put_valid_le(s40), 254, 5), 348), 41, 1024, 8) in
  let s42 = chk_eq(parse_nifti(w(put_valid_le(s41), 346, 50), 348), 42, 1024, 9) in
  chk_eq(parse_nifti(w(put_valid_le(s42), 347, 88), 348), 43, 1024, 9);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1313425713);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
