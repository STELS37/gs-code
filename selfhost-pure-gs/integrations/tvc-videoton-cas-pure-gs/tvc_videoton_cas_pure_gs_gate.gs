// Autonomous deterministic Pure-GS zero-libc Videoton TVC .cas 128-byte UPM header verifier.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..127]     : active 128-byte TVC .cas UPM header buffer
//   s[1000]       : parser error code (0=OK)
//   s[2000..2127] : valid 128-byte TVC .cas UPM header template
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, passed, 44, first_fail, 16, 14, 14, 0x54564331)
//
// Error codes:
//   0=OK, 1=trunc<128, 2=bad file_type (not 0x01/0x11), 3=bad copy_protect (not 0/1),
//   4=bad blocks_in_file (<1), 5=bad filename byte, 6=bad prog_type (not 0/1),
//   7=bad prog_length (<1), 8=prog_length overflow (>buf_len-128 in full mode),
//   9=bad autorun (not 0x00/0xFF), 10=bad version (>15)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn r_u16le(s:ints, o:int) -> int = r(s, o) + r(s, o + 1) * 256;
fn wr2(s:ints, o:int, v:int) -> ints = w(w(s, o, v & 255), o + 1, (v >> 8) & 255);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_chk_prefix(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 128 ? 1 : 0) in
  let ft = r(s0, 0) in
  let cp = r(s0, 1) in
  let blk = r_u16le(s0, 2) in
  let s1 = __l_set_err(s0, (ft != 1 && ft != 17) ? 2 : 0) in
  let s2 = __l_set_err(s1, (cp != 0 && cp != 1) ? 3 : 0) in
  __l_set_err(s2, blk < 1 ? 4 : 0);

fn __l_name_step(s:ints, i:int) -> ints =
  let b = r(s, 5 + i) in
  let bad = (b != 0 && (b < 32 || b > 126)) ? 1 : 0 in
  __l_set_err(s, bad == 1 ? 5 : 0);

fn __l_chk_prog(s:ints, buf_len:int, fm:int) -> ints =
  let pt = r(s, 17) in
  let pl = r_u16le(s, 18) in
  let ar = r(s, 20) in
  let ver = r(s, 21) in
  let s1 = __l_set_err(s, (pt != 0 && pt != 1) ? 6 : 0) in
  let s2 = __l_set_err(s1, pl < 1 ? 7 : 0) in
  let s3 = __l_set_err(s2, (fm == 1 && pl > buf_len - 128) ? 8 : 0) in
  let s4 = __l_set_err(s3, (ar != 0 && ar != 255) ? 9 : 0) in
  __l_set_err(s4, ver > 15 ? 10 : 0);

fn verify_tvc(s:ints, buf_len:int, fm:int) -> ints =
  let s0 = __l_chk_prefix(s, buf_len) in
  let s1 = iterate(__l_name_step, 12, s0) in
  __l_chk_prog(s1, buf_len, fm);

fn __l_zero_step(s:ints, i:int) -> ints = w(s, 2000 + i, 0);
fn __l_init_name(s:ints, i:int) -> ints = w(s, 2005 + i, i < 8 ? 84 + i : 32);
fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));
fn __l_load_tpl(s:ints) -> ints = iterate(__l_copy_step, 128, s);

fn init_tpl(s:ints) -> ints =
  let s0 = iterate(__l_zero_step, 128, s) in
  let s1 = w(w(wr2(s0, 2002, 1), 2000, 17), 2001, 0) in
  let s2 = w(s1, 2004, 128) in
  let s3 = iterate(__l_init_name, 12, s2) in
  let s4 = w(wr2(s3, 2018, 256), 2017, 1) in
  w(w(s4, 2020, 0), 2021, 1);

fn __l_mut_1(s:ints, tid:int) -> ints =
  tid == 1 ? wr2(wr2(w(w(s, 0, 1), 1, 1), 2, 4), 18, 1024) :
  tid == 2 ? w(w(w(s, 17, 0), 20, 255), 21, 15) :
  tid == 3 ? wr2(s, 18, 64) :
  tid == 7 ? w(s, 0, 0) :
  tid == 8 ? w(s, 0, 16) :
  tid == 9 ? w(s, 0, 255) :
  tid == 10 ? w(s, 1, 2) :
  tid == 11 ? w(s, 1, 255) :
  tid == 12 ? wr2(s, 2, 0) :
  tid == 13 ? wr2(s, 2, 1) :
  tid == 14 ? wr2(s, 2, 65535) :
  tid == 15 ? w(s, 0, 2) :
  s;

fn __l_mut_2(s:ints, tid:int) -> ints =
  tid == 16 ? w(s, 5, 10) :
  tid == 17 ? w(s, 10, 31) :
  tid == 18 ? w(s, 16, 127) :
  tid == 19 ? w(s, 8, 128) :
  tid == 20 ? w(s, 5, 32) :
  tid == 21 ? w(s, 16, 126) :
  tid == 22 ? w(s, 16, 0) :
  tid == 23 ? w(s, 17, 0) :
  tid == 24 ? w(s, 17, 1) :
  tid == 25 ? w(s, 17, 2) :
  tid == 26 ? w(s, 17, 255) :
  tid == 27 ? wr2(s, 18, 0) :
  tid == 28 ? wr2(s, 18, 1) :
  tid == 29 ? wr2(s, 18, 65535) :
  s;

fn __l_mut_3(s:ints, tid:int) -> ints =
  tid == 32 ? wr2(s, 18, 1000) :
  tid == 33 ? wr2(s, 18, 65535) :
  tid == 34 ? wr2(s, 18, 65535) :
  tid == 35 ? w(s, 20, 0) :
  tid == 36 ? w(s, 20, 255) :
  tid == 37 ? w(s, 20, 1) :
  tid == 38 ? w(s, 20, 254) :
  tid == 39 ? w(s, 21, 0) :
  tid == 40 ? w(s, 21, 15) :
  tid == 41 ? w(s, 21, 16) :
  tid == 42 ? w(s, 21, 255) :
  tid == 43 ? w(s, 4, 255) :
  s;

fn __l_len(tid:int) -> int =
  tid == 1 ? 1152 :
  tid == 3 ? 192 :
  tid == 4 ? 127 :
  tid == 5 ? 22 :
  tid == 6 ? 0 :
  tid == 30 ? 384 :
  tid == 31 ? 383 :
  tid == 33 ? 65662 :
  tid == 34 ? 65663 :
  128;

fn __l_fm(tid:int) -> int =
  tid == 1 || tid == 3 || (tid >= 30 && tid <= 34) ? 1 : 0;

fn __l_exp(tid:int) -> int =
  tid >= 4 && tid <= 6 ? 1 :
  (tid >= 7 && tid <= 9) || tid == 15 ? 2 :
  tid == 10 || tid == 11 ? 3 :
  tid == 12 ? 4 :
  tid >= 16 && tid <= 19 ? 5 :
  tid == 25 || tid == 26 ? 6 :
  tid == 27 ? 7 :
  tid == 31 || tid == 32 || tid == 33 ? 8 :
  tid == 37 || tid == 38 ? 9 :
  tid == 41 || tid == 42 ? 10 : 0;

fn __l_test_step(s:ints, tid:int) -> ints =
  let s1 = __l_load_tpl(s) in
  let s2 = __l_mut_1(s1, tid) in
  let s3 = __l_mut_2(s2, tid) in
  let s4 = __l_mut_3(s3, tid) in
  let s5 = verify_tvc(s4, __l_len(tid), __l_fm(tid)) in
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
  w(w(w(w(w(w(s3, 7936, overall), 7938, 44), 7940, 16), 7941, 14), 7942, 14), 7943, 1414939441);
