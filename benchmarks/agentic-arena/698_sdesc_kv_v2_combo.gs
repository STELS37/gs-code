import std/service_descriptor
import std/kv

// Pillar 5 Zero-MD: GSD4 service descriptor + KV key-head/ctrl rejection.
fn solve(max_bytes:int, head:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (max_bytes + head) : -1;
