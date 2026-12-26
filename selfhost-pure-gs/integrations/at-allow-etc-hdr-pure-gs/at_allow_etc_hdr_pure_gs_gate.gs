// at-allow-etc-hdr-pure-gs
// Pure-GS zero-libc validator for Linux/BSD at.allow(5) /etc/at.allow & at.deny.
//
// Format: one POSIX username per non-blank, non-comment line:
//   - username: [a-z_][a-z0-9_-]*, length 1..32, unique across entries (up to 64)
//   - optional horizontal whitespace (' ', '\t') around username
//   - optional '#' comment lines and inline comments
//   - LF and CRLF line endings; rejects bare CR
//   - rejects extra tokens, control bytes (<32 except HT/LF/CR) and >=127
//   - rejects empty, blank-only, comment-only, and oversized (>4096) inputs
//
// MAGIC = 0x4154414C ("ATAL") = 1096040780
// Output ABI (s:ints, size 8192):
//   s[0] = 1096040780 ("ATAL")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (1096040780)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);
fn hstep1(h: int, b: int) -> int = (h * 31 + b) % 1000003;
fn hstep2(h: int, b: int) -> int = (h * 37 + b) % 1000033;

fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_dig(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_ws(b: int) -> int = bor(b == 32 ? 1 : 0, b == 9 ? 1 : 0);
fn is_user_start(b: int) -> int = bor(is_lower(b), b == 95 ? 1 : 0);
fn is_user_cont(b: int) -> int = bor(is_lower(b), bor(is_dig(b), bor(b == 95 ? 1 : 0, b == 45 ? 1 : 0)));
fn is_ctl(b: int) -> int =
  let n9 = bnot(b == 9 ? 1 : 0) in
  let n10 = bnot(b == 10 ? 1 : 0) in
  let n13 = bnot(b == 13 ? 1 : 0) in
  let lt32 = b < 32 ? 1 : 0 in
  let lo = band(lt32, band(n9, band(n10, n13))) in
  bor(lo, b >= 127 ? 1 : 0);

fn set_err(s: ints, code: int) -> ints =
  let e = ints_get(s, 203, 0) in
  let ne = e == 0 ? code : e in
  ints_set(s, 203, ne);

fn step_byte(s: ints, idx: int, unused: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let ph = ints_get(s, 202, 0) in
  let ctl = is_ctl(b) in
  let is_cr = b == 13 ? 1 : 0 in
  let is_lf = b == 10 ? 1 : 0 in
  let is_hash = b == 35 ? 1 : 0 in
  let ws = is_ws(b) in
  let ust = is_user_start(b) in
  let uct = is_user_cont(b) in
  let p0 = ph == 0 ? 1 : 0 in
  let p1 = ph == 1 ? 1 : 0 in
  let p2 = ph == 2 ? 1 : 0 in
  let p3 = ph == 3 ? 1 : 0 in
  let p4 = ph == 4 ? 1 : 0 in
  let is_delim = bor(is_lf, bor(is_cr, bor(is_hash, ws))) in
  let e_ctl = ctl == 1 ? 1 : 0 in
  let e_cr = band(p4, bnot(is_lf)) == 1 ? 2 : 0 in
  let e_p0 = band(p0, band(bnot(is_delim), bnot(ust))) == 1 ? 3 : 0 in
  let e_p1 = band(p1, band(bnot(is_delim), bnot(uct))) == 1 ? 3 : 0 in
  let e_p2 = band(p2, bnot(is_delim)) == 1 ? 7 : 0 in
  let e0 = ints_get(s, 203, 0) in
  let e1 = e0 == 0 ? e_ctl : e0 in
  let e2 = e1 == 0 ? e_cr : e1 in
  let e3 = e2 == 0 ? e_p0 : e2 in
  let e4 = e3 == 0 ? e_p1 : e3 in
  let e5 = e4 == 0 ? e_p2 : e4 in
  let flush_now = band(p1, is_delim) in
  let ne0 = ints_get(s, 204, 0) in
  let ulen0 = ints_get(s, 206, 0) in
  let h10 = ints_get(s, 207, 0) in
  let h20 = ints_get(s, 208, 0) in
  let len_ok = band(ulen0 >= 1 ? 1 : 0, ulen0 <= 32 ? 1 : 0) in
  let cap_ok = ne0 < 64 ? 1 : 0 in
  let do_store = band(flush_now, band(len_ok, cap_ok)) in
  let dst1 = do_store == 1 ? (6000 + ne0) : 210 in
  let dst2 = do_store == 1 ? (6100 + ne0) : 210 in
  let ne1 = do_store == 1 ? (ne0 + 1) : ne0 in
  let f_err = flush_now == 1 ? (len_ok == 0 ? 4 : (cap_ok == 0 ? 6 : 0)) : 0 in
  let e6 = e5 == 0 ? f_err : e5 in
  let ulen_af = flush_now == 1 ? 0 : ulen0 in
  let h1_af = flush_now == 1 ? 0 : h10 in
  let h2_af = flush_now == 1 ? 0 : h20 in
  let start_u = band(p0, ust) in
  let cont_u = band(p1, uct) in
  let ulen1 = start_u == 1 ? 1 : (cont_u == 1 ? (ulen_af + 1) : ulen_af) in
  let h11 = start_u == 1 ? hstep1(0, b) : (cont_u == 1 ? hstep1(h1_af, b) : h1_af) in
  let h21 = start_u == 1 ? hstep2(0, b) : (cont_u == 1 ? hstep2(h2_af, b) : h2_af) in
  let u_err = band(cont_u, ulen1 > 32 ? 1 : 0) == 1 ? 4 : 0 in
  let e7 = e6 == 0 ? u_err : e6 in
  let np = is_lf == 1 ? 0 : (is_cr == 1 ? 4 : (p3 == 1 ? 3 : (is_hash == 1 ? 3 : (start_u == 1 ? 1 : (cont_u == 1 ? 1 : (band(p1, ws) == 1 ? 2 : (p2 == 1 ? 2 : 0))))))) in
  let s1 = ints_set(s, dst1, h10) in
  let s2 = ints_set(s1, dst2, h20) in
  let s3 = ints_set(s2, 204, ne1) in
  let s4 = ints_set(s3, 203, e7) in
  let s5 = ints_set(s4, 206, ulen1) in
  let s6 = ints_set(s5, 207, h11) in
  let s7 = ints_set(s6, 208, h21) in
  ints_set(s7, 202, np);

fn dup_pair_step(s: ints, idx: int, unused: int) -> ints =
  let ne = ints_get(s, 204, 0) in
  let i = idx / ne in
  let j = idx % ne in
  let valid = i < j ? 1 : 0 in
  let h1i = valid == 1 ? ints_get(s, 6000 + i, 0) : -1 in
  let h2i = valid == 1 ? ints_get(s, 6100 + i, 0) : -1 in
  let h1j = valid == 1 ? ints_get(s, 6000 + j, 0) : -2 in
  let h2j = valid == 1 ? ints_get(s, 6100 + j, 0) : -2 in
  let hit = band(valid, band(h1i == h1j ? 1 : 0, h2i == h2j ? 1 : 0)) in
  let prev = ints_get(s, 209, 0) in
  let next_d = bor(prev, hit) in
  ints_set(s, 209, next_d);

fn clear_seen(s: ints, idx: int, unused: int) -> ints =
  let s1 = ints_set(s, 6000 + idx, 0) in
  ints_set(s1, 6100 + idx, 0);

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
  let s7 = iterate(clear_seen, 64, s6, 0) in
  let scan_n = bad_len == 0 ? n : 0 in
  let s8 = iterate(step_byte, scan_n, s7, 0) in
  let eph = ints_get(s8, 202, 0) in
  let eof_cr_err = eph == 4 ? 2 : 0 in
  let s9 = set_err(s8, eof_cr_err) in
  let eof_fl = eph == 1 ? 1 : 0 in
  let ne0 = ints_get(s9, 204, 0) in
  let ulen0 = ints_get(s9, 206, 0) in
  let h10 = ints_get(s9, 207, 0) in
  let h20 = ints_get(s9, 208, 0) in
  let len_ok = band(ulen0 >= 1 ? 1 : 0, ulen0 <= 32 ? 1 : 0) in
  let cap_ok = ne0 < 64 ? 1 : 0 in
  let do_store = band(eof_fl, band(len_ok, cap_ok)) in
  let dst1 = do_store == 1 ? (6000 + ne0) : 210 in
  let dst2 = do_store == 1 ? (6100 + ne0) : 210 in
  let ne1 = do_store == 1 ? (ne0 + 1) : ne0 in
  let f_err = eof_fl == 1 ? (len_ok == 0 ? 4 : (cap_ok == 0 ? 6 : 0)) : 0 in
  let s10 = ints_set(s9, dst1, h10) in
  let s11 = ints_set(s10, dst2, h20) in
  let s12 = ints_set(s11, 204, ne1) in
  let s13 = set_err(s12, f_err) in
  let empty_err = ne1 == 0 ? 9 : 0 in
  let s14 = set_err(s13, empty_err) in
  let pairs = ne1 >= 2 ? (ne1 * ne1) : 0 in
  let s15 = iterate(dup_pair_step, pairs, s14, 0) in
  let dup = ints_get(s15, 209, 0) in
  let dup_err = dup == 1 ? 5 : 0 in
  let s16 = set_err(s15, dup_err) in
  let err = ints_get(s16, 203, 0) in
  let res = err == 0 ? 1 : 0 in
  ints_set(s16, 205, res);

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
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 0, 1);

fn test_1(s: ints) -> ints =
  let s0 = ints_set(s, 200, 18) in
  let b0 = ints_set(s0, 1000, 114) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 10) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 97) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 109) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 10) in
  let b12 = ints_set(b11, 1012, 98) in
  let b13 = ints_set(b12, 1013, 97) in
  let b14 = ints_set(b13, 1014, 116) in
  let b15 = ints_set(b14, 1015, 99) in
  let b16 = ints_set(b15, 1016, 104) in
  let b17 = ints_set(b16, 1017, 10) in
  let sv = validate(b17) in
  rec_res(sv, 1, 1);

fn test_2(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 95) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 116) in
  let b3 = ints_set(b2, 1003, 114) in
  let b4 = ints_set(b3, 1004, 117) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 2, 1);

fn test_3(s: ints) -> ints =
  let s0 = ints_set(s, 200, 11) in
  let b0 = ints_set(s0, 1000, 119) in
  let b1 = ints_set(b0, 1001, 119) in
  let b2 = ints_set(b1, 1002, 119) in
  let b3 = ints_set(b2, 1003, 45) in
  let b4 = ints_set(b3, 1004, 100) in
  let b5 = ints_set(b4, 1005, 97) in
  let b6 = ints_set(b5, 1006, 116) in
  let b7 = ints_set(b6, 1007, 97) in
  let b8 = ints_set(b7, 1008, 95) in
  let b9 = ints_set(b8, 1009, 49) in
  let b10 = ints_set(b9, 1010, 10) in
  let sv = validate(b10) in
  rec_res(sv, 3, 1);

fn test_4(s: ints) -> ints =
  let s0 = ints_set(s, 200, 2) in
  let b0 = ints_set(s0, 1000, 122) in
  let b1 = ints_set(b0, 1001, 10) in
  let sv = validate(b1) in
  rec_res(sv, 4, 1);

fn test_5(s: ints) -> ints =
  let s0 = ints_set(s, 200, 33) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 120) in
  let b2 = ints_set(b1, 1002, 120) in
  let b3 = ints_set(b2, 1003, 120) in
  let b4 = ints_set(b3, 1004, 120) in
  let b5 = ints_set(b4, 1005, 120) in
  let b6 = ints_set(b5, 1006, 120) in
  let b7 = ints_set(b6, 1007, 120) in
  let b8 = ints_set(b7, 1008, 120) in
  let b9 = ints_set(b8, 1009, 120) in
  let b10 = ints_set(b9, 1010, 120) in
  let b11 = ints_set(b10, 1011, 120) in
  let b12 = ints_set(b11, 1012, 120) in
  let b13 = ints_set(b12, 1013, 120) in
  let b14 = ints_set(b13, 1014, 120) in
  let b15 = ints_set(b14, 1015, 120) in
  let b16 = ints_set(b15, 1016, 120) in
  let b17 = ints_set(b16, 1017, 120) in
  let b18 = ints_set(b17, 1018, 120) in
  let b19 = ints_set(b18, 1019, 120) in
  let b20 = ints_set(b19, 1020, 120) in
  let b21 = ints_set(b20, 1021, 120) in
  let b22 = ints_set(b21, 1022, 120) in
  let b23 = ints_set(b22, 1023, 120) in
  let b24 = ints_set(b23, 1024, 120) in
  let b25 = ints_set(b24, 1025, 120) in
  let b26 = ints_set(b25, 1026, 120) in
  let b27 = ints_set(b26, 1027, 120) in
  let b28 = ints_set(b27, 1028, 120) in
  let b29 = ints_set(b28, 1029, 120) in
  let b30 = ints_set(b29, 1030, 120) in
  let b31 = ints_set(b30, 1031, 120) in
  let b32 = ints_set(b31, 1032, 10) in
  let sv = validate(b32) in
  rec_res(sv, 5, 1);

fn test_6(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 13) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 98) in
  let b11 = ints_set(b10, 1011, 111) in
  let b12 = ints_set(b11, 1012, 100) in
  let b13 = ints_set(b12, 1013, 121) in
  let b14 = ints_set(b13, 1014, 13) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 6, 1);

fn test_7(s: ints) -> ints =
  let s0 = ints_set(s, 200, 5) in
  let b0 = ints_set(s0, 1000, 97) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 106) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 98) in
  let sv = validate(b4) in
  rec_res(sv, 7, 1);

fn test_8(s: ints) -> ints =
  let s0 = ints_set(s, 200, 23) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 47) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 116) in
  let b5 = ints_set(b4, 1005, 99) in
  let b6 = ints_set(b5, 1006, 47) in
  let b7 = ints_set(b6, 1007, 97) in
  let b8 = ints_set(b7, 1008, 116) in
  let b9 = ints_set(b8, 1009, 46) in
  let b10 = ints_set(b9, 1010, 97) in
  let b11 = ints_set(b10, 1011, 108) in
  let b12 = ints_set(b11, 1012, 108) in
  let b13 = ints_set(b12, 1013, 111) in
  let b14 = ints_set(b13, 1014, 119) in
  let b15 = ints_set(b14, 1015, 10) in
  let b16 = ints_set(b15, 1016, 100) in
  let b17 = ints_set(b16, 1017, 97) in
  let b18 = ints_set(b17, 1018, 101) in
  let b19 = ints_set(b18, 1019, 109) in
  let b20 = ints_set(b19, 1020, 111) in
  let b21 = ints_set(b20, 1021, 110) in
  let b22 = ints_set(b21, 1022, 10) in
  let sv = validate(b22) in
  rec_res(sv, 8, 1);

fn test_9(s: ints) -> ints =
  let s0 = ints_set(s, 200, 22) in
  let b0 = ints_set(s0, 1000, 110) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 100) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 32) in
  let b7 = ints_set(b6, 1007, 35) in
  let b8 = ints_set(b7, 1008, 32) in
  let b9 = ints_set(b8, 1009, 100) in
  let b10 = ints_set(b9, 1010, 101) in
  let b11 = ints_set(b10, 1011, 110) in
  let b12 = ints_set(b11, 1012, 105) in
  let b13 = ints_set(b12, 1013, 101) in
  let b14 = ints_set(b13, 1014, 100) in
  let b15 = ints_set(b14, 1015, 32) in
  let b16 = ints_set(b15, 1016, 98) in
  let b17 = ints_set(b16, 1017, 97) in
  let b18 = ints_set(b17, 1018, 116) in
  let b19 = ints_set(b18, 1019, 99) in
  let b20 = ints_set(b19, 1020, 104) in
  let b21 = ints_set(b20, 1021, 10) in
  let sv = validate(b21) in
  rec_res(sv, 9, 1);

fn test_10(s: ints) -> ints =
  let s0 = ints_set(s, 200, 10) in
  let b0 = ints_set(s0, 1000, 32) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 95) in
  let b3 = ints_set(b2, 1003, 97) in
  let b4 = ints_set(b3, 1004, 116) in
  let b5 = ints_set(b4, 1005, 114) in
  let b6 = ints_set(b5, 1006, 117) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 9) in
  let b9 = ints_set(b8, 1009, 10) in
  let sv = validate(b9) in
  rec_res(sv, 10, 1);

fn test_11(s: ints) -> ints =
  let s0 = ints_set(s, 200, 16) in
  let b0 = ints_set(s0, 1000, 10) in
  let b1 = ints_set(b0, 1001, 10) in
  let b2 = ints_set(b1, 1002, 100) in
  let b3 = ints_set(b2, 1003, 97) in
  let b4 = ints_set(b3, 1004, 101) in
  let b5 = ints_set(b4, 1005, 109) in
  let b6 = ints_set(b5, 1006, 111) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 10) in
  let b9 = ints_set(b8, 1009, 10) in
  let b10 = ints_set(b9, 1010, 98) in
  let b11 = ints_set(b10, 1011, 97) in
  let b12 = ints_set(b11, 1012, 116) in
  let b13 = ints_set(b12, 1013, 99) in
  let b14 = ints_set(b13, 1014, 104) in
  let b15 = ints_set(b14, 1015, 10) in
  let sv = validate(b15) in
  rec_res(sv, 11, 1);

fn test_12(s: ints) -> ints =
  let s0 = ints_set(s, 200, 15) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 104) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 97) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 114) in
  let b8 = ints_set(b7, 1008, 13) in
  let b9 = ints_set(b8, 1009, 10) in
  let b10 = ints_set(b9, 1010, 97) in
  let b11 = ints_set(b10, 1011, 116) in
  let b12 = ints_set(b11, 1012, 113) in
  let b13 = ints_set(b12, 1013, 13) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 12, 1);

fn test_13(s: ints) -> ints =
  let s0 = ints_set(s, 200, 13) in
  let b0 = ints_set(s0, 1000, 98) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 116) in
  let b3 = ints_set(b2, 1003, 99) in
  let b4 = ints_set(b3, 1004, 104) in
  let b5 = ints_set(b4, 1005, 35) in
  let b6 = ints_set(b5, 1006, 105) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 108) in
  let b9 = ints_set(b8, 1009, 105) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 101) in
  let b12 = ints_set(b11, 1012, 10) in
  let sv = validate(b12) in
  rec_res(sv, 13, 1);

fn test_14(s: ints) -> ints =
  let s0 = ints_set(s, 200, 2) in
  let b0 = ints_set(s0, 1000, 95) in
  let b1 = ints_set(b0, 1001, 10) in
  let sv = validate(b1) in
  rec_res(sv, 14, 1);

fn test_15(s: ints) -> ints =
  let s0 = ints_set(s, 200, 6) in
  let b0 = ints_set(s0, 1000, 95) in
  let b1 = ints_set(b0, 1001, 57) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 45) in
  let b4 = ints_set(b3, 1004, 98) in
  let b5 = ints_set(b4, 1005, 10) in
  let sv = validate(b5) in
  rec_res(sv, 15, 1);

fn test_16(s: ints) -> ints =
  let s0 = ints_set(s, 200, 5) in
  let b0 = ints_set(s0, 1000, 106) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 45) in
  let b4 = ints_set(b3, 1004, 10) in
  let sv = validate(b4) in
  rec_res(sv, 16, 1);

fn test_17(s: ints) -> ints =
  let s0 = ints_set(s, 200, 5) in
  let b0 = ints_set(s0, 1000, 106) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 95) in
  let b4 = ints_set(b3, 1004, 10) in
  let sv = validate(b4) in
  rec_res(sv, 17, 1);

fn test_18(s: ints) -> ints =
  let s0 = ints_set(s, 200, 21) in
  let b0 = ints_set(s0, 1000, 114) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 13) in
  let b5 = ints_set(b4, 1005, 10) in
  let b6 = ints_set(b5, 1006, 95) in
  let b7 = ints_set(b6, 1007, 97) in
  let b8 = ints_set(b7, 1008, 116) in
  let b9 = ints_set(b8, 1009, 114) in
  let b10 = ints_set(b9, 1010, 117) in
  let b11 = ints_set(b10, 1011, 110) in
  let b12 = ints_set(b11, 1012, 10) in
  let b13 = ints_set(b12, 1013, 110) in
  let b14 = ints_set(b13, 1014, 111) in
  let b15 = ints_set(b14, 1015, 98) in
  let b16 = ints_set(b15, 1016, 111) in
  let b17 = ints_set(b16, 1017, 100) in
  let b18 = ints_set(b17, 1018, 121) in
  let b19 = ints_set(b18, 1019, 13) in
  let b20 = ints_set(b19, 1020, 10) in
  let sv = validate(b20) in
  rec_res(sv, 18, 1);

fn test_19(s: ints) -> ints =
  let s0 = ints_set(s, 200, 9) in
  let b0 = ints_set(s0, 1000, 9) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 32) in
  let b3 = ints_set(b2, 1003, 10) in
  let b4 = ints_set(b3, 1004, 114) in
  let b5 = ints_set(b4, 1005, 111) in
  let b6 = ints_set(b5, 1006, 111) in
  let b7 = ints_set(b6, 1007, 116) in
  let b8 = ints_set(b7, 1008, 10) in
  let sv = validate(b8) in
  rec_res(sv, 19, 1);

fn test_20(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 95) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 116) in
  let b3 = ints_set(b2, 1003, 48) in
  let b4 = ints_set(b3, 1004, 57) in
  let b5 = ints_set(b4, 1005, 45) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 20, 1);

fn test_21(s: ints) -> ints =
  let s0 = ints_set(s, 200, 49) in
  let b0 = ints_set(s0, 1000, 35) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 46) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 101) in
  let b7 = ints_set(b6, 1007, 110) in
  let b8 = ints_set(b7, 1008, 121) in
  let b9 = ints_set(b8, 1009, 10) in
  let b10 = ints_set(b9, 1010, 100) in
  let b11 = ints_set(b10, 1011, 97) in
  let b12 = ints_set(b11, 1012, 101) in
  let b13 = ints_set(b12, 1013, 109) in
  let b14 = ints_set(b13, 1014, 111) in
  let b15 = ints_set(b14, 1015, 110) in
  let b16 = ints_set(b15, 1016, 10) in
  let b17 = ints_set(b16, 1017, 110) in
  let b18 = ints_set(b17, 1018, 111) in
  let b19 = ints_set(b18, 1019, 98) in
  let b20 = ints_set(b19, 1020, 111) in
  let b21 = ints_set(b20, 1021, 100) in
  let b22 = ints_set(b21, 1022, 121) in
  let b23 = ints_set(b22, 1023, 32) in
  let b24 = ints_set(b23, 1024, 35) in
  let b25 = ints_set(b24, 1025, 32) in
  let b26 = ints_set(b25, 1026, 110) in
  let b27 = ints_set(b26, 1027, 10) in
  let b28 = ints_set(b27, 1028, 119) in
  let b29 = ints_set(b28, 1029, 119) in
  let b30 = ints_set(b29, 1030, 119) in
  let b31 = ints_set(b30, 1031, 45) in
  let b32 = ints_set(b31, 1032, 100) in
  let b33 = ints_set(b32, 1033, 97) in
  let b34 = ints_set(b33, 1034, 116) in
  let b35 = ints_set(b34, 1035, 97) in
  let b36 = ints_set(b35, 1036, 10) in
  let b37 = ints_set(b36, 1037, 95) in
  let b38 = ints_set(b37, 1038, 97) in
  let b39 = ints_set(b38, 1039, 116) in
  let b40 = ints_set(b39, 1040, 10) in
  let b41 = ints_set(b40, 1041, 115) in
  let b42 = ints_set(b41, 1042, 121) in
  let b43 = ints_set(b42, 1043, 115) in
  let b44 = ints_set(b43, 1044, 45) in
  let b45 = ints_set(b44, 1045, 111) in
  let b46 = ints_set(b45, 1046, 112) in
  let b47 = ints_set(b46, 1047, 115) in
  let b48 = ints_set(b47, 1048, 10) in
  let sv = validate(b48) in
  rec_res(sv, 21, 1);

fn test_22(s: ints) -> ints =
  let s0 = ints_set(s, 200, 0) in
  let sv = validate(s0) in
  rec_res(sv, 22, 0);

fn test_23(s: ints) -> ints =
  let s0 = ints_set(s, 200, 3) in
  let b0 = ints_set(s0, 1000, 10) in
  let b1 = ints_set(b0, 1001, 10) in
  let b2 = ints_set(b1, 1002, 10) in
  let sv = validate(b2) in
  rec_res(sv, 23, 0);

fn test_24(s: ints) -> ints =
  let s0 = ints_set(s, 200, 6) in
  let b0 = ints_set(s0, 1000, 32) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 9) in
  let b3 = ints_set(b2, 1003, 32) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 10) in
  let sv = validate(b5) in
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
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 10) in
  let b7 = ints_set(b6, 1007, 100) in
  let b8 = ints_set(b7, 1008, 97) in
  let b9 = ints_set(b8, 1009, 101) in
  let b10 = ints_set(b9, 1010, 109) in
  let b11 = ints_set(b10, 1011, 111) in
  let b12 = ints_set(b11, 1012, 110) in
  let b13 = ints_set(b12, 1013, 10) in
  let sv = validate(b13) in
  rec_res(sv, 26, 0);

fn test_27(s: ints) -> ints =
  let s0 = ints_set(s, 200, 15) in
  let b0 = ints_set(s0, 1000, 110) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 111) in
  let b4 = ints_set(b3, 1004, 100) in
  let b5 = ints_set(b4, 1005, 121) in
  let b6 = ints_set(b5, 1006, 13) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 110) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 98) in
  let b11 = ints_set(b10, 1011, 111) in
  let b12 = ints_set(b11, 1012, 100) in
  let b13 = ints_set(b12, 1013, 121) in
  let b14 = ints_set(b13, 1014, 10) in
  let sv = validate(b14) in
  rec_res(sv, 27, 0);

fn test_28(s: ints) -> ints =
  let s0 = ints_set(s, 200, 20) in
  let b0 = ints_set(s0, 1000, 32) in
  let b1 = ints_set(b0, 1001, 32) in
  let b2 = ints_set(b1, 1002, 98) in
  let b3 = ints_set(b2, 1003, 97) in
  let b4 = ints_set(b3, 1004, 116) in
  let b5 = ints_set(b4, 1005, 99) in
  let b6 = ints_set(b5, 1006, 104) in
  let b7 = ints_set(b6, 1007, 10) in
  let b8 = ints_set(b7, 1008, 98) in
  let b9 = ints_set(b8, 1009, 97) in
  let b10 = ints_set(b9, 1010, 116) in
  let b11 = ints_set(b10, 1011, 99) in
  let b12 = ints_set(b11, 1012, 104) in
  let b13 = ints_set(b12, 1013, 32) in
  let b14 = ints_set(b13, 1014, 35) in
  let b15 = ints_set(b14, 1015, 32) in
  let b16 = ints_set(b15, 1016, 100) in
  let b17 = ints_set(b16, 1017, 117) in
  let b18 = ints_set(b17, 1018, 112) in
  let b19 = ints_set(b18, 1019, 10) in
  let sv = validate(b19) in
  rec_res(sv, 28, 0);

fn test_29(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 114) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 32) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 97) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 109) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 29, 0);

fn test_30(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 114) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 9) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 97) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 109) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 30, 0);

fn test_31(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 57) in
  let b1 = ints_set(b0, 1001, 100) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 109) in
  let b5 = ints_set(b4, 1005, 111) in
  let b6 = ints_set(b5, 1006, 110) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 31, 0);

fn test_32(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 45) in
  let b1 = ints_set(b0, 1001, 100) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 109) in
  let b5 = ints_set(b4, 1005, 111) in
  let b6 = ints_set(b5, 1006, 110) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 32, 0);

fn test_33(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 68) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 33, 0);

fn test_34(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 69) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 34, 0);

fn test_35(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 97) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 46) in
  let b3 = ints_set(b2, 1003, 117) in
  let b4 = ints_set(b3, 1004, 115) in
  let b5 = ints_set(b4, 1005, 101) in
  let b6 = ints_set(b5, 1006, 114) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 35, 0);

fn test_36(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 97) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 58) in
  let b3 = ints_set(b2, 1003, 117) in
  let b4 = ints_set(b3, 1004, 115) in
  let b5 = ints_set(b4, 1005, 101) in
  let b6 = ints_set(b5, 1006, 114) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 36, 0);

fn test_37(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 97) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 47) in
  let b3 = ints_set(b2, 1003, 117) in
  let b4 = ints_set(b3, 1004, 115) in
  let b5 = ints_set(b4, 1005, 101) in
  let b6 = ints_set(b5, 1006, 114) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 37, 0);

fn test_38(s: ints) -> ints =
  let s0 = ints_set(s, 200, 34) in
  let b0 = ints_set(s0, 1000, 117) in
  let b1 = ints_set(b0, 1001, 117) in
  let b2 = ints_set(b1, 1002, 117) in
  let b3 = ints_set(b2, 1003, 117) in
  let b4 = ints_set(b3, 1004, 117) in
  let b5 = ints_set(b4, 1005, 117) in
  let b6 = ints_set(b5, 1006, 117) in
  let b7 = ints_set(b6, 1007, 117) in
  let b8 = ints_set(b7, 1008, 117) in
  let b9 = ints_set(b8, 1009, 117) in
  let b10 = ints_set(b9, 1010, 117) in
  let b11 = ints_set(b10, 1011, 117) in
  let b12 = ints_set(b11, 1012, 117) in
  let b13 = ints_set(b12, 1013, 117) in
  let b14 = ints_set(b13, 1014, 117) in
  let b15 = ints_set(b14, 1015, 117) in
  let b16 = ints_set(b15, 1016, 117) in
  let b17 = ints_set(b16, 1017, 117) in
  let b18 = ints_set(b17, 1018, 117) in
  let b19 = ints_set(b18, 1019, 117) in
  let b20 = ints_set(b19, 1020, 117) in
  let b21 = ints_set(b20, 1021, 117) in
  let b22 = ints_set(b21, 1022, 117) in
  let b23 = ints_set(b22, 1023, 117) in
  let b24 = ints_set(b23, 1024, 117) in
  let b25 = ints_set(b24, 1025, 117) in
  let b26 = ints_set(b25, 1026, 117) in
  let b27 = ints_set(b26, 1027, 117) in
  let b28 = ints_set(b27, 1028, 117) in
  let b29 = ints_set(b28, 1029, 117) in
  let b30 = ints_set(b29, 1030, 117) in
  let b31 = ints_set(b30, 1031, 117) in
  let b32 = ints_set(b31, 1032, 117) in
  let b33 = ints_set(b32, 1033, 10) in
  let sv = validate(b33) in
  rec_res(sv, 38, 0);

fn test_39(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 13) in
  let sv = validate(b6) in
  rec_res(sv, 39, 0);

fn test_40(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 13) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 109) in
  let b5 = ints_set(b4, 1005, 111) in
  let b6 = ints_set(b5, 1006, 110) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 40, 0);

fn test_41(s: ints) -> ints =
  let s0 = ints_set(s, 200, 12) in
  let b0 = ints_set(s0, 1000, 114) in
  let b1 = ints_set(b0, 1001, 111) in
  let b2 = ints_set(b1, 1002, 111) in
  let b3 = ints_set(b2, 1003, 116) in
  let b4 = ints_set(b3, 1004, 13) in
  let b5 = ints_set(b4, 1005, 100) in
  let b6 = ints_set(b5, 1006, 97) in
  let b7 = ints_set(b6, 1007, 101) in
  let b8 = ints_set(b7, 1008, 109) in
  let b9 = ints_set(b8, 1009, 111) in
  let b10 = ints_set(b9, 1010, 110) in
  let b11 = ints_set(b10, 1011, 10) in
  let sv = validate(b11) in
  rec_res(sv, 41, 0);

fn test_42(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 97) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 0) in
  let b3 = ints_set(b2, 1003, 106) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 98) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 42, 0);

fn test_43(s: ints) -> ints =
  let s0 = ints_set(s, 200, 7) in
  let b0 = ints_set(s0, 1000, 97) in
  let b1 = ints_set(b0, 1001, 116) in
  let b2 = ints_set(b1, 1002, 27) in
  let b3 = ints_set(b2, 1003, 106) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 98) in
  let b6 = ints_set(b5, 1006, 10) in
  let sv = validate(b6) in
  rec_res(sv, 43, 0);

fn test_44(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 7) in
  let b1 = ints_set(b0, 1001, 100) in
  let b2 = ints_set(b1, 1002, 97) in
  let b3 = ints_set(b2, 1003, 101) in
  let b4 = ints_set(b3, 1004, 109) in
  let b5 = ints_set(b4, 1005, 111) in
  let b6 = ints_set(b5, 1006, 110) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 44, 0);

fn test_45(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 127) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 45, 0);

fn test_46(s: ints) -> ints =
  let s0 = ints_set(s, 200, 8) in
  let b0 = ints_set(s0, 1000, 100) in
  let b1 = ints_set(b0, 1001, 97) in
  let b2 = ints_set(b1, 1002, 101) in
  let b3 = ints_set(b2, 1003, 109) in
  let b4 = ints_set(b3, 1004, 111) in
  let b5 = ints_set(b4, 1005, 110) in
  let b6 = ints_set(b5, 1006, 128) in
  let b7 = ints_set(b6, 1007, 10) in
  let sv = validate(b7) in
  rec_res(sv, 46, 0);

fn test_47(s: ints) -> ints =
  let s0 = ints_set(s, 200, 4097) in
  let sv = validate(s0) in
  rec_res(sv, 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 1096040780) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 48) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = ints_set(s4, 5, 1096040780) in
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
