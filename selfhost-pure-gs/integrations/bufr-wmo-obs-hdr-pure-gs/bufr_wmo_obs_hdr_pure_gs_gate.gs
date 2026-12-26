// bufr_wmo_obs_hdr_pure_gs_gate.gs
// Pure-GS zero-libc WMO BUFR ("BUFR" Edition 3/4) meteorological observation
// message Section 0, Section 1..4 length walk, optional Section 2 flag handling
// & closing "7777" End Section validator.
// Output header at s[0..4]: MAGIC=0x42554652 ("BUFR"), PASS, FAIL, TOTAL, ALL_OK.
// Scratch status code at s[10].
// Per-case actual status at s[100..143]: 0=valid, >0=reject code.
// Scratch message buffer at s[1000..1511].

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn be24(s: ints, off: int) -> int =
  b(s, off) * 65536 + b(s, off + 1) * 256 + b(s, off + 2);

fn put_be24(s: ints, off: int, v: int) -> ints =
  setb(
    setb(
      setb(s, off, (v >> 16) & 255),
      off + 1, (v >> 8) & 255),
    off + 2, v & 255);

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn is_bufr_magic(s: ints) -> int =
  b(s, 0) != 66 ? 0 :
  b(s, 1) != 85 ? 0 :
  b(s, 2) != 70 ? 0 :
  b(s, 3) != 82 ? 0 : 1;

fn is_end_7777(s: ints, off: int) -> int =
  b(s, off) != 55 ? 0 :
  b(s, off + 1) != 55 ? 0 :
  b(s, off + 2) != 55 ? 0 :
  b(s, off + 3) != 55 ? 0 : 1;

fn validate_s4_len(end_off: int, s4_off: int, s4_len: int) -> int =
  s4_len < 4 ? 41 :
  s4_off + s4_len != end_off ? 42 : 0;

fn validate_s4(s: ints, end_off: int, s4_off: int) -> int =
  s4_off + 3 > end_off ? 40 :
  validate_s4_len(end_off, s4_off, be24(s, s4_off));

fn validate_s3_len(s: ints, end_off: int, s3_off: int, s3_len: int) -> int =
  s3_len < 7 ? 31 :
  s3_off + s3_len > end_off ? 32 :
  validate_s4(s, end_off, s3_off + s3_len);

fn validate_s3(s: ints, end_off: int, s3_off: int) -> int =
  s3_off + 3 > end_off ? 30 :
  validate_s3_len(s, end_off, s3_off, be24(s, s3_off));

fn validate_s2_len(s: ints, end_off: int, s2_off: int, s2_len: int) -> int =
  s2_len < 4 ? 21 :
  s2_off + s2_len > end_off ? 22 :
  validate_s3(s, end_off, s2_off + s2_len);

fn validate_opt_s2(s: ints, end_off: int, s2_off: int, has_s2: int) -> int =
  has_s2 == 0 ? validate_s3(s, end_off, s2_off) :
  s2_off + 3 > end_off ? 20 :
  validate_s2_len(s, end_off, s2_off, be24(s, s2_off));

fn validate_s1_len(s: ints, ed: int, end_off: int, s1_len: int, s1_min: int) -> int =
  s1_len < s1_min ? 11 :
  8 + s1_len > end_off ? 12 :
  validate_opt_s2(s, end_off, 8 + s1_len, b(s, ed == 3 ? 15 : 17) >= 128 ? 1 : 0);

fn validate_s1(s: ints, ed: int, end_off: int) -> int =
  let s1_min = ed == 3 ? 17 : 22 in
  8 + 3 > end_off ? 10 :
  validate_s1_len(s, ed, end_off, be24(s, 8), s1_min);

fn check_bufr(s: ints, buf_len: int) -> int =
  buf_len < 12 ? 1 :
  buf_len > 512 ? 2 :
  is_bufr_magic(s) == 0 ? 3 :
  be24(s, 4) != buf_len ? 4 :
  (b(s, 7) != 3 ? (b(s, 7) != 4 ? 5 : 0) : 0) != 0 ? 5 :
  is_end_7777(s, buf_len - 4) == 0 ? 6 :
  validate_s1(s, b(s, 7), buf_len - 4);

fn validate_bufr(s: ints, buf_len: int) -> ints =
  ints_set(s, 10, check_bufr(s, buf_len));

fn make_bufr(s: ints, ed: int, s1_len: int, s2_len: int, s3_len: int, s4_len: int) -> ints =
  let has_s2 = s2_len > 0 ? 1 : 0 in
  let total_len = 8 + s1_len + s2_len + s3_len + s4_len + 4 in
  let s0 = clear_buf(s, 512) in
  let s1 = setb(setb(setb(setb(s0, 0, 66), 1, 85), 2, 70), 3, 82) in
  let s2 = setb(put_be24(s1, 4, total_len), 7, ed) in
  let s3 = put_be24(s2, 8, s1_len) in
  let flag_off = ed == 3 ? 15 : 17 in
  let s4 = setb(s3, flag_off, has_s2 == 1 ? 128 : 0) in
  let s2_off = 8 + s1_len in
  let s5 = put_be24(s4, s2_off, s2_len) in
  let s3_off = s2_off + s2_len in
  let s6 = put_be24(s5, s3_off, s3_len) in
  let s4_off = s3_off + s3_len in
  let s7 = put_be24(s6, s4_off, s4_len) in
  let end_off = s4_off + s4_len in
  setb(setb(setb(setb(s7, end_off, 55), end_off + 1, 55), end_off + 2, 55), end_off + 3, 55);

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
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1112884818), 1, 0), 2, 0), 3, 0), 4, 0) in

  // 0..15: Valid BUFR Ed3 & Ed4 messages (with and without optional Section 2)
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 17, 0, 7, 4), 40), 0, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 22, 0, 7, 4), 45), 1, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 17, 4, 7, 4), 44), 2, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 22, 4, 7, 4), 49), 3, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 18, 6, 8, 8), 52), 4, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 24, 8, 8, 8), 60), 5, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 20, 0, 20, 28), 80), 6, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 28, 12, 20, 28), 100), 7, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 24, 16, 28, 48), 128), 8, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 32, 24, 48, 84), 200), 9, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 40, 32, 60, 112), 256), 10, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 44, 0, 100, 144), 300), 11, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 50, 50, 100, 138), 350), 12, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 64, 64, 120, 140), 400), 13, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 68, 80, 120, 180), 460), 14, 0) in
  let st = rec_vec(validate_bufr(make_bufr(st, 4, 100, 100, 150, 150), 512), 15, 0) in

  // 16..29: Negative Section 0 checks (length bounds, magic, total_len, edition)
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 17, 0, 7, 4), 11), 16, 1) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 17, 0, 7, 4), 8), 17, 1) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 17, 0, 7, 4), 0), 18, 1) in
  let st = rec_vec(validate_bufr(make_bufr(st, 3, 17, 0, 7, 4), 513), 19, 2) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 0, 67), 40), 20, 3) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 1, 86), 40), 21, 3) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 2, 71), 40), 22, 3) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 3, 83), 40), 23, 3) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 4, 39), 40), 24, 4) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 4, 41), 40), 25, 4) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 7, 2), 40), 26, 5) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 7, 5), 40), 27, 5) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 4, 22, 0, 7, 4), 7, 0), 45), 28, 5) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 4, 22, 0, 7, 4), 7, 99), 45), 29, 5) in

  // 30..43: Negative Section 1..5 checks
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 8, 16), 40), 30, 11) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 4, 22, 0, 7, 4), 8, 21), 45), 31, 11) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 8, 30), 40), 32, 12) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 4, 7, 4), 25, 3), 44), 33, 21) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 4, 7, 4), 25, 20), 44), 34, 22) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 4, 7, 4), 25, 0), 44), 35, 21) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 25, 6), 40), 36, 31) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 25, 15), 40), 37, 32) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 32, 3), 40), 38, 41) in
  let st = rec_vec(validate_bufr(put_be24(make_bufr(st, 3, 17, 0, 7, 4), 32, 5), 40), 39, 42) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 36, 54), 40), 40, 6) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 37, 56), 40), 41, 6) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 38, 48), 40), 42, 6) in
  let st = rec_vec(validate_bufr(setb(make_bufr(st, 3, 17, 0, 7, 4), 39, 56), 40), 43, 6) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
