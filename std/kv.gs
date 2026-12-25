// Canonical GS Standard Library: std/kv (ABI v1)
// Strict KEY=VAL / dotenv line parser contracts (rejects ctrl, NUL, unclosed quotes, dup keys).
import std/math
import std/char-class

fn std_kv_is_key_head(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn std_kv_is_key_char(b:int) -> int =
  (std_kv_is_key_head(b) == 1 || (b >= 48 && b <= 57)) ? 1 : 0;
fn std_kv_err_ok() -> int = 0;
fn std_kv_err_format() -> int = 1;
fn std_kv_err_ctrl() -> int = 2;
fn std_kv_err_unclosed_quote() -> int = 3;
fn std_kv_err_dup_key() -> int = 4;
fn std_kv_is_ctrl(b:int) -> int =
  std_cc_is_ctrl(b);
