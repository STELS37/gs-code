// Pure-GS zero-libc strict ZX Spectrum (.pzx) chunked pulse tape image
// parser and security verifier gate.
// Strictly linear s:ints, ZERO recursion, ZERO nested iterate,
// zero eager ints_set inside ternaries, zero signed i32 bit-31 shifts,
// zero reserved words, zero external imports.
//
// Input buffer: s[0..1023] (length at s[7900])
// Scratch:      s[7899]=err, s[7900]=len, s[7901]=pos, s[7902]=chunk_cnt
// Summary:      s[7936..7943] = (1, 44, pass, fail, 1, 1, 1, 1348098097) ("PZX1")
// Per-case ok:  s[7944..7987] (1=PASS, 0=FAIL)
// Per-case err: s[7988..8031] (got error code)

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn cw(s:ints, cond:int, o:int, v:int) -> ints =
  let old = r(s, o) in
  w(s, o, (cond == 1) ? v : old);

fn c_set_err(s:ints, cond:int, code:int) -> ints =
  let cur = r(s, 7899) in
  w(s, 7899, (cur == 0 && cond == 1) ? code : cur);

fn tag4(a:int, b:int, c:int, d:int, e0:int, e1:int, e2:int, e3:int) -> int =
  (a == e0 && b == e1 && c == e2 && d == e3) ? 1 : 0;

// Returns: 1=PZXT, 2=PULS, 3=DATA, 4=PAUS, 5=BRWS, 6=STOP, 0=unknown
fn classify_tag(a:int, b:int, c:int, d:int) -> int =
  (tag4(a, b, c, d, 80, 90, 88, 84) == 1) ? 1 :
  (tag4(a, b, c, d, 80, 85, 76, 83) == 1) ? 2 :
  (tag4(a, b, c, d, 68, 65, 84, 65) == 1) ? 3 :
  (tag4(a, b, c, d, 80, 65, 85, 83) == 1) ? 4 :
  (tag4(a, b, c, d, 66, 82, 87, 83) == 1) ? 5 :
  (tag4(a, b, c, d, 83, 84, 79, 80) == 1) ? 6 : 0;

fn chunk_step(s:ints, k:int) -> ints =
  let err = r(s, 7899) in
  let len = r(s, 7900) in
  let pos = r(s, 7901) in
  let cc0 = r(s, 7902) in
  let active = (err == 0 && pos < len) ? 1 : 0 in
  let trunc_hdr = (active == 1 && (len - pos) < 8) ? 1 : 0 in
  let ok_hdr = (active == 1 && trunc_hdr == 0) ? 1 : 0 in
  let a = r(s, pos) in
  let b = r(s, pos + 1) in
  let c = r(s, pos + 2) in
  let d = r(s, pos + 3) in
  let tid = classify_tag(a, b, c, d) in
  let b0 = r(s, pos + 4) in
  let b1 = r(s, pos + 5) in
  let b2 = r(s, pos + 6) in
  let b3 = r(s, pos + 7) in
  let ovf = (ok_hdr == 1 && b3 >= 128) ? 1 : 0 in
  let sz = (ok_hdr == 1 && ovf == 0) ? (b0 + b1 * 256 + b2 * 65536 + b3 * 16777216) : 0 in
  let is_first = (pos == 0) ? 1 : 0 in
  let is_bad_t = (tid == 0) ? 1 : 0 in
  let is_not_pzxt = (tid != 1) ? 1 : 0 in
  let bad_first = ok_hdr * is_first * is_not_pzxt in
  let bad_tag = ok_hdr * (1 - is_first) * is_bad_t in
  let rem_after_hdr = (ok_hdr == 1) ? (len - pos - 8) : 0 in
  let oob = (ok_hdr == 1 && ovf == 0 && sz > rem_after_hdr) ? 1 : 0 in
  let ok_pay = (ok_hdr == 1 && bad_first == 0 && bad_tag == 0 && ovf == 0 && oob == 0) ? 1 : 0 in
  let maj = r(s, pos + 8) in
  let minv = r(s, pos + 9) in
  let bad_pzxt = (ok_pay == 1 && tid == 1 && (sz < 2 || maj != 1 || minv > 0)) ? 1 : 0 in
  let bad_paus = (ok_pay == 1 && tid == 4 && sz != 4) ? 1 : 0 in
  let bad_stop = (ok_pay == 1 && tid == 6 && sz != 2) ? 1 : 0 in
  let s1 = c_set_err(s, trunc_hdr, 1) in
  let s2 = c_set_err(s1, bad_first, 2) in
  let s3 = c_set_err(s2, bad_tag, 4) in
  let s4 = c_set_err(s3, ovf, 5) in
  let s5 = c_set_err(s4, oob, 6) in
  let s6 = c_set_err(s5, bad_pzxt, 3) in
  let s7 = c_set_err(s6, bad_paus, 7) in
  let s8 = c_set_err(s7, bad_stop, 8) in
  let adv = (ok_pay == 1 && bad_pzxt == 0 && bad_paus == 0 && bad_stop == 0) ? 1 : 0 in
  let next_pos = pos + 8 + sz in
  let s9 = w(s8, 7901, (adv == 1) ? next_pos : pos) in
  let next_cc = cc0 + 1 in
  w(s9, 7902, (adv == 1) ? next_cc : cc0);

fn validate_pzx(s:ints) -> ints =
  let s1 = w(w(w(s, 7899, 0), 7901, 0), 7902, 0) in
  let len = r(s1, 7900) in
  let s2 = c_set_err(s1, (len < 8) ? 1 : 0, 1) in
  let s3 = iterate(chunk_step, 16, s2) in
  let err = r(s3, 7899) in
  let pos = r(s3, 7901) in
  let err_z = (err == 0) ? 1 : 0 in
  let rem = (pos < len) ? 1 : 0 in
  let neq = (pos != len) ? 1 : 0 in
  let s4 = c_set_err(s3, err_z * rem, 9) in
  c_set_err(s4, err_z * neq, 1);

// Buffer append helpers
fn pb(s:ints, b:int) -> ints =
  let p = r(s, 7900) in
  w(w(s, p, b), 7900, p + 1);

fn pb2(s:ints, a:int, b:int) -> ints = pb(pb(s, a), b);
fn pb4(s:ints, a:int, b:int, c:int, d:int) -> ints = pb(pb(pb(pb(s, a), b), c), d);
fn clear_buf(s:ints) -> ints = w(s, 7900, 0);

fn add_hdr(s:ints, a:int, b:int, c:int, d:int, sz:int) -> ints =
  let b0 = sz % 256 in
  let b1 = (sz / 256) % 256 in
  let b2 = (sz / 65536) % 256 in
  let b3 = (sz / 16777216) % 256 in
  pb4(pb4(s, a, b, c, d), b0, b1, b2, b3);

fn add_pzxt(s:ints, sz:int, maj:int, minv:int) -> ints =
  let s1 = add_hdr(s, 80, 90, 88, 84, sz) in
  pb2(s1, maj, minv);

fn add_pzxt_ok(s:ints) -> ints = add_pzxt(clear_buf(s), 2, 1, 0);
fn add_puls(s:ints, sz:int) -> ints = add_hdr(s, 80, 85, 76, 83, sz);
fn add_data(s:ints, sz:int) -> ints = add_hdr(s, 68, 65, 84, 65, sz);
fn add_paus(s:ints) -> ints = pb4(add_hdr(s, 80, 65, 85, 83, 4), 10, 0, 0, 0);
fn add_brws(s:ints, sz:int) -> ints = add_hdr(s, 66, 82, 87, 83, sz);
fn add_stop(s:ints) -> ints = pb2(add_hdr(s, 83, 84, 79, 80, 2), 0, 0);

fn add_zeros_step(s:ints, i:int) -> ints = pb(s, 0);
fn add_paus_step(s:ints, i:int) -> ints = add_paus(s);
fn add_z1(s:ints) -> ints = pb(s, 0);
fn add_z2(s:ints) -> ints = pb2(s, 0, 0);
fn add_z3(s:ints) -> ints = pb(pb2(s, 0, 0), 0);
fn add_z4(s:ints) -> ints = pb4(s, 0, 0, 0, 0);
fn add_z5(s:ints) -> ints = pb(pb4(s, 0, 0, 0, 0), 0);
fn add_z7(s:ints) -> ints = pb(pb2(pb4(s, 0, 0, 0, 0), 0, 0), 0);
fn add_z16(s:ints) -> ints = iterate(add_zeros_step, 16, s);
fn add_15_paus(s:ints) -> ints = iterate(add_paus_step, 15, s);

fn record_case(s:ints, idx:int, expected_err:int) -> ints =
  let s1 = validate_pzx(s) in
  let got = r(s1, 7899) in
  let ok = (got == expected_err) ? 1 : 0 in
  let s2 = w(s1, 7944 + idx, ok) in
  w(s2, 7988 + idx, got);

fn run_suite_a(s:ints) -> ints =
  // 0: valid minimal PZXT(2, 1, 0)
  let s0 = record_case(add_pzxt_ok(s), 0, 0) in
  // 1: valid PZXT + PAUS
  let s1 = record_case(add_paus(add_pzxt_ok(s0)), 1, 0) in
  // 2: valid PZXT + STOP
  let s2 = record_case(add_stop(add_pzxt_ok(s1)), 2, 0) in
  // 3: valid PZXT + PULS(0)
  let s3 = record_case(add_puls(add_pzxt_ok(s2), 0), 3, 0) in
  // 4: valid PZXT + DATA(0)
  let s4 = record_case(add_data(add_pzxt_ok(s3), 0), 4, 0) in
  // 5: valid PZXT + BRWS(0)
  let s5 = record_case(add_brws(add_pzxt_ok(s4), 0), 5, 0) in
  // 6: valid PZXT + PULS(4) + DATA(4) + PAUS + BRWS(2) + STOP
  let c6 = add_stop(pb2(add_brws(add_paus(add_z4(add_data(add_z4(add_puls(add_pzxt_ok(s5), 4)), 4))), 2), 65, 66)) in
  let s6 = record_case(c6, 6, 0) in
  // 7: valid PZXT with extra info bytes (size=6, major=1, minor=0, "INFO")
  let s7 = record_case(pb4(add_pzxt(clear_buf(s6), 6, 1, 0), 73, 78, 70, 79), 7, 0) in
  // 8: valid exactly 16 chunks (1 PZXT + 15 PAUS)
  let s8 = record_case(add_15_paus(add_pzxt_ok(s7)), 8, 0) in
  // 9: valid multiple PULS chunks
  let s9 = record_case(add_z2(add_puls(add_z2(add_puls(add_pzxt_ok(s8), 2)), 2)), 9, 0) in
  // 10: valid multiple DATA chunks
  record_case(add_z1(add_data(add_z3(add_data(add_pzxt_ok(s9), 3)), 1)), 10, 0);

fn run_suite_b(s:ints) -> ints =
  // 11: valid PZXT + PAUS + STOP + PZXT(2,1,0)
  let s11 = record_case(pb2(add_hdr(add_stop(add_paus(add_pzxt_ok(s))), 80, 90, 88, 84, 2), 1, 0), 11, 0) in
  // 12: valid PZXT + BRWS(16)
  let s12 = record_case(add_z16(add_brws(add_pzxt_ok(s11), 16)), 12, 0) in
  // 13: valid PZXT + PULS(1) + DATA(1) + PAUS + STOP
  let s13 = record_case(add_stop(add_paus(pb(add_data(pb(add_puls(add_pzxt_ok(s12), 1), 0), 1), 0))), 13, 0) in
  // 14: empty input -> err 1
  let s14 = record_case(clear_buf(s13), 14, 1) in
  // 15: truncated 1 byte -> err 1
  let s15 = record_case(pb(clear_buf(s14), 80), 15, 1) in
  // 16: truncated 7 bytes -> err 1
  let s16 = record_case(pb(pb2(pb4(clear_buf(s15), 80, 90, 88, 84), 2, 0), 0), 16, 1) in
  // 17: trailing garbage 1 byte -> err 1
  let s17 = record_case(pb(add_pzxt_ok(s16), 0), 17, 1) in
  // 18: trailing garbage 7 bytes -> err 1
  let s18 = record_case(add_z7(add_pzxt_ok(s17)), 18, 1) in
  // 19: bad first tag "PULS" -> err 2
  let s19 = record_case(add_puls(clear_buf(s18), 0), 19, 2) in
  // 20: bad first tag "DATA" -> err 2
  let s20 = record_case(add_data(clear_buf(s19), 0), 20, 2) in
  // 21: bad first tag "PAUS" -> err 2
  record_case(add_paus(clear_buf(s20)), 21, 2);

fn run_suite_c(s:ints) -> ints =
  // 22: bad first tag "STOP" -> err 2
  let s22 = record_case(add_stop(clear_buf(s)), 22, 2) in
  // 23: bad first tag "BRWS" -> err 2
  let s23 = record_case(add_brws(clear_buf(s22), 0), 23, 2) in
  // 24: bad first tag "XXXX" -> err 2
  let s24 = record_case(add_hdr(clear_buf(s23), 88, 88, 88, 88, 0), 24, 2) in
  // 25: PZXT size=0 -> err 3
  let s25 = record_case(add_hdr(clear_buf(s24), 80, 90, 88, 84, 0), 25, 3) in
  // 26: PZXT size=1 -> err 3
  let s26 = record_case(pb(add_hdr(clear_buf(s25), 80, 90, 88, 84, 1), 1), 26, 3) in
  // 27: PZXT major=0 -> err 3
  let s27 = record_case(add_pzxt(clear_buf(s26), 2, 0, 0), 27, 3) in
  // 28: PZXT major=2 -> err 3
  let s28 = record_case(add_pzxt(clear_buf(s27), 2, 2, 0), 28, 3) in
  // 29: PZXT minor=1 -> err 3
  let s29 = record_case(add_pzxt(clear_buf(s28), 2, 1, 1), 29, 3) in
  // 30: PZXT minor=255 -> err 3
  let s30 = record_case(add_pzxt(clear_buf(s29), 2, 1, 255), 30, 3) in
  // 31: unknown 2nd tag "JUNK" -> err 4
  let s31 = record_case(add_hdr(add_pzxt_ok(s30), 74, 85, 78, 75, 0), 31, 4) in
  // 32: unknown 2nd tag lowercase "puls" -> err 4
  record_case(add_hdr(add_pzxt_ok(s31), 112, 117, 108, 115, 0), 32, 4);

fn run_suite_d(s:ints) -> ints =
  // 33: bit-31 overflow on PZXT size (0x80000000) -> err 5
  let s33 = record_case(pb4(pb4(clear_buf(s), 80, 90, 88, 84), 0, 0, 0, 128), 33, 5) in
  // 34: bit-31 overflow on PULS size (0xFFFFFFFF) -> err 5
  let s34 = record_case(pb4(pb4(add_pzxt_ok(s33), 80, 85, 76, 83), 255, 255, 255, 255), 34, 5) in
  // 35: OOB payload on PZXT (claims size=10, only 2 present) -> err 6
  let s35 = record_case(add_pzxt(clear_buf(s34), 10, 1, 0), 35, 6) in
  // 36: OOB payload on PULS (claims size=5, only 4 present) -> err 6
  let s36 = record_case(add_z4(add_puls(add_pzxt_ok(s35), 5)), 36, 6) in
  // 37: OOB payload on DATA (claims size=8, 0 present) -> err 6
  let s37 = record_case(add_data(add_pzxt_ok(s36), 8), 37, 6) in
  // 38: PAUS size=0 -> err 7
  let s38 = record_case(add_hdr(add_pzxt_ok(s37), 80, 65, 85, 83, 0), 38, 7) in
  // 39: PAUS size=2 -> err 7
  let s39 = record_case(pb2(add_hdr(add_pzxt_ok(s38), 80, 65, 85, 83, 2), 0, 0), 39, 7) in
  // 40: PAUS size=5 -> err 7
  let s40 = record_case(add_z5(add_hdr(add_pzxt_ok(s39), 80, 65, 85, 83, 5)), 40, 7) in
  // 41: STOP size=0 -> err 8
  let s41 = record_case(add_hdr(add_pzxt_ok(s40), 83, 84, 79, 80, 0), 41, 8) in
  // 42: STOP size=4 -> err 8
  let s42 = record_case(add_z4(add_hdr(add_pzxt_ok(s41), 83, 84, 79, 80, 4)), 42, 8) in
  // 43: 17 chunks (cap > 16) -> err 9
  record_case(add_stop(add_15_paus(add_pzxt_ok(s42))), 43, 9);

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
  w(w(w(w(w(w(w(s2, 7936, all_ok), 7937, 44), 7939, failed), 7940, 1), 7941, 1), 7942, 1), 7943, 1348098097);

fn main(s:ints) -> ints =
  finalize_summary(run_tests(s));
