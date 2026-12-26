// Pure-GS static zero-libc ELF64 validator for Google Kubernetes Engine Ingress / CRD YAML configs.
// Allowlisted top-level keys (12): apiVersion, kind, metadata, spec, rules, tls,
//   ingressClassName, host, defaultBackend, managedCertificates, frontendConfig, status.
// Enforces # comments, LF/CRLF, duplicate top-level key rejection via staged pending slot,
//   tab/control-byte/bare-CR rejection. Zero wr() inside ternaries.
// 48 deterministic self-tests T00..T47, MOD=65521.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_kc(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 45) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn key_lookup(h:int, l:int) -> int =
  (l == 10 && h == 26579) ? 1 :
  (l == 4 && h == 16002) ? 2 :
  (l == 8 && h == 25009) ? 3 :
  (l == 4 && h == 64214) ? 4 :
  (l == 5 && h == 43594) ? 5 :
  (l == 3 && h == 49418) ? 6 :
  (l == 16 && h == 61752) ? 7 :
  (l == 4 && h == 63608) ? 8 :
  (l == 14 && h == 23674) ? 9 :
  (l == 19 && h == 33084) ? 10 :
  (l == 14 && h == 63782) ? 11 :
  (l == 6 && h == 45737) ? 12 :
  0;

fn step_byte(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let h0 = rd(s, 7903) in
  let l0 = rd(s, 7904) in
  let pend0 = rd(s, 7905) in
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
  let is_sp = (c == 32) ? 1 : 0 in
  let is_lf = (c == 10) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let is_hash = (c == 35) ? 1 : 0 in
  let is_col = (c == 58) ? 1 : 0 in
  let kc = is_kc(c) in
  let p0 = (run == 1 && ph == 0) ? 1 : 0 in
  let p1 = (run == 1 && ph == 1) ? 1 : 0 in
  let p234 = (run == 1 && (ph == 2 || ph == 3 || ph == 4)) ? 1 : 0 in
  let p5 = (run == 1 && ph == 5) ? 1 : 0 in
  let hit_col = (p1 == 1 && kc == 0 && is_col == 1) ? 1 : 0 in
  let kid = (hit_col == 1) ? key_lookup(h0, l0) : 0 in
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
    (kid == 12) ? c12_0 :
    0 in
  let e0 = (bad_c == 1) ? 2 :
    (p0 == 1 && is_lf == 0 && is_cr == 0 && is_hash == 0 && is_sp == 0 && kc == 0) ? 4 :
    (p1 == 1 && kc == 0 && is_col == 0) ? 4 :
    (hit_col == 1 && kid == 0) ? 3 :
    (hit_col == 1 && kid > 0 && prev_cnt >= 1) ? 5 :
    (p5 == 1 && is_lf == 0) ? 2 : 0 in
  let err1 = (err0 == 0) ? e0 : err0 in
  let ok_step = (run == 1 && e0 == 0) ? 1 : 0 in
  let ok_key = (ok_step == 1 && hit_col == 1 && kid > 0) ? 1 : 0 in
  let pend1 = (ok_key == 1) ? kid : (ok_step == 1 && is_lf == 1) ? 0 : pend0 in
  let ph1 = (ok_step == 0) ? ph :
    (p0 == 1 && is_cr == 1) ? 5 :
    (p0 == 1 && is_hash == 1) ? 4 :
    (p0 == 1 && is_sp == 1) ? 2 :
    (p0 == 1 && kc == 1) ? 1 :
    (ok_key == 1) ? 3 :
    (p234 == 1 && is_lf == 1) ? 0 :
    (p234 == 1 && is_cr == 1) ? 5 :
    (p5 == 1 && is_lf == 1) ? 0 : ph in
  let h1 = (ok_step == 0) ? h0 :
    (p0 == 1 && kc == 1) ? (c % 65521) :
    (p1 == 1 && kc == 1) ? (((h0 * 31) + c) % 65521) :
    (ok_key == 1) ? 0 : h0 in
  let l1 = (ok_step == 0) ? l0 :
    (p0 == 1 && kc == 1) ? 1 :
    (p1 == 1 && kc == 1) ? (l0 + 1) :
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
  let w2 = wr(w1, 7903, h1) in
  let w3 = wr(w2, 7904, l1) in
  let w4 = wr(w3, 7905, pend1) in
  let w5 = wr(w4, 7906, saw1) in
  let w6 = wr(w5, 7911, c1_1) in
  let w7 = wr(w6, 7912, c2_1) in
  let w8 = wr(w7, 7913, c3_1) in
  let w9 = wr(w8, 7914, c4_1) in
  let w10 = wr(w9, 7915, c5_1) in
  let w11 = wr(w10, 7916, c6_1) in
  let w12 = wr(w11, 7917, c7_1) in
  let w13 = wr(w12, 7918, c8_1) in
  let w14 = wr(w13, 7919, c9_1) in
  let w15 = wr(w14, 7920, c10_1) in
  let w16 = wr(w15, 7921, c11_1) in
  wr(w16, 7922, c12_1);

fn reset_state(s:ints) -> ints =
  let w0 = wr(s, 7900, 0) in
  let w1 = wr(w0, 7901, 0) in
  let w2 = wr(w1, 7903, 0) in
  let w3 = wr(w2, 7904, 0) in
  let w4 = wr(w3, 7905, 0) in
  let w5 = wr(w4, 7906, 0) in
  let w6 = wr(w5, 7911, 0) in
  let w7 = wr(w6, 7912, 0) in
  let w8 = wr(w7, 7913, 0) in
  let w9 = wr(w8, 7914, 0) in
  let w10 = wr(w9, 7915, 0) in
  let w11 = wr(w10, 7916, 0) in
  let w12 = wr(w11, 7917, 0) in
  let w13 = wr(w12, 7918, 0) in
  let w14 = wr(w13, 7919, 0) in
  let w15 = wr(w14, 7920, 0) in
  let w16 = wr(w15, 7921, 0) in
  wr(w16, 7922, 0);

fn validate(s:ints, ln:int) -> ints =
  let s0 = reset_state(s) in
  let s1 = iterate(step_byte, ln, s0, ln) in
  let ph = rd(s1, 7900) in
  let err = rd(s1, 7901) in
  let saw = rd(s1, 7906) in
  let ferr = (err != 0) ? err : (ph == 5) ? 2 : (ph == 1) ? 4 : (saw == 0) ? 1 : 0 in
  let ok = (ferr == 0) ? 1 : 0 in
  wr(s1, 7924, ok);

fn rec_test(s:ints, tid:int, exp:int) -> ints =
  let ok = rd(s, 7924) in
  let pass = (ok == exp) ? 1 : 0 in
  wr(s, 8000 + tid, pass);

fn load_t00(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 110), 13, 101), 14, 116), 15, 119), 16, 111), 17, 114), 18, 107), 19, 105), 20, 110), 21, 103), 22, 46), 23, 107), 24, 56), 25, 115), 26, 46), 27, 105), 28, 111), 29, 47), 30, 118), 31, 49), 32, 10);

fn load_t01(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 73), 7, 110), 8, 103), 9, 114), 10, 101), 11, 115), 12, 115), 13, 10);

fn load_t02(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 10), 10, 32), 11, 32), 12, 110), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 103), 19, 107), 20, 101), 21, 45), 22, 119), 23, 101), 24, 98), 25, 10);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 10), 6, 32), 7, 32), 8, 114), 9, 117), 10, 108), 11, 101), 12, 115), 13, 58), 14, 32), 15, 91), 16, 93), 17, 10);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 10), 7, 32), 8, 32), 9, 45), 10, 32), 11, 104), 12, 111), 13, 115), 14, 116), 15, 58), 16, 32), 17, 97), 18, 112), 19, 112), 20, 46), 21, 101), 22, 120), 23, 97), 24, 109), 25, 112), 26, 108), 27, 101), 28, 46), 29, 99), 30, 111), 31, 109), 32, 10);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 58), 4, 10), 5, 32), 6, 32), 7, 45), 8, 32), 9, 115), 10, 101), 11, 99), 12, 114), 13, 101), 14, 116), 15, 78), 16, 97), 17, 109), 18, 101), 19, 58), 20, 32), 21, 103), 22, 107), 23, 101), 24, 45), 25, 116), 26, 108), 27, 115), 28, 10);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 103), 19, 99), 20, 101), 21, 10);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 58), 5, 32), 6, 97), 7, 112), 8, 112), 9, 46), 10, 101), 11, 120), 12, 97), 13, 109), 14, 112), 15, 108), 16, 101), 17, 46), 18, 99), 19, 111), 20, 109), 21, 10);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 102), 3, 97), 4, 117), 5, 108), 6, 116), 7, 66), 8, 97), 9, 99), 10, 107), 11, 101), 12, 110), 13, 100), 14, 58), 15, 10), 16, 32), 17, 32), 18, 115), 19, 101), 20, 114), 21, 118), 22, 105), 23, 99), 24, 101), 25, 58), 26, 10), 27, 32), 28, 32), 29, 32), 30, 32), 31, 110), 32, 97), 33, 109), 34, 101), 35, 58), 36, 32), 37, 119), 38, 101), 39, 98), 40, 10);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 97), 2, 110), 3, 97), 4, 103), 5, 101), 6, 100), 7, 67), 8, 101), 9, 114), 10, 116), 11, 105), 12, 102), 13, 105), 14, 99), 15, 97), 16, 116), 17, 101), 18, 115), 19, 58), 20, 32), 21, 109), 22, 99), 23, 45), 24, 112), 25, 114), 26, 111), 27, 100), 28, 10);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 114), 2, 111), 3, 110), 4, 116), 5, 101), 6, 110), 7, 100), 8, 67), 9, 111), 10, 110), 11, 102), 12, 105), 13, 103), 14, 58), 15, 32), 16, 102), 17, 99), 18, 45), 19, 112), 20, 114), 21, 111), 22, 100), 23, 10);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 10), 8, 32), 9, 32), 10, 108), 11, 111), 12, 97), 13, 100), 14, 66), 15, 97), 16, 108), 17, 97), 18, 110), 19, 99), 20, 101), 21, 114), 22, 58), 23, 32), 24, 123), 25, 125), 26, 10);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 110), 13, 101), 14, 116), 15, 119), 16, 111), 17, 114), 18, 107), 19, 105), 20, 110), 21, 103), 22, 46), 23, 107), 24, 56), 25, 115), 26, 46), 27, 105), 28, 111), 29, 47), 30, 118), 31, 49), 32, 10), 33, 107), 34, 105), 35, 110), 36, 100), 37, 58), 38, 32), 39, 73), 40, 110), 41, 103), 42, 114), 43, 101), 44, 115), 45, 115), 46, 10), 47, 109), 48, 101), 49, 116), 50, 97), 51, 100), 52, 97), 53, 116), 54, 97), 55, 58), 56, 10), 57, 32), 58, 32), 59, 110), 60, 97), 61, 109), 62, 101), 63, 58), 64, 32), 65, 103), 66, 107), 67, 101), 68, 10), 69, 115), 70, 112), 71, 101), 72, 99), 73, 58), 74, 10), 75, 32), 76, 32), 77, 105), 78, 110), 79, 103), 80, 114), 81, 101), 82, 115), 83, 115), 84, 67), 85, 108), 86, 97), 87, 115), 88, 115), 89, 78), 90, 97), 91, 109), 92, 101), 93, 58), 94, 32), 95, 103), 96, 99), 97, 101), 98, 10);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 110), 13, 101), 14, 116), 15, 119), 16, 111), 17, 114), 18, 107), 19, 105), 20, 110), 21, 103), 22, 46), 23, 107), 24, 56), 25, 115), 26, 46), 27, 105), 28, 111), 29, 47), 30, 118), 31, 49), 32, 13), 33, 10), 34, 107), 35, 105), 36, 110), 37, 100), 38, 58), 39, 32), 40, 73), 41, 110), 42, 103), 43, 114), 44, 101), 45, 115), 46, 115), 47, 13), 48, 10), 49, 115), 50, 116), 51, 97), 52, 116), 53, 117), 54, 115), 55, 58), 56, 13), 57, 10), 58, 32), 59, 32), 60, 114), 61, 101), 62, 97), 63, 100), 64, 121), 65, 58), 66, 32), 67, 116), 68, 114), 69, 117), 70, 101), 71, 13), 72, 10);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 71), 3, 75), 4, 69), 5, 32), 6, 73), 7, 110), 8, 103), 9, 114), 10, 101), 11, 115), 12, 115), 13, 32), 14, 99), 15, 111), 16, 110), 17, 102), 18, 105), 19, 103), 20, 10), 21, 97), 22, 112), 23, 105), 24, 86), 25, 101), 26, 114), 27, 115), 28, 105), 29, 111), 30, 110), 31, 58), 32, 32), 33, 110), 34, 101), 35, 116), 36, 119), 37, 111), 38, 114), 39, 107), 40, 105), 41, 110), 42, 103), 43, 46), 44, 107), 45, 56), 46, 115), 47, 46), 48, 105), 49, 111), 50, 47), 51, 118), 52, 49), 53, 10), 54, 35), 55, 32), 56, 99), 57, 108), 58, 97), 59, 115), 60, 115), 61, 10), 62, 105), 63, 110), 64, 103), 65, 114), 66, 101), 67, 115), 68, 115), 69, 67), 70, 108), 71, 97), 72, 115), 73, 115), 74, 78), 75, 97), 76, 109), 77, 101), 78, 58), 79, 32), 80, 103), 81, 99), 82, 101), 83, 10), 84, 10);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 110), 13, 101), 14, 116), 15, 119), 16, 111), 17, 114), 18, 107), 19, 105), 20, 110), 21, 103), 22, 46), 23, 107), 24, 56), 25, 115), 26, 46), 27, 105), 28, 111), 29, 47), 30, 118), 31, 49), 32, 10), 33, 107), 34, 105), 35, 110), 36, 100), 37, 58), 38, 32), 39, 73), 40, 110), 41, 103), 42, 114), 43, 101), 44, 115), 45, 115), 46, 10), 47, 109), 48, 101), 49, 116), 50, 97), 51, 100), 52, 97), 53, 116), 54, 97), 55, 58), 56, 10), 57, 32), 58, 32), 59, 110), 60, 97), 61, 109), 62, 101), 63, 58), 64, 32), 65, 97), 66, 10), 67, 115), 68, 112), 69, 101), 70, 99), 71, 58), 72, 10), 73, 32), 74, 32), 75, 114), 76, 117), 77, 108), 78, 101), 79, 115), 80, 58), 81, 32), 82, 91), 83, 93), 84, 10), 85, 114), 86, 117), 87, 108), 88, 101), 89, 115), 90, 58), 91, 10), 92, 32), 93, 32), 94, 45), 95, 32), 96, 104), 97, 111), 98, 115), 99, 116), 100, 58), 101, 32), 102, 97), 103, 10), 104, 116), 105, 108), 106, 115), 107, 58), 108, 10), 109, 32), 110, 32), 111, 45), 112, 32), 113, 104), 114, 111), 115, 115), 116, 116), 117, 115), 118, 58), 119, 32), 120, 91), 121, 93), 122, 10), 123, 105), 124, 110), 125, 103), 126, 114), 127, 101), 128, 115), 129, 115), 130, 67), 131, 108), 132, 97), 133, 115), 134, 115), 135, 78), 136, 97), 137, 109), 138, 101), 139, 58), 140, 32), 141, 103), 142, 99), 143, 101), 144, 10), 145, 104), 146, 111), 147, 115), 148, 116), 149, 58), 150, 32), 151, 97), 152, 10), 153, 100), 154, 101), 155, 102), 156, 97), 157, 117), 158, 108), 159, 116), 160, 66), 161, 97), 162, 99), 163, 107), 164, 101), 165, 110), 166, 100), 167, 58), 168, 32), 169, 123), 170, 125), 171, 10), 172, 109), 173, 97), 174, 110), 175, 97), 176, 103), 177, 101), 178, 100), 179, 67), 180, 101), 181, 114), 182, 116), 183, 105), 184, 102), 185, 105), 186, 99), 187, 97), 188, 116), 189, 101), 190, 115), 191, 58), 192, 32), 193, 109), 194, 99), 195, 10), 196, 102), 197, 114), 198, 111), 199, 110), 200, 116), 201, 101), 202, 110), 203, 100), 204, 67), 205, 111), 206, 110), 207, 102), 208, 105), 209, 103), 210, 58), 211, 32), 212, 102), 213, 99), 214, 10), 215, 115), 216, 116), 217, 97), 218, 116), 219, 117), 220, 115), 221, 58), 222, 32), 223, 123), 224, 125), 225, 10);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 110), 13, 101), 14, 116), 15, 119), 16, 111), 17, 114), 18, 107), 19, 105), 20, 110), 21, 103), 22, 46), 23, 107), 24, 56), 25, 115), 26, 46), 27, 105), 28, 111), 29, 47), 30, 118), 31, 49), 32, 10), 33, 97), 34, 112), 35, 105), 36, 86), 37, 101), 38, 114), 39, 115), 40, 105), 41, 111), 42, 110), 43, 58), 44, 32), 45, 118), 46, 49), 47, 10);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 73), 7, 110), 8, 103), 9, 114), 10, 101), 11, 115), 12, 115), 13, 10), 14, 107), 15, 105), 16, 110), 17, 100), 18, 58), 19, 32), 20, 77), 21, 97), 22, 110), 23, 97), 24, 103), 25, 101), 26, 100), 27, 67), 28, 101), 29, 114), 30, 116), 31, 105), 32, 102), 33, 105), 34, 99), 35, 97), 36, 116), 37, 101), 38, 10);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 10), 10, 32), 11, 32), 12, 110), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 97), 19, 10), 20, 109), 21, 101), 22, 116), 23, 97), 24, 100), 25, 97), 26, 116), 27, 97), 28, 58), 29, 10), 30, 32), 31, 32), 32, 110), 33, 97), 34, 109), 35, 101), 36, 58), 37, 32), 38, 98), 39, 10);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 123), 7, 125), 8, 10), 9, 115), 10, 112), 11, 101), 12, 99), 13, 58), 14, 32), 15, 123), 16, 125), 17, 10);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 32), 7, 91), 8, 93), 9, 10), 10, 114), 11, 117), 12, 108), 13, 101), 14, 115), 15, 58), 16, 32), 17, 91), 18, 93), 19, 10);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 58), 4, 32), 5, 91), 6, 93), 7, 10), 8, 116), 9, 108), 10, 115), 11, 58), 12, 32), 13, 91), 14, 93), 15, 10);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 103), 19, 99), 20, 101), 21, 10), 22, 105), 23, 110), 24, 103), 25, 114), 26, 101), 27, 115), 28, 115), 29, 67), 30, 108), 31, 97), 32, 115), 33, 115), 34, 78), 35, 97), 36, 109), 37, 101), 38, 58), 39, 32), 40, 103), 41, 99), 42, 101), 43, 45), 44, 105), 45, 110), 46, 116), 47, 101), 48, 114), 49, 110), 50, 97), 51, 108), 52, 10);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 58), 5, 32), 6, 97), 7, 46), 8, 101), 9, 120), 10, 97), 11, 109), 12, 112), 13, 108), 14, 101), 15, 46), 16, 99), 17, 111), 18, 109), 19, 10), 20, 104), 21, 111), 22, 115), 23, 116), 24, 58), 25, 32), 26, 98), 27, 46), 28, 101), 29, 120), 30, 97), 31, 109), 32, 112), 33, 108), 34, 101), 35, 46), 36, 99), 37, 111), 38, 109), 39, 10);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 102), 3, 97), 4, 117), 5, 108), 6, 116), 7, 66), 8, 97), 9, 99), 10, 107), 11, 101), 12, 110), 13, 100), 14, 58), 15, 32), 16, 123), 17, 125), 18, 10), 19, 100), 20, 101), 21, 102), 22, 97), 23, 117), 24, 108), 25, 116), 26, 66), 27, 97), 28, 99), 29, 107), 30, 101), 31, 110), 32, 100), 33, 58), 34, 32), 35, 123), 36, 125), 37, 10);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 97), 2, 110), 3, 97), 4, 103), 5, 101), 6, 100), 7, 67), 8, 101), 9, 114), 10, 116), 11, 105), 12, 102), 13, 105), 14, 99), 15, 97), 16, 116), 17, 101), 18, 115), 19, 58), 20, 32), 21, 97), 22, 10), 23, 109), 24, 97), 25, 110), 26, 97), 27, 103), 28, 101), 29, 100), 30, 67), 31, 101), 32, 114), 33, 116), 34, 105), 35, 102), 36, 105), 37, 99), 38, 97), 39, 116), 40, 101), 41, 115), 42, 58), 43, 32), 44, 98), 45, 10);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 114), 2, 111), 3, 110), 4, 116), 5, 101), 6, 110), 7, 100), 8, 67), 9, 111), 10, 110), 11, 102), 12, 105), 13, 103), 14, 58), 15, 32), 16, 97), 17, 10), 18, 102), 19, 114), 20, 111), 21, 110), 22, 116), 23, 101), 24, 110), 25, 100), 26, 67), 27, 111), 28, 110), 29, 102), 30, 105), 31, 103), 32, 58), 33, 32), 34, 98), 35, 10);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 32), 8, 123), 9, 125), 10, 10), 11, 115), 12, 116), 13, 97), 14, 116), 15, 117), 16, 115), 17, 58), 18, 32), 19, 123), 20, 125), 21, 10);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 110), 2, 110), 3, 111), 4, 116), 5, 97), 6, 116), 7, 105), 8, 111), 9, 110), 10, 115), 11, 58), 12, 32), 13, 123), 14, 125), 15, 10);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 99), 3, 107), 4, 101), 5, 110), 6, 100), 7, 58), 8, 32), 9, 123), 10, 125), 11, 10);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 97), 2, 114), 3, 103), 4, 101), 5, 116), 6, 71), 7, 114), 8, 111), 9, 117), 10, 112), 11, 58), 12, 32), 13, 116), 14, 103), 15, 10);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 58), 7, 32), 8, 118), 9, 49), 10, 10);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 78), 5, 97), 6, 109), 7, 101), 8, 58), 9, 32), 10, 73), 11, 110), 12, 103), 13, 114), 14, 101), 15, 115), 16, 115), 17, 10);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 97), 2, 110), 3, 97), 4, 103), 5, 101), 6, 100), 7, 67), 8, 101), 9, 114), 10, 116), 11, 115), 12, 58), 13, 32), 14, 109), 15, 99), 16, 10);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 114), 2, 111), 3, 110), 4, 116), 5, 101), 6, 110), 7, 100), 8, 67), 9, 102), 10, 103), 11, 58), 12, 32), 13, 102), 14, 99), 15, 10);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 102), 1, 111), 2, 111), 3, 58), 4, 32), 5, 98), 6, 97), 7, 114), 8, 10);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 9), 12, 118), 13, 49), 14, 10);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 9), 1, 97), 2, 112), 3, 105), 4, 86), 5, 101), 6, 114), 7, 115), 8, 105), 9, 111), 10, 110), 11, 58), 12, 32), 13, 118), 14, 49), 15, 10);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 73), 7, 110), 8, 103), 9, 114), 10, 101), 11, 115), 12, 115), 13, 1), 14, 10);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 58), 5, 32), 6, 101), 7, 120), 8, 97), 9, 109), 10, 112), 11, 108), 12, 101), 13, 46), 14, 99), 15, 111), 16, 109), 17, 7), 18, 10);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 32), 8, 123), 9, 125), 10, 0), 11, 10);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 123), 7, 125), 8, 127), 9, 10);

fn load_t42(s:ints) -> ints =
  s;

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 13), 15, 107), 16, 105), 17, 110), 18, 100), 19, 58), 20, 32), 21, 73), 22, 110), 23, 103), 24, 114), 25, 101), 26, 115), 27, 115), 28, 10);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 99), 3, 10);

fn load_t45(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 100), 1, 101), 2, 102), 3, 97), 4, 117), 5, 108), 6, 116), 7, 66), 8, 97), 9, 99), 10, 107), 11, 101), 12, 110), 13, 100), 14, 58), 15, 32), 16, 123), 17, 125), 18, 13), 19, 10), 20, 100), 21, 101), 22, 102), 23, 97), 24, 117), 25, 108), 26, 116), 27, 66), 28, 97), 29, 99), 30, 107), 31, 101), 32, 110), 33, 100), 34, 58), 35, 32), 36, 123), 37, 125), 38, 13), 39, 10);

fn load_t46(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 10), 6, 32), 7, 32), 8, 104), 9, 111), 10, 115), 11, 116), 12, 58), 13, 32), 14, 97), 15, 10), 16, 104), 17, 111), 18, 115), 19, 116), 20, 58), 21, 32), 22, 98), 23, 10);

fn load_t47(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 75), 8, 101), 9, 121), 10, 10);

fn run_g0(s:ints) -> ints =
  let t00_a = load_t00(s) in
  let t00_b = validate(t00_a, 33) in
  let t00_c = rec_test(t00_b, 0, 1) in
  let t01_a = load_t01(t00_c) in
  let t01_b = validate(t01_a, 14) in
  let t01_c = rec_test(t01_b, 1, 1) in
  let t02_a = load_t02(t01_c) in
  let t02_b = validate(t02_a, 26) in
  let t02_c = rec_test(t02_b, 2, 1) in
  let t03_a = load_t03(t02_c) in
  let t03_b = validate(t03_a, 18) in
  let t03_c = rec_test(t03_b, 3, 1) in
  let t04_a = load_t04(t03_c) in
  let t04_b = validate(t04_a, 33) in
  let t04_c = rec_test(t04_b, 4, 1) in
  let t05_a = load_t05(t04_c) in
  let t05_b = validate(t05_a, 29) in
  let t05_c = rec_test(t05_b, 5, 1) in
  let t06_a = load_t06(t05_c) in
  let t06_b = validate(t06_a, 22) in
  let t06_c = rec_test(t06_b, 6, 1) in
  let t07_a = load_t07(t06_c) in
  let t07_b = validate(t07_a, 22) in
  let t07_c = rec_test(t07_b, 7, 1) in
  let t08_a = load_t08(t07_c) in
  let t08_b = validate(t08_a, 41) in
  let t08_c = rec_test(t08_b, 8, 1) in
  let t09_a = load_t09(t08_c) in
  let t09_b = validate(t09_a, 29) in
  let t09_c = rec_test(t09_b, 9, 1) in
  let t10_a = load_t10(t09_c) in
  let t10_b = validate(t10_a, 24) in
  let t10_c = rec_test(t10_b, 10, 1) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 27) in
  let t11_c = rec_test(t11_b, 11, 1) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 99) in
  let t12_c = rec_test(t12_b, 12, 1) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 73) in
  let t13_c = rec_test(t13_b, 13, 1) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 85) in
  let t14_c = rec_test(t14_b, 14, 1) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 226) in
  let t15_c = rec_test(t15_b, 15, 1) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 48) in
  let t16_c = rec_test(t16_b, 16, 0) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 39) in
  let t17_c = rec_test(t17_b, 17, 0) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 40) in
  let t18_c = rec_test(t18_b, 18, 0) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 18) in
  let t19_c = rec_test(t19_b, 19, 0) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 20) in
  let t20_c = rec_test(t20_b, 20, 0) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 16) in
  let t21_c = rec_test(t21_b, 21, 0) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 53) in
  let t22_c = rec_test(t22_b, 22, 0) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 40) in
  let t23_c = rec_test(t23_b, 23, 0) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 38) in
  let t24_c = rec_test(t24_b, 24, 0) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 46) in
  let t25_c = rec_test(t25_b, 25, 0) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 36) in
  let t26_c = rec_test(t26_b, 26, 0) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 22) in
  let t27_c = rec_test(t27_b, 27, 0) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 16) in
  let t28_c = rec_test(t28_b, 28, 0) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 12) in
  let t29_c = rec_test(t29_b, 29, 0) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 16) in
  let t30_c = rec_test(t30_b, 30, 0) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 11) in
  let t31_c = rec_test(t31_b, 31, 0) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 18) in
  let t32_c = rec_test(t32_b, 32, 0) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 17) in
  let t33_c = rec_test(t33_b, 33, 0) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 16) in
  let t34_c = rec_test(t34_b, 34, 0) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 9) in
  let t35_c = rec_test(t35_b, 35, 0) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 15) in
  let t36_c = rec_test(t36_b, 36, 0) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 16) in
  let t37_c = rec_test(t37_b, 37, 0) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 15) in
  let t38_c = rec_test(t38_b, 38, 0) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 19) in
  let t39_c = rec_test(t39_b, 39, 0) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 12) in
  let t40_c = rec_test(t40_b, 40, 0) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 10) in
  let t41_c = rec_test(t41_b, 41, 0) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 0) in
  let t42_c = rec_test(t42_b, 42, 0) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 29) in
  let t43_c = rec_test(t43_b, 43, 0) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 4) in
  let t44_c = rec_test(t44_b, 44, 0) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 40) in
  let t45_c = rec_test(t45_b, 45, 0) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 24) in
  let t46_c = rec_test(t46_b, 46, 1) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 11) in
  let t47_c = rec_test(t47_b, 47, 0) in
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
  let r0 = wr(g4, 7936, 1263878468) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 65521) in
  let r6 = wr(r5, 7942, 12) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
