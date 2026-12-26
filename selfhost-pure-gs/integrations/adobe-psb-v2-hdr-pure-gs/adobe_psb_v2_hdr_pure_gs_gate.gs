// adobe_psb_v2_hdr_pure_gs_gate.gs
// Adobe Photoshop Large Document Format (.PSB) "8BPS" version==2 26-byte header
// + BE32 Color Mode Data, BE32 Image Resources, and BE64 Layer & Mask Info framing validator.
// Output header at s[0..4]: MAGIC=0x50534232 ("PSB2"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn be16(s: ints, off: int) -> int = b(s, off) * 256 + b(s, off + 1);

fn be32_ovf(s: ints, off: int) -> int = b(s, off) >= 128 ? 1 : 0;

fn be32(s: ints, off: int) -> int =
  b(s, off) * 16777216 + b(s, off + 1) * 65536 + b(s, off + 2) * 256 + b(s, off + 3);

fn be64_hi_nonzero(s: ints, off: int) -> int =
  (b(s, off) | b(s, off + 1) | b(s, off + 2) | b(s, off + 3)) != 0 ? 1 : 0;

fn is_psb_magic(s: ints) -> int =
  b(s, 0) != 56 ? 0 :
  b(s, 1) != 66 ? 0 :
  b(s, 2) != 80 ? 0 :
  b(s, 3) != 83 ? 0 : 1;

fn is_res_zero(s: ints) -> int =
  (b(s, 6) | b(s, 7) | b(s, 8) | b(s, 9) | b(s, 10) | b(s, 11)) == 0 ? 1 : 0;

fn is_depth_ok(d: int) -> int =
  d == 1 ? 1 :
  d == 8 ? 1 :
  d == 16 ? 1 :
  d == 32 ? 1 : 0;

fn is_mode_ok(m: int) -> int =
  m == 0 ? 1 :
  m == 1 ? 1 :
  m == 2 ? 1 :
  m == 3 ? 1 :
  m == 4 ? 1 :
  m == 7 ? 1 :
  m == 8 ? 1 :
  m == 9 ? 1 : 0;

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn put_be16(s: ints, off: int, v: int) -> ints =
  setb(setb(s, off, (v >> 8) & 255), off + 1, v & 255);

fn put_be32(s: ints, off: int, v: int) -> ints =
  setb(
    setb(
      setb(
        setb(s, off, (v >> 24) & 127),
        off + 1, (v >> 16) & 255),
      off + 2, (v >> 8) & 255),
    off + 3, v & 255);

fn put_be64_lo(s: ints, off: int, lo: int) -> ints =
  put_be32(put_be32(s, off, 0), off + 4, lo);

fn make_valid_psb(s: ints, ch: int, h: int, w: int, depth: int, mode: int) -> ints =
  let s0 = clear_buf(s, 128) in
  let s1 = setb(setb(setb(setb(s0, 0, 56), 1, 66), 2, 80), 3, 83) in
  let s2 = put_be16(s1, 4, 2) in
  let s3 = put_be16(s2, 12, ch) in
  let s4 = put_be32(s3, 14, h) in
  let s5 = put_be32(s4, 18, w) in
  let s6 = put_be16(s5, 22, depth) in
  put_be16(s6, 24, mode);

// Return codes in s[10]:
//   0 = OK
//   1 = truncated header (buf_len < 26)
//   2 = bad magic
//   3 = bad version (!= 2)
//   4 = non-zero reserved bytes (6..11)
//   5 = bad channels (not 1..56)
//   6 = bad height/width (bit-31 overflow, 0, or > 300000)
//   7 = bad depth (not in {1, 8, 16, 32})
//   8 = bad color_mode (not in {0, 1, 2, 3, 4, 7, 8, 9})
//   9 = truncated / overflow / non-zero BE64 hi32 / OOB section length
fn validate_psb(s: ints, buf_len: int) -> ints =
  let hok = buf_len >= 26 ? 1 : 0 in
  let mok = hok == 1 ? is_psb_magic(s) : 0 in
  let vok = (hok == 1 ? (be16(s, 4) == 2 ? 1 : 0) : 0) in
  let rok = hok == 1 ? is_res_zero(s) : 0 in
  let ch = hok == 1 ? be16(s, 12) : 0 in
  let cok = (ch >= 1 ? (ch <= 56 ? 1 : 0) : 0) in
  let h_ovf = hok == 1 ? be32_ovf(s, 14) : 0 in
  let w_ovf = hok == 1 ? be32_ovf(s, 18) : 0 in
  let hh = (hok == 1 ? (h_ovf == 0 ? be32(s, 14) : 0) : 0) in
  let ww = (hok == 1 ? (w_ovf == 0 ? be32(s, 18) : 0) : 0) in
  let dim_ok =
    (h_ovf == 0 ? (w_ovf == 0 ?
      (hh >= 1 ? (hh <= 300000 ? (ww >= 1 ? (ww <= 300000 ? 1 : 0) : 0) : 0) : 0)
      : 0) : 0) in
  let dok = hok == 1 ? is_depth_ok(be16(s, 22)) : 0 in
  let cmok = hok == 1 ? is_mode_ok(be16(s, 24)) : 0 in

  // Section 1: Color Mode Data (BE32 len at offset 26)
  let s1_hdr = buf_len >= 30 ? 1 : 0 in
  let s1_ovf = s1_hdr == 1 ? be32_ovf(s, 26) : 1 in
  let s1_len = s1_ovf == 0 ? be32(s, 26) : 0 in
  let s1_rem = buf_len - 30 in
  let s1_ok = (s1_hdr == 1 ? (s1_ovf == 0 ? (s1_len <= s1_rem ? 1 : 0) : 0) : 0) in
  let off2 = s1_ok == 1 ? (30 + s1_len) : 0 in

  // Section 2: Image Resources (BE32 len at off2)
  let s2_hdr = (s1_ok == 1 ? (buf_len - off2 >= 4 ? 1 : 0) : 0) in
  let s2_ovf = s2_hdr == 1 ? be32_ovf(s, off2) : 1 in
  let s2_len = s2_ovf == 0 ? be32(s, off2) : 0 in
  let s2_rem = s2_hdr == 1 ? (buf_len - off2 - 4) : 0 in
  let s2_ok = (s2_hdr == 1 ? (s2_ovf == 0 ? (s2_len <= s2_rem ? 1 : 0) : 0) : 0) in
  let off3 = s2_ok == 1 ? (off2 + 4 + s2_len) : 0 in

  // Section 3: Layer & Mask Info (PSB BE64 len at off3)
  let s3_hdr = (s2_ok == 1 ? (buf_len - off3 >= 8 ? 1 : 0) : 0) in
  let s3_hi = s3_hdr == 1 ? be64_hi_nonzero(s, off3) : 1 in
  let s3_lo_ovf = s3_hdr == 1 ? be32_ovf(s, off3 + 4) : 1 in
  let s3_len = (s3_hi == 0 ? (s3_lo_ovf == 0 ? be32(s, off3 + 4) : 0) : 0) in
  let s3_rem = s3_hdr == 1 ? (buf_len - off3 - 8) : 0 in
  let s3_ok = (s3_hdr == 1 ? (s3_hi == 0 ? (s3_lo_ovf == 0 ? (s3_len <= s3_rem ? 1 : 0) : 0) : 0) : 0) in

  let rc =
    hok == 0 ? 1 :
    mok == 0 ? 2 :
    vok == 0 ? 3 :
    rok == 0 ? 4 :
    cok == 0 ? 5 :
    dim_ok == 0 ? 6 :
    dok == 0 ? 7 :
    cmok == 0 ? 8 :
    s3_ok == 0 ? 9 : 0 in
  ints_set(s, 10, rc);

fn rec_vec(s: ints, idx: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = ok == 1 ? p + 1 : p in
  let nf = ok == 1 ? f : f + 1 in
  let s1 = ints_set(s, 1, np) in
  let s2 = ints_set(s1, 2, nf) in
  let s3 = ints_set(s2, 3, t + 1) in
  ints_set(s3, 300 + idx, ok);

fn main(s: ints) -> ints =
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1347633714), 1, 0), 2, 0), 3, 0), 4, 0) in

  // 0: Valid minimal PSB (42 bytes, 0-len sections, 1ch, 1x1, 8-bit, RGB=3)
  let st = make_valid_psb(st, 1, 1, 1, 8, 3) in
  let st = rec_vec(validate_psb(st, 42), 0, 0) in

  // 1: Valid max channels (56), max dims (300000 x 300000), depth 1, Bitmap=0
  let st = make_valid_psb(st, 56, 300000, 300000, 1, 0) in
  let st = rec_vec(validate_psb(st, 42), 1, 0) in

  // 2: Valid depth 16, Grayscale=1
  let st = make_valid_psb(st, 2, 4096, 8192, 16, 1) in
  let st = rec_vec(validate_psb(st, 42), 2, 0) in

  // 3: Valid depth 32, CMYK=4
  let st = make_valid_psb(st, 4, 50000, 60000, 32, 4) in
  let st = rec_vec(validate_psb(st, 42), 3, 0) in

  // 4: Valid Indexed=2
  let st = make_valid_psb(st, 1, 100, 200, 8, 2) in
  let st = rec_vec(validate_psb(st, 42), 4, 0) in

  // 5: Valid Multichannel=7
  let st = make_valid_psb(st, 8, 256, 256, 8, 7) in
  let st = rec_vec(validate_psb(st, 42), 5, 0) in

  // 6: Valid Duotone=8
  let st = make_valid_psb(st, 1, 1024, 768, 8, 8) in
  let st = rec_vec(validate_psb(st, 42), 6, 0) in

  // 7: Valid Lab=9
  let st = make_valid_psb(st, 3, 2048, 2048, 16, 9) in
  let st = rec_vec(validate_psb(st, 42), 7, 0) in

  // 8: Valid non-zero sections (cmd=4, res=6, lm=10 -> total 42+20=62)
  let st = make_valid_psb(st, 4, 1920, 1080, 8, 3) in
  let st = put_be32(st, 26, 4) in
  let st = put_be32(st, 34, 6) in
  let st = put_be64_lo(st, 44, 10) in
  let st = rec_vec(validate_psb(st, 62), 8, 0) in

  // 9: Valid with trailing image data bytes past Layer & Mask Info (buf_len=80 > 62)
  let st = rec_vec(validate_psb(st, 80), 9, 0) in

  // 10..13: Truncated header (buf_len = 0, 1, 12, 25)
  let st = make_valid_psb(st, 3, 10, 10, 8, 3) in
  let st = rec_vec(validate_psb(st, 0), 10, 1) in
  let st = rec_vec(validate_psb(st, 1), 11, 1) in
  let st = rec_vec(validate_psb(st, 12), 12, 1) in
  let st = rec_vec(validate_psb(st, 25), 13, 1) in

  // 14..17: Bad magic (byte 0, 1, 2, 3 corrupted)
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 0, 57), 42), 14, 2) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 1, 67), 42), 15, 2) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 2, 81), 42), 16, 2) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 3, 84), 42), 17, 2) in

  // 18..20: Bad version (0, 1 [PSD rejected!], 3)
  let st = rec_vec(validate_psb(put_be16(make_valid_psb(st, 3, 10, 10, 8, 3), 4, 0), 42), 18, 3) in
  let st = rec_vec(validate_psb(put_be16(make_valid_psb(st, 3, 10, 10, 8, 3), 4, 1), 42), 19, 3) in
  let st = rec_vec(validate_psb(put_be16(make_valid_psb(st, 3, 10, 10, 8, 3), 4, 3), 42), 20, 3) in

  // 21..23: Non-zero reserved bytes (6, 9, 11)
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 6, 1), 42), 21, 4) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 9, 255), 42), 22, 4) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 11, 16), 42), 23, 4) in

  // 24..25: Bad channels (0, 57)
  let st = rec_vec(validate_psb(make_valid_psb(st, 0, 10, 10, 8, 3), 42), 24, 5) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 57, 10, 10, 8, 3), 42), 25, 5) in

  // 26..31: Bad height/width (h=0, w=0, h=300001, w=300001, h bit-31, w bit-31)
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 0, 10, 8, 3), 42), 26, 6) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 0, 8, 3), 42), 27, 6) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 300001, 10, 8, 3), 42), 28, 6) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 300001, 8, 3), 42), 29, 6) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 14, 128), 42), 30, 6) in
  let st = rec_vec(validate_psb(setb(make_valid_psb(st, 3, 10, 10, 8, 3), 18, 128), 42), 31, 6) in

  // 32..34: Bad depth (0, 4, 24)
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 10, 0, 3), 42), 32, 7) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 10, 4, 3), 42), 33, 7) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 10, 24, 3), 42), 34, 7) in

  // 35..37: Bad color_mode (5, 6, 10)
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 10, 8, 5), 42), 35, 8) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 10, 8, 6), 42), 36, 8) in
  let st = rec_vec(validate_psb(make_valid_psb(st, 3, 10, 10, 8, 10), 42), 37, 8) in

  // 38..43: Section framing failures (truncated s1/s2/s3, OOB s1, BE64 hi32!=0, OOB s3)
  let st = make_valid_psb(st, 3, 10, 10, 8, 3) in
  let st = rec_vec(validate_psb(st, 29), 38, 9) in
  let st = rec_vec(validate_psb(st, 33), 39, 9) in
  let st = rec_vec(validate_psb(st, 41), 40, 9) in
  let st = rec_vec(validate_psb(put_be32(make_valid_psb(st, 3, 10, 10, 8, 3), 26, 20), 42), 41, 9) in
  let st = rec_vec(validate_psb(put_be32(make_valid_psb(st, 3, 10, 10, 8, 3), 34, 1), 42), 42, 9) in
  let st = rec_vec(validate_psb(put_be64_lo(make_valid_psb(st, 3, 10, 10, 8, 3), 34, 1), 42), 43, 9) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
