// Pure-GS static zero-libc ELF64 validator for Zalando Skipper .eskip / HTTP router configs.
// Allowlisted directives (13): Path, PathRegexp, Host, Method, Header,
//   setRequestHeader, setResponseHeader, redirectTo, status, shunt, loopback, <shunt>, <loopback>.
// Supports # and // comments, quote-aware body scan, LF/CRLF, paren balance, control-byte/bare-CR rejection.
// Pure unconditional-write per-byte state machine (zero wr() inside ternaries).
// 48 deterministic self-tests T00..T47, MOD=65521.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_kc(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 60 || c == 62) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn key_lookup(h:int, l:int) -> int =
  (l == 4 && h == 55920) ? 1 :
  (l == 10 && h == 33597) ? 2 :
  (l == 4 && h == 27590) ? 3 :
  (l == 6 && h == 50927) ? 4 :
  (l == 6 && h == 22556) ? 5 :
  (l == 16 && h == 43762) ? 6 :
  (l == 17 && h == 22510) ? 7 :
  (l == 10 && h == 40101) ? 8 :
  (l == 6 && h == 45737) ? 9 :
  (l == 5 && h == 64593) ? 10 :
  (l == 8 && h == 12615) ? 11 :
  (l == 7 && h == 30555) ? 12 :
  (l == 10 && h == 44628) ? 13 :
  0;

fn step_byte(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let pd0 = rd(s, 7902) in
  let h0 = rd(s, 7903) in
  let l0 = rd(s, 7904) in
  let inq0 = rd(s, 7905) in
  let saw0 = rd(s, 7906) in
  let act = (err0 == 0) ? 1 : 0 in
  let bad_c = (act == 1 && is_bad_ctrl(c) == 1) ? 1 : 0 in
  let run = (act == 1 && bad_c == 0) ? 1 : 0 in
  let is_sp = (c == 32) ? 1 : 0 in
  let is_lf = (c == 10) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let is_dq = (c == 34) ? 1 : 0 in
  let is_hash = (c == 35) ? 1 : 0 in
  let is_sl = (c == 47) ? 1 : 0 in
  let is_lp = (c == 40) ? 1 : 0 in
  let is_rp = (c == 41) ? 1 : 0 in
  let kc = is_kc(c) in
  let p0 = (run == 1 && ph == 0) ? 1 : 0 in
  let p1 = (run == 1 && ph == 1) ? 1 : 0 in
  let p3 = (run == 1 && ph == 3) ? 1 : 0 in
  let p3_out = (p3 == 1 && is_dq == 0 && inq0 == 0) ? 1 : 0 in
  let p3_in = (p3 == 1 && is_dq == 0 && inq0 == 1) ? 1 : 0 in
  let p4 = (run == 1 && ph == 4) ? 1 : 0 in
  let p5 = (run == 1 && ph == 5) ? 1 : 0 in
  let p6 = (run == 1 && ph == 6) ? 1 : 0 in
  let p1_done = (p1 == 1 && kc == 0) ? 1 : 0 in
  let kid = (p1_done == 1) ? key_lookup(h0, l0) : 0 in
  let p1_ok = (p1_done == 1 && kid > 0) ? 1 : 0 in
  let p1_ok_delim = (is_lf == 1 || is_cr == 1 || is_hash == 1 || is_sl == 1 || is_sp == 1 || is_lp == 1) ? 1 : 0 in
  let e0 = (bad_c == 1) ? 2 :
    (p0 == 1 && is_sp == 0 && is_lf == 0 && is_cr == 0 && is_hash == 0 && is_sl == 0 && kc == 0) ? 4 :
    (p1_done == 1 && kid == 0) ? 3 :
    (p1_ok == 1 && p1_ok_delim == 0) ? 4 :
    (p3_in == 1 && (is_lf == 1 || is_cr == 1)) ? 4 :
    (p3_out == 1 && is_rp == 1 && pd0 == 0) ? 5 :
    (p5 == 1 && is_lf == 0) ? 2 :
    (p6 == 1 && is_sl == 0) ? 4 : 0 in
  let err1 = (err0 == 0) ? e0 : err0 in
  let ok_step = (run == 1 && e0 == 0) ? 1 : 0 in
  let ph1 = (ok_step == 0) ? ph :
    (p0 == 1 && is_cr == 1) ? 5 :
    (p0 == 1 && is_hash == 1) ? 4 :
    (p0 == 1 && is_sl == 1) ? 6 :
    (p0 == 1 && kc == 1) ? 1 :
    (p1_ok == 1 && is_lf == 1) ? 0 :
    (p1_ok == 1 && is_cr == 1) ? 5 :
    (p1_ok == 1 && is_hash == 1) ? 4 :
    (p1_ok == 1 && is_sl == 1) ? 6 :
    (p1_ok == 1 && (is_sp == 1 || is_lp == 1)) ? 3 :
    (p3_out == 1 && is_lf == 1) ? 0 :
    (p3_out == 1 && is_cr == 1) ? 5 :
    (p3_out == 1 && is_hash == 1) ? 4 :
    (p3_out == 1 && is_sl == 1) ? 6 :
    (p4 == 1 && is_lf == 1) ? 0 :
    (p4 == 1 && is_cr == 1) ? 5 :
    (p5 == 1 && is_lf == 1) ? 0 :
    (p6 == 1 && is_sl == 1) ? 4 : ph in
  let pd1 = (ok_step == 0) ? pd0 :
    (p1_ok == 1 && is_lp == 1) ? (pd0 + 1) :
    (p3_out == 1 && is_lp == 1) ? (pd0 + 1) :
    (p3_out == 1 && is_rp == 1 && pd0 > 0) ? (pd0 - 1) : pd0 in
  let inq1 = (ok_step == 1 && p3 == 1 && is_dq == 1) ? (1 - inq0) : inq0 in
  let h1 = (ok_step == 0) ? h0 :
    (p0 == 1 && kc == 1) ? (c % 65521) :
    (p1 == 1 && kc == 1) ? (((h0 * 31) + c) % 65521) :
    (p1_ok == 1) ? 0 : h0 in
  let l1 = (ok_step == 0) ? l0 :
    (p0 == 1 && kc == 1) ? 1 :
    (p1 == 1 && kc == 1) ? (l0 + 1) :
    (p1_ok == 1) ? 0 : l0 in
  let saw1 = (ok_step == 1 && p1_ok == 1) ? 1 : saw0 in
  let w0 = wr(s, 7900, ph1) in
  let w1 = wr(w0, 7901, err1) in
  let w2 = wr(w1, 7902, pd1) in
  let w3 = wr(w2, 7903, h1) in
  let w4 = wr(w3, 7904, l1) in
  let w5 = wr(w4, 7905, inq1) in
  wr(w5, 7906, saw1);

fn reset_state(s:ints) -> ints =
  let w0 = wr(s, 7900, 0) in
  let w1 = wr(w0, 7901, 0) in
  let w2 = wr(w1, 7902, 0) in
  let w3 = wr(w2, 7903, 0) in
  let w4 = wr(w3, 7904, 0) in
  let w5 = wr(w4, 7905, 0) in
  wr(w5, 7906, 0);

fn validate(s:ints, ln:int) -> ints =
  let s0 = reset_state(s) in
  let s1 = iterate(step_byte, ln, s0, ln) in
  let ph = rd(s1, 7900) in
  let err0 = rd(s1, 7901) in
  let pd = rd(s1, 7902) in
  let h = rd(s1, 7903) in
  let l = rd(s1, 7904) in
  let inq = rd(s1, 7905) in
  let saw0 = rd(s1, 7906) in
  let eof_kid = (err0 == 0 && ph == 1) ? key_lookup(h, l) : 0 in
  let saw1 = (err0 == 0 && ph == 1 && eof_kid > 0) ? 1 : saw0 in
  let rc = (err0 != 0) ? err0 :
    (inq != 0) ? 4 :
    (ph == 1 && eof_kid == 0) ? 3 :
    (ph == 5) ? 2 :
    (ph == 6) ? 4 :
    (pd != 0) ? 5 :
    (saw1 == 0) ? 1 : 0 in
  wr(s1, 7907, rc);

fn rec_test(s:ints, tid:int, exp:int) -> ints =
  let got = rd(s, 7907) in
  let ok = (got == exp) ? 1 : 0 in
  wr(s, 8000 + tid, ok);

fn load_t00(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 105) in
  let b10 = wr(b9, 10, 47) in
  let b11 = wr(b10, 11, 118) in
  let b12 = wr(b11, 12, 49) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 41) in
  wr(b14, 15, 10);

fn load_t01(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 82) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 103) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 120) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 40) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 94) in
  let b13 = wr(b12, 13, 47) in
  let b14 = wr(b13, 14, 117) in
  let b15 = wr(b14, 15, 115) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 114) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 47) in
  let b20 = wr(b19, 20, 91) in
  let b21 = wr(b20, 21, 48) in
  let b22 = wr(b21, 22, 45) in
  let b23 = wr(b22, 23, 57) in
  let b24 = wr(b23, 24, 93) in
  let b25 = wr(b24, 25, 43) in
  let b26 = wr(b25, 26, 36) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 41) in
  wr(b28, 29, 10);

fn load_t02(s:ints) -> ints =
  let b0 = wr(s, 0, 72) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 120) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 112) in
  let b11 = wr(b10, 11, 108) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 46) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 109) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 41) in
  wr(b18, 19, 10);

fn load_t03(s:ints) -> ints =
  let b0 = wr(s, 0, 77) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 100) in
  let b6 = wr(b5, 6, 40) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 71) in
  let b9 = wr(b8, 9, 69) in
  let b10 = wr(b9, 10, 84) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 41) in
  wr(b12, 13, 10);

fn load_t04(s:ints) -> ints =
  let b0 = wr(s, 0, 72) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 40) in
  let b7 = wr(b6, 7, 34) in
  let b8 = wr(b7, 8, 88) in
  let b9 = wr(b8, 9, 45) in
  let b10 = wr(b9, 10, 69) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 118) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 112) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 111) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 41) in
  wr(b22, 23, 10);

fn load_t05(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 82) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 113) in
  let b6 = wr(b5, 6, 117) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 72) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 101) in
  let b15 = wr(b14, 15, 114) in
  let b16 = wr(b15, 16, 40) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 88) in
  let b19 = wr(b18, 19, 45) in
  let b20 = wr(b19, 20, 82) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 113) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 44) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 49) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 41) in
  wr(b29, 30, 10);

fn load_t06(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 82) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 72) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 40) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 88) in
  let b20 = wr(b19, 20, 45) in
  let b21 = wr(b20, 21, 82) in
  let b22 = wr(b21, 22, 101) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 112) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 44) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 107) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 41) in
  wr(b32, 33, 10);

fn load_t07(s:ints) -> ints =
  let b0 = wr(s, 0, 114) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 84) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 40) in
  let b11 = wr(b10, 11, 51) in
  let b12 = wr(b11, 12, 48) in
  let b13 = wr(b12, 13, 50) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 104) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 112) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 58) in
  let b23 = wr(b22, 23, 47) in
  let b24 = wr(b23, 24, 47) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 120) in
  let b27 = wr(b26, 27, 97) in
  let b28 = wr(b27, 28, 109) in
  let b29 = wr(b28, 29, 112) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 46) in
  let b33 = wr(b32, 33, 99) in
  let b34 = wr(b33, 34, 111) in
  let b35 = wr(b34, 35, 109) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 41) in
  wr(b37, 38, 10);

fn load_t08(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 116) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 40) in
  let b7 = wr(b6, 7, 50) in
  let b8 = wr(b7, 8, 48) in
  let b9 = wr(b8, 9, 48) in
  let b10 = wr(b9, 10, 41) in
  wr(b10, 11, 10);

fn load_t09(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 104) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 116) in
  wr(b4, 5, 10);

fn load_t10(s:ints) -> ints =
  let b0 = wr(s, 0, 108) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 98) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 107) in
  wr(b7, 8, 10);

fn load_t11(s:ints) -> ints =
  let b0 = wr(s, 0, 60) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 62) in
  wr(b6, 7, 10);

fn load_t12(s:ints) -> ints =
  let b0 = wr(s, 0, 60) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 98) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 107) in
  let b9 = wr(b8, 9, 62) in
  wr(b9, 10, 10);

fn load_t13(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 104) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  wr(b3, 4, 116);

fn load_t14(s:ints) -> ints =
  let b0 = wr(s, 0, 60) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 117) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 116) in
  wr(b5, 6, 62);

fn load_t15(s:ints) -> ints =
  let b0 = wr(s, 0, 60) in
  let b1 = wr(b0, 1, 108) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 98) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 107) in
  wr(b8, 9, 62);

fn load_t16(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 34) in
  wr(b7, 8, 41);

fn load_t17(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 116) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 40) in
  let b7 = wr(b6, 7, 52) in
  let b8 = wr(b7, 8, 48) in
  let b9 = wr(b8, 9, 52) in
  wr(b9, 10, 41);

fn load_t18(s:ints) -> ints =
  let b0 = wr(s, 0, 108) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 98) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 99) in
  wr(b6, 7, 107);

fn load_t19(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 97) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 104) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 80) in
  let b16 = wr(b15, 16, 97) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 104) in
  let b19 = wr(b18, 19, 40) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 47) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 107) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 41) in
  wr(b25, 26, 10);

fn load_t20(s:ints) -> ints =
  let b0 = wr(s, 0, 47) in
  let b1 = wr(b0, 1, 47) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 115) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 97) in
  let b6 = wr(b5, 6, 115) in
  let b7 = wr(b6, 7, 104) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 109) in
  let b12 = wr(b11, 12, 109) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 110) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 10) in
  let b17 = wr(b16, 17, 72) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 115) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 40) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 46) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 41) in
  wr(b28, 29, 10);

fn load_t21(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 114) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 102) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 41) in
  let b13 = wr(b12, 13, 13) in
  let b14 = wr(b13, 14, 10) in
  let b15 = wr(b14, 15, 77) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 104) in
  let b19 = wr(b18, 19, 111) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 40) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 80) in
  let b24 = wr(b23, 24, 79) in
  let b25 = wr(b24, 25, 83) in
  let b26 = wr(b25, 26, 84) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 41) in
  let b29 = wr(b28, 29, 13) in
  wr(b29, 30, 10);

fn load_t22(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 80) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 104) in
  let b7 = wr(b6, 7, 40) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 47) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 100) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 41) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 35) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 105) in
  let b25 = wr(b24, 25, 108) in
  let b26 = wr(b25, 26, 105) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 103) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 104) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 104) in
  wr(b33, 34, 10);

fn load_t23(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 77) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 104) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 100) in
  let b9 = wr(b8, 9, 40) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 80) in
  let b12 = wr(b11, 12, 85) in
  let b13 = wr(b12, 13, 84) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 41) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 47) in
  let b18 = wr(b17, 18, 47) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 114) in
  let b22 = wr(b21, 22, 97) in
  let b23 = wr(b22, 23, 105) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 110) in
  let b27 = wr(b26, 27, 103) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 115) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 97) in
  let b32 = wr(b31, 32, 115) in
  let b33 = wr(b32, 33, 104) in
  wr(b33, 34, 10);

fn load_t24(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 10) in
  let b11 = wr(b10, 11, 72) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 40) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 75) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 44) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 86) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 41) in
  let b27 = wr(b26, 27, 10) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 82) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 113) in
  let b34 = wr(b33, 34, 117) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 115) in
  let b37 = wr(b36, 37, 116) in
  let b38 = wr(b37, 38, 72) in
  let b39 = wr(b38, 39, 101) in
  let b40 = wr(b39, 40, 97) in
  let b41 = wr(b40, 41, 100) in
  let b42 = wr(b41, 42, 101) in
  let b43 = wr(b42, 43, 114) in
  let b44 = wr(b43, 44, 40) in
  let b45 = wr(b44, 45, 34) in
  let b46 = wr(b45, 46, 65) in
  let b47 = wr(b46, 47, 34) in
  let b48 = wr(b47, 48, 44) in
  let b49 = wr(b48, 49, 32) in
  let b50 = wr(b49, 50, 34) in
  let b51 = wr(b50, 51, 66) in
  let b52 = wr(b51, 52, 34) in
  let b53 = wr(b52, 53, 41) in
  wr(b53, 54, 10);

fn load_t25(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 82) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 103) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 120) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 40) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 47) in
  let b13 = wr(b12, 13, 40) in
  let b14 = wr(b13, 14, 97) in
  let b15 = wr(b14, 15, 124) in
  let b16 = wr(b15, 16, 98) in
  let b17 = wr(b16, 17, 41) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 41) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 117) in
  let b26 = wr(b25, 26, 115) in
  let b27 = wr(b26, 27, 40) in
  let b28 = wr(b27, 28, 50) in
  let b29 = wr(b28, 29, 48) in
  let b30 = wr(b29, 30, 49) in
  let b31 = wr(b30, 31, 41) in
  let b32 = wr(b31, 32, 10) in
  let b33 = wr(b32, 33, 60) in
  let b34 = wr(b33, 34, 115) in
  let b35 = wr(b34, 35, 104) in
  let b36 = wr(b35, 36, 117) in
  let b37 = wr(b36, 37, 110) in
  let b38 = wr(b37, 38, 116) in
  let b39 = wr(b38, 39, 62) in
  wr(b39, 40, 10);

fn load_t26(s:ints) -> ints =
  let b0 = wr(s, 0, 10) in
  let b1 = wr(b0, 1, 13) in
  let b2 = wr(b1, 2, 10) in
  let b3 = wr(b2, 3, 35) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 99) in
  let b6 = wr(b5, 6, 49) in
  let b7 = wr(b6, 7, 10) in
  let b8 = wr(b7, 8, 47) in
  let b9 = wr(b8, 9, 47) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 99) in
  let b12 = wr(b11, 12, 50) in
  let b13 = wr(b12, 13, 10) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 100) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 114) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 99) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 84) in
  let b23 = wr(b22, 23, 111) in
  let b24 = wr(b23, 24, 40) in
  let b25 = wr(b24, 25, 51) in
  let b26 = wr(b25, 26, 48) in
  let b27 = wr(b26, 27, 49) in
  let b28 = wr(b27, 28, 44) in
  let b29 = wr(b28, 29, 32) in
  let b30 = wr(b29, 30, 34) in
  let b31 = wr(b30, 31, 47) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 101) in
  let b34 = wr(b33, 34, 119) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 41) in
  let b37 = wr(b36, 37, 13) in
  wr(b37, 38, 10);

fn load_t27(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 120) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 38) in
  let b12 = wr(b11, 12, 38) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 77) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 104) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 100) in
  let b20 = wr(b19, 20, 40) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 71) in
  let b23 = wr(b22, 23, 69) in
  let b24 = wr(b23, 24, 84) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 41) in
  wr(b26, 27, 10);

fn load_t28(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 101) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 82) in
  let b4 = wr(b3, 4, 101) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 72) in
  let b12 = wr(b11, 12, 101) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 101) in
  let b16 = wr(b15, 16, 114) in
  let b17 = wr(b16, 17, 40) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 67) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 99) in
  let b22 = wr(b21, 22, 104) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 45) in
  let b25 = wr(b24, 25, 67) in
  let b26 = wr(b25, 26, 111) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 114) in
  let b30 = wr(b29, 30, 111) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 44) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 110) in
  let b37 = wr(b36, 37, 111) in
  let b38 = wr(b37, 38, 45) in
  let b39 = wr(b38, 39, 115) in
  let b40 = wr(b39, 40, 116) in
  let b41 = wr(b40, 41, 111) in
  let b42 = wr(b41, 42, 114) in
  let b43 = wr(b42, 43, 101) in
  let b44 = wr(b43, 44, 34) in
  let b45 = wr(b44, 45, 41) in
  let b46 = wr(b45, 46, 10) in
  let b47 = wr(b46, 47, 60) in
  let b48 = wr(b47, 48, 108) in
  let b49 = wr(b48, 49, 111) in
  let b50 = wr(b49, 50, 111) in
  let b51 = wr(b50, 51, 112) in
  let b52 = wr(b51, 52, 98) in
  let b53 = wr(b52, 53, 97) in
  let b54 = wr(b53, 54, 99) in
  let b55 = wr(b54, 55, 107) in
  let b56 = wr(b55, 56, 62) in
  wr(b56, 57, 10);

fn load_t29(s:ints) -> ints =
  s;

fn load_t30(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 10) in
  let b4 = wr(b3, 4, 13) in
  wr(b4, 5, 10);

fn load_t31(s:ints) -> ints =
  let b0 = wr(s, 0, 35) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 111) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 121) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 111) in
  let b9 = wr(b8, 9, 109) in
  let b10 = wr(b9, 10, 109) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 116) in
  wr(b13, 14, 10);

fn load_t32(s:ints) -> ints =
  let b0 = wr(s, 0, 47) in
  let b1 = wr(b0, 1, 47) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 108) in
  let b6 = wr(b5, 6, 121) in
  let b7 = wr(b6, 7, 32) in
  let b8 = wr(b7, 8, 115) in
  let b9 = wr(b8, 9, 108) in
  let b10 = wr(b9, 10, 97) in
  let b11 = wr(b10, 11, 115) in
  let b12 = wr(b11, 12, 104) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 109) in
  let b17 = wr(b16, 17, 109) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 116) in
  let b21 = wr(b20, 21, 13) in
  wr(b21, 22, 10);

fn load_t33(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 0) in
  wr(b10, 11, 10);

fn load_t34(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 1) in
  wr(b10, 11, 10);

fn load_t35(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 9) in
  wr(b10, 11, 10);

fn load_t36(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 127) in
  wr(b10, 11, 10);

fn load_t37(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 13) in
  let b11 = wr(b10, 11, 80) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 104) in
  let b15 = wr(b14, 15, 40) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 47) in
  let b18 = wr(b17, 18, 98) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 41) in
  wr(b20, 21, 10);

fn load_t38(s:ints) -> ints =
  let b0 = wr(s, 0, 85) in
  let b1 = wr(b0, 1, 110) in
  let b2 = wr(b1, 2, 107) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 119) in
  let b6 = wr(b5, 6, 110) in
  let b7 = wr(b6, 7, 40) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 47) in
  let b10 = wr(b9, 10, 120) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 41) in
  wr(b12, 13, 10);

fn load_t39(s:ints) -> ints =
  let b0 = wr(s, 0, 112) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 99) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 41) in
  wr(b12, 13, 10);

fn load_t40(s:ints) -> ints =
  let b0 = wr(s, 0, 83) in
  let b1 = wr(b0, 1, 72) in
  let b2 = wr(b1, 2, 85) in
  let b3 = wr(b2, 3, 78) in
  let b4 = wr(b3, 4, 84) in
  wr(b4, 5, 10);

fn load_t41(s:ints) -> ints =
  let b0 = wr(s, 0, 60) in
  let b1 = wr(b0, 1, 117) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 107) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 111) in
  let b6 = wr(b5, 6, 119) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 62) in
  wr(b8, 9, 10);

fn load_t42(s:ints) -> ints =
  let b0 = wr(s, 0, 109) in
  let b1 = wr(b0, 1, 111) in
  let b2 = wr(b1, 2, 100) in
  let b3 = wr(b2, 3, 80) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 104) in
  let b7 = wr(b6, 7, 40) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 47) in
  let b10 = wr(b9, 10, 120) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 41) in
  wr(b12, 13, 10);

fn load_t43(s:ints) -> ints =
  let b0 = wr(s, 0, 47) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 110) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 32) in
  let b7 = wr(b6, 7, 115) in
  let b8 = wr(b7, 8, 108) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 115) in
  let b11 = wr(b10, 11, 104) in
  wr(b11, 12, 10);

fn load_t44(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 41) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 47) in
  wr(b11, 12, 10);

fn load_t45(s:ints) -> ints =
  let b0 = wr(s, 0, 61) in
  let b1 = wr(b0, 1, 98) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 100) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 114) in
  let b8 = wr(b7, 8, 116) in
  wr(b8, 9, 10);

fn load_t46(s:ints) -> ints =
  let b0 = wr(s, 0, 80) in
  let b1 = wr(b0, 1, 97) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 104) in
  let b4 = wr(b3, 4, 40) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 47) in
  let b7 = wr(b6, 7, 117) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 115) in
  let b13 = wr(b12, 13, 101) in
  let b14 = wr(b13, 14, 100) in
  let b15 = wr(b14, 15, 34) in
  wr(b15, 16, 10);

fn load_t47(s:ints) -> ints =
  let b0 = wr(s, 0, 115) in
  let b1 = wr(b0, 1, 116) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 117) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 40) in
  let b7 = wr(b6, 7, 50) in
  let b8 = wr(b7, 8, 48) in
  let b9 = wr(b8, 9, 48) in
  let b10 = wr(b9, 10, 41) in
  let b11 = wr(b10, 11, 41) in
  wr(b11, 12, 10);

fn run_g0(s:ints) -> ints =
  let t00_a = load_t00(s) in
  let t00_b = validate(t00_a, 16) in
  let t00_c = rec_test(t00_b, 0, 0) in
  let t01_a = load_t01(t00_c) in
  let t01_b = validate(t01_a, 30) in
  let t01_c = rec_test(t01_b, 1, 0) in
  let t02_a = load_t02(t01_c) in
  let t02_b = validate(t02_a, 20) in
  let t02_c = rec_test(t02_b, 2, 0) in
  let t03_a = load_t03(t02_c) in
  let t03_b = validate(t03_a, 14) in
  let t03_c = rec_test(t03_b, 3, 0) in
  let t04_a = load_t04(t03_c) in
  let t04_b = validate(t04_a, 24) in
  let t04_c = rec_test(t04_b, 4, 0) in
  let t05_a = load_t05(t04_c) in
  let t05_b = validate(t05_a, 31) in
  let t05_c = rec_test(t05_b, 5, 0) in
  let t06_a = load_t06(t05_c) in
  let t06_b = validate(t06_a, 34) in
  let t06_c = rec_test(t06_b, 6, 0) in
  let t07_a = load_t07(t06_c) in
  let t07_b = validate(t07_a, 39) in
  let t07_c = rec_test(t07_b, 7, 0) in
  let t08_a = load_t08(t07_c) in
  let t08_b = validate(t08_a, 12) in
  let t08_c = rec_test(t08_b, 8, 0) in
  let t09_a = load_t09(t08_c) in
  let t09_b = validate(t09_a, 6) in
  let t09_c = rec_test(t09_b, 9, 0) in
  let t10_a = load_t10(t09_c) in
  let t10_b = validate(t10_a, 9) in
  let t10_c = rec_test(t10_b, 10, 0) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 8) in
  let t11_c = rec_test(t11_b, 11, 0) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 11) in
  let t12_c = rec_test(t12_b, 12, 0) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 5) in
  let t13_c = rec_test(t13_b, 13, 0) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 7) in
  let t14_c = rec_test(t14_b, 14, 0) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 10) in
  let t15_c = rec_test(t15_b, 15, 0) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 9) in
  let t16_c = rec_test(t16_b, 16, 0) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 11) in
  let t17_c = rec_test(t17_b, 17, 0) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 8) in
  let t18_c = rec_test(t18_b, 18, 0) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 27) in
  let t19_c = rec_test(t19_b, 19, 0) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 30) in
  let t20_c = rec_test(t20_b, 20, 0) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 31) in
  let t21_c = rec_test(t21_b, 21, 0) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 35) in
  let t22_c = rec_test(t22_b, 22, 0) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 35) in
  let t23_c = rec_test(t23_b, 23, 0) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 55) in
  let t24_c = rec_test(t24_b, 24, 0) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 41) in
  let t25_c = rec_test(t25_b, 25, 0) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 39) in
  let t26_c = rec_test(t26_b, 26, 0) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 28) in
  let t27_c = rec_test(t27_b, 27, 0) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 58) in
  let t28_c = rec_test(t28_b, 28, 0) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 0) in
  let t29_c = rec_test(t29_b, 29, 1) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 6) in
  let t30_c = rec_test(t30_b, 30, 1) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 15) in
  let t31_c = rec_test(t31_b, 31, 1) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 23) in
  let t32_c = rec_test(t32_b, 32, 1) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 12) in
  let t33_c = rec_test(t33_b, 33, 2) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 12) in
  let t34_c = rec_test(t34_b, 34, 2) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 12) in
  let t35_c = rec_test(t35_b, 35, 2) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 12) in
  let t36_c = rec_test(t36_b, 36, 2) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 22) in
  let t37_c = rec_test(t37_b, 37, 2) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 14) in
  let t38_c = rec_test(t38_b, 38, 3) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 14) in
  let t39_c = rec_test(t39_b, 39, 3) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 6) in
  let t40_c = rec_test(t40_b, 40, 3) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 10) in
  let t41_c = rec_test(t41_b, 41, 3) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 14) in
  let t42_c = rec_test(t42_b, 42, 3) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 13) in
  let t43_c = rec_test(t43_b, 43, 4) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 13) in
  let t44_c = rec_test(t44_b, 44, 4) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 10) in
  let t45_c = rec_test(t45_b, 45, 4) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 17) in
  let t46_c = rec_test(t46_b, 46, 5) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 13) in
  let t47_c = rec_test(t47_b, 47, 5) in
  t47_c;

fn sum_step(s:ints, i:int, ln:int) -> ints =
  let cur = rd(s, 7925) in
  let v = rd(s, 8000 + i) in
  wr(s, 7925, cur + v);

fn sum_pass(s:ints) -> ints =
  let s0 = wr(s, 7925, 0) in
  iterate(sum_step, 48, s0, 48);

fn run_tests(s:ints) -> ints =
  let g0 = run_g0(s) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let g4 = sum_pass(g3) in
  let total = 48 in
  let passed = rd(g4, 7925) in
  let failed = total - passed in
  let ok_all = (failed == 0) ? 1 : 0 in
  let r0 = wr(g4, 7936, 1397442896) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 65521) in
  let r6 = wr(r5, 7942, 13) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
