// Canonical GS Standard Library: std/base32 (ABI v1)
// RFC 4648 §6 Base32 encode/decode with strict canonical padding & alphabet validation.
// Zero heap, zero libc, zero recursion, linear region passing.
//
// Region ABI (status slots at s[2032..2036], non-overlapping with std/totp s[2016..2023]):
//   s[2032] : b32_ok (1=success, 0=error)
//   s[2033] : b32_err (0=ok, 1=bad_bounds, 2=bad_len, 3=bad_char,
//                      4=bad_padding, 5=noncanonical_pad_bits, 6=lowercase_char)
//   s[2034] : b32_out_len (bytes/chars written to out_off)
//   s[2035] : b32_pad_count ('=' count seen during decode)
//   s[2036] : b32_last_bad_pos (index where error occurred, or -1)
import std/binary

fn std_base32_enc_len(n:int) -> int = n > 0 ? (((n + 4) / 5) * 8) : 0;
fn std_base32_dec_max_len(n:int) -> int = n > 0 ? ((n / 8) * 5) : 0;
fn std_base32_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 50 && c <= 55) ? (c - 24) : -1);
fn std_base32_pad_count_valid(p:int) -> int =
  (p == 0 || p == 1 || p == 3 || p == 4 || p == 6) ? 1 : 0;

fn std_base32_chr(v:int) -> int =
  (v >= 0 && v <= 25) ? (v + 65) :
  ((v >= 26 && v <= 31) ? (v + 24) : -1);

fn std_base32_is_lower(c:int) -> int =
  (c >= 97 && c <= 122) ? 1 : 0;

fn std_base32_err_ok() -> int = 0;
fn std_base32_err_bounds() -> int = 1;
fn std_base32_err_len() -> int = 2;
fn std_base32_err_char() -> int = 3;
fn std_base32_err_padding() -> int = 4;
fn std_base32_err_noncanonical() -> int = 5;
fn std_base32_err_lowercase() -> int = 6;

fn std_base32_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 2032, 0),
          2033, err
        ),
        2034, 0
      ),
      2035, 0
    ),
    2036, pos
  );

fn std_base32_set_ok(s:ints, out_len:int, pad_cnt:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 2032, 1),
          2033, 0
        ),
        2034, out_len
      ),
      2035, pad_cnt
    ),
    2036, -1
  );

fn std_base32_enc_group(
  s:ints,
  g:int,
  in_off:int,
  in_len:int,
  out_off:int
) -> ints =
  ints_get(s, 2032, 0) == 0 ? s :
  let i = g * 5 in
  let rem = in_len - i in
  let b0 = rem > 0 ? ints_get(s, in_off + i + 0, -1) : 0 in
  let b1 = rem > 1 ? ints_get(s, in_off + i + 1, -1) : 0 in
  let b2 = rem > 2 ? ints_get(s, in_off + i + 2, -1) : 0 in
  let b3 = rem > 3 ? ints_get(s, in_off + i + 3, -1) : 0 in
  let b4 = rem > 4 ? ints_get(s, in_off + i + 4, -1) : 0 in
  (b0 < 0 || b0 > 255 || b1 < 0 || b1 > 255 || b2 < 0 || b2 > 255 || b3 < 0 || b3 > 255 || b4 < 0 || b4 > 255) ?
    std_base32_fail(s, std_base32_err_char(), i) :
  let o = out_off + g * 8 in
  let c0 = std_base32_chr(u32_and(u32_shr(b0, 3), 31)) in
  let c1 = std_base32_chr(u32_and(u32_or(u32_shl(b0, 2), u32_shr(b1, 6)), 31)) in
  let c2 = rem > 1 ? std_base32_chr(u32_and(u32_shr(b1, 1), 31)) : 61 in
  let c3 = rem > 1 ? std_base32_chr(u32_and(u32_or(u32_shl(b1, 4), u32_shr(b2, 4)), 31)) : 61 in
  let c4 = rem > 2 ? std_base32_chr(u32_and(u32_or(u32_shl(b2, 1), u32_shr(b3, 7)), 31)) : 61 in
  let c5 = rem > 3 ? std_base32_chr(u32_and(u32_shr(b3, 2), 31)) : 61 in
  let c6 = rem > 3 ? std_base32_chr(u32_and(u32_or(u32_shl(b3, 3), u32_shr(b4, 5)), 31)) : 61 in
  let c7 = rem > 4 ? std_base32_chr(u32_and(b4, 31)) : 61 in
  let s0 = ints_set(s, o + 0, c0) in
  let s1 = ints_set(s0, o + 1, c1) in
  let s2 = ints_set(s1, o + 2, c2) in
  let s3 = ints_set(s2, o + 3, c3) in
  let s4 = ints_set(s3, o + 4, c4) in
  let s5 = ints_set(s4, o + 5, c5) in
  let s6 = ints_set(s5, o + 6, c6) in
  ints_set(s6, o + 7, c7);

fn std_base32_encode(
  s:ints,
  in_off:int,
  in_len:int,
  out_off:int,
  out_cap:int
) -> ints =
  let cap = ints_len(s) in
  let enc_len = std_base32_enc_len(in_len) in
  (cap < 2040 || in_off < 0 || in_len < 0 || out_off < 0 || out_cap < 0 ||
   in_off + in_len > cap || out_off + out_cap > cap || out_cap < enc_len) ?
    std_base32_fail(s, std_base32_err_bounds(), -1) :
  in_len == 0 ?
    std_base32_set_ok(s, 0, 0) :
  let groups = (in_len + 4) / 5 in
  let s0 = ints_set(s, 2032, 1) in
  let s1 = iterate(std_base32_enc_group, groups, s0, in_off, in_len, out_off) in
  ints_get(s1, 2032, 0) == 1 ?
    std_base32_set_ok(s1, enc_len, 0) :
    s1;

fn std_base32_dec_char_err(c:int) -> int =
  std_base32_is_lower(c) == 1 ? std_base32_err_lowercase() :
  std_base32_val(c) < 0 ? std_base32_err_char() : 0;

fn std_base32_block_pad(
  c0:int, c1:int, c2:int, c3:int,
  c4:int, c5:int, c6:int, c7:int
) -> int =
  c0 == 61 ? (c1 == 61 && c2 == 61 && c3 == 61 && c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 8 : -1) :
  c1 == 61 ? (c2 == 61 && c3 == 61 && c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 7 : -1) :
  c2 == 61 ? (c3 == 61 && c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 6 : -1) :
  c3 == 61 ? (c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 5 : -1) :
  c4 == 61 ? (c5 == 61 && c6 == 61 && c7 == 61 ? 4 : -1) :
  c5 == 61 ? (c6 == 61 && c7 == 61 ? 3 : -1) :
  c6 == 61 ? (c7 == 61 ? 2 : -1) :
  c7 == 61 ? 1 : 0;

fn std_base32_pad_to_out_n(p:int) -> int =
  p == 0 ? 5 :
  p == 1 ? 4 :
  p == 3 ? 3 :
  p == 4 ? 2 :
  p == 6 ? 1 : -1;

fn std_base32_dec_group(
  s:ints,
  g:int,
  groups:int,
  in_off:int,
  out_off:int,
  out_cap:int
) -> ints =
  ints_get(s, 2032, 0) == 0 ? s :
  let i = g * 8 in
  let c0 = ints_get(s, in_off + i + 0, -1) in
  let c1 = ints_get(s, in_off + i + 1, -1) in
  let c2 = ints_get(s, in_off + i + 2, -1) in
  let c3 = ints_get(s, in_off + i + 3, -1) in
  let c4 = ints_get(s, in_off + i + 4, -1) in
  let c5 = ints_get(s, in_off + i + 5, -1) in
  let c6 = ints_get(s, in_off + i + 6, -1) in
  let c7 = ints_get(s, in_off + i + 7, -1) in
  let p = std_base32_block_pad(c0, c1, c2, c3, c4, c5, c6, c7) in
  (p < 0) ? std_base32_fail(s, std_base32_err_padding(), i) :
  (p > 0 && g != groups - 1) ? std_base32_fail(s, std_base32_err_padding(), i) :
  (std_base32_pad_count_valid(p) != 1) ? std_base32_fail(s, std_base32_err_padding(), i) :
  let e0 = c0 != 61 ? std_base32_dec_char_err(c0) : 0 in
  let e1 = c1 != 61 ? std_base32_dec_char_err(c1) : 0 in
  let e2 = c2 != 61 ? std_base32_dec_char_err(c2) : 0 in
  let e3 = c3 != 61 ? std_base32_dec_char_err(c3) : 0 in
  let e4 = c4 != 61 ? std_base32_dec_char_err(c4) : 0 in
  let e5 = c5 != 61 ? std_base32_dec_char_err(c5) : 0 in
  let e6 = c6 != 61 ? std_base32_dec_char_err(c6) : 0 in
  let e7 = c7 != 61 ? std_base32_dec_char_err(c7) : 0 in
  e0 != 0 ? std_base32_fail(s, e0, i + 0) :
  e1 != 0 ? std_base32_fail(s, e1, i + 1) :
  e2 != 0 ? std_base32_fail(s, e2, i + 2) :
  e3 != 0 ? std_base32_fail(s, e3, i + 3) :
  e4 != 0 ? std_base32_fail(s, e4, i + 4) :
  e5 != 0 ? std_base32_fail(s, e5, i + 5) :
  e6 != 0 ? std_base32_fail(s, e6, i + 6) :
  e7 != 0 ? std_base32_fail(s, e7, i + 7) :
  let v0 = c0 != 61 ? std_base32_val(c0) : 0 in
  let v1 = c1 != 61 ? std_base32_val(c1) : 0 in
  let v2 = c2 != 61 ? std_base32_val(c2) : 0 in
  let v3 = c3 != 61 ? std_base32_val(c3) : 0 in
  let v4 = c4 != 61 ? std_base32_val(c4) : 0 in
  let v5 = c5 != 61 ? std_base32_val(c5) : 0 in
  let v6 = c6 != 61 ? std_base32_val(c6) : 0 in
  let v7 = c7 != 61 ? std_base32_val(c7) : 0 in
  // RFC 4648 §3.5 strict canonical trailing zero-bit checks
  (p == 6 && u32_and(v1, 3) != 0) ? std_base32_fail(s, std_base32_err_noncanonical(), i + 1) :
  (p == 4 && u32_and(v3, 15) != 0) ? std_base32_fail(s, std_base32_err_noncanonical(), i + 3) :
  (p == 3 && u32_and(v4, 1) != 0) ? std_base32_fail(s, std_base32_err_noncanonical(), i + 4) :
  (p == 1 && u32_and(v6, 7) != 0) ? std_base32_fail(s, std_base32_err_noncanonical(), i + 6) :
  let out_n = std_base32_pad_to_out_n(p) in
  let o_idx = g * 5 in
  (o_idx + out_n > out_cap) ? std_base32_fail(s, std_base32_err_bounds(), i) :
  let o = out_off + o_idx in
  let b0 = u32_and(u32_or(u32_shl(v0, 3), u32_shr(v1, 2)), 255) in
  let b1 = u32_and(u32_or(u32_or(u32_shl(v1, 6), u32_shl(v2, 1)), u32_shr(v3, 4)), 255) in
  let b2 = u32_and(u32_or(u32_shl(v3, 4), u32_shr(v4, 1)), 255) in
  let b3 = u32_and(u32_or(u32_or(u32_shl(v4, 7), u32_shl(v5, 2)), u32_shr(v6, 3)), 255) in
  let b4 = u32_and(u32_or(u32_shl(v6, 5), v7), 255) in
  let s0 = ints_set(s, o + 0, b0) in
  let s1 = out_n > 1 ? ints_set(s0, o + 1, b1) : s0 in
  let s2 = out_n > 2 ? ints_set(s1, o + 2, b2) : s1 in
  let s3 = out_n > 3 ? ints_set(s2, o + 3, b3) : s2 in
  let s4 = out_n > 4 ? ints_set(s3, o + 4, b4) : s3 in
  ints_set(ints_set(s4, 2034, o_idx + out_n), 2035, p);

fn std_base32_decode(
  s:ints,
  in_off:int,
  in_len:int,
  out_off:int,
  out_cap:int
) -> ints =
  let cap = ints_len(s) in
  (cap < 2040 || in_off < 0 || in_len < 0 || out_off < 0 || out_cap < 0 ||
   in_off + in_len > cap || out_off + out_cap > cap) ?
    std_base32_fail(s, std_base32_err_bounds(), -1) :
  in_len == 0 ?
    std_base32_set_ok(s, 0, 0) :
  (in_len % 8 != 0) ?
    std_base32_fail(s, std_base32_err_len(), in_len) :
  let groups = in_len / 8 in
  let s0 = ints_set(ints_set(ints_set(s, 2032, 1), 2034, 0), 2035, 0) in
  let s1 = iterate(std_base32_dec_group, groups, s0, groups, in_off, out_off, out_cap) in
  ints_get(s1, 2032, 0) == 1 ?
    ints_set(ints_set(s1, 2033, 0), 2036, -1) :
    s1;
