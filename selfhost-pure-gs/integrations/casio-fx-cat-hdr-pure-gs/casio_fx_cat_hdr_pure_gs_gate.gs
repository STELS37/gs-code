// Casio CFX/FX-9860 .cat/.g1m USBPower 32-Byte Header Validator (Pure-GS zero-libc ELF64)
// Strict linear s:ints, flat iterate, no nested iterate, no bit-31 shifts, no libc.
// Scratch slots 16..23 inside 396-byte op=99 --region-result window.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_byte(b:int) -> int = (b >= 0 && b <= 255) ? 1 : 0;
fn is_name_char(b:int) -> int = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;
fn is_nonempty_char(b:int) -> int = (b > 32 && b <= 126) ? 1 : 0;

fn chk_bytes_step(s:ints, i:int) -> ints =
  let ok = r(s, 23) & is_byte(r(s, 64 + i)) in
  w(s, 23, ok);

fn chk_name_step(s:ints, i:int) -> ints =
  let b = r(s, 88 + i) in
  let ok = r(s, 24) & is_name_char(b) in
  let ne = r(s, 25) | is_nonempty_char(b) in
  let s1 = w(s, 24, ok) in
  w(s1, 25, ne);

fn raw_mag_eq(s:ints) -> int =
  (r(s, 64) == 85 && r(s, 65) == 83 && r(s, 66) == 66 && r(s, 67) == 80 && r(s, 68) == 111 && r(s, 69) == 119 && r(s, 70) == 101 && r(s, 71) == 114 && r(s, 72) == 0) ? 1 : 0;

fn inv_mag_eq(s:ints) -> int =
  (r(s, 64) == 170 && r(s, 65) == 172 && r(s, 66) == 189 && r(s, 67) == 175 && r(s, 68) == 144 && r(s, 69) == 136 && r(s, 70) == 154 && r(s, 71) == 141) ? 1 : 0;

fn validate_casio(s:ints) -> ints =
  let buf_len = r(s, 1) in
  let s1 = w(s, 23, 1) in
  let s2 = iterate(chk_bytes_step, 32, s1) in
  let s3 = w(s2, 24, 1) in
  let s4 = w(s3, 25, 0) in
  let s5 = iterate(chk_name_step, 8, s4) in
  let len_ok = (buf_len >= 32 && buf_len <= 16777216) ? 1 : 0 in
  let okb = r(s5, 23) in
  let mag_ok = (raw_mag_eq(s5) == 1 || inv_mag_eq(s5) == 1) ? 1 : 0 in
  let b16 = r(s5, 80) in
  let b17 = r(s5, 81) in
  let b18 = r(s5, 82) in
  let b19 = r(s5, 83) in
  let fsize = b16 >= 128 ? -1 : ((b16 << 24) | (b17 << 16) | (b18 << 8) | b19) in
  let sz_ok = (fsize >= 32 && fsize == buf_len) ? 1 : 0 in
  let nobj = (r(s5, 86) << 8) | r(s5, 87) in
  let obj_ok = (nobj >= 1 && nobj <= 32) ? 1 : 0 in
  let name_ok = (r(s5, 24) == 1 && r(s5, 25) == 1) ? 1 : 0 in
  let err = len_ok == 0 ? 1 : (okb == 0 ? 6 : (mag_ok == 0 ? 2 : (sz_ok == 0 ? 3 : (obj_ok == 0 ? 4 : (name_ok == 0 ? 5 : 0))))) in
  let ok = err == 0 ? 1 : 0 in
  let s6 = w(s5, 16, ok) in
  let s7 = w(s6, 17, err) in
  let s8 = w(s7, 18, nobj) in
  let s9 = w(s8, 19, fsize) in
  w(s9, 20, inv_mag_eq(s9));

fn log_test(s:ints, exp_ok:int, exp_err:int) -> ints =
  let s1 = validate_casio(s) in
  let got_ok = r(s1, 16) in
  let got_err = r(s1, 17) in
  let pf = (got_ok == exp_ok && got_err == exp_err) ? 1 : 0 in
  let pc = r(s1, 21) + pf in
  let tc = r(s1, 22) + 1 in
  let s2 = w(s1, 21, pc) in
  w(s2, 22, tc);

fn set_raw_mag(s:ints) -> ints =
  let rm0 = w(s, 64, 85) in
  let rm1 = w(rm0, 65, 83) in
  let rm2 = w(rm1, 66, 66) in
  let rm3 = w(rm2, 67, 80) in
  let rm4 = w(rm3, 68, 111) in
  let rm5 = w(rm4, 69, 119) in
  let rm6 = w(rm5, 70, 101) in
  let rm7 = w(rm6, 71, 114) in
  w(rm7, 72, 0);

fn set_inv_mag(s:ints) -> ints =
  let im0 = w(s, 64, 170) in
  let im1 = w(im0, 65, 172) in
  let im2 = w(im1, 66, 189) in
  let im3 = w(im2, 67, 175) in
  let im4 = w(im3, 68, 144) in
  let im5 = w(im4, 69, 136) in
  let im6 = w(im5, 70, 154) in
  let im7 = w(im6, 71, 141) in
  w(im7, 72, 0);

fn clr_buf_step(s:ints, i:int) -> ints = w(s, 64 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 32, s);

fn test_00_pos_raw_min32(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 32) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 32) in
  let z1 = w(z0, 87, 1) in
  let z2 = w(z1, 88, 77) in
  let z3 = w(z2, 89, 65) in
  let z4 = w(z3, 90, 73) in
  let z5 = w(z4, 91, 78) in
  let z6 = w(z5, 92, 32) in
  let z7 = w(z6, 93, 32) in
  let z8 = w(z7, 94, 32) in
  let z9 = w(z8, 95, 32) in
  log_test(z9, 1, 0);

fn test_01_pos_raw_64_n2(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 2) in
  let z4 = w(z3, 88, 80) in
  let z5 = w(z4, 89, 82) in
  let z6 = w(z5, 90, 79) in
  let z7 = w(z6, 91, 71) in
  let z8 = w(z7, 92, 49) in
  log_test(z8, 1, 0);

fn test_02_pos_raw_512_n16(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 512) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 82, 2) in
  let z1 = w(z0, 84, 171) in
  let z2 = w(z1, 85, 205) in
  let z3 = w(z2, 87, 16) in
  let z4 = w(z3, 88, 84) in
  let z5 = w(z4, 89, 69) in
  let z6 = w(z5, 90, 83) in
  let z7 = w(z6, 91, 84) in
  let z8 = w(z7, 92, 49) in
  let z9 = w(z8, 93, 50) in
  let z10 = w(z9, 94, 51) in
  let z11 = w(z10, 95, 52) in
  log_test(z11, 1, 0);

fn test_03_pos_raw_65k_n32(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 65536) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 81, 1) in
  let z1 = w(z0, 84, 255) in
  let z2 = w(z1, 85, 255) in
  let z3 = w(z2, 87, 32) in
  let z4 = w(z3, 88, 65) in
  let z5 = w(z4, 89, 32) in
  let z6 = w(z5, 90, 32) in
  let z7 = w(z6, 91, 32) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 1, 0);

fn test_04_pos_inv_min32(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 32) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 83, 32) in
  let z1 = w(z0, 85, 1) in
  let z2 = w(z1, 87, 1) in
  let z3 = w(z2, 88, 77) in
  let z4 = w(z3, 89, 65) in
  let z5 = w(z4, 90, 73) in
  let z6 = w(z5, 91, 78) in
  let z7 = w(z6, 92, 32) in
  let z8 = w(z7, 93, 32) in
  let z9 = w(z8, 94, 32) in
  let z10 = w(z9, 95, 32) in
  log_test(z10, 1, 0);

fn test_05_pos_inv_fmt_f3(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 128) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 72, 243) in
  let z1 = w(z0, 83, 128) in
  let z2 = w(z1, 84, 34) in
  let z3 = w(z2, 85, 34) in
  let z4 = w(z3, 87, 3) in
  let z5 = w(z4, 88, 67) in
  let z6 = w(z5, 89, 65) in
  let z7 = w(z6, 90, 76) in
  let z8 = w(z7, 91, 67) in
  let z9 = w(z8, 92, 95) in
  let z10 = w(z9, 93, 48) in
  let z11 = w(z10, 94, 49) in
  let z12 = w(z11, 95, 32) in
  log_test(z12, 1, 0);

fn test_06_pos_inv_n32(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 4096) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 82, 16) in
  let z1 = w(z0, 84, 85) in
  let z2 = w(z1, 85, 170) in
  let z3 = w(z2, 87, 32) in
  let z4 = w(z3, 88, 80) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 67) in
  let z7 = w(z6, 91, 75) in
  let z8 = w(z7, 92, 69) in
  let z9 = w(z8, 93, 68) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 1, 0);

fn test_07_pos_inv_nulpad(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 256) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 82, 1) in
  let z1 = w(z0, 84, 1) in
  let z2 = w(z1, 85, 2) in
  let z3 = w(z2, 87, 5) in
  let z4 = w(z3, 88, 88) in
  log_test(z4, 1, 0);

fn test_08_pos_raw_tilde(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 96) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 96) in
  let z1 = w(z0, 85, 16) in
  let z2 = w(z1, 87, 4) in
  let z3 = w(z2, 88, 126) in
  let z4 = w(z3, 89, 68) in
  let z5 = w(z4, 90, 65) in
  let z6 = w(z5, 91, 84) in
  let z7 = w(z6, 92, 65) in
  let z8 = w(z7, 93, 126) in
  let z9 = w(z8, 94, 32) in
  let z10 = w(z9, 95, 32) in
  log_test(z10, 1, 0);

fn test_09_pos_raw_bang(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 80) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 80) in
  let z1 = w(z0, 85, 32) in
  let z2 = w(z1, 87, 7) in
  let z3 = w(z2, 88, 33) in
  let z4 = w(z3, 89, 65) in
  let z5 = w(z4, 90, 80) in
  let z6 = w(z5, 91, 80) in
  let z7 = w(z6, 92, 33) in
  let z8 = w(z7, 93, 32) in
  let z9 = w(z8, 94, 32) in
  let z10 = w(z9, 95, 32) in
  log_test(z10, 1, 0);

fn test_10_pos_raw_n10(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 1024) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 82, 4) in
  let z1 = w(z0, 84, 119) in
  let z2 = w(z1, 85, 119) in
  let z3 = w(z2, 87, 10) in
  let z4 = w(z3, 88, 71) in
  let z5 = w(z4, 89, 49) in
  let z6 = w(z5, 90, 77) in
  let z7 = w(z6, 91, 70) in
  let z8 = w(z7, 92, 73) in
  let z9 = w(z8, 93, 76) in
  let z10 = w(z9, 94, 69) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 1, 0);

fn test_11_pos_inv_n1(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 32) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 72, 16) in
  let z1 = w(z0, 83, 32) in
  let z2 = w(z1, 84, 128) in
  let z3 = w(z2, 85, 128) in
  let z4 = w(z3, 87, 1) in
  let z5 = w(z4, 88, 90) in
  let z6 = w(z5, 89, 32) in
  let z7 = w(z6, 90, 32) in
  let z8 = w(z7, 91, 32) in
  let z9 = w(z8, 92, 32) in
  let z10 = w(z9, 93, 32) in
  let z11 = w(z10, 94, 32) in
  let z12 = w(z11, 95, 32) in
  log_test(z12, 1, 0);

fn test_12_pos_raw_space_in(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 87, 1) in
  let z2 = w(z1, 88, 77) in
  let z3 = w(z2, 89, 89) in
  let z4 = w(z3, 90, 32) in
  let z5 = w(z4, 91, 80) in
  let z6 = w(z5, 92, 82) in
  let z7 = w(z6, 93, 79) in
  let z8 = w(z7, 94, 71) in
  let z9 = w(z8, 95, 32) in
  log_test(z9, 1, 0);

fn test_13_pos_inv_1m(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 1048576) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 72, 255) in
  let z1 = w(z0, 81, 16) in
  let z2 = w(z1, 84, 67) in
  let z3 = w(z2, 85, 33) in
  let z4 = w(z3, 87, 8) in
  let z5 = w(z4, 88, 66) in
  let z6 = w(z5, 89, 73) in
  let z7 = w(z6, 90, 71) in
  let z8 = w(z7, 91, 80) in
  let z9 = w(z8, 92, 65) in
  let z10 = w(z9, 93, 67) in
  let z11 = w(z10, 94, 75) in
  let z12 = w(z11, 95, 32) in
  log_test(z12, 1, 0);

fn test_14_pos_raw_16m(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 16777216) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 80, 1) in
  let z1 = w(z0, 87, 1) in
  let z2 = w(z1, 88, 77) in
  let z3 = w(z2, 89, 65) in
  let z4 = w(z3, 90, 88) in
  let z5 = w(z4, 91, 70) in
  let z6 = w(z5, 92, 73) in
  let z7 = w(z6, 93, 76) in
  let z8 = w(z7, 94, 69) in
  let z9 = w(z8, 95, 32) in
  log_test(z9, 1, 0);

fn test_15_pos_inv_digits(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 192) in
  let sm = set_inv_mag(sl) in
  let z0 = w(sm, 83, 192) in
  let z1 = w(z0, 84, 153) in
  let z2 = w(z1, 85, 153) in
  let z3 = w(z2, 87, 12) in
  let z4 = w(z3, 88, 48) in
  let z5 = w(z4, 89, 49) in
  let z6 = w(z5, 90, 50) in
  let z7 = w(z6, 91, 51) in
  let z8 = w(z7, 92, 52) in
  let z9 = w(z8, 93, 53) in
  let z10 = w(z9, 94, 54) in
  let z11 = w(z10, 95, 55) in
  log_test(z11, 1, 0);

fn test_16_neg_len0(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 0) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 84, 18) in
  let z1 = w(z0, 85, 52) in
  let z2 = w(z1, 87, 1) in
  let z3 = w(z2, 88, 77) in
  let z4 = w(z3, 89, 65) in
  let z5 = w(z4, 90, 73) in
  let z6 = w(z5, 91, 78) in
  let z7 = w(z6, 92, 32) in
  let z8 = w(z7, 93, 32) in
  let z9 = w(z8, 94, 32) in
  let z10 = w(z9, 95, 32) in
  log_test(z10, 0, 1);

fn test_17_neg_len8(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 8) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 8) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 1);

fn test_18_neg_len16(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 16) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 16) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 1);

fn test_19_neg_len31(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 31) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 31) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 1);

fn test_20_neg_len_over(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 16777217) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 80, 1) in
  let z1 = w(z0, 83, 1) in
  let z2 = w(z1, 84, 18) in
  let z3 = w(z2, 85, 52) in
  let z4 = w(z3, 87, 1) in
  let z5 = w(z4, 88, 77) in
  let z6 = w(z5, 89, 65) in
  let z7 = w(z6, 90, 73) in
  let z8 = w(z7, 91, 78) in
  let z9 = w(z8, 92, 32) in
  let z10 = w(z9, 93, 32) in
  let z11 = w(z10, 94, 32) in
  let z12 = w(z11, 95, 32) in
  log_test(z12, 0, 1);

fn test_21_neg_mag0(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 88) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_22_neg_mag1(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 88) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_23_neg_mag2(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 88) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_24_neg_mag3(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 88) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_25_neg_mag4(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 88) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_26_neg_mag5(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 88) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_27_neg_mag6(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 88) in
  let z7 = w(z6, 71, 114) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_28_neg_mag7(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let z0 = w(sl, 64, 85) in
  let z1 = w(z0, 65, 83) in
  let z2 = w(z1, 66, 66) in
  let z3 = w(z2, 67, 80) in
  let z4 = w(z3, 68, 111) in
  let z5 = w(z4, 69, 119) in
  let z6 = w(z5, 70, 101) in
  let z7 = w(z6, 71, 88) in
  let z8 = w(z7, 83, 64) in
  let z9 = w(z8, 84, 18) in
  let z10 = w(z9, 85, 52) in
  let z11 = w(z10, 87, 1) in
  let z12 = w(z11, 88, 77) in
  let z13 = w(z12, 89, 65) in
  let z14 = w(z13, 90, 73) in
  let z15 = w(z14, 91, 78) in
  let z16 = w(z15, 92, 32) in
  let z17 = w(z16, 93, 32) in
  let z18 = w(z17, 94, 32) in
  let z19 = w(z18, 95, 32) in
  log_test(z19, 0, 2);

fn test_29_neg_raw_fmt1(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 72, 1) in
  let z1 = w(z0, 83, 64) in
  let z2 = w(z1, 84, 18) in
  let z3 = w(z2, 85, 52) in
  let z4 = w(z3, 87, 1) in
  let z5 = w(z4, 88, 77) in
  let z6 = w(z5, 89, 65) in
  let z7 = w(z6, 90, 73) in
  let z8 = w(z7, 91, 78) in
  let z9 = w(z8, 92, 32) in
  let z10 = w(z9, 93, 32) in
  let z11 = w(z10, 94, 32) in
  let z12 = w(z11, 95, 32) in
  log_test(z12, 0, 2);

fn test_30_neg_sz_zero(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 84, 18) in
  let z1 = w(z0, 85, 52) in
  let z2 = w(z1, 87, 1) in
  let z3 = w(z2, 88, 77) in
  let z4 = w(z3, 89, 65) in
  let z5 = w(z4, 90, 73) in
  let z6 = w(z5, 91, 78) in
  let z7 = w(z6, 92, 32) in
  let z8 = w(z7, 93, 32) in
  let z9 = w(z8, 94, 32) in
  let z10 = w(z9, 95, 32) in
  log_test(z10, 0, 3);

fn test_31_neg_sz_m1(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 63) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 3);

fn test_32_neg_sz_p1(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 65) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 3);

fn test_33_neg_sz_bit31(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 80, 128) in
  let z1 = w(z0, 83, 64) in
  let z2 = w(z1, 84, 18) in
  let z3 = w(z2, 85, 52) in
  let z4 = w(z3, 87, 1) in
  let z5 = w(z4, 88, 77) in
  let z6 = w(z5, 89, 65) in
  let z7 = w(z6, 90, 73) in
  let z8 = w(z7, 91, 78) in
  let z9 = w(z8, 92, 32) in
  let z10 = w(z9, 93, 32) in
  let z11 = w(z10, 94, 32) in
  let z12 = w(z11, 95, 32) in
  log_test(z12, 0, 3);

fn test_34_neg_sz_big(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 80, 1) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 3);

fn test_35_neg_nobj_0(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 88, 77) in
  let z4 = w(z3, 89, 65) in
  let z5 = w(z4, 90, 73) in
  let z6 = w(z5, 91, 78) in
  let z7 = w(z6, 92, 32) in
  let z8 = w(z7, 93, 32) in
  let z9 = w(z8, 94, 32) in
  let z10 = w(z9, 95, 32) in
  log_test(z10, 0, 4);

fn test_36_neg_nobj_33(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 33) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 4);

fn test_37_neg_nobj_64(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 64) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 4);

fn test_38_neg_nobj_255(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 255) in
  let z4 = w(z3, 88, 77) in
  let z5 = w(z4, 89, 65) in
  let z6 = w(z5, 90, 73) in
  let z7 = w(z6, 91, 78) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 4);

fn test_39_neg_name_nul(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  log_test(z3, 0, 5);

fn test_40_neg_name_spc(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 32) in
  let z5 = w(z4, 89, 32) in
  let z6 = w(z5, 90, 32) in
  let z7 = w(z6, 91, 32) in
  let z8 = w(z7, 92, 32) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 5);

fn test_41_neg_name_ctl(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 65) in
  let z5 = w(z4, 89, 66) in
  let z6 = w(z5, 90, 1) in
  let z7 = w(z6, 91, 67) in
  let z8 = w(z7, 92, 68) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 5);

fn test_42_neg_name_del(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 65) in
  let z5 = w(z4, 89, 66) in
  let z6 = w(z5, 90, 127) in
  let z7 = w(z6, 91, 67) in
  let z8 = w(z7, 92, 68) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 5);

fn test_43_neg_name_hi(s:ints) -> ints =
  let sc = clr_buf(s) in
  let sl = w(sc, 1, 64) in
  let sm = set_raw_mag(sl) in
  let z0 = w(sm, 83, 64) in
  let z1 = w(z0, 84, 18) in
  let z2 = w(z1, 85, 52) in
  let z3 = w(z2, 87, 1) in
  let z4 = w(z3, 88, 65) in
  let z5 = w(z4, 89, 66) in
  let z6 = w(z5, 90, 128) in
  let z7 = w(z6, 91, 67) in
  let z8 = w(z7, 92, 68) in
  let z9 = w(z8, 93, 32) in
  let z10 = w(z9, 94, 32) in
  let z11 = w(z10, 95, 32) in
  log_test(z11, 0, 5);

fn run_selftest(s:ints) -> ints =
  let sa = w(s, 21, 0) in
  let s0 = w(sa, 22, 0) in
  let t00 = test_00_pos_raw_min32(s0) in
  let t01 = test_01_pos_raw_64_n2(t00) in
  let t02 = test_02_pos_raw_512_n16(t01) in
  let t03 = test_03_pos_raw_65k_n32(t02) in
  let t04 = test_04_pos_inv_min32(t03) in
  let t05 = test_05_pos_inv_fmt_f3(t04) in
  let t06 = test_06_pos_inv_n32(t05) in
  let t07 = test_07_pos_inv_nulpad(t06) in
  let t08 = test_08_pos_raw_tilde(t07) in
  let t09 = test_09_pos_raw_bang(t08) in
  let t10 = test_10_pos_raw_n10(t09) in
  let t11 = test_11_pos_inv_n1(t10) in
  let t12 = test_12_pos_raw_space_in(t11) in
  let t13 = test_13_pos_inv_1m(t12) in
  let t14 = test_14_pos_raw_16m(t13) in
  let t15 = test_15_pos_inv_digits(t14) in
  let t16 = test_16_neg_len0(t15) in
  let t17 = test_17_neg_len8(t16) in
  let t18 = test_18_neg_len16(t17) in
  let t19 = test_19_neg_len31(t18) in
  let t20 = test_20_neg_len_over(t19) in
  let t21 = test_21_neg_mag0(t20) in
  let t22 = test_22_neg_mag1(t21) in
  let t23 = test_23_neg_mag2(t22) in
  let t24 = test_24_neg_mag3(t23) in
  let t25 = test_25_neg_mag4(t24) in
  let t26 = test_26_neg_mag5(t25) in
  let t27 = test_27_neg_mag6(t26) in
  let t28 = test_28_neg_mag7(t27) in
  let t29 = test_29_neg_raw_fmt1(t28) in
  let t30 = test_30_neg_sz_zero(t29) in
  let t31 = test_31_neg_sz_m1(t30) in
  let t32 = test_32_neg_sz_p1(t31) in
  let t33 = test_33_neg_sz_bit31(t32) in
  let t34 = test_34_neg_sz_big(t33) in
  let t35 = test_35_neg_nobj_0(t34) in
  let t36 = test_36_neg_nobj_33(t35) in
  let t37 = test_37_neg_nobj_64(t36) in
  let t38 = test_38_neg_nobj_255(t37) in
  let t39 = test_39_neg_name_nul(t38) in
  let t40 = test_40_neg_name_spc(t39) in
  let t41 = test_41_neg_name_ctl(t40) in
  let t42 = test_42_neg_name_del(t41) in
  let t43 = test_43_neg_name_hi(t42) in
  let pc = r(t43, 21) in
  let tc = r(t43, 22) in
  let all_ok = (pc == tc && tc == 44) ? 1 : 0 in
  let ec = all_ok == 1 ? 0 : 9 in
  let r0 = w(t43, 0, 1128354639) in
  let r1 = w(r0, 1, all_ok) in
  let r2 = w(r1, 2, ec) in
  let r3 = w(r2, 3, pc) in
  let r4 = w(r3, 4, pc) in
  let r5 = w(r4, 5, tc) in
  let r6 = w(r5, 6, 32) in
  w(r6, 7, 1);

fn run_verify(s:ints) -> ints =
  let s1 = validate_casio(s) in
  let ok = r(s1, 16) in
  let err = r(s1, 17) in
  let nobj = r(s1, 18) in
  let fsz = r(s1, 19) in
  let inv = r(s1, 20) in
  let r0 = w(s1, 0, 1128354639) in
  let r1 = w(r0, 1, ok) in
  let r2 = w(r1, 2, err) in
  let r3 = w(r2, 3, nobj) in
  let r4 = w(r3, 4, ok) in
  let r5 = w(r4, 5, 1) in
  let r6 = w(r5, 6, fsz) in
  w(r6, 7, inv);

fn main(s:ints) -> ints =
  let op = r(s, 0) in
  op == 1 ? run_verify(s) : run_selftest(s);
