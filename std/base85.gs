import std/math
// std/base85.gs — Ascii85 (Base85) encoding & decoding contract
// Pure GS module contract: zero heap, 'z' zero-tuple shorthand, rejects out-of-range chars & u32 overflow.
// Constants: B85_OK=0, B85_ERR_CHAR=-1, B85_ERR_OVERFLOW=-2, B85_ERR_TAIL=-3, B85_ERR_BOUNDS=-4, B85_MAX_IN=4096

fn b85_char_ok(c:int) -> int =
  ((c >= 33 && c <= 117) || c == 122) ? 1 : 0;

fn b85_digit(c:int) -> int =
  (c >= 33 && c <= 117) ? (c - 33) : -1;

fn b85_len_ok(n:int) -> int =
  (n >= 0 && n <= 4096) ? 1 : 0;
