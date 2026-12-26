// Pure-GS static zero-libc ELF64 validator for Pen TCP/HTTP load balancer pen.conf configs.
// Allowlisted directives: acl, allow, deny, client_acl, control, control_acl, debug, log,
//   pid, roundrobin, server, timeout, user, group, weight.
// # comments (LF/CRLF), duplicate singleton directive rejection, control-byte/tab/bare-CR rejection.
// Pure unconditional-write per-byte state machine (zero wr() inside ternaries).
// 48 deterministic self-tests T00..T47, MOD=65521.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_kw_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn kw_lookup(h:int, l:int) -> int =
  (l == 10 && h == 29419) ? 1 :
  (l == 7 && h == 51896) ? 2 :
  (l == 11 && h == 50435) ? 3 :
  (l == 5 && h == 60323) ? 4 :
  (l == 3 && h == 41811) ? 5 :
  (l == 3 && h == 45466) ? 6 :
  (l == 10 && h == 20960) ? 7 :
  (l == 7 && h == 52304) ? 8 :
  (l == 4 && h == 61173) ? 9 :
  (l == 5 && h == 20142) ? 10 :
  (l == 3 && h == 30873) ? 11 :
  (l == 5 && h == 63056) ? 12 :
  (l == 4 && h == 205) ? 13 :
  (l == 6 && h == 1557) ? 14 :
  (l == 6 && h == 32619) ? 15 :
  0;

fn step_byte(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let h0 = rd(s, 7903) in
  let l0 = rd(s, 7904) in
  let saw0 = rd(s, 7906) in
  let c1_0 = rd(s, 7911) in
  let c2_0 = rd(s, 7912) in
  let c3_0 = rd(s, 7913) in
  let c4_0 = rd(s, 7914) in
  let c5_0 = rd(s, 7915) in
  let c6_0 = rd(s, 7916) in
  let c7_0 = rd(s, 7917) in
  let c8_0 = rd(s, 7918) in
  let c9_0 = rd(s, 7919) in
  let c10_0 = rd(s, 7920) in
  let act = (err0 == 0) ? 1 : 0 in
  let bad_c = (act == 1 && is_bad_ctrl(c) == 1) ? 1 : 0 in
  let run = (act == 1 && bad_c == 0) ? 1 : 0 in
  let is_sp = (c == 32) ? 1 : 0 in
  let is_lf = (c == 10) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let is_hash = (c == 35) ? 1 : 0 in
  let is_kc = is_kw_char(c) in
  let p0 = (run == 1 && ph == 0) ? 1 : 0 in
  let p1 = (run == 1 && ph == 1) ? 1 : 0 in
  let p2 = (run == 1 && ph == 2) ? 1 : 0 in
  let p3 = (run == 1 && ph == 3) ? 1 : 0 in
  let p4 = (run == 1 && ph == 4) ? 1 : 0 in
  let p1_done = (p1 == 1 && is_kc == 0) ? 1 : 0 in
  let kid = (p1_done == 1) ? kw_lookup(h0, l0) : 0 in
  let e0 = (bad_c == 1) ? 2 :
    (p0 == 1 && is_sp == 0 && is_lf == 0 && is_cr == 0 && is_hash == 0 && is_kc == 0) ? 3 :
    (p1_done == 1 && kid == 0) ? 3 :
    (p4 == 1 && is_lf == 0) ? 2 : 0 in
  let err1 = (err0 == 0) ? e0 : err0 in
  let do_reset = ((p1_done == 1 && is_lf == 1) || (p2 == 1 && is_lf == 1) || (p3 == 1 && is_lf == 1) || (p4 == 1 && is_lf == 1)) ? 1 : 0 in
  let ph1 = (do_reset == 1) ? 0 :
    (p0 == 1 && is_hash == 1) ? 3 :
    (p0 == 1 && is_cr == 1) ? 4 :
    (p0 == 1 && is_kc == 1) ? 1 :
    (p1_done == 1 && is_sp == 1) ? 2 :
    (p1_done == 1 && is_hash == 1) ? 3 :
    (p1_done == 1 && is_cr == 1) ? 4 :
    (p1_done == 1 && is_sp == 0 && is_hash == 0 && is_cr == 0 && is_lf == 0) ? 2 :
    (p2 == 1 && is_hash == 1) ? 3 :
    (p2 == 1 && is_cr == 1) ? 4 :
    (p3 == 1 && is_cr == 1) ? 4 : ph in
  let h1 = (do_reset == 1) ? 0 :
    (p0 == 1 && is_kc == 1) ? (c % 65521) :
    (p1 == 1 && is_kc == 1) ? (((h0 * 31) + c) % 65521) : h0 in
  let l1 = (do_reset == 1) ? 0 :
    (p0 == 1 && is_kc == 1) ? 1 :
    (p1 == 1 && is_kc == 1) ? (l0 + 1) : l0 in
  let saw1 = (p1_done == 1 && kid > 0) ? 1 : saw0 in
  let c1_1 = c1_0 + ((p1_done == 1 && kid == 1) ? 1 : 0) in
  let c2_1 = c2_0 + ((p1_done == 1 && kid == 2) ? 1 : 0) in
  let c3_1 = c3_0 + ((p1_done == 1 && kid == 3) ? 1 : 0) in
  let c4_1 = c4_0 + ((p1_done == 1 && kid == 4) ? 1 : 0) in
  let c5_1 = c5_0 + ((p1_done == 1 && kid == 5) ? 1 : 0) in
  let c6_1 = c6_0 + ((p1_done == 1 && kid == 6) ? 1 : 0) in
  let c7_1 = c7_0 + ((p1_done == 1 && kid == 7) ? 1 : 0) in
  let c8_1 = c8_0 + ((p1_done == 1 && kid == 8) ? 1 : 0) in
  let c9_1 = c9_0 + ((p1_done == 1 && kid == 9) ? 1 : 0) in
  let c10_1 = c10_0 + ((p1_done == 1 && kid == 10) ? 1 : 0) in
  let w0 = wr(s, 7900, ph1) in
  let w1 = wr(w0, 7901, err1) in
  let w2 = wr(w1, 7903, h1) in
  let w3 = wr(w2, 7904, l1) in
  let w4 = wr(w3, 7906, saw1) in
  let w5 = wr(w4, 7911, c1_1) in
  let w6 = wr(w5, 7912, c2_1) in
  let w7 = wr(w6, 7913, c3_1) in
  let w8 = wr(w7, 7914, c4_1) in
  let w9 = wr(w8, 7915, c5_1) in
  let w10 = wr(w9, 7916, c6_1) in
  let w11 = wr(w10, 7917, c7_1) in
  let w12 = wr(w11, 7918, c8_1) in
  let w13 = wr(w12, 7919, c9_1) in
  wr(w13, 7920, c10_1);

fn finalize_eof(s:ints) -> ints =
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let saw0 = rd(s, 7906) in
  let p1 = (ph == 1) ? 1 : 0 in
  let kid = (p1 == 1) ? kw_lookup(rd(s, 7903), rd(s, 7904)) : 0 in
  let saw1 = (p1 == 1 && kid > 0) ? 1 : saw0 in
  let c1 = rd(s, 7911) + ((p1 == 1 && kid == 1) ? 1 : 0) in
  let c2 = rd(s, 7912) + ((p1 == 1 && kid == 2) ? 1 : 0) in
  let c3 = rd(s, 7913) + ((p1 == 1 && kid == 3) ? 1 : 0) in
  let c4 = rd(s, 7914) + ((p1 == 1 && kid == 4) ? 1 : 0) in
  let c5 = rd(s, 7915) + ((p1 == 1 && kid == 5) ? 1 : 0) in
  let c6 = rd(s, 7916) + ((p1 == 1 && kid == 6) ? 1 : 0) in
  let c7 = rd(s, 7917) + ((p1 == 1 && kid == 7) ? 1 : 0) in
  let c8 = rd(s, 7918) + ((p1 == 1 && kid == 8) ? 1 : 0) in
  let c9 = rd(s, 7919) + ((p1 == 1 && kid == 9) ? 1 : 0) in
  let c10 = rd(s, 7920) + ((p1 == 1 && kid == 10) ? 1 : 0) in
  let dup = (c1 > 1 || c2 > 1 || c3 > 1 || c4 > 1 || c5 > 1 || c6 > 1 || c7 > 1 || c8 > 1 || c9 > 1 || c10 > 1) ? 1 : 0 in
  let e1 = (ph == 4) ? 2 :
    (p1 == 1 && kid == 0) ? 3 :
    (saw1 == 0) ? 1 :
    (dup == 1) ? 6 : 0 in
  let err1 = (err0 == 0) ? e1 : err0 in
  wr(s, 7901, err1);

fn clr_st_step(s:ints, i:int, ln:int) -> ints = wr(s, 7900 + i, 0);
fn clear_state(s:ints) -> ints = iterate(clr_st_step, 32, s, 32);

fn validate(s:ints, n:int) -> ints =
  let s1 = clear_state(s) in
  let s2 = iterate(step_byte, n, s1, n) in
  finalize_eof(s2);

fn rec_test(s:ints, idx:int, exp:int) -> ints =
  let got = rd(s, 7901) in
  wr(s, 8000 + idx, (got == exp) ? 1 : 0);

fn load_t0(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 108) in
  let a2 = wr(a1, 2, 105) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 110) in
  let a5 = wr(a4, 5, 116) in
  let a6 = wr(a5, 6, 95) in
  let a7 = wr(a6, 7, 97) in
  let a8 = wr(a7, 8, 99) in
  let a9 = wr(a8, 9, 108) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 49) in
  let a12 = wr(a11, 12, 10) in
  a12;

fn load_t1(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 110) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 47) in
  let a9 = wr(a8, 9, 118) in
  let a10 = wr(a9, 10, 97) in
  let a11 = wr(a10, 11, 114) in
  let a12 = wr(a11, 12, 47) in
  let a13 = wr(a12, 13, 114) in
  let a14 = wr(a13, 14, 117) in
  let a15 = wr(a14, 15, 110) in
  let a16 = wr(a15, 16, 47) in
  let a17 = wr(a16, 17, 112) in
  let a18 = wr(a17, 18, 101) in
  let a19 = wr(a18, 19, 110) in
  let a20 = wr(a19, 20, 46) in
  let a21 = wr(a20, 21, 99) in
  let a22 = wr(a21, 22, 116) in
  let a23 = wr(a22, 23, 108) in
  let a24 = wr(a23, 24, 10) in
  a24;

fn load_t2(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 110) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 95) in
  let a8 = wr(a7, 8, 97) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 108) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 50) in
  let a13 = wr(a12, 13, 10) in
  a13;

fn load_t3(s:ints) -> ints =
  let a0 = wr(s, 0, 100) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 117) in
  let a4 = wr(a3, 4, 103) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 49) in
  let a7 = wr(a6, 7, 10) in
  a7;

fn load_t4(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 47) in
  let a5 = wr(a4, 5, 118) in
  let a6 = wr(a5, 6, 97) in
  let a7 = wr(a6, 7, 114) in
  let a8 = wr(a7, 8, 47) in
  let a9 = wr(a8, 9, 108) in
  let a10 = wr(a9, 10, 111) in
  let a11 = wr(a10, 11, 103) in
  let a12 = wr(a11, 12, 47) in
  let a13 = wr(a12, 13, 112) in
  let a14 = wr(a13, 14, 101) in
  let a15 = wr(a14, 15, 110) in
  let a16 = wr(a15, 16, 46) in
  let a17 = wr(a16, 17, 108) in
  let a18 = wr(a17, 18, 111) in
  let a19 = wr(a18, 19, 103) in
  let a20 = wr(a19, 20, 10) in
  a20;

fn load_t5(s:ints) -> ints =
  let a0 = wr(s, 0, 112) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 100) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 47) in
  let a5 = wr(a4, 5, 118) in
  let a6 = wr(a5, 6, 97) in
  let a7 = wr(a6, 7, 114) in
  let a8 = wr(a7, 8, 47) in
  let a9 = wr(a8, 9, 114) in
  let a10 = wr(a9, 10, 117) in
  let a11 = wr(a10, 11, 110) in
  let a12 = wr(a11, 12, 47) in
  let a13 = wr(a12, 13, 112) in
  let a14 = wr(a13, 14, 101) in
  let a15 = wr(a14, 15, 110) in
  let a16 = wr(a15, 16, 46) in
  let a17 = wr(a16, 17, 112) in
  let a18 = wr(a17, 18, 105) in
  let a19 = wr(a18, 19, 100) in
  let a20 = wr(a19, 20, 10) in
  a20;

fn load_t6(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 117) in
  let a3 = wr(a2, 3, 110) in
  let a4 = wr(a3, 4, 100) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 105) in
  let a9 = wr(a8, 9, 110) in
  let a10 = wr(a9, 10, 10) in
  a10;

fn load_t7(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 53) in
  let a9 = wr(a8, 9, 10) in
  a9;

fn load_t8(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 121) in
  let a11 = wr(a10, 11, 10) in
  a11;

fn load_t9(s:ints) -> ints =
  let a0 = wr(s, 0, 103) in
  let a1 = wr(a0, 1, 114) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 117) in
  let a4 = wr(a3, 4, 112) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 111) in
  let a8 = wr(a7, 8, 103) in
  let a9 = wr(a8, 9, 114) in
  let a10 = wr(a9, 10, 111) in
  let a11 = wr(a10, 11, 117) in
  let a12 = wr(a11, 12, 112) in
  let a13 = wr(a12, 13, 10) in
  a13;

fn load_t10(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 108) in
  let a2 = wr(a1, 2, 105) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 110) in
  let a5 = wr(a4, 5, 116) in
  let a6 = wr(a5, 6, 95) in
  let a7 = wr(a6, 7, 97) in
  let a8 = wr(a7, 8, 99) in
  let a9 = wr(a8, 9, 108) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 49) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 99) in
  let a14 = wr(a13, 14, 111) in
  let a15 = wr(a14, 15, 110) in
  let a16 = wr(a15, 16, 116) in
  let a17 = wr(a16, 17, 114) in
  let a18 = wr(a17, 18, 111) in
  let a19 = wr(a18, 19, 108) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 47) in
  let a22 = wr(a21, 22, 114) in
  let a23 = wr(a22, 23, 117) in
  let a24 = wr(a23, 24, 110) in
  let a25 = wr(a24, 25, 47) in
  let a26 = wr(a25, 26, 112) in
  let a27 = wr(a26, 27, 101) in
  let a28 = wr(a27, 28, 110) in
  let a29 = wr(a28, 29, 46) in
  let a30 = wr(a29, 30, 99) in
  let a31 = wr(a30, 31, 116) in
  let a32 = wr(a31, 32, 108) in
  let a33 = wr(a32, 33, 10) in
  let a34 = wr(a33, 34, 99) in
  let a35 = wr(a34, 35, 111) in
  let a36 = wr(a35, 36, 110) in
  let a37 = wr(a36, 37, 116) in
  let a38 = wr(a37, 38, 114) in
  let a39 = wr(a38, 39, 111) in
  let a40 = wr(a39, 40, 108) in
  let a41 = wr(a40, 41, 95) in
  let a42 = wr(a41, 42, 97) in
  let a43 = wr(a42, 43, 99) in
  let a44 = wr(a43, 44, 108) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 50) in
  let a47 = wr(a46, 47, 10) in
  let a48 = wr(a47, 48, 100) in
  let a49 = wr(a48, 49, 101) in
  let a50 = wr(a49, 50, 98) in
  let a51 = wr(a50, 51, 117) in
  let a52 = wr(a51, 52, 103) in
  let a53 = wr(a52, 53, 32) in
  let a54 = wr(a53, 54, 48) in
  let a55 = wr(a54, 55, 10) in
  let a56 = wr(a55, 56, 108) in
  let a57 = wr(a56, 57, 111) in
  let a58 = wr(a57, 58, 103) in
  let a59 = wr(a58, 59, 32) in
  let a60 = wr(a59, 60, 47) in
  let a61 = wr(a60, 61, 118) in
  let a62 = wr(a61, 62, 97) in
  let a63 = wr(a62, 63, 114) in
  let a64 = wr(a63, 64, 47) in
  let a65 = wr(a64, 65, 108) in
  let a66 = wr(a65, 66, 111) in
  let a67 = wr(a66, 67, 103) in
  let a68 = wr(a67, 68, 47) in
  let a69 = wr(a68, 69, 112) in
  let a70 = wr(a69, 70, 101) in
  let a71 = wr(a70, 71, 110) in
  let a72 = wr(a71, 72, 46) in
  let a73 = wr(a72, 73, 108) in
  let a74 = wr(a73, 74, 111) in
  let a75 = wr(a74, 75, 103) in
  let a76 = wr(a75, 76, 10) in
  let a77 = wr(a76, 77, 112) in
  let a78 = wr(a77, 78, 105) in
  let a79 = wr(a78, 79, 100) in
  let a80 = wr(a79, 80, 32) in
  let a81 = wr(a80, 81, 47) in
  let a82 = wr(a81, 82, 114) in
  let a83 = wr(a82, 83, 117) in
  let a84 = wr(a83, 84, 110) in
  let a85 = wr(a84, 85, 47) in
  let a86 = wr(a85, 86, 112) in
  let a87 = wr(a86, 87, 101) in
  let a88 = wr(a87, 88, 110) in
  let a89 = wr(a88, 89, 46) in
  let a90 = wr(a89, 90, 112) in
  let a91 = wr(a90, 91, 105) in
  let a92 = wr(a91, 92, 100) in
  let a93 = wr(a92, 93, 10) in
  let a94 = wr(a93, 94, 114) in
  let a95 = wr(a94, 95, 111) in
  let a96 = wr(a95, 96, 117) in
  let a97 = wr(a96, 97, 110) in
  let a98 = wr(a97, 98, 100) in
  let a99 = wr(a98, 99, 114) in
  let a100 = wr(a99, 100, 111) in
  let a101 = wr(a100, 101, 98) in
  let a102 = wr(a101, 102, 105) in
  let a103 = wr(a102, 103, 110) in
  let a104 = wr(a103, 104, 10) in
  let a105 = wr(a104, 105, 116) in
  let a106 = wr(a105, 106, 105) in
  let a107 = wr(a106, 107, 109) in
  let a108 = wr(a107, 108, 101) in
  let a109 = wr(a108, 109, 111) in
  let a110 = wr(a109, 110, 117) in
  let a111 = wr(a110, 111, 116) in
  let a112 = wr(a111, 112, 32) in
  let a113 = wr(a112, 113, 49) in
  let a114 = wr(a113, 114, 48) in
  let a115 = wr(a114, 115, 10) in
  let a116 = wr(a115, 116, 117) in
  let a117 = wr(a116, 117, 115) in
  let a118 = wr(a117, 118, 101) in
  let a119 = wr(a118, 119, 114) in
  let a120 = wr(a119, 120, 32) in
  let a121 = wr(a120, 121, 112) in
  let a122 = wr(a121, 122, 101) in
  let a123 = wr(a122, 123, 110) in
  let a124 = wr(a123, 124, 10) in
  let a125 = wr(a124, 125, 103) in
  let a126 = wr(a125, 126, 114) in
  let a127 = wr(a126, 127, 111) in
  let a128 = wr(a127, 128, 117) in
  let a129 = wr(a128, 129, 112) in
  let a130 = wr(a129, 130, 32) in
  let a131 = wr(a130, 131, 112) in
  let a132 = wr(a131, 132, 101) in
  let a133 = wr(a132, 133, 110) in
  let a134 = wr(a133, 134, 10) in
  a134;

fn load_t11(s:ints) -> ints =
  let a0 = wr(s, 0, 97) in
  let a1 = wr(a0, 1, 99) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 49) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 112) in
  let a7 = wr(a6, 7, 101) in
  let a8 = wr(a7, 8, 114) in
  let a9 = wr(a8, 9, 109) in
  let a10 = wr(a9, 10, 105) in
  let a11 = wr(a10, 11, 116) in
  let a12 = wr(a11, 12, 32) in
  let a13 = wr(a12, 13, 49) in
  let a14 = wr(a13, 14, 48) in
  let a15 = wr(a14, 15, 46) in
  let a16 = wr(a15, 16, 48) in
  let a17 = wr(a16, 17, 46) in
  let a18 = wr(a17, 18, 48) in
  let a19 = wr(a18, 19, 46) in
  let a20 = wr(a19, 20, 48) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 50) in
  let a23 = wr(a22, 23, 53) in
  let a24 = wr(a23, 24, 53) in
  let a25 = wr(a24, 25, 46) in
  let a26 = wr(a25, 26, 48) in
  let a27 = wr(a26, 27, 46) in
  let a28 = wr(a27, 28, 48) in
  let a29 = wr(a28, 29, 46) in
  let a30 = wr(a29, 30, 48) in
  let a31 = wr(a30, 31, 10) in
  a31;

fn load_t12(s:ints) -> ints =
  let a0 = wr(s, 0, 97) in
  let a1 = wr(a0, 1, 108) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 111) in
  let a4 = wr(a3, 4, 119) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 49) in
  let a7 = wr(a6, 7, 50) in
  let a8 = wr(a7, 8, 55) in
  let a9 = wr(a8, 9, 46) in
  let a10 = wr(a9, 10, 48) in
  let a11 = wr(a10, 11, 46) in
  let a12 = wr(a11, 12, 48) in
  let a13 = wr(a12, 13, 46) in
  let a14 = wr(a13, 14, 49) in
  let a15 = wr(a14, 15, 10) in
  a15;

fn load_t13(s:ints) -> ints =
  let a0 = wr(s, 0, 100) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 110) in
  let a3 = wr(a2, 3, 121) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 49) in
  let a6 = wr(a5, 6, 57) in
  let a7 = wr(a6, 7, 50) in
  let a8 = wr(a7, 8, 46) in
  let a9 = wr(a8, 9, 48) in
  let a10 = wr(a9, 10, 46) in
  let a11 = wr(a10, 11, 50) in
  let a12 = wr(a11, 12, 46) in
  let a13 = wr(a12, 13, 49) in
  let a14 = wr(a13, 14, 10) in
  a14;

fn load_t14(s:ints) -> ints =
  let a0 = wr(s, 0, 115) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 114) in
  let a3 = wr(a2, 3, 118) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 48) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 97) in
  let a10 = wr(a9, 10, 100) in
  let a11 = wr(a10, 11, 100) in
  let a12 = wr(a11, 12, 114) in
  let a13 = wr(a12, 13, 101) in
  let a14 = wr(a13, 14, 115) in
  let a15 = wr(a14, 15, 115) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 49) in
  let a18 = wr(a17, 18, 48) in
  let a19 = wr(a18, 19, 46) in
  let a20 = wr(a19, 20, 48) in
  let a21 = wr(a20, 21, 46) in
  let a22 = wr(a21, 22, 48) in
  let a23 = wr(a22, 23, 46) in
  let a24 = wr(a23, 24, 49) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 112) in
  let a27 = wr(a26, 27, 111) in
  let a28 = wr(a27, 28, 114) in
  let a29 = wr(a28, 29, 116) in
  let a30 = wr(a29, 30, 32) in
  let a31 = wr(a30, 31, 56) in
  let a32 = wr(a31, 32, 48) in
  let a33 = wr(a32, 33, 56) in
  let a34 = wr(a33, 34, 48) in
  let a35 = wr(a34, 35, 10) in
  a35;

fn load_t15(s:ints) -> ints =
  let a0 = wr(s, 0, 119) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 105) in
  let a3 = wr(a2, 3, 103) in
  let a4 = wr(a3, 4, 104) in
  let a5 = wr(a4, 5, 116) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 49) in
  let a8 = wr(a7, 8, 48) in
  let a9 = wr(a8, 9, 48) in
  let a10 = wr(a9, 10, 10) in
  a10;

fn load_t16(s:ints) -> ints =
  let a0 = wr(s, 0, 115) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 114) in
  let a3 = wr(a2, 3, 118) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 48) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 97) in
  let a10 = wr(a9, 10, 100) in
  let a11 = wr(a10, 11, 100) in
  let a12 = wr(a11, 12, 114) in
  let a13 = wr(a12, 13, 101) in
  let a14 = wr(a13, 14, 115) in
  let a15 = wr(a14, 15, 115) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 49) in
  let a18 = wr(a17, 18, 48) in
  let a19 = wr(a18, 19, 46) in
  let a20 = wr(a19, 20, 48) in
  let a21 = wr(a20, 21, 46) in
  let a22 = wr(a21, 22, 48) in
  let a23 = wr(a22, 23, 46) in
  let a24 = wr(a23, 24, 49) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 112) in
  let a27 = wr(a26, 27, 111) in
  let a28 = wr(a27, 28, 114) in
  let a29 = wr(a28, 29, 116) in
  let a30 = wr(a29, 30, 32) in
  let a31 = wr(a30, 31, 56) in
  let a32 = wr(a31, 32, 48) in
  let a33 = wr(a32, 33, 56) in
  let a34 = wr(a33, 34, 48) in
  let a35 = wr(a34, 35, 10) in
  let a36 = wr(a35, 36, 115) in
  let a37 = wr(a36, 37, 101) in
  let a38 = wr(a37, 38, 114) in
  let a39 = wr(a38, 39, 118) in
  let a40 = wr(a39, 40, 101) in
  let a41 = wr(a40, 41, 114) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 49) in
  let a44 = wr(a43, 44, 32) in
  let a45 = wr(a44, 45, 97) in
  let a46 = wr(a45, 46, 100) in
  let a47 = wr(a46, 47, 100) in
  let a48 = wr(a47, 48, 114) in
  let a49 = wr(a48, 49, 101) in
  let a50 = wr(a49, 50, 115) in
  let a51 = wr(a50, 51, 115) in
  let a52 = wr(a51, 52, 32) in
  let a53 = wr(a52, 53, 49) in
  let a54 = wr(a53, 54, 48) in
  let a55 = wr(a54, 55, 46) in
  let a56 = wr(a55, 56, 48) in
  let a57 = wr(a56, 57, 46) in
  let a58 = wr(a57, 58, 48) in
  let a59 = wr(a58, 59, 46) in
  let a60 = wr(a59, 60, 50) in
  let a61 = wr(a60, 61, 32) in
  let a62 = wr(a61, 62, 112) in
  let a63 = wr(a62, 63, 111) in
  let a64 = wr(a63, 64, 114) in
  let a65 = wr(a64, 65, 116) in
  let a66 = wr(a65, 66, 32) in
  let a67 = wr(a66, 67, 56) in
  let a68 = wr(a67, 68, 48) in
  let a69 = wr(a68, 69, 56) in
  let a70 = wr(a69, 70, 48) in
  let a71 = wr(a70, 71, 10) in
  let a72 = wr(a71, 72, 115) in
  let a73 = wr(a72, 73, 101) in
  let a74 = wr(a73, 74, 114) in
  let a75 = wr(a74, 75, 118) in
  let a76 = wr(a75, 76, 101) in
  let a77 = wr(a76, 77, 114) in
  let a78 = wr(a77, 78, 32) in
  let a79 = wr(a78, 79, 50) in
  let a80 = wr(a79, 80, 32) in
  let a81 = wr(a80, 81, 97) in
  let a82 = wr(a81, 82, 100) in
  let a83 = wr(a82, 83, 100) in
  let a84 = wr(a83, 84, 114) in
  let a85 = wr(a84, 85, 101) in
  let a86 = wr(a85, 86, 115) in
  let a87 = wr(a86, 87, 115) in
  let a88 = wr(a87, 88, 32) in
  let a89 = wr(a88, 89, 49) in
  let a90 = wr(a89, 90, 48) in
  let a91 = wr(a90, 91, 46) in
  let a92 = wr(a91, 92, 48) in
  let a93 = wr(a92, 93, 46) in
  let a94 = wr(a93, 94, 48) in
  let a95 = wr(a94, 95, 46) in
  let a96 = wr(a95, 96, 51) in
  let a97 = wr(a96, 97, 32) in
  let a98 = wr(a97, 98, 112) in
  let a99 = wr(a98, 99, 111) in
  let a100 = wr(a99, 100, 114) in
  let a101 = wr(a100, 101, 116) in
  let a102 = wr(a101, 102, 32) in
  let a103 = wr(a102, 103, 56) in
  let a104 = wr(a103, 104, 48) in
  let a105 = wr(a104, 105, 56) in
  let a106 = wr(a105, 106, 48) in
  let a107 = wr(a106, 107, 10) in
  a107;

fn load_t17(s:ints) -> ints =
  let a0 = wr(s, 0, 97) in
  let a1 = wr(a0, 1, 99) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 49) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 112) in
  let a7 = wr(a6, 7, 101) in
  let a8 = wr(a7, 8, 114) in
  let a9 = wr(a8, 9, 109) in
  let a10 = wr(a9, 10, 105) in
  let a11 = wr(a10, 11, 116) in
  let a12 = wr(a11, 12, 32) in
  let a13 = wr(a12, 13, 49) in
  let a14 = wr(a13, 14, 48) in
  let a15 = wr(a14, 15, 46) in
  let a16 = wr(a15, 16, 48) in
  let a17 = wr(a16, 17, 46) in
  let a18 = wr(a17, 18, 48) in
  let a19 = wr(a18, 19, 46) in
  let a20 = wr(a19, 20, 48) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 50) in
  let a23 = wr(a22, 23, 53) in
  let a24 = wr(a23, 24, 53) in
  let a25 = wr(a24, 25, 46) in
  let a26 = wr(a25, 26, 48) in
  let a27 = wr(a26, 27, 46) in
  let a28 = wr(a27, 28, 48) in
  let a29 = wr(a28, 29, 46) in
  let a30 = wr(a29, 30, 48) in
  let a31 = wr(a30, 31, 10) in
  let a32 = wr(a31, 32, 97) in
  let a33 = wr(a32, 33, 99) in
  let a34 = wr(a33, 34, 108) in
  let a35 = wr(a34, 35, 32) in
  let a36 = wr(a35, 36, 49) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 100) in
  let a39 = wr(a38, 39, 101) in
  let a40 = wr(a39, 40, 110) in
  let a41 = wr(a40, 41, 121) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 48) in
  let a44 = wr(a43, 44, 46) in
  let a45 = wr(a44, 45, 48) in
  let a46 = wr(a45, 46, 46) in
  let a47 = wr(a46, 47, 48) in
  let a48 = wr(a47, 48, 46) in
  let a49 = wr(a48, 49, 48) in
  let a50 = wr(a49, 50, 32) in
  let a51 = wr(a50, 51, 48) in
  let a52 = wr(a51, 52, 46) in
  let a53 = wr(a52, 53, 48) in
  let a54 = wr(a53, 54, 46) in
  let a55 = wr(a54, 55, 48) in
  let a56 = wr(a55, 56, 46) in
  let a57 = wr(a56, 57, 48) in
  let a58 = wr(a57, 58, 10) in
  let a59 = wr(a58, 59, 97) in
  let a60 = wr(a59, 60, 99) in
  let a61 = wr(a60, 61, 108) in
  let a62 = wr(a61, 62, 32) in
  let a63 = wr(a62, 63, 50) in
  let a64 = wr(a63, 64, 32) in
  let a65 = wr(a64, 65, 112) in
  let a66 = wr(a65, 66, 101) in
  let a67 = wr(a66, 67, 114) in
  let a68 = wr(a67, 68, 109) in
  let a69 = wr(a68, 69, 105) in
  let a70 = wr(a69, 70, 116) in
  let a71 = wr(a70, 71, 32) in
  let a72 = wr(a71, 72, 49) in
  let a73 = wr(a72, 73, 50) in
  let a74 = wr(a73, 74, 55) in
  let a75 = wr(a74, 75, 46) in
  let a76 = wr(a75, 76, 48) in
  let a77 = wr(a76, 77, 46) in
  let a78 = wr(a77, 78, 48) in
  let a79 = wr(a78, 79, 46) in
  let a80 = wr(a79, 80, 49) in
  let a81 = wr(a80, 81, 32) in
  let a82 = wr(a81, 82, 50) in
  let a83 = wr(a82, 83, 53) in
  let a84 = wr(a83, 84, 53) in
  let a85 = wr(a84, 85, 46) in
  let a86 = wr(a85, 86, 50) in
  let a87 = wr(a86, 87, 53) in
  let a88 = wr(a87, 88, 53) in
  let a89 = wr(a88, 89, 46) in
  let a90 = wr(a89, 90, 50) in
  let a91 = wr(a90, 91, 53) in
  let a92 = wr(a91, 92, 53) in
  let a93 = wr(a92, 93, 46) in
  let a94 = wr(a93, 94, 50) in
  let a95 = wr(a94, 95, 53) in
  let a96 = wr(a95, 96, 53) in
  let a97 = wr(a96, 97, 10) in
  a97;

fn load_t18(s:ints) -> ints =
  let a0 = wr(s, 0, 97) in
  let a1 = wr(a0, 1, 108) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 111) in
  let a4 = wr(a3, 4, 119) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 49) in
  let a7 = wr(a6, 7, 48) in
  let a8 = wr(a7, 8, 46) in
  let a9 = wr(a8, 9, 48) in
  let a10 = wr(a9, 10, 46) in
  let a11 = wr(a10, 11, 48) in
  let a12 = wr(a11, 12, 46) in
  let a13 = wr(a12, 13, 49) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 97) in
  let a16 = wr(a15, 16, 108) in
  let a17 = wr(a16, 17, 108) in
  let a18 = wr(a17, 18, 111) in
  let a19 = wr(a18, 19, 119) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 49) in
  let a22 = wr(a21, 22, 48) in
  let a23 = wr(a22, 23, 46) in
  let a24 = wr(a23, 24, 48) in
  let a25 = wr(a24, 25, 46) in
  let a26 = wr(a25, 26, 48) in
  let a27 = wr(a26, 27, 46) in
  let a28 = wr(a27, 28, 50) in
  let a29 = wr(a28, 29, 10) in
  let a30 = wr(a29, 30, 100) in
  let a31 = wr(a30, 31, 101) in
  let a32 = wr(a31, 32, 110) in
  let a33 = wr(a32, 33, 121) in
  let a34 = wr(a33, 34, 32) in
  let a35 = wr(a34, 35, 49) in
  let a36 = wr(a35, 36, 57) in
  let a37 = wr(a36, 37, 56) in
  let a38 = wr(a37, 38, 46) in
  let a39 = wr(a38, 39, 53) in
  let a40 = wr(a39, 40, 49) in
  let a41 = wr(a40, 41, 46) in
  let a42 = wr(a41, 42, 49) in
  let a43 = wr(a42, 43, 48) in
  let a44 = wr(a43, 44, 48) in
  let a45 = wr(a44, 45, 46) in
  let a46 = wr(a45, 46, 49) in
  let a47 = wr(a46, 47, 10) in
  let a48 = wr(a47, 48, 100) in
  let a49 = wr(a48, 49, 101) in
  let a50 = wr(a49, 50, 110) in
  let a51 = wr(a50, 51, 121) in
  let a52 = wr(a51, 52, 32) in
  let a53 = wr(a52, 53, 50) in
  let a54 = wr(a53, 54, 48) in
  let a55 = wr(a54, 55, 51) in
  let a56 = wr(a55, 56, 46) in
  let a57 = wr(a56, 57, 48) in
  let a58 = wr(a57, 58, 46) in
  let a59 = wr(a58, 59, 49) in
  let a60 = wr(a59, 60, 49) in
  let a61 = wr(a60, 61, 51) in
  let a62 = wr(a61, 62, 46) in
  let a63 = wr(a62, 63, 53) in
  let a64 = wr(a63, 64, 10) in
  a64;

fn load_t19(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 112) in
  let a6 = wr(a5, 6, 101) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 10) in
  let a9 = wr(a8, 9, 103) in
  let a10 = wr(a9, 10, 114) in
  let a11 = wr(a10, 11, 111) in
  let a12 = wr(a11, 12, 117) in
  let a13 = wr(a12, 13, 112) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 112) in
  let a16 = wr(a15, 16, 101) in
  let a17 = wr(a16, 17, 110) in
  let a18 = wr(a17, 18, 10) in
  let a19 = wr(a18, 19, 112) in
  let a20 = wr(a19, 20, 105) in
  let a21 = wr(a20, 21, 100) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 47) in
  let a24 = wr(a23, 24, 114) in
  let a25 = wr(a24, 25, 117) in
  let a26 = wr(a25, 26, 110) in
  let a27 = wr(a26, 27, 47) in
  let a28 = wr(a27, 28, 112) in
  let a29 = wr(a28, 29, 101) in
  let a30 = wr(a29, 30, 110) in
  let a31 = wr(a30, 31, 46) in
  let a32 = wr(a31, 32, 112) in
  let a33 = wr(a32, 33, 105) in
  let a34 = wr(a33, 34, 100) in
  let a35 = wr(a34, 35, 10) in
  let a36 = wr(a35, 36, 108) in
  let a37 = wr(a36, 37, 111) in
  let a38 = wr(a37, 38, 103) in
  let a39 = wr(a38, 39, 32) in
  let a40 = wr(a39, 40, 47) in
  let a41 = wr(a40, 41, 118) in
  let a42 = wr(a41, 42, 97) in
  let a43 = wr(a42, 43, 114) in
  let a44 = wr(a43, 44, 47) in
  let a45 = wr(a44, 45, 108) in
  let a46 = wr(a45, 46, 111) in
  let a47 = wr(a46, 47, 103) in
  let a48 = wr(a47, 48, 47) in
  let a49 = wr(a48, 49, 112) in
  let a50 = wr(a49, 50, 101) in
  let a51 = wr(a50, 51, 110) in
  let a52 = wr(a51, 52, 46) in
  let a53 = wr(a52, 53, 108) in
  let a54 = wr(a53, 54, 111) in
  let a55 = wr(a54, 55, 103) in
  let a56 = wr(a55, 56, 10) in
  let a57 = wr(a56, 57, 99) in
  let a58 = wr(a57, 58, 111) in
  let a59 = wr(a58, 59, 110) in
  let a60 = wr(a59, 60, 116) in
  let a61 = wr(a60, 61, 114) in
  let a62 = wr(a61, 62, 111) in
  let a63 = wr(a62, 63, 108) in
  let a64 = wr(a63, 64, 32) in
  let a65 = wr(a64, 65, 47) in
  let a66 = wr(a65, 66, 114) in
  let a67 = wr(a66, 67, 117) in
  let a68 = wr(a67, 68, 110) in
  let a69 = wr(a68, 69, 47) in
  let a70 = wr(a69, 70, 112) in
  let a71 = wr(a70, 71, 101) in
  let a72 = wr(a71, 72, 110) in
  let a73 = wr(a72, 73, 46) in
  let a74 = wr(a73, 74, 99) in
  let a75 = wr(a74, 75, 116) in
  let a76 = wr(a75, 76, 108) in
  let a77 = wr(a76, 77, 10) in
  let a78 = wr(a77, 78, 114) in
  let a79 = wr(a78, 79, 111) in
  let a80 = wr(a79, 80, 117) in
  let a81 = wr(a80, 81, 110) in
  let a82 = wr(a81, 82, 100) in
  let a83 = wr(a82, 83, 114) in
  let a84 = wr(a83, 84, 111) in
  let a85 = wr(a84, 85, 98) in
  let a86 = wr(a85, 86, 105) in
  let a87 = wr(a86, 87, 110) in
  let a88 = wr(a87, 88, 10) in
  let a89 = wr(a88, 89, 116) in
  let a90 = wr(a89, 90, 105) in
  let a91 = wr(a90, 91, 109) in
  let a92 = wr(a91, 92, 101) in
  let a93 = wr(a92, 93, 111) in
  let a94 = wr(a93, 94, 117) in
  let a95 = wr(a94, 95, 116) in
  let a96 = wr(a95, 96, 32) in
  let a97 = wr(a96, 97, 53) in
  let a98 = wr(a97, 98, 10) in
  let a99 = wr(a98, 99, 100) in
  let a100 = wr(a99, 100, 101) in
  let a101 = wr(a100, 101, 98) in
  let a102 = wr(a101, 102, 117) in
  let a103 = wr(a102, 103, 103) in
  let a104 = wr(a103, 104, 32) in
  let a105 = wr(a104, 105, 49) in
  let a106 = wr(a105, 106, 10) in
  let a107 = wr(a106, 107, 97) in
  let a108 = wr(a107, 108, 99) in
  let a109 = wr(a108, 109, 108) in
  let a110 = wr(a109, 110, 32) in
  let a111 = wr(a110, 111, 49) in
  let a112 = wr(a111, 112, 32) in
  let a113 = wr(a112, 113, 112) in
  let a114 = wr(a113, 114, 101) in
  let a115 = wr(a114, 115, 114) in
  let a116 = wr(a115, 116, 109) in
  let a117 = wr(a116, 117, 105) in
  let a118 = wr(a117, 118, 116) in
  let a119 = wr(a118, 119, 32) in
  let a120 = wr(a119, 120, 49) in
  let a121 = wr(a120, 121, 48) in
  let a122 = wr(a121, 122, 46) in
  let a123 = wr(a122, 123, 48) in
  let a124 = wr(a123, 124, 46) in
  let a125 = wr(a124, 125, 48) in
  let a126 = wr(a125, 126, 46) in
  let a127 = wr(a126, 127, 48) in
  let a128 = wr(a127, 128, 32) in
  let a129 = wr(a128, 129, 50) in
  let a130 = wr(a129, 130, 53) in
  let a131 = wr(a130, 131, 53) in
  let a132 = wr(a131, 132, 46) in
  let a133 = wr(a132, 133, 48) in
  let a134 = wr(a133, 134, 46) in
  let a135 = wr(a134, 135, 48) in
  let a136 = wr(a135, 136, 46) in
  let a137 = wr(a136, 137, 48) in
  let a138 = wr(a137, 138, 10) in
  let a139 = wr(a138, 139, 99) in
  let a140 = wr(a139, 140, 108) in
  let a141 = wr(a140, 141, 105) in
  let a142 = wr(a141, 142, 101) in
  let a143 = wr(a142, 143, 110) in
  let a144 = wr(a143, 144, 116) in
  let a145 = wr(a144, 145, 95) in
  let a146 = wr(a145, 146, 97) in
  let a147 = wr(a146, 147, 99) in
  let a148 = wr(a147, 148, 108) in
  let a149 = wr(a148, 149, 32) in
  let a150 = wr(a149, 150, 49) in
  let a151 = wr(a150, 151, 10) in
  let a152 = wr(a151, 152, 99) in
  let a153 = wr(a152, 153, 111) in
  let a154 = wr(a153, 154, 110) in
  let a155 = wr(a154, 155, 116) in
  let a156 = wr(a155, 156, 114) in
  let a157 = wr(a156, 157, 111) in
  let a158 = wr(a157, 158, 108) in
  let a159 = wr(a158, 159, 95) in
  let a160 = wr(a159, 160, 97) in
  let a161 = wr(a160, 161, 99) in
  let a162 = wr(a161, 162, 108) in
  let a163 = wr(a162, 163, 32) in
  let a164 = wr(a163, 164, 49) in
  let a165 = wr(a164, 165, 10) in
  let a166 = wr(a165, 166, 97) in
  let a167 = wr(a166, 167, 108) in
  let a168 = wr(a167, 168, 108) in
  let a169 = wr(a168, 169, 111) in
  let a170 = wr(a169, 170, 119) in
  let a171 = wr(a170, 171, 32) in
  let a172 = wr(a171, 172, 49) in
  let a173 = wr(a172, 173, 48) in
  let a174 = wr(a173, 174, 46) in
  let a175 = wr(a174, 175, 48) in
  let a176 = wr(a175, 176, 46) in
  let a177 = wr(a176, 177, 48) in
  let a178 = wr(a177, 178, 46) in
  let a179 = wr(a178, 179, 49) in
  let a180 = wr(a179, 180, 10) in
  let a181 = wr(a180, 181, 100) in
  let a182 = wr(a181, 182, 101) in
  let a183 = wr(a182, 183, 110) in
  let a184 = wr(a183, 184, 121) in
  let a185 = wr(a184, 185, 32) in
  let a186 = wr(a185, 186, 49) in
  let a187 = wr(a186, 187, 57) in
  let a188 = wr(a187, 188, 50) in
  let a189 = wr(a188, 189, 46) in
  let a190 = wr(a189, 190, 48) in
  let a191 = wr(a190, 191, 46) in
  let a192 = wr(a191, 192, 50) in
  let a193 = wr(a192, 193, 46) in
  let a194 = wr(a193, 194, 57) in
  let a195 = wr(a194, 195, 10) in
  let a196 = wr(a195, 196, 115) in
  let a197 = wr(a196, 197, 101) in
  let a198 = wr(a197, 198, 114) in
  let a199 = wr(a198, 199, 118) in
  let a200 = wr(a199, 200, 101) in
  let a201 = wr(a200, 201, 114) in
  let a202 = wr(a201, 202, 32) in
  let a203 = wr(a202, 203, 48) in
  let a204 = wr(a203, 204, 32) in
  let a205 = wr(a204, 205, 97) in
  let a206 = wr(a205, 206, 100) in
  let a207 = wr(a206, 207, 100) in
  let a208 = wr(a207, 208, 114) in
  let a209 = wr(a208, 209, 101) in
  let a210 = wr(a209, 210, 115) in
  let a211 = wr(a210, 211, 115) in
  let a212 = wr(a211, 212, 32) in
  let a213 = wr(a212, 213, 49) in
  let a214 = wr(a213, 214, 48) in
  let a215 = wr(a214, 215, 46) in
  let a216 = wr(a215, 216, 48) in
  let a217 = wr(a216, 217, 46) in
  let a218 = wr(a217, 218, 48) in
  let a219 = wr(a218, 219, 46) in
  let a220 = wr(a219, 220, 49) in
  let a221 = wr(a220, 221, 48) in
  let a222 = wr(a221, 222, 32) in
  let a223 = wr(a222, 223, 112) in
  let a224 = wr(a223, 224, 111) in
  let a225 = wr(a224, 225, 114) in
  let a226 = wr(a225, 226, 116) in
  let a227 = wr(a226, 227, 32) in
  let a228 = wr(a227, 228, 56) in
  let a229 = wr(a228, 229, 48) in
  let a230 = wr(a229, 230, 10) in
  let a231 = wr(a230, 231, 115) in
  let a232 = wr(a231, 232, 101) in
  let a233 = wr(a232, 233, 114) in
  let a234 = wr(a233, 234, 118) in
  let a235 = wr(a234, 235, 101) in
  let a236 = wr(a235, 236, 114) in
  let a237 = wr(a236, 237, 32) in
  let a238 = wr(a237, 238, 49) in
  let a239 = wr(a238, 239, 32) in
  let a240 = wr(a239, 240, 97) in
  let a241 = wr(a240, 241, 100) in
  let a242 = wr(a241, 242, 100) in
  let a243 = wr(a242, 243, 114) in
  let a244 = wr(a243, 244, 101) in
  let a245 = wr(a244, 245, 115) in
  let a246 = wr(a245, 246, 115) in
  let a247 = wr(a246, 247, 32) in
  let a248 = wr(a247, 248, 49) in
  let a249 = wr(a248, 249, 48) in
  let a250 = wr(a249, 250, 46) in
  let a251 = wr(a250, 251, 48) in
  let a252 = wr(a251, 252, 46) in
  let a253 = wr(a252, 253, 48) in
  let a254 = wr(a253, 254, 46) in
  let a255 = wr(a254, 255, 49) in
  let a256 = wr(a255, 256, 49) in
  let a257 = wr(a256, 257, 32) in
  let a258 = wr(a257, 258, 112) in
  let a259 = wr(a258, 259, 111) in
  let a260 = wr(a259, 260, 114) in
  let a261 = wr(a260, 261, 116) in
  let a262 = wr(a261, 262, 32) in
  let a263 = wr(a262, 263, 56) in
  let a264 = wr(a263, 264, 48) in
  let a265 = wr(a264, 265, 10) in
  let a266 = wr(a265, 266, 119) in
  let a267 = wr(a266, 267, 101) in
  let a268 = wr(a267, 268, 105) in
  let a269 = wr(a268, 269, 103) in
  let a270 = wr(a269, 270, 104) in
  let a271 = wr(a270, 271, 116) in
  let a272 = wr(a271, 272, 32) in
  let a273 = wr(a272, 273, 49) in
  let a274 = wr(a273, 274, 48) in
  let a275 = wr(a274, 275, 10) in
  let a276 = wr(a275, 276, 119) in
  let a277 = wr(a276, 277, 101) in
  let a278 = wr(a277, 278, 105) in
  let a279 = wr(a278, 279, 103) in
  let a280 = wr(a279, 280, 104) in
  let a281 = wr(a280, 281, 116) in
  let a282 = wr(a281, 282, 32) in
  let a283 = wr(a282, 283, 50) in
  let a284 = wr(a283, 284, 48) in
  let a285 = wr(a284, 285, 10) in
  a285;

fn load_t20(s:ints) -> ints =
  let a0 = wr(s, 0, 35) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 112) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 110) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 111) in
  let a11 = wr(a10, 11, 110) in
  let a12 = wr(a11, 12, 102) in
  let a13 = wr(a12, 13, 105) in
  let a14 = wr(a13, 14, 103) in
  let a15 = wr(a14, 15, 10) in
  let a16 = wr(a15, 16, 117) in
  let a17 = wr(a16, 17, 115) in
  let a18 = wr(a17, 18, 101) in
  let a19 = wr(a18, 19, 114) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 110) in
  let a22 = wr(a21, 22, 111) in
  let a23 = wr(a22, 23, 98) in
  let a24 = wr(a23, 24, 111) in
  let a25 = wr(a24, 25, 100) in
  let a26 = wr(a25, 26, 121) in
  let a27 = wr(a26, 27, 10) in
  let a28 = wr(a27, 28, 35) in
  let a29 = wr(a28, 29, 32) in
  let a30 = wr(a29, 30, 108) in
  let a31 = wr(a30, 31, 111) in
  let a32 = wr(a31, 32, 103) in
  let a33 = wr(a32, 33, 103) in
  let a34 = wr(a33, 34, 105) in
  let a35 = wr(a34, 35, 110) in
  let a36 = wr(a35, 36, 103) in
  let a37 = wr(a36, 37, 10) in
  let a38 = wr(a37, 38, 108) in
  let a39 = wr(a38, 39, 111) in
  let a40 = wr(a39, 40, 103) in
  let a41 = wr(a40, 41, 32) in
  let a42 = wr(a41, 42, 47) in
  let a43 = wr(a42, 43, 116) in
  let a44 = wr(a43, 44, 109) in
  let a45 = wr(a44, 45, 112) in
  let a46 = wr(a45, 46, 47) in
  let a47 = wr(a46, 47, 112) in
  let a48 = wr(a47, 48, 101) in
  let a49 = wr(a48, 49, 110) in
  let a50 = wr(a49, 50, 46) in
  let a51 = wr(a50, 51, 108) in
  let a52 = wr(a51, 52, 111) in
  let a53 = wr(a52, 53, 103) in
  let a54 = wr(a53, 54, 10) in
  a54;

fn load_t21(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 121) in
  let a11 = wr(a10, 11, 13) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 103) in
  let a14 = wr(a13, 14, 114) in
  let a15 = wr(a14, 15, 111) in
  let a16 = wr(a15, 16, 117) in
  let a17 = wr(a16, 17, 112) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 110) in
  let a20 = wr(a19, 20, 111) in
  let a21 = wr(a20, 21, 103) in
  let a22 = wr(a21, 22, 114) in
  let a23 = wr(a22, 23, 111) in
  let a24 = wr(a23, 24, 117) in
  let a25 = wr(a24, 25, 112) in
  let a26 = wr(a25, 26, 13) in
  let a27 = wr(a26, 27, 10) in
  let a28 = wr(a27, 28, 116) in
  let a29 = wr(a28, 29, 105) in
  let a30 = wr(a29, 30, 109) in
  let a31 = wr(a30, 31, 101) in
  let a32 = wr(a31, 32, 111) in
  let a33 = wr(a32, 33, 117) in
  let a34 = wr(a33, 34, 116) in
  let a35 = wr(a34, 35, 32) in
  let a36 = wr(a35, 36, 53) in
  let a37 = wr(a36, 37, 13) in
  let a38 = wr(a37, 38, 10) in
  a38;

fn load_t22(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 49) in
  let a9 = wr(a8, 9, 48) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 35) in
  let a12 = wr(a11, 12, 32) in
  let a13 = wr(a12, 13, 115) in
  let a14 = wr(a13, 14, 101) in
  let a15 = wr(a14, 15, 99) in
  let a16 = wr(a15, 16, 111) in
  let a17 = wr(a16, 17, 110) in
  let a18 = wr(a17, 18, 100) in
  let a19 = wr(a18, 19, 115) in
  let a20 = wr(a19, 20, 10) in
  let a21 = wr(a20, 21, 100) in
  let a22 = wr(a21, 22, 101) in
  let a23 = wr(a22, 23, 98) in
  let a24 = wr(a23, 24, 117) in
  let a25 = wr(a24, 25, 103) in
  let a26 = wr(a25, 26, 32) in
  let a27 = wr(a26, 27, 50) in
  let a28 = wr(a27, 28, 32) in
  let a29 = wr(a28, 29, 35) in
  let a30 = wr(a29, 30, 32) in
  let a31 = wr(a30, 31, 118) in
  let a32 = wr(a31, 32, 101) in
  let a33 = wr(a32, 33, 114) in
  let a34 = wr(a33, 34, 98) in
  let a35 = wr(a34, 35, 111) in
  let a36 = wr(a35, 36, 115) in
  let a37 = wr(a36, 37, 101) in
  let a38 = wr(a37, 38, 10) in
  a38;

fn load_t23(s:ints) -> ints =
  let a0 = wr(s, 0, 10) in
  let a1 = wr(a0, 1, 10) in
  let a2 = wr(a1, 2, 114) in
  let a3 = wr(a2, 3, 111) in
  let a4 = wr(a3, 4, 117) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 100) in
  let a7 = wr(a6, 7, 114) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 98) in
  let a10 = wr(a9, 10, 105) in
  let a11 = wr(a10, 11, 110) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 116) in
  let a16 = wr(a15, 16, 105) in
  let a17 = wr(a16, 17, 109) in
  let a18 = wr(a17, 18, 101) in
  let a19 = wr(a18, 19, 111) in
  let a20 = wr(a19, 20, 117) in
  let a21 = wr(a20, 21, 116) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 51) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 10) in
  a25;

fn load_t24(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 121) in
  let a11 = wr(a10, 11, 10) in
  let a12 = wr(a11, 12, 116) in
  let a13 = wr(a12, 13, 105) in
  let a14 = wr(a13, 14, 109) in
  let a15 = wr(a14, 15, 101) in
  let a16 = wr(a15, 16, 111) in
  let a17 = wr(a16, 17, 117) in
  let a18 = wr(a17, 18, 116) in
  let a19 = wr(a18, 19, 32) in
  let a20 = wr(a19, 20, 53) in
  a20;

fn load_t25(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 53) in
  let a9 = wr(a8, 9, 10) in
  let a10 = wr(a9, 10, 114) in
  let a11 = wr(a10, 11, 111) in
  let a12 = wr(a11, 12, 117) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 100) in
  let a15 = wr(a14, 15, 114) in
  let a16 = wr(a15, 16, 111) in
  let a17 = wr(a16, 17, 98) in
  let a18 = wr(a17, 18, 105) in
  let a19 = wr(a18, 19, 110) in
  a19;

fn load_t26(s:ints) -> ints =
  let a0 = wr(s, 0, 32) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 117) in
  let a3 = wr(a2, 3, 115) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 98) in
  let a10 = wr(a9, 10, 111) in
  let a11 = wr(a10, 11, 100) in
  let a12 = wr(a11, 12, 121) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 32) in
  let a16 = wr(a15, 16, 115) in
  let a17 = wr(a16, 17, 101) in
  let a18 = wr(a17, 18, 114) in
  let a19 = wr(a18, 19, 118) in
  let a20 = wr(a19, 20, 101) in
  let a21 = wr(a20, 21, 114) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 48) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 97) in
  let a26 = wr(a25, 26, 100) in
  let a27 = wr(a26, 27, 100) in
  let a28 = wr(a27, 28, 114) in
  let a29 = wr(a28, 29, 101) in
  let a30 = wr(a29, 30, 115) in
  let a31 = wr(a30, 31, 115) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 49) in
  let a34 = wr(a33, 34, 50) in
  let a35 = wr(a34, 35, 55) in
  let a36 = wr(a35, 36, 46) in
  let a37 = wr(a36, 37, 48) in
  let a38 = wr(a37, 38, 46) in
  let a39 = wr(a38, 39, 48) in
  let a40 = wr(a39, 40, 46) in
  let a41 = wr(a40, 41, 49) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 112) in
  let a44 = wr(a43, 44, 111) in
  let a45 = wr(a44, 45, 114) in
  let a46 = wr(a45, 46, 116) in
  let a47 = wr(a46, 47, 32) in
  let a48 = wr(a47, 48, 56) in
  let a49 = wr(a48, 49, 48) in
  let a50 = wr(a49, 50, 10) in
  a50;

fn load_t27(s:ints) -> ints =
  s;

fn load_t28(s:ints) -> ints =
  let a0 = wr(s, 0, 32) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 32) in
  let a3 = wr(a2, 3, 10) in
  let a4 = wr(a3, 4, 10) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 10) in
  a7;

fn load_t29(s:ints) -> ints =
  let a0 = wr(s, 0, 35) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 110) in
  let a4 = wr(a3, 4, 108) in
  let a5 = wr(a4, 5, 121) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 99) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 109) in
  let a10 = wr(a9, 10, 109) in
  let a11 = wr(a10, 11, 101) in
  let a12 = wr(a11, 12, 110) in
  let a13 = wr(a12, 13, 116) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 35) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 115) in
  let a18 = wr(a17, 18, 101) in
  let a19 = wr(a18, 19, 99) in
  let a20 = wr(a19, 20, 111) in
  let a21 = wr(a20, 21, 110) in
  let a22 = wr(a21, 22, 100) in
  let a23 = wr(a22, 23, 10) in
  a23;

fn load_t30(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 0) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 111) in
  let a8 = wr(a7, 8, 98) in
  let a9 = wr(a8, 9, 111) in
  let a10 = wr(a9, 10, 100) in
  let a11 = wr(a10, 11, 121) in
  let a12 = wr(a11, 12, 10) in
  a12;

fn load_t31(s:ints) -> ints =
  let a0 = wr(s, 0, 100) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 117) in
  let a4 = wr(a3, 4, 103) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 7) in
  let a7 = wr(a6, 7, 49) in
  let a8 = wr(a7, 8, 10) in
  a8;

fn load_t32(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 53) in
  let a9 = wr(a8, 9, 127) in
  let a10 = wr(a9, 10, 10) in
  a10;

fn load_t33(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 121) in
  let a11 = wr(a10, 11, 13) in
  let a12 = wr(a11, 12, 103) in
  let a13 = wr(a12, 13, 114) in
  let a14 = wr(a13, 14, 111) in
  let a15 = wr(a14, 15, 117) in
  let a16 = wr(a15, 16, 112) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 110) in
  let a19 = wr(a18, 19, 111) in
  let a20 = wr(a19, 20, 103) in
  let a21 = wr(a20, 21, 114) in
  let a22 = wr(a21, 22, 111) in
  let a23 = wr(a22, 23, 117) in
  let a24 = wr(a23, 24, 112) in
  let a25 = wr(a24, 25, 10) in
  a25;

fn load_t34(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 27) in
  let a5 = wr(a4, 5, 91) in
  let a6 = wr(a5, 6, 51) in
  let a7 = wr(a6, 7, 49) in
  let a8 = wr(a7, 8, 109) in
  let a9 = wr(a8, 9, 10) in
  a9;

fn load_t35(s:ints) -> ints =
  let a0 = wr(s, 0, 117) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 9) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 121) in
  let a11 = wr(a10, 11, 10) in
  a11;

fn load_t36(s:ints) -> ints =
  let a0 = wr(s, 0, 102) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 98) in
  let a4 = wr(a3, 4, 97) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 49) in
  let a8 = wr(a7, 8, 50) in
  let a9 = wr(a8, 9, 51) in
  let a10 = wr(a9, 10, 10) in
  a10;

fn load_t37(s:ints) -> ints =
  let a0 = wr(s, 0, 85) in
  let a1 = wr(a0, 1, 115) in
  let a2 = wr(a1, 2, 101) in
  let a3 = wr(a2, 3, 114) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 121) in
  let a11 = wr(a10, 11, 10) in
  a11;

fn load_t38(s:ints) -> ints =
  let a0 = wr(s, 0, 61) in
  let a1 = wr(a0, 1, 98) in
  let a2 = wr(a1, 2, 97) in
  let a3 = wr(a2, 3, 100) in
  let a4 = wr(a3, 4, 10) in
  a4;

fn load_t39(s:ints) -> ints =
  let a0 = wr(s, 0, 123) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 115) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 118) in
  let a6 = wr(a5, 6, 101) in
  let a7 = wr(a6, 7, 114) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 125) in
  let a10 = wr(a9, 10, 10) in
  a10;

fn load_t40(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 108) in
  let a2 = wr(a1, 2, 105) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 110) in
  let a5 = wr(a4, 5, 116) in
  let a6 = wr(a5, 6, 95) in
  let a7 = wr(a6, 7, 97) in
  let a8 = wr(a7, 8, 99) in
  let a9 = wr(a8, 9, 108) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 49) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 99) in
  let a14 = wr(a13, 14, 108) in
  let a15 = wr(a14, 15, 105) in
  let a16 = wr(a15, 16, 101) in
  let a17 = wr(a16, 17, 110) in
  let a18 = wr(a17, 18, 116) in
  let a19 = wr(a18, 19, 95) in
  let a20 = wr(a19, 20, 97) in
  let a21 = wr(a20, 21, 99) in
  let a22 = wr(a21, 22, 108) in
  let a23 = wr(a22, 23, 32) in
  let a24 = wr(a23, 24, 50) in
  let a25 = wr(a24, 25, 10) in
  a25;

fn load_t41(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 110) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 47) in
  let a9 = wr(a8, 9, 97) in
  let a10 = wr(a9, 10, 10) in
  let a11 = wr(a10, 11, 99) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 116) in
  let a15 = wr(a14, 15, 114) in
  let a16 = wr(a15, 16, 111) in
  let a17 = wr(a16, 17, 108) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 47) in
  let a20 = wr(a19, 20, 98) in
  let a21 = wr(a20, 21, 10) in
  a21;

fn load_t42(s:ints) -> ints =
  let a0 = wr(s, 0, 99) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 110) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 95) in
  let a8 = wr(a7, 8, 97) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 108) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 49) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 99) in
  let a15 = wr(a14, 15, 111) in
  let a16 = wr(a15, 16, 110) in
  let a17 = wr(a16, 17, 116) in
  let a18 = wr(a17, 18, 114) in
  let a19 = wr(a18, 19, 111) in
  let a20 = wr(a19, 20, 108) in
  let a21 = wr(a20, 21, 95) in
  let a22 = wr(a21, 22, 97) in
  let a23 = wr(a22, 23, 99) in
  let a24 = wr(a23, 24, 108) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 50) in
  let a27 = wr(a26, 27, 10) in
  a27;

fn load_t43(s:ints) -> ints =
  let a0 = wr(s, 0, 100) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 117) in
  let a4 = wr(a3, 4, 103) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 49) in
  let a7 = wr(a6, 7, 10) in
  let a8 = wr(a7, 8, 100) in
  let a9 = wr(a8, 9, 101) in
  let a10 = wr(a9, 10, 98) in
  let a11 = wr(a10, 11, 117) in
  let a12 = wr(a11, 12, 103) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 50) in
  let a15 = wr(a14, 15, 10) in
  a15;

fn load_t44(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 47) in
  let a5 = wr(a4, 5, 97) in
  let a6 = wr(a5, 6, 10) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 111) in
  let a9 = wr(a8, 9, 103) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 47) in
  let a12 = wr(a11, 12, 98) in
  let a13 = wr(a12, 13, 10) in
  a13;

fn load_t45(s:ints) -> ints =
  let a0 = wr(s, 0, 112) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 100) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 47) in
  let a5 = wr(a4, 5, 97) in
  let a6 = wr(a5, 6, 10) in
  let a7 = wr(a6, 7, 112) in
  let a8 = wr(a7, 8, 105) in
  let a9 = wr(a8, 9, 100) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 47) in
  let a12 = wr(a11, 12, 98) in
  let a13 = wr(a12, 13, 10) in
  a13;

fn load_t46(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 117) in
  let a3 = wr(a2, 3, 110) in
  let a4 = wr(a3, 4, 100) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 98) in
  let a8 = wr(a7, 8, 105) in
  let a9 = wr(a8, 9, 110) in
  let a10 = wr(a9, 10, 10) in
  let a11 = wr(a10, 11, 114) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 117) in
  let a14 = wr(a13, 14, 110) in
  let a15 = wr(a14, 15, 100) in
  let a16 = wr(a15, 16, 114) in
  let a17 = wr(a16, 17, 111) in
  let a18 = wr(a17, 18, 98) in
  let a19 = wr(a18, 19, 105) in
  let a20 = wr(a19, 20, 110) in
  let a21 = wr(a20, 21, 10) in
  a21;

fn load_t47(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 53) in
  let a9 = wr(a8, 9, 10) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 109) in
  let a13 = wr(a12, 13, 101) in
  let a14 = wr(a13, 14, 111) in
  let a15 = wr(a14, 15, 117) in
  let a16 = wr(a15, 16, 116) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 49) in
  let a19 = wr(a18, 19, 48) in
  let a20 = wr(a19, 20, 10) in
  a20;

fn run_g0(s:ints) -> ints =
  let t0_a = load_t0(s) in
  let t0_b = validate(t0_a, 13) in
  let t0_c = rec_test(t0_b, 0, 0) in
  let t1_a = load_t1(t0_c) in
  let t1_b = validate(t1_a, 25) in
  let t1_c = rec_test(t1_b, 1, 0) in
  let t2_a = load_t2(t1_c) in
  let t2_b = validate(t2_a, 14) in
  let t2_c = rec_test(t2_b, 2, 0) in
  let t3_a = load_t3(t2_c) in
  let t3_b = validate(t3_a, 8) in
  let t3_c = rec_test(t3_b, 3, 0) in
  let t4_a = load_t4(t3_c) in
  let t4_b = validate(t4_a, 21) in
  let t4_c = rec_test(t4_b, 4, 0) in
  let t5_a = load_t5(t4_c) in
  let t5_b = validate(t5_a, 21) in
  let t5_c = rec_test(t5_b, 5, 0) in
  let t6_a = load_t6(t5_c) in
  let t6_b = validate(t6_a, 11) in
  let t6_c = rec_test(t6_b, 6, 0) in
  let t7_a = load_t7(t6_c) in
  let t7_b = validate(t7_a, 10) in
  let t7_c = rec_test(t7_b, 7, 0) in
  let t8_a = load_t8(t7_c) in
  let t8_b = validate(t8_a, 12) in
  let t8_c = rec_test(t8_b, 8, 0) in
  let t9_a = load_t9(t8_c) in
  let t9_b = validate(t9_a, 14) in
  let t9_c = rec_test(t9_b, 9, 0) in
  let t10_a = load_t10(t9_c) in
  let t10_b = validate(t10_a, 135) in
  let t10_c = rec_test(t10_b, 10, 0) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 32) in
  let t11_c = rec_test(t11_b, 11, 0) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 16) in
  let t12_c = rec_test(t12_b, 12, 0) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 15) in
  let t13_c = rec_test(t13_b, 13, 0) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 36) in
  let t14_c = rec_test(t14_b, 14, 0) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 11) in
  let t15_c = rec_test(t15_b, 15, 0) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 108) in
  let t16_c = rec_test(t16_b, 16, 0) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 98) in
  let t17_c = rec_test(t17_b, 17, 0) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 65) in
  let t18_c = rec_test(t18_b, 18, 0) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 286) in
  let t19_c = rec_test(t19_b, 19, 0) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 55) in
  let t20_c = rec_test(t20_b, 20, 0) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 39) in
  let t21_c = rec_test(t21_b, 21, 0) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 39) in
  let t22_c = rec_test(t22_b, 22, 0) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 26) in
  let t23_c = rec_test(t23_b, 23, 0) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 21) in
  let t24_c = rec_test(t24_b, 24, 0) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 20) in
  let t25_c = rec_test(t25_b, 25, 0) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 51) in
  let t26_c = rec_test(t26_b, 26, 0) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 0) in
  let t27_c = rec_test(t27_b, 27, 1) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 8) in
  let t28_c = rec_test(t28_b, 28, 1) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 24) in
  let t29_c = rec_test(t29_b, 29, 1) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 13) in
  let t30_c = rec_test(t30_b, 30, 2) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 9) in
  let t31_c = rec_test(t31_b, 31, 2) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 11) in
  let t32_c = rec_test(t32_b, 32, 2) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 26) in
  let t33_c = rec_test(t33_b, 33, 2) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 10) in
  let t34_c = rec_test(t34_b, 34, 2) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 12) in
  let t35_c = rec_test(t35_b, 35, 2) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 11) in
  let t36_c = rec_test(t36_b, 36, 3) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 12) in
  let t37_c = rec_test(t37_b, 37, 3) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 5) in
  let t38_c = rec_test(t38_b, 38, 3) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 11) in
  let t39_c = rec_test(t39_b, 39, 3) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 26) in
  let t40_c = rec_test(t40_b, 40, 6) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 22) in
  let t41_c = rec_test(t41_b, 41, 6) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 28) in
  let t42_c = rec_test(t42_b, 42, 6) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 16) in
  let t43_c = rec_test(t43_b, 43, 6) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 14) in
  let t44_c = rec_test(t44_b, 44, 6) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 14) in
  let t45_c = rec_test(t45_b, 45, 6) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 22) in
  let t46_c = rec_test(t46_b, 46, 6) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 21) in
  let t47_c = rec_test(t47_b, 47, 6) in
  t47_c;

fn sum_step(s:ints, i:int, ln:int) -> ints =
  let cur = rd(s, 7923) in
  let v = rd(s, 8000 + i) in
  wr(s, 7923, cur + v);

fn sum_pass(s:ints) -> ints =
  let s0 = wr(s, 7923, 0) in
  iterate(sum_step, 48, s0, 48);

fn run_tests(s:ints) -> ints =
  let g0 = run_g0(s) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let g4 = sum_pass(g3) in
  let total = 48 in
  let passed = rd(g4, 7923) in
  let failed = total - passed in
  let ok_all = failed == 0 ? 1 : 0 in
  let r0 = wr(g4, 7936, 1346719298) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 65521) in
  let r6 = wr(r5, 7942, 15) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
