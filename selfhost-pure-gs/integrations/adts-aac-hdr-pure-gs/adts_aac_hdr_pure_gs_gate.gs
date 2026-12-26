// Pure-GS zero-libc MPEG-4 / MPEG-2 ADTS AAC audio frame header & chain walk guard.
// Strict linear s:ints, no recursion, no nested iterate, single-use helpers.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// Walk state slots:
//   s[80] = cur pos
//   s[81] = buf_len
//   s[82] = frame count
//   s[83] = done flag (1 when pos == buf_len)
//   s[84] = error code:
//     0 = OK
//     1 = buf_len < 7 or frame header truncated (< 7 remaining)
//     2 = bad 12-bit syncword (not 0xFFF)
//     3 = non-zero layer
//     4 = forbidden sampling_freq_idx (13..15)
//     5 = invalid channel_cfg (0 in strict mode)
//     6 = aac_frame_length < hdr_len (7 or 9)
//     7 = aac_frame_length exceeds remaining buffer (truncation/overflow)
//     8 = exceeded max frame cap (16) / trailing garbage
fn walk_step(s:ints, idx:int) -> ints =
  let pos = r(s, 80) in
  let blen = r(s, 81) in
  let cnt = r(s, 82) in
  let done = r(s, 83) in
  let err = r(s, 84) in
  let skip = (done == 1 || err != 0) ? 1 : 0 in
  let rem = blen - pos in
  let trunc7 = (skip == 0 && rem < 7) ? 1 : 0 in
  let ok_read = (skip == 0 && trunc7 == 0) ? 1 : 0 in
  let b0 = (ok_read == 1) ? r(s, 100 + pos) : 0 in
  let b1 = (ok_read == 1) ? r(s, 100 + pos + 1) : 0 in
  let b2 = (ok_read == 1) ? r(s, 100 + pos + 2) : 0 in
  let b3 = (ok_read == 1) ? r(s, 100 + pos + 3) : 0 in
  let b4 = (ok_read == 1) ? r(s, 100 + pos + 4) : 0 in
  let b5 = (ok_read == 1) ? r(s, 100 + pos + 5) : 0 in
  let sync_ok = (b0 == 255 && (b1 / 16) == 15) ? 1 : 0 in
  let layer = (b1 / 2) % 4 in
  let prot_abs = b1 % 2 in
  let hdr_len = (prot_abs == 1) ? 7 : 9 in
  let sfi = (b2 / 4) % 16 in
  let chan = (b2 % 2) * 4 + (b3 / 64) in
  let flen = (b3 % 4) * 2048 + b4 * 8 + (b5 / 32) in
  let step_err =
    (skip == 1) ? err :
    (trunc7 == 1) ? 1 :
    (sync_ok == 0) ? 2 :
    (layer != 0) ? 3 :
    (sfi > 12) ? 4 :
    (chan < 1) ? 5 :
    (flen < hdr_len) ? 6 :
    (flen > rem) ? 7 : 0 in
  let adv = (skip == 0 && step_err == 0) ? 1 : 0 in
  let n_pos = (adv == 1) ? (pos + flen) : pos in
  let n_cnt = (adv == 1) ? (cnt + 1) : cnt in
  let n_done = (adv == 1 && n_pos == blen) ? 1 : done in
  let s1 = w(s, 80, n_pos) in
  let s2 = w(s1, 82, n_cnt) in
  let s3 = w(s2, 83, n_done) in
  w(s3, 84, step_err);

fn validate_adts(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 80, 0) in
  let s2 = w(s1, 81, buf_len) in
  let s3 = w(s2, 82, 0) in
  let s4 = w(s3, 83, (buf_len < 7) ? 1 : 0) in
  let s5 = w(s4, 84, (buf_len < 7) ? 1 : 0) in
  let s6 = iterate(walk_step, 16, s5) in
  let err = r(s6, 84) in
  let done = r(s6, 83) in
  let cnt = r(s6, 82) in
  let code =
    (err != 0) ? err :
    (done == 0 || cnt == 0) ? 8 : 0 in
  w(s6, 90, code);

fn zero_buf_step(s:ints, idx:int) -> ints = w(s, 100 + idx, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_buf_step, 512, s);

// Write a 7-byte/9-byte ADTS header at offset `off`.
//   mpeg_id: 0=MPEG-4, 1=MPEG-2
//   layer: 0..3
//   prot_abs: 1 (7B hdr) or 0 (9B hdr)
//   profile: 0..3
//   sfi: 0..15
//   chan: 0..7
//   flen: 0..8191
fn put_adts(s:ints, off:int, mpeg_id:int, layer:int, prot_abs:int, profile:int, sfi:int, chan:int, flen:int) -> ints =
  let b0 = 255 in
  let b1 = 240 + mpeg_id * 8 + layer * 2 + prot_abs in
  let b2 = profile * 64 + sfi * 4 + (chan / 4) in
  let b3 = (chan % 4) * 64 + (flen / 2048) in
  let b4 = (flen / 8) % 256 in
  let b5 = (flen % 8) * 32 + 31 in
  let b6 = 252 in
  let s1 = w(s, 100 + off, b0) in
  let s2 = w(s1, 100 + off + 1, b1) in
  let s3 = w(s2, 100 + off + 2, b2) in
  let s4 = w(s3, 100 + off + 3, b3) in
  let s5 = w(s4, 100 + off + 4, b4) in
  let s6 = w(s5, 100 + off + 5, b5) in
  w(s6, 100 + off + 6, b6);

fn build_single(s:ints, flen:int) -> ints =
  put_adts(clear_buf(s), 0, 0, 0, 1, 1, 4, 2, flen);

fn build_crc(s:ints, flen:int) -> ints =
  put_adts(clear_buf(s), 0, 0, 0, 0, 1, 4, 2, flen);

fn build_two(s:ints) -> ints =
  let s1 = put_adts(clear_buf(s), 0, 0, 0, 1, 1, 4, 2, 12) in
  put_adts(s1, 12, 1, 0, 0, 0, 3, 2, 14);

fn build_16_step(s:ints, idx:int) -> ints =
  put_adts(s, idx * 7, 0, 0, 1, 1, 4, 2, 7);

fn build_16_frames(s:ints) -> ints =
  iterate(build_16_step, 16, clear_buf(s));

fn build_17_frames(s:ints) -> ints =
  put_adts(build_16_frames(s), 16 * 7, 0, 0, 1, 1, 4, 2, 7);

fn rec_chk(s:ints, idx:int, expect:int) -> ints =
  let got = r(s, 90) in
  let pass = (got == expect) ? 1 : 0 in
  let s1 = w(s, idx, pass) in
  let p = r(s1, 60) + pass in
  let t = r(s1, 61) + 1 in
  let s2 = w(s1, 60, p) in
  w(s2, 61, t);

// Positive checks (0..17)
fn t00(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 7), 7), 0, 0);
fn t01(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 16), 16), 1, 0);
fn t02(s:ints) -> ints = rec_chk(validate_adts(build_crc(s, 9), 9), 2, 0);
fn t03(s:ints) -> ints = rec_chk(validate_adts(build_crc(s, 20), 20), 3, 0);
fn t04(s:ints) -> ints = rec_chk(validate_adts(build_two(s), 26), 4, 0);
fn t05(s:ints) -> ints = rec_chk(validate_adts(build_16_frames(s), 112), 5, 0);
fn t06(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 1, 0, 1, 0, 0, 1, 10), 10), 6, 0);
fn t07(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 1, 12, 7, 10), 10), 7, 0);
fn t08(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 2, 3, 6, 10), 10), 8, 0);
fn t09(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 3, 7, 3, 10), 10), 9, 0);
fn t10(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 1, 4, 10), 10), 10, 0);
fn t11(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 2, 5, 10), 10), 11, 0);
fn t12(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 5, 2, 10), 10), 12, 0);
fn t13(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 6, 2, 10), 10), 13, 0);
fn t14(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 8, 2, 10), 10), 14, 0);
fn t15(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 9, 2, 10), 10), 15, 0);
fn t16(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 10, 2, 10), 10), 16, 0);
fn t17(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 0, 11, 2, 10), 10), 17, 0);

// Negative checks: buf_len / sync / layer / sfi / chan / flen / trunc / cap (18..43)
fn t18(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 7), 0), 18, 1);
fn t19(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 7), 6), 19, 1);
fn t20(s:ints) -> ints = rec_chk(validate_adts(build_two(s), 15), 20, 1);
fn t21(s:ints) -> ints = rec_chk(validate_adts(w(build_single(s, 10), 100 + 0, 254), 10), 21, 2);
fn t22(s:ints) -> ints = rec_chk(validate_adts(w(build_single(s, 10), 100 + 0, 0), 10), 22, 2);
fn t23(s:ints) -> ints = rec_chk(validate_adts(w(build_single(s, 10), 100 + 1, 225), 10), 23, 2);
fn t24(s:ints) -> ints = rec_chk(validate_adts(w(build_two(s), 100 + 12, 170), 26), 24, 2);
fn t25(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 1, 1, 1, 4, 2, 10), 10), 25, 3);
fn t26(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 2, 1, 1, 4, 2, 10), 10), 26, 3);
fn t27(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 3, 1, 1, 4, 2, 10), 10), 27, 3);
fn t28(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 1, 13, 2, 10), 10), 28, 4);
fn t29(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 1, 14, 2, 10), 10), 29, 4);
fn t30(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 1, 15, 2, 10), 10), 30, 4);
fn t31(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 1, 1, 4, 0, 10), 10), 31, 5);
fn t32(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 0, 0, 0, 1, 4, 0, 10), 10), 32, 5);
fn t33(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 0), 10), 33, 6);
fn t34(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 6), 10), 34, 6);
fn t35(s:ints) -> ints = rec_chk(validate_adts(build_crc(s, 7), 10), 35, 6);
fn t36(s:ints) -> ints = rec_chk(validate_adts(build_crc(s, 8), 10), 36, 6);
fn t37(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 11), 10), 37, 7);
fn t38(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 8191), 100), 38, 7);
fn t39(s:ints) -> ints = rec_chk(validate_adts(build_two(s), 25), 39, 7);
fn t40(s:ints) -> ints = rec_chk(validate_adts(build_17_frames(s), 119), 40, 8);
fn t41(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 10), 11), 41, 1);
fn t42(s:ints) -> ints = rec_chk(validate_adts(build_single(s, 10), 17), 42, 2);
fn t43(s:ints) -> ints = rec_chk(validate_adts(put_adts(clear_buf(s), 0, 1, 0, 0, 3, 12, 7, 300), 300), 43, 0);

fn run_a(s:ints) -> ints =
  t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))))))))));

fn run_b(s:ints) -> ints =
  t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(t15(s)))))))))))))));

fn run_c(s:ints) -> ints =
  t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))))));

fn main(s:ints) -> ints =
  let s0 = w(s, 60, 0) in
  let s1 = w(s0, 61, 0) in
  run_c(run_b(run_a(s1)));
