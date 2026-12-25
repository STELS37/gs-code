// Canonical GS Standard Library: std/hex (ABI v1)
// Constant-time lower/upper hex encode/decode contracts with strict rejection.
import std/math

fn std_hex_enc_len(n:int) -> int = n > 0 ? n * 2 : 0;
fn std_hex_dec_len(n:int) -> int = (n >= 0 && (n % 2) == 0) ? (n / 2) : -1;
fn std_hex_is_even(n:int) -> int = (n >= 0 && (n % 2) == 0) ? 1 : 0;

fn std_hex_nibble_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
  ((c >= 65 && c <= 70) ? (c - 55) : -1));

fn std_hex_encode_nibble_lo(v:int) -> int =
  (v >= 0 && v < 10) ? (48 + v) : ((v >= 10 && v < 16) ? (87 + v) : -1);

fn std_hex_encode_nibble_up(v:int) -> int =
  (v >= 0 && v < 10) ? (48 + v) : ((v >= 10 && v < 16) ? (55 + v) : -1);
