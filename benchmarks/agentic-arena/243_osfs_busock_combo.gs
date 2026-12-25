import std/os-fs
import std/bindgen_unix_sock

// Cross-module: syscall close number + Unix socket O_NOFOLLOW invariant.
fn solve(path_len:int, flags:int) -> int =
  let pos = std_sys_close() == 3 && busock_path_len_ok(path_len) == 1 && busock_flags_safe(flags) == 1 in
  let neg = busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + std_sys_close()) : -1;
