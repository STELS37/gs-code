import std/base32
import std/uuid

// Cross-module: Base32 encoding length + RFC 4122/9562 UUID version/variant guard.
fn solve(n32:int, ver:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_uuid_version_valid(ver) == 1 && std_uuid_variant_rfc4122(128) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (std_base32_enc_len(n32) + std_uuid_str_len() + ver) : -1;
