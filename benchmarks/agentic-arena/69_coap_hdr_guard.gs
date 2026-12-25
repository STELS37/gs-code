import std/coap_hdr

// RFC 7252 CoAP fixed header positive + fail-closed version guard.
fn solve(tkl:int, avail:int) -> int =
  let pos = coap_validate(64 + tkl, 1, avail) in
  let neg = coap_validate(128 + tkl, 1, avail) in
  (pos == 0 && neg == -2) ? (coap_hdr_min_len() + tkl) : -1;
