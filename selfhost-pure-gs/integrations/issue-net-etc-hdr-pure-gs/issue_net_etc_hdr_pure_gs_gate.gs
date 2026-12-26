// issue-net-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux /etc/issue.net remote pre-login banners.
//
// Rules:
//   - Printable ASCII (32..126), HT (9), LF (10), CRLF (13, 10)
//   - Allowlisted '%' escapes: %h %t %d %s %r %v %m %%
//   - Rejects unknown '%' escapes, trailing lone '%', bare CR
//   - Rejects ANSI ESC (0x1B), BEL (0x07), NUL/control bytes (<32 except HT/LF/CR), >=127
//   - Rejects empty (len<=0) and oversized (len>256) banners
//
// MAGIC = 0x494E4554 ("INET") = 1229866324
// Output ABI (s:ints, size 8192):
//   s[0] = 1229866324 ("INET")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1229866324)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);

fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn is_net_esc(b: int) -> int =
  let c1 = bor(b == 104 ? 1 : 0, bor(b == 116 ? 1 : 0, bor(b == 100 ? 1 : 0, b == 115 ? 1 : 0))) in
  let c2 = bor(b == 114 ? 1 : 0, bor(b == 118 ? 1 : 0, bor(b == 109 ? 1 : 0, b == 37 ? 1 : 0))) in
  bor(c1, c2);

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_pct = b == 37 ? 1 : 0 in
  let esc_ok = is_net_esc(b) in
  let p0 = ph == 0 ? 1 : 0 in
  let p1 = ph == 1 ? 1 : 0 in
  let p2 = ph == 2 ? 1 : 0 in
  let e_ctl = ctl == 1 ? 1 : 0 in
  let e_cr = band(p2, bnot(is_lf)) == 1 ? 2 : 0 in
  let e_esc = band(p1, bnot(esc_ok)) == 1 ? 3 : 0 in
  let e1 = e0 == 0 ? e_ctl : e0 in
  let e2 = e1 == 0 ? e_cr : e1 in
  let e3 = e2 == 0 ? e_esc : e2 in
  let np = p1 == 1 ? 0 : (is_cr == 1 ? 2 : (band(p0, is_pct) == 1 ? 1 : 0)) in
  let s1 = ints_set(s, 203, e3) in
  ints_set(s1, 202, np);

fn validate(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  let bad_len = bor(n <= 0 ? 1 : 0, n > 256 ? 1 : 0) in
  let init_err = bad_len == 1 ? 4 : 0 in
  let s0 = ints_set(s, 202, 0) in
  let s1 = ints_set(s0, 203, init_err) in
  let scan_n = bad_len == 0 ? n : 0 in
  let s2 = iterate(step_byte, scan_n, s1, 0) in
  let eph = ints_get(s2, 202, 0) in
  let eof_esc = eph == 1 ? 5 : 0 in
  let eof_cr = eph == 2 ? 2 : 0 in
  let s3 = set_err(s2, eof_esc) in
  let s4 = set_err(s3, eof_cr) in
  let err = ints_get(s4, 203, 0) in
  let res = err == 0 ? 1 : 0 in
  ints_set(s4, 205, res);

fn rec_res(s: ints, idx: int, exp: int) -> ints =
  let got = ints_get(s, 205, 0) in
  let ok = got == exp ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let f_add = ok == 1 ? 0 : 1 in
  let s1 = ints_set(s, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  ints_set(s2, 2, f + f_add);

fn test_0(s: ints) -> ints =
  let s0 = ints_set(s, 200, 23) in
  let b0 = ints_set(s0, 1000, 65) in
  let b1 = ints_set(b0, 1001, 117) in
  let b2 = ints_set(b1, 1002, 116) in
  let b3 = ints_set(b2, 1003, 104) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 114) in
  let b6 = ints_set(b5, 1006, 105) in
  let b7 = ints_set(b6, 1007, 122) in
  let b8 = ints_set(b7, 1008, 101) in
  let b9 = ints_set(b8, 1009, 100) in
  let b10 = ints_set(b9, 1010, 32) in
  let b11 = ints_set(b10, 1011, 97) in
  let b12 = ints_set(b11, 1012, 99) in
  let b13 = ints_set(b12, 1013, 99) in
  let b14 = ints_set(b13, 1014, 101) in
  let b15 = ints_set(b14, 1015, 115) in
  let b16 = ints_set(b15, 1016, 115) in
  let b17 = ints_set(b16, 1017, 32) in
  let b18 = ints_set(b17, 1018, 111) in
  let b19 = ints_set(b18, 1019, 110) in
  let b20 = ints_set(b19, 1020, 108) in
  let b21 = ints_set(b20, 1021, 121) in
  let b22 = ints_set(b21, 1022, 10) in
  let sv = validate(b22) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = ints_set(s, 200, 13) in
  let b0 = ints_set(s0, 1000, 72) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 115) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 37) in
  let b6 = ints_set(b5, 1006, 104) in
  let b7 = ints_set(b6, 1007, 32) in
  let b8 = ints_set(b7, 1008, 40) in
  let b9 = ints_set(b8, 1009, 37) in
  let b10 = ints_set(b9, 1010, 116) in
  let b11 = ints_set(b10, 1011, 41) in
  let b12 = ints_set(b11, 1012, 10) in
  let sv = validate(b12) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = ints_set(s, 200, 21) in
  let b0 = ints_set(s0, 1000, 75) in
  let b1 = ints_set(b0, 1001, 101) in
  let b2 = ints_set(b1, 1002, 114) in
  let b3 = ints_set(b2, 1003, 110) in
  let b4 = ints_set(b3, 1004, 101) in
  let b5 = ints_set(b4, 1005, 108) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 37) in
  let b8 = ints_set(b7, 1008, 115) in
  let b9 = ints_set(b8, 1009, 32) in
  let b10 = ints_set(b9, 1010, 37) in
  let b11 = ints_set(b10, 1011, 114) in
  let b12 = ints_set(b11, 1012, 32) in
  let b13 = ints_set(b12, 1013, 37) in
  let b14 = ints_set(b13, 1014, 118) in
  let b15 = ints_set(b14, 1015, 32) in
  let b16 = ints_set(b15, 1016, 40) in
  let b17 = ints_set(b16, 1017, 37) in
  let b18 = ints_set(b17, 1018, 109) in
  let b19 = ints_set(b18, 1019, 41) in
  let b20 = ints_set(b19, 1020, 10) in
  let sv = validate(b20) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 104) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 100) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 115) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 114) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 118) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 37) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 49) in
  let b1 = ints_set(b0, 1001, 48) in
  let b2 = ints_set(b1, 1002, 48) in
  let b3 = ints_set(b2, 1003, 37) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 114) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 97) in
  let b9 = ints_set(b8, 1009, 100) in
  let b10 = ints_set(b9, 1010, 121) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 37) in
  let b2 = ints_set(b1, 1002, 104) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 108) in
  let b5 = ints_set(b4, 1005, 105) in
  let b6 = ints_set(b5, 1006, 116) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 114) in
  let b9 = ints_set(b8, 1009, 97) in
  let b10 = ints_set(b9, 1010, 108) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 68) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 116) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 58) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 37) in
  let b7 = ints_set(b6, 1007, 100) in
  let b8 = ints_set(b7, 1008, 32) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 32) in
  let b12 = ints_set(b11, 1012, 37) in
  let b13 = ints_set(b12, 1013, 104) in
  let b14 = ints_set(b13, 1014, 13) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 200, 15) in
  let b0 = ints_set(s0, 1000, 76) in
  let b1 = ints_set(b0, 1001, 105) in
  let b2 = ints_set(b1, 1002, 110) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 49) in
  let b6 = ints_set(b5, 1006, 13) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 76) in
  let b9 = ints_set(b8, 1009, 105) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 101) in
  let b12 = ints_set(b11, 1012, 32) in
  let b13 = ints_set(b12, 1013, 50) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 200, 19) in
  let b0 = ints_set(s0, 1000, 78) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 97) in
  let b6 = ints_set(b5, 1006, 105) in
  let b7 = ints_set(b6, 1007, 108) in
  let b8 = ints_set(b7, 1008, 105) in
  let b9 = ints_set(b8, 1009, 110) in
  let b10 = ints_set(b9, 1010, 103) in
  let b11 = ints_set(b10, 1011, 32) in
  let b12 = ints_set(b11, 1012, 110) in
  let b13 = ints_set(b12, 1013, 101) in
  let b14 = ints_set(b13, 1014, 119) in
  let b15 = ints_set(b14, 1015, 108) in
  let b16 = ints_set(b15, 1016, 105) in
  let b17 = ints_set(b16, 1017, 110) in
  let b18 = ints_set(b17, 1018, 101) in
  let sv = validate(b18) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 84) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 9) in
  let b4 = ints_set(b3, 1004, 97) in
  let b5 = ints_set(b4, 1005, 108) in
  let b6 = ints_set(b5, 1006, 108) in
  let b7 = ints_set(b6, 1007, 111) in
  let b8 = ints_set(b7, 1008, 119) in
  let b9 = ints_set(b8, 1009, 101) in
  let b10 = ints_set(b9, 1010, 100) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 104) in
  let b2 = ints_set(b1, 1002, 37) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 37) in
  let b7 = ints_set(b6, 1007, 115) in
  let b8 = ints_set(b7, 1008, 37) in
  let b9 = ints_set(b8, 1009, 114) in
  let b10 = ints_set(b9, 1010, 37) in
  let b11 = ints_set(b10, 1011, 118) in
  let b12 = ints_set(b11, 1012, 37) in
  let b13 = ints_set(b12, 1013, 109) in
  let b14 = ints_set(b13, 1014, 37) in
  let b15 = ints_set(b14, 1015, 37) in
  let b16 = ints_set(b15, 1016, 10) in
  let sv = validate(b16) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = ints_set(s, 200, 256) in
  let b0 = ints_set(s0, 1000, 65) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 65) in
  let b3 = ints_set(b2, 1003, 65) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 65) in
  let b6 = ints_set(b5, 1006, 65) in
  let b7 = ints_set(b6, 1007, 65) in
  let b8 = ints_set(b7, 1008, 65) in
  let b9 = ints_set(b8, 1009, 65) in
  let b10 = ints_set(b9, 1010, 65) in
  let b11 = ints_set(b10, 1011, 65) in
  let b12 = ints_set(b11, 1012, 65) in
  let b13 = ints_set(b12, 1013, 65) in
  let b14 = ints_set(b13, 1014, 65) in
  let b15 = ints_set(b14, 1015, 65) in
  let b16 = ints_set(b15, 1016, 65) in
  let b17 = ints_set(b16, 1017, 65) in
  let b18 = ints_set(b17, 1018, 65) in
  let b19 = ints_set(b18, 1019, 65) in
  let b20 = ints_set(b19, 1020, 65) in
  let b21 = ints_set(b20, 1021, 65) in
  let b22 = ints_set(b21, 1022, 65) in
  let b23 = ints_set(b22, 1023, 65) in
  let b24 = ints_set(b23, 1024, 65) in
  let b25 = ints_set(b24, 1025, 65) in
  let b26 = ints_set(b25, 1026, 65) in
  let b27 = ints_set(b26, 1027, 65) in
  let b28 = ints_set(b27, 1028, 65) in
  let b29 = ints_set(b28, 1029, 65) in
  let b30 = ints_set(b29, 1030, 65) in
  let b31 = ints_set(b30, 1031, 65) in
  let b32 = ints_set(b31, 1032, 65) in
  let b33 = ints_set(b32, 1033, 65) in
  let b34 = ints_set(b33, 1034, 65) in
  let b35 = ints_set(b34, 1035, 65) in
  let b36 = ints_set(b35, 1036, 65) in
  let b37 = ints_set(b36, 1037, 65) in
  let b38 = ints_set(b37, 1038, 65) in
  let b39 = ints_set(b38, 1039, 65) in
  let b40 = ints_set(b39, 1040, 65) in
  let b41 = ints_set(b40, 1041, 65) in
  let b42 = ints_set(b41, 1042, 65) in
  let b43 = ints_set(b42, 1043, 65) in
  let b44 = ints_set(b43, 1044, 65) in
  let b45 = ints_set(b44, 1045, 65) in
  let b46 = ints_set(b45, 1046, 65) in
  let b47 = ints_set(b46, 1047, 65) in
  let b48 = ints_set(b47, 1048, 65) in
  let b49 = ints_set(b48, 1049, 65) in
  let b50 = ints_set(b49, 1050, 65) in
  let b51 = ints_set(b50, 1051, 65) in
  let b52 = ints_set(b51, 1052, 65) in
  let b53 = ints_set(b52, 1053, 65) in
  let b54 = ints_set(b53, 1054, 65) in
  let b55 = ints_set(b54, 1055, 65) in
  let b56 = ints_set(b55, 1056, 65) in
  let b57 = ints_set(b56, 1057, 65) in
  let b58 = ints_set(b57, 1058, 65) in
  let b59 = ints_set(b58, 1059, 65) in
  let b60 = ints_set(b59, 1060, 65) in
  let b61 = ints_set(b60, 1061, 65) in
  let b62 = ints_set(b61, 1062, 65) in
  let b63 = ints_set(b62, 1063, 65) in
  let b64 = ints_set(b63, 1064, 65) in
  let b65 = ints_set(b64, 1065, 65) in
  let b66 = ints_set(b65, 1066, 65) in
  let b67 = ints_set(b66, 1067, 65) in
  let b68 = ints_set(b67, 1068, 65) in
  let b69 = ints_set(b68, 1069, 65) in
  let b70 = ints_set(b69, 1070, 65) in
  let b71 = ints_set(b70, 1071, 65) in
  let b72 = ints_set(b71, 1072, 65) in
  let b73 = ints_set(b72, 1073, 65) in
  let b74 = ints_set(b73, 1074, 65) in
  let b75 = ints_set(b74, 1075, 65) in
  let b76 = ints_set(b75, 1076, 65) in
  let b77 = ints_set(b76, 1077, 65) in
  let b78 = ints_set(b77, 1078, 65) in
  let b79 = ints_set(b78, 1079, 65) in
  let b80 = ints_set(b79, 1080, 65) in
  let b81 = ints_set(b80, 1081, 65) in
  let b82 = ints_set(b81, 1082, 65) in
  let b83 = ints_set(b82, 1083, 65) in
  let b84 = ints_set(b83, 1084, 65) in
  let b85 = ints_set(b84, 1085, 65) in
  let b86 = ints_set(b85, 1086, 65) in
  let b87 = ints_set(b86, 1087, 65) in
  let b88 = ints_set(b87, 1088, 65) in
  let b89 = ints_set(b88, 1089, 65) in
  let b90 = ints_set(b89, 1090, 65) in
  let b91 = ints_set(b90, 1091, 65) in
  let b92 = ints_set(b91, 1092, 65) in
  let b93 = ints_set(b92, 1093, 65) in
  let b94 = ints_set(b93, 1094, 65) in
  let b95 = ints_set(b94, 1095, 65) in
  let b96 = ints_set(b95, 1096, 65) in
  let b97 = ints_set(b96, 1097, 65) in
  let b98 = ints_set(b97, 1098, 65) in
  let b99 = ints_set(b98, 1099, 65) in
  let b100 = ints_set(b99, 1100, 65) in
  let b101 = ints_set(b100, 1101, 65) in
  let b102 = ints_set(b101, 1102, 65) in
  let b103 = ints_set(b102, 1103, 65) in
  let b104 = ints_set(b103, 1104, 65) in
  let b105 = ints_set(b104, 1105, 65) in
  let b106 = ints_set(b105, 1106, 65) in
  let b107 = ints_set(b106, 1107, 65) in
  let b108 = ints_set(b107, 1108, 65) in
  let b109 = ints_set(b108, 1109, 65) in
  let b110 = ints_set(b109, 1110, 65) in
  let b111 = ints_set(b110, 1111, 65) in
  let b112 = ints_set(b111, 1112, 65) in
  let b113 = ints_set(b112, 1113, 65) in
  let b114 = ints_set(b113, 1114, 65) in
  let b115 = ints_set(b114, 1115, 65) in
  let b116 = ints_set(b115, 1116, 65) in
  let b117 = ints_set(b116, 1117, 65) in
  let b118 = ints_set(b117, 1118, 65) in
  let b119 = ints_set(b118, 1119, 65) in
  let b120 = ints_set(b119, 1120, 65) in
  let b121 = ints_set(b120, 1121, 65) in
  let b122 = ints_set(b121, 1122, 65) in
  let b123 = ints_set(b122, 1123, 65) in
  let b124 = ints_set(b123, 1124, 65) in
  let b125 = ints_set(b124, 1125, 65) in
  let b126 = ints_set(b125, 1126, 65) in
  let b127 = ints_set(b126, 1127, 65) in
  let b128 = ints_set(b127, 1128, 65) in
  let b129 = ints_set(b128, 1129, 65) in
  let b130 = ints_set(b129, 1130, 65) in
  let b131 = ints_set(b130, 1131, 65) in
  let b132 = ints_set(b131, 1132, 65) in
  let b133 = ints_set(b132, 1133, 65) in
  let b134 = ints_set(b133, 1134, 65) in
  let b135 = ints_set(b134, 1135, 65) in
  let b136 = ints_set(b135, 1136, 65) in
  let b137 = ints_set(b136, 1137, 65) in
  let b138 = ints_set(b137, 1138, 65) in
  let b139 = ints_set(b138, 1139, 65) in
  let b140 = ints_set(b139, 1140, 65) in
  let b141 = ints_set(b140, 1141, 65) in
  let b142 = ints_set(b141, 1142, 65) in
  let b143 = ints_set(b142, 1143, 65) in
  let b144 = ints_set(b143, 1144, 65) in
  let b145 = ints_set(b144, 1145, 65) in
  let b146 = ints_set(b145, 1146, 65) in
  let b147 = ints_set(b146, 1147, 65) in
  let b148 = ints_set(b147, 1148, 65) in
  let b149 = ints_set(b148, 1149, 65) in
  let b150 = ints_set(b149, 1150, 65) in
  let b151 = ints_set(b150, 1151, 65) in
  let b152 = ints_set(b151, 1152, 65) in
  let b153 = ints_set(b152, 1153, 65) in
  let b154 = ints_set(b153, 1154, 65) in
  let b155 = ints_set(b154, 1155, 65) in
  let b156 = ints_set(b155, 1156, 65) in
  let b157 = ints_set(b156, 1157, 65) in
  let b158 = ints_set(b157, 1158, 65) in
  let b159 = ints_set(b158, 1159, 65) in
  let b160 = ints_set(b159, 1160, 65) in
  let b161 = ints_set(b160, 1161, 65) in
  let b162 = ints_set(b161, 1162, 65) in
  let b163 = ints_set(b162, 1163, 65) in
  let b164 = ints_set(b163, 1164, 65) in
  let b165 = ints_set(b164, 1165, 65) in
  let b166 = ints_set(b165, 1166, 65) in
  let b167 = ints_set(b166, 1167, 65) in
  let b168 = ints_set(b167, 1168, 65) in
  let b169 = ints_set(b168, 1169, 65) in
  let b170 = ints_set(b169, 1170, 65) in
  let b171 = ints_set(b170, 1171, 65) in
  let b172 = ints_set(b171, 1172, 65) in
  let b173 = ints_set(b172, 1173, 65) in
  let b174 = ints_set(b173, 1174, 65) in
  let b175 = ints_set(b174, 1175, 65) in
  let b176 = ints_set(b175, 1176, 65) in
  let b177 = ints_set(b176, 1177, 65) in
  let b178 = ints_set(b177, 1178, 65) in
  let b179 = ints_set(b178, 1179, 65) in
  let b180 = ints_set(b179, 1180, 65) in
  let b181 = ints_set(b180, 1181, 65) in
  let b182 = ints_set(b181, 1182, 65) in
  let b183 = ints_set(b182, 1183, 65) in
  let b184 = ints_set(b183, 1184, 65) in
  let b185 = ints_set(b184, 1185, 65) in
  let b186 = ints_set(b185, 1186, 65) in
  let b187 = ints_set(b186, 1187, 65) in
  let b188 = ints_set(b187, 1188, 65) in
  let b189 = ints_set(b188, 1189, 65) in
  let b190 = ints_set(b189, 1190, 65) in
  let b191 = ints_set(b190, 1191, 65) in
  let b192 = ints_set(b191, 1192, 65) in
  let b193 = ints_set(b192, 1193, 65) in
  let b194 = ints_set(b193, 1194, 65) in
  let b195 = ints_set(b194, 1195, 65) in
  let b196 = ints_set(b195, 1196, 65) in
  let b197 = ints_set(b196, 1197, 65) in
  let b198 = ints_set(b197, 1198, 65) in
  let b199 = ints_set(b198, 1199, 65) in
  let b200 = ints_set(b199, 1200, 65) in
  let b201 = ints_set(b200, 1201, 65) in
  let b202 = ints_set(b201, 1202, 65) in
  let b203 = ints_set(b202, 1203, 65) in
  let b204 = ints_set(b203, 1204, 65) in
  let b205 = ints_set(b204, 1205, 65) in
  let b206 = ints_set(b205, 1206, 65) in
  let b207 = ints_set(b206, 1207, 65) in
  let b208 = ints_set(b207, 1208, 65) in
  let b209 = ints_set(b208, 1209, 65) in
  let b210 = ints_set(b209, 1210, 65) in
  let b211 = ints_set(b210, 1211, 65) in
  let b212 = ints_set(b211, 1212, 65) in
  let b213 = ints_set(b212, 1213, 65) in
  let b214 = ints_set(b213, 1214, 65) in
  let b215 = ints_set(b214, 1215, 65) in
  let b216 = ints_set(b215, 1216, 65) in
  let b217 = ints_set(b216, 1217, 65) in
  let b218 = ints_set(b217, 1218, 65) in
  let b219 = ints_set(b218, 1219, 65) in
  let b220 = ints_set(b219, 1220, 65) in
  let b221 = ints_set(b220, 1221, 65) in
  let b222 = ints_set(b221, 1222, 65) in
  let b223 = ints_set(b222, 1223, 65) in
  let b224 = ints_set(b223, 1224, 65) in
  let b225 = ints_set(b224, 1225, 65) in
  let b226 = ints_set(b225, 1226, 65) in
  let b227 = ints_set(b226, 1227, 65) in
  let b228 = ints_set(b227, 1228, 65) in
  let b229 = ints_set(b228, 1229, 65) in
  let b230 = ints_set(b229, 1230, 65) in
  let b231 = ints_set(b230, 1231, 65) in
  let b232 = ints_set(b231, 1232, 65) in
  let b233 = ints_set(b232, 1233, 65) in
  let b234 = ints_set(b233, 1234, 65) in
  let b235 = ints_set(b234, 1235, 65) in
  let b236 = ints_set(b235, 1236, 65) in
  let b237 = ints_set(b236, 1237, 65) in
  let b238 = ints_set(b237, 1238, 65) in
  let b239 = ints_set(b238, 1239, 65) in
  let b240 = ints_set(b239, 1240, 65) in
  let b241 = ints_set(b240, 1241, 65) in
  let b242 = ints_set(b241, 1242, 65) in
  let b243 = ints_set(b242, 1243, 65) in
  let b244 = ints_set(b243, 1244, 65) in
  let b245 = ints_set(b244, 1245, 65) in
  let b246 = ints_set(b245, 1246, 65) in
  let b247 = ints_set(b246, 1247, 65) in
  let b248 = ints_set(b247, 1248, 65) in
  let b249 = ints_set(b248, 1249, 65) in
  let b250 = ints_set(b249, 1250, 65) in
  let b251 = ints_set(b250, 1251, 65) in
  let b252 = ints_set(b251, 1252, 65) in
  let b253 = ints_set(b252, 1253, 65) in
  let b254 = ints_set(b253, 1254, 65) in
  let b255 = ints_set(b254, 1255, 65) in
  let sv = validate(b255) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = ints_set(s, 200, 1) in
  let b0 = ints_set(s0, 1000, 88) in
  let sv = validate(b0) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 200, 1) in
  let b0 = ints_set(s0, 1000, 10) in
  let sv = validate(b0) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 200, 23) in
  let b0 = ints_set(s0, 1000, 68) in
  let b1 = ints_set(b0, 1001, 101) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 105) in
  let b4 = ints_set(b3, 1004, 97) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 71) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 85) in
  let b10 = ints_set(b9, 1010, 47) in
  let b11 = ints_set(b10, 1011, 76) in
  let b12 = ints_set(b11, 1012, 105) in
  let b13 = ints_set(b12, 1013, 110) in
  let b14 = ints_set(b13, 1014, 117) in
  let b15 = ints_set(b14, 1015, 120) in
  let b16 = ints_set(b15, 1016, 32) in
  let b17 = ints_set(b16, 1017, 40) in
  let b18 = ints_set(b17, 1018, 37) in
  let b19 = ints_set(b18, 1019, 104) in
  let b20 = ints_set(b19, 1020, 41) in
  let b21 = ints_set(b20, 1021, 13) in
  let b22 = ints_set(b21, 1022, 10) in
  let sv = validate(b22) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = ints_set(s, 200, 20) in
  let b0 = ints_set(s0, 1000, 77) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 99) in
  let b3 = ints_set(b2, 1003, 104) in
  let b4 = ints_set(b3, 1004, 105) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 58) in
  let b8 = ints_set(b7, 1008, 32) in
  let b9 = ints_set(b8, 1009, 37) in
  let b10 = ints_set(b9, 1010, 109) in
  let b11 = ints_set(b10, 1011, 44) in
  let b12 = ints_set(b11, 1012, 32) in
  let b13 = ints_set(b12, 1013, 79) in
  let b14 = ints_set(b13, 1014, 83) in
  let b15 = ints_set(b14, 1015, 58) in
  let b16 = ints_set(b15, 1016, 32) in
  let b17 = ints_set(b16, 1017, 37) in
  let b18 = ints_set(b17, 1018, 115) in
  let b19 = ints_set(b18, 1019, 10) in
  let sv = validate(b19) in
  rec_res(sv, 22, 1);

fn test_23(s: ints) -> ints =
  let s0 = ints_set(s, 200, 22) in
  let b0 = ints_set(s0, 1000, 82) in
  let b1 = ints_set(b0, 1001, 101) in
  let b2 = ints_set(b1, 1002, 108) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 97) in
  let b5 = ints_set(b4, 1005, 115) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 32) in
  let b8 = ints_set(b7, 1008, 37) in
  let b9 = ints_set(b8, 1009, 114) in
  let b10 = ints_set(b9, 1010, 32) in
  let b11 = ints_set(b10, 1011, 86) in
  let b12 = ints_set(b11, 1012, 101) in
  let b13 = ints_set(b12, 1013, 114) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 105) in
  let b16 = ints_set(b15, 1016, 111) in
  let b17 = ints_set(b16, 1017, 110) in
  let b18 = ints_set(b17, 1018, 32) in
  let b19 = ints_set(b18, 1019, 37) in
  let b20 = ints_set(b19, 1020, 118) in
  let b21 = ints_set(b20, 1021, 10) in
  let sv = validate(b21) in
  rec_res(sv, 23, 1);

fn test_24(s: ints) -> ints =
  let s0 = ints_set(s, 200, 13) in
  let b0 = ints_set(s0, 1000, 84) in
  let b1 = ints_set(b0, 1001, 84) in
  let b2 = ints_set(b1, 1002, 89) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 97) in
  let b8 = ints_set(b7, 1008, 116) in
  let b9 = ints_set(b8, 1009, 32) in
  let b10 = ints_set(b9, 1010, 37) in
  let b11 = ints_set(b10, 1011, 100) in
  let b12 = ints_set(b11, 1012, 10) in
  let sv = validate(b12) in
  rec_res(sv, 24, 1);

fn test_25(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 37) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 37) in
  let b6 = ints_set(b5, 1006, 115) in
  let b7 = ints_set(b6, 1007, 32) in
  let b8 = ints_set(b7, 1008, 37) in
  let b9 = ints_set(b8, 1009, 37) in
  let b10 = ints_set(b9, 1010, 114) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 25, 1);

fn test_26(s: ints) -> ints =
  let s0 = ints_set(s, 200, 0) in
  let sv = validate(s0) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 200, 257) in
  let sv = validate(s0) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 120) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 115) in
  let b9 = ints_set(b8, 1009, 99) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 102) in
  let b8 = ints_set(b7, 1008, 109) in
  let b9 = ints_set(b8, 1009, 116) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 112) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 112) in
  let b8 = ints_set(b7, 1008, 116) in
  let b9 = ints_set(b8, 1009, 114) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 48) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 117) in
  let b9 = ints_set(b8, 1009, 109) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 72) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 99) in
  let b8 = ints_set(b7, 1008, 97) in
  let b9 = ints_set(b8, 1009, 112) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 83) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 99) in
  let b8 = ints_set(b7, 1008, 97) in
  let b9 = ints_set(b8, 1009, 112) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 37) in
  let b5 = ints_set(b4, 1005, 99) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 99) in
  let b8 = ints_set(b7, 1008, 104) in
  let b9 = ints_set(b8, 1009, 114) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 116) in
  let b1 = ints_set(b0, 1001, 114) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 105) in
  let b4 = ints_set(b3, 1004, 108) in
  let b5 = ints_set(b4, 1005, 105) in
  let b6 = ints_set(b5, 1006, 110) in
  let b7 = ints_set(b6, 1007, 103) in
  let b8 = ints_set(b7, 1008, 32) in
  let b9 = ints_set(b8, 1009, 37) in
  let sv = validate(b9) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 116) in
  let b1 = ints_set(b0, 1001, 114) in
  let b2 = ints_set(b1, 1002, 105) in
  let b3 = ints_set(b2, 1003, 112) in
  let b4 = ints_set(b3, 1004, 108) in
  let b5 = ints_set(b4, 1005, 101) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 37) in
  let b8 = ints_set(b7, 1008, 37) in
  let b9 = ints_set(b8, 1009, 37) in
  let sv = validate(b9) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 115) in
  let b2 = ints_set(b1, 1002, 99) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 27) in
  let b5 = ints_set(b4, 1005, 91) in
  let b6 = ints_set(b5, 1006, 51) in
  let b7 = ints_set(b6, 1007, 49) in
  let b8 = ints_set(b7, 1008, 109) in
  let b9 = ints_set(b8, 1009, 114) in
  let b10 = ints_set(b9, 1010, 101) in
  let b11 = ints_set(b10, 1011, 100) in
  let b12 = ints_set(b11, 1012, 27) in
  let b13 = ints_set(b12, 1013, 91) in
  let b14 = ints_set(b13, 1014, 48) in
  let b15 = ints_set(b14, 1015, 109) in
  let b16 = ints_set(b15, 1016, 10) in
  let sv = validate(b16) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 101) in
  let b2 = ints_set(b1, 1002, 108) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 7) in
  let b5 = ints_set(b4, 1005, 114) in
  let b6 = ints_set(b5, 1006, 105) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 103) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 110) in
  let b1 = ints_set(b0, 1001, 117) in
  let b2 = ints_set(b1, 1002, 108) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 0) in
  let b5 = ints_set(b4, 1005, 98) in
  let b6 = ints_set(b5, 1006, 121) in
  let b7 = ints_set(b6, 1007, 116) in
  let b8 = ints_set(b7, 1008, 101) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 115) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 8) in
  let b4 = ints_set(b3, 1004, 98) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 116) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 118) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 11) in
  let b4 = ints_set(b3, 1004, 98) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 116) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 102) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 12) in
  let b4 = ints_set(b3, 1004, 98) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 116) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 101) in
  let b2 = ints_set(b1, 1002, 108) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 127) in
  let b5 = ints_set(b4, 1005, 98) in
  let b6 = ints_set(b5, 1006, 121) in
  let b7 = ints_set(b6, 1007, 116) in
  let b8 = ints_set(b7, 1008, 101) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 104) in
  let b1 = ints_set(b0, 1001, 105) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 128) in
  let b4 = ints_set(b3, 1004, 98) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 116) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 114) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 99) in
  let b6 = ints_set(b5, 1006, 114) in
  let b7 = ints_set(b6, 1007, 13) in
  let sv = validate(b7) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 109) in
  let b1 = ints_set(b0, 1001, 105) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 13) in
  let b4 = ints_set(b3, 1004, 99) in
  let b5 = ints_set(b4, 1005, 114) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 200, 2) in
  let b0 = ints_set(s0, 1000, 37) in
  let b1 = ints_set(b0, 1001, 10) in
  let sv = validate(b1) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1229866324) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1229866324) in
  let s6 = test_0(s5) in
  let s7 = test_1(s6) in
  let s8 = test_2(s7) in
  let s9 = test_3(s8) in
  let s10 = test_4(s9) in
  let s11 = test_5(s10) in
  let s12 = test_6(s11) in
  let s13 = test_7(s12) in
  let s14 = test_8(s13) in
  let s15 = test_9(s14) in
  let s16 = test_10(s15) in
  let s17 = test_11(s16) in
  let s18 = test_12(s17) in
  let s19 = test_13(s18) in
  let s20 = test_14(s19) in
  let s21 = test_15(s20) in
  let s22 = test_16(s21) in
  let s23 = test_17(s22) in
  let s24 = test_18(s23) in
  let s25 = test_19(s24) in
  let s26 = test_20(s25) in
  let s27 = test_21(s26) in
  let s28 = test_22(s27) in
  let s29 = test_23(s28) in
  let s30 = test_24(s29) in
  let s31 = test_25(s30) in
  let s32 = test_26(s31) in
  let s33 = test_27(s32) in
  let s34 = test_28(s33) in
  let s35 = test_29(s34) in
  let s36 = test_30(s35) in
  let s37 = test_31(s36) in
  let s38 = test_32(s37) in
  let s39 = test_33(s38) in
  let s40 = test_34(s39) in
  let s41 = test_35(s40) in
  let s42 = test_36(s41) in
  let s43 = test_37(s42) in
  let s44 = test_38(s43) in
  let s45 = test_39(s44) in
  let s46 = test_40(s45) in
  let s47 = test_41(s46) in
  let s48 = test_42(s47) in
  let s49 = test_43(s48) in
  let s50 = test_44(s49) in
  let s51 = test_45(s50) in
  let s52 = test_46(s51) in
  let s53 = test_47(s52) in
  let p = ints_get(s53, 1, 0) in
  let f = ints_get(s53, 2, 0) in
  let all_ok = band(p == 48 ? 1 : 0, f == 0 ? 1 : 0) in
  ints_set(s53, 4, all_ok);
