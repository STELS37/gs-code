import std/bindgen_unix_sock

// Zero-MD Pillar 5: Unix socket O_NOFOLLOW safety bit + sun_path length invariant.
fn solve(path_len:int, open_flags:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(open_flags) == 1 in
  let neg = busock_path_len_ok(200) == 0 && busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len()) : -1;
