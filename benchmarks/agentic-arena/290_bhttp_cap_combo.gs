import std/bindgen_http_json
import std/stateful_cap_token

// Cross-module: HTTP/JSON binding status + capability token attenuation guard.
fn solve(parent_cap:int, child_cap:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && scap_attenuate_ok(parent_cap, child_cap, 100, 90) == 0 in
  let neg = bhttp_method_ok(9) == 0 && scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (bhttp_status_code(0) + parent_cap + child_cap) : -1;
