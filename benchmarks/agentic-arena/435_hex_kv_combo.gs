import std/hex
import std/kv

// Codec/Parser: hex even-length encoding guard + KV key-head/ctrl rejection.
fn solve(hbytes:int, head:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_hex_dec_len(3) == -1 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + head) : -1;
