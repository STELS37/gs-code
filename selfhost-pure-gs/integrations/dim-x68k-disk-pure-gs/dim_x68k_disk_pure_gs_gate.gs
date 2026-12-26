// Pure-GS zero-libc validator for Sharp X68000 (.dim) 256-byte floppy image header
// and 170-byte track-presence bitmap.
// Strict linear s:ints, flat iterate, no recursion, no bit-31 signed shifts, no libc.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=buf_len, 66=check_full_size (0/1), 67=err, 68=present_tracks.
// Buffer base: 256 (offsets 0..255).

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, 256 + off);
fn wb(s:ints, off:int, v:int) -> ints = w(s, 256 + off, v);

fn clear_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clear_buf_step, 256, s);

fn set_all_tracks_step(s:ints, i:int) -> ints = wb(s, 1 + i, 1);
fn set_all_tracks(s:ints) -> ints = iterate(set_all_tracks_step, 154, s);

fn set_difc_a(s:ints) -> ints =
  let s1 = wb(s, 171, 68) in
  let s2 = wb(s1, 172, 73) in
  let s3 = wb(s2, 173, 70) in
  let s4 = wb(s3, 174, 67) in
  let s5 = wb(s4, 175, 32) in
  let s6 = wb(s5, 176, 72) in
  wb(s6, 177, 69);

fn set_difc_b(s:ints) -> ints =
  let s1 = wb(s, 178, 65) in
  let s2 = wb(s1, 179, 68) in
  let s3 = wb(s2, 180, 69) in
  let s4 = wb(s3, 181, 82) in
  let s5 = wb(s4, 182, 32) in
  wb(s5, 183, 32);

fn build_valid(s:ints) -> ints =
  let s1 = clear_buf(s) in
  let s2 = wb(s1, 0, 0) in
  let s3 = set_all_tracks(s2) in
  let s4 = set_difc_a(s3) in
  let s5 = set_difc_b(s4) in
  let s6 = w(s5, 65, 256) in
  w(s6, 66, 0);

fn build_full_valid(s:ints) -> ints =
  let s1 = build_valid(s) in
  let s2 = w(s1, 65, 1261824) in
  w(s2, 66, 1);

fn set_err(s:ints, code:int) -> ints =
  let cur = r(s, 67) in
  cur == 0 ? w(s, 67, code) : s;

fn difc_byte_lo(i:int) -> int =
  i == 0 ? 68 :
  i == 1 ? 73 :
  i == 2 ? 70 :
  i == 3 ? 67 :
  i == 4 ? 32 :
  i == 5 ? 72 : 69;

fn difc_byte_hi(i:int) -> int =
  i == 7 ? 65 :
  i == 8 ? 68 :
  i == 9 ? 69 :
  i == 10 ? 82 :
  i == 11 ? 32 : 32;

fn difc_byte(i:int) -> int =
  i < 7 ? difc_byte_lo(i) : difc_byte_hi(i);

fn track_bytes_for(mb:int) -> int =
  mb == 0 ? 8192 :
  mb == 1 ? 9216 :
  mb == 2 ? 7680 :
  mb == 3 ? 9216 :
  mb == 9 ? 9216 :
  mb == 17 ? 6656 : 0;

fn chk_mode(s:ints) -> ints =
  let m = r(s, 66) in
  (m == 0 || m == 1) ? s : set_err(s, 8);

fn chk_len(s:ints) -> ints =
  let bl = r(s, 65) in
  bl < 256 ? set_err(s, 1) : s;

fn chk_media(s:ints) -> ints =
  let mb = rb(s, 0) in
  track_bytes_for(mb) == 0 ? set_err(s, 2) : s;

fn chk_bmap_step(s:ints, i:int) -> ints =
  let v = rb(s, 1 + i) in
  let s1 = (v != 0 && v != 1) ? set_err(s, 3) : s in
  let cnt = r(s1, 68) in
  v == 1 ? w(s1, 68, cnt + 1) : s1;

fn chk_bitmap(s:ints) -> ints =
  let s0 = w(s, 68, 0) in
  let s1 = iterate(chk_bmap_step, 170, s0) in
  let cnt = r(s1, 68) in
  cnt < 1 ? set_err(s1, 4) : s1;

fn chk_difc_step(s:ints, i:int) -> ints =
  let v = rb(s, 171 + i) in
  v != difc_byte(i) ? set_err(s, 5) : s;

fn chk_difc(s:ints) -> ints =
  iterate(chk_difc_step, 13, s);

fn chk_res_step(s:ints, i:int) -> ints =
  let v = rb(s, 184 + i) in
  v != 0 ? set_err(s, 6) : s;

fn chk_res(s:ints) -> ints =
  iterate(chk_res_step, 4, s);

fn chk_full_size(s:ints) -> ints =
  let m = r(s, 66) in
  let bl = r(s, 65) in
  let cnt = r(s, 68) in
  let mb = rb(s, 0) in
  let tb = track_bytes_for(mb) in
  let need = 256 + (cnt * tb) in
  (m == 1 && bl < need) ? set_err(s, 7) : s;

fn validate_all(s:ints) -> ints =
  let s0 = w(s, 67, 0) in
  let s1 = chk_mode(s0) in
  let s2 = chk_len(s1) in
  let s3 = chk_media(s2) in
  let s4 = chk_bitmap(s3) in
  let s5 = chk_difc(s4) in
  let s6 = chk_res(s5) in
  chk_full_size(s6);

fn rec_test(s:ints, slot:int, expect_err:int) -> ints =
  let s1 = validate_all(s) in
  let e = r(s1, 67) in
  w(s1, slot, e == expect_err ? 1 : 0);

fn clear_tracks_step(s:ints, i:int) -> ints = wb(s, 1 + i, 0);
fn clear_tracks(s:ints) -> ints = iterate(clear_tracks_step, 170, s);

// Positive vectors (0..15)
fn t00(s:ints) -> ints = rec_test(build_valid(s), 0, 0);
fn t01(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 1), 1, 0);
fn t02(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 2), 2, 0);
fn t03(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 3), 3, 0);
fn t04(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 9), 4, 0);
fn t05(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 17), 5, 0);
fn t06(s:ints) -> ints = rec_test(wb(clear_tracks(build_valid(s)), 1, 1), 6, 0);
fn t07(s:ints) -> ints = rec_test(wb(clear_tracks(build_valid(s)), 170, 1), 7, 0);
fn t08(s:ints) -> ints = rec_test(build_full_valid(s), 8, 0);
fn t09(s:ints) -> ints = rec_test(w(wb(clear_tracks(build_valid(s)), 1, 1), 65, 8448), 9, 0);
fn t10(s:ints) -> ints = rec_test(w(w(wb(clear_tracks(build_valid(s)), 1, 1), 65, 8448), 66, 1), 10, 0);
fn t11(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 1), 1, 1), 65, 9472), 66, 1), 11, 0);
fn t12(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 2), 1, 1), 65, 7936), 66, 1), 12, 0);
fn t13(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 3), 1, 1), 65, 9472), 66, 1), 13, 0);
fn t14(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 9), 1, 1), 65, 9472), 66, 1), 14, 0);
fn t15(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 17), 1, 1), 65, 6912), 66, 1), 15, 0);

// Negative vectors (16..43)
fn t16(s:ints) -> ints = rec_test(w(build_valid(s), 65, 0), 16, 1);
fn t17(s:ints) -> ints = rec_test(w(build_valid(s), 65, 170), 17, 1);
fn t18(s:ints) -> ints = rec_test(w(build_valid(s), 65, 255), 18, 1);
fn t19(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 4), 19, 2);
fn t20(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 8), 20, 2);
fn t21(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 16), 21, 2);
fn t22(s:ints) -> ints = rec_test(wb(build_valid(s), 0, 255), 22, 2);
fn t23(s:ints) -> ints = rec_test(wb(build_valid(s), 1, 2), 23, 3);
fn t24(s:ints) -> ints = rec_test(wb(build_valid(s), 85, 128), 24, 3);
fn t25(s:ints) -> ints = rec_test(wb(build_valid(s), 170, 255), 25, 3);
fn t26(s:ints) -> ints = rec_test(clear_tracks(build_valid(s)), 26, 4);
fn t27(s:ints) -> ints = rec_test(wb(clear_tracks(build_valid(s)), 0, 1), 27, 4);
fn t28(s:ints) -> ints = rec_test(wb(build_valid(s), 171, 69), 28, 5);
fn t29(s:ints) -> ints = rec_test(wb(build_valid(s), 176, 88), 29, 5);
fn t30(s:ints) -> ints = rec_test(wb(build_valid(s), 181, 83), 30, 5);
fn t31(s:ints) -> ints = rec_test(wb(build_valid(s), 183, 65), 31, 5);
fn t32(s:ints) -> ints = rec_test(wb(build_valid(s), 184, 1), 32, 6);
fn t33(s:ints) -> ints = rec_test(wb(build_valid(s), 187, 255), 33, 6);
fn t34(s:ints) -> ints = rec_test(w(build_full_valid(s), 65, 1261823), 34, 7);
fn t35(s:ints) -> ints = rec_test(w(build_full_valid(s), 65, 256), 35, 7);
fn t36(s:ints) -> ints = rec_test(w(w(wb(clear_tracks(build_valid(s)), 1, 1), 65, 8447), 66, 1), 36, 7);
fn t37(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 1), 1, 1), 65, 9471), 66, 1), 37, 7);
fn t38(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 2), 1, 1), 65, 7935), 66, 1), 38, 7);
fn t39(s:ints) -> ints = rec_test(w(w(wb(wb(clear_tracks(build_valid(s)), 0, 17), 1, 1), 65, 6911), 66, 1), 39, 7);
fn t40(s:ints) -> ints = rec_test(w(build_valid(s), 66, 2), 40, 8);
fn t41(s:ints) -> ints = rec_test(w(build_valid(s), 66, 99), 41, 8);
fn t42(s:ints) -> ints = rec_test(wb(wb(build_valid(s), 0, 99), 1, 2), 42, 2);
fn t43(s:ints) -> ints = rec_test(w(wb(build_valid(s), 171, 88), 65, 255), 43, 1);

fn run_a(s:ints) -> ints = t08(t07(t06(t05(t04(t03(t02(t01(t00(s)))))))));
fn run_b(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(t09(s)))))))));
fn run_c(s:ints) -> ints = t26(t25(t24(t23(t22(t21(t20(t19(t18(s)))))))));
fn run_d(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(s)))))))));
fn run_e(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(s))))))));

fn pass_sum_step(s:ints, i:int) -> ints =
  let cur = r(s, 60) in
  let v = r(s, i) in
  w(s, 60, cur + v);

fn finalize(s:ints) -> ints =
  let s1 = w(s, 60, 0) in
  let s2 = iterate(pass_sum_step, 44, s1) in
  w(s2, 61, 44);

fn main(s:ints) -> ints =
  let s1 = run_a(s) in
  let s2 = run_b(s1) in
  let s3 = run_c(s2) in
  let s4 = run_d(s3) in
  let s5 = run_e(s4) in
  finalize(s5);
