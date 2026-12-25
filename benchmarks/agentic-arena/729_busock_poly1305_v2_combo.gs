import std/bindgen_unix_sock
import std/poly1305

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + Poly1305 tag guard.
fn solve(path_len:int, klen:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = busock_flags_safe(0) == 0 && std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + klen + 16) : -1;
