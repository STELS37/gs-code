import std/bindgen_unix_sock
import std/crc32c

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + CRC-32C Castagnoli KAT.
fn solve(path_len:int, crc:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && std_crc32c_kat_123456789() == 3808858755 in
  let neg = busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + std_crc32c_step_bit(crc) + 1) : -1;
