import std/dccp_hdr

// RFC 4340 DCCP header positive + fail-closed short data-offset guard.
fn solve(doff:int, avail:int) -> int =
  let pos = dccp_validate(5000, 80, doff, 0, avail) in
  let neg = dccp_validate(5000, 80, 2, 0, avail) in
  (pos == 0 && neg == -2) ? (doff * 4 + avail) : -1;
