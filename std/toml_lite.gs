// Canonical GS Standard Library: std/toml_lite (ABI v1)
// Strict TOML subset parser contracts: tables [a.b], key = value, strings/ints/bools.
import std/math

fn std_toml_is_bare_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn std_toml_is_ctrl(b:int) -> int = (b < 32 && b != 9) || b == 127 ? 1 : 0;
fn std_toml_err_ok() -> int = 0;
fn std_toml_err_format() -> int = 1;
fn std_toml_err_ctrl() -> int = 2;
fn std_toml_err_dup_key() -> int = 3;
fn std_toml_err_unclosed() -> int = 4;
