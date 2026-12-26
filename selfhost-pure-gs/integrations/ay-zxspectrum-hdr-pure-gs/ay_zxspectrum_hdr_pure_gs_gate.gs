// GS-CODE-PURE-GS-AY-ZXSPECTRUM-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc ZX Spectrum / Amstrad CPC .ay (ZXAYEMUL)
// 20-byte big-endian header and song descriptor table security verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..511     : input byte buffer (1 byte per int slot, 0..255)
//   7800       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 20)
//                2=ERR_MAGIC (ident != "ZXAYEMUL")
//                3=ERR_FILE_VER (file_version > 3)
//                4=ERR_PLAYER_VER (player_version > 3)
//                5=ERR_SPECIAL_PLAYER_OOB (special_player != 0 and resolved ptr outside [20, buf_len))
//                6=ERR_AUTHOR_OOB (resolved author_ptr outside [20, buf_len))
//                7=ERR_MISC_OOB (resolved misc_ptr outside [20, buf_len))
//                8=ERR_NUM_SONGS (num_songs > 63; 0-based -> 1..64 songs)
//                9=ERR_FIRST_SONG (first_song > num_songs)
//                10=ERR_SONGS_PTR_OOB (resolved songs_ptr outside [20, buf_len))
//                11=ERR_SONGS_TABLE_OOB (songs_ptr + (num_songs + 1) * 4 > buf_len)
//                12=ERR_AUTHOR_UNTERM (author string missing NUL terminator before buf_len)
//                13=ERR_MISC_UNTERM (misc string missing NUL terminator before buf_len)
//   7801       : tmp_found_nul
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn be16_s(s:ints, o:int) -> int =
  let u = r(s, o) * 256 + r(s, o + 1) in
  u >= 32768 ? u - 65536 : u;

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(__l_clr_step, 512, s, 0);

fn wr_be16_u(s:ints, off:int, v:int) -> ints =
  let s1 = w(s, off, (v / 256) % 256) in
  w(s1, off + 1, v % 256);

fn wr_be16_s(s:ints, off:int, v:int) -> ints =
  let u = v < 0 ? v + 65536 : v in
  wr_be16_u(s, off, u);

fn __l_magic_ok(s:ints) -> int =
  (r(s, 0) == 90 && r(s, 1) == 88 && r(s, 2) == 65 && r(s, 3) == 89 &&
   r(s, 4) == 69 && r(s, 5) == 77 && r(s, 6) == 85 && r(s, 7) == 76) ? 1 : 0;

// Check NUL terminator in [ptr, ptr + scan_len) (where scan_len = min(buf_len - ptr, 512))
fn __l_nul_step(s:ints, i:int, ctx:int) -> ints =
  let ptr = ctx / 1024 in
  let lim = ctx % 1024 in
  (i >= lim || r(s, 7801) != 0) ? s : (r(s, ptr + i) == 0 ? w(s, 7801, 1) : s);

fn __l_check_cstr(s:ints, ptr:int, buf_len:int) -> ints =
  let avail = buf_len - ptr in
  let lim = avail > 512 ? 512 : avail in
  let s1 = w(s, 7801, 0) in
  iterate(__l_nul_step, 512, s1, ptr * 1024 + lim);

fn __l_check_strings(s:ints, aptr:int, mptr:int, buf_len:int) -> ints =
  let s1 = __l_check_cstr(s, aptr, buf_len) in
  let a_ok = r(s1, 7801) in
  let s2 = __l_check_cstr(s1, mptr, buf_len) in
  let m_ok = r(s2, 7801) in
  let e = a_ok == 0 ? 12 : (m_ok == 0 ? 13 : 0) in
  w(s2, 7800, e);

fn __l_parse_fields(s:ints, buf_len:int) -> ints =
  let mag_ok = __l_magic_ok(s) in
  let fver = r(s, 8) in
  let pver = r(s, 9) in
  let sp_rel = be16_s(s, 10) in
  let sp_ptr = 10 + sp_rel in
  let a_ptr = 12 + be16_s(s, 12) in
  let m_ptr = 14 + be16_s(s, 14) in
  let nsongs = r(s, 16) in
  let fsong = r(s, 17) in
  let s_ptr = 18 + be16_s(s, 18) in
  let sp_bad = (sp_rel != 0 && (sp_ptr < 20 || sp_ptr >= buf_len)) ? 1 : 0 in
  let a_bad = (a_ptr < 20 || a_ptr >= buf_len) ? 1 : 0 in
  let m_bad = (m_ptr < 20 || m_ptr >= buf_len) ? 1 : 0 in
  let s_bad = (s_ptr < 20 || s_ptr >= buf_len) ? 1 : 0 in
  let tbl_end = s_ptr + (nsongs + 1) * 4 in
  let e = mag_ok == 0 ? 2 :
          (fver > 3 ? 3 :
          (pver > 3 ? 4 :
          (sp_bad != 0 ? 5 :
          (a_bad != 0 ? 6 :
          (m_bad != 0 ? 7 :
          (nsongs > 63 ? 8 :
          (fsong > nsongs ? 9 :
          (s_bad != 0 ? 10 :
          (tbl_end > buf_len ? 11 : 0))))))))) in
  e != 0 ? w(s, 7800, e) : __l_check_strings(s, a_ptr, m_ptr, buf_len);

fn parse_ay(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7800, 0) in
  buf_len < 20 ? w(s0, 7800, 1) : __l_parse_fields(s0, buf_len);

// Baseline valid ZXAYEMUL buffer (buf_len = 64)
// 0..7="ZXAYEMUL", fver=0, pver=0, sp=0, author_rel=8 (ptr=20 "A\0"),
// misc_rel=8 (ptr=22 "M\0"), num_songs=0 (1 song), first_song=0, songs_rel=6 (ptr=24, end=28 <= 64)
fn build_valid_ay(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w(s0, 0, 90) in
  let s2 = w(s1, 1, 88) in
  let s3 = w(s2, 2, 65) in
  let s4 = w(s3, 3, 89) in
  let s5 = w(s4, 4, 69) in
  let s6 = w(s5, 5, 77) in
  let s7 = w(s6, 6, 85) in
  let s8 = w(s7, 7, 76) in
  let s9 = wr_be16_s(s8, 10, 0) in
  let s10 = wr_be16_s(s9, 12, 8) in
  let s11 = wr_be16_s(s10, 14, 8) in
  let s12 = w(s11, 16, 0) in
  let s13 = w(s12, 17, 0) in
  let s14 = wr_be16_s(s13, 18, 6) in
  let s15 = w(s14, 20, 65) in
  w(s15, 22, 77);

fn rec_test(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);
fn check_err(s:ints, tid:int, exp_err:int) -> ints =
  rec_test(s, tid, r(s, 7800) == exp_err ? 1 : 0);

// Group 1 (1..15): valid + truncation + magic + versions
fn t01(s:ints) -> ints = check_err(parse_ay(build_valid_ay(s), 64), 1, 0);
fn t02(s:ints) -> ints = check_err(parse_ay(build_valid_ay(s), 28), 2, 0);
fn t03(s:ints) -> ints = check_err(parse_ay(build_valid_ay(s), 0), 3, 1);
fn t04(s:ints) -> ints = check_err(parse_ay(build_valid_ay(s), 19), 4, 1);
fn t05(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 0, 88), 64), 5, 2);
fn t06(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 3, 90), 64), 6, 2);
fn t07(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 4, 65), 64), 7, 2);
fn t08(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 7, 77), 64), 8, 2);
fn t09(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 8, 3), 64), 9, 0);
fn t10(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 8, 4), 64), 10, 3);
fn t11(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 8, 255), 64), 11, 3);
fn t12(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 9, 3), 64), 12, 0);
fn t13(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 9, 4), 64), 13, 4);
fn t14(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 9, 99), 64), 14, 4);
fn t15(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 10, 20), 64), 15, 0);

// Group 2 (16..30): special_player / author / misc pointer bounds
fn t16(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 10, 10), 64), 16, 0);
fn t17(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 10, 9), 64), 17, 5);
fn t18(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 10, -1), 64), 18, 5);
fn t19(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 10, 54), 64), 19, 5);
fn t20(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 12, 7), 64), 20, 6);
fn t21(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 12, -12), 64), 21, 6);
fn t22(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 12, 52), 64), 22, 6);
fn t23(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 12, 100), 64), 23, 6);
fn t24(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 14, 5), 64), 24, 7);
fn t25(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 14, -1), 64), 25, 7);
fn t26(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 14, 50), 64), 26, 7);
fn t27(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 16, 64), 300), 27, 8);
fn t28(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 16, 255), 2000), 28, 8);
fn t29(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 16, 63), 300), 29, 0);
fn t30(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 17, 1), 64), 30, 9);

// Group 3 (31..44): first_song + songs table bounds + NUL terminator checks
fn t31(s:ints) -> ints = check_err(parse_ay(w(w(build_valid_ay(s), 16, 3), 17, 3), 64), 31, 0);
fn t32(s:ints) -> ints = check_err(parse_ay(w(w(build_valid_ay(s), 16, 3), 17, 4), 64), 32, 9);
fn t33(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 18, 1), 64), 33, 10);
fn t34(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 18, -5), 64), 34, 10);
fn t35(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 18, 46), 64), 35, 10);
fn t36(s:ints) -> ints = check_err(parse_ay(build_valid_ay(s), 27), 36, 11);
fn t37(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 16, 10), 64), 37, 11);
fn t38(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 16, 9), 64), 38, 0);
fn t39(s:ints) -> ints = check_err(parse_ay(w(build_valid_ay(s), 21, 66), 64), 39, 0); // "AM\0"
fn t40(s:ints) -> ints = check_err(parse_ay(w(wr_be16_s(build_valid_ay(s), 12, 49), 61, 65), 64), 40, 0); // "A\0" at 61..62
fn t41(s:ints) -> ints = check_err(parse_ay(w(w(w(wr_be16_s(build_valid_ay(s), 12, 49), 61, 65), 62, 66), 63, 67), 64), 41, 12);
fn t42(s:ints) -> ints = check_err(parse_ay(w(w(w(wr_be16_s(build_valid_ay(s), 14, 47), 61, 77), 62, 78), 63, 79), 64), 42, 13);
fn t43(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 18, 42), 64), 43, 0); // ptr=60, end=64
fn t44(s:ints) -> ints = check_err(parse_ay(wr_be16_s(build_valid_ay(s), 18, 43), 64), 44, 11); // ptr=61, end=65 > 64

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
  let a7 = w(a6, 7943, 1515733337) in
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
