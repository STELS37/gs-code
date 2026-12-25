import std/idl_emitter
import std/http-response

// Pillar 5 Zero-MD: IDL target mask allowlist + HTTP status 2xx/404 guard.
fn solve(full_mask:int, ok_st:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_http_resp_is_success(ok_st) == 1 in
  let neg = idl_target_mask_ok(16) == 0 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (full_mask + ok_st) : -1;
