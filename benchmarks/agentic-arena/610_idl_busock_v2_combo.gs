import std/idl_emitter
import std/bindgen_unix_sock

// Pillar 5 Zero-MD: IDL target mask allowlist + Unix socket O_NOFOLLOW safety.
fn solve(full_mask:int, path_len:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && busock_flags_safe(0) == 0 in
  (pos && neg) ? (full_mask + path_len + busock_max_path_len()) : -1;
