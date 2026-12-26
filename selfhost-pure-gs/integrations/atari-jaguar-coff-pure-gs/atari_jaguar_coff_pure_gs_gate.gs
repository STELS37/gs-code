// Autonomous deterministic Pure-GS zero-libc Atari Jaguar COFF (.cof) header validator.
// Strict linear s:ints: no recursion, no nested iterate, single-use bindings.
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..255]     : active COFF input byte buffer (big-endian MC68K/Jaguar)
//   s[1000]       : parser error code (0=OK)
//   s[2000..2255] : valid 128-byte template (20B header + 28B opt + 2x40B sections)
//   s[7000..7043] : per-test PASS (1) / FAIL (0)
//   s[7100..7143] : per-test actual error code
//   s[7936..7943] : summary ABI (overall_ok, 44, passed, failed, 16, 14, 14, 0x4A434F46)
//
// Error codes:
//   0=OK, 1=trunc<20, 2=bad f_magic (!=0x0150), 3=f_nscns==0, 4=f_nscns>32,
//   5=bad f_opthdr (!=0 && !=28), 6=bit31 in f_symptr/f_nsyms, 7=f_symptr>buf_len,
//   8=trunc section table, 9=invalid s_name char, 10=bit31 in s_size/s_scnptr,
//   11=s_scnptr/s_size OOB

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn __l_set_err(s:ints, code:int) -> ints =
  let cur = r(s, 1000) in
  w(s, 1000, cur == 0 ? code : cur);

fn __l_copy_step(s:ints, i:int) -> ints = w(s, i, r(s, 2000 + i));

fn load_template(s:ints) -> ints =
  let s1 = iterate(__l_copy_step, 160, s) in
  w(s1, 1000, 0);

fn be16(s:ints, off:int) -> int =
  r(s, off) * 256 + r(s, off + 1);

fn be32(s:ints, off:int) -> int =
  r(s, off) * 16777216 + r(s, off + 1) * 65536 + r(s, off + 2) * 256 + r(s, off + 3);

fn b31_bad(s:ints, off:int) -> int =
  let hi = r(s, off) in
  (hi < 0 || hi >= 128) ? 1 : 0;

fn name_byte_bad(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126)) ? 0 : 1;

fn check_hdr(s:ints, buf_len:int) -> ints =
  let magic = be16(s, 0) in
  let nscns = be16(s, 2) in
  let opthdr = be16(s, 16) in
  let s1 = __l_set_err(s, magic != 336 ? 2 : 0) in
  let s2 = __l_set_err(s1, nscns == 0 ? 3 : nscns > 32 ? 4 : 0) in
  let s3 = __l_set_err(s2, (opthdr != 0 && opthdr != 28) ? 5 : 0) in
  let s4 = __l_set_err(s3, (b31_bad(s3, 8) == 1 || b31_bad(s3, 12) == 1) ? 6 : 0) in
  let symptr = be32(s4, 8) in
  __l_set_err(s4, (symptr != 0 && symptr > buf_len) ? 7 : 0);

fn __l_sec_step(s:ints, idx:int) -> ints =
  let opthdr = be16(s, 16) in
  let off = 20 + opthdr + idx * 40 in
  let bad_n = (name_byte_bad(r(s, off)) == 1 || name_byte_bad(r(s, off + 1)) == 1 ||
               name_byte_bad(r(s, off + 2)) == 1 || name_byte_bad(r(s, off + 3)) == 1 ||
               name_byte_bad(r(s, off + 4)) == 1 || name_byte_bad(r(s, off + 5)) == 1 ||
               name_byte_bad(r(s, off + 6)) == 1 || name_byte_bad(r(s, off + 7)) == 1) ? 1 : 0 in
  let bad_b31 = (b31_bad(s, off + 16) == 1 || b31_bad(s, off + 20) == 1) ? 1 : 0 in
  let ssz = be32(s, off + 16) in
  let sptr = be32(s, off + 20) in
  let blen = r(s, 1001) in
  let bad_oob = (sptr != 0 && (sptr > blen || ssz > blen - sptr)) ? 1 : 0 in
  let err = bad_n == 1 ? 9 : bad_b31 == 1 ? 10 : bad_oob == 1 ? 11 : 0 in
  __l_set_err(s, err);

fn check_sections(s:ints, buf_len:int) -> ints =
  let cur = r(s, 1000) in
  let nscns = be16(s, 2) in
  let opthdr = be16(s, 16) in
  let need = 20 + opthdr + nscns * 40 in
  let s1 = __l_set_err(s, buf_len < need ? 8 : 0) in
  let s2 = w(s1, 1001, buf_len) in
  let iters = (cur == 0 && buf_len >= need && nscns > 0 && nscns <= 32) ? nscns : 0 in
  iterate(__l_sec_step, iters, s2);

fn verify_coff(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 1000, buf_len < 20 ? 1 : 0) in
  let s1 = check_hdr(s0, buf_len) in
  check_sections(s1, buf_len);

fn set_u32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn set_u16(s:ints, off:int, b0:int, b1:int) -> ints =
  w(w(s, off, b0), off + 1, b1);

fn init_template(s:ints) -> ints =
  let s0 = set_u16(s, 2000, 1, 80) in
  let s1 = set_u16(s0, 2002, 0, 2) in
  let s2 = set_u32(s1, 2004, 101, 0, 18, 52) in
  let s3 = set_u32(s2, 2008, 0, 0, 1, 0) in
  let s4 = set_u32(s3, 2012, 0, 0, 0, 4) in
  let s5 = set_u16(s4, 2016, 0, 28) in
  let s6 = set_u16(s5, 2018, 1, 2) in
  let s7 = set_u16(s6, 2020, 1, 11) in
  let s8 = set_u32(s7, 2048, 46, 116, 101, 120) in
  let s9 = w(s8, 2052, 116) in
  let s10 = set_u32(s9, 2064, 0, 0, 0, 64) in
  let s11 = set_u32(s10, 2068, 0, 0, 0, 128) in
  let s12 = set_u32(s11, 2088, 46, 100, 97, 116) in
  let s13 = w(s12, 2092, 97) in
  let s14 = set_u32(s13, 2104, 0, 0, 0, 32) in
  set_u32(s14, 2108, 0, 0, 0, 192);

fn record_result(s:ints, tid:int, expected:int) -> ints =
  let actual = r(s, 1000) in
  let pass = actual == expected ? 1 : 0 in
  let s1 = w(s, 7000 + tid, pass) in
  w(s1, 7100 + tid, actual);

fn run_case(s:ints, tid:int, buf_len:int, expected:int) -> ints =
  let s1 = verify_coff(s, buf_len) in
  record_result(s1, tid, expected);

fn run_group_a(s:ints) -> ints =
  let s0 = run_case(load_template(s), 0, 512, 0) in
  let s1 = run_case(load_template(s0), 1, 0, 1) in
  let s2 = run_case(load_template(s1), 2, 19, 1) in
  let s3 = run_case(load_template(s2), 3, 10, 1) in
  let s4 = run_case(set_u16(load_template(s3), 0, 1, 76), 4, 512, 2) in
  let s5 = run_case(set_u16(load_template(s4), 0, 0, 80), 5, 512, 2) in
  let s6 = run_case(set_u16(load_template(s5), 0, 1, 81), 6, 512, 2) in
  let s7 = run_case(set_u16(load_template(s6), 0, 2, 80), 7, 512, 2) in
  let s8 = run_case(set_u16(load_template(s7), 2, 0, 0), 8, 512, 3) in
  let s9 = run_case(set_u16(load_template(s8), 2, 0, 33), 9, 512, 4) in
  let s10 = run_case(set_u16(load_template(s9), 2, 1, 0), 10, 512, 4) in
  let s11 = run_case(set_u16(load_template(s10), 16, 0, 1), 11, 512, 5) in
  let s12 = run_case(set_u16(load_template(s11), 16, 0, 27), 12, 512, 5) in
  let s13 = run_case(set_u16(load_template(s12), 16, 0, 29), 13, 512, 5) in
  let s14 = run_case(set_u16(load_template(s13), 16, 1, 0), 14, 512, 5) in
  run_case(set_u32(load_template(s14), 8, 0, 0, 0, 0), 15, 512, 0);

fn run_group_b(s:ints) -> ints =
  let s16 = run_case(w(load_template(s), 8, 128), 16, 512, 6) in
  let s17 = run_case(w(load_template(s16), 12, 128), 17, 512, 6) in
  let s18 = run_case(set_u32(load_template(s17), 8, 0, 0, 2, 1), 18, 512, 7) in
  let s19 = run_case(set_u32(load_template(s18), 8, 0, 0, 2, 0), 19, 512, 0) in
  let s20 = run_case(set_u32(load_template(s19), 8, 0, 0, 0, 0), 20, 20, 8) in
  let s21 = run_case(set_u32(load_template(s20), 8, 0, 0, 0, 0), 21, 127, 8) in
  let t22 = set_u32(set_u16(load_template(s21), 2, 0, 1), 8, 0, 0, 0, 0) in
  let s22 = run_case(set_u32(t22, 68, 0, 0, 0, 0), 22, 88, 0) in
  let t23 = set_u32(set_u16(load_template(s22), 2, 0, 1), 8, 0, 0, 0, 0) in
  let s23 = run_case(t23, 23, 87, 8) in
  let t24 = set_u32(set_u16(load_template(s23), 16, 0, 0), 8, 0, 0, 0, 0) in
  let s24 = run_case(t24, 24, 99, 8) in
  let t25 = set_u16(w(load_template(s24), 48, 0), 16, 0, 0) in
  let t25b = set_u32(set_u32(set_u32(set_u32(set_u32(t25, 8, 0, 0, 0, 0), 40, 0, 0, 0, 0), 68, 0, 0, 0, 0), 76, 0, 0, 0, 0), 80, 0, 0, 0, 0) in
  let t25c = set_u32(set_u32(set_u32(t25b, 48, 0, 0, 0, 0), 52, 0, 0, 0, 0), 64, 0, 0, 0, 0) in
  let s25 = run_case(set_u32(t25c, 20, 0, 0, 0, 0), 25, 100, 0) in
  let t26 = set_u16(load_template(s25), 2, 0, 32) in
  let s26 = run_case(t26, 26, 1328, 0) in
  let t27 = set_u16(load_template(s26), 2, 0, 32) in
  let s27 = run_case(t27, 27, 1327, 8) in
  let s28 = run_case(set_u32(load_template(s27), 8, 0, 0, 0, 0), 28, 224, 0) in
  run_case(set_u32(load_template(s28), 8, 0, 0, 0, 0), 29, 223, 11);

fn run_group_c(s:ints) -> ints =
  let s30 = run_case(w(load_template(s), 48, 1), 30, 512, 9) in
  let s31 = run_case(w(load_template(s30), 50, 127), 31, 512, 9) in
  let s32 = run_case(w(load_template(s31), 55, 128), 32, 512, 9) in
  let s33 = run_case(w(load_template(s32), 88, 31), 33, 512, 9) in
  let s34 = run_case(w(load_template(s33), 95, 255), 34, 512, 9) in
  let s35 = run_case(w(load_template(s34), 55, 32), 35, 512, 0) in
  let s36 = run_case(w(load_template(s35), 95, 126), 36, 512, 0) in
  let s37 = run_case(w(load_template(s36), 64, 128), 37, 512, 10) in
  let s38 = run_case(w(load_template(s37), 68, 128), 38, 512, 10) in
  let s39 = run_case(w(load_template(s38), 104, 128), 39, 512, 10) in
  let s40 = run_case(w(load_template(s39), 108, 128), 40, 512, 10) in
  let s41 = run_case(set_u32(load_template(s40), 68, 0, 0, 2, 88), 41, 512, 11) in
  let s42 = run_case(set_u32(load_template(s41), 104, 0, 0, 1, 144), 42, 512, 11) in
  run_case(set_u32(set_u32(load_template(s42), 68, 0, 0, 0, 0), 64, 0, 1, 0, 0), 43, 512, 0);

fn __l_count_pass(s:ints, i:int) -> ints =
  let cur = r(s, 7938) in
  w(s, 7938, cur + r(s, 7000 + i));

fn main(s:ints) -> ints =
  let s0 = init_template(s) in
  let sa = run_group_a(s0) in
  let sb = run_group_b(sa) in
  let sc = run_group_c(sb) in
  let sp0 = w(sc, 7938, 0) in
  let sp1 = iterate(__l_count_pass, 44, sp0) in
  let passed = r(sp1, 7938) in
  let failed = 44 - passed in
  let overall = passed == 44 ? 1 : 0 in
  let r0 = w(sp1, 7936, overall) in
  let r1 = w(r0, 7937, 44) in
  let r2 = w(r1, 7938, passed) in
  let r3 = w(r2, 7939, failed) in
  let r4 = w(r3, 7940, 16) in
  let r5 = w(r4, 7941, 14) in
  let r6 = w(r5, 7942, 14) in
  w(r6, 7943, 1245925190);
