// Pure-GS Zero-Libc RFC 4226 HOTP / RFC 6238 TOTP Gate
// Subsystem: selfhost-pure-gs/integrations/totp-pure-gs/totp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2047]    : std/sha1, std/hmac_sha1, std/totp workspace
//   s[2048]       : magic 1414485072 ("TOTP")
//   s[2049]       : op
//                     1  = hotp_run           (key=s[2064..], key_len=s[2050], ctr_hi=s[2051], ctr_lo=s[2052], digits=s[2053])
//                     2  = totp_run           (key=s[2064..], key_len=s[2050], ts_hi=s[2051], ts_lo=s[2052], t0=s[2053], step=s[2054], digits=s[2055])
//                     3  = totp_verify_window (key=s[2064..], key_len=s[2050], ts_hi=s[2051], ts_lo=s[2052], t0=s[2053], step=s[2054], digits=s[2055], window=s[2056], expected_code=s[2057])
//                     99 = selftest           (25 internal RFC 4226 + RFC 6238 + negative fail-closed checks)
//   s[2050..2057] : op parameters
//   s[2064..2575] : key bytes (max 512 bytes, 0..255 each)
//   s[2576..2583] : 8-byte counter staging (msg_off=2576)
//   s[2592..2611] : 20-byte HMAC-SHA1 tag output (tag_off=2592)
//   s[4080]       : ok (1=PASS, 0=FAIL)
//   s[4081]       : err_code (0=OK, or std_totp_err_*, 99=bad_abi)
//   s[4082]       : code (0..10^digits - 1)
//   s[4083]       : matched (1/0)
//   s[4084]       : matched_delta (-window..+window)
//   s[4085]       : selftest_passed
//   s[4086]       : selftest_total
import std/totp

fn totp_gate_magic() -> int = 1414485072;

fn totp_gate_u32_to_i64(x:int) -> int =
  x < 0 ? x + 4294967296 : x;

fn totp_gate_finish(s:ints, ok:int, err:int, code:int, matched:int, delta:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 4080, ok),
          4081, err
        ),
        4082, code
      ),
      4083, matched
    ),
    4084, delta
  );

fn totp_gate_load_rfc_secret_step(s:ints, i:int, dst:int) -> ints =
  let b = i == 9 ? 48 : (i == 19 ? 48 : (49 + (i % 10))) in
  ints_set(s, dst + i, b);

fn totp_gate_load_rfc_secret(s:ints, dst:int) -> ints =
  iterate(totp_gate_load_rfc_secret_step, 20, s, dst);

fn totp_gate_chk_hotp(s:ints, ctr_lo:int, expected:int) -> ints =
  let s1 = std_hotp_run(s, 2064, 20, 0, ctr_lo, 6, 2576, 2592) in
  let ok = ints_get(s1, 2016, 0) in
  let got = ints_get(s1, 2018, -1) in
  let pass = (ok == 1 && got == expected) ? 1 : 0 in
  ints_set(
    ints_set(s1, 4085, ints_get(s1, 4085, 0) + pass),
    4086, ints_get(s1, 4086, 0) + 1
  );

fn totp_gate_chk_totp(s:ints, ts:int, expected:int) -> ints =
  let s1 = std_totp_run(s, 2064, 20, ts, 0, 30, 8, 2576, 2592) in
  let ok = ints_get(s1, 2016, 0) in
  let got = ints_get(s1, 2018, -1) in
  let pass = (ok == 1 && got == expected) ? 1 : 0 in
  ints_set(
    ints_set(s1, 4085, ints_get(s1, 4085, 0) + pass),
    4086, ints_get(s1, 4086, 0) + 1
  );

fn totp_gate_chk_verify(
  s:ints,
  key_len:int,
  ts:int,
  step:int,
  digits:int,
  window:int,
  code:int,
  expect_ok:int,
  expect_err:int
) -> ints =
  let s1 = std_totp_verify_window(s, 2064, key_len, ts, 0, step, digits, window, code, 2576, 2592) in
  let ok = ints_get(s1, 2016, 0) in
  let err = ints_get(s1, 2017, -1) in
  let pass = (ok == expect_ok && err == expect_err) ? 1 : 0 in
  ints_set(
    ints_set(s1, 4085, ints_get(s1, 4085, 0) + pass),
    4086, ints_get(s1, 4086, 0) + 1
  );

fn totp_gate_chk_ct(s:ints, a:int, b:int, expect:int) -> ints =
  let pass = std_totp_ct_eq_u32(a, b) == expect ? 1 : 0 in
  ints_set(
    ints_set(s, 4085, ints_get(s, 4085, 0) + pass),
    4086, ints_get(s, 4086, 0) + 1
  );

fn totp_gate_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4085, 0), 4086, 0) in
  let s1 = totp_gate_load_rfc_secret(s0, 2064) in
  // RFC 4226 Appendix D (counters 0..9, 6 digits)
  let s2  = totp_gate_chk_hotp(s1, 0, 755224) in
  let s3  = totp_gate_chk_hotp(s2, 1, 287082) in
  let s4  = totp_gate_chk_hotp(s3, 2, 359152) in
  let s5  = totp_gate_chk_hotp(s4, 3, 969429) in
  let s6  = totp_gate_chk_hotp(s5, 4, 338314) in
  let s7  = totp_gate_chk_hotp(s6, 5, 254676) in
  let s8  = totp_gate_chk_hotp(s7, 6, 287922) in
  let s9  = totp_gate_chk_hotp(s8, 7, 162583) in
  let s10 = totp_gate_chk_hotp(s9, 8, 399871) in
  let s11 = totp_gate_chk_hotp(s10, 9, 520489) in
  // RFC 6238 Appendix B (SHA-1, step=30, T0=0, 8 digits)
  let s12 = totp_gate_chk_totp(s11, 59, 94287082) in
  let s13 = totp_gate_chk_totp(s12, 1111111109, 7081804) in
  let s14 = totp_gate_chk_totp(s13, 1111111111, 14050471) in
  let s15 = totp_gate_chk_totp(s14, 1234567890, 89005924) in
  let s16 = totp_gate_chk_totp(s15, 2000000000, 69279037) in
  let s17 = totp_gate_chk_totp(s16, 20000000000, 65353130) in
  // Constant-time compare checks
  let s18 = totp_gate_chk_ct(s17, 94287082, 94287082, 1) in
  let s19 = totp_gate_chk_ct(s18, 94287082, 94287083, 0) in
  // Valid window verify (delta = -1)
  let s20 = totp_gate_chk_verify(s19, 20, 89, 30, 8, 1, 94287082, 1, 0) in
  // Negative fail-closed checks:
  //   out-of-window clock skew (delta = -2, window = 1)
  let s21 = totp_gate_chk_verify(s20, 20, 120, 30, 8, 1, 94287082, 0, 9) in
  //   invalid digit counts (5 and 9)
  let s22 = totp_gate_chk_verify(s21, 20, 59, 30, 5, 1, 12345, 0, 2) in
  let s23 = totp_gate_chk_verify(s22, 20, 59, 30, 9, 1, 123456789, 0, 2) in
  //   short secret (< 10 bytes)
  let s24 = totp_gate_chk_verify(s23, 9, 59, 30, 6, 1, 123456, 0, 3) in
  //   invalid step (0)
  let s25 = totp_gate_chk_verify(s24, 20, 59, 0, 6, 1, 123456, 0, 4) in
  //   wrong code (exact window=0)
  let s26 = totp_gate_chk_verify(s25, 20, 59, 30, 8, 0, 94287081, 0, 9) in
  let passed = ints_get(s26, 4085, 0) in
  let total = ints_get(s26, 4086, 0) in
  let ok = (passed == total && total == 25) ? 1 : 0 in
  totp_gate_finish(s26, ok, ok == 1 ? 0 : 90, passed, ok, 0);

fn totp_gate_dispatch(s:ints, op:int) -> ints =
  op == 99 ? totp_gate_selftest(s) :
  op == 1 ?
    let key_len = ints_get(s, 2050, -1) in
    let ctr_hi = ints_get(s, 2051, 0) in
    let ctr_lo = ints_get(s, 2052, 0) in
    let digits = ints_get(s, 2053, 6) in
    (key_len < 0 || key_len > 512) ?
      totp_gate_finish(s, 0, std_totp_err_bounds(), 0, 0, 0) :
      let s1 = std_hotp_run(s, 2064, key_len, ctr_hi, ctr_lo, digits, 2576, 2592) in
      totp_gate_finish(s1, ints_get(s1, 2016, 0), ints_get(s1, 2017, 1), ints_get(s1, 2018, 0), 0, 0) :
  op == 2 ?
    let key_len = ints_get(s, 2050, -1) in
    let ts_hi = totp_gate_u32_to_i64(ints_get(s, 2051, 0)) in
    let ts_lo = totp_gate_u32_to_i64(ints_get(s, 2052, 0)) in
    let ts = ts_hi * 4294967296 + ts_lo in
    let t0 = ints_get(s, 2053, 0) in
    let step = ints_get(s, 2054, 30) in
    let digits = ints_get(s, 2055, 6) in
    (key_len < 0 || key_len > 512) ?
      totp_gate_finish(s, 0, std_totp_err_bounds(), 0, 0, 0) :
      let s1 = std_totp_run(s, 2064, key_len, ts, t0, step, digits, 2576, 2592) in
      totp_gate_finish(s1, ints_get(s1, 2016, 0), ints_get(s1, 2017, 1), ints_get(s1, 2018, 0), 0, 0) :
  op == 3 ?
    let key_len = ints_get(s, 2050, -1) in
    let ts_hi = totp_gate_u32_to_i64(ints_get(s, 2051, 0)) in
    let ts_lo = totp_gate_u32_to_i64(ints_get(s, 2052, 0)) in
    let ts = ts_hi * 4294967296 + ts_lo in
    let t0 = ints_get(s, 2053, 0) in
    let step = ints_get(s, 2054, 30) in
    let digits = ints_get(s, 2055, 6) in
    let window = ints_get(s, 2056, 1) in
    let expected = ints_get(s, 2057, -1) in
    (key_len < 0 || key_len > 512) ?
      totp_gate_finish(s, 0, std_totp_err_bounds(), 0, 0, 0) :
      let s1 = std_totp_verify_window(s, 2064, key_len, ts, t0, step, digits, window, expected, 2576, 2592) in
      totp_gate_finish(
        s1,
        ints_get(s1, 2016, 0),
        ints_get(s1, 2017, 1),
        ints_get(s1, 2018, 0),
        ints_get(s1, 2020, 0),
        ints_get(s1, 2021, 0)
      ) :
  totp_gate_finish(s, 0, 99, 0, 0, 0);

fn totp_pure_gs_gate_main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != totp_gate_magic() ?
    totp_gate_finish(s, 0, 99, 0, 0, 0) :
  totp_gate_dispatch(s, ints_get(s, 2049, 0));
