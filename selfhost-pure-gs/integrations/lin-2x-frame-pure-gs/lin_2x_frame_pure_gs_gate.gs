// ---------------------------------------------------------------------------
// ISO 17987 / LIN 2.x Frame & Security Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..15       LIN 2.x frame bytes (1 byte per i32 slot; Sync + PID + 1..8 data + Csum)
//   7000..7009  parser state:
//     7000 = err (0=OK)
//     7001 = buf_len
//     7002 = ro_mode (1=block master diagnostic write request 0x3C)
//     7003 = strict_mode (1=reject reserved IDs 0x3E/0x3F)
//     7004 = frame_id (0..63)
//     7005 = pid (0..255)
//     7006 = data_len (1..8)
//     7007 = csum_mode (1=Classic, 2=Enhanced)
//     7008 = is_sleep (1 if 0x3C Go-To-Sleep command)
//     7009 = expected_csum (0..255)
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = framing_parity_ok (1)
//     7941 = checksum_sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x4C494E32 ("LIN2" = 1279872562)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1 = truncated / oversized frame length (buf_len < 4 or buf_len > 11)
//   2 = invalid Sync byte (!= 0x55)
//   3 = invalid PID parity (P0 or P1 mismatch)
//   4 = exact expected_len mismatch (truncation or trailing garbage)
//   5 = reserved ID (0x3E/0x3F) rejected in strict_mode=1
//   6 = ro_mode=1 blocked master diagnostic write request (0x3C)
//   7 = invalid checksum (Classic for 0x3C..0x3F, Enhanced for 0x00..0x3B)
//   8 = invalid diagnostic frame length (0x3C/0x3D requires data_len == 8)
// ---------------------------------------------------------------------------

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

fn chk_err_sleep(s:ints, id:int, expected:int, exp_sleep:int) -> ints =
  rec(s, id, (r(s, 7000) == expected && r(s, 7008) == exp_sleep) ? 1 : 0);

fn chk_err_mode(s:ints, id:int, expected:int, exp_mode:int) -> ints =
  rec(s, id, (r(s, 7000) == expected && r(s, 7007) == exp_mode) ? 1 : 0);

// ---------------------------------------------------------------------------
// PID parity & carry-folded checksum helpers (ISO 17987 / LIN 2.x)
// ---------------------------------------------------------------------------
fn calc_pid(id6:int) -> int =
  let id = id6 & 63 in
  let b0 = id & 1 in
  let b1 = (id >> 1) & 1 in
  let b2 = (id >> 2) & 1 in
  let b3 = (id >> 3) & 1 in
  let b4 = (id >> 4) & 1 in
  let b5 = (id >> 5) & 1 in
  let p0 = (b0 ^ b1 ^ b2 ^ b4) & 1 in
  let p1 = ((b1 ^ b3 ^ b4 ^ b5) ^ 1) & 1 in
  id | (p0 << 6) | (p1 << 7);

fn add_mod255(acc:int, x:int) -> int =
  let t = acc + (x & 255) in
  (t >= 256) ? (t - 255) : t;

fn fold_data(s:ints, start:int, dlen:int, init_acc:int) -> int =
  let a0 = (dlen > 0) ? add_mod255(init_acc, r(s, start)) : init_acc in
  let a1 = (dlen > 1) ? add_mod255(a0, r(s, start + 1)) : a0 in
  let a2 = (dlen > 2) ? add_mod255(a1, r(s, start + 2)) : a1 in
  let a3 = (dlen > 3) ? add_mod255(a2, r(s, start + 3)) : a2 in
  let a4 = (dlen > 4) ? add_mod255(a3, r(s, start + 4)) : a3 in
  let a5 = (dlen > 5) ? add_mod255(a4, r(s, start + 5)) : a4 in
  let a6 = (dlen > 6) ? add_mod255(a5, r(s, start + 6)) : a5 in
  (dlen > 7) ? add_mod255(a6, r(s, start + 7)) : a6;

fn __l_csum_check(s:ints, buf_len:int, dlen:int, id:int, pid:int) -> ints =
  let mode = (id <= 59) ? 2 : 1 in
  let init_acc = (mode == 2) ? (pid & 255) : 0 in
  let acc = fold_data(s, 2, dlen, init_acc) in
  let exp = 255 - acc in
  let got = r(s, buf_len - 1) & 255 in
  let s1 = w(w(s, 7007, mode), 7009, exp) in
  (got != exp) ? w(s1, 7000, 7) : s1;

fn __l_sleep_check(s:ints, dlen:int, id:int) -> ints =
  let is_slp = (id == 60 && dlen == 8 &&
    (r(s, 2) & 255) == 0 && (r(s, 3) & 255) == 255 &&
    (r(s, 4) & 255) == 255 && (r(s, 5) & 255) == 255 &&
    (r(s, 6) & 255) == 255 && (r(s, 7) & 255) == 255 &&
    (r(s, 8) & 255) == 255 && (r(s, 9) & 255) == 255) ? 1 : 0 in
  w(s, 7008, is_slp);

fn __l_after_policy(s:ints, buf_len:int, dlen:int, id:int, pid:int) -> ints =
  __l_sleep_check(__l_csum_check(s, buf_len, dlen, id, pid), dlen, id);

fn __l_parse_pid(s:ints, buf_len:int, exp_len:int, ro:int, strict:int) -> ints =
  let pid = r(s, 1) & 255 in
  let id = pid & 63 in
  let dlen = buf_len - 3 in
  let s1 = w(w(w(s, 7004, id), 7005, pid), 7006, dlen) in
  (pid != calc_pid(id)) ? w(s1, 7000, 3) :
  (exp_len != buf_len) ? w(s1, 7000, 4) :
  (strict != 0 && (id == 62 || id == 63)) ? w(s1, 7000, 5) :
  (ro != 0 && id == 60) ? w(s1, 7000, 6) :
  ((id == 60 || id == 61) && dlen != 8) ? w(s1, 7000, 8) :
  __l_after_policy(s1, buf_len, dlen, id, pid);

fn __l_parse_sync(s:ints, buf_len:int, exp_len:int, ro:int, strict:int) -> ints =
  ((r(s, 0) & 255) != 85) ? w(s, 7000, 2) :
  __l_parse_pid(s, buf_len, exp_len, ro, strict);

fn parse_lin(s:ints, buf_len:int, exp_len:int, ro:int, strict:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 7000, 0), 7001, buf_len), 7002, ro), 7003, strict), 7004, 0), 7005, 0), 7006, 0), 7007, 0) in
  let s1 = w(w(s0, 7008, 0), 7009, 0) in
  (buf_len < 4 || buf_len > 11) ? w(s1, 7000, 1) :
  __l_parse_sync(s1, buf_len, exp_len, ro, strict);

// ---------------------------------------------------------------------------
// Test frame builders (single-use linear CPS, zero nested iterate)
// ---------------------------------------------------------------------------
fn flip_byte(s:ints, pos:int, mask:int) -> ints =
  w(s, pos, (r(s, pos) & 255) ^ mask);

fn wr_csum(s:ints, dlen:int, pid:int, classic:int) -> ints =
  let init_acc = (classic == 1) ? 0 : (pid & 255) in
  let acc = fold_data(s, 2, dlen, init_acc) in
  w(s, 2 + dlen, 255 - acc);

fn mk_hdr(s:ints, id:int) -> ints =
  w(w(s, 0, 85), 1, calc_pid(id));

fn mk_d1(s:ints, id:int, b0:int, classic:int) -> ints =
  wr_csum(w(mk_hdr(s, id), 2, b0 & 255), 1, calc_pid(id), classic);

fn mk_d2(s:ints, id:int, b0:int, b1:int, classic:int) -> ints =
  wr_csum(w(w(mk_hdr(s, id), 2, b0 & 255), 3, b1 & 255), 2, calc_pid(id), classic);

fn fill_seq(s:ints, dlen:int, base:int) -> ints =
  let s0 = (dlen > 0) ? w(s, 2, base & 255) : s in
  let s1 = (dlen > 1) ? w(s0, 3, (base + 1) & 255) : s0 in
  let s2 = (dlen > 2) ? w(s1, 4, (base + 2) & 255) : s1 in
  let s3 = (dlen > 3) ? w(s2, 5, (base + 3) & 255) : s2 in
  let s4 = (dlen > 4) ? w(s3, 6, (base + 4) & 255) : s3 in
  let s5 = (dlen > 5) ? w(s4, 7, (base + 5) & 255) : s4 in
  let s6 = (dlen > 6) ? w(s5, 8, (base + 6) & 255) : s5 in
  (dlen > 7) ? w(s6, 9, (base + 7) & 255) : s6;

fn mk_dN(s:ints, id:int, dlen:int, base:int, classic:int) -> ints =
  wr_csum(fill_seq(mk_hdr(s, id), dlen, base), dlen, calc_pid(id), classic);

fn mk_diag_d8(s:ints, id:int, b0:int, classic:int) -> ints =
  let s1 = w(w(w(w(w(w(w(w(mk_hdr(s, id), 2, b0 & 255), 3, 255), 4, 255), 5, 255), 6, 255), 7, 255), 8, 255), 9, 255) in
  wr_csum(s1, 8, calc_pid(id), classic);

fn mk_sleep(s:ints) -> ints =
  mk_diag_d8(s, 60, 0, 1);

// ---------------------------------------------------------------------------
// Tests 1..12: Framing, Sync, Length, PID parity
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  // 1: Valid Enhanced 1-byte frame (ID=0x01, len=4)
  let s1 = chk_err(parse_lin(mk_d1(s, 1, 17, 0), 4, 4, 1, 1), 1, 0) in
  // 2: Valid Enhanced 2-byte frame (ID=0x10, len=5)
  let s2 = chk_err(parse_lin(mk_d2(s1, 16, 1, 2, 0), 5, 5, 1, 1), 2, 0) in
  // 3: Valid Enhanced 8-byte frame (ID=0x3B, len=11)
  let s3 = chk_err(parse_lin(mk_dN(s2, 59, 8, 10, 0), 11, 11, 1, 1), 3, 0) in
  // 4: Truncated buffer len=3 -> err 1
  let s4 = chk_err(parse_lin(mk_d1(s3, 1, 0, 0), 3, 3, 1, 1), 4, 1) in
  // 5: Oversized buffer len=12 -> err 1
  let s5 = chk_err(parse_lin(mk_dN(s4, 1, 8, 1, 0), 12, 12, 1, 1), 5, 1) in
  // 6: Empty buffer len=0 -> err 1
  let s6 = chk_err(parse_lin(s5, 0, 0, 1, 1), 6, 1) in
  // 7: Bad Sync 0x54 -> err 2
  let s7 = chk_err(parse_lin(w(mk_d1(s6, 1, 17, 0), 0, 84), 4, 4, 1, 1), 7, 2) in
  // 8: Bad Sync 0xAA -> err 2
  let s8 = chk_err(parse_lin(w(mk_d1(s7, 1, 17, 0), 0, 170), 4, 4, 1, 1), 8, 2) in
  // 9: Bad Sync 0x00 -> err 2
  let s9 = chk_err(parse_lin(w(mk_d1(s8, 1, 17, 0), 0, 0), 4, 4, 1, 1), 9, 2) in
  // 10: Bad PID parity P0 flipped -> err 3
  let s10 = chk_err(parse_lin(w(mk_d1(s9, 1, 17, 0), 1, calc_pid(1) ^ 64), 4, 4, 1, 1), 10, 3) in
  // 11: Bad PID parity P1 flipped -> err 3
  let s11 = chk_err(parse_lin(w(mk_d1(s10, 1, 17, 0), 1, calc_pid(1) ^ 128), 4, 4, 1, 1), 11, 3) in
  // 12: Both P0 & P1 flipped on ID=0x3B -> err 3
  chk_err(parse_lin(w(mk_d1(s11, 59, 5, 0), 1, calc_pid(59) ^ 192), 4, 4, 1, 1), 12, 3);

// ---------------------------------------------------------------------------
// Tests 13..22: Exact length match, PID boundary coverage, reserved IDs
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  // 13: Truncation mismatch (buf_len=6, exp_len=7) -> err 4
  let s13 = chk_err(parse_lin(mk_dN(s, 5, 3, 1, 0), 6, 7, 1, 1), 13, 4) in
  // 14: Trailing garbage mismatch (buf_len=7, exp_len=6) -> err 4
  let s14 = chk_err(parse_lin(mk_dN(s13, 5, 4, 1, 0), 7, 6, 1, 1), 14, 4) in
  // 15: Valid ID=0x00 1-byte Enhanced
  let s15 = chk_err(parse_lin(mk_d1(s14, 0, 99, 0), 4, 4, 1, 1), 15, 0) in
  // 16: Valid ID=0x1F 4-byte Enhanced
  let s16 = chk_err(parse_lin(mk_dN(s15, 31, 4, 33, 0), 7, 7, 1, 1), 16, 0) in
  // 17: Valid ID=0x20 3-byte Enhanced
  let s17 = chk_err(parse_lin(mk_dN(s16, 32, 3, 44, 0), 6, 6, 1, 1), 17, 0) in
  // 18: Valid ID=0x21 5-byte Enhanced
  let s18 = chk_err(parse_lin(mk_dN(s17, 33, 5, 55, 0), 8, 8, 1, 1), 18, 0) in
  // 19: Valid ID=0x3B 1-byte Enhanced
  let s19 = chk_err(parse_lin(mk_d1(s18, 59, 12, 0), 4, 4, 1, 1), 19, 0) in
  // 20: Reserved ID=0x3E rejected in strict_mode=1 -> err 5
  let s20 = chk_err(parse_lin(mk_d1(s19, 62, 1, 1), 4, 4, 1, 1), 20, 5) in
  // 21: Reserved ID=0x3F rejected in strict_mode=1 -> err 5
  let s21 = chk_err(parse_lin(mk_d1(s20, 63, 1, 1), 4, 4, 1, 1), 21, 5) in
  // 22: Reserved ID=0x3E allowed in strict_mode=0 with Classic checksum -> OK
  chk_err_mode(parse_lin(mk_d1(s21, 62, 42, 1), 4, 4, 1, 0), 22, 0, 1);

// ---------------------------------------------------------------------------
// Tests 23..32: Classic vs Enhanced checksum, carry folding, 0x3D diag
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  // 23: Enhanced checksum carry-fold edge: single byte 0xFF with ID=0x00 (PID=0x80)
  let s23 = chk_err(parse_lin(mk_d1(s, 0, 255, 0), 4, 4, 1, 1), 23, 0) in
  // 24: Enhanced checksum carry-wrap (0xFF + 0x01) -> OK
  let s24 = chk_err(parse_lin(mk_d2(s23, 2, 255, 1, 0), 5, 5, 1, 1), 24, 0) in
  // 25: Enhanced checksum bit-flip -> err 7
  let s25 = chk_err(parse_lin(flip_byte(mk_d1(s24, 1, 17, 0), 3, 1), 4, 4, 1, 1), 25, 7) in
  // 26: Enhanced checksum data-byte tamper -> err 7
  let s26 = chk_err(parse_lin(w(mk_d2(s25, 3, 10, 20, 0), 2, 11), 5, 5, 1, 1), 26, 7) in
  // 27: Classic checksum used on Enhanced ID=0x01 -> err 7
  let s27 = chk_err(parse_lin(mk_d1(s26, 1, 17, 1), 4, 4, 1, 1), 27, 7) in
  // 28: Diagnostic 0x3D (data_len=8) Classic checksum in ro_mode=1 -> OK (mode=1)
  let s28 = chk_err_mode(parse_lin(mk_diag_d8(s27, 61, 16, 1), 11, 11, 1, 1), 28, 0, 1) in
  // 29: Diagnostic 0x3D with Enhanced checksum instead of Classic -> err 7
  let s29 = chk_err(parse_lin(mk_diag_d8(s28, 61, 16, 0), 11, 11, 1, 1), 29, 7) in
  // 30: Diagnostic 0x3D bad Classic checksum -> err 7
  let s30 = chk_err(parse_lin(flip_byte(mk_diag_d8(s29, 61, 16, 1), 10, 1), 11, 11, 1, 1), 30, 7) in
  // 31: Diagnostic 0x3D wrong data_len=4 -> err 8
  let s31 = chk_err(parse_lin(mk_dN(s30, 61, 4, 1, 1), 7, 7, 1, 1), 31, 8) in
  // 32: Diagnostic 0x3D wrong data_len=7 -> err 8
  chk_err(parse_lin(mk_dN(s31, 61, 7, 1, 1), 10, 10, 1, 1), 32, 8);

// ---------------------------------------------------------------------------
// Tests 33..42: ro_mode 0x3C guard, Go-To-Sleep, reserved 0x3F, E2E
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  // 33: Master diag request 0x3C (data_len=8) allowed in ro_mode=0 -> OK
  let s33 = chk_err(parse_lin(mk_diag_d8(s, 60, 1, 1), 11, 11, 0, 1), 33, 0) in
  // 34: Master diag request 0x3C blocked in ro_mode=1 -> err 6
  let s34 = chk_err(parse_lin(mk_diag_d8(s33, 60, 1, 1), 11, 11, 1, 1), 34, 6) in
  // 35: Master diag request 0x3C wrong data_len=6 in ro_mode=0 -> err 8
  let s35 = chk_err(parse_lin(mk_dN(s34, 60, 6, 1, 1), 9, 9, 0, 1), 35, 8) in
  // 36: Master diag request 0x3C bad Classic checksum in ro_mode=0 -> err 7
  let s36 = chk_err(parse_lin(mk_diag_d8(s35, 60, 1, 0), 11, 11, 0, 1), 36, 7) in
  // 37: Sleep command (0x3C, 00 FF..FF) in ro_mode=0 -> OK + is_sleep=1
  let s37 = chk_err_sleep(parse_lin(mk_sleep(s36), 11, 11, 0, 1), 37, 0, 1) in
  // 38: Sleep command blocked in ro_mode=1 -> err 6
  let s38 = chk_err(parse_lin(mk_sleep(s37), 11, 11, 1, 1), 38, 6) in
  // 39: Non-sleep 0x3C (01 FF..FF) in ro_mode=0 -> OK + is_sleep=0
  let s39 = chk_err_sleep(parse_lin(mk_diag_d8(s38, 60, 1, 1), 11, 11, 0, 1), 39, 0, 0) in
  // 40: Reserved 0x3F allowed in strict_mode=0 with Classic checksum -> OK
  let s40 = chk_err(parse_lin(mk_d2(s39, 63, 7, 8, 1), 5, 5, 1, 0), 40, 0) in
  // 41: Reserved 0x3F bad Classic checksum in strict_mode=0 -> err 7
  let s41 = chk_err(parse_lin(mk_d2(s40, 63, 7, 8, 0), 5, 5, 1, 0), 41, 7) in
  // 42: E2E ID=0x2A 6-byte Enhanced, ro_mode=1, strict_mode=1 -> OK + mode=2
  chk_err_mode(parse_lin(mk_dN(s41, 42, 6, 100, 0), 9, 9, 1, 1), 42, 0, 2);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4C494E32 = "LIN2" = 1279872562
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1279872562);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
