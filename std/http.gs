// Canonical GS Standard Library: std/http (ABI v1)
// Scalar contract facade matching src/stdlib/http.gs (no duplicated engine).
import std/hdr_status
import std/utf8

fn std_http_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn std_http_ows(c:int) -> int =
  (c == 32 || c == 9) ? 1 : 0;

fn std_http_value_char(c:int) -> int =
  (c == 9 || (c >= 32 && c <= 255 && c != 127)) ? 1 : 0;

fn std_http_descriptor_capacity(words:int) -> int =
  words < gs_c_32() ? 0 : (words - gs_c_32());
