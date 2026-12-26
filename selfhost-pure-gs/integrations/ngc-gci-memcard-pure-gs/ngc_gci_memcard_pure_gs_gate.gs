// ngc_gci_memcard_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Nintendo GameCube .gci 64-byte memory-card save header validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x47434901 = 1195591937)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rbe16(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);
fn wbe16(s:ints, i:int, v:int) -> ints = wb2(s, i, (v / 256) & 255, v & 255);
fn rbe32_pos(s:ints, i:int) -> int =
  (u8(s, i) & 127) * 16777216 + u8(s, i + 1) * 65536 + u8(s, i + 2) * 256 + u8(s, i + 3);
fn wbe32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, (v / 16777216) & 127, (v / 65536) & 255, (v / 256) & 255, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_upper_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90)) ? 1 : 0;

fn is_alnum(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;

fn is_fname_char(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;

fn fname_step(s:ints, i:int, base:int) -> ints =
  r(s, 1024) != 0 ? s :
  is_fname_char(u8(s, base + i)) == 0 ? __l_fail(s, 6) : s;

fn __l_check_tail(s:ints) -> ints =
  u8(s, 44) >= 128 ? __l_fail(s, 7) :
  let img_off = rbe32_pos(s, 44) in
  let perm = u8(s, 52) in
  (perm & 227) != 0 ? __l_fail(s, 8) :
  let fb = rbe16(s, 54) in
  (fb >= 1 && fb <= 4) ? __l_fail(s, 9) :
  let bc = rbe16(s, 56) in
  (bc < 1 || bc > 2043) ? __l_fail(s, 10) :
  u8(s, 60) >= 128 ? __l_fail(s, 11) :
  let c_addr = rbe32_pos(s, 60) in
  c_addr >= (bc * 8192) ? __l_fail(s, 11) :
  let s1 = w(w(w(s, 1026, perm), 1027, fb), 1028, bc) in
  w(w(s1, 1029, c_addr), 1030, img_off);

fn __l_after_fname(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  __l_check_tail(s);

fn __l_check_flags(s:ints) -> ints =
  u8(s, 6) != 255 ? __l_fail(s, 4) :
  let bf = u8(s, 7) in
  bf > 3 ? __l_fail(s, 5) :
  let s1 = w(s, 1025, bf) in
  let s2 = iterate(fname_step, 32, s1, 8) in
  __l_after_fname(s2);

fn __l_check_codes(s:ints) -> ints =
  let g_ok = (is_upper_alnum(u8(s, 0)) + is_upper_alnum(u8(s, 1)) + is_upper_alnum(u8(s, 2)) + is_upper_alnum(u8(s, 3))) in
  g_ok != 4 ? __l_fail(s, 2) :
  let m_ok = (is_alnum(u8(s, 4)) + is_alnum(u8(s, 5))) in
  m_ok != 2 ? __l_fail(s, 3) :
  __l_check_flags(s);

fn validate_gci(s:ints, buf_len:int) -> ints =
  let s1 = w(zero_range(s, 1024, 16), 1031, buf_len) in
  (buf_len < 64 || buf_len > 16777216) ? __l_fail(s1, 1) :
  __l_check_codes(s1);

fn build_gci(s:ints, bf:int, perm:int, fb:int, bc:int, c_addr:int) -> ints =
  let s1 = zero_range(s, 0, 80) in
  // "GALE01" (Super Smash Bros. Melee US)
  let s2 = wb4(s1, 0, 71, 65, 76, 69) in
  let s3 = wb4(s2, 4, 48, 49, 255, bf & 255) in
  // filename "SAVE01"
  let s4 = wb4(s3, 8, 83, 65, 86, 69) in
  let s5 = wb2(s4, 12, 48, 49) in
  let s6 = w(s5, 52, perm & 255) in
  let s7 = wbe16(wbe16(s6, 54, fb), 56, bc) in
  wbe32(s7, 60, c_addr);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let f = r(s, 7944 + i) in
  let c = r(s, 7937) in
  let ff = r(s, 7939) in
  let s1 = f != 0 ? w(s, 7937, c + 1) : s in
  (f == 0 && ff == 0) ? w(s1, 7939, i + 1) : s1;

fn run_ok(s:ints, idx:int, bf:int, perm:int, fb:int, bc:int, c_addr:int, blen:int) -> ints =
  let v = validate_gci(build_gci(s, bf, perm, fb, bc, c_addr), blen) in
  let ok = (r(v, 1024) == 0 && r(v, 1025) == bf && r(v, 1026) == perm && r(v, 1027) == fb && r(v, 1028) == bc && r(v, 1029) == c_addr) ? 1 : 0 in
  record_check(v, idx, ok);

fn run_err(s:ints, idx:int, bf:int, perm:int, fb:int, bc:int, c_addr:int, blen:int, exp:int) -> ints =
  let v = validate_gci(build_gci(s, bf, perm, fb, bc, c_addr), blen) in
  record_check(v, idx, r(v, 1024) == exp ? 1 : 0);

fn run_byte_err(s:ints, idx:int, off:int, val:int, exp:int) -> ints =
  let b = w(build_gci(s, 1, 4, 5, 1, 0), off, val) in
  let v = validate_gci(b, 64) in
  record_check(v, idx, r(v, 1024) == exp ? 1 : 0);

fn run_valid_batch1(s:ints) -> ints =
  let r0 = run_ok(s, 0, 0, 0, 0, 1, 0, 64) in
  let r1 = run_ok(r0, 1, 1, 4, 5, 1, 0, 64) in
  let r2 = run_ok(r1, 2, 2, 8, 5, 2, 8192, 64) in
  let r3 = run_ok(r2, 3, 3, 16, 10, 10, 81919, 64) in
  let r4 = run_ok(r3, 4, 1, 28, 100, 2043, 16736255, 64) in
  let r5 = run_ok(r4, 5, 1, 12, 5, 3, 128, 8256) in
  let r6 = run_ok(r5, 6, 1, 20, 65535, 1, 8191, 64) in
  run_ok(r6, 7, 1, 24, 0, 1, 0, 16777216);

fn run_valid_batch2(s:ints) -> ints =
  // Digit game_code "0123" and lowercase maker_code "ab"
  let b8 = wb2(wb4(build_gci(s, 1, 4, 5, 1, 0), 0, 48, 49, 50, 51), 4, 97, 98) in
  let v8 = validate_gci(b8, 64) in
  let r8 = record_check(v8, 8, r(v8, 1024) == 0 ? 1 : 0) in
  // Uppercase maker_code "ZZ"
  let b9 = wb2(build_gci(r8, 1, 4, 5, 1, 0), 4, 90, 90) in
  let v9 = validate_gci(b9, 64) in
  let r9 = record_check(v9, 9, r(v9, 1024) == 0 ? 1 : 0) in
  // Printable ASCII boundaries in filename (space 32, tilde 126)
  let b10 = wb2(build_gci(r9, 1, 4, 5, 1, 0), 8, 32, 126) in
  let v10 = validate_gci(b10, 64) in
  let r10 = record_check(v10, 10, r(v10, 1024) == 0 ? 1 : 0) in
  // All-NUL filename
  let b11 = zero_range(build_gci(r10, 1, 4, 5, 1, 0), 8, 32) in
  let v11 = validate_gci(b11, 64) in
  let r11 = record_check(v11, 11, r(v11, 1024) == 0 ? 1 : 0) in
  // Non-zero image_offset (positive 31-bit)
  let b12 = wbe32(build_gci(r11, 1, 4, 5, 1, 0), 44, 16384) in
  let v12 = validate_gci(b12, 64) in
  record_check(v12, 12, (r(v12, 1024) == 0 && r(v12, 1030) == 16384) ? 1 : 0);

fn run_err_batch1(s:ints) -> ints =
  let r13 = run_err(s, 13, 1, 4, 5, 1, 0, 0, 1) in
  let r14 = run_err(r13, 14, 1, 4, 5, 1, 0, 63, 1) in
  let r15 = run_err(r14, 15, 1, 4, 5, 1, 0, 16777217, 1) in
  let r16 = run_byte_err(r15, 16, 0, 97, 2) in
  let r17 = run_byte_err(r16, 17, 1, 45, 2) in
  let r18 = run_byte_err(r17, 18, 2, 0, 2) in
  let r19 = run_byte_err(r18, 19, 3, 91, 2) in
  run_byte_err(r19, 20, 3, 32, 2);

fn run_err_batch2(s:ints) -> ints =
  let r21 = run_byte_err(s, 21, 4, 47, 3) in
  let r22 = run_byte_err(r21, 22, 5, 123, 3) in
  let r23 = run_byte_err(r22, 23, 5, 64, 3) in
  let r24 = run_byte_err(r23, 24, 6, 0, 4) in
  let r25 = run_byte_err(r24, 25, 6, 254, 4) in
  let r26 = run_byte_err(r25, 26, 7, 4, 5) in
  let r27 = run_byte_err(r26, 27, 7, 255, 5) in
  run_byte_err(r27, 28, 8, 1, 6);

fn run_err_batch3(s:ints) -> ints =
  let r29 = run_byte_err(s, 29, 8, 31, 6) in
  let r30 = run_byte_err(r29, 30, 39, 127, 6) in
  let r31 = run_byte_err(r30, 31, 20, 128, 6) in
  let r32 = run_byte_err(r31, 32, 44, 128, 7) in
  let r33 = run_byte_err(r32, 33, 52, 1, 8) in
  let r34 = run_byte_err(r33, 34, 52, 2, 8) in
  let r35 = run_byte_err(r34, 35, 52, 32, 8) in
  run_byte_err(r35, 36, 52, 255, 8);

fn run_err_batch4(s:ints) -> ints =
  let r37 = run_err(s, 37, 1, 4, 1, 1, 0, 64, 9) in
  let r38 = run_err(r37, 38, 1, 4, 4, 1, 0, 64, 9) in
  let r39 = run_err(r38, 39, 1, 4, 5, 0, 0, 64, 10) in
  let r40 = run_err(r39, 40, 1, 4, 5, 2044, 0, 64, 10) in
  let r41 = run_byte_err(r40, 41, 60, 128, 11) in
  let r42 = run_err(r41, 42, 1, 4, 5, 1, 8192, 64, 11) in
  run_err(r42, 43, 1, 4, 5, 2, 16384, 64, 11);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1195591937);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_valid_batch1(s0) in
  let s2 = run_valid_batch2(s1) in
  let s3 = run_err_batch1(s2) in
  let s4 = run_err_batch2(s3) in
  let s5 = run_err_batch3(s4) in
  let s6 = run_err_batch4(s5) in
  finalize(s6, 44);
