// RFC 4648 Standard & URL-safe Base64 Encode/Decode in Pure-GS (zero-libc).
// Region ABI (2048 i32 words, 5 scalars):
//   s[0..1023]    : input bytes (0..255)
//   s[1024..2039] : output bytes (0..255), max 1016 bytes (encode max 762B -> 1016B; decode max 1024B -> 768B)
//   s[2040]       : ok (1=success, 0=error)
//   s[2041]       : out_len
//   s[2042]       : err_code (0=ok, 1=bad_mode, 2=bad_len, 3=bad_byte, 4=bad_padding)
// Scalars:
//   mode   : 0=std_encode, 1=url_encode, 2=std_decode, 3=url_decode
//   in_len : input length in bytes
//   flags  : 0=padded (RFC 4648 default), 1=unpadded (for url_encode / url_decode)
//   rsv0, rsv1 : reserved (must be 0)

fn b64_fail(s:ints, err:int)->ints =
  ints_set(ints_set(ints_set(s, 2040, 0), 2041, 0), 2042, err);

fn b64_ok(s:ints, out_len:int)->ints =
  ints_set(ints_set(ints_set(s, 2040, 1), 2041, out_len), 2042, 0);

fn b64_enc_char(v:int, url:int)->int =
  v < 26 ? 65 + v :
  v < 52 ? 97 + (v - 26) :
  v < 62 ? 48 + (v - 52) :
  v == 62 ? (url == 1 ? 45 : 43) :
  (url == 1 ? 95 : 47);

fn b64_dec_char(c:int, url:int)->int =
  c >= 65 && c <= 90 ? c - 65 :
  c >= 97 && c <= 122 ? c - 71 :
  c >= 48 && c <= 57 ? c + 4 :
  (url == 0 && c == 43) || (url == 1 && c == 45) ? 62 :
  (url == 0 && c == 47) || (url == 1 && c == 95) ? 63 :
  -1;

fn b64_byte_ok(b:int)->int =
  b >= 0 && b <= 255 ? 1 : 0;

fn b64_encode_triple(s:ints, k:int, url:int)->ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let i = k * 3 in
  let o = 1024 + k * 4 in
  let b0 = ints_get(s, i, 0) in
  let b1 = ints_get(s, i + 1, 0) in
  let b2 = ints_get(s, i + 2, 0) in
  b64_byte_ok(b0) == 0 || b64_byte_ok(b1) == 0 || b64_byte_ok(b2) == 0 ? b64_fail(s, 3) :
  let v0 = b0 / 4 in
  let v1 = (b0 % 4) * 16 + b1 / 16 in
  let v2 = (b1 % 16) * 4 + b2 / 64 in
  let v3 = b2 % 64 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, o, b64_enc_char(v0, url)),
        o + 1, b64_enc_char(v1, url)),
      o + 2, b64_enc_char(v2, url)),
    o + 3, b64_enc_char(v3, url));

fn b64_encode_run(s:ints, in_len:int, url:int, no_pad:int)->ints =
  in_len < 0 || in_len > 762 ? b64_fail(s, 2) :
  let triples = in_len / 3 in
  let rem = in_len % 3 in
  let s0 = ints_set(s, 2042, 0) in
  let s1 = iterate(b64_encode_triple, triples, s0, url) in
  ints_get(s1, 2042, 0) != 0 ? s1 :
  let base_in = triples * 3 in
  let base_out = 1024 + triples * 4 in
  rem == 0 ? b64_ok(s1, triples * 4) :
  rem == 1 ? (
    let b0 = ints_get(s1, base_in, 0) in
    b64_byte_ok(b0) == 0 ? b64_fail(s1, 3) :
    let s2 = ints_set(
      ints_set(s1, base_out, b64_enc_char(b0 / 4, url)),
      base_out + 1, b64_enc_char((b0 % 4) * 16, url)) in
    no_pad == 1 ? b64_ok(s2, triples * 4 + 2) :
    b64_ok(ints_set(ints_set(s2, base_out + 2, 61), base_out + 3, 61), triples * 4 + 4)
  ) : (
    let b0 = ints_get(s1, base_in, 0) in
    let b1 = ints_get(s1, base_in + 1, 0) in
    b64_byte_ok(b0) == 0 || b64_byte_ok(b1) == 0 ? b64_fail(s1, 3) :
    let s2 = ints_set(
      ints_set(
        ints_set(s1, base_out, b64_enc_char(b0 / 4, url)),
        base_out + 1, b64_enc_char((b0 % 4) * 16 + b1 / 16, url)),
      base_out + 2, b64_enc_char((b1 % 16) * 4, url)) in
    no_pad == 1 ? b64_ok(s2, triples * 4 + 3) :
    b64_ok(ints_set(s2, base_out + 3, 61), triples * 4 + 4)
  );

fn b64_decode_quad(s:ints, k:int, url:int)->ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let i = k * 4 in
  let o = 1024 + k * 3 in
  let d0 = b64_dec_char(ints_get(s, i, 0), url) in
  let d1 = b64_dec_char(ints_get(s, i + 1, 0), url) in
  let d2 = b64_dec_char(ints_get(s, i + 2, 0), url) in
  let d3 = b64_dec_char(ints_get(s, i + 3, 0), url) in
  d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0 ? b64_fail(s, 3) :
  let b0 = d0 * 4 + d1 / 16 in
  let b1 = (d1 % 16) * 16 + d2 / 4 in
  let b2 = (d2 % 4) * 64 + d3 in
  ints_set(ints_set(ints_set(s, o, b0), o + 1, b1), o + 2, b2);

fn b64_decode_eff(s:ints, eff_len:int, url:int)->ints =
  let quads = eff_len / 4 in
  let rem = eff_len % 4 in
  let s0 = ints_set(s, 2042, 0) in
  let s1 = iterate(b64_decode_quad, quads, s0, url) in
  ints_get(s1, 2042, 0) != 0 ? s1 :
  let base_in = quads * 4 in
  let base_out = 1024 + quads * 3 in
  rem == 0 ? b64_ok(s1, quads * 3) :
  rem == 2 ? (
    let d0 = b64_dec_char(ints_get(s1, base_in, 0), url) in
    let d1 = b64_dec_char(ints_get(s1, base_in + 1, 0), url) in
    d0 < 0 || d1 < 0 ? b64_fail(s1, 3) :
    d1 % 16 != 0 ? b64_fail(s1, 4) :
    b64_ok(ints_set(s1, base_out, d0 * 4 + d1 / 16), quads * 3 + 1)
  ) : (
    let d0 = b64_dec_char(ints_get(s1, base_in, 0), url) in
    let d1 = b64_dec_char(ints_get(s1, base_in + 1, 0), url) in
    let d2 = b64_dec_char(ints_get(s1, base_in + 2, 0), url) in
    d0 < 0 || d1 < 0 || d2 < 0 ? b64_fail(s1, 3) :
    d2 % 4 != 0 ? b64_fail(s1, 4) :
    b64_ok(
      ints_set(
        ints_set(s1, base_out, d0 * 4 + d1 / 16),
        base_out + 1, (d1 % 16) * 16 + d2 / 4),
      quads * 3 + 2)
  );

fn b64_decode_run(s:ints, in_len:int, url:int, allow_unpadded:int)->ints =
  in_len < 0 || in_len > 1024 ? b64_fail(s, 2) :
  in_len == 0 ? b64_ok(s, 0) :
  let rem4 = in_len % 4 in
  rem4 == 1 ? b64_fail(s, 4) :
  rem4 != 0 && allow_unpadded == 0 ? b64_fail(s, 4) :
  rem4 != 0 ? b64_decode_eff(s, in_len, url) :
  let c_last = ints_get(s, in_len - 1, 0) in
  let c_prev = ints_get(s, in_len - 2, 0) in
  let pad = c_last == 61 ? (c_prev == 61 ? 2 : 1) : 0 in
  b64_decode_eff(s, in_len - pad, url);

fn base64_url_protocol(s:ints, mode:int, in_len:int, flags:int, rsv0:int, rsv1:int)->ints =
  ints_len(s) < 2048 ? b64_fail(s, 2) :
  rsv0 != 0 || rsv1 != 0 || (flags != 0 && flags != 1) ? b64_fail(s, 1) :
  mode == 0 ? b64_encode_run(s, in_len, 0, 0) :
  mode == 1 ? b64_encode_run(s, in_len, 1, flags) :
  mode == 2 ? b64_decode_run(s, in_len, 0, 0) :
  mode == 3 ? b64_decode_run(s, in_len, 1, flags) :
  b64_fail(s, 1);
