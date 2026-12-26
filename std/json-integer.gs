// Canonical GS Standard Library: std/json-integer (ABI v1)
// Scalar contract facade matching src/selfhost/json-integer.gs (no duplicated engine).
import std/json

fn std_jint_fits_i64(digits:int) -> int =
  (digits > 0 && digits <= 19) ? 1 : 0;
