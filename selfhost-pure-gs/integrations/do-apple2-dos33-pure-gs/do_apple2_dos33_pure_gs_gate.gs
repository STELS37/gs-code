// Autonomous deterministic Pure-GS zero-libc Apple II DOS 3.3 .do/.dsk 256-byte VTOC verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active 256-byte VTOC sector (track 17, sector 0)
//   s[1000]       : parser error code (0=OK)
//   s[2000..2255] : valid 256-byte DOS 3.3 VTOC template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x444F3333)
//
// Error codes:
//   0=OK, 1=trunc<256, 2=unused0!=0, 3=bad tracks_per_disk (not 35..50),
//   4=bad sectors_per_track (not 13/16), 5=bad bytes_per_sector (!=256),
//   6=bad first_cat_track, 7=bad first_cat_sector, 8=bad dos_version (not 1..3),
//   9=bad volume_num (not 1..254), 10=bad max_ts_pairs (!=122),
//   11=bad alloc_direction (not 1/255), 12=bad last_alloc_track

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16le(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_chk_geom(s:ints) -> ints =
  let tpd = r(s, 52) in
  let spt = r(s, 53) in
  let bps = r_u16le(s, 54) in
  let s1 = __l_set_err(s, (tpd < 35 || tpd > 50) ? 3 : 0) in
  let s2 = __l_set_err(s1, (spt != 13 && spt != 16) ? 4 : 0) in
  __l_set_err(s2, bps != 256 ? 5 : 0);

fn __l_chk_cat(s:ints) -> ints =
  let tpd = r(s, 52) in
  let spt = r(s, 53) in
  let ct = r(s, 1) in
  let cs = r(s, 2) in
  let s1 = __l_set_err(s, (ct < 1 || ct >= tpd) ? 6 : 0) in
  __l_set_err(s1, cs >= spt ? 7 : 0);

fn __l_chk_meta(s:ints) -> ints =
  let dv = r(s, 3) in
  let vol = r(s, 6) in
  let mtp = r(s, 39) in
  let tpd = r(s, 52) in
  let lat = r(s, 48) in
  let ad = r(s, 49) in
  let s1 = __l_set_err(s, (dv < 1 || dv > 3) ? 8 : 0) in
  let s2 = __l_set_err(s1, (vol < 1 || vol > 254) ? 9 : 0) in
  let s3 = __l_set_err(s2, mtp != 122 ? 10 : 0) in
  let s4 = __l_set_err(s3, (ad != 1 && ad != 255) ? 11 : 0) in
  __l_set_err(s4, lat >= tpd ? 12 : 0);

fn verify_vtoc(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 256 ? 1 : 0) in
  let s1 = __l_set_err(s0, r(s0, 0) != 0 ? 2 : 0) in
  let s2 = __l_chk_geom(s1) in
  let s3 = __l_chk_cat(s2) in
  __l_chk_meta(s3);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, 2000 + i, 0);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 256, s);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 256, s) in
  let s1 = w(w(w(s0, 2001, 17), 2002, 15), 2003, 3) in
  let s2 = w(w(s1, 2006, 254), 2039, 122) in
  let s3 = w(w(s2, 2048, 17), 2049, 255) in
  w(w(w(s3, 2052, 35), 2053, 16), 2055, 1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(w(w(s, 2, 12), 3, 2), 53, 13) :
  tid == 2 ? w(w(w(s, 1, 49), 48, 49), 52, 50) :
  tid == 3 ? w(s, 49, 1) :
  tid == 7 ? w(s, 0, 1) :
  tid == 8 ? w(s, 0, 255) :
  tid == 9 ? w(s, 52, 34) :
  tid == 10 ? w(s, 52, 51) :
  tid == 11 ? w(s, 52, 0) :
  tid == 12 ? w(s, 53, 0) :
  tid == 13 ? w(s, 53, 15) :
  tid == 14 ? w(w(s, 54, 0), 55, 2) :
  tid == 15 ? w(w(s, 54, 0), 55, 0) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 1, 0) :
  tid == 17 ? w(s, 1, 35) :
  tid == 18 ? w(s, 1, 1) :
  tid == 19 ? w(s, 1, 34) :
  tid == 20 ? w(s, 2, 16) :
  tid == 21 ? w(w(s, 2, 13), 53, 13) :
  tid == 22 ? w(s, 2, 0) :
  tid == 23 ? w(s, 3, 0) :
  tid == 24 ? w(s, 3, 4) :
  tid == 25 ? w(s, 3, 1) :
  tid == 26 ? w(s, 6, 0) :
  tid == 27 ? w(s, 6, 255) :
  tid == 28 ? w(s, 6, 1) :
  tid == 29 ? w(s, 6, 254) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 39, 0) :
  tid == 31 ? w(s, 39, 121) :
  tid == 32 ? w(s, 39, 123) :
  tid == 33 ? w(s, 39, 255) :
  tid == 34 ? w(s, 49, 0) :
  tid == 35 ? w(s, 49, 2) :
  tid == 36 ? w(s, 49, 254) :
  tid == 37 ? w(s, 49, 255) :
  tid == 38 ? w(s, 48, 35) :
  tid == 39 ? w(s, 48, 255) :
  tid == 40 ? w(s, 48, 0) :
  tid == 41 ? w(s, 48, 34) :
  tid == 43 ? w(w(s, 54, 255), 55, 0) :
  s;

fn __l_len(tid:int) -> int =
  tid == 4 ? 255 :
  tid == 5 ? 56 :
  tid == 6 ? 0 :
  tid == 42 ? 143360 :
  256;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 6 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 :
  tid == 9 ? 3 : tid == 10 ? 3 : tid == 11 ? 3 :
  tid == 12 ? 4 : tid == 13 ? 4 :
  tid == 14 ? 5 : tid == 15 ? 5 :
  tid == 16 ? 6 : tid == 17 ? 6 :
  tid == 20 ? 7 : tid == 21 ? 7 :
  tid == 23 ? 8 : tid == 24 ? 8 :
  tid == 26 ? 9 : tid == 27 ? 9 :
  tid >= 30 && tid <= 33 ? 10 :
  tid >= 34 && tid <= 36 ? 11 :
  tid == 38 ? 12 : tid == 39 ? 12 :
  tid == 43 ? 5 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_vtoc(s4, __l_len(tid)) in
  let got = r(s5, 1000) in
  let exp = __l_exp(tid) in
  let ok = got == exp ? 1 : 0 in
  w(w(s5, 7000 + tid, ok), 7100 + tid, got);

fn __l_sum_step(s:ints, tid:int) -> ints =
  let ok = r(s, 7000 + tid) in
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let ff2 = (ok == 0 && ff == 0) ? tid + 1 : ff in
  w(w(s, 7937, passed + ok), 7939, ff2);

fn main(s:ints) -> ints =
  let s0 = init_tpl(s) in
  let s1 = iterate(__l_test_step, 44, s0) in
  let s2 = w(w(s1, 7937, 0), 7939, 0) in
  let s3 = iterate(__l_sum_step, 44, s2) in
  let passed = r(s3, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1146041139);
