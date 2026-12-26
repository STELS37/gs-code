// grib2_wmo_meteo_hdr_pure_gs_gate.gs
// WMO GRIB2 ("GRIB" Edition 2) meteorological message Indicator Section 0,
// inner Sections 1..7 length/number walk & closing "7777" End Section validator.
// Output header at s[0..4]: MAGIC=0x47524932 ("GRI2"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn be32_ovf(s: ints, off: int) -> int = b(s, off) >= 128 ? 1 : 0;

fn be32(s: ints, off: int) -> int =
  b(s, off) * 16777216 + b(s, off + 1) * 65536 + b(s, off + 2) * 256 + b(s, off + 3);

fn be64_hi_nz(s: ints, off: int) -> int =
  (b(s, off) | b(s, off + 1) | b(s, off + 2) | b(s, off + 3)) != 0 ? 1 : 0;

fn is_grib_magic(s: ints) -> int =
  b(s, 0) != 71 ? 0 :
  b(s, 1) != 82 ? 0 :
  b(s, 2) != 73 ? 0 :
  b(s, 3) != 66 ? 0 : 1;

fn is_end_7777(s: ints, off: int) -> int =
  b(s, off) != 55 ? 0 :
  b(s, off + 1) != 55 ? 0 :
  b(s, off + 2) != 55 ? 0 :
  b(s, off + 3) != 55 ? 0 : 1;

fn is_disc_ok(d: int) -> int =
  d == 0 ? 1 :
  d == 1 ? 1 :
  d == 2 ? 1 :
  d == 3 ? 1 :
  d == 4 ? 1 :
  d == 10 ? 1 :
  d == 20 ? 1 : 0;

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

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

fn put_sec0(s: ints, disc: int, ed: int, total_len: int) -> ints =
  let s1 = setb(setb(setb(setb(s, 0, 71), 1, 82), 2, 73), 3, 66) in
  let s2 = setb(setb(s1, 4, 0), 5, 0) in
  let s3 = setb(setb(s2, 6, disc), 7, ed) in
  put_be64_lo(s3, 8, total_len);

fn put_sec(s: ints, off: int, slen: int, snum: int) -> ints =
  setb(put_be32(s, off, slen), off + 4, snum);

fn put_7777(s: ints, off: int) -> ints =
  setb(setb(setb(setb(s, off, 55), 1 + off, 55), 2 + off, 55), 3 + off, 55);

// Build standard minimal GRIB2: sec0 (16) + sec1 (len 5) + 7777 (4) = 25 bytes
fn make_min(s: ints, disc: int) -> ints =
  let s0 = clear_buf(s, 128) in
  let s1 = put_sec0(s0, disc, 2, 25) in
  let s2 = put_sec(s1, 16, 5, 1) in
  put_7777(s2, 21);

// Build full GRIB2 sections 1..7: 16 + 7*8 + 4 = 76 bytes
fn make_full7(s: ints, disc: int) -> ints =
  let s0 = clear_buf(s, 128) in
  let s1 = put_sec0(s0, disc, 2, 76) in
  let s2 = put_sec(s1, 16, 8, 1) in
  let s3 = put_sec(s2, 24, 8, 2) in
  let s4 = put_sec(s3, 32, 8, 3) in
  let s5 = put_sec(s4, 40, 8, 4) in
  let s6 = put_sec(s5, 48, 8, 5) in
  let s7 = put_sec(s6, 56, 8, 6) in
  let s8 = put_sec(s7, 64, 8, 7) in
  put_7777(s8, 72);

// Section walk state:
//   s[20] = offset
//   s[21] = rc (0=in progress/OK, else error)
//   s[22] = end_off (buf_len - 4)
//   s[23] = prev_sec (0 before first)
//   s[24] = done (1 once offset == end_off cleanly)
fn check_one_sec(s: ints, off: int, end_off: int, prev: int) -> int =
  let rem = end_off - off in
  rem < 5 ? 8 :
  be32_ovf(s, off) == 1 ? 8 :
  let slen = be32(s, off) in
  slen < 5 ? 8 :
  slen > rem ? 8 :
  let snum = b(s, off + 4) in
  snum < 1 ? 9 :
  snum > 7 ? 9 :
  (prev == 0 ? (snum != 1 ? 1 : 0) : (snum == 1 ? 1 : 0)) == 1 ? 9 :
  0;

fn walk_step(s: ints, _i: int, _p: int) -> ints =
  let rc = ints_get(s, 21, 0) in
  let done = ints_get(s, 24, 0) in
  let off = ints_get(s, 20, 0) in
  let end_off = ints_get(s, 22, 0) in
  let prev = ints_get(s, 23, 0) in
  let active = (rc == 0 ? (done == 0 ? 1 : 0) : 0) in
  let err = active == 1 ? check_one_sec(s, off, end_off, prev) : rc in
  let adv_ok = (active == 1 ? (err == 0 ? 1 : 0) : 0) in
  let slen = adv_ok == 1 ? be32(s, off) : 0 in
  let snum = adv_ok == 1 ? b(s, off + 4) : prev in
  let n_off = adv_ok == 1 ? (off + slen) : off in
  let n_done = (done == 1 ? 1 : (adv_ok == 1 ? (n_off == end_off ? 1 : 0) : 0)) in
  let s1 = ints_set(s, 21, err) in
  let s2 = ints_set(s1, 20, n_off) in
  let s3 = ints_set(s2, 23, snum) in
  ints_set(s3, 24, n_done);

fn pick_hdr_err(len_ok: int, mok: int, rok: int, dok: int, eok: int, tok: int, end_ok: int) -> int =
  len_ok == 0 ? 1 :
  mok == 0 ? 2 :
  rok == 0 ? 3 :
  dok == 0 ? 4 :
  eok == 0 ? 5 :
  tok == 0 ? 6 :
  end_ok == 0 ? 7 : 0;

// Return codes in s[10]:
//   0 = OK
//   1 = truncated message (buf_len < 20)
//   2 = bad Section 0 magic (!= "GRIB")
//   3 = non-zero reserved bytes (4..5)
//   4 = bad discipline (not in {0, 1, 2, 3, 4, 10, 20})
//   5 = bad edition (!= 2)
//   6 = bad BE64 total_len (hi32!=0, bit-31 ovf, or != buf_len)
//   7 = missing/bad closing "7777" End Section
//   8 = inner section truncated / overflow / sec_len < 5 / OOB
//   9 = invalid sec_num / missing sec 1 / repeated sec 1 / walk did not reach end
fn validate_grib2(s: ints, buf_len: int) -> ints =
  let len_ok = buf_len >= 20 ? 1 : 0 in
  let mok = len_ok == 1 ? is_grib_magic(s) : 0 in
  let rok = (len_ok == 1 ? ((b(s, 4) | b(s, 5)) == 0 ? 1 : 0) : 0) in
  let dok = len_ok == 1 ? is_disc_ok(b(s, 6)) : 0 in
  let eok = (len_ok == 1 ? (b(s, 7) == 2 ? 1 : 0) : 0) in
  let t_hi = len_ok == 1 ? be64_hi_nz(s, 8) : 1 in
  let t_ovf = len_ok == 1 ? be32_ovf(s, 12) : 1 in
  let t_lo = (len_ok == 1 ? (t_hi == 0 ? (t_ovf == 0 ? be32(s, 12) : 0) : 0) : 0) in
  let tok = (t_hi == 0 ? (t_ovf == 0 ? (t_lo == buf_len ? 1 : 0) : 0) : 0) in
  let end_ok = len_ok == 1 ? is_end_7777(s, buf_len - 4) : 0 in
  let hdr_err = pick_hdr_err(len_ok, mok, rok, dok, eok, tok, end_ok) in
  let end_off = len_ok == 1 ? (buf_len - 4) : 0 in
  let iters = hdr_err == 0 ? 64 : 0 in
  let s1 = ints_set(s, 20, 16) in
  let s2 = ints_set(s1, 21, hdr_err) in
  let s3 = ints_set(s2, 22, end_off) in
  let s4 = ints_set(s3, 23, 0) in
  let s5 = ints_set(s4, 24, 0) in
  let s6 = iterate(walk_step, iters, s5, 0) in
  let w_rc = ints_get(s6, 21, 0) in
  let w_done = ints_get(s6, 24, 0) in
  let final_rc = w_rc != 0 ? w_rc : (w_done == 1 ? 0 : 9) in
  ints_set(s6, 10, final_rc);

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
  let st = ints_set(s, 0, 1196575026) in
  let st = ints_set(st, 1, 0) in
  let st = ints_set(st, 2, 0) in
  let st = ints_set(st, 3, 0) in
  let st = ints_set(st, 4, 0) in

  // 0..6: Valid minimal GRIB2 across all 7 WMO disciplines {0, 1, 2, 3, 4, 10, 20}
  let st = rec_vec(validate_grib2(make_min(st, 0), 25), 0, 0) in
  let st = rec_vec(validate_grib2(make_min(st, 1), 25), 1, 0) in
  let st = rec_vec(validate_grib2(make_min(st, 2), 25), 2, 0) in
  let st = rec_vec(validate_grib2(make_min(st, 3), 25), 3, 0) in
  let st = rec_vec(validate_grib2(make_min(st, 4), 25), 4, 0) in
  let st = rec_vec(validate_grib2(make_min(st, 10), 25), 5, 0) in
  let st = rec_vec(validate_grib2(make_min(st, 20), 25), 6, 0) in

  // 7..8: Valid full Sections 1..7 GRIB2 (disc=0, disc=10)
  let st = rec_vec(validate_grib2(make_full7(st, 0), 76), 7, 0) in
  let st = rec_vec(validate_grib2(make_full7(st, 10), 76), 8, 0) in

  // 9: Valid repeating fields loop: 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7 (16 + 11*5 + 4 = 75)
  let st = clear_buf(st, 128) in
  let st = put_sec0(st, 0, 2, 75) in
  let st = put_sec(st, 16, 5, 1) in
  let st = put_sec(st, 21, 5, 2) in
  let st = put_sec(st, 26, 5, 3) in
  let st = put_sec(st, 31, 5, 4) in
  let st = put_sec(st, 36, 5, 5) in
  let st = put_sec(st, 41, 5, 6) in
  let st = put_sec(st, 46, 5, 7) in
  let st = put_sec(st, 51, 5, 4) in
  let st = put_sec(st, 56, 5, 5) in
  let st = put_sec(st, 61, 5, 6) in
  let st = put_sec(st, 66, 5, 7) in
  let st = put_7777(st, 71) in
  let st = rec_vec(validate_grib2(st, 75), 9, 0) in

  // 10: Valid repeating 2..7 loop: 1, 2, 7, 2, 7 (16 + 5*6 + 4 = 50)
  let st = clear_buf(st, 128) in
  let st = put_sec0(st, 2, 2, 50) in
  let st = put_sec(st, 16, 6, 1) in
  let st = put_sec(st, 22, 6, 2) in
  let st = put_sec(st, 28, 6, 7) in
  let st = put_sec(st, 34, 6, 2) in
  let st = put_sec(st, 40, 6, 7) in
  let st = put_7777(st, 46) in
  let st = rec_vec(validate_grib2(st, 50), 10, 0) in

  // 11: Valid large single Section 1 payload (16 + 100 + 4 = 120)
  let st = clear_buf(st, 160) in
  let st = put_sec0(st, 3, 2, 120) in
  let st = put_sec(st, 16, 100, 1) in
  let st = put_7777(st, 116) in
  let st = rec_vec(validate_grib2(st, 120), 11, 0) in

  // 12..14: Truncated message (< 20 bytes: 0, 15, 19)
  let st = make_min(st, 0) in
  let st = rec_vec(validate_grib2(st, 0), 12, 1) in
  let st = rec_vec(validate_grib2(st, 15), 13, 1) in
  let st = rec_vec(validate_grib2(st, 19), 14, 1) in

  // 15..18: Bad magic (byte 0/1/2/3 flipped)
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 0, 65), 25), 15, 2) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 1, 65), 25), 16, 2) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 2, 65), 25), 17, 2) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 3, 65), 25), 18, 2) in

  // 19..21: Non-zero reserved bytes (byte 4, byte 5, both)
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 4, 1), 25), 19, 3) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 5, 255), 25), 20, 3) in
  let st = rec_vec(validate_grib2(setb(setb(make_min(st, 0), 4, 1), 5, 1), 25), 21, 3) in

  // 22..25: Bad discipline (5, 9, 11, 255)
  let st = rec_vec(validate_grib2(make_min(st, 5), 25), 22, 4) in
  let st = rec_vec(validate_grib2(make_min(st, 9), 25), 23, 4) in
  let st = rec_vec(validate_grib2(make_min(st, 11), 25), 24, 4) in
  let st = rec_vec(validate_grib2(make_min(st, 255), 25), 25, 4) in

  // 26..28: Bad edition (0, 1 [GRIB1 rejected], 3)
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 7, 0), 25), 26, 5) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 7, 1), 25), 27, 5) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 7, 3), 25), 28, 5) in

  // 29..32: Bad BE64 total_len (too short, too long, hi32 non-zero, bit-31 ovf)
  let st = rec_vec(validate_grib2(put_be64_lo(make_min(st, 0), 8, 24), 25), 29, 6) in
  let st = rec_vec(validate_grib2(put_be64_lo(make_min(st, 0), 8, 26), 25), 30, 6) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 8, 1), 25), 31, 6) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 12, 128), 25), 32, 6) in

  // 33..35: Missing/corrupt closing "7777" End Section
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 21, 54), 25), 33, 7) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 24, 0), 25), 34, 7) in
  let st = rec_vec(validate_grib2(setb(make_full7(st, 0), 75, 56), 76), 35, 7) in

  // 36..39: Inner section framing errors (sec_len=0, 4, OOB=6, bit-31 ovf)
  let st = rec_vec(validate_grib2(put_sec(make_min(st, 0), 16, 0, 1), 25), 36, 8) in
  let st = rec_vec(validate_grib2(put_sec(make_min(st, 0), 16, 4, 1), 25), 37, 8) in
  let st = rec_vec(validate_grib2(put_sec(make_min(st, 0), 16, 6, 1), 25), 38, 8) in
  let st = rec_vec(validate_grib2(setb(make_min(st, 0), 16, 128), 25), 39, 8) in

  // 40..43: Invalid sec_num (0, 8, missing sec 1 [starts with 2], repeated sec 1)
  let st = rec_vec(validate_grib2(put_sec(make_min(st, 0), 16, 5, 0), 25), 40, 9) in
  let st = rec_vec(validate_grib2(put_sec(make_min(st, 0), 16, 5, 8), 25), 41, 9) in
  let st = rec_vec(validate_grib2(put_sec(make_min(st, 0), 16, 5, 2), 25), 42, 9) in
  let st = rec_vec(validate_grib2(put_sec(make_full7(st, 0), 24, 8, 1), 76), 43, 9) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
