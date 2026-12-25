import std/hex
import std/ip

// Codec/Network: hex even-length encoding guard + IPv4 CIDR prefix check.
fn solve(hbytes:int, prefix:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = std_hex_dec_len(3) == -1 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + prefix + 1) : -1;
