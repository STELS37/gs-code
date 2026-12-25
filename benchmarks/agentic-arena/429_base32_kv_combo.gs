import std/base32
import std/kv

// Codec/Parser: RFC 4648 base32 encoding length + KV key-head/ctrl rejection.
fn solve(n32:int, head:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (std_base32_enc_len(n32) + head) : -1;
