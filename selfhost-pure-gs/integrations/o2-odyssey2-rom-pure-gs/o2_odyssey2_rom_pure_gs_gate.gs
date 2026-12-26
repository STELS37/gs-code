// Pure-GS zero-libc Magnavox Odyssey 2 / Philips Videopac (.bin) ROM size
// and Intel 8048 entry-vector table (0x00..0x0F) validator gate.
// Strictly linear s:ints, ZERO recursion, ZERO nested iterate,
// zero eager ints_set inside ternaries, zero signed i32 bit-31 shifts,
// zero reserved words, zero external imports.
//
// Input buffer: s[0..15] (0x00..0x0F entry vector window)
// Metadata:     s[7898]=rom_size, s[7899]=err, s[7900]=hdr_len
// Scratch:      s[7901]=ff_count, s[7902]=bad_byte_count
// Summary:      s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1328698929) ("O2V1")
// Per-case ok:  s[7944..7987] (1=PASS, 0=FAIL)
// Per-case err: s[7988..8031] (got error code)

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn c_set_err(s:ints, cond:int, code:int) -> ints =
  let cur = r(s, 7899) in
  let is_z = (cur == 0) ? 1 : 0 in
  let take = is_z * cond in
  w(s, 7899, (take == 1) ? code : cur);

fn is_valid_rom_size(sz:int) -> int =
  let a = (sz == 2048) ? 1 : 0 in
  let b = (sz == 4096) ? 1 : 0 in
  let c = (sz == 8192) ? 1 : 0 in
  let d = (sz == 12288) ? 1 : 0 in
  let e = (sz == 16384) ? 1 : 0 in
  ((a + b + c + d + e) > 0) ? 1 : 0;

// 8048 JMP/CALL family: low nibble == 4 (0x04,0x14,...,0xF4), plus NOP(0x00), RET(0x83), RETR(0x93)
fn is_valid_op(op:int) -> int =
  let in_rng = ((op >= 0) ? 1 : 0) * ((op <= 255) ? 1 : 0) in
  let m16 = op % 16 in
  let is_jc = (m16 == 4) ? 1 : 0 in
  let is_nop = (op == 0) ? 1 : 0 in
  let is_ret = (op == 131) ? 1 : 0 in
  let is_retr = (op == 147) ? 1 : 0 in
  let ok = ((is_jc + is_nop + is_ret + is_retr) > 0) ? 1 : 0 in
  in_rng * ok;

fn scan_hdr_step(s:ints, i:int) -> ints =
  let v = r(s, i) in
  let ffc = r(s, 7901) in
  let bbc = r(s, 7902) in
  let is_ff = (v == 255) ? 1 : 0 in
  let is_bad = ((v < 0) ? 1 : 0) + ((v > 255) ? 1 : 0) in
  let s1 = w(s, 7901, ffc + is_ff) in
  w(s1, 7902, bbc + ((is_bad > 0) ? 1 : 0));

fn validate_o2(s:ints) -> ints =
  let s1 = w(w(w(s, 7899, 0), 7901, 0), 7902, 0) in
  let hdr_len = r(s1, 7900) in
  let rom_sz = r(s1, 7898) in
  let s2 = c_set_err(s1, (hdr_len < 16) ? 1 : 0, 1) in
  let s3 = c_set_err(s2, (is_valid_rom_size(rom_sz) == 0) ? 1 : 0, 2) in
  let s4 = iterate(scan_hdr_step, 16, s3) in
  let ffc = r(s4, 7901) in
  let bbc = r(s4, 7902) in
  let v0 = r(s4, 0) in
  let v3 = r(s4, 3) in
  let v7 = r(s4, 7) in
  let s5 = c_set_err(s4, (bbc > 0) ? 1 : 0, 7) in
  let s6 = c_set_err(s5, (ffc == 16) ? 1 : 0, 3) in
  let s7 = c_set_err(s6, (is_valid_op(v0) == 0) ? 1 : 0, 4) in
  let s8 = c_set_err(s7, (is_valid_op(v3) == 0) ? 1 : 0, 5) in
  c_set_err(s8, (is_valid_op(v7) == 0) ? 1 : 0, 6);

// Header construction helpers
fn zero_hdr_step(s:ints, i:int) -> ints = w(s, i, 0);
fn ff_hdr_step(s:ints, i:int) -> ints = w(s, i, 255);

fn make_hdr(s:ints, rom_sz:int, hdr_len:int, op0:int, op3:int, op7:int) -> ints =
  let s1 = iterate(zero_hdr_step, 16, s) in
  let s2 = w(w(s1, 7898, rom_sz), 7900, hdr_len) in
  w(w(w(s2, 0, op0), 3, op3), 7, op7);

fn make_ff_hdr(s:ints, rom_sz:int) -> ints =
  let s1 = iterate(ff_hdr_step, 16, s) in
  w(w(s1, 7898, rom_sz), 7900, 16);

fn record_case(s:ints, idx:int, expected_err:int) -> ints =
  let s1 = validate_o2(s) in
  let got = r(s1, 7899) in
  let ok = (got == expected_err) ? 1 : 0 in
  let s2 = w(s1, 7944 + idx, ok) in
  w(s2, 7988 + idx, got);

fn run_suite_a(s:ints) -> ints =
  // 0..4: all 5 standard ROM sizes with JMP/CALL/RETR
  let s0 = record_case(make_hdr(s, 2048, 16, 4, 147, 131), 0, 0) in
  let s1 = record_case(make_hdr(s0, 4096, 16, 36, 147, 147), 1, 0) in
  let s2 = record_case(make_hdr(s1, 8192, 16, 68, 131, 147), 2, 0) in
  let s3 = record_case(make_hdr(s2, 12288, 16, 100, 4, 4), 3, 0) in
  let s4 = record_case(make_hdr(s3, 16384, 16, 132, 20, 52), 4, 0) in
  // 5..10: JMP/CALL opcode family sweep (0xA4..0xF4, 0x14..0x74)
  let s5 = record_case(make_hdr(s4, 2048, 16, 164, 196, 228), 5, 0) in
  let s6 = record_case(make_hdr(s5, 4096, 16, 20, 52, 84), 6, 0) in
  let s7 = record_case(make_hdr(s6, 8192, 16, 116, 148, 180), 7, 0) in
  let s8 = record_case(make_hdr(s7, 2048, 16, 212, 244, 4), 8, 0) in
  // 9..10: NOP (0x00), RET (0x83), RETR (0x93) at all vectors
  let s9 = record_case(make_hdr(s8, 2048, 16, 0, 0, 0), 9, 0) in
  record_case(make_hdr(s9, 4096, 16, 131, 147, 0), 10, 0);

fn run_suite_b(s:ints) -> ints =
  // 11..14: remaining JMP/CALL pairings
  let s11 = record_case(make_hdr(s, 2048, 16, 244, 0, 147), 11, 0) in
  let s12 = record_case(make_hdr(s11, 4096, 16, 196, 228, 244), 12, 0) in
  let s13 = record_case(make_hdr(s12, 8192, 16, 147, 131, 147), 13, 0) in
  let s14 = record_case(make_hdr(s13, 16384, 16, 4, 4, 4), 14, 0) in
  // 15..18: truncated headers (0, 1, 7, 15) -> err 1
  let s15 = record_case(make_hdr(s14, 2048, 0, 4, 147, 131), 15, 1) in
  let s16 = record_case(make_hdr(s15, 2048, 1, 4, 147, 131), 16, 1) in
  let s17 = record_case(make_hdr(s16, 4096, 7, 4, 147, 131), 17, 1) in
  let s18 = record_case(make_hdr(s17, 8192, 15, 4, 147, 131), 18, 1) in
  // 19..21: non-standard ROM sizes -> err 2
  let s19 = record_case(make_hdr(s18, 0, 16, 4, 147, 131), 19, 2) in
  let s20 = record_case(make_hdr(s19, 1024, 16, 4, 147, 131), 20, 2) in
  record_case(make_hdr(s20, 3072, 16, 4, 147, 131), 21, 2);

fn run_suite_c(s:ints) -> ints =
  // 22..26: more non-standard ROM sizes -> err 2
  let s22 = record_case(make_hdr(s, 6144, 16, 4, 147, 131), 22, 2) in
  let s23 = record_case(make_hdr(s22, 24576, 16, 4, 147, 131), 23, 2) in
  let s24 = record_case(make_hdr(s23, 32768, 16, 4, 147, 131), 24, 2) in
  let s25 = record_case(make_hdr(s24, 4095, 16, 4, 147, 131), 25, 2) in
  let s26 = record_case(make_hdr(s25, -2048, 16, 4, 147, 131), 26, 2) in
  // 27..28: all-0xFF blank ROM -> err 3
  let s27 = record_case(make_ff_hdr(s26, 2048), 27, 3) in
  let s28 = record_case(make_ff_hdr(s27, 4096), 28, 3) in
  // 29..32: invalid reset vector 0x00 -> err 4
  let s29 = record_case(make_hdr(s28, 2048, 16, 1, 147, 131), 29, 4) in
  let s30 = record_case(make_hdr(s29, 2048, 16, 2, 147, 131), 30, 4) in
  let s31 = record_case(make_hdr(s30, 4096, 16, 128, 147, 131), 31, 4) in
  record_case(make_hdr(s31, 8192, 16, 255, 147, 131), 32, 4);

fn run_suite_d(s:ints) -> ints =
  // 33..35: invalid ext IRQ vector 0x03 -> err 5
  let s33 = record_case(make_hdr(s, 2048, 16, 4, 5, 131), 33, 5) in
  let s34 = record_case(make_hdr(s33, 4096, 16, 4, 16, 131), 34, 5) in
  let s35 = record_case(make_hdr(s34, 8192, 16, 4, 192, 131), 35, 5) in
  // 36..38: invalid timer IRQ vector 0x07 -> err 6
  let s36 = record_case(make_hdr(s35, 2048, 16, 4, 147, 6), 36, 6) in
  let s37 = record_case(make_hdr(s36, 4096, 16, 4, 147, 119), 37, 6) in
  let s38 = record_case(make_hdr(s37, 8192, 16, 4, 147, 170), 38, 6) in
  // 39..41: out-of-range byte in header -> err 7
  let s39 = record_case(make_hdr(s38, 2048, 16, -1, 147, 131), 39, 7) in
  let s40 = record_case(make_hdr(s39, 2048, 16, 256, 147, 131), 40, 7) in
  let s41 = record_case(w(make_hdr(s40, 4096, 16, 4, 147, 131), 15, 300), 41, 7) in
  // 42..43: edge-valid 0x04/0x83/0x93 at 12288 & 16384 with non-zero filler bytes
  let s42 = record_case(w(make_hdr(s41, 12288, 16, 4, 131, 147), 1, 255), 42, 0) in
  record_case(w(make_hdr(s42, 16384, 16, 244, 147, 131), 15, 255), 43, 0);

fn run_tests(s:ints) -> ints =
  run_suite_d(run_suite_c(run_suite_b(run_suite_a(s))));

fn sum_pass_step(s:ints, i:int) -> ints =
  let prev = r(s, 7938) in
  let flag = r(s, 7944 + i) in
  w(s, 7938, prev + flag);

fn finalize_summary(s:ints) -> ints =
  let s1 = w(s, 7938, 0) in
  let s2 = iterate(sum_pass_step, 44, s1) in
  let passed = r(s2, 7938) in
  let failed = 44 - passed in
  let all_ok = (failed == 0) ? 1 : 0 in
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1328698929);

fn main(s:ints) -> ints =
  finalize_summary(run_tests(s));
