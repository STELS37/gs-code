import std/bindgen_unix_sock
import std/bindgen_wasm

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + WASM linear memory.
fn solve(path_len:int, mem_bytes:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && bwasm_mem_ok(mem_bytes) == 1 in
  let neg = busock_flags_safe(0) == 0 && bwasm_mem_ok(100) == 0 in
  (pos && neg) ? (path_len + busock_max_path_len() + mem_bytes) : -1;
