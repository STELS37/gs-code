// dos_com_pif_hdr_pure_gs_gate.gs
// Microsoft DOS/Windows .PIF 367-byte base header & optional "MICROSOFT PIFEX\0" validator.
// Output header at s[0..4]: MAGIC=0x50494647 ("PIFG"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 16 + idx, 0) & 255;

fn le16(s: ints, off: int) -> int = b(s, off) + b(s, off + 1) * 256;

fn is_print(c: int) -> int = (c >= 32 ? (c <= 126 ? 1 : 0) : 0);

fn scan_ascii_step(s: ints, i: int, start: int) -> ints =
  let c = b(s, start + i) in
  let seen_nul = ints_get(s, 8, 0) in
  let bad = ints_get(s, 9, 0) in
  let new_nul = c == 0 ? 1 : seen_nul in
  let is_bad = c == 0 ? 0 : (seen_nul == 1 ? 1 : (is_print(c) == 0 ? 1 : 0)) in
  let s1 = ints_set(s, 8, new_nul) in
  ints_set(s1, 9, bad | is_bad);

fn check_field(s: ints, start: int, flen: int) -> ints =
  let s0 = ints_set(ints_set(s, 8, 0), 9, 0) in
  iterate(scan_ascii_step, flen, s0, start);

fn pifex_byte(i: int) -> int =
  i == 0 ? 77 :
  i == 1 ? 73 :
  i == 2 ? 67 :
  i == 3 ? 82 :
  i == 4 ? 79 :
  i == 5 ? 83 :
  i == 6 ? 79 :
  i == 7 ? 70 :
  i == 8 ? 84 :
  i == 9 ? 32 :
  i == 10 ? 80 :
  i == 11 ? 73 :
  i == 12 ? 70 :
  i == 13 ? 69 :
  i == 14 ? 88 : 0;

fn check_pifex_step(s: ints, i: int, _p: int) -> ints =
  let bad = ints_get(s, 9, 0) in
  let diff = b(s, 367 + i) != pifex_byte(i) ? 1 : 0 in
  ints_set(s, 9, bad | diff);

fn validate_pif(s: ints, buf_len: int) -> ints =
  let s1 = check_field(s, 2, 30) in
  let bad_title = ints_get(s1, 9, 0) in
  let s2 = check_field(s1, 36, 63) in
  let bad_prog = ints_get(s2, 9, 0) in
  let s3 = check_field(s2, 101, 64) in
  let bad_dir = ints_get(s3, 9, 0) in
  let s4 = check_field(s3, 165, 64) in
  let bad_cmd = ints_get(s4, 9, 0) in
  let s5 = ints_set(s4, 9, 0) in
  let s6 = iterate(check_pifex_step, 16, s5, 0) in
  let bad_ext = ints_get(s6, 9, 0) in
  let max_mem = le16(s6, 32) in
  let min_mem = le16(s6, 34) in
  let rc =
    buf_len < 367 ? 1 :
    b(s6, 0) != 0 ? 2 :
    max_mem > 640 ? 3 :
    min_mem > max_mem ? 4 :
    bad_title == 1 ? 5 :
    bad_prog == 1 ? 6 :
    bad_dir == 1 ? 7 :
    bad_cmd == 1 ? 8 :
    (buf_len > 367 ? (buf_len < 383 ? 9 : (bad_ext == 1 ? 10 : 0)) : 0) in
  ints_set(s6, 10, rc);

fn zero_buf_step(s: ints, i: int, _p: int) -> ints = ints_set(s, 16 + i, 0);

fn put_le16(s: ints, off: int, v: int) -> ints =
  ints_set(ints_set(s, 16 + off, v & 255), 16 + off + 1, (v >> 8) & 255);

fn write_pifex_step(s: ints, i: int, _p: int) -> ints =
  ints_set(s, 16 + 367 + i, pifex_byte(i));

fn build_valid(s: ints) -> ints =
  let s1 = iterate(zero_buf_step, 384, s, 0) in
  let s2 = ints_set(ints_set(s1, 16 + 2, 68), 16 + 3, 79) in
  let s3 = ints_set(ints_set(s2, 16 + 4, 83), 16 + 5, 32) in
  let s4 = put_le16(put_le16(s3, 32, 640), 34, 128) in
  let s5 = ints_set(ints_set(s4, 16 + 36, 67), 16 + 37, 77) in
  let s6 = ints_set(ints_set(s5, 16 + 38, 68), 16 + 39, 46) in
  let s7 = ints_set(ints_set(s6, 16 + 40, 67), 16 + 41, 79) in
  let s8 = ints_set(s7, 16 + 42, 77) in
  let s9 = ints_set(ints_set(s8, 16 + 101, 67), 16 + 102, 58) in
  let s10 = ints_set(s9, 16 + 103, 92) in
  let s11 = ints_set(ints_set(s10, 16 + 165, 47), 16 + 166, 67) in
  iterate(write_pifex_step, 16, s11, 0);

fn build_vec(s: ints, vid: int) -> ints =
  let base = build_valid(s) in
  vid < 4 ? base :
  vid == 4 ? put_le16(put_le16(base, 32, 0), 34, 0) :
  vid == 5 ? put_le16(put_le16(base, 32, 640), 34, 640) :
  vid == 6 ? put_le16(put_le16(base, 32, 512), 34, 256) :
  vid == 7 ? ints_set(base, 16 + 1, 170) :
  vid == 8 ? ints_set(ints_set(ints_set(base, 16 + 101, 0), 16 + 102, 0), 16 + 103, 0) :
  vid == 9 ? ints_set(ints_set(base, 16 + 165, 0), 16 + 166, 0) :
  vid == 10 ? ints_set(base, 16 + 99, 16) :
  vid == 11 ? ints_set(base, 16 + 100, 67) :
  vid == 12 ? ints_set(base, 16 + 43, 32) :
  vid == 13 ? ints_set(base, 16 + 104, 65) :
  vid == 14 ? ints_set(base, 16 + 167, 88) :
  vid == 15 ? ints_set(ints_set(ints_set(ints_set(base, 16 + 2, 0), 16 + 3, 0), 16 + 4, 0), 16 + 5, 0) :
  vid == 16 ? base :
  vid == 17 ? base :
  vid == 18 ? ints_set(base, 16, 1) :
  vid == 19 ? ints_set(base, 16, 255) :
  vid == 20 ? put_le16(base, 32, 641) :
  vid == 21 ? put_le16(base, 32, 65535) :
  vid == 22 ? put_le16(put_le16(base, 32, 256), 34, 257) :
  vid == 23 ? put_le16(put_le16(base, 32, 0), 34, 1) :
  vid == 24 ? ints_set(base, 16 + 2, 1) :
  vid == 25 ? ints_set(base, 16 + 10, 127) :
  vid == 26 ? ints_set(base, 16 + 10, 128) :
  vid == 27 ? ints_set(ints_set(base, 16 + 10, 0), 16 + 11, 65) :
  vid == 28 ? ints_set(base, 16 + 36, 9) :
  vid == 29 ? ints_set(base, 16 + 45, 10) :
  vid == 30 ? ints_set(base, 16 + 50, 13) :
  vid == 31 ? ints_set(base, 16 + 60, 255) :
  vid == 32 ? ints_set(ints_set(base, 16 + 50, 0), 16 + 51, 66) :
  vid == 33 ? ints_set(base, 16 + 101, 7) :
  vid == 34 ? ints_set(base, 16 + 120, 127) :
  vid == 35 ? ints_set(base, 16 + 130, 160) :
  vid == 36 ? ints_set(ints_set(base, 16 + 120, 0), 16 + 121, 67) :
  vid == 37 ? ints_set(base, 16 + 165, 27) :
  vid == 38 ? ints_set(base, 16 + 180, 127) :
  vid == 39 ? ints_set(base, 16 + 200, 200) :
  vid == 40 ? ints_set(ints_set(base, 16 + 180, 0), 16 + 181, 68) :
  vid == 41 ? base :
  vid == 42 ? ints_set(base, 16 + 367, 88) :
  ints_set(base, 16 + 382, 1);

fn vec_len(vid: int) -> int =
  vid == 0 ? 367 :
  vid == 1 ? 383 :
  vid == 2 ? 384 :
  vid == 16 ? 0 :
  vid == 17 ? 366 :
  vid == 41 ? 368 : 383;

fn vec_expect(vid: int) -> int =
  vid < 16 ? 0 :
  vid < 18 ? 1 :
  vid < 20 ? 2 :
  vid < 22 ? 3 :
  vid < 24 ? 4 :
  vid < 28 ? 5 :
  vid < 33 ? 6 :
  vid < 37 ? 7 :
  vid < 41 ? 8 :
  vid == 41 ? 9 : 10;

fn run_vec(s: ints, vid: int, _p: int) -> ints =
  let s1 = build_vec(s, vid) in
  let s2 = validate_pif(s1, vec_len(vid)) in
  let got = ints_get(s2, 10, 0) in
  let exp = vec_expect(vid) in
  let ok = got == exp ? 1 : 0 in
  let s3 = ints_set(s2, 500 + vid, got) in
  let p = ints_get(s3, 1, 0) in
  let f = ints_get(s3, 2, 0) in
  let s4 = ints_set(s3, 1, p + ok) in
  ints_set(s4, 2, f + (1 - ok));

fn main(s: ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 0, 1346979399), 1, 0), 2, 0) in
  let s1 = iterate(run_vec, 44, s0, 0) in
  let p = ints_get(s1, 1, 0) in
  let f = ints_get(s1, 2, 0) in
  let all_ok = (p == 44 ? (f == 0 ? 1 : 0) : 0) in
  ints_set(ints_set(s1, 3, 44), 4, all_ok);
