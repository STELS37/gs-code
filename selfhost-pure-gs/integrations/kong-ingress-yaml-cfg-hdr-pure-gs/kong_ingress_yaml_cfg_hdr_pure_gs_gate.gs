// Pure-GS static zero-libc ELF64 validator for Kong Ingress / Plugin CRD YAML configs.
// Allowlisted top-level keys (12): apiVersion, kind, metadata, spec, rules, tls,
//   ingressClassName, plugin, config, consumerRef, protocols, status.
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
  (l == 6 && h == 65281) ? 8 :
  (l == 6 && h == 51337) ? 9 :
  (l == 11 && h == 22481) ? 10 :
  (l == 9 && h == 9210) ? 11 :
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
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 10);

fn load_t01(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 118), 7, 10);

fn load_t02(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 32), 10, 118), 11, 10);

fn load_t03(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 118), 7, 10);

fn load_t04(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 32), 7, 118), 8, 10);

fn load_t05(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 58), 4, 32), 5, 118), 6, 10);

fn load_t06(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 118), 19, 10);

fn load_t07(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 108), 2, 117), 3, 103), 4, 105), 5, 110), 6, 58), 7, 32), 8, 118), 9, 10);

fn load_t08(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 102), 4, 105), 5, 103), 6, 58), 7, 32), 8, 118), 9, 10);

fn load_t09(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 115), 4, 117), 5, 109), 6, 101), 7, 114), 8, 82), 9, 101), 10, 102), 11, 58), 12, 32), 13, 118), 14, 10);

fn load_t10(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 116), 4, 111), 5, 99), 6, 111), 7, 108), 8, 115), 9, 58), 10, 32), 11, 118), 12, 10);

fn load_t11(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 32), 8, 118), 9, 10);

fn load_t12(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 111), 13, 107), 14, 10), 15, 107), 16, 105), 17, 110), 18, 100), 19, 58), 20, 32), 21, 111), 22, 107), 23, 10), 24, 109), 25, 101), 26, 116), 27, 97), 28, 100), 29, 97), 30, 116), 31, 97), 32, 58), 33, 32), 34, 111), 35, 107), 36, 10), 37, 115), 38, 112), 39, 101), 40, 99), 41, 58), 42, 32), 43, 111), 44, 107), 45, 10), 46, 114), 47, 117), 48, 108), 49, 101), 50, 115), 51, 58), 52, 32), 53, 111), 54, 107), 55, 10), 56, 116), 57, 108), 58, 115), 59, 58), 60, 32), 61, 111), 62, 107), 63, 10), 64, 105), 65, 110), 66, 103), 67, 114), 68, 101), 69, 115), 70, 115), 71, 67), 72, 108), 73, 97), 74, 115), 75, 115), 76, 78), 77, 97), 78, 109), 79, 101), 80, 58), 81, 32), 82, 111), 83, 107), 84, 10), 85, 112), 86, 108), 87, 117), 88, 103), 89, 105), 90, 110), 91, 58), 92, 32), 93, 111), 94, 107), 95, 10), 96, 99), 97, 111), 98, 110), 99, 102), 100, 105), 101, 103), 102, 58), 103, 32), 104, 111), 105, 107), 106, 10), 107, 99), 108, 111), 109, 110), 110, 115), 111, 117), 112, 109), 113, 101), 114, 114), 115, 82), 116, 101), 117, 102), 118, 58), 119, 32), 120, 111), 121, 107), 122, 10), 123, 112), 124, 114), 125, 111), 126, 116), 127, 111), 128, 99), 129, 111), 130, 108), 131, 115), 132, 58), 133, 32), 134, 111), 135, 107), 136, 10), 137, 115), 138, 116), 139, 97), 140, 116), 141, 117), 142, 115), 143, 58), 144, 32), 145, 111), 146, 107), 147, 10);

fn load_t13(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 99), 13, 111), 14, 110), 15, 102), 16, 105), 17, 103), 18, 117), 19, 114), 20, 97), 21, 116), 22, 105), 23, 111), 24, 110), 25, 46), 26, 107), 27, 111), 28, 110), 29, 103), 30, 104), 31, 113), 32, 46), 33, 99), 34, 111), 35, 109), 36, 47), 37, 118), 38, 49), 39, 13), 40, 10), 41, 107), 42, 105), 43, 110), 44, 100), 45, 58), 46, 32), 47, 75), 48, 111), 49, 110), 50, 103), 51, 80), 52, 108), 53, 117), 54, 103), 55, 105), 56, 110), 57, 13), 58, 10), 59, 109), 60, 101), 61, 116), 62, 97), 63, 100), 64, 97), 65, 116), 66, 97), 67, 58), 68, 32), 69, 109), 70, 13), 71, 10);

fn load_t14(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 107), 3, 111), 4, 110), 5, 103), 6, 32), 7, 105), 8, 110), 9, 103), 10, 114), 11, 101), 12, 115), 13, 115), 14, 32), 15, 99), 16, 111), 17, 110), 18, 102), 19, 105), 20, 103), 21, 10), 22, 10), 23, 97), 24, 112), 25, 105), 26, 86), 27, 101), 28, 114), 29, 115), 30, 105), 31, 111), 32, 110), 33, 58), 34, 32), 35, 110), 36, 101), 37, 116), 38, 119), 39, 111), 40, 114), 41, 107), 42, 105), 43, 110), 44, 103), 45, 46), 46, 107), 47, 56), 48, 115), 49, 46), 50, 105), 51, 111), 52, 47), 53, 118), 54, 49), 55, 10), 56, 32), 57, 32), 58, 110), 59, 101), 60, 115), 61, 116), 62, 101), 63, 100), 64, 58), 65, 32), 66, 121), 67, 101), 68, 115), 69, 10), 70, 114), 71, 117), 72, 108), 73, 101), 74, 115), 75, 58), 76, 10), 77, 32), 78, 32), 79, 45), 80, 32), 81, 104), 82, 111), 83, 115), 84, 116), 85, 58), 86, 32), 87, 97), 88, 112), 89, 105), 90, 10);

fn load_t15(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 108), 2, 117), 3, 103), 4, 105), 5, 110), 6, 58), 7, 32), 8, 114), 9, 97), 10, 116), 11, 101), 12, 45), 13, 108), 14, 105), 15, 109), 16, 105), 17, 116), 18, 105), 19, 110), 20, 103), 21, 10), 22, 35), 23, 32), 24, 101), 25, 110), 26, 100);

fn load_t16(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 107), 19, 111), 20, 110), 21, 103);

fn load_t17(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 115), 4, 117), 5, 109), 6, 101), 7, 114), 8, 82), 9, 101), 10, 102), 11, 58), 12, 10);

fn load_t18(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 116), 4, 111), 5, 99), 6, 111), 7, 108), 8, 115), 9, 58), 10, 32), 11, 104), 12, 116), 13, 116), 14, 112), 15, 115), 16, 45), 17, 49), 18, 95), 19, 97), 20, 10), 21, 116), 22, 108), 23, 115), 24, 58), 25, 32), 26, 115), 27, 116), 28, 114), 29, 105), 30, 99), 31, 116), 32, 10);

fn load_t19(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 102), 4, 105), 5, 103), 6, 58), 7, 10), 8, 32), 9, 32), 10, 109), 11, 105), 12, 110), 13, 117), 14, 116), 15, 101), 16, 58), 17, 32), 18, 54), 19, 48), 20, 10), 21, 32), 22, 32), 23, 112), 24, 111), 25, 108), 26, 105), 27, 99), 28, 121), 29, 58), 30, 32), 31, 108), 32, 111), 33, 99), 34, 97), 35, 108), 36, 10);

fn load_t20(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 32), 8, 114), 9, 101), 10, 97), 11, 100), 12, 121), 13, 10);

fn load_t21(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 10), 15, 10), 16, 10), 17, 115), 18, 112), 19, 101), 20, 99), 21, 58), 22, 32), 23, 115), 24, 10);

fn load_t22(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 100), 4, 114), 5, 13), 6, 10), 7, 114), 8, 117), 9, 108), 10, 101), 11, 115), 12, 58), 13, 13), 14, 10), 15, 32), 16, 32), 17, 112), 18, 97), 19, 116), 20, 104), 21, 58), 22, 32), 23, 47), 24, 97), 25, 112), 26, 105), 27, 13), 28, 10), 29, 116), 30, 108), 31, 115), 32, 58), 33, 32), 34, 111), 35, 110), 36, 13), 37, 10);

fn load_t23(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 10), 6, 32), 7, 32), 8, 32), 9, 32), 10, 102), 11, 111), 12, 111), 13, 58), 14, 32), 15, 98), 16, 97), 17, 114), 18, 10);

fn load_t24(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 97), 13, 10), 14, 97), 15, 112), 16, 105), 17, 86), 18, 101), 19, 114), 20, 115), 21, 105), 22, 111), 23, 110), 24, 58), 25, 32), 26, 98), 27, 10);

fn load_t25(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 97), 7, 10), 8, 107), 9, 105), 10, 110), 11, 100), 12, 58), 13, 32), 14, 98), 15, 10);

fn load_t26(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 32), 10, 97), 11, 10), 12, 109), 13, 101), 14, 116), 15, 97), 16, 100), 17, 97), 18, 116), 19, 97), 20, 58), 21, 32), 22, 98), 23, 10);

fn load_t27(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 97), 7, 10), 8, 115), 9, 112), 10, 101), 11, 99), 12, 58), 13, 32), 14, 98), 15, 10);

fn load_t28(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 32), 7, 97), 8, 10), 9, 114), 10, 117), 11, 108), 12, 101), 13, 115), 14, 58), 15, 32), 16, 98), 17, 10);

fn load_t29(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 58), 4, 32), 5, 97), 6, 10), 7, 116), 8, 108), 9, 115), 10, 58), 11, 32), 12, 98), 13, 10);

fn load_t30(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 97), 19, 10), 20, 105), 21, 110), 22, 103), 23, 114), 24, 101), 25, 115), 26, 115), 27, 67), 28, 108), 29, 97), 30, 115), 31, 115), 32, 78), 33, 97), 34, 109), 35, 101), 36, 58), 37, 32), 38, 98), 39, 10);

fn load_t31(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 108), 2, 117), 3, 103), 4, 105), 5, 110), 6, 58), 7, 32), 8, 97), 9, 10), 10, 112), 11, 108), 12, 117), 13, 103), 14, 105), 15, 110), 16, 58), 17, 32), 18, 98), 19, 10);

fn load_t32(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 102), 4, 105), 5, 103), 6, 58), 7, 32), 8, 97), 9, 10), 10, 99), 11, 111), 12, 110), 13, 102), 14, 105), 15, 103), 16, 58), 17, 32), 18, 98), 19, 10);

fn load_t33(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 99), 1, 111), 2, 110), 3, 115), 4, 117), 5, 109), 6, 101), 7, 114), 8, 82), 9, 101), 10, 102), 11, 58), 12, 32), 13, 97), 14, 10), 15, 99), 16, 111), 17, 110), 18, 115), 19, 117), 20, 109), 21, 101), 22, 114), 23, 82), 24, 101), 25, 102), 26, 58), 27, 32), 28, 98), 29, 10);

fn load_t34(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 116), 4, 111), 5, 99), 6, 111), 7, 108), 8, 115), 9, 58), 10, 32), 11, 97), 12, 10), 13, 112), 14, 114), 15, 111), 16, 116), 17, 111), 18, 99), 19, 111), 20, 108), 21, 115), 22, 58), 23, 32), 24, 98), 25, 10);

fn load_t35(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 32), 8, 97), 9, 10), 10, 115), 11, 116), 12, 97), 13, 116), 14, 117), 15, 115), 16, 58), 17, 32), 18, 98), 19, 10);

fn load_t36(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 58), 8, 32), 9, 120), 10, 10);

fn load_t37(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 32), 11, 118), 12, 49), 13, 10);

fn load_t38(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 13), 15, 107), 16, 105), 17, 110), 18, 100), 19, 58), 20, 32), 21, 75), 22, 10);

fn load_t39(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 9), 12, 118), 13, 49), 14, 10);

fn load_t40(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 1), 15, 10);

fn load_t41(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 127), 15, 10);

fn load_t42(s:ints) -> ints =
  s;

fn load_t43(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 108), 5, 121), 6, 32), 7, 99), 8, 111), 9, 109), 10, 109), 11, 101), 12, 110), 13, 116), 14, 10);

fn load_t44(s:ints) -> ints =
  wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 32), 3, 10);

fn load_t45(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 10), 15, 102), 16, 111), 17, 111), 18, 58), 19, 32), 20, 98), 21, 97), 22, 114), 23, 10);

fn load_t46(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 0), 15, 10);

fn load_t47(s:ints) -> ints =
  wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 108), 2, 117), 3, 103), 4, 105), 5, 110), 6, 58), 7, 32), 8, 97), 9, 10), 10, 32), 11, 32), 12, 120), 13, 11), 14, 58), 15, 32), 16, 121), 17, 10);

fn run_g0(s:ints) -> ints =
  let t00_a = load_t00(s) in
  let t00_b = validate(t00_a, 14) in
  let t00_c = rec_test(t00_b, 0, 1) in
  let t01_a = load_t01(t00_c) in
  let t01_b = validate(t01_a, 8) in
  let t01_c = rec_test(t01_b, 1, 1) in
  let t02_a = load_t02(t01_c) in
  let t02_b = validate(t02_a, 12) in
  let t02_c = rec_test(t02_b, 2, 1) in
  let t03_a = load_t03(t02_c) in
  let t03_b = validate(t03_a, 8) in
  let t03_c = rec_test(t03_b, 3, 1) in
  let t04_a = load_t04(t03_c) in
  let t04_b = validate(t04_a, 9) in
  let t04_c = rec_test(t04_b, 4, 1) in
  let t05_a = load_t05(t04_c) in
  let t05_b = validate(t05_a, 7) in
  let t05_c = rec_test(t05_b, 5, 1) in
  let t06_a = load_t06(t05_c) in
  let t06_b = validate(t06_a, 20) in
  let t06_c = rec_test(t06_b, 6, 1) in
  let t07_a = load_t07(t06_c) in
  let t07_b = validate(t07_a, 10) in
  let t07_c = rec_test(t07_b, 7, 1) in
  let t08_a = load_t08(t07_c) in
  let t08_b = validate(t08_a, 10) in
  let t08_c = rec_test(t08_b, 8, 1) in
  let t09_a = load_t09(t08_c) in
  let t09_b = validate(t09_a, 15) in
  let t09_c = rec_test(t09_b, 9, 1) in
  let t10_a = load_t10(t09_c) in
  let t10_b = validate(t10_a, 13) in
  let t10_c = rec_test(t10_b, 10, 1) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 10) in
  let t11_c = rec_test(t11_b, 11, 1) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 148) in
  let t12_c = rec_test(t12_b, 12, 1) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 72) in
  let t13_c = rec_test(t13_b, 13, 1) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 91) in
  let t14_c = rec_test(t14_b, 14, 1) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 27) in
  let t15_c = rec_test(t15_b, 15, 1) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 22) in
  let t16_c = rec_test(t16_b, 16, 1) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 13) in
  let t17_c = rec_test(t17_b, 17, 1) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 33) in
  let t18_c = rec_test(t18_b, 18, 1) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 37) in
  let t19_c = rec_test(t19_b, 19, 1) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 14) in
  let t20_c = rec_test(t20_b, 20, 1) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 25) in
  let t21_c = rec_test(t21_b, 21, 1) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 38) in
  let t22_c = rec_test(t22_b, 22, 1) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 19) in
  let t23_c = rec_test(t23_b, 23, 1) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 28) in
  let t24_c = rec_test(t24_b, 24, 0) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 16) in
  let t25_c = rec_test(t25_b, 25, 0) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 24) in
  let t26_c = rec_test(t26_b, 26, 0) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 16) in
  let t27_c = rec_test(t27_b, 27, 0) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 18) in
  let t28_c = rec_test(t28_b, 28, 0) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 14) in
  let t29_c = rec_test(t29_b, 29, 0) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 40) in
  let t30_c = rec_test(t30_b, 30, 0) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 20) in
  let t31_c = rec_test(t31_b, 31, 0) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 20) in
  let t32_c = rec_test(t32_b, 32, 0) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 30) in
  let t33_c = rec_test(t33_b, 33, 0) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 26) in
  let t34_c = rec_test(t34_b, 34, 0) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 20) in
  let t35_c = rec_test(t35_b, 35, 0) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 11) in
  let t36_c = rec_test(t36_b, 36, 0) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 14) in
  let t37_c = rec_test(t37_b, 37, 0) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 23) in
  let t38_c = rec_test(t38_b, 38, 0) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 15) in
  let t39_c = rec_test(t39_b, 39, 0) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 16) in
  let t40_c = rec_test(t40_b, 40, 0) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 16) in
  let t41_c = rec_test(t41_b, 41, 0) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 0) in
  let t42_c = rec_test(t42_b, 42, 0) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 15) in
  let t43_c = rec_test(t43_b, 43, 0) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 4) in
  let t44_c = rec_test(t44_b, 44, 0) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 24) in
  let t45_c = rec_test(t45_b, 45, 0) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 16) in
  let t46_c = rec_test(t46_b, 46, 0) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 18) in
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
