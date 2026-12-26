// Pure-GS static zero-libc ELF64 validator for Tyk API Gateway tyk.conf JSON configs.
// Allowlisted top-level keys (12): listen_port, secret, node_secret, template_path, storage,
//   app_path, policies, enable_analytics, health_check, http_server_options, log_level, cors_options.
// Enforces balanced {} / [], quote-aware value scan, duplicate top-level key rejection, control-byte/tab rejection.
// Pure unconditional-write per-byte state machine (zero wr() inside ternaries).
// 48 deterministic self-tests T00..T47, MOD=65521.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 10 || c == 13) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn key_lookup(h:int, l:int) -> int =
  (l == 11 && h == 40677) ? 1 :
  (l == 6 && h == 9497) ? 2 :
  (l == 11 && h == 41025) ? 3 :
  (l == 13 && h == 608) ? 4 :
  (l == 7 && h == 50011) ? 5 :
  (l == 8 && h == 6856) ? 6 :
  (l == 8 && h == 26056) ? 7 :
  (l == 16 && h == 63591) ? 8 :
  (l == 12 && h == 15190) ? 9 :
  (l == 19 && h == 5862) ? 10 :
  (l == 9 && h == 18087) ? 11 :
  (l == 12 && h == 55123) ? 12 :
  0;

fn step_byte(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let d0 = rd(s, 7902) in
  let h0 = rd(s, 7903) in
  let l0 = rd(s, 7904) in
  let inq0 = rd(s, 7905) in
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
  let c11_0 = rd(s, 7921) in
  let c12_0 = rd(s, 7922) in
  let act = (err0 == 0) ? 1 : 0 in
  let bad_c = (act == 1 && is_bad_ctrl(c) == 1) ? 1 : 0 in
  let run = (act == 1 && bad_c == 0) ? 1 : 0 in
  let ws = is_ws(c) in
  let is_lb = (c == 123) ? 1 : 0 in
  let is_rb = (c == 125) ? 1 : 0 in
  let is_lbr = (c == 91) ? 1 : 0 in
  let is_rbr = (c == 93) ? 1 : 0 in
  let is_dq = (c == 34) ? 1 : 0 in
  let is_col = (c == 58) ? 1 : 0 in
  let is_com = (c == 44) ? 1 : 0 in
  let p0 = (run == 1 && ph == 0) ? 1 : 0 in
  let p1 = (run == 1 && ph == 1) ? 1 : 0 in
  let p2 = (run == 1 && ph == 2) ? 1 : 0 in
  let p3 = (run == 1 && ph == 3) ? 1 : 0 in
  let p4 = (run == 1 && ph == 4) ? 1 : 0 in
  let p5 = (run == 1 && ph == 5) ? 1 : 0 in
  let p2_end = (p2 == 1 && is_dq == 1) ? 1 : 0 in
  let kid = (p2_end == 1) ? key_lookup(h0, l0) : 0 in
  let prev_cnt = (kid == 1) ? c1_0 :
    (kid == 2) ? c2_0 :
    (kid == 3) ? c3_0 :
    (kid == 4) ? c4_0 :
    (kid == 5) ? c5_0 :
    (kid == 6) ? c6_0 :
    (kid == 7) ? c7_0 :
    (kid == 8) ? c8_0 :
    (kid == 9) ? c9_0 :
    (kid == 10) ? c10_0 :
    (kid == 11) ? c11_0 :
    (kid == 12) ? c12_0 : 0 in
  let p4_out = (p4 == 1 && inq0 == 0) ? 1 : 0 in
  let e0 = (bad_c == 1) ? 2 :
    (p0 == 1 && ws == 0 && is_lb == 0) ? 4 :
    (p1 == 1 && ws == 0 && is_dq == 0 && (is_rb == 0 || saw0 == 0)) ? 4 :
    (p2_end == 1 && kid == 0) ? 3 :
    (p2_end == 1 && kid > 0 && prev_cnt >= 1) ? 5 :
    (p3 == 1 && ws == 0 && is_col == 0) ? 4 :
    (p4_out == 1 && is_rbr == 1 && d0 == 0) ? 4 :
    (p5 == 1 && ws == 0) ? 4 : 0 in
  let err1 = (err0 == 0) ? e0 : err0 in
  let ok_step = (run == 1 && e0 == 0) ? 1 : 0 in
  let ok_key = (ok_step == 1 && p2_end == 1 && kid > 0) ? 1 : 0 in
  let ph1 = (ok_step == 0) ? ph :
    (p0 == 1 && is_lb == 1) ? 1 :
    (p1 == 1 && is_dq == 1) ? 2 :
    (p1 == 1 && is_rb == 1 && saw0 == 1) ? 5 :
    (ok_key == 1) ? 3 :
    (p3 == 1 && is_col == 1) ? 4 :
    (p4_out == 1 && is_rb == 1 && d0 == 0) ? 5 :
    (p4_out == 1 && is_com == 1 && d0 == 0) ? 1 : ph in
  let inq1 = (ok_step == 0) ? inq0 :
    (p3 == 1 && is_col == 1) ? 0 :
    (p4 == 1 && is_dq == 1) ? (1 - inq0) : inq0 in
  let d1 = (ok_step == 0) ? d0 :
    (p3 == 1 && is_col == 1) ? 0 :
    (p4_out == 1 && (is_lb == 1 || is_lbr == 1)) ? (d0 + 1) :
    (p4_out == 1 && (is_rb == 1 || is_rbr == 1) && d0 > 0) ? (d0 - 1) : d0 in
  let h1 = (ok_step == 0) ? h0 :
    (p1 == 1 && is_dq == 1) ? 0 :
    (p2 == 1 && is_dq == 0 && l0 == 0) ? (c % 65521) :
    (p2 == 1 && is_dq == 0 && l0 > 0) ? (((h0 * 31) + c) % 65521) :
    (ok_key == 1) ? 0 : h0 in
  let l1 = (ok_step == 0) ? l0 :
    (p1 == 1 && is_dq == 1) ? 0 :
    (p2 == 1 && is_dq == 0) ? (l0 + 1) :
    (ok_key == 1) ? 0 : l0 in
  let saw1 = (ok_key == 1) ? 1 : saw0 in
  let c1_1 = c1_0 + ((ok_key == 1 && kid == 1) ? 1 : 0) in
  let c2_1 = c2_0 + ((ok_key == 1 && kid == 2) ? 1 : 0) in
  let c3_1 = c3_0 + ((ok_key == 1 && kid == 3) ? 1 : 0) in
  let c4_1 = c4_0 + ((ok_key == 1 && kid == 4) ? 1 : 0) in
  let c5_1 = c5_0 + ((ok_key == 1 && kid == 5) ? 1 : 0) in
  let c6_1 = c6_0 + ((ok_key == 1 && kid == 6) ? 1 : 0) in
  let c7_1 = c7_0 + ((ok_key == 1 && kid == 7) ? 1 : 0) in
  let c8_1 = c8_0 + ((ok_key == 1 && kid == 8) ? 1 : 0) in
  let c9_1 = c9_0 + ((ok_key == 1 && kid == 9) ? 1 : 0) in
  let c10_1 = c10_0 + ((ok_key == 1 && kid == 10) ? 1 : 0) in
  let c11_1 = c11_0 + ((ok_key == 1 && kid == 11) ? 1 : 0) in
  let c12_1 = c12_0 + ((ok_key == 1 && kid == 12) ? 1 : 0) in
  let w0 = wr(s, 7900, ph1) in
  let w1 = wr(w0, 7901, err1) in
  let w2 = wr(w1, 7902, d1) in
  let w3 = wr(w2, 7903, h1) in
  let w4 = wr(w3, 7904, l1) in
  let w5 = wr(w4, 7905, inq1) in
  let w6 = wr(w5, 7906, saw1) in
  let w7 = wr(w6, 7911, c1_1) in
  let w8 = wr(w7, 7912, c2_1) in
  let w9 = wr(w8, 7913, c3_1) in
  let w10 = wr(w9, 7914, c4_1) in
  let w11 = wr(w10, 7915, c5_1) in
  let w12 = wr(w11, 7916, c6_1) in
  let w13 = wr(w12, 7917, c7_1) in
  let w14 = wr(w13, 7918, c8_1) in
  let w15 = wr(w14, 7919, c9_1) in
  let w16 = wr(w15, 7920, c10_1) in
  let w17 = wr(w16, 7921, c11_1) in
  wr(w17, 7922, c12_1);

fn reset_state(s:ints) -> ints =
  let w0 = wr(s, 7900, 0) in
  let w1 = wr(w0, 7901, 0) in
  let w2 = wr(w1, 7902, 0) in
  let w3 = wr(w2, 7903, 0) in
  let w4 = wr(w3, 7904, 0) in
  let w5 = wr(w4, 7905, 0) in
  let w6 = wr(w5, 7906, 0) in
  let w7 = wr(w6, 7911, 0) in
  let w8 = wr(w7, 7912, 0) in
  let w9 = wr(w8, 7913, 0) in
  let w10 = wr(w9, 7914, 0) in
  let w11 = wr(w10, 7915, 0) in
  let w12 = wr(w11, 7916, 0) in
  let w13 = wr(w12, 7917, 0) in
  let w14 = wr(w13, 7918, 0) in
  let w15 = wr(w14, 7919, 0) in
  let w16 = wr(w15, 7920, 0) in
  let w17 = wr(w16, 7921, 0) in
  wr(w17, 7922, 0);

fn validate(s:ints, ln:int) -> ints =
  let s0 = reset_state(s) in
  let s1 = iterate(step_byte, ln, s0, ln) in
  let ph = rd(s1, 7900) in
  let err0 = rd(s1, 7901) in
  let saw0 = rd(s1, 7906) in
  let rc = (err0 != 0) ? err0 :
    (ph == 0) ? 1 :
    (ph != 5) ? 4 :
    (saw0 == 0) ? 4 : 0 in
  wr(s1, 7907, rc);

fn rec_test(s:ints, tid:int, exp:int) -> ints =
  let got = rd(s, 7907) in
  let ok = (got == exp) ? 1 : 0 in
  wr(s, 8000 + tid, ok);

fn load_t00(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 56) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 56) in
  let b19 = wr(b18, 19, 48) in
  wr(b19, 20, 125);

fn load_t01(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 98) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 34) in
  wr(b15, 16, 125);

fn load_t02(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 110) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 100) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 115) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 114) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 120) in
  let b18 = wr(b17, 18, 121) in
  let b19 = wr(b18, 19, 122) in
  let b20 = wr(b19, 20, 34) in
  wr(b20, 21, 125);

fn load_t03(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 116) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 109) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 116) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 95) in
  let b11 = wr(b10, 11, 112) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 116) in
  let b14 = wr(b13, 14, 104) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 58) in
  let b17 = wr(b16, 17, 32) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 47) in
  let b20 = wr(b19, 20, 111) in
  let b21 = wr(b20, 21, 112) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 47) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 121) in
  let b26 = wr(b25, 26, 107) in
  let b27 = wr(b26, 27, 34) in
  wr(b27, 28, 125);

fn load_t04(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 103) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 121) in
  let b16 = wr(b15, 16, 112) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 58) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 100) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 115) in
  let b27 = wr(b26, 27, 34) in
  let b28 = wr(b27, 28, 125) in
  wr(b28, 29, 125);

fn load_t05(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 97) in
  let b3 = wr(b2, 3, 112) in
  let b4 = wr(b3, 4, 112) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 112) in
  let b7 = wr(b6, 7, 97) in
  let b8 = wr(b7, 8, 116) in
  let b9 = wr(b8, 9, 104) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 58) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 47) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 112) in
  let b17 = wr(b16, 17, 112) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 47) in
  let b20 = wr(b19, 20, 34) in
  wr(b20, 21, 125);

fn load_t06(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 112) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 58) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 123) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 108) in
  let b18 = wr(b17, 18, 105) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 121) in
  let b21 = wr(b20, 21, 95) in
  let b22 = wr(b21, 22, 115) in
  let b23 = wr(b22, 23, 111) in
  let b24 = wr(b23, 24, 117) in
  let b25 = wr(b24, 25, 114) in
  let b26 = wr(b25, 26, 99) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 34) in
  let b29 = wr(b28, 29, 58) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 102) in
  let b33 = wr(b32, 33, 105) in
  let b34 = wr(b33, 34, 108) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 125) in
  wr(b37, 38, 125);

fn load_t07(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 98) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 97) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 97) in
  let b12 = wr(b11, 12, 108) in
  let b13 = wr(b12, 13, 121) in
  let b14 = wr(b13, 14, 116) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 58) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 114) in
  let b23 = wr(b22, 23, 117) in
  let b24 = wr(b23, 24, 101) in
  wr(b24, 25, 125);

fn load_t08(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 97) in
  let b5 = wr(b4, 5, 108) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 104) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 99) in
  let b10 = wr(b9, 10, 104) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 99) in
  let b13 = wr(b12, 13, 107) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 58) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 101) in
  let b20 = wr(b19, 20, 110) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 98) in
  let b23 = wr(b22, 23, 108) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 95) in
  let b26 = wr(b25, 26, 104) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 108) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 104) in
  let b32 = wr(b31, 32, 95) in
  let b33 = wr(b32, 33, 99) in
  let b34 = wr(b33, 34, 104) in
  let b35 = wr(b34, 35, 101) in
  let b36 = wr(b35, 36, 99) in
  let b37 = wr(b36, 37, 107) in
  let b38 = wr(b37, 38, 115) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 58) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 116) in
  let b43 = wr(b42, 43, 114) in
  let b44 = wr(b43, 44, 117) in
  let b45 = wr(b44, 45, 101) in
  let b46 = wr(b45, 46, 125) in
  wr(b46, 47, 125);

fn load_t09(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 115) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 118) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 58) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 110) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 98) in
  let b30 = wr(b29, 30, 108) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 95) in
  let b33 = wr(b32, 33, 119) in
  let b34 = wr(b33, 34, 101) in
  let b35 = wr(b34, 35, 98) in
  let b36 = wr(b35, 36, 115) in
  let b37 = wr(b36, 37, 111) in
  let b38 = wr(b37, 38, 99) in
  let b39 = wr(b38, 39, 107) in
  let b40 = wr(b39, 40, 101) in
  let b41 = wr(b40, 41, 116) in
  let b42 = wr(b41, 42, 115) in
  let b43 = wr(b42, 43, 34) in
  let b44 = wr(b43, 44, 58) in
  let b45 = wr(b44, 45, 32) in
  let b46 = wr(b45, 46, 116) in
  let b47 = wr(b46, 47, 114) in
  let b48 = wr(b47, 48, 117) in
  let b49 = wr(b48, 49, 101) in
  let b50 = wr(b49, 50, 125) in
  wr(b50, 51, 125);

fn load_t10(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 103) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 118) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 102) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 34) in
  wr(b19, 20, 125);

fn load_t11(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 58) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 108) in
  let b21 = wr(b20, 21, 108) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 119) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 100) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 111) in
  let b28 = wr(b27, 28, 114) in
  let b29 = wr(b28, 29, 105) in
  let b30 = wr(b29, 30, 103) in
  let b31 = wr(b30, 31, 105) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 58) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 91) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 42) in
  let b40 = wr(b39, 40, 34) in
  let b41 = wr(b40, 41, 93) in
  let b42 = wr(b41, 42, 125) in
  wr(b42, 43, 125);

fn load_t12(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 56) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 56) in
  let b19 = wr(b18, 19, 48) in
  let b20 = wr(b19, 20, 44) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 99) in
  let b26 = wr(b25, 26, 114) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 58) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 49) in
  let b35 = wr(b34, 35, 34) in
  wr(b35, 36, 125);

fn load_t13(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 10) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 34) in
  let b5 = wr(b4, 5, 108) in
  let b6 = wr(b5, 6, 105) in
  let b7 = wr(b6, 7, 115) in
  let b8 = wr(b7, 8, 116) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 110) in
  let b11 = wr(b10, 11, 95) in
  let b12 = wr(b11, 12, 112) in
  let b13 = wr(b12, 13, 111) in
  let b14 = wr(b13, 14, 114) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 58) in
  let b18 = wr(b17, 18, 32) in
  let b19 = wr(b18, 19, 52) in
  let b20 = wr(b19, 20, 52) in
  let b21 = wr(b20, 21, 51) in
  let b22 = wr(b21, 22, 44) in
  let b23 = wr(b22, 23, 10) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 108) in
  let b28 = wr(b27, 28, 111) in
  let b29 = wr(b28, 29, 103) in
  let b30 = wr(b29, 30, 95) in
  let b31 = wr(b30, 31, 108) in
  let b32 = wr(b31, 32, 101) in
  let b33 = wr(b32, 33, 118) in
  let b34 = wr(b33, 34, 101) in
  let b35 = wr(b34, 35, 108) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 58) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 100) in
  let b41 = wr(b40, 41, 101) in
  let b42 = wr(b41, 42, 98) in
  let b43 = wr(b42, 43, 117) in
  let b44 = wr(b43, 44, 103) in
  let b45 = wr(b44, 45, 34) in
  let b46 = wr(b45, 46, 10) in
  let b47 = wr(b46, 47, 125) in
  wr(b47, 48, 10);

fn load_t14(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 13) in
  let b2 = wr(b1, 2, 10) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 115) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 99) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 101) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 34) in
  let b16 = wr(b15, 16, 107) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 44) in
  let b19 = wr(b18, 19, 13) in
  let b20 = wr(b19, 20, 10) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 32) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 97) in
  let b25 = wr(b24, 25, 112) in
  let b26 = wr(b25, 26, 112) in
  let b27 = wr(b26, 27, 95) in
  let b28 = wr(b27, 28, 112) in
  let b29 = wr(b28, 29, 97) in
  let b30 = wr(b29, 30, 116) in
  let b31 = wr(b30, 31, 104) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 58) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 34) in
  let b36 = wr(b35, 36, 47) in
  let b37 = wr(b36, 37, 97) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 13) in
  let b40 = wr(b39, 40, 10) in
  let b41 = wr(b40, 41, 125) in
  let b42 = wr(b41, 42, 13) in
  wr(b42, 43, 10);

fn load_t15(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 32) in
  let b3 = wr(b2, 3, 123) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 34) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 97) in
  let b9 = wr(b8, 9, 98) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 95) in
  let b13 = wr(b12, 13, 97) in
  let b14 = wr(b13, 14, 110) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 121) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 105) in
  let b20 = wr(b19, 20, 99) in
  let b21 = wr(b20, 21, 115) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 58) in
  let b24 = wr(b23, 24, 32) in
  let b25 = wr(b24, 25, 102) in
  let b26 = wr(b25, 26, 97) in
  let b27 = wr(b26, 27, 108) in
  let b28 = wr(b27, 28, 115) in
  let b29 = wr(b28, 29, 101) in
  let b30 = wr(b29, 30, 32) in
  let b31 = wr(b30, 31, 125) in
  let b32 = wr(b31, 32, 32) in
  let b33 = wr(b32, 33, 32) in
  wr(b33, 34, 32);

fn load_t16(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 103) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 104) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 115) in
  let b17 = wr(b16, 17, 116) in
  let b18 = wr(b17, 18, 115) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 58) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 123) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 49) in
  let b25 = wr(b24, 25, 50) in
  let b26 = wr(b25, 26, 55) in
  let b27 = wr(b26, 27, 46) in
  let b28 = wr(b27, 28, 48) in
  let b29 = wr(b28, 29, 46) in
  let b30 = wr(b29, 30, 48) in
  let b31 = wr(b30, 31, 46) in
  let b32 = wr(b31, 32, 49) in
  let b33 = wr(b32, 33, 34) in
  let b34 = wr(b33, 34, 58) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 54) in
  let b38 = wr(b37, 38, 51) in
  let b39 = wr(b38, 39, 55) in
  let b40 = wr(b39, 40, 57) in
  let b41 = wr(b40, 41, 34) in
  let b42 = wr(b41, 42, 125) in
  let b43 = wr(b42, 43, 125) in
  wr(b43, 44, 125);

fn load_t17(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 58) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 108) in
  let b21 = wr(b20, 21, 108) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 119) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 100) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 109) in
  let b28 = wr(b27, 28, 101) in
  let b29 = wr(b28, 29, 116) in
  let b30 = wr(b29, 30, 104) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 100) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 58) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 91) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 71) in
  let b40 = wr(b39, 40, 69) in
  let b41 = wr(b40, 41, 84) in
  let b42 = wr(b41, 42, 34) in
  let b43 = wr(b42, 43, 44) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 34) in
  let b46 = wr(b45, 46, 80) in
  let b47 = wr(b46, 47, 79) in
  let b48 = wr(b47, 48, 83) in
  let b49 = wr(b48, 49, 84) in
  let b50 = wr(b49, 50, 34) in
  let b51 = wr(b50, 51, 93) in
  let b52 = wr(b51, 52, 125) in
  wr(b52, 53, 125);

fn load_t18(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 104) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 116) in
  let b5 = wr(b4, 5, 112) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 115) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 114) in
  let b10 = wr(b9, 10, 118) in
  let b11 = wr(b10, 11, 101) in
  let b12 = wr(b11, 12, 114) in
  let b13 = wr(b12, 13, 95) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 112) in
  let b16 = wr(b15, 16, 116) in
  let b17 = wr(b16, 17, 105) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 110) in
  let b20 = wr(b19, 20, 115) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 58) in
  let b23 = wr(b22, 23, 32) in
  let b24 = wr(b23, 24, 123) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 115) in
  let b27 = wr(b26, 27, 115) in
  let b28 = wr(b27, 28, 108) in
  let b29 = wr(b28, 29, 95) in
  let b30 = wr(b29, 30, 99) in
  let b31 = wr(b30, 31, 101) in
  let b32 = wr(b31, 32, 114) in
  let b33 = wr(b32, 33, 116) in
  let b34 = wr(b33, 34, 105) in
  let b35 = wr(b34, 35, 102) in
  let b36 = wr(b35, 36, 105) in
  let b37 = wr(b36, 37, 99) in
  let b38 = wr(b37, 38, 97) in
  let b39 = wr(b38, 39, 116) in
  let b40 = wr(b39, 40, 101) in
  let b41 = wr(b40, 41, 115) in
  let b42 = wr(b41, 42, 34) in
  let b43 = wr(b42, 43, 58) in
  let b44 = wr(b43, 44, 32) in
  let b45 = wr(b44, 45, 91) in
  let b46 = wr(b45, 46, 93) in
  let b47 = wr(b46, 47, 125) in
  wr(b47, 48, 125);

fn load_t19(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 112) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 108) in
  let b5 = wr(b4, 5, 105) in
  let b6 = wr(b5, 6, 99) in
  let b7 = wr(b6, 7, 105) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 115) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 58) in
  let b12 = wr(b11, 12, 32) in
  let b13 = wr(b12, 13, 123) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 97) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 108) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 119) in
  let b20 = wr(b19, 20, 95) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 120) in
  let b23 = wr(b22, 23, 112) in
  let b24 = wr(b23, 24, 108) in
  let b25 = wr(b24, 25, 105) in
  let b26 = wr(b25, 26, 99) in
  let b27 = wr(b26, 27, 105) in
  let b28 = wr(b27, 28, 116) in
  let b29 = wr(b28, 29, 95) in
  let b30 = wr(b29, 30, 112) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 108) in
  let b33 = wr(b32, 33, 105) in
  let b34 = wr(b33, 34, 99) in
  let b35 = wr(b34, 35, 121) in
  let b36 = wr(b35, 36, 95) in
  let b37 = wr(b36, 37, 105) in
  let b38 = wr(b37, 38, 100) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 58) in
  let b41 = wr(b40, 41, 32) in
  let b42 = wr(b41, 42, 116) in
  let b43 = wr(b42, 43, 114) in
  let b44 = wr(b43, 44, 117) in
  let b45 = wr(b44, 45, 101) in
  let b46 = wr(b45, 46, 125) in
  let b47 = wr(b46, 47, 44) in
  let b48 = wr(b47, 48, 32) in
  let b49 = wr(b48, 49, 34) in
  let b50 = wr(b49, 50, 115) in
  let b51 = wr(b50, 51, 101) in
  let b52 = wr(b51, 52, 99) in
  let b53 = wr(b52, 53, 114) in
  let b54 = wr(b53, 54, 101) in
  let b55 = wr(b54, 55, 116) in
  let b56 = wr(b55, 56, 34) in
  let b57 = wr(b56, 57, 58) in
  let b58 = wr(b57, 58, 32) in
  let b59 = wr(b58, 59, 34) in
  let b60 = wr(b59, 60, 120) in
  let b61 = wr(b60, 61, 34) in
  wr(b61, 62, 125);

fn load_t20(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 56) in
  let b16 = wr(b15, 16, 48) in
  let b17 = wr(b16, 17, 56) in
  let b18 = wr(b17, 18, 48) in
  let b19 = wr(b18, 19, 44) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 110) in
  let b22 = wr(b21, 22, 111) in
  let b23 = wr(b22, 23, 100) in
  let b24 = wr(b23, 24, 101) in
  let b25 = wr(b24, 25, 95) in
  let b26 = wr(b25, 26, 115) in
  let b27 = wr(b26, 27, 101) in
  let b28 = wr(b27, 28, 99) in
  let b29 = wr(b28, 29, 114) in
  let b30 = wr(b29, 30, 101) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 58) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 110) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 44) in
  let b38 = wr(b37, 38, 34) in
  let b39 = wr(b38, 39, 108) in
  let b40 = wr(b39, 40, 111) in
  let b41 = wr(b40, 41, 103) in
  let b42 = wr(b41, 42, 95) in
  let b43 = wr(b42, 43, 108) in
  let b44 = wr(b43, 44, 101) in
  let b45 = wr(b44, 45, 118) in
  let b46 = wr(b45, 46, 101) in
  let b47 = wr(b46, 47, 108) in
  let b48 = wr(b47, 48, 34) in
  let b49 = wr(b48, 49, 58) in
  let b50 = wr(b49, 50, 34) in
  let b51 = wr(b50, 51, 119) in
  let b52 = wr(b51, 52, 97) in
  let b53 = wr(b52, 53, 114) in
  let b54 = wr(b53, 54, 110) in
  let b55 = wr(b54, 55, 34) in
  wr(b55, 56, 125);

fn load_t21(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 103) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 104) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 108) in
  let b21 = wr(b20, 21, 116) in
  let b22 = wr(b21, 22, 104) in
  let b23 = wr(b22, 23, 95) in
  let b24 = wr(b23, 24, 99) in
  let b25 = wr(b24, 25, 104) in
  let b26 = wr(b25, 26, 101) in
  let b27 = wr(b26, 27, 99) in
  let b28 = wr(b27, 28, 107) in
  let b29 = wr(b28, 29, 34) in
  let b30 = wr(b29, 30, 58) in
  let b31 = wr(b30, 31, 32) in
  let b32 = wr(b31, 32, 123) in
  let b33 = wr(b32, 33, 125) in
  wr(b33, 34, 125);

fn load_t22(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 44) in
  let b16 = wr(b15, 16, 99) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 100) in
  let b19 = wr(b18, 19, 125) in
  let b20 = wr(b19, 20, 101) in
  let b21 = wr(b20, 21, 34) in
  wr(b21, 22, 125);

fn load_t23(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 58) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 34) in
  let b19 = wr(b18, 19, 109) in
  let b20 = wr(b19, 20, 97) in
  let b21 = wr(b20, 21, 120) in
  let b22 = wr(b21, 22, 95) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 103) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 58) in
  let b28 = wr(b27, 28, 32) in
  let b29 = wr(b28, 29, 51) in
  let b30 = wr(b29, 30, 54) in
  let b31 = wr(b30, 31, 48) in
  let b32 = wr(b31, 32, 48) in
  let b33 = wr(b32, 33, 125) in
  let b34 = wr(b33, 34, 44) in
  let b35 = wr(b34, 35, 32) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 101) in
  let b38 = wr(b37, 38, 110) in
  let b39 = wr(b38, 39, 97) in
  let b40 = wr(b39, 40, 98) in
  let b41 = wr(b40, 41, 108) in
  let b42 = wr(b41, 42, 101) in
  let b43 = wr(b42, 43, 95) in
  let b44 = wr(b43, 44, 97) in
  let b45 = wr(b44, 45, 110) in
  let b46 = wr(b45, 46, 97) in
  let b47 = wr(b46, 47, 108) in
  let b48 = wr(b47, 48, 121) in
  let b49 = wr(b48, 49, 116) in
  let b50 = wr(b49, 50, 105) in
  let b51 = wr(b50, 51, 99) in
  let b52 = wr(b51, 52, 115) in
  let b53 = wr(b52, 53, 34) in
  let b54 = wr(b53, 54, 58) in
  let b55 = wr(b54, 55, 32) in
  let b56 = wr(b55, 56, 116) in
  let b57 = wr(b56, 57, 114) in
  let b58 = wr(b57, 58, 117) in
  let b59 = wr(b58, 59, 101) in
  let b60 = wr(b59, 60, 125) in
  wr(b60, 61, 10);

fn load_t24(s:ints) -> ints =
  s;

fn load_t25(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  wr(b1, 2, 32);

fn load_t26(s:ints) -> ints =
  let b0 = wr(s, 0, 10) in
  let b1 = wr(b0, 1, 13) in
  wr(b1, 2, 10);

fn load_t27(s:ints) -> ints =
  let b0 = wr(s, 0, 32) in
  let b1 = wr(b0, 1, 32) in
  let b2 = wr(b1, 2, 10) in
  let b3 = wr(b2, 3, 32) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 13) in
  wr(b5, 6, 10);

fn load_t28(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 0) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 34) in
  wr(b15, 16, 125);

fn load_t29(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 1) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 34) in
  wr(b15, 16, 125);

fn load_t30(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 9) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  wr(b13, 14, 125);

fn load_t31(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 127) in
  let b14 = wr(b13, 14, 98) in
  let b15 = wr(b14, 15, 34) in
  wr(b15, 16, 125);

fn load_t32(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 117) in
  let b3 = wr(b2, 3, 110) in
  let b4 = wr(b3, 4, 107) in
  let b5 = wr(b4, 5, 110) in
  let b6 = wr(b5, 6, 111) in
  let b7 = wr(b6, 7, 119) in
  let b8 = wr(b7, 8, 110) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 49) in
  wr(b12, 13, 125);

fn load_t33(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 76) in
  let b3 = wr(b2, 3, 73) in
  let b4 = wr(b3, 4, 83) in
  let b5 = wr(b4, 5, 84) in
  let b6 = wr(b5, 6, 69) in
  let b7 = wr(b6, 7, 78) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 80) in
  let b10 = wr(b9, 10, 79) in
  let b11 = wr(b10, 11, 82) in
  let b12 = wr(b11, 12, 84) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 56) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 56) in
  let b19 = wr(b18, 19, 48) in
  wr(b19, 20, 125);

fn load_t34(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 80) in
  let b9 = wr(b8, 9, 111) in
  let b10 = wr(b9, 10, 114) in
  let b11 = wr(b10, 11, 116) in
  let b12 = wr(b11, 12, 34) in
  let b13 = wr(b12, 13, 58) in
  let b14 = wr(b13, 14, 32) in
  let b15 = wr(b14, 15, 56) in
  let b16 = wr(b15, 16, 48) in
  let b17 = wr(b16, 17, 56) in
  let b18 = wr(b17, 18, 48) in
  wr(b18, 19, 125);

fn load_t35(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 107) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 44) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 34) in
  let b18 = wr(b17, 18, 98) in
  let b19 = wr(b18, 19, 97) in
  let b20 = wr(b19, 20, 100) in
  let b21 = wr(b20, 21, 95) in
  let b22 = wr(b21, 22, 107) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 121) in
  let b25 = wr(b24, 25, 34) in
  let b26 = wr(b25, 26, 58) in
  let b27 = wr(b26, 27, 32) in
  let b28 = wr(b27, 28, 50) in
  wr(b28, 29, 125);

fn load_t36(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 34) in
  let b3 = wr(b2, 3, 58) in
  let b4 = wr(b3, 4, 32) in
  let b5 = wr(b4, 5, 49) in
  wr(b5, 6, 125);

fn load_t37(s:ints) -> ints =
  let b0 = wr(s, 0, 91) in
  wr(b0, 1, 93);

fn load_t38(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  wr(b0, 1, 125);

fn load_t39(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 117) in
  let b13 = wr(b12, 13, 110) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 108) in
  let b16 = wr(b15, 16, 111) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 100) in
  wr(b19, 20, 34);

fn load_t40(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 32) in
  let b10 = wr(b9, 10, 34) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 45) in
  let b14 = wr(b13, 14, 99) in
  let b15 = wr(b14, 15, 111) in
  let b16 = wr(b15, 16, 108) in
  let b17 = wr(b16, 17, 111) in
  let b18 = wr(b17, 18, 110) in
  let b19 = wr(b18, 19, 34) in
  wr(b19, 20, 125);

fn load_t41(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 115) in
  let b2 = wr(b1, 2, 101) in
  let b3 = wr(b2, 3, 99) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 101) in
  let b6 = wr(b5, 6, 116) in
  let b7 = wr(b6, 7, 58) in
  let b8 = wr(b7, 8, 32) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 117) in
  let b11 = wr(b10, 11, 110) in
  let b12 = wr(b11, 12, 113) in
  let b13 = wr(b12, 13, 117) in
  let b14 = wr(b13, 14, 111) in
  let b15 = wr(b14, 15, 116) in
  let b16 = wr(b15, 16, 101) in
  let b17 = wr(b16, 17, 100) in
  let b18 = wr(b17, 18, 34) in
  wr(b18, 19, 125);

fn load_t42(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 111) in
  let b13 = wr(b12, 13, 107) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 125) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 101) in
  let b18 = wr(b17, 18, 120) in
  let b19 = wr(b18, 19, 116) in
  let b20 = wr(b19, 20, 114) in
  wr(b20, 21, 97);

fn load_t43(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 101) in
  let b4 = wr(b3, 4, 99) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 116) in
  let b8 = wr(b7, 8, 34) in
  let b9 = wr(b8, 9, 58) in
  let b10 = wr(b9, 10, 32) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 97) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 101) in
  let b19 = wr(b18, 19, 99) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 101) in
  let b22 = wr(b21, 22, 116) in
  let b23 = wr(b22, 23, 34) in
  let b24 = wr(b23, 24, 58) in
  let b25 = wr(b24, 25, 32) in
  let b26 = wr(b25, 26, 34) in
  let b27 = wr(b26, 27, 98) in
  let b28 = wr(b27, 28, 34) in
  wr(b28, 29, 125);

fn load_t44(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 105) in
  let b4 = wr(b3, 4, 115) in
  let b5 = wr(b4, 5, 116) in
  let b6 = wr(b5, 6, 101) in
  let b7 = wr(b6, 7, 110) in
  let b8 = wr(b7, 8, 95) in
  let b9 = wr(b8, 9, 112) in
  let b10 = wr(b9, 10, 111) in
  let b11 = wr(b10, 11, 114) in
  let b12 = wr(b11, 12, 116) in
  let b13 = wr(b12, 13, 34) in
  let b14 = wr(b13, 14, 58) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 56) in
  let b17 = wr(b16, 17, 48) in
  let b18 = wr(b17, 18, 44) in
  let b19 = wr(b18, 19, 32) in
  let b20 = wr(b19, 20, 34) in
  let b21 = wr(b20, 21, 108) in
  let b22 = wr(b21, 22, 105) in
  let b23 = wr(b22, 23, 115) in
  let b24 = wr(b23, 24, 116) in
  let b25 = wr(b24, 25, 101) in
  let b26 = wr(b25, 26, 110) in
  let b27 = wr(b26, 27, 95) in
  let b28 = wr(b27, 28, 112) in
  let b29 = wr(b28, 29, 111) in
  let b30 = wr(b29, 30, 114) in
  let b31 = wr(b30, 31, 116) in
  let b32 = wr(b31, 32, 34) in
  let b33 = wr(b32, 33, 58) in
  let b34 = wr(b33, 34, 32) in
  let b35 = wr(b34, 35, 52) in
  let b36 = wr(b35, 36, 52) in
  let b37 = wr(b36, 37, 51) in
  wr(b37, 38, 125);

fn load_t45(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 108) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 103) in
  let b5 = wr(b4, 5, 95) in
  let b6 = wr(b5, 6, 108) in
  let b7 = wr(b6, 7, 101) in
  let b8 = wr(b7, 8, 118) in
  let b9 = wr(b8, 9, 101) in
  let b10 = wr(b9, 10, 108) in
  let b11 = wr(b10, 11, 34) in
  let b12 = wr(b11, 12, 58) in
  let b13 = wr(b12, 13, 32) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 105) in
  let b16 = wr(b15, 16, 110) in
  let b17 = wr(b16, 17, 102) in
  let b18 = wr(b17, 18, 111) in
  let b19 = wr(b18, 19, 34) in
  let b20 = wr(b19, 20, 44) in
  let b21 = wr(b20, 21, 32) in
  let b22 = wr(b21, 22, 34) in
  let b23 = wr(b22, 23, 97) in
  let b24 = wr(b23, 24, 112) in
  let b25 = wr(b24, 25, 112) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 112) in
  let b28 = wr(b27, 28, 97) in
  let b29 = wr(b28, 29, 116) in
  let b30 = wr(b29, 30, 104) in
  let b31 = wr(b30, 31, 34) in
  let b32 = wr(b31, 32, 58) in
  let b33 = wr(b32, 33, 32) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 47) in
  let b36 = wr(b35, 36, 34) in
  let b37 = wr(b36, 37, 44) in
  let b38 = wr(b37, 38, 32) in
  let b39 = wr(b38, 39, 34) in
  let b40 = wr(b39, 40, 108) in
  let b41 = wr(b40, 41, 111) in
  let b42 = wr(b41, 42, 103) in
  let b43 = wr(b42, 43, 95) in
  let b44 = wr(b43, 44, 108) in
  let b45 = wr(b44, 45, 101) in
  let b46 = wr(b45, 46, 118) in
  let b47 = wr(b46, 47, 101) in
  let b48 = wr(b47, 48, 108) in
  let b49 = wr(b48, 49, 34) in
  let b50 = wr(b49, 50, 58) in
  let b51 = wr(b50, 51, 32) in
  let b52 = wr(b51, 52, 34) in
  let b53 = wr(b52, 53, 100) in
  let b54 = wr(b53, 54, 101) in
  let b55 = wr(b54, 55, 98) in
  let b56 = wr(b55, 56, 117) in
  let b57 = wr(b56, 57, 103) in
  let b58 = wr(b57, 58, 34) in
  wr(b58, 59, 125);

fn load_t46(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 115) in
  let b3 = wr(b2, 3, 116) in
  let b4 = wr(b3, 4, 111) in
  let b5 = wr(b4, 5, 114) in
  let b6 = wr(b5, 6, 97) in
  let b7 = wr(b6, 7, 103) in
  let b8 = wr(b7, 8, 101) in
  let b9 = wr(b8, 9, 34) in
  let b10 = wr(b9, 10, 58) in
  let b11 = wr(b10, 11, 32) in
  let b12 = wr(b11, 12, 123) in
  let b13 = wr(b12, 13, 125) in
  let b14 = wr(b13, 14, 44) in
  let b15 = wr(b14, 15, 32) in
  let b16 = wr(b15, 16, 34) in
  let b17 = wr(b16, 17, 115) in
  let b18 = wr(b17, 18, 116) in
  let b19 = wr(b18, 19, 111) in
  let b20 = wr(b19, 20, 114) in
  let b21 = wr(b20, 21, 97) in
  let b22 = wr(b21, 22, 103) in
  let b23 = wr(b22, 23, 101) in
  let b24 = wr(b23, 24, 34) in
  let b25 = wr(b24, 25, 58) in
  let b26 = wr(b25, 26, 32) in
  let b27 = wr(b26, 27, 123) in
  let b28 = wr(b27, 28, 125) in
  wr(b28, 29, 125);

fn load_t47(s:ints) -> ints =
  let b0 = wr(s, 0, 123) in
  let b1 = wr(b0, 1, 34) in
  let b2 = wr(b1, 2, 99) in
  let b3 = wr(b2, 3, 111) in
  let b4 = wr(b3, 4, 114) in
  let b5 = wr(b4, 5, 115) in
  let b6 = wr(b5, 6, 95) in
  let b7 = wr(b6, 7, 111) in
  let b8 = wr(b7, 8, 112) in
  let b9 = wr(b8, 9, 116) in
  let b10 = wr(b9, 10, 105) in
  let b11 = wr(b10, 11, 111) in
  let b12 = wr(b11, 12, 110) in
  let b13 = wr(b12, 13, 115) in
  let b14 = wr(b13, 14, 34) in
  let b15 = wr(b14, 15, 58) in
  let b16 = wr(b15, 16, 32) in
  let b17 = wr(b16, 17, 123) in
  let b18 = wr(b17, 18, 125) in
  let b19 = wr(b18, 19, 44) in
  let b20 = wr(b19, 20, 32) in
  let b21 = wr(b20, 21, 34) in
  let b22 = wr(b21, 22, 99) in
  let b23 = wr(b22, 23, 111) in
  let b24 = wr(b23, 24, 114) in
  let b25 = wr(b24, 25, 115) in
  let b26 = wr(b25, 26, 95) in
  let b27 = wr(b26, 27, 111) in
  let b28 = wr(b27, 28, 112) in
  let b29 = wr(b28, 29, 116) in
  let b30 = wr(b29, 30, 105) in
  let b31 = wr(b30, 31, 111) in
  let b32 = wr(b31, 32, 110) in
  let b33 = wr(b32, 33, 115) in
  let b34 = wr(b33, 34, 34) in
  let b35 = wr(b34, 35, 58) in
  let b36 = wr(b35, 36, 32) in
  let b37 = wr(b36, 37, 123) in
  let b38 = wr(b37, 38, 125) in
  wr(b38, 39, 125);

fn run_g0(s:ints) -> ints =
  let t00_a = load_t00(s) in
  let t00_b = validate(t00_a, 21) in
  let t00_c = rec_test(t00_b, 0, 0) in
  let t01_a = load_t01(t00_c) in
  let t01_b = validate(t01_a, 17) in
  let t01_c = rec_test(t01_b, 1, 0) in
  let t02_a = load_t02(t01_c) in
  let t02_b = validate(t02_a, 22) in
  let t02_c = rec_test(t02_b, 2, 0) in
  let t03_a = load_t03(t02_c) in
  let t03_b = validate(t03_a, 29) in
  let t03_c = rec_test(t03_b, 3, 0) in
  let t04_a = load_t04(t03_c) in
  let t04_b = validate(t04_a, 30) in
  let t04_c = rec_test(t04_b, 4, 0) in
  let t05_a = load_t05(t04_c) in
  let t05_b = validate(t05_a, 22) in
  let t05_c = rec_test(t05_b, 5, 0) in
  let t06_a = load_t06(t05_c) in
  let t06_b = validate(t06_a, 39) in
  let t06_c = rec_test(t06_b, 6, 0) in
  let t07_a = load_t07(t06_c) in
  let t07_b = validate(t07_a, 26) in
  let t07_c = rec_test(t07_b, 7, 0) in
  let t08_a = load_t08(t07_c) in
  let t08_b = validate(t08_a, 48) in
  let t08_c = rec_test(t08_b, 8, 0) in
  let t09_a = load_t09(t08_c) in
  let t09_b = validate(t09_a, 52) in
  let t09_c = rec_test(t09_b, 9, 0) in
  let t10_a = load_t10(t09_c) in
  let t10_b = validate(t10_a, 21) in
  let t10_c = rec_test(t10_b, 10, 0) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 44) in
  let t11_c = rec_test(t11_b, 11, 0) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 37) in
  let t12_c = rec_test(t12_b, 12, 0) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 49) in
  let t13_c = rec_test(t13_b, 13, 0) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 44) in
  let t14_c = rec_test(t14_b, 14, 0) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 35) in
  let t15_c = rec_test(t15_b, 15, 0) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 45) in
  let t16_c = rec_test(t16_b, 16, 0) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 54) in
  let t17_c = rec_test(t17_b, 17, 0) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 49) in
  let t18_c = rec_test(t18_b, 18, 0) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 63) in
  let t19_c = rec_test(t19_b, 19, 0) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 57) in
  let t20_c = rec_test(t20_b, 20, 0) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 35) in
  let t21_c = rec_test(t21_b, 21, 0) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 23) in
  let t22_c = rec_test(t22_b, 22, 0) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 62) in
  let t23_c = rec_test(t23_b, 23, 0) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 0) in
  let t24_c = rec_test(t24_b, 24, 1) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 3) in
  let t25_c = rec_test(t25_b, 25, 1) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 3) in
  let t26_c = rec_test(t26_b, 26, 1) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 7) in
  let t27_c = rec_test(t27_b, 27, 1) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 17) in
  let t28_c = rec_test(t28_b, 28, 2) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 17) in
  let t29_c = rec_test(t29_b, 29, 2) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 15) in
  let t30_c = rec_test(t30_b, 30, 2) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 17) in
  let t31_c = rec_test(t31_b, 31, 2) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 14) in
  let t32_c = rec_test(t32_b, 32, 3) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 21) in
  let t33_c = rec_test(t33_b, 33, 3) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 20) in
  let t34_c = rec_test(t34_b, 34, 3) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 30) in
  let t35_c = rec_test(t35_b, 35, 3) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 7) in
  let t36_c = rec_test(t36_b, 36, 3) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 2) in
  let t37_c = rec_test(t37_b, 37, 4) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 2) in
  let t38_c = rec_test(t38_b, 38, 4) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 21) in
  let t39_c = rec_test(t39_b, 39, 4) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 21) in
  let t40_c = rec_test(t40_b, 40, 4) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 20) in
  let t41_c = rec_test(t41_b, 41, 4) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 22) in
  let t42_c = rec_test(t42_b, 42, 4) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 30) in
  let t43_c = rec_test(t43_b, 43, 5) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 39) in
  let t44_c = rec_test(t44_b, 44, 5) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 60) in
  let t45_c = rec_test(t45_b, 45, 5) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 30) in
  let t46_c = rec_test(t46_b, 46, 5) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 40) in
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
  let r0 = wr(g4, 7936, 1415138122) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 65521) in
  let r6 = wr(r5, 7942, 12) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
