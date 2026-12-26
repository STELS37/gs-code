// NASA Common Data Format (.CDF) v3 (0xCDF30001 / 0x0000FFFF) CDR & GDR bounds validator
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
//              7: tag "CDF3" (860243011)
//   16..59   : Test result codes (44 entries, 1 = pass, 0 = fail)
//   64..107  : Expected codes (44 entries)
//   128..171 : Actual codes (44 entries)
//   200      : Result err code
//   256..447 : Scratch input buffer (192 bytes)

fn gb(s:ints, off:int) -> int =
  ints_get(s, 256 + off, 0);

fn is_neg32_be(s:ints, off:int) -> int =
  (gb(s, off) >= 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  gb(s, off) * 16777216 + gb(s, off + 1) * 65536 + gb(s, off + 2) * 256 + gb(s, off + 3);

fn is_hi32_zero(s:ints, off:int) -> int =
  (gb(s, off) == 0) && (gb(s, off + 1) == 0) &&
  (gb(s, off + 2) == 0) && (gb(s, off + 3) == 0) ? 1 : 0;

fn be64_ok(s:ints, off:int) -> int =
  (is_hi32_zero(s, off) != 0) && (is_neg32_be(s, off + 4) == 0) ? 1 : 0;

fn be64_lo(s:ints, off:int) -> int =
  be32_pos(s, off + 4);

fn is_cdf_magic(s:ints) -> int =
  (gb(s, 0) == 205) && (gb(s, 1) == 243) && (gb(s, 2) == 0) && (gb(s, 3) == 1) ? 1 : 0;

fn is_uncomp_magic(s:ints) -> int =
  (gb(s, 4) == 0) && (gb(s, 5) == 0) && (gb(s, 6) == 255) && (gb(s, 7) == 255) ? 1 : 0;

fn is_valid_encoding(e:int) -> int =
  ((e == 1) || (e == 2) || (e == 3) || (e == 4) || (e == 5) ||
   (e == 6) || (e == 7) || (e == 9) || (e == 11) || (e == 12) ||
   (e == 13) || (e == 14) || (e == 15) || (e == 16) || (e == 17) ||
   (e == 18) || (e == 19) || (e == 20) || (e == 21)) ? 1 : 0;

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 200, code);

fn validate_gdr(s:ints, gdr_off:int, buf_len:int) -> ints =
  (gdr_off + 12 > buf_len) ? set_err(s, 11) :
  (be64_ok(s, gdr_off) == 0) ? set_err(s, 12) :
  let gsz = be64_lo(s, gdr_off) in
  ((gsz < 84) || (gsz > buf_len - gdr_off)) ? set_err(s, 12) :
  (is_neg32_be(s, gdr_off + 8) != 0) ? set_err(s, 13) :
  (be32_pos(s, gdr_off + 8) != 2) ? set_err(s, 13) :
  set_err(s, 0);

fn validate_cdf(s:ints, buf_len:int) -> ints =
  (buf_len < 8) ? set_err(s, 1) :
  (is_cdf_magic(s) == 0) ? set_err(s, 2) :
  (is_uncomp_magic(s) == 0) ? set_err(s, 3) :
  (buf_len < 48) ? set_err(s, 4) :
  (be64_ok(s, 8) == 0) ? set_err(s, 5) :
  let csz = be64_lo(s, 8) in
  ((csz < 40) || (csz > buf_len - 8)) ? set_err(s, 5) :
  (is_neg32_be(s, 16) != 0) ? set_err(s, 6) :
  (be32_pos(s, 16) != 1) ? set_err(s, 6) :
  (be64_ok(s, 20) == 0) ? set_err(s, 7) :
  let gdr_off = be64_lo(s, 20) in
  ((gdr_off < 8 + csz) || (gdr_off >= buf_len)) ? set_err(s, 7) :
  (is_neg32_be(s, 28) != 0) ? set_err(s, 8) :
  (be32_pos(s, 28) != 3) ? set_err(s, 8) :
  (is_neg32_be(s, 32) != 0) ? set_err(s, 9) :
  (be32_pos(s, 32) > 9) ? set_err(s, 9) :
  (is_neg32_be(s, 36) != 0) ? set_err(s, 10) :
  (is_valid_encoding(be32_pos(s, 36)) == 0) ? set_err(s, 10) :
  validate_gdr(s, gdr_off, buf_len);

fn clr_step(s:ints, i:int, d:int) -> ints =
  ints_set(s, 256 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 192, s, 0);

// Valid 132-byte CDF v3:
//   0..3   : CD F3 00 01
//   4..7   : 00 00 FF FF
//   8..15  : cdr_size = 40
//   16..19 : RecordType = 1 (CDR)
//   20..27 : GDRHead = 48
//   28..31 : Version = 3
//   32..35 : Release = 8
//   36..39 : Encoding = 1 (Network)
//   48..55 : gdr_size = 84
//   56..59 : RecordType = 2 (GDR)
fn build_valid(s:ints) -> ints =
  let a = clear_buf(s) in
  let b = ints_set(a, 256 + 0, 205) in
  let c = ints_set(b, 256 + 1, 243) in
  let d = ints_set(c, 256 + 3, 1) in
  let e = ints_set(d, 256 + 6, 255) in
  let f = ints_set(e, 256 + 7, 255) in
  let g = ints_set(f, 256 + 15, 40) in
  let h = ints_set(g, 256 + 19, 1) in
  let i = ints_set(h, 256 + 27, 48) in
  let j = ints_set(i, 256 + 31, 3) in
  let k = ints_set(j, 256 + 35, 8) in
  let l = ints_set(k, 256 + 39, 1) in
  let m = ints_set(l, 256 + 55, 84) in
  ints_set(m, 256 + 59, 2);

fn rec_res(s:ints, tid:int, exp:int, got:int) -> ints =
  let a = ints_set(s, 16 + tid, (got == exp) ? 1 : 0) in
  let b = ints_set(a, 64 + tid, exp) in
  ints_set(b, 128 + tid, got);

fn check_case(s:ints, tid:int, exp:int, buf_len:int) -> ints =
  let p = validate_cdf(s, buf_len) in
  rec_res(p, tid, exp, ints_get(p, 200, 0));

// Batch 1: tests 0..10 (valid encodings, truncation, bad magic)
fn run_batch1(s:ints) -> ints =
  let t0 = check_case(build_valid(s), 0, 0, 132) in
  let t1 = check_case(build_valid(t0), 1, 0, 160) in
  let t2 = check_case(ints_set(build_valid(t1), 256 + 39, 6), 2, 0, 132) in
  let t3 = check_case(ints_set(build_valid(t2), 256 + 39, 21), 3, 0, 132) in
  let t4 = check_case(ints_set(build_valid(t3), 256 + 35, 0), 4, 0, 132) in
  let t5 = check_case(ints_set(build_valid(t4), 256 + 35, 9), 5, 0, 132) in
  let t6 = check_case(build_valid(t5), 6, 1, 0) in
  let t7 = check_case(build_valid(t6), 7, 1, 4) in
  let t8 = check_case(build_valid(t7), 8, 1, 7) in
  let t9 = check_case(ints_set(build_valid(t8), 256 + 0, 204), 9, 2, 132) in
  check_case(ints_set(build_valid(t9), 256 + 1, 242), 10, 2, 132);

// Batch 2: tests 11..21 (bad magic, compressed magic, truncated CDR, bad cdr_size)
fn run_batch2(s:ints) -> ints =
  let t11 = check_case(ints_set(build_valid(s), 256 + 3, 2), 11, 2, 132) in
  let t12 = check_case(ints_set(build_valid(t11), 256 + 4, 1), 12, 3, 132) in
  let t13 = check_case(ints_set(build_valid(t12), 256 + 6, 12), 13, 3, 132) in
  let t14 = check_case(ints_set(build_valid(t13), 256 + 7, 254), 14, 3, 132) in
  let t15 = check_case(build_valid(t14), 15, 4, 8) in
  let t16 = check_case(build_valid(t15), 16, 4, 47) in
  let t17 = check_case(ints_set(build_valid(t16), 256 + 15, 39), 17, 5, 132) in
  let t18 = check_case(ints_set(build_valid(t17), 256 + 15, 125), 18, 5, 132) in
  let t19 = check_case(ints_set(build_valid(t18), 256 + 8, 1), 19, 5, 132) in
  let t20 = check_case(ints_set(build_valid(t19), 256 + 12, 128), 20, 5, 132) in
  check_case(ints_set(build_valid(t20), 256 + 19, 0), 21, 6, 132);

// Batch 3: tests 22..32 (RecordType, GDRHead, Version, Release, Encoding)
fn run_batch3(s:ints) -> ints =
  let t22 = check_case(ints_set(build_valid(s), 256 + 19, 2), 22, 6, 132) in
  let t23 = check_case(ints_set(build_valid(t22), 256 + 16, 128), 23, 6, 132) in
  let t24 = check_case(ints_set(build_valid(t23), 256 + 27, 47), 24, 7, 132) in
  let t25 = check_case(ints_set(build_valid(t24), 256 + 27, 132), 25, 7, 132) in
  let t26 = check_case(ints_set(build_valid(t25), 256 + 20, 1), 26, 7, 132) in
  let t27 = check_case(ints_set(build_valid(t26), 256 + 24, 128), 27, 7, 132) in
  let t28 = check_case(ints_set(build_valid(t27), 256 + 31, 2), 28, 8, 132) in
  let t29 = check_case(ints_set(build_valid(t28), 256 + 31, 4), 29, 8, 132) in
  let t30 = check_case(ints_set(build_valid(t29), 256 + 28, 128), 30, 8, 132) in
  let t31 = check_case(ints_set(build_valid(t30), 256 + 35, 10), 31, 9, 132) in
  check_case(ints_set(build_valid(t31), 256 + 32, 128), 32, 9, 132);

// Batch 4: tests 33..43 (Encoding rejections + GDR validation)
fn run_batch4(s:ints) -> ints =
  let t33 = check_case(ints_set(build_valid(s), 256 + 39, 0), 33, 10, 132) in
  let t34 = check_case(ints_set(build_valid(t33), 256 + 39, 8), 34, 10, 132) in
  let t35 = check_case(ints_set(build_valid(t34), 256 + 39, 10), 35, 10, 132) in
  let t36 = check_case(ints_set(build_valid(t35), 256 + 39, 22), 36, 10, 132) in
  let t37 = check_case(ints_set(build_valid(t36), 256 + 36, 128), 37, 10, 132) in
  let t38 = check_case(ints_set(build_valid(t37), 256 + 27, 121), 38, 11, 132) in
  let t39 = check_case(ints_set(build_valid(t38), 256 + 55, 83), 39, 12, 132) in
  let t40 = check_case(ints_set(build_valid(t39), 256 + 55, 85), 40, 12, 132) in
  let t41 = check_case(ints_set(build_valid(t40), 256 + 48, 1), 41, 12, 132) in
  let t42 = check_case(ints_set(build_valid(t41), 256 + 52, 128), 42, 12, 132) in
  check_case(ints_set(build_valid(t42), 256 + 59, 1), 43, 13, 132);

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
  ints_set(f, 7, 860243011);

fn main(s:ints) -> ints =
  finalize(run_batch4(run_batch3(run_batch2(run_batch1(s)))));
