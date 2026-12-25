// std/base85.gs — Ascii85 (Base85) encoding & decoding contract (S1-native pure GS)
// 'z' (122) zero-tuple shorthand, printable range 33..117, max input 4096 bytes.

fn b85_max_in() -> int = 4096;

fn b85_char_ok(c: int) -> int =
  ((c >= 33 && c <= 117) || c == 122) ? 1 : 0;

fn b85_digit(c: int) -> int =
  (c >= 33 && c <= 117) ? (c - 33) : -1;

fn b85_len_ok(n: int) -> int =
  (n >= 0 && n <= b85_max_in()) ? 1 : 0;
