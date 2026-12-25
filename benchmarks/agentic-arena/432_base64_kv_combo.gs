import std/base64
import std/kv

// Codec/Parser: RFC 4648 base64 encoding length + KV key-head/ctrl rejection.
fn solve(n64:int, head:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_base64_dec_max_len(0) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + head) : -1;
