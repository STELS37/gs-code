// pce_pcengine_rom_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc NEC PC Engine / TurboGrafx-16 .pce copier header & ROM vector validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no recursion, no bit-31 shifts.
// Input layout:
//   s[0..511]   : optional 512-byte copier header (checked when buf_len % 8192 == 512)
//   s[512..521] : final 10-byte HuC6280 vector table (IRQ2, IRQ1, TIMER, NMI, RESET LE16)
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x50434501 = 1346585857)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn rle16(s:ints, i:int) -> int = u8(s, i) + u8(s, i + 1) * 256;
fn wle16(s:ints, i:int, v:int) -> ints = wb2(s, i, v & 255, (v / 256) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn pad_check_step(s:ints, i:int, start:int) -> ints =
  r(s, 1024) != 0 ? s :
  u8(s, start + i) != 0 ? __l_fail(s, 7) : s;

fn __l_check_vectors(s:ints) -> ints =
  let irq2 = rle16(s, 512) in
  let irq1 = rle16(s, 514) in
  let tmr  = rle16(s, 516) in
  let nmi  = rle16(s, 518) in
  let rst  = rle16(s, 520) in
  let s1 = w(w(w(w(s, 1029, irq2), 1030, irq1), 1031, tmr), 1032, nmi) in
  let s2 = w(s1, 1033, rst) in
  (rst < 32768 || rst > 65525) ? __l_fail(s2, 8) : s2;

fn __l_check_pad(s:ints) -> ints =
  let s1 = iterate(pad_check_step, 509, s, 3) in
  r(s1, 1024) != 0 ? s1 :
  __l_check_vectors(s1);

fn __l_check_copier_hdr(s:ints, rom_len:int) -> ints =
  let banks = rle16(s, 0) in
  let rtype = u8(s, 2) in
  let s1 = w(w(s, 1027, banks), 1028, rtype) in
  (banks < 1 || banks > 256) ? __l_fail(s1, 4) :
  (banks * 8192) != rom_len ? __l_fail(s1, 5) :
  (rtype & 240) != 0 ? __l_fail(s1, 6) :
  __l_check_pad(s1);

fn __l_check_rom_body(s:ints, has_hdr:int, rom_len:int) -> ints =
  let s1 = w(w(s, 1025, has_hdr), 1026, rom_len) in
  rom_len < 32768 ? __l_fail(s1, 3) :
  has_hdr == 1 ? __l_check_copier_hdr(s1, rom_len) :
  __l_check_vectors(w(s1, 1027, rom_len / 8192));

fn __l_check_align(s:ints, buf_len:int) -> ints =
  let rem = buf_len & 8191 in
  rem == 0 ? __l_check_rom_body(s, 0, buf_len) :
  rem == 512 ? __l_check_rom_body(s, 1, buf_len - 512) :
  __l_fail(s, 2);

fn validate_pce(s:ints, buf_len:int) -> ints =
  let s1 = w(zero_range(s, 1024, 16), 1034, buf_len) in
  (buf_len <= 0 || buf_len > 2097664) ? __l_fail(s1, 1) :
  __l_check_align(s1, buf_len);

fn put_vectors(s:ints, irq2:int, irq1:int, tmr:int, nmi:int, rst:int) -> ints =
  let s1 = wle16(wle16(s, 512, irq2), 514, irq1) in
  let s2 = wle16(wle16(s1, 516, tmr), 518, nmi) in
  wle16(s2, 520, rst);

fn build_hdrless(s:ints, rst:int) -> ints =
  put_vectors(zero_range(s, 0, 528), 32768, 32784, 32800, 32816, rst);

fn build_hdrd(s:ints, banks:int, rtype:int, rst:int) -> ints =
  let s1 = build_hdrless(s, rst) in
  w(wle16(s1, 0, banks), 2, rtype & 255);

fn record_check(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn tally_step(s:ints, i:int, total:int) -> ints =
  let f = r(s, 7944 + i) in
  let c = r(s, 7937) in
  let ff = r(s, 7939) in
  let s1 = f != 0 ? w(s, 7937, c + 1) : s in
  (f == 0 && ff == 0) ? w(s1, 7939, i + 1) : s1;

fn run_hl_ok(s:ints, idx:int, blen:int, rst:int) -> ints =
  let v = validate_pce(build_hdrless(s, rst), blen) in
  let ok = (r(v, 1024) == 0 && r(v, 1025) == 0 && r(v, 1026) == blen && r(v, 1033) == rst) ? 1 : 0 in
  record_check(v, idx, ok);

fn run_hd_ok(s:ints, idx:int, banks:int, rtype:int, rst:int) -> ints =
  let rlen = banks * 8192 in
  let v = validate_pce(build_hdrd(s, banks, rtype, rst), rlen + 512) in
  let ok = (r(v, 1024) == 0 && r(v, 1025) == 1 && r(v, 1026) == rlen && r(v, 1027) == banks && r(v, 1028) == rtype) ? 1 : 0 in
  record_check(v, idx, ok);

fn run_hl_err(s:ints, idx:int, blen:int, rst:int, exp:int) -> ints =
  let v = validate_pce(build_hdrless(s, rst), blen) in
  record_check(v, idx, r(v, 1024) == exp ? 1 : 0);

fn run_hd_err(s:ints, idx:int, banks:int, rtype:int, blen:int, rst:int, exp:int) -> ints =
  let v = validate_pce(build_hdrd(s, banks, rtype, rst), blen) in
  record_check(v, idx, r(v, 1024) == exp ? 1 : 0);

fn run_pad_err(s:ints, idx:int, off:int, val:int) -> ints =
  let b = w(build_hdrd(s, 4, 0, 57344), off, val) in
  let v = validate_pce(b, 33280) in
  record_check(v, idx, r(v, 1024) == 7 ? 1 : 0);

fn run_valid_batch1(s:ints) -> ints =
  let r0 = run_hl_ok(s, 0, 32768, 57344) in
  let r1 = run_hl_ok(r0, 1, 65536, 57344) in
  let r2 = run_hl_ok(r1, 2, 131072, 57344) in
  let r3 = run_hl_ok(r2, 3, 262144, 57344) in
  let r4 = run_hl_ok(r3, 4, 524288, 57344) in
  let r5 = run_hl_ok(r4, 5, 1048576, 57344) in
  run_hl_ok(r5, 6, 2097152, 57344);

fn run_valid_batch2(s:ints) -> ints =
  let r7 = run_hl_ok(s, 7, 32768, 32768) in
  let r8 = run_hl_ok(r7, 8, 32768, 32769) in
  let r9 = run_hl_ok(r8, 9, 32768, 49152) in
  let r10 = run_hl_ok(r9, 10, 32768, 65525) in
  let r11 = run_hd_ok(r10, 11, 4, 0, 57344) in
  let r12 = run_hd_ok(r11, 12, 8, 0, 57344) in
  run_hd_ok(r12, 13, 16, 0, 57344);

fn run_valid_batch3(s:ints) -> ints =
  let r14 = run_hd_ok(s, 14, 32, 0, 57344) in
  let r15 = run_hd_ok(r14, 15, 64, 0, 57344) in
  let r16 = run_hd_ok(r15, 16, 256, 0, 57344) in
  let r17 = run_hd_ok(r16, 17, 4, 1, 57344) in
  let r18 = run_hd_ok(r17, 18, 4, 4, 57344) in
  let r19 = run_hd_ok(r18, 19, 4, 15, 57344) in
  // Check full vector capture (IRQ2, IRQ1, TIMER, NMI, RESET)
  let b20 = put_vectors(zero_range(r19, 0, 528), 32770, 32788, 32806, 32824, 57348) in
  let v20 = validate_pce(b20, 32768) in
  let ok20 = (r(v20, 1024) == 0 && r(v20, 1029) == 32770 && r(v20, 1030) == 32788 && r(v20, 1031) == 32806 && r(v20, 1032) == 32824 && r(v20, 1033) == 57348) ? 1 : 0 in
  record_check(v20, 20, ok20);

fn run_err_batch1(s:ints) -> ints =
  let r21 = run_hl_err(s, 21, 0, 57344, 1) in
  let r22 = run_hl_err(r21, 22, -1, 57344, 1) in
  let r23 = run_hl_err(r22, 23, 2097665, 57344, 1) in
  let r24 = run_hl_err(r23, 24, 32769, 57344, 2) in
  let r25 = run_hl_err(r24, 25, 33024, 57344, 2) in
  let r26 = run_hl_err(r25, 26, 33279, 57344, 2) in
  let r27 = run_hl_err(r26, 27, 33281, 57344, 2) in
  run_hl_err(r27, 28, 36864, 57344, 2);

fn run_err_batch2(s:ints) -> ints =
  let r29 = run_hl_err(s, 29, 8192, 57344, 3) in
  let r30 = run_hl_err(r29, 30, 24576, 57344, 3) in
  let r31 = run_hd_err(r30, 31, 0, 0, 512, 57344, 3) in
  let r32 = run_hd_err(r31, 32, 1, 0, 8704, 57344, 3) in
  let r33 = run_hd_err(r32, 33, 0, 0, 33280, 57344, 4) in
  let r34 = run_hd_err(r33, 34, 257, 0, 33280, 57344, 4) in
  let r35 = run_hd_err(r34, 35, 8, 0, 33280, 57344, 5) in
  run_hd_err(r35, 36, 4, 16, 33280, 57344, 6);

fn run_err_batch3(s:ints) -> ints =
  let r37 = run_hd_err(s, 37, 4, 128, 33280, 57344, 6) in
  let r38 = run_hd_err(r37, 38, 4, 255, 33280, 57344, 6) in
  let r39 = run_pad_err(r38, 39, 3, 1) in
  let r40 = run_pad_err(r39, 40, 255, 85) in
  let r41 = run_pad_err(r40, 41, 511, 255) in
  let r42 = run_hl_err(r41, 42, 32768, 0, 8) in
  let r43 = run_hl_err(r42, 43, 32768, 32767, 8) in
  let r44 = run_hl_err(r43, 44, 32768, 65526, 8) in
  run_hl_err(r44, 45, 32768, 65535, 8);

fn finalize(s:ints, total:int) -> ints =
  let s0 = w(w(s, 7937, 0), 7939, 0) in
  let st = iterate(tally_step, total, s0, total) in
  let passed = r(st, 7937) in
  let all_ok = passed == total ? 1 : 0 in
  let s1 = w(w(w(st, 7936, all_ok), 7938, total), 7940, 1) in
  w(w(w(s1, 7941, 1), 7942, 1), 7943, 1346585857);

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 64) in
  let s1 = run_valid_batch1(s0) in
  let s2 = run_valid_batch2(s1) in
  let s3 = run_valid_batch3(s2) in
  let s4 = run_err_batch1(s3) in
  let s5 = run_err_batch2(s4) in
  let s6 = run_err_batch3(s5) in
  finalize(s6, 46);
