import std/smtp_line_parse

// RFC 5321 SMTP reply positive + fail-closed embedded-CRLF guard.
fn solve(code:int, line_len:int) -> int =
  let pos = smtp_validate_reply(code, 32, line_len) in
  let neg = smtp_validate_line(line_len, true) in
  (pos == 0 && neg == -3) ? (code + line_len) : -1;
