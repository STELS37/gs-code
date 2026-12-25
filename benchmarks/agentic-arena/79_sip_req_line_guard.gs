import std/sip_req_line

// RFC 3261 SIP/2.0 request-line positive + fail-closed version guard.
fn solve(uri_len:int, avail:int) -> int =
  let pos = sip_validate_req(1, 20, uri_len, avail) in
  let neg = sip_validate_req(1, 10, uri_len, avail) in
  (pos == 0 && neg == -2) ? (uri_len + 10) : -1;
