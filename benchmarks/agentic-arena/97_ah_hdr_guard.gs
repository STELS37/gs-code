import std/ah_hdr

// RFC 4302 IPsec AH header positive + fail-closed non-zero reserved guard.
fn solve(payload_len:int, avail:int) -> int =
  let pos = ah_validate(payload_len, 0, 512, avail) in
  let neg = ah_validate(payload_len, 1, 512, avail) in
  (pos == 0 && neg == -1) ? (ah_total_bytes(payload_len) + avail) : -1;
