// Canonical GS Standard Library: std/unicode (ABI v1)
// Scalar contract facade matching src/selfhost/unicode.gs (no duplicated engine).
import std/utf8

fn std_unicode_max_scalar() -> int = 1114111;
fn std_unicode_is_ascii(c:int) -> int =
  (c >= 0 && c <= 127) ? 1 : 0;

fn std_unicode_is_bmp(c:int) -> int =
  (std_utf8_valid_scalar(c) != 0 && c <= 65535) ? 1 : 0;
