// GS-CODE-PURE-GS-PSX-TIM2-TM2-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for PlayStation 2
// TIM2 (.tm2) texture container 16-byte file header and 48-byte picture headers.
//
// Region layout (8192 ints):
//   0..1023   : synthetic TIM2 container buffer (16B hdr + up to 16 * 48B pic hdrs)
//   6000..6006: scratch slots (err, last_pic_cnt, last_total_sz, res_bad, pic_err, buf_len, pic_cnt)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_pic_cnt,
//               last_total_sz, 0x54494D32]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn le16(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256);

fn le32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off + 3) >= 128) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  rb(s, off) + (rb(s, off + 1) * 256) + (rb(s, off + 2) * 65536) + (rb(s, off + 3) * 16777216);

fn w_le16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  wb(s1, off + 1, (v / 256) & 255);

fn w_le32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, v & 255) in
  let s2 = wb(s1, off + 1, (v / 256) & 255) in
  let s3 = wb(s2, off + 2, (v / 65536) & 255) in
  wb(s3, off + 3, (v / 16777216) & 255);

// Exact 4-byte ASCII magic "TIM2" (0x54 0x49 0x4D 0x32)
fn is_tim2_magic(s:ints) -> int =
  ((rb(s, 0) == 84) && (rb(s, 1) == 73) && (rb(s, 2) == 77) && (rb(s, 3) == 50)) ? 1 : 0;

// Flat iterate step: check reserved bytes 0x08..0x0F are all 0
fn res_step(s:ints, i:int, _arg:int) -> ints =
  let prev = rs(s, 6003) in
  let cur = rb(s, 8 + i) in
  let bad = (cur != 0) ? 1 : prev in
  ws(s, 6003, bad);

// Validate one 48-byte TIM2 picture header at offset `off`
// Returns 0 if valid, 1 if truncated, 7 if bad field, 8 if size overflow/bounds
fn check_pic_at(s:ints, off:int, buf_len:int) -> int =
  let trunc = ((off + 48) > buf_len) ? 1 : 0 in
  let hi_bad = ((le32_hi_bad(s, off) != 0) || (le32_hi_bad(s, off + 4) != 0) || (le32_hi_bad(s, off + 8) != 0)) ? 1 : 0 in
  let total_sz = (hi_bad == 0) ? le32_pos(s, off) : 0 in
  let clut_sz = (hi_bad == 0) ? le32_pos(s, off + 4) : 0 in
  let img_sz = (hi_bad == 0) ? le32_pos(s, off + 8) : 0 in
  let hdr_sz = le16(s, off + 12) in
  let pfmt = rb(s, off + 16) in
  let mip = rb(s, off + 17) in
  let itype = rb(s, off + 19) in
  let iw = le16(s, off + 20) in
  let ih = le16(s, off + 22) in
  let fld_bad = ((hi_bad != 0) || (total_sz <= 0) || (hdr_sz < 48) || (pfmt != 0) ||
                 (mip < 1) || (itype < 1) || (itype > 5) ||
                 (iw < 1) || (iw > 4096) || (ih < 1) || (ih > 4096)) ? 1 : 0 in
  let rem1 = (hdr_sz <= total_sz) ? (total_sz - hdr_sz) : (0 - 1) in
  let rem2 = ((rem1 >= 0) && (img_sz <= rem1)) ? (rem1 - img_sz) : (0 - 1) in
  let bnd_bad = ((rem2 < 0) || (clut_sz > rem2)) ? 1 : 0 in
  (trunc != 0) ? 1 : ((fld_bad != 0) ? 7 : ((bnd_bad != 0) ? 8 : 0));

// Flat iterate step: validate picture header `i` at off = 16 + i * 48 when i < pic_cnt
fn pic_step(s:ints, i:int, _arg:int) -> ints =
  let prev_err = rs(s, 6004) in
  let buf_len = rs(s, 6005) in
  let pcnt = rs(s, 6006) in
  let active = (i < pcnt) ? 1 : 0 in
  let off = 16 + (i * 48) in
  let cur_err = ((active != 0) && (prev_err == 0)) ? check_pic_at(s, off, buf_len) : prev_err in
  let tsz = ((active != 0) && (cur_err == 0) && ((off + 48) <= buf_len)) ? le32_pos(s, off) : 0 in
  let prev_tsz = rs(s, 6002) in
  let s1 = ws(s, 6004, cur_err) in
  ws(s1, 6002, ((active != 0) && (cur_err == 0)) ? tsz : prev_tsz);

// Full TIM2 validation
fn validate_tim2(s:ints, buf_len:int) -> ints =
  let s0 = ws(s, 6003, 0) in
  let s1 = ws(s0, 6004, 0) in
  let s2 = ws(s1, 6005, buf_len) in
  let s3 = ws(s2, 6002, 0) in
  let s4 = iterate(res_step, 8, s3, 0) in
  let mag_ok = (buf_len >= 16) ? is_tim2_magic(s4) : 0 in
  let ver = (buf_len >= 16) ? rb(s4, 4) : 0 in
  let fid = (buf_len >= 16) ? rb(s4, 5) : 99 in
  let pcnt = (buf_len >= 16) ? le16(s4, 6) : 0 in
  let res_bad = rs(s4, 6003) in
  let hdr_err =
    (buf_len < 16) ? 1 :
    (mag_ok == 0) ? 2 :
    (ver != 4) ? 3 :
    ((fid != 0) && (fid != 1)) ? 4 :
    ((pcnt < 1) || (pcnt > 16)) ? 5 :
    (res_bad != 0) ? 6 : 0 in
  let s5 = ws(s4, 6006, (hdr_err == 0) ? pcnt : 0) in
  let s6 = iterate(pic_step, 16, s5, 0) in
  let pe = rs(s6, 6004) in
  let final_err = (hdr_err != 0) ? hdr_err : pe in
  let s7 = ws(s6, 6000, final_err) in
  ws(s7, 6001, (final_err == 0) ? pcnt : 0);

// Zero helper
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);

// Write a valid 48-byte picture header at `off`
fn write_pic(s:ints, off:int, total_sz:int, clut_sz:int, img_sz:int, hdr_sz:int, clut_colors:int, mip:int, ctype:int, itype:int, iw:int, ih:int) -> ints =
  let s1 = w_le32(s, off, total_sz) in
  let s2 = w_le32(s1, off + 4, clut_sz) in
  let s3 = w_le32(s2, off + 8, img_sz) in
  let s4 = w_le16(s3, off + 12, hdr_sz) in
  let s5 = w_le16(s4, off + 14, clut_colors) in
  let s6 = wb(s5, off + 16, 0) in
  let s7 = wb(s6, off + 17, mip) in
  let s8 = wb(s7, off + 18, ctype) in
  let s9 = wb(s8, off + 19, itype) in
  let s10 = w_le16(s9, off + 20, iw) in
  w_le16(s10, off + 22, ih);

// Build valid 1-picture TIM2 header (64 bytes total)
fn build_base(s:ints) -> ints =
  let s0 = iterate(zero_step, 800, s, 0) in
  let s1 = wb(s0, 0, 84) in
  let s2 = wb(s1, 1, 73) in
  let s3 = wb(s2, 2, 77) in
  let s4 = wb(s3, 3, 50) in
  let s5 = wb(s4, 4, 4) in
  let s6 = wb(s5, 5, 0) in
  let s7 = w_le16(s6, 6, 1) in
  write_pic(s7, 16, 1104, 32, 1024, 48, 16, 1, 3, 4, 32, 32);

// Build valid N-picture TIM2 container (16 + N*48 bytes)
fn write_pic_idx(s:ints, i:int, _arg:int) -> ints =
  write_pic(s, 16 + (i * 48), 560, 0, 512, 48, 0, 1, 0, 3, 16, 16);

fn build_multi(s:ints, n:int) -> ints =
  let s0 = build_base(s) in
  let s1 = w_le16(s0, 6, n) in
  iterate(write_pic_idx, n, s1, 0);

// Record test case result into summary 7936..7943 and flag slot 7944 + tid
fn rec_case(s:ints, tid:int, buf_len:int, expect_err:int) -> ints =
  let sv = validate_tim2(s, buf_len) in
  let got = rs(sv, 6000) in
  let ok = (got == expect_err) ? 1 : 0 in
  let tot = rs(sv, 7936) in
  let pss = rs(sv, 7937) in
  let fll = rs(sv, 7938) in
  let okc = rs(sv, 7939) in
  let rjc = rs(sv, 7940) in
  let s1 = ws(sv, 7936, tot + 1) in
  let s2 = ws(s1, 7937, pss + ok) in
  let s3 = ws(s2, 7938, fll + (1 - ok)) in
  let s4 = ws(s3, 7939, okc + ((expect_err == 0) ? ok : 0)) in
  let s5 = ws(s4, 7940, rjc + ((expect_err != 0) ? ok : 0)) in
  ws(s5, 7944 + tid, ok);

fn t_mut(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(wb(sb, off, val), tid, 64, exp);

fn t_mut16(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(w_le16(sb, off, val), tid, 64, exp);

fn t_mut32(s:ints, tid:int, off:int, val:int, exp:int) -> ints =
  let sb = build_base(s) in
  rec_case(w_le32(sb, off, val), tid, 64, exp);

// 16 valid vectors (tid 0..15)
fn run_pos_batch(s:ints) -> ints =
  let s0  = rec_case(build_base(s), 0, 64, 0) in
  let s1  = rec_case(wb(build_base(s0), 5, 1), 1, 64, 0) in
  let s2  = rec_case(build_multi(s1, 2), 2, 112, 0) in
  let s3  = rec_case(build_multi(s2, 4), 3, 208, 0) in
  let s4  = rec_case(build_multi(s3, 16), 4, 784, 0) in
  let s5  = t_mut(s4, 5, 35, 1, 0) in
  let s6  = t_mut(s5, 6, 35, 2, 0) in
  let s7  = t_mut(s6, 7, 35, 3, 0) in
  let s8  = t_mut(s7, 8, 35, 5, 0) in
  let s9  = t_mut(s8, 9, 33, 4, 0) in
  let s10 = t_mut16(s9, 10, 36, 1, 0) in
  let s11 = t_mut16(s10, 11, 38, 1, 0) in
  let s12 = t_mut16(s11, 12, 36, 4096, 0) in
  let s13 = t_mut16(s12, 13, 38, 4096, 0) in
  let s14 = rec_case(w_le32(w_le16(build_base(s13), 28, 128), 16, 1184), 14, 64, 0) in
  rec_case(w_le32(build_base(s14), 20, 0), 15, 64, 0);

// 14 negative vectors (tid 16..29): truncation, magic, version, format_id, picture_count, reserved
fn run_neg_batch1(s:ints) -> ints =
  let s16 = rec_case(build_base(s), 16, 0, 1) in
  let s17 = rec_case(build_base(s16), 17, 15, 1) in
  let s18 = rec_case(build_base(s17), 18, 16, 1) in
  let s19 = rec_case(build_base(s18), 19, 63, 1) in
  let s20 = rec_case(build_multi(s19, 2), 20, 111, 1) in
  let s21 = t_mut(s20, 21, 0, 88, 2) in
  let s22 = t_mut(s21, 22, 3, 49, 2) in
  let s23 = t_mut(s22, 23, 4, 3, 3) in
  let s24 = t_mut(s23, 24, 4, 5, 3) in
  let s25 = t_mut(s24, 25, 5, 2, 4) in
  let s26 = t_mut16(s25, 26, 6, 0, 5) in
  let s27 = t_mut16(s26, 27, 6, 17, 5) in
  let s28 = t_mut(s27, 28, 8, 1, 6) in
  t_mut(s28, 29, 15, 255, 6);

// 14 negative vectors (tid 30..43): picture header fields & overflow/bounds
fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut32(s, 30, 16, 0, 7) in
  let s31 = t_mut(s30, 31, 19, 128, 7) in
  let s32 = t_mut(s31, 32, 23, 128, 7) in
  let s33 = t_mut(s32, 33, 27, 128, 7) in
  let s34 = t_mut16(s33, 34, 28, 47, 7) in
  let s35 = t_mut(s34, 35, 32, 1, 7) in
  let s36 = t_mut(s35, 36, 33, 0, 7) in
  let s37 = t_mut(s36, 37, 35, 0, 7) in
  let s38 = t_mut(s37, 38, 35, 6, 7) in
  let s39 = t_mut16(s38, 39, 36, 0, 7) in
  let s40 = t_mut16(s39, 40, 36, 4097, 7) in
  let s41 = t_mut16(s40, 41, 38, 4097, 7) in
  let s42 = t_mut32(s41, 42, 24, 1025, 8) in
  t_mut32(s42, 43, 20, 33, 8);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1414090034);

fn finalize_summary(s:ints) -> ints =
  let pc = rs(s, 6001) in
  let tsz = rs(s, 6002) in
  let s1 = ws(s,  7941, pc) in
  let s2 = ws(s1, 7942, tsz) in
  ws(s2, 7943, 1414090034);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
