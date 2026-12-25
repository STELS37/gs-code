import std/bindgen_unix_sock
import std/stateful_cap_token

// Cross-module: Unix socket O_NOFOLLOW safety + capability attenuation guard.
fn solve(parent_cap:int, child_cap:int) -> int =
  let pos = busock_path_len_ok(32) == 1 && busock_flags_safe(131072) == 1 && scap_attenuate_ok(parent_cap, child_cap, 100, 90) == 0 in
  let neg = busock_flags_safe(0) == 0 && scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (32 + busock_max_path_len() + parent_cap + child_cap) : -1;
