// Canonical GS Standard Library: std/validate (ABI v1)
// Zero-libc pure scalar validation primitives for SHA-256 hex, hex32 prefix,
// strict u64 decimal digits, positive integer rules, and enum equality checks.
// Compatible with zero-libc native ELF64 compilation.
import std/math

fn std_val_is_dec_digit(ch:int) -> int =
  ch >= 48 && ch <= 57 ? 1 : 0;

fn std_val_is_hex_lower(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102) ? 1 : 0;

fn std_val_is_hex_any(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102) || (ch >= 65 && ch <= 70) ? 1 : 0;

fn std_val_is_sha256_len(len:int) -> int =
  len == 64 ? 1 : 0;

fn std_val_is_hex32_prefix_len(len:int) -> int =
  len >= 32 ? 1 : 0;

fn std_val_is_u64_len_ok(len:int) -> int =
  len > 0 && len <= 20 ? 1 : 0;

fn std_val_u64_step_ok(acc:int, digit:int, max_div10:int, max_mod10:int) -> int =
  digit < 0 || digit > 9 ? 0 :
  (acc < 0 ? 0 : (acc < max_div10 ? 1 : (acc == max_div10 && digit <= max_mod10 ? 1 : 0)));

fn std_val_is_pos_int_head(ch:int, len:int) -> int =
  len > 0 && ch >= 49 && ch <= 57 ? 1 : 0;

fn std_val_is_slug_char(ch:int) -> int =
  (ch >= 97 && ch <= 122) || (ch >= 48 && ch <= 57) || ch == 45 ? 1 : 0;

fn std_val_eq_enum3(v:int, a:int, b:int, c:int) -> int =
  v == a || v == b || v == c ? 1 : 0;
