import std/bindgen_unix_sock
import std/wal_frame

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + WAL1 monotonic seq/CRC.
fn solve(path_len:int, seq:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = busock_flags_safe(0) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (path_len + busock_max_path_len() + seq + 256) : -1;
