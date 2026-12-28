// Consolidated pure-GS domain module: std/codec_base.gs
// Members: std/base32.gs, std/base32_crockford.gs, std/base58.gs, std/base64-url.gs, std/base64.gs, std/base85.gs, std/bencode.gs, std/bencode_scan.gs, std/hex.gs

// === begin std/base32.gs ===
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

/// For positive input byte count n, return the padded Base32 ASCII character count 8*ceil(n/5); return 0 for n<=0.
/// The supported signed-int length domain is n<=5764607523034234875 (largest n whose padded count fits); this helper does not report overflow or reserve output storage.
fn std_base32_enc_len(n:int) -> int = n > 0 ? (((n + 4) / 5) * 8) : 0;
/// Return maximum decoded bytes from complete eight-character Base32 groups: 5*floor(n/8) for positive n, otherwise 0.
/// This is a capacity estimate for complete groups; it ignores padding and does not validate encoded length or alphabet.
fn std_base32_dec_max_len(n:int) -> int = n > 0 ? ((n / 8) * 5) : 0;
/// Map the ASCII Base32 alphabet A-Z and 2-7 to values 0..31, respectively.
/// Return -1 for any other signed integer, including lowercase and padding; nonzero alphabet values are valid output.
fn std_base32_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 50 && c <= 55) ? (c - 24) : -1);
/// [codec base] std base32 pad count valid. Params: (p). Returns: int (negative/non-zero signals contract error).
fn std_base32_pad_count_valid(p:int) -> int =
  (p == 0 || p == 1 || p == 3 || p == 4 || p == 6) ? 1 : 0;

/// [codec base] std base32 chr. Params: (v). Returns: int (negative/non-zero signals contract error).
fn std_base32_chr(v:int) -> int =
  (v >= 0 && v <= 25) ? (v + 65) :
  ((v >= 26 && v <= 31) ? (v + 24) : -1);

/// [codec base] std base32 is lower. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_base32_is_lower(c:int) -> int =
  (c >= 97 && c <= 122) ? 1 : 0;

/// [codec base] std base32 err ok. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_base32_err_ok() -> int = 0;
/// [codec base] std base32 err len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_base32_err_len() -> int = 2;
/// [codec base] std base32 err char. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_base32_err_char() -> int = 3;
/// [codec base] std base32 err padding. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_base32_err_padding() -> int = 4;
/// [codec base] std base32 err noncanonical. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_base32_err_noncanonical() -> int = 5;
/// [codec base] std base32 err lowercase. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_base32_err_lowercase() -> int = 6;

/// [codec base] std base32 fail. Params: (s, err, pos). Returns: ints (fail-closed on invalid input).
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

/// [codec base] std base32 set ok. Params: (s, out_len, pad_cnt). Returns: ints (fail-closed on invalid input).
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

/// [codec base] std base32 enc group. Params: (s, g, in_off, in_len, out_off). Returns: ints (fail-closed on invalid input).
fn std_base32_enc_group(s:ints, g:int, in_off:int, in_len:int, out_off:int) -> ints =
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

/// [codec base] std base32 encode. Params: (s, in_off, in_len, out_off, out_cap). Returns: ints (fail-closed on invalid input).
fn std_base32_encode(s:ints, in_off:int, in_len:int, out_off:int, out_cap:int) -> ints =
  let cap = ints_len(s) in
  let enc_len = std_base32_enc_len(in_len) in
  (cap < 2040 || in_off < 0 || in_len < 0 || out_off < 0 || out_cap < 0 ||
   in_off + in_len > cap || out_off + out_cap > cap || out_cap < enc_len) ?
    std_base32_fail(s, 1, -1) :
  in_len == 0 ?
    std_base32_set_ok(s, 0, 0) :
  let groups = (in_len + 4) / 5 in
  let s0 = ints_set(s, 2032, 1) in
  let s1 = iterate(std_base32_enc_group, groups, s0, in_off, in_len, out_off) in
  ints_get(s1, 2032, 0) == 1 ?
    std_base32_set_ok(s1, enc_len, 0) :
    s1;

/// [codec base] std base32 dec char err. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_base32_dec_char_err(c:int) -> int =
  std_base32_is_lower(c) == 1 ? std_base32_err_lowercase() :
  std_base32_val(c) < 0 ? std_base32_err_char() : 0;

/// [codec base] std base32 block pad. Params: (c0, c1, c2, c3, c4, c5, c6, c7). Returns: int (negative/non-zero signals contract error).
fn std_base32_block_pad(c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  c0 == 61 ? (c1 == 61 && c2 == 61 && c3 == 61 && c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 8 : -1) :
  c1 == 61 ? (c2 == 61 && c3 == 61 && c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 7 : -1) :
  c2 == 61 ? (c3 == 61 && c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 6 : -1) :
  c3 == 61 ? (c4 == 61 && c5 == 61 && c6 == 61 && c7 == 61 ? 5 : -1) :
  c4 == 61 ? (c5 == 61 && c6 == 61 && c7 == 61 ? 4 : -1) :
  c5 == 61 ? (c6 == 61 && c7 == 61 ? 3 : -1) :
  c6 == 61 ? (c7 == 61 ? 2 : -1) :
  c7 == 61 ? 1 : 0;

/// [codec base] std base32 pad to out n. Params: (p). Returns: int (negative/non-zero signals contract error).
fn std_base32_pad_to_out_n(p:int) -> int =
  p == 0 ? 5 :
  p == 1 ? 4 :
  p == 3 ? 3 :
  p == 4 ? 2 :
  p == 6 ? 1 : -1;

/// [codec base] std base32 dec group. Params: (s, g, groups, in_off, out_off, out_cap). Returns: ints (fail-closed on invalid input).
fn std_base32_dec_group(s:ints, g:int, groups:int, in_off:int, out_off:int, out_cap:int) -> ints =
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
  (o_idx + out_n > out_cap) ? std_base32_fail(s, 1, i) :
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

/// [codec base] std base32 decode. Params: (s, in_off, in_len, out_off, out_cap). Returns: ints (fail-closed on invalid input).
fn std_base32_decode(s:ints, in_off:int, in_len:int, out_off:int, out_cap:int) -> ints =
  let cap = ints_len(s) in
  (cap < 2040 || in_off < 0 || in_len < 0 || out_off < 0 || out_cap < 0 ||
   in_off + in_len > cap || out_off + out_cap > cap) ?
    std_base32_fail(s, 1, -1) :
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
// === end std/base32.gs ===

// === begin std/base32_crockford.gs ===
// std/base32_crockford.gs — Douglas Crockford Base32 encoding contract (S1-native pure GS)
// Normalizes O/o->0, I/i/L/l->1, rejects U/u, max input 4096 bytes.

/// Return the maximum input length of 4096 bytes for the Crockford Base32 length contract, not an error code.
fn b32c_max_in() -> int = 4096;

/// [codec base] b32c char val. Params: (c). Returns: int (negative/non-zero signals contract error).
fn b32c_char_val(c: int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c == 79 || c == 111) ? 0 :
  ((c == 73 || c == 105 || c == 76 || c == 108) ? 1 :
  ((c == 85 || c == 117) ? -1 :
  ((c >= 65 && c <= 72) ? (c - 55) :
  ((c >= 97 && c <= 104) ? (c - 87) :
  ((c >= 74 && c <= 75) ? (c - 56) :
  ((c >= 106 && c <= 107) ? (c - 88) :
  ((c >= 77 && c <= 78) ? (c - 57) :
  ((c >= 109 && c <= 110) ? (c - 89) :
  ((c >= 80 && c <= 84) ? (c - 58) :
  ((c >= 112 && c <= 116) ? (c - 90) :
  ((c >= 86 && c <= 90) ? (c - 59) :
  ((c >= 118 && c <= 122) ? (c - 91) : -1)))))))))))));

/// Return ceil(8*in_len/5) unpadded Crockford Base32 symbols for 0..4096 input bytes; otherwise -2. This only computes a count.
fn b32c_encoded_len(in_len: int) -> int =
  (in_len < 0 || in_len > b32c_max_in()) ? -2 : (in_len * 8 + 4) / 5;
// === end std/base32_crockford.gs ===

// === begin std/base58.gs ===
// std/base58.gs — Bitcoin Base58 alphabet & validation contract (S1-native pure GS)
// Omits '0' (48), 'O' (79), 'I' (73), 'l' (108); max input 1024 bytes.

/// [codec base] b58 max in. Params: (none). Returns: int (negative/non-zero signals contract error).
fn b58_max_in() -> int = 1024;

/// [codec base] b58 forbidden char. Params: (c). Returns: int (negative/non-zero signals contract error).
fn b58_forbidden_char(c: int) -> int =
  (c == 48 || c == 79 || c == 73 || c == 108) ? 1 : 0;

/// [codec base] b58 len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn b58_len_ok(n: int) -> int =
  (n >= 0 && n <= b58_max_in()) ? 1 : 0;
// === end std/base58.gs ===

// === begin std/base64-url.gs ===
// Canonical GS Standard Library: std/base64-url (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/subsystems_bundle.gs (RFC 4648).
import "std/hdr_status.gs"

/// Return the Base64 encoded ASCII character count for an input byte count; nonpositive counts return 0.
/// Nonzero unpadded selects the unpadded count, with supported positive input up to 6917529027641081855.
/// Zero unpadded selects the padded count (including '='), with supported positive input up to 6917529027641081853.
/// Beyond the respective signed-int representable length domain the legacy arithmetic is retained; no valid count or error status is guaranteed.
fn std_b64_encoded_len(in_bytes:int, unpadded:int) -> int =
  let safe = std_max(0, in_bytes) in
  unpadded != 0 ?
    (safe <= 6917529027641081855 ? ((safe / 3) * 4 + ((safe % 3) * 4 + 2) / 3) : ((safe * 4 + 2) / 3))
    : (((safe + 2) / 3) * 4);
// === end std/base64-url.gs ===

// === begin std/base64.gs ===
// Canonical GS Standard Library: std/base64 (ABI v1)
// RFC 4648 standard & URL-safe Base64 byte-stream encoding/decoding engine
// with strict padding and non-canonical trailing-bit rejection.
//
// Region ABI (2048 i32 words):
//   s[0..1023]    : input bytes (0..255)
//   s[1024..2039] : output bytes (0..255) (encode max 762B -> 1016B; decode max 1024B -> 768B)
//   s[2040]       : ok (1=success, 0=error)
//   s[2041]       : out_len
//   s[2042]       : err_code (0=ok, 1=bad_mode, 2=bad_len, 3=bad_byte, 4=bad_padding)

/// Return the Base64 encoded ASCII character count for an input byte count; nonpositive counts return 0.
/// Nonzero pad selects the padded count (including '='), with supported positive input up to 6917529027641081853.
/// Zero pad selects the unpadded count, with supported positive input up to 6917529027641081855. The flag is the inverse of std_b64_encoded_len.
/// Beyond the respective signed-int representable length domain the legacy arithmetic is retained; no valid count or error status is guaranteed.
fn std_base64_enc_len(n:int, pad:int) -> int =
  let safe = std_max(0, n) in
  pad != 0 ? (((safe + 2) / 3) * 4) :
    (safe <= 6917529027641081855 ? ((safe / 3) * 4 + ((safe % 3) * 4 + 2) / 3) : ((safe * 4 + 2) / 3));

/// Return floor(3 * enc_len / 4) for positive encoded lengths; otherwise 0.
fn std_base64_dec_max_len(enc_len:int) -> int =
  enc_len <= 0 ? 0 : ((enc_len / 4) * 3 + ((enc_len % 4) * 3) / 4);

/// Return the sextet value 0..63 for an ASCII byte in the RFC 4648 standard alphabet A-Z, a-z, 0-9, +, /.
/// Return -1 for other signed integer inputs, including padding '=' and URL-safe '-' or '_'; positive sextets are valid values.
fn std_base64_sextet_std(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 97 && c <= 122) ? (c - 71) :
  ((c >= 48 && c <= 57) ? (c + 4) :
  (c == 43 ? 62 : (c == 47 ? 63 : -1))));

/// [codec base] std base64 sextet url. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_base64_sextet_url(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 97 && c <= 122) ? (c - 71) :
  ((c >= 48 && c <= 57) ? (c + 4) :
  (c == 45 ? 62 : (c == 95 ? 63 : -1))));

/// For a decoded sextet s1 in 0..63, return 1 if its low four bits are zero (canonical final sextet before '=='); otherwise 0.
/// For arbitrary signed integers this is exactly the nonnegative-multiple-of-16 predicate, not an upper-bound or alphabet check.
fn std_base64_canonical_pad2_ok(s1:int) -> int =
  (s1 >= 0 && (s1 % 16) == 0) ? 1 : 0;

/// [codec base] std base64 canonical pad1 ok. Params: (s2). Returns: int (negative/non-zero signals contract error).
fn std_base64_canonical_pad1_ok(s2:int) -> int =
  (s2 >= 0 && (s2 % 4) == 0) ? 1 : 0;

// ---- Byte-stream RFC 4648 engine ----

/// [codec base] std base64 fail. Params: (s, err). Returns: ints (fail-closed on invalid input).
fn std_base64_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 2040, 0), 2041, 0), 2042, err);

/// [codec base] std base64 ok. Params: (s, out_len). Returns: ints (fail-closed on invalid input).
fn std_base64_ok(s:ints, out_len:int) -> ints =
  ints_set(ints_set(ints_set(s, 2040, 1), 2041, out_len), 2042, 0);

/// [codec base] std base64 byte ok. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_base64_byte_ok(b:int) -> int =
  b >= 0 && b <= 255 ? 1 : 0;

/// [codec base] std base64 enc char. Params: (v, url). Returns: int (negative/non-zero signals contract error).
fn std_base64_enc_char(v:int, url:int) -> int =
  v < 26 ? 65 + v :
  v < 52 ? 97 + (v - 26) :
  v < 62 ? 48 + (v - 52) :
  v == 62 ? (url == 1 ? 45 : 43) :
  (url == 1 ? 95 : 47);

/// [codec base] std base64 dec char. Params: (c, url). Returns: int (negative/non-zero signals contract error).
fn std_base64_dec_char(c:int, url:int) -> int =
  url == 1 ? std_base64_sextet_url(c) : std_base64_sextet_std(c);

/// [codec base] std base64 encode triple. Params: (s, k, url). Returns: ints (fail-closed on invalid input).
fn std_base64_encode_triple(s:ints, k:int, url:int) -> ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let i = k * 3 in
  let o = 1024 + k * 4 in
  let b0 = ints_get(s, i, 0) in
  let b1 = ints_get(s, i + 1, 0) in
  let b2 = ints_get(s, i + 2, 0) in
  std_base64_byte_ok(b0) == 0 || std_base64_byte_ok(b1) == 0 || std_base64_byte_ok(b2) == 0 ?
    std_base64_fail(s, 3) :
  let v0 = b0 / 4 in
  let v1 = (b0 % 4) * 16 + b1 / 16 in
  let v2 = (b1 % 16) * 4 + b2 / 64 in
  let v3 = b2 % 64 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, o, std_base64_enc_char(v0, url)),
        o + 1, std_base64_enc_char(v1, url)),
      o + 2, std_base64_enc_char(v2, url)),
    o + 3, std_base64_enc_char(v3, url));

/// [codec base] std base64 encode bytes. Params: (s, in_len, url, no_pad). Returns: ints (fail-closed on invalid input).
fn std_base64_encode_bytes(s:ints, in_len:int, url:int, no_pad:int) -> ints =
  ints_len(s) < 2048 ? std_base64_fail(s, 2) :
  in_len < 0 || in_len > 762 ? std_base64_fail(s, 2) :
  let triples = in_len / 3 in
  let rem = in_len % 3 in
  let s0 = ints_set(s, 2042, 0) in
  let s1 = iterate(std_base64_encode_triple, triples, s0, url) in
  ints_get(s1, 2042, 0) != 0 ? s1 :
  let base_in = triples * 3 in
  let base_out = 1024 + triples * 4 in
  rem == 0 ? std_base64_ok(s1, triples * 4) :
  rem == 1 ? (
    let b0 = ints_get(s1, base_in, 0) in
    std_base64_byte_ok(b0) == 0 ? std_base64_fail(s1, 3) :
    let s2 = ints_set(
      ints_set(s1, base_out, std_base64_enc_char(b0 / 4, url)),
      base_out + 1, std_base64_enc_char((b0 % 4) * 16, url)) in
    no_pad == 1 ? std_base64_ok(s2, triples * 4 + 2) :
    std_base64_ok(ints_set(ints_set(s2, base_out + 2, 61), base_out + 3, 61), triples * 4 + 4)
  ) : (
    let b0 = ints_get(s1, base_in, 0) in
    let b1 = ints_get(s1, base_in + 1, 0) in
    std_base64_byte_ok(b0) == 0 || std_base64_byte_ok(b1) == 0 ? std_base64_fail(s1, 3) :
    let s2 = ints_set(
      ints_set(
        ints_set(s1, base_out, std_base64_enc_char(b0 / 4, url)),
        base_out + 1, std_base64_enc_char((b0 % 4) * 16 + b1 / 16, url)),
      base_out + 2, std_base64_enc_char((b1 % 16) * 4, url)) in
    no_pad == 1 ? std_base64_ok(s2, triples * 4 + 3) :
    std_base64_ok(ints_set(s2, base_out + 3, 61), triples * 4 + 4)
  );

/// [codec base] std base64 decode quad. Params: (s, k, url). Returns: ints (fail-closed on invalid input).
fn std_base64_decode_quad(s:ints, k:int, url:int) -> ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let i = k * 4 in
  let o = 1024 + k * 3 in
  let d0 = std_base64_dec_char(ints_get(s, i, 0), url) in
  let d1 = std_base64_dec_char(ints_get(s, i + 1, 0), url) in
  let d2 = std_base64_dec_char(ints_get(s, i + 2, 0), url) in
  let d3 = std_base64_dec_char(ints_get(s, i + 3, 0), url) in
  d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0 ? std_base64_fail(s, 3) :
  let b0 = d0 * 4 + d1 / 16 in
  let b1 = (d1 % 16) * 16 + d2 / 4 in
  let b2 = (d2 % 4) * 64 + d3 in
  ints_set(ints_set(ints_set(s, o, b0), o + 1, b1), o + 2, b2);

/// [codec base] std base64 decode eff. Params: (s, eff_len, url). Returns: ints (fail-closed on invalid input).
fn std_base64_decode_eff(s:ints, eff_len:int, url:int) -> ints =
  let quads = eff_len / 4 in
  let rem = eff_len % 4 in
  let s0 = ints_set(s, 2042, 0) in
  let s1 = iterate(std_base64_decode_quad, quads, s0, url) in
  ints_get(s1, 2042, 0) != 0 ? s1 :
  let base_in = quads * 4 in
  let base_out = 1024 + quads * 3 in
  rem == 0 ? std_base64_ok(s1, quads * 3) :
  rem == 2 ? (
    let d0 = std_base64_dec_char(ints_get(s1, base_in, 0), url) in
    let d1 = std_base64_dec_char(ints_get(s1, base_in + 1, 0), url) in
    d0 < 0 || d1 < 0 ? std_base64_fail(s1, 3) :
    std_base64_canonical_pad2_ok(d1) == 0 ? std_base64_fail(s1, 4) :
    std_base64_ok(ints_set(s1, base_out, d0 * 4 + d1 / 16), quads * 3 + 1)
  ) : (
    let d0 = std_base64_dec_char(ints_get(s1, base_in, 0), url) in
    let d1 = std_base64_dec_char(ints_get(s1, base_in + 1, 0), url) in
    let d2 = std_base64_dec_char(ints_get(s1, base_in + 2, 0), url) in
    d0 < 0 || d1 < 0 || d2 < 0 ? std_base64_fail(s1, 3) :
    std_base64_canonical_pad1_ok(d2) == 0 ? std_base64_fail(s1, 4) :
    std_base64_ok(
      ints_set(
        ints_set(s1, base_out, d0 * 4 + d1 / 16),
        base_out + 1, (d1 % 16) * 16 + d2 / 4),
      quads * 3 + 2)
  );

/// [codec base] std base64 decode bytes. Params: (s, in_len, url, allow_unpadded). Returns: ints (fail-closed on invalid input).
fn std_base64_decode_bytes(s:ints, in_len:int, url:int, allow_unpadded:int) -> ints =
  ints_len(s) < 2048 ? std_base64_fail(s, 2) :
  in_len < 0 || in_len > 1024 ? std_base64_fail(s, 2) :
  in_len == 0 ? std_base64_ok(s, 0) :
  let rem4 = in_len % 4 in
  rem4 == 1 ? std_base64_fail(s, 4) :
  rem4 != 0 && allow_unpadded == 0 ? std_base64_fail(s, 4) :
  rem4 != 0 ? std_base64_decode_eff(s, in_len, url) :
  let c_last = ints_get(s, in_len - 1, 0) in
  let c_prev = ints_get(s, in_len - 2, 0) in
  let pad = c_last == 61 ? (c_prev == 61 ? 2 : 1) : 0 in
  std_base64_decode_eff(s, in_len - pad, url);

/// [codec base] std base64 run. Params: (s, mode, in_len, flags). Returns: ints (fail-closed on invalid input).
fn std_base64_run(s:ints, mode:int, in_len:int, flags:int) -> ints =
  ints_len(s) < 2048 ? std_base64_fail(s, 2) :
  flags != 0 && flags != 1 ? std_base64_fail(s, 1) :
  mode == 0 ? std_base64_encode_bytes(s, in_len, 0, 0) :
  mode == 1 ? std_base64_encode_bytes(s, in_len, 1, flags) :
  mode == 2 ? std_base64_decode_bytes(s, in_len, 0, 0) :
  mode == 3 ? std_base64_decode_bytes(s, in_len, 1, flags) :
  std_base64_fail(s, 1);
// === end std/base64.gs ===

// === begin std/base85.gs ===
// std/base85.gs — Ascii85 (Base85) encoding & decoding contract (S1-native pure GS)
// 'z' (122) zero-tuple shorthand, printable range 33..117, max input 4096 bytes.

/// [codec base] b85 char ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn b85_char_ok(c: int) -> int =
  ((c >= 33 && c <= 117) || c == 122) ? 1 : 0;

/// [codec base] b85 digit. Params: (c). Returns: int (negative/non-zero signals contract error).
fn b85_digit(c: int) -> int =
  (c >= 33 && c <= 117) ? (c - 33) : -1;

/// [codec base] b85 len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn b85_len_ok(n: int) -> int =
  (n >= 0 && n <= 4096) ? 1 : 0;
// === end std/base85.gs ===

// === begin std/bencode.gs ===
// Canonical GS Standard Library: std/bencode (ABI v1)
// Deterministic canonical Bencode contracts (int/bstr/list/dict, strict key-order & no leading/negative zero).
import "std/math.gs"

/// [codec base] std bencode is int tag. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_bencode_is_int_tag(c:int) -> int = (c == 105) ? 1 : 0;   // 'i'
/// [codec base] std bencode is list tag. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_bencode_is_list_tag(c:int) -> int = (c == 108) ? 1 : 0;  // 'l'
/// [codec base] std bencode is dict tag. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_bencode_is_dict_tag(c:int) -> int = (c == 100) ? 1 : 0;  // 'd'
/// [codec base] std bencode is end tag. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_bencode_is_end_tag(c:int) -> int = (c == 101) ? 1 : 0;   // 'e'
/// [codec base] std bencode depth ok. Params: (depth). Returns: int (negative/non-zero signals contract error).
fn std_bencode_depth_ok(depth:int) -> int = (depth >= 0 && depth <= 16) ? 1 : 0;
// === end std/bencode.gs ===

// === begin std/bencode_scan.gs ===
// std/bencode_scan.gs — Strict Canonical Bencode Integer & Nesting Guard Contract (Pure-GS)
// Rejects depth>32, negative zero ("i-0e"), leading zeros ("i01e"), and non-monotonic dict keys.

/// [codec base] bcs validate depth. Params: (depth). Returns: int (negative/non-zero signals contract error).
fn bcs_validate_depth(depth: int) -> int =
  depth < 0 || depth > gs_c_32() ? gs_hdr_err1() : gs_hdr_ok();

/// [codec base] bcs validate int repr. Params: (is_neg, first_digit, digit_count). Returns: int (negative/non-zero signals contract error).
fn bcs_validate_int_repr(is_neg: bool, first_digit: int, digit_count: int) -> int =
  digit_count < 1 ? gs_hdr_err2() :
  (is_neg && first_digit == 48 ? gs_hdr_err2() :
  (digit_count > 1 && first_digit == 48 ? gs_hdr_err2() : gs_hdr_ok()));

/// [codec base] bcs validate dict order. Params: (prev_lt_curr). Returns: int (negative/non-zero signals contract error).
fn bcs_validate_dict_order(prev_lt_curr: bool) -> int =
  prev_lt_curr ? gs_hdr_ok() : gs_hdr_err3();
// === end std/bencode_scan.gs ===

// === begin std/hex.gs ===
// Canonical GS Standard Library: std/hex (ABI v1)
// Constant-time lower/upper hex encode/decode contracts with strict rejection.

/// Length arithmetic only; this does not encode data or check buffer capacity.
/// Return 2*n ASCII hex characters for 1<=n<=4611686018427387903 input bytes; n<=0 returns 0. Larger n has no promised result.
fn std_hex_enc_len(n:int) -> int = n > 0 ? n * 2 : 0;
/// Length arithmetic only; this does not validate hex digits or actual decoding.
/// Return n/2 decoded bytes for even n>=0 ASCII hex characters (zero valid); return -1 for negative or odd n.
fn std_hex_dec_len(n:int) -> int = (n >= 0 && (n % 2) == 0) ? (n / 2) : -1;
/// Length predicate only: return 1 for an even nonnegative ASCII hex character count (zero included), else 0; not an error status.
fn std_hex_is_even(n:int) -> int = (n >= 0 && (n % 2) == 0) ? 1 : 0;

/// [codec base] std hex nibble val. Params: (c). Returns: int (negative/non-zero signals contract error).
fn std_hex_nibble_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
  ((c >= 65 && c <= 70) ? (c - 55) : -1));

/// [codec base] std hex encode nibble lo. Params: (v). Returns: int (negative/non-zero signals contract error).
fn std_hex_encode_nibble_lo(v:int) -> int =
  (v >= 0 && v < 10) ? (48 + v) : ((v >= 10 && v < 16) ? (87 + v) : -1);

/// [codec base] std hex encode nibble up. Params: (v). Returns: int (negative/non-zero signals contract error).
fn std_hex_encode_nibble_up(v:int) -> int =
  (v >= 0 && v < 10) ? (48 + v) : ((v >= 10 && v < 16) ? (55 + v) : -1);
// === end std/hex.gs ===

/// Restored Wave 7 (dfaee1897): base64url maximum input bytes.
fn std_b64_max_in_bytes() -> int = 1024;

/// Restored Wave 10 helper `b85_max_in` verbatim from 29d335895:std/base85.gs.
fn b85_max_in() -> int = 4096;
