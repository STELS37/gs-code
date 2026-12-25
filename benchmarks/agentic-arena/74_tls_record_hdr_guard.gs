import std/tls_record_hdr

// RFC 5246/8446 TLS 5-byte record header positive + fail-closed content-type guard.
fn solve(rec_len:int, avail:int) -> int =
  let pos = tls_record_validate(23, 771, rec_len, avail) in
  let neg = tls_record_validate(19, 771, rec_len, avail) in
  (pos == 0 && neg == -1) ? (tls_rec_hdr_len() + rec_len) : -1;
