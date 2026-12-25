// Canonical GS Standard Library: std/semver (ABI v1)
// Strict SemVer 2.0.0 parse, compare & prerelease precedence contracts (zero-alloc).
import std/math

fn std_semver_cmp_core(maj1:int, min1:int, pat1:int, maj2:int, min2:int, pat2:int) -> int =
  maj1 != maj2 ? (maj1 < maj2 ? -1 : 1) :
  (min1 != min2 ? (min1 < min2 ? -1 : 1) :
  (pat1 != pat2 ? (pat1 < pat2 ? -1 : 1) : 0));

fn std_semver_is_ident_char(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 45) ? 1 : 0;

fn std_semver_err_ok() -> int = 0;
fn std_semver_err_format() -> int = 1;
fn std_semver_err_leading_zero() -> int = 2;
fn std_semver_err_overflow() -> int = 3;
