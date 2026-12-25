// Canonical GS Standard Library: std/http (ABI v1)
// Scalar contract facade matching src/stdlib/http.gs (no duplicated engine).
import std/utf8

fn std_http_header_words() -> int = 32;
fn std_http_status_incomplete() -> int = 0;
fn std_http_status_complete() -> int = 1;
fn std_http_status_syntax() -> int = 2;

fn std_http_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn std_http_ows(c:int) -> int =
  (c == 32 || c == 9) ? 1 : 0;

fn std_http_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 255 && c != 127)) ? 1 : 0;

fn std_http_descriptor_capacity(words:int) -> int =
  words < std_http_header_words() ? 0 : (words - std_http_header_words());
