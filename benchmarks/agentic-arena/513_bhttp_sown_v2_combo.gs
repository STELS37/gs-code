import std/bindgen_http_json
import std/storage-ownership

// Pillar 5 ABI v2: HTTP/JSON binding contract + storage ownership release guard.
fn solve(req_len:int, refc:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && std_owner_can_release(refc) == 1 in
  let neg = bhttp_method_ok(9) == 0 && std_owner_can_release(0) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg) ? (wb + refc) : -1;
