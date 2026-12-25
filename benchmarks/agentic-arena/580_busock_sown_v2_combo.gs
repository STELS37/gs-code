import std/bindgen_unix_sock
import std/storage-ownership

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + storage ownership release.
fn solve(path_len:int, refc:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_owner_can_release(refc) == 1 in
  let neg = busock_flags_safe(0) == 0 && std_owner_can_release(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + refc) : -1;
