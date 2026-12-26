// profile-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux/POSIX /etc/profile shell-safe config.
//
// Allowlisted statements (optional leading spaces/tabs):
//   - PATH=<non-empty safe value> (rejects ';', '|', '`', control bytes)
//   - export <non-empty safe value>
//   - umask <3..4 octal digits [0-7]>
//   - if <non-empty condition>  /  fi  (must be balanced)
//   - '#' full-line comments, blank lines, LF/CRLF (rejects bare CR)
//   - Rejects empty, blank-only, comment-only, unknown statements, oversized (>4096)
//
// MAGIC = 0x50524F46 ("PROF") = 1347571526
// Hashes (mod 1000003, base 31):
//   PATH=448415, export=804669, umask=395732, if=3357, fi=3267
// Output ABI (s:ints, size 8192):
//   s[0] = 1347571526 ("PROF")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1347571526)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep(h: int, b: int) -> int = (h * 31 + b) % 1000003;

fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_oct(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 55 ? 1 : 0);
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);
fn is_shell_bad(b: int) -> int = bor(b == 59 ? 1 : 0, bor(b == 124 ? 1 : 0, b == 96 ? 1 : 0));

fn lookup_kw(h: int) -> int = h == 448415 ? 1 : (h == 804669 ? 2 : (h == 395732 ? 3 : (h == 3357 ? 4 : (h == 3267 ? 5 : 0))));

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph = ints_get(s, 202, 0) in
  let stmt0 = ints_get(s, 206, 0) in
  let ifd0 = ints_get(s, 204, 0) in
  let nst0 = ints_get(s, 207, 0) in
  let h0 = ints_get(s, 208, 0) in
  let alen0 = ints_get(s, 209, 0) in
  let abad0 = ints_get(s, 211, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let is_eq = b == 61 ? 1 : 0 in
  let ws = is_ws(b) in
  let sbad = is_shell_bad(b) in
  let oct = is_oct(b) in
  let p0 = ph == 0 ? 1 : 0 in
  let p1 = ph == 1 ? 1 : 0 in
  let p2 = ph == 2 ? 1 : 0 in
  let p3 = ph == 3 ? 1 : 0 in
  let p4 = ph == 4 ? 1 : 0 in
  let e0 = ints_get(s, 203, 0) in
  let e_ctl = ctl == 1 ? 1 : 0 in
  let e_cr = band(p4, bnot(is_lf)) == 1 ? 2 : 0 in
  let e_sbad = band(bnot(p3), sbad) == 1 ? 10 : 0 in
  let e1 = e0 == 0 ? e_ctl : e0 in
  let e2 = e1 == 0 ? e_cr : e1 in
  let e3 = e2 == 0 ? e_sbad : e2 in
  // Keyword transitions out of p1 on '=', ws, LF, CR
  let end_kw_eq = band(p1, is_eq) in
  let end_kw_ws = band(p1, ws) in
  let end_kw_eol = band(p1, bor(is_lf, is_cr)) in
  let end_any_eol = bor(is_lf, is_cr) in
  let kw = lookup_kw(h0) in
  // Check keyword validity when ending p1
  let bad_eq = band(end_kw_eq, bnot(kw == 1 ? 1 : 0)) == 1 ? 3 : 0 in
  let bad_ws_kw = band(end_kw_ws, bor(kw == 0 ? 1 : 0, bor(kw == 1 ? 1 : 0, kw == 5 ? 1 : 0))) == 1 ? 3 : 0 in
  let bad_eol_kw = band(end_kw_eol, bnot(kw == 5 ? 1 : 0)) == 1 ? 4 : 0 in
  let e4 = e3 == 0 ? bad_eq : e3 in
  let e5 = e4 == 0 ? bad_ws_kw : e4 in
  let e6 = e5 == 0 ? bad_eol_kw : e5 in
  // If ending a body (p2) on EOL, validate stmt arg length / umask octal
  let fin_p2 = band(p2, end_any_eol) in
  let umask_bad = band(stmt0 == 3 ? 1 : 0, bor(abad0, bor(alen0 < 3 ? 1 : 0, alen0 > 4 ? 1 : 0))) in
  let p2_err = fin_p2 == 1 ? (alen0 == 0 ? 5 : (umask_bad == 1 ? 6 : 0)) : 0 in
  let e7 = e6 == 0 ? p2_err : e6 in
  // Track if/fi depth
  let is_if_fin = band(fin_p2, stmt0 == 4 ? 1 : 0) in
  let is_fi_fin = band(end_kw_eol, kw == 5 ? 1 : 0) in
  let fi_under = band(is_fi_fin, ifd0 == 0 ? 1 : 0) == 1 ? 7 : 0 in
  let e8 = e7 == 0 ? fi_under : e7 in
  let ifd1 = is_if_fin == 1 ? (ifd0 + 1) : (is_fi_fin == 1 ? (ifd0 > 0 ? (ifd0 - 1) : 0) : ifd0) in
  let nst1 = bor(fin_p2, is_fi_fin) == 1 ? (nst0 + 1) : nst0 in
  // Update body arg tracking in p2 for non-EOL bytes
  let in_body = band(p2, bnot(end_any_eol)) in
  let alen1 = end_any_eol == 1 ? 0 : (in_body == 1 ? (alen0 + 1) : (bor(end_kw_eq, end_kw_ws) == 1 ? 0 : alen0)) in
  let non_oct = band(stmt0 == 3 ? 1 : 0, bnot(oct)) in
  let abad1 = end_any_eol == 1 ? 0 : (in_body == 1 ? bor(abad0, non_oct) : (bor(end_kw_eq, end_kw_ws) == 1 ? 0 : abad0)) in
  // Update hash / stmt / phase
  let start_kw = band(p0, band(bnot(ws), band(bnot(is_hash), band(bnot(end_any_eol), bnot(ctl))))) in
  let cont_kw = band(p1, band(bnot(end_kw_eq), band(bnot(end_kw_ws), band(bnot(end_kw_eol), bnot(ctl))))) in
  let h1 = end_any_eol == 1 ? 0 : (start_kw == 1 ? hstep(0, b) : (cont_kw == 1 ? hstep(h0, b) : h0)) in
  let stmt1 = end_any_eol == 1 ? 0 : (bor(end_kw_eq, end_kw_ws) == 1 ? kw : stmt0) in
  let np = is_lf == 1 ? 0 : (is_cr == 1 ? 4 : (p3 == 1 ? 3 : (band(p0, is_hash) == 1 ? 3 : (start_kw == 1 ? 1 : (cont_kw == 1 ? 1 : (bor(end_kw_eq, end_kw_ws) == 1 ? 2 : (p2 == 1 ? 2 : 0))))))) in
  let s1 = ints_set(s, 203, e8) in
  let s2 = ints_set(s1, 204, ifd1) in
  let s3 = ints_set(s2, 207, nst1) in
  let s4 = ints_set(s3, 209, alen1) in
  let s5 = ints_set(s4, 211, abad1) in
  let s6 = ints_set(s5, 208, h1) in
  let s7 = ints_set(s6, 206, stmt1) in
  ints_set(s7, 202, np);

fn validate(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  let bad_len = bor(n <= 0 ? 1 : 0, n > 4096 ? 1 : 0) in
  let init_err = bad_len == 1 ? 8 : 0 in
  let s0 = ints_set(s, 202, 0) in
  let s1 = ints_set(s0, 203, init_err) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = ints_set(s2, 206, 0) in
  let s4 = ints_set(s3, 207, 0) in
  let s5 = ints_set(s4, 208, 0) in
  let s6 = ints_set(s5, 209, 0) in
  let s7 = ints_set(s6, 211, 0) in
  let scan_n = bad_len == 0 ? n : 0 in
  let s8 = iterate(step_byte, scan_n, s7, 0) in
  // EOF flush
  let eph = ints_get(s8, 202, 0) in
  let stmt0 = ints_get(s8, 206, 0) in
  let ifd0 = ints_get(s8, 204, 0) in
  let nst0 = ints_get(s8, 207, 0) in
  let h0 = ints_get(s8, 208, 0) in
  let alen0 = ints_get(s8, 209, 0) in
  let abad0 = ints_get(s8, 211, 0) in
  let kw = lookup_kw(h0) in
  let eof_cr = eph == 4 ? 2 : 0 in
  let eof_p1 = band(eph == 1 ? 1 : 0, bnot(kw == 5 ? 1 : 0)) == 1 ? 4 : 0 in
  let eof_fi = band(eph == 1 ? 1 : 0, kw == 5 ? 1 : 0) in
  let eof_fi_under = band(eof_fi, ifd0 == 0 ? 1 : 0) == 1 ? 7 : 0 in
  let umask_bad = band(stmt0 == 3 ? 1 : 0, bor(abad0, bor(alen0 < 3 ? 1 : 0, alen0 > 4 ? 1 : 0))) in
  let eof_p2 = eph == 2 ? (alen0 == 0 ? 5 : (umask_bad == 1 ? 6 : 0)) : 0 in
  let is_if_fin = band(eph == 2 ? 1 : 0, stmt0 == 4 ? 1 : 0) in
  let ifd1 = is_if_fin == 1 ? (ifd0 + 1) : (eof_fi == 1 ? (ifd0 > 0 ? (ifd0 - 1) : 0) : ifd0) in
  let nst1 = bor(eph == 2 ? 1 : 0, eof_fi) == 1 ? (nst0 + 1) : nst0 in
  let eof_unbal = ifd1 != 0 ? 7 : 0 in
  let eof_empty = nst1 == 0 ? 9 : 0 in
  let s9 = set_err(s8, eof_cr) in
  let s10 = set_err(s9, eof_p1) in
  let s11 = set_err(s10, eof_fi_under) in
  let s12 = set_err(s11, eof_p2) in
  let s13 = set_err(s12, eof_unbal) in
  let s14 = set_err(s13, eof_empty) in
  let err = ints_get(s14, 203, 0) in
  let res = err == 0 ? 1 : 0 in
  ints_set(s14, 205, res);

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
  let s0 = ints_set(s, 200, 14) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 117) in
  let b7 = ints_set(b6, 1007, 115) in
  let b8 = ints_set(b7, 1008, 114) in
  let b9 = ints_set(b8, 1009, 47) in
  let b10 = ints_set(b9, 1010, 98) in
  let b11 = ints_set(b10, 1011, 105) in
  let b12 = ints_set(b11, 1012, 110) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = ints_set(s, 200, 34) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 117) in
  let b7 = ints_set(b6, 1007, 115) in
  let b8 = ints_set(b7, 1008, 114) in
  let b9 = ints_set(b8, 1009, 47) in
  let b10 = ints_set(b9, 1010, 108) in
  let b11 = ints_set(b10, 1011, 111) in
  let b12 = ints_set(b11, 1012, 99) in
  let b13 = ints_set(b12, 1013, 97) in
  let b14 = ints_set(b13, 1014, 108) in
  let b15 = ints_set(b14, 1015, 47) in
  let b16 = ints_set(b15, 1016, 98) in
  let b17 = ints_set(b16, 1017, 105) in
  let b18 = ints_set(b17, 1018, 110) in
  let b19 = ints_set(b18, 1019, 58) in
  let b20 = ints_set(b19, 1020, 47) in
  let b21 = ints_set(b20, 1021, 117) in
  let b22 = ints_set(b21, 1022, 115) in
  let b23 = ints_set(b22, 1023, 114) in
  let b24 = ints_set(b23, 1024, 47) in
  let b25 = ints_set(b24, 1025, 98) in
  let b26 = ints_set(b25, 1026, 105) in
  let b27 = ints_set(b26, 1027, 110) in
  let b28 = ints_set(b27, 1028, 58) in
  let b29 = ints_set(b28, 1029, 47) in
  let b30 = ints_set(b29, 1030, 98) in
  let b31 = ints_set(b30, 1031, 105) in
  let b32 = ints_set(b31, 1032, 110) in
  let b33 = ints_set(b32, 1033, 10) in
  let sv = validate(b33) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 50) in
  let b8 = ints_set(b7, 1008, 50) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 48) in
  let b8 = ints_set(b7, 1008, 50) in
  let b9 = ints_set(b8, 1009, 50) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 55) in
  let b8 = ints_set(b7, 1008, 55) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 112) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 80) in
  let b8 = ints_set(b7, 1008, 65) in
  let b9 = ints_set(b8, 1009, 84) in
  let b10 = ints_set(b9, 1010, 72) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = ints_set(s, 200, 14) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 112) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 76) in
  let b8 = ints_set(b7, 1008, 65) in
  let b9 = ints_set(b8, 1009, 78) in
  let b10 = ints_set(b9, 1010, 71) in
  let b11 = ints_set(b10, 1011, 61) in
  let b12 = ints_set(b11, 1012, 67) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = ints_set(s, 200, 17) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 112) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 69) in
  let b8 = ints_set(b7, 1008, 68) in
  let b9 = ints_set(b8, 1009, 73) in
  let b10 = ints_set(b9, 1010, 84) in
  let b11 = ints_set(b10, 1011, 79) in
  let b12 = ints_set(b11, 1012, 82) in
  let b13 = ints_set(b12, 1013, 61) in
  let b14 = ints_set(b13, 1014, 118) in
  let b15 = ints_set(b14, 1015, 105) in
  let b16 = ints_set(b15, 1016, 10) in
  let sv = validate(b16) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 91) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 45) in
  let b6 = ints_set(b5, 1006, 100) in
  let b7 = ints_set(b6, 1007, 32) in
  let b8 = ints_set(b7, 1008, 47) in
  let b9 = ints_set(b8, 1009, 101) in
  let b10 = ints_set(b9, 1010, 116) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 32) in
  let b13 = ints_set(b12, 1013, 93) in
  let b14 = ints_set(b13, 1014, 10) in
  let b15 = ints_set(b14, 1015, 102) in
  let b16 = ints_set(b15, 1016, 105) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = ints_set(s, 200, 21) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 80) in
  let b9 = ints_set(b8, 1009, 65) in
  let b10 = ints_set(b9, 1010, 84) in
  let b11 = ints_set(b10, 1011, 72) in
  let b12 = ints_set(b11, 1012, 61) in
  let b13 = ints_set(b12, 1013, 47) in
  let b14 = ints_set(b13, 1014, 98) in
  let b15 = ints_set(b14, 1015, 105) in
  let b16 = ints_set(b15, 1016, 110) in
  let b17 = ints_set(b16, 1017, 10) in
  let b18 = ints_set(b17, 1018, 102) in
  let b19 = ints_set(b18, 1019, 105) in
  let b20 = ints_set(b19, 1020, 10) in
  let sv = validate(b20) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 200, 33) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 105) in
  let b9 = ints_set(b8, 1009, 102) in
  let b10 = ints_set(b9, 1010, 32) in
  let b11 = ints_set(b10, 1011, 102) in
  let b12 = ints_set(b11, 1012, 97) in
  let b13 = ints_set(b12, 1013, 108) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 101) in
  let b16 = ints_set(b15, 1016, 10) in
  let b17 = ints_set(b16, 1017, 117) in
  let b18 = ints_set(b17, 1018, 109) in
  let b19 = ints_set(b18, 1019, 97) in
  let b20 = ints_set(b19, 1020, 115) in
  let b21 = ints_set(b20, 1021, 107) in
  let b22 = ints_set(b21, 1022, 32) in
  let b23 = ints_set(b22, 1023, 48) in
  let b24 = ints_set(b23, 1024, 50) in
  let b25 = ints_set(b24, 1025, 50) in
  let b26 = ints_set(b25, 1026, 10) in
  let b27 = ints_set(b26, 1027, 102) in
  let b28 = ints_set(b27, 1028, 105) in
  let b29 = ints_set(b28, 1029, 10) in
  let b30 = ints_set(b29, 1030, 102) in
  let b31 = ints_set(b30, 1031, 105) in
  let b32 = ints_set(b31, 1032, 10) in
  let sv = validate(b32) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 200, 29) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 47) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 116) in
  let b5 = ints_set(b4, 1005, 99) in
  let b6 = ints_set(b5, 1006, 47) in
  let b7 = ints_set(b6, 1007, 112) in
  let b8 = ints_set(b7, 1008, 114) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 102) in
  let b11 = ints_set(b10, 1011, 105) in
  let b12 = ints_set(b11, 1012, 108) in
  let b13 = ints_set(b12, 1013, 101) in
  let b14 = ints_set(b13, 1014, 10) in
  let b15 = ints_set(b14, 1015, 80) in
  let b16 = ints_set(b15, 1016, 65) in
  let b17 = ints_set(b16, 1017, 84) in
  let b18 = ints_set(b17, 1018, 72) in
  let b19 = ints_set(b18, 1019, 61) in
  let b20 = ints_set(b19, 1020, 47) in
  let b21 = ints_set(b20, 1021, 117) in
  let b22 = ints_set(b21, 1022, 115) in
  let b23 = ints_set(b22, 1023, 114) in
  let b24 = ints_set(b23, 1024, 47) in
  let b25 = ints_set(b24, 1025, 98) in
  let b26 = ints_set(b25, 1026, 105) in
  let b27 = ints_set(b26, 1027, 110) in
  let b28 = ints_set(b27, 1028, 10) in
  let sv = validate(b28) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 32) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 80) in
  let b3 = ints_set(b2, 1003, 65) in
  let b4 = ints_set(b3, 1004, 84) in
  let b5 = ints_set(b4, 1005, 72) in
  let b6 = ints_set(b5, 1006, 61) in
  let b7 = ints_set(b6, 1007, 47) in
  let b8 = ints_set(b7, 1008, 98) in
  let b9 = ints_set(b8, 1009, 105) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 9) in
  let b1 = ints_set(b0, 1001, 117) in
  let b2 = ints_set(b1, 1002, 109) in
  let b3 = ints_set(b2, 1003, 97) in
  let b4 = ints_set(b3, 1004, 115) in
  let b5 = ints_set(b4, 1005, 107) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 48) in
  let b8 = ints_set(b7, 1008, 50) in
  let b9 = ints_set(b8, 1009, 50) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 200, 22) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 13) in
  let b10 = ints_set(b9, 1010, 10) in
  let b11 = ints_set(b10, 1011, 117) in
  let b12 = ints_set(b11, 1012, 109) in
  let b13 = ints_set(b12, 1013, 97) in
  let b14 = ints_set(b13, 1014, 115) in
  let b15 = ints_set(b14, 1015, 107) in
  let b16 = ints_set(b15, 1016, 32) in
  let b17 = ints_set(b16, 1017, 48) in
  let b18 = ints_set(b17, 1018, 50) in
  let b19 = ints_set(b18, 1019, 50) in
  let b20 = ints_set(b19, 1020, 13) in
  let b21 = ints_set(b20, 1021, 10) in
  let sv = validate(b21) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let sv = validate(b8) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 50) in
  let b8 = ints_set(b7, 1008, 50) in
  let sv = validate(b8) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 112) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 80) in
  let b8 = ints_set(b7, 1008, 65) in
  let b9 = ints_set(b8, 1009, 84) in
  let b10 = ints_set(b9, 1010, 72) in
  let sv = validate(b10) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 102) in
  let b9 = ints_set(b8, 1009, 105) in
  let sv = validate(b9) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = ints_set(s, 200, 25) in
  let b0 = ints_set(s0, 1000, 10) in
  let b1 = ints_set(b0, 1001, 10) in
  let b2 = ints_set(b1, 1002, 80) in
  let b3 = ints_set(b2, 1003, 65) in
  let b4 = ints_set(b3, 1004, 84) in
  let b5 = ints_set(b4, 1005, 72) in
  let b6 = ints_set(b5, 1006, 61) in
  let b7 = ints_set(b6, 1007, 47) in
  let b8 = ints_set(b7, 1008, 98) in
  let b9 = ints_set(b8, 1009, 105) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 10) in
  let b12 = ints_set(b11, 1012, 10) in
  let b13 = ints_set(b12, 1013, 101) in
  let b14 = ints_set(b13, 1014, 120) in
  let b15 = ints_set(b14, 1015, 112) in
  let b16 = ints_set(b15, 1016, 111) in
  let b17 = ints_set(b16, 1017, 114) in
  let b18 = ints_set(b17, 1018, 116) in
  let b19 = ints_set(b18, 1019, 32) in
  let b20 = ints_set(b19, 1020, 80) in
  let b21 = ints_set(b20, 1021, 65) in
  let b22 = ints_set(b21, 1022, 84) in
  let b23 = ints_set(b22, 1023, 72) in
  let b24 = ints_set(b23, 1024, 10) in
  let sv = validate(b24) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 200, 31) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 99) in
  let b3 = ints_set(b2, 1003, 49) in
  let b4 = ints_set(b3, 1004, 13) in
  let b5 = ints_set(b4, 1005, 10) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 120) in
  let b8 = ints_set(b7, 1008, 112) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 114) in
  let b11 = ints_set(b10, 1011, 116) in
  let b12 = ints_set(b11, 1012, 32) in
  let b13 = ints_set(b12, 1013, 72) in
  let b14 = ints_set(b13, 1014, 79) in
  let b15 = ints_set(b14, 1015, 77) in
  let b16 = ints_set(b15, 1016, 69) in
  let b17 = ints_set(b16, 1017, 61) in
  let b18 = ints_set(b17, 1018, 47) in
  let b19 = ints_set(b18, 1019, 114) in
  let b20 = ints_set(b19, 1020, 111) in
  let b21 = ints_set(b20, 1021, 111) in
  let b22 = ints_set(b21, 1022, 116) in
  let b23 = ints_set(b22, 1023, 13) in
  let b24 = ints_set(b23, 1024, 10) in
  let b25 = ints_set(b24, 1025, 35) in
  let b26 = ints_set(b25, 1026, 32) in
  let b27 = ints_set(b26, 1027, 99) in
  let b28 = ints_set(b27, 1028, 50) in
  let b29 = ints_set(b28, 1029, 13) in
  let b30 = ints_set(b29, 1030, 10) in
  let sv = validate(b30) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 200, 62) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 10) in
  let b10 = ints_set(b9, 1010, 117) in
  let b11 = ints_set(b10, 1011, 109) in
  let b12 = ints_set(b11, 1012, 97) in
  let b13 = ints_set(b12, 1013, 115) in
  let b14 = ints_set(b13, 1014, 107) in
  let b15 = ints_set(b14, 1015, 32) in
  let b16 = ints_set(b15, 1016, 48) in
  let b17 = ints_set(b16, 1017, 48) in
  let b18 = ints_set(b17, 1018, 50) in
  let b19 = ints_set(b18, 1019, 55) in
  let b20 = ints_set(b19, 1020, 10) in
  let b21 = ints_set(b20, 1021, 101) in
  let b22 = ints_set(b21, 1022, 120) in
  let b23 = ints_set(b22, 1023, 112) in
  let b24 = ints_set(b23, 1024, 111) in
  let b25 = ints_set(b24, 1025, 114) in
  let b26 = ints_set(b25, 1026, 116) in
  let b27 = ints_set(b26, 1027, 32) in
  let b28 = ints_set(b27, 1028, 80) in
  let b29 = ints_set(b28, 1029, 65) in
  let b30 = ints_set(b29, 1030, 84) in
  let b31 = ints_set(b30, 1031, 72) in
  let b32 = ints_set(b31, 1032, 10) in
  let b33 = ints_set(b32, 1033, 105) in
  let b34 = ints_set(b33, 1034, 102) in
  let b35 = ints_set(b34, 1035, 32) in
  let b36 = ints_set(b35, 1036, 91) in
  let b37 = ints_set(b36, 1037, 32) in
  let b38 = ints_set(b37, 1038, 45) in
  let b39 = ints_set(b38, 1039, 102) in
  let b40 = ints_set(b39, 1040, 32) in
  let b41 = ints_set(b40, 1041, 47) in
  let b42 = ints_set(b41, 1042, 120) in
  let b43 = ints_set(b42, 1043, 32) in
  let b44 = ints_set(b43, 1044, 93) in
  let b45 = ints_set(b44, 1045, 10) in
  let b46 = ints_set(b45, 1046, 101) in
  let b47 = ints_set(b46, 1047, 120) in
  let b48 = ints_set(b47, 1048, 112) in
  let b49 = ints_set(b48, 1049, 111) in
  let b50 = ints_set(b49, 1050, 114) in
  let b51 = ints_set(b50, 1051, 116) in
  let b52 = ints_set(b51, 1052, 32) in
  let b53 = ints_set(b52, 1053, 70) in
  let b54 = ints_set(b53, 1054, 79) in
  let b55 = ints_set(b54, 1055, 79) in
  let b56 = ints_set(b55, 1056, 61) in
  let b57 = ints_set(b56, 1057, 49) in
  let b58 = ints_set(b57, 1058, 10) in
  let b59 = ints_set(b58, 1059, 102) in
  let b60 = ints_set(b59, 1060, 105) in
  let b61 = ints_set(b60, 1061, 10) in
  let sv = validate(b61) in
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
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 110) in
  let b4 = ints_set(b3, 1004, 108) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 99) in
  let b8 = ints_set(b7, 1008, 111) in
  let b9 = ints_set(b8, 1009, 109) in
  let b10 = ints_set(b9, 1010, 109) in
  let b11 = ints_set(b10, 1011, 101) in
  let b12 = ints_set(b11, 1012, 110) in
  let b13 = ints_set(b12, 1013, 116) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 25, 0);

fn test_26(s: ints) -> ints =
  let s0 = ints_set(s, 200, 6) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 10) in
  let sv = validate(b5) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 200, 5) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 10) in
  let sv = validate(b4) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = ints_set(s, 200, 6) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 10) in
  let sv = validate(b5) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 50) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 48) in
  let b8 = ints_set(b7, 1008, 48) in
  let b9 = ints_set(b8, 1009, 50) in
  let b10 = ints_set(b9, 1010, 50) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 48) in
  let b7 = ints_set(b6, 1007, 56) in
  let b8 = ints_set(b7, 1008, 57) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 109) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 115) in
  let b4 = ints_set(b3, 1004, 107) in
  let b5 = ints_set(b4, 1005, 32) in
  let b6 = ints_set(b5, 1006, 97) in
  let b7 = ints_set(b6, 1007, 98) in
  let b8 = ints_set(b7, 1008, 99) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 112) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 112) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 116) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 200, 6) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 10) in
  let b3 = ints_set(b2, 1003, 102) in
  let b4 = ints_set(b3, 1004, 105) in
  let b5 = ints_set(b4, 1005, 10) in
  let sv = validate(b5) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 102) in
  let b1 = ints_set(b0, 1001, 105) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 200, 14) in
  let b0 = ints_set(s0, 1000, 105) in
  let b1 = ints_set(b0, 1001, 102) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 102) in
  let b9 = ints_set(b8, 1009, 105) in
  let b10 = ints_set(b9, 1010, 10) in
  let b11 = ints_set(b10, 1011, 102) in
  let b12 = ints_set(b11, 1012, 105) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 102) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 61) in
  let b4 = ints_set(b3, 1004, 98) in
  let b5 = ints_set(b4, 1005, 97) in
  let b6 = ints_set(b5, 1006, 114) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 101) in
  let b1 = ints_set(b0, 1001, 99) in
  let b2 = ints_set(b1, 1002, 104) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 104) in
  let b6 = ints_set(b5, 1006, 105) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 200, 13) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 59) in
  let b10 = ints_set(b9, 1010, 105) in
  let b11 = ints_set(b10, 1011, 100) in
  let b12 = ints_set(b11, 1012, 10) in
  let sv = validate(b12) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 200, 14) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 124) in
  let b10 = ints_set(b9, 1010, 99) in
  let b11 = ints_set(b10, 1011, 97) in
  let b12 = ints_set(b11, 1012, 116) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 13) in
  let sv = validate(b9) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 13) in
  let b3 = ints_set(b2, 1003, 84) in
  let b4 = ints_set(b3, 1004, 72) in
  let b5 = ints_set(b4, 1005, 61) in
  let b6 = ints_set(b5, 1006, 47) in
  let b7 = ints_set(b6, 1007, 98) in
  let b8 = ints_set(b7, 1008, 105) in
  let b9 = ints_set(b8, 1009, 110) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 80) in
  let b1 = ints_set(b0, 1001, 65) in
  let b2 = ints_set(b1, 1002, 84) in
  let b3 = ints_set(b2, 1003, 72) in
  let b4 = ints_set(b3, 1004, 61) in
  let b5 = ints_set(b4, 1005, 47) in
  let b6 = ints_set(b5, 1006, 98) in
  let b7 = ints_set(b6, 1007, 105) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 0) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 200, 4097) in
  let sv = validate(s0) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1347571526) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1347571526) in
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
