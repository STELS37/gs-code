// Canonical GS Standard Library: std/base32 (ABI v1)
// RFC 4648 Base32 encode/decode contracts with strict padding & alphabet validation.
import std/binary

fn std_base32_enc_len(n:int) -> int = n > 0 ? (((n + 4) / 5) * 8) : 0;
fn std_base32_dec_max_len(n:int) -> int = n > 0 ? ((n / 8) * 5) : 0;
fn std_base32_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 50 && c <= 55) ? (c - 24) : -1);
fn std_base32_pad_count_valid(p:int) -> int =
  (p == 0 || p == 1 || p == 3 || p == 4 || p == 6) ? 1 : 0;
