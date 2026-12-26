// Autonomous deterministic Pure-GS zero-libc MultiTracker Module (.mtm) verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..2800]    : active input byte buffer (0..255 per cell; max 66+64*37+128=2562)
//   s[2900..2907] : parser state (2900: err, 2901: len, 2902: num_samples, 2903: last_order)
//   s[3000..3065] : valid 66-byte MTM header template
//   s[3100..3136] : valid 37-byte MTM sample descriptor template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, total=44, first_fail, g1, g2, g3, 0x4D544D31)
//
// Error codes:
//   0=OK, 1=trunc<66, 2=bad MTM magic, 3=bad version!=0x10, 4=last_order>127,
//   5=num_samples>64, 6=attribute!=0, 7=beats not 1..64, 8=channels not 1..32,
//   9=sample/order table OOB, 10=sample u32 bit-31, 11=finetune>15,
//   12=default_vol>64, 13=bad loop (loop_end>length or loop_start>loop_end)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn r_u32_ok(s:ints, o:int) -> int = r(s, o + 3) < 128 ? 1 : 0;
fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

fn __l_hdr_err(s:ints, n:int) -> int =
  n < 66 ? 1 :
  (r(s, 0) != 77 || r(s, 1) != 84 || r(s, 2) != 77) ? 2 :
  r(s, 3) != 16 ? 3 :
  r(s, 27) > 127 ? 4 :
  r(s, 30) > 64 ? 5 :
  r(s, 31) != 0 ? 6 :
  (r(s, 32) < 1 || r(s, 32) > 64) ? 7 :
  (r(s, 33) < 1 || r(s, 33) > 32) ? 8 :
  (66 + r(s, 30) * 37 + 128 > n) ? 9 : 0;

fn __l_smp_err(s:ints, o:int) -> int =
  (r_u32_ok(s, o + 22) == 0 || r_u32_ok(s, o + 26) == 0 || r_u32_ok(s, o + 30) == 0) ? 10 :
  r(s, o + 34) > 15 ? 11 :
  r(s, o + 35) > 64 ? 12 :
  let slen = r_u32le(s, o + 22) in
  let lstart = r_u32le(s, o + 26) in
  let lend = r_u32le(s, o + 30) in
  (lend > 0 && (lend > slen || lstart > lend)) ? 13 : 0;

fn __l_smp_step(s:ints, i:int) -> ints =
  let err0 = r(s, 2900) in
  let ns = r(s, 2902) in
  let active = (err0 == 0 && i < ns) ? 1 : 0 in
  let e = active == 1 ? __l_smp_err(s, 66 + i * 37) : 0 in
  w(s, 2900, active == 1 ? e : err0);

fn __l_verify_samples(s:ints, he:int, n:int) -> ints =
  let ns = r(s, 30) in
  let lo = r(s, 27) in
  let s1 = w(w(w(w(s, 2900, he), 2901, n), 2902, ns), 2903, lo) in
  he != 0 ? s1 : iterate(__l_smp_step, 64, s1);

fn verify_mtm(s:ints, n:int) -> ints =
  let he = __l_hdr_err(s, n) in
  __l_verify_samples(s, he, n);

// ---------- Templates ----------
fn init_hdr_tpl(s:ints) -> ints =
  let s1 = wr4(s, 3000, 77, 84, 77, 16) in         // "MTM" + ver 0x10
  let s2 = w(w(w(w(s1, 3024, 4), 3026, 2), 3027, 3), 3030, 1) in // tracks=4, last_pat=2, last_ord=3, ns=1
  w(w(w(s2, 3031, 0), 3032, 64), 3033, 8);         // attr=0, beats=64, ch=8

fn init_smp_tpl(s:ints) -> ints =
  let s1 = wr_u32le(wr_u32le(wr_u32le(s, 3122, 1000), 3126, 100), 3130, 900) in
  w(w(s1, 3134, 8), 3135, 64);                     // finetune=8, vol=64

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn cp_hdr_step(s:ints, i:int) -> ints = w(s, i, r(s, 3000 + i));
fn cp_smp_step(s:ints, i:int, dst:int) -> ints = w(s, dst + i, r(s, 3100 + i));

fn load_1(s:ints) -> ints =
  let s1 = iterate(zero_step, 280, s) in
  let s2 = iterate(cp_hdr_step, 66, s1) in
  iterate(cp_smp_step, 37, s2, 66);

fn load_k_step(s:ints, i:int) -> ints = iterate(cp_smp_step, 37, s, 66 + i * 37);
// Note: no nested iterate! Use a flat copy helper for k samples.
fn cp_flat_step(s:ints, i:int) -> ints =
  let idx = i % 37 in
  w(s, 66 + i, r(s, 3100 + idx));

fn load_k(s:ints, k:int) -> ints =
  let s1 = iterate(zero_step, 2600, s) in
  let s2 = iterate(cp_hdr_step, 66, s1) in
  let s3 = w(s2, 30, k) in
  iterate(cp_flat_step, k * 37, s3);

fn rec(s:ints, tid:int, exp:int, n:int) -> ints =
  let s1 = verify_mtm(s, n) in
  let got = r(s1, 2900) in
  w(w(s1, 7000 + tid, got == exp ? 1 : 0), 7100 + tid, got);

// ---------- Group 1: Tests 0..15 (header framing, magic, version, last_order) ----------
fn g1a(s:ints) -> ints =
  let s0 = rec(load_1(s), 0, 0, 231) in
  let s1 = rec(load_k(s0, 0), 1, 0, 194) in
  let s2 = rec(load_1(s1), 2, 0, 250) in
  let s3 = rec(load_1(s2), 3, 1, 0) in
  let s4 = rec(load_1(s3), 4, 1, 65) in
  let s5 = rec(w(load_1(s4), 0, 88), 5, 2, 231) in
  let s6 = rec(w(load_1(s5), 1, 88), 6, 2, 231) in
  rec(w(load_1(s6), 2, 88), 7, 2, 231);

fn g1b(s:ints) -> ints =
  let s0 = rec(w(load_1(s), 3, 0), 8, 3, 231) in
  let s1 = rec(w(load_1(s0), 3, 15), 9, 3, 231) in
  let s2 = rec(w(load_1(s1), 3, 17), 10, 3, 231) in
  let s3 = rec(w(load_1(s2), 27, 0), 11, 0, 231) in
  let s4 = rec(w(load_1(s3), 27, 127), 12, 0, 231) in
  let s5 = rec(w(load_1(s4), 27, 128), 13, 4, 231) in
  let s6 = rec(w(load_1(s5), 27, 255), 14, 4, 231) in
  rec(w(load_1(s6), 30, 65), 15, 5, 231);

// ---------- Group 2: Tests 16..29 (samples cap, attr, beats, channels, table OOB) ----------
fn g2a(s:ints) -> ints =
  let s0 = rec(w(load_1(s), 30, 255), 16, 5, 231) in
  let s1 = rec(w(load_1(s0), 31, 1), 17, 6, 231) in
  let s2 = rec(w(load_1(s1), 31, 255), 18, 6, 231) in
  let s3 = rec(w(load_1(s2), 32, 0), 19, 7, 231) in
  let s4 = rec(w(load_1(s3), 32, 1), 20, 0, 231) in
  let s5 = rec(w(load_1(s4), 32, 65), 21, 7, 231) in
  rec(w(load_1(s5), 33, 0), 22, 8, 231);

fn g2b(s:ints) -> ints =
  let s0 = rec(w(load_1(s), 33, 1), 23, 0, 231) in
  let s1 = rec(w(load_1(s0), 33, 32), 24, 0, 231) in
  let s2 = rec(w(load_1(s1), 33, 33), 25, 8, 231) in
  let s3 = rec(load_1(s2), 26, 9, 230) in
  let s4 = rec(load_1(s3), 27, 9, 193) in
  let s5 = rec(load_k(s4, 0), 28, 9, 193) in
  rec(load_k(s5, 64), 29, 0, 2562);

// ---------- Group 3: Tests 30..43 (sample descriptors: bit-31, finetune, vol, loop) ----------
fn g3a(s:ints) -> ints =
  let s0 = rec(w(load_1(s), 66 + 25, 128), 30, 10, 231) in
  let s1 = rec(w(load_1(s0), 66 + 29, 128), 31, 10, 231) in
  let s2 = rec(w(load_1(s1), 66 + 33, 128), 32, 10, 231) in
  let s3 = rec(w(load_1(s2), 66 + 34, 0), 33, 0, 231) in
  let s4 = rec(w(load_1(s3), 66 + 34, 15), 34, 0, 231) in
  let s5 = rec(w(load_1(s4), 66 + 34, 16), 35, 11, 231) in
  rec(w(load_1(s5), 66 + 35, 0), 36, 0, 231);

fn g3b(s:ints) -> ints =
  let s0 = rec(w(load_1(s), 66 + 35, 64), 37, 0, 231) in
  let s1 = rec(w(load_1(s0), 66 + 35, 65), 38, 12, 231) in
  let s2 = rec(wr_u32le(load_1(s1), 66 + 30, 0), 39, 0, 231) in
  let s3 = rec(wr_u32le(load_1(s2), 66 + 30, 1000), 40, 0, 231) in
  let s4 = rec(wr_u32le(load_1(s3), 66 + 30, 1001), 41, 13, 231) in
  let s5 = rec(wr_u32le(wr_u32le(load_1(s4), 66 + 26, 950), 66 + 30, 900), 42, 13, 231) in
  rec(w(load_k(s5, 64), 66 + 63 * 37 + 35, 65), 43, 12, 2562);

fn __l_sum_acc(s:ints, i:int, ok:int, p:int, ff:int, g1:int, g2:int, g3:int) -> ints =
  let np = p + ok in
  let nff = (ok == 0 && ff == 0) ? i + 1 : ff in
  let ng1 = g1 + (i < 16 ? ok : 0) in
  let ng2 = g2 + ((i >= 16 && i < 30) ? ok : 0) in
  let ng3 = g3 + (i >= 30 ? ok : 0) in
  w(w(w(w(w(s, 7937, np), 7939, nff), 7940, ng1), 7941, ng2), 7942, ng3);

fn sum_step(s:ints, i:int) -> ints =
  let ok = r(s, 7000 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = r(s, 7940) in
  let g2 = r(s, 7941) in
  let g3 = r(s, 7942) in
  __l_sum_acc(s, i, ok, p, ff, g1, g2, g3);

fn __l_fin(s:ints) -> ints =
  let p = r(s, 7937) in
  w(w(s, 7936, p == 44 ? 1 : 0), 7943, 1297370417);

fn main(s:ints) -> ints =
  let s0 = init_smp_tpl(init_hdr_tpl(s)) in
  let s1 = g1b(g1a(s0)) in
  let s2 = g2b(g2a(s1)) in
  let s3 = g3b(g3a(s2)) in
  let s4 = w(w(w(w(w(w(s3, 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s5 = iterate(sum_step, 44, s4) in
  __l_fin(s5);
