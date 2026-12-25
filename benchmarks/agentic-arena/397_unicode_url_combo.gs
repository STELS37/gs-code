import std/unicode
import std/url

// Parser: Unicode ASCII/BMP scalar bound + URL max port & CRLF rejection.
fn solve(ch:int, max_p:int) -> int =
  let pos = std_unicode_is_ascii(ch) == 1 && std_unicode_is_bmp(ch) == 1 && std_url_max_port() == max_p in
  let neg = std_unicode_is_ascii(200) == 0 && std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (ch + max_p) : -1;
