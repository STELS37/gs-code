// Canonical GS Standard Library: std/uuid (ABI v1)
// RFC 4122/9562 strict UUID parse, version/variant validation & canonical lowercase format.
import std/hex
import std/char-class

fn std_uuid_str_len() -> int = 36;
fn std_uuid_is_dash_pos(i:int) -> int = (i == 8 || i == 13 || i == 18 || i == 23) ? 1 : 0;
fn std_uuid_version_valid(v:int) -> int = (v >= 1 && v <= 8) ? 1 : 0;
fn std_uuid_err_ok() -> int = 0;
fn std_uuid_err_format() -> int = 1;
fn std_uuid_err_hex() -> int = 2;
fn std_uuid_variant_rfc4122(b8:int) -> int =
  std_cc_is_cont_byte(b8);
