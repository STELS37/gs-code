// std/smtp_line_parse.gs — RFC 5321 SMTP Reply Code & Line Bounds Contract (Pure-GS)
// Validates cmd<=512B, reply<=512B, reply code in [200..599], and CRLF injection guard.

import std/hdr_status
fn smtp_max_line() -> int = 512;

fn smtp_validate_line(line_len: int, has_embedded_crlf: bool) -> int =
  has_embedded_crlf ? gs_hdr_err3() :
  (line_len < 2 || line_len > smtp_max_line() ? gs_hdr_err1() : gs_hdr_ok());

fn smtp_validate_reply(code: int, sep_ch: int, line_len: int) -> int =
  line_len < 5 || line_len > smtp_max_line() ? gs_hdr_err1() :
  (code < 200 || code > 599 ? gs_hdr_err2() :
  (sep_ch != 32 && sep_ch != 45 ? gs_hdr_err2() : gs_hdr_ok()));
