import std/bindgen_unix_sock
import std/bindgen_emit_ipc

// Cross-module: Unix socket O_NOFOLLOW safety + IPC1 binding emitter magic check.
fn solve(path_len:int, open_flags:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(open_flags) == 1 && bemit_ipc_magic() > 0 in
  let neg = busock_path_len_ok(200) == 0 && busock_flags_safe(0) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len()) : -1;
