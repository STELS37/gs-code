import std/frame-abi
import std/bindgen_unix_sock

// Pillar 5 ABI v2: Frame ABI v1 header + Unix socket O_NOFOLLOW safety.
fn solve(hdr_words:int, path_len:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 in
  let neg = fabi_err_bad_version() == 2 && busock_flags_safe(0) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + path_len + busock_max_path_len()) : -1;
