// bink2_kb2_hdr_pure_gs_gate.gs
// RAD Game Tools Bink 2 (.bk2) 44-byte video header validator (Pure-GS zero-libc ELF64)
// Distinct from bink-hdr-pure-gs/ (which only covers Bink 1 "BIKf".."BIKi").
// Output header at s[0..4]: MAGIC=0x4B423232 ("KB22"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 16 + idx, 0) & 255;

fn le32_ovf(s: ints, off: int) -> int = b(s, off + 3) >= 128 ? 1 : 0;

fn le32_val(s: ints, off: int) -> int =
  b(s, off) + b(s, off + 1) * 256 + b(s, off + 2) * 65536 + b(s, off + 3) * 16777216;

fn is_kb2_rev(c: int) -> int =
  c == 97 ? 1 :
  c == 100 ? 1 :
  c == 102 ? 1 :
  c == 103 ? 1 :
  c == 104 ? 1 :
  c == 105 ? 1 :
  c == 106 ? 1 :
  c == 107 ? 1 : 0;

fn is_kb2_magic(s: ints) -> int =
  b(s, 0) != 75 ? 0 :
  b(s, 1) != 66 ? 0 :
  b(s, 2) != 50 ? 0 :
  is_kb2_rev(b(s, 3));

fn validate_kb2(s: ints, buf_len: int) -> int =
  buf_len < 44 ? 1 :
  is_kb2_magic(s) == 0 ? 2 :
  le32_ovf(s, 4) == 1 ? 3 :
  le32_val(s, 4) != buf_len - 8 ? 3 :
  le32_ovf(s, 8) == 1 ? 4 :
  le32_val(s, 8) < 1 ? 4 :
  le32_ovf(s, 12) == 1 ? 5 :
  le32_ovf(s, 20) == 1 ? 6 :
  le32_val(s, 20) < 1 ? 6 :
  le32_val(s, 20) > 8192 ? 6 :
  le32_ovf(s, 24) == 1 ? 7 :
  le32_val(s, 24) < 1 ? 7 :
  le32_val(s, 24) > 8192 ? 7 :
  le32_ovf(s, 28) == 1 ? 8 :
  le32_val(s, 28) < 1 ? 8 :
  le32_ovf(s, 32) == 1 ? 9 :
  le32_val(s, 32) < 1 ? 9 :
  le32_ovf(s, 40) == 1 ? 10 :
  le32_val(s, 40) > 256 ? 10 : 0;

fn zero_hdr_step(s: ints, i: int, _p: int) -> ints = ints_set(s, 16 + i, 0);

fn put_le32(s: ints, off: int, v: int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 16 + off, v & 255),
        16 + off + 1, (v >> 8) & 255),
      16 + off + 2, (v >> 16) & 255),
    16 + off + 3, (v >> 24) & 255);

fn build_valid_hdr(s: ints, rev: int, buf_len: int) -> ints =
  let s1 = iterate(zero_hdr_step, 44, s, 0) in
  let s2 = ints_set(s1, 16, 75) in
  let s3 = ints_set(s2, 17, 66) in
  let s4 = ints_set(s3, 18, 50) in
  let s5 = ints_set(s4, 19, rev) in
  let s6 = put_le32(s5, 4, buf_len - 8) in
  let s7 = put_le32(s6, 8, 1) in
  let s8 = put_le32(s7, 12, 16) in
  let s9 = put_le32(s8, 16, 1) in
  let s10 = put_le32(s9, 20, 1280) in
  let s11 = put_le32(s10, 24, 720) in
  let s12 = put_le32(s11, 28, 30) in
  let s13 = put_le32(s12, 32, 1) in
  s13;

fn set_bytes_from_vec(s: ints, vid: int) -> ints =
  vid == 0 ? build_valid_hdr(s, 97, 100) :
  vid == 1 ? build_valid_hdr(s, 100, 100) :
  vid == 2 ? build_valid_hdr(s, 102, 100) :
  vid == 3 ? build_valid_hdr(s, 103, 100) :
  vid == 4 ? build_valid_hdr(s, 104, 100) :
  vid == 5 ? build_valid_hdr(s, 105, 100) :
  vid == 6 ? build_valid_hdr(s, 106, 100) :
  vid == 7 ? build_valid_hdr(s, 107, 100) :
  vid == 8 ? build_valid_hdr(s, 97, 44) :
  vid == 9 ? put_le32(put_le32(build_valid_hdr(s, 105, 100), 20, 1), 24, 1) :
  vid == 10 ? put_le32(put_le32(build_valid_hdr(s, 105, 100), 20, 8192), 24, 8192) :
  vid == 11 ? put_le32(build_valid_hdr(s, 107, 100), 40, 256) :
  vid == 12 ? put_le32(build_valid_hdr(s, 107, 100), 8, 100000) :
  vid == 13 ? put_le32(put_le32(build_valid_hdr(s, 106, 100), 28, 60000), 32, 1001) :
  vid == 14 ? put_le32(build_valid_hdr(s, 106, 100), 36, 268435456) :
  vid == 15 ? put_le32(put_le32(build_valid_hdr(s, 104, 100), 12, 4096), 40, 2) :
  vid == 16 ? build_valid_hdr(s, 97, 44) :
  vid == 17 ? build_valid_hdr(s, 97, 44) :
  vid == 18 ? ints_set(ints_set(ints_set(ints_set(build_valid_hdr(s, 97, 100), 16, 66), 17, 73), 18, 75), 19, 102) :
  vid == 19 ? ints_set(ints_set(ints_set(ints_set(build_valid_hdr(s, 97, 100), 16, 66), 17, 73), 18, 75), 19, 105) :
  vid == 20 ? ints_set(ints_set(ints_set(ints_set(build_valid_hdr(s, 97, 100), 16, 66), 17, 73), 18, 75), 19, 107) :
  vid == 21 ? build_valid_hdr(s, 98, 100) :
  vid == 22 ? build_valid_hdr(s, 99, 100) :
  vid == 23 ? build_valid_hdr(s, 101, 100) :
  vid == 24 ? build_valid_hdr(s, 108, 100) :
  vid == 25 ? build_valid_hdr(s, 0, 100) :
  vid == 26 ? ints_set(build_valid_hdr(s, 97, 100), 16, 88) :
  vid == 27 ? ints_set(build_valid_hdr(s, 97, 100), 17, 65) :
  vid == 28 ? ints_set(build_valid_hdr(s, 97, 100), 18, 51) :
  vid == 29 ? ints_set(build_valid_hdr(s, 97, 100), 23, 128) :
  vid == 30 ? put_le32(build_valid_hdr(s, 97, 100), 4, 91) :
  vid == 31 ? put_le32(build_valid_hdr(s, 97, 100), 4, 93) :
  vid == 32 ? put_le32(build_valid_hdr(s, 97, 100), 8, 0) :
  vid == 33 ? ints_set(build_valid_hdr(s, 97, 100), 27, 128) :
  vid == 34 ? ints_set(build_valid_hdr(s, 97, 100), 31, 128) :
  vid == 35 ? put_le32(build_valid_hdr(s, 97, 100), 20, 0) :
  vid == 36 ? put_le32(build_valid_hdr(s, 97, 100), 20, 8193) :
  vid == 37 ? ints_set(build_valid_hdr(s, 97, 100), 39, 128) :
  vid == 38 ? put_le32(build_valid_hdr(s, 97, 100), 24, 0) :
  vid == 39 ? put_le32(build_valid_hdr(s, 97, 100), 24, 8193) :
  vid == 40 ? put_le32(build_valid_hdr(s, 97, 100), 28, 0) :
  vid == 41 ? put_le32(build_valid_hdr(s, 97, 100), 32, 0) :
  vid == 42 ? put_le32(build_valid_hdr(s, 97, 100), 40, 257) :
  ints_set(build_valid_hdr(s, 97, 100), 59, 128);

fn vec_len(vid: int) -> int =
  vid == 8 ? 44 :
  vid == 16 ? 0 :
  vid == 17 ? 43 : 100;

fn vec_expect(vid: int) -> int =
  vid < 16 ? 0 :
  vid < 18 ? 1 :
  vid < 29 ? 2 :
  vid < 32 ? 3 :
  vid < 34 ? 4 :
  vid == 34 ? 5 :
  vid < 38 ? 6 :
  vid < 40 ? 7 :
  vid == 40 ? 8 :
  vid == 41 ? 9 : 10;

fn run_vec_step(s: ints, vid: int, _p: int) -> ints =
  let s1 = set_bytes_from_vec(s, vid) in
  let got = validate_kb2(s1, vec_len(vid)) in
  let exp = vec_expect(vid) in
  let ok = got == exp ? 1 : 0 in
  let s2 = ints_set(s1, 100 + vid, got) in
  let p = ints_get(s2, 1, 0) in
  let f = ints_get(s2, 2, 0) in
  let s3 = ints_set(s2, 1, p + ok) in
  ints_set(s3, 2, f + (1 - ok));

fn main(s: ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 0, 1262629426), 1, 0), 2, 0) in
  let s1 = iterate(run_vec_step, 44, s0, 0) in
  let p = ints_get(s1, 1, 0) in
  let f = ints_get(s1, 2, 0) in
  let all_ok = (p == 44 ? (f == 0 ? 1 : 0) : 0) in
  ints_set(ints_set(s1, 3, 44), 4, all_ok);
