// Autonomous deterministic Pure-GS zero-libc Blizzard MoPaQ (.mpq v1/v2) header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..127]     : active input header byte buffer (0..255 per cell)
//   s[1000..1001] : parser state (1000: err)
//   s[2000..2043] : valid MPQ v1 32-byte header template (zero-padded to 44B)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x4D505131)
//
// Error codes:
//   0=OK, 1=trunc<32, 2=bad magic!="MPQ\x1A", 3=bit-31 set in u32 field,
//   4=bad format_version not 0..1, 5=bad header_size or v2 trunc<44,
//   6=archive_size OOB, 7=block_size>15, 8=hash_table_size not 1..4096,
//   9=hash_table_size not power of 2, 10=block_table_size not 1..4096,
//   11=hash_table OOB, 12=block_table OOB, 13=v2 nonzero hi offset

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16le(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;
fn r_u32le(s:ints, o:int) -> int =
  r(s, o) + r(s, o + 1) * 256 + r(s, o + 2) * 65536 + r(s, o + 3) * 16777216;
fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);
fn wr_u32le(s:ints, o:int, v:int) -> ints =
  wr4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn __l_bit31_bad(s:ints) -> int =
  (r(s, 7) >= 128 || r(s, 11) >= 128 || r(s, 19) >= 128 ||
   r(s, 23) >= 128 || r(s, 27) >= 128 || r(s, 31) >= 128) ? 1 : 0;

fn __l_v2_hi_bad(s:ints, ver:int) -> int =
  ver == 0 ? 0 :
  (r(s, 36) != 0 || r(s, 37) != 0 || r(s, 38) != 0 || r(s, 39) != 0 ||
   r_u16le(s, 40) != 0 || r_u16le(s, 42) != 0) ? 1 : 0;

fn __l_tbl_err(s:ints, hs:int, asz:int) -> int =
  let htp = r_u32le(s, 16) in
  let btp = r_u32le(s, 20) in
  let hts = r_u32le(s, 24) in
  let bts = r_u32le(s, 28) in
  let hsz = hts * 16 in
  let bsz = bts * 16 in
  (hts < 1 || hts > 4096) ? 8 :
  ((hts & (hts - 1)) != 0) ? 9 :
  (bts < 1 || bts > 4096) ? 10 :
  (htp < hs || hsz > asz || htp > asz - hsz) ? 11 :
  (btp < hs || bsz > asz || btp > asz - bsz) ? 12 : 0;

fn __l_mpq_err(s:ints, n:int) -> int =
  n < 32 ? 1 :
  (r(s, 0) != 77 || r(s, 1) != 80 || r(s, 2) != 81 || r(s, 3) != 26) ? 2 :
  __l_bit31_bad(s) == 1 ? 3 :
  let ver = r_u16le(s, 12) in
  let hs = r_u32le(s, 4) in
  let asz = r_u32le(s, 8) in
  let bshift = r_u16le(s, 14) in
  (ver != 0 && ver != 1) ? 4 :
  (ver == 0 && hs != 32) ? 5 :
  (ver == 1 && (hs != 44 || n < 44)) ? 5 :
  (asz < hs || asz > n) ? 6 :
  bshift > 15 ? 7 :
  let te = __l_tbl_err(s, hs, asz) in
  te != 0 ? te :
  __l_v2_hi_bad(s, ver) == 1 ? 13 : 0;

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn init_tpl(s:ints) -> ints =
  // "MPQ\x1A", hs=32, asz=128, ver=0, block_size=3, htp=32, btp=64, hts=2, bts=2
  let s1 = wr4(s, 2000, 77, 80, 81, 26) in
  let s2 = wr_u32le(s1, 2004, 32) in
  let s3 = wr_u32le(s2, 2008, 128) in
  let s4 = wr4(s3, 2012, 0, 0, 3, 0) in
  let s5 = wr_u32le(s4, 2016, 32) in
  let s6 = wr_u32le(s5, 2020, 64) in
  let s7 = wr_u32le(s6, 2024, 2) in
  wr_u32le(s7, 2028, 2);

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 64, s) in
  iterate(__l_copy_tpl_step, 44, s1);

fn __l_mk_v2(s:ints) -> ints =
  w(w(w(s, 4, 44), 12, 1), 16, 44);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? w(__l_mk_v2(s), 20, 76) :
  tid == 4 ? w(s, 0, 88) :
  tid == 5 ? w(s, 1, 88) :
  tid == 6 ? w(s, 2, 88) :
  tid == 7 ? w(s, 3, 27) :
  tid == 8 ? w(s, 7, 128) :
  tid == 9 ? w(s, 11, 128) :
  tid == 10 ? w(s, 19, 128) :
  tid == 11 ? w(s, 23, 128) :
  tid == 12 ? w(s, 27, 128) :
  tid == 13 ? w(s, 31, 128) :
  tid == 14 ? w(s, 12, 2) :
  tid == 15 ? w(s, 13, 1) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 4, 31) :
  tid == 17 ? w(s, 4, 44) :
  tid == 18 ? w(s, 12, 1) :
  tid == 19 ? w(__l_mk_v2(s), 20, 76) :
  tid == 20 ? wr_u32le(s, 8, 31) :
  tid == 21 ? wr_u32le(s, 8, 129) :
  tid == 22 ? wr_u32le(s, 8, 96) :
  tid == 23 ? w(s, 14, 16) :
  tid == 24 ? w(s, 14, 15) :
  tid == 25 ? wr_u32le(s, 24, 0) :
  tid == 26 ? wr_u32le(s, 24, 4097) :
  tid == 27 ? wr_u32le(s, 24, 3) :
  tid == 28 ? wr_u32le(s, 24, 6) :
  tid == 29 ? wr_u32le(s, 24, 1) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? wr_u32le(s, 28, 0) :
  tid == 31 ? wr_u32le(s, 28, 4097) :
  tid == 32 ? wr_u32le(s, 28, 1) :
  tid == 33 ? wr_u32le(wr_u32le(s, 8, 65600), 24, 4096) :
  tid == 34 ? wr_u32le(wr_u32le(s, 8, 65600), 28, 4096) :
  tid == 35 ? wr_u32le(s, 16, 31) :
  tid == 36 ? wr_u32le(s, 16, 97) :
  tid == 37 ? wr_u32le(s, 16, 96) :
  tid == 38 ? wr_u32le(s, 20, 16) :
  tid == 39 ? wr_u32le(s, 20, 97) :
  tid == 40 ? wr_u32le(s, 20, 96) :
  tid == 41 ? w(w(__l_mk_v2(s), 20, 76), 36, 1) :
  tid == 42 ? w(w(__l_mk_v2(s), 20, 76), 40, 1) :
  tid == 43 ? w(w(__l_mk_v2(s), 20, 76), 42, 1) : s;

fn __l_len(tid:int) -> int =
  tid == 2 ? 0 :
  tid == 3 ? 31 :
  tid == 19 ? 43 :
  tid == 22 ? 96 :
  tid == 33 ? 65600 :
  tid == 34 ? 65600 : 128;

fn __l_exp(tid:int) -> int =
  tid == 2 ? 1 : tid == 3 ? 1 :
  tid == 4 ? 2 : tid == 5 ? 2 : tid == 6 ? 2 : tid == 7 ? 2 :
  tid == 8 ? 3 : tid == 9 ? 3 : tid == 10 ? 3 : tid == 11 ? 3 : tid == 12 ? 3 : tid == 13 ? 3 :
  tid == 14 ? 4 : tid == 15 ? 4 :
  tid == 16 ? 5 : tid == 17 ? 5 : tid == 18 ? 5 : tid == 19 ? 5 :
  tid == 20 ? 6 : tid == 21 ? 6 :
  tid == 23 ? 7 :
  tid == 25 ? 8 : tid == 26 ? 8 :
  tid == 27 ? 9 : tid == 28 ? 9 :
  tid == 30 ? 10 : tid == 31 ? 10 :
  tid == 35 ? 11 : tid == 36 ? 11 :
  tid == 38 ? 12 : tid == 39 ? 12 :
  tid == 41 ? 13 : tid == 42 ? 13 : tid == 43 ? 13 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let got = __l_mpq_err(s4, __l_len(tid)) in
  let exp = __l_exp(tid) in
  let ok = got == exp ? 1 : 0 in
  w(w(s4, 7000 + tid, ok), 7100 + tid, got);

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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1297109297);
