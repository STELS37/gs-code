// default-keyboard-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Debian/Ubuntu /etc/default/keyboard KEY=VALUE config.
//
// Allowlisted keys (each unique, staged in pending slot before updating seen slots):
//   XKBMODEL(1), XKBLAYOUT(2), XKBVARIANT(3), XKBOPTIONS(4), BACKSPACE(5), KMAP(6)
// Supports optional double-quoted values, '#' comments, blank lines, LF/CRLF.
// Rejects unknown keys, duplicate keys, missing '=', unclosed/mismatched quotes,
// trailing garbage after closing quote, bare CR, control bytes, empty/oversized (>4096).
//
// MAGIC = 0x4B424443 ("KBDC") = 1262634051
// Hashes (mod 1000003, base 31):
//   XKBMODEL=405094, XKBLAYOUT=635140, XKBVARIANT=36771, XKBOPTIONS=826110, BACKSPACE=999481, KMAP=310411
// Output ABI (s:ints, size 8192):
//   s[0] = 1262634051 ("KBDC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1262634051)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn lookup_key(h: int) -> int =
  h == 405094 ? 1 : (h == 635140 ? 2 : (h == 36771 ? 3 : (h == 826110 ? 4 : (h == 999481 ? 5 : (h == 310411 ? 6 : 0)))));

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph = ints_get(s, 202, 0) in
  let e0 = ints_get(s, 203, 0) in
  let nkv0 = ints_get(s, 204, 0) in
  let pkid0 = ints_get(s, 206, 0) in
  let h0 = ints_get(s, 207, 0) in
  let qmode0 = ints_get(s, 208, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let is_eq = b == 61 ? 1 : 0 in
  let is_dq = b == 34 ? 1 : 0 in
  let ws = is_ws(b) in
  let is_eol = bor(is_lf, is_cr) in
  // ph: 0=start/ws, 1=key, 2=val_start, 3=unquoted_val, 4=quoted_val, 5=after_quote, 6=comment, 7=saw_cr
  let p0 = ph == 0 ? 1 : 0 in
  let p1 = ph == 1 ? 1 : 0 in
  let p2 = ph == 2 ? 1 : 0 in
  let p3 = ph == 3 ? 1 : 0 in
  let p4 = ph == 4 ? 1 : 0 in
  let p5 = ph == 5 ? 1 : 0 in
  let p6 = ph == 6 ? 1 : 0 in
  let p7 = ph == 7 ? 1 : 0 in
  let e_ctl = ctl == 1 ? 1 : 0 in
  let e_cr = band(p7, bnot(is_lf)) == 1 ? 2 : 0 in
  let e_no_key = band(p0, is_eq) == 1 ? 3 : 0 in
  let e_p1_eol = band(p1, is_eol) == 1 ? 4 : 0 in
  let e_p1_ws = band(p1, ws) == 1 ? 4 : 0 in
  let end_key = band(p1, is_eq) in
  let kid = end_key == 1 ? lookup_key(h0) : 0 in
  let e_unk = band(end_key, kid == 0 ? 1 : 0) == 1 ? 5 : 0 in
  let seen_slot = kid > 0 ? (6000 + kid) : 6000 in
  let already = end_key == 1 ? ints_get(s, seen_slot, 0) : 0 in
  let e_dup = band(end_key, already) == 1 ? 6 : 0 in
  let e_p3_dq = band(p3, is_dq) == 1 ? 7 : 0 in
  let e_p4_eol = band(p4, is_eol) == 1 ? 8 : 0 in
  let e_p5_bad = band(p5, band(bnot(is_eol), bnot(ws))) == 1 ? 9 : 0 in
  let e1 = e0 == 0 ? e_ctl : e0 in
  let e2 = e1 == 0 ? e_cr : e1 in
  let e3 = e2 == 0 ? e_no_key : e2 in
  let e4 = e3 == 0 ? e_p1_eol : e3 in
  let e5 = e4 == 0 ? e_p1_ws : e4 in
  let e6 = e5 == 0 ? e_unk : e5 in
  let e7 = e6 == 0 ? e_dup : e6 in
  let e8 = e7 == 0 ? e_p3_dq : e7 in
  let e9 = e8 == 0 ? e_p4_eol : e8 in
  let e10 = e9 == 0 ? e_p5_bad : e9 in
  // Flush staged pending key into seen slot on EOL of valid value (p2, p3, p5)
  let fin_kv = band(bor(p2, bor(p3, p5)), is_eol) in
  let flush_slot = band(fin_kv, pkid0 > 0 ? 1 : 0) == 1 ? (6000 + pkid0) : 6000 in
  let nkv1 = fin_kv == 1 ? (nkv0 + 1) : nkv0 in
  let start_k = band(p0, band(bnot(ws), band(bnot(is_hash), band(bnot(is_eol), band(bnot(is_eq), bnot(ctl)))))) in
  let cont_k = band(p1, band(bnot(is_eq), band(bnot(is_eol), band(bnot(ws), bnot(ctl))))) in
  let h1 = is_eol == 1 ? 0 : (start_k == 1 ? hstep(0, b) : (cont_k == 1 ? hstep(h0, b) : h0)) in
  let pkid1 = is_eol == 1 ? 0 : (end_key == 1 ? kid : pkid0) in
  let qmode1 = is_eol == 1 ? 0 : (band(p2, is_dq) == 1 ? 1 : qmode0) in
  let np = is_lf == 1 ? 0 : (is_cr == 1 ? 7 : (p6 == 1 ? 6 : (band(p0, is_hash) == 1 ? 6 : (start_k == 1 ? 1 : (cont_k == 1 ? 1 : (end_key == 1 ? 2 : (p2 == 1 ? (is_dq == 1 ? 4 : 3) : (p3 == 1 ? 3 : (p4 == 1 ? (is_dq == 1 ? 5 : 4) : (p5 == 1 ? 5 : 0)))))))))) in
  let s1 = ints_set(s, flush_slot, 1) in
  let s2 = ints_set(s1, 203, e10) in
  let s3 = ints_set(s2, 204, nkv1) in
  let s4 = ints_set(s3, 206, pkid1) in
  let s5 = ints_set(s4, 207, h1) in
  let s6 = ints_set(s5, 208, qmode1) in
  ints_set(s6, 202, np);

fn clear_seen(s: ints, idx: int, unused: int) -> ints =
  ints_set(s, 6000 + idx, 0);

fn validate(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  let bad_len = bor(n <= 0 ? 1 : 0, n > 4096 ? 1 : 0) in
  let init_err = bad_len == 1 ? 10 : 0 in
  let s0 = ints_set(s, 202, 0) in
  let s1 = ints_set(s0, 203, init_err) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = ints_set(s2, 206, 0) in
  let s4 = ints_set(s3, 207, 0) in
  let s5 = ints_set(s4, 208, 0) in
  let s6 = iterate(clear_seen, 8, s5, 0) in
  let scan_n = bad_len == 0 ? n : 0 in
  let s7 = iterate(step_byte, scan_n, s6, 0) in
  let eph = ints_get(s7, 202, 0) in
  let nkv0 = ints_get(s7, 204, 0) in
  let pkid0 = ints_get(s7, 206, 0) in
  let eof_cr = eph == 7 ? 2 : 0 in
  let eof_p1 = eph == 1 ? 4 : 0 in
  let eof_p4 = eph == 4 ? 8 : 0 in
  let fin_eof = bor(eph == 2 ? 1 : 0, bor(eph == 3 ? 1 : 0, eph == 5 ? 1 : 0)) in
  let nkv1 = fin_eof == 1 ? (nkv0 + 1) : nkv0 in
  let eof_empty = nkv1 == 0 ? 11 : 0 in
  let s8 = set_err(s7, eof_cr) in
  let s9 = set_err(s8, eof_p1) in
  let s10 = set_err(s9, eof_p4) in
  let s11 = set_err(s10, eof_empty) in
  let err = ints_get(s11, 203, 0) in
  let res = err == 0 ? 1 : 0 in
  ints_set(s11, 205, res);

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
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let sv = validate(b16) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = ints_set(s, 200, 15) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 76) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 89) in
  let b6 = ints_set(b5, 1006, 79) in
  let b7 = ints_set(b6, 1007, 85) in
  let b8 = ints_set(b7, 1008, 84) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 34) in
  let b11 = ints_set(b10, 1011, 117) in
  let b12 = ints_set(b11, 1012, 115) in
  let b13 = ints_set(b12, 1013, 34) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = ints_set(s, 200, 14) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 86) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 82) in
  let b6 = ints_set(b5, 1006, 73) in
  let b7 = ints_set(b6, 1007, 65) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 84) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 34) in
  let b12 = ints_set(b11, 1012, 34) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = ints_set(s, 200, 25) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 79) in
  let b4 = ints_set(b3, 1004, 80) in
  let b5 = ints_set(b4, 1005, 84) in
  let b6 = ints_set(b5, 1006, 73) in
  let b7 = ints_set(b6, 1007, 79) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 83) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 34) in
  let b12 = ints_set(b11, 1012, 99) in
  let b13 = ints_set(b12, 1013, 116) in
  let b14 = ints_set(b13, 1014, 114) in
  let b15 = ints_set(b14, 1015, 108) in
  let b16 = ints_set(b15, 1016, 58) in
  let b17 = ints_set(b16, 1017, 110) in
  let b18 = ints_set(b17, 1018, 111) in
  let b19 = ints_set(b18, 1019, 99) in
  let b20 = ints_set(b19, 1020, 97) in
  let b21 = ints_set(b20, 1021, 112) in
  let b22 = ints_set(b21, 1022, 115) in
  let b23 = ints_set(b22, 1023, 34) in
  let b24 = ints_set(b23, 1024, 10) in
  let sv = validate(b24) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 66) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 67) in
  let b3 = ints_set(b2, 1003, 75) in
  let b4 = ints_set(b3, 1004, 83) in
  let b5 = ints_set(b4, 1005, 80) in
  let b6 = ints_set(b5, 1006, 65) in
  let b7 = ints_set(b6, 1007, 67) in
  let b8 = ints_set(b7, 1008, 69) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 34) in
  let b11 = ints_set(b10, 1011, 103) in
  let b12 = ints_set(b11, 1012, 117) in
  let b13 = ints_set(b12, 1013, 101) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 115) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = ints_set(s, 200, 37) in
  let b0 = ints_set(s0, 1000, 75) in
  let b1 = ints_set(b0, 1001, 77) in
  let b2 = ints_set(b1, 1002, 65) in
  let b3 = ints_set(b2, 1003, 80) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 34) in
  let b6 = ints_set(b5, 1006, 47) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 116) in
  let b9 = ints_set(b8, 1009, 99) in
  let b10 = ints_set(b9, 1010, 47) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 111) in
  let b13 = ints_set(b12, 1013, 110) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 111) in
  let b16 = ints_set(b15, 1016, 108) in
  let b17 = ints_set(b16, 1017, 101) in
  let b18 = ints_set(b17, 1018, 47) in
  let b19 = ints_set(b18, 1019, 98) in
  let b20 = ints_set(b19, 1020, 111) in
  let b21 = ints_set(b20, 1021, 111) in
  let b22 = ints_set(b21, 1022, 116) in
  let b23 = ints_set(b22, 1023, 116) in
  let b24 = ints_set(b23, 1024, 105) in
  let b25 = ints_set(b24, 1025, 109) in
  let b26 = ints_set(b25, 1026, 101) in
  let b27 = ints_set(b26, 1027, 46) in
  let b28 = ints_set(b27, 1028, 107) in
  let b29 = ints_set(b28, 1029, 109) in
  let b30 = ints_set(b29, 1030, 97) in
  let b31 = ints_set(b30, 1031, 112) in
  let b32 = ints_set(b31, 1032, 46) in
  let b33 = ints_set(b32, 1033, 103) in
  let b34 = ints_set(b33, 1034, 122) in
  let b35 = ints_set(b34, 1035, 34) in
  let b36 = ints_set(b35, 1036, 10) in
  let sv = validate(b36) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = ints_set(s, 200, 15) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 112) in
  let b10 = ints_set(b9, 1010, 99) in
  let b11 = ints_set(b10, 1011, 49) in
  let b12 = ints_set(b11, 1012, 48) in
  let b13 = ints_set(b12, 1013, 53) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 76) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 89) in
  let b6 = ints_set(b5, 1006, 79) in
  let b7 = ints_set(b6, 1007, 85) in
  let b8 = ints_set(b7, 1008, 84) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 117) in
  let b11 = ints_set(b10, 1011, 115) in
  let b12 = ints_set(b11, 1012, 44) in
  let b13 = ints_set(b12, 1013, 114) in
  let b14 = ints_set(b13, 1014, 117) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 86) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 82) in
  let b6 = ints_set(b5, 1006, 73) in
  let b7 = ints_set(b6, 1007, 65) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 84) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 100) in
  let b12 = ints_set(b11, 1012, 118) in
  let b13 = ints_set(b12, 1013, 111) in
  let b14 = ints_set(b13, 1014, 114) in
  let b15 = ints_set(b14, 1015, 97) in
  let b16 = ints_set(b15, 1016, 107) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = ints_set(s, 200, 32) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 79) in
  let b4 = ints_set(b3, 1004, 80) in
  let b5 = ints_set(b4, 1005, 84) in
  let b6 = ints_set(b5, 1006, 73) in
  let b7 = ints_set(b6, 1007, 79) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 83) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 103) in
  let b12 = ints_set(b11, 1012, 114) in
  let b13 = ints_set(b12, 1013, 112) in
  let b14 = ints_set(b13, 1014, 58) in
  let b15 = ints_set(b14, 1015, 97) in
  let b16 = ints_set(b15, 1016, 108) in
  let b17 = ints_set(b16, 1017, 116) in
  let b18 = ints_set(b17, 1018, 95) in
  let b19 = ints_set(b18, 1019, 115) in
  let b20 = ints_set(b19, 1020, 104) in
  let b21 = ints_set(b20, 1021, 105) in
  let b22 = ints_set(b21, 1022, 102) in
  let b23 = ints_set(b22, 1023, 116) in
  let b24 = ints_set(b23, 1024, 95) in
  let b25 = ints_set(b24, 1025, 116) in
  let b26 = ints_set(b25, 1026, 111) in
  let b27 = ints_set(b26, 1027, 103) in
  let b28 = ints_set(b27, 1028, 103) in
  let b29 = ints_set(b28, 1029, 108) in
  let b30 = ints_set(b29, 1030, 101) in
  let b31 = ints_set(b30, 1031, 10) in
  let sv = validate(b31) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 66) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 67) in
  let b3 = ints_set(b2, 1003, 75) in
  let b4 = ints_set(b3, 1004, 83) in
  let b5 = ints_set(b4, 1005, 80) in
  let b6 = ints_set(b5, 1006, 65) in
  let b7 = ints_set(b6, 1007, 67) in
  let b8 = ints_set(b7, 1008, 69) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 103) in
  let b11 = ints_set(b10, 1011, 117) in
  let b12 = ints_set(b11, 1012, 101) in
  let b13 = ints_set(b12, 1013, 115) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 75) in
  let b1 = ints_set(b0, 1001, 77) in
  let b2 = ints_set(b1, 1002, 65) in
  let b3 = ints_set(b2, 1003, 80) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 115) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 200, 32) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let b17 = ints_set(b16, 1017, 88) in
  let b18 = ints_set(b17, 1018, 75) in
  let b19 = ints_set(b18, 1019, 66) in
  let b20 = ints_set(b19, 1020, 76) in
  let b21 = ints_set(b20, 1021, 65) in
  let b22 = ints_set(b21, 1022, 89) in
  let b23 = ints_set(b22, 1023, 79) in
  let b24 = ints_set(b23, 1024, 85) in
  let b25 = ints_set(b24, 1025, 84) in
  let b26 = ints_set(b25, 1026, 61) in
  let b27 = ints_set(b26, 1027, 34) in
  let b28 = ints_set(b27, 1028, 117) in
  let b29 = ints_set(b28, 1029, 115) in
  let b30 = ints_set(b29, 1030, 34) in
  let b31 = ints_set(b30, 1031, 10) in
  let sv = validate(b31) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 200, 86) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let b17 = ints_set(b16, 1017, 88) in
  let b18 = ints_set(b17, 1018, 75) in
  let b19 = ints_set(b18, 1019, 66) in
  let b20 = ints_set(b19, 1020, 76) in
  let b21 = ints_set(b20, 1021, 65) in
  let b22 = ints_set(b21, 1022, 89) in
  let b23 = ints_set(b22, 1023, 79) in
  let b24 = ints_set(b23, 1024, 85) in
  let b25 = ints_set(b24, 1025, 84) in
  let b26 = ints_set(b25, 1026, 61) in
  let b27 = ints_set(b26, 1027, 34) in
  let b28 = ints_set(b27, 1028, 117) in
  let b29 = ints_set(b28, 1029, 115) in
  let b30 = ints_set(b29, 1030, 34) in
  let b31 = ints_set(b30, 1031, 10) in
  let b32 = ints_set(b31, 1032, 88) in
  let b33 = ints_set(b32, 1033, 75) in
  let b34 = ints_set(b33, 1034, 66) in
  let b35 = ints_set(b34, 1035, 86) in
  let b36 = ints_set(b35, 1036, 65) in
  let b37 = ints_set(b36, 1037, 82) in
  let b38 = ints_set(b37, 1038, 73) in
  let b39 = ints_set(b38, 1039, 65) in
  let b40 = ints_set(b39, 1040, 78) in
  let b41 = ints_set(b40, 1041, 84) in
  let b42 = ints_set(b41, 1042, 61) in
  let b43 = ints_set(b42, 1043, 34) in
  let b44 = ints_set(b43, 1044, 34) in
  let b45 = ints_set(b44, 1045, 10) in
  let b46 = ints_set(b45, 1046, 88) in
  let b47 = ints_set(b46, 1047, 75) in
  let b48 = ints_set(b47, 1048, 66) in
  let b49 = ints_set(b48, 1049, 79) in
  let b50 = ints_set(b49, 1050, 80) in
  let b51 = ints_set(b50, 1051, 84) in
  let b52 = ints_set(b51, 1052, 73) in
  let b53 = ints_set(b52, 1053, 79) in
  let b54 = ints_set(b53, 1054, 78) in
  let b55 = ints_set(b54, 1055, 83) in
  let b56 = ints_set(b55, 1056, 61) in
  let b57 = ints_set(b56, 1057, 34) in
  let b58 = ints_set(b57, 1058, 34) in
  let b59 = ints_set(b58, 1059, 10) in
  let b60 = ints_set(b59, 1060, 66) in
  let b61 = ints_set(b60, 1061, 65) in
  let b62 = ints_set(b61, 1062, 67) in
  let b63 = ints_set(b62, 1063, 75) in
  let b64 = ints_set(b63, 1064, 83) in
  let b65 = ints_set(b64, 1065, 80) in
  let b66 = ints_set(b65, 1066, 65) in
  let b67 = ints_set(b66, 1067, 67) in
  let b68 = ints_set(b67, 1068, 69) in
  let b69 = ints_set(b68, 1069, 61) in
  let b70 = ints_set(b69, 1070, 34) in
  let b71 = ints_set(b70, 1071, 103) in
  let b72 = ints_set(b71, 1072, 117) in
  let b73 = ints_set(b72, 1073, 101) in
  let b74 = ints_set(b73, 1074, 115) in
  let b75 = ints_set(b74, 1075, 115) in
  let b76 = ints_set(b75, 1076, 34) in
  let b77 = ints_set(b76, 1077, 10) in
  let b78 = ints_set(b77, 1078, 75) in
  let b79 = ints_set(b78, 1079, 77) in
  let b80 = ints_set(b79, 1080, 65) in
  let b81 = ints_set(b80, 1081, 80) in
  let b82 = ints_set(b81, 1082, 61) in
  let b83 = ints_set(b82, 1083, 34) in
  let b84 = ints_set(b83, 1084, 34) in
  let b85 = ints_set(b84, 1085, 10) in
  let sv = validate(b85) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 200, 47) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 75) in
  let b3 = ints_set(b2, 1003, 69) in
  let b4 = ints_set(b3, 1004, 89) in
  let b5 = ints_set(b4, 1005, 66) in
  let b6 = ints_set(b5, 1006, 79) in
  let b7 = ints_set(b6, 1007, 65) in
  let b8 = ints_set(b7, 1008, 82) in
  let b9 = ints_set(b8, 1009, 68) in
  let b10 = ints_set(b9, 1010, 32) in
  let b11 = ints_set(b10, 1011, 67) in
  let b12 = ints_set(b11, 1012, 79) in
  let b13 = ints_set(b12, 1013, 78) in
  let b14 = ints_set(b13, 1014, 70) in
  let b15 = ints_set(b14, 1015, 73) in
  let b16 = ints_set(b15, 1016, 71) in
  let b17 = ints_set(b16, 1017, 85) in
  let b18 = ints_set(b17, 1018, 82) in
  let b19 = ints_set(b18, 1019, 65) in
  let b20 = ints_set(b19, 1020, 84) in
  let b21 = ints_set(b20, 1021, 73) in
  let b22 = ints_set(b21, 1022, 79) in
  let b23 = ints_set(b22, 1023, 78) in
  let b24 = ints_set(b23, 1024, 32) in
  let b25 = ints_set(b24, 1025, 70) in
  let b26 = ints_set(b25, 1026, 73) in
  let b27 = ints_set(b26, 1027, 76) in
  let b28 = ints_set(b27, 1028, 69) in
  let b29 = ints_set(b28, 1029, 10) in
  let b30 = ints_set(b29, 1030, 88) in
  let b31 = ints_set(b30, 1031, 75) in
  let b32 = ints_set(b31, 1032, 66) in
  let b33 = ints_set(b32, 1033, 77) in
  let b34 = ints_set(b33, 1034, 79) in
  let b35 = ints_set(b34, 1035, 68) in
  let b36 = ints_set(b35, 1036, 69) in
  let b37 = ints_set(b36, 1037, 76) in
  let b38 = ints_set(b37, 1038, 61) in
  let b39 = ints_set(b38, 1039, 34) in
  let b40 = ints_set(b39, 1040, 112) in
  let b41 = ints_set(b40, 1041, 99) in
  let b42 = ints_set(b41, 1042, 49) in
  let b43 = ints_set(b42, 1043, 48) in
  let b44 = ints_set(b43, 1044, 53) in
  let b45 = ints_set(b44, 1045, 34) in
  let b46 = ints_set(b45, 1046, 10) in
  let sv = validate(b46) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 200, 34) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 13) in
  let b17 = ints_set(b16, 1017, 10) in
  let b18 = ints_set(b17, 1018, 88) in
  let b19 = ints_set(b18, 1019, 75) in
  let b20 = ints_set(b19, 1020, 66) in
  let b21 = ints_set(b20, 1021, 76) in
  let b22 = ints_set(b21, 1022, 65) in
  let b23 = ints_set(b22, 1023, 89) in
  let b24 = ints_set(b23, 1024, 79) in
  let b25 = ints_set(b24, 1025, 85) in
  let b26 = ints_set(b25, 1026, 84) in
  let b27 = ints_set(b26, 1027, 61) in
  let b28 = ints_set(b27, 1028, 34) in
  let b29 = ints_set(b28, 1029, 117) in
  let b30 = ints_set(b29, 1030, 115) in
  let b31 = ints_set(b30, 1031, 34) in
  let b32 = ints_set(b31, 1032, 13) in
  let b33 = ints_set(b32, 1033, 10) in
  let sv = validate(b33) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let sv = validate(b15) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 200, 19) in
  let b0 = ints_set(s0, 1000, 32) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 88) in
  let b3 = ints_set(b2, 1003, 75) in
  let b4 = ints_set(b3, 1004, 66) in
  let b5 = ints_set(b4, 1005, 77) in
  let b6 = ints_set(b5, 1006, 79) in
  let b7 = ints_set(b6, 1007, 68) in
  let b8 = ints_set(b7, 1008, 69) in
  let b9 = ints_set(b8, 1009, 76) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 34) in
  let b12 = ints_set(b11, 1012, 112) in
  let b13 = ints_set(b12, 1013, 99) in
  let b14 = ints_set(b13, 1014, 49) in
  let b15 = ints_set(b14, 1015, 48) in
  let b16 = ints_set(b15, 1016, 53) in
  let b17 = ints_set(b16, 1017, 34) in
  let b18 = ints_set(b17, 1018, 10) in
  let sv = validate(b18) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 10) in
  let b1 = ints_set(b0, 1001, 10) in
  let b2 = ints_set(b1, 1002, 88) in
  let b3 = ints_set(b2, 1003, 75) in
  let b4 = ints_set(b3, 1004, 66) in
  let b5 = ints_set(b4, 1005, 76) in
  let b6 = ints_set(b5, 1006, 65) in
  let b7 = ints_set(b6, 1007, 89) in
  let b8 = ints_set(b7, 1008, 79) in
  let b9 = ints_set(b8, 1009, 85) in
  let b10 = ints_set(b9, 1010, 84) in
  let b11 = ints_set(b10, 1011, 61) in
  let b12 = ints_set(b11, 1012, 34) in
  let b13 = ints_set(b12, 1013, 100) in
  let b14 = ints_set(b13, 1014, 101) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = ints_set(s, 200, 25) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 99) in
  let b3 = ints_set(b2, 1003, 49) in
  let b4 = ints_set(b3, 1004, 13) in
  let b5 = ints_set(b4, 1005, 10) in
  let b6 = ints_set(b5, 1006, 66) in
  let b7 = ints_set(b6, 1007, 65) in
  let b8 = ints_set(b7, 1008, 67) in
  let b9 = ints_set(b8, 1009, 75) in
  let b10 = ints_set(b9, 1010, 83) in
  let b11 = ints_set(b10, 1011, 80) in
  let b12 = ints_set(b11, 1012, 65) in
  let b13 = ints_set(b12, 1013, 67) in
  let b14 = ints_set(b13, 1014, 69) in
  let b15 = ints_set(b14, 1015, 61) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 103) in
  let b18 = ints_set(b17, 1018, 117) in
  let b19 = ints_set(b18, 1019, 101) in
  let b20 = ints_set(b19, 1020, 115) in
  let b21 = ints_set(b20, 1021, 115) in
  let b22 = ints_set(b21, 1022, 34) in
  let b23 = ints_set(b22, 1023, 13) in
  let b24 = ints_set(b23, 1024, 10) in
  let sv = validate(b24) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 200, 26) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 76) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 89) in
  let b6 = ints_set(b5, 1006, 79) in
  let b7 = ints_set(b6, 1007, 85) in
  let b8 = ints_set(b7, 1008, 84) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 34) in
  let b11 = ints_set(b10, 1011, 102) in
  let b12 = ints_set(b11, 1012, 114) in
  let b13 = ints_set(b12, 1013, 34) in
  let b14 = ints_set(b13, 1014, 10) in
  let b15 = ints_set(b14, 1015, 35) in
  let b16 = ints_set(b15, 1016, 32) in
  let b17 = ints_set(b16, 1017, 116) in
  let b18 = ints_set(b17, 1018, 114) in
  let b19 = ints_set(b18, 1019, 97) in
  let b20 = ints_set(b19, 1020, 105) in
  let b21 = ints_set(b20, 1021, 108) in
  let b22 = ints_set(b21, 1022, 105) in
  let b23 = ints_set(b22, 1023, 110) in
  let b24 = ints_set(b23, 1024, 103) in
  let b25 = ints_set(b24, 1025, 10) in
  let sv = validate(b25) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 200, 60) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 52) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 13) in
  let b17 = ints_set(b16, 1017, 10) in
  let b18 = ints_set(b17, 1018, 88) in
  let b19 = ints_set(b18, 1019, 75) in
  let b20 = ints_set(b19, 1020, 66) in
  let b21 = ints_set(b20, 1021, 76) in
  let b22 = ints_set(b21, 1022, 65) in
  let b23 = ints_set(b22, 1023, 89) in
  let b24 = ints_set(b23, 1024, 79) in
  let b25 = ints_set(b24, 1025, 85) in
  let b26 = ints_set(b25, 1026, 84) in
  let b27 = ints_set(b26, 1027, 61) in
  let b28 = ints_set(b27, 1028, 34) in
  let b29 = ints_set(b28, 1029, 103) in
  let b30 = ints_set(b29, 1030, 98) in
  let b31 = ints_set(b30, 1031, 34) in
  let b32 = ints_set(b31, 1032, 10) in
  let b33 = ints_set(b32, 1033, 88) in
  let b34 = ints_set(b33, 1034, 75) in
  let b35 = ints_set(b34, 1035, 66) in
  let b36 = ints_set(b35, 1036, 79) in
  let b37 = ints_set(b36, 1037, 80) in
  let b38 = ints_set(b37, 1038, 84) in
  let b39 = ints_set(b38, 1039, 73) in
  let b40 = ints_set(b39, 1040, 79) in
  let b41 = ints_set(b40, 1041, 78) in
  let b42 = ints_set(b41, 1042, 83) in
  let b43 = ints_set(b42, 1043, 61) in
  let b44 = ints_set(b43, 1044, 34) in
  let b45 = ints_set(b44, 1045, 99) in
  let b46 = ints_set(b45, 1046, 111) in
  let b47 = ints_set(b46, 1047, 109) in
  let b48 = ints_set(b47, 1048, 112) in
  let b49 = ints_set(b48, 1049, 111) in
  let b50 = ints_set(b49, 1050, 115) in
  let b51 = ints_set(b50, 1051, 101) in
  let b52 = ints_set(b51, 1052, 58) in
  let b53 = ints_set(b52, 1053, 114) in
  let b54 = ints_set(b53, 1054, 97) in
  let b55 = ints_set(b54, 1055, 108) in
  let b56 = ints_set(b55, 1056, 116) in
  let b57 = ints_set(b56, 1057, 34) in
  let b58 = ints_set(b57, 1058, 13) in
  let b59 = ints_set(b58, 1059, 10) in
  let sv = validate(b59) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = ints_set(s, 200, 0) in
  let sv = validate(s0) in
  rec_res(sv, 22, 0);

fn test_23(s: ints) -> ints =
  let s0 = ints_set(s, 200, 2) in
  let b0 = ints_set(s0, 1000, 10) in
  let b1 = ints_set(b0, 1001, 10) in
  let sv = validate(b1) in
  rec_res(sv, 23, 0);

fn test_24(s: ints) -> ints =
  let s0 = ints_set(s, 200, 5) in
  let b0 = ints_set(s0, 1000, 32) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 9) in
  let b4 = ints_set(b3, 1004, 10) in
  let sv = validate(b4) in
  rec_res(sv, 24, 0);

fn test_25(s: ints) -> ints =
  let s0 = ints_set(s, 200, 15) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 99) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 109) in
  let b5 = ints_set(b4, 1005, 109) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 116) in
  let b9 = ints_set(b8, 1009, 32) in
  let b10 = ints_set(b9, 1010, 111) in
  let b11 = ints_set(b10, 1011, 110) in
  let b12 = ints_set(b11, 1012, 108) in
  let b13 = ints_set(b12, 1013, 121) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 25, 0);

fn test_26(s: ints) -> ints =
  let s0 = ints_set(s, 200, 14) in
  let b0 = ints_set(s0, 1000, 85) in
  let b1 = ints_set(b0, 1001, 78) in
  let b2 = ints_set(b1, 1002, 75) in
  let b3 = ints_set(b2, 1003, 78) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 87) in
  let b6 = ints_set(b5, 1006, 78) in
  let b7 = ints_set(b6, 1007, 61) in
  let b8 = ints_set(b7, 1008, 34) in
  let b9 = ints_set(b8, 1009, 102) in
  let b10 = ints_set(b9, 1010, 111) in
  let b11 = ints_set(b10, 1011, 111) in
  let b12 = ints_set(b11, 1012, 34) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 61) in
  let b4 = ints_set(b3, 1004, 34) in
  let b5 = ints_set(b4, 1005, 102) in
  let b6 = ints_set(b5, 1006, 111) in
  let b7 = ints_set(b6, 1007, 111) in
  let b8 = ints_set(b7, 1008, 34) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 120) in
  let b1 = ints_set(b0, 1001, 107) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 108) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let sv = validate(b16) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 200, 19) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 95) in
  let b9 = ints_set(b8, 1009, 69) in
  let b10 = ints_set(b9, 1010, 88) in
  let b11 = ints_set(b10, 1011, 84) in
  let b12 = ints_set(b11, 1012, 82) in
  let b13 = ints_set(b12, 1013, 65) in
  let b14 = ints_set(b13, 1014, 61) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 49) in
  let b17 = ints_set(b16, 1017, 34) in
  let b18 = ints_set(b17, 1018, 10) in
  let sv = validate(b18) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 32) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let sv = validate(b16) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 61) in
  let b1 = ints_set(b0, 1001, 112) in
  let b2 = ints_set(b1, 1002, 99) in
  let b3 = ints_set(b2, 1003, 49) in
  let b4 = ints_set(b3, 1004, 48) in
  let b5 = ints_set(b4, 1005, 53) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 200, 34) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 10) in
  let b17 = ints_set(b16, 1017, 88) in
  let b18 = ints_set(b17, 1018, 75) in
  let b19 = ints_set(b18, 1019, 66) in
  let b20 = ints_set(b19, 1020, 77) in
  let b21 = ints_set(b20, 1021, 79) in
  let b22 = ints_set(b21, 1022, 68) in
  let b23 = ints_set(b22, 1023, 69) in
  let b24 = ints_set(b23, 1024, 76) in
  let b25 = ints_set(b24, 1025, 61) in
  let b26 = ints_set(b25, 1026, 34) in
  let b27 = ints_set(b26, 1027, 112) in
  let b28 = ints_set(b27, 1028, 99) in
  let b29 = ints_set(b28, 1029, 49) in
  let b30 = ints_set(b29, 1030, 48) in
  let b31 = ints_set(b30, 1031, 52) in
  let b32 = ints_set(b31, 1032, 34) in
  let b33 = ints_set(b32, 1033, 10) in
  let sv = validate(b33) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 200, 31) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 76) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 89) in
  let b6 = ints_set(b5, 1006, 79) in
  let b7 = ints_set(b6, 1007, 85) in
  let b8 = ints_set(b7, 1008, 84) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 34) in
  let b11 = ints_set(b10, 1011, 117) in
  let b12 = ints_set(b11, 1012, 115) in
  let b13 = ints_set(b12, 1013, 34) in
  let b14 = ints_set(b13, 1014, 13) in
  let b15 = ints_set(b14, 1015, 10) in
  let b16 = ints_set(b15, 1016, 88) in
  let b17 = ints_set(b16, 1017, 75) in
  let b18 = ints_set(b17, 1018, 66) in
  let b19 = ints_set(b18, 1019, 76) in
  let b20 = ints_set(b19, 1020, 65) in
  let b21 = ints_set(b20, 1021, 89) in
  let b22 = ints_set(b21, 1022, 79) in
  let b23 = ints_set(b22, 1023, 85) in
  let b24 = ints_set(b23, 1024, 84) in
  let b25 = ints_set(b24, 1025, 61) in
  let b26 = ints_set(b25, 1026, 34) in
  let b27 = ints_set(b26, 1027, 114) in
  let b28 = ints_set(b27, 1028, 117) in
  let b29 = ints_set(b28, 1029, 34) in
  let b30 = ints_set(b29, 1030, 10) in
  let sv = validate(b30) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 200, 38) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 86) in
  let b4 = ints_set(b3, 1004, 65) in
  let b5 = ints_set(b4, 1005, 82) in
  let b6 = ints_set(b5, 1006, 73) in
  let b7 = ints_set(b6, 1007, 65) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 84) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 34) in
  let b12 = ints_set(b11, 1012, 34) in
  let b13 = ints_set(b12, 1013, 10) in
  let b14 = ints_set(b13, 1014, 88) in
  let b15 = ints_set(b14, 1015, 75) in
  let b16 = ints_set(b15, 1016, 66) in
  let b17 = ints_set(b16, 1017, 86) in
  let b18 = ints_set(b17, 1018, 65) in
  let b19 = ints_set(b18, 1019, 82) in
  let b20 = ints_set(b19, 1020, 73) in
  let b21 = ints_set(b20, 1021, 65) in
  let b22 = ints_set(b21, 1022, 78) in
  let b23 = ints_set(b22, 1023, 84) in
  let b24 = ints_set(b23, 1024, 61) in
  let b25 = ints_set(b24, 1025, 34) in
  let b26 = ints_set(b25, 1026, 110) in
  let b27 = ints_set(b26, 1027, 111) in
  let b28 = ints_set(b27, 1028, 100) in
  let b29 = ints_set(b28, 1029, 101) in
  let b30 = ints_set(b29, 1030, 97) in
  let b31 = ints_set(b30, 1031, 100) in
  let b32 = ints_set(b31, 1032, 107) in
  let b33 = ints_set(b32, 1033, 101) in
  let b34 = ints_set(b33, 1034, 121) in
  let b35 = ints_set(b34, 1035, 115) in
  let b36 = ints_set(b35, 1036, 34) in
  let b37 = ints_set(b36, 1037, 10) in
  let sv = validate(b37) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 200, 30) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 79) in
  let b4 = ints_set(b3, 1004, 80) in
  let b5 = ints_set(b4, 1005, 84) in
  let b6 = ints_set(b5, 1006, 73) in
  let b7 = ints_set(b6, 1007, 79) in
  let b8 = ints_set(b7, 1008, 78) in
  let b9 = ints_set(b8, 1009, 83) in
  let b10 = ints_set(b9, 1010, 61) in
  let b11 = ints_set(b10, 1011, 34) in
  let b12 = ints_set(b11, 1012, 97) in
  let b13 = ints_set(b12, 1013, 34) in
  let b14 = ints_set(b13, 1014, 10) in
  let b15 = ints_set(b14, 1015, 88) in
  let b16 = ints_set(b15, 1016, 75) in
  let b17 = ints_set(b16, 1017, 66) in
  let b18 = ints_set(b17, 1018, 79) in
  let b19 = ints_set(b18, 1019, 80) in
  let b20 = ints_set(b19, 1020, 84) in
  let b21 = ints_set(b20, 1021, 73) in
  let b22 = ints_set(b21, 1022, 79) in
  let b23 = ints_set(b22, 1023, 78) in
  let b24 = ints_set(b23, 1024, 83) in
  let b25 = ints_set(b24, 1025, 61) in
  let b26 = ints_set(b25, 1026, 34) in
  let b27 = ints_set(b26, 1027, 98) in
  let b28 = ints_set(b27, 1028, 34) in
  let b29 = ints_set(b28, 1029, 10) in
  let sv = validate(b29) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 200, 33) in
  let b0 = ints_set(s0, 1000, 66) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 67) in
  let b3 = ints_set(b2, 1003, 75) in
  let b4 = ints_set(b3, 1004, 83) in
  let b5 = ints_set(b4, 1005, 80) in
  let b6 = ints_set(b5, 1006, 65) in
  let b7 = ints_set(b6, 1007, 67) in
  let b8 = ints_set(b7, 1008, 69) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 34) in
  let b11 = ints_set(b10, 1011, 103) in
  let b12 = ints_set(b11, 1012, 117) in
  let b13 = ints_set(b12, 1013, 101) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 115) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let b18 = ints_set(b17, 1018, 66) in
  let b19 = ints_set(b18, 1019, 65) in
  let b20 = ints_set(b19, 1020, 67) in
  let b21 = ints_set(b20, 1021, 75) in
  let b22 = ints_set(b21, 1022, 83) in
  let b23 = ints_set(b22, 1023, 80) in
  let b24 = ints_set(b23, 1024, 65) in
  let b25 = ints_set(b24, 1025, 67) in
  let b26 = ints_set(b25, 1026, 69) in
  let b27 = ints_set(b26, 1027, 61) in
  let b28 = ints_set(b27, 1028, 34) in
  let b29 = ints_set(b28, 1029, 98) in
  let b30 = ints_set(b29, 1030, 115) in
  let b31 = ints_set(b30, 1031, 34) in
  let b32 = ints_set(b31, 1032, 10) in
  let sv = validate(b32) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 75) in
  let b1 = ints_set(b0, 1001, 77) in
  let b2 = ints_set(b1, 1002, 65) in
  let b3 = ints_set(b2, 1003, 80) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 34) in
  let b6 = ints_set(b5, 1006, 97) in
  let b7 = ints_set(b6, 1007, 34) in
  let b8 = ints_set(b7, 1008, 10) in
  let b9 = ints_set(b8, 1009, 75) in
  let b10 = ints_set(b9, 1010, 77) in
  let b11 = ints_set(b10, 1011, 65) in
  let b12 = ints_set(b11, 1012, 80) in
  let b13 = ints_set(b12, 1013, 61) in
  let b14 = ints_set(b13, 1014, 34) in
  let b15 = ints_set(b14, 1015, 98) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 112) in
  let b10 = ints_set(b9, 1010, 99) in
  let b11 = ints_set(b10, 1011, 49) in
  let b12 = ints_set(b11, 1012, 48) in
  let b13 = ints_set(b12, 1013, 53) in
  let b14 = ints_set(b13, 1014, 34) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 200, 22) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 101) in
  let b17 = ints_set(b16, 1017, 120) in
  let b18 = ints_set(b17, 1018, 116) in
  let b19 = ints_set(b18, 1019, 114) in
  let b20 = ints_set(b19, 1020, 97) in
  let b21 = ints_set(b20, 1021, 10) in
  let sv = validate(b21) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 49) in
  let b13 = ints_set(b12, 1013, 48) in
  let b14 = ints_set(b13, 1014, 53) in
  let b15 = ints_set(b14, 1015, 34) in
  let b16 = ints_set(b15, 1016, 13) in
  let sv = validate(b16) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 13) in
  let b5 = ints_set(b4, 1005, 79) in
  let b6 = ints_set(b5, 1006, 68) in
  let b7 = ints_set(b6, 1007, 69) in
  let b8 = ints_set(b7, 1008, 76) in
  let b9 = ints_set(b8, 1009, 61) in
  let b10 = ints_set(b9, 1010, 34) in
  let b11 = ints_set(b10, 1011, 112) in
  let b12 = ints_set(b11, 1012, 99) in
  let b13 = ints_set(b12, 1013, 49) in
  let b14 = ints_set(b13, 1014, 48) in
  let b15 = ints_set(b14, 1015, 53) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 0) in
  let b13 = ints_set(b12, 1013, 49) in
  let b14 = ints_set(b13, 1014, 48) in
  let b15 = ints_set(b14, 1015, 53) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 27) in
  let b13 = ints_set(b12, 1013, 49) in
  let b14 = ints_set(b13, 1014, 48) in
  let b15 = ints_set(b14, 1015, 53) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 88) in
  let b1 = ints_set(b0, 1001, 75) in
  let b2 = ints_set(b1, 1002, 66) in
  let b3 = ints_set(b2, 1003, 77) in
  let b4 = ints_set(b3, 1004, 79) in
  let b5 = ints_set(b4, 1005, 68) in
  let b6 = ints_set(b5, 1006, 69) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 61) in
  let b9 = ints_set(b8, 1009, 34) in
  let b10 = ints_set(b9, 1010, 112) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 127) in
  let b13 = ints_set(b12, 1013, 49) in
  let b14 = ints_set(b13, 1014, 48) in
  let b15 = ints_set(b14, 1015, 53) in
  let b16 = ints_set(b15, 1016, 34) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 200, 4097) in
  let sv = validate(s0) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1262634051) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1262634051) in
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
