// GS-CODE-PURE-GS-DSK-AMSTRAD-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Amstrad CPC / ZX Spectrum Extended DSK
// 256-byte Disk Information Block (DIB) security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : input DIB buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 256)
//                2=ERR_MAGIC (bytes 0..33 != "EXTENDED CPC DSK File\r\nDisk-Info\r\n")
//                3=ERR_CREATOR_CTRL (creator[0..13] has byte != 0 and outside 0x20..0x7E)
//                4=ERR_NUM_TRACKS (num_tracks < 1 || num_tracks > 84)
//                5=ERR_NUM_SIDES (num_sides != 1 && num_sides != 2)
//                6=ERR_UNUSED_NZ (bytes 50..51 != 0x0000)
//                7=ERR_TRACK_SUM_BOUNDS (256 + sum(track_size_hi[0..nt*ns-1]) * 256 > buf_len)
//   7801       : tmp_magic_bad
//   7802       : tmp_creator_bad
//   7803       : tmp_track_sum
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(__l_clr_step, 256, s, 0);

// Store expected magic byte at index i in scratch 7700..7733
fn magic_byte(i:int) -> int =
  i == 0 ? 69 : (i == 1 ? 88 : (i == 2 ? 84 : (i == 3 ? 69 : (i == 4 ? 78 :
  (i == 5 ? 68 : (i == 6 ? 69 : (i == 7 ? 68 : (i == 8 ? 32 : (i == 9 ? 67 :
  (i == 10 ? 80 : (i == 11 ? 67 : (i == 12 ? 32 : (i == 13 ? 68 : (i == 14 ? 83 :
  (i == 15 ? 75 : (i == 16 ? 32 : (i == 17 ? 70 : (i == 18 ? 105 : (i == 19 ? 108 :
  (i == 20 ? 101 : (i == 21 ? 13 : (i == 22 ? 10 : (i == 23 ? 68 : (i == 24 ? 105 :
  (i == 25 ? 115 : (i == 26 ? 107 : (i == 27 ? 45 : (i == 28 ? 73 : (i == 29 ? 110 :
  (i == 30 ? 102 : (i == 31 ? 111 : (i == 32 ? 13 : 10))))))))))))))))))))))))))))))));

fn __l_magic_step(s:ints, i:int, ctx:int) -> ints =
  r(s, i) != magic_byte(i) ? w(s, 7801, 1) : s;

fn __l_check_magic(s:ints) -> ints =
  let s1 = w(s, 7801, 0) in
  iterate(__l_magic_step, 34, s1, 0);

fn __l_creator_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, 34 + i) in
  (b != 0 && (b < 32 || b > 126)) ? w(s, 7802, 1) : s;

fn __l_check_creator(s:ints) -> ints =
  let s1 = w(s, 7802, 0) in
  iterate(__l_creator_step, 14, s1, 0);

fn __l_track_sum_step(s:ints, i:int, cnt:int) -> ints =
  i >= cnt ? s : w(s, 7803, r(s, 7803) + r(s, 52 + i));

fn __l_sum_tracks(s:ints, cnt:int) -> ints =
  let s1 = w(s, 7803, 0) in
  iterate(__l_track_sum_step, 168, s1, cnt);

fn __l_parse_fields(s:ints, buf_len:int) -> ints =
  let s1 = __l_check_magic(s) in
  let mag_bad = r(s1, 7801) in
  let s2 = __l_check_creator(s1) in
  let cr_bad = r(s2, 7802) in
  let nt = r(s2, 48) in
  let ns = r(s2, 49) in
  let u0 = r(s2, 50) in
  let u1 = r(s2, 51) in
  let pre_e = mag_bad != 0 ? 2 :
              (cr_bad != 0 ? 3 :
              ((nt < 1 || nt > 84) ? 4 :
              ((ns != 1 && ns != 2) ? 5 :
              ((u0 != 0 || u1 != 0) ? 6 : 0)))) in
  let cnt = pre_e == 0 ? nt * ns : 0 in
  let s3 = __l_sum_tracks(s2, cnt) in
  let tsum = r(s3, 7803) in
  let e = pre_e != 0 ? pre_e : (256 + tsum * 256 > buf_len ? 7 : 0) in
  w(s3, 7800, e);

fn parse_dsk(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 256 ? w(s0, 7800, 1) : __l_parse_fields(s0, buf_len);

fn __l_write_magic_step(s:ints, i:int, ctx:int) -> ints =
  w(s, i, magic_byte(i));

// Baseline valid Extended DSK: creator="GS-CODE", 2 tracks, 1 side, track sizes=[1, 2] -> total = 256 + 3*256 = 1024
fn build_valid_dsk(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = iterate(__l_write_magic_step, 34, s0, 0) in
  let s2 = w(s1, 34, 71) in   // G
  let s3 = w(s2, 35, 83) in   // S
  let s4 = w(s3, 36, 45) in   // -
  let s5 = w(s4, 37, 67) in   // C
  let s6 = w(s5, 38, 79) in   // O
  let s7 = w(s6, 39, 68) in   // D
  let s8 = w(s7, 40, 69) in   // E
  let s9 = w(s8, 48, 2) in    // num_tracks = 2
  let s10 = w(s9, 49, 1) in   // num_sides = 1
  let s11 = w(s10, 52, 1) in  // track 0 high byte = 1 (256 B)
  w(s11, 53, 2);              // track 1 high byte = 2 (512 B)

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + magic checks
fn t01(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 1024), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 2048), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 34), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 255), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 0, 65), 1024), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 8, 65), 1024), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 21, 10), 1024), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 22, 13), 1024), 9, 2);
fn t10(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 23, 100), 1024), 10, 2);
fn t11(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 32, 0), 1024), 11, 2);
fn t12(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 33, 32), 1024), 12, 2);
fn t13(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 34, 7), 1024), 13, 3);
fn t14(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 41, 127), 1024), 14, 3);
fn t15(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 47, 200), 1024), 15, 3);

// Group 2 (16..30): creator edge cases + num_tracks + num_sides + unused bytes
fn t16(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 47, 0), 1024), 16, 0);
fn t17(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 47, 126), 1024), 17, 0);
fn t18(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 47, 32), 1024), 18, 0);
fn t19(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 48, 0), 1024), 19, 4);
fn t20(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 48, 85), 1024), 20, 4);
fn t21(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 48, 255), 1024), 21, 4);
fn t22(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 48, 1), 1024), 22, 0);
fn t23(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 48, 84), 1024), 23, 0);
fn t24(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 49, 0), 1024), 24, 5);
fn t25(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 49, 3), 1024), 25, 5);
fn t26(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 49, 255), 1024), 26, 5);
fn t27(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 49, 2), 1024), 27, 0);
fn t28(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 50, 1), 1024), 28, 6);
fn t29(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 51, 1), 1024), 29, 6);
fn t30(s:ints) -> ints = check_err(parse_dsk(w(w(build_valid_dsk(s), 50, 255), 51, 255), 1024), 30, 6);

// Group 3 (31..44): track size table sum & overflow guards
fn t31(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 1023), 31, 7);
fn t32(s:ints) -> ints = check_err(parse_dsk(build_valid_dsk(s), 256), 32, 7);
fn t33(s:ints) -> ints = check_err(parse_dsk(w(w(build_valid_dsk(s), 52, 0), 53, 0), 256), 33, 0);
fn t34(s:ints) -> ints = check_err(parse_dsk(w(w(build_valid_dsk(s), 49, 2), 55, 10), 3584), 34, 0);
fn t35(s:ints) -> ints = check_err(parse_dsk(w(w(build_valid_dsk(s), 49, 2), 55, 10), 3583), 35, 7);
fn t36(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 54, 255), 1024), 36, 0); // beyond nt*ns=2 ignored
fn t37(s:ints) -> ints = check_err(parse_dsk(w(w(build_valid_dsk(s), 48, 84), 49, 2), 1024), 37, 0);
fn t38(s:ints) -> ints = check_err(parse_dsk(w(w(w(build_valid_dsk(s), 48, 84), 49, 2), 219, 255), 66304), 38, 0);
fn t39(s:ints) -> ints = check_err(parse_dsk(w(w(w(build_valid_dsk(s), 48, 84), 49, 2), 219, 255), 66303), 39, 7);
fn t40(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 52, 255), 66048), 40, 0); // 256+(255+2)*256=66048
fn t41(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 52, 255), 66047), 41, 7);
fn t42(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 47, 1), 1024), 42, 3);
fn t43(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 34, 0), 1024), 43, 0);
fn t44(s:ints) -> ints = check_err(parse_dsk(w(build_valid_dsk(s), 48, 40), 1024), 44, 0);

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, r(s, 7937) + ok) in
  (ok == 0 && r(s1, 7939) == 0) ? w(s1, 7939, i + 1) : s1;

fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let gslot = 7936 + (ctx % 256) in
  let ok = r(s, 7943 + start + i) in
  ok == 0 ? w(s, gslot, 0) : s;

fn run_g1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in let s5 = t05(s4) in
  let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in
  let s11 = t11(s10) in let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in t15(s14);

fn run_g2(s:ints) -> ints =
  let s16 = t16(s) in let s17 = t17(s16) in let s18 = t18(s17) in let s19 = t19(s18) in let s20 = t20(s19) in
  let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in let s24 = t24(s23) in let s25 = t25(s24) in
  let s26 = t26(s25) in let s27 = t27(s26) in let s28 = t28(s27) in let s29 = t29(s28) in t30(s29);

fn run_g3(s:ints) -> ints =
  let s31 = t31(s) in let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in let s35 = t35(s34) in
  let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in let s40 = t40(s39) in
  let s41 = t41(s40) in let s42 = t42(s41) in let s43 = t43(s42) in t44(s43);

fn finalize(s:ints) -> ints =
  let a1 = w(s, 7937, 0) in
  let a2 = w(a1, 7938, 44) in
  let a3 = w(a2, 7939, 0) in
  let a4 = w(a3, 7940, 1) in
  let a5 = w(a4, 7941, 1) in
  let a6 = w(a5, 7942, 1) in
  let a7 = w(a6, 7943, 1162105675) in
  let b1 = iterate(__l_sum_passed, 44, a7, 0) in
  let b2 = iterate(__l_sum_g, 15, b1, 1 * 256 + 4) in
  let b3 = iterate(__l_sum_g, 15, b2, 16 * 256 + 5) in
  let b4 = iterate(__l_sum_g, 14, b3, 31 * 256 + 6) in
  let overall = (r(b4, 7937) == 44 && r(b4, 7940) == 1 && r(b4, 7941) == 1 && r(b4, 7942) == 1) ? 1 : 0 in
  w(b4, 7936, overall);

fn main(s:ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  finalize(s3);
