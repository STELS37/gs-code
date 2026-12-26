// Standalone Pure-GS Zero-Libc RFC 4867 AMR / AMR-WB Storage Format Security Guard Gate
//
// Standards:
//   - RFC 4867 §5 (AMR and AMR-WB File Storage Format):
//     * AMR magic:    "#!AMR\n"    (6 bytes: 0x23 0x21 0x41 0x4D 0x52 0x0A)
//     * AMR-WB magic: "#!AMR-WB\n" (9 bytes: 0x23 0x21 0x41 0x4D 0x52 0x2D 0x57 0x42 0x0A)
//     * Frame TOC header byte: [P(1) | FT(4) | Q(1) | P(2)]
//       - Reserved padding bits: (hdr & 0x83) == 0
//       - FT = (hdr / 8) & 0x0F
//       - AMR FT allowlist:    0..8, 15 (9..14 forbidden)
//         packed lengths: 12,13,15,17,19,20,26,31,5,0
//       - AMR-WB FT allowlist: 0..9, 14, 15 (10..13 forbidden)
//         packed lengths: 17,23,32,36,40,46,50,58,60,5,0,0
//     * Requires >= 1 valid frame (empty stream rejected)
//     * Anti-bomb frame count cap <= 64
//     * Exact truncation & trailing garbage rejection
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (21)
//   s[16005] = group_b_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1095586353 = 0x414D5231 "AMR1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..5], input bytes at s[16..4015]:
//   s[0] = buf_len
//   s[1] = codec (0 = unknown, 1 = AMR, 2 = AMR-WB)
//   s[2] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=EMPTY_STREAM,
//               4=BAD_RESERVED_BITS, 5=BAD_FT_MODE, 6=TRUNCATED_FRAME,
//               7=FRAME_COUNT_CAP, 8=BAD_LEN)
//   s[3] = pos
//   s[4] = frames
//   s[5] = done (0/1)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 16 + idx, val & 255);

fn clear_step(s:ints, i:int) -> ints =
  bset(s, i, 0);

fn clear_buf(s:ints) -> ints =
  let s1 = ints_set(s, 0, 0) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  let s5 = ints_set(s4, 4, 0) in
  let s6 = ints_set(s5, 5, 0) in
  iterate(clear_step, 256, s6);

fn amr_frame_len(ft:int) -> int =
  ft == 0 ? 12 :
  (ft == 1 ? 13 :
   (ft == 2 ? 15 :
    (ft == 3 ? 17 :
     (ft == 4 ? 19 :
      (ft == 5 ? 20 :
       (ft == 6 ? 26 :
        (ft == 7 ? 31 :
         (ft == 8 ? 5 :
          (ft == 15 ? 0 : -1)))))))));

fn amrwb_frame_len(ft:int) -> int =
  ft == 0 ? 17 :
  (ft == 1 ? 23 :
   (ft == 2 ? 32 :
    (ft == 3 ? 36 :
     (ft == 4 ? 40 :
      (ft == 5 ? 46 :
       (ft == 6 ? 50 :
        (ft == 7 ? 58 :
         (ft == 8 ? 60 :
          (ft == 9 ? 5 :
           (ft == 14 ? 0 :
            (ft == 15 ? 0 : -1)))))))))));

fn check_amr_prefix_bytes(b0:int, b1:int, b2:int, b3:int, b4:int) -> int =
  (b0 == 35 && b1 == 33 && b2 == 65 && b3 == 77 && b4 == 82) ? 1 : 0;

fn fail_with(s:ints, code:int) -> ints =
  let s1 = ints_set(s, 2, code) in
  ints_set(s1, 5, 1);

fn mark_done(s:ints) -> ints =
  ints_set(s, 5, 1);

fn advance_frame(s:ints, next_pos:int, next_frames:int) -> ints =
  let s1 = ints_set(s, 3, next_pos) in
  ints_set(s1, 4, next_frames);

fn step_one_frame(s:ints, buf_len:int, codec:int, pos:int, frames:int) -> ints =
  let hdr = ints_get(s, 16 + pos, 0) in
  let bad_res = (hdr & 131) != 0 ? 1 : 0 in
  let ft = (hdr / 8) & 15 in
  let flen = codec == 1 ? amr_frame_len(ft) : amrwb_frame_len(ft) in
  let next_pos = pos + 1 + flen in
  let next_frames = frames + 1 in
  bad_res == 1 ? fail_with(s, 4) :
  (flen < 0 ? fail_with(s, 5) :
   (next_pos > buf_len ? fail_with(s, 6) :
    (next_frames > 64 ? fail_with(s, 7) :
     advance_frame(s, next_pos, next_frames))));

fn parse_frame_step(s:ints, i:int) -> ints =
  let done = ints_get(s, 5, 0) in
  let buf_len = ints_get(s, 0, 0) in
  let codec = ints_get(s, 1, 0) in
  let pos = ints_get(s, 3, 0) in
  let frames = ints_get(s, 4, 0) in
  done != 0 ? s :
  (pos == buf_len ? mark_done(s) :
   (pos > buf_len ? fail_with(s, 6) :
    step_one_frame(s, buf_len, codec, pos, frames)));

fn check_empty_after_walk(s:ints) -> ints =
  let err = ints_get(s, 2, 0) in
  let frames = ints_get(s, 4, 0) in
  let done = ints_get(s, 5, 0) in
  err != 0 ? s :
  (done == 0 ? fail_with(s, 7) :
   (frames == 0 ? fail_with(s, 3) : s));

fn run_frame_walk(s:ints, codec:int, start_pos:int) -> ints =
  let s1 = ints_set(s, 1, codec) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, start_pos) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 0) in
  check_empty_after_walk(iterate(parse_frame_step, 66, s5));

fn parse_amr_hdr2(s:ints, buf_len:int, is_nb:int, is_wb:int) -> ints =
  buf_len < 0 || buf_len > 4000 ? fail_with(s, 8) :
  (buf_len < 6 ? fail_with(s, 1) :
   (is_nb == 1 ? run_frame_walk(s, 1, 6) :
    (is_wb == 1 ? run_frame_walk(s, 2, 9) : fail_with(s, 2))));

fn parse_amr_hdr(s:ints, buf_len:int) -> ints =
  let b0 = ints_get(s, 16, 0) in
  let b1 = ints_get(s, 17, 0) in
  let b2 = ints_get(s, 18, 0) in
  let b3 = ints_get(s, 19, 0) in
  let b4 = ints_get(s, 20, 0) in
  let b5 = ints_get(s, 21, 0) in
  let b6 = ints_get(s, 22, 0) in
  let b7 = ints_get(s, 23, 0) in
  let b8 = ints_get(s, 24, 0) in
  let pfx = check_amr_prefix_bytes(b0, b1, b2, b3, b4) in
  let is_nb = (buf_len >= 6 && pfx == 1 && b5 == 10) ? 1 : 0 in
  let is_wb = (buf_len >= 9 && pfx == 1 && b5 == 45 && b6 == 87 && b7 == 66 && b8 == 10) ? 1 : 0 in
  parse_amr_hdr2(s, buf_len, is_nb, is_wb);

fn parse_amr(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(s, 0, buf_len) in
  let s2 = ints_set(s1, 1, 0) in
  let s3 = ints_set(s2, 2, 0) in
  let s4 = ints_set(s3, 3, 0) in
  let s5 = ints_set(s4, 4, 0) in
  let s6 = ints_set(s5, 5, 0) in
  parse_amr_hdr(s6, buf_len);

// Helpers to build test streams
fn write_amr_magic(s:ints) -> ints =
  let s1 = bset(s, 0, 35) in
  let s2 = bset(s1, 1, 33) in
  let s3 = bset(s2, 2, 65) in
  let s4 = bset(s3, 3, 77) in
  let s5 = bset(s4, 4, 82) in
  bset(s5, 5, 10);

fn write_amrwb_magic(s:ints) -> ints =
  let s1 = bset(s, 0, 35) in
  let s2 = bset(s1, 1, 33) in
  let s3 = bset(s2, 2, 65) in
  let s4 = bset(s3, 3, 77) in
  let s5 = bset(s4, 4, 82) in
  let s6 = bset(s5, 5, 45) in
  let s7 = bset(s6, 6, 87) in
  let s8 = bset(s7, 7, 66) in
  bset(s8, 8, 10);

fn make_toc(ft:int, q:int) -> int =
  (ft & 15) * 8 + (q & 1) * 4;

fn put_frame_at(s:ints, off:int, ft:int, q:int) -> ints =
  bset(s, off, make_toc(ft, q));

fn single_amr(s:ints, ft:int, q:int) -> ints =
  let s1 = write_amr_magic(clear_buf(s)) in
  put_frame_at(s1, 6, ft, q);

fn single_amrwb(s:ints, ft:int, q:int) -> ints =
  let s1 = write_amrwb_magic(clear_buf(s)) in
  put_frame_at(s1, 9, ft, q);

fn nodata_fill_step(s:ints, i:int) -> ints =
  bset(s, 6 + i, make_toc(15, 1));

// Check recorder
fn rec_ok(s:ints, idx:int) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let s1 = ints_set(s, 4096 + idx, 1) in
  ints_set(s1, 16001, passed + 1);

fn rec_fail(s:ints, idx:int) -> ints =
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 4096 + idx, 0) in
  ints_set(s1, 16003, ff == 0 ? idx + 1 : ff);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  ok == 1 ? rec_ok(s, idx) : rec_fail(s, idx);

fn expect_pass(s:ints, idx:int, want_codec:int, want_frames:int) -> ints =
  let ok = (ints_get(s, 2, 0) == 0 && ints_get(s, 1, 0) == want_codec && ints_get(s, 4, 0) == want_frames) ? 1 : 0 in
  rec_chk(s, idx, ok);

fn expect_err(s:ints, idx:int, want_err:int) -> ints =
  let ok = (ints_get(s, 2, 0) == want_err) ? 1 : 0 in
  rec_chk(s, idx, ok);

// Group A: Header framing & AMR narrowband (checks 1..21, idx 0..20)
fn t01(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 0, 1), 19), 0, 1, 1);
fn t02(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 1, 0), 20), 1, 1, 1);
fn t03(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 2, 1), 22), 2, 1, 1);
fn t04(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 3, 1), 24), 3, 1, 1);
fn t05(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 4, 1), 26), 4, 1, 1);
fn t06(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 5, 1), 27), 5, 1, 1);
fn t07(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 6, 1), 33), 6, 1, 1);
fn t08(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 7, 1), 38), 7, 1, 1);
fn t09(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 8, 1), 12), 8, 1, 1);
fn t10(s:ints) -> ints = expect_pass(parse_amr(single_amr(s, 15, 1), 7), 9, 1, 1);

fn t11(s:ints) -> ints =
  let s1 = write_amr_magic(clear_buf(s)) in
  let s2 = put_frame_at(s1, 6, 0, 1) in
  let s3 = put_frame_at(s2, 19, 7, 1) in
  let s4 = put_frame_at(s3, 51, 8, 1) in
  let s5 = put_frame_at(s4, 57, 15, 1) in
  expect_pass(parse_amr(s5, 58), 10, 1, 4);

fn t12(s:ints) -> ints = expect_err(parse_amr(clear_buf(s), 0), 11, 1);
fn t13(s:ints) -> ints = expect_err(parse_amr(write_amr_magic(clear_buf(s)), 5), 12, 1);

fn t14(s:ints) -> ints =
  let s1 = bset(single_amr(s, 0, 1), 5, 32) in
  expect_err(parse_amr(s1, 19), 13, 2);

fn t15(s:ints) -> ints =
  let s1 = bset(single_amr(s, 0, 1), 2, 88) in
  expect_err(parse_amr(s1, 19), 14, 2);

fn t16(s:ints) -> ints =
  expect_err(parse_amr(write_amr_magic(clear_buf(s)), 6), 15, 3);

fn t17(s:ints) -> ints =
  let s1 = bset(write_amr_magic(clear_buf(s)), 6, 128 + make_toc(0, 1)) in
  expect_err(parse_amr(s1, 19), 16, 4);

fn t18(s:ints) -> ints =
  let s1 = bset(write_amr_magic(clear_buf(s)), 6, 2 + make_toc(0, 1)) in
  expect_err(parse_amr(s1, 19), 17, 4);

fn t19(s:ints) -> ints =
  let s1 = bset(write_amr_magic(clear_buf(s)), 6, 1 + make_toc(0, 1)) in
  expect_err(parse_amr(s1, 19), 18, 4);

fn t20(s:ints) -> ints = expect_err(parse_amr(single_amr(s, 9, 1), 19), 19, 5);
fn t21(s:ints) -> ints = expect_err(parse_amr(single_amr(s, 14, 1), 19), 20, 5);

// Group B: AMR-WB & framing/truncation/anti-bomb (checks 22..42, idx 21..41)
fn t22(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 0, 1), 27), 21, 2, 1);
fn t23(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 1, 0), 33), 22, 2, 1);
fn t24(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 2, 1), 42), 23, 2, 1);
fn t25(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 3, 1), 46), 24, 2, 1);
fn t26(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 4, 1), 50), 25, 2, 1);
fn t27(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 5, 1), 56), 26, 2, 1);
fn t28(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 6, 1), 60), 27, 2, 1);
fn t29(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 7, 1), 68), 28, 2, 1);
fn t30(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 8, 1), 70), 29, 2, 1);
fn t31(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 9, 1), 15), 30, 2, 1);
fn t32(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 14, 1), 10), 31, 2, 1);
fn t33(s:ints) -> ints = expect_pass(parse_amr(single_amrwb(s, 15, 1), 10), 32, 2, 1);

fn t34(s:ints) -> ints =
  let s1 = write_amrwb_magic(clear_buf(s)) in
  let s2 = put_frame_at(s1, 9, 0, 1) in
  let s3 = put_frame_at(s2, 27, 8, 1) in
  let s4 = put_frame_at(s3, 88, 9, 1) in
  let s5 = put_frame_at(s4, 94, 14, 1) in
  let s6 = put_frame_at(s5, 95, 15, 1) in
  expect_pass(parse_amr(s6, 96), 33, 2, 5);

fn t35(s:ints) -> ints =
  let s1 = bset(single_amrwb(s, 0, 1), 8, 32) in
  expect_err(parse_amr(s1, 27), 34, 2);

fn t36(s:ints) -> ints =
  expect_err(parse_amr(write_amrwb_magic(clear_buf(s)), 9), 35, 3);

fn t37(s:ints) -> ints = expect_err(parse_amr(single_amrwb(s, 10, 1), 27), 36, 5);
fn t38(s:ints) -> ints = expect_err(parse_amr(single_amrwb(s, 13, 1), 27), 37, 5);

fn t39(s:ints) -> ints =
  expect_err(parse_amr(single_amr(s, 7, 1), 37), 38, 6);

fn t40(s:ints) -> ints =
  expect_err(parse_amr(single_amrwb(s, 8, 1), 69), 39, 6);

fn t41(s:ints) -> ints =
  let s1 = iterate(nodata_fill_step, 64, write_amr_magic(clear_buf(s))) in
  expect_pass(parse_amr(s1, 70), 40, 1, 64);

fn t42(s:ints) -> ints =
  let s1 = iterate(nodata_fill_step, 65, write_amr_magic(clear_buf(s))) in
  expect_err(parse_amr(s1, 71), 41, 7);

fn run_a(s:ints) -> ints =
  t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(t22(s)))))))))))))))))))));

fn finalize(s:ints) -> ints =
  let passed = ints_get(s, 16001, 0) in
  let a_ok = ints_get(s, 16004, 0) in
  let s1 = ints_set(s, 16000, passed == 42 ? 1 : 0) in
  let s2 = ints_set(s1, 16002, 42) in
  let s3 = ints_set(s2, 16005, (passed - a_ok) == 21 ? 1 : 0) in
  ints_set(s3, 16006, 1095586353);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
