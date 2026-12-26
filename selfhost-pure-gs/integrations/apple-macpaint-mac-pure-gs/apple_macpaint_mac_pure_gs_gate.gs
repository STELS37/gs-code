// apple_macpaint_mac_pure_gs_gate.gs
// Classic Apple MacPaint (.mac/.pntg) 512-byte header & PackBits scanline validator.
// Output header at s[0..4]: MAGIC=0x4D414350 ("MACP"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 16 + idx, 0) & 255;

fn is_valid_ver(s: ints) -> int =
  b(s, 0) != 0 ? 0 :
  b(s, 1) != 0 ? 0 :
  b(s, 2) != 0 ? 0 :
  (b(s, 3) == 0 ? 1 : (b(s, 3) == 2 ? 1 : (b(s, 3) == 3 ? 1 : 0)));

fn check_pad_step(s: ints, i: int, _p: int) -> ints =
  let bad = ints_get(s, 11, 0) in
  let nz = b(s, 308 + i) != 0 ? 1 : 0 in
  ints_set(s, 11, bad | nz);

fn packbits_step(s: ints, _i: int, buf_len: int) -> ints =
  let pos = ints_get(s, 8, 0) in
  let dec = ints_get(s, 9, 0) in
  let err = ints_get(s, 10, 0) in
  let active = (err == 0 ? (pos < buf_len ? 1 : 0) : 0) in
  let n = active == 1 ? b(s, pos) : 128 in
  let is_nop = n == 128 ? 1 : 0 in
  let is_lit = (active == 1 ? (n <= 127 ? 1 : 0) : 0) in
  let is_rep = (active == 1 ? (n >= 129 ? 1 : 0) : 0) in
  let lit_cnt = n + 1 in
  let rep_cnt = 257 - n in
  let lit_ok = pos + 1 + lit_cnt <= buf_len ? 1 : 0 in
  let rep_ok = pos + 2 <= buf_len ? 1 : 0 in
  let nerr =
    err != 0 ? err :
    is_lit == 1 ? (lit_ok == 0 ? 4 : 0) :
    is_rep == 1 ? (rep_ok == 0 ? 5 : 0) : 0 in
  let npos =
    active == 0 ? pos :
    nerr != 0 ? pos :
    is_nop == 1 ? pos + 1 :
    is_lit == 1 ? pos + 1 + lit_cnt :
    pos + 2 in
  let ndec =
    active == 0 ? dec :
    nerr != 0 ? dec :
    is_nop == 1 ? dec :
    is_lit == 1 ? dec + lit_cnt :
    dec + rep_cnt in
  ints_set(ints_set(ints_set(s, 8, npos), 9, ndec), 10, nerr);

fn validate_mac(s: ints, buf_len: int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 8, 512), 9, 0), 10, 0), 11, 0) in
  let s1 = iterate(check_pad_step, 204, s0, 0) in
  let bad_pad = ints_get(s1, 11, 0) in
  let s2 = iterate(packbits_step, 64, s1, buf_len) in
  let pos = ints_get(s2, 8, 0) in
  let dec = ints_get(s2, 9, 0) in
  let err = ints_get(s2, 10, 0) in
  let rem = dec - (dec / 72) * 72 in
  let rc =
    buf_len < 512 ? 1 :
    is_valid_ver(s2) == 0 ? 2 :
    bad_pad == 1 ? 3 :
    err != 0 ? err :
    pos != buf_len ? 6 :
    rem != 0 ? 7 : 0 in
  ints_set(s2, 12, rc);

fn zero_buf_step(s: ints, i: int, _p: int) -> ints = ints_set(s, 16 + i, 0);

fn set_pb(s: ints, off: int, v: int) -> ints = ints_set(s, 16 + 512 + off, v & 255);

fn build_hdr(s: ints, ver: int) -> ints =
  let s1 = iterate(zero_buf_step, 576, s, 0) in
  let s2 = ints_set(s1, 16 + 3, ver) in
  ints_set(ints_set(s2, 16 + 4, 170), 16 + 5, 85);

fn build_vec(s: ints, vid: int) -> ints =
  let h2 = build_hdr(s, 2) in
  vid == 0 ? build_hdr(s, 0) :
  vid == 1 ? h2 :
  vid == 2 ? build_hdr(s, 3) :
  vid == 3 ? set_pb(set_pb(h2, 0, 185), 1, 255) :
  vid == 4 ? set_pb(set_pb(set_pb(h2, 0, 128), 1, 185), 2, 0) :
  vid == 5 ? set_pb(set_pb(set_pb(set_pb(h2, 0, 221), 1, 170), 2, 221), 3, 85) :
  vid == 6 ? set_pb(set_pb(h2, 0, 71), 1, 1) :
  vid == 7 ? set_pb(set_pb(set_pb(set_pb(h2, 0, 0), 1, 9), 2, 186), 3, 7) :
  vid == 8 ? set_pb(set_pb(set_pb(set_pb(h2, 0, 185), 1, 1), 2, 185), 3, 2) :
  vid == 9 ? set_pb(set_pb(h2, 0, 128), 1, 128) :
  vid == 10 ? ints_set(h2, 16 + 307, 255) :
  vid == 11 ? ints_set(build_hdr(s, 0), 16 + 4, 15) :
  vid == 12 ? set_pb(set_pb(build_hdr(s, 3), 0, 185), 1, 85) :
  vid == 13 ? set_pb(set_pb(set_pb(h2, 0, 128), 1, 185), 2, 127) :
  vid == 14 ? set_pb(set_pb(set_pb(h2, 0, 255), 1, 1), 2, 187) :
  vid == 15 ? set_pb(set_pb(set_pb(set_pb(set_pb(h2, 0, 1), 1, 9), 2, 8), 3, 187), 4, 1) :
  vid == 16 ? h2 :
  vid == 17 ? h2 :
  vid == 18 ? h2 :
  vid == 19 ? build_hdr(s, 1) :
  vid == 20 ? build_hdr(s, 4) :
  vid == 21 ? build_hdr(s, 255) :
  vid == 22 ? ints_set(h2, 16, 1) :
  vid == 23 ? ints_set(h2, 16 + 1, 1) :
  vid == 24 ? ints_set(h2, 16 + 2, 1) :
  vid == 25 ? ints_set(h2, 16 + 308, 1) :
  vid == 26 ? ints_set(h2, 16 + 400, 127) :
  vid == 27 ? ints_set(h2, 16 + 511, 255) :
  vid == 28 ? set_pb(h2, 0, 0) :
  vid == 29 ? set_pb(h2, 0, 10) :
  vid == 30 ? set_pb(h2, 0, 71) :
  vid == 31 ? set_pb(h2, 0, 127) :
  vid == 32 ? set_pb(h2, 0, 129) :
  vid == 33 ? set_pb(h2, 0, 185) :
  vid == 34 ? set_pb(h2, 0, 255) :
  vid == 35 ? set_pb(set_pb(h2, 0, 0), 1, 65) :
  vid == 36 ? set_pb(set_pb(h2, 0, 1), 1, 65) :
  vid == 37 ? set_pb(set_pb(h2, 0, 70), 1, 65) :
  vid == 38 ? set_pb(set_pb(h2, 0, 184), 1, 0) :
  vid == 39 ? set_pb(set_pb(h2, 0, 186), 1, 0) :
  vid == 40 ? set_pb(set_pb(h2, 0, 255), 1, 0) :
  vid == 41 ? set_pb(set_pb(set_pb(h2, 0, 185), 1, 0), 2, 0) :
  vid == 42 ? set_pb(set_pb(set_pb(h2, 0, 185), 1, 0), 2, 129) :
  set_pb(set_pb(set_pb(h2, 0, 185), 1, 0), 2, 71);

fn vec_len(vid: int) -> int =
  vid < 3 ? 512 :
  vid == 3 ? 514 :
  vid == 4 ? 515 :
  vid == 5 ? 516 :
  vid == 6 ? 585 :
  vid == 7 ? 516 :
  vid == 8 ? 516 :
  vid == 9 ? 514 :
  vid < 12 ? 512 :
  vid == 12 ? 514 :
  vid == 13 ? 515 :
  vid == 14 ? 516 :
  vid == 15 ? 517 :
  vid == 16 ? 0 :
  vid == 17 ? 100 :
  vid == 18 ? 511 :
  vid < 28 ? 512 :
  vid < 35 ? 513 :
  vid == 35 ? 514 :
  vid == 36 ? 515 :
  vid == 37 ? 584 :
  vid < 41 ? 514 :
  vid == 41 ? 515 : 515;

fn vec_expect(vid: int) -> int =
  vid < 16 ? 0 :
  vid < 19 ? 1 :
  vid < 25 ? 2 :
  vid < 28 ? 3 :
  vid < 32 ? 4 :
  vid < 35 ? 5 :
  vid < 41 ? 7 :
  vid == 41 ? 4 :
  vid == 42 ? 5 : 4;

fn run_vec(s: ints, vid: int, _p: int) -> ints =
  let s1 = build_vec(s, vid) in
  let s2 = validate_mac(s1, vec_len(vid)) in
  let got = ints_get(s2, 12, 0) in
  let exp = vec_expect(vid) in
  let ok = got == exp ? 1 : 0 in
  let s3 = ints_set(s2, 700 + vid, got) in
  let p = ints_get(s3, 1, 0) in
  let f = ints_get(s3, 2, 0) in
  let s4 = ints_set(s3, 1, p + ok) in
  ints_set(s4, 2, f + (1 - ok));

fn main(s: ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, 0, 1296122704), 1, 0), 2, 0) in
  let s1 = iterate(run_vec, 44, s0, 0) in
  let p = ints_get(s1, 1, 0) in
  let f = ints_get(s1, 2, 0) in
  let all_ok = (p == 44 ? (f == 0 ? 1 : 0) : 0) in
  ints_set(ints_set(s1, 3, 44), 4, all_ok);
