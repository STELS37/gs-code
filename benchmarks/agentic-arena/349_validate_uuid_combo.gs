import std/validate
import std/uuid

// Validation: decimal/u64 head validator + RFC 4122/9562 UUID version/variant.
fn solve(len:int, ver:int) -> int =
  let pos = std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 && std_uuid_version_valid(ver) == 1 && std_uuid_variant_rfc4122(128) == 1 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (len + 53 + std_uuid_str_len() + ver) : -1;
