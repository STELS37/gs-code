import std/base32
import std/netstring

// Codec: RFC 4648 base32 encoding length + djb Netstrings payload bound.
fn solve(n32:int, n:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_netstring_len_ok(n) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_netstring_len_ok(std_netstring_max_payload() + 1) == 0 in
  (pos && neg) ? (std_base32_enc_len(n32) + std_netstring_max_payload() + n) : -1;
