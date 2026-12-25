// Canonical GS Standard Library: std/toml_lite (ABI v1)
// Strict TOML subset parser contracts: tables [a.b], key = value, strings/ints/bools.
import std/math
import std/char-class

fn std_toml_err_ok() -> int = 0;
fn std_toml_err_format() -> int = 1;
fn std_toml_err_ctrl() -> int = 2;
fn std_toml_err_dup_key() -> int = 3;
fn std_toml_err_unclosed() -> int = 4;
