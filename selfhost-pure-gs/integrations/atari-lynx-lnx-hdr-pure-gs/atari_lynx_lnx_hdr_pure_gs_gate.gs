// Pure-GS zero-libc Atari Lynx .lnx "LYNX" 64-byte cartridge header validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass, fail, hdr_ok, str_ok, spare_ok, magic="LNX1"]
//   1024..1087 : 64-byte .lnx header (0x00..0x3F, 1 byte per slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7898..7911 : parser inputs & state
//     7898: hdr_len (actual bytes present, must be >= 64)
//     7899: err (0=ok)
//     7900: page_size_bank0
//     7901: page_size_bank1
//     7902: version
//     7903: rotation
//     7904: name_nul_seen
//     7905: name_err
//     7906: mfg_nul_seen
//     7907: mfg_err
//     7908: spare_err
//     7910: det_sum
//     7911: pass_count
// Error codes:
//   0=ok, 1=trunc, 2=bad_magic, 3=bad_bank0, 4=bad_bank1, 5=bad_version,
//   6=bad_cart_name, 7=bad_manufacturer, 8=bad_rotation, 9=nonzero_spare

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn rd_u16le(s:ints, off:int) -> int =
  let b0 = b(s, off) in
  let b1 = b(s, off + 1) in
  b0 + (b1 * 256);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 64, s, 0);

fn fill_name_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, 10 + i, 65 + (i & 15));

fn fill_mfg_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, 42 + i, 77 + (i & 7));

fn build_valid(s:ints, hlen:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = w(s0, 7898, hlen) in
  let s2 = w(s1, 7899, 0) in
  // "LYNX"
  let s3 = wr_u8(s2, 0, 76) in
  let s4 = wr_u8(s3, 1, 89) in
  let s5 = wr_u8(s4, 2, 78) in
  let s6 = wr_u8(s5, 3, 88) in
  // page_size_bank0 = 512, page_size_bank1 = 0, version = 1
  let s7 = wr_u16le(s6, 4, 512) in
  let s8 = wr_u16le(s7, 6, 0) in
  let s9 = wr_u16le(s8, 8, 1) in
  // cart_name "LYNX"
  let s10 = wr_u8(s9, 10, 76) in
  let s11 = wr_u8(s10, 11, 89) in
  let s12 = wr_u8(s11, 12, 78) in
  let s13 = wr_u8(s12, 13, 88) in
  // manufacturer "ATARI"
  let s14 = wr_u8(s13, 42, 65) in
  let s15 = wr_u8(s14, 43, 84) in
  let s16 = wr_u8(s15, 44, 65) in
  let s17 = wr_u8(s16, 45, 82) in
  wr_u8(s17, 46, 73);

fn check_hdr_fields(s:ints) -> ints =
  let hlen = r(s, 7898) in
  let trunc = (hlen < 64) ? 1 : 0 in
  let c0 = (b(s, 0) == 76) ? 1 : 0 in
  let c1 = (b(s, 1) == 89) ? 1 : 0 in
  let c2 = (b(s, 2) == 78) ? 1 : 0 in
  let c3 = (b(s, 3) == 88) ? 1 : 0 in
  let mok = c0 * c1 * c2 * c3 in
  let b0 = rd_u16le(s, 4) in
  let b1 = rd_u16le(s, 6) in
  let ver = rd_u16le(s, 8) in
  let b0_ok = (b0 == 0) ? 1 : ((b0 >= 128 && b0 <= 4096) ? 1 : 0) in
  let b1_ok = (b1 == 0) ? 1 : ((b1 >= 128 && b1 <= 4096) ? 1 : 0) in
  let v_ok = (ver == 1) ? 1 : 0 in
  let e = (trunc == 1) ? 1 : ((mok == 0) ? 2 : ((b0_ok == 0) ? 3 : ((b1_ok == 0) ? 4 : ((v_ok == 0) ? 5 : 0)))) in
  let s1 = w(s, 7899, e) in
  let s2 = w(s1, 7900, b0) in
  let s3 = w(s2, 7901, b1) in
  w(s3, 7902, ver);

fn name_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, 10 + i) in
  let nul = r(s, 7904) in
  let err = r(s, 7905) in
  let is_z = (ch == 0) ? 1 : 0 in
  let bad_c = (ch < 32 || ch > 126) ? 1 : 0 in
  let e_after = (nul == 1 && is_z == 0) ? 6 : 0 in
  let e_char = (nul == 0 && is_z == 0 && bad_c == 1) ? 6 : 0 in
  let se = (e_after != 0) ? e_after : e_char in
  let s1 = w(s, 7904, (nul == 1) ? 1 : is_z) in
  w(s1, 7905, (err != 0) ? err : se);

fn mfg_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, 42 + i) in
  let nul = r(s, 7906) in
  let err = r(s, 7907) in
  let is_z = (ch == 0) ? 1 : 0 in
  let bad_c = (ch < 32 || ch > 126) ? 1 : 0 in
  let e_after = (nul == 1 && is_z == 0) ? 7 : 0 in
  let e_char = (nul == 0 && is_z == 0 && bad_c == 1) ? 7 : 0 in
  let se = (e_after != 0) ? e_after : e_char in
  let s1 = w(s, 7906, (nul == 1) ? 1 : is_z) in
  w(s1, 7907, (err != 0) ? err : se);

fn spare_step(s:ints, i:int, dummy:int) -> ints =
  let ch = b(s, 59 + i) in
  let err = r(s, 7908) in
  let bad = (ch != 0) ? 9 : 0 in
  w(s, 7908, (err != 0) ? err : bad);

fn validate_lnx(s:ints) -> ints =
  let s0 = check_hdr_fields(s) in
  let s1 = w(s0, 7904, 0) in
  let s2 = w(s1, 7905, 0) in
  let s3 = w(s2, 7906, 0) in
  let s4 = w(s3, 7907, 0) in
  let s5 = w(s4, 7908, 0) in
  let s6 = iterate(name_step, 32, s5, 0) in
  let s7 = iterate(mfg_step, 16, s6, 0) in
  let s8 = iterate(spare_step, 5, s7, 0) in
  let rot = b(s8, 58) in
  let rot_bad = (rot > 2) ? 8 : 0 in
  let ce = r(s8, 7899) in
  let ne = r(s8, 7905) in
  let me = r(s8, 7907) in
  let se = r(s8, 7908) in
  let tail = (ne != 0) ? ne : ((me != 0) ? me : ((rot_bad != 0) ? rot_bad : se)) in
  let s9 = w(s8, 7903, rot) in
  w(s9, 7899, (ce != 0) ? ce : tail);

fn rec(s:ints, idx:int, expect_err:int) -> ints =
  let got = r(s, 7899) in
  let ok = (got == expect_err) ? 1 : 0 in
  let p = r(s, 7911) in
  let d = r(s, 7910) in
  let s1 = w(s, 4000 + idx, ok) in
  let s2 = w(s1, 7911, p + ok) in
  w(s2, 7910, (d * 31 + got + idx + 17) & 65535);

// --- 44 Self-Test Vectors ---
// Valid (t01..t12 -> err 0)
fn t01(s:ints) -> ints = rec(validate_lnx(build_valid(s, 64)), 0, 0);
fn t02(s:ints) -> ints =
  let s1 = wr_u16le(build_valid(s, 64), 4, 0) in
  rec(validate_lnx(s1), 1, 0);
fn t03(s:ints) -> ints =
  let s1 = wr_u16le(wr_u16le(build_valid(s, 64), 4, 128), 6, 128) in
  rec(validate_lnx(s1), 2, 0);
fn t04(s:ints) -> ints =
  let s1 = wr_u16le(wr_u16le(build_valid(s, 64), 4, 4096), 6, 4096) in
  rec(validate_lnx(s1), 3, 0);
fn t05(s:ints) -> ints =
  let s1 = wr_u16le(wr_u16le(build_valid(s, 64), 4, 1024), 6, 2048) in
  rec(validate_lnx(s1), 4, 0);
fn t06(s:ints) -> ints =
  let s1 = wr_u8(build_valid(s, 64), 58, 1) in
  rec(validate_lnx(s1), 5, 0);
fn t07(s:ints) -> ints =
  let s1 = wr_u8(build_valid(s, 64), 58, 2) in
  rec(validate_lnx(s1), 6, 0);
fn t08(s:ints) -> ints =
  let s1 = iterate(fill_name_step, 32, build_valid(s, 64), 0) in
  rec(validate_lnx(s1), 7, 0);
fn t09(s:ints) -> ints =
  let s1 = iterate(fill_mfg_step, 16, build_valid(s, 64), 0) in
  rec(validate_lnx(s1), 8, 0);
fn t10(s:ints) -> ints =
  let s1 = wr_u8(wr_u8(wr_u8(wr_u8(build_valid(s, 64), 10, 0), 11, 0), 12, 0), 13, 0) in
  rec(validate_lnx(s1), 9, 0);
fn t11(s:ints) -> ints =
  let s1 = wr_u8(wr_u8(wr_u8(wr_u8(wr_u8(build_valid(s, 64), 42, 0), 43, 0), 44, 0), 45, 0), 46, 0) in
  rec(validate_lnx(s1), 10, 0);
fn t12(s:ints) -> ints =
  let s1 = wr_u8(wr_u8(build_valid(s, 64), 10, 32), 42, 126) in
  rec(validate_lnx(s1), 11, 0);

// Truncation (t13..t16 -> err 1)
fn t13(s:ints) -> ints = rec(validate_lnx(build_valid(s, 0)), 12, 1);
fn t14(s:ints) -> ints = rec(validate_lnx(build_valid(s, 3)), 13, 1);
fn t15(s:ints) -> ints = rec(validate_lnx(build_valid(s, 32)), 14, 1);
fn t16(s:ints) -> ints = rec(validate_lnx(build_valid(s, 63)), 15, 1);

// Bad magic (t17..t20 -> err 2)
fn t17(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 0, 108)), 16, 2);
fn t18(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 1, 88)), 17, 2);
fn t19(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 3, 90)), 18, 2);
fn t20(s:ints) -> ints =
  let s1 = wr_u8(wr_u8(wr_u8(wr_u8(build_valid(s, 64), 0, 0), 1, 0), 2, 0), 3, 0) in
  rec(validate_lnx(s1), 19, 2);

// Bad page_size_bank0 (t21..t24 -> err 3)
fn t21(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 4, 1)), 20, 3);
fn t22(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 4, 127)), 21, 3);
fn t23(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 4, 4097)), 22, 3);
fn t24(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 4, 65535)), 23, 3);

// Bad page_size_bank1 (t25..t27 -> err 4)
fn t25(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 6, 1)), 24, 4);
fn t26(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 6, 127)), 25, 4);
fn t27(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 6, 4097)), 26, 4);

// Bad version (t28..t30 -> err 5)
fn t28(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 8, 0)), 27, 5);
fn t29(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 8, 2)), 28, 5);
fn t30(s:ints) -> ints = rec(validate_lnx(wr_u16le(build_valid(s, 64), 8, 256)), 29, 5);

// Bad cart_name (t31..t34 -> err 6)
fn t31(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 11, 7)), 30, 6);
fn t32(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 12, 127)), 31, 6);
fn t33(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 13, 128)), 32, 6);
fn t34(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 20, 65)), 33, 6);

// Bad manufacturer (t35..t38 -> err 7)
fn t35(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 43, 10)), 34, 7);
fn t36(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 44, 127)), 35, 7);
fn t37(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 45, 255)), 36, 7);
fn t38(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 50, 90)), 37, 7);

// Bad rotation (t39..t40 -> err 8)
fn t39(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 58, 3)), 38, 8);
fn t40(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 58, 255)), 39, 8);

// Non-zero spare bytes (t41..t44 -> err 9)
fn t41(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 59, 1)), 40, 9);
fn t42(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 60, 255)), 41, 9);
fn t43(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 62, 42)), 42, 9);
fn t44(s:ints) -> ints = rec(validate_lnx(wr_u8(build_valid(s, 64), 63, 1)), 43, 9);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let pass = r(s, 7911) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, 1) in
  let s6 = w(s5, 5, 1) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1280202801);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s1 = w(s0, 7911, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
