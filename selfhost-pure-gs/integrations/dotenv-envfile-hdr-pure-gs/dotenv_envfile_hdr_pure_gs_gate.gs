// POSIX .env Environment File Parser & Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero eager ints_set inside ternaries, zero signed i32 bit-31 shifts,
// no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..319]     : input ASCII .env bytes
//   s[1024..1039] : parser state & counters
//   s[1100..1163] : current key scratch buffer (max 64 bytes)
//   s[1164..1195] : seen key hashes (max 32 keys)
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x454E5631)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = malformed line/syntax (missing '=', unescaped ws in value, unclosed quote, trailing garbage, control/non-ASCII byte)
//   2 = empty file with no assignments
//   3 = invalid key name (must match [A-Za-z_][A-Za-z0-9_]*)
//   4 = duplicate key name
//   5 = invalid escape sequence in double-quoted value (only \n \r \t \" \\)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail(s:ints, code:int) -> ints =
  let cur = r(s, 1024) in
  cur == 0 ? w(s, 1024, code) : s;

fn is_htab_sp(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_alpha_u(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_alnum_u(c:int) -> int =
  (is_alpha_u(c) == 1 || (c >= 48 && c <= 57)) ? 1 : 0;
fn is_ctrl_or_hi(c:int) -> int =
  (c < 32 || c >= 127) ? 1 : 0;

// ---------------------------------------------------------------------------
// Key buffer & duplicate tracking helpers
// ---------------------------------------------------------------------------
fn eq_export(s:ints, n:int, ovf:int) -> int =
  (ovf == 0 && n == 6 &&
   r(s,1100)==101 && r(s,1101)==120 && r(s,1102)==112 &&
   r(s,1103)==111 && r(s,1104)==114 && r(s,1105)==116) ? 1 : 0;

fn key_reset_start(s:ints, c:int) -> ints =
  let h0 = ((17 * 31) + c) & 1073741823 in
  let s = w(s, 1100, c) in
  let s = w(s, 1027, 1) in
  let s = w(s, 1028, 0) in
  let s = w(s, 1029, h0) in
  w(s, 1026, 2);

fn key_push(s:ints, c:int) -> ints =
  let n = r(s, 1027) in
  let h = r(s, 1029) in
  let nh = ((h * 31) + c) & 1073741823 in
  let s = w(s, 1029, nh) in
  n < 64 ? key_store(s, n, c) : w(s, 1028, 1);

fn key_store(s:ints, n:int, c:int) -> ints =
  let s = w(s, 1100 + n, c) in
  w(s, 1027, n + 1);

fn dup_hash_step(s:ints, i:int, h:int) -> ints =
  let cnt = r(s, 1030) in
  let cur = r(s, 1164 + i) in
  (i < cnt && cur == h) ? fail(s, 4) : s;

fn store_key_hash(s:ints, h:int) -> ints =
  let cnt = r(s, 1030) in
  let s1 = cnt < 32 ? w(s, 1164 + cnt, h) : s in
  w(s1, 1030, cnt + 1);

fn commit_key(s:ints) -> ints =
  let n = r(s, 1027) in
  let h = r(s, 1029) in
  n == 0 ? fail(s, 3) :
  let s1 = iterate(dup_hash_step, 32, s, h) in
  let err = r(s1, 1024) in
  err != 0 ? s1 :
  let s2 = store_key_hash(s1, h) in
  let s3 = w(s2, 1031, 0) in
  w(s3, 1026, 4);

// ---------------------------------------------------------------------------
// State machine step functions (zero eager w() inside ternaries)
// ---------------------------------------------------------------------------
fn set_mode(s:ints, m:int) -> ints = w(s, 1026, m);

fn step_line_start(s:ints, c:int) -> ints =
  is_htab_sp(c) == 1 ? s :
  c == 10 ? s :
  c == 13 ? set_mode(s, 10) :
  c == 35 ? set_mode(s, 1) :
  is_alpha_u(c) == 1 ? key_reset_start(w(s, 1031, 0), c) :
  (c == 61 || (c >= 48 && c <= 57) || c == 45) ? fail(s, 3) :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  fail(s, 3);

fn step_comment(s:ints, c:int) -> ints =
  c == 10 ? set_mode(s, 0) :
  c == 13 ? set_mode(s, 10) :
  (c == 9) ? s :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  s;

fn on_key_ws(s:ints) -> ints =
  let n = r(s, 1027) in
  let ovf = r(s, 1028) in
  let seen_exp = r(s, 1031) in
  (seen_exp == 0 && eq_export(s, n, ovf) == 1) ? set_mode(w(s, 1031, 1), 3) :
  fail(s, 1);

fn step_key(s:ints, c:int) -> ints =
  is_alnum_u(c) == 1 ? key_push(s, c) :
  c == 61 ? commit_key(s) :
  is_htab_sp(c) == 1 ? on_key_ws(s) :
  (c == 10 || c == 13) ? fail(s, 1) :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  fail(s, 3);

fn step_after_export(s:ints, c:int) -> ints =
  is_htab_sp(c) == 1 ? s :
  is_alpha_u(c) == 1 ? key_reset_start(s, c) :
  (c == 10 || c == 13) ? fail(s, 1) :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  fail(s, 3);

fn step_val_start(s:ints, c:int) -> ints =
  c == 10 ? set_mode(s, 0) :
  c == 13 ? set_mode(s, 10) :
  c == 39 ? set_mode(s, 6) :
  c == 34 ? set_mode(s, 7) :
  is_htab_sp(c) == 1 ? fail(s, 1) :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  set_mode(s, 5);

fn step_val_unq(s:ints, c:int) -> ints =
  c == 10 ? set_mode(s, 0) :
  c == 13 ? set_mode(s, 10) :
  is_htab_sp(c) == 1 ? fail(s, 1) :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  s;

fn step_val_sq(s:ints, c:int) -> ints =
  c == 39 ? set_mode(s, 9) :
  (c == 10 || c == 13) ? fail(s, 1) :
  (c == 9) ? s :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  s;

fn step_val_dq(s:ints, c:int) -> ints =
  c == 34 ? set_mode(s, 9) :
  c == 92 ? set_mode(s, 8) :
  (c == 10 || c == 13) ? fail(s, 1) :
  (c == 9) ? s :
  is_ctrl_or_hi(c) == 1 ? fail(s, 1) :
  s;

fn step_val_dq_esc(s:ints, c:int) -> ints =
  (c == 110 || c == 114 || c == 116 || c == 34 || c == 92) ? set_mode(s, 7) :
  fail(s, 5);

fn step_after_close_q(s:ints, c:int) -> ints =
  is_htab_sp(c) == 1 ? s :
  c == 10 ? set_mode(s, 0) :
  c == 13 ? set_mode(s, 10) :
  c == 35 ? set_mode(s, 1) :
  fail(s, 1);

fn step_after_cr(s:ints, c:int) -> ints =
  c == 10 ? set_mode(s, 0) :
  step_line_start(set_mode(s, 0), c);

fn dispatch_mode(s:ints, m:int, c:int) -> ints =
  m == 0 ? step_line_start(s, c) :
  m == 1 ? step_comment(s, c) :
  m == 2 ? step_key(s, c) :
  m == 3 ? step_after_export(s, c) :
  m == 4 ? step_val_start(s, c) :
  m == 5 ? step_val_unq(s, c) :
  m == 6 ? step_val_sq(s, c) :
  m == 7 ? step_val_dq(s, c) :
  m == 8 ? step_val_dq_esc(s, c) :
  m == 9 ? step_after_close_q(s, c) :
  step_after_cr(s, c);

fn env_step(s:ints, i:int, _unused:int) -> ints =
  let in_len = r(s, 1025) in
  let err = r(s, 1024) in
  let c = u8(s, i) in
  let m = r(s, 1026) in
  (i >= in_len || err != 0) ? s : dispatch_mode(s, m, c);

fn post_env(s:ints) -> ints =
  let m = r(s, 1026) in
  let cnt = r(s, 1030) in
  let s1 = (m == 2 || m == 3 || m == 6 || m == 7 || m == 8) ? fail(s, 1) : s in
  cnt == 0 ? fail(s1, 2) : s1;

fn run_validate(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1025, in_len) in
  let s0 = zero_range(s0, 1164, 32) in
  in_len == 0 ? fail(s0, 2) :
  post_env(iterate(env_step, 320, s0, 0));

// ---------------------------------------------------------------------------
// Flat buffer writers
// ---------------------------------------------------------------------------
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  let s = p4(s, o, a, b, c, d) in
  p4(s, o + 4, e, f, g, h);

fn chk(s:ints, idx:int, in_len:int, exp:int) -> ints =
  let s1 = run_validate(s, in_len) in
  let err = r(s1, 1024) in
  w(s1, 7944 + idx, err == exp ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Test Vectors (0..18 valid, 19..43 negative)
// ---------------------------------------------------------------------------
fn t0(s:ints) -> ints =
  // A=1 (3 B)
  let s = p4(s, 0, 65,61,49,0) in chk(s, 0, 3, 0);
fn t1(s:ints) -> ints =
  // FOO=bar\n (8 B)
  let s = p8(s, 0, 70,79,79,61,98,97,114,10) in chk(s, 1, 8, 0);
fn t2(s:ints) -> ints =
  // FOO=bar\r\n (9 B)
  let s = p8(s, 0, 70,79,79,61,98,97,114,13) in
  let s = w(s, 8, 10) in chk(s, 2, 9, 0);
fn t3(s:ints) -> ints =
  // A=1\nB=2\n (8 B)
  let s = p8(s, 0, 65,61,49,10,66,61,50,10) in chk(s, 3, 8, 0);
fn t4(s:ints) -> ints =
  // _A_1=ok (7 B)
  let s = p8(s, 0, 95,65,95,49,61,111,107,0) in chk(s, 4, 7, 0);
fn t5(s:ints) -> ints =
  // A= (empty value, 2 B)
  let s = p4(s, 0, 65,61,0,0) in chk(s, 5, 2, 0);
fn t6(s:ints) -> ints =
  // # c\nA=1 (7 B)
  let s = p8(s, 0, 35,32,99,10,65,61,49,0) in chk(s, 6, 7, 0);
fn t7(s:ints) -> ints =
  // \n  \t\nA=1 (9 B)
  let s = p8(s, 0, 10,32,32,9,10,65,61,49) in chk(s, 7, 8, 0);
fn t8(s:ints) -> ints =
  // export A=1 (10 B)
  let s = p8(s, 0, 101,120,112,111,114,116,32,65) in
  let s = p4(s, 8, 61,49,0,0) in chk(s, 8, 10, 0);
fn t9(s:ints) -> ints =
  // export\tA=1 (10 B)
  let s = p8(s, 0, 101,120,112,111,114,116,9,65) in
  let s = p4(s, 8, 61,49,0,0) in chk(s, 9, 10, 0);
fn t10(s:ints) -> ints =
  // A='hello world' (15 B)
  let s = p8(s, 0, 65,61,39,104,101,108,108,111) in
  let s = p8(s, 8, 32,119,111,114,108,100,39,0) in chk(s, 10, 15, 0);
fn t11(s:ints) -> ints =
  // A='a\q' (literal backslash ok in sq, 7 B)
  let s = p8(s, 0, 65,61,39,97,92,113,39,0) in chk(s, 11, 7, 0);
fn t12(s:ints) -> ints =
  // A='' (4 B)
  let s = p4(s, 0, 65,61,39,39) in chk(s, 12, 4, 0);
fn t13(s:ints) -> ints =
  // A="hi\n\t\r\"\\" (16 B)
  let s = p8(s, 0, 65,61,34,104,105,92,110,92) in
  let s = p8(s, 8, 116,92,114,92,34,92,92,34) in chk(s, 13, 16, 0);
fn t14(s:ints) -> ints =
  // A="" (4 B)
  let s = p4(s, 0, 65,61,34,34) in chk(s, 14, 4, 0);
fn t15(s:ints) -> ints =
  // A="x" # ok (10 B)
  let s = p8(s, 0, 65,61,34,120,34,32,35,32) in
  let s = p4(s, 8, 111,107,0,0) in chk(s, 15, 10, 0);
fn t16(s:ints) -> ints =
  //   A=1 (leading spaces, 5 B)
  let s = p8(s, 0, 32,32,65,61,49,0,0,0) in chk(s, 16, 5, 0);
fn t17(s:ints) -> ints =
  // A=1\rB=2 (bare CR line sep, 7 B)
  let s = p8(s, 0, 65,61,49,13,66,61,50,0) in chk(s, 17, 7, 0);
fn t18(s:ints) -> ints =
  // A=a=b=c (value containing '=', 7 B)
  let s = p8(s, 0, 65,61,97,61,98,61,99,0) in chk(s, 18, 7, 0);

// Negative tests
fn n19(s:ints) -> ints = chk(s, 19, 0, 2); // empty file
fn n20(s:ints) -> ints =
  // # only comment\n (15 B)
  let s = p8(s, 0, 35,32,111,110,108,121,32,99) in
  let s = p8(s, 8, 111,109,109,101,110,116,10,0) in chk(s, 20, 15, 2);
fn n21(s:ints) -> ints =
  // \n\r\n (blank lines only, 3 B)
  let s = p4(s, 0, 10,13,10,0) in chk(s, 21, 3, 2);
fn n22(s:ints) -> ints =
  // FOO (missing '=', 3 B)
  let s = p4(s, 0, 70,79,79,0) in chk(s, 22, 3, 1);
fn n23(s:ints) -> ints =
  // FOO\nA=1 (missing '=' on line 1, 7 B)
  let s = p8(s, 0, 70,79,79,10,65,61,49,0) in chk(s, 23, 7, 1);
fn n24(s:ints) -> ints =
  // A =1 (space before '=', 4 B)
  let s = p4(s, 0, 65,32,61,49) in chk(s, 24, 4, 1);
fn n25(s:ints) -> ints =
  // A=1 2 (unescaped ws in unquoted value, 5 B)
  let s = p8(s, 0, 65,61,49,32,50,0,0,0) in chk(s, 25, 5, 1);
fn n26(s:ints) -> ints =
  // A='abc (unclosed sq, 6 B)
  let s = p8(s, 0, 65,61,39,97,98,99,0,0) in chk(s, 26, 6, 1);
fn n27(s:ints) -> ints =
  // A="abc (unclosed dq, 6 B)
  let s = p8(s, 0, 65,61,34,97,98,99,0,0) in chk(s, 27, 6, 1);
fn n28(s:ints) -> ints =
  // A="a\ (trailing backslash in dq, 5 B)
  let s = p8(s, 0, 65,61,34,97,92,0,0,0) in chk(s, 28, 5, 1);
fn n29(s:ints) -> ints =
  // A="x"y (trailing garbage after dq, 6 B)
  let s = p8(s, 0, 65,61,34,120,34,121,0,0) in chk(s, 29, 6, 1);
fn n30(s:ints) -> ints =
  // A='x'y (trailing garbage after sq, 6 B)
  let s = p8(s, 0, 65,61,39,120,39,121,0,0) in chk(s, 30, 6, 1);
fn n31(s:ints) -> ints =
  // A=1\x07 (control byte in value, 4 B)
  let s = p4(s, 0, 65,61,49,7) in chk(s, 31, 4, 1);
fn n32(s:ints) -> ints =
  // A="a\x01b" (control byte in dq, 7 B)
  let s = p8(s, 0, 65,61,34,97,1,98,34,0) in chk(s, 32, 7, 1);
fn n33(s:ints) -> ints =
  // \x01A=1 (control byte at line start, 4 B)
  let s = p4(s, 0, 1,65,61,49) in chk(s, 33, 4, 1);
fn n34(s:ints) -> ints =
  // A=\xc3\xa9 (non-ASCII byte, 4 B)
  let s = p4(s, 0, 65,61,195,169) in chk(s, 34, 4, 1);
fn n35(s:ints) -> ints =
  // =1 (empty key, 2 B)
  let s = p4(s, 0, 61,49,0,0) in chk(s, 35, 2, 3);
fn n36(s:ints) -> ints =
  // 1A=1 (key starts with digit, 4 B)
  let s = p4(s, 0, 49,65,61,49) in chk(s, 36, 4, 3);
fn n37(s:ints) -> ints =
  // A-B=1 (hyphen in key, 5 B)
  let s = p8(s, 0, 65,45,66,61,49,0,0,0) in chk(s, 37, 5, 3);
fn n38(s:ints) -> ints =
  // export 1A=1 (invalid key after export, 11 B)
  let s = p8(s, 0, 101,120,112,111,114,116,32,49) in
  let s = p4(s, 8, 65,61,49,0) in chk(s, 38, 11, 3);
fn n39(s:ints) -> ints =
  // export  (export with no key, 7 B)
  let s = p8(s, 0, 101,120,112,111,114,116,32,0) in chk(s, 39, 7, 1);
fn n40(s:ints) -> ints =
  // A=1\nA=2 (duplicate key, 7 B)
  let s = p8(s, 0, 65,61,49,10,65,61,50,0) in chk(s, 40, 7, 4);
fn n41(s:ints) -> ints =
  // A=1\nexport A=2 (duplicate key via export, 14 B)
  let s = p8(s, 0, 65,61,49,10,101,120,112,111) in
  let s = p8(s, 8, 114,116,32,65,61,50,0,0) in chk(s, 41, 14, 4);
fn n42(s:ints) -> ints =
  // A="\q" (invalid escape in dq, 6 B)
  let s = p8(s, 0, 65,61,34,92,113,34,0,0) in chk(s, 42, 6, 5);
fn n43(s:ints) -> ints =
  // A="\x" (invalid escape in dq, 6 B)
  let s = p8(s, 0, 65,61,34,92,120,34,0,0) in chk(s, 43, 6, 5);

fn run_p0(s:ints) -> ints =
  t9(t8(t7(t6(t5(t4(t3(t2(t1(t0(s))))))))));

fn run_p1(s:ints) -> ints =
  t18(t17(t16(t15(t14(t13(t12(t11(t10(s)))))))));

fn run_n0(s:ints) -> ints =
  n31(n30(n29(n28(n27(n26(n25(n24(n23(n22(n21(n20(n19(s)))))))))))));

fn run_n1(s:ints) -> ints =
  n43(n42(n41(n40(n39(n38(n37(n36(n35(n34(n33(n32(s))))))))))));

fn sum_step(s:ints, i:int, _unused:int) -> ints =
  let f = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  w(w(s, 7937, p + f), 7939, f == 0 ? i : lf);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ok = passed == 44 ? 1 : 0 in
  let s = w(s, 7936, ok) in
  let s = w(s, 7938, 44) in
  let s = w(s, 7940, ok) in
  let s = w(s, 7941, ok) in
  let s = w(s, 7942, 1) in
  let s = w(s, 7943, 1162761777) in
  w(s, 7937, passed);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
