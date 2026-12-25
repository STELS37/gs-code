import std/bindgen_unix_sock
import std/crc64

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + CRC-64 width/len guard.
fn solve(path_len:int, msg_len:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = busock_flags_safe(0) == 0 && std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + 64 + msg_len) : -1;
