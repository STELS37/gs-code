// Autonomous deterministic Pure-GS zero-libc DTS Coherent Acoustics (DCA) core syncframe verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..2047]    : active input byte buffer (0..255 per cell)
//   s[2100..2112] : parser state
//     2100: err, 2101: pos, 2102: len, 2103: frame_cnt,
//     2104: ftype, 2105: short, 2106: cpf, 2107: nblks,
//     2108: fsize, 2109: amode, 2110: sfreq, 2111: rate, 2112: done
//   s[2200..2215] : valid 16-byte DCA core header template (frame_bytes = 96)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, total=44, first_fail, g1, g2, g3, 0x44545343)
//
// Error codes:
//   0=OK, 1=trunc<16, 2=bad syncword, 3=bad NBLKS, 4=bad FSIZE,
//   5=bad AMODE, 6=bad SFREQ, 7=bad RATE, 8=frame OOB/trunc, 9=frame_cnt>16

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn __l_rst_a(s:ints, n:int) -> ints =
  w(w(w(w(w(w(s, 2100, 0), 2101, 0), 2102, n), 2103, 0), 2104, 0), 2105, 0);
fn __l_rst_b(s:ints) -> ints =
  w(w(w(w(w(w(w(s, 2106, 0), 2107, 0), 2108, 0), 2109, 0), 2110, 0), 2111, 0), 2112, 0);
fn init_state(s:ints, n:int) -> ints = __l_rst_b(__l_rst_a(s, n));

fn sync_ok(s:ints, p:int) -> int =
  (r(s, p) == 127 && r(s, p + 1) == 254 && r(s, p + 2) == 128 && r(s, p + 3) == 1) ? 1 : 0;

fn get_nblks(s:ints, p:int) -> int = ((r(s, p + 4) & 1) * 64) + ((r(s, p + 5) >> 2) & 63);
fn get_fsize(s:ints, p:int) -> int = ((r(s, p + 5) & 3) * 4096) + (r(s, p + 6) * 16) + ((r(s, p + 7) >> 4) & 15);
fn get_amode(s:ints, p:int) -> int = ((r(s, p + 7) & 15) * 4) + ((r(s, p + 8) >> 6) & 3);
fn get_sfreq(s:ints, p:int) -> int = (r(s, p + 8) >> 2) & 15;
fn get_rate(s:ints, p:int) -> int = ((r(s, p + 8) & 3) * 8) + ((r(s, p + 9) >> 5) & 7);

fn __l_frame_err(s:ints, p:int, n:int, cnt:int) -> int =
  cnt >= 16 ? 9 :
  p + 16 > n ? 1 :
  sync_ok(s, p) == 0 ? 2 :
  let nblks = get_nblks(s, p) in
  let fsize = get_fsize(s, p) in
  let amode = get_amode(s, p) in
  let sfreq = get_sfreq(s, p) in
  let rate = get_rate(s, p) in
  let fbytes = fsize + 1 in
  (nblks < 5 || nblks > 127) ? 3 :
  (fsize < 95 || fbytes > 16384) ? 4 :
  amode > 15 ? 5 :
  (sfreq == 0 || sfreq == 14 || sfreq == 15) ? 6 :
  rate > 29 ? 7 :
  (p + fbytes > n) ? 8 : 0;

fn __l_save_fields(s:ints, p:int) -> ints =
  let b4 = r(s, p + 4) in
  let ftype = (b4 >> 7) & 1 in
  let shrt = (b4 >> 2) & 31 in
  let cpf = (b4 >> 1) & 1 in
  let nblks = get_nblks(s, p) in
  let fsize = get_fsize(s, p) in
  w(w(w(w(w(s, 2104, ftype), 2105, shrt), 2106, cpf), 2107, nblks), 2108, fsize);

fn __l_save_fields2(s:ints, p:int, n:int, cnt:int) -> ints =
  let fbytes = get_fsize(s, p) + 1 in
  let npos = p + fbytes in
  let amode = get_amode(s, p) in
  let sfreq = get_sfreq(s, p) in
  let rate = get_rate(s, p) in
  let dn = npos == n ? 1 : 0 in
  w(w(w(w(w(w(s, 2109, amode), 2110, sfreq), 2111, rate), 2101, npos), 2103, cnt + 1), 2112, dn);

fn __l_apply_frame(s:ints, p:int, n:int, cnt:int) -> ints =
  let s1 = __l_save_fields(s, p) in
  __l_save_fields2(s1, p, n, cnt);

fn __l_walk_step(s:ints, i:int) -> ints =
  let done = r(s, 2112) in
  let err0 = r(s, 2100) in
  let p = r(s, 2101) in
  let n = r(s, 2102) in
  let cnt = r(s, 2103) in
  let skip = (done == 1 || err0 != 0 || p >= n) ? 1 : 0 in
  let e0 = skip == 1 ? 0 : __l_frame_err(s, p, n, cnt) in
  skip == 1 ? w(s, 2112, 1) :
  e0 != 0 ? w(w(s, 2100, e0), 2112, 1) :
  __l_apply_frame(s, p, n, cnt);

fn __l_verify_mid(s:ints, n:int) -> ints =
  n < 16 ? w(w(s, 2100, 1), 2112, 1) : iterate(__l_walk_step, 17, s);

fn verify_dca(s:ints, n:int) -> ints =
  let s1 = init_state(s, n) in
  __l_verify_mid(s1, n);

// ---------- Template (16B valid DCA core header, FSIZE=95 -> frame_bytes=96) ----------
fn init_tpl(s:ints) -> ints =
  let s1 = wr4(s, 2200, 127, 254, 128, 1) in
  let s2 = wr4(s1, 2204, 252, 124, 5, 242) in
  let s3 = wr4(s2, 2208, 118, 128, 0, 0) in
  wr4(s3, 2212, 0, 0, 0, 0);

fn zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn cp_tpl_step(s:ints, i:int, dst:int) -> ints = w(s, dst + i, r(s, 2200 + i));
fn load_hdr(s:ints, dst:int) -> ints = iterate(cp_tpl_step, 16, s, dst);

fn load_1(s:ints) -> ints = load_hdr(iterate(zero_step, 256, s), 0);
fn load_k_step(s:ints, i:int) -> ints = load_hdr(s, i * 96);
fn load_k(s:ints, k:int) -> ints = iterate(load_k_step, k, iterate(zero_step, 1728, s));

// Set 7-bit NBLKS at offset o
fn set_nblks(s:ints, o:int, v:int) -> ints =
  let b4 = (r(s, o + 4) & 254) | ((v >> 6) & 1) in
  let b5 = (r(s, o + 5) & 3) | ((v & 63) << 2) in
  w(w(s, o + 4, b4), o + 5, b5);

// Set 14-bit FSIZE at offset o
fn set_fsize(s:ints, o:int, v:int) -> ints =
  let b5 = (r(s, o + 5) & 252) | ((v >> 12) & 3) in
  let b6 = (v >> 4) & 255 in
  let b7 = (r(s, o + 7) & 15) | ((v & 15) << 4) in
  w(w(w(s, o + 5, b5), o + 6, b6), o + 7, b7);

// Set 6-bit AMODE at offset o
fn set_amode(s:ints, o:int, v:int) -> ints =
  let b7 = (r(s, o + 7) & 240) | ((v >> 2) & 15) in
  let b8 = (r(s, o + 8) & 63) | ((v & 3) << 6) in
  w(w(s, o + 7, b7), o + 8, b8);

// Set 4-bit SFREQ at offset o
fn set_sfreq(s:ints, o:int, v:int) -> ints =
  w(s, o + 8, (r(s, o + 8) & 195) | ((v & 15) << 2));

// Set 5-bit RATE at offset o
fn set_rate(s:ints, o:int, v:int) -> ints =
  let b8 = (r(s, o + 8) & 252) | ((v >> 3) & 3) in
  let b9 = (r(s, o + 9) & 31) | ((v & 7) << 5) in
  w(w(s, o + 8, b8), o + 9, b9);

fn rec(s:ints, tid:int, exp:int, n:int) -> ints =
  let s1 = verify_dca(s, n) in
  let got = r(s1, 2100) in
  w(w(s1, 7000 + tid, got == exp ? 1 : 0), 7100 + tid, got);

// ---------- Group 1: Tests 0..15 (framing, syncword, truncation, NBLKS) ----------
fn g1a(s:ints) -> ints =
  let s0 = rec(load_1(s), 0, 0, 96) in
  let s1 = rec(set_fsize(load_1(s0), 0, 127), 1, 0, 128) in
  let s2 = rec(load_1(s1), 2, 1, 0) in
  let s3 = rec(load_1(s2), 3, 1, 15) in
  let s4 = rec(w(load_1(s3), 0, 126), 4, 2, 96) in
  let s5 = rec(w(load_1(s4), 1, 255), 5, 2, 96) in
  let s6 = rec(w(load_1(s5), 2, 129), 6, 2, 96) in
  rec(w(load_1(s6), 3, 0), 7, 2, 96);

fn g1b(s:ints) -> ints =
  let s0 = rec(set_nblks(load_1(s), 0, 0), 8, 3, 96) in
  let s1 = rec(set_nblks(load_1(s0), 0, 4), 9, 3, 96) in
  let s2 = rec(set_nblks(load_1(s1), 0, 5), 10, 0, 96) in
  let s3 = rec(set_nblks(load_1(s2), 0, 64), 11, 0, 96) in
  let s4 = rec(set_nblks(load_1(s3), 0, 127), 12, 0, 96) in
  let s5 = rec(set_fsize(load_1(s4), 0, 0), 13, 4, 96) in
  let s6 = rec(set_fsize(load_1(s5), 0, 94), 14, 4, 96) in
  rec(set_fsize(load_1(s6), 0, 95), 15, 0, 96);

// ---------- Group 2: Tests 16..29 (AMODE, SFREQ, RATE) ----------
fn g2a(s:ints) -> ints =
  let s0 = rec(set_amode(load_1(s), 0, 0), 16, 0, 96) in
  let s1 = rec(set_amode(load_1(s0), 0, 15), 17, 0, 96) in
  let s2 = rec(set_amode(load_1(s1), 0, 16), 18, 5, 96) in
  let s3 = rec(set_amode(load_1(s2), 0, 63), 19, 5, 96) in
  let s4 = rec(set_sfreq(load_1(s3), 0, 0), 20, 6, 96) in
  let s5 = rec(set_sfreq(load_1(s4), 0, 1), 21, 0, 96) in
  rec(set_sfreq(load_1(s5), 0, 3), 22, 0, 96);

fn g2b(s:ints) -> ints =
  let s0 = rec(set_sfreq(load_1(s), 0, 8), 23, 0, 96) in
  let s1 = rec(set_sfreq(load_1(s0), 0, 13), 24, 0, 96) in
  let s2 = rec(set_sfreq(load_1(s1), 0, 14), 25, 6, 96) in
  let s3 = rec(set_sfreq(load_1(s2), 0, 15), 26, 6, 96) in
  let s4 = rec(set_rate(load_1(s3), 0, 0), 27, 0, 96) in
  let s5 = rec(set_rate(load_1(s4), 0, 29), 28, 0, 96) in
  rec(set_rate(load_1(s5), 0, 30), 29, 7, 96);

// ---------- Group 3: Tests 30..43 (RATE=31, bounds, chain walk, trailing, desync) ----------
fn g3a(s:ints) -> ints =
  let s0 = rec(set_rate(load_1(s), 0, 31), 30, 7, 96) in
  let s1 = rec(load_1(s0), 31, 8, 95) in
  let s2 = rec(load_1(s1), 32, 8, 16) in
  let s3 = rec(load_1(s2), 33, 1, 97) in
  let s4 = rec(load_1(s3), 34, 1, 111) in
  let s5 = rec(load_1(s4), 35, 2, 112) in
  rec(load_k(s5, 2), 36, 0, 192);

fn g3b(s:ints) -> ints =
  let s0 = rec(load_k(s, 4), 37, 0, 384) in
  let s1 = rec(w(load_k(s0, 2), 96, 0), 38, 2, 192) in
  let s2 = rec(set_sfreq(load_k(s1, 2), 96, 15), 39, 6, 192) in
  let s3 = rec(load_k(s2, 2), 40, 8, 191) in
  let s4 = rec(load_k(s3, 16), 41, 0, 1536) in
  let s5 = rec(load_k(s4, 17), 42, 9, 1632) in
  rec(set_fsize(load_1(s5), 0, 16383), 43, 8, 160);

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
  w(w(s, 7936, p == 44 ? 1 : 0), 7943, 1146377027);

fn main(s:ints) -> ints =
  let s0 = init_tpl(s) in
  let s1 = g1b(g1a(s0)) in
  let s2 = g2b(g2a(s1)) in
  let s3 = g3b(g3a(s2)) in
  let s4 = w(w(w(w(w(w(s3, 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s5 = iterate(sum_step, 44, s4) in
  __l_fin(s5);
