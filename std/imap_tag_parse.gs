// std/imap_tag_parse.gs — RFC 9051 IMAP4rev2 Command Tag & Literal Size Contract (Pure-GS)
// Validates non-empty tag<=64B, no spaces/controls/wildcards, literal<=64MiB, no CRLF injection.

fn imap_max_tag_len() -> int = 64;
fn imap_max_literal() -> int = 67108864; // 64 MiB
fn imap_ok() -> int = 0;
fn imap_err_tag_len() -> int = -1;
fn imap_err_tag_char() -> int = -2;
fn imap_err_lit() -> int = -3;

fn imap_valid_tag_char(ch: int) -> bool =
  ch > 32 && ch < 127 && ch != 40 && ch != 41 && ch != 123 && ch != 37 && ch != 42 && ch != 34 && ch != 92 && ch != 43;

fn imap_validate_tag(tag_len: int, bad_char_seen: bool) -> int =
  tag_len < 1 || tag_len > imap_max_tag_len() ? imap_err_tag_len() :
  (bad_char_seen ? imap_err_tag_char() : imap_ok());

fn imap_validate_literal(lit_len: int) -> int =
  lit_len < 0 || lit_len > imap_max_literal() ? imap_err_lit() : imap_ok();
