import std/math

// RFC 3501 IMAP command tag byte budget: 'A' (1) + digits(seq) + CRLF (2) + body bytes.
fn seq_digits(n:int) -> int =
  n < 10 ? 1 : (n < 100 ? 2 : (n < 1000 ? 3 : (n < 10000 ? 4 : 5)));

fn solve(seq:int, body_bytes:int) -> int =
  1 + seq_digits(std_max(0, seq)) + 2 + std_max(0, body_bytes);
