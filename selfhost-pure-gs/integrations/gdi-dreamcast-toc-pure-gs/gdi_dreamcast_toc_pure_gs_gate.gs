// Standalone Pure-GS Zero-Libc Sega Dreamcast .gdi Text TOC & Track Table Validator Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not use reserved keyword `record`.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (44)
//   s[16002] = checks_total (44)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = group_a_passed (22)
//   s[16005] = group_b_ok (1 = checks 23..44 PASS)
//   s[16006] = magic (4670537 = 0x474449 "GDI")
//   s[4096..4139] = per-check PASS(1)/FAIL(0) flags (checks 1..44)

fn bset(s:ints, idx:int, val:int) -> ints =
  ints_set(s, 64 + idx, val & 255);

fn bget(s:ints, idx:int) -> int =
  ints_get(s, 64 + idx, 0);

fn clr_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_step, 512, s);

fn clr_st_step(s:ints, i:int) -> ints =
  ints_set(s, i, 0);

fn clear_state(s:ints) -> ints =
  iterate(clr_st_step, 16, s);

fn fail_with(s:ints, code:int) -> ints =
  ints_set(s, 1, code);

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn acc_dec(s:ints, pos:int, c:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  d >= 7 ? fail_with(s, 40) :
  ints_set(ints_set(ints_set(s, 7, v * 10 + (c - 48)), 8, d + 1), 2, pos + 1);

fn st_count(s:ints, pos:int, c:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  is_digit(c) == 1 ? acc_dec(s, pos, c) :
  c == 13 ? ints_set(ints_set(s, 13, 1), 2, pos + 1) :
  c == 10 ?
    ((d == 0 || v < 1 || v > 99) ? fail_with(s, 1) :
     ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 4, v), 7, 0), 8, 0), 13, 0), 3, 1), 2, pos + 1)) :
  fail_with(s, 2);

fn st_tnum(s:ints, pos:int, c:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  let tcnt = ints_get(s, 4, 0) in
  let tidx = ints_get(s, 5, 0) in
  let rcr = ints_get(s, 13, 0) in
  rcr == 1 ? (c == 10 ? ints_set(ints_set(s, 13, 0), 2, pos + 1) : fail_with(s, 3)) :
  is_digit(c) == 1 ? acc_dec(s, pos, c) :
  c == 32 ?
    ((d == 0 || tidx >= tcnt || v != tidx + 1) ? fail_with(s, 4) :
     ints_set(ints_set(ints_set(ints_set(s, 7, 0), 8, 0), 3, 2), 2, pos + 1)) :
  fail_with(s, 5);

fn st_lba_clean(s:ints, pos:int, c:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  let has_p = ints_get(s, 11, 0) in
  let prev = ints_get(s, 6, 0) in
  is_digit(c) == 1 ? acc_dec(s, pos, c) :
  c == 32 ?
    ((d == 0 || v > 600000 || (has_p == 1 && v < prev)) ? fail_with(s, 6) :
     ints_set(ints_set(ints_set(ints_set(ints_set(s, 12, v), 7, 0), 8, 0), 3, 3), 2, pos + 1)) :
  fail_with(s, 7);

fn st_type(s:ints, pos:int, c:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  is_digit(c) == 1 ? acc_dec(s, pos, c) :
  c == 32 ?
    ((d == 0 || (v != 0 && v != 4)) ? fail_with(s, 8) :
     ints_set(ints_set(ints_set(ints_set(s, 7, 0), 8, 0), 3, 4), 2, pos + 1)) :
  fail_with(s, 9);

fn st_sec(s:ints, pos:int, c:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  is_digit(c) == 1 ? acc_dec(s, pos, c) :
  c == 32 ?
    ((d == 0 || (v != 2048 && v != 2352)) ? fail_with(s, 10) :
     ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 7, 0), 8, 0), 9, 0), 10, 0), 3, 5), 2, pos + 1)) :
  fail_with(s, 11);

fn st_fname(s:ints, pos:int, c:int) -> ints =
  let flen = ints_get(s, 10, 0) in
  let pdot = ints_get(s, 9, 0) in
  let is_dot = c == 46 ? 1 : 0 in
  let bad = (c < 33 || c > 126 || c == 47 || c == 92 || (pdot == 1 && is_dot == 1)) ? 1 : 0 in
  c == 32 ?
    (flen == 0 ? fail_with(s, 12) :
     ints_set(ints_set(ints_set(ints_set(s, 7, 0), 8, 0), 3, 6), 2, pos + 1)) :
  bad == 1 ? fail_with(s, 13) :
  flen >= 64 ? fail_with(s, 14) :
  ints_set(ints_set(ints_set(s, 10, flen + 1), 9, is_dot), 2, pos + 1);

fn finish_track_line(s:ints, pos:int, advance:int) -> ints =
  let d = ints_get(s, 8, 0) in
  let v = ints_get(s, 7, 0) in
  let tcnt = ints_get(s, 4, 0) in
  let tidx = ints_get(s, 5, 0) in
  let clba = ints_get(s, 12, 0) in
  let ntidx = tidx + 1 in
  let nstate = ntidx == tcnt ? 7 : 1 in
  (d == 0 || v != 0) ? fail_with(s, 15) :
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(ints_set(s, 5, ntidx), 13, 0),
              6, clba),
            11, 1),
          7, 0),
        8, 0),
      3, nstate),
    2, pos + advance);

fn st_off(s:ints, pos:int, c:int) -> ints =
  is_digit(c) == 1 ? acc_dec(s, pos, c) :
  c == 13 ? ints_set(ints_set(s, 13, 1), 2, pos + 1) :
  c == 10 ? finish_track_line(s, pos, 1) :
  fail_with(s, 16);

fn st_done(s:ints, pos:int, c:int) -> ints =
  let rcr = ints_get(s, 13, 0) in
  rcr == 1 ? (c == 10 ? ints_set(ints_set(s, 13, 0), 2, pos + 1) : fail_with(s, 17)) :
  fail_with(s, 18);

fn gdi_step_eof(s:ints) -> ints =
  let st = ints_get(s, 3, 0) in
  let rcr = ints_get(s, 13, 0) in
  let tidx = ints_get(s, 5, 0) in
  let tcnt = ints_get(s, 4, 0) in
  rcr == 1 ? fail_with(s, 21) :
  st == 7 ? s :
  (st == 6 && tidx + 1 == tcnt) ? finish_track_line(s, ints_get(s, 2, 0), 0) :
  fail_with(s, 20);

fn gdi_step(s:ints, i:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let pos = ints_get(s, 2, 0) in
  let blen = ints_get(s, 0, 0) in
  let st = ints_get(s, 3, 0) in
  let c = bget(s, pos) in
  err != 0 ? s :
  pos >= blen ? s :
  st == 0 ? st_count(s, pos, c) :
  st == 1 ? st_tnum(s, pos, c) :
  st == 2 ? st_lba_clean(s, pos, c) :
  st == 3 ? st_type(s, pos, c) :
  st == 4 ? st_sec(s, pos, c) :
  st == 5 ? st_fname(s, pos, c) :
  st == 6 ? st_off(s, pos, c) :
  st_done(s, pos, c);

fn validate_gdi(s:ints, blen:int) -> ints =
  let s1 = ints_set(clear_state(s), 0, blen) in
  blen < 1 ? fail_with(s1, 99) :
  gdi_step_eof(iterate(gdi_step, 512, s1));

fn rec_check(s:ints, cid:int, expect_ok:int) -> ints =
  let err = ints_get(s, 1, 0) in
  let ok = expect_ok == 1 ? (err == 0 ? 1 : 0) : (err != 0 ? 1 : 0) in
  ints_set(s, 4096 + cid - 1, ok);

// Helpers to emit compact ASCII fragments into s[64+o..]
fn w_1(s:ints, o:int, c0:int) -> ints = bset(s, o, c0);
fn w_2(s:ints, o:int, c0:int, c1:int) -> ints = bset(bset(s, o, c0), o+1, c1);
fn w_3(s:ints, o:int, c0:int, c1:int, c2:int) -> ints = bset(w_2(s, o, c0, c1), o+2, c2);
fn w_4(s:ints, o:int, c0:int, c1:int, c2:int, c3:int) -> ints = bset(w_3(s, o, c0, c1, c2), o+3, c3);
fn w_5(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> ints = bset(w_4(s, o, c0, c1, c2, c3), o+4, c4);
fn w_6(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> ints = bset(w_5(s, o, c0, c1, c2, c3, c4), o+5, c5);

// "1\n1 0 4 2048 a.bin 0\n" (21B)
fn mk_t1_hdr(s:ints) -> ints = w_2(clear_buf(s), 0, 49, 10);
fn w_trk_base(s:ints, o:int, tn:int, lb:int, ty:int, s0:int, s1:int, s2:int, s3:int, f0:int, f1:int, f2:int, f3:int, f4:int, off:int, nl:int) -> ints =
  w_1(w_2(w_6(w_5(w_4(w_2(s, o, tn, 32), o+2, lb, 32, ty, 32), o+6, s0, s1, s2, s3, 32), o+11, f0, f1, f2, f3, f4, 32), o+17, off, nl), o+19, 0);

// Exact writer for "1 0 4 2048 a.bin 0\n" (19B)
fn w_std_trk(s:ints, o:int, tn:int, lb:int, ty:int, s0:int, s1:int, s2:int, s3:int, f0:int, f1:int, f2:int, f3:int, f4:int, off:int) -> ints =
  w_2(w_6(w_5(w_4(w_2(s, o, tn, 32), o+2, lb, 32, ty, 32), o+6, s0, s1, s2, s3, 32), o+11, f0, f1, f2, f3, f4, 32), o+17, off, 10);

fn build_1t(s:ints) -> ints =
  w_std_trk(mk_t1_hdr(s), 2, 49, 48, 52, 50, 48, 52, 56, 97, 46, 98, 105, 110, 48);

fn build_2t(s:ints) -> ints =
  w_std_trk(w_std_trk(w_2(clear_buf(s), 0, 50, 10), 2, 49, 48, 52, 50, 48, 52, 56, 97, 46, 98, 105, 110, 48),
    21, 50, 53, 48, 50, 51, 53, 50, 98, 46, 114, 97, 119, 48);

// Group A (22 checks)
fn t_a1(s:ints) -> ints = rec_check(validate_gdi(build_1t(s), 21), 1, 1);
fn t_a2(s:ints) -> ints =
  let s1 = w_3(clear_buf(s), 0, 50, 13, 10) in
  let s2 = w_1(w_std_trk(s1, 3, 49, 48, 52, 50, 48, 52, 56, 97, 46, 98, 105, 110, 48), 21, 13) in
  let s3 = w_1(s2, 22, 10) in
  let s4 = w_1(w_std_trk(s3, 23, 50, 53, 48, 50, 51, 53, 50, 98, 46, 114, 97, 119, 48), 41, 13) in
  rec_check(validate_gdi(w_1(s4, 42, 10), 43), 2, 1);
fn t_a3(s:ints) -> ints =
  let s1 = w_2(clear_buf(s), 0, 51, 10) in
  let s2 = w_std_trk(s1, 2, 49, 48, 52, 50, 48, 52, 56, 97, 46, 98, 105, 110, 48) in
  let s3 = w_std_trk(s2, 21, 50, 53, 48, 50, 51, 53, 50, 98, 46, 114, 97, 119, 48) in
  let s4 = w_std_trk(s3, 40, 51, 57, 52, 50, 51, 53, 50, 99, 46, 98, 105, 110, 48) in
  rec_check(validate_gdi(s4, 59), 3, 1);
fn t_a4(s:ints) -> ints = rec_check(validate_gdi(build_1t(s), 20), 4, 1);
fn t_a5(s:ints) -> ints = rec_check(validate_gdi(bset(build_2t(s), 23, 48), 40), 5, 1);
fn t_a6(s:ints) -> ints = rec_check(validate_gdi(build_1t(s), 21), 6, 1);
fn t_a7(s:ints) -> ints = rec_check(validate_gdi(w_std_trk(mk_t1_hdr(s), 2, 49, 48, 48, 50, 51, 53, 50, 97, 46, 114, 97, 119, 48), 21), 7, 1);
fn t_a8(s:ints) -> ints = rec_check(validate_gdi(w_std_trk(mk_t1_hdr(s), 2, 49, 48, 52, 50, 48, 52, 56, 97, 46, 98, 105, 110, 48), 21), 8, 1);
fn t_a9(s:ints) -> ints =
  let s1 = w_6(w_5(w_4(w_2(mk_t1_hdr(s), 2, 49, 32), 4, 53, 52, 57, 49), 8, 53, 48, 32, 52, 32), 13, 50, 48, 52, 56, 32, 97) in
  let s2 = w_3(s1, 19, 32, 48, 10) in
  rec_check(validate_gdi(s2, 22), 9, 1);
fn t_a10(s:ints) -> ints = rec_check(validate_gdi(w_std_trk(mk_t1_hdr(s), 2, 49, 48, 52, 50, 48, 52, 56, 33, 126, 95, 45, 48, 48), 21), 10, 1);
fn t_a11(s:ints) -> ints = rec_check(validate_gdi(clear_buf(s), 0), 11, 0);
fn t_a12(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 0, 48), 21), 12, 0);
fn t_a13(s:ints) -> ints =
  let s1 = w_4(clear_buf(s), 0, 49, 48, 48, 10) in
  rec_check(validate_gdi(w_std_trk(s1, 4, 49, 48, 52, 50, 48, 52, 56, 97, 46, 98, 105, 110, 48), 23), 13, 0);
fn t_a14(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 0, 65), 21), 14, 0);
fn t_a15(s:ints) -> ints = rec_check(validate_gdi(bset(clear_buf(s), 0, 49), 1), 15, 0);
fn t_a16(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 0, 50), 21), 16, 0);
fn t_a17(s:ints) -> ints = rec_check(validate_gdi(bset(build_2t(s), 0, 49), 40), 17, 0);
fn t_a18(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 2, 50), 21), 18, 0);
fn t_a19(s:ints) -> ints = rec_check(validate_gdi(bset(build_2t(s), 21, 49), 40), 19, 0);
fn t_a20(s:ints) -> ints = rec_check(validate_gdi(bset(build_2t(s), 21, 51), 40), 20, 0);
fn t_a21(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 2, 65), 21), 21, 0);
fn t_a22(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 2, 32), 21), 22, 0);

// Group B (22 checks)
fn t_b23(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 4, 45), 21), 23, 0);
fn t_b24(s:ints) -> ints = rec_check(validate_gdi(bset(bset(build_2t(s), 4, 57), 23, 49), 40), 24, 0);
fn t_b25(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 6, 49), 21), 25, 0);
fn t_b26(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 6, 50), 21), 26, 0);
fn t_b27(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 6, 57), 21), 27, 0);
fn t_b28(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 6, 65), 21), 28, 0);
fn t_b29(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 11, 57), 21), 29, 0);
fn t_b30(s:ints) -> ints = rec_check(validate_gdi(w_std_trk(mk_t1_hdr(s), 2, 49, 48, 52, 49, 48, 50, 52, 97, 46, 98, 105, 110, 48), 21), 30, 0);
fn t_b31(s:ints) -> ints = rec_check(validate_gdi(w_std_trk(mk_t1_hdr(s), 2, 49, 48, 52, 50, 51, 51, 54, 97, 46, 98, 105, 110, 48), 21), 31, 0);
fn t_b32(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 13, 32), 21), 32, 0);
fn t_b33(s:ints) -> ints = rec_check(validate_gdi(bset(bset(bset(build_1t(s), 13, 46), 14, 46), 15, 47), 21), 33, 0);
fn t_b34(s:ints) -> ints = rec_check(validate_gdi(bset(bset(build_1t(s), 14, 46), 15, 46), 21), 34, 0);
fn t_b35(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 15, 47), 21), 35, 0);
fn t_b36(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 15, 92), 21), 36, 0);
fn t_b37(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 14, 1), 21), 37, 0);
fn t_b38(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 14, 127), 21), 38, 0);
fn t_b39(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 14, 128), 21), 39, 0);
fn t_b40(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 19, 49), 21), 40, 0);
fn t_b41(s:ints) -> ints =
  let s1 = w_5(build_1t(s), 19, 50, 48, 52, 56, 10) in
  rec_check(validate_gdi(s1, 24), 41, 0);
fn t_b42(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 19, 65), 21), 42, 0);
fn t_b43(s:ints) -> ints = rec_check(validate_gdi(build_1t(s), 18), 43, 0);
fn t_b44(s:ints) -> ints = rec_check(validate_gdi(bset(build_1t(s), 1, 13), 21), 44, 0);

fn run_a(s:ints) -> ints =
  t_a22(t_a21(t_a20(t_a19(t_a18(t_a17(t_a16(t_a15(t_a14(t_a13(t_a12(t_a11(t_a10(t_a9(t_a8(t_a7(t_a6(t_a5(t_a4(t_a3(t_a2(t_a1(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t_b44(t_b43(t_b42(t_b41(t_b40(t_b39(t_b38(t_b37(t_b36(t_b35(t_b34(t_b33(t_b32(t_b31(t_b30(t_b29(t_b28(t_b27(t_b26(t_b25(t_b24(t_b23(s))))))))))))))))))))));

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) in
  let passed = ints_get(s, 16001, 0) in
  let ffail = ints_get(s, 16003, 0) in
  let apass = ints_get(s, 16004, 0) in
  let bpass = ints_get(s, 16005, 0) in
  let n_pass = passed + ok in
  let n_ff = (ffail == 0 && ok == 0) ? (i + 1) : ffail in
  let n_a = i < 22 ? (apass + ok) : apass in
  let n_b = i >= 22 ? (bpass + ok) : bpass in
  ints_set(ints_set(ints_set(ints_set(s, 16001, n_pass), 16003, n_ff), 16004, n_a), 16005, n_b);

fn summarize(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 16001, 0), 16002, 44), 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_step, 44, s1) in
  let passed = ints_get(s2, 16001, 0) in
  let bpass = ints_get(s2, 16005, 0) in
  let overall = passed == 44 ? 1 : 0 in
  let b_ok = bpass == 22 ? 1 : 0 in
  ints_set(ints_set(ints_set(s2, 16000, overall), 16005, b_ok), 16006, 4670537);

fn main(s:ints) -> ints =
  summarize(run_b(run_a(s)));
