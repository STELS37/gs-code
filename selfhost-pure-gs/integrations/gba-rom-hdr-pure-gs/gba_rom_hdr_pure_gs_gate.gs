// Autonomous deterministic Pure-GS zero-libc Nintendo GBA 192-byte ROM header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active input byte buffer (0..255 per cell)
//   s[1000..1001] : parser state (1000: err, 1001: checksum sum)
//   s[2000..2191] : valid 192-byte GBA ROM header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x47424131)
//
// Error codes:
//   0=OK, 1=trunc<192, 2=bad ARM entry!=0xEA, 3=bad logo start (0x04..0x13),
//   4=bad logo end (0x98..0x9F), 5=bad title (0xA0..0xAB), 6=bad game code (0xAC..0xAF),
//   7=bad maker code (0xB0..0xB1), 8=fixed!=0x96, 9=unit!=0x00,
//   10=reserved 0xB5..0xBB!=0, 11=bad complement checksum (0xBD)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn wr4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a & 255), o + 1, b & 255), o + 2, c & 255), o + 3, d & 255);

fn is_alnum_u(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90)) ? 1 : 0;

fn is_title_ch(b:int) -> int =
  (b == 0 || b == 32 || is_alnum_u(b) == 1) ? 1 : 0;

fn __l_logo_start_ok(s:ints) -> int =
  (r(s, 4) == 36 && r(s, 5) == 255 && r(s, 6) == 174 && r(s, 7) == 81 &&
   r(s, 8) == 105 && r(s, 9) == 154 && r(s, 10) == 162 && r(s, 11) == 33 &&
   r(s, 12) == 61 && r(s, 13) == 132 && r(s, 14) == 130 && r(s, 15) == 10 &&
   r(s, 16) == 132 && r(s, 17) == 228 && r(s, 18) == 9 && r(s, 19) == 173) ? 1 : 0;

fn __l_logo_end_ok(s:ints) -> int =
  (r(s, 152) == 56 && r(s, 153) == 10 && r(s, 154) == 172 && r(s, 155) == 114 &&
   r(s, 156) == 33 && r(s, 157) == 212 && r(s, 158) == 248 && r(s, 159) == 7) ? 1 : 0;

fn __l_title_step(s:ints, i:int) -> ints =
  let err0 = r(s, 1000) in
  let bad = is_title_ch(r(s, 160 + i)) == 0 ? 1 : 0 in
  w(s, 1000, (err0 == 0 && bad == 1) ? 5 : err0);

fn __l_chk_step(s:ints, i:int) -> ints =
  w(s, 1001, r(s, 1001) + r(s, 160 + i));

fn __l_calc_chk(s:ints) -> ints =
  iterate(__l_chk_step, 29, w(s, 1001, 0));

fn __l_chk_val(s:ints) -> int =
  let sm = (r(s, 1001) + 25) & 255 in
  (256 - sm) & 255;

fn __l_codes_err(s:ints) -> int =
  (is_alnum_u(r(s, 172)) == 0 || is_alnum_u(r(s, 173)) == 0 ||
   is_alnum_u(r(s, 174)) == 0 || is_alnum_u(r(s, 175)) == 0) ? 6 :
  (is_alnum_u(r(s, 176)) == 0 || is_alnum_u(r(s, 177)) == 0) ? 7 :
  r(s, 178) != 150 ? 8 :
  r(s, 179) != 0 ? 9 :
  (r(s, 181) != 0 || r(s, 182) != 0 || r(s, 183) != 0 || r(s, 184) != 0 ||
   r(s, 185) != 0 || r(s, 186) != 0 || r(s, 187) != 0) ? 10 : 0;

fn verify_gba(s:ints, n:int) -> ints =
  let he =
    n < 192 ? 1 :
    r(s, 3) != 234 ? 2 :
    __l_logo_start_ok(s) == 0 ? 3 :
    __l_logo_end_ok(s) == 0 ? 4 : 0 in
  let s1 = iterate(__l_title_step, 12, w(s, 1000, he)) in
  let e1 = r(s1, 1000) in
  let e2 = e1 == 0 ? __l_codes_err(s1) : e1 in
  let s2 = __l_calc_chk(w(s1, 1000, e2)) in
  let e3 = r(s2, 1000) in
  let exp_chk = __l_chk_val(s2) in
  let e4 = (e3 == 0 && r(s2, 189) != exp_chk) ? 11 : e3 in
  w(s2, 1000, e4);

fn __l_fix_chk(s:ints) -> ints =
  let s1 = __l_calc_chk(s) in
  w(s1, 189, __l_chk_val(s1));

fn __l_zero_step(s:ints, i:int) -> ints = w(s, i, 0);
fn __l_copy_tpl_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn __l_init_logo_a(s:ints) -> ints =
  let s1 = wr4(s, 2004, 36, 255, 174, 81) in
  let s2 = wr4(s1, 2008, 105, 154, 162, 33) in
  let s3 = wr4(s2, 2012, 61, 132, 130, 10) in
  wr4(s3, 2016, 132, 228, 9, 173);

fn __l_init_logo_b(s:ints) -> ints =
  let s1 = wr4(s, 2152, 56, 10, 172, 114) in
  wr4(s1, 2156, 33, 212, 248, 7);

fn __l_init_meta(s:ints) -> ints =
  // ARM entry B, title="TEST", game="AGBE", maker="01", fixed=0x96, unit=0, ver=0
  let s1 = wr4(s, 2000, 46, 0, 0, 234) in
  let s2 = wr4(s1, 2160, 84, 69, 83, 84) in
  let s3 = wr4(s2, 2172, 65, 71, 66, 69) in
  w(w(w(s3, 2176, 48), 2177, 49), 2178, 150);

fn init_tpl(s:ints) -> ints =
  let s1 = __l_init_meta(__l_init_logo_b(__l_init_logo_a(s))) in
  let s2 = iterate(__l_copy_tpl_step, 192, s1) in
  let s3 = __l_calc_chk(s2) in
  w(s3, 2189, __l_chk_val(s3));

fn __l_load_tpl(s:ints) -> ints =
  let s1 = iterate(__l_zero_step, 200, s) in
  iterate(__l_copy_tpl_step, 192, s1);

fn __l_fill_title(s:ints, ch:int) -> ints =
  let s1 = wr4(s, 160, ch, ch, ch, ch) in
  let s2 = wr4(s1, 164, ch, ch, ch, ch) in
  wr4(s2, 168, ch, ch, ch, ch);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 2 ? __l_fix_chk(w(s, 188, 1)) :
  tid == 3 ? __l_fix_chk(__l_fill_title(s, 0)) :
  tid == 7 ? w(s, 3, 235) :
  tid == 8 ? w(s, 3, 0) :
  tid == 9 ? w(s, 4, 37) :
  tid == 10 ? w(s, 5, 254) :
  tid == 11 ? w(s, 19, 172) :
  tid == 12 ? w(s, 152, 57) :
  tid == 13 ? w(s, 155, 115) :
  tid == 14 ? w(s, 159, 8) :
  tid == 15 ? w(s, 160, 97) : s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 165, 7) :
  tid == 17 ? w(s, 171, 33) :
  tid == 18 ? __l_fix_chk(w(w(s, 160, 57), 161, 32)) :
  tid == 19 ? w(s, 172, 97) :
  tid == 20 ? w(s, 173, 0) :
  tid == 21 ? w(s, 175, 45) :
  tid == 22 ? __l_fix_chk(wr4(s, 172, 49, 50, 51, 52)) :
  tid == 23 ? w(s, 176, 122) :
  tid == 24 ? w(s, 177, 32) :
  tid == 25 ? __l_fix_chk(w(w(s, 176, 65), 177, 66)) :
  tid == 26 ? w(s, 178, 149) :
  tid == 27 ? w(s, 178, 0) :
  tid == 28 ? w(s, 179, 1) :
  tid == 29 ? w(s, 179, 128) : s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 181, 1) :
  tid == 31 ? w(s, 184, 1) :
  tid == 32 ? w(s, 187, 255) :
  tid == 33 ? __l_fix_chk(w(s, 180, 128)) :
  tid == 34 ? w(s, 189, (r(s, 189) + 1) & 255) :
  tid == 35 ? w(s, 189, (r(s, 189) + 255) & 255) :
  tid == 36 ? w(s, 189, r(s, 189) ^ 255) :
  tid == 37 ? w(s, 189, 0) :
  tid == 38 ? __l_fix_chk(w(s, 188, 255)) :
  tid == 39 ? __l_fix_chk(__l_fill_title(s, 32)) :
  tid == 40 ? __l_fix_chk(__l_fill_title(s, 90)) :
  tid == 41 ? w(s, 160, 65) :
  tid == 42 ? w(s, 188, 5) : s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 256 :
  tid == 4 ? 0 :
  tid == 5 ? 191 :
  tid == 6 ? 160 :
  tid == 43 ? 189 : 192;

fn __l_exp(tid:int) -> int =
  tid == 4 ? 1 : tid == 5 ? 1 : tid == 6 ? 1 : tid == 43 ? 1 :
  tid == 7 ? 2 : tid == 8 ? 2 :
  tid == 9 ? 3 : tid == 10 ? 3 : tid == 11 ? 3 :
  tid == 12 ? 4 : tid == 13 ? 4 : tid == 14 ? 4 :
  tid == 15 ? 5 : tid == 16 ? 5 : tid == 17 ? 5 :
  tid == 19 ? 6 : tid == 20 ? 6 : tid == 21 ? 6 :
  tid == 23 ? 7 : tid == 24 ? 7 :
  tid == 26 ? 8 : tid == 27 ? 8 :
  tid == 28 ? 9 : tid == 29 ? 9 :
  tid == 30 ? 10 : tid == 31 ? 10 : tid == 32 ? 10 :
  tid == 34 ? 11 : tid == 35 ? 11 : tid == 36 ? 11 : tid == 37 ? 11 :
  tid == 41 ? 11 : tid == 42 ? 11 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_gba(s4, __l_len(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1195524401);
