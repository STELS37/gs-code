import std/frame-abi
import std/uuid

// Pillar 5 ABI v2: Frame ABI v1 header + RFC 4122/9562 UUID version/variant.
fn solve(hdr_words:int, ver:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_uuid_version_valid(ver) == 1 in
  let neg = fabi_err_bad_version() == 2 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_uuid_str_len() + ver) : -1;
