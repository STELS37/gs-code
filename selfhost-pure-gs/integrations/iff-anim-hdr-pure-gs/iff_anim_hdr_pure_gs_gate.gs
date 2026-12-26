// EA IFF-85 Amiga ANIM container parser & security verifier (Pure-GS zero-libc)
// Verifies "FORM" + BE32 size + "ANIM", nested "FORM"+"ILBM" initial frame with
// "BMHD"(20), delta frames with "ANHD"(40) (operation 0..8, w/h 1..4096,
// interleave 0..1) and bounded "DLTA", even-byte chunk padding, cap <= 16 frames.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rd_u8(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);

fn rd_be16(s:ints, off:int) -> int =
  (rd_u8(s, off) * 256) + rd_u8(s, off + 1);

fn rd_be32_safe(s:ints, off:int) -> int =
  ((rd_u8(s, off) & 128) != 0) ? -1 :
  (rd_u8(s, off) * 16777216) + (rd_u8(s, off + 1) * 65536) + (rd_u8(s, off + 2) * 256) + rd_u8(s, off + 3);

fn is_fourcc(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (rd_u8(s, off) == c0 && rd_u8(s, off + 1) == c1 && rd_u8(s, off + 2) == c2 && rd_u8(s, off + 3) == c3) ? 1 : 0;

fn is_form(s:ints, off:int) -> int = is_fourcc(s, off, 70, 79, 82, 77);
fn is_anim(s:ints, off:int) -> int = is_fourcc(s, off, 65, 78, 73, 77);
fn is_ilbm(s:ints, off:int) -> int = is_fourcc(s, off, 73, 76, 66, 77);
fn is_bmhd(s:ints, off:int) -> int = is_fourcc(s, off, 66, 77, 72, 68);
fn is_anhd(s:ints, off:int) -> int = is_fourcc(s, off, 65, 78, 72, 68);
fn is_dlta(s:ints, off:int) -> int = is_fourcc(s, off, 68, 76, 84, 65);

fn wr4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, c1) in
  let s3 = wr_u8(s2, off + 2, c2) in
  wr_u8(s3, off + 3, c3);

fn wr_be16(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 8) & 255) in
  wr_u8(s1, off + 1, v & 255);

fn wr_be32(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 24) & 255) in
  let s2 = wr_u8(s1, off + 1, (v >> 16) & 255) in
  let s3 = wr_u8(s2, off + 2, (v >> 8) & 255) in
  wr_u8(s3, off + 3, v & 255);

// State slots (512..525):
//   512: buf_len, 513: pos, 514: end, 515: err, 516: frame_count
//   517: sub_pos, 518: sub_end, 519: has_bmhd, 520: has_anhd, 521: has_dlta
//   522: init_w, 523: init_h, 524: last_op, 525: last_interleave
// Buffer slots: 1024..2200 (max 16+1 frames = 1140 bytes)
// Test result slots: 4000..4041

fn check_bmhd(s:ints, off:int, csz:int) -> ints =
  (csz != 20) ? w(s, 515, 21) :
  let bw = rd_be16(s, off) in
  let bh = rd_be16(s, off + 2) in
  (bw < 1 || bw > 4096 || bh < 1 || bh > 4096) ? w(s, 515, 22) :
  let s1 = w(s, 519, 1) in
  let s2 = w(s1, 522, bw) in
  w(s2, 523, bh);

fn check_anhd(s:ints, off:int, csz:int) -> ints =
  (csz != 40) ? w(s, 515, 31) :
  let op = rd_u8(s, off) in
  let aw = rd_be16(s, off + 2) in
  let ah = rd_be16(s, off + 4) in
  let il = rd_u8(s, off + 18) in
  (op < 0 || op > 8) ? w(s, 515, 32) :
  (aw < 1 || aw > 4096 || ah < 1 || ah > 4096) ? w(s, 515, 33) :
  (il != 0 && il != 1) ? w(s, 515, 34) :
  let s1 = w(s, 520, 1) in
  let s2 = w(s1, 524, op) in
  w(s2, 525, il);

fn __l_sub_adv(s:ints, next_sp:int) -> ints =
  (r(s, 515) != 0) ? s : w(s, 517, next_sp);

fn __l_sub_dispatch(s:ints, sp:int, csz:int, pad:int) -> ints =
  let bm = is_bmhd(s, sp) in
  let an = is_anhd(s, sp) in
  let dl = is_dlta(s, sp) in
  __l_sub_adv(
    (bm == 1) ? check_bmhd(s, sp + 8, csz) :
    (an == 1) ? check_anhd(s, sp + 8, csz) :
    (dl == 1) ? w(s, 521, 1) : s,
    sp + 8 + pad
  );

fn sub_chunk_step(s:ints, i:int, unused:int) -> ints =
  let err = r(s, 515) in
  let sp = r(s, 517) in
  let se = r(s, 518) in
  (err != 0 || sp >= se) ? s :
  (sp + 8 > se) ? w(s, 515, 16) :
  let csz = rd_be32_safe(s, sp + 4) in
  (csz < 0) ? w(s, 515, 17) :
  let pad = csz + (csz & 1) in
  (pad < csz || sp + 8 + pad > se) ? w(s, 515, 18) :
  __l_sub_dispatch(s, sp, csz, pad);

fn walk_frame_chunks(s:ints) -> ints =
  (r(s, 515) != 0) ? s :
  let s1 = w(s, 519, 0) in
  let s2 = w(s1, 520, 0) in
  let s3 = w(s2, 521, 0) in
  iterate(sub_chunk_step, 16, s3, 0);

fn check_frame_post(s:ints, fidx:int) -> ints =
  (r(s, 515) != 0) ? s :
  (r(s, 517) != r(s, 518)) ? w(s, 515, 19) :
  (fidx == 0) ?
    ((r(s, 519) == 1) ? s : w(s, 515, 20)) :
    ((r(s, 520) != 1) ? w(s, 515, 30) :
     (r(s, 521) != 1) ? w(s, 515, 35) : s);

fn __l_frame_adv(s:ints, next_pos:int, fidx:int) -> ints =
  (r(s, 515) != 0) ? s :
  let s1 = w(s, 513, next_pos) in
  w(s1, 516, fidx + 1);

fn __l_frame_body(s:ints, pos:int, fsz:int, fpad:int, fidx:int) -> ints =
  let s1 = w(s, 517, pos + 12) in
  let s2 = w(s1, 518, pos + 8 + fsz) in
  let s3 = walk_frame_chunks(s2) in
  __l_frame_adv(check_frame_post(s3, fidx), pos + 8 + fpad, fidx);

fn validate_one_frame(s:ints) -> ints =
  let pos = r(s, 513) in
  let end = r(s, 514) in
  let fidx = r(s, 516) in
  (r(s, 515) != 0 || pos >= end) ? s :
  (fidx >= 16) ? w(s, 515, 40) :
  (pos + 12 > end) ? w(s, 515, 11) :
  (is_form(s, pos) != 1) ? w(s, 515, 12) :
  let fsz = rd_be32_safe(s, pos + 4) in
  (fsz < 4) ? w(s, 515, 13) :
  let fpad = fsz + (fsz & 1) in
  (fpad < fsz || pos + 8 + fpad > end) ? w(s, 515, 14) :
  (is_ilbm(s, pos + 8) != 1) ? w(s, 515, 15) :
  __l_frame_body(s, pos, fsz, fpad, fidx);

fn __wf_1(s:ints) -> ints =
  let s1 = validate_one_frame(s) in
  let s2 = validate_one_frame(s1) in
  let s3 = validate_one_frame(s2) in
  validate_one_frame(s3);

fn __wf_2(s:ints) -> ints =
  let s1 = __wf_1(s) in
  let s2 = __wf_1(s1) in
  let s3 = __wf_1(s2) in
  __wf_1(s3);

fn walk_all_frames(s:ints) -> ints =
  let s1 = __wf_2(s) in
  validate_one_frame(s1);

fn __l_parse_done(s:ints, buf_len:int) -> ints =
  (r(s, 515) != 0) ? s :
  (r(s, 513) != buf_len) ? w(s, 515, 6) :
  (r(s, 516) < 2) ? w(s, 515, 7) : s;

fn __l_parse_body(s:ints, buf_len:int) -> ints =
  __l_parse_done(walk_all_frames(s), buf_len);

fn parse_anim(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 512, buf_len) in
  let s1 = w(s0, 513, 12) in
  let s2 = w(s1, 514, buf_len) in
  let s3 = w(s2, 515, 0) in
  let s4 = w(s3, 516, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  let s7 = w(s6, 521, 0) in
  (buf_len < 12) ? w(s7, 515, 1) :
  (is_form(s7, 0) != 1) ? w(s7, 515, 2) :
  let osz = rd_be32_safe(s7, 4) in
  (osz < 4) ? w(s7, 515, 3) :
  (8 + osz != buf_len) ? w(s7, 515, 4) :
  (is_anim(s7, 8) != 1) ? w(s7, 515, 5) :
  __l_parse_body(s7, buf_len);

// Test vector builders
fn wr_init_frame(s:ints, off:int, bw:int, bh:int) -> ints =
  let s1 = wr4(s, off, 70, 79, 82, 77) in
  let s2 = wr_be32(s1, off + 4, 32) in
  let s3 = wr4(s2, off + 8, 73, 76, 66, 77) in
  let s4 = wr4(s3, off + 12, 66, 77, 72, 68) in
  let s5 = wr_be32(s4, off + 16, 20) in
  let s6 = wr_be16(s5, off + 20, bw) in
  wr_be16(s6, off + 22, bh);

fn wr_delta_frame(s:ints, off:int, op:int, aw:int, ah:int, il:int) -> ints =
  let s1 = wr4(s, off, 70, 79, 82, 77) in
  let s2 = wr_be32(s1, off + 4, 64) in
  let s3 = wr4(s2, off + 8, 73, 76, 66, 77) in
  let s4 = wr4(s3, off + 12, 65, 78, 72, 68) in
  let s5 = wr_be32(s4, off + 16, 40) in
  let s6 = wr_u8(s5, off + 20, op) in
  let s7 = wr_be16(s6, off + 22, aw) in
  let s8 = wr_be16(s7, off + 24, ah) in
  let s9 = wr_u8(s8, off + 38, il) in
  let s10 = wr4(s9, off + 60, 68, 76, 84, 65) in
  wr_be32(s10, off + 64, 4);

fn build_valid_anim(s:ints) -> ints =
  let s0 = zero_range(s, 1024, 160) in
  let s1 = wr4(s0, 0, 70, 79, 82, 77) in
  let s2 = wr_be32(s1, 4, 116) in
  let s3 = wr4(s2, 8, 65, 78, 73, 77) in
  let s4 = wr_init_frame(s3, 12, 320, 200) in
  wr_delta_frame(s4, 52, 5, 320, 200, 0);

fn wr_delta_min(s:ints, off:int) -> ints =
  let s1 = wr4(s, off, 70, 79, 82, 77) in
  let s2 = wr_be32(s1, off + 4, 60) in
  let s3 = wr4(s2, off + 8, 73, 76, 66, 77) in
  let s4 = wr4(s3, off + 12, 65, 78, 72, 68) in
  let s5 = wr_be32(s4, off + 16, 40) in
  let s6 = wr_u8(s5, off + 20, 5) in
  let s7 = wr_be16(s6, off + 22, 16) in
  let s8 = wr_be16(s7, off + 24, 16) in
  let s9 = wr4(s8, off + 60, 68, 76, 84, 65) in
  wr_be32(s9, off + 64, 0);

fn wr_n_deltas_step(s:ints, i:int, base:int) -> ints =
  wr_delta_min(s, base + (i * 68));

fn build_anim_n_frames(s:ints, n_delta:int) -> ints =
  let total = 12 + 40 + (n_delta * 68) in
  let s0 = zero_range(s, 1024, total + 16) in
  let s1 = wr4(s0, 0, 70, 79, 82, 77) in
  let s2 = wr_be32(s1, 4, total - 8) in
  let s3 = wr4(s2, 8, 65, 78, 73, 77) in
  let s4 = wr_init_frame(s3, 12, 32, 32) in
  iterate(wr_n_deltas_step, n_delta, s4, 52);

fn rec_ok(s:ints, idx:int, ok:int) -> ints =
  w(s, 4000 + idx, (ok != 0) ? 1 : 0);

fn rec_err(s:ints, idx:int, want:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == want) ? 1 : 0);

fn rec_ok_fc_wh(s:ints, idx:int, fc:int, bw:int, bh:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == fc && r(s, 522) == bw && r(s, 523) == bh) ? 1 : 0);

fn rec_ok_op(s:ints, idx:int, op:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 524) == op) ? 1 : 0);

fn rec_ok_il(s:ints, idx:int, il:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 525) == il) ? 1 : 0);

fn rec_ok_fc(s:ints, idx:int, fc:int) -> ints =
  rec_ok(s, idx, (r(s, 515) == 0 && r(s, 516) == fc) ? 1 : 0);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_fc_wh(parse_anim(build_valid_anim(s), 124), 0, 2, 320, 200) in
  let s1 = rec_ok_op(parse_anim(wr_u8(build_valid_anim(s0), 72, 0), 124), 1, 0) in
  let s2 = rec_ok_op(parse_anim(wr_u8(build_valid_anim(s1), 72, 8), 124), 2, 8) in
  let s3 = rec_ok_il(parse_anim(wr_u8(build_valid_anim(s2), 90, 1), 124), 3, 1) in
  let s4 = rec_ok_fc_wh(parse_anim(wr_be16(wr_be16(build_valid_anim(s3), 32, 1), 34, 1), 124), 4, 2, 1, 1) in
  let s5 = rec_ok_fc_wh(parse_anim(wr_be16(wr_be16(build_valid_anim(s4), 32, 4096), 34, 4096), 124), 5, 2, 4096, 4096) in
  let s6 = rec_err(parse_anim(wr_be16(wr_be16(build_valid_anim(s5), 74, 1), 76, 1), 124), 6, 0) in
  let s7 = rec_err(parse_anim(wr_be16(wr_be16(build_valid_anim(s6), 74, 4096), 76, 4096), 124), 7, 0) in
  let s8 = rec_ok_fc(parse_anim(build_anim_n_frames(s7, 15), 12 + 40 + (15 * 68)), 8, 16) in
  rec_err(parse_anim(build_anim_n_frames(s8, 16), 12 + 40 + (16 * 68)), 9, 40);

fn run_tests_b(s:ints) -> ints =
  let s10 = rec_err(parse_anim(build_valid_anim(s), 0), 10, 1) in
  let s11 = rec_err(parse_anim(build_valid_anim(s10), 11), 11, 1) in
  let s12 = rec_err(parse_anim(wr_u8(build_valid_anim(s11), 0, 88), 124), 12, 2) in
  let s13 = rec_err(parse_anim(wr_u8(build_valid_anim(s12), 8, 88), 124), 13, 5) in
  let s14 = rec_err(parse_anim(wr_be32(build_valid_anim(s13), 4, 115), 124), 14, 4) in
  let s15 = rec_err(parse_anim(wr_be32(build_valid_anim(s14), 4, 117), 124), 15, 4) in
  let s16 = rec_err(parse_anim(build_valid_anim(s15), 125), 16, 4) in
  let s17 = rec_err(parse_anim(build_valid_anim(s16), 123), 17, 4) in
  let s18 = rec_err(parse_anim(wr_u8(build_valid_anim(s17), 4, 128), 124), 18, 3) in
  rec_err(parse_anim(wr_be32(build_valid_anim(s18), 4, 3), 124), 19, 3);

fn run_tests_c(s:ints) -> ints =
  let s20 = rec_err(parse_anim(wr_u8(build_valid_anim(s), 12, 88), 124), 20, 12) in
  let s21 = rec_err(parse_anim(wr_u8(build_valid_anim(s20), 20, 88), 124), 21, 15) in
  let s22 = rec_err(parse_anim(wr_u8(build_valid_anim(s21), 16, 128), 124), 22, 13) in
  let s23 = rec_err(parse_anim(wr_be32(build_valid_anim(s22), 16, 2), 124), 23, 13) in
  let s24 = rec_err(parse_anim(wr_be32(build_valid_anim(s23), 16, 120), 124), 24, 14) in
  let s25 = rec_err(parse_anim(wr_u8(build_valid_anim(s24), 24, 88), 124), 25, 20) in
  let s26 = rec_err(parse_anim(wr_be32(build_valid_anim(s25), 28, 18), 124), 26, 21) in
  let s27 = rec_err(parse_anim(wr_be16(build_valid_anim(s26), 32, 0), 124), 27, 22) in
  let s28 = rec_err(parse_anim(wr_be16(build_valid_anim(s27), 34, 4097), 124), 28, 22) in
  rec_err(parse_anim(wr_be16(build_valid_anim(s28), 32, 4097), 124), 29, 22);

fn run_tests_d(s:ints) -> ints =
  let s30 = rec_err(parse_anim(wr_u8(build_valid_anim(s), 72, 9), 124), 30, 32) in
  let s31 = rec_err(parse_anim(wr_u8(build_valid_anim(s30), 72, 255), 124), 31, 32) in
  let s32 = rec_err(parse_anim(wr_be16(build_valid_anim(s31), 74, 0), 124), 32, 33) in
  let s33 = rec_err(parse_anim(wr_be16(build_valid_anim(s32), 76, 4097), 124), 33, 33) in
  let s34 = rec_err(parse_anim(wr_u8(build_valid_anim(s33), 90, 2), 124), 34, 34) in
  let s35 = rec_err(parse_anim(wr_u8(build_valid_anim(s34), 64, 88), 124), 35, 30) in
  let s36 = rec_err(parse_anim(wr_u8(build_valid_anim(s35), 112, 88), 124), 36, 35) in
  let s37 = rec_err(parse_anim(wr_be32(build_valid_anim(s36), 116, 8), 124), 37, 18) in
  let s38 = rec_err(parse_anim(wr_be32(build_valid_anim(s37), 56, 60), 124), 38, 18) in
  let s39 = rec_err(parse_anim(wr_u8(build_valid_anim(s38), 116, 128), 124), 39, 17) in
  let s40 = rec_err(parse_anim(build_anim_n_frames(s39, 0), 52), 40, 7) in
  rec_ok_fc(parse_anim(wr_be32(build_valid_anim(s40), 116, 3), 124), 41, 2);

fn sum_step(s:ints, i:int, unused:int) -> ints =
  w(s, 7031, r(s, 7031) + r(s, 4000 + i));

fn main(s:ints) -> ints =
  let s1 = zero_range(s, 4000, 64) in
  let s2 = run_tests_a(s1) in
  let s3 = run_tests_b(s2) in
  let s4 = run_tests_c(s3) in
  let s5 = run_tests_d(s4) in
  let s6 = w(s5, 7031, 0) in
  let s7 = iterate(sum_step, 42, s6, 0) in
  let pc = r(s7, 7031) in
  let s8 = w(s7, 0, 1095649613) in
  let s9 = w(s8, 1, pc) in
  let s10 = w(s9, 2, 42) in
  w(s10, 3, (pc == 42) ? 1 : 0);
