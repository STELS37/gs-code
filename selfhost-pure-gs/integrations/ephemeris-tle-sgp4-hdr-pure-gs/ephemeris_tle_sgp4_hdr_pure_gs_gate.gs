// NORAD Two-Line Element set (.TLE) strict column layout, catalog ID & mod-10 checksum validator
// Standalone Pure-GS zero-libc ELF64 self-test gate (44/44 vectors)
// Magic: 0x544C4531 ("TLE1" = 1414284593)
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_byte(s:ints, i:int, _p:int) -> ints = w(s, 128 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_byte, 256, s, 0);

fn rb(s:ints, off:int) -> int =
  let c = (off < 0) ? 0 : ((off > 255) ? 255 : off) in
  r(s, 128 + c);

fn wb(s:ints, off:int, v:int) -> ints = w(s, 128 + off, v);

fn is_dig(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;

fn csum_contrib(c:int) -> int =
  (is_dig(c) == 1) ? (c - 48) : ((c == 45) ? 1 : 0);

fn csum_step(s:ints, i:int, _p:int) -> ints =
  let base = r(s, 72) in
  let c = rb(s, base + i) in
  w(s, 73, r(s, 73) + csum_contrib(c));

fn calc_csum_into(s:ints, base:int) -> ints =
  let s1 = w(s, 72, base) in
  let s2 = w(s1, 73, 0) in
  iterate(csum_step, 68, s2, 0);

fn parse_sp3(s:ints, off:int) -> int =
  let c0 = rb(s, off) in
  let c1 = rb(s, off + 1) in
  let c2 = rb(s, off + 2) in
  let d0_ok = ((c0 == 32) || (is_dig(c0) == 1)) ? 1 : 0 in
  let d1_ok = (((c1 == 32) && (c0 == 32)) || (is_dig(c1) == 1)) ? 1 : 0 in
  let d2_ok = is_dig(c2) in
  let v0 = (c0 == 32) ? 0 : (c0 - 48) in
  let v1 = (c1 == 32) ? 0 : (c1 - 48) in
  let v2 = c2 - 48 in
  ((d0_ok == 1) && (d1_ok == 1) && (d2_ok == 1)) ? ((v0 * 100) + (v1 * 10) + v2) : -1;

fn parse_d3(s:ints, off:int) -> int =
  let c0 = rb(s, off) in
  let c1 = rb(s, off + 1) in
  let c2 = rb(s, off + 2) in
  ((is_dig(c0) == 1) && (is_dig(c1) == 1) && (is_dig(c2) == 1)) ?
    (((c0 - 48) * 100) + ((c1 - 48) * 10) + (c2 - 48)) : -1;

fn all_dig5(s:ints, off:int) -> int =
  ((is_dig(rb(s, off)) == 1) && (is_dig(rb(s, off + 1)) == 1) &&
   (is_dig(rb(s, off + 2)) == 1) && (is_dig(rb(s, off + 3)) == 1) &&
   (is_dig(rb(s, off + 4)) == 1)) ? 1 : 0;

fn all_dig7(s:ints, off:int) -> int =
  ((all_dig5(s, off) == 1) && (is_dig(rb(s, off + 5)) == 1) && (is_dig(rb(s, off + 6)) == 1)) ? 1 : 0;

fn frac4_zero(s:ints, off:int) -> int =
  ((rb(s, off) == 48) && (rb(s, off + 1) == 48) &&
   (rb(s, off + 2) == 48) && (rb(s, off + 3) == 48)) ? 1 : 0;

fn rec_line_finish(s:ints, nl:int, start:int, len:int) -> ints =
  let s1 = (nl == 0) ? w(w(s, 68, start), 69, len) : s in
  let s2 = (nl == 1) ? w(w(s1, 70, start), 71, len) : s1 in
  let s3 = (nl == 2) ? w(w(s2, 74, start), 75, len) : s2 in
  w(s3, 65, nl + 1);

fn split_step(s:ints, i:int, _p:int) -> ints =
  let blen = r(s, 67) in
  let active = (i < blen) ? 1 : 0 in
  let skip = r(s, 76) in
  let c = rb(s, i) in
  let nl = r(s, 65) in
  let st = r(s, 64) in
  let is_cr = ((active == 1) && (c == 13)) ? 1 : 0 in
  let is_lf = ((active == 1) && (c == 10)) ? 1 : 0 in
  let skip_this = ((is_lf == 1) && (skip == 1)) ? 1 : 0 in
  let do_end = ((active == 1) && ((is_cr == 1) || ((is_lf == 1) && (skip == 0)))) ? 1 : 0 in
  let s1 = (do_end == 1) ? rec_line_finish(s, nl, st, i - st) : s in
  let s2 = ((do_end == 1) || (skip_this == 1)) ? w(s1, 64, i + 1) : s1 in
  let s3 = w(s2, 76, is_cr) in
  let is_eof = (i == (blen - 1)) ? 1 : 0 in
  let tail_ok = ((is_eof == 1) && (do_end == 0) && (skip_this == 0)) ? 1 : 0 in
  (tail_ok == 1) ? rec_line_finish(s3, r(s3, 65), r(s3, 64), blen - r(s3, 64)) : s3;

fn check_title(s:ints, off:int, len:int) -> int =
  ((len >= 1) && (len <= 24) && (rb(s, off) >= 32) && (rb(s, off) <= 126)) ? 1 : 0;

fn init_split(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 64, 0) in
  let s1 = w(s0, 65, 0) in
  let s2 = w(s1, 66, 0) in
  let s3 = w(s2, 67, buf_len) in
  let s4 = w(s3, 68, 0) in
  let s5 = w(s4, 69, 0) in
  let s6 = w(s5, 70, 0) in
  let s7 = w(s6, 71, 0) in
  let s8 = w(s7, 74, 0) in
  let s9 = w(s8, 75, 0) in
  w(s9, 76, 0);

fn eval_and_rec(s:ints, idx:int, buf_len:int, expected:int) -> ints =
  let len_ok = ((buf_len >= 139) && (buf_len <= 256)) ? 1 : 0 in
  let s1 = init_split(s, buf_len) in
  let s2 = iterate(split_step, 256, s1, 0) in
  let nl = r(s2, 65) in
  let is_3 = (nl == 3) ? 1 : 0 in
  let nl_ok = ((nl == 2) || (nl == 3)) ? 1 : 0 in
  let l1_off = (is_3 == 1) ? r(s2, 70) : r(s2, 68) in
  let l1_len = (is_3 == 1) ? r(s2, 71) : r(s2, 69) in
  let l2_off = (is_3 == 1) ? r(s2, 74) : r(s2, 70) in
  let l2_len = (is_3 == 1) ? r(s2, 75) : r(s2, 71) in
  let t_ok = (is_3 == 1) ? check_title(s2, r(s2, 68), r(s2, 69)) : 1 in
  let l_ok = ((l1_len == 69) && (l2_len == 69)) ? 1 : 0 in
  let l1_hdr = ((rb(s2, l1_off) == 49) && (rb(s2, l1_off + 1) == 32)) ? 1 : 0 in
  let cls = rb(s2, l1_off + 7) in
  let cls_ok = ((cls == 85) || (cls == 67) || (cls == 83)) ? 1 : 0 in
  let cat_ok = ((all_dig5(s2, l1_off + 2) == 1) && (all_dig5(s2, l2_off + 2) == 1) &&
    (rb(s2, l1_off + 2) == rb(s2, l2_off + 2)) &&
    (rb(s2, l1_off + 3) == rb(s2, l2_off + 3)) &&
    (rb(s2, l1_off + 4) == rb(s2, l2_off + 4)) &&
    (rb(s2, l1_off + 5) == rb(s2, l2_off + 5)) &&
    (rb(s2, l1_off + 6) == rb(s2, l2_off + 6))) ? 1 : 0 in
  let eday = parse_d3(s2, l1_off + 20) in
  let eday_ok = ((eday >= 1) && (eday <= 366) && (rb(s2, l1_off + 23) == 46)) ? 1 : 0 in
  let l2_hdr = ((rb(s2, l2_off) == 50) && (rb(s2, l2_off + 1) == 32)) ? 1 : 0 in
  let incl = parse_sp3(s2, l2_off + 8) in
  let incl_ok = ((incl >= 0) && (incl <= 180) && (rb(s2, l2_off + 11) == 46) &&
    ((incl < 180) || (frac4_zero(s2, l2_off + 12) == 1))) ? 1 : 0 in
  let raan = parse_sp3(s2, l2_off + 17) in
  let raan_ok = ((raan >= 0) && (raan <= 359) && (rb(s2, l2_off + 20) == 46)) ? 1 : 0 in
  let ecc_ok = all_dig7(s2, l2_off + 26) in
  let argp = parse_sp3(s2, l2_off + 34) in
  let argp_ok = ((argp >= 0) && (argp <= 359) && (rb(s2, l2_off + 37) == 46)) ? 1 : 0 in
  let ma = parse_sp3(s2, l2_off + 43) in
  let ma_ok = ((ma >= 0) && (ma <= 359) && (rb(s2, l2_off + 46) == 46)) ? 1 : 0 in
  let s3 = calc_csum_into(s2, l1_off) in
  let c1_exp = r(s3, 73) % 10 in
  let c1_act = rb(s3, l1_off + 68) in
  let c1_ok = ((is_dig(c1_act) == 1) && ((c1_act - 48) == c1_exp)) ? 1 : 0 in
  let s4 = calc_csum_into(s3, l2_off) in
  let c2_exp = r(s4, 73) % 10 in
  let c2_act = rb(s4, l2_off + 68) in
  let c2_ok = ((is_dig(c2_act) == 1) && ((c2_act - 48) == c2_exp)) ? 1 : 0 in
  let valid = ((len_ok == 1) && (nl_ok == 1) && (t_ok == 1) && (l_ok == 1) &&
    (l1_hdr == 1) && (cls_ok == 1) && (cat_ok == 1) && (eday_ok == 1) &&
    (l2_hdr == 1) && (incl_ok == 1) && (raan_ok == 1) && (ecc_ok == 1) &&
    (argp_ok == 1) && (ma_ok == 1) && (c1_ok == 1) && (c2_ok == 1)) ? 1 : 0 in
  let actual = (valid == 1) ? 0 : 1 in
  let ok = (actual == expected) ? 1 : 0 in
  let s5 = w(s4, 1024 + idx, ok) in
  w(s5, 1100 + idx, actual);

fn fill_sp(s:ints, i:int, base:int) -> ints = wb(s, base + i, 32);

fn put_l1(s:ints, off:int) -> ints =
  let s0 = iterate(fill_sp, 69, s, off) in
  let s1 = wb(wb(s0, off + 0, 49), off + 1, 32) in
  let s2 = wb(wb(wb(wb(wb(s1, off + 2, 50), off + 3, 53), off + 4, 53), off + 5, 52), off + 6, 52) in
  let s3 = wb(s2, off + 7, 85) in
  let s4 = wb(wb(wb(wb(s3, off + 20, 48), off + 21, 48), off + 22, 49), off + 23, 46) in
  wb(wb(s4, off + 33, 45), off + 44, 45);

fn put_l2(s:ints, off:int) -> ints =
  let s0 = iterate(fill_sp, 69, s, off) in
  let s1 = wb(wb(s0, off + 0, 50), off + 1, 32) in
  let s2 = wb(wb(wb(wb(wb(s1, off + 2, 50), off + 3, 53), off + 4, 53), off + 5, 52), off + 6, 52) in
  let s3 = wb(wb(wb(wb(s2, off + 8, 32), off + 9, 53), off + 10, 49), off + 11, 46) in
  let s4 = wb(wb(wb(wb(s3, off + 12, 54), off + 13, 52), off + 14, 49), off + 15, 54) in
  let s5 = wb(wb(wb(wb(s4, off + 17, 50), off + 18, 52), off + 19, 55), off + 20, 46) in
  let s6 = wb(wb(wb(wb(wb(wb(wb(s5, off + 26, 48), off + 27, 48), off + 28, 48), off + 29, 54), off + 30, 55), off + 31, 48), off + 32, 51) in
  let s7 = wb(wb(wb(wb(s6, off + 34, 49), off + 35, 51), off + 36, 48), off + 37, 46) in
  wb(wb(wb(wb(s7, off + 43, 51), off + 44, 50), off + 45, 53), off + 46, 46);

fn fix_csum(s:ints, off:int) -> ints =
  let s1 = calc_csum_into(s, off) in
  wb(s1, off + 68, 48 + (r(s1, 73) % 10));

fn set_d3(s:ints, off:int, a:int, b:int, c:int) -> ints =
  wb(wb(wb(s, off, a), off + 1, b), off + 2, c);

fn setup_base(s:ints, mode:int, tlen:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = (mode == 2) ? wb(wb(wb(iterate(fill_sp, tlen, s1, 0), 0, 73), 1, 83), 2, 83) : s1 in
  let s3 = (mode == 2) ? wb(s2, tlen, 10) : s2 in
  let l1 = (mode == 2) ? (tlen + 1) : 0 in
  let l2 = (mode == 1) ? 71 : (l1 + 70) in
  let s4 = put_l1(s3, l1) in
  let s5 = (mode == 1) ? wb(wb(s4, 69, 13), 70, 10) : wb(s4, l1 + 69, 10) in
  let s6 = put_l2(s5, l2) in
  (mode == 1) ? wb(wb(s6, 140, 13), 141, 10) : s6;

fn bump_csum(s:ints, off:int) -> ints =
  let cur = rb(s, off + 68) in
  wb(s, off + 68, 48 + (((cur - 48) + 1) % 10));

fn run_one(s:ints, idx:int, _p:int) -> ints =
  let mode = (idx == 1) ? 1 : (((idx == 3) || (idx == 4) || (idx == 27)) ? 2 : 0) in
  let tlen = (idx == 3) ? 6 : ((idx == 4) ? 24 : 25) in
  let l1 = (mode == 2) ? (tlen + 1) : 0 in
  let l2 = (mode == 1) ? 71 : (l1 + 70) in
  let s0 = setup_base(s, mode, tlen) in
  // Apply positive tweaks
  let s1 =
    (idx == 2) ? wb(s0, 139, 10) :
    ((idx == 5) ? wb(s0, 7, 67) :
    ((idx == 6) ? wb(s0, 7, 83) :
    ((idx == 7) ? set_d3(s0, 20, 48, 48, 49) :
    ((idx == 8) ? set_d3(s0, 20, 51, 54, 54) :
    ((idx == 9) ? set_d3(s0, 78, 32, 32, 48) :
    ((idx == 10) ? set_d3(s0, 78, 32, 57, 56) :
    ((idx == 11) ? wb(wb(wb(wb(set_d3(s0, 78, 49, 56, 48), 82, 48), 83, 48), 84, 48), 85, 48) :
    ((idx == 12) ? set_d3(s0, 87, 51, 53, 57) :
    ((idx == 13) ? set_d3(s0, 104, 32, 32, 48) :
    ((idx == 14) ? set_d3(s0, 113, 51, 53, 57) :
    ((idx == 15) ? wb(wb(s0, 53, 45), 54, 45) : s0)))))))))))
  in
  // Apply negative tweaks
  let s2 =
    (idx == 20) ? wb(s1, 0, 51) :
    ((idx == 21) ? wb(s1, 1, 88) :
    ((idx == 22) ? wb(s1, 7, 88) :
    ((idx == 23) ? wb(s1, 2, 65) :
    ((idx == 24) ? set_d3(s1, 20, 48, 48, 48) :
    ((idx == 25) ? set_d3(s1, 20, 51, 54, 55) :
    ((idx == 28) ? wb(wb(s1, 139, 10), 140, 88) :
    ((idx == 29) ? wb(s1, 23, 32) :
    ((idx == 32) ? wb(s1, 70, 49) :
    ((idx == 33) ? wb(s1, 72, 57) :
    ((idx == 35) ? set_d3(s1, 78, 49, 56, 49) :
    ((idx == 36) ? wb(set_d3(s1, 78, 49, 56, 48), 85, 49) :
    ((idx == 37) ? set_d3(s1, 87, 51, 54, 48) :
    ((idx == 38) ? set_d3(s1, 104, 51, 54, 48) :
    ((idx == 39) ? set_d3(s1, 113, 51, 54, 48) :
    ((idx == 40) ? wb(s1, 96, 88) :
    ((idx == 41) ? wb(s1, 81, 32) :
    ((idx == 42) ? wb(s1, 90, 32) :
    ((idx == 43) ? wb(s1, 116, 32) : s1))))))))))))))))))
  in
  // Compute valid checksums once
  let s3 = fix_csum(fix_csum(s2, l1), l2) in
  // Corrupt checksums for cases 26 and 34
  let s4 = (idx == 26) ? bump_csum(s3, l1) : ((idx == 34) ? bump_csum(s3, l2) : s3) in
  let len =
    (idx == 1) ? 142 :
    ((idx == 2) ? 140 :
    ((idx == 3) ? 146 :
    ((idx == 4) ? 164 :
    ((idx == 16) ? 0 :
    ((idx == 17) ? 68 :
    ((idx == 18) ? 70 :
    ((idx == 19) ? 69 :
    ((idx == 27) ? 165 :
    ((idx == 28) ? 141 :
    ((idx == 30) ? 138 :
    ((idx == 31) ? 140 : 139)))))))))))
  in
  let exp = (idx < 16) ? 0 : 1 in
  eval_and_rec(s4, idx, len, exp);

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
  w(s8, 7, 1414284593);
