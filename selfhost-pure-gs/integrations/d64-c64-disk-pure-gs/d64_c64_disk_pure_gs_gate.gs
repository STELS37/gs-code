// GS-CODE-PURE-GS-D64-C64-DISK-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc Commodore 64 .d64 (1541)
// 256-byte BAM sector (track 18, sector 0) security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..255     : 256-byte C64 BAM sector buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_SECTOR (buf_len < 256)
//                2=ERR_DIR_TRACK (byte 0 != 18)
//                3=ERR_DIR_SECTOR (byte 1 < 1 || byte 1 > 18)
//                4=ERR_DOS_VER (byte 2 != 0x41 'A' && byte 2 != 0x00)
//                5=ERR_UNUSED_NZ (byte 3 != 0x00)
//                6=ERR_BAM_FREE_OOB (track 1..35 free sectors > max_sectors_for_track)
//                7=ERR_DISK_NAME (disk name[144..159] contains byte not in 0x20..0x7E and != 0xA0)
//                8=ERR_DOS_TYPE (bytes 165..166 not "2A" (0x32,0x41) and not 0x00,0x00)
//   7801       : total_free_sectors (sum across tracks 1..35 when valid)
//   7802       : tmp_bam_bad
//   7803       : tmp_name_bad
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_256(s:ints) -> ints = iterate(__l_clr_step, 256, s, 0);

// Max sectors per track on 1541 disk (tracks 1..35)
fn max_sec(t:int) -> int =
  t <= 17 ? 21 : (t <= 24 ? 19 : (t <= 30 ? 18 : 17));

fn __l_bam_step(s:ints, i:int, ctx:int) -> ints =
  let track = i + 1 in
  let free = r(s, 4 + i * 4) in
  let mx = max_sec(track) in
  free > mx ? w(s, 7802, 1) : w(s, 7801, r(s, 7801) + free);

fn __l_check_bam(s:ints) -> ints =
  let s1 = w(s, 7801, 0) in
  let s2 = w(s1, 7802, 0) in
  iterate(__l_bam_step, 35, s2, 0);

fn __l_name_step(s:ints, i:int, ctx:int) -> ints =
  let b = r(s, 144 + i) in
  let ok = (b == 160 || (b >= 32 && b <= 126)) ? 1 : 0 in
  ok == 0 ? w(s, 7803, 1) : s;

fn __l_check_name(s:ints) -> ints =
  let s1 = w(s, 7803, 0) in
  iterate(__l_name_step, 16, s1, 0);

fn __l_parse_fields(s:ints) -> ints =
  let dt = r(s, 0) in
  let ds = r(s, 1) in
  let dv = r(s, 2) in
  let un = r(s, 3) in
  let t0 = r(s, 165) in
  let t1 = r(s, 166) in
  let dos_type_ok = ((t0 == 50 && t1 == 65) || (t0 == 0 && t1 == 0)) ? 1 : 0 in
  let s1 = __l_check_bam(s) in
  let bam_bad = r(s1, 7802) in
  let s2 = __l_check_name(s1) in
  let name_bad = r(s2, 7803) in
  let e = dt != 18 ? 2 :
          ((ds < 1 || ds > 18) ? 3 :
          ((dv != 65 && dv != 0) ? 4 :
          (un != 0 ? 5 :
          (bam_bad != 0 ? 6 :
          (name_bad != 0 ? 7 :
          (dos_type_ok == 0 ? 8 : 0)))))) in
  w(s2, 7800, e);

fn parse_d64(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  let s1 = w(s0, 7801, 0) in
  buf_len < 256 ? w(s1, 7800, 1) : __l_parse_fields(s1);

fn __l_fill_bam_max(s:ints, i:int, ctx:int) -> ints =
  w(s, 4 + i * 4, max_sec(i + 1));

fn __l_fill_name_a0(s:ints, i:int, ctx:int) -> ints =
  w(s, 144 + i, 160);

// Baseline valid 256-byte C64 BAM sector
// dir=(18,1), dos_ver='A'(0x41), unused=0, 35 tracks at max free (total=683),
// name="GSCODE" padded with 0xA0, id="01", dos_type="2A"
fn build_valid_d64(s:ints) -> ints =
  let s0 = clr_256(s) in
  let s1 = w(s0, 0, 18) in
  let s2 = w(s1, 1, 1) in
  let s3 = w(s2, 2, 65) in
  let s4 = w(s3, 3, 0) in
  let s5 = iterate(__l_fill_bam_max, 35, s4, 0) in
  let s6 = iterate(__l_fill_name_a0, 16, s5, 0) in
  let s7 = w(s6, 144, 71) in   // G
  let s8 = w(s7, 145, 83) in   // S
  let s9 = w(s8, 146, 67) in   // C
  let s10 = w(s9, 147, 79) in  // O
  let s11 = w(s10, 148, 68) in // D
  let s12 = w(s11, 149, 69) in // E
  let s13 = w(s12, 160, 160) in
  let s14 = w(s13, 161, 160) in
  let s15 = w(s14, 162, 48) in // '0'
  let s16 = w(s15, 163, 49) in // '1'
  let s17 = w(s16, 164, 160) in
  let s18 = w(s17, 165, 50) in // '2'
  w(s18, 166, 65);             // 'A'

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);
fn check_ok_free(s:ints, tid:int, exp_free:int) -> ints =
  rec_test(s, tid, (r(s, 7800) == 0 && r(s, 7801) == exp_free) ? 1 : 0);

// Group 1 (1..15): valid + total_free + truncation + dir track/sector + dos_ver
fn t01(s:ints) -> ints = check_ok_free(parse_d64(build_valid_d64(s), 256), 1, 683);
fn t02(s:ints) -> ints = check_ok_free(parse_d64(build_valid_d64(s), 174848), 2, 683);
fn t03(s:ints) -> ints = check_err(parse_d64(build_valid_d64(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_d64(build_valid_d64(s), 144), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_d64(build_valid_d64(s), 255), 5, 1);
fn t06(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 0, 0), 256), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 0, 17), 256), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 0, 19), 256), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 1, 0), 256), 9, 3);
fn t10(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 1, 19), 256), 10, 3);
fn t11(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 1, 255), 256), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 1, 18), 256), 12, 0);
fn t13(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 2, 0), 256), 13, 0);
fn t14(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 2, 66), 256), 14, 4);
fn t15(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 2, 255), 256), 15, 4);

// Group 2 (16..30): unused byte + BAM free-sector zone bounds (1..17=21, 18..24=19, 25..30=18, 31..35=17)
fn t16(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 3, 1), 256), 16, 5);
fn t17(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 3, 255), 256), 17, 5);
fn t18(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 0 * 4, 22), 256), 18, 6);  // track 1 > 21
fn t19(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 16 * 4, 22), 256), 19, 6); // track 17 > 21
fn t20(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 17 * 4, 20), 256), 20, 6); // track 18 > 19
fn t21(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 23 * 4, 20), 256), 21, 6); // track 24 > 19
fn t22(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 24 * 4, 19), 256), 22, 6); // track 25 > 18
fn t23(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 29 * 4, 19), 256), 23, 6); // track 30 > 18
fn t24(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 30 * 4, 18), 256), 24, 6); // track 31 > 17
fn t25(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 34 * 4, 18), 256), 25, 6); // track 35 > 17
fn t26(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 4 + 34 * 4, 255), 256), 26, 6);
fn t27(s:ints) -> ints = check_ok_free(parse_d64(w(build_valid_d64(s), 4 + 0 * 4, 0), 256), 27, 662);
fn t28(s:ints) -> ints = check_ok_free(parse_d64(w(build_valid_d64(s), 4 + 17 * 4, 17), 256), 28, 681);
fn t29(s:ints) -> ints = check_ok_free(parse_d64(w(build_valid_d64(s), 4 + 24 * 4, 10), 256), 29, 675);
fn t30(s:ints) -> ints = check_ok_free(parse_d64(w(build_valid_d64(s), 4 + 34 * 4, 0), 256), 30, 666);

// Group 3 (31..44): disk name + DOS type + edge cases
fn t31(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 144, 0), 256), 31, 7);
fn t32(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 144, 31), 256), 32, 7);
fn t33(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 159, 127), 256), 33, 7);
fn t34(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 159, 255), 256), 34, 7);
fn t35(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 144, 32), 256), 35, 0);
fn t36(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 159, 126), 256), 36, 0);
fn t37(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 159, 160), 256), 37, 0);
fn t38(s:ints) -> ints = check_err(parse_d64(w(w(build_valid_d64(s), 165, 0), 166, 0), 256), 38, 0);
fn t39(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 165, 51), 256), 39, 8);
fn t40(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 166, 66), 256), 40, 8);
fn t41(s:ints) -> ints = check_err(parse_d64(w(w(build_valid_d64(s), 165, 50), 166, 0), 256), 41, 8);
fn t42(s:ints) -> ints = check_err(parse_d64(w(w(build_valid_d64(s), 165, 0), 166, 65), 256), 42, 8);
fn t43(s:ints) -> ints = check_err(parse_d64(w(build_valid_d64(s), 165, 160), 256), 43, 8);
fn t44(s:ints) -> ints = check_ok_free(parse_d64(w(w(build_valid_d64(s), 162, 65), 163, 90), 256), 44, 683);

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
  let a7 = w(a6, 7943, 1144403010) in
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
