import std/mpls_label

// RFC 3032 MPLS 32-bit shim header positive + fail-closed zero-TTL guard.
fn solve(lbl:int, ttl:int) -> int =
  let shim = (lbl << 12) | ttl in
  let pos = mpls_validate_shim(shim) in
  let neg = mpls_validate_shim(lbl << 12) in
  (pos == 0 && neg == -1) ? (mpls_label(shim) + mpls_ttl(shim)) : -1;
