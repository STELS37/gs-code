// Canonical GS Standard Library: std/utf16 (ABI v1)
// RFC 2781 UTF-16 surrogate pair codec, validator & byte-stream engine.
// Zero heap, rejects lone surrogates, truncated pairs & code points > 0x10FFFF.
//
// Region ABI (2048 i32 words):
//   Encode (utf16_encode_cp_stream):
//     s[0..507]     : input Unicode scalar code points (0..0x10FFFF)
//     s[1024..2039] : output UTF-16 bytes (LE or BE, max 1016 bytes)
//     s[2040]       : ok (1=success, 0=error)
//     s[2041]       : out_len (bytes)
//     s[2042]       : err_code (0=ok, -1=surrogate, -2=range, -4=bad_len)
//   Decode (utf16_decode_byte_stream):
//     s[0..1023]    : input UTF-16 bytes (0..255, must be even length)
//     s[1024..1535] : output Unicode scalar code points
//     s[2040]       : ok (1=success, 0=error)
//     s[2041]       : out_len (code points)
//     s[2042]       : err_code (0=ok, -1=surrogate, -3=truncated, -4=bad_len, -5=bad_byte)
//     s[2043]       : internal cursor (units consumed)
import std/math

fn utf16_max_cp() -> int = 1114111;
fn utf16_high_start() -> int = 55296;
fn utf16_high_end() -> int = 56319;
fn utf16_low_start() -> int = 56320;
fn utf16_low_end() -> int = 57343;

fn utf16_ok_code() -> int = 0;
fn utf16_err_surr() -> int = -1;
fn utf16_err_range() -> int = -2;
fn utf16_err_trunc() -> int = -3;
fn utf16_err_len() -> int = -4;
fn utf16_err_byte() -> int = -5;

fn utf16_is_high_surrogate(u:int) -> int =
  (u >= 55296 && u <= 56319) ? 1 : 0;

fn utf16_is_low_surrogate(u:int) -> int =
  (u >= 56320 && u <= 57343) ? 1 : 0;

fn utf16_scalar_ok(cp:int) -> int =
  (cp >= 0 && cp <= 1114111 && (cp < 55296 || cp > 57343)) ? 1 : 0;

fn utf16_encode_units(cp:int) -> int =
  (cp < 0 || cp > 1114111) ? -2 :
  ((cp >= 55296 && cp <= 57343) ? -1 :
  (cp < 65536 ? 1 : 2));

fn utf16_encode_hi(cp:int) -> int =
  (cp >= 65536 && cp <= 1114111) ? (55296 + ((cp - 65536) / 1024)) : -1;

fn utf16_encode_lo(cp:int) -> int =
  (cp >= 65536 && cp <= 1114111) ? (56320 + ((cp - 65536) % 1024)) : -1;

fn utf16_decode_pair(hi:int, lo:int) -> int =
  (utf16_is_high_surrogate(hi) == 1 && utf16_is_low_surrogate(lo) == 1) ?
    (65536 + (hi - 55296) * 1024 + (lo - 56320)) : -1;

// ---- Byte-stream RFC 2781 UTF-16LE/BE engine ----

fn utf16_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 2040, 0), 2041, 0), 2042, err);

fn utf16_ok(s:ints, out_len:int) -> ints =
  ints_set(ints_set(ints_set(s, 2040, 1), 2041, out_len), 2042, 0);

fn utf16_write_unit(s:ints, off:int, u:int, be:int) -> ints =
  let b0 = be == 1 ? ((u / 256) % 256) : (u % 256) in
  let b1 = be == 1 ? (u % 256) : ((u / 256) % 256) in
  ints_set(ints_set(s, off, b0), off + 1, b1);

fn utf16_read_unit(s:ints, off:int, be:int) -> int =
  let b0 = ints_get(s, off, -1) in
  let b1 = ints_get(s, off + 1, -1) in
  (b0 < 0 || b0 > 255 || b1 < 0 || b1 > 255) ? -1 :
  (be == 1 ? (b0 * 256 + b1) : (b1 * 256 + b0));

fn utf16_enc_step(s:ints, i:int, be:int) -> ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let cp = ints_get(s, i, -1) in
  let out_pos = ints_get(s, 2041, 0) in
  cp < 0 || cp > 1114111 ? utf16_fail(s, -2) :
  (cp >= 55296 && cp <= 57343) ? utf16_fail(s, -1) :
  cp < 65536 ? (
    out_pos + 2 > 1016 ? utf16_fail(s, -4) :
    ints_set(utf16_write_unit(s, 1024 + out_pos, cp, be), 2041, out_pos + 2)
  ) : (
    out_pos + 4 > 1016 ? utf16_fail(s, -4) :
    let hi = 55296 + ((cp - 65536) / 1024) in
    let lo = 56320 + ((cp - 65536) % 1024) in
    let s1 = utf16_write_unit(s, 1024 + out_pos, hi, be) in
    let s2 = utf16_write_unit(s1, 1024 + out_pos + 2, lo, be) in
    ints_set(s2, 2041, out_pos + 4)
  );

fn utf16_encode_cp_stream(s:ints, cp_len:int, big_endian:int) -> ints =
  ints_len(s) < 2048 ? utf16_fail(s, -4) :
  (cp_len < 0 || cp_len > 508) ? utf16_fail(s, -4) :
  let be = big_endian == 1 ? 1 : 0 in
  let s0 = ints_set(ints_set(ints_set(s, 2040, 1), 2041, 0), 2042, 0) in
  iterate(utf16_enc_step, cp_len, s0, be);

fn utf16_dec_step(s:ints, k:int, total_units:int, be:int) -> ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let cur = ints_get(s, 2043, 0) in
  cur >= total_units ? s :
  let u0 = utf16_read_unit(s, cur * 2, be) in
  u0 < 0 ? utf16_fail(s, -5) :
  utf16_is_low_surrogate(u0) == 1 ? utf16_fail(s, -1) :
  utf16_is_high_surrogate(u0) == 1 ? (
    cur + 1 >= total_units ? utf16_fail(s, -3) :
    let u1 = utf16_read_unit(s, (cur + 1) * 2, be) in
    u1 < 0 ? utf16_fail(s, -5) :
    utf16_is_low_surrogate(u1) == 0 ? utf16_fail(s, -1) :
    let out_pos = ints_get(s, 2041, 0) in
    let cp = utf16_decode_pair(u0, u1) in
    ints_set(
      ints_set(
        ints_set(s, 1024 + out_pos, cp),
        2041, out_pos + 1),
      2043, cur + 2)
  ) : (
    let out_pos = ints_get(s, 2041, 0) in
    ints_set(
      ints_set(
        ints_set(s, 1024 + out_pos, u0),
        2041, out_pos + 1),
      2043, cur + 1)
  );

fn utf16_decode_byte_stream(s:ints, byte_len:int, big_endian:int) -> ints =
  ints_len(s) < 2048 ? utf16_fail(s, -4) :
  (byte_len < 0 || byte_len > 1024) ? utf16_fail(s, -4) :
  (byte_len % 2) != 0 ? utf16_fail(s, -3) :
  let be = big_endian == 1 ? 1 : 0 in
  let total_units = byte_len / 2 in
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 2040, 1), 2041, 0), 2042, 0), 2043, 0) in
  iterate(utf16_dec_step, total_units, s0, total_units, be);
