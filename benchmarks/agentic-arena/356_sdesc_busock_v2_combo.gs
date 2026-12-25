import std/service_descriptor
import std/bindgen_unix_sock

// Pillar 5 Zero-MD: GSD4 service descriptor + Unix socket O_NOFOLLOW safety.
fn solve(max_bytes:int, path_len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 in
  let neg = busock_path_len_ok(200) == 0 && busock_flags_safe(0) == 0 in
  (pos && neg) ? (max_bytes + path_len + busock_max_path_len()) : -1;
