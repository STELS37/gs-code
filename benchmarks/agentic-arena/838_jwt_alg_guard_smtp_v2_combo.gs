import std/jwt_compact
import std/smtp_line_parse

// Arena v2 expansion (838_jwt_alg_guard_smtp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = jwt_max_token_len() == a && smtp_max_line() == b && smtp_validate_line(b, false) == 0 in
  let neg = smtp_validate_line(b, true) == -3 && smtp_validate_line(b + 1, false) == -1 in
  (pos && neg) ? (a + b + 6) : -1;
