// Canonical GS Standard Library: std/ini (ABI v1)
// Strict INI / systemd unit-file section + key=value parser contracts.
import std/math

fn std_ini_is_comment(b:int) -> int = (b == 35 || b == 59) ? 1 : 0;
fn std_ini_is_ctrl(b:int) -> int = (b < 32 && b != 9) || b == 127 ? 1 : 0;
fn std_ini_is_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45) ? 1 : 0;
fn std_ini_err_ok() -> int = 0;
fn std_ini_err_format() -> int = 1;
fn std_ini_err_ctrl() -> int = 2;
fn std_ini_err_unclosed_section() -> int = 3;
