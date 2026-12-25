import std/imap_tag_parse

// RFC 9051 IMAP4rev2 tag & literal positive + fail-closed bad-char guard.
fn solve(tag_len:int, lit_len:int) -> int =
  let pt = imap_validate_tag(tag_len, false) in
  let pl = imap_validate_literal(lit_len) in
  let neg = imap_validate_tag(tag_len, true) in
  (pt == 0 && pl == 0 && neg == -2) ? (lit_len + tag_len) : -1;
