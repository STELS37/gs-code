// Autonomous deterministic Pure-GS zero-libc Commodore 2040/3040 .d67 CBM DOS 1.0 BAM verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active 256-byte track-18/sector-0 BAM/header block
//   s[1000]       : parser error code (0=OK)
//   s[2000..2255] : valid 256-byte .d67 BAM template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x44363731)
//
// Error codes:
//   0=OK, 1=trunc<256, 2=bad full-image size, 3=bad first_dir_track (!=18),
//   4=bad first_dir_sector (!=1), 5=bad dos_version (!=0x41), 6=nonzero unused_03,
//   7=BAM track free_sectors>21, 8=bad disk_name, 9=bad 0xA0 filler,
//   10=bad disk_id, 11=bad dos_type (!="2A")

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_is_pet_ok(b:int) -> int =
  ((b >= 32 && b <= 126) || b == 160) ? 1 : 0;

fn __l_chk_hdr(s:ints, buf_len:int, cs:int) -> ints =
  let s0 = w(s, 1000, buf_len < 256 ? 1 : 0) in
  let bad_sz = (cs == 1 && buf_len != 176640 && buf_len != 177330) ? 1 : 0 in
  let s1 = __l_set_err(s0, bad_sz == 1 ? 2 : 0) in
  let s2 = __l_set_err(s1, r(s1, 0) != 18 ? 3 : 0) in
  let s3 = __l_set_err(s2, r(s2, 1) != 1 ? 4 : 0) in
  let s4 = __l_set_err(s3, r(s3, 2) != 65 ? 5 : 0) in
  __l_set_err(s4, r(s4, 3) != 0 ? 6 : 0);

fn __l_bam_step(s:ints, trk:int) -> ints =
  let free = r(s, 4 + trk * 4) in
  __l_set_err(s, free > 21 ? 7 : 0);

fn __l_name_step(s:ints, i:int) -> ints =
  let b = r(s, 144 + i) in
  __l_set_err(s, __l_is_pet_ok(b) == 0 ? 8 : 0);

fn __l_chk_tail(s:ints) -> ints =
  let bad_f = (r(s, 160) != 160 || r(s, 161) != 160 || r(s, 164) != 160 ||
               r(s, 167) != 160 || r(s, 168) != 160 || r(s, 169) != 160 ||
               r(s, 170) != 160) ? 1 : 0 in
  let bad_id = (__l_is_pet_ok(r(s, 162)) == 0 || __l_is_pet_ok(r(s, 163)) == 0) ? 1 : 0 in
  let bad_dt = (r(s, 165) != 50 || r(s, 166) != 65) ? 1 : 0 in
  let s1 = __l_set_err(s, bad_f == 1 ? 9 : 0) in
  let s2 = __l_set_err(s1, bad_id == 1 ? 10 : 0) in
  __l_set_err(s2, bad_dt == 1 ? 11 : 0);

fn verify_d67(s:ints, buf_len:int, cs:int) -> ints =
  let s0 = __l_chk_hdr(s, buf_len, cs) in
  let s1 = iterate(__l_bam_step, 35, s0) in
  let s2 = iterate(__l_name_step, 16, s1) in
  __l_chk_tail(s2);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, 2000 + i, 0);
fn __l_init_bam(s:ints, i:int) -> ints = w(s, 2004 + i * 4, i < 17 ? 21 : i < 24 ? 20 : i < 30 ? 18 : 17);
fn __l_init_name(s:ints, i:int) -> ints = w(s, 2144 + i, i < 8 ? 67 + i : 160);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 256, s);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 256, s) in
  let s1 = w(w(w(s0, 2000, 18), 2001, 1), 2002, 65) in
  let s2 = iterate(__l_init_bam, 35, s1) in
  let s3 = iterate(__l_init_name, 16, s2) in
  let s4 = w(w(w(w(s3, 2160, 160), 2161, 160), 2162, 48), 2163, 49) in
  let s5 = w(w(w(s4, 2164, 160), 2165, 50), 2166, 65) in
  w(w(w(w(s5, 2167, 160), 2168, 160), 2169, 160), 2170, 160);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 9 ? w(s, 0, 17) :
  tid == 10 ? w(s, 0, 19) :
  tid == 11 ? w(s, 1, 0) :
  tid == 12 ? w(s, 1, 2) :
  tid == 13 ? w(s, 2, 66) :
  tid == 14 ? w(s, 2, 0) :
  tid == 15 ? w(s, 3, 1) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 4, 0) :
  tid == 17 ? w(s, 4, 21) :
  tid == 18 ? w(s, 4, 22) :
  tid == 19 ? w(s, 72, 255) :
  tid == 20 ? w(s, 140, 22) :
  tid == 21 ? w(s, 140, 17) :
  tid == 22 ? w(s, 144, 32) :
  tid == 23 ? w(s, 159, 160) :
  tid == 24 ? w(s, 144, 0) :
  tid == 25 ? w(s, 149, 10) :
  tid == 26 ? w(s, 159, 127) :
  tid == 27 ? w(s, 152, 159) :
  tid == 28 ? w(s, 152, 161) :
  tid == 29 ? w(s, 147, 126) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 30 ? w(s, 160, 32) :
  tid == 31 ? w(s, 161, 0) :
  tid == 32 ? w(s, 164, 32) :
  tid == 33 ? w(s, 167, 0) :
  tid == 34 ? w(s, 168, 255) :
  tid == 35 ? w(s, 169, 1) :
  tid == 36 ? w(s, 170, 32) :
  tid == 37 ? w(s, 162, 0) :
  tid == 38 ? w(s, 163, 127) :
  tid == 39 ? w(w(s, 162, 57), 163, 90) :
  tid == 40 ? w(s, 166, 66) :
  tid == 41 ? w(s, 165, 49) :
  tid == 42 ? w(s, 166, 67) :
  tid == 43 ? w(w(s, 165, 160), 166, 160) :
  s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 176640 :
  tid == 2 ? 177330 :
  tid == 3 ? 255 :
  tid == 4 ? 170 :
  tid == 5 ? 0 :
  tid == 6 ? 176639 :
  tid == 7 ? 174848 :
  tid == 8 ? 177331 :
  256;

fn __l_cs(tid:int) -> int =
  tid == 1 || tid == 2 || tid == 6 || tid == 7 || tid == 8 ? 1 : 0;

fn __l_exp(tid:int) -> int =
  tid >= 3 && tid <= 5 ? 1 :
  tid >= 6 && tid <= 8 ? 2 :
  tid == 9 || tid == 10 ? 3 :
  tid == 11 || tid == 12 ? 4 :
  tid == 13 || tid == 14 ? 5 :
  tid == 15 ? 6 :
  tid >= 18 && tid <= 20 ? 7 :
  tid >= 24 && tid <= 28 ? 8 :
  tid >= 30 && tid <= 36 ? 9 :
  tid == 37 || tid == 38 ? 10 :
  tid >= 40 && tid <= 43 ? 11 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_d67(s4, __l_len(tid), __l_cs(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1144403761);
