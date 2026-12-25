import std/sctp_common_hdr

// RFC 9260 SCTP 12-byte common header positive + fail-closed CRC32C guard.
fn solve(src_port:int, avail:int) -> int =
  let pos = sctp_common_validate(src_port, 80, 1, avail) in
  let neg = sctp_common_validate(src_port, 80, 0, avail) in
  (pos == 0 && neg == -3) ? (sctp_hdr_len() + src_port) : -1;
