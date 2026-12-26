// Pure-GS static zero-libc ELF64 validator for Cilium Kubernetes CiliumEnvoyConfig/Ingress YAML configs.
// Allowlisted top-level keys (12): apiVersion, kind, metadata, spec, ingressClassName, rules,
//   tls, backendServices, resources, services, annotations, status.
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
  (l == 16 && h == 61752) ? 5 :
  (l == 5 && h == 43594) ? 6 :
  (l == 3 && h == 49418) ? 7 :
  (l == 15 && h == 16000) ? 8 :
  (l == 9 && h == 56494) ? 9 :
  (l == 8 && h == 31768) ? 10 :
  (l == 11 && h == 58138) ? 11 :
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

fn load_t00(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 99), 13, 105), 14, 108), 15, 105), 16, 117), 17, 109), 18, 46), 19, 105), 20, 111), 21, 47), 22, 118), 23, 50), 24, 10);

fn load_t01(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 67), 7, 105), 8, 108), 9, 105), 10, 117), 11, 109), 12, 69), 13, 110), 14, 118), 15, 111), 16, 121), 17, 67), 18, 111), 19, 110), 20, 102), 21, 105), 22, 103), 23, 10);

fn load_t02(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 32), 10, 99), 11, 101), 12, 99), 13, 10);

fn load_t03(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 100), 7, 101), 8, 102), 9, 97), 10, 117), 11, 108), 12, 116), 13, 10);

fn load_t04(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 99), 19, 105), 20, 108), 21, 105), 22, 117), 23, 109), 24, 10);

fn load_t05(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 32), 7, 109), 8, 97), 9, 105), 10, 110), 11, 10);

fn load_t06(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 58), 4, 32), 5, 116), 6, 101), 7, 114), 8, 109), 9, 105), 10, 110), 11, 97), 12, 116), 13, 101), 14, 10);

fn load_t07(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 99), 3, 107), 4, 101), 5, 110), 6, 100), 7, 83), 8, 101), 9, 114), 10, 118), 11, 105), 12, 99), 13, 101), 14, 115), 15, 58), 16, 32), 17, 97), 18, 112), 19, 105), 20, 10);

fn load_t08(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 115), 9, 58), 10, 32), 11, 108), 12, 105), 13, 115), 14, 116), 15, 101), 16, 110), 17, 101), 18, 114), 19, 10);

fn load_t09(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 105), 5, 99), 6, 101), 7, 115), 8, 58), 9, 32), 10, 119), 11, 101), 12, 98), 13, 10);

fn load_t10(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 110), 2, 110), 3, 111), 4, 116), 5, 97), 6, 116), 7, 105), 8, 111), 9, 110), 10, 115), 11, 58), 12, 32), 13, 108), 14, 98), 15, 10);

fn load_t11(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 116), 2, 97), 3, 116), 4, 117), 5, 115), 6, 58), 7, 32), 8, 114), 9, 101), 10, 97), 11, 100), 12, 121), 13, 10);

fn load_t12(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 99), 13, 105), 14, 108), 15, 105), 16, 117), 17, 109), 18, 46), 19, 105), 20, 111), 21, 47), 22, 118), 23, 50), 24, 10), 25, 107), 26, 105), 27, 110), 28, 100), 29, 58), 30, 32), 31, 67), 32, 105), 33, 108), 34, 105), 35, 117), 36, 109), 37, 69), 38, 110), 39, 118), 40, 111), 41, 121), 42, 67), 43, 111), 44, 110), 45, 102), 46, 105), 47, 103), 48, 10), 49, 109), 50, 101), 51, 116), 52, 97), 53, 100), 54, 97), 55, 116), 56, 97), 57, 58), 58, 32), 59, 109), 60, 49), 61, 10), 62, 115), 63, 112), 64, 101), 65, 99), 66, 58), 67, 32), 68, 115), 69, 49), 70, 10);

fn load_t13(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 99), 19, 105), 20, 108), 21, 105), 22, 117), 23, 109), 24, 10), 25, 114), 26, 117), 27, 108), 28, 101), 29, 115), 30, 58), 31, 32), 32, 114), 33, 10), 34, 116), 35, 108), 36, 115), 37, 58), 38, 32), 39, 99), 40, 101), 41, 114), 42, 116), 43, 10), 44, 98), 45, 97), 46, 99), 47, 107), 48, 101), 49, 110), 50, 100), 51, 83), 52, 101), 53, 114), 54, 118), 55, 105), 56, 99), 57, 101), 58, 115), 59, 58), 60, 32), 61, 98), 62, 10);

fn load_t14(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 115), 9, 58), 10, 32), 11, 114), 12, 101), 13, 115), 14, 10), 15, 115), 16, 101), 17, 114), 18, 118), 19, 105), 20, 99), 21, 101), 22, 115), 23, 58), 24, 32), 25, 115), 26, 118), 27, 99), 28, 10), 29, 97), 30, 110), 31, 110), 32, 111), 33, 116), 34, 97), 35, 116), 36, 105), 37, 111), 38, 110), 39, 115), 40, 58), 41, 32), 42, 97), 43, 110), 44, 110), 45, 10), 46, 115), 47, 116), 48, 97), 49, 116), 50, 117), 51, 115), 52, 58), 53, 32), 54, 111), 55, 107), 56, 10);

fn load_t15(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 99), 13, 105), 14, 108), 15, 105), 16, 117), 17, 109), 18, 46), 19, 105), 20, 111), 21, 47), 22, 118), 23, 50), 24, 13), 25, 10), 26, 107), 27, 105), 28, 110), 29, 100), 30, 58), 31, 32), 32, 73), 33, 110), 34, 103), 35, 114), 36, 101), 37, 115), 38, 115), 39, 13), 40, 10), 41, 109), 42, 101), 43, 116), 44, 97), 45, 100), 46, 97), 47, 116), 48, 97), 49, 58), 50, 32), 51, 99), 52, 114), 53, 108), 54, 102), 55, 13), 56, 10);

fn load_t16(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 67), 3, 105), 4, 108), 5, 105), 6, 117), 7, 109), 8, 69), 9, 110), 10, 118), 11, 111), 12, 121), 13, 67), 14, 111), 15, 110), 16, 102), 17, 105), 18, 103), 19, 10), 20, 97), 21, 112), 22, 105), 23, 86), 24, 101), 25, 114), 26, 115), 27, 105), 28, 111), 29, 110), 30, 58), 31, 32), 32, 99), 33, 105), 34, 108), 35, 105), 36, 117), 37, 109), 38, 46), 39, 105), 40, 111), 41, 47), 42, 118), 43, 50), 44, 10), 45, 35), 46, 32), 47, 99), 48, 111), 49, 109), 50, 109), 51, 101), 52, 110), 53, 116), 54, 10), 55, 115), 56, 101), 57, 114), 58, 118), 59, 105), 60, 99), 61, 101), 62, 115), 63, 58), 64, 32), 65, 97), 66, 112), 67, 105), 68, 10);

fn load_t17(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 10), 6, 32), 7, 32), 8, 114), 9, 117), 10, 108), 11, 101), 12, 115), 13, 58), 14, 32), 15, 105), 16, 110), 17, 110), 18, 101), 19, 114), 20, 10), 21, 114), 22, 117), 23, 108), 24, 101), 25, 115), 26, 58), 27, 32), 28, 111), 29, 117), 30, 116), 31, 101), 32, 114), 33, 10);

fn load_t18(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 99), 13, 105), 14, 108), 15, 105), 16, 117), 17, 109), 18, 46), 19, 105), 20, 111), 21, 47), 22, 118), 23, 50), 24, 10), 25, 107), 26, 105), 27, 110), 28, 100), 29, 58), 30, 32), 31, 67), 32, 105), 33, 108), 34, 105), 35, 117), 36, 109), 37, 69), 38, 110), 39, 118), 40, 111), 41, 121), 42, 67), 43, 111), 44, 110), 45, 102), 46, 105), 47, 103), 48, 10), 49, 109), 50, 101), 51, 116), 52, 97), 53, 100), 54, 97), 55, 116), 56, 97), 57, 58), 58, 32), 59, 102), 60, 117), 61, 108), 62, 108), 63, 10), 64, 115), 65, 112), 66, 101), 67, 99), 68, 58), 69, 32), 70, 115), 71, 10), 72, 105), 73, 110), 74, 103), 75, 114), 76, 101), 77, 115), 78, 115), 79, 67), 80, 108), 81, 97), 82, 115), 83, 115), 84, 78), 85, 97), 86, 109), 87, 101), 88, 58), 89, 32), 90, 99), 91, 105), 92, 108), 93, 105), 94, 117), 95, 109), 96, 10), 97, 114), 98, 117), 99, 108), 100, 101), 101, 115), 102, 58), 103, 32), 104, 114), 105, 10), 106, 116), 107, 108), 108, 115), 109, 58), 110, 32), 111, 116), 112, 10), 113, 98), 114, 97), 115, 99), 116, 107), 117, 101), 118, 110), 119, 100), 120, 83), 121, 101), 122, 114), 123, 118), 124, 105), 125, 99), 126, 101), 127, 115), 128, 58), 129, 32), 130, 98), 131, 115), 132, 10), 133, 114), 134, 101), 135, 115), 136, 111), 137, 117), 138, 114), 139, 99), 140, 101), 141, 115), 142, 58), 143, 32), 144, 114), 145, 101), 146, 115), 147, 10), 148, 115), 149, 101), 150, 114), 151, 118), 152, 105), 153, 99), 154, 101), 155, 115), 156, 58), 157, 32), 158, 115), 159, 118), 160, 99), 161, 10), 162, 97), 163, 110), 164, 110), 165, 111), 166, 116), 167, 97), 168, 116), 169, 105), 170, 111), 171, 110), 172, 115), 173, 58), 174, 32), 175, 97), 176, 10), 177, 115), 178, 116), 179, 97), 180, 116), 181, 117), 182, 115), 183, 58), 184, 32), 185, 115), 186, 116), 187, 10);

fn load_t19(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 116), 11, 108), 12, 115), 13, 58), 14, 32), 15, 115), 16, 116), 17, 114), 18, 105), 19, 99), 20, 116), 21, 13), 22, 10), 23, 35), 24, 32), 25, 109), 26, 105), 27, 100), 28, 13), 29, 10), 30, 115), 31, 116), 32, 97), 33, 116), 34, 117), 35, 115), 36, 58), 37, 32), 38, 111), 39, 107), 40, 13), 41, 10), 42, 13), 43, 10);

fn load_t20(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 99), 13, 105), 14, 108), 15, 105), 16, 117), 17, 109), 18, 46), 19, 105), 20, 111), 21, 47), 22, 118), 23, 50), 24, 10), 25, 10), 26, 10), 27, 107), 28, 105), 29, 110), 30, 100), 31, 58), 32, 32), 33, 67), 34, 105), 35, 108), 36, 105), 37, 117), 38, 109), 39, 69), 40, 110), 41, 118), 42, 111), 43, 121), 44, 67), 45, 111), 46, 110), 47, 102), 48, 105), 49, 103), 50, 10);

fn load_t21(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 99), 3, 107), 4, 101), 5, 110), 6, 100), 7, 83), 8, 101), 9, 114), 10, 118), 11, 105), 12, 99), 13, 101), 14, 115), 15, 58), 16, 32), 17, 115), 18, 118), 19, 99);

fn load_t22(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 114), 3, 118), 4, 105), 5, 99), 6, 101), 7, 115), 8, 58), 9, 32), 10, 119), 11, 101), 12, 98), 13, 32), 14, 35), 15, 32), 16, 105), 17, 110), 18, 108), 19, 105), 20, 110), 21, 101), 22, 10), 23, 97), 24, 110), 25, 110), 26, 111), 27, 116), 28, 97), 29, 116), 30, 105), 31, 111), 32, 110), 33, 115), 34, 58), 35, 32), 36, 108), 37, 98), 38, 10);

fn load_t23(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 10), 10, 32), 11, 32), 12, 110), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 100), 19, 101), 20, 109), 21, 111), 22, 10), 23, 32), 24, 32), 25, 110), 26, 97), 27, 109), 28, 101), 29, 115), 30, 112), 31, 97), 32, 99), 33, 101), 34, 58), 35, 32), 36, 107), 37, 117), 38, 98), 39, 101), 40, 45), 41, 115), 42, 121), 43, 115), 44, 116), 45, 101), 46, 109), 47, 10), 48, 107), 49, 105), 50, 110), 51, 100), 52, 58), 53, 32), 54, 67), 55, 105), 56, 108), 57, 105), 58, 117), 59, 109), 60, 69), 61, 110), 62, 118), 63, 111), 64, 121), 65, 67), 66, 111), 67, 110), 68, 102), 69, 105), 70, 103), 71, 10);

fn load_t24(s:ints) -> ints = s;

fn load_t25(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 108), 5, 121), 6, 32), 7, 99), 8, 111), 9, 109), 10, 109), 11, 101), 12, 110), 13, 116), 14, 10);

fn load_t26(s:ints) -> ints = wr(wr(wr(s, 0, 10), 1, 10), 2, 10);

fn load_t27(s:ints) -> ints = wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 32), 3, 10);

fn load_t28(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 75), 8, 101), 9, 121), 10, 58), 11, 32), 12, 118), 13, 97), 14, 108), 15, 10);

fn load_t29(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 111), 2, 117), 3, 116), 4, 101), 5, 115), 6, 58), 7, 32), 8, 114), 9, 49), 10, 10);

fn load_t30(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 108), 2, 117), 3, 103), 4, 105), 5, 110), 6, 115), 7, 58), 8, 32), 9, 108), 10, 105), 11, 109), 12, 105), 13, 116), 14, 10);

fn load_t31(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 105), 2, 115), 3, 116), 4, 101), 5, 110), 6, 101), 7, 114), 8, 115), 9, 58), 10, 32), 11, 108), 12, 10);

fn load_t32(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 50), 14, 10), 15, 102), 16, 111), 17, 111), 18, 58), 19, 32), 20, 98), 21, 97), 22, 114), 23, 10);

fn load_t33(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 67), 1, 79), 2, 82), 3, 83), 4, 58), 5, 32), 6, 111), 7, 110), 8, 10);

fn load_t34(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 49), 14, 10), 15, 97), 16, 112), 17, 105), 18, 86), 19, 101), 20, 114), 21, 115), 22, 105), 23, 111), 24, 110), 25, 58), 26, 32), 27, 118), 28, 50), 29, 10);

fn load_t35(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 67), 7, 105), 8, 108), 9, 105), 10, 117), 11, 109), 12, 69), 13, 110), 14, 118), 15, 111), 16, 121), 17, 67), 18, 111), 19, 110), 20, 102), 21, 105), 22, 103), 23, 10), 24, 107), 25, 105), 26, 110), 27, 100), 28, 58), 29, 32), 30, 73), 31, 110), 32, 103), 33, 114), 34, 101), 35, 115), 36, 115), 37, 10);

fn load_t36(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 105), 1, 110), 2, 103), 3, 114), 4, 101), 5, 115), 6, 115), 7, 67), 8, 108), 9, 97), 10, 115), 11, 115), 12, 78), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 97), 19, 10), 20, 114), 21, 117), 22, 108), 23, 101), 24, 115), 25, 58), 26, 32), 27, 98), 28, 10), 29, 105), 30, 110), 31, 103), 32, 114), 33, 101), 34, 115), 35, 115), 36, 67), 37, 108), 38, 97), 39, 115), 40, 115), 41, 78), 42, 97), 43, 109), 44, 101), 45, 58), 46, 32), 47, 99), 48, 10);

fn load_t37(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 99), 3, 107), 4, 101), 5, 110), 6, 100), 7, 83), 8, 101), 9, 114), 10, 118), 11, 105), 12, 99), 13, 101), 14, 115), 15, 58), 16, 32), 17, 97), 18, 10), 19, 98), 20, 97), 21, 99), 22, 107), 23, 101), 24, 110), 25, 100), 26, 83), 27, 101), 28, 114), 29, 118), 30, 105), 31, 99), 32, 101), 33, 115), 34, 58), 35, 32), 36, 98), 37, 10);

fn load_t38(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 115), 3, 111), 4, 117), 5, 114), 6, 99), 7, 101), 8, 115), 9, 58), 10, 32), 11, 97), 12, 10), 13, 115), 14, 101), 15, 114), 16, 118), 17, 105), 18, 99), 19, 101), 20, 115), 21, 58), 22, 32), 23, 98), 24, 10), 25, 114), 26, 101), 27, 115), 28, 111), 29, 117), 30, 114), 31, 99), 32, 101), 33, 115), 34, 58), 35, 32), 36, 99), 37, 10);

fn load_t39(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 110), 2, 110), 3, 111), 4, 116), 5, 97), 6, 116), 7, 105), 8, 111), 9, 110), 10, 115), 11, 58), 12, 32), 13, 97), 14, 13), 15, 10), 16, 97), 17, 110), 18, 110), 19, 111), 20, 116), 21, 97), 22, 116), 23, 105), 24, 111), 25, 110), 26, 115), 27, 58), 28, 32), 29, 98), 30, 13), 31, 10);

fn load_t40(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 9), 1, 97), 2, 112), 3, 105), 4, 86), 5, 101), 6, 114), 7, 115), 8, 105), 9, 111), 10, 110), 11, 58), 12, 32), 13, 118), 14, 50), 15, 10);

fn load_t41(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 9), 7, 109), 8, 97), 9, 105), 10, 110), 11, 10);

fn load_t42(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 67), 7, 105), 8, 108), 9, 1), 10, 105), 11, 117), 12, 109), 13, 10);

fn load_t43(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 98), 7, 97), 8, 100), 9, 7), 10, 10);

fn load_t44(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 32), 11, 118), 12, 50), 13, 10);

fn load_t45(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 58), 1, 32), 2, 118), 3, 97), 4, 108), 5, 117), 6, 101), 7, 10);

fn load_t46(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 117), 2, 108), 3, 101), 4, 115), 5, 58), 6, 32), 7, 109), 8, 97), 9, 105), 10, 110), 11, 10), 12, 58), 13, 10);

fn load_t47(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 100), 3, 33), 4, 107), 5, 101), 6, 121), 7, 58), 8, 32), 9, 118), 10, 97), 11, 108), 12, 10);

fn run_g0(s:ints) -> ints =
  let t00_a = load_t00(s) in
  let t00_b = validate(t00_a, 25) in
  let t00_c = rec_test(t00_b, 0, 1) in
  let t01_a = load_t01(t00_c) in
  let t01_b = validate(t01_a, 24) in
  let t01_c = rec_test(t01_b, 1, 1) in
  let t02_a = load_t02(t01_c) in
  let t02_b = validate(t02_a, 14) in
  let t02_c = rec_test(t02_b, 2, 1) in
  let t03_a = load_t03(t02_c) in
  let t03_b = validate(t03_a, 14) in
  let t03_c = rec_test(t03_b, 3, 1) in
  let t04_a = load_t04(t03_c) in
  let t04_b = validate(t04_a, 25) in
  let t04_c = rec_test(t04_b, 4, 1) in
  let t05_a = load_t05(t04_c) in
  let t05_b = validate(t05_a, 12) in
  let t05_c = rec_test(t05_b, 5, 1) in
  let t06_a = load_t06(t05_c) in
  let t06_b = validate(t06_a, 15) in
  let t06_c = rec_test(t06_b, 6, 1) in
  let t07_a = load_t07(t06_c) in
  let t07_b = validate(t07_a, 21) in
  let t07_c = rec_test(t07_b, 7, 1) in
  let t08_a = load_t08(t07_c) in
  let t08_b = validate(t08_a, 20) in
  let t08_c = rec_test(t08_b, 8, 1) in
  let t09_a = load_t09(t08_c) in
  let t09_b = validate(t09_a, 14) in
  let t09_c = rec_test(t09_b, 9, 1) in
  let t10_a = load_t10(t09_c) in
  let t10_b = validate(t10_a, 16) in
  let t10_c = rec_test(t10_b, 10, 1) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 14) in
  let t11_c = rec_test(t11_b, 11, 1) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 71) in
  let t12_c = rec_test(t12_b, 12, 1) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 63) in
  let t13_c = rec_test(t13_b, 13, 1) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 57) in
  let t14_c = rec_test(t14_b, 14, 1) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 57) in
  let t15_c = rec_test(t15_b, 15, 1) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 69) in
  let t16_c = rec_test(t16_b, 16, 1) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 34) in
  let t17_c = rec_test(t17_b, 17, 1) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 188) in
  let t18_c = rec_test(t18_b, 18, 1) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 44) in
  let t19_c = rec_test(t19_b, 19, 1) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 51) in
  let t20_c = rec_test(t20_b, 20, 1) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 20) in
  let t21_c = rec_test(t21_b, 21, 1) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 39) in
  let t22_c = rec_test(t22_b, 22, 1) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 72) in
  let t23_c = rec_test(t23_b, 23, 1) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 0) in
  let t24_c = rec_test(t24_b, 24, 0) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 15) in
  let t25_c = rec_test(t25_b, 25, 0) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 3) in
  let t26_c = rec_test(t26_b, 26, 0) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 4) in
  let t27_c = rec_test(t27_b, 27, 0) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 16) in
  let t28_c = rec_test(t28_b, 28, 0) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 11) in
  let t29_c = rec_test(t29_b, 29, 0) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 15) in
  let t30_c = rec_test(t30_b, 30, 0) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 13) in
  let t31_c = rec_test(t31_b, 31, 0) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 24) in
  let t32_c = rec_test(t32_b, 32, 0) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 9) in
  let t33_c = rec_test(t33_b, 33, 0) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 30) in
  let t34_c = rec_test(t34_b, 34, 0) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 38) in
  let t35_c = rec_test(t35_b, 35, 0) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 49) in
  let t36_c = rec_test(t36_b, 36, 0) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 38) in
  let t37_c = rec_test(t37_b, 37, 0) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 38) in
  let t38_c = rec_test(t38_b, 38, 0) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 32) in
  let t39_c = rec_test(t39_b, 39, 0) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 16) in
  let t40_c = rec_test(t40_b, 40, 0) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 12) in
  let t41_c = rec_test(t41_b, 41, 0) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 14) in
  let t42_c = rec_test(t42_b, 42, 0) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 11) in
  let t43_c = rec_test(t43_b, 43, 0) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 14) in
  let t44_c = rec_test(t44_b, 44, 0) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 8) in
  let t45_c = rec_test(t45_b, 45, 0) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 14) in
  let t46_c = rec_test(t46_b, 46, 0) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 13) in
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
