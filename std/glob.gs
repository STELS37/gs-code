// Canonical GS Standard Library: std/glob (ABI v1)
// Linear-time O(n*m) POSIX glob matcher supporting *, ?, [a-z], [!a-z] (ReDoS-immune).
import std/math

fn std_glob_is_meta(b:int) -> int =
  (b == 42 || b == 63 || b == 91) ? 1 : 0;
fn std_glob_in_range(c:int, lo:int, hi:int) -> int =
  (c >= lo && c <= hi) ? 1 : 0;
fn std_glob_err_ok() -> int = 0;
fn std_glob_err_unclosed_class() -> int = 1;
fn std_glob_err_max_len() -> int = 2;
fn std_glob_max_pattern_len() -> int = 4096;
