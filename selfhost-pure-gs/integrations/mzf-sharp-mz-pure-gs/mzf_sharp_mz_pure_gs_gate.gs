// mzf_sharp_mz_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Sharp MZ-700/800 .mzf/.mzt 128-byte cassette header validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x4D5A4601 = 1297761793)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rle16(s:ints, i:int) -> int = u8(s, i) + u8(s, i + 1) * 256;
fn wle16(s:ints, i:int, v:int) -> ints = wb2(s, i, v & 255, (v / 256) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn is_ftype_ok(t:int) -> int =
  (t >= 1 && t <= 5) ? 1 : 0;

fn __l_name_after_cr(s:ints, b:int) -> ints =
  (b == 13 || b == 0) ? s : __l_fail(s, 3);

fn __l_name_before_cr(s:ints, b:int, nlen:int) -> ints =
  b == 13 ? w(s, 1027, 1) :
  (b >= 32 && b <= 126) ? w(s, 1026, nlen + 1) :
  __l_fail(s, 3);

fn name_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let saw = r(s, 1027) in
  let nlen = r(s, 1026) in
  let b = u8(s, 1 + i) in
  err != 0 ? s :
  saw == 1 ? __l_name_after_cr(s, b) :
  __l_name_before_cr(s, b, nlen);

fn __l_check_exec(s:ints, ftype:int, fsz:int, load_a:int, exec_a:int) -> ints =
  ftype != 1 ? s :
  (exec_a < load_a || exec_a > (load_a + fsz - 1)) ? __l_fail(s, 8) : s;

fn __l_check_addrs(s:ints, ftype:int, buf_len:int) -> ints =
  let fsz = rle16(s, 18) in
  let load_a = rle16(s, 20) in
  let exec_a = rle16(s, 22) in
  let s1 = w(w(w(s, 1028, fsz), 1029, load_a), 1030, exec_a) in
  fsz < 1 ? __l_fail(s1, 5) :
  (128 + fsz) > buf_len ? __l_fail(s1, 6) :
  fsz > (65536 - load_a) ? __l_fail(s1, 7) :
  __l_check_exec(s1, ftype, fsz, load_a, exec_a);

fn __l_after_name(s:ints, ftype:int, buf_len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1027) == 0 ? __l_fail(s, 4) :
  __l_check_addrs(s, ftype, buf_len);

fn __l_check_type(s:ints, buf_len:int) -> ints =
  let ftype = u8(s, 0) in
  is_ftype_ok(ftype) == 0 ? __l_fail(s, 2) :
  let s1 = w(s, 1025, ftype) in
  let s2 = iterate(name_step, 17, s1, 0) in
  __l_after_name(s2, ftype, buf_len);

fn validate_mzf(s:ints, buf_len:int) -> ints =
  let s1 = w(zero_range(s, 1024, 16), 1031, buf_len) in
  (buf_len < 128 || buf_len > 65536) ? __l_fail(s1, 1) :
  __l_check_type(s1, buf_len);

fn put_name_test(s:ints) -> ints =
  // "TEST\r" followed by CR padding up to byte 17
  let s1 = wb4(s, 1, 84, 69, 83, 84) in
  wb1(s1, 5, 13);

fn pad_cr_step(s:ints, i:int, start:int) -> ints =
  w(s, start + i, 13);

fn build_mzf(s:ints, ftype:int, fsz:int, load_a:int, exec_a:int) -> ints =
  let s1 = zero_range(s, 0, 256) in
  let s2 = w(s1, 0, ftype & 255) in
  let s3 = put_name_test(s2) in
  let s4 = iterate(pad_cr_step, 12, s3, 6) in
  let s5 = wle16(s4, 18, fsz) in
  let s6 = wle16(s5, 20, load_a) in
  wle16(s6, 22, exec_a);

fn fill_name16_step(s:ints, i:int, dummy:int) -> ints =
  w(s, 1 + i, 65 + (i & 15));

fn record_check(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let f = r(s, 7944 + i) in
  let c = r(s, 7937) in
  let ff = r(s, 7939) in
  let s1 = f != 0 ? w(s, 7937, c + 1) : s in
  (f == 0 && ff == 0) ? w(s1, 7939, i + 1) : s1;

fn run_ok(s:ints, idx:int, ftype:int, fsz:int, load_a:int, exec_a:int, blen:int) -> ints =
  let v = validate_mzf(build_mzf(s, ftype, fsz, load_a, exec_a), blen) in
  let ok = (r(v, 1024) == 0 && r(v, 1025) == ftype && r(v, 1028) == fsz && r(v, 1029) == load_a && r(v, 1030) == exec_a) ? 1 : 0 in
  record_check(v, idx, ok);

fn run_err(s:ints, idx:int, ftype:int, fsz:int, load_a:int, exec_a:int, blen:int, exp:int) -> ints =
  let v = validate_mzf(build_mzf(s, ftype, fsz, load_a, exec_a), blen) in
  record_check(v, idx, r(v, 1024) == exp ? 1 : 0);

fn run_name_byte_err(s:ints, idx:int, off:int, bad:int, exp:int) -> ints =
  let b = w(build_mzf(s, 1, 16, 4608, 4608), off, bad) in
  let v = validate_mzf(b, 144) in
  record_check(v, idx, r(v, 1024) == exp ? 1 : 0);

fn run_valid_batch1(s:ints) -> ints =
  let r0 = run_ok(s, 0, 1, 16, 4608, 4608, 144) in
  let r1 = run_ok(r0, 1, 1, 16, 4608, 4623, 144) in
  let r2 = run_ok(r1, 2, 1, 1, 0, 0, 129) in
  let r3 = run_ok(r2, 3, 1, 1, 65535, 65535, 129) in
  let r4 = run_ok(r3, 4, 2, 32, 4608, 0, 160) in
  let r5 = run_ok(r4, 5, 3, 32, 8192, 65535, 160) in
  let r6 = run_ok(r5, 6, 4, 64, 4096, 1234, 192) in
  run_ok(r6, 7, 5, 48, 4608, 4608, 176);

fn run_valid_batch2(s:ints) -> ints =
  // Test zero-padded tail after CR
  let b8 = zero_range(build_mzf(s, 1, 16, 4608, 4612), 6, 12) in
  let v8 = validate_mzf(b8, 144) in
  let r8 = record_check(v8, 8, (r(v8, 1024) == 0 && r(v8, 1026) == 4) ? 1 : 0) in
  // Test empty filename (CR at byte 1)
  let b9 = w(build_mzf(r8, 1, 16, 4608, 4608), 1, 13) in
  let b9a = iterate(pad_cr_step, 16, b9, 2) in
  let v9 = validate_mzf(b9a, 144) in
  let r9 = record_check(v9, 9, (r(v9, 1024) == 0 && r(v9, 1026) == 0) ? 1 : 0) in
  // Test max 16-char filename + CR at byte 17
  let b10 = w(iterate(fill_name16_step, 16, build_mzf(r9, 1, 16, 4608, 4608), 0), 17, 13) in
  let v10 = validate_mzf(b10, 144) in
  let r10 = record_check(v10, 10, (r(v10, 1024) == 0 && r(v10, 1026) == 16) ? 1 : 0) in
  // Test printable ASCII boundaries: space (32) and tilde (126)
  let b11 = wb2(build_mzf(r10, 1, 16, 4608, 4608), 1, 32, 126) in
  let v11 = validate_mzf(b11, 144) in
  let r11 = record_check(v11, 11, r(v11, 1024) == 0 ? 1 : 0) in
  // Test larger buf_len with trailing bytes
  let r12 = run_ok(r11, 12, 1, 16, 4608, 4610, 256) in
  // Test max 16-bit fit: load=0xFF00 (65280), size=0x0100 (256), exec=0xFFFF (65535)
  let r13 = run_ok(r12, 13, 1, 256, 65280, 65535, 384) in
  // Test max bounded buf_len=65536
  let r14 = run_ok(r13, 14, 2, 100, 4608, 0, 65536) in
  // Test mixed CR + 0x00 tail padding
  let b15 = wb2(build_mzf(r14, 1, 16, 4608, 4608), 6, 0, 13) in
  let v15 = validate_mzf(b15, 144) in
  record_check(v15, 15, r(v15, 1024) == 0 ? 1 : 0);

fn run_err_batch1(s:ints) -> ints =
  let r16 = run_err(s, 16, 1, 16, 4608, 4608, 0, 1) in
  let r17 = run_err(r16, 17, 1, 16, 4608, 4608, 127, 1) in
  let r18 = run_err(r17, 18, 1, 16, 4608, 4608, 65537, 1) in
  let r19 = run_err(r18, 19, 0, 16, 4608, 4608, 144, 2) in
  let r20 = run_err(r19, 20, 6, 16, 4608, 4608, 144, 2) in
  let r21 = run_err(r20, 21, 255, 16, 4608, 4608, 144, 2) in
  let r22 = run_name_byte_err(r21, 22, 1, 0, 3) in
  run_name_byte_err(r22, 23, 1, 31, 3);

fn run_err_batch2(s:ints) -> ints =
  let r24 = run_name_byte_err(s, 24, 1, 127, 3) in
  let r25 = run_name_byte_err(r24, 25, 2, 128, 3) in
  let r26 = run_name_byte_err(r25, 26, 3, 10, 3) in
  // Non-CR/non-zero after CR terminator
  let r27 = run_name_byte_err(r26, 27, 6, 65, 3) in
  let r28 = run_name_byte_err(r27, 28, 17, 32, 3) in
  let r29 = run_name_byte_err(r28, 29, 10, 255, 3) in
  // Missing CR terminator (all 17 bytes printable 'A')
  let b30 = w(iterate(fill_name16_step, 16, build_mzf(r29, 1, 16, 4608, 4608), 0), 17, 65) in
  let v30 = validate_mzf(b30, 144) in
  let r30 = record_check(v30, 30, r(v30, 1024) == 4 ? 1 : 0) in
  // Zero file_size
  run_err(r30, 31, 1, 0, 4608, 4608, 144, 5);

fn run_err_batch3(s:ints) -> ints =
  let r32 = run_err(s, 32, 2, 0, 4608, 0, 144, 5) in
  // Payload OOB (128 + file_size > buf_len)
  let r33 = run_err(r32, 33, 1, 17, 4608, 4608, 144, 6) in
  let r34 = run_err(r33, 34, 1, 1, 4608, 4608, 128, 6) in
  let r35 = run_err(r34, 35, 3, 200, 4608, 0, 327, 6) in
  // 16-bit address wraparound past 0xFFFF
  let r36 = run_err(r35, 36, 1, 2, 65535, 65535, 256, 7) in
  let r37 = run_err(r36, 37, 1, 257, 65280, 65280, 512, 7) in
  let r38 = run_err(r37, 38, 2, 16, 65521, 0, 256, 7) in
  run_err(r38, 39, 5, 100, 65500, 0, 256, 7);

fn run_err_batch4(s:ints) -> ints =
  // Machine code exec_addr out of [load_addr, load_addr + file_size - 1]
  let r40 = run_err(s, 40, 1, 16, 4608, 4607, 144, 8) in
  let r41 = run_err(r40, 41, 1, 16, 4608, 4624, 144, 8) in
  let r42 = run_err(r41, 42, 1, 16, 4608, 0, 144, 8) in
  run_err(r42, 43, 1, 16, 4608, 65535, 144, 8);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1297761793);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_valid_batch1(s0) in
  let s2 = run_valid_batch2(s1) in
  let s3 = run_err_batch1(s2) in
  let s4 = run_err_batch2(s3) in
  let s5 = run_err_batch3(s4) in
  let s6 = run_err_batch4(s5) in
  finalize(s6, 44);
