// Canonical GS Standard Library: std/url (ABI v1)
// Zero-libc RFC 3986 URL parsing, character classification, default port,
// and strict CRLF/control/userinfo safety primitives.
import std/math

fn std_url_max_len() -> int = 2048;
fn std_url_max_port() -> int = 65535;

fn std_url_is_ctrl_or_crlf(c:int) -> int =
  (c < 32 || c == 127) ? 1 : 0;

fn std_url_is_alpha(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;

fn std_url_is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn std_url_is_scheme_head(c:int) -> int =
  std_url_is_alpha(c);

fn std_url_is_scheme_char(c:int) -> int =
  (std_url_is_alpha(c) == 1 || std_url_is_digit(c) == 1 || c == 43 || c == 45 || c == 46) ? 1 : 0;

fn std_url_is_unreserved(c:int) -> int =
  (std_url_is_alpha(c) == 1 || std_url_is_digit(c) == 1 || c == 45 || c == 46 || c == 95 || c == 126) ? 1 : 0;

fn std_url_is_sub_delim(c:int) -> int =
  (c == 33 || c == 36 || c == 38 || c == 39 || c == 40 || c == 41 || c == 42 || c == 43 || c == 44 || c == 59 || c == 61) ? 1 : 0;

fn std_url_is_reg_name_char(c:int) -> int =
  (std_url_is_unreserved(c) == 1 || std_url_is_sub_delim(c) == 1 || c == 37) ? 1 : 0;

fn std_url_is_port_valid(port:int) -> int =
  (port >= 1 && port <= std_url_max_port()) ? 1 : 0;

fn std_url_default_port(is_https:int, is_ws:int, is_wss:int) -> int =
  (is_https == 1 || is_wss == 1) ? 443 : (is_ws == 1 ? 80 : 80);

fn std_url_userinfo_rejected(has_at:int, allow_userinfo:int) -> int =
  (has_at == 1 && allow_userinfo == 0) ? 1 : 0;
