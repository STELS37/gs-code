import std/idl_emitter
import std/kv

// Pillar 5 Zero-MD (700-task milestone!): IDL mask + KV key-head/ctrl guard.
fn solve(full_mask:int, head:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = idl_target_mask_ok(16) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (full_mask + head) : -1;
