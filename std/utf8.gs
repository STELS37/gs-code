// Canonical GS Standard Library: std/utf8 (ABI v1)
// Scalar contract facade matching src/selfhost/utf8.gs (no duplicated engine).
import std/math

fn std_utf8_header_words() -> int = 6;
fn std_utf8_status_ok() -> int = 1;
fn std_utf8_status_malformed() -> int = 2;
fn std_utf8_status_oom() -> int = 3;

fn std_utf8_valid_scalar(c:int) -> int =
  (c >= 0 && c <= 1114111 && (c < 55296 || c > 57343)) ? 1 : 0;

fn std_utf8_workspace_words(output_items:int) -> int =
  std_utf8_header_words() + std_max(0, output_items);
