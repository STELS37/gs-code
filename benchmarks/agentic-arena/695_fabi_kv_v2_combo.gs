import std/frame-abi
import std/kv

// Pillar 5 ABI v2: Frame ABI v1 header + KV key-head/ctrl rejection.
fn solve(hdr_words:int, head:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = fabi_err_bad_magic() == 1 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + head) : -1;
