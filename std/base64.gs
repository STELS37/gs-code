// Canonical GS Standard Library: std/base64 (ABI v1)
// RFC 4648 standard & URL-safe Base64 encoding/decoding primitives with strict
// padding and non-canonical trailing-bit rejection.
import std/binary

fn std_base64_enc_len(n:int, pad:int) -> int =
  let safe = std_max(0, n) in
  pad != 0 ? (((safe + 2) / 3) * 4) : ((safe * 4 + 2) / 3);

fn std_base64_dec_max_len(enc_len:int) -> int =
  enc_len <= 0 ? 0 : ((enc_len * 3) / 4);

fn std_base64_sextet_std(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 97 && c <= 122) ? (c - 71) :
  ((c >= 48 && c <= 57) ? (c + 4) :
  (c == 43 ? 62 : (c == 47 ? 63 : -1))));

fn std_base64_sextet_url(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 97 && c <= 122) ? (c - 71) :
  ((c >= 48 && c <= 57) ? (c + 4) :
  (c == 45 ? 62 : (c == 95 ? 63 : -1))));

fn std_base64_canonical_pad2_ok(s1:int) -> int =
  (s1 >= 0 && (s1 % 16) == 0) ? 1 : 0;

fn std_base64_canonical_pad1_ok(s2:int) -> int =
  (s2 >= 0 && (s2 % 4) == 0) ? 1 : 0;
