import std/tar
import std/kv

// Archive/Parser: USTAR tar safe typeflag allowlist + KV key-head/ctrl guard.
fn solve(tflag:int, head:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (tflag + 512 + head) : -1;
