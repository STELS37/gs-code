import std/uuid

// Zero-MD Pillar 5: RFC 4122/9562 UUID version/variant enum + invalid reject witness.
fn solve(ver:int, b8:int) -> int =
  let pos = std_uuid_version_valid(ver) == 1 && std_uuid_variant_rfc4122(b8) == 1 && std_uuid_is_dash_pos(8) == 1 in
  let neg = std_uuid_version_valid(9) == 0 && std_uuid_variant_rfc4122(64) == 0 in
  (pos && neg) ? (std_uuid_str_len() + ver) : -1;
