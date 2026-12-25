// Pure-GS Zero-Libc RFC 4648 Base32 & otpauth://totp URI Gate
// Subsystem: selfhost-pure-gs/integrations/otpauth-pure-gs/otpauth_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2015]    : std/sha1, std/hmac_sha1 workspace
//   s[2016..2023] : std/totp status
//   s[2032..2036] : std/base32 status
//   s[2048]       : magic 1330925633 ("OTPA")
//   s[2049]       : op (1=otpauth_verify, 2=base32_encode, 3=base32_decode, 99=selftest)
//   s[2050..2054] : op parameters
//   s[2064..2575] : input bytes (URI or Base32 input, max 512 bytes)
//   s[2576..3087] : decoded secret / encoded output buffer (max 512 bytes)
//   s[3088..3095] : 8-byte counter staging (msg_off=3088)
//   s[3104..3123] : 20-byte HMAC-SHA1 tag output (tag_off=3104)
//   s[3136..3199] : parser workspace
//   s[4080..4088] : ok, err, code, matched, digits, period, st_passed, st_total, b32_out_len
import std/base32
import std/totp

fn otp_magic() -> int = 1330925633;
fn otp_u32_to_i64(x:int) -> int = x < 0 ? x + 4294967296 : x;

fn otp_err_bad_scheme() -> int = 10;
fn otp_err_bad_type() -> int = 11;
fn otp_err_bad_label() -> int = 12;
fn otp_err_missing_query() -> int = 13;
fn otp_err_missing_secret() -> int = 14;
fn otp_err_bad_alg() -> int = 15;
fn otp_err_bad_digits() -> int = 16;
fn otp_err_bad_period() -> int = 17;
fn otp_err_dup_param() -> int = 18;
fn otp_err_bad_secret_b32() -> int = 19;
fn otp_err_totp_fail() -> int = 20;
fn otp_err_bad_abi() -> int = 99;

fn otp_set_res(s:ints, ok:int, err:int, code:int, matched:int, digits:int, period:int, b32_len:int) -> ints =
  let s0 = ints_set(s, 4080, ok) in
  let s1 = ints_set(s0, 4081, err) in
  let s2 = ints_set(s1, 4082, code) in
  let s3 = ints_set(s2, 4083, matched) in
  let s4 = ints_set(s3, 4084, digits) in
  let s5 = ints_set(s4, 4085, period) in
  ints_set(s5, 4088, b32_len);

fn otp_fail(s:ints, err:int) -> ints = otp_set_res(s, 0, err, 0, 0, 0, 0, 0);

fn otp_eq_otpauth_scheme(s:ints, off:int, len:int) -> int =
  len < 10 ? 0 :
  (ints_get(s, off + 0, 0) == 111 && ints_get(s, off + 1, 0) == 116 &&
   ints_get(s, off + 2, 0) == 112 && ints_get(s, off + 3, 0) == 97 &&
   ints_get(s, off + 4, 0) == 117 && ints_get(s, off + 5, 0) == 116 &&
   ints_get(s, off + 6, 0) == 104 && ints_get(s, off + 7, 0) == 58 &&
   ints_get(s, off + 8, 0) == 47 && ints_get(s, off + 9, 0) == 47) ? 1 : 0;

fn otp_eq_totp_type(s:ints, off:int, len:int) -> int =
  len < 5 ? 0 :
  (ints_get(s, off + 0, 0) == 116 && ints_get(s, off + 1, 0) == 111 &&
   ints_get(s, off + 2, 0) == 116 && ints_get(s, off + 3, 0) == 112 &&
   ints_get(s, off + 4, 0) == 47) ? 1 : 0;

fn otp_key_is_secret(s:ints, off:int, klen:int) -> int =
  (klen == 6 && ints_get(s, off + 0, 0) == 115 && ints_get(s, off + 1, 0) == 101 &&
   ints_get(s, off + 2, 0) == 99 && ints_get(s, off + 3, 0) == 114 &&
   ints_get(s, off + 4, 0) == 101 && ints_get(s, off + 5, 0) == 116) ? 1 : 0;

fn otp_key_is_issuer(s:ints, off:int, klen:int) -> int =
  (klen == 6 && ints_get(s, off + 0, 0) == 105 && ints_get(s, off + 1, 0) == 115 &&
   ints_get(s, off + 2, 0) == 115 && ints_get(s, off + 3, 0) == 117 &&
   ints_get(s, off + 4, 0) == 101 && ints_get(s, off + 5, 0) == 114) ? 1 : 0;

fn otp_key_is_alg(s:ints, off:int, klen:int) -> int =
  (klen == 9 && ints_get(s, off + 0, 0) == 97 && ints_get(s, off + 1, 0) == 108 &&
   ints_get(s, off + 2, 0) == 103 && ints_get(s, off + 3, 0) == 111 &&
   ints_get(s, off + 4, 0) == 114 && ints_get(s, off + 5, 0) == 105 &&
   ints_get(s, off + 6, 0) == 116 && ints_get(s, off + 7, 0) == 104 &&
   ints_get(s, off + 8, 0) == 109) ? 1 : 0;

fn otp_key_is_digits(s:ints, off:int, klen:int) -> int =
  (klen == 6 && ints_get(s, off + 0, 0) == 100 && ints_get(s, off + 1, 0) == 105 &&
   ints_get(s, off + 2, 0) == 103 && ints_get(s, off + 3, 0) == 105 &&
   ints_get(s, off + 4, 0) == 116 && ints_get(s, off + 5, 0) == 115) ? 1 : 0;

fn otp_key_is_period(s:ints, off:int, klen:int) -> int =
  (klen == 6 && ints_get(s, off + 0, 0) == 112 && ints_get(s, off + 1, 0) == 101 &&
   ints_get(s, off + 2, 0) == 114 && ints_get(s, off + 3, 0) == 105 &&
   ints_get(s, off + 4, 0) == 111 && ints_get(s, off + 5, 0) == 100) ? 1 : 0;

fn otp_val_is_sha1(s:ints, off:int, vlen:int) -> int =
  (vlen == 4 && ints_get(s, off + 0, 0) == 83 && ints_get(s, off + 1, 0) == 72 &&
   ints_get(s, off + 2, 0) == 65 && ints_get(s, off + 3, 0) == 49) ? 1 : 0;

fn otp_parse_uint_step(s:ints, i:int, off:int) -> ints =
  let cur = ints_get(s, 3155, 0) in
  cur < 0 ? s :
  let ch = ints_get(s, off + i, -1) in
  (ch < 48 || ch > 57) ? ints_set(s, 3155, -1) :
  (cur > 100000000) ? ints_set(s, 3155, -1) :
  ints_set(s, 3155, cur * 10 + (ch - 48));

fn otp_parse_uint(s:ints, off:int, len:int) -> ints =
  len <= 0 ? ints_set(s, 3155, -1) :
  iterate(otp_parse_uint_step, len, ints_set(s, 3155, 0), off);

fn otp_find_qmark_step(s:ints, i:int, start:int) -> ints =
  ints_get(s, 3136, -1) >= 0 ? s :
  ints_get(s, start + i, 0) == 63 ? ints_set(s, 3136, start + i) : s;

fn otp_find_amp_step(s:ints, i:int, start:int, end_off:int) -> ints =
  ints_get(s, 3149, -1) >= 0 ? s :
  let pos = start + i in
  pos >= end_off ? s :
  ints_get(s, pos, 0) == 38 ? ints_set(s, 3149, pos) : s;

fn otp_find_eq_step(s:ints, i:int, start:int, end_off:int) -> ints =
  ints_get(s, 3150, -1) >= 0 ? s :
  let pos = start + i in
  pos >= end_off ? s :
  ints_get(s, pos, 0) == 61 ? ints_set(s, 3150, pos) : s;

fn otp_apply_param(s:ints, k_off:int, k_len:int, v_off:int, v_len:int) -> ints =
  k_len <= 0 ? ints_set(s, 3137, otp_err_missing_query()) :
  otp_key_is_secret(s, k_off, k_len) == 1 ?
    (ints_get(s, 3138, 0) == 1 ? ints_set(s, 3137, otp_err_dup_param()) :
     v_len <= 0 ? ints_set(s, 3137, otp_err_missing_secret()) :
     ints_set(ints_set(ints_set(s, 3138, 1), 3140, v_off), 3141, v_len)) :
  otp_key_is_issuer(s, k_off, k_len) == 1 ?
    (ints_get(s, 3139, 0) == 1 ? ints_set(s, 3137, otp_err_dup_param()) :
     ints_set(s, 3139, 1)) :
  otp_key_is_alg(s, k_off, k_len) == 1 ?
    (ints_get(s, 3142, 0) == 1 ? ints_set(s, 3137, otp_err_dup_param()) :
     otp_val_is_sha1(s, v_off, v_len) != 1 ? ints_set(s, 3137, otp_err_bad_alg()) :
     ints_set(s, 3142, 1)) :
  otp_key_is_digits(s, k_off, k_len) == 1 ?
    (ints_get(s, 3143, 0) == 1 ? ints_set(s, 3137, otp_err_dup_param()) :
     let s1 = otp_parse_uint(s, v_off, v_len) in
     let d = ints_get(s1, 3155, -1) in
     (d != 6 && d != 8) ? ints_set(s1, 3137, otp_err_bad_digits()) :
     ints_set(ints_set(s1, 3143, 1), 3144, d)) :
  otp_key_is_period(s, k_off, k_len) == 1 ?
    (ints_get(s, 3145, 0) == 1 ? ints_set(s, 3137, otp_err_dup_param()) :
     let s1 = otp_parse_uint(s, v_off, v_len) in
     let p = ints_get(s1, 3155, -1) in
     p <= 0 ? ints_set(s1, 3137, otp_err_bad_period()) :
     ints_set(ints_set(s1, 3145, 1), 3146, p)) :
  s;

fn otp_parse_query_step(s:ints, step:int, q_end:int) -> ints =
  ints_get(s, 3137, 0) != 0 ? s :
  let cur = ints_get(s, 3147, q_end) in
  cur >= q_end ? s :
  let rem = q_end - cur in
  let s0 = ints_set(ints_set(s, 3149, -1), 3150, -1) in
  let s1 = iterate(otp_find_amp_step, rem, s0, cur, q_end) in
  let amp = ints_get(s1, 3149, -1) in
  let p_end = amp >= 0 ? amp : q_end in
  let p_len = p_end - cur in
  p_len <= 0 ? ints_set(s1, 3137, otp_err_missing_query()) :
  let s2 = iterate(otp_find_eq_step, p_len, s1, cur, p_end) in
  let eq_pos = ints_get(s2, 3150, -1) in
  eq_pos < 0 ? ints_set(s2, 3137, otp_err_missing_query()) :
  let s3 = otp_apply_param(s2, cur, eq_pos - cur, eq_pos + 1, p_end - (eq_pos + 1)) in
  let next_cur = amp >= 0 ? amp + 1 : q_end in
  (amp >= 0 && next_cur >= q_end) ? ints_set(s3, 3137, otp_err_missing_query()) :
  ints_set(s3, 3147, next_cur);

fn otp_verify_uri(s:ints, uri_off:int, uri_len:int, now_ts:int, window:int, expected_code:int) -> ints =
  (uri_len <= 0 || uri_len > 512) ? otp_fail(s, otp_err_bad_scheme()) :
  otp_eq_otpauth_scheme(s, uri_off, uri_len) != 1 ? otp_fail(s, otp_err_bad_scheme()) :
  otp_eq_totp_type(s, uri_off + 10, uri_len - 10) != 1 ? otp_fail(s, otp_err_bad_type()) :
  let label_start = uri_off + 15 in
  let uri_end = uri_off + uri_len in
  let s0 = ints_set(s, 3136, -1) in
  let s1 = iterate(otp_find_qmark_step, uri_end - label_start, s0, label_start) in
  let q_pos = ints_get(s1, 3136, -1) in
  q_pos < 0 ? otp_fail(s1, otp_err_missing_query()) :
  q_pos == label_start ? otp_fail(s1, otp_err_bad_label()) :
  let q_start = q_pos + 1 in
  q_start >= uri_end ? otp_fail(s1, otp_err_missing_query()) :
  let s2 = ints_set(ints_set(ints_set(ints_set(ints_set(s1, 3137, 0), 3138, 0), 3139, 0), 3142, 0), 3143, 0) in
  let s3 = ints_set(ints_set(ints_set(ints_set(ints_set(s2, 3144, 6), 3145, 0), 3146, 30), 3147, q_start), 3148, uri_end) in
  let s4 = iterate(otp_parse_query_step, 16, s3, uri_end) in
  let p_err = ints_get(s4, 3137, 0) in
  p_err != 0 ? otp_fail(s4, p_err) :
  ints_get(s4, 3138, 0) != 1 ? otp_fail(s4, otp_err_missing_secret()) :
  let sec_off = ints_get(s4, 3140, 0) in
  let sec_len = ints_get(s4, 3141, 0) in
  let digits = ints_get(s4, 3144, 6) in
  let period = ints_get(s4, 3146, 30) in
  let s5 = std_base32_decode(s4, sec_off, sec_len, 2576, 512) in
  ints_get(s5, 2032, 0) != 1 ? otp_fail(s5, otp_err_bad_secret_b32()) :
  let dec_len = ints_get(s5, 2034, 0) in
  let s6 = std_totp_verify_window(s5, 2576, dec_len, now_ts, 0, period, digits, window, expected_code, 3088, 3104) in
  ints_get(s6, 2016, 0) != 1 ? otp_fail(s6, otp_err_totp_fail()) :
  otp_set_res(s6, 1, 0, ints_get(s6, 2018, 0), ints_get(s6, 2020, 0), digits, period, dec_len);

fn st_bump(s:ints, ok:int) -> ints =
  ints_set(ints_set(s, 4086, ints_get(s, 4086, 0) + (ok == 1 ? 1 : 0)), 4087, ints_get(s, 4087, 0) + 1);

fn st_w(s:ints, off:int, c:int) -> ints = ints_set(s, off, c);

fn st_write_foobar(s:ints, off:int, n:int) -> ints =
  let s0 = n > 0 ? st_w(s, off + 0, 102) : s in
  let s1 = n > 1 ? st_w(s0, off + 1, 111) : s0 in
  let s2 = n > 2 ? st_w(s1, off + 2, 111) : s1 in
  let s3 = n > 3 ? st_w(s2, off + 3, 98) : s2 in
  let s4 = n > 4 ? st_w(s3, off + 4, 97) : s3 in
  n > 5 ? st_w(s4, off + 5, 114) : s4;

fn st_write_b32_8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  let s0 = st_w(s, off + 0, c0) in
  let s1 = st_w(s0, off + 1, c1) in
  let s2 = st_w(s1, off + 2, c2) in
  let s3 = st_w(s2, off + 3, c3) in
  let s4 = st_w(s3, off + 4, c4) in
  let s5 = st_w(s4, off + 5, c5) in
  let s6 = st_w(s5, off + 6, c6) in
  st_w(s6, off + 7, c7);

fn st_eq_b32_8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  (ints_get(s, off + 0, -1) == c0 && ints_get(s, off + 1, -1) == c1 &&
   ints_get(s, off + 2, -1) == c2 && ints_get(s, off + 3, -1) == c3 &&
   ints_get(s, off + 4, -1) == c4 && ints_get(s, off + 5, -1) == c5 &&
   ints_get(s, off + 6, -1) == c6 && ints_get(s, off + 7, -1) == c7) ? 1 : 0;

fn st_eq_foobar(s:ints, off:int, n:int) -> int =
  (n == 0) ? 1 :
  (n == 1 && ints_get(s, off + 0, -1) == 102) ? 1 :
  (n == 2 && ints_get(s, off + 0, -1) == 102 && ints_get(s, off + 1, -1) == 111) ? 1 :
  (n == 3 && ints_get(s, off + 0, -1) == 102 && ints_get(s, off + 1, -1) == 111 && ints_get(s, off + 2, -1) == 111) ? 1 :
  (n == 4 && ints_get(s, off + 0, -1) == 102 && ints_get(s, off + 1, -1) == 111 && ints_get(s, off + 2, -1) == 111 && ints_get(s, off + 3, -1) == 98) ? 1 :
  (n == 5 && ints_get(s, off + 0, -1) == 102 && ints_get(s, off + 1, -1) == 111 && ints_get(s, off + 2, -1) == 111 && ints_get(s, off + 3, -1) == 98 && ints_get(s, off + 4, -1) == 97) ? 1 :
  (n == 6 && ints_get(s, off + 0, -1) == 102 && ints_get(s, off + 1, -1) == 111 && ints_get(s, off + 2, -1) == 111 && ints_get(s, off + 3, -1) == 98 && ints_get(s, off + 4, -1) == 97 && ints_get(s, off + 5, -1) == 114) ? 1 : 0;

fn st_b32_vec(s:ints, in_len:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  let s1 = std_base32_encode(st_write_foobar(s, 2064, in_len), 2064, in_len, 2576, 512) in
  let exp_len = in_len == 0 ? 0 : 8 in
  let enc_ok = (ints_get(s1, 2032, 0) == 1 && ints_get(s1, 2034, -1) == exp_len &&
                (in_len == 0 || st_eq_b32_8(s1, 2576, c0, c1, c2, c3, c4, c5, c6, c7) == 1)) ? 1 : 0 in
  let s2 = st_bump(s1, enc_ok) in
  let s3 = std_base32_decode(s2, 2576, exp_len, 2640, 512) in
  let dec_ok = (ints_get(s3, 2032, 0) == 1 && ints_get(s3, 2034, -1) == in_len && st_eq_foobar(s3, 2640, in_len) == 1) ? 1 : 0 in
  st_bump(s3, dec_ok);

fn st_b32_foobar(s:ints) -> ints =
  let s1 = std_base32_encode(st_write_foobar(s, 2064, 6), 2064, 6, 2576, 512) in
  let enc_ok = (ints_get(s1, 2032, 0) == 1 && ints_get(s1, 2034, -1) == 16 &&
                st_eq_b32_8(s1, 2576, 77, 90, 88, 87, 54, 89, 84, 66) == 1 &&
                st_eq_b32_8(s1, 2584, 79, 73, 61, 61, 61, 61, 61, 61) == 1) ? 1 : 0 in
  let s2 = st_bump(s1, enc_ok) in
  let s3 = std_base32_decode(s2, 2576, 16, 2640, 512) in
  let dec_ok = (ints_get(s3, 2032, 0) == 1 && ints_get(s3, 2034, -1) == 6 && st_eq_foobar(s3, 2640, 6) == 1) ? 1 : 0 in
  st_bump(s3, dec_ok);

fn st_b32_neg(s:ints, in_len:int, exp_err:int) -> ints =
  let s1 = std_base32_decode(s, 2064, in_len, 2576, 512) in
  st_bump(s1, (ints_get(s1, 2032, 1) == 0 && ints_get(s1, 2033, -1) == exp_err) ? 1 : 0);

fn st_w_prefix(s:ints, off:int) -> ints =
  let s0 = st_write_b32_8(s, off, 111, 116, 112, 97, 117, 116, 104, 58) in
  st_w(st_write_b32_8(s0, off + 8, 47, 47, 116, 111, 116, 112, 47, 97), off + 16, 63);

fn st_w_secret_key(s:ints, off:int) -> ints =
  let s0 = st_w(s, off + 0, 115) in
  let s1 = st_w(s0, off + 1, 101) in
  let s2 = st_w(s1, off + 2, 99) in
  let s3 = st_w(s2, off + 3, 114) in
  let s4 = st_w(s3, off + 4, 101) in
  st_w(st_w(s4, off + 5, 116), off + 6, 61);

fn st_w_rfc6238_b32(s:ints, off:int) -> ints =
  let s0 = st_write_b32_8(s, off + 0, 71, 69, 90, 68, 71, 78, 66, 86) in
  let s1 = st_write_b32_8(s0, off + 8, 71, 89, 51, 84, 81, 79, 74, 81) in
  let s2 = st_write_b32_8(s1, off + 16, 71, 69, 90, 68, 71, 78, 66, 86) in
  st_write_b32_8(s2, off + 24, 71, 89, 51, 84, 81, 79, 74, 81);

fn st_w_iss_alg(s:ints, off:int) -> ints =
  let s0 = st_write_b32_8(s, off + 0, 38, 105, 115, 115, 117, 101, 114, 61) in
  let s1 = st_write_b32_8(s0, off + 8, 69, 120, 38, 97, 108, 103, 111, 114) in
  st_w(st_write_b32_8(s1, off + 16, 105, 116, 104, 109, 61, 83, 72, 65), off + 24, 49);

fn st_w_digits_c(s:ints, off:int, dchar:int) -> ints =
  st_w(st_write_b32_8(s, off, 38, 100, 105, 103, 105, 116, 115, 61), off + 8, dchar);

fn st_w_period_30(s:ints, off:int) -> ints =
  let s0 = st_write_b32_8(s, off, 38, 112, 101, 114, 105, 111, 100, 61) in
  st_w(st_w(s0, off + 8, 51), off + 9, 48);

fn st_w_period_0(s:ints, off:int) -> ints =
  st_w(st_write_b32_8(s, off, 38, 112, 101, 114, 105, 111, 100, 61), off + 8, 48);

fn st_w_period_neg(s:ints, off:int) -> ints =
  let s0 = st_write_b32_8(s, off, 38, 112, 101, 114, 105, 111, 100, 61) in
  st_w(st_w(st_w(s0, off + 8, 45), off + 9, 51), off + 10, 48);

fn st_w_base_uri(s:ints) -> ints =
  let s0 = st_w_prefix(s, 2064) in
  let s1 = st_w_secret_key(s0, 2064 + 17) in
  st_w_rfc6238_b32(s1, 2064 + 24);

fn st_otp_pos(s:ints, uri_len:int, ts:int, code:int, exp_d:int, exp_p:int) -> ints =
  let s1 = otp_verify_uri(s, 2064, uri_len, ts, 0, code) in
  st_bump(s1, (ints_get(s1, 4080, 0) == 1 && ints_get(s1, 4081, -1) == 0 && ints_get(s1, 4083, 0) == 1 &&
               ints_get(s1, 4084, 0) == exp_d && ints_get(s1, 4085, 0) == exp_p) ? 1 : 0);

fn st_otp_neg(s:ints, uri_len:int, ts:int, code:int, exp_err:int) -> ints =
  let s1 = otp_verify_uri(s, 2064, uri_len, ts, 0, code) in
  st_bump(s1, (ints_get(s1, 4080, 1) == 0 && ints_get(s1, 4081, -1) == exp_err) ? 1 : 0);

fn run_selftest(s:ints) -> ints =
  let s0 = ints_set(ints_set(s, 4086, 0), 4087, 0) in
  let s1 = st_b32_vec(s0, 0, 0, 0, 0, 0, 0, 0, 0, 0) in
  let s2 = st_b32_vec(s1, 1, 77, 89, 61, 61, 61, 61, 61, 61) in
  let s3 = st_b32_vec(s2, 2, 77, 90, 88, 81, 61, 61, 61, 61) in
  let s4 = st_b32_vec(s3, 3, 77, 90, 88, 87, 54, 61, 61, 61) in
  let s5 = st_b32_vec(s4, 4, 77, 90, 88, 87, 54, 89, 81, 61) in
  let s6 = st_b32_vec(s5, 5, 77, 90, 88, 87, 54, 89, 84, 66) in
  let s7 = st_b32_foobar(s6) in
  let s8 = st_b32_neg(st_write_b32_8(s7, 2064, 109, 122, 120, 119, 54, 61, 61, 61), 8, 6) in
  let s9 = st_b32_neg(st_write_b32_8(s8, 2064, 77, 90, 88, 87, 48, 61, 61, 61), 8, 3) in
  let s10 = st_b32_neg(st_write_b32_8(s9, 2064, 77, 90, 88, 87, 54, 0, 0, 0), 5, 2) in
  let s11 = st_b32_neg(st_write_b32_8(s10, 2064, 77, 90, 88, 61, 61, 61, 61, 61), 8, 4) in
  let s12a = st_write_b32_8(s11, 2064, 77, 89, 61, 61, 61, 61, 61, 61) in
  let s12b = st_write_b32_8(s12a, 2072, 77, 90, 88, 87, 54, 61, 61, 61) in
  let s12 = st_b32_neg(s12b, 16, 4) in
  let s13 = st_b32_neg(st_write_b32_8(s12, 2064, 77, 90, 61, 61, 61, 61, 61, 61), 8, 5) in
  let s14a = st_w_base_uri(s13) in
  let s14b = st_w_iss_alg(s14a, 2064 + 56) in
  let s14c = st_w_digits_c(s14b, 2064 + 81, 56) in
  let s14d = st_w_period_30(s14c, 2064 + 90) in
  let s14 = st_otp_pos(s14d, 100, 59, 94287082, 8, 30) in
  let s15 = st_otp_pos(st_w_digits_c(s14, 2064 + 81, 54), 100, 59, 287082, 6, 30) in
  let s16 = st_otp_pos(s15, 56, 59, 287082, 6, 30) in
  let s17a = st_write_b32_8(s16, 2064, 104, 116, 116, 112, 115, 58, 47, 47) in
  let s17 = st_otp_neg(s17a, 56, 59, 287082, 10) in
  let s18a = st_w_base_uri(s17) in
  let s18b = st_w(s18a, 2064 + 10, 104) in
  let s18 = st_otp_neg(s18b, 56, 59, 287082, 11) in
  let s19a = st_w_base_uri(s18) in
  let s19b = st_w(s19a, 2064 + 15, 63) in
  let s19 = st_otp_neg(s19b, 56, 59, 287082, 12) in
  let s20 = st_otp_neg(st_w_base_uri(s19), 16, 59, 287082, 13) in
  let s21a = st_w_prefix(s20, 2064) in
  let s21b = st_write_b32_8(s21a, 2064 + 17, 105, 115, 115, 117, 101, 114, 61, 69) in
  let s21c = st_w(s21b, 2064 + 25, 120) in
  let s21 = st_otp_neg(s21c, 26, 59, 287082, 14) in
  let s22a = st_w_base_uri(s21) in
  let s22b = st_w_iss_alg(s22a, 2064 + 56) in
  let s22c = st_w(s22b, 2064 + 80, 50) in
  let s22d = st_w(s22c, 2064 + 81, 53) in
  let s22e = st_w(s22d, 2064 + 82, 54) in
  let s22 = st_otp_neg(s22e, 83, 59, 287082, 15) in
  let s23a = st_w_base_uri(s22) in
  let s23b = st_w_digits_c(s23a, 2064 + 56, 55) in
  let s23 = st_otp_neg(s23b, 65, 59, 287082, 16) in
  let s24 = st_otp_neg(st_w_digits_c(s23, 2064 + 56, 53), 65, 59, 287082, 16) in
  let s25 = st_otp_neg(st_w_period_0(s24, 2064 + 56), 65, 59, 287082, 17) in
  let s26 = st_otp_neg(st_w_period_neg(s25, 2064 + 56), 67, 59, 287082, 17) in
  let s27 = st_otp_neg(st_w(st_w_base_uri(s26), 2064 + 24, 48), 56, 59, 287082, 19) in
  let s28a = st_w_base_uri(s27) in
  let s28b = st_write_b32_8(s28a, 2064 + 48, 71, 89, 51, 61, 61, 61, 61, 61) in
  let s28 = st_otp_neg(s28b, 56, 59, 287082, 19) in
  let s29 = st_otp_neg(st_w_base_uri(s28), 56, 59, 287083, 20) in
  let passed = ints_get(s29, 4086, 0) in
  let total = ints_get(s29, 4087, 0) in
  otp_set_res(s29, passed == total ? 1 : 0, passed == total ? 0 : 1, 0, passed == total ? 1 : 0, 0, 0, 0);

fn main(s:ints) -> ints =
  ints_len(s) < 4096 ? s :
  ints_get(s, 2048, 0) != otp_magic() ? otp_fail(s, otp_err_bad_abi()) :
  let op = ints_get(s, 2049, 0) in
  op == 99 ? run_selftest(s) :
  let in_len = ints_get(s, 2050, 0) in
  op == 1 ? (
    let ts_hi = otp_u32_to_i64(ints_get(s, 2051, 0)) in
    let ts_lo = otp_u32_to_i64(ints_get(s, 2052, 0)) in
    let now_ts = ts_hi * 4294967296 + ts_lo in
    let window = ints_get(s, 2053, 0) in
    let expected_code = ints_get(s, 2054, -1) in
    otp_verify_uri(s, 2064, in_len, now_ts, window, expected_code)
  ) :
  op == 2 ? (
    let s1 = std_base32_encode(s, 2064, in_len, 2576, 512) in
    otp_set_res(s1, ints_get(s1, 2032, 0), ints_get(s1, 2033, 0), 0, 0, 0, 0, ints_get(s1, 2034, 0))
  ) :
  op == 3 ? (
    let s1 = std_base32_decode(s, 2064, in_len, 2576, 512) in
    otp_set_res(s1, ints_get(s1, 2032, 0), ints_get(s1, 2033, 0), 0, 0, 0, 0, ints_get(s1, 2034, 0))
  ) :
  otp_fail(s, otp_err_bad_abi());
