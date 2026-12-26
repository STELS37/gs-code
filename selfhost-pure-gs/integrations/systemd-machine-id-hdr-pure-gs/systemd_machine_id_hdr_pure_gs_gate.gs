// systemd-machine-id-hdr-pure-gs
// Pure-GS zero-libc validator for systemd machine-id(5) (/etc/machine-id).
//
// Spec rules (machine-id(5)):
//   - Either exactly 32 lowercase hexadecimal characters [0-9a-f]{32}, NOT all '0'
//   - Or the exact literal "uninitialized" (13 bytes)
//   - Followed by a single newline (LF or CRLF)
//   - Rejects uppercase/mixed hex, all-zero ID, wrong lengths, UUID hyphens,
//     whitespace, comments, missing/extra newline, bare CR, control bytes,
//     non-ASCII bytes, and empty/oversized inputs.
//
// MAGIC = 0x4D494443 ("MIDC") = 1296647235
// Output ABI (s:ints, size 8192):
//   s[0] = 0x4D494443 ("MIDC")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x4D494443)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = payload_len (len excluding trailing LF or CRLF)
//   s[203] = nonzero_seen (1 if any byte in [0..31] is not '0')
//   s[204] = bad_flag (1 if invalid byte encountered)
//   s[205] = validate result (1=valid, 0=invalid)
//   s[1000..5095] = input byte buffer

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);

fn is_lower_hex(b: int) -> int =
  let d1 = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0) in
  let d2 = band(b >= 97 ? 1 : 0, b <= 102 ? 1 : 0) in
  bor(d1, d2);

fn check_eol_cr(s: ints, n: int) -> ints =
  let prev = ints_get(s, 1000 + n - 2, 0) in
  let plen = prev == 13 ? (n - 2) : (n - 1) in
  ints_set(s, 202, plen);

fn check_eol_lf(s: ints, n: int) -> ints =
  let last = ints_get(s, 1000 + n - 1, 0) in
  last == 10 ? (n >= 2 ? check_eol_cr(s, n) : ints_set(s, 202, 0)) : ints_set(s, 204, 1);

fn check_eol(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  n <= 0 ? ints_set(s, 204, 1) : (n > 4096 ? ints_set(s, 204, 1) : check_eol_lf(s, n));

fn check_hex_step(s: ints, i: int, extra: int) -> ints =
  let b = ints_get(s, 1000 + i, 0) in
  let ok = is_lower_hex(b) in
  let bad = ints_get(s, 204, 0) in
  let nz = ints_get(s, 203, 0) in
  let bad2 = ok == 0 ? 1 : bad in
  let nz2 = b == 48 ? nz : 1 in
  let s1 = ints_set(s, 204, bad2) in
  ints_set(s1, 203, nz2);

fn check_uninit_byte(s: ints, idx: int, expected: int) -> ints =
  let b = ints_get(s, 1000 + idx, 0) in
  let bad = ints_get(s, 204, 0) in
  let bad2 = b == expected ? bad : 1 in
  ints_set(s, 204, bad2);

fn check_uninitialized(s: ints) -> ints =
  let s0 = check_uninit_byte(s, 0, 117) in
  let s1 = check_uninit_byte(s0, 1, 110) in
  let s2 = check_uninit_byte(s1, 2, 105) in
  let s3 = check_uninit_byte(s2, 3, 110) in
  let s4 = check_uninit_byte(s3, 4, 105) in
  let s5 = check_uninit_byte(s4, 5, 116) in
  let s6 = check_uninit_byte(s5, 6, 105) in
  let s7 = check_uninit_byte(s6, 7, 97) in
  let s8 = check_uninit_byte(s7, 8, 108) in
  let s9 = check_uninit_byte(s8, 9, 105) in
  let s10 = check_uninit_byte(s9, 10, 122) in
  let s11 = check_uninit_byte(s10, 11, 101) in
  check_uninit_byte(s11, 12, 100);

fn validate_hex32(s: ints) -> ints =
  let s4 = iterate(check_hex_step, 32, s, 0) in
  let bad1 = ints_get(s4, 204, 0) in
  let nz1 = ints_get(s4, 203, 0) in
  let ok = band(bad1 == 0 ? 1 : 0, nz1 == 1 ? 1 : 0) in
  ints_set(s4, 205, ok);

fn validate_uninit13(s: ints) -> ints =
  let s5 = check_uninitialized(s) in
  let bad2 = ints_get(s5, 204, 0) in
  let ok = bad2 == 0 ? 1 : 0 in
  ints_set(s5, 205, ok);

fn validate_buf(s: ints) -> ints =
  let s0 = ints_set(s, 202, 0) in
  let s1 = ints_set(s0, 203, 0) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = ints_set(s2, 205, 0) in
  let s4 = check_eol(s3) in
  let bad0 = ints_get(s4, 204, 0) in
  let plen = ints_get(s4, 202, 0) in
  let s5 = bad0 == 0 ? (plen == 32 ? validate_hex32(s4) : (plen == 13 ? validate_uninit13(s4) : s4)) : s4 in
  s5;

// Builder helpers
fn bclr(s: ints) -> ints =
  let s1 = ints_set(s, 200, 0) in
  ints_set(s1, 201, 0);

fn bpush(s: ints, b: int) -> ints =
  let p = ints_get(s, 201, 0) in
  let s1 = ints_set(s, 1000 + p, b) in
  let s2 = ints_set(s1, 201, p + 1) in
  ints_set(s2, 200, p + 1);

fn bput(s: ints, idx: int, b: int) -> ints =
  ints_set(s, 1000 + idx, b);

fn fill_zero_step(s: ints, i: int, extra: int) -> ints =
  bpush(s, 48);

fn fill_a_step(s: ints, i: int, extra: int) -> ints =
  bpush(s, 97);

fn fill_seq_step(s: ints, i: int, extra: int) -> ints =
  let d = i % 16 in
  let ch = d < 10 ? (48 + d) : (97 + d - 10) in
  bpush(s, ch);

fn b_valid_hex32(s: ints) -> ints =
  iterate(fill_seq_step, 32, bclr(s), 0);

fn b_zero32(s: ints) -> ints =
  iterate(fill_zero_step, 32, bclr(s), 0);

fn b_aaa32(s: ints) -> ints =
  iterate(fill_a_step, 32, bclr(s), 0);

fn b_uninit(s: ints) -> ints =
  let s0 = bclr(s) in
  let s1 = bpush(s0, 117) in
  let s2 = bpush(s1, 110) in
  let s3 = bpush(s2, 105) in
  let s4 = bpush(s3, 110) in
  let s5 = bpush(s4, 105) in
  let s6 = bpush(s5, 116) in
  let s7 = bpush(s6, 105) in
  let s8 = bpush(s7, 97) in
  let s9 = bpush(s8, 108) in
  let s10 = bpush(s9, 105) in
  let s11 = bpush(s10, 122) in
  let s12 = bpush(s11, 101) in
  bpush(s12, 100);

fn b_lf(s: ints) -> ints = bpush(s, 10);

fn b_crlf(s: ints) -> ints =
  let s1 = bpush(s, 13) in
  bpush(s1, 10);

fn rec(s: ints, idx: int, expected: int) -> ints =
  let sv = validate_buf(s) in
  let got = ints_get(sv, 205, 0) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(sv, 1, 0) in
  let f = ints_get(sv, 2, 0) in
  let t = ints_get(sv, 3, 0) in
  let s1 = ints_set(sv, 100 + idx, ok) in
  let s2 = ints_set(s1, 1, p + ok) in
  let s3 = ints_set(s2, 2, f + (1 - ok)) in
  ints_set(s3, 3, t + 1);

fn run_a(s: ints) -> ints =
  let t0 = rec(b_lf(b_valid_hex32(s)), 0, 1) in
  let t1 = rec(b_crlf(b_valid_hex32(t0)), 1, 1) in
  let t2 = rec(b_lf(b_aaa32(t1)), 2, 1) in
  let t3 = rec(b_lf(bput(b_zero32(t2), 0, 49)), 3, 1) in
  let t4 = rec(b_lf(bput(b_zero32(t3), 31, 49)), 4, 1) in
  let t5 = rec(b_lf(bput(b_zero32(t4), 15, 97)), 5, 1) in
  let t6 = rec(b_lf(bput(b_zero32(t5), 31, 102)), 6, 1) in
  let t7 = rec(b_lf(bput(bput(b_zero32(t6), 0, 57), 1, 56)), 7, 1) in
  let t8 = rec(b_lf(b_uninit(t7)), 8, 1) in
  let t9 = rec(b_crlf(b_uninit(t8)), 9, 1) in
  let t10 = rec(b_lf(b_zero32(t9)), 10, 0) in
  rec(b_crlf(b_zero32(t10)), 11, 0);

fn run_b(s: ints) -> ints =
  let t12 = rec(b_lf(bput(b_valid_hex32(s), 0, 65)), 12, 0) in
  let t13 = rec(b_lf(bput(b_valid_hex32(t12), 31, 70)), 13, 0) in
  let t14 = rec(b_lf(bput(b_valid_hex32(t13), 11, 66)), 14, 0) in
  let t15 = rec(b_lf(bput(b_valid_hex32(t14), 12, 67)), 15, 0) in
  let t16 = rec(b_lf(bput(b_valid_hex32(t15), 13, 68)), 16, 0) in
  let t17 = rec(b_lf(bput(b_valid_hex32(t16), 14, 69)), 17, 0) in
  let t18 = rec(bclr(t17), 18, 0) in
  let t19 = rec(b_lf(bclr(t18)), 19, 0) in
  let t20 = rec(b_crlf(bclr(t19)), 20, 0) in
  let t21 = rec(b_lf(iterate(fill_seq_step, 31, bclr(t20), 0)), 21, 0) in
  let t22 = rec(b_lf(iterate(fill_seq_step, 33, bclr(t21), 0)), 22, 0) in
  rec(b_lf(iterate(fill_seq_step, 16, bclr(t22), 0)), 23, 0);

fn run_c(s: ints) -> ints =
  let t24 = rec(b_lf(iterate(fill_seq_step, 64, bclr(s), 0)), 24, 0) in
  let t25 = rec(b_valid_hex32(t24), 25, 0) in
  let t26 = rec(b_lf(b_lf(b_valid_hex32(t25))), 26, 0) in
  let t27 = rec(bpush(b_valid_hex32(t26), 13), 27, 0) in
  let t28 = rec(b_lf(bput(b_valid_hex32(t27), 8, 45)), 28, 0) in
  let t29 = rec(b_lf(bput(b_valid_hex32(t28), 0, 103)), 29, 0) in
  let t30 = rec(b_lf(bput(b_valid_hex32(t29), 31, 122)), 30, 0) in
  let t31 = rec(b_lf(bput(b_valid_hex32(t30), 5, 95)), 31, 0) in
  let t32 = rec(b_lf(bput(b_valid_hex32(t31), 5, 46)), 32, 0) in
  let t33 = rec(b_lf(bput(b_valid_hex32(t32), 5, 47)), 33, 0) in
  let t34 = rec(b_lf(bput(b_valid_hex32(t33), 5, 58)), 34, 0) in
  rec(b_lf(bpush(b_valid_hex32(t34), 32)), 35, 0);

fn run_d(s: ints) -> ints =
  let t36 = rec(b_lf(bpush(b_valid_hex32(s), 9)), 36, 0) in
  let t37 = rec(b_lf(bput(b_valid_hex32(t36), 0, 35)), 37, 0) in
  let t38 = rec(b_lf(bput(b_valid_hex32(t37), 16, 32)), 38, 0) in
  let t39 = rec(b_uninit(t38), 39, 0) in
  let t40 = rec(b_lf(bput(b_uninit(t39), 0, 85)), 40, 0) in
  let t41 = rec(b_lf(bpush(b_uninit(t40), 50)), 41, 0) in
  let t42 = rec(b_lf(bput(b_uninit(t41), 12, 120)), 42, 0) in
  let t43 = rec(b_lf(bput(b_valid_hex32(t42), 4, 0)), 43, 0) in
  let t44 = rec(b_lf(bput(b_valid_hex32(t43), 4, 7)), 44, 0) in
  let t45 = rec(b_lf(bput(b_valid_hex32(t44), 4, 127)), 45, 0) in
  let t46 = rec(b_lf(bput(b_valid_hex32(t45), 4, 224)), 46, 0) in
  rec(b_lf(iterate(fill_a_step, 4096, bclr(t46), 0)), 47, 0);

fn main(s: ints) -> ints =
  let s0 = ints_set(s, 0, 0) in
  let s1 = ints_set(s0, 1, 0) in
  let s2 = ints_set(s1, 2, 0) in
  let s3 = ints_set(s2, 3, 0) in
  let s4 = ints_set(s3, 4, 0) in
  let s5 = run_a(s4) in
  let s6 = run_b(s5) in
  let s7 = run_c(s6) in
  let s8 = run_d(s7) in
  let p = ints_get(s8, 1, 0) in
  let f = ints_get(s8, 2, 0) in
  let tot = ints_get(s8, 3, 0) in
  let ok_p = p == tot ? 1 : 0 in
  let ok_f = f == 0 ? 1 : 0 in
  let ok_t = tot == 48 ? 1 : 0 in
  let all_ok = band(ok_p, band(ok_f, ok_t)) in
  let s9 = ints_set(s8, 0, 1296647235) in
  let s10 = ints_set(s9, 4, all_ok) in
  ints_set(s10, 5, 1296647235);
