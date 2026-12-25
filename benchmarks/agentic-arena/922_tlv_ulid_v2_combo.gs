import std/tlv_ber
import std/ulid

// Arena v2 expansion (922_tlv_ulid_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ber_tag_class(a) + ber_tag_constructed(a) + ber_len_bytes_ok(2) + ulid_len_ok(b) + ulid_first_char_ok(50) + a + b;
