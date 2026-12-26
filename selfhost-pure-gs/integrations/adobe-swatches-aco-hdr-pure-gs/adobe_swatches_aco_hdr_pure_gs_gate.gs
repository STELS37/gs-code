// adobe_swatches_aco_hdr_pure_gs_gate.gs
// Adobe Photoshop Color Swatch (.ACO) v1/v2 big-endian header, color-space enum,
// component range & UTF-16BE swatch name table validator.
// Output header at s[0..4]: MAGIC=0x41434F31 ("ACO1"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn be16(s: ints, off: int) -> int = b(s, off) * 256 + b(s, off + 1);

fn be32_ovf(s: ints, off: int) -> int = b(s, off) >= 128 ? 1 : 0;

fn be32(s: ints, off: int) -> int =
  b(s, off) * 16777216 + b(s, off + 1) * 65536 + b(s, off + 2) * 256 + b(s, off + 3);

fn is_cs_ok(cs: int) -> int =
  cs == 0 ? 1 :
  cs == 1 ? 1 :
  cs == 2 ? 1 :
  cs == 7 ? 1 :
  cs == 8 ? 1 :
  cs == 9 ? 1 : 0;

fn comp_ok(s: ints, off: int, cs: int) -> int =
  cs == 8 ? (be16(s, off + 2) <= 10000 ? 1 : 0) :
  cs == 9 ? (be16(s, off + 2) <= 10000 ? (be16(s, off + 4) <= 10000 ? (be16(s, off + 6) <= 10000 ? (be16(s, off + 8) <= 10000 ? 1 : 0) : 0) : 0) : 0) :
  1;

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

fn put_hdr(s: ints, ver: int, cnt: int) -> ints =
  put_be16(put_be16(s, 0, ver), 2, cnt);

fn put_entry(s: ints, off: int, cs: int, w: int, x: int, y: int, z: int) -> ints =
  let s1 = put_be16(s, off, cs) in
  let s2 = put_be16(s1, off + 2, w) in
  let s3 = put_be16(s2, off + 4, x) in
  let s4 = put_be16(s3, off + 6, y) in
  put_be16(s4, off + 8, z);

fn put_v2_name(s: ints, off: int, name_len: int, last_ch: int) -> ints =
  let s1 = put_be32(s, off, name_len) in
  let s2 = put_be16(s1, off + 4, name_len >= 2 ? 65 : 0) in
  let last_off = name_len >= 1 ? (off + 4 + (name_len - 1) * 2) : (off + 4) in
  put_be16(s2, last_off, name_len >= 1 ? last_ch : 0);

fn fill_v1_step(s: ints, i: int, _p: int) -> ints =
  put_entry(s, 4 + i * 10, 0, 65535, 0, 0, 0);

fn make_v1_single(s: ints, cs: int, w: int, x: int, y: int, z: int) -> ints =
  let s0 = clear_buf(s, 64) in
  let s1 = put_hdr(s0, 1, 1) in
  put_entry(s1, 4, cs, w, x, y, z);

fn make_v2_single(s: ints, cs: int, w: int, x: int, y: int, z: int, name_len: int, last_ch: int) -> ints =
  let s0 = clear_buf(s, 320) in
  let s1 = put_hdr(s0, 2, 1) in
  let s2 = put_entry(s1, 4, cs, w, x, y, z) in
  put_v2_name(s2, 14, name_len, last_ch);

fn check_v2_name(s: ints, off: int, blen: int) -> int =
  let ovf = be32_ovf(s, off + 10) in
  let nl = ovf == 0 ? be32(s, off + 10) : 0 in
  ovf == 1 ? 7 :
  nl == 0 ? 7 :
  nl > 128 ? 7 :
  off + 14 + nl * 2 > blen ? 8 :
  be16(s, off + 14 + (nl - 1) * 2) != 0 ? 9 : 0;

fn check_entry(s: ints, off: int, ver: int, blen: int) -> int =
  let need = ver == 2 ? 14 : 10 in
  let rem = blen - off in
  rem < need ? 4 :
  is_cs_ok(be16(s, off)) == 0 ? 5 :
  comp_ok(s, off, be16(s, off)) == 0 ? 6 :
  ver == 1 ? 0 :
  check_v2_name(s, off, blen);

fn next_off(s: ints, off: int, ver: int) -> int =
  ver == 1 ? (off + 10) : (off + 14 + be32(s, off + 10) * 2);

// State slots for validate_aco loop:
//   s[20] = offset
//   s[21] = rc (0 = OK, else first error)
//   s[22] = version
//   s[23] = buf_len
fn aco_step(s: ints, _i: int, _p: int) -> ints =
  let rc = ints_get(s, 21, 0) in
  let off = ints_get(s, 20, 0) in
  let ver = ints_get(s, 22, 0) in
  let blen = ints_get(s, 23, 0) in
  let err = rc != 0 ? rc : check_entry(s, off, ver, blen) in
  let n_off = err != 0 ? off : next_off(s, off, ver) in
  let s1 = ints_set(s, 21, err) in
  ints_set(s1, 20, n_off);

fn pick_hdr_err(hok: int, vok: int, cok: int) -> int =
  hok == 0 ? 1 :
  vok == 0 ? 2 :
  cok == 0 ? 3 : 0;

// Return codes in s[10]:
//   0 = OK
//   1 = truncated header (buf_len < 4)
//   2 = bad version (not in {1, 2})
//   3 = bad count (0 or > 256)
//   4 = truncated swatch entry
//   5 = invalid color_space (not in {0, 1, 2, 7, 8, 9})
//   6 = invalid component range (Grayscale w > 10000 or WideCMYK > 10000)
//   7 = v2 invalid name_len (overflow, 0, or > 128)
//   8 = v2 OOB UTF-16BE name
//   9 = v2 missing trailing UTF-16BE NUL
fn validate_aco(s: ints, buf_len: int) -> ints =
  let hok = buf_len >= 4 ? 1 : 0 in
  let ver = hok == 1 ? be16(s, 0) : 0 in
  let vok = (hok == 1 ? (ver == 1 ? 1 : (ver == 2 ? 1 : 0)) : 0) in
  let cnt = (hok == 1 ? (vok == 1 ? be16(s, 2) : 0) : 0) in
  let cok = (hok == 1 ? (vok == 1 ? (cnt >= 1 ? (cnt <= 256 ? 1 : 0) : 0) : 0) : 0) in
  let hdr_err = pick_hdr_err(hok, vok, cok) in
  let iters = hdr_err == 0 ? cnt : 0 in
  let s1 = ints_set(s, 20, 4) in
  let s2 = ints_set(s1, 21, hdr_err) in
  let s3 = ints_set(s2, 22, ver) in
  let s4 = ints_set(s3, 23, buf_len) in
  let s5 = iterate(aco_step, iters, s4, 0) in
  ints_set(s5, 10, ints_get(s5, 21, 0));

fn rec_vec(s: ints, vid: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = got == expected ? (p + 1) : p in
  let nf = got == expected ? f : (f + 1) in
  let s1 = ints_set(s, 100 + vid, got) in
  let s2 = ints_set(s1, 1, np) in
  let s3 = ints_set(s2, 2, nf) in
  ints_set(s3, 3, t + 1);

fn main(s: ints) -> ints =
  let st = ints_set(s, 0, 1094930225) in
  let st = ints_set(st, 1, 0) in
  let st = ints_set(st, 2, 0) in
  let st = ints_set(st, 3, 0) in
  let st = ints_set(st, 4, 0) in

  // 0..6: Valid v1 single swatches (RGB, HSB, CMYK, Lab, Grayscale 0/10000, WideCMYK)
  let st = rec_vec(validate_aco(make_v1_single(st, 0, 65535, 32768, 0, 0), 14), 0, 0) in
  let st = rec_vec(validate_aco(make_v1_single(st, 1, 1000, 2000, 3000, 0), 14), 1, 0) in
  let st = rec_vec(validate_aco(make_v1_single(st, 2, 0, 65535, 65535, 0), 14), 2, 0) in
  let st = rec_vec(validate_aco(make_v1_single(st, 7, 5000, 1200, 65000, 0), 14), 3, 0) in
  let st = rec_vec(validate_aco(make_v1_single(st, 8, 0, 0, 0, 0), 14), 4, 0) in
  let st = rec_vec(validate_aco(make_v1_single(st, 8, 10000, 0, 0, 0), 14), 5, 0) in
  let st = rec_vec(validate_aco(make_v1_single(st, 9, 10000, 5000, 2500, 10000), 14), 6, 0) in

  // 7: Valid v1 multi-swatch (count=3)
  let st = clear_buf(st, 64) in
  let st = put_hdr(st, 1, 3) in
  let st = put_entry(st, 4, 0, 65535, 0, 0, 0) in
  let st = put_entry(st, 14, 2, 0, 0, 65535, 0) in
  let st = put_entry(st, 24, 8, 4000, 0, 0, 0) in
  let st = rec_vec(validate_aco(st, 34), 7, 0) in

  // 8: Valid v1 max count=256 (4 + 256*10 = 2564 bytes)
  let st = put_hdr(st, 1, 256) in
  let st = iterate(fill_v1_step, 256, st, 0) in
  let st = rec_vec(validate_aco(st, 2564), 8, 0) in

  // 9: Valid v1 with extra trailing bytes
  let st = rec_vec(validate_aco(make_v1_single(st, 0, 1, 2, 3, 0), 20), 9, 0) in

  // 10..15: Valid v2 single swatches with UTF-16BE name + NUL (4+10+4+4*2 = 26 bytes)
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 65535, 0, 0, 0, 4, 0), 26), 10, 0) in
  let st = rec_vec(validate_aco(make_v2_single(st, 1, 100, 200, 300, 0, 4, 0), 26), 11, 0) in
  let st = rec_vec(validate_aco(make_v2_single(st, 2, 0, 1000, 2000, 3000, 4, 0), 26), 12, 0) in
  let st = rec_vec(validate_aco(make_v2_single(st, 7, 5000, 0, 0, 0, 4, 0), 26), 13, 0) in
  let st = rec_vec(validate_aco(make_v2_single(st, 8, 5000, 0, 0, 0, 4, 0), 26), 14, 0) in
  let st = rec_vec(validate_aco(make_v2_single(st, 9, 0, 10000, 5000, 0, 4, 0), 26), 15, 0) in

  // 16..17: Valid v2 name_len=1 (20 bytes) and name_len=128 (274 bytes)
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 0, 0, 0, 0, 1, 0), 20), 16, 0) in
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 0, 0, 0, 0, 128, 0), 274), 17, 0) in

  // 18: Valid v2 multi-swatch (count=3, name_len 1, 3, 5 -> offsets 4, 20, 40, total 64)
  let st = clear_buf(st, 128) in
  let st = put_hdr(st, 2, 3) in
  let st = put_v2_name(put_entry(st, 4, 0, 100, 200, 300, 0), 14, 1, 0) in
  let st = put_v2_name(put_entry(st, 20, 8, 2500, 0, 0, 0), 30, 3, 0) in
  let st = put_v2_name(put_entry(st, 40, 9, 100, 200, 300, 400), 50, 5, 0) in
  let st = rec_vec(validate_aco(st, 64), 18, 0) in

  // 19: Valid v2 multi-swatch (count=2, name_len 2, 2 -> offsets 4, 22, total 40)
  let st = clear_buf(st, 64) in
  let st = put_hdr(st, 2, 2) in
  let st = put_v2_name(put_entry(st, 4, 0, 65535, 65535, 0, 0), 14, 2, 0) in
  let st = put_v2_name(put_entry(st, 22, 8, 10000, 0, 0, 0), 32, 2, 0) in
  let st = rec_vec(validate_aco(st, 40), 19, 0) in

  // 20..22: Truncated header (buf_len = 0, 2, 3)
  let st = make_v1_single(st, 0, 0, 0, 0, 0) in
  let st = rec_vec(validate_aco(st, 0), 20, 1) in
  let st = rec_vec(validate_aco(st, 2), 21, 1) in
  let st = rec_vec(validate_aco(st, 3), 22, 1) in

  // 23..25: Bad version (0, 3, 255)
  let st = rec_vec(validate_aco(put_hdr(make_v1_single(st, 0, 0, 0, 0, 0), 0, 1), 14), 23, 2) in
  let st = rec_vec(validate_aco(put_hdr(make_v1_single(st, 0, 0, 0, 0, 0), 3, 1), 14), 24, 2) in
  let st = rec_vec(validate_aco(put_hdr(make_v1_single(st, 0, 0, 0, 0, 0), 255, 1), 14), 25, 2) in

  // 26..28: Bad count (0, 257, 65535)
  let st = rec_vec(validate_aco(put_hdr(make_v1_single(st, 0, 0, 0, 0, 0), 1, 0), 14), 26, 3) in
  let st = rec_vec(validate_aco(put_hdr(make_v1_single(st, 0, 0, 0, 0, 0), 1, 257), 14), 27, 3) in
  let st = rec_vec(validate_aco(put_hdr(make_v1_single(st, 0, 0, 0, 0, 0), 2, 65535), 14), 28, 3) in

  // 29..31: Truncated swatch entries (v1 len 4/13, v2 len 17)
  let st = make_v1_single(st, 0, 0, 0, 0, 0) in
  let st = rec_vec(validate_aco(st, 4), 29, 4) in
  let st = rec_vec(validate_aco(st, 13), 30, 4) in
  let st = make_v2_single(st, 0, 0, 0, 0, 0, 2, 0) in
  let st = rec_vec(validate_aco(st, 17), 31, 4) in

  // 32..34: Invalid color_space (3, 6, 10)
  let st = rec_vec(validate_aco(make_v1_single(st, 3, 0, 0, 0, 0), 14), 32, 5) in
  let st = rec_vec(validate_aco(make_v1_single(st, 6, 0, 0, 0, 0), 14), 33, 5) in
  let st = rec_vec(validate_aco(make_v2_single(st, 10, 0, 0, 0, 0, 2, 0), 18), 34, 5) in

  // 35..37: Invalid component ranges (Grayscale 10001/65535, WideCMYK 10001)
  let st = rec_vec(validate_aco(make_v1_single(st, 8, 10001, 0, 0, 0), 14), 35, 6) in
  let st = rec_vec(validate_aco(make_v2_single(st, 8, 65535, 0, 0, 0, 2, 0), 18), 36, 6) in
  let st = rec_vec(validate_aco(make_v1_single(st, 9, 0, 0, 10001, 0), 14), 37, 6) in

  // 38..40: v2 invalid name_len (0, 129, bit-31 overflow)
  let st = rec_vec(validate_aco(put_v2_name(put_entry(put_hdr(clear_buf(st, 32), 2, 1), 4, 0, 0, 0, 0, 0), 14, 0, 0), 18), 38, 7) in
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 0, 0, 0, 0, 129, 0), 300), 39, 7) in
  let st = make_v2_single(st, 0, 0, 0, 0, 0, 1, 0) in
  let st = setb(st, 14, 128) in
  let st = rec_vec(validate_aco(st, 32), 40, 7) in

  // 41: v2 OOB UTF-16BE name (needs 26, given 21)
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 0, 0, 0, 0, 4, 0), 21), 41, 8) in

  // 42..43: v2 missing trailing UTF-16BE NUL (needs 26 / 20)
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 0, 0, 0, 0, 4, 65), 26), 42, 9) in
  let st = rec_vec(validate_aco(make_v2_single(st, 0, 0, 0, 0, 0, 1, 66), 20), 43, 9) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
