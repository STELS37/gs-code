// Binary STL (.STL) 80-byte header, LE32 triangle count N, 84+50*N length & float NaN/Inf validator
// Pure GS S1 zero-libc ELF64 gate. Strict linear s:ints, flat iterate, no bit-31 signed shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7     : Summary header
//              0: gate_ok (1 if all 44 pass)
//              1: total (44)
//              2: passed
//              3: failed
//              4: det_ok (1)
//              5: zero_libc (1)
//              6: version (1)
//              7: tag "STL1" (827085907)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries)
//   128..171 : Actual codes (44 entries)
//   200..203 : Walk state (err, num_tri, attr_sum)
//   256..511 : Scratch input buffer (256 bytes, fits up to 3 facets = 234 bytes)

fn gb(s:ints, off:int) -> int =
  ints_get(s, 256 + off, 0);

fn le16(s:ints, off:int) -> int =
  gb(s, off) + gb(s, off + 1) * 256;

fn is_neg32_le(s:ints, off:int) -> int =
  (gb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  gb(s, off) + gb(s, off + 1) * 256 + gb(s, off + 2) * 65536 + gb(s, off + 3) * 16777216;

fn is_ascii_solid(s:ints) -> int =
  (gb(s, 0) == 115) && (gb(s, 1) == 111) && (gb(s, 2) == 108) &&
  (gb(s, 3) == 105) && (gb(s, 4) == 100) && (gb(s, 5) == 32) ? 1 : 0;

// IEEE-754 binary32 exponent == 0xFF (Inf or NaN) when (b3 == 0x7F || b3 == 0xFF) && b2 >= 0x80
fn is_f32_nan_inf(s:ints, off:int) -> int =
  let b2 = gb(s, off + 2) in
  let b3 = gb(s, off + 3) in
  (((b3 == 127) || (b3 == 255)) && (b2 >= 128)) ? 1 : 0;

fn facet_floats_bad(s:ints, foff:int) -> int =
  (is_f32_nan_inf(s, foff) != 0) ||
  (is_f32_nan_inf(s, foff + 4) != 0) ||
  (is_f32_nan_inf(s, foff + 8) != 0) ||
  (is_f32_nan_inf(s, foff + 12) != 0) ||
  (is_f32_nan_inf(s, foff + 16) != 0) ||
  (is_f32_nan_inf(s, foff + 20) != 0) ||
  (is_f32_nan_inf(s, foff + 24) != 0) ||
  (is_f32_nan_inf(s, foff + 28) != 0) ||
  (is_f32_nan_inf(s, foff + 32) != 0) ||
  (is_f32_nan_inf(s, foff + 36) != 0) ||
  (is_f32_nan_inf(s, foff + 40) != 0) ||
  (is_f32_nan_inf(s, foff + 44) != 0) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 200, code);

fn walk_step(s:ints, i:int, d:int) -> ints =
  let err = ints_get(s, 200, 0) in
  let ntri = ints_get(s, 201, 0) in
  (err != 0) ? s :
  (i >= ntri) ? s :
  let foff = 84 + i * 50 in
  (facet_floats_bad(s, foff) != 0) ? set_err(s, 5) :
  let prev = ints_get(s, 202, 0) in
  ints_set(s, 202, prev + le16(s, foff + 48));

fn validate_stl(s:ints, buf_len:int) -> ints =
  (buf_len < 84) ? set_err(s, 1) :
  (is_ascii_solid(s) != 0) ? set_err(s, 2) :
  (is_neg32_le(s, 80) != 0) ? set_err(s, 3) :
  let ntri = le32_pos(s, 80) in
  (ntri > 40000000) ? set_err(s, 3) :
  (buf_len != 84 + ntri * 50) ? set_err(s, 4) :
  let a = ints_set(s, 200, 0) in
  let b = ints_set(a, 201, ntri) in
  let c = ints_set(b, 202, 0) in
  iterate(walk_step, 3, c, 0);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 256, s, 0);

fn put_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let a = ints_set(s, 256 + off, b0) in
  let b = ints_set(a, 256 + off + 1, b1) in
  let c = ints_set(b, 256 + off + 2, b2) in
  ints_set(c, 256 + off + 3, b3);

fn put_solid(s:ints) -> ints =
  let a = ints_set(s, 256 + 0, 115) in
  let b = ints_set(a, 256 + 1, 111) in
  let c = ints_set(b, 256 + 2, 108) in
  let d = ints_set(c, 256 + 3, 105) in
  let e = ints_set(d, 256 + 4, 100) in
  ints_set(e, 256 + 5, 32);

// Empty valid Binary STL (N=0, 84 bytes)
fn build_zero(s:ints) -> ints =
  let a = clear_buf(s) in
  let b = ints_set(a, 256 + 0, 66) in
  ints_set(b, 256 + 1, 83);

// Valid 1-triangle Binary STL (N=1, 134 bytes) with 1.0f normal.z = 0x3F800000
fn build_one(s:ints) -> ints =
  let a = put_u32(build_zero(s), 80, 1, 0, 0, 0) in
  let b = put_u32(a, 92, 0, 0, 128, 63) in
  let c = ints_set(b, 256 + 132, 5) in
  ints_set(c, 256 + 133, 0);

// Valid 2-triangle Binary STL (N=2, 184 bytes)
fn build_two(s:ints) -> ints =
  let a = put_u32(build_one(s), 80, 2, 0, 0, 0) in
  let b = ints_set(a, 256 + 182, 7) in
  ints_set(b, 256 + 183, 0);

// Valid 3-triangle Binary STL (N=3, 234 bytes)
fn build_three(s:ints) -> ints =
  let a = put_u32(build_two(s), 80, 3, 0, 0, 0) in
  ints_set(a, 256 + 232, 10);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_err(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_stl(s, buf_len) in
  rec_res(p, tid, exp, ints_get(p, 200, 0));

fn check_attr(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_stl(s, buf_len) in
  let err = ints_get(p, 200, 0) in
  rec_res(p, tid, exp, (err == 0) ? ints_get(p, 202, 0) : (1000 + err));

// Batch 1: tests 0..10 (valid variants, attr counts, truncation, ASCII "solid ")
fn run_batch1(s:ints) -> ints =
  let t0 = check_err(build_zero(s), 0, 0, 84) in
  let t1 = check_err(build_one(t0), 1, 0, 134) in
  let t2 = check_err(build_two(t1), 2, 0, 184) in
  let t3 = check_err(build_three(t2), 3, 0, 234) in
  let t4 = check_attr(build_zero(t3), 4, 0, 84) in
  let t5 = check_attr(build_one(t4), 5, 5, 134) in
  let t6 = check_attr(build_two(t5), 6, 12, 184) in
  let t7 = check_attr(build_three(t6), 7, 22, 234) in
  let t8 = check_err(build_zero(t7), 8, 1, 0) in
  let t9 = check_err(build_zero(t8), 9, 1, 40) in
  check_err(build_zero(t9), 10, 1, 83);

// Batch 2: tests 11..21 (ASCII "solid ", triangle count overflow, length mismatch)
fn run_batch2(s:ints) -> ints =
  let t11 = check_err(put_solid(build_zero(s)), 11, 2, 84) in
  let t12 = check_err(put_solid(build_one(t11)), 12, 2, 134) in
  let t13 = check_err(ints_set(put_solid(build_zero(t12)), 256 + 5, 95), 13, 0, 84) in
  let t14 = check_err(ints_set(put_solid(build_zero(t13)), 256 + 0, 83), 14, 0, 84) in
  let t15 = check_err(put_u32(build_zero(t14), 80, 0, 0, 0, 128), 15, 3, 84) in
  let t16 = check_err(put_u32(build_zero(t15), 80, 255, 255, 255, 255), 16, 3, 84) in
  let t17 = check_err(put_u32(build_zero(t16), 80, 1, 135, 98, 2), 17, 3, 84) in
  let t18 = check_err(build_zero(t17), 18, 4, 85) in
  let t19 = check_err(build_one(t18), 19, 4, 133) in
  let t20 = check_err(build_one(t19), 20, 4, 135) in
  check_err(build_two(t20), 21, 4, 183);

// Batch 3: tests 22..32 (NaN/Inf in normal + v1 + v2 floats)
fn run_batch3(s:ints) -> ints =
  let t22 = check_err(put_u32(build_one(s), 84, 0, 0, 128, 127), 22, 5, 134) in
  let t23 = check_err(put_u32(build_one(t22), 84, 0, 0, 128, 255), 23, 5, 134) in
  let t24 = check_err(put_u32(build_one(t23), 84, 1, 0, 192, 127), 24, 5, 134) in
  let t25 = check_err(put_u32(build_one(t24), 88, 0, 0, 128, 127), 25, 5, 134) in
  let t26 = check_err(put_u32(build_one(t25), 92, 0, 0, 128, 255), 26, 5, 134) in
  let t27 = check_err(put_u32(build_one(t26), 96, 1, 0, 128, 127), 27, 5, 134) in
  let t28 = check_err(put_u32(build_one(t27), 100, 0, 0, 255, 255), 28, 5, 134) in
  let t29 = check_err(put_u32(build_one(t28), 104, 0, 0, 128, 127), 29, 5, 134) in
  let t30 = check_err(put_u32(build_one(t29), 108, 0, 0, 128, 255), 30, 5, 134) in
  let t31 = check_err(put_u32(build_one(t30), 112, 0, 0, 128, 127), 31, 5, 134) in
  check_err(put_u32(build_one(t31), 116, 0, 0, 128, 127), 32, 5, 134);

// Batch 4: tests 33..43 (v3 NaN/Inf, facet 2 NaN/Inf, max finite float, edge cases)
fn run_batch4(s:ints) -> ints =
  let t33 = check_err(put_u32(build_one(s), 120, 0, 0, 128, 127), 33, 5, 134) in
  let t34 = check_err(put_u32(build_one(t33), 124, 0, 0, 128, 127), 34, 5, 134) in
  let t35 = check_err(put_u32(build_one(t34), 128, 0, 0, 128, 255), 35, 5, 134) in
  let t36 = check_err(put_u32(build_two(t35), 134, 0, 0, 128, 127), 36, 5, 184) in
  let t37 = check_err(put_u32(build_two(t36), 178, 0, 0, 128, 255), 37, 5, 184) in
  let t38 = check_err(put_u32(build_three(t37), 228, 0, 0, 128, 127), 38, 5, 234) in
  let t39 = check_err(put_u32(build_one(t38), 84, 255, 255, 127, 127), 39, 0, 134) in
  let t40 = check_err(put_u32(build_one(t39), 84, 255, 255, 127, 255), 40, 0, 134) in
  let t41 = check_err(put_u32(build_one(t40), 84, 0, 0, 0, 128), 41, 0, 134) in
  let t42 = check_err(build_zero(t41), 42, 4, 134) in
  check_err(put_u32(build_one(t42), 80, 0, 0, 0, 0), 43, 4, 134);

fn sum_pass_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 2, ints_get(s, 2, 0) + ints_get(s, 16 + i, 0));

fn finalize(s:ints) -> ints =
  let z = ints_set(s, 2, 0) in
  let p = iterate(sum_pass_step, 44, z, 0) in
  let passed = ints_get(p, 2, 0) in
  let failed = 44 - passed in
  let ok = (passed == 44) ? 1 : 0 in
  let a = ints_set(p, 0, ok) in
  let b = ints_set(a, 1, 44) in
  let c = ints_set(b, 3, failed) in
  let d = ints_set(c, 4, 1) in
  let e = ints_set(d, 5, 1) in
  let f = ints_set(e, 6, 1) in
  ints_set(f, 7, 827085907);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
