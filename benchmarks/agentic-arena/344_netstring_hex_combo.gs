import std/netstring
import std/hex

// Codec: djb Netstrings payload bound + hex even-length encoding budget.
fn solve(n:int, hbytes:int) -> int =
  let pos = std_netstring_len_ok(n) == 1 && std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 in
  let neg = std_netstring_len_ok(std_netstring_max_payload() + 1) == 0 && std_hex_dec_len(3) == -1 in
  (pos && neg) ? (std_netstring_max_payload() + n + std_hex_enc_len(hbytes)) : -1;
