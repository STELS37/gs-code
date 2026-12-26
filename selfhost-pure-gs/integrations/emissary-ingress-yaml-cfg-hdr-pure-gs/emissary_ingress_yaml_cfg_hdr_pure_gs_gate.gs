// Pure-GS static zero-libc ELF64 validator for Emissary-ingress Kubernetes Listener/Host CRD YAML configs.
// Allowlisted top-level keys (12): apiVersion, kind, metadata, spec, port, protocol,
//   securityModel, l7Depth, hostname, acmeProvider, tlsSecret, requestPolicy.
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
  (l == 4 && h == 39821) ? 5 :
  (l == 8 && h == 42565) ? 6 :
  (l == 13 && h == 9103) ? 7 :
  (l == 7 && h == 62411) ? 8 :
  (l == 8 && h == 44707) ? 9 :
  (l == 12 && h == 23684) ? 10 :
  (l == 9 && h == 55182) ? 11 :
  (l == 13 && h == 31282) ? 12 :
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

fn load_t00(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 103), 13, 101), 14, 116), 15, 97), 16, 109), 17, 98), 18, 97), 19, 115), 20, 115), 21, 97), 22, 100), 23, 111), 24, 114), 25, 46), 26, 105), 27, 111), 28, 47), 29, 118), 30, 51), 31, 97), 32, 108), 33, 112), 34, 104), 35, 97), 36, 49), 37, 10);

fn load_t01(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 76), 7, 105), 8, 115), 9, 116), 10, 101), 11, 110), 12, 101), 13, 114), 14, 10);

fn load_t02(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 32), 10, 101), 11, 100), 12, 103), 13, 101), 14, 10);

fn load_t03(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 100), 7, 101), 8, 102), 9, 97), 10, 117), 11, 108), 12, 116), 13, 10);

fn load_t04(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 111), 2, 114), 3, 116), 4, 58), 5, 32), 6, 56), 7, 52), 8, 52), 9, 51), 10, 10);

fn load_t05(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 114), 2, 111), 3, 116), 4, 111), 5, 99), 6, 111), 7, 108), 8, 58), 9, 32), 10, 72), 11, 84), 12, 84), 13, 80), 14, 83), 15, 10);

fn load_t06(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 101), 2, 99), 3, 117), 4, 114), 5, 105), 6, 116), 7, 121), 8, 77), 9, 111), 10, 100), 11, 101), 12, 108), 13, 58), 14, 32), 15, 88), 16, 70), 17, 80), 18, 10);

fn load_t07(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 55), 2, 68), 3, 101), 4, 112), 5, 116), 6, 104), 7, 58), 8, 32), 9, 49), 10, 10);

fn load_t08(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 110), 5, 97), 6, 109), 7, 101), 8, 58), 9, 32), 10, 97), 11, 112), 12, 112), 13, 46), 14, 101), 15, 120), 16, 97), 17, 109), 18, 112), 19, 108), 20, 101), 21, 46), 22, 99), 23, 111), 24, 109), 25, 10);

fn load_t09(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 99), 2, 109), 3, 101), 4, 80), 5, 114), 6, 111), 7, 118), 8, 105), 9, 100), 10, 101), 11, 114), 12, 58), 13, 32), 14, 110), 15, 111), 16, 110), 17, 101), 18, 10);

fn load_t10(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 83), 4, 101), 5, 99), 6, 114), 7, 101), 8, 116), 9, 58), 10, 32), 11, 101), 12, 100), 13, 103), 14, 101), 15, 45), 16, 116), 17, 108), 18, 115), 19, 10);

fn load_t11(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 113), 3, 117), 4, 101), 5, 115), 6, 116), 7, 80), 8, 111), 9, 108), 10, 105), 11, 99), 12, 121), 13, 58), 14, 32), 15, 105), 16, 110), 17, 115), 18, 101), 19, 99), 20, 117), 21, 114), 22, 101), 23, 10);

fn load_t12(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 103), 13, 101), 14, 116), 15, 97), 16, 109), 17, 98), 18, 97), 19, 115), 20, 115), 21, 97), 22, 100), 23, 111), 24, 114), 25, 46), 26, 105), 27, 111), 28, 47), 29, 118), 30, 51), 31, 97), 32, 108), 33, 112), 34, 104), 35, 97), 36, 49), 37, 10), 38, 107), 39, 105), 40, 110), 41, 100), 42, 58), 43, 32), 44, 76), 45, 105), 46, 115), 47, 116), 48, 101), 49, 110), 50, 101), 51, 114), 52, 10), 53, 109), 54, 101), 55, 116), 56, 97), 57, 100), 58, 97), 59, 116), 60, 97), 61, 58), 62, 32), 63, 108), 64, 49), 65, 10), 66, 115), 67, 112), 68, 101), 69, 99), 70, 58), 71, 32), 72, 115), 73, 49), 74, 10);

fn load_t13(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 111), 2, 114), 3, 116), 4, 58), 5, 32), 6, 56), 7, 52), 8, 52), 9, 51), 10, 10), 11, 112), 12, 114), 13, 111), 14, 116), 15, 111), 16, 99), 17, 111), 18, 108), 19, 58), 20, 32), 21, 72), 22, 84), 23, 84), 24, 80), 25, 83), 26, 10), 27, 115), 28, 101), 29, 99), 30, 117), 31, 114), 32, 105), 33, 116), 34, 121), 35, 77), 36, 111), 37, 100), 38, 101), 39, 108), 40, 58), 41, 32), 42, 88), 43, 70), 44, 80), 45, 10), 46, 108), 47, 55), 48, 68), 49, 101), 50, 112), 51, 116), 52, 104), 53, 58), 54, 32), 55, 50), 56, 10);

fn load_t14(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 110), 5, 97), 6, 109), 7, 101), 8, 58), 9, 32), 10, 97), 11, 112), 12, 105), 13, 46), 14, 101), 15, 120), 16, 97), 17, 109), 18, 112), 19, 108), 20, 101), 21, 46), 22, 99), 23, 111), 24, 109), 25, 10), 26, 97), 27, 99), 28, 109), 29, 101), 30, 80), 31, 114), 32, 111), 33, 118), 34, 105), 35, 100), 36, 101), 37, 114), 38, 58), 39, 32), 40, 108), 41, 101), 42, 116), 43, 115), 44, 101), 45, 110), 46, 99), 47, 114), 48, 121), 49, 112), 50, 116), 51, 10), 52, 116), 53, 108), 54, 115), 55, 83), 56, 101), 57, 99), 58, 114), 59, 101), 60, 116), 61, 58), 62, 32), 63, 115), 64, 10), 65, 114), 66, 101), 67, 113), 68, 117), 69, 101), 70, 115), 71, 116), 72, 80), 73, 111), 74, 108), 75, 105), 76, 99), 77, 121), 78, 58), 79, 32), 80, 100), 81, 101), 82, 102), 83, 97), 84, 117), 85, 108), 86, 116), 87, 10);

fn load_t15(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 103), 13, 101), 14, 116), 15, 97), 16, 109), 17, 98), 18, 97), 19, 115), 20, 115), 21, 97), 22, 100), 23, 111), 24, 114), 25, 46), 26, 105), 27, 111), 28, 47), 29, 118), 30, 51), 31, 97), 32, 108), 33, 112), 34, 104), 35, 97), 36, 49), 37, 13), 38, 10), 39, 107), 40, 105), 41, 110), 42, 100), 43, 58), 44, 32), 45, 72), 46, 111), 47, 115), 48, 116), 49, 13), 50, 10), 51, 109), 52, 101), 53, 116), 54, 97), 55, 100), 56, 97), 57, 116), 58, 97), 59, 58), 60, 32), 61, 99), 62, 114), 63, 108), 64, 102), 65, 13), 66, 10);

fn load_t16(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 69), 3, 109), 4, 105), 5, 115), 6, 115), 7, 97), 8, 114), 9, 121), 10, 45), 11, 105), 12, 110), 13, 103), 14, 114), 15, 101), 16, 115), 17, 115), 18, 32), 19, 76), 20, 105), 21, 115), 22, 116), 23, 101), 24, 110), 25, 101), 26, 114), 27, 10), 28, 97), 29, 112), 30, 105), 31, 86), 32, 101), 33, 114), 34, 115), 35, 105), 36, 111), 37, 110), 38, 58), 39, 32), 40, 103), 41, 101), 42, 116), 43, 97), 44, 109), 45, 98), 46, 97), 47, 115), 48, 115), 49, 97), 50, 100), 51, 111), 52, 114), 53, 46), 54, 105), 55, 111), 56, 47), 57, 118), 58, 51), 59, 97), 60, 108), 61, 112), 62, 104), 63, 97), 64, 49), 65, 10), 66, 35), 67, 32), 68, 99), 69, 111), 70, 109), 71, 109), 72, 101), 73, 110), 74, 116), 75, 10), 76, 112), 77, 111), 78, 114), 79, 116), 80, 58), 81, 32), 82, 56), 83, 48), 84, 56), 85, 48), 86, 10);

fn load_t17(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 10), 6, 32), 7, 32), 8, 112), 9, 111), 10, 114), 11, 116), 12, 58), 13, 32), 14, 56), 15, 52), 16, 52), 17, 51), 18, 10), 19, 112), 20, 111), 21, 114), 22, 116), 23, 58), 24, 32), 25, 56), 26, 48), 27, 56), 28, 48), 29, 10);

fn load_t18(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 103), 13, 101), 14, 116), 15, 97), 16, 109), 17, 98), 18, 97), 19, 115), 20, 115), 21, 97), 22, 100), 23, 111), 24, 114), 25, 46), 26, 105), 27, 111), 28, 47), 29, 118), 30, 51), 31, 97), 32, 108), 33, 112), 34, 104), 35, 97), 36, 49), 37, 10), 38, 107), 39, 105), 40, 110), 41, 100), 42, 58), 43, 32), 44, 76), 45, 105), 46, 115), 47, 116), 48, 101), 49, 110), 50, 101), 51, 114), 52, 10), 53, 109), 54, 101), 55, 116), 56, 97), 57, 100), 58, 97), 59, 116), 60, 97), 61, 58), 62, 32), 63, 102), 64, 117), 65, 108), 66, 108), 67, 10), 68, 115), 69, 112), 70, 101), 71, 99), 72, 58), 73, 32), 74, 118), 75, 51), 76, 10), 77, 112), 78, 111), 79, 114), 80, 116), 81, 58), 82, 32), 83, 56), 84, 52), 85, 52), 86, 51), 87, 10), 88, 112), 89, 114), 90, 111), 91, 116), 92, 111), 93, 99), 94, 111), 95, 108), 96, 58), 97, 32), 98, 72), 99, 84), 100, 84), 101, 80), 102, 83), 103, 10), 104, 115), 105, 101), 106, 99), 107, 117), 108, 114), 109, 105), 110, 116), 111, 121), 112, 77), 113, 111), 114, 100), 115, 101), 116, 108), 117, 58), 118, 32), 119, 83), 120, 69), 121, 67), 122, 85), 123, 82), 124, 69), 125, 10), 126, 108), 127, 55), 128, 68), 129, 101), 130, 112), 131, 116), 132, 104), 133, 58), 134, 32), 135, 48), 136, 10), 137, 104), 138, 111), 139, 115), 140, 116), 141, 110), 142, 97), 143, 109), 144, 101), 145, 58), 146, 32), 147, 104), 148, 46), 149, 105), 150, 111), 151, 10), 152, 97), 153, 99), 154, 109), 155, 101), 156, 80), 157, 114), 158, 111), 159, 118), 160, 105), 161, 100), 162, 101), 163, 114), 164, 58), 165, 32), 166, 97), 167, 99), 168, 109), 169, 101), 170, 10), 171, 116), 172, 108), 173, 115), 174, 83), 175, 101), 176, 99), 177, 114), 178, 101), 179, 116), 180, 58), 181, 32), 182, 116), 183, 108), 184, 115), 185, 10), 186, 114), 187, 101), 188, 113), 189, 117), 190, 101), 191, 115), 192, 116), 193, 80), 194, 111), 195, 108), 196, 105), 197, 99), 198, 121), 199, 58), 200, 32), 201, 114), 202, 112), 203, 10);

fn load_t19(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114), 8, 13), 9, 10), 10, 112), 11, 114), 12, 111), 13, 116), 14, 111), 15, 99), 16, 111), 17, 108), 18, 58), 19, 32), 20, 72), 21, 84), 22, 84), 23, 80), 24, 13), 25, 10), 26, 35), 27, 32), 28, 109), 29, 105), 30, 100), 31, 13), 32, 10), 33, 112), 34, 111), 35, 114), 36, 116), 37, 58), 38, 32), 39, 56), 40, 48), 41, 48), 42, 48), 43, 13), 44, 10), 45, 13), 46, 10);

fn load_t20(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 103), 13, 101), 14, 116), 15, 97), 16, 109), 17, 98), 18, 97), 19, 115), 20, 115), 21, 97), 22, 100), 23, 111), 24, 114), 25, 46), 26, 105), 27, 111), 28, 47), 29, 118), 30, 51), 31, 97), 32, 108), 33, 112), 34, 104), 35, 97), 36, 49), 37, 10), 38, 10), 39, 10), 40, 107), 41, 105), 42, 110), 43, 100), 44, 58), 45, 32), 46, 72), 47, 111), 48, 115), 49, 116), 50, 10);

fn load_t21(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 108), 1, 55), 2, 68), 3, 101), 4, 112), 5, 116), 6, 104), 7, 58), 8, 32), 9, 49);

fn load_t22(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 110), 5, 97), 6, 109), 7, 101), 8, 58), 9, 32), 10, 119), 11, 101), 12, 98), 13, 46), 14, 105), 15, 111), 16, 32), 17, 35), 18, 32), 19, 105), 20, 110), 21, 108), 22, 105), 23, 110), 24, 101), 25, 10), 26, 116), 27, 108), 28, 115), 29, 83), 30, 101), 31, 99), 32, 114), 33, 101), 34, 116), 35, 58), 36, 32), 37, 99), 38, 101), 39, 114), 40, 116), 41, 10);

fn load_t23(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 109), 1, 101), 2, 116), 3, 97), 4, 100), 5, 97), 6, 116), 7, 97), 8, 58), 9, 10), 10, 32), 11, 32), 12, 110), 13, 97), 14, 109), 15, 101), 16, 58), 17, 32), 18, 100), 19, 101), 20, 109), 21, 111), 22, 10), 23, 32), 24, 32), 25, 110), 26, 97), 27, 109), 28, 101), 29, 115), 30, 112), 31, 97), 32, 99), 33, 101), 34, 58), 35, 32), 36, 101), 37, 109), 38, 105), 39, 115), 40, 115), 41, 97), 42, 114), 43, 121), 44, 10), 45, 107), 46, 105), 47, 110), 48, 100), 49, 58), 50, 32), 51, 76), 52, 105), 53, 115), 54, 116), 55, 101), 56, 110), 57, 101), 58, 114), 59, 10);

fn load_t24(s:ints) -> ints = s;

fn load_t25(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 35), 1, 32), 2, 111), 3, 110), 4, 108), 5, 121), 6, 32), 7, 99), 8, 111), 9, 109), 10, 109), 11, 101), 12, 110), 13, 116), 14, 10);

fn load_t26(s:ints) -> ints = wr(wr(wr(s, 0, 10), 1, 10), 2, 10);

fn load_t27(s:ints) -> ints = wr(wr(wr(wr(s, 0, 32), 1, 32), 2, 32), 3, 10);

fn load_t28(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 117), 1, 110), 2, 107), 3, 110), 4, 111), 5, 119), 6, 110), 7, 75), 8, 101), 9, 121), 10, 58), 11, 32), 12, 118), 13, 97), 14, 108), 15, 10);

fn load_t29(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 111), 2, 117), 3, 116), 4, 101), 5, 115), 6, 58), 7, 32), 8, 114), 9, 49), 10, 10);

fn load_t30(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 108), 2, 117), 3, 103), 4, 105), 5, 110), 6, 115), 7, 58), 8, 32), 9, 108), 10, 105), 11, 109), 12, 105), 13, 116), 14, 10);

fn load_t31(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 99), 3, 107), 4, 101), 5, 110), 6, 100), 7, 115), 8, 58), 9, 32), 10, 115), 11, 118), 12, 99), 13, 10);

fn load_t32(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 51), 14, 97), 15, 108), 16, 112), 17, 104), 18, 97), 19, 49), 20, 10), 21, 102), 22, 111), 23, 111), 24, 58), 25, 32), 26, 98), 27, 97), 28, 114), 29, 10);

fn load_t33(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 119), 1, 101), 2, 98), 3, 115), 4, 111), 5, 99), 6, 107), 7, 101), 8, 116), 9, 58), 10, 32), 11, 116), 12, 114), 13, 117), 14, 101), 15, 10);

fn load_t34(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 58), 11, 32), 12, 118), 13, 50), 14, 10), 15, 97), 16, 112), 17, 105), 18, 86), 19, 101), 20, 114), 21, 115), 22, 105), 23, 111), 24, 110), 25, 58), 26, 32), 27, 118), 28, 51), 29, 97), 30, 108), 31, 112), 32, 104), 33, 97), 34, 49), 35, 10);

fn load_t35(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 76), 7, 105), 8, 115), 9, 116), 10, 101), 11, 110), 12, 101), 13, 114), 14, 10), 15, 107), 16, 105), 17, 110), 18, 100), 19, 58), 20, 32), 21, 72), 22, 111), 23, 115), 24, 116), 25, 10);

fn load_t36(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 111), 2, 114), 3, 116), 4, 58), 5, 32), 6, 56), 7, 48), 8, 56), 9, 48), 10, 10), 11, 112), 12, 114), 13, 111), 14, 116), 15, 111), 16, 99), 17, 111), 18, 108), 19, 58), 20, 32), 21, 72), 22, 84), 23, 84), 24, 80), 25, 10), 26, 112), 27, 111), 28, 114), 29, 116), 30, 58), 31, 32), 32, 56), 33, 52), 34, 52), 35, 51), 36, 10);

fn load_t37(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 104), 1, 111), 2, 115), 3, 116), 4, 110), 5, 97), 6, 109), 7, 101), 8, 58), 9, 32), 10, 97), 11, 46), 12, 105), 13, 111), 14, 10), 15, 104), 16, 111), 17, 115), 18, 116), 19, 110), 20, 97), 21, 109), 22, 101), 23, 58), 24, 32), 25, 98), 26, 46), 27, 105), 28, 111), 29, 10);

fn load_t38(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 116), 1, 108), 2, 115), 3, 83), 4, 101), 5, 99), 6, 114), 7, 101), 8, 116), 9, 58), 10, 32), 11, 97), 12, 10), 13, 108), 14, 55), 15, 68), 16, 101), 17, 112), 18, 116), 19, 104), 20, 58), 21, 32), 22, 49), 23, 10), 24, 116), 25, 108), 26, 115), 27, 83), 28, 101), 29, 99), 30, 114), 31, 101), 32, 116), 33, 58), 34, 32), 35, 98), 36, 10);

fn load_t39(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 114), 1, 101), 2, 113), 3, 117), 4, 101), 5, 115), 6, 116), 7, 80), 8, 111), 9, 108), 10, 105), 11, 99), 12, 121), 13, 58), 14, 32), 15, 97), 16, 13), 17, 10), 18, 114), 19, 101), 20, 113), 21, 117), 22, 101), 23, 115), 24, 116), 25, 80), 26, 111), 27, 108), 28, 105), 29, 99), 30, 121), 31, 58), 32, 32), 33, 98), 34, 13), 35, 10);

fn load_t40(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 9), 1, 97), 2, 112), 3, 105), 4, 86), 5, 101), 6, 114), 7, 115), 8, 105), 9, 111), 10, 110), 11, 58), 12, 32), 13, 118), 14, 51), 15, 97), 16, 108), 17, 112), 18, 104), 19, 97), 20, 49), 21, 10);

fn load_t41(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 111), 2, 114), 3, 116), 4, 58), 5, 9), 6, 56), 7, 52), 8, 52), 9, 51), 10, 10);

fn load_t42(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 107), 1, 105), 2, 110), 3, 100), 4, 58), 5, 32), 6, 76), 7, 105), 8, 115), 9, 116), 10, 1), 11, 101), 12, 110), 13, 101), 14, 114), 15, 10);

fn load_t43(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 115), 1, 112), 2, 101), 3, 99), 4, 58), 5, 32), 6, 98), 7, 97), 8, 100), 9, 7), 10, 10);

fn load_t44(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 97), 1, 112), 2, 105), 3, 86), 4, 101), 5, 114), 6, 115), 7, 105), 8, 111), 9, 110), 10, 32), 11, 118), 12, 51), 13, 97), 14, 108), 15, 112), 16, 104), 17, 97), 18, 49), 19, 10);

fn load_t45(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 58), 1, 32), 2, 118), 3, 97), 4, 108), 5, 117), 6, 101), 7, 10);

fn load_t46(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 112), 1, 111), 2, 114), 3, 116), 4, 58), 5, 32), 6, 56), 7, 48), 8, 56), 9, 48), 10, 10), 11, 58), 12, 10);

fn load_t47(s:ints) -> ints = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 98), 1, 97), 2, 100), 3, 33), 4, 107), 5, 101), 6, 121), 7, 58), 8, 32), 9, 118), 10, 97), 11, 108), 12, 10);

fn run_g0(s:ints) -> ints =
  let t00_a = load_t00(s) in
  let t00_b = validate(t00_a, 38) in
  let t00_c = rec_test(t00_b, 0, 1) in
  let t01_a = load_t01(t00_c) in
  let t01_b = validate(t01_a, 15) in
  let t01_c = rec_test(t01_b, 1, 1) in
  let t02_a = load_t02(t01_c) in
  let t02_b = validate(t02_a, 15) in
  let t02_c = rec_test(t02_b, 2, 1) in
  let t03_a = load_t03(t02_c) in
  let t03_b = validate(t03_a, 14) in
  let t03_c = rec_test(t03_b, 3, 1) in
  let t04_a = load_t04(t03_c) in
  let t04_b = validate(t04_a, 11) in
  let t04_c = rec_test(t04_b, 4, 1) in
  let t05_a = load_t05(t04_c) in
  let t05_b = validate(t05_a, 16) in
  let t05_c = rec_test(t05_b, 5, 1) in
  let t06_a = load_t06(t05_c) in
  let t06_b = validate(t06_a, 19) in
  let t06_c = rec_test(t06_b, 6, 1) in
  let t07_a = load_t07(t06_c) in
  let t07_b = validate(t07_a, 11) in
  let t07_c = rec_test(t07_b, 7, 1) in
  let t08_a = load_t08(t07_c) in
  let t08_b = validate(t08_a, 26) in
  let t08_c = rec_test(t08_b, 8, 1) in
  let t09_a = load_t09(t08_c) in
  let t09_b = validate(t09_a, 19) in
  let t09_c = rec_test(t09_b, 9, 1) in
  let t10_a = load_t10(t09_c) in
  let t10_b = validate(t10_a, 20) in
  let t10_c = rec_test(t10_b, 10, 1) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 24) in
  let t11_c = rec_test(t11_b, 11, 1) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 75) in
  let t12_c = rec_test(t12_b, 12, 1) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 57) in
  let t13_c = rec_test(t13_b, 13, 1) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 88) in
  let t14_c = rec_test(t14_b, 14, 1) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 67) in
  let t15_c = rec_test(t15_b, 15, 1) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 87) in
  let t16_c = rec_test(t16_b, 16, 1) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 30) in
  let t17_c = rec_test(t17_b, 17, 1) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 204) in
  let t18_c = rec_test(t18_b, 18, 1) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 47) in
  let t19_c = rec_test(t19_b, 19, 1) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 51) in
  let t20_c = rec_test(t20_b, 20, 1) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 10) in
  let t21_c = rec_test(t21_b, 21, 1) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 42) in
  let t22_c = rec_test(t22_b, 22, 1) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 60) in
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
  let t31_b = validate(t31_a, 14) in
  let t31_c = rec_test(t31_b, 31, 0) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 30) in
  let t32_c = rec_test(t32_b, 32, 0) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 16) in
  let t33_c = rec_test(t33_b, 33, 0) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 36) in
  let t34_c = rec_test(t34_b, 34, 0) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 26) in
  let t35_c = rec_test(t35_b, 35, 0) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 37) in
  let t36_c = rec_test(t36_b, 36, 0) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 30) in
  let t37_c = rec_test(t37_b, 37, 0) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 37) in
  let t38_c = rec_test(t38_b, 38, 0) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 36) in
  let t39_c = rec_test(t39_b, 39, 0) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 22) in
  let t40_c = rec_test(t40_b, 40, 0) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 11) in
  let t41_c = rec_test(t41_b, 41, 0) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 16) in
  let t42_c = rec_test(t42_b, 42, 0) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 11) in
  let t43_c = rec_test(t43_b, 43, 0) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 20) in
  let t44_c = rec_test(t44_b, 44, 0) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 8) in
  let t45_c = rec_test(t45_b, 45, 0) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 13) in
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
