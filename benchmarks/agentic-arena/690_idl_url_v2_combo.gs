import std/idl_emitter
import std/url

// Pillar 5 Zero-MD: IDL target mask allowlist + URL max port & CRLF rejection.
fn solve(full_mask:int, max_p:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_url_max_port() == max_p in
  let neg = idl_target_mask_ok(16) == 0 && std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (full_mask + max_p) : -1;
