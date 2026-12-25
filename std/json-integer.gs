// Canonical GS Standard Library: std/json-integer (ABI v1)
// Scalar contract facade matching src/selfhost/json-integer.gs (no duplicated engine).
import std/json

fn std_jint_max_digits() -> int = 19;
fn std_jint_status_ok() -> int = 1;
fn std_jint_status_overflow() -> int = 2;

fn std_jint_fits_i64(digits:int) -> int =
  (digits > 0 && digits <= std_jint_max_digits()) ? 1 : 0;
