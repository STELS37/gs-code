// Autonomous deterministic Pure-GS zero-libc Microsoft Animated Cursor (.ani) RIFF verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : active input byte buffer (0..255 per cell)
//   s[600..615]   : parser state
//     600: err (0=OK), 601: pos, 602: len, 603: chunk_cnt, 604: has_anih,
//     605: nFrames, 606: nSteps, 607: has_rate, 608: has_seq,
//     609: has_list_fram, 610: done, 611: fl, 612: jifRate,
//     613: seq_off, 614: seq_len, 615: rate_sz
//   s[1000..1067] : minimal valid 68-byte .ani template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, total=44, first_fail, g1, g2, g3, 0x41434F4E)
//
// Error codes:
//   0=OK, 1=trunc<12, 2=bad RIFF, 3=bad riff_size, 4=bad ACON,
//   5=chunk hdr trunc, 6=non-ASCII ID, 7=size/pad OOB or bit-31,
//   8=bad anih, 9=dup anih, 10=missing anih, 11=bad rate/seq,
//   12=chunk_cnt>24, 13=bad LIST<4

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn r_u32_ok(s:ints, o:int) -> int = r(s, o + 3) < 128 ? 1 : 0;
fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

fn is_ascii(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn id_ok(s:ints, o:int) -> int =
  (is_ascii(r(s, o)) == 1 && is_ascii(r(s, o + 1)) == 1 && is_ascii(r(s, o + 2)) == 1 && is_ascii(r(s, o + 3)) == 1) ? 1 : 0;

fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, o) == a && r(s, o + 1) == b && r(s, o + 2) == c && r(s, o + 3) == d) ? 1 : 0;

fn __l_rst_a(s:ints, n:int) -> ints =
  w(w(w(w(w(w(s, 600, 0), 601, 12), 602, n), 603, 0), 604, 0), 605, 0);
fn __l_rst_b(s:ints) -> ints =
  w(w(w(w(w(w(s, 606, 0), 607, 0), 608, 0), 609, 0), 610, 0), 611, 0);
fn __l_rst_c(s:ints) -> ints =
  w(w(w(w(s, 612, 0), 613, 0), 614, 0), 615, 0);
fn init_state(s:ints, n:int) -> ints = __l_rst_c(__l_rst_b(__l_rst_a(s, n)));

fn __l_hdr_err(s:ints, n:int) -> int =
  let bad_riff = eq4(s, 0, 82, 73, 70, 70) == 0 ? 1 : 0 in
  let bad_rsz = (r_u32_ok(s, 4) == 0 || r_u32le(s, 4) < 4 || r_u32le(s, 4) != (n - 8)) ? 1 : 0 in
  let bad_acon = eq4(s, 8, 65, 67, 79, 78) == 0 ? 1 : 0 in
  n < 12 ? 1 : (bad_riff == 1 ? 2 : (bad_rsz == 1 ? 3 : (bad_acon == 1 ? 4 : 0)));

fn __l_anih_err(s:ints, pay:int) -> int =
  let cb_ok = (r_u32_ok(s, pay) == 1 && r_u32le(s, pay) == 36) ? 1 : 0 in
  let nf_ok = (r_u32_ok(s, pay + 4) == 1 && r_u32le(s, pay + 4) >= 1 && r_u32le(s, pay + 4) <= 64) ? 1 : 0 in
  let ns_ok = (r_u32_ok(s, pay + 8) == 1 && r_u32le(s, pay + 8) >= 1 && r_u32le(s, pay + 8) <= 256) ? 1 : 0 in
  let jr_ok = (r_u32_ok(s, pay + 28) == 1 && r_u32le(s, pay + 28) >= 1) ? 1 : 0 in
  let fl_ok = (r_u32_ok(s, pay + 32) == 1 && r_u32le(s, pay + 32) <= 3) ? 1 : 0 in
  (cb_ok == 1 && nf_ok == 1 && ns_ok == 1 && jr_ok == 1 && fl_ok == 1) ? 0 : 8;

fn __l_chunk_err(s:ints, pos:int, n:int, cnt:int) -> int =
  cnt >= 24 ? 12 :
  pos + 8 > n ? 5 :
  id_ok(s, pos) == 0 ? 6 :
  r_u32_ok(s, pos + 4) == 0 ? 7 :
  let csz = r_u32le(s, pos + 4) in
  let pad = csz & 1 in
  let is_anih = eq4(s, pos, 97, 110, 105, 104) in
  let is_list = eq4(s, pos, 76, 73, 83, 84) in
  csz > (n - (pos + 8)) ? 7 :
  pad > (n - (pos + 8 + csz)) ? 7 :
  is_anih == 1 ? (r(s, 604) > 0 ? 9 : (csz != 36 ? 8 : __l_anih_err(s, pos + 8))) :
  (is_list == 1 && csz < 4) ? 13 : 0;

fn __l_apply_anih(s:ints, pos:int, pay:int) -> ints =
  let is_anih = eq4(s, pos, 97, 110, 105, 104) in
  let has_a = r(s, 604) + is_anih in
  let nf = is_anih == 1 ? r_u32le(s, pay + 4) : r(s, 605) in
  let ns = is_anih == 1 ? r_u32le(s, pay + 8) : r(s, 606) in
  let jr = is_anih == 1 ? r_u32le(s, pay + 28) : r(s, 612) in
  let fl = is_anih == 1 ? r_u32le(s, pay + 32) : r(s, 611) in
  w(w(w(w(w(s, 604, has_a), 605, nf), 606, ns), 612, jr), 611, fl);

fn __l_apply_rs(s:ints, pos:int, pay:int, csz:int) -> ints =
  let is_rate = eq4(s, pos, 114, 97, 116, 101) in
  let is_seq = eq4(s, pos, 115, 101, 113, 32) in
  let hr = r(s, 607) + is_rate in
  let hs = r(s, 608) + is_seq in
  let so = is_seq == 1 ? pay : r(s, 613) in
  let sl = is_seq == 1 ? csz : r(s, 614) in
  let rs = is_rate == 1 ? csz : r(s, 615) in
  w(w(w(w(w(s, 607, hr), 608, hs), 613, so), 614, sl), 615, rs);

fn __l_apply_pos(s:ints, pos:int, n:int, cnt:int) -> ints =
  let csz = r_u32le(s, pos + 4) in
  let pad = csz & 1 in
  let pay = pos + 8 in
  let npos = pay + csz + pad in
  let is_lf = (eq4(s, pos, 76, 73, 83, 84) == 1 && eq4(s, pay, 102, 114, 97, 109) == 1) ? 1 : 0 in
  let lf = is_lf == 1 ? 1 : r(s, 609) in
  let dn = npos == n ? 1 : 0 in
  w(w(w(w(s, 601, npos), 603, cnt + 1), 609, lf), 610, dn);

fn __l_apply_ok(s:ints, pos:int, n:int, cnt:int) -> ints =
  let csz = r_u32le(s, pos + 4) in
  let pay = pos + 8 in
  let s1 = __l_apply_anih(s, pos, pay) in
  let s2 = __l_apply_rs(s1, pos, pay, csz) in
  __l_apply_pos(s2, pos, n, cnt);

fn __l_walk_step(s:ints, i:int) -> ints =
  let done = r(s, 610) in
  let err0 = r(s, 600) in
  let pos = r(s, 601) in
  let n = r(s, 602) in
  let cnt = r(s, 603) in
  let skip = (done == 1 || err0 != 0 || pos >= n) ? 1 : 0 in
  let e0 = skip == 1 ? 0 : __l_chunk_err(s, pos, n, cnt) in
  skip == 1 ? w(s, 610, 1) :
  e0 != 0 ? w(w(s, 600, e0), 610, 1) :
  __l_apply_ok(s, pos, n, cnt);

fn __l_seq_step(s:ints, i:int) -> ints =
  let err = r(s, 600) in
  let hs = r(s, 608) in
  let ns = r(s, 606) in
  let so = r(s, 613) in
  let nf = r(s, 605) in
  let active = (err == 0 && hs == 1 && i < ns) ? 1 : 0 in
  let o = so + i * 4 in
  let bad = (active == 1 && (r_u32_ok(s, o) == 0 || r_u32le(s, o) >= nf)) ? 1 : 0 in
  w(s, 600, bad == 1 ? 11 : err);

fn __l_final_err(s:ints) -> int =
  let e0 = r(s, 600) in
  let ha = r(s, 604) in
  let hr = r(s, 607) in
  let hs = r(s, 608) in
  let ns = r(s, 606) in
  let sl = r(s, 614) in
  let rl = r(s, 615) in
  e0 != 0 ? e0 :
  ha == 0 ? 10 :
  ha > 1 ? 9 :
  (hs > 1 || hr > 1) ? 11 :
  (hs == 1 && sl != (ns * 4)) ? 11 :
  (hr == 1 && rl != (ns * 4)) ? 11 : 0;

fn __l_verify_tail(s:ints, fe:int) -> ints =
  let s1 = w(s, 600, fe) in
  fe != 0 ? s1 : iterate(__l_seq_step, 256, s1);

fn __l_verify_mid(s:ints, he:int) -> ints =
  let s1 = he != 0 ? w(w(s, 600, he), 610, 1) : iterate(__l_walk_step, 25, s) in
  let fe = __l_final_err(s1) in
  __l_verify_tail(s1, fe);

fn verify_ani(s:ints, n:int) -> ints =
  let s1 = init_state(s, n) in
  let he = __l_hdr_err(s1, n) in
  __l_verify_mid(s1, he);

// ---------- Template (68B valid .ani) ----------
fn init_tpl_a(s:ints) -> ints =
  wr_u32le(wr4(wr_u32le(wr4(s, 1000, 82, 73, 70, 70), 1004, 60), 1008, 65, 67, 79, 78), 1016, 36);
fn init_tpl_id(s:ints) -> ints =
  wr4(s, 1012, 97, 110, 105, 104);
fn init_tpl_b(s:ints) -> ints =
  wr_u32le(wr_u32le(wr_u32le(wr_u32le(wr_u32le(s, 1020, 36), 1024, 2), 1028, 2), 1032, 32), 1036, 32);
fn init_tpl_c(s:ints) -> ints =
  wr4(wr_u32le(wr4(wr_u32le(wr_u32le(wr_u32le(wr_u32le(s, 1040, 32), 1044, 1), 1048, 10), 1052, 3), 1056, 76, 73, 83, 84), 1060, 4), 1064, 102, 114, 97, 109);

fn cp_step(s:ints, i:int) -> ints = w(s, i, r(s, 1000 + i));
fn load_tpl(s:ints) -> ints = iterate(cp_step, 68, s);

fn rec(s:ints, tid:int, exp:int, n:int) -> ints =
  let s1 = verify_ani(s, n) in
  let got = r(s1, 600) in
  w(w(s1, 7000 + tid, got == exp ? 1 : 0), 7100 + tid, got);

fn add_rate(s:ints) -> ints =
  wr_u32le(wr_u32le(wr_u32le(wr4(wr_u32le(s, 4, 76), 68, 114, 97, 116, 101), 72, 8), 76, 10), 80, 12);
fn add_seq(s:ints, v0:int, v1:int) -> ints =
  wr_u32le(wr_u32le(wr_u32le(wr4(wr_u32le(s, 4, 76), 68, 115, 101, 113, 32), 72, 8), 76, v0), 80, v1);
fn add_junk(s:ints, sz:int, total:int) -> ints =
  wr_u32le(wr4(wr_u32le(s, 4, total - 8), 68, 74, 85, 78, 75), 72, sz);

fn junk_step(s:ints, i:int) -> ints =
  let o = 68 + i * 8 in
  wr_u32le(wr4(s, o, 74, 85, 78, 75), o + 4, 0);

// ---------- Group 1: Tests 0..15 ----------
fn g1a(s:ints) -> ints =
  let s0 = rec(load_tpl(s), 0, 0, 68) in
  let s1 = rec(wr_u32le(load_tpl(s0), 4, 48), 1, 0, 56) in
  let s2 = rec(add_junk(load_tpl(s1), 3, 80), 2, 0, 80) in
  let s3 = rec(add_junk(load_tpl(s2), 1, 78), 3, 0, 78) in
  let s4 = rec(load_tpl(s3), 4, 1, 0) in
  let s5 = rec(load_tpl(s4), 5, 1, 11) in
  let s6 = rec(w(load_tpl(s5), 0, 88), 6, 2, 68) in
  rec(wr_u32le(load_tpl(s6), 4, 59), 7, 3, 68);

fn g1b(s:ints) -> ints =
  let s0 = rec(wr_u32le(load_tpl(s), 4, 61), 8, 3, 68) in
  let s1 = rec(wr4(load_tpl(s0), 4, 60, 0, 0, 128), 9, 3, 68) in
  let s2 = rec(wr_u32le(load_tpl(s1), 4, 3), 10, 3, 12) in
  let s3 = rec(wr4(load_tpl(s2), 8, 87, 65, 86, 69), 11, 4, 68) in
  let s4 = rec(wr_u32le(load_tpl(s3), 4, 64), 12, 5, 72) in
  let s5 = rec(w(load_tpl(s4), 56, 1), 13, 6, 68) in
  let s6 = rec(w(load_tpl(s5), 59, 127), 14, 6, 68) in
  rec(wr_u32le(load_tpl(s6), 60, 5), 15, 7, 68);

// ---------- Group 2: Tests 16..29 ----------
fn g2a(s:ints) -> ints =
  let s0 = rec(add_junk(load_tpl(s), 3, 79), 16, 7, 79) in
  let s1 = rec(wr4(load_tpl(s0), 60, 4, 0, 0, 128), 17, 7, 68) in
  let s2 = rec(wr4(load_tpl(s1), 12, 74, 85, 78, 75), 18, 10, 68) in
  let s3 = wr_u32le(wr_u32le(wr_u32le(wr_u32le(wr_u32le(wr_u32le(wr_u32le(wr4(wr_u32le(load_tpl(s2), 4, 104), 68, 97, 110, 105, 104), 72, 36), 76, 36), 80, 2), 84, 2), 104, 10), 108, 3), 108, 3) in
  rec(s3, 19, 9, 112);

fn g2b(s:ints) -> ints =
  let s0 = rec(wr_u32le(load_tpl(s), 16, 35), 20, 8, 68) in
  let s1 = rec(wr_u32le(load_tpl(s0), 20, 32), 21, 8, 68) in
  let s2 = rec(wr_u32le(load_tpl(s1), 24, 0), 22, 8, 68) in
  let s3 = rec(wr_u32le(load_tpl(s2), 24, 65), 23, 8, 68) in
  let s4 = rec(wr_u32le(load_tpl(s3), 24, 64), 24, 0, 68) in
  let s5 = rec(wr_u32le(load_tpl(s4), 28, 0), 25, 8, 68) in
  let s6 = rec(wr_u32le(load_tpl(s5), 28, 257), 26, 8, 68) in
  let s7 = rec(wr_u32le(load_tpl(s6), 48, 0), 27, 8, 68) in
  let s8 = rec(wr_u32le(load_tpl(s7), 52, 4), 28, 8, 68) in
  rec(wr_u32le(load_tpl(s8), 52, 0), 29, 0, 68);

// ---------- Group 3: Tests 30..43 ----------
fn g3a(s:ints) -> ints =
  let s0 = rec(add_rate(load_tpl(s)), 30, 0, 84) in
  let s1 = rec(wr_u32le(wr_u32le(add_rate(load_tpl(s0)), 4, 72), 72, 4), 31, 11, 80) in
  let s2 = rec(wr_u32le(wr_u32le(add_rate(load_tpl(s1)), 4, 80), 72, 12), 32, 11, 88) in
  let s3 = rec(add_seq(load_tpl(s2), 0, 1), 33, 0, 84) in
  let s4 = rec(add_seq(load_tpl(s3), 0, 2), 34, 11, 84) in
  rec(wr4(add_seq(load_tpl(s4), 0, 0), 80, 0, 0, 0, 128), 35, 11, 84);

fn g3b(s:ints) -> ints =
  let s0 = rec(wr_u32le(wr_u32le(add_seq(load_tpl(s), 0, 1), 4, 72), 72, 4), 36, 11, 80) in
  let s1 = rec(wr_u32le(wr4(wr_u32le(add_seq(load_tpl(s0), 0, 1), 4, 92), 84, 115, 101, 113, 32), 88, 8), 37, 11, 100) in
  let s2 = rec(wr_u32le(wr4(wr_u32le(add_rate(load_tpl(s1)), 4, 92), 84, 114, 97, 116, 101), 88, 8), 38, 11, 100) in
  rec(wr_u32le(wr_u32le(load_tpl(s2), 4, 58), 60, 2), 39, 13, 66);

fn g3c(s:ints) -> ints =
  let s0 = rec(wr_u32le(iterate(junk_step, 22, load_tpl(s)), 4, 236), 40, 0, 244) in
  let s1 = rec(wr_u32le(iterate(junk_step, 23, load_tpl(s0)), 4, 244), 41, 12, 252) in
  let s2 = rec(wr_u32le(wr_u32le(wr4(wr_u32le(wr_u32le(load_tpl(s1), 28, 1), 4, 72), 68, 115, 101, 113, 32), 72, 4), 76, 1), 42, 0, 80) in
  let s3 = wr_u32le(wr_u32le(wr_u32le(wr4(wr_u32le(add_rate(wr_u32le(load_tpl(s2), 52, 1)), 4, 92), 84, 115, 101, 113, 32), 88, 8), 92, 1), 96, 0) in
  rec(s3, 43, 0, 100);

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
  w(w(s, 7936, p == 44 ? 1 : 0), 7943, 1094930254);

fn main(s:ints) -> ints =
  let s0 = init_tpl_c(init_tpl_b(init_tpl_id(init_tpl_a(s)))) in
  let s1 = g1b(g1a(s0)) in
  let s2 = g2b(g2a(s1)) in
  let s3 = g3c(g3b(g3a(s2))) in
  let s4 = w(w(w(w(w(w(s3, 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s5 = iterate(sum_step, 44, s4) in
  __l_fin(s5);
