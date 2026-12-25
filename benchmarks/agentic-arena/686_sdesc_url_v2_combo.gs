import std/service_descriptor
import std/url

// Pillar 5 Zero-MD: GSD4 service descriptor + URL max port & CRLF rejection.
fn solve(max_bytes:int, max_p:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_url_max_port() == max_p in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (max_bytes + max_p) : -1;
