import std/toml_lite
// std/toml_key_scan.gs — TOML v1.0 Bare-Key Character & Nesting Depth Contract (Pure-GS)
// Validates bare key [A-Za-z0-9_-], non-empty key<=128B, dotted nesting depth<=16.

fn tomlk_max_key_len() -> int = 128;
fn tomlk_max_depth() -> int = 16;
fn tomlk_ok() -> int = 0;
fn tomlk_err_len() -> int = -1;
fn tomlk_err_char() -> int = -2;
fn tomlk_err_depth() -> int = -3;

fn tomlk_is_bare_char(ch: int) -> bool =
  (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) ||
  (ch >= 48 && ch <= 57) || ch == 95 || ch == 45;

fn tomlk_validate_key(key_len: int, depth: int, all_bare_ok: bool) -> int =
  depth < 1 || depth > tomlk_max_depth() ? tomlk_err_depth() :
  (key_len < 1 || key_len > tomlk_max_key_len() ? tomlk_err_len() :
  (!all_bare_ok ? tomlk_err_char() : tomlk_ok()));
