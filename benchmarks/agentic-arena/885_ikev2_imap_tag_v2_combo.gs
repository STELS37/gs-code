import std/ikev2_hdr
import std/imap_tag_parse

// Arena v2 expansion (885_ikev2_imap_tag_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ikev2_hdr_len() + ikev2_validate(32, a, 28, b) + (imap_valid_tag_char(65) ? 1 : 0) + imap_validate_tag(12, false) + imap_validate_literal(b) + b;
