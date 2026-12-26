// Standalone Pure-GS Zero-Libc Sun/NeXT Audio (.au/.snd) Header Security Guard Gate
//
// Standards:
//   - Sun/NeXT .au/.snd 24-byte Big-Endian Header:
//     * magic:       ".snd" (0x2E 0x73 0x6E 0x64)
//     * data_offset: BE32 >= 24 && <= buf_len && (data_offset % 4 == 0)
//     * data_size:   BE32 (0xFFFFFFFF unknown rejected in strict mode),
//                    data_offset + data_size == buf_len (no truncation/trailing/overflow)
//     * encoding:    allowlist {1=ulaw8, 2=lin8, 3=lin16, 4=lin24, 5=lin32,
//                               6=flt32, 7=flt64, 27=alaw8}
//     * sample_rate: 8000 <= sample_rate <= 384000
//     * channels:    1 <= channels <= 8
//     * alignment:   data_size % (channels * bytes_per_sample) == 0
//     * annotation:  bytes [24..data_offset) printable ASCII (32..126) + NUL padding only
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
//   s[16006] = magic (779316836 = 0x2E736E64 ".snd")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser state at s[0..15], input bytes at s[64..2111]:
//   s[0] = buf_len
//   s[1] = err (0=OK, 1=SHORT_BUFFER, 2=BAD_MAGIC, 3=BAD_DATA_OFFSET,
//               4=UNKNOWN_DATA_SIZE, 5=BAD_DATA_SIZE, 6=BAD_ENCODING,
//               7=BAD_SAMPLE_RATE, 8=BAD_CHANNELS, 9=BAD_ALIGNMENT,
//               10=BAD_ANNOTATION)
//   s[2] = data_offset
//   s[3] = nul_seen (0/1 during annotation scan)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 256, s);

fn set_err(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn enc_bps(enc:int) -> int =
  enc == 1 ? 1 :
  (enc == 2 ? 1 :
   (enc == 3 ? 2 :
    (enc == 4 ? 3 :
     (enc == 5 ? 4 :
      (enc == 6 ? 4 :
       (enc == 7 ? 8 :
        (enc == 27 ? 1 : 0)))))));

fn be32_safe_bytes(b0:int, b1:int, b2:int, b3:int) -> int =
  b0 >= 128 ? -1 :
  b0 * 16777216 + b1 * 65536 + b2 * 256 + b3;

fn is_ff4(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 == 255 && b1 == 255 && b2 == 255 && b3 == 255) ? 1 : 0;

fn ann_step(s:ints, i:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let doff = ints_get(s, 2, 0) in
  let pos = 24 + i in
  let nul = ints_get(s, 3, 0) in
  let c = ints_get(s, 64 + pos, 0) in
  (err != 0 || pos >= doff) ? s :
  (c == 0 ? ints_set(s, 3, 1) :
   ((nul == 1 || c < 32 || c > 126) ? set_err(s, 10) : s));

fn check_annotation(s:ints, doff:int) -> ints =
  let s1 = ints_set(s, 2, doff) in
  let s2 = ints_set(s1, 3, 0) in
  doff == 24 ? s2 : iterate(ann_step, 128, s2);

fn parse_au_fields(s:ints, buf_len:int, doff:int, dsize:int, dff:int, enc:int, sr:int, ch:int) -> ints =
  let bps = enc_bps(enc) in
  let frame_bytes = ch * bps in
  (doff < 0 || doff < 24 || doff > buf_len || doff % 4 != 0) ? set_err(s, 3) :
  (dff == 1 ? set_err(s, 4) :
   ((dsize < 0 || doff + dsize != buf_len) ? set_err(s, 5) :
    ((enc < 0 || bps == 0) ? set_err(s, 6) :
     ((sr < 8000 || sr > 384000) ? set_err(s, 7) :
      ((ch < 1 || ch > 8) ? set_err(s, 8) :
       (dsize % frame_bytes != 0 ? set_err(s, 9) :
        check_annotation(s, doff)))))));

fn parse_au_body(s:ints, buf_len:int) -> ints =
  let m0 = ints_get(s, 64, 0) in
  let m1 = ints_get(s, 65, 0) in
  let m2 = ints_get(s, 66, 0) in
  let m3 = ints_get(s, 67, 0) in
  let doff = be32_safe_bytes(ints_get(s, 68, 0), ints_get(s, 69, 0), ints_get(s, 70, 0), ints_get(s, 71, 0)) in
  let ds0 = ints_get(s, 72, 0) in
  let ds1 = ints_get(s, 73, 0) in
  let ds2 = ints_get(s, 74, 0) in
  let ds3 = ints_get(s, 75, 0) in
  let dsize = be32_safe_bytes(ds0, ds1, ds2, ds3) in
  let dff = is_ff4(ds0, ds1, ds2, ds3) in
  let enc = be32_safe_bytes(ints_get(s, 76, 0), ints_get(s, 77, 0), ints_get(s, 78, 0), ints_get(s, 79, 0)) in
  let sr = be32_safe_bytes(ints_get(s, 80, 0), ints_get(s, 81, 0), ints_get(s, 82, 0), ints_get(s, 83, 0)) in
  let ch = be32_safe_bytes(ints_get(s, 84, 0), ints_get(s, 85, 0), ints_get(s, 86, 0), ints_get(s, 87, 0)) in
  (m0 == 46 && m1 == 115 && m2 == 110 && m3 == 100) ?
    parse_au_fields(s, buf_len, doff, dsize, dff, enc, sr, ch) :
    set_err(s, 2);

fn parse_au(s:ints, buf_len:int) -> ints =
  let s1 = ints_set(s, 0, buf_len) in
  let s2 = ints_set(s1, 1, 0) in
  (buf_len < 24 || buf_len > 2048) ? set_err(s2, 1) : parse_au_body(s2, buf_len);

// ---- Test buffer builders ----
fn w32be(s:ints, off:int, v:int) -> ints =
  let s1 = bset(s, off, (v / 16777216) & 255) in
  let s2 = bset(s1, off + 1, (v / 65536) & 255) in
  let s3 = bset(s2, off + 2, (v / 256) & 255) in
  bset(s3, off + 3, v & 255);

fn w_au_hdr(s:ints, doff:int, dsize:int, enc:int, sr:int, ch:int) -> ints =
  let s1 = bset(clear_buf(s), 0, 46) in
  let s2 = bset(s1, 1, 115) in
  let s3 = bset(s2, 2, 110) in
  let s4 = bset(s3, 3, 100) in
  let s5 = w32be(s4, 4, doff) in
  let s6 = w32be(s5, 8, dsize) in
  let s7 = w32be(s6, 12, enc) in
  let s8 = w32be(s7, 16, sr) in
  w32be(s8, 20, ch);

fn std_au(s:ints) -> ints =
  // 24 B header + 16 B PCM16 stereo (4 frames), 44100 Hz
  w_au_hdr(s, 24, 16, 3, 44100, 2);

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

fn expect_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, ints_get(s, 1, 0) == want ? 1 : 0);

// Group A: Header framing & encoding allowlist (checks 1..21, idx 0..20)
fn t01(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 1, 8000, 1), 40), 0, 0);   // ulaw8
fn t02(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 2, 16000, 2), 40), 1, 0);  // lin8
fn t03(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 44100, 2), 40), 2, 0);  // lin16
fn t04(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 12, 4, 48000, 2), 36), 3, 0);  // lin24
fn t05(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 5, 96000, 2), 40), 4, 0);  // lin32
fn t06(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 6, 48000, 2), 40), 5, 0);  // flt32
fn t07(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 32, 7, 192000, 2), 56), 6, 0); // flt64
fn t08(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 27, 8000, 1), 40), 7, 0);  // alaw8
fn t09(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 0, 3, 44100, 2), 24), 8, 0);   // empty audio
fn t10(s:ints) -> ints = expect_err(parse_au(clear_buf(s), 0), 9, 1);
fn t11(s:ints) -> ints = expect_err(parse_au(std_au(s), 23), 10, 1);
fn t12(s:ints) -> ints = expect_err(parse_au(clear_buf(s), 2049), 11, 1);
fn t13(s:ints) -> ints = expect_err(parse_au(bset(std_au(s), 0, 65), 40), 12, 2);           // bad magic
fn t14(s:ints) -> ints = expect_err(parse_au(bset(std_au(s), 3, 101), 40), 13, 2);          // ".sne"
fn t15(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 20, 16, 3, 44100, 2), 36), 14, 3); // doff < 24
fn t16(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 26, 16, 3, 44100, 2), 42), 15, 3); // doff % 4 != 0
fn t17(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 48, 16, 3, 44100, 2), 40), 16, 3); // doff > buf_len
fn t18(s:ints) -> ints = expect_err(parse_au(bset(std_au(s), 4, 128), 40), 17, 3);          // doff bit-31
fn t19(s:ints) -> ints =
  // data_size == 0xFFFFFFFF (unknown rejected)
  let s1 = bset(bset(bset(bset(std_au(s), 8, 255), 9, 255), 10, 255), 11, 255) in
  expect_err(parse_au(s1, 40), 18, 4);
fn t20(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 20, 3, 44100, 2), 40), 19, 5); // truncated
fn t21(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 12, 3, 44100, 2), 40), 20, 5); // trailing garbage

// Group B: Sample rate, channels, alignment, annotation & bit-31 guards (checks 22..42, idx 21..41)
fn t22(s:ints) -> ints = expect_err(parse_au(bset(std_au(s), 8, 128), 40), 21, 5);          // dsize bit-31
fn t23(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 0, 44100, 2), 40), 22, 6); // enc 0
fn t24(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 8, 44100, 2), 40), 23, 6); // enc 8
fn t25(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 26, 44100, 2), 40), 24, 6); // enc 26
fn t26(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 28, 44100, 2), 40), 25, 6); // enc 28
fn t27(s:ints) -> ints = expect_err(parse_au(bset(std_au(s), 12, 128), 40), 26, 6);         // enc bit-31
fn t28(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 7999, 2), 40), 27, 7);  // sr < 8000
fn t29(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 384001, 2), 40), 28, 7);// sr > 384000
fn t30(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 384000, 2), 40), 29, 0);// exact max sr
fn t31(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 44100, 0), 40), 30, 8); // ch 0
fn t32(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 44100, 9), 40), 31, 8); // ch 9
fn t33(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 16, 3, 44100, 8), 40), 32, 0); // exact max ch 8
fn t34(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 14, 3, 44100, 2), 38), 33, 9); // 14 % 4 != 0
fn t35(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 10, 4, 48000, 2), 34), 34, 9); // 10 % 6 != 0
fn t36(s:ints) -> ints = expect_err(parse_au(w_au_hdr(s, 24, 24, 7, 48000, 2), 48), 35, 9); // 24 % 16 != 0
fn t37(s:ints) -> ints =
  // Valid annotation "hi\0\0" (doff=28, 16 B data -> total 44)
  let s1 = bset(bset(w_au_hdr(s, 28, 16, 3, 44100, 2), 24, 104), 25, 105) in
  expect_err(parse_au(s1, 44), 36, 0);
fn t38(s:ints) -> ints =
  // Valid 8-byte annotation "gs-audio" (doff=32, 16 B data -> total 48)
  let s1 = w_au_hdr(s, 32, 16, 3, 44100, 2) in
  let s2 = bset(bset(bset(bset(s1, 24, 103), 25, 115), 26, 45), 27, 97) in
  let s3 = bset(bset(bset(bset(s2, 28, 117), 29, 100), 30, 105), 31, 111) in
  expect_err(parse_au(s3, 48), 37, 0);
fn t39(s:ints) -> ints =
  // Invalid annotation: control byte 0x07
  let s1 = bset(w_au_hdr(s, 28, 16, 3, 44100, 2), 24, 7) in
  expect_err(parse_au(s1, 44), 38, 10);
fn t40(s:ints) -> ints =
  // Invalid annotation: non-printable DEL 0x7F
  let s1 = bset(w_au_hdr(s, 28, 16, 3, 44100, 2), 24, 127) in
  expect_err(parse_au(s1, 44), 39, 10);
fn t41(s:ints) -> ints =
  // Invalid annotation: non-NUL after NUL padding ("a\0b\0")
  let s1 = bset(bset(w_au_hdr(s, 28, 16, 3, 44100, 2), 24, 97), 26, 98) in
  expect_err(parse_au(s1, 44), 40, 10);
fn t42(s:ints) -> ints =
  // Valid all-NUL annotation (doff=28, 16 B data -> total 44)
  expect_err(parse_au(w_au_hdr(s, 28, 16, 3, 44100, 2), 44), 41, 0);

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
  ints_set(s3, 16006, 779316836);

fn after_a(s:ints) -> ints =
  let a_ok = ints_get(s, 16001, 0) in
  finalize(run_b(ints_set(s, 16004, a_ok)));

fn main(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 16001, 0), 16003, 0), 16004, 0) in
  after_a(run_a(s1));
