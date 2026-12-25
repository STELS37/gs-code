// Canonical GS Standard Library: std/uri (ABI v1)
// RFC 3986 strict URI parser contracts (scheme/authority/host/port/path/query/fragment).
import std/math

fn std_uri_max_len() -> int = 2048;
fn std_uri_byte_safe(b:int) -> int = (b > 32 && b < 127 && b != 92) ? 1 : 0;
fn std_uri_err_ok() -> int = 0;
fn std_uri_err_ctrl() -> int = 1;
fn std_uri_err_backslash() -> int = 2;
fn std_uri_err_userinfo() -> int = 3;
fn std_uri_err_syntax() -> int = 4;
