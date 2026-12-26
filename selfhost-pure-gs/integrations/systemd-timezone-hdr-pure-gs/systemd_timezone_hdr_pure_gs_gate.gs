// systemd-timezone-hdr-pure-gs
// Pure-GS zero-libc validator for Linux/Debian/systemd /etc/timezone IANA TZ identifier.
//
// Spec rules:
//   - Single non-empty line terminated by a single LF or CRLF
//   - 1 to 3 '/'-separated segments (e.g., UTC, Europe/Moscow, America/Argentina/Buenos_Aires)
//   - Allowed segment chars: [A-Za-z0-9_+-]
//   - Segment length: 1..32 bytes; total payload length: 1..128 bytes
//   - First byte of each segment must be [A-Za-z0-9] (rejects leading '-', '+', '_', '.', '..')
//   - Rejects leading/trailing '/', empty '//' segment, >3 segments, whitespace, comments,
//     missing/extra newline, bare CR, control bytes, non-ASCII, and empty/oversized inputs.
//
// MAGIC = 0x545A4F4E ("TZON") = 1415204686
// Output ABI (s:ints, size 8192):
//   s[0] = 0x545A4F4E ("TZON")
//   s[1] = PASS count
//   s[2] = FAIL count
//   s[3] = TOTAL count (48)
//   s[4] = ALL_OK (1 if PASS==TOTAL and FAIL==0)
//   s[5] = TEST_MAGIC (0x545A4F4E)
//   s[100 + idx] = 1 (pass) or 0 (fail) for test idx in 0..47
//
// Scratch slots:
//   s[200] = len
//   s[201] = write_pos
//   s[202] = payload_len
//   s[203] = seg_len
//   s[204] = seg_count (number of completed+active segments, starts at 1)
//   s[205] = validate result (1=valid, 0=invalid)
//   s[206] = bad_flag (1=error)
//   s[1000..5095] = input byte buffer

fn bnot(x: int) -> int = x == 0 ? 1 : 0;
fn band(a: int, b: int) -> int = a == 1 ? (b == 1 ? 1 : 0) : 0;
fn bor(a: int, b: int) -> int = a == 1 ? 1 : (b == 1 ? 1 : 0);

fn is_upper(b: int) -> int = band(b >= 65 ? 1 : 0, b <= 90 ? 1 : 0);
fn is_lower(b: int) -> int = band(b >= 97 ? 1 : 0, b <= 122 ? 1 : 0);
fn is_digit(b: int) -> int = band(b >= 48 ? 1 : 0, b <= 57 ? 1 : 0);
fn is_alnum(b: int) -> int = bor(is_upper(b), bor(is_lower(b), is_digit(b)));

fn is_seg_char(b: int) -> int =
  bor(is_alnum(b), bor(b == 95 ? 1 : 0, bor(b == 43 ? 1 : 0, b == 45 ? 1 : 0)));

fn set_bad(s: ints) -> ints = ints_set(s, 206, 1);

fn check_eol_cr(s: ints, n: int) -> ints =
  let prev = ints_get(s, 1000 + n - 2, 0) in
  let plen = prev == 13 ? (n - 2) : (n - 1) in
  ints_set(s, 202, plen);

fn check_eol_lf(s: ints, n: int) -> ints =
  let last = ints_get(s, 1000 + n - 1, 0) in
  last == 10 ? (n >= 2 ? check_eol_cr(s, n) : ints_set(s, 202, 0)) : set_bad(s);

fn check_eol(s: ints) -> ints =
  let n = ints_get(s, 200, 0) in
  n <= 0 ? set_bad(s) : (n > 4096 ? set_bad(s) : check_eol_lf(s, n));

fn step_slash(s: ints) -> ints =
  let sl = ints_get(s, 203, 0) in
  let sc = ints_get(s, 204, 0) in
  let ok = band(sl > 0 ? 1 : 0, sc < 3 ? 1 : 0) in
  let s1 = ok == 1 ? ints_set(s, 203, 0) : set_bad(s) in
  ok == 1 ? ints_set(s1, 204, sc + 1) : s1;

fn step_char(s: ints, b: int) -> ints =
  let sl = ints_get(s, 203, 0) in
  let ok_c = sl == 0 ? is_alnum(b) : is_seg_char(b) in
  let ok_l = sl < 32 ? 1 : 0 in
  let ok = band(ok_c, ok_l) in
  ok == 1 ? ints_set(s, 203, sl + 1) : set_bad(s);

fn scan_step(s: ints, i: int, extra: int) -> ints =
  let bad = ints_get(s, 206, 0) in
  let plen = ints_get(s, 202, 0) in
  let skip = bor(bad, i >= plen ? 1 : 0) in
  let b = skip == 0 ? ints_get(s, 1000 + i, 0) : 0 in
  skip == 1 ? s : (b == 47 ? step_slash(s) : step_char(s, b));

fn validate_payload(s: ints, plen: int) -> ints =
  let s1 = iterate(scan_step, plen, s, 0) in
  let bad = ints_get(s1, 206, 0) in
  let sl = ints_get(s1, 203, 0) in
  let ok = band(bad == 0 ? 1 : 0, sl > 0 ? 1 : 0) in
  ints_set(s1, 205, ok);

fn validate_buf(s: ints) -> ints =
  let s0 = ints_set(s, 202, 0) in
  let s1 = ints_set(s0, 203, 0) in
  let s2 = ints_set(s1, 204, 1) in
  let s3 = ints_set(s2, 205, 0) in
  let s4 = ints_set(s3, 206, 0) in
  let s5 = check_eol(s4) in
  let bad0 = ints_get(s5, 206, 0) in
  let plen = ints_get(s5, 202, 0) in
  let ok_len = band(plen >= 1 ? 1 : 0, plen <= 128 ? 1 : 0) in
  band(bad0 == 0 ? 1 : 0, ok_len) == 1 ? validate_payload(s5, plen) : s5;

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

fn b3(s: ints, a: int, b: int, c: int) -> ints =
  bpush(bpush(bpush(s, a), b), c);

fn b4(s: ints, a: int, b: int, c: int, d: int) -> ints =
  bpush(b3(s, a, b, c), d);

fn b_lf(s: ints) -> ints = bpush(s, 10);
fn b_crlf(s: ints) -> ints = bpush(bpush(s, 13), 10);

fn fill_a_step(s: ints, i: int, extra: int) -> ints = bpush(s, 97);

// Common TZ builders
fn tz_utc(s: ints) -> ints = b3(bclr(s), 85, 84, 67); // UTC
fn tz_gmt(s: ints) -> ints = b3(bclr(s), 71, 77, 84); // GMT
fn tz_etc_utc(s: ints) -> ints = b4(b4(bclr(s), 69, 116, 99, 47), 85, 84, 67, 10); // Etc/UTC\n
fn tz_etc_gmt_p3(s: ints) -> ints =
  bpush(b4(b4(b4(bclr(s), 69, 116, 99, 47), 71, 77, 84, 43), 51, 10, 0, 0), 0);

// Clean Etc/GMT+3\n
fn tz_etc_gmt_plus3(s: ints) -> ints =
  let s0 = b4(bclr(s), 69, 116, 99, 47) in
  let s1 = b4(s0, 71, 77, 84, 43) in
  bpush(s1, 51);

// Clean Etc/GMT-5
fn tz_etc_gmt_minus5(s: ints) -> ints =
  let s0 = b4(bclr(s), 69, 116, 99, 47) in
  let s1 = b4(s0, 71, 77, 84, 45) in
  bpush(s1, 53);

// Europe/Moscow
fn tz_eu_msk(s: ints) -> ints =
  let s0 = b4(bclr(s), 69, 117, 114, 111) in
  let s1 = b3(s0, 112, 101, 47) in
  let s2 = b4(s1, 77, 111, 115, 99) in
  bpush(bpush(s2, 111), 119);

// America/New_York
fn tz_us_ny(s: ints) -> ints =
  let s0 = b4(bclr(s), 65, 109, 101, 114) in
  let s1 = b4(s0, 105, 99, 97, 47) in
  let s2 = b4(s1, 78, 101, 119, 95) in
  b4(s2, 89, 111, 114, 107);

// America/Indiana/Indianapolis (3 segments)
fn tz_us_in(s: ints) -> ints =
  let s0 = b4(bclr(s), 65, 109, 101, 114) in
  let s1 = b4(s0, 105, 99, 97, 47) in
  let s2 = b4(s1, 73, 110, 100, 105) in
  let s3 = b4(s2, 97, 110, 97, 47) in
  b4(s3, 75, 110, 111, 120);

// 4 segments: A/B/C/D
fn tz_4seg(s: ints) -> ints =
  let s0 = b4(bclr(s), 65, 47, 66, 47) in
  b3(s0, 67, 47, 68);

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
  let t0 = rec(b_lf(tz_utc(s)), 0, 1) in
  let t1 = rec(b_crlf(tz_utc(t0)), 1, 1) in
  let t2 = rec(b_lf(tz_gmt(t1)), 2, 1) in
  let t3 = rec(tz_etc_utc(t2), 3, 1) in
  let t4 = rec(b_lf(tz_etc_gmt_plus3(t3)), 4, 1) in
  let t5 = rec(b_lf(tz_etc_gmt_minus5(t4)), 5, 1) in
  let t6 = rec(b_lf(tz_eu_msk(t5)), 6, 1) in
  let t7 = rec(b_crlf(tz_eu_msk(t6)), 7, 1) in
  let t8 = rec(b_lf(tz_us_ny(t7)), 8, 1) in
  let t9 = rec(b_lf(tz_us_in(t8)), 9, 1) in
  let t10 = rec(b_lf(bpush(bclr(t9), 65)), 10, 1) in
  rec(b_lf(iterate(fill_a_step, 32, bclr(t10), 0)), 11, 1);

fn run_b(s: ints) -> ints =
  // 12: valid 32 + / + 32 (65 bytes)
  let b12a = iterate(fill_a_step, 32, bclr(s), 0) in
  let b12b = bpush(b12a, 47) in
  let b12c = iterate(fill_a_step, 32, b12b, 0) in
  let t12 = rec(b_lf(b12c), 12, 1) in
  // 13: valid 32 + / + 32 + / + 32 (98 bytes)
  let b13a = iterate(fill_a_step, 32, bclr(t12), 0) in
  let b13b = bpush(b13a, 47) in
  let b13c = iterate(fill_a_step, 32, b13b, 0) in
  let b13d = bpush(b13c, 47) in
  let b13e = iterate(fill_a_step, 32, b13d, 0) in
  let t13 = rec(b_lf(b13e), 13, 1) in
  // 14: valid numeric first char (e.g. "0/1")
  let t14 = rec(b_lf(b3(bclr(t13), 48, 47, 49)), 14, 1) in
  // 15: valid trailing '-' or '_' inside segment ("a-b_c")
  let t15 = rec(b_lf(b4(bpush(bclr(t14), 97), 45, 98, 95, 99)), 15, 1) in
  // 16: invalid empty buffer
  let t16 = rec(bclr(t15), 16, 0) in
  // 17: invalid "\n"
  let t17 = rec(b_lf(bclr(t16)), 17, 0) in
  // 18: invalid "\r\n"
  let t18 = rec(b_crlf(bclr(t17)), 18, 0) in
  // 19: invalid missing trailing LF ("UTC")
  let t19 = rec(tz_utc(t18), 19, 0) in
  // 20: invalid extra trailing LF ("UTC\n\n")
  let t20 = rec(b_lf(b_lf(tz_utc(t19))), 20, 0) in
  // 21: invalid bare CR ("UTC\r")
  let t21 = rec(bpush(tz_utc(t20), 13), 21, 0) in
  // 22: invalid bare CR before X ("UTC\rX\n")
  let t22 = rec(b_lf(bpush(bpush(tz_utc(t21), 13), 88)), 22, 0) in
  // 23: invalid leading slash ("/UTC\n")
  rec(b_lf(b4(bclr(t22), 47, 85, 84, 67)), 23, 0);

fn run_c(s: ints) -> ints =
  // 24: invalid trailing slash ("UTC/\n")
  let t24 = rec(b_lf(bpush(tz_utc(s), 47)), 24, 0) in
  // 25: invalid double slash ("A//B\n")
  let t25 = rec(b_lf(b4(bclr(t24), 65, 47, 47, 66)), 25, 0) in
  // 26: invalid 4 segments ("A/B/C/D\n")
  let t26 = rec(b_lf(tz_4seg(t25)), 26, 0) in
  // 27: invalid segment length 33
  let t27 = rec(b_lf(iterate(fill_a_step, 33, bclr(t26), 0)), 27, 0) in
  // 28: invalid leading '-' ("-UTC\n")
  let t28 = rec(b_lf(b4(bclr(t27), 45, 85, 84, 67)), 28, 0) in
  // 29: invalid leading '+' ("+UTC\n")
  let t29 = rec(b_lf(b4(bclr(t28), 43, 85, 84, 67)), 29, 0) in
  // 30: invalid leading '_' ("_UTC\n")
  let t30 = rec(b_lf(b4(bclr(t29), 95, 85, 84, 67)), 30, 0) in
  // 31: invalid leading '-' in 2nd segment ("A/-B\n")
  let t31 = rec(b_lf(b4(bclr(t30), 65, 47, 45, 66)), 31, 0) in
  // 32: invalid dot "." ("./UTC\n")
  let t32 = rec(b_lf(b3(bclr(t31), 46, 47, 65)), 32, 0) in
  // 33: invalid dot-dot ".." ("../A\n")
  let t33 = rec(b_lf(b4(bclr(t32), 46, 46, 47, 65)), 33, 0) in
  // 34: invalid dot inside segment ("A.B\n")
  let t34 = rec(b_lf(b3(bclr(t33), 65, 46, 66)), 34, 0) in
  // 35: invalid comment "# UTC\n"
  rec(b_lf(b4(bclr(t34), 35, 85, 84, 67)), 35, 0);

fn run_d(s: ints) -> ints =
  // 36: invalid leading space (" UTC\n")
  let t36 = rec(b_lf(b4(bclr(s), 32, 85, 84, 67)), 36, 0) in
  // 37: invalid trailing space ("UTC \n")
  let t37 = rec(b_lf(bpush(tz_utc(t36), 32)), 37, 0) in
  // 38: invalid internal space ("A B\n")
  let t38 = rec(b_lf(b3(bclr(t37), 65, 32, 66)), 38, 0) in
  // 39: invalid tab ("A\tB\n")
  let t39 = rec(b_lf(b3(bclr(t38), 65, 9, 66)), 39, 0) in
  // 40: invalid backslash ("A\\B\n")
  let t40 = rec(b_lf(b3(bclr(t39), 65, 92, 66)), 40, 0) in
  // 41: invalid colon ("A:B\n")
  let t41 = rec(b_lf(b3(bclr(t40), 65, 58, 66)), 41, 0) in
  // 42: invalid semicolon ("A;B\n")
  let t42 = rec(b_lf(b3(bclr(t41), 65, 59, 66)), 42, 0) in
  // 43: invalid NUL byte 0x00
  let t43 = rec(b_lf(b3(bclr(t42), 65, 0, 66)), 43, 0) in
  // 44: invalid BEL byte 0x07
  let t44 = rec(b_lf(b3(bclr(t43), 65, 7, 66)), 44, 0) in
  // 45: invalid DEL byte 0x7F
  let t45 = rec(b_lf(b3(bclr(t44), 65, 127, 66)), 45, 0) in
  // 46: invalid non-ASCII byte 0xE0
  let t46 = rec(b_lf(b3(bclr(t45), 65, 224, 66)), 46, 0) in
  // 47: invalid oversized 129 bytes
  rec(b_lf(iterate(fill_a_step, 129, bclr(t46), 0)), 47, 0);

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
  let s9 = ints_set(s8, 0, 1415204686) in
  let s10 = ints_set(s9, 4, all_ok) in
  ints_set(s10, 5, 1415204686);
