import std/bindgen_unix_sock
import std/chacha20

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + ChaCha20 param guard.
fn solve(path_len:int, klen:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = busock_flags_safe(0) == 0 && std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + klen + std_chacha20_rounds()) : -1;
