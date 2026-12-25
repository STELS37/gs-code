import std/sctp_chunk_hdr

// RFC 4960/9260 SCTP chunk header positive + fail-closed zero-vtag guard.
fn solve(chunk_len:int, avail:int) -> int =
  let pos = sctp_validate(5000, 80, 1234, 0, chunk_len, avail) in
  let neg = sctp_validate(5000, 80, 0, 0, chunk_len, avail) in
  (pos == 0 && neg == -3) ? (sctp_common_len() + sctp_chunk_padded(chunk_len)) : -1;
