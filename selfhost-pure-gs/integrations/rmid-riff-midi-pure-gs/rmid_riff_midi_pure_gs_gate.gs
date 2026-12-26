// Autonomous deterministic Pure-GS zero-libc Microsoft RIFF MIDI (.rmi) verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : active input byte buffer (0..255 per cell)
//   s[600..615]   : parser state
//     600: err (0=OK), 601: pos, 602: len, 603: chunk_cnt, 604: has_data,
//     605: data_off, 606: data_sz, 607: has_info, 608: midi_fmt,
//     609: midi_trk, 610: done, 611: midi_div, 612: reserved
//   s[1000..1033] : minimal valid 34-byte .rmi template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, total=44, first_fail, g1, g2, g3, 0x524D4944)
//
// Error codes:
//   0=OK, 1=trunc<12, 2=bad RIFF, 3=bad riff_size, 4=bad RMID,
//   5=chunk hdr trunc, 6=non-ASCII ID, 7=size/pad OOB or bit-31,
//   8=dup data, 9=missing data, 10=data<14, 11=bad MThd,
//   12=bad hdr_len, 13=bad fmt/trk/div, 14=chunk_cnt>16, 15=bad LIST<4

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn wr_u32be(s:ints, o:int, v:int) -> ints =
  wr4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn wr_u16be(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);

fn r_u32le_ok(s:ints, o:int) -> int = r(s, o + 3) < 128 ? 1 : 0;
fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;

fn r_u32be_ok(s:ints, o:int) -> int = r(s, o) < 128 ? 1 : 0;
fn r_u32be(s:ints, o:int) -> int =
  r(s, o) * 16777216 + r(s, o + 1) * 65536 + r(s, o + 2) * 256 + r(s, o + 3);

fn r_u16be(s:ints, o:int) -> int =
  r(s, o) * 256 + r(s, o + 1);

fn is_ascii(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn id_ok(s:ints, o:int) -> int =
  (is_ascii(r(s, o)) == 1 && is_ascii(r(s, o + 1)) == 1 && is_ascii(r(s, o + 2)) == 1 && is_ascii(r(s, o + 3)) == 1) ? 1 : 0;

fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, o) == a && r(s, o + 1) == b && r(s, o + 2) == c && r(s, o + 3) == d) ? 1 : 0;

fn __l_rst_a(s:ints, n:int) -> ints =
  w(w(w(w(w(w(s, 600, 0), 601, 12), 602, n), 603, 0), 604, 0), 605, 0);
fn __l_rst_b(s:ints) -> ints =
  w(w(w(w(w(w(s, 606, 0), 607, 0), 608, 0), 609, 0), 610, 0), 611, 0);
fn init_state(s:ints, n:int) -> ints = __l_rst_b(__l_rst_a(s, n));

fn __l_hdr_err(s:ints, n:int) -> int =
  let bad_riff = eq4(s, 0, 82, 73, 70, 70) == 0 ? 1 : 0 in
  let bad_rsz = (r_u32le_ok(s, 4) == 0 || r_u32le(s, 4) < 4 || r_u32le(s, 4) != (n - 8)) ? 1 : 0 in
  let bad_rmid = eq4(s, 8, 82, 77, 73, 68) == 0 ? 1 : 0 in
  n < 12 ? 1 : (bad_riff == 1 ? 2 : (bad_rsz == 1 ? 3 : (bad_rmid == 1 ? 4 : 0)));

fn __l_midi_err(s:ints, pay:int, csz:int) -> int =
  csz < 14 ? 10 :
  eq4(s, pay, 77, 84, 104, 100) == 0 ? 11 :
  (r_u32be_ok(s, pay + 4) == 0 || r_u32be(s, pay + 4) != 6) ? 12 :
  let fmt = r_u16be(s, pay + 8) in
  let trk = r_u16be(s, pay + 10) in
  let div = r_u16be(s, pay + 12) in
  (fmt > 2 || trk < 1 || trk > 64 || (fmt == 0 && trk != 1) || div < 1) ? 13 : 0;

fn __l_chunk_err(s:ints, pos:int, n:int, cnt:int) -> int =
  cnt >= 16 ? 14 :
  pos + 8 > n ? 5 :
  id_ok(s, pos) == 0 ? 6 :
  r_u32le_ok(s, pos + 4) == 0 ? 7 :
  let csz = r_u32le(s, pos + 4) in
  let pad = csz & 1 in
  let is_data = eq4(s, pos, 100, 97, 116, 97) in
  let is_list = eq4(s, pos, 76, 73, 83, 84) in
  csz > (n - (pos + 8)) ? 7 :
  pad > (n - (pos + 8 + csz)) ? 7 :
  is_data == 1 ? (r(s, 604) > 0 ? 8 : __l_midi_err(s, pos + 8, csz)) :
  (is_list == 1 && csz < 4) ? 15 : 0;

fn __l_apply_data(s:ints, pos:int, pay:int, csz:int) -> ints =
  let is_data = eq4(s, pos, 100, 97, 116, 97) in
  let hd = r(s, 604) + is_data in
  let dof = is_data == 1 ? pay : r(s, 605) in
  let dsz = is_data == 1 ? csz : r(s, 606) in
  w(w(w(s, 604, hd), 605, dof), 606, dsz);

fn __l_apply_midi(s:ints, pos:int, pay:int) -> ints =
  let is_data = eq4(s, pos, 100, 97, 116, 97) in
  let fmt = is_data == 1 ? r_u16be(s, pay + 8) : r(s, 608) in
  let trk = is_data == 1 ? r_u16be(s, pay + 10) : r(s, 609) in
  let div = is_data == 1 ? r_u16be(s, pay + 12) : r(s, 611) in
  w(w(w(s, 608, fmt), 609, trk), 611, div);

fn __l_apply_pos(s:ints, pos:int, n:int, cnt:int) -> ints =
  let csz = r_u32le(s, pos + 4) in
  let pad = csz & 1 in
  let pay = pos + 8 in
  let npos = pay + csz + pad in
  let is_li = (eq4(s, pos, 76, 73, 83, 84) == 1 && eq4(s, pay, 73, 78, 70, 79) == 1) ? 1 : 0 in
  let hi = is_li == 1 ? 1 : r(s, 607) in
  let dn = npos == n ? 1 : 0 in
  w(w(w(w(s, 601, npos), 603, cnt + 1), 607, hi), 610, dn);

fn __l_apply_ok(s:ints, pos:int, n:int, cnt:int) -> ints =
  let csz = r_u32le(s, pos + 4) in
  let pay = pos + 8 in
  let s1 = __l_apply_data(s, pos, pay, csz) in
  let s2 = __l_apply_midi(s1, pos, pay) in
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

fn __l_final_err(s:ints) -> int =
  let e0 = r(s, 600) in
  let hd = r(s, 604) in
  e0 != 0 ? e0 : (hd == 0 ? 9 : (hd > 1 ? 8 : 0));

fn __l_verify_mid(s:ints, he:int) -> ints =
  let s1 = he != 0 ? w(w(s, 600, he), 610, 1) : iterate(__l_walk_step, 17, s) in
  let fe = __l_final_err(s1) in
  w(s1, 600, fe);

fn verify_rmi(s:ints, n:int) -> ints =
  let s1 = init_state(s, n) in
  let he = __l_hdr_err(s1, n) in
  __l_verify_mid(s1, he);

// ---------- Template (34B valid .rmi) ----------
fn init_tpl_a(s:ints) -> ints =
  wr_u32le(wr4(wr_u32le(wr4(s, 1000, 82, 73, 70, 70), 1004, 26), 1008, 82, 77, 73, 68), 1016, 14);
fn init_tpl_id(s:ints) -> ints =
  wr4(s, 1012, 100, 97, 116, 97);
fn init_tpl_b(s:ints) -> ints =
  wr_u16be(wr_u16be(wr_u16be(wr_u32be(wr4(s, 1020, 77, 84, 104, 100), 1024, 6), 1028, 1), 1030, 2), 1032, 480);

fn cp_step(s:ints, i:int) -> ints = w(s, i, r(s, 1000 + i));
fn load_tpl(s:ints) -> ints = iterate(cp_step, 34, s);

fn rec(s:ints, tid:int, exp:int, n:int) -> ints =
  let s1 = verify_rmi(s, n) in
  let got = r(s1, 600) in
  w(w(s1, 7000 + tid, got == exp ? 1 : 0), 7100 + tid, got);

fn add_info(s:ints, sz:int, total:int) -> ints =
  wr4(wr_u32le(wr4(wr_u32le(s, 4, total - 8), 34, 76, 73, 83, 84), 38, sz), 42, 73, 78, 70, 79);

fn add_junk(s:ints, sz:int, total:int) -> ints =
  wr_u32le(wr4(wr_u32le(s, 4, total - 8), 34, 74, 85, 78, 75), 38, sz);

fn junk_step(s:ints, i:int) -> ints =
  let o = 34 + i * 8 in
  wr_u32le(wr4(s, o, 74, 85, 78, 75), o + 4, 0);

// ---------- Group 1: Tests 0..15 (RIFF/RMID framing & padding) ----------
fn g1a(s:ints) -> ints =
  let s0 = rec(load_tpl(s), 0, 0, 34) in
  let s1 = rec(add_info(load_tpl(s0), 4, 46), 1, 0, 46) in
  let s2 = rec(add_info(load_tpl(s1), 5, 48), 2, 0, 48) in
  let s3 = rec(add_junk(load_tpl(s2), 3, 46), 3, 0, 46) in
  let s4 = rec(add_junk(load_tpl(s3), 1, 44), 4, 0, 44) in
  let s5 = rec(add_junk(load_tpl(s4), 0, 42), 5, 0, 42) in
  let s6 = rec(load_tpl(s5), 6, 1, 0) in
  rec(load_tpl(s6), 7, 1, 11);

fn g1b(s:ints) -> ints =
  let s0 = rec(w(load_tpl(s), 0, 88), 8, 2, 34) in
  let s1 = rec(wr_u32le(load_tpl(s0), 4, 25), 9, 3, 34) in
  let s2 = rec(wr_u32le(load_tpl(s1), 4, 27), 10, 3, 34) in
  let s3 = rec(wr4(load_tpl(s2), 4, 26, 0, 0, 128), 11, 3, 34) in
  let s4 = rec(wr_u32le(load_tpl(s3), 4, 3), 12, 3, 12) in
  let s5 = rec(wr4(load_tpl(s4), 8, 87, 65, 86, 69), 13, 4, 34) in
  let s6 = rec(wr_u32le(load_tpl(s5), 4, 30), 14, 5, 38) in
  rec(w(load_tpl(s6), 12, 1), 15, 6, 34);

// ---------- Group 2: Tests 16..29 (bounds, data uniqueness, MThd/hdr_len) ----------
fn g2a(s:ints) -> ints =
  let s0 = rec(w(load_tpl(s), 15, 127), 16, 6, 34) in
  let s1 = rec(wr_u32le(load_tpl(s0), 16, 15), 17, 7, 34) in
  let s2 = rec(wr4(load_tpl(s1), 16, 14, 0, 0, 128), 18, 7, 34) in
  let s3 = rec(add_junk(load_tpl(s2), 3, 45), 19, 7, 45) in
  let s4 = rec(wr4(load_tpl(s3), 12, 74, 85, 78, 75), 20, 9, 34) in
  let s5 = wr_u16be(wr_u16be(wr_u16be(wr_u32be(wr4(wr_u32le(wr4(wr_u32le(load_tpl(s4), 4, 48), 34, 100, 97, 116, 97), 38, 14), 42, 77, 84, 104, 100), 46, 6), 50, 1), 52, 2), 54, 480) in
  rec(s5, 21, 8, 56);

fn g2b(s:ints) -> ints =
  let s0 = rec(wr_u32le(load_tpl(s), 16, 13), 22, 10, 34) in
  let s1 = rec(wr_u32le(wr_u32le(load_tpl(s0), 4, 12), 16, 0), 23, 10, 20) in
  let s2 = rec(w(load_tpl(s1), 20, 88), 24, 11, 34) in
  let s3 = rec(w(load_tpl(s2), 23, 101), 25, 11, 34) in
  let s4 = rec(wr_u32be(load_tpl(s3), 24, 5), 26, 12, 34) in
  let s5 = rec(wr_u32be(load_tpl(s4), 24, 7), 27, 12, 34) in
  let s6 = rec(wr4(load_tpl(s5), 24, 128, 0, 0, 6), 28, 12, 34) in
  rec(wr_u32le(wr4(wr_u32le(load_tpl(s6), 4, 36), 34, 76, 73, 83, 84), 38, 2), 29, 15, 44);

// ---------- Group 3: Tests 30..43 (MIDI format/tracks/division, chunk count cap) ----------
fn g3a(s:ints) -> ints =
  let s0 = rec(wr_u16be(wr_u16be(load_tpl(s), 28, 0), 30, 1), 30, 0, 34) in
  let s1 = rec(wr_u16be(wr_u16be(load_tpl(s0), 28, 0), 30, 2), 31, 13, 34) in
  let s2 = rec(wr_u16be(load_tpl(s1), 28, 2), 32, 0, 34) in
  let s3 = rec(wr_u16be(load_tpl(s2), 28, 3), 33, 13, 34) in
  let s4 = rec(wr_u16be(load_tpl(s3), 30, 0), 34, 13, 34) in
  let s5 = rec(wr_u16be(load_tpl(s4), 30, 1), 35, 0, 34) in
  rec(wr_u16be(load_tpl(s5), 30, 64), 36, 0, 34);

fn g3b(s:ints) -> ints =
  let s0 = rec(wr_u16be(load_tpl(s), 30, 65), 37, 13, 34) in
  let s1 = rec(wr_u16be(load_tpl(s0), 32, 0), 38, 13, 34) in
  let s2 = rec(wr_u16be(load_tpl(s1), 32, 1), 39, 0, 34) in
  let s3 = rec(wr_u16be(load_tpl(s2), 32, 32767), 40, 0, 34) in
  let s4 = rec(wr_u16be(load_tpl(s3), 32, 32768), 41, 0, 34) in
  let s5 = rec(wr_u32le(iterate(junk_step, 15, load_tpl(s4)), 4, 146), 42, 0, 154) in
  rec(wr_u32le(iterate(junk_step, 16, load_tpl(s5)), 4, 154), 43, 14, 162);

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
  w(w(s, 7936, p == 44 ? 1 : 0), 7943, 1380796740);

fn main(s:ints) -> ints =
  let s0 = init_tpl_b(init_tpl_id(init_tpl_a(s))) in
  let s1 = g1b(g1a(s0)) in
  let s2 = g2b(g2a(s1)) in
  let s3 = g3b(g3a(s2)) in
  let s4 = w(w(w(w(w(w(s3, 7937, 0), 7938, 44), 7939, 0), 7940, 0), 7941, 0), 7942, 0) in
  let s5 = iterate(sum_step, 44, s4) in
  __l_fin(s5);
