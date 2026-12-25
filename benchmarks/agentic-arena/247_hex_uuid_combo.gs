import std/hex
import std/uuid

// Cross-module: Hex nibble bounds + RFC 4122/9562 UUID string length invariant.
fn solve(hlen:int, ver:int) -> int =
  let pos = std_hex_is_even(hlen) == 1 && std_uuid_version_valid(ver) == 1 && std_uuid_variant_rfc4122(128) == 1 in
  let neg = std_hex_nibble_val(122) == -1 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (std_hex_enc_len(hlen) + std_uuid_str_len() + ver) : -1;
