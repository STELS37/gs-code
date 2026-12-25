import std/base64
import std/uuid

// Cross-module: Base64 RFC 4648 length + UUID RFC 4122/9562 version/variant guard.
fn solve(n64:int, ver:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_uuid_version_valid(ver) == 1 && std_uuid_variant_rfc4122(128) == 1 in
  let neg = std_base64_dec_max_len(0) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + std_uuid_str_len() + ver) : -1;
