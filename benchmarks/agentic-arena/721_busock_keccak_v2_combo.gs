import std/bindgen_unix_sock
import std/keccak

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + Keccak-f[1600] state.
fn solve(path_len:int, words:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = busock_flags_safe(0) == 0 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (path_len + busock_max_path_len() + words + std_keccak_rounds()) : -1;
