import std/netstring
import std/base64

// Codec: djb Netstrings payload bound + RFC 4648 base64 encoding length.
fn solve(n:int, bbytes:int) -> int =
  let pos = std_netstring_len_ok(n) == 1 && std_base64_sextet_std(65) == 0 in
  let neg = std_netstring_len_ok(std_netstring_max_payload() + 1) == 0 && std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (std_netstring_max_payload() + n + std_base64_enc_len(bbytes, 1)) : -1;
