// std/smtp_line_parse.gs — RFC 5321 SMTP Reply Code & Line Bounds Contract (Pure-GS)
// Validates cmd<=512B, reply<=512B, reply code in [200..599], and CRLF injection guard.

fn smtp_max_line() -> int = 512;
fn smtp_ok() -> int = 0;
fn smtp_err_len() -> int = -1;
fn smtp_err_code() -> int = -2;
fn smtp_err_crlf() -> int = -3;

fn smtp_validate_line(line_len: int, has_embedded_crlf: bool) -> int =
  has_embedded_crlf ? smtp_err_crlf() :
  (line_len < 2 || line_len > smtp_max_line() ? smtp_err_len() : smtp_ok());

fn smtp_validate_reply(code: int, sep_ch: int, line_len: int) -> int =
  line_len < 5 || line_len > smtp_max_line() ? smtp_err_len() :
  (code < 200 || code > 599 ? smtp_err_code() :
  (sep_ch != 32 && sep_ch != 45 ? smtp_err_code() : smtp_ok()));
