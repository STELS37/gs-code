import std/bindgen_unix_sock
import std/bindgen_http_json

// Pillar 5 ABI v2: Unix socket O_NOFOLLOW safety + HTTP/JSON binding.
fn solve(path_len:int, req_len:int) -> int =
  let pos = busock_path_len_ok(path_len) == 1 && busock_flags_safe(131072) == 1 && bhttp_method_ok(1) == 1 in
  let neg = busock_flags_safe(0) == 0 && bhttp_method_ok(9) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (path_len + busock_max_path_len() + wb) : -1;
