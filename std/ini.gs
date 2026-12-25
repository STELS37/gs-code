// Canonical GS Standard Library: std/ini (ABI v1)
// Strict INI / systemd unit-file section + key=value parser contracts.
import std/math
import std/char-class

fn std_ini_is_comment(b:int) -> int = (b == 35 || b == 59) ? 1 : 0;
fn std_ini_err_ok() -> int = 0;
fn std_ini_err_format() -> int = 1;
fn std_ini_err_ctrl() -> int = 2;
fn std_ini_err_unclosed_section() -> int = 3;
fn std_ini_is_key_char(b:int) -> int =
  std_cc_is_key_char(b);
fn std_ini_is_ctrl(b:int) -> int =
  std_cc_is_ctrl(b);
