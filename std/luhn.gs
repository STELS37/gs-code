import std/math
// std/luhn.gs — ISO/IEC 7812 Luhn mod-10 check digit validator & generator
// Pure GS module contract: zero heap, strict ASCII digits only, length 2..64.
// Constants: LUHN_MIN_LEN=2, LUHN_MAX_LEN=64, LUHN_OK=0, LUHN_ERR_LEN=-1, LUHN_ERR_CHAR=-2, LUHN_ERR_SUM=-3

fn luhn_is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn luhn_len_ok(n:int) -> int =
  (n >= 2 && n <= 64) ? 1 : 0;
