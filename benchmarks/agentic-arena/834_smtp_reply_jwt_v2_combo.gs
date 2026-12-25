import std/smtp_line_parse
import std/jwt_compact

// Arena v2 expansion (834_smtp_reply_jwt_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = smtp_validate_reply(a, 32, 32) == 0 && jwt_validate_layout(b, 16, 32, 64, jwt_alg_eddsa()) == 0 in
  let neg = smtp_validate_reply(199, 32, 32) == -2 && jwt_validate_layout(2, 16, 32, 64, jwt_alg_none()) == -4 in
  (pos && neg) ? (a + b + 6) : -1;
