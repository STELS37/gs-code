// std/luhn.gs — ISO/IEC 7812 Luhn mod-10 check digit contract (S1-native pure GS)
// Strict ASCII digits ('0'..'9'), length 2..64.

import std/char-class
fn luhn_min_len() -> int = 2;
fn luhn_max_len() -> int = 64;

fn luhn_is_digit(c: int) -> int = std_cc_is_digit(c);

fn luhn_len_ok(n: int) -> int =
  (n >= luhn_min_len() && n <= luhn_max_len()) ? 1 : 0;
