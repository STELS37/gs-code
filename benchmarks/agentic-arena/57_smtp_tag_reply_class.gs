import std/math

// RFC 5321 SMTP reply class (2xx..5xx -> code/100) + slot offset; invalid code -> -1.
fn solve(reply_code:int, slot:int) -> int =
  (reply_code >= 200 && reply_code <= 599) ? (reply_code / 100 + std_max(0, slot)) : (0 - 1);
