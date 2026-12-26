// Canon CIFF (.CRW) "HEAPCCDR" header & root directory bounds validator
// Standalone Pure-GS zero-libc ELF64 self-test gate (44/44 vectors)
// Magic: 0x43494646 ("CIFF" = 1128875590)
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_byte(s:ints, i:int, _p:int) -> ints = w(s, 128 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_byte, 512, s, 0);

fn put_sig(s:ints) -> ints =
  let s1 = w(s, 128 + 6, 72) in
  let s2 = w(s1, 128 + 7, 69) in
  let s3 = w(s2, 128 + 8, 65) in
  let s4 = w(s3, 128 + 9, 80) in
  let s5 = w(s4, 128 + 10, 67) in
  let s6 = w(s5, 128 + 11, 67) in
  let s7 = w(s6, 128 + 12, 68) in
  w(s7, 128 + 13, 82);

fn put_u16_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 128 + off, v % 256) in
  w(s1, 128 + off + 1, (v / 256) % 256);

fn put_u16_be(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 128 + off, (v / 256) % 256) in
  w(s1, 128 + off + 1, v % 256);

fn put_u32_le(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 128 + off, v % 256) in
  let s2 = w(s1, 128 + off + 1, (v / 256) % 256) in
  let s3 = w(s2, 128 + off + 2, (v / 65536) % 256) in
  w(s3, 128 + off + 3, (v / 16777216) % 128);

fn put_u32_be(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, 128 + off, (v / 16777216) % 128) in
  let s2 = w(s1, 128 + off + 1, (v / 65536) % 256) in
  let s3 = w(s2, 128 + off + 2, (v / 256) % 256) in
  w(s3, 128 + off + 3, v % 256);

fn put_u16(s:ints, off:int, v:int, is_le:int) -> ints =
  (is_le == 1) ? put_u16_le(s, off, v) : put_u16_be(s, off, v);

fn put_u32(s:ints, off:int, v:int, is_le:int) -> ints =
  (is_le == 1) ? put_u32_le(s, off, v) : put_u32_be(s, off, v);

fn clamp_off(off:int) -> int =
  (off < 0) ? 0 : ((off > 507) ? 507 : off);

fn clamp_b(off:int) -> int =
  (off < 0) ? 0 : ((off > 511) ? 511 : off);

fn rb(s:ints, off:int) -> int =
  r(s, 128 + clamp_b(off));

fn read_u16(s:ints, off:int, is_le:int) -> int =
  let c = clamp_off(off) in
  let b0 = rb(s, c) in
  let b1 = rb(s, c + 1) in
  (is_le == 1) ? (b0 + (b1 * 256)) : ((b0 * 256) + b1);

fn read_u32_safe(s:ints, off:int, is_le:int) -> int =
  let c = clamp_off(off) in
  let b0 = rb(s, c) in
  let b1 = rb(s, c + 1) in
  let b2 = rb(s, c + 2) in
  let b3 = rb(s, c + 3) in
  (is_le == 1) ?
    (b0 + (b1 * 256) + (b2 * 65536) + ((b3 % 128) * 16777216)) :
    (((b0 % 128) * 16777216) + (b1 * 65536) + (b2 * 256) + b3);

fn u32_no_bit31(s:ints, off:int, is_le:int) -> int =
  let c = clamp_off(off) in
  let b_hi = (is_le == 1) ? rb(s, c + 3) : rb(s, c) in
  (b_hi < 128) ? 1 : 0;

fn check_sig(s:ints) -> int =
  ((rb(s, 6) == 72) && (rb(s, 7) == 69) && (rb(s, 8) == 65) && (rb(s, 9) == 80) &&
   (rb(s, 10) == 67) && (rb(s, 11) == 67) && (rb(s, 12) == 68) && (rb(s, 13) == 82)) ? 1 : 0;

fn check_ver(s:ints, is_le:int) -> int =
  let b0 = rb(s, 14) in
  let b1 = rb(s, 15) in
  let b2 = rb(s, 16) in
  let b3 = rb(s, 17) in
  let le_ok = (((b0 == 2) || (b0 == 3)) && (b1 == 0) && (b2 == 1) && (b3 == 0)) ? 1 : 0 in
  let be_ok = ((b0 == 0) && (b1 == 1) && (b2 == 0) && ((b3 == 2) || (b3 == 3))) ? 1 : 0 in
  (is_le == 1) ? le_ok : be_ok;

// Returns 0 if valid Canon CIFF header + root directory, 1 if invalid
fn validate_ciff(s:ints, buf_len:int) -> int =
  let len_ok = ((buf_len >= 32) && (buf_len <= 512)) ? 1 : 0 in
  let bo0 = rb(s, 0) in
  let bo1 = rb(s, 1) in
  let is_le = ((bo0 == 73) && (bo1 == 73)) ? 1 : 0 in
  let is_be = ((bo0 == 77) && (bo1 == 77)) ? 1 : 0 in
  let bo_ok = ((is_le == 1) || (is_be == 1)) ? 1 : 0 in
  let sig_ok = check_sig(s) in
  let ver_ok = check_ver(s, is_le) in
  let hdr_hi_ok = u32_no_bit31(s, 2, is_le) in
  let hdr_len = read_u32_safe(s, 2, is_le) in
  let hdr_ok = ((hdr_hi_ok == 1) && (hdr_len >= 26) && (hdr_len < buf_len)) ? 1 : 0 in
  let tail_off = (buf_len >= 4) ? (buf_len - 4) : 0 in
  let dir_hi_ok = u32_no_bit31(s, tail_off, is_le) in
  let dir_off = read_u32_safe(s, tail_off, is_le) in
  let dir_ok = ((dir_hi_ok == 1) && (dir_off >= hdr_len) && (dir_off < tail_off)) ? 1 : 0 in
  let entry_cnt = read_u16(s, dir_off, is_le) in
  let tbl_ok = ((dir_off + 2 + (entry_cnt * 10)) <= buf_len) ? 1 : 0 in
  ((len_ok == 1) && (bo_ok == 1) && (sig_ok == 1) && (ver_ok == 1) &&
   (hdr_ok == 1) && (dir_ok == 1) && (tbl_ok == 1)) ? 0 : 1;

fn build_valid(s:ints, is_le:int, ver_lo:int, hdr_len:int, buf_len:int, dir_off:int, entry_cnt:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = w(s1, 128 + 0, (is_le == 1) ? 73 : 77) in
  let s3 = w(s2, 128 + 1, (is_le == 1) ? 73 : 77) in
  let s4 = put_u32(s3, 2, hdr_len, is_le) in
  let s5 = put_sig(s4) in
  let s6 = put_u32(s5, 14, 65536 + ver_lo, is_le) in
  let s7 = put_u16(s6, dir_off, entry_cnt, is_le) in
  put_u32(s7, buf_len - 4, dir_off, is_le);

fn build_resv_nz(s:ints, is_le:int) -> ints =
  let s1 = build_valid(s, is_le, 2, 26, 48, 26, 2) in
  let s2 = w(s1, 128 + 18, 170) in
  let s3 = w(s2, 128 + 19, 85) in
  w(s3, 128 + 25, 255);

fn build_bo(s:ints, b0:int, b1:int) -> ints =
  let s1 = build_valid(s, 1, 2, 26, 48, 26, 1) in
  let s2 = w(s1, 128 + 0, b0) in
  w(s2, 128 + 1, b1);

fn build_bad_sig(s:ints, off:int, val:int) -> ints =
  let s1 = build_valid(s, 1, 2, 26, 48, 26, 1) in
  w(s1, 128 + off, val);

fn build_bad_ver(s:ints, is_le:int, v:int) -> ints =
  let s1 = build_valid(s, is_le, 2, 26, 48, 26, 1) in
  put_u32(s1, 14, v, is_le);

fn build_hdr_bit31(s:ints, is_le:int) -> ints =
  let s1 = build_valid(s, is_le, 2, 26, 48, 26, 1) in
  w(s1, 128 + ((is_le == 1) ? 5 : 2), 128);

fn build_dir_bit31(s:ints, is_le:int) -> ints =
  let s1 = build_valid(s, is_le, 2, 26, 48, 26, 1) in
  w(s1, 128 + 44 + ((is_le == 1) ? 3 : 0), 128);

fn rec_test(s:ints, idx:int, actual:int, expected:int) -> ints =
  let ok = (actual == expected) ? 1 : 0 in
  let s1 = w(s, 1024 + idx, ok) in
  w(s1, 1100 + idx, actual);

fn run_pos(s:ints, idx:int) -> ints =
  let is_le =
    ((idx == 2) || (idx == 3) || (idx == 5) || (idx == 7) || (idx == 10) || (idx == 12) || (idx == 15)) ? 0 : 1
  in
  let ver_lo =
    ((idx == 1) || (idx == 3) || (idx == 7) || (idx == 9) || (idx == 12)) ? 3 : 2
  in
  let hdr_len =
    ((idx == 4) || (idx == 5)) ? 32 :
    (((idx == 11) || (idx == 12)) ? 40 : 26)
  in
  let buf_len =
    ((idx == 4) || (idx == 5) || (idx == 9) || (idx == 10)) ? 64 :
    (((idx == 6) || (idx == 7)) ? 38 :
    ((idx == 8) ? 32 :
    (((idx == 11) || (idx == 12)) ? 128 :
    ((idx == 13) ? 256 : 48))))
  in
  let dir_off =
    ((idx == 4) || (idx == 5)) ? 32 :
    (((idx == 9) || (idx == 10)) ? 28 :
    (((idx == 11) || (idx == 12)) ? 80 :
    ((idx == 13) ? 200 : 26)))
  in
  let ent =
    ((idx == 4) || (idx == 5) || (idx == 14) || (idx == 15)) ? 2 :
    (((idx == 9) || (idx == 10)) ? 3 :
    (((idx == 11) || (idx == 12)) ? 4 :
    ((idx == 13) ? 5 :
    ((idx == 8) ? 0 : 1))))
  in
  let b = ((idx == 14) || (idx == 15)) ? build_resv_nz(s, is_le) : build_valid(s, is_le, ver_lo, hdr_len, buf_len, dir_off, ent) in
  rec_test(b, idx, validate_ciff(b, buf_len), 0);

fn run_neg_hdr(s:ints, idx:int) -> ints =
  let b = build_valid(s, 1, 2, 26, 48, 26, 1) in
  let b1 =
    (idx == 21) ? build_bo(b, 73, 88) :
    ((idx == 22) ? build_bo(b, 77, 73) :
    ((idx == 23) ? build_bo(b, 0, 0) :
    ((idx == 24) ? build_bad_sig(b, 13, 88) :
    ((idx == 25) ? build_bad_sig(b, 10, 88) :
    ((idx == 26) ? build_bad_sig(b, 6, 104) :
    ((idx == 27) ? build_bad_ver(b, 1, 65537) :
    ((idx == 28) ? build_bad_ver(b, 0, 65540) :
    ((idx == 29) ? build_bad_ver(b, 1, 131074) : b))))))))
  in
  let len =
    (idx == 16) ? 0 :
    ((idx == 17) ? 16 :
    ((idx == 18) ? 25 :
    ((idx == 19) ? 26 :
    ((idx == 20) ? 31 : 48))))
  in
  rec_test(b1, idx, validate_ciff(b1, len), 1);

fn run_neg_dir(s:ints, idx:int) -> ints =
  let is_le = ((idx == 34) || (idx == 39) || (idx == 41)) ? 0 : 1 in
  let hdr_len =
    (idx == 30) ? 25 :
    ((idx == 31) ? 48 :
    ((idx == 32) ? 58 :
    ((idx == 35) ? 30 : 26)))
  in
  let dir_off =
    (idx == 36) ? 44 :
    ((idx == 37) ? 48 :
    ((idx == 40) ? 37 :
    ((idx == 41) ? 28 : 26)))
  in
  let ent =
    ((idx == 36) || (idx == 37)) ? 0 :
    ((idx == 41) ? 2 :
    ((idx == 42) ? 65535 : 1))
  in
  let b =
    ((idx == 33) || (idx == 34)) ? build_hdr_bit31(s, is_le) :
    (((idx == 38) || (idx == 39)) ? build_dir_bit31(s, is_le) :
    build_valid(s, is_le, 2, hdr_len, 48, dir_off, ent))
  in
  let len = (idx == 43) ? 513 : 48 in
  rec_test(b, idx, validate_ciff(b, len), 1);

fn run_one(s:ints, idx:int, _p:int) -> ints =
  (idx < 16) ? run_pos(s, idx) : ((idx < 30) ? run_neg_hdr(s, idx) : run_neg_dir(s, idx));

fn agg_step(s:ints, idx:int, _p:int) -> ints =
  let ok = r(s, 1024 + idx) in
  let passed = r(s, 1) + ok in
  let ff = r(s, 3) in
  let new_ff = ((ok == 0) && (ff == -1)) ? idx : ff in
  let g1 = r(s, 4) + ((idx < 16) ? ok : 0) in
  let g2 = r(s, 5) + (((idx >= 16) && (idx < 30)) ? ok : 0) in
  let g3 = r(s, 6) + ((idx >= 30) ? ok : 0) in
  let s1 = w(s, 1, passed) in
  let s2 = w(s1, 3, new_ff) in
  let s3 = w(s2, 4, g1) in
  let s4 = w(s3, 5, g2) in
  w(s4, 6, g3);

fn main(s:ints) -> ints =
  let s0 = iterate(run_one, 44, s, 0) in
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 44) in
  let s3 = w(s2, 3, -1) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  let s6 = w(s5, 6, 0) in
  let s7 = iterate(agg_step, 44, s6, 0) in
  let overall = (r(s7, 1) == 44) ? 1 : 0 in
  let s8 = w(s7, 0, overall) in
  w(s8, 7, 1128875590);
