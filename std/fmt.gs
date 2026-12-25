// Canonical GS Standard Library: std/fmt (ABI v1)
// Deterministic integer/hex/base/padding/escaping/format primitives
// compatible with zero-libc native ELF64 compilation.
import std/math

fn std_fmt_hex_nibble(n:int) -> int =
  n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (87 + n) : (0 - 1));

fn std_fmt_hex_nibble_upper(n:int) -> int =
  n >= 0 && n < 10 ? (48 + n) : (n >= 10 && n < 16 ? (55 + n) : (0 - 1));

fn std_fmt_dec_digit_at(val:int, pow10:int) -> int =
  pow10 > 0 ? (48 + ((std_abs(val) / pow10) % 10)) : (0 - 1);

fn std_fmt_pad_width(content_len:int, target_width:int) -> int =
  target_width > content_len ? (target_width - std_max(0, content_len)) : 0;

fn std_fmt_needs_json_escape(ch:int) -> int =
  ch == 34 || ch == 92 || (ch >= 0 && ch < 32) ? 1 : 0;

fn std_fmt_escape_len(ch:int) -> int =
  ch == 34 || ch == 92 || ch == 8 || ch == 9 || ch == 10 || ch == 12 || ch == 13 ? 2 :
  ((ch >= 0 && ch < 32) ? 6 : 1);

fn std_fmt_csv_needs_quote(ch:int) -> int =
  ch == 44 || ch == 34 || ch == 10 || ch == 13 ? 1 : 0;

fn std_fmt_base64_padded_len(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (((raw_len + 2) / 3) * 4);

fn std_fmt_hex_byte_len(raw_len:int) -> int =
  raw_len <= 0 ? 0 : (raw_len * 2);

fn std_fmt_base_valid(base:int) -> int =
  base >= 2 && base <= 36 ? 1 : 0;
